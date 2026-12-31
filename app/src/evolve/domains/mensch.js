// Bereich „mensch“: Menschen, stilisiert wie geschnitzte Figuren. Das Programm läuft vom Boden bis zum Hals am Gewand entlang
// und bestimmt für jede Höhe Weite und Farbe; dazu kommen einmal je Mensch Größe, Hautton, Haar, Hut, Umhang, Haltung und
// die Art zu gehen.
//
// Vorgegeben sind der Körperbau und dass jeder angezogen ist: Das Gewand reicht immer vom Hals mindestens bis über die Knie,
// darunter Hosen und Schuhe. Vorn = +z, Fuß bei y = 0. Die Bewegung (gang) sind drei Zahlen aus demselben Programm.

import { makeSig, Machine } from '../lang.js';
import { oklch, len as LEN } from '../color.js';

const u01 = (n) => ({ n, lo: 0, hi: 1 }), pm = (n) => ({ n, lo: -1, hi: 1 });
export const MENSCH = makeSig({
  name: 'mensch',
  in: [u01('s'), u01('w'), u01('b'), pm('r')],                                      // Höhe am Gewand (0 Saum, 1 Hals), hinten 0 … vorn 1, Bauteil (0 Gewand, 0,5 Ärmel und Hose, 1 Umhang und Hut), Zufall
  out: [
    u01('weit'), u01('ton'), u01('hell'), u01('satt'), u01('glut'),
    u01('gross'), u01('kraeftig'), u01('kopf'), u01('haut'), u01('haar'), u01('haarton'), u01('haarhell'), u01('hut'), u01('hutform'),
    u01('saum'), u01('arme'), u01('umhang'), u01('stab'), u01('tempo'), u01('huepf'), u01('wende'),       // einmal je Mensch
  ],
});
const o = Object.fromEntries(MENSCH.out.map((x, i) => [x.n, i]));
export const MENSCH_GERM = `weit = 0.42 - 0.3 * s
ton = 0.6
hell = 0.55 + 0.15 * w
satt = 0.35
glut = 0
gross = 0.5
kraeftig = 0.4
kopf = 0.4
haut = 0.45
haar = 0.5
haarton = 0.1
haarhell = 0.3
hut = 0
hutform = 0.3
saum = 0.4
arme = 0.15
umhang = 0
stab = 0
tempo = 0.4
huepf = 0.1
wende = 0.4`;

const vm = new Machine(), I = new Float64Array(4), O = new Float64Array(21), P = new Float32Array(30000), N = new Float32Array(30000), C = new Float32Array(30000), X = new Uint32Array(40000), a3 = new Float32Array(3), skin = new Float32Array(3), hair = new Float32Array(3), dark = new Float32Array(3);
let nv = 0, ni = 0;
const vert = (x, y, z, a, b, c, col, k = 1) => { const i = nv * 3, l = LEN(a, b, c) || 1; P[i] = x; P[i + 1] = y < 0 ? 0 : y; P[i + 2] = z; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l; C[i] = col[0] * k; C[i + 1] = col[1] * k; C[i + 2] = col[2] * k; return nv++; };
const tri = (a, b, c) => { X[ni++] = a; X[ni++] = b; X[ni++] = c; };
const paint = (out, d = 0) => oklch(0.28 + 0.6 * O[o.hell] + d, 0.015 + 0.15 * O[o.satt], O[o.ton], out);
/** Gürtel aus Dreiecken zwischen zwei Ringen mit sd Ecken; der zweite liegt höher */
const band = (p, q, sd) => { for (let j = 0; j < sd; j++) { const k = (j + 1) % sd; tri(p + j, q + j, p + k); tri(p + k, q + j, q + k); } };
/** Röhre durch Stützpunkte (Arm, Bein, Stab): pts x,y,z hintereinander, Dicke r0…r1 */
function tube(pts, r0, r1, sd, col, k0 = 1) {
  const n = pts.length / 3; let prev = -1;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3; let dx = pts[b] - pts[a], dy = pts[b + 1] - pts[a + 1], dz = pts[b + 2] - pts[a + 2]; const l = LEN(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let ux = dz, uy = 0, uz = -dx; if (LEN(ux, uz) < 0.05) { ux = 1; uz = 0; } const d = ux * dx + uz * dz; ux -= d * dx; uy -= d * dy; uz -= d * dz; const m = LEN(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m; const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, r = r0 + (r1 - r0) * (i / (n - 1)), f = nv;
    for (let j = 0; j < sd; j++) { const t = (j / sd) * 6.283185, c = Math.cos(t), s = Math.sin(t), nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s; vert(pts[i * 3] + nx * r, pts[i * 3 + 1] + ny * r, pts[i * 3 + 2] + nz * r, nx, ny, nz, col, k0); }
    if (prev >= 0) for (let j = 0; j < sd; j++) { const k = (j + 1) % sd; tri(prev + j, prev + k, f + j); tri(prev + k, f + k, f + j); } prev = f;
  }
}
/** Kugelteil mit Halbachsen: von Breite b0 (−1 unten) bis b1 (1 oben) */
function ball(x, y, z, rx, ry, rz, rows, cols, col, b0 = -1, b1 = 1, k = 1) {
  const f = nv; for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) { const a = (i / cols) * 6.283185, b = (b0 + ((b1 - b0) * j) / rows) * 1.570796, c = Math.cos(b), nx = Math.cos(a) * c, ny = Math.sin(b), nz = Math.sin(a) * c; vert(x + nx * rx, y + ny * ry, z + nz * rz, nx / rx, ny / ry, nz / rz, col, k); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = f + j * cols + i, b = f + j * cols + ((i + 1) % cols); tri(a, a + cols, b); tri(b, a + cols, b + cols); }
}

/** Baut den Menschen. Netz wie in form.js, dazu gang. */
export function figur(prog, seed, budget = 6000, share = false) {
  vm.load(prog); nv = ni = 0; const far = budget < 1200, r = ((seed * 0.61803) % 1) * 2 - 1, call = (s, w, b) => { I[0] = s; I[1] = w; I[2] = b; I[3] = r; vm.run(I, null, O); };
  call(0, 0.5, 0);
  const H = 1.35 + 0.65 * O[o.gross], fat = 0.8 + 0.55 * O[o.kraeftig], hr = H * (0.066 + 0.034 * O[o.kopf]), hat = O[o.hut], brim = O[o.hutform], cape = O[o.umhang], staff = O[o.stab] > 0.6, arm = O[o.arme], hem = H * 0.3 * O[o.saum] * 0.9, locks = O[o.haar], gang = { speed: 0.5 + 1.3 * O[o.tempo], hop: O[o.huepf] * 0.5, turn: 0.1 + 0.8 * O[o.wende] };
  { const t = O[o.haut]; oklch(0.88 - 0.5 * t, 0.045 + 0.05 * Math.sin(t * 3.1), 0.145 - 0.02 * t, skin); oklch(0.16 + 0.68 * O[o.haarhell], 0.02 + 0.09 * O[o.haarhell], 0.09 + 0.12 * O[o.haarton] + (O[o.haarton] > 0.85 ? (O[o.haarton] - 0.85) * 5 : 0), hair); oklch(0.24, 0.02, 0.1, dark); }
  const neck = H - hr * 2.15, sh = neck - H * 0.035, hw = H * 0.105 * fat, R = far ? 6 : 16, S = far ? 6 : 14; let glow = 0, parts = 2;
  // Beine, Schuhe
  call(0.05, 0.5, 0.5); paint(a3, -0.06); const leg = Math.max(hem + H * 0.1, H * 0.16); if (hem > H * 0.03) for (let e = -1; e <= 1; e += 2) { tube([e * hw * 0.42, H * 0.03, 0, e * hw * 0.45, leg * 0.6, H * 0.008, e * hw * 0.5, leg, 0], H * 0.024 * fat, H * 0.036 * fat, far ? 3 : 7, a3); parts++; }
  for (let e = -1; e <= 1; e += 2) ball(e * hw * 0.42, H * 0.018, H * 0.02, H * 0.027 * fat, H * 0.024, H * 0.05, far ? 1 : 4, far ? 4 : 8, dark);
  // Gewand vom Saum zum Hals: nie enger als der Körper darunter
  let prev = -1; for (let k = 0; k <= R; k++) {
    const s = k / R, y = hem + (neck - hem) * s; call(s, 0.5, 0); glow += O[o.glut]; const wv = O[o.weit], body = s > 0.93 ? 0.45 : s > 0.8 ? 1.12 : s > 0.55 ? 0.92 : s > 0.4 ? 0.86 : 1, flare = (1 - s) ** 1.6 * wv * 1.9 + wv * 0.35 * (s < 0.8 ? 1 : 0), rx = hw * (body + flare), rz = hw * (body * 0.68 + flare * 0.85), f = nv;
    for (let j = 0; j < S; j++) { const a = (j / S) * 6.283185, c = Math.cos(a), q = Math.sin(a); call(s, 0.5 + 0.5 * q, 0); paint(a3); const fold = 1 + (far ? 0 : 0.05 * wv * (1 - s) * Math.cos(a * 7)); vert(c * rx * fold, y, q * rz * fold, c / rx, 0.25 * wv, q / rz, a3, 0.72 + 0.28 * Math.min(1, s * 2.5)); }
    if (prev >= 0) band(prev, f, S); prev = f;
  }
  // Umhang: eine Fläche hinter den Schultern, beide Seiten
  if (cape > 0.35) { parts += 2; const n = far ? 2 : 6, m = far ? 2 : 6, low = neck - (neck - H * 0.05) * (0.35 + 0.62 * cape); for (let side = 1; side >= -1; side -= 2) { let last = -1; for (let k = 0; k <= n; k++) { const t = k / n, y = sh + H * 0.02 - (sh - low) * t, sp = hw * (1.18 + 1.25 * t * cape), f = nv; call(1 - t, 0, 1); paint(a3, side > 0 ? 0 : -0.1); for (let i = 0; i <= m; i++) { const u = (i / m) * 2 - 1, z = -hw * (0.62 + 0.75 * t) - hw * 0.25 * (1 - u * u) + (far ? 0 : hw * 0.09 * Math.cos(u * 11) * t); vert(u * sp, y, z, u * 0.3 * side, 0.1, -side, a3, 0.8 + 0.2 * (1 - t)); } if (last >= 0) for (let i = 0; i < m; i++) { const a = last + i, b = f + i; if (side > 0) { tri(a, a + 1, b); tri(b, a + 1, b + 1); } else { tri(a, b, a + 1); tri(b, b + 1, a + 1); } } last = f; } } }
  // Arme: hängen, vor dem Körper oder erhoben; ein Stab in der rechten Hand
  call(0.75, 0.5, 0.5); paint(a3, -0.03); for (let e = -1; e <= 1; e += 2) { const up = staff && e > 0 ? 0.45 : arm, L1 = H * 0.17, L2 = H * 0.15, t1 = up * 1.9, t2 = t1 + 0.35 + (up > 0.25 && up < 0.7 ? 0.9 : 0.1), ex = e * (hw * 1.14 + L1 * 0.28), ey = sh - L1 * Math.cos(t1), ez = L1 * Math.sin(t1) * 0.9, wx = ex + e * L2 * 0.05, wy = ey - L2 * Math.cos(t2), wz = ez + L2 * Math.sin(t2) * 0.9; tube([e * hw * 1.02, sh, 0, ex, ey, ez, wx, wy, wz], H * 0.03 * fat, H * 0.022 * fat, far ? 3 : 7, a3); if (!far) ball(e * hw * 1.0, sh - H * 0.004, 0, H * 0.034 * fat, H * 0.033 * fat, H * 0.034 * fat, 4, 7, a3); ball(wx, wy - H * 0.012, wz + H * 0.004, H * 0.021, H * 0.026, H * 0.021, far ? 1 : 4, far ? 3 : 7, skin); if (staff && e > 0) { tube([wx, 0, wz + H * 0.02, wx, H * 1.02, wz + H * 0.02], H * 0.011, H * 0.009, far ? 3 : 5, dark, 2.2); parts++; } }
  // Hals, Kopf, Augen, Haar, Hut
  const cy = neck + hr * 1.12, D = far ? 3 : 9, E = far ? 6 : 13; if (!far) tube([0, neck - H * 0.02, 0, 0, cy - hr * 0.6, 0], hr * 0.45, hr * 0.42, 8, skin, 0.85); ball(0, cy, 0, hr * 0.84, hr, hr * 0.9, D, E, skin);
  if (!far) { for (let e = -1; e <= 1; e += 2) ball(e * hr * 0.33, cy + hr * 0.06, hr * 0.79, hr * 0.085, hr * 0.12, hr * 0.07, 4, 7, dark, -1, 1, 0.6); ball(0, cy - hr * 0.12, hr * 0.9, hr * 0.08, hr * 0.12, hr * 0.09, 3, 6, skin); }
  if (locks > 0.12) { parts++; ball(0, cy + hr * 0.12, -hr * 0.14, hr * (0.92 + 0.14 * locks), hr * (1 + 0.12 * locks), hr * (0.92 + 0.12 * locks), far ? 2 : 6, E, hair, 0.05, 1); if (locks > 0.35) { const l = hr * (0.6 + 3.2 * (locks - 0.35)); ball(0, cy - l * 0.42, -hr * 0.46, hr * (0.8 + 0.25 * locks), l, hr * 0.56, far ? 2 : 6, E, hair, -1, 1, 0.88); } }
  if (hat > 0.4) { parts++; call(1, 0.5, 1); paint(a3); const h = hr * (0.5 + 2.4 * (hat - 0.4)), wide = hr * (1.05 + (brim > 0.5 ? 1.7 * (brim - 0.5) * 2 : 0)), tip = brim < 0.5 ? brim * 1.5 : 0.62, y0 = cy + hr * 0.42, rows = far ? 2 : 5; let last = -1; for (let k = 0; k <= rows; k++) { const t = k / rows, rr = hr * (1.0 + (tip - 1.0) * t ** 1.3), f = nv; for (let j = 0; j < E; j++) { const a = (j / E) * 6.283185; vert(Math.cos(a) * rr, y0 + h * t, Math.sin(a) * rr - hr * 0.08, Math.cos(a), 0.4, Math.sin(a), a3, 0.86 + 0.14 * t); } if (last >= 0) band(last, f, E); last = f; } const c = vert(0, y0 + h * 1.04, -hr * 0.08, 0, 1, 0, a3); for (let j = 0; j < E; j++) tri(last + j, c, last + ((j + 1) % E)); if (brim > 0.5) for (let side = 1; side >= -1; side -= 2) { const f = nv; for (let q = 0; q < 2; q++) for (let j = 0; j < E; j++) { const a = (j / E) * 6.283185, rr = q ? wide : hr * 0.95; vert(Math.cos(a) * rr, y0 + (q ? -hr * 0.1 : 0), Math.sin(a) * rr - hr * 0.08, 0, side, 0, a3, side > 0 ? 0.95 : 0.6); } for (let j = 0; j < E; j++) { const k = (j + 1) % E; if (side > 0) { tri(f + j, f + k, f + E + j); tri(f + k, f + E + k, f + E + j); } else { tri(f + j, f + E + j, f + k); tri(f + k, f + E + j, f + E + k); } } } }
  let top = 0, rad = 0; for (let i = 0; i < nv; i++) { top = Math.max(top, P[i * 3 + 1]); rad = Math.max(rad, LEN(P[i * 3], P[i * 3 + 2])); }
  const m = { nv, tris: ni / 3, height: top, radius: rad, glow: Math.min(1, glow / (R + 1)), parts, legs: 1, rund: false, gang, length: H, schmuck: (hat > 0.4 ? 1 : 0) + (cape > 0.35 ? 1 : 0) + (staff ? 1 : 0) + (locks > 0.12 ? 0.5 : 0), saum: hem / H };
  if (share) return Object.assign(m, { position: P.subarray(0, nv * 3), normal: N.subarray(0, nv * 3), color: C.subarray(0, nv * 3), index: X.subarray(0, ni) });
  m.position = P.slice(0, nv * 3); m.normal = N.slice(0, nv * 3); m.index = X.slice(0, ni); m.color = Uint8Array.from({ length: nv * 3 }, (_, i) => Math.max(0, Math.min(255, Math.round(C[i] * 255))));
  return m;
}
import { FORM_SIGHT } from '../judge.js';
/** Zum Blick auf die Gestalt kommt, was jemand trägt: Zahl der Zierstücke und Länge des Gewands */
export const MENSCH_SIGHT = [...FORM_SIGHT, 'schmuck', 'saum'];
export const MENSCH_TASTES = [
  ['Wanderer', 'note = 0.4 * schmuck + 0.3 * kontrast + 0.2 * stufen + 0.25 * neu'],
  ['Festzug', 'note = 0.35 * bunt + 0.3 * schmuck + 0.25 * satt + 0.2 * symm + 0.25 * neu'],
  ['Weber', 'note = 0.35 * stufen - 0.25 * bunt + 0.3 * symm + 0.2 * hell + 0.25 * neu'],
];
