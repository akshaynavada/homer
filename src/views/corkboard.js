// Corkboard view (BUILD_SPEC F7): one card per document showing title +
// synopsis, draggable to reorder (writes orderKey through the CRDT), with
// a colour stripe from the node's label colour.

import { LABELS } from '../core/schema.js';

const LABEL_COLORS = {
  None: 'transparent',
  Red: '#e5484d',
  Orange: '#f76b15',
  Yellow: '#ffb224',
  Green: '#30a46c',
  Blue: '#3b82f6',
  Purple: '#8e4ec6',
};

export class CorkboardView {
  constructor(container, project) {
    this.container = container;
    this.project = project;
  }

  render(parentId = null) {
    this.container.innerHTML = '';
    this.container.classList.add('corkboard');
    const cards = this.project.childrenOf(parentId).filter((n) => n.type === 'document');
    for (const node of cards) {
      this.container.appendChild(this.renderCard(node));
    }
  }

  renderCard(node) {
    const card = document.createElement('div');
    card.className = 'corkboard-card';
    card.dataset.id = node.id;
    card.draggable = true;

    const stripe = document.createElement('div');
    stripe.className = 'corkboard-stripe';
    stripe.style.background = LABEL_COLORS[node.label] || 'transparent';
    card.appendChild(stripe);

    const title = document.createElement('div');
    title.className = 'corkboard-title';
    title.textContent = node.title || 'Untitled';
    card.appendChild(title);

    const synopsis = document.createElement('textarea');
    synopsis.className = 'corkboard-synopsis';
    synopsis.value = node.synopsis || '';
    synopsis.placeholder = 'Synopsis…';
    synopsis.addEventListener('change', () => {
      // Write synopsis back through the CRDT so it persists + syncs.
      const meta = this.project.nodes.get(node.id);
      if (meta) meta.set('synopsis', synopsis.value);
    });
    card.appendChild(synopsis);

    card.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/node-id', node.id));
    card.addEventListener('dragover', (e) => e.preventDefault());
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      const srcId = e.dataTransfer.getData('text/node-id');
      if (srcId && srcId !== node.id) {
        this.project.moveNode(srcId, { beforeId: node.id });
        this.render(node.parentId || null);
      }
    });
    return card;
  }
}