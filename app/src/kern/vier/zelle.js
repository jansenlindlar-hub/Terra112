// Eine Zelle: ein Zähler mit einem Rand, an dem jedes Ereignis drehen darf. Aus dieser einen Bauform und dem, was der eigene Verlauf übrig lässt, setzt eine Welt neue Begriffe zusammen.
//
//   n      so viele Werte · ring: hinter dem letzten kommt wieder der erste, sonst ist dort eine Wand · s0: Wert bei einem frischen Anfang
//   op[e]  was Ereignis e tut: 0 nichts · 1 einen weiter · 2 einen zurück · 3 auf null · 4 ans Ende · 5 auf eins.  e: Taten 0 … k−1, Zeichen k … k+q−1, „sonst“ k+q (wirkt, wenn weder Tat noch Zeichen etwas tun)
//
// Gesucht wird, indem immer nur ein Grund geändert wird: die Wirkung eines Ereignisses, ein Wert mehr oder weniger, Wand oder Ring, der Anfang. Was die Länge des Erlebten am stärksten verkürzt, bleibt.

import { zufall } from '../sprache.js';

export const OPS = ['nichts', 'eins weiter', 'eins zurück', 'auf null', 'ans Ende', 'auf eins'], NMAX = 8;
export const PREISE0 = Object.freeze({ zelle: 2, n: 0.6, ring: 1, start: 2.5, nichts: 0.5, op: Object.freeze([0, 2.4, 2.8, 2.8, 3.4, 4]), zeichen: 3.5, sonst: 2.5 });
export const wirke = (op, v, n, ring) => (op === 0 ? v : op === 1 ? (v + 1 < n ? v + 1 : ring ? 0 : v) : op === 2 ? (v > 0 ? v - 1 : ring ? n - 1 : 0) : op === 3 ? 0 : op === 4 ? n - 1 : n > 1 ? 1 : 0);
/** Beschreibungslänge in Bit */
export function preisZelle(z, k, q, Q = PREISE0) { let b = Q.zelle + Q.n * z.n + (z.ring ? Q.ring : 0) + (z.s0 ? Q.start : 0); for (let e = 0; e <= k + q; e++) { const o = z.op[e]; if (e < k) b += o ? Q.op[o] : Q.nichts; else if (o) b += Q.op[o] + (e < k + q ? Q.zeichen : Q.sonst); } return b; }
/** Als Werkzeug mit Rollen und die Besetzung dazu */
export function alsWerk(z, k, q) { const R = [], B = [], T = (o) => Array.from({ length: z.n }, (_, v) => wirke(o, v, z.n, z.ring)); for (let e = 0; e < k + q; e++) if (z.op[e]) { R.push(T(z.op[e])); B.push(e); } const so = z.op[k + q]; if (!R.length) { R.push(T(so)); B.push(0); if (!so) return null; } return R.length > 6 ? null : { w: { n: z.n, s0: z.s0, R, sonst: so ? T(so) : null, name: 'Zelle' }, B }; }
export const zelleName = (z) => `${z.n}${z.ring ? 'r' : 'w'}${z.s0}.${Array.from(z.op).join('')}`;

const TAB = new Uint8Array(64 * 64 * 8), ZAEHL = new Uint8Array(1 << 16);
/** Sucht Zellen, die zusammen mit höchstens einer schon benutzten Unterscheidung den Verlauf am kürzesten machen.
 *  starts: Zellen, bei denen angefangen wird · basis: Nummern angeborener Unterscheidungen, die danebenstehen dürfen (−1: allein) */
export function sucheZellen(l, { starts, basis = [-1], Q = PREISE0, zuege = 8, viele = 8, saat = 1, breit = 1 }) {
  const { k, q, T, A, O, F, G, V, M, KO, preis, wt } = l, W = l.eng ? l.L.weite : 256, r = zufall(saat * 977 + 13), E = k + q + 1, gesehen = new Map();
  const wert = (z) => {
    const s = zelleName(z); let x = gesehen.get(s); if (x !== undefined) return x; const { n } = z, op = z.op, so = op[E - 1]; for (let a = 0; a < k; a++) for (let o = 0; o < q; o++) for (let v = 0; v < n; v++) { let t = wirke(op[a], v, n, z.ring); t = wirke(op[k + o], t, n, z.ring); if (!op[a] && !op[k + o]) t = wirke(so, t, n, z.ring); TAB[(a * q + o) * 8 + v] = t; }
    const p = preisZelle(z, k, q, Q); let best = Infinity, bei = -1; for (const b of basis) { const wb = b < 0 ? 1 : wt[b], gr = k * n * wb * (q + 1); if (gr > ZAEHL.length) continue; ZAEHL.fill(0, 0, gr); let v = z.s0, bit = 0; for (let t = 0; t < T; t++) { if (F[t]) v = z.s0; const a = A[t], o = O[t]; if (G[t] < W) { const i = ((a * n + v) * wb + (b < 0 ? 0 : V[t * M + b])) * (q + 1), y = ZAEHL[i + q]; bit += KO[y * 256 + ZAEHL[i + o]]; if (y < 255) { ZAEHL[i + q]++; ZAEHL[i + o]++; } } v = TAB[(a * q + o) * 8 + v]; } const w = p + (b < 0 ? 0 : preis[b]) + bit / 1024; if (w < best) { best = w; bei = b; } } l.uhr.n += basis.length * (T * 2 + 20) + k * q * n; x = { z, w: best, p, bei }; gesehen.set(s, x); return x; };
  const nachbarn = (z) => { const L = []; const neu = (f) => { const y = { n: z.n, ring: z.ring, s0: z.s0, op: Uint8Array.from(z.op) }; f(y); if (y.s0 < y.n) L.push(y); }; for (let e = 0; e < E; e++) for (let o = 0; o < 6; o++) if (o !== z.op[e] && !(o === 5 && z.n < 3) && !(o === 4 && z.n < 2) && !(e >= k && (o > 3))) neu((y) => { y.op[e] = o; }); if (z.n < NMAX) neu((y) => { y.n++; }); if (z.n > 2) neu((y) => { y.n--; }); neu((y) => { y.ring = !y.ring; }); for (let s = 0; s < z.n; s++) if (s !== z.s0) neu((y) => { y.s0 = s; }); return L; };
  for (const s of starts) { let B = [wert(s)]; for (let j = 0; j < zuege; j++) { const K = []; for (const b of B) for (const y of nachbarn(b.z)) K.push(wert(y)); K.sort((a, b) => a.w - b.w); const neu = K.slice(0, breit); if (!neu.length || neu[0].w >= B[0].w - 1e-9) break; B = neu; } }
  return [...gesehen.values()].sort((a, b) => a.w - b.w || (zelleName(a.z) < zelleName(b.z) ? -1 : 1)).slice(0, viele);
}
/** Anfänge aus dem Nichts: Jede Tat allein, als Ring und an der Wand */
export function anfaenge(k, q) { const L = []; for (let a = 0; a < k; a++) for (const [n, ring] of [[2, true], [3, false]]) { const op = new Uint8Array(k + q + 1); op[a] = 1; L.push({ n, ring, s0: 0, op }); } return L; }
