// Search (BUILD_SPEC F12): project-wide find/replace across all sections,
// plus a Quick Search palette (Cmd/Ctrl+K) that filters by title or body text.

import { wordCount } from '../core/schema.js';

function allNodes(project) {
  const out = [];
  const visit = (id) => {
    out.push(id);
    for (const child of project.childrenOf(id)) visit(child.id);
  };
  const roots = project.meta.get('roots');
  if (roots) for (const id of roots.values()) visit(id);
  return out;
}

// Returns [{nodeId, matchStart, matchEnd, line}] for every case-insensitive hit.
export function search(project, query) {
  const q = String(query || '').toLowerCase();
  if (!q) return [];
  const results = [];
  for (const id of allNodes(project)) {
    const text = project.content(id);
    const lower = text.toLowerCase();
    let idx = lower.indexOf(q);
    while (idx !== -1) {
      const lineStart = text.lastIndexOf('\n', idx) + 1;
      results.push({
        nodeId: id,
        matchStart: idx,
        matchEnd: idx + q.length,
        line: text.slice(lineStart, text.indexOf('\n', idx) === -1 ? text.length : text.indexOf('\n', idx)),
      });
      idx = lower.indexOf(q, idx + q.length);
    }
  }
  return results;
}

export function replaceAll(project, query, replacement) {
  const q = String(query || '');
  if (!q) return 0;
  let count = 0;
  for (const id of allNodes(project)) {
    const text = project.content(id);
    const re = new RegExp(escapeRe(q), 'gi');
    const next = text.replace(re, replacement);
    if (next !== text) {
      project.applyTextChange(id, text, next);
      count += 1;
    }
  }
  return count;
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Quick Search palette: filter binder nodes by title or body text.
export function quickFilter(project, query) {
  const q = String(query || '').toLowerCase();
  if (!q) return allNodes(project);
  return allNodes(project).filter((id) => {
    const node = project.getNode(id);
    if (!node) return false;
    return (node.title || '').toLowerCase().includes(q) ||
      project.content(id).toLowerCase().includes(q);
  });
}