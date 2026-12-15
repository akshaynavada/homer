// Backups (BUILD_SPEC F16): automatic snapshot-style backups on a rolling
// schedule (hourly / daily / weekly), keep-last-N, optional user-triggered backup.

const DAY = 24 * 60 * 60 * 1000;

export function nextBackupDue(project, now = Date.now()) {
  const interval = project.meta.get('backupInterval') || 'hourly';
  const last = Number(project.meta.get('lastBackup') || 0);
  const periods = { hourly: 60 * 60 * 1000, daily: DAY, weekly: 7 * DAY };
  return last + (periods[interval] || DAY) <= now;
}

// Called on app start and on a timer; also called after edits settle.
export function maybeBackup(project, now = Date.now()) {
  if (!nextBackupDue(project, now)) return null;
  return createBackup(project, now);
}

export function createBackup(project, now = Date.now()) {
  const id = project.makeBackup(`Backup ${new Date(now).toISOString()}`);
  project.meta.set('lastBackup', now);
  pruneBackups(project);
  return id;
}

// Rolling retention: keep at most `keep` most recent backups.
export function pruneBackups(project, keep = 10) {
  const snaps = [...project.snapshots.entries()]
    .filter(([, s]) => s.name?.startsWith('Backup '))
    .sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  for (const [id] of snaps.slice(keep)) project.snapshots.delete(id);
}

export function restoreBackup(project, backupId) {
  const snap = project.snapshots.get(backupId);
  if (!snap) return false;
  // Restore every node's text from the backup.
  for (const [id, text] of Object.entries(snap.text || {})) {
    if (project.getNode(id)) project.applyTextChange(id, project.content(id), text);
  }
  return true;
}