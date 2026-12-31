// Der Mitlauf: Alle Bausteine der Bibliothek leben mit.
//
// In einer Welt, in der dasselbe immer dasselbe zeigt, ist eine Behauptung nach einem einzigen Widerspruch erledigt. Darum darf die Bibliothek groß sein: Jede Maschine tritt mit jeder Besetzung ihrer Rollen an, läuft Schritt
// für Schritt neben dem Leben her und fällt beim ersten Widerspruch weg. Wer übrig ist, wird danach geordnet, wie kurz er das Erlebte macht: Preis des Bausteins, Preis der Besetzung, und jedes Zeichen, das er nicht vorher
// wusste. Wer später dazukommt, holt das ganze bisherige Leben nach. Je mehr schon erlebt ist, desto schneller scheiden Falsche aus: Breite ist spät billig. Wann wie viele antreten, entscheidet der Zuteiler.
// (Den Gedanken, alle noch möglichen Erklärungen mitzuführen, gibt es seit Mitchell 1982 als Versionsraum; Umsetzung und Maß sind von hier.)
import { triebwerk, uebersetze, MW } from '../vier/merkwerk.js';
import { NIE } from '../drei/merker.js';

const PM = new Map(); export function besetzungen(k, r, v = []) { const s = `${k}.${r}.${JSON.stringify(v)}`; let P = PM.get(s); if (!P) { P = []; const g = (L) => { if (L.length === r) { if (v.every(([i, j]) => L[i] < L[j])) P.push(L); return; } for (let a = 0; a < k; a++) if (!L.includes(a)) g([...L, a]); }; g([]); PM.set(s, P); } return P; }
const LQ = new Float64Array(4096); for (let i = 1; i < 4096; i++) LQ[i] = Math.log2(i);
export class Mitlauf {
  /** M: Maschinen, { n, R, sonst, aus, c, v, preis } · reihe: Nummern in der Reihenfolge, in der sie antreten */
  constructor(k, q, M, { KO, uhr, reihe = null, platz = 2048, dazu = 0 } = {}) { this.dazu = dazu; this.k = k; this.q = q; this.M = M; this.uhr = uhr; this.reihe = reihe || M.map((_, i) => i); this.kb = Float64Array.from({ length: 256 }, (_, n) => KO[n * 256 + n] / 1024); this.neuesFeld = KO[0] / 1024; this.pos = 0; this.nl = 0; this.kk = k * 16; this._platz(platz); this.best = Infinity; this.T = 0; this.angetreten = 0; this.H = []; }
  _platz(p) { const alt = this.p ? this : null, kk = this.kk, g = (T, n, X) => { const Y = new T(n); if (X) Y.set(X); return Y; }; this.s = g(Uint8Array, p, alt?.s); this.bits = g(Float64Array, p, alt?.bits); this.h = g(Int32Array, p, alt?.h); this.mi = g(Int32Array, p, alt?.mi); this.bi = g(Int32Array, p, alt?.bi); this.nx = g(Uint8Array, p * kk, alt?.nx); this.sg = g(Int8Array, p * kk, alt?.sg); this.cn = g(Uint8Array, p * kk, alt?.cn); this.p = p; }
  get offen() { return this.reihe.length - this.pos; }
  /** Die nächsten Maschinen der Reihe treten an und holen das bisherige Leben nach. l: { T, A, O, F } · zahl: so viele Behauptungen etwa · @returns wie viele antraten */
  antreten(l, zahl, grenze = Infinity) {
    // Die meisten scheiden nach wenigen Schritten aus. Darum wird die volle Übergangstafel erst gebaut, wenn eine Behauptung das ganze Leben übersteht; bis dahin genügt je Taste die Zeile ihrer Rolle
    const { k, kk, M, reihe, uhr, kb, neuesFeld } = this, { A, O, F } = l, T = l.T, sg = new Int8Array(kk), cn = new Uint8Array(kk), st = new Int32Array(kk), RO = Array(k).fill(null); let n = 0, arbeit = 0, marke = 0;
    while (this.pos < reihe.length && n < zahl && arbeit < grenze) {
      const i = reihe[this.pos++], m = M[i], r = m.R.length; if (r > k) continue; const P = besetzungen(k, r, m.v), p0 = m.preis + this.dazu + LQ[P.length], { aus } = m, sonst = m.sonst || null;
      for (let b = 0; b < P.length; b++) {
        const B = P[b]; n++; marke++; for (let a = 0; a < k; a++) RO[a] = sonst; for (let j = 0; j < r; j++) RO[B[j]] = m.R[j] || null; arbeit += k + 2;
        let s = 0, bits = p0, h = 7, t = 0; for (; t < T; t++) { if (F[t]) s = 0; const a = A[t], v = aus[s], f = a * 16 + v; if (st[f] !== marke) { st[f] = marke; sg[f] = O[t]; cn[f] = 1; bits += neuesFeld; } else if (sg[f] !== O[t]) break; else { const c = cn[f]; bits += kb[c]; if (c < 255) cn[f] = c + 1; } h = (Math.imul(h, 31) + v + 1) | 0; const R = RO[a]; if (R !== null) s = R[s]; } arbeit += t * 3 + 3; if (t < T) continue;
        if (this.nl === this.p) this._platz(this.p * 2); const x = this.nl++, y = x * kk; this.s[x] = s; this.bits[x] = bits; this.h[x] = h; this.mi[x] = i; this.bi[x] = b; for (let a = 0; a < k; a++) { const R = RO[a], z = y + a * 16; for (let q = 0; q < m.n; q++) this.nx[z + q] = R ? R[q] : q; } for (let f = 0; f < kk; f++) if (st[f] === marke) { this.sg[y + f] = sg[f]; this.cn[y + f] = cn[f]; } else this.sg[y + f] = -1; if (bits < this.best) this.best = bits; }
    } this.angetreten += n; uhr.n += arbeit; return n;
  }
  /** Ein Augenblick. frisch: davor begann eine neue Kopie der Welt */
  erlebe(a, o, frisch) {
    const { s, bits, h, nx, sg, cn, kk, kb, neuesFeld, M, mi, bi } = this, za = a * 16; let j = 0, best = Infinity; const n = this.nl; for (let c = 0; c < n; c++) { const y = c * kk + za, x = frisch ? 0 : s[c], v = M[mi[c]].aus[x], f = y + v, g = sg[f]; let b = bits[c]; if (g < 0) { sg[f] = o; cn[f] = 1; b += neuesFeld; } else if (g !== o) continue; else { const w = cn[f]; b += kb[w]; if (w < 255) cn[f] = w + 1; } const hh = (Math.imul(h[c], 31) + v + 1) | 0, sn = nx[y + x]; if (j !== c) { const z0 = c * kk, z1 = j * kk; nx.copyWithin(z1, z0, z0 + kk); sg.copyWithin(z1, z0, z0 + kk); cn.copyWithin(z1, z0, z0 + kk); mi[j] = mi[c]; bi[j] = bi[c]; } s[j] = sn; bits[j] = b; h[j] = hh; if (b < best) best = b; j++; } this.uhr.n += n * 3; this.nl = j; this.best = best; this.T++;
  }
  /** Behält nur die n kürzesten Behauptungen. Wer breit sucht, muss die Breite auch weiter bezahlen können: Jede mitlaufende Behauptung kostet in jedem Augenblick drei Schritte */
  behalte(n) { if (this.nl <= n) return 0; const { bits, kk } = this, g = Float64Array.from(bits.subarray(0, this.nl)).sort()[n - 1], vor = this.nl; let j = 0; for (let c = 0; c < vor; c++) { if (bits[c] > g || j >= n) continue; if (j !== c) { const a = c * kk, b = j * kk; for (const T of [this.nx, this.sg, this.cn]) T.copyWithin(b, a, a + kk); for (const T of [this.s, this.bits, this.h, this.mi, this.bi]) T[j] = T[c]; } j++; } this.nl = j; this.uhr.n += vor * 2; return vor - j; }
  /** Die kürzesten noch lebenden Behauptungen, gleiche Verläufe höchstens je einmal. Meist stehen sie unter den 64 kürzesten; nur sonst wird weiter geordnet */
  beste(n, je = 1) {
    const { bits, h, M, mi, bi, k, nl } = this, vor = (x, y) => bits[x] - bits[y] || mi[x] - mi[y] || bi[x] - bi[y]; this.uhr.n += nl + 20;
    const nimm = (L) => { const da = new Map(), R = []; for (const c of L) { const m = M[mi[c]], s = h[c] * 32 + m.c, z = da.get(s) || 0; if (z >= je) continue; da.set(s, z + 1); const P = besetzungen(k, m.R.length, m.v); R.push({ w: m, B: P[bi[c]], preis: m.preis + this.dazu + LQ[P.length], rang: bits[c], nr: mi[c], bib: 1 }); if (R.length >= n) break; } return R; };
    const V = new Int32Array(64); let c = 0; for (let x = 0; x < nl; x++) { if (c === 64 && vor(x, V[63]) >= 0) continue; let j = c < 64 ? c++ : 63; while (j > 0 && vor(x, V[j - 1]) < 0) { V[j] = V[j - 1]; j--; } V[j] = x; } const R = nimm(V.subarray(0, c)); if (R.length >= n || nl <= 64) return R;
    let L = Array.from({ length: nl }, (_, i) => i); if (nl > 400) { const g = Float64Array.from(bits.subarray(0, nl)).sort()[399]; L = L.filter((x) => bits[x] <= g); } return nimm(L.sort(vor));
  }
}
/** Wie ../vier/merkwerk.js · werkform, für Maschinen mit eigener Ansicht */
export function werkform5(w, B, k, q, preis) { const tab = uebersetze({ n: w.n, R: w.R, sonst: w.sonst }, B, k, q); return { art: MW, x: NIE, y: NIE, tab, n: w.n, s0: w.s0, aus: w.aus.every((v, i) => v === i) ? null : Uint8Array.from(w.aus), c: w.c, zeichen: false, trieb: triebwerk(tab, k, q, w.n, w.s0), preis, von: { w: { n: w.n, s0: w.s0, R: w.R, sonst: w.sonst, aus: w.aus, c: w.c }, B } }; }
