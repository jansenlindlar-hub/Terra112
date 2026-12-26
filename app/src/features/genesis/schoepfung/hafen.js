// Was am Wasser steht: Pfähle, die das Meer jeden Tag zweimal nass macht, Planken, über die gegangen wird, Taue, die reiben.
//
// Alles Altern hat hier eine Ursache an genau dieser Stelle. Bis zur alten Wasserlinie ist das Holz dunkel; in der Zone darunter sitzen
// Seepocken; wo die Wellen schlagen, ist der Pfahl dünner gewaschen; unter jedem Tau ist er blank; in der Mitte der Planken ist die
// Farbe abgetreten. y = 0 ist der Meeresspiegel. Meter.

import { tau } from './verfahren.js';
import { fracht, laterne } from './bausteine.js';

const PI = Math.PI, glatt = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
const STIL = { balken: 'holz:#5a4632', bohle: 'dielen:#94806a', licht: '#ffb866' };

/** Ein Pfahl von yu bis yo. linie: alte Wasserlinie, taue: Höhen, an denen Taue liegen */
export function pfahl(S, x, z, yu, yo, r, { linie = 0.72, taue = [], pocken = 1 } = {}) {
  const n = S.fern ? 4 : 13, nx = (S.rnd() - 0.5) * 0.05, nz = (S.rnd() - 0.5) * 0.05, W = [], R = [], K = S.K, alt = K.abrF, hoehe = yo - yu; for (let i = 0; i <= n; i++) { const t = i / n, y = yu + hoehe * t; W.push([x + nx * (y - yo) + 0.02 * Math.sin(y * 2.3 + x), y, z + nz * (y - yo) + 0.02 * Math.cos(y * 1.9 + z)]); const q = r * (1.06 - 0.14 * t) * (1 - 0.2 * Math.exp(-(((y - 0.02) / 0.42) ** 2))) * (1 + 0.03 * Math.sin(y * 7 + x * 3)); R.push([q, q]); }
  K.abrF = (a, b) => { let v = 0; for (const h of taue) v = Math.max(v, 0.9 * Math.exp(-(((b - h) / 0.13) ** 2))); return v; }; S.l(W, R, 'holz:#7a6650', { zwei: 'holz:#2c2719', muster: (t) => { const y = yu + hoehe * t; return 1 - glatt(linie - 0.12, linie + 0.1, y + 0.05 * Math.sin(t * 40 + x)); } }); K.abrF = alt;
  S.w(x + nx * 0, yo, z, r * 0.9, r * 0.7, 0.03, 'holz:#8a7660', { frei: 1 }); if (S.fern) return; for (const h of taue) for (let i = 0; i < 3; i++) S.o(x + nx * (h - yo), h - 0.05 + i * 0.048, z + nz * (h - yo), r * 0.97, 0.026, 'stoff:#8a7450', { d: [(S.rnd() - 0.5) * 7, 0, (S.rnd() - 0.5) * 7] });
  for (let i = 0; i < 15 * pocken; i++) { const a = S.rnd() * 2 * PI, y = -0.35 + (linie * 0.72 + 0.3) * S.rnd() ** 0.8, q = r * (1.0 - 0.17 * Math.exp(-(((y - 0.02) / 0.42) ** 2))), g = 0.02 + 0.025 * S.rnd(); S.gr(x + Math.sin(a) * q * 0.98, y, z + Math.cos(a) * q * 0.98, { d: [90, (a * 180) / PI, 0] }, () => S.w(0, 0, 0, g, g * 0.45, g * 1.1, 'stein:#a8a291', { n: 5, frei: 1 })); }
}

/** Ein Steg entlang z, 20 m lang, Laufhöhe 1,1 m über dem Wasser; das Land liegt bei −z */
export function holzsteg(S) {
  const L = 20, b = 2.5, y = 1.12, B = STIL.balken, k = { stil: STIL, rnd: S.rnd }; // Planken: ungleich lang, eine ersetzt, eine lose
  const n = S.fern ? 10 : 74, d = L / n; for (let i = 0; i < n; i++) { const z = -L / 2 + (i + 0.5) * d, neu = !S.fern && i % 23 === 11, lose = !S.fern && i % 31 === 17; S.K.abr = S.fern ? 0 : 0.18 + 0.25 * S.rnd(); S.q((S.rnd() - 0.5) * 0.07, y - 0.055 + (lose ? 0.02 : 0) + 0.008 * S.rnd(), z, b + (S.rnd() - 0.5) * 0.14, 0.052, d - (S.fern ? 0 : 0.014 + 0.012 * S.rnd()), neu ? 'holz:#b89a70' : STIL.bohle, { frei: 1, d: [0, (S.rnd() - 0.5) * (lose ? 5 : 1.4), lose ? 1.2 : 0] }); S.K.abr = 0; if (!S.fern) for (const e of [-1, 1]) for (const v of [-0.05, 0.05]) S.stirn(e * (b / 2 - 0.28) + v * 0.6, y - 0.001, z + v, 0.016, 0.016, 0, 'eisen'); }
  for (const e of [-1, 1]) { for (let i = 0; i < 4; i++) S.q(e * (b / 2 - 0.28), y - 0.27, -L / 2 + (i + 0.5) * (L / 4), 0.16, 0.21, L / 4 - 0.01, B, { frei: 1 }); } S.q(0, y - 0.25, 0, 0.14, 0.18, L, B, { frei: 1 });
  // Joche: zwei Pfähle, ein Querbalken, Streben; draußen stehen Poller mit Tauen über den Steg hinaus
  const P = []; for (let i = 0; i < 8; i++) { const z = -L / 2 + 0.6 + i * ((L - 1.2) / 7), hoch = i % 2 === 1 || i === 7; for (const e of [-1, 1]) { const x = e * (b / 2 + 0.1), yo = hoch ? y + 0.95 + 0.12 * S.rnd() : y - 0.02; pfahl(S, x, z, -5.2, yo, 0.155, { taue: hoch ? [y + 0.62] : [], pocken: i > 1 ? 1 : 0.4 }); if (hoch) P.push([x, y + 0.64, z, e]); } S.q(0, y - 0.47, z, b + 0.42, 0.2, 0.17, B, { frei: 1 }); if (!S.fern && i > 1) S.r([[-b / 2, -0.4, z + 0.14], [b / 2, y - 0.5, z + 0.14]], 0.05, 0.05, B, { weich: false }); if (!S.fern && i > 1) S.r([[b / 2, -0.4, z - 0.14], [-b / 2, y - 0.5, z - 0.14]], 0.05, 0.05, B, { weich: false }); }
  if (!S.fern) { for (let i = 0; i + 2 < P.length; i++) if (P[i][3] === P[i + 2][3]) tau(S, P[i].slice(0, 3), P[i + 2].slice(0, 3), 0.024, { sack: 0.055, n: 8 }); // Leiter ins Wasser, Laterne, Fracht, aufgeschossenes Tau, ein Netz zum Trocknen
    for (const e of [-0.24, 0.24]) S.r([[b / 2 + 0.16, y + 0.5, 7.4 + e], [b / 2 + 0.2, -1.6, 7.4 + e]], 0.03, 0.03, 'holz:#4a3e2c', { weich: false }); for (let i = 0; i < 7; i++) S.w(b / 2 + 0.18, y - 0.1 - i * 0.32, 7.13, 0.024, 0.024, 0.54, 'holz:#4a3e2c', { d: [90, 0, 0], frei: 1 }); S.w(-b / 2 - 0.1, y + 0.9, L / 2 - 0.6, 0.06, 0.05, 1.5, B, { frei: 1 }); S.r([[-b / 2 - 0.1, y + 2.3, L / 2 - 0.6], [-b / 2 + 0.05, y + 2.45, L / 2 - 0.6], [-b / 2 + 0.3, y + 2.38, L / 2 - 0.6]], 0.02, 0.018, 'eisen'); laterne(S, -b / 2 + 0.3, y + 1.92, L / 2 - 0.6, k); fracht(S, -b / 2 + 0.55, y, -L / 2 + 2.3, k); for (let i = 0; i < 4; i++) S.o(b / 2 - 0.45, y + 0.03 + i * 0.045, 4.4, 0.2 - i * 0.012, 0.024, 'stoff:#8a7450'); for (let i = 0; i < 5; i++) S.o(-b / 2 - 0.1, y - 0.25 - i * 0.03, -2.2, 0.02 + i * 0.001, 0.02, 'eisen', { d: [0, 0, 90] }); }
  // Ein Boot, vertäut an der ruhigen Seite; es wiegt sich
  S.gr(-b / 2 - 1.35, 0.02, 5.0, { glied: { art: 'schwebt', achse: [0.12, 1, 0.1], weite: 0.055, tempo: 1.15 } }, () => ruderboot(S)); if (!S.fern) tau(S, [-b / 2 - 0.1, y + 0.6, 8.0], [-b / 2 - 1.3, 0.42, 6.9], 0.02, { sack: 0.16 });
  S.q(0, -0.4, 0, b, 1.5, L, 'holz', { unsichtbar: 1 }); S.oben = y;
}

/** Ein kleines Ruderboot in Klinkerbauweise, 3,8 m, Bug nach +z */
export function ruderboot(S) {
  const l = 3.8, s = (u) => Math.sin(Math.min(1, 0.16 + u * 1.02) * PI) ** 0.62, H = (u) => 0.42 + 0.26 * (u * 2 - 1) ** 2, P = (u, v, a = 0) => { const br = 0.66 * s(u), t = v ** 0.75; return [(br + a) * Math.sin(t * PI * 0.5), -0.22 + (H(u) + 0.22) * (1 - Math.cos(t * PI * 0.5)), (u - 0.5) * l * (1 + 0.05 * v)]; }, G = S.fern ? 2 : 5, m = S.fern ? 4 : 12;
  for (const e of [-1, 1]) for (let g = 0; g < G; g++) { const v0 = g / G, v1 = (g + 1.12) / G; S.h((a, c) => { const p = P(c, Math.min(1, v0 + (v1 - v0) * a), 0.018 * (1 - a) * (g ? 1 : 0)); return [p[0] * e, p[1], p[2]]; }, g % 2 ? 'boot:#5a7a78' : 'boot:#648684', { n: 1, m }); }
  if (S.fern) return; for (const e of [-1, 1]) S.r(Array.from({ length: 9 }, (_, i) => { const p = P(i / 8, 1); return [p[0] * e, p[1] + 0.01, p[2]]; }), 0.028, 0.028, 'holz:#8a6a44'); for (const z of [-0.9, 0.1, 0.95]) S.q(0, 0.16, z, 1.12 * s(z / l + 0.5), 0.035, 0.24, 'holz:#8a6a44', { frei: 1 }); S.q(0, -0.16, 0, 0.6, 0.03, 2.6, 'dielen:#7a6248', { frei: 1 }); for (const e of [-1, 1]) S.gr(e * 0.3, 0.22, 0.1, { d: [2, e * 7, 0] }, () => { S.w(0, 0, -1.1, 0.02, 0.02, 1.9, 'holz:#9a7a50', { d: [90, 0, 0], frei: 1 }); S.q(0, -0.012, 1.0, 0.13, 0.024, 0.5, 'holz:#9a7a50', { frei: 1 }); });
}
