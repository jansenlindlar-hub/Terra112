// Eine Welt mit ihrer Bewohnerin, wie in ../drei/welt.js. Neu: Die Bewohnerin darf eigene Begriffe bauen (lerner.js), und ihre Lage kennt den kürzesten trennenden Versuch (lage.js).

import { Welt } from '../drei/welt.js';
import { funktion } from '../funktion.js';
import { Lage4 } from './lage.js';
import { L4, Lerner4 } from './lerner.js';

const F = new WeakMap(), rechne = (t) => { if (typeof t !== 'object') return funktion(t); let f = F.get(t); if (!f) F.set(t, (f = funktion(t))); return f; };
export class Welt4 extends Welt {
  constructor(netz, o) { super(netz, { L: L4, ...o }); }
  _beginne() { if (!this.lerner && !this.auftrag?.von) this.lerner = new Lerner4(this.umg.k, this.umg.q, { L: this.L, saat: this.saat, arbeit: this.netz.uhr }); super._beginne(); }
  /** Eine gestellte Prüffrage wird vermerkt, und ob sie die beste Erklärung überrascht hat */
  _handle(D, wie, lage) { const x = D.L[0]; super._handle(D, wie, lage); if (x.fr) { this.lauf.fr = x.fr; (this.lerner.erfragt ||= []).push(x.p.join()); } }
  _tu() { const p = this.lauf, u = this.ueberraschungen || 0, r = super._tu(); if (p.fr) { if ((this.ueberraschungen || 0) > u) p.traf = 1; if (this.lauf !== p) (this.lerner.erlebt ||= []).push([...p.fr, p.traf || 0, this.lerner.T]); } return r; }
  _denke() {
    const D = (this.denk ||= { pc: 0, L: [], da: new Set(), v: 0, g: null }), C = this.C, lage = new Lage4(this); lage.vorsprung = D.v; if (this.lerner.L.erfahrung && !D.pf) { D.pf = true; for (const x of lage.prueffragen()) { D.da.add(x.n); D.L.push({ p: x.p, d: -1, v: 0, f: null, r: this.w(), muster: 'Prüffrage', erf: x.g, fr: x.fr }); } }
    while (D.pc < C.length) {
      const s = C[D.pc]; switch (s[0]) {
        case 'sammle': for (const x of lage.plaene(s[1])) { const k = x.p.join(','); if (D.da.has(k)) continue; D.da.add(k); D.L.push({ p: x.p, d: x.s ? x.s.d : -1, v: 0, f: null, r: this.w(), muster: s[1] }); } break;
        case 'bewerte': { const f = rechne(s[1]); for (const x of D.L) { x.f ||= lage.merkmale(x.p); const v = f(x.f); x.v = v === v ? v : -1e9; if (x.erf) x.v += (this.lerner.L.erfahrung * x.erf) / (x.f[0] + 2); } this._reihe(D); break; }
        case 'behalte': if (D.L.length > s[1]) D.L.length = s[1]; break;
        case 'sprung0': { const v = rechne(s[1])(lage.allgemein(lage.x)); if (!(v > 0)) { D.pc = s[2]; continue; } break; }
        case 'sprung': D.pc = s[1]; continue;
        case 'tu': if (D.L.length) { this._handle(D, s[1], lage); return 'weiter'; } break;
        case 'halt': this.topf = Math.min(this.topf, this.verbraucht()); this.denk = null; return 'weiter';
        default: break;
      } D.pc++;
    }
    this.denk = null; this.lauf = { p: [Math.floor(this.w() * this.umg.k)], i: 0, wie: 'ganz' }; return 'weiter';
  }
}
