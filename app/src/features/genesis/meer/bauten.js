// Bauwerke am Grund des Meeres: Felsbogen, Grotte, Wrack, versunkene Säulenhalle.
//
// Fels entsteht aus einer Dichte: Für jede Stelle sagt eine Formel, wie weit es bis zur nächsten Wand ist. Aus derselben Formel wird in einem eigenen
// Faden das Netz gezogen (werk.js), und an derselben Formel stößt sich, wer hindurchtaucht (index.js · schiebe). Darum passt, was man sieht, immer zu dem,
// woran man sich stößt, auch in einer gewundenen Grotte. Wrack und Halle bestehen aus Balken, Planken und Säulen; ihre Dichte sind Kästen und Walzen.
//
// Alles steht im Ursprung auf dem Grund (y = 0), in Metern. bau: { id, art, seed }, dazu merkt sich stelle(bau) alles, was aus der Startzahl folgt.
// Reine Rechnung ohne three.js.

import { rng } from '../../../core/math.js';
import { Form, HAUT } from './formen.js';

const { sin, cos, abs, max, min, PI, sqrt, hypot, floor, ceil } = Math, TAU = PI * 2, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, farbe = (a, b, t) => [misch(a[0], b[0], t), misch(a[1], b[1], t), misch(a[2], b[2], t)], hell = (f, k) => [f[0] * k, f[1] * k, f[2] * k], norm = (v) => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** weiche Vereinigung und weicher Schnitt */
const dazu = (a, b, k) => { const h = klemm(0.5 + (0.5 * (b - a)) / k, 0, 1); return misch(b, a, h) - k * h * (1 - h); }, weg = (a, b, k) => -dazu(-a, b, k);
/** Abstand zu einem Streckenzug mit wechselndem Halbmesser. P: [[x, y, z, r]…] */
function schlauch(P, x, y, z, flach = 1) { let d = 1e9; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], ux = b[0] - a[0], uy = (b[1] - a[1]) * flach, uz = b[2] - a[2], vx = x - a[0], vy = (y - a[1]) * flach, vz = z - a[2], t = klemm((vx * ux + vy * uy + vz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1); d = min(d, hypot(vx - ux * t, vy - uy * t, vz - uz * t) - misch(a[3], b[3], t)); } return d; }

// ─────────────────────────────────────────────────────────────── Die Pläne ──

const PLAN = {
  bogen(r) {
    const W = 4.6 + 1.8 * r(), H = 6 + 1.6 * r(), q = r() * 6, P = []; for (let k = 0; k <= 9; k++) { const a = misch(-0.12, PI + 0.12, k / 9), d = 1.35 + 0.55 * cos(a * 2) + 0.4 * sin(k * 1.7 + q); P.push([-cos(a) * W, sin(a) * H - 0.6, 1.2 * sin(a * 1.5 + q), max(0.95, d)]); }
    const B = [[-W - 1.4, 0.2, 1.2, 2.1], [W + 1, 0, -1, 2.4], [W + 2.6, -0.2, 1.5, 1.5]]; return { fest: (x, y, z) => { let d = schlauch(P, x, y, z); for (const b of B) d = dazu(d, hypot(x - b[0], (y - b[1]) * 1.3, z - b[2]) - b[3], 0.9); return d; }, kasten: [-W - 5, -1.6, -4.4, W + 5.4, H + 1.8, 4.4], h: 0.5, ziel: [0, 0.4, 0], hoch: H + 1.4, rad: W + 4.5 };
  },
  grotte(r) {
    const X = 11 + 3 * r(), Y = 8.3 + 1.1 * r(), Z = 9.5 + 1.5 * r(), s = r() < 0.5 ? 1 : -1, w = r() * 6, gang = [[-X - 4, 1.9, s * 2, 3.1], [-X * 0.55, 2.5, s * 2.6, 2.7], [-1, 2.7, 0, 3], [X * 0.5, 2.5, -s * 2.4, 2.6], [X + 4, 2, -s * 1.6, 3.2]], neben = [[0, 2.8, 0, 2.7], [s, 3, Z * 0.6, 2.4], [2 * s, 2.6, Z + 4, 2.8]];
    // Durch ein Loch in der Decke fällt Licht in die Halle
    return { fest: (x, y, z) => { let d = (hypot(x / X, (y + 0.6) / Y, z / Z) - 1) * min(X, Y, Z) * 0.86; d = dazu(d, hypot(x - X * 0.72, (y - 0.5) * 1.2, z + Z * 0.62) - 3.1, 1.4); d = dazu(d, hypot(x + X * 0.6, (y - 0.4) * 1.1, z - Z * 0.75) - 2.9, 1.4); return weg(weg(weg(weg(d, schlauch(gang, x, y, z, 1.12), 0.7), schlauch(neben, x, y, z, 1.1), 0.6), hypot(x, (y - 2.7) * 1.15, z) - 4.1, 0.9), hypot(x - 1.2 * sin(w), z - 1.2 * cos(w)) - (y > 2 ? 1.7 : -9), 0.5); }, kasten: [-X - 3.4, -1.6, -Z - 3, X + 4, Y + 1, Z + 3.4], h: 0.62, ziel: [0, 0.5, 0], hoch: Y, rad: X + 3, innen: [0, 2.7, 0, 5] };
  },
  wrack(r) {
    const L = 20 + 6 * r(), B = 2.7 + 0.5 * r(), T = 3 + 0.5 * r(), neig = (0.18 + 0.2 * r()) * (r() < 0.5 ? 1 : -1), bruch = 0.56 + 0.12 * r(), ab = (0.5 - bruch) * L, c = cos(neig), s = sin(neig);          // bruch: Hinter dieser Stelle fehlt das Heck
    const breit = (t) => B * sqrt(klemm(1 - abs(t * 2 - 0.86) ** 2.6 / 1.45, 0, 1)) * (t < 0.06 ? t / 0.06 : 1), kiel = (t) => 0.9 * abs(t - 0.45) ** 2 * 4, rumpf = (t, w) => { const b = breit(t); return [sin(w) * b, T - cos(w * 0.98) * T * 0.96 + kiel(t) * 0.6 + 0.12 * T * max(0, abs(w) - 1.2)]; };
    return { L, T, bruch, breit, rumpf, dreh: (x, y) => [x * c - y * s, x * s + y * c - 0.55], fest: (x, y, z) => {
      const q = y + 0.55, X = x * c + q * s, Y = -x * s + q * c, b = breit(klemm(0.5 - z / L, 0.02, bruch)), d = (hypot(X / max(b, 0.3), (Y - T) / T) - 1) * min(max(b, 0.3), T), l = max(ab - z, z - L * 0.5);
      const schale = (Y > T + 0.35 ? hypot(abs(X) - b, Y - T - 0.35) : abs(d)) - 0.2; return l > 0 ? hypot(l, max(0, schale)) : schale;          // Über der Reling und hinter dem Bruch ist es offen: Man kann von oben und von hinten in den Rumpf
    }, kasten: [-7, -1, -L / 2, 7, 9, L / 2], h: 0, ziel: [0, 0.5, L * 0.12], hoch: T + 3, rad: L * 0.52, innen: [0, 1.4, L * 0.12, 3] };
  },
  ruine(r) {
    const n = 9 + floor(3 * r()), R = 7 + 1.5 * r(), S = []; for (let k = 0; k < n; k++) { const a = (k / n) * TAU, h = r() < 0.55 ? 5.2 : 1.2 + 2.6 * r(); S.push({ x: cos(a) * R, z: sin(a) * R, h, r: 0.52, a, k }); }
    const liegt = []; for (let k = 0; k < 3; k++) { const a = r() * TAU, q = 2.5 + 3 * r(); liegt.push({ x: cos(a) * q, z: sin(a) * q, a: r() * PI, l: 1.5 + 1.2 * r() }); }
    return { S, R, n, liegt, fest: (x, y, z) => { let d = hypot(max(0, hypot(x, z) - 2.1), max(0, y - 0.9)); if (y < 0.9 && hypot(x, z) < 2.1) d = max(hypot(x, z) - 2.1, y - 0.9); for (const q of S) d = min(d, max(hypot(x - q.x, z - q.z) - q.r - 0.12, y - q.h)); for (const q of liegt) { const u = (x - q.x) * cos(q.a) + (z - q.z) * sin(q.a), v = -(x - q.x) * sin(q.a) + (z - q.z) * cos(q.a); d = min(d, max(hypot(v, y - 0.3) - 0.5, abs(u) - q.l)); } return d; }, kasten: [-R - 2, -1, -R - 2, R + 2, 7, R + 2], h: 0, ziel: [0, 1, 0], hoch: 6.4, rad: R + 1.5 };
  },
};
/** Grobe Unregelmäßigkeit des Gesteins; dieselbe für Netz und Zusammenstoß */
const rau = (x, y, z, q) => 0.34 * sin(x * 0.83 + q + 1.3 * sin(z * 0.61)) * sin(y * 0.97 + z * 0.71 + q) + 0.2 * sin(x * 1.9 + 1.7 * sin(y * 1.3)) * sin(z * 2.1 + q) + 0.09 * sin(y * 4.3 + x * 1.1) * sin(z * 3.7 - x * 2.3);

/** Ergänzt ein Bauwerk um seinen Plan (einmal; danach gemerkt) */
export function stelle(bau) { if (!bau.plan) { const p = PLAN[bau.art]?.(rng(bau.seed * 7919 + 13)); if (p) { const q = (bau.seed % 97) * 0.13; p.dichte = p.h ? (x, y, z) => p.fest(x, y, z) + rau(x, y, z, q) : p.fest; } bau.plan = p || null; } return bau.plan; }
/** Welche Bauwerke gibt es? */
export const BAUTEN = Object.keys(PLAN);

// ──────────────────────────────────────────────────────────── Netz aus Dichte ──

/** „Surface Nets“: In jeder Zelle, durch die eine Wand geht, sitzt ein Punkt. f < 0 ist fest. fu(x, y, z, n, licht) → Farbe */
function haut(N, f, [x0, y0, z0, x1, y1, z1], h, fu) {
  const nx = ceil((x1 - x0) / h) + 1, ny = ceil((y1 - y0) / h) + 1, nz = ceil((z1 - z0) / h) + 1, F = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, k)] = f(x0 + i * h, y0 + j * h, z0 + k * h);
  const V = new Int32Array(F.length).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = new Float64Array(8), e = 0.3 * h;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let s = 0; for (let c = 0; c < 8; c++) { g[c] = F[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (g[c] < 0) s++; } if (!s || s === 8) continue; let x = 0, y = 0, z = 0, q = 0; for (const [a, b] of E) { if (g[a] < 0 === g[b] < 0) continue; const t = g[a] / (g[a] - g[b]); x += misch(a & 1, b & 1, t); y += misch((a >> 1) & 1, (b >> 1) & 1, t); z += misch(a >> 2, b >> 2, t); q++; }
    const X = x0 + (i + x / q) * h, Y = y0 + (j + y / q) * h, Z = z0 + (k + z / q) * h, n = norm([f(X + e, Y, Z) - f(X - e, Y, Z), f(X, Y + e, Z) - f(X, Y - e, Z), f(X, Y, Z + e) - f(X, Y, Z - e)]); let li = 0; for (const [w, v] of [[0.5, 0.3], [1.2, 0.3], [2.6, 0.4]]) li += v * klemm(f(X + n[0] * w, Y + n[1] * w, Z + n[2] * w) / w, 0, 1); let auf = 0; for (const w of [1.5, 3.5, 7]) if (f(X + n[0] * 0.4, Y + w, Z + n[2] * 0.4) > 0) auf += 0.333;          // offen nach oben?
    li *= 0.45 + 0.55 * auf; V[at(i, j, k)] = N.ecke(X, Y, Z, n, fu(X, Y, Z, n, li), 0.2 + 0.8 * li);
  }
  const viereck = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) N.i.push(a, b, c, c, b, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const w = F[at(i, j, k)] < 0; if (w !== F[at(i + 1, j, k)] < 0) viereck(V[at(i, j - 1, k - 1)], V[at(i, j, k - 1)], V[at(i, j - 1, k)], V[at(i, j, k)]); if (w !== F[at(i, j + 1, k)] < 0) viereck(V[at(i - 1, j, k - 1)], V[at(i, j, k - 1)], V[at(i - 1, j, k)], V[at(i, j, k)]); if (w !== F[at(i, j, k + 1)] < 0) viereck(V[at(i - 1, j - 1, k)], V[at(i, j - 1, k)], V[at(i - 1, j, k)], V[at(i, j, k)]); }
}

/** Kasten mit Achsen a (lang), b, c: Mitte o, halbe Maße; Farbe f */
function balken(N, o, a, b, l, B, D, f, licht = 0.8) { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; for (const [n, u, v, dn, du, dv] of [[a, b, c, l, B, D], [b, c, a, B, D, l], [c, a, b, D, l, B]]) for (const s of [-1, 1]) { const q = n.map((x) => x * s), E = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => N.ecke(...[0, 1, 2].map((k) => o[k] + n[k] * dn * s + u[k] * du * i + v[k] * dv * j), q, f, licht)); N.i.push(E[0], E[1], E[2], E[0], E[2], E[3]); } }

const MACH = {
  fels(N, p, P, r) { N.haut = HAUT.stein; const q = r() * 9; haut(N, p.dichte, p.kasten, p.h, (x, y, z, n, li) => { const k = sin(x * 0.9 + q) * sin(z * 1.1 + 2 * q) + 0.6 * sin(y * 1.7 + x * 0.6 + q), f = farbe(P.stein2, P.stein, 0.35 + 0.5 * n[1] + 0.2 * k); return li > 0.4 && k > 0.2 ? farbe(f, P.kruste[floor(abs(k * 5 + q)) % 4], 0.62 * glatt(0.2, 0.7, k)) : f; }); },
  wrack(N, p, P, r) {
    // Geklinkert wie die alten Boote: Jeder Gang liegt mit seiner Unterkante auf dem darunter und wirft dort seinen Schatten. Ein Gang besteht aus Planken von drei bis
    // sechs Metern, jede mit eigenem Ton; es fehlen ganze Planken, nie Kacheln, und zum Bruch hin enden sie zersplittert
    const holz = [0.2, 0.15, 0.105], alt = [0.34, 0.32, 0.25], alge = farbe(P.gras, P.stein2, 0.55), { L, bruch, rumpf, dreh, T, breit } = p, G = 20, q = r() * 9;
    const ort = (t, w, aus = 0) => { const [x, y] = rumpf(t, w), [X, Y] = dreh(x * (1 + aus), y + aus * (y - T)); return [X, Y, (0.5 - t) * L]; }, moos = (t, w) => 0.62 * glatt(0, 1.2, sin(t * 21 + q) * sin(w * 2.3 + 2 * q) + 0.5 * sin(t * 43 + w * 5) + 0.35), dick = (f, t, w) => farbe(f, alge, moos(t, w));
    N.haut = HAUT.holz; for (let g = 0; g < G; g++) {
      const a = misch(-1.62, 1.62, g / G), b = misch(-1.62, 1.62, (g + 1) / G), w0 = a + b > 0 ? a : b, w1 = a + b > 0 ? b : a, ende = bruch * (0.88 + 0.16 * r()); let t = 0.015;          // w0: die untere Kante
      while (t < ende - 0.01) {
        const bis = min(ende, t + (3 + 3 * r()) / L), fehlt = r() < 0.05 + 0.42 * glatt(0.66, 1, bis / bruch) + (abs(w1) > 1.3 ? 0.12 : 0), n = max(1, Math.round(((bis - t) * L) / 1.15)), f = hell(farbe(holz, alt, 0.1 + 0.8 * r()), 0.88 + 0.24 * r()), schraeg = bis === ende ? (r() - 0.5) * 1.1 / L : 0, von = t + 0.012 / L; t = bis; if (fehlt) continue;
        for (const [u, o, lu, lo] of [[0.024, 0.004, 0.95, 0.6], [-0.004, -0.008, 0.5, 0.42]]) {          // außen und innen
          const R = []; for (let k = 0; k <= n; k++) { const x = misch(von, bis, k / n), y = x + (k === n ? schraeg : 0); R.push([ort(x, w0, u), ort(y, w1, o), x, y]); } let vor = null;
          for (let k = 0; k <= n; k++) { const v = R[max(0, k - 1)], h = R[min(n, k + 1)], [A, D, x, y] = R[k], l = [h[0][0] - v[0][0], h[0][1] - v[0][1], h[0][2] - v[0][2]], c = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], z = norm([l[1] * c[2] - l[2] * c[1], l[2] * c[0] - l[0] * c[2], l[0] * c[1] - l[1] * c[0]]), m = dreh(0, T), s = (z[0] * (A[0] - m[0]) + z[1] * (A[1] - m[1])) * u > 0 ? 1 : -1, e = z.map((i) => i * s), i = [N.ecke(...A, e, dick(f, x, w0), lu), N.ecke(...D, e, dick(f, y, w1), lo)]; if (vor) N.i.push(vor[0], vor[1], i[0], vor[1], i[1], i[0]); vor = i; }
        }
      }
    }
    for (const s of [-1, 1]) { const e = bruch * (0.7 + 0.25 * r()), Q = []; for (let i = 0; i <= 9; i++) Q.push([...ort(misch(0.02, e, i / 9), s * 1.66, 0.012), 0.1]); N.rohr(Q, 5, (t) => dick(alt, t * e, s * 1.6), { li: () => 0.95 }); }          // Reling
    { const a = ort(0.03, 0), b = ort(bruch + 0.06, 0); N.rohr([[a[0], a[1] - 0.05, a[2], 0.2], [b[0], b[1] - 0.05, b[2], 0.2]], 4, () => holz); const v = ort(0.012, 0), o = dreh(0, T + 1.7); N.rohr([[v[0], v[1], v[2], 0.2], [o[0], o[1], L * 0.52, 0.16], [o[0] * 1.2, o[1] + 1.5, L * 0.52 + 3.2, 0.08]], 6, (t) => dick(alt, t, 1)); }          // Kiel, Steven, Bugspriet
    N.faser = 0.5; for (let k = 1; k < 13; k++) { const t = 0.03 + (k / 13) * (bruch + 0.05); if (r() < 0.14) continue; const Q = []; for (let i = 0; i <= 12; i++) Q.push([...ort(t, misch(-1.75, 1.75, i / 12), -0.05), 0.11]); N.rohr(Q.slice(r() < 0.3 ? 2 : 0), 5, () => hell(holz, 1.15), { li: () => 0.5 }); }          // Spanten
    for (let k = 0; k < 5; k++) if (r() < 0.75) { const t = 0.1 + k * 0.075, b = breit(t) * 0.93, A = dreh(-b, T * 0.98), C = dreh(b, T * 0.98), z = (0.5 - t) * L, d = norm([C[0] - A[0], C[1] - A[1], 0]); balken(N, [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2, z], d, [0, 0, 1], hypot(C[0] - A[0], C[1] - A[1]) / 2, 0.21, 0.07, farbe(alt, alge, 0.4 * r()), 0.9); }          // Balken des Decks
    N.faser = 1; { const A = dreh(0, 0.6), M = dreh(0.2, T + 5.5); N.rohr([[A[0], A[1], L * 0.14, 0.24], [M[0], M[1], L * 0.16, 0.17]], 8, () => alt); const q = dreh(0, T + 3.7); N.faser = 0.5; N.rohr([[q[0] - 2.4, q[1] - 0.5, L * 0.15, 0.09], [q[0] + 2.2, q[1] + 0.7, L * 0.17, 0.09]], 5, () => alt); N.haut = HAUT.weich; N.faser = 0; for (let k = 0; k < 7; k++) { const t = k / 6, x = misch(q[0] - 2.2, q[0] + 2, t), y = misch(q[1] - 0.5, q[1] + 0.65, t), l = 0.7 + 1.5 * r(); N.band([[x, y, L * 0.155], [x + 0.1, y - l * 0.5, L * 0.155 + 0.1], [x + 0.05, y - l, L * 0.15]], [1, 0, 0], (u) => 0.2 * (1 - 0.7 * u), [0, 0.2, 1], () => farbe(alge, alt, 0.3), { we: (u) => u }); } }          // Mast mit Fetzen
    N.haut = HAUT.holz; for (let k = 0; k < 9; k++) { const a = r() * TAU, q = 2 + 5 * r(), quer = k % 2, v = 0.45 * (r() - 0.5) + quer * PI * 0.5; N.faser = quer * 0.5; balken(N, [cos(a) * q, 0.05, -L * (bruch - 0.5) - 1 - 5 * r()], norm([sin(v), 0.1 * (r() - 0.5), cos(v)]), [0, 1, 0], 0.7 + 1.6 * r(), 0.04, 0.13, farbe(holz, alt, r()), 0.7); } N.faser = 0;          // Bretter hinter dem Bruch
  },
  ruine(N, p, P, r) {
    const st = farbe(P.stein, [0.78, 0.76, 0.7], 0.5), dunkel = farbe(P.stein2, P.gras, 0.35); N.haut = HAUT.stein; const fu = (h) => (t) => farbe(farbe(dunkel, st, 0.35 + 0.65 * t), P.kruste[floor(h * 7) % 4], 0.16 + 0.2 * (1 - t));
    N.dreh([[p.R + 1.6, -0.5], [p.R + 1.5, 0.14], [p.R + 1.1, 0.18], [p.R + 1, 0.4], [0.02, 0.42]], 30, (t) => farbe(dunkel, st, 0.45 + 0.35 * t), { beule: (a, t) => (t < 0.95 ? 1 + 0.025 * sin(a * 7) + 0.02 * sin(a * 13) : 1) });          // Sockel mit Stufe
    for (const q of p.S) { const K = 14, ka = (a) => 1 + 0.045 * cos(a * 7), F = new Form(); F.haut = HAUT.stein; F.dreh([[0.78, 0.36], [0.78, 0.6], [0.6, 0.7], [q.r, 0.82], [q.r * 0.86, q.h]], K, fu(q.k), { beule: (a, t) => (t > 0.6 ? ka(a) : 1) }); if (q.h > 5) F.dreh([[q.r * 0.86, q.h], [0.8, q.h + 0.45], [0.8, q.h + 0.62], [0.01, q.h + 0.62]], K, () => st); else F.dreh([[q.r * 0.86, q.h], [0.3, q.h + 0.16 + 0.1 * r()], [0.01, q.h + 0.05]], K, () => hell(st, 0.9), { beule: (a) => 1 + 0.2 * sin(a * 3 + q.k) }); N.fuege(F, [q.x, 0, q.z], [0.03 * sin(q.k * 5), 1, 0.03 * cos(q.k * 3)], q.k, 1); }
    for (let k = 0; k < p.n; k++) { const a = p.S[k], b = p.S[(k + 1) % p.n]; if (a.h > 5 && b.h > 5) { const d = norm([b.x - a.x, 0, b.z - a.z]); balken(N, [(a.x + b.x) / 2, 6.1, (a.z + b.z) / 2], d, [0, 1, 0], hypot(b.x - a.x, b.z - a.z) / 2 + 0.5, 0.3, 0.5, farbe(st, P.kruste[k % 4], 0.16)); } }          // Gebälk, wo zwei Säulen noch stehen
    for (const q of p.liegt) { const F = new Form(); F.haut = HAUT.stein; F.rohr([[-q.l, 0, 0, 0.47], [0, 0, 0, 0.45], [q.l, 0, 0, 0.42]], 12, () => farbe(st, dunkel, 0.3)); N.fuege(F, [q.x, 0.72, q.z], [0, 1, 0], -q.a, 1); }
    // In der Mitte ein Altar; seine Rillen glimmen in der Farbe der Welt
    N.dreh([[2.1, 0.4], [2, 0.75], [1.5, 0.8], [1.2, 1.25], [1.35, 1.35], [0.02, 1.35]], 20, (t) => farbe(st, dunkel, 0.4 - 0.3 * t)); N.glut = 0.85; const G = P.glut[1]; for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, l = k % 3 ? 0.35 : 0.8; N.band([[cos(a) * 1.15, 1.362, sin(a) * 1.15], [cos(a) * (1.15 - l), 1.362, sin(a) * (1.15 - l)]], [-sin(a), 0, cos(a)], () => 0.028, [0, 1, 0], () => G); } N.glut = 0;
  },
};
/** Das Netz eines Bauwerks und die Stellen darauf, an denen etwas wachsen kann: s = [x, y, z, nx, ny, nz, Licht]… */
export function bauwerk(bau, P) {
  const p = stelle(bau); if (!p) return null; const r = rng(bau.seed * 31 + 7), N = new Form(); (MACH[bau.art] || MACH.fels)(N, p, P, r); const S = [], z = N.zahl; for (let k = 0, n = 0; k < 4000 && n < 46; k++) { const i = floor(r() * z), y = N.p[i * 3 + 1], ny = N.n[i * 3 + 1], li = N.w[i * 4 + 1]; if (y < 0.3 || ny < (li < 0.4 ? -0.1 : 0.15)) continue; let frei = true; for (let j = 0; j < S.length && frei; j += 7) if (hypot(S[j] - N.p[i * 3], S[j + 1] - y, S[j + 2] - N.p[i * 3 + 2]) < 1.15) frei = false; if (!frei) continue; S.push(N.p[i * 3], y, N.p[i * 3 + 2], N.n[i * 3], ny, N.n[i * 3 + 2], li); n++; }
  return Object.assign(N.fertig(), { s: Float32Array.from(S) });
}
