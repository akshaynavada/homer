// Outliner view (BUILD_SPEC F8): hierarchical table with columns title,
// synopsis, label, status, word count, target. Drag rows to reorder;
// sortable columns.

import { wordCount } from '../core/schema.js';

const COLUMNS = [
  { key: 'title', label: 'Title' },
  { key: 'synopsis', label: 'Synopsis' },
  { key: 'label', label: 'Label' },
  { key: 'status', label: 'Status' },
  { key: 'words', label: 'Words' },
  { key: 'target', label: 'Target' },
];

export class OutlinerView {
  constructor(container, project) {
    this.container = container;
    this.project = project;
    this.sortKey = null;
    this.sortAsc = true;
  }

  render(parentId = null) {
    this.container.innerHTML = '';
    const table = document.createElement('table');
    table.className = 'outliner-table';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const col of COLUMNS) {
      const th = document.createElement('th');
      th.textContent = col.label;
      th.addEventListener('click', () => this.sortBy(col.key));
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    let rows = this.project.childrenOf(parentId);
    if (this.sortKey) {
      rows = [...rows].sort((a, b) => this.compare(a, b));
    }
    for (const node of rows) tbody.appendChild(this.renderRow(node, 0));
    table.appendChild(tbody);
    this.container.appendChild(table);
  }

  compare(a, b) {
    const av = this.cellValue(a);
    const bv = this.cellValue(b);
    const cmp = String(av).localeCompare(String(bv));
    return this.sortAsc ? cmp : -cmp;
  }

  cellValue(node) {
    if (this.sortKey === 'words') return wordCount(this.project.content(node.id));
    return node[this.sortKey] || '';
  }

  sortBy(key) {
    if (this.sortKey === key) this.sortAsc = !this.sortAsc;
    else { this.sortKey = key; this.sortAsc = true; }
    this.render();
  }

  renderRow(node, depth) {
    const tr = document.createElement('tr');
    tr.dataset.id = node.id;
    tr.draggable = true;
    tr.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/node-id', node.id));
    tr.addEventListener('dragover', (e) => e.preventDefault());
    tr.addEventListener('drop', (e) => {
      e.preventDefault();
      const srcId = e.dataTransfer.getData('text/node-id');
      if (srcId && srcId !== node.id) this.project.moveNode(srcId, { beforeId: node.id });
      this.render();
    });

    const cells = {
      title: node.title || 'Untitled',
      synopsis: node.synopsis || '',
      label: node.label || 'None',
      status: node.status || 'To Do',
      words: wordCount(this.project.content(node.id)),
      target: node.wordTarget || 0,
    };
    for (const col of COLUMNS) {
      const td = document.createElement('td');
      if (col.key === 'title') td.style.paddingLeft = `${depth * 12}px`;
      td.textContent = cells[col.key];
      tr.appendChild(td);
    }
    return tr;
  }
}