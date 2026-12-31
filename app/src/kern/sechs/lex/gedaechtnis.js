// Das Satzgedächtnis: Sätze, deren Rechenweg GENESIS kennt. Ein neuer Auftrag wird Satz für Satz mit ihnen verglichen; ähnliche Sätze schlagen ihren Rechenweg als fertiges Stück vor.
// Am Anfang stehen darin nur die einfachen Wendungen der Fibel. Mit jedem gelösten Auftrag kommen eigene dazu, samt der Werkzeuge, die dabei entstanden sind.
import { laufe } from './griffe.js';
import { folge } from './lex.js';
const flach = (p, f) => { f(p); (p.args || []).forEach((q) => flach(q, f)); };
/** Ersetzt feste Zahlen, die im Satz genannt sind, durch Plätze: {c: 3, s: 0} heißt „erste Zahl des Satzes“ */
const mitPlatz = (p, Z) => ('c' in p ? (Z.includes(p.c) ? { c: p.c, s: Z.indexOf(p.c) } : { c: p.c }) : p.args ? { ...p, args: p.args.map((q) => mitPlatz(q, Z)) } : { ...p }), fuell = (p, Z) => ('c' in p ? (p.s !== undefined ? (p.s < Z.length ? { c: Z[p.s] } : null) : { c: p.c }) : p.args ? (() => { const a = p.args.map((q) => fuell(q, Z)); return a.includes(null) ? null : { op: p.op, args: a, ...(p.je ? { je: 1 } : {}) }; })() : { ...p });
export const werte = (T) => T.filter((t) => t.zahl !== undefined || t.text !== undefined).map((t) => t.zahl ?? t.text);
export class Gedaechtnis {
  constructor(lex) { this.lex = lex; this.E = []; this.df = new Map(); this.schon = new Set(); this.nah = new Map(); }
  /** @param T zerlegter Satz · p Programm · quelle: 'fibel' oder die Nummer eines eigenen Fundes */
  merke(T, l, p, quelle = 'fibel') { const W = [...new Set(T.filter((t) => t.g !== '#' && t.g !== '"').map((t) => t.g))], q = mitPlatz(p, werte(T)), k = `${l}|${[...W].sort().join(' ')}|${JSON.stringify(q)}`; if (!W.length || this.schon.has(k)) return; this.schon.add(k); const B = Object.fromEntries(T.map((t) => [t.g, t])); this.E.push({ l, W, B, p: q, k: JSON.stringify(q), quelle }); for (const w of W) this.df.set(`${l}:${w}`, (this.df.get(`${l}:${w}`) || 0) + 1); }
  _gew(l, w) { const n = this.df.get(`${l}:${w}`); return Math.log2(1 + this.E.length / (n || 0.5)) / Math.log2(1 + this.E.length * 2); }
  _nah(a, la, b, lb) { if (a.g === b.g && la === lb) return 1; const k = `${la}${a.g}|${lb}${b.g}`; let v = this.nah.get(k); if (v === undefined) { v = this.lex.verwandt(a.g, la, b.g, lb); for (const q of a.teile || []) v = Math.max(v, 0.6 * this.lex.verwandt(q, la, b.g, lb)); for (const q of b.teile || []) v = Math.max(v, 0.6 * this.lex.verwandt(a.g, la, q, lb)); v = v < 0.3 ? 0 : v; this.nah.set(k, v); } return v; }
  /** Teilsätze: jeder Satz für sich, dazu an „und“ geteilt */
  static saetze(T) { const S = []; for (const t of T) { if (!S.length || S.at(-1)[0].satz !== t.satz) S.push([t]); else S.at(-1).push(t); } const O = [...S]; for (const s of S) { const i = s.findIndex((t, j) => ['und', 'and', '并', '并且', '然后', '再'].includes(t.w) && j > 1 && j < s.length - 2); if (i > 0) O.push(s.slice(0, i), s.slice(i + 1)); } return O; }
  /** @returns Stücke { p, bits, satz, aehnlich, quelle } für die Suche, die besten je Teilsatz */
  stuecke(T, l, { je = 7, genau = false } = {}) {
    const O = new Map(); for (const S of Gedaechtnis.saetze(T)) { const A = S.filter((t) => t.g !== '#' && t.g !== '"'), Z = werte(S), Za = werte(T); if (!A.length) continue; const ga = A.map((t) => this._gew(l, t.g)), sa = ga.reduce((a, b) => a + b, 0), R = new Map();
      const eigen = this.E.filter((e) => e.l === l).length > 100; for (const e of this.E) { if ((genau || eigen) && e.l !== l) continue; let s = 0, sb = 0; const mt = []; A.forEach((t, i) => { let m = 0; for (const w of e.W) { const n = genau ? (t.g === w ? 1 : 0) : this._nah(t, l, e.B[w], e.l); if (n > m) m = n; } if (m) mt.push([t, m * m]); s += ga[i] * m * m; }); for (const w of e.W) { const g = this._gew(e.l, w); sb += g; let m = 0; for (const t of A) { const n = genau ? (t.g === w ? 1 : 0) : this._nah(t, l, e.B[w], e.l); if (n > m) m = n; } s += g * m * m; } const v = s / (sa + sb); if (v < 0.2) continue; const alt = R.get(e.k); if (!alt || alt.v < v) R.set(e.k, { e, v, mt }); }
      const L = [...R.values()].sort((a, b) => b.v - a.v).slice(0, je), z = L.reduce((q, x) => q + Math.exp(9 * x.v), 0); for (const x of L) for (const zz of [Z, ...(Z.length < 1 && Za.length ? [Za] : [])]) { const p = fuell(x.e.p, zz); if (!p) continue; const bits = 1.2 - Math.log2(Math.exp(9 * x.v) / z) + 6 * (1 - x.v), k = JSON.stringify(p), alt = O.get(k); if (!alt || alt.bits > bits) O.set(k, { p, bits, mt: x.mt, F: folge(p), aehnlich: x.v, quelle: x.e.quelle, satz: S.map((t) => t.w).join(' ') }); break; } }
    return [...O.values()].sort((a, b) => a.bits - b.bits);
  }
}
/** Setzt ein Stück auf ein Zwischenergebnis: X des Stücks wird zu q */
export const setze = (p, q) => ('x' in p ? (p.x === 0 ? q : p) : p.args ? { ...p, args: p.args.map((a) => setze(a, q)) } : p);
export { flach, laufe };
