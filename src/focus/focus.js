// Composition (focus) mode + typewriter scroll (BUILD_SPEC F13).
// Focus mode hides the binder and centers the editor; typewriter scrolling
// keeps the current line vertically centered as you type.

export class FocusMode {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.typewriter = false;
  }

  toggle() {
    this.active = !this.active;
    this.app.root.classList.toggle('focus-mode', this.active);
    return this.active;
  }

  setTypewriter(on) {
    this.typewriter = on;
    this.app.editor?.dom?.classList?.toggle('typewriter', on);
  }

  // Keep the caret line vertically centered while typing.
  onEditorUpdate(editor) {
    if (!this.typewriter || !this.active) return;
    const { view } = editor;
    const { from } = editor.state.selection;
    const coords = view.coordsAtPos(from);
    const container = editor.dom.parentElement;
    const rect = container.getBoundingClientRect();
    const target = rect.top + rect.height / 2;
    const delta = coords.top - target;
    if (Math.abs(delta) > rect.height * 0.25) {
      container.scrollTop += delta;
    }
  }
}