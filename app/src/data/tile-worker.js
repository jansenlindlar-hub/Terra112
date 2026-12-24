// Worker-Einstieg: nimmt Kachel-Aufträge entgegen und liefert fertige Daten.
// Protokoll:
//   → { type: 'init', cfg }                 Quellen, Pakete, Cache
//   → { type: 'configure', cfg }            Quellen zur Laufzeit ändern
//   → { type: 'build', id, job }            job.kind: 'near' | 'far'
//   ← { type: 'done', id, result }  |  { type: 'error', id, message }

import { TileIO } from './tile-io.js';
import { buildNearTile, buildFarTile } from './tile-builder.js';

let io = null;

self.onmessage = async (ev) => {
  const msg = ev.data;
  if (msg.type === 'init') {
    io = new TileIO(msg.cfg);
    self.postMessage({ type: 'ready', offscreen: typeof OffscreenCanvas !== 'undefined' });
    return;
  }
  if (msg.type === 'configure') { io?.configure(msg.cfg); return; }
  if (msg.type === 'build') {
    try {
      const { result, transfer } = msg.job.kind === 'far' ? await buildFarTile(msg.job, io) : await buildNearTile(msg.job, io);
      result.io = { ...io.stats };
      self.postMessage({ type: 'done', id: msg.id, result }, transfer);
    } catch (err) {
      self.postMessage({ type: 'error', id: msg.id, message: String(err?.stack || err) });
    }
  }
};
