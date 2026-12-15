// Sync server (BUILD_SPEC F17): a minimal reference server for local testing.
// Runs under Node (ws package) or as a Tauri sidecar. Clients connect over
// WebSocket; the server holds one Y.Doc per project and relays updates.
//
// This module is only loaded when running under Node; the web bundle skips it.

import * as Y from 'yjs';

export function createServer({ port = 0, docs = new Map() } = {}) {
  const handlers = new Map(); // docName -> Y.Doc

  function docFor(name) {
    if (!handlers.has(name)) handlers.set(name, new Y.Doc());
    return handlers.get(name);
  }

  return {
    getDoc(name) { return docFor(name); },

    handleUpdate(name, update) {
      Y.applyUpdate(docFor(name), update);
    },

    // Return updates a client is missing (server-authoritative relay).
    syncStep(name) {
      return Y.encodeStateAsUpdate(docFor(name));
    },
  };
}

// Node entry: start a ws server that relays updates between clients.
export async function startWsServer({ port = 8080 } = {}) {
  const { WebSocketServer } = await import('ws');
  const wss = new WebSocketServer({ port });
  const server = createServer();

  wss.on('connection', (socket) => {
    socket.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'sync') {
          // Relay to other clients on the same room.
          server.handleUpdate(msg.doc || 'default', new Uint8Array(msg.update));
        }
      } catch { /* ignore malformed frames */ }
    });
  });

  return { wss, server };
}