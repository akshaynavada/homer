// Import (BUILD_SPEC F15): accept .docx (mammoth), .md and .txt. Splitting rules: a top-level heading becomes a chapter (folder),
// second-level headings become scenes (documents).

import { NODE_TYPES } from '../core/schema.js';

export async function importFile(project, file) {
  const name = file.name || '';
  const lower = name.toLowerCase();
  if (lower.endsWith('.docx')) return importDocx(project, file);
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return importMarkdown(project, file);
  if (lower.endsWith('.txt')) return importText(project, file);
  throw new Error(`Unsupported import format: ${name}`);
}

async function readText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

// Markdown import: '# ' -> chapter, '## ' -> scene.
export function importMarkdown(project, file) {
  return readText(file).then((text) => ingestMarkdown(project, text));
}

export function ingestMarkdown(project, text) {
  const lines = text.split('\n');
  let currentChapter = null;
  let imported = 0;
  for (const line of lines) {
    const m = line.match(/^(#{1,2})\s+(.*)$/);
    if (!m) continue;
    const level = m[1].length;
    const title = m[2].trim();
    if (!title) continue;
    if (level === 1) {
      currentChapter = project.addDocument(title);
      imported++;
    } else if (currentChapter) {
      const scene = project.addDocument(title, currentChapter.id);
      imported++;
    }
  }
  return imported;
}

// DOCX import via mammoth: raw text -> same splitting rules as Markdown.
export async function importDocx(project, file) {
  const mammoth = await import('mammoth');
  const buf = await file.arrayBuffer();
  const result = await mammoth.convertToMarkdown({ arrayBuffer: buf });
  return ingestMarkdown(project, result.value);
}

// Plain text: each blank-line-delimited block becomes a document if it starts
// with '#' markers, else one document per double newline.
export function importText(project, file) {
  return readText(file).then((text) => {
    const imported = ingestMarkdown(project, text);
    if (imported === 0) {
      // No headings: treat paragraphs as scenes under a chapter named after the file.
      const chapter = project.addDocument(file.name.replace(/\.[^.]+$/, ''));
      for (const block of text.split(/\n\s*\n/)) {
        const title = block.split('\n')[0].slice(0, 60).trim() || 'Untitled';
        project.addDocument(title, chapter.id, block);
      }
    }
    return imported;
  });
}
