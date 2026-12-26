// Die Lieder der Bewohner. Jeder hat genau eines, und er hat es schon immer: Es folgt aus seiner Person, nicht aus dem Tag.
// Gesungen wird ohne Worte – ein Summen, ein La, ein Mo –, mit einer Kehle, die nur ihm gehört: Länge des Rachens, Hauch,
// Zittern, wie er in den Ton hineingleitet. Manche zupfen leise etwas dazu: Harfe oder Laute sind Aufnahmen und kommen erst beim Abspielen
// dazu (werkbank.js: _begleitet); hier entstehen dafür nur die Noten.

import { TAU, biquad, db, enden, gauss, glatt, klemm, lautest, mal, rauschen, rng, same, siebe, spitze } from './dsp.js';
import { VOKAL } from './instrumente.js';
import { wuerfle } from './erbgut.js';
import { TAKTE } from './stile.js';
import { noten } from './satz.js';

/** Silben: Mitlaut, Selbstlaut. Im Englischen offener, im Deutschen dunkler */
export const SILBEN = { de: [['l', 'a'], ['n', 'a'], ['m', 'o'], ['l', 'u'], ['h', 'o'], ['d', 'a'], ['l', 'e']], en: [['l', 'a'], ['d', 'a'], ['', 'o'], ['n', 'a'], ['l', 'i'], ['h', 'a'], ['m', 'e']] };
/**
 * Das Lied einer Person als Erbgut. p: { a: Zufallszahl, i: Nummer, g: 0 Frau | 1 Mann, klein, z: Wesenszüge } – immer dasselbe Lied
 * @param {object} o { skala, grund: 0…11 der Welt }
 */
export function lied(p, { skala = null, grund = 0 } = {}) {
  const r = rng(same('lied', p.a | 0, p.i | 0)), z = p.z || [], art = (z[4] ?? r()) > 0.62 ? 'nacht' : (z[0] ?? r()) > 0.66 ? 'fest' : r() < 0.4 ? 'ruine' : r() < 0.5 ? 'samt' : 'eden', g = wuerfle(r, { genre: art, skala, grund }), T = TAKTE[g.k]; g.t = Math.round(klemm(g.t, 60, 112)); const bs = (T.l * 60) / g.t, n = klemm(Math.round(17 / (3 * bs)), 2, 6), mitte = p.klein ? 74 : p.g ? 53 : 66; g.f = [['V', Math.max(1, Math.round(2.4 / bs)), 0.5], ['A', n, 0.55], ['B', n, 0.68], ['A', n, 0.6], ['N', 2, 0.4]]; g.dr = {}; g.ku = 0; g.sw = 0; g.ph = n; g.ru = 0.4;
  g.o = mitte + Math.round((r() - 0.5) * 5); g.st = [singstimme(g.o)]; if (r() < 0.62) g.st.push(begleitung({ nacht: 'harfe', fest: 'laute', ruine: 'laute', samt: 'klavier', eden: 'harfe' }[art], r() < 0.6 ? 'gebrochen' : 'rollen', T)); g.art = art; return g;
}
/** Die Stimme, die gesungen wird: nur ihre Noten zählen. Kein Instrument setzt ihr Grenzen */
export const singstimme = (o) => ({ r: 'mel', i: 'streicher', a: 'lied', o, l: 0, b: 0, n: 0.4, h: 0.6, wo: 65535 });
/** Was dazu gezupft wird */
export const begleitung = (i, a, T) => ({ r: 'arp', i, a, ra: 0.5, mu: T.l === 3 ? [0, 2, 3, 2, 4, 2] : [0, 2, 3, 2, 4, 2, 3, 2], o: 58, l: -4, b: 0, n: 0.3, h: 0.6, wo: 65535 });
/** Die Noten der Singstimme und, getrennt davon, die Begleitung als eigene Partitur */
export function trenne(P) { const wie = P.spuren.map((s) => s.rolle === 'mel'), M = P.N.filter((q) => wie[q[4]]).map((q) => q.slice(0, 5)), nr = [], S = P.spuren.filter((s, i) => { if (wie[i]) return false; nr[i] = nr.filter((x) => x !== undefined).length; return true; }), K = P.N.map((q, k) => k).filter((k) => !wie[P.N[k][4]]); return { M, P: K.length ? { dauer: P.dauer, spuren: S, N: K.map((k) => P.N[k].map((x, j) => (j === 4 ? nr[x] : x))), enden: K.map((k) => P.enden[k]) } : null }; }
/** Wie diese Kehle klingt */
export function kehlkopf(p) { const r = rng(same('kehle', p.a | 0)); return { lang: (p.klein ? 1.28 : p.g ? 0.98 : 1.14) * (0.95 + 0.1 * r()), hauch: 0.03 + 0.09 * r(), vib: 4.7 + 1.1 * r(), tief: 0.012 + 0.012 * r(), hell: 1.05 + 0.35 * r(), gleit: 0.05 + 0.09 * r(), summt: r() < 0.34 }; }

/**
 * Eine Kehle singt eine Stimme. M: [[Beginn, Dauer, Tonhöhe, Stärke]…] in Sekunden, W: je Ton { neu: neuer Ansatz, s: [Mitlaut, Selbstlaut], bind: ohne Mitlaut weiter },
 * K: kehlkopf(), n: Länge in Abtastwerten @returns {Float32Array} −20 LUFS, trocken
 */
export function singt(M, W, K, r, sr, n) {
  // Grundfrequenz, Stärke und Mundstellung in kleinen Schritten
  const B = 48, nb = Math.ceil(n / B) + 1, F = new Float32Array(nb), A = new Float32Array(nb), H = new Float32Array(nb), V = [0, 1, 2, 3].map(() => new Float32Array(nb)), G = [0, 1, 2, 3].map(() => new Float32Array(nb)); let j = 0, f = 440 * 2 ** ((M[0][2] - 69) / 12), jit = 0; const mund = VOKAL.m, ziel = (v, k) => v[k];
  const st = [0, 1, 2, 3].map((k) => [...ziel(mund, k)]);
  for (let b = 0; b < nb; b++) { const t = (b * B) / sr; while (j < M.length - 1 && t >= M[j + 1][0] - 0.02) j++; const [a, d, m, v] = M[j], w = W[j], q = t - a, z = 440 * 2 ** ((m - 69) / 12) * (w.neu && q < 0.14 ? 2 ** ((-0.9 * (1 - glatt(0, 0.14, q))) / 12) : 1); f += (z - f) * (1 - Math.exp(-B / sr / (K.gleit * 0.42))); jit += (gauss(r) * 0.004 - jit) * 0.12; const vb = glatt(0.22, 0.7, q) * (d > 0.5 ? 1 : 0.35); F[b] = f * (1 + jit + K.tief * vb * Math.sin(TAU * K.vib * t)); const letzt = W[j + 1]?.neu ?? true, u = klemm(q / d, 0, 1); let s = q < -0.02 || q > d + 0.12 ? 0 : (w.neu ? glatt(-0.01, 0.09, q) : 1) * (letzt ? 1 - glatt(d - 0.14, d + 0.05, q) : 1) * (0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * (0.55 + 0.5 * v); const kon = !w.bind && w.s[0] && w.s[0] !== 'h' ? 1 - glatt(0.015, 0.085, Math.abs(q)) : 0; s *= 1 - 0.55 * kon; A[b] = s; H[b] = w.s[0] === 'h' && q > -0.02 && q < 0.09 ? 0.5 : 0; const X = kon > 0.5 || w.s[1] === 'm' ? VOKAL.m : VOKAL[w.s[1]]; for (let k = 0; k < 4; k++) { st[k][0] += (X[k][0] - st[k][0]) * 0.055; st[k][2] += (X[k][2] - st[k][2]) * 0.055; V[k][b] = st[k][0] * K.lang; G[k][b] = db(st[k][2]) * Math.sqrt(X[k][1]); } }
  // Quelle: eine Schwingung mit fallenden Teiltönen; drei Tafeln für tiefe, mittlere, hohe Lage
  const tief = 440 * 2 ** ((Math.max(...M.map((q) => q[2])) - 69) / 12), kx = Math.max(4, Math.floor(6400 / tief)), T = new Float32Array(2049); for (let k = 1; k <= kx; k++) { const am = k ** -K.hell, ph = r() * 1.2; for (let i = 0; i <= 2048; i++) T[i] += am * Math.sin((TAU * k * i) / 2048 + ph); } const x = new Float32Array(n), N = rauschen(n, r); siebe(N, biquad('hoch', 900, 0.7, sr)); let ph = 0; for (let i = 0; i < n; i++) { const b = i / B, k = b | 0, u = b - k, fr = F[k] + (F[k + 1] - F[k]) * u, a = A[k] + (A[k + 1] - A[k]) * u, h = H[k] + (H[k + 1] - H[k]) * u; ph += (fr * 2048) / sr; if (ph >= 2048) ph -= 2048; const e = ph | 0, puls = 0.6 + 0.4 * Math.sin((TAU * ph) / 2048); x[i] = (T[e] + (T[e + 1] - T[e]) * (ph - e)) * a + N[i] * (K.hauch * a * puls * 1.6 + h * 0.3); }
  const o = new Float32Array(n), gr = siebe(Float32Array.from(x), biquad('tief', 300 * K.lang, 0.7, sr)); for (let i = 0; i < n; i++) o[i] = 0.12 * gr[i]; for (let k = 0; k < 4; k++) { const Q0 = [6, 7, 9, 10][k]; let x1 = 0, x2 = 0, c = null; for (let b = 0; b < nb - 1; b++) { if (b % 2 === 0 || !c) c = biquad('band', V[k][b], Q0, sr); const ga = G[k][b], e = Math.min(n, (b + 1) * B); for (let i = b * B; i < e; i++) { const y = c[0] * x[i] + x1; x1 = c[1] * x[i] - c[3] * y + x2; x2 = c[2] * x[i] - c[4] * y; o[i] += y * ga; } } }
  siebe(o, biquad('hoch', 90, 0.7, sr)); siebe(o, biquad('hochregal', 1700, 0.7, sr, 5)); mal(o, db(-20 - lautest([o], sr)));
  return o;
}
/** Singt ein Lied. o: { p: Person, skala, grund, sprache: 'de' | 'en' } @returns {{ d: Float32Array, sr: number, silben: number[], P: object|null, pg: number }} silben: wann der Mund aufgeht (s); P: die Begleitung, um pg dB gedämpft */
export function singe({ p, skala = null, grund = 0, sprache = 'de' }) {
  const sr = 24000, g = lied(p, { skala, grund }), P = noten(g), { M, P: B } = trenne(P), K = kehlkopf(p), r = rng(same('singt', p.a | 0)), n = Math.ceil((P.dauer + 2.4) * sr), S = SILBEN[sprache === 'en' ? 'en' : 'de'], eigen = [0, 1, 2].map(() => S[Math.floor(r() * S.length)]);
  for (let i = 0; i < M.length - 1; i++) { const e = M[i][0] + M[i][1], z = M[i + 1][0]; if (z - e < 0.16) M[i][1] = z - M[i][0]; }        // gebunden, wo keine Pause steht
  const silben = [], W = M.map((q, i) => { const neu = i === 0 || q[0] - (M[i - 1][0] + M[i - 1][1]) > 0.1, s = K.summt ? ['m', 'm'] : eigen[(i * 2 + (q[1] > 1.2 ? 1 : 0)) % 3]; if (neu || r() < 0.7) silben.push(q[0]); return { neu, s, bind: !neu && r() < 0.35 }; }); const o = singt(M, W, K, r, sr, n);
  enden(o, sr, 0.01, 0.4); const s = spitze(o); if (s > 0.85) mal(o, 0.85 / s); return { d: o, sr, silben, g, P: B, pg: -8 };
}
