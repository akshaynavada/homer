(function () {
  'use strict';

  var STORAGE_KEY = 'homer-v1';

  // ---- State ----
  var state = loadState();

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* fall through to defaults */ }
    return {
      docs: [
        { id: uid(), title: 'Chapter One', content: '<p>The morning broke cold and clear over the valley.</p>', folder: 'Draft' },
        { id: uid(), title: 'Outline', content: '<p>Rough beats for the whole book.</p>', folder: 'Planning' }
      ],
      folders: ['Draft', 'Planning'],
      selectedId: null
    };
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function uid() {
    return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // ---- Elements ----
  var treeEl = document.getElementById('binder-tree');
  var editorEl = document.getElementById('editor');
  var titleEl = document.getElementById('doc-title');
  var wordCountEl = document.getElementById('word-count');

  // ---- Binder rendering ----
  function renderBinder() {
    treeEl.innerHTML = '';
    var folders = state.folders.slice();
    // Folders first (in order), then docs grouped by folder
    folders.forEach(function (folder) {
      var docs = state.docs.filter(function (d) { return d.folder === folder; });
      if (docs.length === 0) return; // hide empty folders for now

      var folderEl = document.createElement('div');
      folderEl.className = 'tree-folder';

      var header = document.createElement('div');
      header.className = 'tree-item';
      header.innerHTML = '<span class="collapse-btn">▾</span><span class="icon">📁</span><span class="label"></span>';
      header.querySelector('.label').textContent = folder;
      header.addEventListener('click', function () {
        var kids = folderEl.querySelector('.tree-children');
        var btn = header.querySelector('.collapse-btn');
        var collapsed = kids.classList.toggle('collapsed');
        btn.textContent = collapsed ? '▸' : '▾';
      });
      folderEl.appendChild(header);

      var kids = document.createElement('div');
      kids.className = 'tree-children';
      docs.forEach(function (doc) {
        var item = document.createElement('div');
        item.className = 'tree-item' + (doc.id === state.selectedId ? ' active' : '');
        item.style.paddingLeft = '22px';
        item.innerHTML = '<span class="icon">📄</span><span class="label"></span>';
        item.querySelector('.label').textContent = doc.title;
        item.addEventListener('click', function () { selectDoc(doc.id); });
        kids.appendChild(item);
      });
      folderEl.appendChild(kids);
      treeEl.appendChild(folderEl);
    });
  }

  // ---- Editor ----
  function selectDoc(id) {
    state.selectedId = id;
    var doc = state.docs.find(function (d) { return d.id === id; });
    if (!doc) return;
    titleEl.textContent = doc.title;
    editorEl.innerHTML = doc.content || '';
    updateWordCount();
    saveState();
    renderBinder();
  }

  function currentDoc() {
    return state.docs.find(function (d) { return d.id === state.selectedId; }) || null;
  }

  function updateWordCount() {
    var text = (editorEl.innerText || '').trim();
    var n = text ? text.split(/\s+/).length : 0;
    wordCountEl.textContent = n + ' word' + (n === 1 ? '' : 's');
  }

  // Persist editor content + title back to the selected doc
  function commitEditor() {
    var doc = currentDoc();
    if (!doc) return;
    doc.content = editorEl.innerHTML;
    doc.title = titleEl.textContent.trim() || 'Untitled';
    saveState();
    renderBinder();
    updateWordCount();
  }

  editorEl.addEventListener('input', function () {
    // debounce-ish: save on input is fine for MVP
    commitEditor();
  });
  titleEl.addEventListener('input', commitEditor);
  titleEl.addEventListener('blur', commitEditor);

  // Toolbar formatting via execCommand (kept simple for MVP)
  document.querySelectorAll('.editor-toolbar button').forEach(function (btn) {
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    btn.addEventListener('click', function () {
      document.execCommand(btn.getAttribute('data-cmd'), false, null);
      editorEl.focus();
      commitEditor();
    });
  });

  // ---- Create folder / doc ----
  document.getElementById('btn-add-folder').addEventListener('click', function () {
    var name = prompt('Folder name:', 'New Folder');
    if (!name) return;
    if (state.folders.indexOf(name) === -1) state.folders.push(name);
    saveState();
    renderBinder();
  });

  document.getElementById('btn-add-doc').addEventListener('click', function () {
    var folder = state.folders[0] || 'Draft';
    var doc = { id: uid(), title: 'Untitled', content: '', folder: folder };
    state.docs.push(doc);
    saveState();
    renderBinder();
    selectDoc(doc.id);
  });

  // ---- Init ----
  renderBinder();
  // Restore the last-opened document (or the first one) so reload doesn't lose your place
  var restoreId = state.selectedId && state.docs.some(function (d) { return d.id === state.selectedId; })
    ? state.selectedId
    : (state.docs.length ? state.docs[0].id : null);
  if (restoreId) {
    selectDoc(restoreId);
  } else {
    editorEl.innerHTML = '';
    titleEl.textContent = 'Untitled';
  }
})();