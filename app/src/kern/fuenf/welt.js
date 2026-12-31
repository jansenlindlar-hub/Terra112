// Eine Welt mit ihrer Bewohnerin wie in ../vier/welt.js. Neu ist die Buchführung: Schritte draußen und Rechenarbeit haben getrennte Konten. Alle vergleichen sich bei derselben Zahl bezahlter Beobachtungen.
//
//   topf     so viel dürfen die Schritte draußen kosten (äußeres Lernbudget); an drei Stellen davon wird gefragt
//   Kasse    das Rechenkonto des ganzen Lebens. Es füllt sich gleichmäßig mit jedem Schritt draußen; ausgegeben werden kann nur, was schon gutgeschrieben ist. Angespartes bleibt
//
// Und das Planen ist eine Arbeit wie jede andere: Nach den festen Versuchsmustern darf sie weitere Versuche entwerfen, würfelnd oder indem sie den bisher besten umbaut. Wie viele, entscheidet sie selbst (L.planen fest oder der Zuteiler).
import { funktion } from '../funktion.js';
import { PREIS } from '../drei/welt.js';
import { Lage4 } from '../vier/lage.js';
import { Welt4 } from '../vier/welt.js';
import { L5, Lerner5 } from './lerner.js';
import { Ankunft } from './ankunft.js';
import { Stimmen } from './stimmen.js';

/** Die Lage wie in ../vier/lage.js, nur stimmen beim Bewerten eines Plans alle ab, die im Mitlauf noch leben (L.stimmen: so viele höchstens) */
export class Lage5 extends Lage4 {
  constructor(w) { super(w); const n = w.stimmenzahl ?? w.lerner.L.stimmen; if (n && w.lerner.bib && w.lerner.bib.nl + w.lerner.E.length > 2) { const S = new Stimmen(w.lerner, n, w.probefragen()); if (S.n > 1) this.St = S; } }
  merkmale(p) { const S = this.St; if (!S) return super.merkmale(p); const n = this.nE; this.nE = Math.min(1, n); const x = super.merkmale(p); this.nE = n; const [u, kl] = S.plan(p); x[1] = u; x[14] = kl; return x; }
}
const F = new WeakMap(), rechne = (t) => { if (typeof t !== 'object') return funktion(t); let f = F.get(t); if (!f) F.set(t, (f = funktion(t))); return f; };
/** So viele Entwürfe hat eine Portion Planen */
export const ENTWUERFE = 12;

export class Kasse {
  /** budget: Rechenschritte im ganzen Leben · pflicht: so viel kosten Denken und Buchführen erfahrungsgemäß je Schritt draußen; dafür bleibt immer etwas zurück · hoechst: höchstens dieser Anteil des Guthabens an einem Anlass */
  constructor({ budget = Infinity, pflicht = 0, hoechst = 1, vorschuss = 0.04, spaet = 1, vorsorge = false } = {}) { this.vorsorge = vorsorge; this.spaet = spaet; this.budget = budget; this.pflicht = pflicht; this.hoechst = hoechst; this.vorschuss = vorschuss; this.gut = budget * vorschuss; this.welt = null; this.verlauf = []; }
  /** Gutschrift nach Fortschritt draußen, anteil von 0 bis 1 */
  fortschritt(anteil) { this.gut = this.budget * Math.min(1, this.vorschuss + (1 - this.vorschuss) * (this.spaet === 1 ? anteil : Math.max(0, anteil) ** this.spaet)); }
  verbraucht() { const w = this.welt; return w.arbeit + w.unten + (w.netz.uhr.n - w.arbeit0); }
  /** Was die mitlaufenden Behauptungen der Bibliothek je Augenblick kosten. Mit Vorsorge wird das bis zum Lebensende zurückgelegt; ohne sie kann eine große Portion Breite später das Konto sprengen (gefunden am 29.12. um 05:32, 22 von 960 Leben) */
  laufend() { return this.vorsorge && this.welt.lerner.bib ? this.welt.lerner.bib.nl * 3 : 0; }
  frei() { if (this.budget === Infinity) return Infinity; const w = this.welt, rest = Math.max(0, w.topf / PREIS - w.echt); if (this.vorsorge) { const f = this.budget - this.verbraucht() - rest * (this.pflicht + this.laufend()); return Math.min(this.gut - this.verbraucht(), f); } return Math.min(this.gut - this.verbraucht(), this.budget - this.verbraucht() - rest * this.pflicht); }
  /** Was bisher für die Zweige zur Verfügung stand: Gutschrift minus alles, was Denken und Buchführen gekostet haben und noch kosten werden */
  fuerZweige() { const l = this.welt.lerner, aus = l.plan ? l.plan.Z.reduce((s, z) => s + z.aus, 0) : 0; return Math.max(0, this.frei() + aus); }
  jetzt() { const f = this.frei(); return f === Infinity ? f : Math.max(0, f * this.hoechst); }
}
export class Welt5 extends Welt4 {
  constructor(netz, o) { super(netz, { L: L5, ...o }); this.kasse = o.kasse || null; if (this.kasse) this.kasse.welt = this; }
  _beginne() { if (!this.lerner && !this.auftrag?.von) this.lerner = new Lerner5(this.umg.k, this.umg.q, { L: this.L, saat: this.saat, arbeit: this.netz.uhr }); super._beginne(); if (this.kasse) this.lerner.kasse = this.kasse; }
  /** Vom äußeren Topf gehen nur Schritte draußen ab. Rechnen zählt auf dem eigenen Konto */
  verbraucht() { return this.mutter === null ? this.echt * PREIS : this.arbeit + this.unten; }
  _tu() { const r = super._tu(), K = this.kasse; if (K) { K.fortschritt(this.echt * PREIS / this.topf); /* Reicht es nicht mehr für alle, laufen nur die kürzesten Behauptungen weiter */ const b = K.vorsorge && this.lerner?.bib; if (b && b.nl > 64 && K.frei() < 0) { const rest = Math.max(1, this.topf / PREIS - this.echt), je = (K.budget - K.verbraucht()) / rest - K.pflicht; b.behalte(Math.max(64, Math.floor(je / 3))); } } return r; }
  _denke() { if (this.kasse && this.kasse.frei() <= 0) { this.gespart = (this.gespart || 0) + 1; this.denk = null; const p = this.umg.fragen(this.umg.k, this.w); this.lauf = { p: this.lerner.neu ? p : [this.umg.k, ...p], i: 0, wie: 'ganz' }; return 'weiter'; } if (!this.lerner.L.planen && !this.planer && !this.lerner.L.stimmen) return super._denke(); return this._denke5(); }
  /** Wie ../vier/welt.js · _denke, nur kommen zwischen Bewerten und Tun weitere Entwürfe dazu */
  _denke5() {
    const D = (this.denk = { pc: 0, L: [], da: new Set(), v: 0, g: null }), C = this.C, lage = new Lage5(this); lage.vorsprung = 0; let f = null;
    const an = this.lerner.L.ankunft; if (an) { this.ankunft ||= new Ankunft(this.lerner); if (!this.ankunft.lies()) this.ankunft.e = null; else for (let i = 0; i < an[2]; i++) { const p = this.ankunft.entwirf(2 + Math.floor(this.w() * 5), i % 2 === 0, this.w); if (p && !D.da.has(p.join(','))) { D.da.add(p.join(',')); D.L.push({ p, d: -1, v: 0, f: null, r: this.w(), muster: 'Ankunft' }); } } }
    for (const s of C) switch (s[0]) {
      case 'sammle': for (const x of lage.plaene(s[1])) { const k = x.p.join(','); if (D.da.has(k)) continue; D.da.add(k); D.L.push({ p: x.p, d: x.s ? x.s.d : -1, v: 0, f: null, r: this.w(), muster: s[1] }); } break;
      case 'bewerte': f = rechne(s[1]); { const wg = this.lerner.L.weglassen; if (wg && D.L.length > 8) D.L = D.L.filter(() => this.w() >= wg); } for (const x of D.L) this._wiege(x, f, lage); this._reihe(D); break;
      case 'tu': if (f && D.L.length) { this._entwirf(D, f, lage); this._handle(D, s[1], lage); return 'weiter'; } break;
      default: break; }
    this.denk = null; this.lauf = { p: [Math.floor(this.w() * this.umg.k)], i: 0, wie: 'ganz' }; return 'weiter';
  }
  _wiege(x, f, lage) { x.f ||= lage.merkmale(x.p); let v = f(x.f); const an = this.lerner.L.ankunft; if (an && this.ankunft?.e) { const [a, b] = (x.a ||= this.ankunft.neues(x.p)); v += (an[0] * a + an[1] * b) / (x.f[0] + 2); } x.v = v === v ? v : -1e9; return x; }
  /** Weitere Entwürfe. planen: [würfeln, umbauen] so viele Portionen, oder der Planer entscheidet nach jeder Portion neu */
  _entwirf(D, f, lage) {
    const k = this.umg.k, w = this.w, Y = lage.leser(), Z = this.planer, fest = this.lerner.L.planen; let n = 0; const nimm = (p) => { if (!p.length || p.length > 16) return; const s = p.join(','); if (D.da.has(s)) return; D.da.add(s); const x = this._wiege({ p, d: -1, v: 0, f: null, r: w(), muster: 'Entwurf' }, f, lage); let b = D.L[0]; D.L.push(x); if (x.v > b.v) { D.L[D.L.length - 1] = b; D.L[0] = x; } };
    const portion = (art) => { if (art === 0) for (let i = 0; i < ENTWUERFE; i++) { const p = w() < 0.6 ? [k] : [], m = 1 + Math.floor(w() * 6); for (let j = 0; j < m; j++) p.push(Math.floor(w() * k)); p.push(Y[Math.floor(w() * Y.length)]); nimm(p); } else for (let i = 0; i < ENTWUERFE; i++) { const p = D.L[0].p.slice(), u = w(), j = Math.floor(w() * (p.length + (u < 0.45 ? 1 : 0))); if (u < 0.45) p.splice(j, 0, Math.floor(w() * k)); else if (u < 0.7) p.splice(j, 1); else p[j] = w() < 0.1 ? k : Math.floor(w() * k); while (p.length && p.at(-1) === k) p.pop(); nimm(p); } n++; };
    if (Z) Z.plane(this, D, portion); else for (const [art, mal] of fest || []) for (let i = 0; i < mal; i++) portion(art); this.entworfen = (this.entworfen || 0) + n;
  }
}
export { L5, Lerner5, PREIS };
