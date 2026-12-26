// Wege: ein getretener Pfad, der dem Gelände folgt. Wo er steil wird, liegen Stufen; wo es nass ist, Bohlen; alle paar Schritte ein
// Stein am Rand, an Kreuzungen ein Licht. P: [[x, z, y] …] um die Mitte, Höhen über der Mitte, vom Hauptfaden am wirklichen Boden gemessen.

import { FL } from '../bauhuette/werkzeug.js';
import { bauweise, busch, halme, laterne } from './bausteine.js';
import { zufall } from '../bauhuette/werkzeug.js';

const PI = Math.PI;
export function weg(S, P, { breit = 1.5 } = {}) {
  const k = { stil: bauweise(zufall(11)), rnd: S.rnd, boden: () => 0 }, n = P.length, f = [0.36, 0.29, 0.2], hell = [0.44, 0.37, 0.27], Q = P.map(([x, z, y], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return { x, z, y, ux: dx / l, uz: dz / l, st: (b[2] - a[2]) / l }; });
  for (let i = 0; i < n - 1; i++) { const a = Q[i], b = Q[i + 1], m = 3; if (a.nass || Math.abs(a.st) > 0.55) continue; S._neu((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); const E = []; for (const q of [a, b]) for (let j = 0; j <= m; j++) { const v = (j / m - 0.5) * breit * (1 + 0.12 * Math.sin(q.x * 1.7 + j)), rand = j === 0 || j === m; E.push(S._e(q.x - q.uz * v, q.y + (rand ? 0.012 : 0.05), q.z + q.ux * v, 0, 1, 0, rand ? f : hell, FL.erde, 0.3)); } for (let j = 0; j < m; j++) S.K.i.push(E[j], E[j + 1], E[m + 2 + j], E[j], E[m + 2 + j], E[m + 1 + j]); }
  if (S.fern) return; let seit = 0; for (let i = 0; i < n; i++) { const q = Q[i], d = (Math.atan2(q.ux, q.uz) * 180) / PI, l = i ? Math.hypot(q.x - Q[i - 1].x, q.z - Q[i - 1].z) : 0; seit += l; if (Math.abs(q.st) > 0.3) for (let s = 0; s < 3; s++) { const t = (s + 0.5) / 3, b = Q[Math.min(n - 1, i + 1)]; S.gr(q.x + (b.x - q.x) * t, q.y + (b.y - q.y) * t, q.z + (b.z - q.z) * t, { d: [0, d + (S.rnd() - 0.5) * 6, 0] }, () => S.q(0, -0.14, 0, breit * 0.95, 0.2, 0.46, 'bruchstein:#9a9080', { frei: 1 })); }
    for (const e of [-1, 1]) if (S.rnd() < 0.55) { const v = (breit * 0.5 + 0.14 + 0.1 * S.rnd()) * e, x = q.x - q.uz * v, z = q.z + q.ux * v; if (S.rnd() < 0.55) S.k(x, q.y + 0.02, z, [0.13 + 0.09 * S.rnd(), 0.09, 0.12], 'bruchstein:#8f8778', { wild: 0.2 }); else if (S.rnd() < 0.85) halme(S, x, q.y, z, 0.22 + 0.2 * S.rnd(), k); else busch(S, x + e * 0.3, q.y, z, 0.28, k); }
    if (seit > 17 && i < n - 3) { seit = 0; const x = q.x - q.uz * (breit * 0.5 + 0.45), z = q.z + q.ux * (breit * 0.5 + 0.45); S.gr(x, q.y, z, { d: [0, d + 90, 0] }, () => { S.w(0, -0.25, 0, 0.065, 0.05, 2.35, k.stil.balken, { frei: 1 }); S.r([[0, 2.0, 0], [0, 2.18, 0.2], [0, 2.1, 0.42]], 0.02, 0.018, 'eisen'); laterne(S, 0, 1.62, 0.42, k); }); } }
}
