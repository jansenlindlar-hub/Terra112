// Die Schächte oben: ein schwarzes Loch, ein Bock aus Balken, eine Winde. An unheimlichen und alten Orten gibt es immer einen.

import { genre } from '../../../evolve/genres.js';
import { hash } from '../raetsel.js';

/** Wo oben ein Schacht liegt: an unheimlichen und alten Orten immer, sonst an jedem dritten. @returns {{x, z, a, o}|null} */
export function schacht(o) { if (o._sch !== undefined) return o._sch; const g = o.g || genre(o.genre), h = hash(`s${o.id}`); if (!(g.k === 1 || ['ruine', 'uhrwerk', 'versunken', 'zukunft'].includes(o.genre.a) || h % 3 === 0)) return (o._sch = null); const a = o.dreh + 1.2 + (((h >>> 5) % 100) / 100) * 3.8, r = o.R * 1.04; return (o._sch = { x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r, a, o }); }

let netz = null;
/** Das Netz dazu, Farben linear 0…255 wie überall in evolve */
export function schachtNetz() {
  if (netz) return netz; const P = [], N = [], C = [], I = [], f = [[24, 15, 9], [34, 22, 13], [15, 10, 6]], kiste = (x, y, z, hx, hy, hz, yaw, kipp, c) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), ck = Math.cos(kipp), sk = Math.sin(kipp), T = (a, b, d) => { const a2 = a * ck - b * sk, b2 = a * sk + b * ck; return [a2 * cy + d * sy, b2, -a2 * sy + d * cy]; }; for (const [nx, ny, nz, u, v] of [[1, 0, 0, [0, 0, -1], [0, 1, 0]], [-1, 0, 0, [0, 0, 1], [0, 1, 0]], [0, 1, 0, [1, 0, 0], [0, 0, -1]], [0, -1, 0, [1, 0, 0], [0, 0, 1]], [0, 0, 1, [1, 0, 0], [0, 1, 0]], [0, 0, -1, [-1, 0, 0], [0, 1, 0]]]) { const n = T(nx, ny, nz), e = P.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = T((nx + u[0] * a + v[0] * b) * hx, (ny + u[1] * a + v[1] * b) * hy, (nz + u[2] * a + v[2] * b) * hz); P.push(x + q[0], y + q[1], z + q[2]); N.push(...n); C.push(...c); } I.push(e, e + 1, e + 2, e, e + 2, e + 3); } };
  { const e = P.length / 3; P.push(0, 0.09, 0); N.push(0, 1, 0); C.push(0, 0, 0); for (let i = 0; i <= 18; i++) { const a = (i / 18) * 6.28318; P.push(Math.cos(a) * 1.55, 0.09, Math.sin(a) * 1.55); N.push(0, 1, 0); C.push(0, 0, 0); if (i) I.push(e, e + i + 1, e + i); } }
  for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.28318, g = 13 + ((i * 7) % 5) * 3; kiste(Math.cos(a) * 1.78, 0.12, Math.sin(a) * 1.78, 0.4, 0.2 + 0.05 * (i % 3), 0.27, -a + 1.57 + (i % 4) * 0.08, 0, [g + 4, g + 2, g]); }
  for (const [x, z] of [[-1.7, -1.1], [1.7, -1.1], [-1.7, 1.1], [1.7, 1.1]]) kiste(x * 0.86, 1.55, z * 0.8, 0.1, 1.68, 0.11, 0, x > 0 ? 0.16 : -0.16, f[0]); for (const z of [-0.88, 0.88]) kiste(0, 3.12, z, 1.75, 0.11, 0.12, 0, 0.02, f[1]); kiste(0, 3.05, 0, 0.17, 0.17, 1.15, 0, 0, f[2]); kiste(0, 1.5, 0, 0.018, 1.5, 0.018, 0, 0, [30, 26, 20]); for (let i = 0; i < 5; i++) kiste(-0.9 + i * 0.45, 0.24, 1.35 - (i % 2) * 0.1, 0.19, 0.035, 0.75, 0.06 * i, 0.08 * (i % 3), f[i % 3]); kiste(1.52, 2.15, 0.88, 0.09, 0.13, 0.09, 0, 0, [120, 60, 16]);
  netz = { position: Float32Array.from(P), normal: Float32Array.from(N), color: Uint8Array.from(C), index: Uint16Array.from(I) }; return netz;
}
