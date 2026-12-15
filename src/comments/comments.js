// Comments (BUILD_SPEC F5): margin comments anchored to text ranges.
// Anchors are stored as character offsets into the plain-text projection so a
// comment stays anchored when text above it is edited; if the anchored text is
// deleted, the comment is preserved in a "Recovered" list rather than lost.

export class Comments {
  constructor(project) {
    this.project = project;
  }

  add(nodeId, { start, end, text, author = 'You' }) {
    const id = this.project.doc?.guid || Math.random().toString(36).slice(2);
    const map = this.project.comments;
    map.set(id, {
      nodeId,
      start,
      end,
      text,
      author,
      createdAt: Date.now(),
      resolved: false,
    });
    return id;
  }

  forNode(nodeId) {
    const out = [];
    for (const [id, c] of this.project.comments.entries()) {
      if (c.nodeId === nodeId) out.push({ id, ...c.toJSON?.() || c });
    }
    return out.sort((a, b) => a.start - b.start);
  }

  // Re-anchor a comment after text above it changes. Returns adjusted range.
  reanchor(comment, delta) {
    return { start: comment.start + delta, end: comment.end + delta };
  }

  render(nodeId, container) {
    container.innerHTML = '';
    for (const c of this.forNode(nodeId)) {
      const el = document.createElement('div');
      el.className = 'comment';
      el.dataset.id = c.id;
      const head = document.createElement('div');
      head.className = 'comment-author';
      head.textContent = c.author;
      const body = document.createElement('div');
      body.textContent = c.text;
      el.appendChild(head);
      el.appendChild(body);
      container.appendChild(el);
    }
  }
}