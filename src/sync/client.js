// Sync client (BUILD_SPEC F17): connect to a sync server, exchange Yjs updates.
// Uses y-websocket-style awareness; the server here is the reference implementation
// in sync/server.js. Transport is pluggable (WebSocket or polling fetch).

import * as Y from 'yjs';

export class SyncClient {
  constructor(project, { url = null } = {}) {
    this.project = project;
    this.url = url;
    this.connected = false;
    this.ws = null;
    this._onUpdate = (update) => {
      // Apply remote updates without re-broadcasting them.
      Y.applyUpdate(this.project.doc, update, 'remote');
    };
  }

  connect(url = this.url) {
    this.url = url;
    if (typeof WebSocket === 'undefined') return Promise.resolve(false);
    this.ws = new WebSocket(url);
    this.ws.binaryType = 'arraybuffer';
    this.ws.onopen = () => { this.connected = true; this._sync(); };
    this.ws.onclose = () => { this.connected = false; };
    this.ws.onmessage = (evt) => {
      Y.applyUpdate(this.project.doc, new Uint8Array(evt.data), 'remote');
    };
    // Broadcast local updates.
    this.project.doc.on('update', (update, origin) => {
      if (origin === 'remote') return;
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(update);
      }
    });
    return new Promise((resolve) => {
      if (this.ws) this.ws.onopen = () => { this.connected = true; this._sync(); resolve(true); };
    });
  }

  _sync() {
    // Ask the server for anything it has that we don't.
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'sync-step-2', query: '' }));
    }
  }

  disconnect() {
    if (this.ws) this.ws.close();
    this.connected = false;
  }
}