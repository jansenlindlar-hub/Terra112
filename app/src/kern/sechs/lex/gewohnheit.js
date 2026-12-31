// Gewohnheit: Welche Schritte folgen üblicherweise aufeinander? Gezählt wird in allen Rechenwegen, die GENESIS als sinnvoll kennt (Fibel, Übungsheft, gelöste Aufträge). Ungewohntes bleibt möglich, kostet aber mehr.
import { GRIFFE } from './griffe.js';
const NO = Object.keys(GRIFFE).length * 2, name = (p) => ('x' in p ? `x${p.x}` : 'c' in p ? '#' : `${p.op}${p.je ? '@' : ''}`);
export class Gewohnheit {
  constructor() { this.E = {}; this.U = {}; this.n = 0; }
  _z(eltern, kind, w) { const e = (this.E[eltern] ||= { n: 0, k: {} }); e.n += w; e.k[kind] = (e.k[kind] || 0) + w; if (!/^[x#]/.test(kind)) { this.U[kind] = (this.U[kind] || 0) + w; this.n += w; } }
  zaehle(p, w = 1) { const da = new Set(), geh = (q) => { if (!q.args) return; const k = JSON.stringify(q); if (da.has(k)) return; da.add(k); q.args.forEach((a, i) => { this._z(`${name(q)}/${i}`, name(a), w); geh(a); }); }; this._z('⊤', name(p), w); geh(p); return this; }
  /** −log₂ der Wahrscheinlichkeit eines Übergangs, mit Rückfall auf die allgemeine Häufigkeit des Schritts */
  _k(eltern, kind) { const q = kind === '#' || kind[0] === 'x' ? 0.25 : (0.75 * (this.U[kind] || 0)) / (this.n || 1) + 0.25 / NO, e = this.E[eltern], a = 4; return -Math.log2(((e?.k[kind] || 0) + a * q) / ((e?.n || 0) + a)); }
  /** Bauaufwand eines Programms. zahl(c): Preis einer festen Angabe */
  kosten(p, zahl = () => 1.2) { const da = new Set(), X = new Set(); let s = this._k('⊤', name(p)); const geh = (q) => { if ('x' in q) { if (X.has(q.x)) s += 1.5; X.add(q.x); return; } if ('c' in q) { s += zahl(q.c); return; } const k = JSON.stringify(q); if (da.has(k)) { s += 1; return; } da.add(k); q.args.forEach((a, i) => { s += this._k(`${name(q)}/${i}`, name(a)); geh(a); }); }; geh(p); return s; }
}
