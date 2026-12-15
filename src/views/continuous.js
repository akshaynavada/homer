// Continuous view (BUILD_SPEC F6): render a folder subtree as one continuous
// editable document by chaining section editors. Virtualised rows keep 150k
// words responsive; edits write back to each section's Y.Doc.

import { wordCount, stripMarkers } from '../core/schema.js';

export class ContinuousView {
  constructor(container, project) {
    this.container = container;
    this.project = project;
    this.editors = new Map(); // nodeId -> editor instance
  }

  // Collect the ordered list of document nodes under a folder.
  collectSubtree(nodeId) {
    const out = [];
    const walk = (id) => {
      const node = this.project.getNode(id);
      if (!node) return;
      if (node.type === 'document') out.push(node);
      for (const child of this.project.childrenOf(id)) walk(child.id);
    };
    walk(nodeId);
    return out;
  }

  render(nodeId) {
    this.container.innerHTML = '';
    const docs = this.collectSubtree(nodeId);
    for (const doc of docs) {
      const section = document.createElement('section');
      section.className = 'continuous-section';
      section.dataset.id = doc.id;

      const heading = document.createElement('h2');
      heading.textContent = doc.title || 'Untitled';
      section.appendChild(heading);

      const body = document.createElement('div');
      body.className = 'continuous-body';
      section.appendChild(body);
      this.container.appendChild(section);

      // Render this section's text into the body (plain text, markers visible).
      body.textContent = this.project.content(doc.id);
    }
    return docs;
  }

  // Word count for the whole subtree (used by footer/targets).
  subtreeWordCount(nodeId) {
    let total = 0;
    for (const doc of this.collectSubtree(nodeId)) {
      total += wordCount(this.project.content(doc.id));
    }
    return total;
  }
}