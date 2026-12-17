// F1: sync-native project model on Yjs.
// One Y.Doc per project. Node metadata (title, orderKey, parentId, type)
// lives in a Y.Map; each document's body is a Y.Text so concurrent edits
// merge at the character level. Order keys are fractional strings so
// reordering writes only a small delta.

import * as Y from 'yjs';

let idCounter = 0;
function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'n' + Date.now().toString(36) + '-' + (idCounter++).toString(36);
}

export class Project {
  constructor(opts = {}) {
    this.doc = opts.doc || new Y.Doc();
    this.clientId = opts.clientId ?? makeClientSeed();
    this.nodes = this.doc.getMap('nodes'); // id -> {orderKey, parentId, type, title, ...}
    this.bodies = this.doc.getMap('bodies'); // id -> Y.Text
    this.meta = this.doc.getMap('meta'); // project title, word target
    this.snapshots = this.doc.getMap('snapshots'); // id -> {created, textHash, body}
    this.comments = this.doc.getMap('comments'); // id -> {anchorStart, anchorEnd, text, author, createdAt}

    this._listeners = new Map();
    this._onChange = null;
    this.doc.on('update', (update, origin) => {
      if (origin === 'local-ui') return;
      const fn = this._onChange;
      if (fn) fn(update, origin);
    });
  }

  onChange(fn) { this._onChange = fn; }

  on(event, fn) {
    if (!this._listeners.has(event)) this._listeners.set(event, new Set());
    this._listeners.get(event).add(fn);
    return () => { this._listeners.get(event).delete(fn); };
  }

  emit(event, payload) {
    const set = this._listeners.get(event);
    if (set) for (const fn of set) fn(payload);
  }

  // ---- node tree ----

  createNode({ type = 'document', parentId = null, title = '', text = '' } = {}) {
    const id = makeId();
    const key = this._nextOrderKey(parentId);
    // Metadata lives in a nested Y.Map so every field is readable via
    // getNode().toJSON() and editable via map.set() after the fact.
    const meta = new Y.Map();
    meta.set('orderKey', key);
    meta.set('parentId', parentId || null);
    meta.set('type', type);
    meta.set('title', title);
    meta.set('synopsis', '');
    meta.set('label', 'None');
    meta.set('status', 'To Do');
    meta.set('wordTarget', 0);
    this.nodes.set(id, meta);
    const body = new Y.Text();
    this.bodies.set(id, body);
    if (text) body.insert(0, text);
    this.emit('node:create', { id, node: this.getNode(id) });
    return id;
  }

  getNode(id) {
    const meta = this.nodes.get(id);
    return meta ? { id, ...meta.toJSON() } : null;
  }

  // Soft delete: move the node (and its subtree) under Trash.
  deleteNode(id) {
    const node = this.getNode(id);
    if (!node) return;
    const trash = this.ensureRoot('Trash');
    Y.transact(this.doc, () => {
      const meta = this.nodes.get(id);
      if (meta) { meta.set('parentId', trash); meta.set('orderKey', this._nextOrderKey(trash)); }
    });
    this.emit('node:delete', { id });
  }

  childrenOf(parentId) {
    const out = [];
    for (const [id, meta] of this.nodes.entries()) {
      const m = meta.toJSON();
      if ((m.parentId || null) === (parentId || null)) out.push({ id, ...m });
    }
    out.sort((a, b) => (a.orderKey < b.orderKey ? -1 : a.orderKey > b.orderKey ? 1 : 0));
    return out;
  }

  _nextOrderKey(parentId) {
    const sibs = this.childrenOf(parentId);
    const last = sibs[sibs.length - 1];
    return last ? last.orderKey + FIRST_CHAR : FIRST_KEY;
  }

  // Move a node among siblings; beforeId=null means "append at end".
  moveNode(id, { beforeId = null, parentId = null } = {}) {
    const node = this.getNode(id);
    if (!node) return;
    const targetParent = parentId === null ? node.parentId : parentId;
    let key;
    if (beforeId) {
      const before = this.getNode(beforeId);
      if (!before) return;
      const sibs = this.childrenOf(targetParent).filter((s) => s.id !== id);
      const idx = sibs.findIndex((s) => s.id === beforeId);
      const prevKey = idx > 0 ? sibs[idx - 1].orderKey : '';
      const nextKey = sibs[idx] ? sibs[idx].orderKey : '';
      key = keyBetween(prevKey, nextKey);
      if (key === null) {
        // No gap: resequence siblings, then place between the new neighbours.
        const spaced = resequence(sibs.map((s) => s.orderKey));
        Y.transact(this.doc, () => {
          sibs.forEach((s, i) => { this.nodes.get(s.id)?.set('orderKey', spaced[i]); });
        });
        key = keyBetween(prevKey === '' ? '' : spaced[idx - 1], spaced[idx]) || spaced[idx] + 'a';
      }
    } else {
      key = this._nextOrderKey(targetParent);
    }
    Y.transact(this.doc, () => {
      const meta = this.nodes.get(id);
      if (meta) { meta.set('parentId', targetParent); meta.set('orderKey', key); }
    });
    this.emit('node:move', { id, parentId: targetParent, orderKey: key });
  }

  ensureRoot(name) {
    const roots = this.meta.get('roots');
    const existing = roots && roots.get(name);
    if (existing) return existing;
    // Create the node first, then use its actual generated ID
    const nodeId = this.createNode({ type: 'folder', title: name, parentId: null });
    // Store the actual node ID in the roots map
    Y.transact(this.doc, () => {
      if (!this.meta.get('roots')) this.meta.set('roots', new Y.Map());
      this.meta.get('roots').set(name, nodeId);
    });
    // Mark it as a named root
    const meta = this.nodes.get(nodeId);
    if (meta) meta.set('rootName', name);
    return nodeId;
  }

  rootIdByName(name) {
    const roots = this.meta.get('roots');
    return roots ? roots.get(name) : null;
  }

  // ---- project API ----

  // Create a document node. When parentId is undefined/null the document
  // lands under the "Draft" root, which is created on demand. Returns the id.
  addDocument(title, parentId, text = '') {
    const parent = parentId === undefined || parentId === null
      ? this.ensureRoot('Draft')
      : parentId;
    return this.createNode({ type: 'document', parentId: parent, title, text });
  }

  // Create a folder node. Same parentId semantics as addDocument. Returns the id.
  addFolder(title, parentId) {
    const parent = parentId === undefined || parentId === null
      ? this.ensureRoot('Draft')
      : parentId;
    return this.createNode({ type: 'folder', parentId: parent, title });
  }

  // Plain-object snapshot: { meta: {...}, nodes: [...] }. JSON-stringifiable.
  toJSON() {
    const nodes = [];
    for (const [id, meta] of this.nodes.entries()) {
      const m = meta && typeof meta.toJSON === 'function' ? meta.toJSON() : {};
      // orderKey travels with the snapshot so fromJSON() can rebuild the
      // exact sibling order instead of falling back to array/insertion order.
      nodes.push({ id, title: m.title ?? '', parentId: m.parentId ?? null, type: m.type ?? 'document', text: this.content(id),
        orderKey: m.orderKey ?? '', synopsis: m.synopsis ?? '', label: m.label ?? 'None', status: m.status ?? 'To Do' });
    }
    // Named roots (Draft, ...) travel with the snapshot so fromJSON() can
    // restore them and rootIdByName() keeps working after a round trip.
    const roots = {};
    const rootsMap = this.meta.get('roots');
    if (rootsMap) {
      for (const [name, id] of rootsMap.entries()) roots[name] = id;
    }
    return { meta: { title: this.meta.get('title') || 'Untitled', roots }, nodes };
  }

  // Rebuild a Project from a toJSON() payload. Empty/invalid input yields an
  // empty but fully usable Project (no throw).
  static fromJSON(data) {
    const p = new Project();
    if (!data || typeof data !== 'object') return p;
    const meta = data.meta || {};
    if (typeof meta.title === 'string' && meta.title) {
      Y.transact(p.doc, () => p.meta.set('title', meta.title));
    }
    const nodes = Array.isArray(data.nodes) ? data.nodes : [];
    const idMap = new Map(); // original id -> restored id
    // First pass: create every node without a parent so a node saved before
    // its parent is not orphaned by list order.
    for (const n of nodes) {
      if (!n || typeof n !== 'object') continue;
      const newId = p.createNode({
        type: n.type || 'document',
        title: n.title ?? '',
        text: typeof n.text === 'string' ? n.text : '',
      });
      if (n.id != null) idMap.set(String(n.id), newId);
    }
    // Restore named roots next so rootIdByName()/addDocument() behave the same as
    // before the round trip, and so the Draft fallback below resolves to that root.
    // Entries pointing at nodes missing from the payload are skipped.
    const roots = meta.roots;
    if (roots && typeof roots === 'object') {
      Y.transact(p.doc, () => {
        let r = p.meta.get('roots');
        if (!r) { r = new Y.Map(); p.meta.set('roots', r); }
        for (const [name, id] of Object.entries(roots)) {
          if (id == null) continue;
          const restoredId = idMap.get(String(id));
          if (restoredId != null) r.set(name, restoredId);
        }
      });
    }
    // Second pass: attach parents. A parentId pointing at a node absent from
    // the payload falls back to the Draft root so the node is neither lost nor fatal.
    Y.transact(p.doc, () => {
      for (const n of nodes) {
        if (!n || typeof n !== 'object') continue;
        const newId = idMap.get(String(n.id));
        if (newId == null) continue;
        const meta = p.nodes.get(newId);
        if (!meta) continue;
        if (n.parentId !== undefined && n.parentId !== null) {
          const mapped = idMap.get(String(n.parentId));
          meta.set('parentId', mapped != null ? mapped : p.ensureRoot('Draft'));
        }
        if (typeof n.orderKey === 'string' && n.orderKey) meta.set('orderKey', n.orderKey);
        if (typeof n.synopsis === 'string') meta.set('synopsis', n.synopsis);
        if (typeof n.label === 'string') meta.set('label', n.label);
        if (typeof n.status === 'string') meta.set('status', n.status);
      }
    });
    return p;
  }

  // ---- content ----

  content(id) {
    const t = this.bodies.get(id);
    return t ? t.toString() : '';
  }

  // Apply a text change as a minimal Y.Text edit so remote clients merge cleanly.
  applyTextChange(id, oldText, newText) {
    const t = this.bodies.get(id);
    if (!t) return;
    // Compute common prefix/suffix, then replace the middle.
    let prefix = 0;
    const max = Math.min(oldText.length, newText.length);
    while (prefix < max && oldText[prefix] === newText[prefix]) prefix++;
    let suffix = 0;
    while (
      suffix < Math.min(oldText.length, newText.length) - prefix &&
      oldText[oldText.length - 1 - suffix] === newText[newText.length - 1 - suffix]
    ) suffix++;
    const delCount = oldText.length - prefix - suffix;
    const insText = newText.slice(prefix, newText.length - suffix);
    Y.transact(this.doc, () => {
      if (delCount > 0) t.delete(prefix, delCount);
      if (insText) t.insert(prefix, insText);
    }, 'local-ui');
  }

  // ---- sync hooks ----

  applyRemote(update) {
    Y.applyUpdate(this.doc, update, 'remote');
    this.emit('remote:update');
  }

  localUpdate() {
    return Y.encodeStateAsUpdate(this.doc);
  }

  // ---- open-format mirror exports ----

  exportMarkdown() {
    const lines = [];
    const walk = (parentId, depth) => {
      for (const n of this.childrenOf(parentId)) {
        const hashes = '#'.repeat(Math.min(3, depth + 1));
        lines.push(hashes + ' ' + (n.title || 'Untitled'));
        const text = this.content(n.id);
        if (text.trim()) lines.push(text);
        if (n.type === 'folder') walk(n.id, depth + 1);
      }
    };
    const draft = this.rootIdByName('Draft');
    if (draft) walk(draft, 0);
    return lines.join('\n\n');
  }

  exportJSON() {
    const nodes = [];
    for (const [id, meta] of this.nodes.entries()) {
      nodes.push({ id, ...meta.toJSON(), text: this.content(id) });
    }
    return JSON.stringify({ title: this.meta.get('title') || 'Untitled', nodes }, null, 2);
  }
}

// Order-key constants live here so bundle order never matters.
const FIRST_KEY = '0';
const FIRST_CHAR = '0';

function makeClientSeed() {
  return Math.floor(Math.random() * 0xffffffff);
}

// Re-exported helpers so consumers only import from store.js.
import { keyBetween, resequence } from './orderkey.js';
export { keyBetween };