// Der Schönheitssinn: Wie gut trifft ein Werk eine Stimmung? Eine Zahl von 0 (banal, misslungen) bis 10 (großartig).
//
// Drei Stimmungen kennt GENESIS, und es wählt selbst, was es wo haben will:
//   schön  ausgewogen, klar, reich   ·   unheimlich  dunkel, dürr, krallig, fremd   ·   sinnlich  weich, blütenhaft, warm
// Sinnlich können Pflanzen, Tiere und Formen sein; für Menschen und Gebäude gibt es diese Stimmung nicht.
//
// Keine davon steht als Formel hier. Sie sind an Beispielen gelernt: Mehrere hundert Werke von GENESIS wurden gezeichnet,
// einzeln angesehen und benotet (schoenheit_daten.js). Ein neues Werk wird mit ihnen verglichen – es gilt als schön, wenn es
// dem ähnelt, was schön war (Gauß-Prozess: Ähnlichkeit plus grobe Richtung). Was keinem Beispiel ähnelt, wird vorsichtig
// bewertet: Unbekanntes ist nicht schon deshalb schön, weil es niemand kennt. Klänge hat niemand angehört; ihre Noten
// kommen aus einer Faustregel der Hörforschung (Teiltonreihe, Rauheit, Helligkeit), bis der Mensch etwas dazu sagt.
//
// Das letzte Wort hat der Mensch. Jedes Herz und jede Ablehnung kommt als neues Beispiel dazu und wiegt mehr als die
// mitgelieferten. So wird aus einem allgemeinen Geschmack nach und nach der eigene.
//
// Gerechnet wird nur mit den Messwerten, die das Auge ohnehin liefert (judge.js). Ein Urteil kostet einige Mikrosekunden.

import { BEISPIELE } from './schoenheit_daten.js';

export const STIMMUNGEN = ['schoen', 'unheimlich', 'sinnlich'];
/** Darunter baut GENESIS in dieser Stimmung nichts, auch wenn gerade nichts Besseres da ist */
export const BODENNOTE = [5.6, 4.6, 4.6];
const NAH = 3.5, GROB = 1.5, RAUSCH = 1.2, EIGEN = 0.35, VORSICHT = 1.6, MAX_EIGEN = 120;      // Gewicht der Ähnlichkeit und der groben Richtung; Streuung einer fremden und einer eigenen Note; Abzug für Unbekanntes
const num = (x, a, b, d) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d);

/** Das Urteil für einen Bereich in einer Stimmung */
class Blick {
  /** @param {object} d { m, s: übliche Mitte und Streuung je Messwert }, X: Beispiele, y: Noten */
  constructor(d, X, y) { this.n = d.m.length; this.m = d.m; this.s = d.s; this.fest = X.length; this.X = X.slice(); this.y = y.slice(); this.r = y.map(() => RAUSCH); this.mitte = y.reduce((a, b) => a + b, 0) / y.length; this.z = new Float64Array(this.n); this._solve(); }
  _z(f, out) { for (let j = 0; j < this.n; j++) { const v = (f[j] - this.m[j]) / this.s[j]; out[j] = v > 3 ? 3 : v > -3 ? v : -3; } return out; }
  /** Gewichte der Beispiele (Cholesky). Nur nach neuen Beispielen nötig: wenige Millisekunden */
  _solve() {
    const { X, y, r, mitte, n: d } = this, n = X.length, L = new Float64Array(n * n), a = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) { let q = 0, l = 0; for (let k = 0; k < d; k++) { const e = X[i][k] - X[j][k]; q += e * e; l += X[i][k] * X[j][k]; } let s = NAH * Math.exp((-0.5 * q) / d) + (GROB * l) / d + (i === j ? r[i] : 0); for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]; L[i * n + j] = i === j ? Math.sqrt(Math.max(1e-9, s)) : s / L[j * n + j]; }
      let s = y[i] - mitte; for (let k = 0; k < i; k++) s -= L[i * n + k] * a[k]; a[i] = s / L[i * n + i];
    }
    for (let i = n - 1; i >= 0; i--) { let s = a[i]; for (let k = i + 1; k < n; k++) s -= L[k * n + i] * a[k]; a[i] = s / L[i * n + i]; }
    this.a = a;
  }
  /** Note 0…10, vorsichtig: Je weniger ein Werk den Beispielen ähnelt, desto mehr wird abgezogen. */
  note(f) {
    const { X, a, n } = this, z = this._z(f, this.z); let v = this.mitte, near = 0;
    for (let i = 0; i < X.length; i++) { const x = X[i]; let d = 0, l = 0; for (let j = 0; j < n; j++) { const q = z[j] - x[j]; d += q * q; l += z[j] * x[j]; } const e = Math.exp((-0.5 * d) / n); if (e > near) near = e; v += a[i] * (NAH * e + (GROB * l) / n); }
    v -= VORSICHT * (1 - near); return v > 0 ? (v < 10 ? v : 10) : 0;
  }
  lerne(z, note) { if (this.X.length - this.fest >= MAX_EIGEN) for (const L of [this.X, this.y, this.r]) L.splice(this.fest, 1); this.X.push(z); this.y.push(note); this.r.push(EIGEN); }       // das älteste eigene Beispiel verblasst
}

export class Schoenheit {
  constructor() {
    this.blick = {}; this.version = 1;
    for (const [id, d] of Object.entries(BEISPIELE)) { const n = d.m.length, X = Array.from({ length: d.y[0].length }, (_, i) => Float64Array.from(d.x.slice(i * n, i * n + n), (v) => v / 100)); this.blick[id] = STIMMUNGEN.map((_, k) => new Blick(d, X, d.y[k].map((v) => v / 10))); }
  }
  /** Note 0…10 in Stimmung k; in Bereichen ohne Beispiele überall 5 */
  note(id, f, k = 0) { const b = this.blick[id]; return b ? b[k].note(f) : 5; }
  /** Dasselbe für ein Werk einer Sammlung: Seine Messwerte ändern sich nicht, also wird die Note gemerkt. */
  werk(id, e, k = 0) { if (e.sv !== this.version) { e.sv = this.version; e.sn = [NaN, NaN, NaN]; } const v = e.sn[k]; return v === v ? v : (e.sn[k] = this.note(id, e.f, k)); }
  /** Wie gut ist ein Werk unter seinesgleichen? 0: durchschnittlich, 1: eine Streuung darüber. So lässt sich ein Haus mit einer Blume vergleichen. */
  rang(id, f, k = 0) { const b = this.blick[id]?.[k]; return b ? (b.note(f) - b.mitte) / (b.streu ||= Math.max(0.5, Math.sqrt(b.y.reduce((a, y) => a + (y - b.mitte) ** 2, 0) / b.y.length))) : 0; }
  /** In welcher Stimmung ist dieses Werk am stärksten – gemessen daran, was in ihr üblich ist? */
  stimmung(id, f) { const b = this.blick[id]; if (!b) return 0; let best = 0, bv = -1e9; b.forEach((q, k) => { const s = Math.sqrt(q.y.reduce((a, y) => a + (y - q.mitte) ** 2, 0) / q.y.length); if (s < 0.01) return; const v = (q.note(f) - q.mitte) / s + (k ? 0 : 0.35); if (v > bv) { bv = v; best = k; } }); return best; }
  /** Ein Herz (+1) oder eine Ablehnung (−1) zu einem Werk mit den Messwerten f, das in Stimmung k gemeint war */
  lerne(id, f, v, k = 0) { const b = this.blick[id]?.[k]; if (!b || !f || f.length !== b.n || !v) return false; b.lerne(b._z(f, new Float64Array(b.n)), v > 0 ? 9.5 : 1); b._solve(); this.version++; return true; }
  get eigene() { let n = 0; for (const L of Object.values(this.blick)) for (const b of L) n += b.X.length - b.fest; return n; }
  toJSON() { const out = {}; for (const [id, L] of Object.entries(this.blick)) L.forEach((b, k) => { if (b.X.length > b.fest) out[`${id}.${k}`] = b.X.slice(b.fest).map((x, i) => [b.y[b.fest + i], ...Array.from(x, (q) => Math.round(q * 100) / 100)]); }); return out; }
  load(j) {
    this.version++;
    for (const [id, L] of Object.entries(this.blick)) L.forEach((b, k) => {
      const had = b.X.length > b.fest; b.X.length = b.y.length = b.r.length = b.fest; const key = `${id}.${k}`, own = j && typeof j === 'object' && Object.hasOwn(j, key) && Array.isArray(j[key]) ? j[key].slice(-MAX_EIGEN) : [];
      for (const q of own) if (Array.isArray(q) && q.length === b.n + 1) b.lerne(Float64Array.from(q.slice(1), (v) => num(v, -3, 3, 0)), num(q[0], 0, 10, 5));
      if (had || b.X.length > b.fest) b._solve();
    });
  }
}
