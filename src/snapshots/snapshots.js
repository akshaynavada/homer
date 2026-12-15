// Snapshots + Compare (BUILD_SPEC F10): named snapshots of a node's text,
// word-level diff between a snapshot and current text, and restore.

function words(text) {
  return String(text || '').split(/\s+/).filter(Boolean);
}

// Longest-common-subsequence diff over words, rendered as +/- marked lines.
export function diffWords(a, b) {
  const A = words(a);
  const B = words(b);
  // Build an LCS table.
  const m = A.length, n = B.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (A[i] === B[j]) { out.push({ type: 'equal', text: A[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'remove', text: A[i] }); i++; }
    else { out.push({ type: 'add', text: B[j] }); j++; }
  }
  while (i < m) { out.push({ type: 'remove', text: A[i] }); i++; }
  while (j < n) { out.push({ type: 'add', text: B[j] }); j++; }
  return out;
}

export function renderDiff(diff, container) {
  container.innerHTML = '';
  for (const d of diff) {
    const span = document.createElement('span');
    span.className = `diff-${d.type}`;
    span.textContent = d.text + ' ';
    container.appendChild(span);
  }
}

export class Snapshots {
  constructor(project) {
    this.project = project;
  }

  create(nodeId, name) {
    const text = this.project.content(nodeId);
    const id = this.project.snapshots.size.toString(36) || '0';
    this.project.snapshots.set(id, { nodeId, name: name || `Snapshot ${id}`, text, createdAt: Date.now() });
    return id;
  }

  compare(nodeId, snapshotId) {
    const snap = this.project.snapshots.get(snapshotId);
    if (!snap) return [];
    return diffWords(snap.text, this.project.content(nodeId));
  }

  restore(nodeId, snapshotId) {
    const snap = this.project.snapshots.get(snapshotId);
    if (!snap) return false;
    this.project.applyTextChange(nodeId, this.project.content(nodeId), snap.text);
    return true;
  }
}