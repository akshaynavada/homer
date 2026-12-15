// Schema constants and text-model helpers (BUILD_SPEC F1, F9, F11).
// Content is stored as plain text using simple markers so the same
// content exports to Markdown cleanly and round-trips through the editor.

export const NODE_TYPES = { DOCUMENT: 'document', FOLDER: 'folder' };
export const LABELS = ['None', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple'];
export const STATUSES = ['To Do', 'First Draft', 'Drafting', 'Revision', 'Done'];
export const ROOTS = ['Draft', 'Research', 'Trash'];

export const MARKUP = {
  bold: '**',
  italic: '*',
  underline: '__',
};

// Markdown-ish text conventions:
//   "# ", "## ", "### " prefix  -> headings
//   "- " or "1. " prefix      -> list items
//   "> " prefix               -> block quote
//   a line of "***"           -> scene break
//   [^n] inline              -> footnote marker
export function stripMarkers(text) {
  return String(text || '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1$2')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^\[\^\d+\]$/gm, '');
}

export function wordCount(text) {
  const t = stripMarkers(text).trim();
  if (!t) return 0;
  return t.split(/\s+/).length;
}

// Wrap the selected substring with inline markup markers.
export function applyInline(text, start, end, marker) {
  if (start === end) return text;
  const before = text.slice(0, start);
  const sel = text.slice(start, end);
  const after = text.slice(end);
  return before + marker + sel + marker + after;
}

// Parse rendered text back into a structure used by export/import.
export function parseBlocks(text) {
  const lines = String(text || '').split('\n');
  const blocks = [];
  let list = null;
  for (const raw of lines) {
    const line = raw;
    let type = 'paragraph';
    let content = line;
    if (/^\s*#{1,3}\s+/.test(line)) {
      const m = line.match(/^(\s*)(#{1,3})\s+(.*)$/);
      type = 'heading';
      content = m[3];
      blocks.push({ type: 'heading', level: m[2].length, text: content });
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      type = 'list';
      content = line.replace(/^\s*[-*]\s+/, '');
      if (!list) { list = { type: 'list', ordered: false, items: [] }; blocks.push(list); }
      list.items.push(content);
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      type = 'list';
      content = line.replace(/^\s*\d+[.)]\s+/, '');
      if (!list || list.ordered !== true) { list = { type: 'list', ordered: true, items: [] }; blocks.push(list); }
      list.items.push(content);
      continue;
    }
    if (/^>\s?/.test(line)) {
      blocks.push({ type: 'blockquote', text: line.replace(/^>\s?/, '') });
      continue;
    }
    if (/^\s*\*\*\*\s*$/.test(line)) {
      blocks.push({ type: 'sceneBreak' });
      continue;
    }
    list = null;
    blocks.push({ type: 'paragraph', text: line });
  }
  return blocks;
}