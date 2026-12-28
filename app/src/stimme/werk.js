// Die Sprechwerkstatt: macht aus Lautschrift hörbare Sprache, in einem eigenen Faden, damit das Bild nicht stockt.
//
// Drei Modelle liegen in der App (assets/library/stimme): eine deutsche Männerstimme mit acht Stimmungen, eine deutsche
// Frauenstimme und ein englisches mit Hunderten Stimmen. Gerechnet wird auf dem Gerät; ins Netz geht nichts.

import { STIMMEN } from './stimmen.js';
import { fluestern, heller, maechtig, putze, sanft, unheimlich } from './klang.js';

let ort = null, base = '', einzeln = false, offen = new Map(), reihe = Promise.resolve();
const nummern = {}; for (const [k, s] of Object.entries(STIMMEN)) { const N = s.nr.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)); nummern[k] = new Map([...s.laute].map((c, i) => [c, N[i]])); }

async function lade(k) {
  let s = offen.get(k); if (s) return s; if (einzeln) for (const [n, a] of [...offen]) { offen.delete(n); try { await (await a).release(); } catch { /* war nicht offen */ } } s = (async () => { if (!ort) { ort = await import(new URL('ort.wasm.min.mjs', base).href); ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = base; ort.env.logLevel = 'error'; } const r = await fetch(new URL(`${k}.onnx`, base)); if (!r.ok) throw new Error(`Stimme ${k} fehlt`); return ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'disabled' /* gleich schnell, aber 60 MB weniger: „all“ rechnet die Gewichte vorab auf doppelte Größe um */ }); })(); offen.set(k, s); s.catch(() => offen.delete(k)); return s;
}

/** Was nach dem Sprechen geschieht. m: { stimme (der deutsche Mann ist dumpfer aufgenommen als die anderen), fluestern, grusel: Flüstern der Tiefe, echt: schon geflüstert, tief: 0…1, hoehe } – Lautheit für alle gleich */
export function bearbeite(a, sr, m) { if (m.tief) return putze(maechtig(sanft(a, sr), sr, m.hoehe || 0.74, m.tief), sr, -16.5, { nach: 0.12 }); if (m.grusel) return putze(unheimlich(a, sr, { echt: m.echt }), sr, -21, { vor: 0.4, nach: 0.2 }); if (m.fluestern) return putze(fluestern(a, sr), sr, -21); return putze(sanft(m.stimme === 'de_m' ? heller(a, sr, 4) : a, sr), sr, -18); }

async function sprich(m) {
  const S = STIMMEN[m.stimme], M = nummern[m.stimme], s = await lade(m.stimme); if (m.id <= abbruch) return; const ids = [1]; for (const ch of m.laute.normalize('NFC')) { const n = M.get(ch); if (n !== undefined) ids.push(0, n); else for (const c of ch.normalize('NFD')) { const q = M.get(c); if (q !== undefined) ids.push(0, q); } } ids.push(0, 2);
  const T = ort.Tensor, f = { input: new T('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), input_lengths: new T('int64', BigInt64Array.from([BigInt(ids.length)]), [1]), scales: new T('float32', Float32Array.from([S.rausch * (m.leben ?? 1), m.laenge || 1, S.w]), [3]) }; if (S.mehr) f.sid = new T('int64', BigInt64Array.from([BigInt(m.sid | 0)]), [1]);
  const t = performance.now(), r = await s.run(f); const a = bearbeite(r[s.outputNames[0]].data, S.sr, m); self.postMessage({ t: 'ton', id: m.id, sr: S.sr, a, ms: performance.now() - t }, [a.buffer]);
}
let abbruch = 0;
if (typeof self !== 'undefined') self.onmessage = ({ data: m }) => {
  if (m.t === 'start') { base = m.base; einzeln = !!m.einzeln; }
  if (m.t === 'lade') reihe = reihe.then(() => lade(m.stimme)).then(() => self.postMessage({ t: 'da', stimme: m.stimme })).catch((e) => self.postMessage({ t: 'fehler', text: String(e?.message || e) }));
  if (m.t === 'sprich') reihe = reihe.then(() => sprich(m)).catch((e) => self.postMessage({ t: 'fehler', id: m.id, text: String(e?.message || e) }));
  if (m.t === 'weg') reihe = reihe.then(async () => { for (const s of offen.values()) { try { (await s).release(); } catch { /* war nicht offen */ } } offen = new Map(); });
};
