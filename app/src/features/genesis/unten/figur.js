// Eine kleine Figur aus dunklem Metall. Jemand hat sie in der Nacht hingestellt. Sie hat acht Arme, und sie sieht aus wie du.

import * as THREE from '../../../../vendor/three.min.js';
import { patchMaterial } from '../../../render/atmosphere.js';

let G = null, M = null;
function form() {
  const p = [], i = [], ring = (P, r, n) => { const a = p.length / 3; for (let k = 0; k < n; k++) { const w = (k / n) * Math.PI * 2; p.push(P[0] + r * (P[3][0] * Math.cos(w) + P[4][0] * Math.sin(w)), P[1] + r * (P[3][1] * Math.cos(w) + P[4][1] * Math.sin(w)), P[2] + r * (P[3][2] * Math.cos(w) + P[4][2] * Math.sin(w))); } return a; }, naht = (a, b, n) => { for (let k = 0; k < n; k++) { const l = (k + 1) % n; i.push(a + k, a + l, b + k, a + l, b + l, b + k); } };
  // Der Kopf: eine gedrechselte Form, nach hinten geneigt
  { let vor = -1; for (let k = 0; k <= 9; k++) { const u = k / 9, r = 0.012 + 0.15 * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.05)) ** 0.72 * (1 - 0.32 * u), a = ring([0, 0.2 + 0.36 * u, -0.1 * u * u, [1, 0, 0], [0, 0, 1]], r, 12); if (vor >= 0) naht(a, vor, 12); vor = a; } }
  for (let q = 0; q < 8; q++) { const w = (q / 8) * Math.PI * 2 + 0.2, s = Math.sin(w), c = Math.cos(w), l = 0.34 + 0.06 * Math.sin(q * 2.3); let vor = -1; for (let k = 0; k <= 10; k++) { const u = k / 10, d = 0.05 + l * u + 0.03 * Math.sin(u * 5 + q), h = 0.21 * (1 - u) ** 1.7 + 0.018 + 0.05 * Math.max(0, u - 0.75) * 4 * (0.4 + 0.6 * ((q * 0.37) % 1)), dr = w + 0.5 * u * u * Math.sin(q * 1.9), x = Math.sin(dr) * d, z = Math.cos(dr) * d, a = ring([x, h, z, [c, 0, -s], [0, 1, 0]], 0.04 * (1 - 0.82 * u), 6); if (vor >= 0) naht(vor, a, 6); vor = a; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(i); g.computeVertexNormals(); return g;
}
/** @returns {THREE.Mesh} 0,56 m hoch, steht mit den Armen auf y = 0 */
export function figur() { G ||= form(); if (!M) { M = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide }); patchMaterial(M); } const m = new THREE.Mesh(G, M); m.castShadow = true; return m; }
