// Aus einem Plan (raetsel.js) wird ein begehbarer Ort: Böden, Mauern, Rahmen für Tore. Was sich bewegt, stellt hof.js hinein.
// Entwurf für den Werkzeugkasten der Bauhütte. g.hof = { b, h, f: Felder als Ziffern, stil, tor: [Felder mit Rahmen] }. Ein Feld ist 2,2 m breit; Boden auf 0.
import { FL } from '../../features/genesis/bauhuette/werkzeug.js';

export const FELD = 2.2, MAUER = 1.86;
/** Vor dem Eingang liegt ein Vorplatz (Zeilen −1, −2, −3): Dort stehen Rückweg, Kasten und Tafel, nie im Weg der Läufer */
export const VORPLATZ = 3;
export const punktVon = (H, i, j) => [(i - (H.b - 1) / 2) * FELD, (j - (H.h - 1) / 2) * FELD];
/** Mitte eines Feldes im eigenen Maß des Bauwerks */
export const mitteVon = (H, c) => [((c % H.b) - (H.b - 1) / 2) * FELD, (Math.floor(c / H.b) - (H.h - 1) / 2) * FELD];
const STIL = {
  /** Ebene 1: Werkhof aus hellem Kalk auf Pfeilern im offenen Meer */
  hof: { boden: [0.72, 0.66, 0.56], bl: FL.marmor, wand: [0.7, 0.66, 0.58], wl: FL.putz, kappe: [0.56, 0.5, 0.42], kl: FL.kalk, rahmen: [0.36, 0.27, 0.2], rl: FL.holz },
  /** Ebene 2: Messkammer. Alles weiß, damit nur die Form zählt */
  kammer: { boden: [0.8, 0.82, 0.84], bl: FL.marmor, wand: [0.9, 0.92, 0.94], wl: FL.marmor, kappe: [0.72, 0.76, 0.8], kl: FL.marmor, rahmen: [0.5, 0.56, 0.62], rl: FL.metall },
  /** Ebene 3: Miniatur der Grundregeln, dunkler Schiefer */
  grund: { boden: [0.2, 0.22, 0.26], bl: FL.kalk, wand: [0.13, 0.15, 0.19], wl: FL.kalk, kappe: [0.5, 0.42, 0.26], kl: FL.metall, rahmen: [0.5, 0.42, 0.26], rl: FL.metall },
  /** An der Küste: der Fährsteg */
  steg: { boden: [0.5, 0.39, 0.27], bl: FL.dielen, wand: [0.42, 0.32, 0.22], wl: FL.bretter, kappe: [0.34, 0.26, 0.18], kl: FL.holz, rahmen: [0.3, 0.23, 0.17], rl: FL.holz },
};
/** Größte Rechtecke gleicher Felder, gierig von oben links */
function rechtecke(b, h, ist) { const war = new Uint8Array(b * h), L = []; for (let j = 0; j < h; j++) for (let i = 0; i < b; i++) { if (war[j * b + i] || !ist(i, j)) continue; let w = 1, t = 1; while (i + w < b && !war[j * b + i + w] && ist(i + w, j)) w++; for (;;) { if (j + t >= h) break; let gut = true; for (let q = 0; q < w; q++) if (war[(j + t) * b + i + q] || !ist(i + q, j + t)) { gut = false; break; } if (!gut) break; t++; } for (let y = 0; y < t; y++) for (let x = 0; x < w; x++) war[(j + y) * b + i + x] = 1; L.push([i, j, w, t]); } return L; }

export function hof(C) {
  const { K, g, r } = C, H = g.hof || { b: 5, h: 5, f: '1111110001100011000111111', stil: 'hof' }, S = STIL[H.stil] || STIL.hof, { b, h } = H, vor = H.vor || 0, F = (i, j) => (i < 0 || i >= b || j >= h || j < -vor ? 9 : j < 0 || (j === 0 && i === H.ein) ? 0 : H.f.charCodeAt(j * b + i) - 48), X = (i) => (i - (b - 1) / 2) * FELD, Z = (j) => (j - (h - 1) / 2) * FELD, m = FELD / 2, tief = H.tief ?? 5.6, steg = H.stil === 'steg'; K.verfall = 0; if (steg) K.luft = tief; K.zier = { f: S.kappe, l: S.kl };
  K.abschnitt(0);
  // Boden: je Feld eine Platte, am Steg Bohlen quer
  for (let j = -vor; j < h; j++) for (let i = 0; i < b; i++) { const f = F(i, j); if (f === 2 || f === 9 || (f === 1 && !steg)) continue; if (steg) { const n = 4; for (let k = 0; k < n; k++) K.stein(X(i), -0.05, Z(j) - m + ((k + 0.5) * FELD) / n, m + 0.004, 0.05, FELD / n / 2 - 0.012, K.ton(S.boden, 0.14), S.bl, { unten: true }); } else { const l = 0.13 + 0.004 * ((i * 7 + j * 3) % 3); K.stein(X(i), -l, Z(j), m - 0.011, l, m - 0.011, K.ton(S.boden, 0.07), S.bl, { unten: true }); } }
  // Unterbau: Balkenrost und Pfeiler bis unter den Wasserspiegel
  for (const [i, j0, w, t] of rechtecke(b, h + vor, (x, z) => F(x, z - vor) !== 2)) { const j = j0 - vor, x0 = X(i) - m, x1 = X(i + w - 1) + m, z0 = Z(j) - m, z1 = Z(j + t - 1) + m; if (steg) { for (let x = x0 + 0.3; x <= x1; x += Math.max(1.6, (x1 - x0 - 0.6) / Math.max(1, Math.round((x1 - x0) / 3.2)))) K.balken([x, -0.2, z0], [x, -0.2, z1], 0.16, 0.2, K.ton(S.rahmen, 0.08), S.rl, {}); } else K.stein((x0 + x1) / 2, -0.52, (z0 + z1) / 2, (x1 - x0) / 2 - 0.09, 0.28, (z1 - z0) / 2 - 0.09, K.ton(S.kappe, 0.05), S.kl, { unten: true }); const nx = Math.max(1, Math.round((x1 - x0) / 7)), nz = Math.max(1, Math.round((z1 - z0) / 7)); for (let a = 0; a <= nx; a++) for (let c = 0; c <= nz; c++) { if (!(a === 0 || a === nx || c === 0 || c === nz)) continue; const x = x0 + 0.35 + ((x1 - x0 - 0.7) * a) / nx, z = z0 + 0.35 + ((z1 - z0 - 0.7) * c) / nz; K.prisma(x, -0.3 - tief / 2, z, steg ? 0.13 : 0.3, steg ? 0.11 : 0.26, tief / 2, steg ? 7 : 10, K.ton(steg ? S.rahmen : S.kappe, 0.08), S.rl, {}); } }
  if (vor) { const x0 = X(0) - m, x1 = X(b - 1) + m, z0 = Z(-vor) - m, z1 = Z(0) - m; for (const [u, v, hu, hv] of [[(x0 + x1) / 2, z0 + 0.14, (x1 - x0) / 2, 0.14], [x0 + 0.14, (z0 + z1) / 2, 0.14, (z1 - z0) / 2], [x1 - 0.14, (z0 + z1) / 2, 0.14, (z1 - z0) / 2]]) { K.stein(u, 0.3, v, hu, 0.34, hv, K.ton(S.wand, 0.05), S.wl, { unten: true }); K.stein(u, 0.68, v, hu + 0.03, 0.045, hv + 0.03, K.ton(S.kappe, 0.05), S.kl, { unten: true }); } }
  // Mauern: große Blöcke mit Deckplatte. Einzelne Blöcke im Raum sind Pflanztröge, in der Messkammer glatte Säulen, am Steg Kistenstapel
  K.abschnitt(1);
  for (const [i, j, w, t] of rechtecke(b, h, (x, z) => F(x, z) === 1)) {
    const cx = (X(i) + X(i + w - 1)) / 2, cz = (Z(j) + Z(j + t - 1)) / 2, hx = (w * FELD) / 2, hz = (t * FELD) / 2, rand = i === 0 || j === 0 || i + w === b || j + t === h, einzeln = w * t === 1 && !rand;
    if (steg) { if (rand || w * t > 1) { const quer = w >= t, l = quer ? hx : hz, n = Math.max(1, Math.round((2 * l) / 2.2)); if (rand) { const o = quer ? [0, (j === 0 ? 1 : -1) * (m - 0.08)] : [(i === 0 ? 1 : -1) * (m - 0.08), 0]; for (let k = 0; k <= n; k++) { const q = -l + (2 * l * k) / n; K.stein(cx + (quer ? q : o[0]), 0.56, cz + (quer ? o[1] : q), 0.055, 0.56, 0.055, K.ton(S.rahmen, 0.1), S.rl, {}); } for (const y of [0.52, 1.06]) K.stein(cx + (quer ? 0 : o[0]), y, cz + (quer ? o[1] : 0), quer ? l : 0.03, 0.05, quer ? 0.03 : l, K.ton(S.wand, 0.1), S.wl, { unten: true }); } else { K.stein(cx, 0.93, cz, quer ? hx : 0.07, 0.93, quer ? 0.07 : hz, S.wand, S.wl, {}); for (let k = 0; k <= n; k++) { const q = -l + (2 * l * k) / n; K.stein(cx + (quer ? q : 0), 0.98, cz + (quer ? 0 : q), 0.09, 0.98, 0.09, K.ton(S.rahmen, 0.1), S.rl, {}); } } } else for (const [x, y, z, s] of [[-0.45, 0.42, -0.3, 0.42], [0.42, 0.36, 0.35, 0.36], [-0.3, 1.16, -0.2, 0.32]]) K.stein(cx + x, y, cz + z, s, s, s, K.ton(S.wand, 0.14), S.wl, { d: x * 2 }); continue; }
    if (einzeln) { if (H.stil === 'hof') { K.stein(cx, 0.32, cz, 0.86, 0.32, 0.86, K.ton(S.wand, 0.05), S.wl, {}); K.stein(cx, 0.6, cz, 0.74, 0.06, 0.74, [0.24, 0.17, 0.11], FL.erde, {}); for (let k = 0; k < 4; k++) { const a = k * 1.7 + i, q = 0.36; K.prisma(cx + Math.sin(a) * q, 0.98 + 0.12 * (k % 2), cz + Math.cos(a) * q, 0.44, 0.2, 0.36, 8, K.ton([0.2, 0.33, 0.13], 0.2), FL.laub, {}); } } else K.prisma(cx, MAUER / 2, cz, 0.78, 0.74, MAUER / 2, 18, K.ton(S.wand, 0.04), S.wl, {}); K.klotz(cx, cz, 0.86, 0, einzeln && H.stil === 'hof' ? 1.3 : MAUER); continue; }
    const ho = !rand && H.innen ? H.innen : MAUER; K.stein(cx, (ho - 0.4) / 2, cz, hx - 0.03, (ho + 0.4) / 2, hz - 0.03, K.ton(S.wand, 0.04), S.wl, { unten: true }); K.stein(cx, ho + 0.05, cz, hx + 0.02, 0.055, hz + 0.02, K.ton(S.kappe, 0.05), S.kl, { unten: true });          // innen: so hoch sind Mauern, die nicht außen stehen
  }
  // Rahmen um Tore und Türen
  K.abschnitt(2); for (const [c, art] of H.tor || []) { const x = X(c % b), z = Z(Math.floor(c / b)), quer = F((c % b) - 1, Math.floor(c / b)) === 1; for (const e of [-1, 1]) K.stein(x + (quer ? e * (m - 0.03) : 0), 1.2, z + (quer ? 0 : e * (m - 0.03)), quer ? 0.09 : 0.2, 1.2, quer ? 0.2 : 0.09, K.ton(S.rahmen, 0.06), S.rl, {}); K.stein(x, 2.5, z, quer ? m + 0.14 : 0.22, 0.1, quer ? 0.22 : m + 0.14, K.ton(S.rahmen, 0.06), S.rl, { unten: true }); if (art === 'tuer') K.prisma(x, 2.72, z, 0.12, 0.09, 0.12, 8, [1, 0.8, 0.45], FL.glut, { g: 0.7 }); }
  // Laternen an den Ecken, damit der Ort auch nachts lesbar bleibt
  if (!H.dunkel) { K.abschnitt(4); const L = [[1, 1], [b - 2, h - 2], [1, h - 2], [b - 2, 1]]; for (const [i, j] of L) { const x = X(i) + (i < b / 2 ? -1 : 1) * (steg ? 0.96 : 1.4), z = Z(j), y = steg ? 1.1 : MAUER + 0.1; K.neu(x, y + 0.3, z, 4); K.prisma(x, y + 0.2, z, 0.035, 0.035, 0.2, 6, [0.14, 0.13, 0.13], FL.eisen, { neu: false }); K.prisma(x, y + 0.52, z, 0.08, 0.1, 0.12, 8, [1, 0.78, 0.46], FL.glut, { neu: false, g: 0.8 }); K.lichter.push([...K.ort(x, y + 0.5, z), [1, 0.76, 0.48], 11, 0.9]); } } void r;
}
