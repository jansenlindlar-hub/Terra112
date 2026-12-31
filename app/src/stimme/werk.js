// Die Sprechwerkstatt: macht aus Lautschrift hörbare Sprache, in einem eigenen Faden, damit das Bild nicht stockt.
//
// In der App liegen (assets/library/stimme): die deutsche Stimme mit einer Frau, einem Mann und zwölf Stimmungen (de.onnx, voca.js), die natürliche
// Stimme für Computer (natur/, natur.js), die englische mit Hunderten Sprechern und die beiden deutschen Stimmen bis 0.22. Gerechnet wird auf dem Gerät; ins Netz geht nichts.

import { lautspur } from '../figur/sprechen.js';
import { STIMMEN } from './stimmen.js';
import { fluestern, heller, maechtig, putze, sanft, unheimlich } from './klang.js';
import { hoere, umtasten } from '../figur/hoeren.js';
import { RATE, oeffneNatur, sprichNatur } from './natur.js';
import { RATE as RATE_DE, STIMMUNG, sprichVoca } from './voca.js';

let ort = null, base = '', einzeln = false, offen = new Map(), reihe = Promise.resolve();
const nummern = {}; for (const [k, s] of Object.entries(STIMMEN)) { const N = s.nr.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)); nummern[k] = new Map([...s.laute].map((c, i) => [c, N[i]])); }

async function laufzeit() { if (!ort) { ort = await import(new URL('ort.wasm.min.mjs', base).href); ort.env.wasm.numThreads = globalThis.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) >> 1)) : 1; ort.env.wasm.wasmPaths = base; ort.env.logLevel = 'error'; } return ort; }
async function lade(k) {
  let s = offen.get(k); if (s) return s; if (k === 'natur') { s = laufzeit().then((o) => oeffneNatur(o, async (n) => { const r = await fetch(new URL(`natur/${n}`, base)); if (!r.ok) throw new Error('Die natürliche Stimme fehlt'); return new Uint8Array(await r.arrayBuffer()); })); offen.set(k, s); s.catch(() => offen.delete(k)); return s; } if (einzeln) for (const [n, a] of [...offen]) { offen.delete(n); try { await (await a).release(); } catch { /* war nicht offen */ } } s = (async () => { await laufzeit(); const r = await fetch(new URL(`${k}.onnx`, base)); if (!r.ok) throw new Error(`Stimme ${k} fehlt`); return ort.InferenceSession.create(k === 'de' ? new Uint8Array(await r.arrayBuffer()) : mitDauer(new Uint8Array(await r.arrayBuffer())), { executionProviders: ['wasm'], graphOptimizationLevel: 'disabled' /* gleich schnell, aber 60 MB weniger: „all“ rechnet die Gewichte vorab auf doppelte Größe um */ }); })(); offen.set(k, s); s.catch(() => offen.delete(k)); return s;
}

/** Das Modell entscheidet im Inneren, wie lange jeder Laut dauert, verrät es aber nicht. Hier wird dieser Wert als zweite Ausgabe eingetragen; gerechnet wird genau wie vorher. Danach weiß TERRA auf das Tausendstel, wann welcher Laut kommt */
const DAUER = '/Ceil_output_0';
export function mitDauer(b) {
  const liesZahl = (i) => { let r = 0, s = 0, c; do { c = b[i++]; r += (c & 127) * 2 ** s; s += 7; } while (c > 127); return [r, i]; }; let i = 0; while (i < b.length) { const an = i, [k, j] = liesZahl(i); if ((k & 7) === 0) { i = liesZahl(j)[1]; continue; } if ((k & 7) !== 2) return b; const [l, ab] = liesZahl(j); if (k >> 3 !== 7) { i = ab + l; continue; }
    const name = [...DAUER].map((c) => c.charCodeAt(0)), dazu = Uint8Array.from([0x62, name.length + 8, 0x0a, name.length, ...name, 0x12, 4, 0x0a, 2, 0x08, 1]), n = l + dazu.length, v = []; for (let x = n; ;) { const c = x % 128; x = Math.floor(x / 128); v.push(x ? c | 128 : c); if (!x) break; } const kopf = [...b.subarray(an, j), ...v], aus = new Uint8Array(b.length + dazu.length + kopf.length - (ab - an)); aus.set(b.subarray(0, an)); aus.set(kopf, an); let o = an + kopf.length; aus.set(b.subarray(ab, ab + l), o); o += l; aus.set(dazu, o); o += dazu.length; aus.set(b.subarray(ab + l), o); return aus; } return b;
}
/** Zeiten je Laut in Sekunden der fertigen Aufnahme. teile: [[Zeichen, Stelle in der Eingabe]] */
const VERSATZ = { de_f: -0.04 }; // gemessen an 80 Sätzen: Die deutsche Frauenstimme klingt 40 ms früher, als ihr Modell angibt
function spurVon(D, teile, sr, roh, a, stimme) { if (!D) return null; const E = new Float64Array(D.length + 1); for (let i = 0; i < D.length; i++) E[i + 1] = E[i] + D[i]; const k = roh / (E[D.length] || 1), ab = a.ab || 0, v = VERSATZ[stimme] || 0, zeit = (x) => (x * k - ab) / sr + v, mitte = (i) => (E[i] + E[i + 1]) / 2; return lautspur(teile.map(([c, i]) => [c, zeit(i > 1 ? mitte(i - 1) : E[i]), zeit(i + 1 < D.length - 1 ? mitte(i + 1) : E[i + 1])])); }

/** Was nach dem Sprechen geschieht. m: { stimme (der alte deutsche Mann ist dumpfer aufgenommen als die anderen), fluestern, grusel: Flüstern der Tiefe, echt: schon geflüstert, tief: 0…1, hoehe } – Lautheit für alle gleich */
export function bearbeite(a, sr, m) { if (m.tief) return putze(maechtig(sanft(a, sr), sr, m.hoehe || 0.74, m.tief), sr, -16.5, { nach: 0.12 }); if (m.grusel) return putze(unheimlich(a, sr, { echt: m.echt }), sr, -21, { vor: 0.4, nach: 0.2 }); if (m.fluestern) return putze(fluestern(a, sr), sr, -21); return putze(sanft(m.stimme === 'de_m' ? heller(a, sr, 4) : a, sr), sr, -18); }

/** Wie lange das Rechnen im Verhältnis zum fertigen Ton dauert (gleitend). Wird es knapp, genügen weniger Schritte; reicht auch das nicht, meldet die Werkstatt es, und die kleinere Stimme übernimmt */
let schritte = 6, faktor = 0;
async function sprichFrei(m) {
  const N = await lade('natur'); if (m.id <= abbruch) return; const t = performance.now(), roh = await sprichNatur(N, m.text, { v: m.sid, l: m.lang, tempo: 1.05 / (m.laenge || 1), schritte, halt: () => m.id <= abbruch }); if (!roh) return; const ms = performance.now() - t, f = ms / 1000 / (roh.length / RATE); faktor = faktor ? faktor * 0.6 + f * 0.4 : f; if (faktor > 0.95 && schritte > 4) { schritte = 4; faktor *= 0.7; }
  const k = m.tief || m.grusel || m.fluestern, sr = k ? RATE / 2 : RATE, a = bearbeite(k ? umtasten(roh, RATE, sr) : roh, sr, m); let spur = null; try { spur = hoere({ getChannelData: () => a, sampleRate: sr }); } catch { /* dann bewegt sich der Mund nach der Lautstärke */ } self.postMessage({ t: 'ton', id: m.id, sr, a, spur, ms, faktor, schritte }, [a.buffer]);
}
/** Die deutsche Stimme: jeder Satz für sich, in seiner Stimmung, dazwischen eine Atempause. m.saetze: [{ laute, stimmung, pause }] */
async function sprichDeutsch(m) {
  const s = await lade('de'), sr = RATE_DE, T = [], Z = []; let n = 0; const t = performance.now(); for (const [i, x] of m.saetze.entries()) { if (m.id <= abbruch) return; const r = await sprichVoca(ort, s, x.laute, { mann: m.sid, tempo: 1 / (m.laenge || 1), hoehe: m.ton || 0, melodie: m.melodie || 1, stimmung: STIMMUNG[x.stimmung] ?? 0 }), a = beschnitten(r.ton, sr); T.push([n, a.a]); for (const [c, von, bis] of r.zeiten) for (const y of zuLauten(c, von, bis)) Z.push([y[0], y[1] - a.ab / sr + n / sr, y[2] - a.ab / sr + n / sr]); n += a.a.length + (i < m.saetze.length - 1 ? Math.round(x.pause * sr) : 0); }
  const roh = new Float32Array(n); for (const [i, a] of T) roh.set(a, i); const a = bearbeite(roh, sr, m), ab = a.ab || 0; let spur = null; try { spur = lautspur(Z.map(([c, x, y]) => [c, x - ab / sr, y - ab / sr])); } catch { /* dann bewegt sich der Mund nach der Lautstärke */ } self.postMessage({ t: 'ton', id: m.id, sr, a, spur, ms: performance.now() - t }, [a.buffer]);
}
/** Stille am Anfang und am Ende eines Satzes weg; ab: so viele Werte fehlen vorn */
function beschnitten(a, sr) { let m = 0; for (const x of a) m = Math.max(m, Math.abs(x)); const h = m * 0.015; let i = 0, j = a.length; while (i < j && Math.abs(a[i]) < h) i++; while (j > i && Math.abs(a[j - 1]) < h) j--; i = Math.max(0, i - Math.round(sr * 0.02)); j = Math.min(a.length, j + Math.round(sr * 0.05)); return { a: a.slice(i, j), ab: i }; }
/** Doppellaute und Verschmolzenes in einzelne Laute, für die Lippen */
const zuLauten = (c, a, e) => { const L = [...c].filter((x) => x !== 'ː'); if (L.length < 2) return [[L[0] ?? c, a, e]]; const m = a + (e - a) * (c === 'ts' || c === 'pf' ? 0.4 : 0.58); return [[L[0], a, m], [L[1], m, e]]; };
async function sprich(m) {
  if (m.stimme === 'natur') return sprichFrei(m); if (m.stimme === 'de') return sprichDeutsch(m);
  const S = STIMMEN[m.stimme], M = nummern[m.stimme], s = await lade(m.stimme); if (m.id <= abbruch) return; const ids = [1], teile = []; for (const ch of m.laute.normalize('NFC')) { const n = M.get(ch); teile.push([ch, ids.length + 1]); if (n !== undefined) ids.push(0, n); else for (const c of ch.normalize('NFD')) { const q = M.get(c); if (q !== undefined) ids.push(0, q); } } ids.push(0, 2);
  const T = ort.Tensor, f = { input: new T('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), input_lengths: new T('int64', BigInt64Array.from([BigInt(ids.length)]), [1]), scales: new T('float32', Float32Array.from([S.rausch * (m.leben ?? 1), m.laenge || 1, S.w]), [3]) }; if (S.mehr) f.sid = new T('int64', BigInt64Array.from([BigInt(m.sid | 0)]), [1]);
  const t = performance.now(), r = await s.run(f); const roh = r.output || r[s.outputNames[0]], a = bearbeite(roh.data, S.sr, m); let spur = null; try { spur = spurVon(r[DAUER]?.data, teile, S.sr, roh.data.length, a, m.stimme); } catch { /* dann bewegt sich der Mund nach der Lautstärke */ } self.postMessage({ t: 'ton', id: m.id, sr: S.sr, a, spur, ms: performance.now() - t }, [a.buffer]);
}
let abbruch = 0;
if (typeof self !== 'undefined') self.onmessage = ({ data: m }) => {
  if (m.t === 'start') { base = m.base; einzeln = !!m.einzeln; }
  if (m.t === 'lade') reihe = reihe.then(() => lade(m.stimme)).then(() => self.postMessage({ t: 'da', stimme: m.stimme })).catch((e) => self.postMessage({ t: 'fehler', stimme: m.stimme, text: String(e?.message || e) }));
  if (m.t === 'sprich') reihe = reihe.then(() => sprich(m)).catch((e) => self.postMessage({ t: 'fehler', id: m.id, stimme: m.stimme, text: String(e?.message || e) }));
  if (m.t === 'weg') reihe = reihe.then(async () => { for (const s of offen.values()) { try { const x = await s; (x.release || x.frei).call(x); } catch { /* war nicht offen */ } } offen = new Map(); });
};
