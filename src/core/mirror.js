// Open-format mirror export (BUILD_SPEC F1, step 3).
// After each checkpoint, write a human-readable Markdown + JSON mirror
// of the project so the user always owns a portable copy.

import { stripMarkers, wordCount } from './schema.js';

export function exportMarkdown(project) {
  const lines = [];
  const visit = (nodeId, depth) => {
    const node = project.getNode(nodeId);
    if (!node) return;
    const heading = '#'.repeat(Math.min(depth + 1, 6));
    lines.push(`${heading} ${node.title}`);
    if (node.synopsis) lines.push(`> ${node.synopsis}`);
    const text = project.content(nodeId);
    if (text) lines.push(text);
    for (const child of project.childrenOf(nodeId)) {
      visit(child.id, depth + 1);
    }
  };
  const roots = project.meta.get('roots');
  if (roots) {
    for (const name of ['Draft', 'Research', 'Trash']) {
      const id = roots.get(name);
      if (id) visit(id, 0);
    }
  }
  return lines.join('\n\n');
}

export function exportJSON(project) {
  const nodes = [];
  const visit = (nodeId) => {
    const node = project.getNode(nodeId);
    if (!node) return;
    nodes.push({
      id: node.id,
      title: node.title,
      type: node.type,
      parentId: node.parentId,
      synopsis: node.synopsis || '',
      label: node.label || 'None',
      status: node.status || 'To Do',
      wordTarget: node.wordTarget || 0,
      orderKey: node.orderKey,
      text: project.content(nodeId),
    });
    for (const child of project.childrenOf(nodeId)) visit(child.id);
  };
  const roots = project.meta.get('roots');
  if (roots) for (const id of roots.values()) visit(id);
  return JSON.stringify({ title: project.meta.get('title') || 'Untitled', nodes }, null, 2);
}

// Write mirror files to disk (Electron/Tauri) or trigger a download (web).
export async function writeMirrorFiles(project) {
  const md = exportMarkdown(project);
  const json = exportJSON(project);
  if (typeof window !== 'undefined' && window.__TAURI__) {
    // Tauri desktop: write to user-chosen output folder
    const { save } = await import('@tauri-apps/api/dialog');
    const { writeTextFile } = await import('@tauri-apps/api/fs');
    const path = await save({ defaultPath: 'project.md', filters: [{ name: 'Markdown', extensions: ['md'] }] });
    if (path) await writeTextFile(path, md);
  } else {
    // Web: trigger browser download
    triggerDownload('project.md', md, 'text/markdown');
    triggerDownload('project.json', json, 'application/json');
  }
}

function triggerDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}