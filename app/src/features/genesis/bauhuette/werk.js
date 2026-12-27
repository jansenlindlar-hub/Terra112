// Der Rechenfaden der Bauhütte: Hier werden Entwürfe ausgeführt, damit das Bild dabei nicht stockt.

import { baue } from './entwuerfe.js';

let werke = null;
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  globalThis.onmessage = ({ data: m }) => {
    if (m.werke) { werke = m.werke; return; } let r = null; const mit = [], ab = performance.now(); try { let alt = null; if (m.o.ga) { const q = baue(m.o.ga.g, { ...m.o, werke }); alt = q.h.subarray(0, Math.ceil(m.o.ga.f * q.h.length)); } r = baue(m.g, { ...m.o, alt, werke }); for (const k of ['p', 'n', 'c', 's', 'm', 'b', 'i', 'j', 'zi', 'zj', 'h']) mit.push(r[k].buffer); } catch (e) { console.info('[genesis] Bauhütte', String(e?.stack || e)); }
    globalThis.postMessage({ nr: m.nr, r, ms: performance.now() - ab }, mit);
  };
}
