// Inspector panel (BUILD_SPEC F9): side panel showing/editing synopsis,
// notes, label (one colour dimension), and status on the selected node.
// Keywords/custom fields are v0.5 and intentionally not built here.

import { LABELS, STATUSES } from '../core/schema.js';

export class InspectorView {
  constructor(container, project) {
    this.container = container;
    this.project = project;
  }

  render(nodeId) {
    this.container.innerHTML = '';
    const node = this.project.getNode(nodeId);
    if (!node) return;

    this.container.appendChild(this.field('Synopsis', 'synopsis', node.synopsis || '', 'textarea'));
    this.container.appendChild(this.field('Notes', 'notes', node.notes || '', 'textarea'));
    this.container.appendChild(this.selectField('Label', 'label', node.label || 'None', LABELS));
    this.container.appendChild(this.selectField('Status', 'status', node.status || 'To Do', STATUSES));
  }

  field(labelText, key, value, kind) {
    const wrap = document.createElement('label');
    wrap.className = 'inspector-field';
    const label = document.createElement('span');
    label.textContent = labelText;
    wrap.appendChild(label);

    const input = document.createElement(kind === 'textarea' ? 'textarea' : 'input');
    input.value = value;
    input.addEventListener('change', () => {
      const meta = this.project.nodes.get(this.currentId);
      if (meta) meta.set(key, input.value);
    });
    wrap.appendChild(input);
    return wrap;
  }

  selectField(labelText, key, value, options) {
    const wrap = document.createElement('label');
    wrap.className = 'inspector-field';
    const label = document.createElement('span');
    label.textContent = labelText;
    wrap.appendChild(label);

    const select = document.createElement('select');
    for (const opt of options) {
      const option = document.createElement('option');
      option.value = opt;
      option.textContent = opt;
      if (opt === value) option.selected = true;
      select.appendChild(option);
    }
    select.addEventListener('change', () => {
      const meta = this.project.nodes.get(this.currentId);
      if (meta) meta.set(key, select.value);
    });
    wrap.appendChild(select);
    return wrap;
  }

  show(nodeId) {
    this.currentId = nodeId;
    this.render(nodeId);
  }
}