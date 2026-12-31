// Bereich „wesen“: Tiere für Land und Meer. Das Programm läuft an jedem Ring des Körpers entlang, von der Nase zum Schwanz
// und vom Bauch zum Rücken, und bestimmt Dicke, Abplattung, Flossen, Beine, Kamm und Zeichnung. Ist `rund` hoch, wird
// daraus stattdessen eine Glocke mit Tentakeln – Quallen und Seesterne stammen aus derselben Sprache wie Fische und Läufer.
//
// Vorgegeben sind: spiegelgleicher Körper, Flossen und Beine als Bauteile, ein Augenpaar, vorn = +z, Fuß bei y = 0.
// Die Bewegung (gang) sind drei Zahlen aus demselben Programm; laufen und schwimmen lässt die Darstellung.

import { makeSig, Machine } from '../lang.js';
import { oklch, len as LEN } from '../color.js';
import { keepRows } from './ringe.js';

const u01 = (n) => ({ n, lo: 0, hi: 1 }), pm = (n) => ({ n, lo: -1, hi: 1 });
export const WESEN = makeSig({
  name: 'wesen',
  in: [u01('s'), u01('w'), u01('b'), pm('r')],                                     // Nase 0 … Schwanz 1, Bauch 0 … Rücken 1, Bauteil (0 Körper, 1 Flosse), Zufall
  out: [
    u01('dick'), u01('flach'), pm('bug'), u01('flosse'), u01('kamm'), u01('bein'), u01('ton'), u01('hell'), u01('satt'), u01('glut'),
    u01('lang'), u01('schwanz'), u01('gabel'), u01('rund'), u01('zahl'), u01('auge'), u01('tempo'), u01('huepf'), u01('wende'),       // einmal je Tier
  ],
});
const o = Object.fromEntries(WESEN.out.map((x, i) => [x.n, i]));
export const WESEN_GERM = `dick = 0.6 * sin(0.25 + 2.7 * s)
flach = 0.35
bug = 0
flosse = s > 0.28 ? 0.45 - s : 0
kamm = 0
bein = 0
ton = 0.55
hell = 0.75 - 0.4 * w
satt = 0.4
glut = 0
lang = 0.45
schwanz = 0.5
gabel = 0.4
rund = 0
zahl = 0.4
auge = 0.4
tempo = 0.5
huepf = 0.1
wende = 0.4`;

const vm = new Machine(), I = new Float64Array(4), O = new Float64Array(19), P = new Float32Array(60000), N = new Float32Array(60000), C = new Float32Array(60000), X = new Uint32Array(60000), c3 = new Float32Array(3), c4 = new Float32Array(3);
let nv = 0, ni = 0;
const vert = (x, y, z, a, b, c, col, k = 1) => { const i = nv * 3, l = LEN(a, b, c) || 1; P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l; C[i] = col[0] * k; C[i + 1] = col[1] * k; C[i + 2] = col[2] * k; return nv++; };
const tri = (a, b, c) => { X[ni++] = a; X[ni++] = b; X[ni++] = c; };
const paint = (out, d = 0) => oklch(0.3 + 0.55 * O[o.hell] + d, 0.025 + 0.17 * O[o.satt], O[o.ton], out);

/** Gefaltete Fläche (Flosse, Schwanz, Kammstück) mit beiden Seiten. dir Länge, q Breite, n Normale */
function blade(x, y, z, dx, dy, dz, qx, qy, qz, len, wid, rows, sweep, a, b) {
  const nx = dy * qz - dz * qy, ny = dz * qx - dx * qz, nz = dx * qy - dy * qx;
  for (let s = 1; s >= -1; s -= 2) {
    let p0 = -1, p1 = -1;
    for (let k = 0; k <= rows; k++) {
      const t = k / rows, w = wid * (k === rows ? 0.12 : 0.55 + 0.75 * Math.sin(2.6 * t + 0.35)), sh = sweep * t * t * len, px = x + dx * len * t + qx * sh, py = y + dy * len * t + qy * sh, pz = z + dz * len * t + qz * sh;
      for (let e = 0; e < 3; e++) c4[e] = a[e] + (b[e] - a[e]) * t;
      const v0 = vert(px - qx * w, py - qy * w, pz - qz * w, nx * s, ny * s, nz * s, c4), v1 = vert(px + qx * w, py + qy * w, pz + qz * w, nx * s, ny * s, nz * s, c4, 0.9);
      if (p0 >= 0) { if (s > 0) { tri(p0, v0, p1); tri(p1, v0, v1); } else { tri(p0, p1, v0); tri(p1, v1, v0); } }
      p0 = v0; p1 = v1;
    }
  }
}
/** Dünne Röhre aus Stützpunkten (Bein, Tentakel) */
function tube(pts, r0, r1, sd, col) {
  let prev = -1; const n = pts.length / 3;
  for (let k = 0; k < n; k++) { const t = k / (n - 1), r = r0 + (r1 - r0) * t, f = nv; for (let j = 0; j < sd; j++) { const a = (j / sd) * 6.283185, c = Math.cos(a), s = Math.sin(a); vert(pts[k * 3] + c * r, pts[k * 3 + 1], pts[k * 3 + 2] + s * r, c, 0.1, s, col, 0.75 + 0.25 * t); } if (prev >= 0) for (let j = 0; j < sd; j++) { const q = (j + 1) % sd; tri(prev + j, f + j, prev + q); tri(prev + q, f + j, f + q); } prev = f; }
}
function ball(x, y, z, r, rows, cols, col) {
  const f = nv; for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) { const a = (i / cols) * 6.283185, b = (j / rows - 0.5) * Math.PI, c = Math.cos(b), nx = Math.cos(a) * c, ny = Math.sin(b), nz = Math.sin(a) * c; vert(x + nx * r, y + ny * r, z + nz * r, nx, ny, nz, col, ny > 0.5 ? 2.2 : 1); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = f + j * cols + i, b = f + j * cols + (i + 1) % cols; tri(a, a + cols, b); tri(b, a + cols, b + cols); }
}

/** Baut das Tier. Netz wie in form.js, dazu gang und schwebt (Meer: Höhe über dem Grund in Metern). */
export function creature(prog, seed, budget = 6000, share = false) {
  vm.load(prog); nv = ni = 0; const far = budget < 1200, r = ((seed * 0.61803) % 1) * 2 - 1, call = (s, w, b) => { I[0] = s; I[1] = w; I[2] = b; I[3] = r; vm.run(I, null, O); };
  call(0, 0.5, 0);
  const L = Math.exp(-3 + 4.8 * O[o.lang]), round = O[o.rund] > 0.6, count = 3 + Math.floor(O[o.zahl] * 13), eye = O[o.auge], tail = O[o.schwanz], fork = O[o.gabel], gang = { speed: 0.12 + 2.6 * O[o.tempo] * Math.sqrt(L), hop: O[o.huepf], turn: 0.1 + 0.9 * O[o.wende] };
  let glow = 0, parts = 2, legs = 0;
  if (round) {
    // Glocke: Profil von der Kuppe (s = 0) zum Saum (s = 1), Rippen nach der Zahl der Arme
    const R = far ? 8 : 16, S = far ? 6 : Math.min(40, count * 4), Q = far ? 48 : R, rads = new Float64Array(Q + 1), ys = new Float64Array(Q + 1); let y = 0, prev = -1, rim = 0, top = 0;
    for (let k = 0; k <= Q; k++) { call(k / Q, 0.5, 0); rads[k] = L * (0.06 + 0.62 * O[o.dick]) * Math.sin(Math.min(1.5708, (k / Q) * 2.2 + 0.05)); if (k) ys[k] = ys[k - 1] - (L * (0.35 + 0.5 * O[o.flach])) / Q; }
    for (const k of far ? keepRows(rads, R) : rads.keys()) {
      const s = k / Q, rad = rads[k], f = nv; call(s, 0.5, 0); y = ys[k]; glow += O[o.glut]; rim = rad; top = Math.min(top, y);
      for (let j = 0; j < S; j++) { const a = (j / S) * 6.283185, w = 0.5 + 0.5 * Math.cos(a * count); call(s, w, 0); paint(c3); const q = rad * (1 - 0.14 * w * s); vert(Math.cos(a) * q, y, Math.sin(a) * q, Math.cos(a), 0.7 - s * 0.6, Math.sin(a), c3, 0.75 + 0.25 * (1 - s)); }
      if (prev >= 0) for (let j = 0; j < S; j++) { const q = (j + 1) % S; tri(prev + j, prev + q, f + j); tri(prev + q, f + q, f + j); tri(prev + j, f + j, prev + q); tri(prev + q, f + j, f + q); }
      prev = f;
    }
    for (let j = 0; j < count; j++) { const a = (j / count) * 6.283185, u = j / count; call(1, u, 1); paint(c3); const len = L * (0.15 + 1.9 * O[o.bein]), m = far ? (count > 8 ? 2 : 3) : 7, pts = []; for (let k = 0; k < m; k++) { const t = k / (m - 1), q = rim * (0.9 - 0.45 * t + 0.12 * Math.sin(t * 7 + j)); pts.push(Math.cos(a + 0.2 * Math.sin(t * 4 + j)) * q, y - len * t, Math.sin(a + 0.2 * Math.sin(t * 4 + j)) * q); } tube(pts, L * 0.018, L * 0.004, far ? 3 : 4, c3); parts++; }
    gang.speed *= 0.3; gang.hop = Math.max(0.5, gang.hop);
  } else {
    const R = far ? 9 : 26, S = far ? 6 : 14; let y = 0, z = L / 2, ang = 0, prev = -1, fa = 0, la = 0, ky = -1, kz = 0, kh = 0; const ds = L / R, legPos = [];
    for (let k = 0; k <= R; k++) {
      const s = k / R; call(s, 0.5, 0); glow += O[o.glut];
      const end = Math.sin(Math.min(1.5708, s * 9 + 0.12)) * Math.sin(Math.min(1.5708, (1 - s) * 5 + 0.18)), ry = L * (0.012 + 0.27 * O[o.dick]) * end, fl = O[o.flach], rx = ry * (fl < 0.5 ? 0.22 + 1.56 * fl : 1 + 3.2 * (fl - 0.5)), bug = O[o.bug], fin = O[o.flosse], comb = O[o.kamm], leg = O[o.bein], f = nv;
      for (let j = 0; j < S; j++) { const a = (j / S) * 6.283185, w = 0.5 + 0.5 * Math.sin(a); call(s, w, 0); paint(c3); vert(Math.cos(a) * rx, y + Math.sin(a) * ry, z, Math.cos(a) / (rx + 1e-6), Math.sin(a) / (ry + 1e-6), 0, c3, 0.7 + 0.3 * w); }
      if (prev >= 0) for (let j = 0; j < S; j++) { const q = (j + 1) % S; tri(prev + j, prev + q, f + j); tri(prev + q, f + q, f + j); }
      prev = f;
      if (k > 1 && k < R - 1) {
        fa += fin * (far ? 0.8 : 0.24); if (fa >= 1 && parts < 16) { fa = 0; call(s, 0.6, 1); paint(c3); const a2 = c3.slice(); paint(c4, 0.1); const b2 = c4.slice(), len = L * (0.08 + 0.55 * fin), t = 0.35 - 0.5 * O[o.bug]; for (let e = -1; e <= 1; e += 2) blade(e * rx * 0.85, y, z, e * Math.cos(t), Math.sin(t) * -0.4, -0.35, 0, 0, 1, len, len * 0.3, far ? 1 : 4, -0.5, a2, b2); parts += 2; }
        la += leg * (far ? 0.85 : 0.26); if (la >= 1 && legs < (far ? 4 : 8)) { la = 0; legs++; legPos.push(rx, y - ry * 0.5, z, L * (0.12 + 0.75 * leg), ry); }
      }
      // Kamm: ein Band auf dem Rücken, so hoch, wie das Programm es will
      const h = L * 0.32 * comb * end; if (ky >= 0 && (h > L * 0.012 || kh > L * 0.012)) { call(s, 1, 1); paint(c3, 0.04); for (let e = 1; e >= -1; e -= 2) { const a = vert(0, kz[1], kz[0], e, 0, 0, c3, 0.8), b = vert(0, kz[1] + kh, kz[0] - kh * 0.4, e, 0.2, 0, c3), c = vert(0, y + ry * 0.9, z, e, 0, 0, c3, 0.8), d = vert(0, y + ry * 0.9 + h, z - h * 0.4, e, 0.2, 0, c3); if (e > 0) { tri(a, b, c); tri(c, b, d); } else { tri(a, c, b); tri(c, d, b); } } parts += 0.2; }
      ky = 0; kz = [z, y + ry * 0.9]; kh = h;
      if (k === Math.round(R * 0.14) && eye > 0.05) { const er = Math.min(ry * 0.6, L * (0.008 + 0.03 * eye)); c4.fill(0.012); for (let e = -1; e <= 1; e += 2) ball(e * rx * 0.86, y + ry * 0.35, z, er, far ? 2 : 6, far ? 4 : 9, c4); }
      if (k === R && tail > 0.08) { call(1, 0.7, 1); paint(c3); const a2 = c3.slice(); paint(c4, 0.12); const b2 = c4.slice(), len = L * (0.1 + 0.4 * tail), up = 0.15 + 0.85 * fork, side = fl > 0.62; for (let e = -1; e <= 1; e += 2) { const d = LEN(up, 1); if (side) blade(0, y, z + ds * 0.5, (e * up) / d, 0, -1 / d, 1 / d, 0, (e * up) / d * e, len, len * 0.2, far ? 1 : 4, 0, a2, b2); else blade(0, y, z + ds * 0.5, 0, (e * up) / d, -1 / d, 0, 1 / d, up / d * e, len, len * 0.2, far ? 1 : 4, 0, a2, b2); } parts += 2; }
      ang += (bug * 1.7) / R; y += Math.sin(ang) * ds; z -= Math.cos(ang) * ds;
    }
    if (legs) { call(0.5, 0.1, 1); paint(c3, -0.05); let low = 1e9; for (let i = 0; i < nv; i++) low = Math.min(low, P[i * 3 + 1]); const drop = legPos.reduce((m, x, i) => (i % 5 === 3 ? Math.max(m, x) : m), 0), ground = low - drop; for (let q = 0; q < legs; q++) { const [rx, ly, lz, len] = legPos.slice(q * 5), th = Math.max(L * 0.012, len * 0.06); for (let e = -1; e <= 1; e += 2) tube([e * rx * 0.7, ly, lz, e * (rx * 0.9 + len * 0.42), ly + (ground - ly) * 0.38, lz + len * 0.1, e * (rx * 0.8 + len * 0.34), ground, lz - len * 0.05], th, th * 0.45, far ? 3 : 5, c3); parts += 2; } }
  }
  let lo = 1e9, hi = -1e9, rad = 0; for (let i = 0; i < nv; i++) { lo = Math.min(lo, P[i * 3 + 1]); hi = Math.max(hi, P[i * 3 + 1]); rad = Math.max(rad, LEN(P[i * 3], P[i * 3 + 2])); } for (let i = 0; i < nv; i++) P[i * 3 + 1] -= lo;
  const m = { nv, tris: ni / 3, height: Math.max(1e-3, hi - lo), radius: rad, glow: Math.min(1, glow / (round ? 17 : 27)), parts, legs, rund: round, gang, length: L };
  if (share) return Object.assign(m, { position: P.subarray(0, nv * 3), normal: N.subarray(0, nv * 3), color: C.subarray(0, nv * 3), index: X.subarray(0, ni) });
  m.position = P.slice(0, nv * 3); m.normal = N.slice(0, nv * 3); m.index = X.slice(0, ni); m.color = Uint8Array.from({ length: nv * 3 }, (_, i) => Math.max(0, Math.min(255, Math.round(C[i] * 255))));
  return m;
}
import { FORM_SIGHT } from '../judge.js';
/** Zum Blick auf jede Gestalt kommt die Bauart: Glocke oder nicht, Zahl der Beinpaare */
export const WESEN_SIGHT = [...FORM_SIGHT, 'glocke', 'beine'];
export const WESEN_TASTES = [
  ['Schwimmer', 'note = 0.35 * kontrast + 0.3 * symm + 0.25 * teile - 0.25 * fuell + 0.2 * neu'],
  ['Zierrat', 'note = 0.4 * teile + 0.3 * rand + 0.25 * bunt + 0.2 * satt + 0.25 * neu'],
  ['Stille', 'note = 0.4 * symm - 0.3 * abs(rand) - 0.2 * bunt + 0.25 * stufen + 0.25 * neu'],
];
