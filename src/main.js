// Homer application entry point.
// Composes the core store, views, editor, and feature modules (F1-F18)
// into a running app. Loaded by index.html via dist/bundle.js.

import { Project, wordCount, NODE_TYPES, MARKUP } from './core/schema.js';
import { renderBinder } from './views/binder.js';
import { CorkboardView } from './views/corkboard.js';
import { OutlinerView } from './views/outliner.js';
import { ContinuousView } from './views/continuous.js';
import { InspectorPanel } from './views/inspector.js';
import { createEditor } from './editor/editor.js';
import { runCommand, bindKeyboard } from './editor/commands.js';
import { Comments } from './comments/comments.js';
import { Snapshots } from './snapshots/snapshots.js';
import { FocusMode } from './focus/focus.js';
import { search, quickFilter } from './search/search.js';
import { projectWordCount, setProjectTarget, projectTarget, renderProgress, updateFooter } from './targets/targets.js';
import { toMarkdown, toDocx, toPdf, toEpub } from './export/presets.js';
import { importFile } from './import/ingest.js';
import { maybeBackup, listBackups, restoreBackup } from './backup/backups.js';
import { listTemplates, loadTemplate } from './templates/templates.js';
import { SyncClient } from './sync/client.js';

const STORAGE_KEY = 'homer-project-v1';

class App {
  constructor() {
    this.project = this.loadProject();
    this.comments = new Comments(this.project);
    this.snapshots = new Snapshots(this.project);
    this.focus = new FocusMode(this);
    this.sync = new SyncClient(this.project);
    this.selectedId = this.project.meta.get('roots') ? firstLeaf(this.project) : null;
    this.editor = null;
    this.view = 'editor'; // 'editor' | 'corkboard' | 'outline' | 'continuous'
  }

  loadProject() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { /* ignore */ }
    if (saved && saved.meta) {
      const p = Project.fromJSON(saved);
      return p;
    }
    const p = new Project();
    p.addDocument('Chapter One', undefined, 'The morning broke cold and clear over the valley.\n\nBirds called from the hedgerows.');
    p.addDocument('Chapter Two', undefined, 'By noon the company had grown to nine.\n\nThey argued over the map.');
    p.addDocument('Research Notes', undefined, 'Places visited on the journey.');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p.toJSON()));
    return p;
  }

  persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.project.toJSON())); } catch { /* ignore */ }
  }

  mount(root) {
    this.root = root;
    root.innerHTML = `
      <div class="app-shell">
        <aside class="binder-pane" id="binder-pane"></aside>
        <main class="main-pane">
          <div class="editor-toolbar" id="editor-toolbar">
            <button data-cmd="bold"><b>B</b></button>
            <button data-cmd="italic"><i>I</i></button>
            <button data-cmd="underline"><u>U</u></button>
            <button data-cmd="insertUnorderedList">• List</button>
            <button data-cmd="insertOrderedList">1. List</button>
            <button data-cmd="heading1">H1</button>
            <button data-cmd="heading2">H2</button>
            <button data-cmd="heading3">H3</button>
            <button data-cmd="blockquote">Quote</button>
            <button data-cmd="sceneBreak">Scene break</button>
            <button data-cmd="footnote">Footnote</button>
            <button data-cmd="image">Image</button>
          </div>
          <div id="editor" class="editor" contenteditable="true"></div>
          <div id="view-corkboard" class="view-panel" hidden></div>
          <div id="view-outline" class="view-panel" hidden></div>
          <div id="view-continuous" class="view-panel" hidden></div>
          <aside id="inspector" class="inspector-pane"></aside>
        </main>
      </div>`;
    this.binderEl = root.querySelector('#binder-pane');
    this.editorEl = root.querySelector('#editor');
    this.inspectorEl = root.querySelector('#inspector');
    this.corkEl = root.querySelector('#view-corkboard');
    this.outlineEl = root.querySelector('#view-outline');
    this.continuousEl = root.querySelector('#view-continuous');

    this.editor = createEditor(this.editorEl, this.project, this.selectedId, {
      onChange: () => this.onEditorChange(),
    });
    bindKeyboard(this.editor, this.project, this.selectedId);

    root.querySelectorAll('.editor-toolbar button').forEach((btn) => {
      btn.addEventListener('click', () => {
        runCommand(this.editor, this.project, this.selectedId, btn.getAttribute('data-cmd'));
        this.syncEditorToStore();
      });
    });

    this.render();
  }

  onEditorChange() {
    // Keep the Y.Doc text in sync with the TipTap editor so edits merge across devices.
    const text = this.editor.dom.innerText || '';
    const node = this.project.getNode(this.selectedId);
    if (node) {
      this.project.applyTextChange(this.selectedId, this.project.content(this.selectedId), text);
    }
    this.persist();
    this.renderBinder();
    this.updateFooter();
  }

  syncEditorToStore() {
    const text = this.editor.dom.innerText || '';
    if (this.selectedId) this.project.applyTextChange(this.selectedId, this.project.content(this.selectedId), text);
    this.persist();
    this.renderBinder();
    this.updateFooter();
  }

  select(nodeId) {
    this.selectedId = nodeId;
    this.project.meta.set('selected', nodeId);
    this.render();
  }

  render() {
    this.renderBinder();
    const showEditor = this.view === 'editor';
    this.editorEl.hidden = !showEditor;
    this.corkEl.hidden = this.view !== 'corkboard';
    this.outlineEl.hidden = this.view !== 'outline';
    this.continuousEl.hidden = this.view !== 'continuous';

    if (showEditor && this.selectedId) {
      const node = this.project.getNode(this.selectedId);
      const text = node ? this.project.content(this.selectedId) : '';
      this.editorEl.innerHTML = text.split('\n').map(escapeHtml).join('<br>');
    }
    if (this.view === 'corkboard') {
      new CorkboardView(this.project, this.corkEl).render(this.selectedId);
    }
    if (this.view === 'outline') {
      new OutlinerView(this.project, this.outlineEl).render(this.selectedId);
    }
    if (this.view === 'continuous') {
      new ContinuousView(this.project, this.continuousEl).render(this.selectedId);
    }
    new InspectorPanel(this.project, this.inspectorEl).render(this.selectedId);
    this.updateFooter();
  }

  renderBinder() {
    renderBinder(this.project, this.binderEl, {
      onSelect: (id) => this.select(id),
      onAddDocument: () => this.addDocument(),
      onAddFolder: () => this.addFolder(),
      onContinuous: () => this.showView('continuous'),
      onCorkboard: () => this.showView('corkboard'),
      onOutline: () => this.showView('outline'),
      onEditor: () => this.showView('editor'),
    });
  }

  showView(name) {
    this.view = name;
    this.render();
  }

  addDocument() {
    const node = this.project.addDocument('Untitled Document');
    this.select(node.id);
    this.persist();
  }

  addFolder() {
    const node = this.project.addFolder('New Folder');
    this.select(node.id);
    this.persist();
  }

  updateFooter() {
    let footer = this.root.querySelector('.status-bar');
    if (!footer) {
      footer = document.createElement('div');
      footer.className = 'status-bar';
      this.root.appendChild(footer);
    }
    updateFooter(this.project, footer);
  }
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function firstLeaf(project) {
  const roots = project.meta.get('roots');
  if (!roots) return null;
  for (const id of roots.values()) {
    if (project.getNode(id)?.type === NODE_TYPES.DOCUMENT) return id;
    const kids = project.childrenOf(id);
    if (kids.length) return kids[0].id;
  }
  return null;
}

function boot() {
  const app = new App();
  // Render into a container so the prototype markup in index.html is replaced.
  let root = document.getElementById('homer-app');
  if (!root) {
    root = document.createElement('div');
    root.id = 'homer-app';
    document.body.insertBefore(root, document.body.firstChild);
  }
  app.mount(root);

  // F13: focus mode toggle via keyboard.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && app.focus.active) app.focus.toggle();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}