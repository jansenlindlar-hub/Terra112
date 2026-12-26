// Der Werkzeugfaden: rechnet Partituren, Ersatztöne, Räume, Geräusche und Lieder neben dem Bild her, damit nichts stockt.
// Aufträge und Antworten: { id, tu, …}. Gesprochen wird mit ihm nur über werkbank.js.

import { probe } from './instrumente.js';
import { raumantwort, same } from './dsp.js';
import { RAEUME } from './stile.js';
import { noten, packe } from './satz.js';
import { geste } from './gesten.js';
import { zuechte } from './komponist.js';
import { GERAEUSCHE, geraeusch } from './geraeusche.js';
import { BAURAEUME, UNTERRAEUME } from './raeume.js';
import { singe } from './lied.js';
import { chor } from './gemeinsam.js';

const gesang = (L) => { const P = L.P && packe(L.P); return [{ d: L.d, sr: L.sr, silben: L.silben, schlaege: L.schlaege, pg: L.pg, P: P && P[0] }, P ? [L.d.buffer, P[1][0]] : [L.d.buffer]]; };
/** Alles, was der Faden kann. Dieselben Zeilen laufen ohne Faden im Hauptprogramm (alte Geräte) */
export const TU = {
  ton: ({ i, m }) => { const G = probe(i, m); return [{ D: G.D, sr: G.sr, f: G.f, a: G.a, b: G.b }, G.D.map((d) => d.buffer)]; },
  raum: ({ name, sr, gross = 1 }) => { const o = RAEUME[name] || UNTERRAEUME[name] || BAURAEUME[name] || RAEUME.saal, q = gross === 1 ? o : { ...o, t: o.t * gross ** 0.6, vor: o.vor * gross, masse: o.masse?.map((x) => x * gross ** 0.7) }, D = raumantwort(sr, q, same(name) % 1000); return [{ D, sr }, D.map((d) => d.buffer)]; },
  geraeusch: ({ name, v }) => { if (!GERAEUSCHE[name]) return [null, []]; const G = geraeusch(name, v); return [G, G.D.map((d) => d.buffer)]; },
  noten: ({ g, land = null }) => packe(noten(g, land), land?.ab ?? null),
  geste: (o) => packe(geste(o)),
  zuechte: (o) => [zuechte(o), []],
  lied: (o) => gesang(singe(o)),
  chor: (o) => gesang(chor(o)),
};
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) globalThis.onmessage = ({ data: q }) => { try { const [w, U] = TU[q.tu](q); globalThis.postMessage({ id: q.id, w }, U); } catch (e) { globalThis.postMessage({ id: q.id, fehler: String(e?.message || e) }); } };
