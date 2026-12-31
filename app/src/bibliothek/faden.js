// Der Faden der Bibliothek: Hier wird gepackt, gelesen, verglichen und aufgeräumt, ohne das Bild zu stören. Er kennt die Datenbank
// der App und sonst nichts – kein Netz, keine Seite.

import { Lager } from './lager.js';
import { dienst } from './dienst.js';

for (const k of ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts']) { try { Object.defineProperty(self, k, { value: undefined, writable: false, configurable: false }); } catch { /* gibt es hier nicht */ } }
const lager = new Lager({ melde: (k) => self.postMessage({ neu: k }) });
self.onmessage = async ({ data: { id, tu, a } }) => { let zuletzt = 0; const weit = (x) => { const t = Date.now(); if (t - zuletzt > 80 || x >= 1) { zuletzt = t; self.postMessage({ id, weit: x }); } }; try { self.postMessage({ id, w: await dienst(lager, tu, a, weit, self.indexedDB) }); } catch (e) { self.postMessage({ id, f: String(e?.message || e).slice(0, 200) }); } };
