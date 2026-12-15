// Toolbar + keyboard commands (BUILD_SPEC F4, step 2).
// Every command dispatches through the CRDT so edits merge across devices.

import { applyInline } from '../core/schema.js';
import { wrapSelection, insertSceneBreak, insertFootnote } from './editor.js';

// Map toolbar data-cmd values to editor actions.
export function runCommand(editor, project, nodeId, cmd) {
  switch (cmd) {
    case 'bold':
      editor.chain().focus().toggleBold().run();
      break;
    case 'italic':
      editor.chain().focus().toggleItalic().run();
      break;
    case 'underline':
      editor.chain().focus().toggleUnderline().run();
      break;
    case 'insertUnorderedList':
      editor.chain().focus().toggleBulletList().run();
      break;
    case 'insertOrderedList':
      editor.chain().focus().toggleOrderedList().run();
      break;
    case 'heading1':
      editor.chain().focus().setNode('heading', { level: 1 }).run();
      break;
    case 'heading2':
      editor.chain().focus().setNode('heading', { level: 2 }).run();
      break;
    case 'heading3':
      editor.chain().focus().setNode('heading', { level: 3 }).run();
      break;
    case 'blockquote':
      editor.chain().focus().toggleBlockquote().run();
      break;
    case 'sceneBreak':
      insertSceneBreak(editor);
      break;
    case 'footnote':
      insertFootnote(editor, project, nodeId);
      break;
    case 'image':
      promptImage(editor);
      break;
    default:
      break;
  }
}

function promptImage(editor) {
  const url = window.prompt('Image URL:', 'https://');
  if (url) editor.chain().focus().setImage({ src: url }).run();
}

// Keyboard shortcuts: mod+b bold, mod+i italic, mod+u underline, mod+shift+7 list,
// mod+shift+8 ordered list, mod+' blockquote.
export function bindKeyboard(editor, project, nodeId) {
  const handler = (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (!mod) return false;
    const key = e.key.toLowerCase();
    if (key === 'b') { editor.chain().focus().toggleBold().run(); return true; }
    if (key === 'i') { editor.chain().focus().toggleItalic().run(); return true; }
    if (key === 'u') { editor.chain().focus().toggleUnderline().run(); return true; }
    return false;
  };
  editor.dom.addEventListener('keydown', (e) => {
    if (handler(e)) e.preventDefault();
  });
}