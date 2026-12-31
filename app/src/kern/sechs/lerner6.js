// L6: die Lernerin aus GENESIS V (../fuenf/lerner.js, unverändert) mit einem Schreibwerk. Sie erklärt ihre Welt jetzt auf zwei Weisen zugleich:
//
//   wie bisher   Zustandstafeln und Bausteine der Bibliothek
//   neu          selbst geschriebene Programme (./schreibwerk.js). Sie konkurrieren in derselben Währung: Wie viele Bit braucht die Erklärung samt allem, was sie sich merken muss?
//
// Das Schreiben hat ein eigenes Rechenkonto. Es wächst mit dem Fortschritt draußen wie das von V, und nichts davon steht dem anderen Teil zur Verfügung.
// Programme entscheiden auch mit, was als Nächstes ausprobiert wird: der kürzeste Versuch, bei dem zwei noch mögliche Programme Verschiedenes erwarten.
import { Lerner5 } from '../fuenf/lerner.js';
import { PREIS } from '../drei/welt.js';
import { ENTWUERFE, Lage5, Welt5 } from '../fuenf/welt.js';
import { Ankunft } from '../fuenf/ankunft.js';
import { funktion } from '../funktion.js';
import { zufall } from '../sprache.js';
import { Schreibwerk } from './schreibwerk.js';
const AUS = new Int8Array(64), l2 = Math.log2, FN = new WeakMap(), rechne = (t) => { if (typeof t !== 'object') return funktion(t); let f = FN.get(t); if (!f) FN.set(t, (f = funktion(t))); return f; };
/** ab: erster Augenblick, an dem geschrieben wird · wachstum: nächster Anlass nach diesem Anteil mehr Erlebtem · plaetze: so viele verschiedene Programme bleiben im Blick · planung: höchstens dieser Teil des Kontos geht in Versuchsplanung · vergessen: Wie schnell verblasst alter Verlass? · prior: Gewicht des Längenvergleichs gegenüber dem Verlass · mild: Beim Planen zählen Längenunterschiede nur zu einem Teil, sonst gäbe es nie Zweifel · probe: Gewicht der Programmwette in der Planung */
export const S6_ = Object.freeze({ budget: 6, ab: 6, wachstum: 1.18, plaetze: 4, mild: 3, trennen: 1, vorschuss: 0.04, planung: 0.25, vergessen: 0.97, prior: 0.5, richterin: null, wahl: Object.freeze({ kappa: 0.4, rand: 4, viele: 4, wandern: 0.8 }) });

/** Wem glauben, wenn Programm und V sich widersprechen? Zwei kleine Gewichtslisten, gelernt an Streitfällen offener Geräte (tools/kern6/schiedsrichterin.py), für alle schreibenden Fassungen dieselben */
export const RICHTERIN = Object.freeze({ programm: [-0.6202, 0.1129, 0.4692, -1.3135, 0.5098, 0.0708, 0.0882, -0.2242, 0.0408, -0.3886, -0.3115, 0.1253, -0.535, -1.0675, 0.7354, -0.0753, 0.0821, 0.7284, 0.2194, 1.3037], v: [-0.655, -0.0598, -0.6182, 0.4702, -0.3601, 0.0049, 0.0746, -0.3831, 0.1686, 0.0677, -0.3008, 0.3075, -3.204, 1.6942, -0.5547, -0.1831, -0.1789, -0.9112, -0.6938, -0.5098], ab: 0.4 });
const urteil = (w, m) => { let s = 0; for (let i = 0; i < m.length; i++) s += w[i] * m[i]; return 1 / (1 + Math.exp(-s)); };
export const S6 = Object.freeze({ ...S6_, richterin: RICHTERIN });
export class Lerner6 extends Lerner5 {
  /** o.schreibt: { X: Erfahrung, …S6 } */
  constructor(k, q, o = {}) { super(k, q, o); const s = o.schreibt; if (s) { this.S6 = { ...S6, ...s }; this.sw = new Schreibwerk(k, q, s.X, this.S6.wahl); this.PS = []; this.ep = []; this.swT = -1; this.naechstes = this.S6.ab; this.anteil = 0; this.fragenP = null; this.tagebuch = []; this.beleg = { r: 0, f: 0, o: 0 }; this.verlass = { v: 0, p: 0 }; this.planuhr = 0; this.stand6 = 0; } }
  frisch() { super.frisch(); this.ep = []; }
  erlebe(a, o) {
    const w = this.sw; if (w) {
      // Wer hätte dieses Zeichen vorhergesagt? Das führt Buch über den Verlass auf beide Arten von Erklärung
      const b = this.PS[0], { verlass: V, S6: s, q } = this; let z = -1; if (b) { z = w.M.verlauf(b.nr, this.ep, [a], AUS)[0]; if (z < 0) this.beleg.o++; else if (z === o) this.beleg.r++; else { this.beleg.f++; this.widerlegt = true; } }
      if (this.T >= s.ab) { let g = 0, m = 0; for (let i = 0; i < Math.min(6, this.E.length); i++) { const x = this.gewicht(i); if (x < 0.01) break; this.spiele(this.E[i], [a], 1, false, AUS); g += x; m += AUS[0] < 0 ? x / q : AUS[0] === o ? x * 0.96 : x * 0.04 / Math.max(1, q - 1); } V.v = V.v * s.vergessen + l2(g ? m / g : 1 / q); V.p = V.p * s.vergessen + l2(!b || z < 0 ? 1 / q : z === o ? 0.96 : 0.04 / Math.max(1, q - 1)); }
      w.erlebe(a, o, !!this.neu); if (this.neu) this.ep = []; this.ep.push(a); }
    return super.erlebe(a, o);
  }
  /** Freies Guthaben des Schreibkontos in gezählten Schritten */
  freiP() { const s = this.S6; return s.budget * PREIS * 0.88 * Math.min(1, s.vorschuss + (1 - s.vorschuss) * this.anteil) - this.sw.uhr; }
  /** Ein Anlass zu schreiben? Widerlegt, oder genug Neues gesehen */
  schreibe(zwang = false) {
    const w = this.sw, s = this.S6; if (!w || this.T === this.swT) return; const frei = this.freiP() - Math.max(0, s.budget * PREIS * s.planung * (zwang ? 0 : 1) * (1 - this.anteil)); if (!zwang && !(this.T >= this.naechstes || (this.widerlegt && this.T >= s.ab))) return; if (!zwang && frei < s.budget * PREIS * 0.03) return; const alt = this.PS[0]?.P; if (frei > 0 && this.T >= 4) w.arbeite(frei); else w.gut = w.gut.filter((P) => { const e = w.M.lauf(P); return !e.kon && !e.ungueltig; });
    this.swT = this.T; this.widerlegt = false; this.naechstes = Math.ceil(this.T * s.wachstum) + 3; this._stelle(); const P = this.PS[0]?.P; if (P !== alt) this.tagebuch.push([this.T, P ? P.laenge : null]);
  }
  /** Die besten Programme, die sich auf den Fragen dieser Welt verschieden verhalten, bekommen feste Plätze */
  _stelle() {
    this.stand6++;    const w = this.sw, M = w.M, F = this.fragenP || (this.fragenP = this._fragen()), da = new Set(); this.PS = []; let n = 0; for (const P of w.gut) { if (this.PS.length >= this.S6.plaetze || n++ > 7) break; const e = M.lauf(P); if (e.kon || e.ungueltig) continue; const nr = this.PS.length; M.setzeLese(P); if (!M.installiere(nr)) { const l = M.ablesen(P); if (!l) continue; P.lese = l.lese; P.laenge = l.laenge; M.installiere(nr); } let s = ''; for (const f of F) s += String.fromCharCode(66 + M.sag(nr, f)); if (da.has(s)) continue; da.add(s); this.PS.push({ nr, P, laenge: P.laenge, m: l2(1 + 0) }); }
  }
  _fragen() { const r = zufall(this.saat * 13 + 7); return Array.from({ length: 24 }, () => { const n = 2 + Math.floor(r() * 12); return Array.from({ length: n }, () => Math.floor(r() * this.k)); }); }
  /** Beide Arten von Erklärung antworten. Es zählt, wer in diesem Leben zuletzt besser vorhergesagt hat, dazu zum Teil, wessen Erklärung kürzer ist */
  antworte(folge, hoechst = 12) {
    if (!this.sw) return super.antworte(folge, hoechst); if (this.swT !== this.T) this.schreibe(true); const v = super.antworte(folge, hoechst), PS = this.PS; if (!PS.length) return v; const { S6: s, q } = this, M = this.sw.M, S = new Float64Array(q + 1); let g = 0; for (const p of PS) { const w = 2 ** -(p.laenge - PS[0].laenge); if (w < 1e-3) break; g += w; const o = M.sag(p.nr, folge); S[o < 0 ? q : o] += w; } let b = -1, m = 0; for (let o = 0; o < q; o++) if (S[o] > m) { m = S[o]; b = o; }
    const pp = b < 0 ? 0 : m / g, d = this.vorzug(), wp = 1 / (1 + 2 ** -d); if (this.mitschrift) this.mitschrift(folge, v, b, pp, this.merkmaleStreit(folge, v, pp)); if (b < 0) return v; if (v.o !== b && s.richterin) { const m2 = this.merkmaleStreit(folge, v, pp), R = s.richterin, qp = urteil(R.programm, m2), qv = v.o < 0 ? 0 : urteil(R.v, m2); return qp >= qv ? (qp >= R.ab ? { o: b, p: qp, b } : { o: -1, p: qp, b }) : qv >= R.ab ? { ...v, p: qv, b: v.o } : { o: -1, p: qv, b: v.o }; } if (v.o === b) return { o: b, p: Math.max(v.p, pp), b }; // einig oder das Programm weiß nichts
    if (v.o < 0) return pp >= this.L.sicher && wp >= 0.5 ? { o: b, p: pp * wp, b } : { ...v, b: wp >= 0.5 ? b : v.b ?? b }; return wp * pp >= 0.5 && wp > 0.5 ? { o: b, p: wp * pp, b } : { ...v, p: v.p * (1 - wp * pp) };
  }
  /** Woran lässt sich erkennen, wem man hier glauben sollte? Nur Größen aus dem eigenen Leben */
  merkmaleStreit(folge, v, pp) {
    const { verlass: V, beleg: B, PS, T, q } = this, P = PS[0].P, lq = l2(Math.max(2, q)), l = P.lese[P.m ? 0 : folge.at(-1)] || P.lese[0], n = B.r + B.f + B.o || 1, c = (x, a, b) => Math.max(a, Math.min(b, x)); let kl = 0, roh = 0; for (const x of P.lese) if (x.kl) { kl += x.kl; if (x.art === 'roh') roh++; }
    return [1, c(V.p - V.v, -30, 30) / 10, c(this.E[0].rang - P.laenge, -60, 60) / 20, c(P.laenge / (T * lq), 0, 1.5), c(P.preis, 0, 60) / 20, Math.min(40, kl) / 10, l.art === 'roh' ? 1 : 0, l.art === 'fest' ? 1 : 0, B.r / n, (B.f / n) * 5, B.o / n, Math.min(1.5, T / 150), v.o < 0 ? 1 : 0, v.o < 0 ? 0 : v.p, pp, folge.length / 10, this.E[0].fehler ? 1 : 0, P.m, Math.min(3, P.nv) / 2, c(this.E[0].rang / (T * lq), 0, 1.5)];
  }
  /** Vorsprung der Programme vor V in Bit: Verlass aus diesem Leben und Kürze */
  vorzug() { const { verlass: V, S6: s, PS } = this; if (!PS.length) return -99; const k = this.E[0].rang - PS[0].laenge; return V.p - V.v + s.prior * Math.max(-20, Math.min(20, k)); }
  /** Ist im Konto noch etwas für die Versuchsplanung übrig? */
  planfrei() { const s = this.S6; return this.planuhr < s.budget * PREIS * s.planung * Math.max(0.1, this.anteil * 1.1); }
  /** Was das Schreiben gekostet hat, in Einheiten */
  schreibkosten() { return this.sw ? this.sw.uhr / PREIS : 0; }
  ende() { this.sw?.fertig(); }
}
/** Die Lage wie in V; dazu wetten die Programme mit */
export class Lage6 extends Lage5 {
  constructor(w) { super(w); const l = this.l, PS = l.PS; if (PS?.length && l.vorzug() > -6 && l.planfrei()) { const r0 = Math.min(l.E[0].rang, PS[0].laenge), mild = l.S6.mild, G = PS.map((p) => 2 ** -((p.laenge - r0) / mild)); const gv = 2 ** -((l.E[0].rang - r0) / mild); this.G6 = [...G, gv]; const s = this.G6.reduce((a, b) => a + b, 0); this.G6 = this.G6.map((g) => g / s); if (this.G6.every((g) => g < 0.98)) this.P6 = PS; } this.reste = 14; }
  merkmale(p) { const x = super.merkmale(p); if (!this.P6 || !this.zaehlt) return x; const u0 = this.l.sw.uhr, [u, kl] = this._programmwette(p); this.l.planuhr += this.l.sw.uhr - u0; x[1] = 1 - (1 - x[1]) * (1 - u); x[14] += kl; return x; }
  /** Wie uneins sind Programme und V über diesen Plan, und wie viel sicherer wären die Fragen danach? */
  _programmwette(p) {
    const { l, G6: G, P6: PS } = this, M = l.sw.M, n = PS.length + 1, sig = [], zu = new Uint8Array(n), kl = []; for (let i = 0; i < n; i++) { if (i < PS.length) M.verlauf(PS[i].nr, l.ep, p, AUS); else l.spiele(l.E[0], p, p.length, false, AUS); let s = 17; for (let j = 0; j < p.length; j++) s = (Math.imul(s, 31) + AUS[j] + 3) | 0; let x = sig.indexOf(s); if (x < 0) { x = sig.length; sig.push(s); kl.push(0); } kl[x] += G[i]; zu[i] = x; } let u = 1; for (const g of kl) u -= g * g; if (u < 1e-9) return [0, 0];
    if (!this.A6) { const F = this.w.probefragen(); this.n6 = F.length; this.A6 = new Int8Array(n * F.length); for (let i = 0; i < n; i++) for (let q = 0; q < F.length; q++) { if (i < PS.length) this.A6[i * F.length + q] = M.sag(PS[i].nr, F[q]); else { l.spiele(l.E[0], F[q], F[q].length, true, AUS); this.A6[i * F.length + q] = AUS[F[q].length - 1]; } } this.v6 = this._sicher6(null, n); } return [u, Math.max(0, this._sicher6(zu, n) - this.v6)];
  }
  _sicher6(Z, n) { const { A6, n6, G6 } = this, q0 = this.l.q, SU = new Float64Array(n * q0); let s = 0; for (let q = 0; q < n6; q++) { SU.fill(0); for (let i = 0; i < n; i++) { const o = A6[i * n6 + q]; if (o >= 0) SU[(Z ? Z[i] : 0) * q0 + o] += G6[i]; } for (let g = 0; g < n * q0; g += q0) { let m = 0; for (let o = 0; o < q0; o++) if (SU[g + o] > m) m = SU[g + o]; s += m; } } return s / n6; }
  /** Der kürzeste Versuch, der die besten Programme auseinanderhält, von hier aus und von einem frischen Anfang */
  trennversuche() {
    const { l, k } = this, PS = l.PS, L = []; if (!PS || PS.length < 2 || l.vorzug() < -6 || !l.planfrei()) return L; const M = l.sw.M, u0 = l.sw.uhr, H = l.ep.slice(-200); if (l.wege?.stand !== l.stand6) { l.wege = { stand: l.stand6, L: [] }; for (let j = 1; j < Math.min(PS.length, 3); j++) { const b = M.trennweg(PS[0].nr, PS[j].nr, [], { knoten: 160 }); if (b && b.length <= 13) l.wege.L.push([k, ...b]); } }
    L.push(...l.wege.L); const a = M.trennweg(PS[0].nr, PS[1].nr, H, { knoten: 60 }); if (a && a.length <= 14) L.push(a); l.planuhr += l.sw.uhr - u0; return L;
  }
}
export class Welt6 extends Welt5 {
  _beginne() { super._beginne(); }
  _tu() { const r = super._tu(), l = this.lerner; if (l.sw) l.anteil = (this.echt * PREIS) / this.topf; return r; }
  _denke() { const l = this.lerner; if (l.sw && !this.denk) l.schreibe(); if (!l.sw) return super._denke(); if (this.kasse && this.kasse.frei() <= 0) { const T = l.PS.length > 1 && l.S6.trennen ? new Lage6(this).trennversuche() : []; if (T.length) { this.denk = null; this.lauf = { p: T[0], i: 0, wie: 'ganz' }; return 'weiter'; } return super._denke(); } return this._denke6(); }
  /** Wie ../fuenf/welt.js · _denke5, nur mit Lage6 und den Trennversuchen der Programme */
  _denke6() {
    const D = (this.denk = { pc: 0, L: [], da: new Set(), v: 0, g: null }), C = this.C, lage = new Lage6(this); lage.vorsprung = 0; let f = null; const L = this.lerner.L;
    const an = L.ankunft; if (an) { this.ankunft ||= new Ankunft(this.lerner); if (!this.ankunft.lies()) this.ankunft.e = null; else for (let i = 0; i < an[2]; i++) { const p = this.ankunft.entwirf(2 + Math.floor(this.w() * 5), i % 2 === 0, this.w); if (p && !D.da.has(p.join(','))) { D.da.add(p.join(',')); D.L.push({ p, d: -1, v: 0, f: null, r: this.w(), muster: 'Ankunft' }); } } }
    if (this.lerner.S6.trennen) for (const p of lage.trennversuche()) { const s = p.join(','); if (!D.da.has(s)) { D.da.add(s); D.L.push({ p, d: -1, v: 0, f: null, r: this.w(), muster: 'Trennversuch' }); } }
    for (const s of C) switch (s[0]) {
      case 'sammle': for (const x of lage.plaene(s[1])) { const k = x.p.join(','); if (D.da.has(k)) continue; D.da.add(k); D.L.push({ p: x.p, d: x.s ? x.s.d : -1, v: 0, f: null, r: this.w(), muster: s[1] }); } break;
      case 'bewerte': f = rechne(s[1]); { const wg = L.weglassen; if (wg && D.L.length > 8) D.L = D.L.filter((x) => x.muster === 'Trennversuch' || this.w() >= wg); } for (const x of D.L) this._wiege(x, f, lage); this._reihe(D); /* Die Wette der Programme nur für die aussichtsreichsten Pläne */ if (lage.P6) { lage.zaehlt = true; const n = Math.min(12, D.L.length); let i = 0; for (const x of D.L) { if (i++ < n || x.muster === 'Trennversuch') { x.f = null; this._wiege(x, f, lage); } } lage.zaehlt = false; this._reihe(D); } break;
      case 'tu': if (f && D.L.length) { this._entwirf(D, f, lage); if (D.L[0].muster === 'Trennversuch') this.getrennt = (this.getrennt || 0) + 1; this._handle(D, s[1], lage); return 'weiter'; } break;
      default: break; }
    this.denk = null; this.lauf = { p: [Math.floor(this.w() * this.umg.k)], i: 0, wie: 'ganz' }; return 'weiter';
  }
}
void ENTWUERFE;
