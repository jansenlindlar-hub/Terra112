// Der Rechenfaden der Bauhütte: Hier werden Entwürfe ausgeführt, damit das Bild dabei nicht stockt.

import { baue } from './entwuerfe.js';
import { festnetz, lasten } from '../../../infinity/festnetz.js';
import { holeEcht } from '../schoepfung/echt.js';

let werke = null;
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  globalThis.onmessage = async ({ data: m }) => {
    if (m.werke) { werke = m.werke; return; } if (m.o.echt?.length) await holeEcht(m.o.echt); let r = null; const mit = [], ab = performance.now(); try { let alt = null; if (m.o.ga) { const q = baue(m.o.ga.g, { ...m.o, werke }); alt = q.h.subarray(0, Math.ceil(m.o.ga.f * q.h.length)); } r = baue(m.g, { ...m.o, alt, werke }); { const q = festnetz(r); q.fest.netz = q.netz; r.fest.neu = q.fest; mit.push(...lasten(q.netz)); } for (const k of ['p', 'n', 'c', 's', 'm', 'b', 'i', 'j', 'zi', 'zj', 'h']) mit.push(r[k].buffer); } catch (e) { console.info('[genesis] Bauhütte', String(e?.stack || e)); }
    globalThis.postMessage({ nr: m.nr, r, ms: performance.now() - ab }, mit);
  };
}
