// Binder view (BUILD_SPEC F3): tree of nodes with Draft/Research/Trash roots,
// nested folders, drag-to-reorder that writes orderKey updates through the
// CRDT. Delete never destroys — it moves the node under Trash.

import { wordCount } from '../core/schema.js';

export class BinderView {
  constructor(container, project) {
    this.container = container;
    this.project = project;
    this.selectedId = null;
    this.expanded = new Set();
  }

  render() {
    this.container.innerHTML = '';
    const roots = this.project.meta.get('roots');
    const rootsList = roots ? [...roots.entries()] : [];
    for (const [name, id] of rootsList) {
      this.container.appendChild(this.renderRoot(name, id));
    }
  }

  renderRoot(name, rootId) {
    const wrap = document.createElement('div');
    wrap.className = 'binder-root';
    const header = document.createElement('div');
    header.className = 'binder-root-header';
    header.textContent = name;
    header.addEventListener('click', () => {
      if (this.expanded.has(rootId)) this.expanded.delete(rootId);
      else this.expanded.add(rootId);
      this.render();
    });
    wrap.appendChild(header);
    if (this.expanded.has(rootId)) {
      for (const child of this.project.childrenOf(rootId)) {
        wrap.appendChild(this.renderNode(child, 1));
      }
    }
    return wrap;
  }

  renderNode(node, depth) {
    const row = document.createElement('div');
    row.className = 'binder-node';
    row.style.paddingLeft = `${depth * 12}px`;
    row.dataset.id = node.id;
    if (node.id === this.selectedId) row.classList.add('selected');

    const label = document.createElement('span');
    label.textContent = node.title || 'Untitled';
    row.appendChild(label);

    row.addEventListener('click', () => this.select(node.id));
    row.draggable = true;
    row.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/node-id', node.id);
    });
    row.addEventListener('dragover', (e) => e.preventDefault());
    row.addEventListener('drop', (e) => {
      e.preventDefault();
      const srcId = e.dataTransfer.getData('text/node-id');
      if (srcId && srcId !== node.id) {
        this.project.moveNode(srcId, { beforeId: node.id });
        this.render();
      }
    });

    if (node.type === 'folder') {
      const kids = this.project.childrenOf(node.id);
      if (kids.length) {
        const kidsWrap = document.createElement('div');
        for (const kid of kids) kidsWrap.appendChild(this.renderNode(kid, depth + 1));
        row.appendChild(kidsWrap);
      }
    }
    return row;
  }

  select(id) {
    this.selectedId = id;
    this.render();
    if (this.onSelect) this.onSelect(id);
  }
}