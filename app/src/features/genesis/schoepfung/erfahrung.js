// Erfahrung: Welche Bauideen haben sich für welche Wirkung bewährt?
//
// Jede Suche des Erfinders (erfinder.js) beginnt mit dem, was früher bei ähnlichen Wünschen gut war, und wandelt es ab, statt bei null zu
// würfeln. Gemerkt wird je Wirkung („klang“, „licht“ …) eine Handvoll verschieden aufgebauter Pläne, ohne den Platz, an dem sie standen.
// Die Neuheit zählt beim Merken nicht mit: Sie hängt davon ab, was zuletzt gebaut wurde, und wird bei jeder Suche frisch benotet.
// Ob es hilft, misst tools/messen/messlatte.mjs, gegen dieselbe Suche ohne Erfahrung in derselben Zeit.

import { WIRKUNGEN, aehnlich, bauart, pruefePlan } from './erfinder.js';

const JE = 4, schluessel = (Z) => (Z.length > 1 ? [[...Z].sort().join('+'), ...Z] : [...Z]);

export class Erfahrung {
  constructor() { this.M = new Map(); this.n = 0; }
  /** N: Einzelnoten (erfinder.js · benote), w: Wert */
  merke(ziele, p, w, N = null) {
    const g = w - (N ? 1.1 * N.neu : 0), A = bauart(p), q = { v: p.v, n: p.n, k: p.k, form: p.form, trag: p.trag, saat: p.saat, gr: p.gr }; this.n++;
    for (const s of schluessel(ziele)) { const L = this.M.get(s) || [], i = L.findIndex((x) => aehnlich(x.a, A) > 0.75); if (i >= 0) { if (L[i].w < g) L[i] = { p: q, a: A, w: g }; } else L.push({ p: q, a: A, w: g }); L.sort((a, b) => b.w - a.w); if (L.length > JE) L.length = JE; this.M.set(s, L); }
  }
  /** Womit die Suche anfängt: erst, was genau diesen Wunsch schon erfüllt hat */
  vorschlag(ziele, form = null) { const L = []; for (const s of schluessel(ziele)) for (const x of this.M.get(s) || []) if ((!form || x.p.form === form) && !L.some((q) => aehnlich(q.a, x.a) > 0.75)) L.push(x); return L.slice(0, 6).map((x) => x.p); }
  zustand() { return { n: this.n, m: Object.fromEntries([...this.M].map(([k, L]) => [k, L.map((x) => [Number(x.w.toFixed(3)), x.p])])) }; }
  static aus(j) { const E = new Erfahrung(); if (!j || typeof j !== 'object' || !j.m || typeof j.m !== 'object') return E; E.n = Math.max(0, Number(j.n) || 0); for (const [k, L] of Object.entries(j.m).slice(0, 160)) { if (!Array.isArray(L) || !k.split('+').every((z) => WIRKUNGEN.includes(z))) continue; const Q = L.slice(0, JE).map((x) => { const p = Array.isArray(x) && pruefePlan(x[1]); return p && Number.isFinite(x[0]) ? { p, a: bauart(p), w: x[0] } : null; }).filter(Boolean); if (Q.length) E.M.set(k, Q); } return E; }
}
