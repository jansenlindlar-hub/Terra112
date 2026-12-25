// Der Werkzeugfaden: rechnet Töne, Räume, Geräusche, Noten und Lieder neben dem Bild her, damit nichts stockt.
// Aufträge und Antworten: { id, tu, …}. Gesprochen wird mit ihm nur über werkbank.js.

import { probe, lage } from './instrumente.js';
import { raumantwort, same } from './dsp.js';
import { RAEUME } from './stile.js';
import { noten } from './satz.js';
import { zuechte } from './komponist.js';
import { GERAEUSCHE, geraeusch } from './geraeusche.js';
import { BAURAEUME, UNTERRAEUME } from './raeume.js';
import { singe } from './lied.js';
import { chor, richtfest } from './gemeinsam.js';

/** Alles, was der Faden kann. Dieselben Zeilen laufen ohne Faden im Hauptprogramm (alte Geräte) */
export const TU = {
  ton: ({ i, p, m }) => { const G = probe(i, p, lage(i, m)); return [{ D: G.D, sr: G.sr, f: G.f, a: G.a, b: G.b, los: G.los }, G.D.map((d) => d.buffer)]; },
  raum: ({ name, sr, gross = 1 }) => { const o = RAEUME[name] || UNTERRAEUME[name] || BAURAEUME[name] || RAEUME.saal, q = gross === 1 ? o : { ...o, t: o.t * gross ** 0.6, vor: o.vor * gross, masse: o.masse?.map((x) => x * gross ** 0.7) }, D = raumantwort(sr, q, same(name) % 1000); return [{ D, sr }, D.map((d) => d.buffer)]; },
  geraeusch: ({ name, v }) => { if (!GERAEUSCHE[name]) return [null, []]; const G = geraeusch(name, v); return [G, G.D.map((d) => d.buffer)]; },
  noten: ({ g }) => { const P = noten(g), n = P.N.length, F = new Float32Array(n * 6); P.N.forEach((q, k) => { F.set(q, k * 6); F[k * 6 + 5] = P.enden[k]; }); return [{ dauer: P.dauer, spuren: P.spuren, F, teile: P.teile.map(({ b, v, a, e, kraft }) => ({ b, v, a, e, kraft })), akkorde: P.akkorde.map(({ t, e, grund, toene }) => ({ t, e, grund, toene })) }, [F.buffer]]; },
  zuechte: (o) => [zuechte(o), []],
  lied: (o) => { const L = singe(o); return [L, [L.d.buffer]]; },
  chor: (o) => { const L = chor(o); return [L, [L.d.buffer]]; },
  richtfest: (o) => { const G = richtfest(o); return [G, G.D.map((d) => d.buffer)]; },
};
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) globalThis.onmessage = ({ data: q }) => { try { const [w, U] = TU[q.tu](q); globalThis.postMessage({ id: q.id, w }, U); } catch (e) { globalThis.postMessage({ id: q.id, fehler: String(e?.message || e) }); } };
