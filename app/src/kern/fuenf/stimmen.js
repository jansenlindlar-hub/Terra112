// Stimmen: Was erwarten alle, die noch recht haben könnten?
//
// Bis GENESIS IV entschied sich ein Versuch draußen danach, worüber höchstens zwölf Erklärungen uneins waren. Im Mitlauf leben oft Hunderte. Hier stimmt ab, wer noch lebt, mit dem Gewicht seiner Kürze: Welche Zeichen sagt
// jeder für einen Plan voraus, in wie viele Lager zerfallen sie danach, und wie viel sicherer wären dann die Antworten auf die Fragen, die diese Welt stellt? Ein guter Versuch ist einer, der viele widerlegt, egal wie er ausgeht.
// (Bekannt als Versuchsplanung nach erwartetem Erkenntnisgewinn, Lindley 1956; die Umsetzung über den Mitlauf ist von hier.) Wie viele Stimmen gehört werden, ist eine Frage der Rechenarbeit, und darüber entscheidet der Zuteiler.
import { VOR } from '../drei/merker.js';
const AUS = new Int8Array(64); void VOR;
export class Stimmen {
  /** l: Lernerin mit Mitlauf · hoechst: so viele Stimmen · fragen: Probefragen */
  constructor(l, hoechst, fragen) {
    const { k, bib } = l, kk = k * 16, n0 = bib ? Math.min(hoechst, bib.nl) : 0, uhr = l.uhr; let I = []; if (n0) { const { bits, nl } = bib; if (nl <= hoechst) I = Array.from({ length: nl }, (_, i) => i); else { const S = Float64Array.from(bits.subarray(0, nl)).sort(), g = S[hoechst - 1]; for (let i = 0; i < nl && I.length < hoechst; i++) if (bits[i] <= g) I.push(i); } uhr.n += nl; }
    // Tafeln aus der Werkstatt stimmen mit, sofern sie noch zu allem passen
    const T = [], X = []; for (const e of l.E.slice(0, 12)) { if (e.fehler && l.E[0].fehler === 0) continue; const w = e.m.length === 1 ? l.werke.find((x) => x.i === e.m[0]) : null; if (w?.bib) continue; const f = w && l.formen[e.m[0]]; if (f?.tab && f.n <= 16 && !e.fehler) T.push([e, f, e.m[0]]); else X.push(e); }
    // Erklärungen aus mehreren Begriffen haben keine einfache Tafel; sie spielen den Plan selbst durch
    this.X = X; this.l = l; const M0 = I.length + T.length, N = M0 + X.length; this.m0 = M0; this.n = N; this.k = k; this.q = l.q; this.kk = kk; this.uhr = uhr; this.nx = new Uint8Array(N * kk); this.out = new Int8Array(N * kk).fill(-1); this.s = new Uint8Array(N); this.g = new Float64Array(N); this.z = new Uint16Array(N); if (!N) return; let min = Infinity; const R = new Float64Array(N);
    I.forEach((c, i) => { const aus = bib.M[bib.mi[c]].aus, a0 = c * kk, z0 = i * kk; for (let a = 0; a < k; a++) for (let s = 0; s < aus.length; s++) { const y = a * 16 + s; this.nx[z0 + y] = bib.nx[a0 + y]; this.out[z0 + y] = bib.sg[a0 + a * 16 + aus[s]]; } this.s[i] = l.neu ? 0 : bib.s[c]; R[i] = bib.bits[c]; if (R[i] < min) min = R[i]; });
    T.forEach(([e, f, d], j) => { const i = I.length + j, z0 = i * kk; for (let a = 0; a < k; a++) for (let s = 0; s < f.n; s++) { this.nx[z0 + a * 16 + s] = f.tab[a * l.q * f.n + s]; this.out[z0 + a * 16 + s] = e.best[a * f.c + (f.aus ? f.aus[s] : s)]; } this.s[i] = l.mz[d]; R[i] = e.rang; if (R[i] < min) min = R[i]; });
    X.forEach((e, j) => { R[M0 + j] = e.rang; if (e.rang < min) min = e.rang; }); let s = 0; for (let i = 0; i < N; i++) s += this.g[i] = 2 ** Math.max(-40, min - R[i]); for (let i = 0; i < N; i++) this.g[i] /= s; uhr.n += N * k * 4;
    const F = (this.F = fragen), nF = F.length, An = (this.An = new Int8Array(N * nF)); let arbeit = 0; for (let j = 0; j < nF; j++) { const f = F[j]; arbeit += f.length * M0; for (let i = M0; i < N; i++) { l.spiele(X[i - M0], f, f.length, true, AUS); An[i * nF + j] = AUS[f.length - 1]; } for (let i = 0; i < M0; i++) { const z0 = i * kk; let x = 0, o = -1; for (let t = 0; t < f.length; t++) { const y = z0 + f[t] * 16 + x; o = this.out[y]; x = this.nx[y]; } An[i * nF + j] = o; } } uhr.n += arbeit; this.z.fill(0); this.vorher = this._sicher(1);
  }
  _sicher(lager) { const { n, An, g, z, q } = this, nF = this.F.length, SU = (this.SU ||= new Float64Array((this.n + 1) * q)); let s = 0; for (let j = 0; j < nF; j++) { SU.fill(0, 0, lager * q); for (let i = 0; i < n; i++) { const o = An[i * nF + j]; if (o >= 0) SU[z[i] * q + o] += g[i]; } for (let c = 0; c < lager * q; c += q) { let m = 0; for (let o = 0; o < q; o++) if (SU[c + o] > m) m = SU[c + o]; s += m; } } this.uhr.n += n * nF; return s / nF; }
  /** In welche Lager zerfallen die Stimmen, wenn dieser Plan ausgeführt wird? @returns {[Uneinigkeit, Klärung]} */
  plan(p) {
    const { n, kk, k, nx, out, s, g, z } = this, H = (this.H ||= new Int32Array(n)); if (n < 2) return [0, 0]; const m0 = this.m0; for (let i = m0; i < n; i++) { this.l.spiele(this.X[i - m0], p, p.length, false, AUS); let h = 17; for (let t = 0; t < p.length; t++) if (p[t] !== k) h = (Math.imul(h, 31) + AUS[t] + 3) | 0; H[i] = h; } for (let i = 0; i < m0; i++) { let x = s[i], h = 17; const z0 = i * kk; for (let t = 0; t < p.length; t++) { const a = p[t]; if (a === k) { x = 0; continue; } const y = z0 + a * 16 + x; h = (Math.imul(h, 31) + out[y] + 3) | 0; x = nx[y]; } H[i] = h; } this.uhr.n += n * p.length * 2;
    const M = new Map(), P = []; let lager = 0; for (let i = 0; i < n; i++) { let c = M.get(H[i]); if (c === undefined) { M.set(H[i], (c = lager++)); P.push(0); } z[i] = c; P[c] += g[i]; } let u = 1; for (const x of P) u -= x * x; if (lager < 2 || u < 1e-9) return [0, 0]; const kl = this._sicher(lager) - this.vorher; return [u, kl > 1e-9 ? kl : 0];
  }
}
