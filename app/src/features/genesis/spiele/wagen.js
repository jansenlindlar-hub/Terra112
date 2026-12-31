// Die Gefährte, ihre Fahrer und alles, was an der Strecke steht – als Formeln, gebaut mit form.js.
//
// Fünf Bauarten, keine hat Räder: ein schwebendes Schneckenhaus, eine Samenkapsel mit Ahornflügeln, ein Muschelschlitten, ein
// Pilzhut und eine Glockenqualle. Maße in Metern, der Boden liegt bei y = 0, vorn ist +z, links +x. Jedes Gefährt belegt drei Teile:
// Rumpf, Beweger (Flügel, Perle, Glocke; eigener Drehpunkt) und Fahrer. Wohin ein Teil gehört, sagt rennbild.js in jedem Bild.
//
// Bewohner sind im Original stehende Figuren (evolve/domains/mensch.js). Hier werden sie hingesetzt: Was unter der Hüfte liegt,
// verschwindet im Gefährt, der Umhang legt sich in den Fahrtwind.

import { oklch } from '../../../evolve/color.js';
import { TAU, glatt, klemm, misch } from './bahn.js';

export const ton = (l, c, h, g = 0) => { const o = [0, 0, 0, g]; oklch(l, c, h - Math.floor(h), o); return o; };
const mix4 = (a, b, t) => [misch(a[0], b[0], t), misch(a[1], b[1], t), misch(a[2], b[2], t), misch(a[3] || 0, b[3] || 0, t)], gluh = (c, g) => [c[0], c[1], c[2], g], sin = Math.sin, cos = Math.cos, PI = Math.PI;
/** Farbsatz eines Gefährts aus einem Farbton (0…1): Haut, Zweitfarbe, Dunkel, Licht */
export const farbsatz = (h) => ({ h, haut: ton(0.58, 0.16, h), hell: ton(0.84, 0.09, h + 0.05), dunkel: ton(0.3, 0.07, h + 0.03), licht: ton(0.84, 0.17, h + 0.11, 1), creme: ton(0.9, 0.035, h + 0.12), band: ton(0.66, 0.14, h + 0.42) });

/** Wo man sitzt und wo die Arme der Krake Halt finden (Abstand und Höhe des Rands), dazu Drehpunkt des Bewegers */
export const SITZ = {
  schnecke: { y: 0.5, z: 0.32, rand: 0.4, hoch: 0.1, dreh: [0, 1.02, -0.62] },
  same: { y: 0.34, z: 0.1, rand: 0.52, hoch: 0.3, dreh: [0, 0.86, -1.2] },
  muschel: { y: 0.36, z: 0.18, rand: 0.6, hoch: 0.22, dreh: [0, 0.62, -0.92] },
  pilz: { y: 0.5, z: 0.05, rand: 0.5, hoch: 0.34, dreh: [0, 0.3, 0] },
  qualle: { y: 0.34, z: 0.12, rand: 0.46, hoch: 0.26, dreh: [0, 1.72, -0.08] },
};

/** Eine Schale wie ein Boot: außen, Rand und innen in einem Zug. breit, tief, rand: Verläufe über die Länge (0 hinten … 1 vorn) */
function boot(F, z0, z1, breit, tief, rand, dick, farbe, nu = 15, nv = 20) {
  F.flaeche(nu, nv, (u, v) => { const innen = v > 0.56, a = innen ? 1 - (v - 0.56) / 0.44 : v / 0.56, w = (a - 0.5) * PI, b = Math.max(0.012, breit(u) - (innen ? dick : 0)), t = Math.max(0.01, tief(u) - (innen ? dick * 1.3 : 0)); return [sin(w) * b * (1 + 0.12 * cos(w) * cos(w)), rand(u) - cos(w) ** 0.8 * t, misch(z0, z1, u) * (innen ? 0.955 : 1)]; }, (u, v) => farbe(u, v > 0.56 ? 1 - (v - 0.56) / 0.44 : v / 0.56, v > 0.56), { ring: true });
}

const BAU = {
  schnecke(F, c) {
    // Fuß: kriecht nicht, schwebt; vorn hebt sich der Kopf mit zwei Fühlern
    const Q = []; for (let i = 0; i <= 13; i++) { const t = i / 13; Q.push([0, 0.34 + 0.05 * sin(t * PI) + 0.5 * glatt(0.72, 1, t) ** 1.5, -1.28 + 2.5 * t + 0.1 * glatt(0.5, 0.9, t) - 0.12 * glatt(0.9, 1, t)]); } F.rohr(Q, (t) => 0.05 + 0.3 * Math.min(1, t * 4.2) ** 0.7 * (1 - 0.36 * glatt(0.62, 1, t)) - 0.07 * glatt(0.93, 1, t), 12, (t, a) => mix4(c.haut, c.creme, 0.75 * glatt(0.32, 0.5, Math.abs(a - 0.5) < 0.25 ? 0.5 : 0.2) + 0.12 * sin(t * 60)), { quer: [1.55, 0.62], zu: true });
    for (const s of [-1, 1]) { F.rohr([[s * 0.1, 0.92, 1.18], [s * 0.17, 1.12, 1.26], [s * 0.25, 1.32, 1.4]], (t) => 0.05 - 0.018 * t, 6, () => c.haut); F.kugel(s * 0.26, 1.36, 1.43, 0.085, 0.085, 0.085, 5, 8, () => c.licht);
      F.flaeche(26, 3, (u, v) => { const w = 0.5 * Math.min(1, u * 5) ** 0.6 * (1 - 0.4 * glatt(0.7, 1, u)); return [s * (w - 0.06 + v * 0.23), 0.33 - 0.12 * v + 0.045 * v * sin(u * 44 + s), -1.22 + 2.3 * u]; }, (u, v) => mix4(c.haut, c.licht, glatt(0.55, 1, v))); }
    // Haus: eine Spirale, die enger wird, mit Bändern und Zuwachsstreifen
    const W = 2.55 * TAU, S = []; for (let i = 0; i <= 44; i++) { const q = i / 44, w = q * W, k = Math.exp(-0.205 * w), a = -1.05 - w; S.push([0.05 * sin(w), 1.02 + 0.44 * k * sin(a), -0.6 + 0.44 * k * cos(a)]); } F.rohr(S, (t) => 0.036 + 0.315 * Math.exp(-0.205 * t * W), 16, (t, a) => { const b = 0.5 + 0.5 * cos(a * TAU * 2), z = 0.5 + 0.5 * sin(t * t * 90 + t * 60); return mix4(mix4(c.creme, c.band, glatt(0.3, 0.8, b)), c.dunkel, 0.55 * glatt(0.7, 1, z) * glatt(0.1, 0.9, b) + 0.12 * z); }, { quer: [1.24, 1], zu: true });
    F.rohr(S.slice(2, 24).map(([x, y, z], i) => { const w = ((i + 2) / 44) * W, k = Math.exp(-0.205 * w), a = -1.05 - w; return [x, y + 0.325 * k * sin(a), z + 0.325 * k * cos(a)]; }), (t) => 0.034 * (1 - 0.6 * t), 5, () => c.licht);
  },
  same(F, c, B) {
    boot(F, -1.18, 1.32, (u) => 0.6 * sin(PI * klemm(u * 0.94 + 0.03, 0, 1)) ** 0.62, (u) => 0.46 * sin(PI * klemm(u, 0.02, 0.98)) ** 0.5, (u) => 0.62 + 0.42 * Math.abs(2 * u - 0.92) ** 3.4, 0.07, (u, a, innen) => innen ? mix4(c.dunkel, c.licht, 0.12) : mix4(mix4(c.haut, c.hell, glatt(0.2, 0.5, Math.abs(a - 0.5))), c.dunkel, 0.55 * glatt(0.86, 1, sin(a * 40)) + 0.25 * glatt(0.9, 1, sin(u * 50))));
    for (const s of [-1, 1]) F.flaeche(5, 8, (u, v) => { const w = 0.42 * sin(PI * klemm(v * 0.93 + 0.05, 0, 1)) ** 0.7; return [s * (0.5 + 0.5 * u * w + 0.12 * v), 0.6 + 0.12 * u - 0.16 * u * u + 0.25 * v * v, 0.2 - 1.35 * v + 0.1 * u]; }, (u, v) => mix4(c.hell, c.licht, glatt(0.6, 1, u) * 0.8), { w: (u, v) => 0.25 * v });
    { const Q = []; for (let i = 0; i <= 12; i++) { const t = i / 12, a = -0.4 + 5.2 * t, r = 0.3 * (1 - 0.72 * t); Q.push([0, 1.12 + 0.3 * glatt(0, 0.4, t) + r * sin(a) * 0.9, 1.34 + 0.05 * t + r * cos(a) - 0.18]); } F.rohr(Q, (t) => 0.05 * (1 - 0.6 * t), 6, (t) => mix4(c.haut, c.licht, glatt(0.55, 1, t))); }
    // Ahornflügel hinten: zwei Blätter um eine Nuss
    F.teil = B; F.kugel(0, 0, 0, 0.15, 0.15, 0.2, 5, 8, () => c.dunkel); for (const s of [0, 1]) F.flaeche(9, 4, (u, v) => { const l = 0.12 + 0.92 * u, b = (0.05 + 0.27 * sin(PI * klemm(u * 0.86 + 0.1, 0, 1)) ** 0.8) * (v - 0.22), a = s * PI + 0.35 * u * u, dz = 0.14 * (v - 0.4) * (1 - 0.4 * u); return [cos(a) * l - sin(a) * b, sin(a) * l + cos(a) * b, -0.05 + dz]; }, (u, v) => mix4(mix4(c.creme, c.haut, 0.55 * glatt(0.85, 1, sin(v * 9 + u * 26))), c.licht, glatt(0.82, 1, u) * 0.7));
  },
  muschel(F, c, B) {
    const R = 11, rippe = (a) => cos(a * R * TAU * 0.5);
    boot(F, -1.05, 1.28, (u) => 0.74 * sin(PI * klemm(u * 0.8 + 0.16, 0, 1)) ** 0.75, (u) => 0.36 * sin(PI * klemm(u * 0.9 + 0.06, 0, 1)) ** 0.7, (u) => 0.56 + 0.2 * glatt(0.7, 1, u), 0.06, (u, a, innen) => innen ? mix4(c.creme, c.hell, 0.4 + 0.3 * sin(u * 16)) : mix4(c.haut, c.creme, 0.35 + 0.35 * sin(a * R * TAU)), 15, 24);
    // Rücken: der aufgeklappte Fächer
    for (const s of [0, 1]) F.flaeche(9, 33, (u, v) => { const a = (v - 0.5) * 2.36, r = 0.1 + 0.98 * u * (1 + 0.035 * cos((v - 0.5) * R * TAU)), t = 0.03 * rippe(v * 2) * u + s * 0.035; return [sin(a) * r, 0.44 + cos(a) * r * 0.9, -0.98 - 0.5 * u * u * 0.62 - cos(a) * r * 0.2 + t]; }, (u, v) => { const g = mix4(mix4(c.haut, c.hell, 0.5 + 0.5 * rippe(v * 2)), c.dunkel, 0.35 * glatt(0.6, 1, sin(u * 26))); return mix4(g, c.licht, glatt(0.9, 1, u) * 0.85); });
    for (const s of [-1, 1]) F.rohr([[s * 0.56, 0.3, -1.05], [s * 0.66, 0.2, -0.7], [s * 0.7, 0.18, 0], [s * 0.68, 0.2, 0.7], [s * 0.6, 0.32, 1.18], [s * 0.5, 0.55, 1.42], [s * 0.4, 0.74, 1.34], [s * 0.38, 0.72, 1.2]], (t) => 0.062 - 0.03 * t, 7, (t) => mix4(c.creme, c.licht, 0.25 + 0.7 * glatt(0.8, 1, t)));
    F.teil = B; F.kugel(0, 0, 0, 0.21, 0.21, 0.21, 8, 12, (u) => gluh(mix4(c.creme, c.licht, 0.4), 0.75)); F.rohr([[-0.3, 0, 0], [0, 0.03, 0.02], [0.3, 0, 0]], 0.03, 5, () => c.dunkel);
  },
  pilz(F, c, B) {
    const hut = (a) => 1 + 0.035 * sin(a * 5 * TAU + 1), P = [[0.4, 0.5], [0.43, 0.7], [0.5, 0.86], [0.64, 0.9], [0.8, 0.83], [0.93, 0.68], [1, 0.5], [0.99, 0.4], [0.9, 0.36], [0.66, 0.37], [0.36, 0.33], [0.3, 0.2], [0.16, 0.17]], n = P.length - 1;
    F.flaeche(n, 28, (u, v) => { const [r, y] = P[Math.round(u * n)], a = v * TAU, q = r > 0.7 ? hut(v) : 1; return [cos(a) * r * q * 0.88, y, sin(a) * r * q * 1.14]; }, (u, v) => { const i = Math.round(u * n); return i < 2 ? c.creme : i < 7 ? mix4(c.haut, c.dunkel, 0.16 * i * 0.5) : i < 10 ? mix4(c.creme, c.licht, 0.35 + 0.4 * (Math.round(v * 28) % 2)) : mix4(c.creme, c.licht, 0.15); }, { ring: true });
    F.dreh([[0.01, 0.47], [0.38, 0.47], [0.41, 0.52]], 14, () => c.dunkel, { sx: 0.88, sz: 1.14 });
    for (let i = 0; i < 13; i++) { const a = i * 2.399 + 0.6, r = 0.6 + 0.33 * ((i * 0.618) % 1), y = r < 0.7 ? 0.9 : r < 0.85 ? 0.81 : 0.66; F.kugel(cos(a) * r * 0.88, y, sin(a) * r * 1.14, 0.075 + 0.05 * ((i * 0.37) % 1), 0.045, 0.075 + 0.05 * ((i * 0.37) % 1), 4, 8, () => c.creme); }
    const klein = (x, y, z, k, w, d) => F.bei(x, y, z, w, k, () => { F.rohr([[0, 0, 0], [0, 0.18, -0.1 * d], [0, 0.42, -0.3 * d]], (t) => 0.085 - 0.03 * t, 6, () => c.creme); F.dreh([[0.02, 0.2], [0.13, 0.16], [0.2, 0.05], [0.19, 0], [0.05, 0.02]], 9, (u) => (u > 0.6 ? c.licht : mix4(c.haut, c.dunkel, 0.2)), { y: 0.38, z: -0.31 * d }); });
    klein(0.36, 0.62, -0.86, 1.05, 0.35, 1); klein(-0.36, 0.62, -0.86, 1.05, -0.35, 1); klein(0, 0.72, -0.84, 1.3, 0, 1); for (const s of [-1, 1]) { F.rohr([[s * 0.4, 0.68, 0.92], [s * 0.45, 0.86, 1.1]], 0.045, 6, () => c.creme); F.kugel(s * 0.46, 0.92, 1.13, 0.1, 0.09, 0.1, 5, 8, () => c.licht); }
    F.teil = B; F.dreh([[0.3, 0.02], [0.44, 0], [0.62, 0.025], [0.78, 0.055]], 40, (u, v) => gluh(mix4(c.licht, c.dunkel, 0.75 * (Math.round(v * 40) % 2)), Math.round(v * 40) % 2 ? 0 : 0.9), { sx: 0.88, sz: 1.14 });
  },
  qualle(F, c, B) {
    boot(F, -0.86, 1.08, (u) => 0.52 * sin(PI * klemm(u * 0.9 + 0.06, 0, 1)) ** 0.6, (u) => 0.4 * sin(PI * klemm(u * 0.92 + 0.05, 0, 1)) ** 0.6, (u) => 0.6 + 0.24 * Math.abs(2 * u - 1) ** 3, 0.06, (u, a, innen) => innen ? c.dunkel : mix4(c.haut, c.licht, 0.3 + 0.3 * sin(u * 21) * sin(a * 25)));
    for (const [x, z] of [[0.46, 0.5], [-0.46, 0.5], [0.44, -0.6], [-0.44, -0.6]]) F.rohr([[x * 0.95, 0.6, z], [x * 1.25, 0.95, z * 1.12], [x * 1.3, 1.35, z * 1.05], [x * 1.12, 1.72, z * 0.85]], (t) => 0.05 - 0.016 * t + 0.012 * sin(t * 22), 6, (t) => mix4(c.hell, c.licht, t * 0.6));
    for (const [x, z] of [[0.3, 1.0], [-0.3, 1.0]]) F.kugel(x, 0.66, z, 0.09, 0.09, 0.09, 5, 8, () => c.licht);
    F.teil = B; F.weich = 2; F.dreh([[0.02, 0.54], [0.3, 0.5], [0.58, 0.39], [0.8, 0.2], [0.93, -0.02], [0.96, -0.16], [0.86, -0.12], [0.7, 0.1], [0.4, 0.3], [0.02, 0.38]], 24, (u, v) => { const r = 0.5 + 0.5 * cos(v * 8 * TAU); return mix4(mix4(c.hell, c.haut, r * 0.6), c.licht, glatt(0.45, 0.6, u) * 0.7 + 0.18); }, { sz: 1.08 });
    F.weich = 0; for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + 0.24, hinten = 0.5 - 0.5 * sin(a), l = 0.35 + 1.5 * hinten ** 1.4, x = cos(a) * 0.93, z = sin(a) * 1, Q = []; for (let k = 0; k <= 6; k++) { const t = k / 6; Q.push([x * (1 - 0.25 * t * hinten), -0.12 - (0.3 + 0.12 * (i % 3)) * t * (1.2 - 0.5 * hinten), z - l * t ** 1.2]); } F.rohr(Q, (t) => 0.03 - 0.018 * t, 4, (t) => mix4(c.hell, c.licht, t), { w: (t) => 0.9 * t }); }
  },
};
/** Baut ein Gefährt in die Form: Rumpf in Teil a, Beweger in Teil a + 1 (um seinen Drehpunkt) */
export function baue(F, art, c, a) { F.teil = a; F.weich = 0; BAU[art](F, c, a + 1); F.weich = 0; }

/**
 * Setzt einen Bewohner hinein. a: Art der Darstellung (mesh, height). Der Ursprung des Teils ist die Sitzfläche
 * @returns {number} Höhe des Kopfes über dem Sitz
 */
export function setze(F, a, teil) {
  const M = a.mesh, H = a.height, soll = 0.88 + 0.2 * klemm((H - 1.34) / 0.75, 0, 1), s = soll / (0.57 * H), hueft = 0.43 * H * s, sch = 0.78 * H * s, C = M.color; let hell = 0; for (let i = 0; i < C.length; i += 3) hell += (0.2126 * C[i] + 0.7152 * C[i + 1] + 0.0722 * C[i + 2]) / 255; hell /= C.length / 3; const g = klemm(0.2 / Math.max(hell, 0.01), 1, 3.4);
  F.teil = teil; F.nimm(M, (x, y, z) => { x *= s; y *= s; z *= s; const r = Math.hypot(x, z); if (z < -0.085 * H * s && y < sch) { const t = sch - y; return [x * (1 + 0.1 * t), sch - hueft - t * 0.42, z - t * 0.62, klemm(t * 0.8, 0, 0.95)]; } if (y < hueft) { const k = r > 0.24 ? 0.24 / r : 1; return [x * k, (y - hueft) * 0.14, z * k + 0.05, 0]; } return [x, y - hueft, z + 0.1 * (y - hueft) * (y - hueft), 0]; }, (r, q, b) => { const m = Math.min(g, 0.95 / Math.max(r, q, b, 0.01)); return [r * m, q * m, b * m, 0]; });
  return H * s - hueft;
}

/** Eine geschlossene Knospe, etwa einen Meter hoch: Darin steckt ein Extra */
export function knospe(F, teil, c, d) { F.teil = teil; const P = [[0.03, -0.42], [0.2, -0.34], [0.34, -0.12], [0.36, 0.08], [0.25, 0.3], [0.1, 0.46], [0.02, 0.56]], n = P.length - 1; F.flaeche(n, 10, (u, v) => { const [r, y] = P[Math.round(u * n)], a = v * TAU + u * 1.1, q = r * (1 + 0.16 * cos(v * 5 * TAU)); return [cos(a) * q, y, sin(a) * q]; }, (u, v) => mix4(mix4(d, c, glatt(0.1, 0.5, u)), gluh(c, 1), 0.3 + 0.6 * glatt(0.35, 1, 0.5 + 0.5 * cos(v * 5 * TAU + PI))), { ring: true }); for (let i = 0; i < 3; i++) { const a = i * 2.09; F.flaeche(3, 1, (u, v) => [cos(a + (v - 0.5) * 0.9 * (1 - u)) * (0.12 + 0.4 * u), -0.38 - 0.02 * u + 0.22 * u * u, sin(a + (v - 0.5) * 0.9 * (1 - u)) * (0.12 + 0.4 * u)], () => d); } }

/** Lampenpflanze am Rand: ein Halm, der sich zur Bahn neigt. s: Seite, zu der er sich neigt */
export function halm(F, x, y, z, dreh, k, c, d) { F.bei(x, y, z, dreh, k, () => { F.rohr([[0, -0.6, 0], [0.02, 0.5, 0], [0.12, 1.15, 0], [0.34, 1.5, 0], [0.52, 1.44, 0]], (t) => 0.06 - 0.036 * t, 4, () => d); F.kugel(0.56, 1.3, 0, 0.13, 0.17, 0.13, 3, 6, (u) => gluh(c, 0.4 + 0.6 * u)); }); }
/** Wegweiser vor engen Kurven: ein Blatt, das in die Kurve zeigt */
export function blatt(F, x, y, z, dreh, k, c, d) { F.bei(x, y, z, dreh, k, () => { F.rohr([[0, -0.5, 0], [0, 0.75, 0]], 0.05, 4, () => d); F.flaeche(6, 2, (u, v) => { const w = 0.44 * sin(PI * klemm(u * 0.88 + 0.1, 0, 1)) ** 0.8 * (1 - 0.35 * u); return [-0.4 + 1.25 * u, 1.05 + (v - 0.5) * 2 * w, 0.14 * Math.abs(v - 0.5) * 2 - 0.05]; }, (u, v) => gluh(mix4(c, d, 0.5 * (1 - 2 * Math.abs(v - 0.5))), 0.25 + 0.6 * glatt(0.4, 1, u))); }); }

/** Das Tor am Start: zwei Ranken, die sich über der Bahn treffen. Die drei Laternen sind eigene Teile (l, l + 1, l + 2) */
export function tor(F, halb, c, d, l) {
  const alt = F.teil; for (const s of [-1, 1]) { const Q = []; for (let i = 0; i <= 18; i++) { const t = i / 18, w = t * PI * 0.5; Q.push([s * (halb * cos(w) ** 0.8 + 0.12 * sin(t * 15)), -0.8 + 6.1 * sin(w) ** 0.9, 0.22 * sin(t * 11 + s)]); } F.rohr(Q, (t) => 0.42 - 0.3 * t + 0.03 * sin(t * 40), 9, (t, a) => mix4(d, c, 0.12 + 0.18 * (0.5 + 0.5 * sin(a * TAU + t * 34)) + 0.25 * glatt(0.75, 1, t)));
    const Q2 = Q.map(([x, y, z], i) => { const a = i * 1.05, r = 0.44 - 0.3 * (i / 18); return [x + cos(a) * r * 0.9, y + sin(a) * r * 0.4, z + sin(a) * r]; }); F.rohr(Q2, (t) => 0.075 - 0.045 * t, 5, (t) => mix4(c, gluh(c, 1), 0.4 + 0.6 * t)); for (let i = 3; i < 17; i += 2) { const [x, y, z] = Q[i], a = i * 2.1; F.bei(x, y, z, a, 0.9 - i * 0.03, () => F.flaeche(4, 2, (u, v) => [0.2 + 0.75 * u, 0.1 + 0.4 * u - 0.35 * u * u, (v - 0.5) * 0.5 * sin(PI * klemm(u * 0.9 + 0.08, 0, 1))], (u) => mix4(d, c, 0.3 + 0.6 * u))); } }
  F.rohr([[-1.7, 5.25, 0], [-0.9, 4.95, 0.05], [0, 4.86, 0], [0.9, 4.95, -0.05], [1.7, 5.25, 0]], 0.07, 6, () => mix4(d, c, 0.4)); for (let i = 0; i < 3; i++) { F.teil = l + i; F.bei((1 - i) * 1.15, 4.3, 0, 0, 1, () => { F.kugel(0, 0, 0, 0.36, 0.42, 0.36, 7, 12, () => [0.3, 0.28, 0.27, 1]); F.dreh([[0.02, 0.62], [0.12, 0.5], [0.3, 0.36], [0.33, 0.24]], 8, () => d); }); } F.teil = alt;
}

/** Treppchen: drei Baumstümpfe mit Pilzen daran */
export function treppchen(F, teil, c, d) { F.teil = teil; [[0, 1.25, 0.95], [-2.1, 0.85, 0.85], [2.1, 0.55, 0.85]].forEach(([x, h, r], k) => { const g = ton(0.42, 0.05, 0.16), hell = ton(0.72, 0.07, 0.2); F.dreh([[r * 1.35, -0.4], [r * 1.1, 0.12], [r, h * 0.6], [r * 1.02, h - 0.04], [r * 0.96, h]], 16, (u, v) => mix4(g, d, 0.25 + 0.25 * sin(v * 60 + u * 3)), { x }); F.dreh([[r * 0.96, h], [r * 0.7, h + 0.015], [r * 0.4, h + 0.02], [0.02, h + 0.02]], 16, (u) => mix4(hell, g, 0.35 + 0.35 * sin(u * 17)), { x }); for (let i = 0; i < 5 - k; i++) { const a = -0.9 + i * 0.5 + k; F.bei(x + sin(a) * r * 0.98, h * (0.35 + 0.1 * (i % 3)), cos(a) * r * 0.98, 0, 1, () => F.dreh([[0.02, 0.12], [0.14, 0.08], [0.19, 0], [0.05, -0.02]], 8, () => gluh(c, 0.6))); } }); }

/** Ein kleines Bild eines Gefährts für die Startkarte: Netz mit beiden Seiten, wie evolve/raster.js es braucht */
export function bildnetz(Form, art, c, wer = null) { const F = new Form(); F.lage = null; baue(F, art, c, 0); if (wer) setze(F, wer, 2); const s = SITZ[art], G = F.fertig(), C = new Float32Array((G.position.length)), n = G.position.length / 3, X = [...G.index]; for (let i = 0; i < n; i++) { const t = G.teil[i * 2], o = t === 1 ? s.dreh : t === 2 ? [0, s.y, s.z] : [0, 0, 0]; for (let e = 0; e < 3; e++) { G.position[i * 3 + e] += o[e]; C[i * 3 + e] = Math.min(1, G.farbe[i * 4 + e] * (1 + 0.7 * G.farbe[i * 4 + 3])); } } const m = X.length; for (let i = 0; i < m; i += 3) X.push(X[i], X[i + 2], X[i + 1]); return { position: G.position, normal: G.normal, color: C, index: X }; }
