// Hünen: Troll, Riese, Ork, Zyklop, Minotaurus, Werwolf, Yeti.
//
// Ein großer Mensch ist noch kein Riese. Was einen Hünen ausmacht, ist der Bau: Das Becken ist schmal, der Brustkorb ein Fass, der Nacken geht ohne
// Hals in den Rücken über, der Kopf sitzt VOR den Schultern statt darauf, die Arme reichen bis zum Knie und enden in Pranken. Fleisch und Fell sind
// eine einzige Haut (haut.js); darauf liegen Hauer, Nägel, Zotteln, Riemen, Keule und Eisen als eigene Teile. Kopf und Bart haben ihre eigene, feinere
// Haut, denn dorthin schaut man.
//
// Alle Maße gelten für einen Hünen von zwei Metern und werden mit k auf H gebracht. duck: 0 aufrecht … 1 tief geduckt.

import { anziehen } from './tragen.js';
import { WESEN, fluegel, haartracht, vierbeiner, waffe } from './wesen_wissen.js';

const PI = Math.PI, JE = [-1, 1];

/** Hände oder Pranken: vier gekrümmte Finger, Daumen, Nägel. x, y, z: Handgelenk; vor: zeigt nach vorn und greift */
function pranke(S, e, x, y, z, q, haut, nagel, vor) {
  const K = vor ? [x, y + 0.01 * q, z + 0.07 * q] : [x - e * 0.01 * q, y - 0.12 * q, z + 0.035 * q]; S.k(...K, vor ? [0.088 * q, 0.105 * q, 0.095 * q] : [0.078 * q, 0.11 * q, 0.1 * q], haut); if (S.fern) return;
  S.hart(() => {
    for (let i = 0; i < 4; i++) {
      const u = i - 1.5; if (vor) { const h = K[1] - u * 0.047 * q; S.r([[K[0] + e * 0.05 * q, h, K[2] + 0.05 * q], [K[0] + e * 0.01 * q, h, K[2] + 0.125 * q], [K[0] - e * 0.055 * q, h, K[2] + 0.115 * q], [K[0] - e * 0.075 * q, h, K[2] + 0.05 * q]], 0.03 * q, 0.022 * q, haut); continue; }
      const t = K[2] + u * 0.048 * q, l = 1 - 0.08 * Math.abs(u + 0.3), W = [[K[0] + e * 0.02 * q, K[1] - 0.06 * q, t], [K[0] + e * 0.028 * q, K[1] - 0.15 * q * l, t + 0.012 * q], [K[0] - e * 0.02 * q, K[1] - 0.215 * q * l, t + 0.022 * q]]; S.r(W, 0.031 * q, 0.021 * q, haut);
      S.lose(() => S.r([[K[0] - e * 0.018 * q, K[1] - 0.205 * q * l, t + 0.022 * q], [K[0] - e * 0.04 * q, K[1] - (0.205 + 0.026 * nagel) * q * l, t + 0.03 * q], [K[0] - e * (0.045 + 0.012 * nagel) * q, K[1] - (0.205 + 0.05 * nagel) * q * l, t + 0.032 * q]], 0.015 * q * (0.7 + 0.3 * nagel), 0.003 * q, 'horn:#2c241a'));
    }
    S.r(vor ? [[K[0] - e * 0.06 * q, K[1] + 0.05 * q, K[2] - 0.01 * q], [K[0] - e * 0.09 * q, K[1] + 0.055 * q, K[2] + 0.07 * q], [K[0] - e * 0.02 * q, K[1] + 0.045 * q, K[2] + 0.13 * q]] : [[K[0] - e * 0.03 * q, K[1] + 0.03 * q, K[2] + 0.07 * q], [K[0] - e * 0.055 * q, K[1] - 0.04 * q, K[2] + 0.13 * q], [K[0] - e * 0.06 * q, K[1] - 0.1 * q, K[2] + 0.14 * q]], 0.034 * q, 0.022 * q, haut);
  });
}

/** Ein Bein in seinem Glied: fuss mit Zehen, pfote oder huf auf den Ballen */
function bein(S, e, b, k, art, haut, unten, nagel, hose) {
  const P = (x, y, z) => [e * x * b, y * k, z * k], r = (u, v) => [u * b, v * b];
  if (art === 'fuss') { S.l([P(0.15, 0.96, -0.03), P(0.22, 0.74, 0.05), P(0.26, 0.5, 0.09), P(0.265, 0.33, 0.0), P(0.26, 0.12, -0.02)], [r(0.185, 0.2), r(0.175, 0.185), r(0.112, 0.12), r(0.122, 0.135), r(0.08, 0.088)], haut); S.k(...P(0.258, 0.51, 0.15), [0.085 * b, 0.09 * k, 0.07 * k], haut); S.l([P(0.26, 0.09, -0.1), P(0.265, 0.08, 0.06), P(0.275, 0.05, 0.2)], [r(0.082, 0.078), r(0.102, 0.074), r(0.112, 0.046)], unten); }
  else S.l([P(0.14, 0.98, -0.04), P(0.22, 0.8, 0.07), P(0.25, 0.63, 0.13), P(0.26, 0.45, -0.03), P(0.26, 0.33, -0.12), P(0.262, 0.17, -0.06), P(0.265, 0.08, 0.02)], [r(0.18, 0.2), r(0.165, 0.185), r(0.11, 0.125), r(0.092, 0.11), r(0.064, 0.074), r(0.058, 0.062), r(0.075, 0.07)], unten);
  if (hose) { S.l([P(0.15, 0.96, -0.03), P(0.22, 0.78, 0.06), P(0.25, 0.62, 0.11), P(0.255, 0.53, 0.07)], [r(0.21, 0.225), r(0.195, 0.21), r(0.145, 0.16), r(0.13, 0.14)], hose); if (!S.fern) S.lose(() => { for (let i = 0; i < 7; i++) { const a = (i / 7) * 2 * PI + 0.4, s = Math.sin(a), c = Math.cos(a), l = 0.05 + 0.02 * ((i * 3) % 4); S.l([P(0.253 + s * 0.11, 0.56, 0.075 + c * 0.12), P(0.253 + s * 0.135, 0.52, 0.07 + c * 0.145), P(0.253 + s * 0.125, 0.52 - l, 0.065 + c * 0.135)], [r(0.045, 0.02), r(0.036, 0.016), [0.004 * k, 0.004 * k]], hose); } }); }
  const F = P(0.27, 0, art === 'fuss' ? 0.2 : 0.06); S.punkt('fuss', F[0], 0, F[2]); if (S.fern) return;
  if (art === 'huf') { for (const u of JE) S.w(F[0] + u * 0.036 * b, 0, F[2] - 0.01 * k, 0.05 * b, 0.034 * b, 0.1 * k, 'horn:#17110d', { d: [-10, 0, u * -3] }); return; }
  for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.056 * b, z = F[2] + (art === 'fuss' ? 0.045 : 0.075) * k - Math.abs(i - 1) * 0.012 * k; S.hart(() => S.k(F[0] + u, 0.036 * k, z, [0.031 * b, 0.034 * k, 0.05 * k], unten)); S.lose(() => S.w(F[0] + u, 0.03 * k, z + 0.03 * k, 0.018 * b, 0.004, 0.06 * k * nagel, 'horn:#2c241a', { d: [84, 0, 0] })); }
}

/** Kopf mit Stirnwulst, Knollennase und schwerem Unterkiefer. Y, Z: Höhe und Tiefe in Kopfgrößen */
function schaedel(S, q, Y, Z, o) {
  const { haut: pelz, ohr, hauer, nase, einaug, blick, haar, bart, maul } = o, haut = o.gesicht || pelz, z = (v) => v * q;
  S.lose(() => S.fleisch({ weich: 0.78, ziel: 8200, falten: 0.012 * q * (o.furchen ?? 1) }, () => {
    S.k(0, Y(0.24), Z(-0.14), [z(0.76), z(0.74), z(0.9)], pelz); S.k(0, Y(-0.3), Z(0.2), [z(0.66), z(0.54), z(0.62)], haut); S.k(0, Y(-0.62), Z(0.44), [z(0.56), z(0.3), z(0.44)], haut); S.k(0, Y(-0.78), Z(0.72), [z(0.3), z(0.2), z(0.2)], haut);
    S.l([[z(-0.62), Y(0.14), Z(0.42)], [z(-0.3), Y(0.29), Z(0.72)], [0, Y(einaug ? 0.52 : 0.22), Z(einaug ? 0.74 : 0.78)], [z(0.3), Y(0.29), Z(0.72)], [z(0.62), Y(0.14), Z(0.42)]], [[z(0.12), z(0.12)], [z(0.17), z(0.15)], [z(0.15), z(0.13)], [z(0.17), z(0.15)], [z(0.12), z(0.12)]], haut);
    for (const e of JE) { S.k(e * z(0.46), Y(-0.16), Z(0.46), [z(0.27), z(0.24), z(0.27)], haut); S.k(e * z(0.5), Y(-0.55), Z(0.16), [z(0.24), z(0.3), z(0.42)], pelz); }
    S.hart(() => {
      S.l([[0, Y(0.16), Z(0.74)], [0, Y(0.0), Z(0.9 + 0.02 * nase)], [0, Y(-0.17 - 0.03 * nase), Z(0.93 + 0.12 * nase)], [0, Y(-0.27 - 0.05 * nase), Z(0.92 + 0.06 * nase)], [0, Y(-0.3), Z(0.8)]], [[z(0.1), z(0.1)], [z(0.12 + 0.02 * nase), z(0.12)], [z(0.15 + 0.05 * nase), z(0.12 + 0.03 * nase)], [z(0.13 + 0.05 * nase), z(0.1 + 0.02 * nase)], [z(0.1), z(0.07)]], haut); for (const e of JE) S.k(e * z(0.13 + 0.05 * nase), Y(-0.22), Z(0.84), [z(0.1), z(0.085), z(0.12)], haut);
      S.l([[z(-0.36), Y(-0.52), Z(0.72)], [z(-0.16), Y(-0.55), Z(0.9)], [z(0.16), Y(-0.55), Z(0.9)], [z(0.36), Y(-0.52), Z(0.72)]], [[z(0.04), z(0.05)], [z(0.09), z(0.08)], [z(0.09), z(0.08)], [z(0.04), z(0.05)]], haut);
      for (const e of JE) { const l = z(ohr); if (ohr > 0.4) S.l([[e * z(0.66), Y(0.02), Z(-0.02)], [e * (z(0.78) + l * 0.4), Y(0.1), Z(-0.12)], [e * (z(0.8) + l * 0.8), Y(0.08), Z(-0.24)], [e * (z(0.8) + l * 1.1), Y(-0.04), Z(-0.34)]], [[z(0.1), z(0.22)], [z(0.07), z(0.24)], [z(0.05), z(0.15)], [z(0.012), z(0.02)]], haut); else { S.k(e * z(0.78), Y(-0.02), Z(-0.06), [z(0.1), z(0.26), z(0.17)], haut); S.k(e * z(0.74), Y(-0.21), Z(-0.02), [z(0.09), z(0.1), z(0.09)], haut); } }
    });
    { const N = o.nacken, m = (t) => N.slice(0, 3).map((v, i) => v + ([0, Y(-0.18), Z(-0.08)][i] - v) * t); S.l([N.slice(0, 3), m(0.42), m(0.75), m(1)], [[N[3], N[4]], [N[3] * 0.92, N[4] * 0.96], [z(0.8), z(0.72)], [z(0.62), z(0.6)]].map((r) => [Math.max(r[0], z(0.5)), Math.max(r[1], z(0.5))]), pelz); }
  }));
  S.lose(() => {
    const iris = S.st(blick?.iris || 'farbe:#8a7420')[0], hell = blick?.farbe;
    const auge = (x, y, t, r) => { if (hell || S.fern) { S.k(x, y, t, r, hell ? 'farbe:#0c0808' : 'farbe:#ece4d2'); S.k(x, y, t + r * 0.62, [r * 0.62, r * 0.66, r * 0.5], hell || 'farbe:#5a4a18'); if (!S.fern) S.k(x, y, t + r * 0.95, [r * 0.2, r * 0.42, r * 0.2], 'farbe:#050506'); } else S.gr(x, y, t, {}, () => S.augapfel(r, iris, blick?.schlitz || 0)); if (!S.fern) { S.k(x, y + r * 0.62, t + r * 0.1, [r * 1.24, r * 0.6, r * 1.06], haut, { d: [18, 0, x < 0 ? 12 : x > 0 ? -12 : 0] }); S.k(x, y - r * 0.82, t + r * 0.02, [r * 1.16, r * 0.42, r * 0.96], haut, { d: [-12, 0, 0] }); } };
    if (einaug) auge(0, Y(0.2), Z(0.62), z(0.3)); else for (const e of JE) auge(e * z(0.3), Y(0.05), Z(0.7), z(0.135));
    if (o.braue && !einaug && !S.fern) for (const e of JE) S.l([[e * z(0.1), Y(0.22), Z(0.93)], [e * z(0.32), Y(0.33), Z(0.88)], [e * z(0.56), Y(0.3), Z(0.62)]], [[z(0.03), z(0.05)], [z(0.07), z(0.06)], [z(0.015), z(0.015)]], o.braue);
    if (!S.fern) S.l([[z(-0.4), Y(-0.43), Z(0.68)], [z(-0.15), Y(-0.45), Z(0.86)], [z(0.15), Y(-0.45), Z(0.86)], [z(0.4), Y(-0.43), Z(0.68)]], [[z(0.02), z(0.03)], [z(0.07), z(0.045)], [z(0.07), z(0.045)], [z(0.02), z(0.03)]], 'farbe:#1a0906');
    if (hauer) for (const e of JE) { S.r([[e * z(0.27), Y(-0.52), Z(0.88)], [e * z(0.34), Y(-0.36), Z(0.97)], [e * z(0.35), Y(-0.44 + 0.42 * hauer), Z(0.98)]], z(0.066), z(0.012), 'knochen'); if (!S.fern) S.r([[e * z(0.12), Y(-0.5), Z(0.92)], [e * z(0.13), Y(-0.36), Z(0.95)]], z(0.036), z(0.01), 'knochen'); }
    else if (maul === 'zaehne' && !S.fern) for (const [x, h] of [[-0.3, 0.13], [-0.2, 0.08], [-0.1, 0.1], [0.11, 0.07], [0.2, 0.12], [0.31, 0.09]]) S.w(z(x), Y(-0.52), Z(0.95 - 0.55 * x * x * 2), z(0.04), z(0.014), z(h), 'knochen');
    if (haar) S.fleisch({ weich: 0.5, falten: 0.02 * q, ziel: 4600 }, () => S.gr(0, 0, Z(0), {}, () => haartracht(S, z, Y(0.04), haar.replace('!', ''), haar.includes('!'))));
    if (o.schopf) S.fleisch({ weich: 0.45, falten: 0.02 * q, ziel: 3600 }, () => { S.l([[0, Y(0.86), Z(0.28)], [0, Y(1.02), Z(-0.12)], [0, Y(0.86), Z(-0.66)], [0, Y(0.2), Z(-1.12)], [0, Y(-0.8), Z(-1.2)]], [[z(0.1), z(0.06)], [z(0.3), z(0.16)], [z(0.42), z(0.22)], [z(0.44), z(0.24)], [z(0.08), z(0.06)]], o.schopf); for (const e of JE) S.l([[e * z(0.3), Y(0.82), Z(-0.1)], [e * z(0.66), Y(0.5), Z(-0.36)], [e * z(0.78), Y(-0.2), Z(-0.5)], [e * z(0.72), Y(-0.9), Z(-0.44)]], [[z(0.14), z(0.1)], [z(0.14), z(0.22)], [z(0.1), z(0.2)], [z(0.02), z(0.04)]], o.schopf); });
    if (bart) S.fleisch({ weich: 0.5, falten: 0.03 * q, ziel: 5200 }, () => { const s = o.bartfarbe || 'fell:#b8b0a4'; S.l([[0, Y(-0.56), Z(0.72)], [0, Y(-0.95), Z(0.84)], [0, Y(-1.1 - bart * 0.5), Z(0.8)], [0, Y(-1.3 - bart * 1.1), Z(0.62)]], [[z(0.42), z(0.16)], [z(0.58), z(0.3)], [z(0.48), z(0.27)], [z(0.08), z(0.06)]], s); for (const e of JE) { S.l([[0, Y(-0.36), Z(0.94)], [e * z(0.24), Y(-0.42), Z(0.9)], [e * z(0.46), Y(-0.66), Z(0.72)], [e * z(0.5), Y(-0.98), Z(0.7)]], [[z(0.06), z(0.05)], [z(0.11), z(0.08)], [z(0.09), z(0.08)], [z(0.02), z(0.02)]], s); S.l([[e * z(0.72), Y(0.06), Z(0.1)], [e * z(0.68), Y(-0.42), Z(0.26)], [e * z(0.5), Y(-0.86), Z(0.56)], [e * z(0.32), Y(-1.3), Z(0.7)]], [[z(0.05), z(0.12)], [z(0.14), z(0.2)], [z(0.22), z(0.22)], [z(0.1), z(0.1)]], s); } });
  });
  for (const e of JE) if (o.horn && !einaug) S.r([[e * z(0.42), Y(0.72), Z(0.12)], [e * z(0.86), Y(0.96), Z(0.14)], [e * z(0.98), Y(0.98 + o.horn), Z(0.3)]], z(0.15), z(0.012), 'horn:#3a2e22'); if (o.horn && einaug) S.r([[0, Y(0.78), Z(0.36)], [0, Y(1.16), Z(0.5)], [0, Y(1.1 + o.horn), Z(0.42)]], z(0.15), z(0.012), 'knochen');
}

/** Offenes Maul unter einer Tierschnauze: Unterkiefer, Zunge, Reißzähne. R: was vierbeiner() zurückgibt */
function rachen(S, R, [kl, kx, ky], [sl, sx, sy], haut) {
  const [, zy, zz] = R.Z, [, ky1, kz1] = R.K1, A = [0, ky1 - ky * 0.75, kz1 + kl * 0.12], E = [0, zy - sy * 2.5, zz - sl * 0.2], m = (t) => [0, A[1] + (E[1] - A[1]) * t, A[2] + (E[2] - A[2]) * t]; S.l([A, m(0.5), E], [[kx * 0.66, ky * 0.34], [sx * 0.86, sy * 0.4], [sx * 0.5, sy * 0.3]], haut); if (S.fern) return;
  S.lose(() => { S.l([[0, ky1 - ky * 0.5, kz1 + kl * 0.2], [0, (zy + E[1]) / 2 + sy * 0.1, zz - sl * 0.55]], [[kx * 0.5, ky * 0.3], [sx * 0.6, sy * 0.35]], 'farbe:#2a0608'); S.l([m(0.45).map((v, i) => v + (i === 1 ? sy * 0.42 : 0)), m(0.8).map((v, i) => v + (i === 1 ? sy * 0.4 : 0)), m(1.0).map((v, i) => v + (i === 1 ? sy * 0.3 : 0))], [[sx * 0.4, sy * 0.12], [sx * 0.42, sy * 0.1], [sx * 0.2, sy * 0.06]], 'farbe:#a8433f');
    for (const e of JE) for (let i = 0; i < 6; i++) { const t = i / 5, gross = i === 4 ? 1.9 : 1; S.w(e * sx * (0.78 - 0.3 * t * t), zy - sy * (0.55 + 0.12 * (1 - t)) + (ky1 - zy) * 0.42 * (1 - t) - ky * 0.16 * (1 - t), zz - sl * (0.02 + 0.85 * (1 - t)), sx * 0.09 * gross ** 0.5, 0.002, sy * 0.42 * gross, 'knochen', { d: [180, 0, 0] }); const u = m(0.42 + 0.56 * t); S.w(e * sx * (0.68 - 0.26 * t * t), u[1] + sy * 0.26, u[2], sx * 0.08 * gross ** 0.5, 0.002, sy * 0.36 * gross, 'knochen'); } });
}

/** Knorrige Keule mit Astlöchern und Eisen, q: Länge; der Griff liegt bei 0, der Kopf oben */
export function keule(S, q, nagel) {
  S.l([[0, -0.2 * q, 0], [0, 0.1 * q, 0.006 * q], [0.01 * q, 0.42 * q, 0], [0.004 * q, 0.68 * q, -0.012 * q], [0, 0.86 * q, 0], [0, 0.93 * q, 0]], [[0.034 * q, 0.034 * q], [0.031 * q, 0.032 * q], [0.056 * q, 0.054 * q], [0.094 * q, 0.09 * q], [0.09 * q, 0.092 * q], [0.03 * q, 0.03 * q]], 'rinde:#4a3828'); if (S.fern) return;
  for (let i = 0; i < 5; i++) { const a = i * 2.2 + 0.4, h = 0.4 + 0.1 * i; S.k(Math.sin(a) * 0.066 * q, h * q, Math.cos(a) * 0.066 * q, [0.04 * q, 0.035 * q, 0.04 * q], 'rinde:#3c2c1e', { wild: 0.12 }); }
  for (const h of [0.5, 0.76]) S.l([[0, (h - 0.02) * q, -0.005 * q], [0, (h + 0.02) * q, -0.005 * q]], [[(0.073 + 0.09 * (h - 0.5)) * q, (0.072 + 0.09 * (h - 0.5)) * q], [(0.077 + 0.09 * (h - 0.5)) * q, (0.076 + 0.09 * (h - 0.5)) * q]], 'eisen'); if (nagel) for (let i = 0; i < 9; i++) { const a = (i % 3) * 2.094 + Math.floor(i / 3) * 0.7, h = 0.58 + 0.1 * Math.floor(i / 3); S.gr(Math.sin(a) * 0.082 * q, h * q, Math.cos(a) * 0.082 * q, { d: [0, (a * 180) / PI, 0] }, () => S.w(0, 0, 0, 0.014 * q, 0.002, 0.075 * q, 'eisen', { d: [90, 0, 0] })); }
}

/**
 * Der ganze Hüne. haut: Stoff der Haut oder des Fells, fell: Schurz und Überwurf, bein: fuss · huf · pfote, tierkopf: Name eines Vierbeiners,
 * hand/linke: keule oder was waffe() kennt, bauch und buckel: 0 … 1, panzer: eiserne Schulterstücke, moos: Bewuchs auf dem Buckel
 * @returns {{hy: number, HK: number, k: number}} Mitte des Kopfes, Kopfgröße, Maßstab (wie mensch)
 */
export function huene(S, o0) {
  const o = anziehen(o0, S.g?.tr), { H = 3, breit = 1, haut = 'haut:#7c8a5e', hell = null, fell = 'fell:#5a4228', hand = null, linke = null, bauch = 0.5, buckel = 0.6, duck = 0.6, kopf = 1, moos = null, panzer = null, tierkopf = null, fluegel: F = null, nagel = 1, riemen = 'leder:#2e1f14', schurz = true, bein: art = 'fuss' } = o;
  const k = H / 2.02, b = breit * k, P = (x, y, z) => [x * b, y * k, z * k], r = (u, v) => [u * b, v * k], Q = 0.196 * k * kopf, hy = (1.8 - 0.17 * duck) * k, hz = (0.1 + 0.25 * duck) * k, unten = o.unten || haut, zott = (f) => { if (!S.fern) S.lose(f); };
  const lb = hell ? { bauch: hell } : {};
  // Beine: jedes schwingt um seine Hüfte
  S.gr(0, 0, 0, { glied: { art: 'laeuft', um: [0, 0.94 * k, 0], hz: 0, weite: 0.4, tempo: 0 } }, () => { for (const e of JE) bein(S, e, b, k, art, haut, unten, nagel, o.hose); });
  if (o.hose) { S.l([P(0, 0.8, -0.02), P(0, 0.92, -0.01), P(0, 1.02, 0.0)], [r(0.27, 0.23), r(0.335, 0.265), r(0.325, 0.255)], o.hose); }
  // Rumpf: Becken, Bauch, Brustkorb, Buckel, Nacken
  S.l([P(0, 0.84, -0.03), P(0, 0.98, -0.01), P(0, 1.16, 0.02), P(0, 1.4, -0.01), P(0, 1.6, -0.05 + 0.02 * duck), P(0, 1.7 - 0.05 * duck, 0.03 + 0.08 * duck)], [r(0.23, 0.18), r(0.285 + 0.05 * bauch, 0.215 + 0.06 * bauch), r(0.31 + 0.05 * bauch, 0.225 + 0.09 * bauch), r(0.41, 0.265), r(0.35, 0.22), r(0.2, 0.18)], haut, lb);
  if (bauch > 0.2) S.k(...P(0, 1.08, 0.1 + 0.09 * bauch), [0.29 * b * (0.8 + 0.25 * bauch), 0.23 * k, 0.2 * k * (0.75 + 0.3 * bauch)], hell || haut);
  S.k(...P(0, 1.6, -0.17), [0.32 * b, 0.21 * k, 0.17 * k * (0.7 + 0.5 * buckel)], haut); S.k(...P(0, 1.34, -0.17), [0.27 * b, 0.26 * k, 0.14 * k], haut);
  for (const e of JE) { S.k(...P(e * 0.17, 1.45, 0.2), [0.19 * b, 0.135 * k, 0.1 * k], hell || haut); S.k(...P(e * 0.24, 1.66 - 0.03 * duck, -0.05), [0.21 * b, 0.115 * k, 0.15 * k], haut); S.k(...P(e * 0.33, 1.3, -0.07), [0.13 * b, 0.25 * k, 0.17 * k], haut); S.k(...P(e * 0.12, 0.92, -0.16), [0.15 * b, 0.15 * k, 0.12 * k], haut); }
  // Arme: Was etwas hält, winkelt an; der freie Arm hängt und schwingt gegen das Bein
  for (const e of JE) {
    const h = e > 0 ? hand : linke, vor = h && h !== 'haengt'; S.gr(0, 0, 0, { glied: { art: 'laeuft', um: [0, 1.54 * k, 0], gegen: 1, hz: 0, weite: h ? 0.1 : 0.36, tempo: 0 } }, () => {
      const M = P(e * 0.5, 1.52, -0.03); S.an(...M, () => {
        S.k(...P(e * 0.5, 1.53, -0.03), [0.17 * b, 0.17 * k, 0.175 * k], haut); const W = vor ? [P(e * 0.42, 1.55, -0.03), P(e * 0.56, 1.42, -0.05), P(e * 0.65, 1.12, -0.08), P(e * 0.67, 1.03, 0.14), P(e * 0.62, 0.98, 0.34)] : [P(e * 0.42, 1.56, -0.03), P(e * 0.57, 1.42, -0.05), P(e * 0.66, 1.12, -0.08), P(e * 0.7, 0.92, 0.03), P(e * 0.67, 0.7, 0.13)];
        S.l(W, [[0.14 * b, 0.15 * k], [0.15 * b, 0.16 * k], [0.106 * b, 0.118 * k], [0.126 * b, 0.134 * k], [0.074 * b, 0.08 * k]], haut); const G = W[4]; pranke(S, e, ...G, k * 1.12, o.handschuh || o.pfoten || haut, nagel, !!vor);
        if (!S.fern && riemen) S.lose(() => { S.l([[G[0], G[1] + (vor ? 0 : 0.1 * k), G[2] - (vor ? 0.1 : 0.04) * k], [G[0], G[1] + (vor ? 0.004 * k : 0.03 * k), G[2] - (vor ? 0.03 : 0.012) * k]], [[0.096 * b, 0.102 * k], [0.086 * b, 0.092 * k]], riemen); if (panzer) { S.k(...P(e * 0.54, 1.6, -0.03), [0.22 * b, 0.17 * k, 0.21 * k], panzer, { bis: 0.5, d: [0, 0, -e * 30] }); for (let i = 0; i < 3; i++) S.w(...P(e * (0.54 + 0.055 * i), 1.76 - 0.055 * i, -0.03), 0.026 * k, 0.002, 0.13 * k, 'eisen', { d: [0, 0, -e * (18 + 20 * i)] }); } });
        if (h && !['leer', 'haengt'].includes(h)) S.gr(G[0], G[1] + 0.01 * k, G[2] + 0.09 * k, { d: h === 'keule' ? [-14, 0, -e * 9] : [0, 0, 0] }, () => S.lose(() => (h === 'keule' ? keule(S, k * 1.12, o.eisern) : waffe(S, k * 1.05, h))));
      });
    });
  }
  // Schurz aus einem Fell mit Zotteln, Gurt, Überwurf
  if (schurz) { S.l([P(0, 1.0, 0.0), P(0, 0.9, 0.005), P(0, 0.77, 0.02), P(0, 0.66, 0.03)], [r(0.355 + 0.05 * bauch, 0.28 + 0.07 * bauch), r(0.4 + 0.03 * bauch, 0.31 + 0.05 * bauch), r(0.425, 0.32), r(0.385, 0.28)], fell); zott(() => { for (let i = 0; i < 17; i++) { const a = (i / 17) * 2 * PI + 0.1, l = 0.1 + 0.075 * ((i * 7) % 5) / 4, s = Math.sin(a), c = Math.cos(a); S.l([P(s * 0.385, 0.74, 0.02 + c * 0.285), P(s * 0.41, 0.66 - l * 0.4, 0.03 + c * 0.305), P(s * 0.4, 0.64 - l, 0.03 + c * 0.295)], [r(0.075, 0.035), r(0.062, 0.026), [0.006 * k, 0.006 * k]], fell); } const g = 0.402 + 0.05 * bauch, t = 0.322 + 0.075 * bauch; if (!riemen) return; S.l([P(0, 0.915, 0.0), P(0, 0.955, 0.0), P(0, 0.995, 0.002)], [r(g + 0.016, t + 0.012), r(g + 0.014, t + 0.012), r(g - 0.004, t - 0.004)], riemen); S.k(...P(0, 0.955, t + 0.022), [0.062 * k, 0.07 * k, 0.045 * k], 'knochen'); for (const e of JE) S.k(...P(0, 0.965, t + 0.058).map((v, i) => (i ? v : e * 0.024 * k)), 0.016 * k, 'farbe:#140c08'); S.k(...P(0, 0.915, t + 0.026), [0.04 * k, 0.034 * k, 0.035 * k], 'knochen'); }); }
  if (o.ueberwurf) { S.k(...P(0.33, 1.7 - 0.03 * duck, -0.06), [0.26 * b, 0.1 * k, 0.24 * k], fell, { d: [0, 0, -16] }); S.l([P(0.36, 1.68, 0.1), P(0.2, 1.52, 0.27), P(-0.02, 1.28, 0.31 + 0.04 * bauch), P(-0.22, 1.06, 0.25 + 0.05 * bauch)], [r(0.13, 0.05), r(0.12, 0.045), r(0.1, 0.04), r(0.07, 0.03)], fell); S.l([P(0.34, 1.66, -0.2), P(0.16, 1.46, -0.33), P(-0.06, 1.24, -0.31), P(-0.22, 1.05, -0.24)], [r(0.13, 0.05), r(0.12, 0.045), r(0.1, 0.04), r(0.07, 0.03)], fell); }
  // Bewuchs, Warzen
  if (moos) zott(() => { const auf = (a, h, f) => { const c = Math.cos(h), n = [Math.sin(a) * c, Math.sin(h), -Math.cos(a) * c]; return P(n[0] * 0.33 * f, 1.6 + n[1] * 0.225 * f, -0.17 + n[2] * 0.17 * (0.7 + 0.5 * buckel) * f); }; for (let i = 0; i < 16; i++) S.k(...auf(S.z(-1.5, 1.5), S.z(0.15, 1.35), 1.0), [S.z(0.05, 0.1) * b, S.z(0.028, 0.045) * k, S.z(0.05, 0.09) * k], moos, { wild: 0.22 }); for (let i = 0; i < 5; i++) { const q = auf(S.z(-1.1, 1.1), S.z(0.7, 1.3), 1.0), l = S.z(0.05, 0.09) * k; S.w(...q, 0.012 * k, 0.009 * k, l, 'farbe:#d8ccb0'); S.k(q[0], q[1] + l, q[2], [0.034 * k, 0.022 * k, 0.034 * k], 'farbe:#a8542a', { bis: 0.6 }); } });
  if (o.kleid) S.l([P(0, 0.98, 0.0), P(0, 1.16, 0.03), P(0, 1.4, 0.0), P(0, 1.58, -0.04), P(0, 1.68, 0.02)], [r(0.34 + 0.05 * bauch, 0.27 + 0.1 * bauch), r(0.36 + 0.05 * bauch, 0.28 + 0.13 * bauch), r(0.45, 0.31), r(0.4, 0.26), r(0.24, 0.2)], o.kleid);
  // Kopf
  const Y = (v) => hy + v * Q, Z = (v) => hz + v * Q, t = tierkopf && WESEN[tierkopf]?.o; S.anker = { kopf: [0, Y(0.84), Z(0), Q * 0.92], hand: [0.68 * b, 0.62 * k, 0.16 * k, 0.09 * k], linke: [-0.68 * b, 0.62 * k, 0.16 * k, 0.09 * k], ruecken: [0, 1.42 * k, -0.32 * k, 0.26 * b], maul: [0, Y(-0.45), Z(0.94), Q * 0.36] };
  if (t?.kopf?.length === 3) {
    const [gross, lang, dick, neig] = o.tiermass || [1.3, 1, 1], q = (Q * gross) / t.kopf[1], N = [0, hy + Q * 0.12, hz - Q * 0.55], R = vierbeiner(S, { ...t, fell: o.kopffell || haut, bauch: null, zwei: o.kopffell || t.zwei, muster: null, maehne: null, hals: [0.1, 60, Q * 1.05], kopf: t.kopf.map((v) => v * q), schnauze: [t.schnauze[0] * q * lang, t.schnauze[1] * q * dick, t.schnauze[2] * q * dick, neig ?? t.schnauze[3]], ohr: t.ohr && [t.ohr[0], t.ohr[1] * q], auge: t.auge && t.auge * q, horn: o.tierhorn || t.horn, blick: o.blick || t.blick, zahn: o.rachen ? 0 : t.zahn, nurKopf: N });
    S.l([P(0, 1.45, -0.08), [0, (1.45 * k + N[1]) / 2, (-0.08 * k + N[2]) / 2], N], [r(0.25, 0.2), r(0.21, 0.185), [Q * 0.95, Q * 0.95]], haut);
    if (o.nasenring) S.lose(() => S.o(0, R.Z[1] - t.schnauze[2] * q * dick * 0.6, R.Z[2] + t.schnauze[2] * q * dick * 0.5, Q * 0.2, Q * 0.035, 'gold', { d: [68, 0, 0] })); if (o.stirnlocke) S.hart(() => { for (let i = 0; i < 7; i++) { const u = (i - 3) / 3; S.l([[u * Q * 0.34, R.K1[1] + t.kopf[2] * q * 0.9, R.K1[2] - Q * 0.1], [u * Q * 0.46, R.K1[1] + t.kopf[2] * q * 1.02, R.K1[2] + Q * 0.22], [u * Q * 0.4, R.K1[1] + t.kopf[2] * q * (0.55 - 0.2 * (i % 2)), R.K1[2] + Q * 0.62]], [[Q * 0.16, Q * 0.1], [Q * 0.15, Q * 0.1], [Q * 0.02, Q * 0.02]], o.stirnlocke); } });
    if (o.rachen) rachen(S, R, t.kopf.map((v) => v * q), [t.schnauze[0] * q * lang, t.schnauze[1] * q * dick, t.schnauze[2] * q * dick], o.kopffell || haut); S.anker.kopf = [0, R.K1[1] + t.kopf[2] * q * 0.8, R.K1[2] - t.kopf[0] * q * 0.06, t.kopf[1] * q]; S.anker.maul = [0, R.Z[1] - t.schnauze[2] * q * 0.6, R.Z[2], t.schnauze[1] * q];
    if (o.halskrause) for (let i = 0; i < 13; i++) { const a = (i / 13) * 2 * PI, s = Math.sin(a), c = Math.cos(a); S.hart(() => S.l([[s * 0.13 * b, hy - Q * 0.5 + c * 0.12 * k, hz - Q * 1.1], [s * 0.26 * b, hy - Q * 0.8 + c * 0.2 * k, hz - Q * 1.0], [s * 0.34 * b, hy - Q * 1.5 + c * 0.2 * k, hz - Q * 1.2]], [[0.07 * b, 0.05 * k], [0.075 * b, 0.05 * k], [0.01 * b, 0.01 * k]], o.halskrause)); } } else schaedel(S, Q, Y, Z, { ...o, haut, nacken: [0, 1.47 * k, -0.07 * k, 0.235 * b, 0.19 * k], ohr: o.ohr ?? 0, hauer: o.hauer ?? 0, nase: o.nase ?? 1 });
  S.koerper = { k: H / 1.86, hk: k * 1.5, K: [0, hy, hz], R: [Q * 0.8, Q * 0.98, Q * 0.95], hut: 0.56, weit: 1.08, hutneig: -5, A: [Y(0.05), Z(0.86), Q * 0.3, Q * 0.25], N: [0, hy - Q * 0.98, hz - Q * 0.62, Math.max(Q * 1.0, 0.21 * b), Math.max(Q * 0.95, 0.18 * k), 14 + 26 * duck], V: [0, 1.48 * k, 0.31 * k, 0.4 * b], H: [0.62 * b, 0.99 * k, 0.43 * k], L: [-0.62 * b, 0.99 * k, 0.43 * k], Hh: 0.56 * k, Hz: 0.17 * k, B: [0, 1.04 * k, 0.6 * k], M: S.anker.maul, P: [0, Y(-0.2), Z(1.0 + 0.12 * (o.nase ?? 1))], Z: [0, 1.42 * k, -0.34 * k, 0.28 * b], haarfa: o.haarfa };
  if (o.umhang) S.h((u, v) => { const a = (v - 0.5) * (1.5 + 0.5 * u), R = (0.42 + 0.2 * u) * b; return [Math.sin(a) * R, (1.72 - 1.6 * u) * k, -Math.cos(a) * R * 0.86 + 0.03 * k - 0.05 * u * Math.sin(v * 16) * k]; }, o.umhang, { n: 9, m: 11, flatter: 0.5 });
  if (F) fluegel(S, { x: 0.12 * b, y: 1.5 * k, z: -0.28 * k, ...F }); return { hy, HK: Q, k, hz };
}

/** Eine Maßzeile wie M2, nur für Hünen */
export function H2(de, en, g, w, lebt, o, dazu) {
  return { de, en, g, w, h: 0.8 * (o.H / 1.8), lebt, leut: 1, o, haut: { ziel: o.ziel || 15000, falten: 0.016 * (o.H / 2) * (o.furchen ?? 1), weich: 0.62, ...(o.kurz ? { kurz: 1 } : {}) }, f: (S, G) => { const F = G.m?.fluegel && !o.fluegel ? (WESEN[G.m.fluegel]?.o?.fluegel ? { ...WESEN[G.m.fluegel].o.fluegel, b: 1.5 * (o.H / 2), t: 1.2 * (o.H / 2) } : { b: 1.2 * (o.H / 2), t: 0.9 * (o.H / 2), art: 'feder', s: 'feder:#f0ece2' }) : o.fluegel; const r = huene(S, { ...o, fluegel: F, ...(WESEN[G.m?.kopf]?.tier === 4 ? { tierkopf: G.m.kopf } : {}), ...(G.m?.horn && !o.horn ? { horn: 1 } : {}) }); dazu?.(S, r); } };
}
