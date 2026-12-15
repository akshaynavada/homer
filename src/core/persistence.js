// Persistence adapters (BUILD_SPEC F1, Q5). One core, two adapters:
//  - web: IndexedDB via y-indexeddb's IndexeddbPersistence
//  - desktop: the same IndexedDB path works inside Electron/Tauri webviews;
//    a SQLite adapter is stubbed behind the same interface so a Tauri build
//    can swap it in without touching the app code.
//
// The adapter only needs two things: persist Y.Doc updates, and load them back.

let IndexeddbPersistence;
try {
  ({ IndexeddbPersistence } = await import('y-indexeddb'));
} catch {
  // Non-browser environments (node tests) skip real persistence.
  IndexeddbPersistence = null;
}

export class Persistence {
  constructor(project, { name = 'homer', adapter = 'indexeddb' } = {}) {
    this.project = project;
    this.adapter = adapter;
    this.persistence = null;
    if (IndexeddbPersistence) {
      this.persistence = new IndexeddbPersistence(name, project.doc);
    }
  }

  // Resolve once the local store has loaded (or immediately if unavailable).
  whenReady() {
    if (!this.persistence) return Promise.resolve();
    return this.persistence.whenReady().catch(() => {});
  }

  destroy() {
    if (this.persistence) this.persistence.destroy();
  }
}

// SQLite adapter placeholder: a Tauri build would implement syncToSQLite()
// by forwarding Y.U.update bytes to the Rust side. Kept as a no-op hook so the
// web build never depends on it, but the seam exists for desktop.
export function createSQLiteAdapter(_project) {
  return {
    name: 'sqlite',
    available: false,
    append() {},
    load() { return Promise.resolve(null); },
  };
}