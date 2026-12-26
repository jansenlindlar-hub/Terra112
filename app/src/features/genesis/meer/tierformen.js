// Gestalten für alles, was schwimmt: ein Fisch, aus dem durch Höhe, Streifen und Farbe viele Arten werden, die großen Tiere der Tiefe und die Qualle.
// Alle sind einen Meter lang (die Qualle: die Glocke zwei breit), vorn ist +z. Wie sie sich bewegen, steht im Schattierer (stoffe.js); hier steht nur, welcher
// Teil einer Flosse wie weit mitgeht.
//
// Reine Rechnung ohne three.js (werk.js).

import { rng } from '../../../core/math.js';
import { Form } from './formen.js';

const { sin, cos, abs, max, min, PI } = Math, TAU = PI * 2, misch = (a, b, t) => a + (b - a) * t, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), farbe = (a, b, t) => [misch(a[0], b[0], t), misch(a[1], b[1], t), misch(a[2], b[2], t)], hell = (f, k) => [f[0] * k, f[1] * k, f[2] * k], norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

/** Leib aus Ringen: R [[z, halbe Breite, halbe Höhe, Mitte y]…], fu(t, Winkel) Farbe */
function leib(N, R, kanten, fu, licht = () => 1) { let vor = null; const M = R.length; R.forEach(([z, b, h, y], k) => { const L = [], a = R[max(0, k - 1)], c = R[min(M - 1, k + 1)], dz = c[0] - a[0] || -1e-3, sb = (c[1] - a[1]) / dz, sh = (c[2] - a[2]) / dz; for (let i = 0; i < kanten; i++) { const w = (i / kanten) * TAU, s = sin(w), o = cos(w); L.push(N.ecke(s * b, y + o * h, z, norm([s * h, o * b, -(sb * abs(s) * h + sh * abs(o) * b)]), fu(k / (M - 1), o), licht(o))); } if (vor) for (let i = 0; i < kanten; i++) { const g = (i + 1) % kanten; N.i.push(vor[i], vor[g], L[i], vor[g], L[g], L[i]); } vor = L; }); }
/** Flosse: Fläche zwischen Vorder- und Hinterkante, je [x, y, z]; ruder: wie weit sie an jedem Punkt mitgeht. Von oben und von unten eigene Ecken, damit das Licht stimmt */
function flosse(N, V, H, f0, f1, ruder, n = [0, 1, 0]) { for (const e of [1, -1]) { let vor = null; const M = V.length - 1; V.forEach((v, k) => { const t = k / M, h = H[k], q = [n[0] * e, n[1] * e, n[2] * e], f = e > 0 ? farbe(f0, f1, t) : farbe(hell(f0, 1.15), hell(f1, 1.1), t), a = [N.ecke(v[0], v[1] + 0.004 * e, v[2], q, f, 0.95, ruder(t)), N.ecke(h[0], h[1] + 0.004 * e, h[2], q, f, 0.75, ruder(t))]; if (vor) N.i.push(vor[0], vor[1], a[0], vor[1], a[1], a[0]); vor = a; }); } }
const kennung = (F, w) => { for (let i = 0; i < F.w.length; i += 4) F.w[i + 3] = w; return F.fertig(); };

/** Der Fisch. Farbe weiß: Den Ton bekommt jeder Schwarm für sich */
export function fisch() {
  const N = new Form(), W = [1, 1, 1]; leib(N, [[0.5, 0.004, 0.006, 0], [0.42, 0.034, 0.055, 0.002], [0.24, 0.056, 0.112, 0.006], [0, 0.05, 0.118, 0.006], [-0.22, 0.026, 0.062, 0.002], [-0.36, 0.008, 0.026, 0]], 6, () => W, (o) => 0.78 + 0.22 * o);
  const F = [0.86, 0.86, 0.86], blatt = (P, licht = 0.55) => { const a = P.map((p) => N.ecke(p[0], p[1], p[2], [1, 0, 0], F, licht)); for (let i = 1; i < a.length - 1; i++) N.i.push(a[0], a[i], a[i + 1]); };
  blatt([[0, 0, -0.34], [0, 0.135, -0.5], [0, 0.03, -0.445], [0, -0.03, -0.445], [0, -0.135, -0.5]]); blatt([[0, 0.112, 0.2], [0, 0.185, 0.06], [0, 0.15, -0.12], [0, 0.07, -0.19]]); blatt([[0, -0.1, 0.02], [0, -0.165, -0.1], [0, -0.06, -0.2]]); for (const e of [-1, 1]) blatt([[0.05 * e, -0.02, 0.2], [0.125 * e, -0.06, 0.09], [0.06 * e, -0.045, 0.11]]);
  return kennung(N, 1);
}

const GROSS = {
  /** Rochen: Flügel, die in Wellen schlagen */
  rochen(N, P, r) {
    const oben = hell(farbe(P.reihe[5].a, P.stein2, 0.62), 0.55), zeich = P.reihe[r() < 0.5 ? 6 : 0].b, bauch = [0.8, 0.84, 0.86], C = 14, R = 5, vorn = (u) => 0.33 - 0.42 * abs(u) ** 1.7 + 0.05 * cos(u * 9) * (1 - abs(u)), hinten = (u) => -0.3 + 0.18 * abs(u) ** 0.7 - 0.27 * abs(u) ** 2.2, dick = (u, v) => 0.085 * (1 - abs(u) ** 1.2) * sin(PI * klemm(0.1 + 0.88 * v, 0, 1)) ** 0.7;
    for (const e of [1, -1]) { let vor = null; for (let i = 0; i <= C; i++) { const u = (i / C) * 2 - 1, L = []; for (let k = 0; k <= R; k++) { const v = k / R, z = misch(vorn(u), hinten(u), v), x = u * 1.02, y = dick(u, v) * e * (e > 0 ? 1 : 0.7), fleck = e > 0 ? klemm(1.4 - 9 * abs(Math.hypot(u * 0.9, (z - 0.12) * 1.3) - 0.3), 0, 1) * 0.8 : 0; L.push(N.ecke(x, y, z, norm([-0.25 * u * e, e, (0.5 - v) * 0.35 * e]), e > 0 ? farbe(oben, zeich, fleck) : farbe(bauch, oben, abs(u) ** 6), e > 0 ? 1 : 0.72, 0)); } if (vor) for (let k = 0; k < R; k++) N.i.push(vor[k], L[k], vor[k + 1], L[k], L[k + 1], vor[k + 1]); vor = L; } }
    N.band([[0, 0.02, -0.27], [0, 0.01, -0.7], [0, 0, -1.25]], [1, 0, 0], (t) => 0.018 * (1 - 0.9 * t), [0, 1, 0], () => oben); for (const e of [-1, 1]) flosse(N, [[0.1 * e, 0, 0.3], [0.13 * e, -0.02, 0.4], [0.12 * e, -0.05, 0.49]], [[0.17 * e, 0, 0.27], [0.19 * e, -0.02, 0.36], [0.15 * e, -0.05, 0.46]], oben, bauch, () => 0);
  },
  /** Meeresschildkröte: gewölbter Panzer mit Feldern, vorn zwei lange Ruder */
  schildkroete(N, P, r) {
    const pa = farbe(P.tang, P.stein2, 0.35), pb = farbe(P.tang2, P.reihe[8].b, 0.45), haut = farbe(P.gras, P.stein, 0.55), S = 16, M = 5, w = r() * 3; for (const e of [1, -1]) { let vor = null; for (let j = 0; j <= M; j++) { const t = j / M, a = t * PI * 0.5, q = cos(a), L = []; for (let i = 0; i < S; i++) { const b = (i / S) * TAU, x = sin(b) * q * 0.33 * (1 + 0.05 * cos(b)), z = cos(b) * q * 0.42 - 0.04, y = e > 0 ? sin(a) * 0.19 : -sin(a) * 0.07, f = e > 0 ? farbe(pa, pb, klemm(0.5 + 0.9 * sin(b * 4 + w + (j % 2) * 0.8) * sin(j * 2.1 + 0.5), 0, 1)) : [0.72, 0.68, 0.5]; L.push(N.ecke(x, y, z, norm([sin(b) * q * 0.8, e * (0.25 + sin(a)), cos(b) * q * 0.7]), f, e > 0 ? 0.75 + 0.25 * t : 0.65)); } if (vor) for (let i = 0; i < S; i++) { const g = (i + 1) % S; N.i.push(vor[i], vor[g], L[i], vor[g], L[g], L[i]); } vor = L; } }
    leib(N, [[0.56, 0.01, 0.012, 0.03], [0.53, 0.05, 0.045, 0.032], [0.45, 0.066, 0.06, 0.03], [0.36, 0.05, 0.045, 0.01]], 7, (t, o) => farbe(haut, pb, 0.3 + 0.3 * o), (o) => 0.8 + 0.2 * o);
    for (const e of [-1, 1]) { flosse(N, [[0.24, 0, 0.27], [0.4, 0, 0.31], [0.56, 0, 0.22], [0.66, 0, 0.06]].map(([x, y, z]) => [x * e, y, z]), [[0.24, 0, 0.12], [0.38, 0, 0.13], [0.5, 0, 0.08], [0.64, 0, 0.02]].map(([x, y, z]) => [x * e, y, z]), haut, hell(haut, 0.7), (t) => 0.1 + 0.9 * t); flosse(N, [[0.18, 0, -0.32], [0.28, 0, -0.4], [0.3, 0, -0.5]].map(([x, y, z]) => [x * e, y, z]), [[0.09, 0, -0.38], [0.15, 0, -0.47], [0.24, 0, -0.52]].map(([x, y, z]) => [x * e, y, z]), haut, hell(haut, 0.7), (t) => 0.3 * t); }
  },
  /** Wal: ein langer Leib, die Fluke schlägt auf und ab */
  wal(N, P) {
    const oben = hell(farbe(P.stein, P.reihe[5].a, 0.4), 0.5), unten = [0.74, 0.78, 0.8], fu = (t, o) => farbe(unten, oben, klemm(0.62 + 1.5 * o + 0.25 * sin(t * 40) * (o < -0.2 && t < 0.42 ? 1 : 0), 0, 1));
    leib(N, [[0.5, 0.012, 0.012, -0.01], [0.47, 0.045, 0.04, -0.008], [0.4, 0.075, 0.07, -0.004], [0.28, 0.1, 0.1, 0], [0.12, 0.108, 0.112, 0.004], [-0.04, 0.095, 0.1, 0.006], [-0.18, 0.066, 0.074, 0.01], [-0.3, 0.036, 0.046, 0.014], [-0.42, 0.012, 0.022, 0.016]], 14, fu, (o) => 0.8 + 0.2 * o);
    for (const e of [-1, 1]) { flosse(N, [[0, 0.016, -0.38], [0.08, 0.016, -0.43], [0.16, 0.014, -0.5], [0.19, 0.012, -0.53]].map(([x, y, z]) => [x * e, y, z]), [[0, 0.016, -0.44], [0.05, 0.016, -0.475], [0.12, 0.014, -0.51], [0.19, 0.012, -0.535]].map(([x, y, z]) => [x * e, y, z]), oben, hell(oben, 0.8), () => 0); flosse(N, [[0.085, -0.05, 0.24], [0.17, -0.075, 0.19], [0.24, -0.09, 0.1]].map(([x, y, z]) => [x * e, y, z]), [[0.08, -0.05, 0.16], [0.14, -0.075, 0.12], [0.22, -0.09, 0.08]].map(([x, y, z]) => [x * e, y, z]), oben, unten, (t) => 0.55 * t); } flosse(N, [[0, 0.09, -0.12], [0, 0.125, -0.17], [0, 0.13, -0.2]], [[0, 0.075, -0.19], [0, 0.085, -0.2], [0, 0.125, -0.205]], oben, oben, () => 0, [1, 0, 0]);
  },
};
/** Eines der großen Tiere: rochen, schildkroete, wal */
export function riesen(name, P, seed) { const N = new Form(); GROSS[name](N, P, rng(seed * 3 + name.length)); return kennung(N, 0); }

/** Qualle: Glocke mit Saum, darunter lange Arme. Farbe und Pumpen im Schattierer */
export function qualle() {
  const N = new Form(), W = [1, 1, 1], S = 14; N.dreh([[1, 0], [0.98, 0.16], [0.82, 0.42], [0.52, 0.62], [0.02, 0.7]], S, () => W, { beule: (a, t) => 1 + 0.05 * sin(a * 7) * (1 - t) }); N.weich = 0; N.dreh([[0.98, 0], [0.6, 0.12], [0.02, 0.2]], S, () => W, { innen: true });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, q = k % 2 ? 0.86 : 0.34, l = k % 2 ? 2.2 : 1.5, c = cos(a), s = sin(a); N.band([0, 0.33, 0.66, 1].map((t) => [c * q * (1 - 0.25 * t), -l * t, s * q * (1 - 0.25 * t)]), [-s, 0, c], (t) => (k % 2 ? 0.022 : 0.11 * (1 - 0.6 * t)) * (t > 0.99 ? 0.2 : 1), [c, 0, s], () => W, { we: () => 1 }); } return N.fertig();
}
