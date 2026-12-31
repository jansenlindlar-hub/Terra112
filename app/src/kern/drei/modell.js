// Eine Erklärung ist selbst schon eine kleine Welt: Man kann sie frisch beginnen, etwas tun und ein Zeichen bekommen.
//
// Aus dem, was eine Lernerin weiß, wird hier eine ausführbare Welt mit derselben Schnittstelle wie draußen. Zwei Dinge muss sie dazuerfinden, und beides bleibt kenntlich:
//   Füllung     Felder, über die nichts bekannt ist, bekommen ein ausgewürfeltes, aber festes Zeichen
//   Abweichung  ein eingebauter Irrtum: eine weitere Unterscheidung, von der die Mutter nichts weiß. Sie wirkt nur dort, wo sie allem Erlebten nicht widerspricht
// Eine solche Welt weiß nichts Neues über draußen. Sie kann nur ausrechnen, was folgen würde.

import { VOR, ZS, ZM, LT, VA, VO, anfang } from './merker.js';
import { FRAGEN } from './fragen.js';

const misch = (a, b, c) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x51ed27, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15) ^ c, 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

export class Modell {
  constructor(d) { Object.assign(this, d); this.n = this.K.length + 2 * VOR; this.nk = this.K.length; this.b1 = this.K.map((m) => this._m(m.x)); this.b2 = this.K.map((m) => this._m(m.y)); this.anf = Uint8Array.from(this.K, anfang); if (!(this.best instanceof Int8Array)) this.best = Int8Array.from(this.best); if (this.gesehen && !(this.gesehen instanceof Uint8Array)) this.gesehen = Uint8Array.from(this.gesehen); this.fragen = FRAGEN[this.frageart || 'folge']; }
  _m(x) { return x === -1 ? 1 << 30 : x === -2 ? 0 : 1 << x; }
  /** l: Lernerin · e: eine ihrer Erklärungen · abw: Nummer einer weiteren Unterscheidung oder −1 */
  static aus(l, e, { abw = -1, saat = 1, kosten, frisch = 2, frageart = 'folge' } = {}) {
    const k = l._kette(e), I = Array.from(k.K); let d = -1; if (abw >= 0) { d = I.indexOf(abw); if (d < 0) { d = I.length; I.push(abw); } } const zeichen = Array.from({ length: l.k }, (_, a) => { const L = []; let s = 0; for (let o = 0; o < l.q; o++) s += l.tz[a * l.q + o]; let c = 0; for (let o = 0; o < l.q; o++) { c += (l.tz[a * l.q + o] + (s ? 0.15 : 1)) / (s + l.q * (s ? 0.15 : 1)); L.push(c); } return L; });
    let gesehen = null; const wd = d >= 0 ? l.wt[abw] : 0; if (d >= 0) { gesehen = new Uint8Array(e.n); for (let t = 0; t < l.T; t++) { if (l.eng && l.G[t] >= l.L.weite) continue; let z = l.A[t]; for (let j = 0; j < e.m.length; j++) z = z * e.w[j] + l.V[t * l.M + e.m[j]]; gesehen[z] |= 1 << l.V[t * l.M + abw]; } l.uhr.n += l.T * 2; }
    return new Modell({ art: 'modell', k: l.k, q: l.q, K: I.map((i) => l.formen[i]), ev: k.ev.map((v) => ({ x: v.x, t: v.t, p: v.p, w: v.w })), ort: Array.from(k.ort), w: Array.from(e.w), best: e.best.slice(), d, wd, gesehen, saat, prior: zeichen, kosten, frisch, frageart, I });
  }
  neu(z) { for (let i = 0; i < this.nk; i++) z[i] = this.anf[i]; for (let i = this.nk; i < this.n; i++) z[i] = 0; }
  /** Beginnt dort, wo die Lernerin gerade steht */
  jetzt(z, l) { for (let i = 0; i < this.nk; i++) z[i] = l.reg[this.I[i]]; for (let i = 0; i < VOR; i++) { z[this.nk + i] = l.la[i]; z[this.nk + VOR + i] = l.lo[i]; } }
  _wuerfle(a, u) { const P = this.prior[a]; for (let o = 0; o < this.q; o++) if (u < P[o]) return o; return this.q - 1; }
  tue(z, a) {
    let f = a; for (let j = 0; j < this.ort.length; j++) f = f * this.w[j] + z[this.ort[j]]; let o = this.best[f]; if (o < 0) o = this._wuerfle(a, misch(this.saat, f, 1)); if (this.d >= 0) { const v = z[this.d]; if (!(this.gesehen[f] >> v & 1) && this.gesehen[f]) o = this._wuerfle(a, misch(this.saat, f, 7 + v)); }
    const { nk, K, b1, b2, k } = this; let m = (1 << 30) | (1 << a) | (1 << (k + o)); for (const v of this.ev) if ((v.t < 0 || v.t === a) && z[v.p] === v.w) m |= 1 << v.x; for (let i = VOR - 1; i > 0; i--) { z[nk + i] = z[nk + i - 1]; z[nk + VOR + i] = z[nk + VOR + i - 1]; } z[nk] = a + 1; z[nk + VOR] = o + 1;
    for (let i = 0; i < nk; i++) { const x = K[i]; switch (x.art) { case ZS: if (m & b2[i]) z[i] = 0; else if (m & b1[i] && z[i] < x.c) z[i]++; break; case ZM: if (m & b2[i]) z[i] = 0; else if (m & b1[i]) z[i] = z[i] + 1 === x.c ? 0 : z[i] + 1; break; case LT: if (m & b1[i]) z[i] = 1; else if (m & b2[i]) z[i] = 2; break; case VA: z[i] = z[nk + x.c - 1]; break; case VO: z[i] = z[nk + VOR + x.c - 1]; break; default: if (m & b1[i]) z[i] = o + 1; } } return o;
  }
  text() { const { k, q, K, ev, ort, w, d, wd, saat, prior, kosten, frisch, frageart, I } = this; return { art: 'modell', k, q, K, ev, ort, w, best: Array.from(this.best), d, wd, gesehen: this.gesehen && Array.from(this.gesehen), saat, prior, kosten, frisch, frageart, I }; }
}
/** Was kommt heraus, wenn man in dieser Welt frisch anfängt und die Folge tut? */
export function ausgang(U, F) { const z = new Int32Array(U.n); U.neu(z); let o = 0; for (const a of F) if (a === U.k) U.neu(z); else o = U.tue(z, a); return o; }
/**
 * Eine Welt mit zwei Müttern. Beide Gesetze gelten zugleich und werden von denselben Taten bewegt. Das erste spricht zuerst; nur wo es schweigt (sein häufigstes Zeichen), spricht das zweite.
 * Keine der beiden Mütter hat je so eine Welt gesehen, und doch kennt ihre Erbauerin jede Antwort. A, B: Modelle · still: das Schweigen des ersten · um: welche Tat das zweite Gesetz dafür hält
 */
export class Doppelwelt {
  constructor({ A, B, still, um, frisch = 2, frageart = 'folge' }) { this.art = 'doppelt'; this.A = A instanceof Modell ? A : new Modell(A); this.B = B instanceof Modell ? B : new Modell(B); this.still = still; this.um = um; this.frisch = frisch; this.frageart = frageart; this.fragen = FRAGEN[frageart]; this.k = um.length; this.q = Math.max(this.A.q, this.B.q); this.n = this.A.n + this.B.n; this.kosten = um.map((b, i) => this.A.kosten?.[i] ?? this.B.kosten?.[b] ?? 1); this.za = new Int32Array(this.A.n); this.zb = new Int32Array(this.B.n); }
  static aus(A, B, { saat = 1, frisch = 2 } = {}) { let n = 0; const r = () => misch(saat, n++, 91), k = Math.max(A.k, B.k), um = Array.from({ length: k }, (_, i) => i), z = new Int32Array(A.n), H = new Int32Array(A.q); for (let i = k - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [um[i], um[j]] = [um[j], um[i]]; } for (let i = 0; i < 200; i++) { A.neu(z); for (const a of A.fragen(A.k, r)) H[A.tue(z, a)]++; } return new Doppelwelt({ A, B, still: H.indexOf(Math.max(...H)), um, frisch }); }
  neu(z) { const { za, zb, A, B } = this; A.neu(za); B.neu(zb); z.set(za, 0); z.set(zb, A.n); }
  tue(z, a) { const { za, zb, A, B, still } = this, b = this.um[a]; za.set(z.subarray(0, A.n)); zb.set(z.subarray(A.n, A.n + B.n)); const x = a < A.k ? A.tue(za, a) : still, y = b < B.k ? B.tue(zb, b) : 0; z.set(za, 0); z.set(zb, A.n); return x !== still ? x : y; }
  text() { return { art: 'doppelt', A: this.A.text(), B: this.B.text(), still: this.still, um: this.um, frisch: this.frisch, frageart: this.frageart }; }
}
/** Eine innere Welt aus ihrem Text */
export const ausText = (d) => (d.art === 'doppelt' ? new Doppelwelt(d) : new Modell(d));
