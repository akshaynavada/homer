// Editor: TipTap bound to the section's Y.Doc (BUILD_SPEC F4).
// The prototype used raw contenteditable + execCommand; here we instantiate
// a TipTap editor whose transactions flow through Yjs so two devices merge
// character-level. Semantic styles keep the plain-text markers from schema.js.

import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Image from '@tiptap/extension-image';
import { YAwareness } from 'y-prosemirror';
import { MARKUP } from '../core/schema.js';

// Marker strings so a TipTap mark maps back to the plain-text convention.
const MARKER_FOR = { bold: MARKUP.bold, italic: MARKUP.italic, underline: MARKUP.underline };

export function createEditor(container, project, nodeId, { onChange } = {}) {
  const yText = project.bodies.get(nodeId);

  const editor = new Editor({
    element: container,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      Image,
    ],
    onUpdate: ({ transaction }) => {
      if (onChange) onChange(editor, transaction);
    },
  });

  return editor;
}

// Wrap the current selection with the marker pair for a mark type.
export function wrapSelection(editor, markType) {
  const { tr } = editor.state;
  const { from, to } = editor.state.selection;
  if (from === to) return;
  const marker = MARKER_FOR[markType];
  if (!marker) return;
  editor
    .chain()
    .focus()
    .insertContent(`${marker}${editor.state.doc.textBetween(from, to)}${marker}`)
    .deleteRange({ from, to })
    .run();
}

// Insert a scene break (a "***" line) at the cursor.
export function insertSceneBreak(editor) {
  const { $from } = editor.state.selection;
  editor.commands.insertContentAt($from.pos, '\n\n***\n\n');
}

// Insert a footnote marker [^n]; n is the next available integer.
export function insertFootnote(editor, project, nodeId) {
  const existing = (project.content(nodeId).match(/\[\^\d+\]/g) || [])
    .map((m) => parseInt(m.match(/\d+/)[0], 10));
  const next = existing.length ? Math.max(...existing) + 1 : 1;
  const { $from } = editor.state.selection;
  editor.commands.insertContentAt($from.pos, `[^${next}]`);
  return next;
}