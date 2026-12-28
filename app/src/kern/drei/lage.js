// Was eine Welt im Augenblick einer Entscheidung überhaupt wissen kann, in Zahlen ohne Bezug zu einer bestimmten Welt.
//
//   Streit   Worin widersprechen sich die Erklärungen, die alle noch passen?
//   Klärung  Wie viel sicherer könnte sie danach die Fragen dieser Welt beantworten? Ein Streit, an dem keine Frage hängt, ist nichts wert (angeregt durch Gl. (3) der dritten Arbeit:
//            Die Kopplung ist die Überlappung mit dem, was beim Empfänger ankommt)
//   Zweifel  Welche eigenen Irrtümer würde dieser Versuch aufdecken, wenn es sie gäbe? Gemessen an Unterscheidungen, die bisher bedeutungslos schienen
//   Bedarf   Wie viele der Fragen, die diese Welt stellt, hängen an einem Feld, das der Versuch füllt?
//   Widerspruch  Welcher Anteil des Erlebten passt nicht zur besten Erklärung?
//   Würfel   eine Zufallszahl je Entscheidung: So kann ein Verfahren abwechseln, ohne einen Grund zu haben
//   Danach   Bleibt nach dem Versuch noch etwas zu unterscheiden übrig, oder hat er die eigenen Augen geblendet?
//
// Die ersten drei sieht man dem Versuch vorher an. Ob sie später etwas wert waren, zeigt nur der Verlauf danach.

import { IMMER, NIE, ZS, ZM, LT, VA, VO, VOR } from './merker.js';
import { formVon } from './briefe.js';
import { MERKMALE } from './verfahren.js';

export const ZWEIFEL = 36, PROBEN = 16;
const AUS = new Int8Array(64), FE = new Int32Array(64), SIG = new Int32Array(16), GW = new Float64Array(16), RJ = new Uint8Array(ZWEIFEL), LA = new Uint8Array(VOR), LO = new Uint8Array(VOR), GETROFFEN = new Uint8Array(ZWEIFEL);

/** Woran zweifelt sie gerade? Eine Stichprobe aus allen Unterscheidungen, die in der besten Erklärung nicht vorkommen, gewichtet mit dem, was P für die eigenen typischen Irrtümer hält */
export function zweifle(w) {
  const l = w.lerner, e = l.E[0], name = l._name(e.m) + l.erweitert * 1e10, z = w.zw; if (z && (z.fest || (z.name === name && l.T - z.seit < 40))) return z; const { D0, preis, kl } = l, V = w.P.verdacht, r = w.w, H = w.hinweise; if (l.zg !== V || l.zh !== H) { l.zg = V; l.zh = H; l.zp0 = Float64Array.from({ length: D0 }, (_, i) => V[kl[i]] * 2 ** (-preis[i] / 3) * (H ? H[formVon(l.formen[i], l.k, l.q)] || 1 : 1)); } const G = l.zp0, n = Math.min(ZWEIFEL, D0), I = new Int16Array(n).fill(-1), K = new Float64Array(n).fill(Infinity); let mx = 0;
  for (let i = 0; i < D0; i++) { const g = G[i], u = r(); if (!(g > 0) || e.m.includes(i)) continue; const s = -Math.log(1 - u) / g; if (s < K[mx]) { K[mx] = s; I[mx] = i; mx = 0; for (let j = 1; j < n; j++) if (K[j] > K[mx]) mx = j; } } const S = Array.from(I, (i, j) => j).filter((j) => I[j] >= 0).sort((a, b) => K[a] - K[b]).map((j) => [0, I[j], G[I[j]]]); l.uhr.n += D0;
  return (w.zw = { name, seit: l.T, J: Int16Array.from(S, (x) => x[1]), g: Float32Array.from(S, (x) => x[2]), T: 0, f: null });
}
/** Für jedes Feld der besten Erklärung und jeden Zweifel: Welche seiner Werte kamen hier schon vor? proben[j]: wie oft hat der Zweifel schon eine Gelegenheit verpasst, recht zu behalten */
export function abgleich(w, bis = w.lerner.T) {
  const l = w.lerner, z = zweifle(w), e = l.E[0], n = z.J.length; if (!z.art) { const J = z.J; z.art = Uint8Array.from(J, (d) => l.art[d]); z.c = Uint8Array.from(J, (d) => l.c[d]); z.m1 = Int32Array.from(J, (d) => l.m1[d]); z.m2 = Int32Array.from(J, (d) => l.m2[d]); z.anf = Uint8Array.from(J, (d) => l.anf[d]); } if (!z.f || z.nz !== e.n) { z.f = new Uint8Array(e.n * n); z.T = 0; z.nz = e.n; z.proben = new Uint16Array(n); }
  for (let t = z.T; t < bis; t++) { if (l.eng && l.G[t] >= l.L.weite) continue; let f = l.A[t]; const v0 = t * l.M; for (let j = 0; j < e.m.length; j++) f = f * e.w[j] + l.V[v0 + e.m[j]]; f *= n; for (let j = 0; j < n; j++) { const b = 1 << l.V[v0 + z.J[j]], a = z.f[f + j]; if (!(a & b)) { if (a) z.proben[j]++; z.f[f + j] = a | b; } } } l.uhr.n += Math.max(0, bis - z.T) * n; z.T = Math.max(z.T, bis); return z;
}

export class Lage {
  constructor(w) { this.w = w; this.l = w.lerner; this.k = w.lerner.k; this.kosten = w.umg.kosten; this.frisch = w.umg.frisch; const l = this.l, E = l.E; let n = 0, s = 0; this.gw = GW; for (let i = 0; i < Math.min(12, E.length); i++) { const g = l.gewicht(i); if (g < 1e-3) break; GW[i] = g; s += g; n++; } for (let i = 0; i < n; i++) GW[i] /= s; this.nE = n; this.brauchtDanach = w.brauchtDanach; this.x = new Float64Array(MERKMALE.length); this.vorsprung = 0; this.wurf = w.w(); }

  // ───────────────────────────────────────────────────────────────── Rollen ──
  /** Taten, auf die schon verschiedene Zeichen kamen, die wechselhaftesten zuerst. Weiß sie noch nichts, kommt jede in Frage */
  leser() { if (this.Y) return this.Y; const { l, k } = this, q = l.q, L = []; for (let a = 0; a < k; a++) { let s = 0, h = 0; for (let o = 0; o < q; o++) s += l.tz[a * q + o]; for (let o = 0; o < q; o++) { const p = l.tz[a * q + o] / (s || 1); if (p > 0) h -= p * Math.log2(p); } if (h > 0) L.push([h, a]); } L.sort((a, b) => b[0] - a[0] || a[1] - b[1]); return (this.Y = L.length ? L.slice(0, 3).map((x) => x[1]) : [...Array(k).keys()]); }
  /** Welche Tat bringt dieses Ereignis hervor? */
  _tat(x) { const { l, k } = this, q = l.q; if (x < 0) return -1; if (x < k) return x; if (x < k + q) { let b = -1, m = 0; for (let a = 0; a < k; a++) if (l.tz[a * q + x - k] > m) { m = l.tz[a * q + x - k]; b = a; } return b; } const v = l.ereignis[x - k - q]; return v.t >= 0 ? v.t : this._tat(l.xe[v.m]); }
  /** Die strittigen Unterscheidungen: erst jene, in denen sich passende Erklärungen unterscheiden, dann die stärksten Zweifel */
  streit() {
    if (this.S) return this.S; const { l } = this, E = l.E, G = new Map(), m0 = E[0].m; for (let i = 1; i < this.nE; i++) { for (const d of E[i].m) if (!m0.includes(d)) G.set(d, (G.get(d) || 0) + GW[i]); for (const d of m0) if (!E[i].m.includes(d)) G.set(d, (G.get(d) || 0) + GW[i]); }
    const L = [...G].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4).map(([d, g]) => this._posten(d, g, 'streit')), z = abgleich(this.w), O = Array.from(z.J, (d, j) => [z.g[j] * 0.7 ** z.proben[j], j]).sort((a, b) => b[0] - a[0] || a[1] - b[1]); for (const [g, j] of O.slice(0, 4)) L.push(this._posten(z.J[j], g, 'zweifel')); return (this.S = L);
  }
  _posten(d, g, quelle) { const l = this.l, art = l.art[d], c = l.c[d]; return { d, g, quelle, Z: art === VA || art === VO ? -1 : this._tat(l.xe[d]), R: art === LT || art === ZS || art === ZM ? this._tat(l.ye[d]) : -1, m: art === LT || art > VO ? 1 : c }; }

  // ───────────────────────────────────────────────────────────── Versuchspläne ──
  /** Setzt ein Muster in Pläne um: jede Belegung der Rollen, höchstens viele */
  plaene(M, viele = 30) {
    const { k, w } = this, r = w.w, zr = M.some((x) => x[0] === 'Z' || x[0] === 'R' || typeof x[1] === 'string'), y = M.some((x) => x[0] === 'Y'), nx = M.filter((x) => x[0] === 'X').length, qq = M.some((x) => x[0] === 'Q'), SL = zr ? this.streit() : [null], YL = y ? this.leser() : [-1], L = [];
    for (const s of SL) for (const Y of YL) { const nX = nx ? (nx === 1 ? k : k * k) : 1, X = []; if (nX <= 36 || nx < 3) for (let i = 0; i < nX; i++) X.push([i % k, Math.floor(i / k)]); else for (let i = 0; i < 12; i++) X.push(null); for (const x of X) for (let i = 0; i < (qq ? 6 : 1); i++) L.push([s, Y, x]); }
    if (L.length > viele) { for (let i = 0; i < viele; i++) { const j = i + Math.floor(r() * (L.length - i)); [L[i], L[j]] = [L[j], L[i]]; } L.length = viele; }
    const A = []; for (const [s, Y, x] of L) { const p = []; let ix = 0, gut = true; for (const [rolle, mal] of M) { if (rolle === 'Q') { for (const a of w.umg.fragen(k, r)) if (p.length < 24) p.push(a); continue; } let a = rolle === 'F' ? k : rolle === 'Y' ? Y : rolle === 'Z' ? s.Z : rolle === 'R' ? s.R : x && ix < 2 ? x[ix] : Math.floor(r() * k); if (rolle === 'X') ix++; if (a < 0) { if (rolle === 'R') { gut = false; break; } a = Math.floor(r() * k); } const m = typeof mal === 'number' ? mal : Math.max(1, (s?.m ?? 2) + (mal === 'm+1' ? 1 : mal === 'm-1' ? -1 : 0)); for (let i = 0; i < m && p.length < 24; i++) p.push(a); } if (gut && p.length) A.push({ p, s }); } this.l.uhr.n += A.length * 8; return A;
  }
  kostenVon(p) { let c = 0; for (const a of p) c += a === this.k ? this.frisch : this.kosten[a]; return c; }

  // ─────────────────────────────────────────────────────────────── Merkmale ──
  _uneinig(p, n) { const { l } = this, E = l.E, W = l.eng ? l.L.weite : 1e9; let m = 0; for (let i = 0; i < this.nE; i++) { l.spiele(E[i], p, n, false, AUS); let s = 17, g = l.alter; for (let j = 0; j < n; j++) { if (AUS[j] === -2) g = 0; else if (g++ < W) s = (Math.imul(s, 31) + AUS[j] + 3) | 0; } let x = 0; while (x < m && SIG[x] !== s) x++; if (x === m) { SIG[m] = s; KL[m++] = 0; } KL[x] += GW[i]; ZU[i] = x; } let g = 1; for (let i = 0; i < m; i++) g -= KL[i] * KL[i]; return g < 1e-9 ? 0 : g; }
  merkmale(p) {
    const { l, k } = this, n = p.length, x = new Float64Array(MERKMALE.length), e = l.E[0]; x[0] = this.kostenVon(p); x[1] = this.nE > 1 ? this._uneinig(p, n) : 0; x[14] = x[1] > 0 ? this._klaerung() : 0; x[10] = n;
    // Zweifel, Bedarf und Neuland entlang der Vorhersage der besten Erklärung
    const z = abgleich(this.w), B = this.bedarf(), nJ = z.J.length; l.spiele(e, p, n, false, AUS, FE); GETROFFEN.fill(0, 0, nJ); for (let j = 0; j < nJ; j++) RJ[j] = l.reg[z.J[j]]; for (let i = 0; i < VOR; i++) { LA[i] = l.la[i]; LO[i] = l.lo[i]; } let neu = 0, bed = 0, alter = l.alter; const weg = [], W = l.eng ? l.L.weite : 1e9; const { art, c, m1, m2, anf, f: ZF } = z;
    for (let s = 0; s < n; s++) { const a = p[s]; if (a === k) { for (let j = 0; j < nJ; j++) RJ[j] = anf[j]; LA.fill(0); LO.fill(0); alter = 0; continue; } const f = alter++ < W ? FE[s] : -1; let o = AUS[s]; if (f >= 0) { if (e.best[f] < 0) { if (!weg.includes(f)) { neu++; weg.push(f); bed += B.get(f) || 0; } } else for (let j = 0; j < nJ; j++) { const g = ZF[f * nJ + j]; if (g && !(g >> RJ[j] & 1)) GETROFFEN[j] = 1; } } if (o < 0) o = 0;
      const m = (1 << 30) | (1 << a) | (1 << (k + o)); for (let i = VOR - 1; i > 0; i--) { LA[i] = LA[i - 1]; LO[i] = LO[i - 1]; } LA[0] = a + 1; LO[0] = o + 1; if (s === n - 1) break; for (let j = 0; j < nJ; j++) { switch (art[j]) { case ZS: if (m & m2[j]) RJ[j] = 0; else if (m & m1[j] && RJ[j] < c[j]) RJ[j]++; break; case ZM: if (m & m2[j]) RJ[j] = 0; else if (m & m1[j]) RJ[j] = RJ[j] + 1 === c[j] ? 0 : RJ[j] + 1; break; case LT: if (m & m1[j]) RJ[j] = 1; else if (m & m2[j]) RJ[j] = 2; break; case VA: RJ[j] = LA[c[j] - 1]; break; case VO: RJ[j] = LO[c[j] - 1]; break; default: if (m & m1[j]) RJ[j] = o + 1; } } }
    let s = 0, alle = 0; for (let j = 0; j < nJ; j++) { const g = z.g[j] * 0.7 ** z.proben[j]; alle += z.g[j]; if (GETROFFEN[j]) s += g; } x[2] = alle ? s / alle : 0; x[3] = bed / PROBEN; x[4] = neu / n; l.uhr.n += n * nJ * 3;
    if (this.brauchtDanach && this.nE > 1) { let b = 0; for (const y of this.leser().slice(0, 2)) b = Math.max(b, this._uneinig([...p, y], n + 1) - x[1]); x[5] = b; }
    this.allgemein(x); return x;
  }
  /** Erwarteter Gewinn an Sicherheit bei den Fragen dieser Welt, wenn sich nach dem Plan nur noch jene Erklärungen halten, die denselben Verlauf vorhersagen */
  _klaerung() {
    const { l } = this, n = this.nE; if (!this.An) { const F = this.w.probefragen(), A = (this.An = new Int8Array(n * F.length)); this.nF = F.length; for (let i = 0; i < n; i++) for (let q = 0; q < F.length; q++) { l.spiele(l.E[i], F[q], F[q].length, true, AUS); A[i * F.length + q] = AUS[F[q].length - 1]; } this.vorher = this._sicher(null); } const s = this._sicher(ZU) - this.vorher; l.uhr.n += n * this.nF; return s > 1e-9 ? s : 0;
  }
  /** Mittlere Sicherheit über alle Fragen; Z: zu welcher Gruppe jede Erklärung nach dem Plan gehört */
  _sicher(Z) { const { nE: n, nF, An } = this, q0 = this.l.q; let s = 0; for (let q = 0; q < nF; q++) { SU.fill(0); for (let i = 0; i < n; i++) { const o = An[i * nF + q]; if (o >= 0) SU[(Z ? Z[i] : 0) * 8 + o] += GW[i]; } for (let g = 0; g < n * 8; g += 8) { let m = 0; for (let o = 0; o < q0; o++) if (SU[g + o] > m) m = SU[g + o]; s += m; } } return s / nF; }
  /** Merkmale der Lage, die vor jedem Plan feststehen */
  allgemein(x) { const { l, w } = this; x[6] = w.restAnteil(); x[7] = w.brauchtOffen ? this.offen() : 0; if (this.viel === undefined) { let h = 0; for (let i = 0; i < this.nE; i++) h -= GW[i] * Math.log2(GW[i]); this.viel = this.nE > 1 ? h / Math.log2(12) : 0; } x[8] = this.viel; x[9] = Math.min(1, (l.T - Math.max(0, l.ueberraschung)) / 50); x[11] = this.vorsprung; x[12] = l.T ? l.E[0].fehler / l.T : 0; x[13] = this.wurf; return x; }

  // ───────────────────────────────────────────────────── Was die Fragen dieser Welt noch offen lassen ──
  bedarf() { if (this.B) return this.B; const { l, w } = this, e = l.E[0], K = l._kette(e), B = new Map(); for (const f of w.probefragen()) { const n = f.length, u = l.spiele(e, f, n, true, AUS, FE); const z = K.zeichen ? (u < n ? FE[u] : -1) : AUS[n - 1] < 0 ? FE[n - 1] : -1; if (z >= 0) B.set(z, (B.get(z) || 0) + 1); } return (this.B = B); }
  /** Anteil der Fragen, auf die sie noch keine sichere Antwort hat */
  offen() { if (this.o === undefined) { const F = this.w.probefragen(); let n = 0; for (const f of F) if (this.l.antworte(f, 8).p < 0.9) n++; this.o = n / F.length; } return this.o; }
}
const KL = new Float64Array(16), ZU = new Uint8Array(16), SU = new Float64Array(16 * 8);
