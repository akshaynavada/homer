// Tests for the Yjs-backed project store (src/core/store.js).
// One test per acceptance criterion; each fails if the behavior breaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/store.js';

const META_FIELDS = ['id', 'title', 'type', 'parentId', 'orderKey', 'synopsis', 'label', 'status'];

test('createNode returns an id and getNode exposes full metadata', () => {
  const p = new Project();
  const id = p.createNode({ title: 'Alpha', text: 'Body text' });
  assert.ok(id, 'createNode must return an id');
  const node = p.getNode(id);
  assert.ok(node, 'getNode must return the node');
  for (const field of META_FIELDS) {
    assert.ok(field in node, `getNode result is missing "${field}"`);
  }
  assert.equal(node.title, 'Alpha');
  assert.equal(node.type, 'document');
  assert.equal(node.parentId, null);
});

test('content returns the created text; nodes without text are empty', () => {
  const p = new Project();
  const withText = p.createNode({ title: 'Has text', text: 'Some words.' });
  assert.equal(p.content(withText), 'Some words.');
  const noText = p.createNode({ title: 'No text' });
  assert.equal(p.content(noText), '');
});

test('childrenOf returns children in creation order, scoped to one parent', () => {
  const p = new Project();
  const parentA = p.createNode({ title: 'Parent A' });
  const parentB = p.createNode({ title: 'Parent B' });
  const titlesA = [];
  for (let i = 0; i < 20; i++) titlesA.push(p.createNode({ parentId: parentA, title: 'A' + i }));
  const titlesB = [];
  for (let i = 0; i < 3; i++) titlesB.push(p.createNode({ parentId: parentB, title: 'B' + i }));
  assert.deepEqual(p.childrenOf(parentA).map((n) => n.title), titlesA.map((id) => p.getNode(id).title));
  assert.deepEqual(p.childrenOf(parentB).map((n) => n.title), titlesB.map((id) => p.getNode(id).title));
});

test('ensureRoot is idempotent and rootIdByName resolves known names', () => {
  const p = new Project();
  const first = p.ensureRoot('Draft');
  const second = p.ensureRoot('Draft');
  assert.equal(first, second, 'ensureRoot must be idempotent');
  assert.equal(p.rootIdByName('Draft'), first);
  const unknown = p.rootIdByName('Not a root');
  assert.ok(unknown === null || unknown === undefined, 'unknown root name must be null/undefined');
});

test('moveNode reparents a node between parents', () => {
  const p = new Project();
  const p1 = p.createNode({ title: 'P1' });
  const p2 = p.createNode({ title: 'P2' });
  const child = p.createNode({ parentId: p1, title: 'Child' });
  p.moveNode(child, { parentId: p2 });
  assert.ok(!p.childrenOf(p1).some((n) => n.id === child), 'node must leave the old parent');
  assert.ok(p.childrenOf(p2).some((n) => n.id === child), 'node must appear under the new parent');
  assert.equal(p.getNode(child).parentId, p2);
});

test('deleteNode soft-deletes under the Trash root', () => {
  const p = new Project();
  const root = p.createNode({ title: 'Root' });
  const doc = p.createNode({ parentId: root, title: 'Doc' });
  p.deleteNode(doc);
  const trash = p.rootIdByName('Trash');
  assert.ok(trash, 'Trash root must exist');
  assert.equal(p.getNode(doc).parentId, trash, 'deleted node parent must be Trash');
  assert.ok(p.getNode(doc), 'getNode must still return the soft-deleted node');
  assert.ok(!p.childrenOf(root).some((n) => n.id === doc), 'node must leave its old parent');
});

test('getNode of an unknown id returns null without throwing', () => {
  const p = new Project();
  assert.equal(p.getNode('nope'), null);
});

test('applyTextChange produces the expected new content', () => {
  const p = new Project();
  const id = p.createNode({ title: 'Doc', text: 'hello world' });
  p.applyTextChange(id, 'hello world', 'hello brave world');
  assert.equal(p.content(id), 'hello brave world');
});

test('two projects converge through localUpdate/applyRemote', () => {
  const a = new Project();
  const b = new Project();
  const aNode = a.createNode({ title: 'A doc', text: 'alpha text' });
  const bNode = b.createNode({ title: 'B doc', text: 'bravo text' });
  b.applyRemote(a.localUpdate());
  a.applyRemote(b.localUpdate());
  assert.deepEqual(
    a.childrenOf(null).map((n) => n.title).sort(),
    b.childrenOf(null).map((n) => n.title).sort(),
  );
  for (const n of a.childrenOf(null)) assert.equal(a.content(n.id), b.content(n.id));
  for (const n of b.childrenOf(null)) assert.equal(a.content(n.id), b.content(n.id));
  assert.ok(aNode && bNode);
});

// --- Project API: addDocument / addFolder / toJSON / fromJSON ---

function findNodeByTitle(proj, title) {
  const walk = (parentId) => {
    for (const n of proj.childrenOf(parentId)) {
      if (n.title === title) return n;
      const found = walk(n.id);
      if (found) return found;
    }
    return null;
  };
  return walk(null);
}

function treeSnapshot(proj) {
  const walk = (parentId) => proj.childrenOf(parentId).map((n) => ({
    title: n.title,
    type: n.type,
    text: proj.content(n.id),
    children: n.type === 'folder' ? walk(n.id) : [],
  }));
  return walk(null);
}

test('addDocument creates a document under the Draft root when parentId is undefined', () => {
  const p = new Project();
  const id = p.addDocument('Chapter One', undefined, 'The morning broke cold.');
  const node = p.getNode(id);
  assert.ok(node, 'addDocument must create a node');
  assert.equal(node.title, 'Chapter One');
  assert.equal(node.type, 'document');
  assert.ok(p.rootIdByName('Draft'), 'Draft root must be created when missing');
  assert.equal(node.parentId, p.rootIdByName('Draft'), 'document must live under the Draft root');
  assert.equal(p.content(id), 'The morning broke cold.');
});

test('addDocument honors an explicit parentId', () => {
  const p = new Project();
  const folder = p.addFolder('Notes');
  const id = p.addDocument('Inside Notes', folder, 'hello');
  assert.equal(p.getNode(id).parentId, folder);
  assert.equal(p.content(id), 'hello');
});

test('addFolder creates folder nodes under Draft by default', () => {
  const p = new Project();
  const id = p.addFolder('Act Two');
  const node = p.getNode(id);
  assert.ok(node, 'addFolder must create a node');
  assert.equal(node.type, 'folder');
  assert.equal(node.title, 'Act Two');
  assert.equal(node.parentId, p.rootIdByName('Draft'), 'folder must live under the Draft root');
});

test('toJSON output is stringifiable and contains a meta key', () => {
  const p = new Project();
  p.addDocument('Doc', undefined, 'text');
  const str = JSON.stringify(p.toJSON());
  assert.ok(typeof str === 'string' && str.length > 0, 'JSON.stringify(toJSON()) must not throw');
  const parsed = JSON.parse(str);
  assert.ok(parsed && typeof parsed === 'object', 'toJSON result must be plain JSON');
  assert.ok('meta' in parsed, 'toJSON result must contain a meta key');
});

test('toJSON/fromJSON round-trips the whole tree', () => {
  const p = new Project();
  const folder = p.addFolder('World');
  p.addDocument('Scene A', folder, 'alpha');
  p.addDocument('Scene B', folder, 'beta');
  p.addDocument('Top level', undefined, 'gamma');

  const restored = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert.deepEqual(treeSnapshot(restored), treeSnapshot(p));
});

test('edits work on a restored project', () => {
  const p = new Project();
  p.addDocument('Doc', undefined, 'hello world');
  const restored = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));

  const node = findNodeByTitle(restored, 'Doc');
  assert.ok(node, 'restored project must contain the original document');
  restored.applyTextChange(node.id, restored.content(node.id), restored.content(node.id) + ' — edited');
  assert.ok(restored.content(node.id).endsWith('— edited'), 'applyTextChange must work after restore');

  const added = restored.addDocument('Chapter Two', undefined, 'again');
  assert.ok(restored.getNode(added), 'addDocument must work after restore');
  assert.equal(restored.getNode(added).type, 'document');
});

test('fromJSON on empty or null input returns an empty usable project', () => {
  for (const input of [{}, null]) {
    const p = Project.fromJSON(input);
    assert.ok(p instanceof Project, 'fromJSON must return a Project');
    assert.equal(p.childrenOf(null).length, 0, 'restored project must start empty');
    const id = p.addDocument('Fresh start', undefined, 'text');
    assert.ok(p.getNode(id), 'a fromJSON({}) project must still be usable');
  }
});

// --- Named roots survive toJSON/fromJSON round trip (task t_07e3fc01) ---

test('round trip keeps named roots resolvable', () => {
  const p = new Project();
  p.ensureRoot('Draft');
  const restored = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  const restoredDraft = restored.rootIdByName('Draft');
  assert.ok(restoredDraft, 'rootIdByName("Draft") must return the existing Draft id after round trip');
  const node = restored.getNode(restoredDraft);
  assert.ok(node, 'the resolved id must point at a real node');
  assert.equal(node.title, 'Draft');
});

test('after round trip addDocument lands under the single restored Draft root', () => {
  const p = new Project();
  p.ensureRoot('Draft');
  const restored = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  const draftId = restored.rootIdByName('Draft');
  assert.ok(draftId, 'Draft must still be a known root after restore');
  const added = restored.addDocument('x');
  assert.equal(restored.getNode(added).parentId, draftId, 'new document must be inside the restored Draft root');
  const draftNodes = restored.childrenOf(null).filter((n) => n.title === 'Draft');
  assert.equal(draftNodes.length, 1, 'exactly one root named Draft');
});

test('a project with no roots round-trips without error', () => {
  const p = new Project();
  p.createNode({ title: 'Orphan doc', text: 'hello' });
  let restored;
  assert.doesNotThrow(() => { restored = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON()))); });
  assert.ok(restored, 'fromJSON must return a project');
  assert.equal(restored.childrenOf(null).length, 1);
});

// --- Document metadata survives toJSON/fromJSON (task t_5e6f96cb) ---

test('toJSON/fromJSON keeps synopsis, label and status on a document', () => {
  const p = new Project();
  const id = p.addDocument('Chapter One', undefined, 'The morning broke cold.');
  const meta = p.nodes.get(id);
  meta.set('synopsis', 'A terse opening scene');
  meta.set('label', 'POV');
  meta.set('status', 'Draft');

  const restored = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  const node = findNodeByTitle(restored, 'Chapter One');
  assert.ok(node, 'restored project must contain the document');
  assert.equal(node.synopsis, 'A terse opening scene');
  assert.equal(node.label, 'POV');
  assert.equal(node.status, 'Draft');
});

test('a document with no metadata round-trips without "undefined" strings', () => {
  const p = new Project();
  const id = p.addDocument('Plain Doc', undefined, 'body text');
  // synopsis/label/status are never set on this document.

  const restored = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  const node = findNodeByTitle(restored, 'Plain Doc');
  assert.ok(node, 'restored project must contain the document');
  for (const field of ['synopsis', 'label', 'status']) {
    assert.notEqual(node[field], 'undefined', `${field} must never be the string "undefined"`);
  }
  assert.ok(!JSON.stringify(restored.toJSON()).includes('undefined'), 'toJSON output must not contain "undefined"');
});

// --- Sibling order survives toJSON/fromJSON round trip (task t_05e1e1e3) ---

test('sibling order created then reordered survives a round trip', () => {
  const p = new Project();
  const x = p.addDocument('x');
  const y = p.addDocument('y');
  const z = p.addDocument('z');
  p.moveNode(z, { beforeId: x });

  // Precondition: moving z before x yields the order z, x, y.
  const before = p.childrenOf(p.rootIdByName('Draft')).map((n) => n.title);
  assert.deepEqual(before, ['z', 'x', 'y'], 'precondition: z sits before x');

  const restored = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  const after = restored.childrenOf(restored.rootIdByName('Draft')).map((n) => n.title);
  assert.deepEqual(after, ['z', 'x', 'y'], 'round trip must keep z before x');
});

test('sibling order with no moves is unchanged after a round trip', () => {
  const p = new Project();
  const x = p.addDocument('x');
  const y = p.addDocument('y');
  const z = p.addDocument('z');

  const before = p.childrenOf(p.rootIdByName('Draft')).map((n) => n.title);
  assert.deepEqual(before, ['x', 'y', 'z'], 'precondition: creation order');

  const restored = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  const after = restored.childrenOf(restored.rootIdByName('Draft')).map((n) => n.title);
  assert.deepEqual(after, before, 'untouched order must survive the round trip');
});

// --- Nesting survives toJSON/fromJSON round trip (task t_593c503c) ---

test('nesting survives a round trip when a child is saved before its parent', () => {
  const p = new Project();
  const f1 = p.addFolder('F1'); // folder under Draft
  const d = p.addDocument('d', f1, 'body'); // document inside F1
  const f2 = p.addFolder('F2'); // folder under Draft
  p.moveNode(f1, { parentId: f2 }); // F1 moves into F2

  const data = p.toJSON();
  // Save with the child listed before its parent, so the saved list order
  // alone must not decide where nodes end up.
  const byId = new Map(data.nodes.map((n) => [n.id, n]));
  const saved = JSON.parse(JSON.stringify({
    meta: data.meta,
    nodes: [byId.get(d), byId.get(f1), byId.get(f2)],
  }));

  const restored = Project.fromJSON(saved);
  const rF1 = findNodeByTitle(restored, 'F1');
  const rF2 = findNodeByTitle(restored, 'F2');
  const rD = findNodeByTitle(restored, 'd');
  assert.ok(rF1 && rF2 && rD, 'every node must survive the round trip');
  assert.equal(rD.parentId, rF1.id, 'd must stay inside F1');
  assert.equal(rF1.parentId, rF2.id, 'F1 must stay inside F2');
});

test('a saved node whose parent id does not exist lands under Draft', () => {
  const p = new Project();
  const d = p.addDocument('lonely', undefined, 'hello');
  const saved = JSON.parse(JSON.stringify(p.toJSON()));
  // Point the node at a parent id that is not anywhere in the saved list.
  saved.nodes.find((n) => n.id === d).parentId = 'no-such-node';

  let restored;
  assert.doesNotThrow(() => { restored = Project.fromJSON(saved); });
  const node = findNodeByTitle(restored, 'lonely');
  assert.ok(node, 'a node with a missing parent must not be lost');
  assert.equal(
    node.parentId,
    restored.rootIdByName('Draft'),
    'a node with a dangling parent must sit under Draft'
  );
});