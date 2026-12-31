// Rechnet für die Werkstatt in einem eigenen Faden: entwerfen, prüfen, „Was, wenn …?“. Kein Netz, kein Speicher, nur Zahlen hinein und heraus.
import { baue, bauplantext, grenzlast, wasWenn } from '../../../../kern/sechs/werkstatt/meister.js';
for (const n of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'WebTransport', 'BroadcastChannel', 'Worker', 'SharedWorker']) try { Object.defineProperty(self, n, { value: undefined, configurable: false }); } catch { /* gibt es hier nicht */ }
const tun = {
  // Mehrere Anläufe mit verschiedenen Startwerten, bis eine Maschine die unabhängige Prüfung besteht
  baue: ({ A, W, anlaeufe = 10, saat = 1, start = null, nr }) => { const spur = []; let kosten = 0, laeufe = 0, pruefungen = 0; for (let i = 0; i < anlaeufe; i++) { const r = baue(A, { W, guthaben: 500, saat: saat * 97 + i, start: i === 0 ? start : null, melde: (z) => postMessage({ nr, zwischen: { anlauf: i + 1, ...z, laeufe: laeufe + z.laeufe, geprueft: pruefungen + z.geprueft } }) }); spur.push(...r.spur.map((s) => ({ ...s, anlauf: i + 1 }))); kosten += r.kosten; laeufe += r.laeufe; pruefungen += r.pruefungen; postMessage({ nr, zwischen: { anlauf: i + 1, laeufe, geprueft: pruefungen, gut: r.geschafft } }); if (r.geschafft) return { geschafft: true, P: r.P, text: bauplantext(r.P), spur, kosten, laeufe, pruefungen, anlaeufe: i + 1 }; } return { geschafft: false, P: spur.at(-1)?.P || null, text: spur.at(-1)?.text || '', spur, kosten, laeufe, pruefungen, anlaeufe }; },
  wasWenn: ({ A, P, W }) => wasWenn(A, P, W), grenze: ({ A, P, W }) => grenzlast(A, P, W),
};
onmessage = ({ data: d }) => { try { postMessage({ nr: d.nr, aus: tun[d.art](d) }); } catch (e) { postMessage({ nr: d.nr, fehler: String(e?.message || e) }); } };
postMessage({ bereit: true });
