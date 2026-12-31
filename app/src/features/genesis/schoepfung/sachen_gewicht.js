// Sachkunde, vierter Teil: Dinge, die man in die Hand nimmt, kippt, rollt und unterklemmt (infinity/dinge.js). Aufbau wie in dinge_wissen.js.

import { D, fels } from './dinge_wissen.js';

const F = { frei: 1 };
/** Umriss einer Schale: außen hinauf, innen wieder hinunter. r: Rand, t: Tiefe, d: Wand – dieselbe Kugelkappe, mit der auch gerechnet wird (infinity/starr.js) */
export const schalenriss = (r, t, d = 0.06, n = 9) => { const K = (r * r + t * t) / (2 * t), am = Math.asin(Math.min(1, r / K)), U = []; for (let i = 0; i <= n; i++) { const a = (am * Math.max(0.03, i)) / n; U.push([K * Math.sin(a), K - K * Math.cos(a)]); } U.push([r - d * 0.5, t + d * 0.18]); for (let i = n; i >= 0; i--) { const a = (am * Math.max(0.03, i)) / n, k = K - d; U.push([k * Math.sin(a), K - k * Math.cos(a)]); } return U; };

export const SACHEN_GEWICHT = {
  schale_: D('Tonschale', 'Clay bowl', 'f', 'tonschale* schale schalen schuessel* bowl bowls', 0.7, (S) => { S.dr(0, 0, 0, schalenriss(0.8, 0.35), '*putz:#b0683c', { n: 28 }); S.o(0, 0.355, 0, 0.785, 0.022, 'putz:#8a4a28'); S.oben = 0.35; }),
  brett_: D('Brett', 'Plank', 'n', 'brett bretter planke* bohle* plank* board boards', 0.9, (S) => { S.q(0, 0, 0, 1.6, 0.05, 0.26, '*bretter'); for (const e of [-1, 1]) for (const f of [-1, 1]) S.w(e * 0.7, 0.05, f * 0.08, 0.012, 0.012, 0.006, 'eisen', F); S.oben = 0.05; }),
  keil_: D('Holzkeil', 'Wedge', 'm', 'keil keile holzkeil* tuerkeil* wedge*', 0.3, (S) => { const a = 0.55, b = 0.3, c = 0.18, s = '*holz:#b07a42'; S.h((u, v) => [-a + 2 * a * u, b * u, (0.5 - v) * 2 * c], s, { n: 6, m: 2 }); S.h((u, v) => [a, b * u, (0.5 - v) * 2 * c], s, { n: 2, m: 2 }); for (const e of [-1, 1]) S.h((u, v) => [-a + 2 * a * u, b * u * v, e * c], s, { n: 6, m: 1 }); S.h((u, v) => [-a + 2 * a * u, 0, (v - 0.5) * 2 * c], s, { n: 2, m: 2 }); S.oben = b; }),
  tuer_: D('Brettertür', 'Plank door', 'f', 'brettertuer* plankdoor*', 1.1, (S) => { for (let i = 0; i < 5; i++) S.q(-0.32 + i * 0.16, 0, 0, 0.156, 2.04, 0.04, '*bretter:#7a5a3a'); for (const y of [0.24, 1.0, 1.72]) { S.q(0, y, 0.026, 0.74, 0.11, 0.014, 'holz:#6a4a30', F); S.q(-0.12, y + 0.02, -0.027, 0.52, 0.06, 0.012, 'eisen', F); } S.o(0.32, 1.06, -0.05, 0.045, 0.009, 'eisen', { d: [90, 0, 0] }); S.o(0.32, 1.06, 0.05, 0.045, 0.009, 'eisen', { d: [90, 0, 0] }); S.oben = 2.04; }),
  brocken_: D('Feldstein', 'Fieldstone', 'm', 'feldstein* fieldstone* kiesel* wurfstein* pebble*', 0.6, (S) => { fels(S, 0, 0.42, 0, [0.55, 0.42, 0.62], '*fels', { wild: 0.16 }); S.oben = 0.84; }),
  krug_: D('Tonkrug', 'Clay jug', 'm', 'krug kruege tonkrug* wasserkrug* jug jugs', 0.5, (S) => { S.dr(0, 0, 0, [[0.02, 0], [0.26, 0.01], [0.42, 0.3], [0.44, 0.52], [0.34, 0.82], [0.2, 0.98], [0.2, 1.1], [0.26, 1.16], [0.22, 1.15], [0.16, 1.02], [0.02, 0.98]], '*putz:#9c5a34', { n: 22 }); S.r([[0.2, 1.06, 0], [0.46, 1.02, 0], [0.5, 0.78, 0], [0.38, 0.62, 0]], 0.04, 0.035, 'putz:#8a4a28'); S.o(0, 0.52, 0, 0.44, 0.014, 'putz:#d8b890'); S.oben = 1.15; }),
};
