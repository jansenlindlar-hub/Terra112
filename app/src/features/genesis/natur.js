// Farben, die es in der Natur gibt.
//
// GENESIS färbt seine Pflanzen mit einem Programm, und das darf jede Farbe nennen, auch einen Regenbogen von der Wurzel bis zur Spitze. Auf echten Blattfotos sieht man sofort, dass es das nicht gibt. Hier wird
// übersetzt, was es meint: Ein Blatt ist grün in vielen Spielarten, herbstlich oder dunkelrot wie eine Blutbuche; ein Blütenblatt behält seinen Ton, schwankt aber nur wenig; ein hoher Stiel ist verholzt, ein
// niedriger grün; was kein Blatt hat, wächst wie ein Pilz: ocker, braun, elfenbein, manchmal rot. Was die eine Art von der anderen unterscheidet, bleibt: wie hell, wie satt, wohin sie neigt.

import { oklab, oklch } from '../../evolve/color.js';

const TAU = 6.283185307, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), ganz = (x) => ((x % 1) + 1) % 1, weg = (a, b) => { const d = b - a; return d - Math.round(d); };
/** Laub: [Ton (OKLCH, in Umdrehungen), Buntheit, Helligkeit] */
export const LAUB = [[0.335, 0.1, 0.55], [0.36, 0.09, 0.5], [0.305, 0.11, 0.62], [0.26, 0.125, 0.72], [0.19, 0.13, 0.64], [0.1, 0.125, 0.5], [0.03, 0.07, 0.37]];
/** Nadeln und schmales Laub: Blaufichte, Fichte, Kiefer, herbstliche Lärche */
export const NADEL = [[0.4, 0.065, 0.46], [0.36, 0.075, 0.5], [0.33, 0.085, 0.56], [0.27, 0.1, 0.68]];
/** Die nächste Farbe einer Reihe und wie weit sie weg ist */
export function naechste(L, h) { let b = L[0], w = 9; for (const q of L) { const e = Math.abs(weg(h, q[0])); if (e < w) { w = e; b = q; } } return [b, w]; }
const PILZ = [[0.17, 0.055, 0.55], [0.22, 0.06, 0.7], [0.12, 0.07, 0.45], [0.27, 0.035, 0.84], [0.075, 0.135, 0.5], [0.2, 0.03, 0.6]], lab = [0, 0, 0], out3 = [0, 0, 0];

/** @param {Uint8Array} c Farben je Ecke (linear), @param {Uint8Array|null} blatt Angaben je Ecke (evolve/domains/blatt.js), @param {number} saat, @param {number} hoehe der Pflanze [m] */
export function natuerlich(c, blatt, saat, hoehe) {
  const n = c.length / 3, M = [0, 1, 2].map(() => ({ x: 0, y: 0, L: 0, n: 0 })), art = (i) => { const a = blatt ? blatt[i * 4 + 2] >> 6 : 0; return a > 1 ? 2 : a; }, T = new Float32Array(c.length), z = ganz(saat * 0.6180339);
  for (let i = 0; i < n; i++) { oklab(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, lab); const m = M[art(i)]; T[i * 3] = lab[0]; T[i * 3 + 1] = lab[1]; T[i * 3 + 2] = lab[2]; m.x += lab[1]; m.y += lab[2]; m.L += lab[0]; m.n++; }
  const mittel = (m) => (m.n ? { h: ganz(Math.atan2(m.y, m.x) / TAU), L: m.L / m.n } : null), H = M.map(mittel), kahl = !H[1] && !H[2]; let laub = LAUB[Math.floor(z * 3)]; if (H[2]) { const [b, w] = naechste(hoehe > 3 ? LAUB : LAUB.slice(0, 3), H[2].h); if (w < (hoehe > 3 ? 0.075 : 0.2)) laub = b; else if (z > 0.88) laub = LAUB[6]; }          // Herbstlaub tragen Bäume; Kräuter sind grün, selten dunkelrot
  const pilz = PILZ[Math.floor(z * PILZ.length)], aus = new Uint8Array(c.length);
  for (let i = 0; i < n; i++) {
    const a = art(i), L = T[i * 3], C = Math.hypot(T[i * 3 + 1], T[i * 3 + 2]), h = C > 0.01 ? ganz(Math.atan2(T[i * 3 + 2], T[i * 3 + 1]) / TAU) : H[a].h, d = L - H[a].L; let l, k, t;
    if (a === 2) { l = klemm(0.62 * laub[2] + 0.38 * H[2].L + 0.7 * d, 0.26, 0.78); k = laub[1] * (0.75 + 0.5 * klemm(C / 0.12, 0, 1)); t = laub[0] + klemm(weg(H[2].h, h) * 0.22, -0.03, 0.03) + (z - 0.5) * 0.016; }
    else if (a === 1) { l = klemm(H[1].L + 0.75 * d + 0.03, 0.4, 0.94); k = Math.min(0.17, C); t = H[1].h + klemm(weg(H[1].h, h) * 0.3, -0.035, 0.035); }
    else if (kahl) { l = klemm(0.6 * pilz[2] + 0.4 * H[0].L + 0.7 * d, 0.25, 0.93); k = pilz[1] * (0.7 + 0.5 * klemm(C / 0.1, 0, 1)); t = pilz[0] + klemm(weg(H[0].h, h) * 0.12, -0.025, 0.025); }
    else if (hoehe > 1.5) { l = klemm(0.4 + 0.45 * d, 0.24, 0.58); k = 0.032; t = 0.15 + 0.03 * z; } else { l = klemm(0.5 + 0.6 * d, 0.32, 0.66); k = 0.075; t = laub[0] > 0.24 ? laub[0] : 0.33; }
    oklch(l, k, ganz(t), out3); for (let e = 0; e < 3; e++) aus[i * 3 + e] = Math.round(klemm(out3[e], 0, 1) * 255);
  } return aus;
}

/** Was fliegt, schwimmt oder kriecht, darf bunt sein, aber nicht ein ganzer Regenbogen: Die Töne rücken an ihren gemeinsamen heran (spanne: wie viel Abstand bleibt), Grelles wird leiser */
export function gedaempft(c, spanne = 0.35, bunt = 0.105) {
  const n = c.length / 3, T = new Float32Array(c.length), aus = new Uint8Array(c.length); let x = 0, y = 0; for (let i = 0; i < n; i++) { oklab(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, lab); T[i * 3] = lab[0]; T[i * 3 + 1] = lab[1]; T[i * 3 + 2] = lab[2]; x += lab[1]; y += lab[2]; } const H = ganz(Math.atan2(y, x) / TAU);
  for (let i = 0; i < n; i++) { const C = Math.hypot(T[i * 3 + 1], T[i * 3 + 2]), h = C > 0.008 ? ganz(Math.atan2(T[i * 3 + 2], T[i * 3 + 1]) / TAU) : H; oklch(T[i * 3], bunt * (1 - Math.exp(-C / bunt)), ganz(H + weg(H, h) * spanne), out3); for (let e = 0; e < 3; e++) aus[i * 3 + e] = Math.round(klemm(out3[e], 0, 1) * 255); } return aus;
}
