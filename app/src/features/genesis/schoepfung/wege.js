// Was einen Weg begehbar macht, wo Erde allein nicht reicht: Stufen, wo es steil wird, und ein Bohlensteig, wo die Klippe senkrecht ins Wasser fällt.
// Der Weg selbst liegt als Spur im Boden (../spuren.js). P: [[x, z, y, bohlen] …] um die Mitte, Höhen über der Mitte.

import { FL } from '../bauhuette/werkzeug.js';
import { zufall } from '../bauhuette/werkzeug.js';
import { bahnfest, bauweise, busch, halme, laterne } from './bausteine.js';
import { tau } from './verfahren.js';

const PI = Math.PI;
/** @param {object} o { breit, volk, streifen: Erdstreifen selbst zeichnen (ohne Spurenkarte) } */
export function weg(S, P, { breit = 1.5, volk = 'kalk', streifen = false } = {}) {
  const k = { stil: bauweise(zufall(11), volk), rnd: S.rnd, boden: () => 0 }, n = P.length, f = [0.36, 0.29, 0.2], hell = [0.44, 0.37, 0.27], Q = P.map(([x, z, y, b], i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1; return { x, z, y, b, ux: dx / l, uz: dz / l, st: (c[2] - a[2]) / l }; });
  if (streifen) for (let i = 0; i < n - 1; i++) { const a = Q[i], b = Q[i + 1], m = 3; if (a.b || Math.abs(a.st) > 0.55) continue; S._neu((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); const E = []; for (const q of [a, b]) for (let j = 0; j <= m; j++) { const v = (j / m - 0.5) * breit * (1 + 0.12 * Math.sin(q.x * 1.7 + j)), rand = j === 0 || j === m; E.push(S._e(q.x - q.uz * v, q.y + (rand ? 0.012 : 0.05), q.z + q.ux * v, 0, 1, 0, rand ? f : hell, FL.erde, 0.3)); } for (let j = 0; j < m; j++) S.K.i.push(E[j], E[j + 1], E[m + 2 + j], E[j], E[m + 2 + j], E[m + 1 + j]); }
  let v = null; for (let i = 0; i < n; i++) {
    const q = Q[i], c = Q[i + 1], d = (Math.atan2(q.ux, q.uz) * 180) / PI;
    if (c && (q.b || c.b)) { // Bohlensteig: Pfähle bis in den Grund, zwei Holme, Bohlen quer, ein Tau als Geländer zum Meer
      const l = Math.hypot(c.x - q.x, c.z - q.z), m = S.fern ? 1 : Math.max(1, Math.round(l / 0.27)); for (let j = 0; j < m; j++) { const t = (j + 0.5) / m; S.gr(q.x + (c.x - q.x) * t, q.y + (c.y - q.y) * t, q.z + (c.z - q.z) * t, { d: [0, d + (S.fern ? 0 : (S.rnd() - 0.5) * 3), 0] }, () => S.q((S.rnd() - 0.5) * 0.05, -0.06, 0, breit * (0.97 + 0.07 * S.rnd()), 0.055, l / m - 0.016, S.rnd() < 0.08 ? 'holz:#b89a70' : k.stil.bohle, { frei: 1 })); }
      for (const e of [-1, 1]) { const o = [-q.uz * e * breit * 0.4, q.ux * e * breit * 0.4]; S.r([[q.x + o[0], q.y - 0.13, q.z + o[1]], [c.x + o[0], c.y - 0.13, c.z + o[1]]], 0.07, 0.07, k.stil.balken, { weich: false }); if (i % 2 === 0) { S.w(q.x + o[0] * 1.15, q.y - 4.6, q.z + o[1] * 1.15, 0.105, 0.09, 4.6 + (S.fern ? 0 : 0.98), k.stil.balken, { frei: 1, n: S.fern ? 5 : 8 }); if (!S.fern) for (let w = 0; w < 3; w++) S.o(q.x + o[0] * 1.15, q.y - 0.2 + w * 0.05, q.z + o[1] * 1.15, 0.105, 0.022, 'stoff:#8a7450'); } }
      if (!S.fern && i % 2 === 0) { const p = [-1, 1].map((e) => [q.x - q.uz * e * breit * 0.46, q.y + 0.92, q.z + q.ux * e * breit * 0.46]); if (v) for (const e of [0, 1]) tau(S, v[e], p[e], 0.021, { sack: 0.06, n: 5 }); v = p; if (i % 8 === 4) laterne(S, p[1][0], p[1][1] + 0.04, p[1][2], k); } bahnfest(S, [q.x, q.y, q.z], [c.x, c.y, c.z], breit); continue; }
    v = null; if (Math.abs(q.st) > 0.32 && c) { const m = Math.max(2, Math.round(Math.abs(c.y - q.y) / 0.19)); for (let s = 0; s < (S.fern ? 1 : m); s++) { const t = (s + 0.5) / (S.fern ? 1 : m); S.gr(q.x + (c.x - q.x) * t, q.y + (c.y - q.y) * t, q.z + (c.z - q.z) * t, { d: [0, d + (S.rnd() - 0.5) * 6, 0] }, () => S.q(0, -0.24, 0, breit * (0.95 + 0.1 * S.rnd()), 0.3, 0.5, 'bruchstein:#a89c82', { frei: 1 })); } }
    if (S.fern) continue; for (const e of [-1, 1]) if (S.rnd() < 0.55) { const w = (breit * 0.5 + 0.16 + 0.12 * S.rnd()) * e, x = q.x - q.uz * w, z = q.z + q.ux * w; if (S.rnd() < 0.6) S.k(x, q.y + 0.02, z, [0.14 + 0.1 * S.rnd(), 0.1, 0.13], 'bruchstein:#8f8778', { wild: 0.2 }); else if (S.rnd() < 0.8) halme(S, x, q.y, z, 0.22 + 0.2 * S.rnd(), k); else busch(S, x + e * 0.3, q.y, z, 0.28, k); } }
}

/** Fließendes Wasser im Bachbett: ein Band, das dem Grund folgt, an Stufen reißt und schäumt. P: [[x, z, y, breite]…], flussab geordnet */
export function bachlauf(S, P) {
  const n = P.length, f = S.st('wasser')[0], m = S.fern ? 1 : 4; let s = 0; for (let i = 0; i < n - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, vor = P[Math.max(0, i - 1)], v0 = Math.hypot(a[0] - vor[0], a[1] - vor[1]) || 1, ax = i ? (a[0] - vor[0]) / v0 : ux, az = i ? (a[1] - vor[1]) / v0 : uz; S._neu((a[0] + b[0]) / 2, a[2], (a[1] + b[1]) / 2); const E = []; for (const [q, x, z, w] of [[a, (ux + ax) / 2, (uz + az) / 2, s], [b, ux, uz, s + l]]) for (let j = 0; j <= m; j++) { const e = (j / m - 0.5) * (q[3] || 1.3); E.push(S._e(q[0] - z * e, q[2] + 0.02 * (1 - (2 * j / m - 1) ** 2), q[1] + x * e, 0, 1, 0, f, FL.fluss, 0, j / m, w * 0.5)); } for (let j = 0; j < m; j++) S.K.i.push(E[j], E[m + 2 + j], E[j + 1], E[j], E[m + 1 + j], E[m + 2 + j]); s += l; }
}
