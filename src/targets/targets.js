// Targets & counts (BUILD_SPEC F11): project word target + per-document
// targets, live word count in the footer, and per-document progress bars.

import { wordCount } from '../core/schema.js';

export function projectWordCount(project) {
  let total = 0;
  const visit = (id) => {
    total += wordCount(project.content(id));
    for (const child of project.childrenOf(id)) visit(child.id);
  };
  const roots = project.meta.get('roots');
  if (roots) for (const id of roots.values()) visit(id);
  return total;
}

export function projectTarget(project) {
  return Number(project.meta.get('target') || 0);
}

export function setProjectTarget(project, n) {
  project.meta.set('target', Math.max(0, Math.floor(n)));
}

// Progress for a single node toward its own target (0..1, capped).
export function nodeProgress(project, nodeId) {
  const node = project.getNode(nodeId);
  if (!node || !node.wordTarget) return null;
  return Math.min(1, wordCount(project.content(nodeId)) / node.wordTarget);
}

// Render a progress bar into a container for a node.
export function renderProgress(project, nodeId, container) {
  const p = nodeProgress(project, nodeId);
  if (p === null) { container.innerHTML = ''; return; }
  const bar = document.createElement('div');
  bar.className = 'target-progress';
  const fill = document.createElement('div');
  fill.className = 'target-progress-fill';
  fill.style.width = `${Math.round(p * 100)}%`;
  bar.appendChild(fill);
  container.appendChild(bar);
}

// Footer: live word count + project target.
export function updateFooter(project, footerEl) {
  const count = projectWordCount(project);
  const target = projectTarget(project);
  footerEl.textContent = target
    ? `${count.toLocaleString()} / ${target.toLocaleString()} words`
    : `${count.toLocaleString()} words`;
}