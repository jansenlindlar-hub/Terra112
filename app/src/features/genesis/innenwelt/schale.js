// Gewachsenes, Gebackenes und Gewaschenes hat keine Platten: Wal, Schneckenhaus, Baumstamm, Fels und Torte haben innen eine Haut aus einem Stück, mit Falten, Rillen, Schichten
// und fließenden Tönen. Die Fotos darauf sind dieselben wie draußen (bauhuette/flaechen_liste.js), nur in den Farben des Gefäßes.

import { punkt } from './plan.js';
import { FL } from '../bauhuette/werkzeug.js';

const PI = Math.PI, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const wurf = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, weich = (t) => t * t * (3 - 2 * t);
/** Rauschen im Raum, 0 … 1 */
export function rausch(p, f, s = 0) { const x = p[0] * f + s * 17.3, y = p[1] * f + s * 5.1, z = p[2] * f - s * 9.7, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = weich(x - i), b = weich(y - j), c = weich(z - k), m = (u, v, t) => u + (v - u) * t, e = (dy, dz) => m(wurf(i, j + dy, k + dz), wurf(i + 1, j + dy, k + dz), a); return m(m(e(0, 0), e(1, 0), b), m(e(0, 1), e(1, 1), b), c); }

/**
 * Je Gefäß: s die Stoffe der Schichten, k Unterteilung je Feld, hub(p, u, w) wie weit die Haut nach innen steht [m], ton(p, h, u, w) Farbe mal …, lage(p, u, w) welche Schicht.
 * u läuft längs (Tonne) oder rundum (Kuppel), w vom Boden zum First
 */
const HAUT = {
  leib: { s: ['marmor:#b0594d'], k: [5, 3], hub: (p) => { const r = rausch(p, 0.07, 3); return 0.75 * Math.sin(p[2] * 0.8 + 7 * r) + 1.5 * (rausch(p, 0.13) - 0.5); }, ton: (p, h) => { const q = 0.66 + 0.5 * rausch(p, 0.09, 5) + 0.16 * klemm(h, -1.2, 1.2); return [q * 1.06, q * (0.86 + 0.3 * rausch(p, 0.05, 8)), q * 0.94]; } },
  schnecke: { s: ['marmor:#ecd3c0'], k: [5, 4], hub: (p, u, w) => 0.5 * Math.sin(w * 5 - u * 1.4) + 0.16 * Math.sin(u * 46 + 3 * w), ton: (p, h, u, w) => { const a = 0.5 + 0.5 * Math.sin(w * 7 + u * 2 + 4 * rausch(p, 0.05)), q = 0.9 + 0.12 * rausch(p, 0.12); return [q * (1.02 - 0.05 * a), q * (0.93 + 0.08 * a), q * (0.9 + 0.2 * a)]; } },
  baum: { s: ['holz:#94683c'], k: [6, 3], hub: (p, u, w) => { const g = u * 26 + 5 * rausch([u * 4, w * 2.2, 0], 1); return 0.42 * Math.sin(g) + 0.16 * Math.sin(g * 2.7 + 1) + 1.2 * (rausch(p, 0.08) - 0.5); }, ton: (p, h, u, w) => { const s = 0.74 + 0.5 * rausch([u * 34, w * 1.4, 0], 1, 2), q = s * (0.9 + 0.2 * klemm(h, -0.6, 0.6)); return [q, q * 0.97, q * 0.9]; } },
  stein: { s: ['fels:#94826c'], k: [6, 5], hub: (p) => { const a = rausch(p, 0.075), b = rausch(p, 0.2, 4), c = rausch(p, 0.52, 7); return 4.4 * (a - 0.5) + 2.0 * Math.abs(b - 0.5) + 0.8 * (c - 0.5); }, ton: (p, h) => { const b = rausch([p[0] * 0.02, p[1] * 0.45 + 2 * rausch(p, 0.06), p[2] * 0.02], 1, 6), q = (0.7 + 0.4 * b) * (0.88 + 0.07 * klemm(h, -2, 2)); return [q * 1.03, q, q * (0.93 + 0.08 * rausch(p, 0.1, 9))]; } },
  // Zwei Böden Biskuit, dazwischen Sahne, die herausquillt
  speise: { s: ['putz:#c98c4e', 'zucker:#f8ece2'], k: [5, 6], lage: (p, u, w) => (Math.abs(w - 0.44) < 0.075 || Math.abs(w - 0.98) < 0.075 ? 1 : 0), hub: (p, u, w) => { const s = Math.max(0, 1 - ((w - 0.44) / 0.085) ** 2, 1 - ((w - 0.98) / 0.085) ** 2); return s > 0 ? 1.15 * Math.sqrt(s) + 0.35 * Math.sin(u * 22 + 3 * rausch(p, 0.1)) * s : 0.8 * (rausch(p, 0.5, 2) - 0.5) - 0.7 * klemm((rausch(p, 0.85, 5) - 0.72) * 6, 0, 1); }, ton: (p, h) => { const q = 0.82 + 0.34 * rausch(p, 0.35, 3) + 0.1 * klemm(h, -1, 1); return [q, q * 0.98, q * 0.95]; } },
};
export const hatHaut = (H) => !!HAUT[H.art] && !H.unsichtbar;

/** Zeichnet die Haut über alle Felder, die keine Fenster sind. L: felder(H), st: Stoffe des Zeichenstifts */
export function schale(K, H, L, st) {
  const A = HAUT[H.art], S = A.s.map((s, i) => st(i === 0 && H.kleidWand ? H.wand : s)), [kx, ky] = A.k, tonne = H.form === 'tonne', mitte = (p) => norm([-p[0], H.h * 0.3 - p[1], tonne ? 0 : -p[2]]);
  const ort = (u, w) => { const p = punkt(H, u, w), n = mitte(p), h = A.hub(p, u, w); return { p, h, q: [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h], n }; }, eu = tonne ? 0.003 : 0.012, ew = 0.012, lim = 1 - 1e-6;
  for (const { was, u, w } of L) {
    if (was === 'fenster') continue; const mu = (u[0] + u[1]) / 2, mw = (w[0] + w[1]) / 2, m = punkt(H, mu, mw); K.neu(m[0], m[1], m[2], 0); let alt = -1, reihe = null;
    for (let b = 0; b < ky; b++) {
      const w0 = w[0] + ((w[1] - w[0]) * b) / ky, w1 = w[0] + ((w[1] - w[0]) * (b + 1)) / ky, l = A.lage ? A.lage(m, mu, (w0 + w1) / 2) : 0, zeile = (ww) => Array.from({ length: kx + 1 }, (_, a) => {
        const uu = u[0] + ((u[1] - u[0]) * a) / kx, o = ort(uu, ww), f = tonne ? klemm(uu + eu, -lim, lim) : uu + eu, g = tonne ? klemm(uu - eu, -lim, lim) : uu - eu; let n = kreuz(minus(ort(f, ww).q, ort(g, ww).q), minus(ort(uu, ww + ew).q, ort(uu, ww - ew).q)); if (Math.hypot(...n) < 1e-7) n = o.n; n = norm(n); if (n[0] * o.n[0] + n[1] * o.n[1] + n[2] * o.n[2] < 0) n = n.map((v) => -v); const t = A.ton(o.p, o.h, uu, ww), [c, lage] = S[l]; return K.ecke(...o.q, ...n, c.map((v, i) => klemm(v * t[i], 0, 1)), lage, 0, 0.5, 0.5);
      });
      if (l !== alt) reihe = zeile(w0); alt = l; const oben = zeile(w1); for (let a = 0; a < kx; a++) { const [p, q, r, s] = [reihe[a], reihe[a + 1], oben[a + 1], oben[a]]; vier(K, p, q, r, s, mitte(m)); } reihe = oben;
    }
  }
}
/** Zwei Dreiecke, die nach innen schauen */
function vier(K, a, b, c, d, n) { const P = K.p, e = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = e(a), k = kreuz(minus(e(b), A), minus(e(d), A)), l = kreuz(minus(e(c), e(b)), minus(e(d), e(b))), D = K._dir ? [...K._dir(n[0], n[2])] : [n[0], n[2]], vorn = (k[0] + l[0]) * D[0] + (k[1] + l[1]) * n[1] + (k[2] + l[2]) * D[1] >= 0; if (vorn) K.i.push(a, b, d, b, c, d); else K.i.push(a, d, b, b, d, c); }

/** Ein leuchtender Fleck in der Haut: rund, leicht gewölbt, mit einem Saum */
export function fleck(K, H, P, licht, saum, g = 0.3) {
  const m = [0, 1, 2].map((i) => (P[0][i] + P[1][i] + P[2][i] + P[3][i]) / 4), n = norm([-m[0], H.h * 0.3 - m[1], H.form === 'tonne' ? 0 : -m[2]]), x = norm(minus(P[1], P[0])), y = kreuz(n, x), rx = 0.33 * Math.hypot(...minus(P[1], P[0])), ry = 0.33 * Math.hypot(...minus(P[3], P[0])), vor = 1.5, Z = 16, o = (a, r, h) => [0, 1, 2].map((i) => m[i] + n[i] * (vor + h) + x[i] * Math.cos(a) * rx * r + y[i] * Math.sin(a) * ry * r); K.neu(...m, 0);
  const ring = (r0, h0, r1, h1, f, l, gl) => { for (let k = 0; k < Z; k++) { const a = (k / Z) * 2 * PI, b = ((k + 1) / Z) * 2 * PI, V = [o(a, r0, h0), o(b, r0, h0), o(b, r1, h1), o(a, r1, h1)], q = kreuz(minus(V[1], V[0]), minus(V[3], V[0])), s = q[0] * n[0] + q[1] * n[1] + q[2] * n[2] < 0 ? [V[1], V[0], V[3], V[2]] : V; K.viereck(...s, f, l, null, gl); } };
  ring(1.35, -1.9, 1.02, 0.12, saum[0], saum[1], 0); ring(1.02, 0.12, 0.55, 0.42, licht[0], FL.glut, g); ring(0.55, 0.42, 0.02, 0.52, licht[0], FL.glut, g); return m;
}
