// Der Meeresgrund: Schelf, Abbruch, Riffe, Rinnen, Dünen – und was wo wächst.
//
// Das Land von GENESIS läuft am Ufer einfach unter Wasser weiter, glatt und steil: Nach dreißig Metern stünde man in dämmriger Tiefe und
// hätte nichts gesehen. Wo Meere leben, liegt vor der Küste ein heller, flacher Schelf mit Riffen und Wiesen, von Sandrinnen durchzogen, und
// dahinter bricht der Grund steil ins Blaue ab. Diese Datei formt aus der Tiefe, die das Land dort hätte, einen solchen Grund. Über Wasser und
// an der Uferlinie bleibt jede Höhe, wie sie ist; tiefer als der Abbruch läuft das Land weiter, nur mit Kuppen darauf.
//
// Reine Rechnung ohne three.js. Gelände, Kollision, Bewuchs, Worker und Tests fragen dieselben Funktionen. In der Nähe steht das Ergebnis auch
// als Karte bereit (relief.js); was weiter weg ist, rechnet die Grafikkarte mit SCHELF_GLSL selbst: schelf und gwSchelf sind Zwillinge – wer
// eine ändert, ändert beide.

import { rauschen } from './rauschen.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, { sin, abs, exp, min, max } = Math;

// Alles Rauschen liegt auf einem gedrehten, verbogenen Netz: Sonst sähe man dem Grund die Kästchen an, aus denen es gemacht ist
const quer = (x, z) => 0.8 * x + 0.6 * z + 9 * sin(z * 0.031 + 1.3 * sin(x * 0.017)), laengs = (x, z) => 0.8 * z - 0.6 * x + 9 * sin(x * 0.029 + 1.1 * sin(z * 0.019));

function ebene(u, v, d) {
  const P = 6 + 6 * rauschen(u * 0.0047 + 71.3, v * 0.0047 + 19.7), E = 13 + 13 * rauschen(u * 0.0123 + 5.1, v * 0.0123 + 44.9), D = P * (1 - exp(-d / P)), t = glatt(E, E + 11, d);          // P: Tiefe der Ebene, E: hier bricht sie ab
  return D + t * (d + 7 - D);
}
/** Tiefe des Schelfs an einer Stelle, ohne Riffe und Rinnen. d: Tiefe, die das Land dort hätte [m] */
export const schelf = (x, z, d) => ebene(quer(x, z), laengs(x, z), d);
/** Wo Riffe stehen, 0…1 (unabhängig von der Tiefe) */
const riffe = (u, v) => glatt(0.47, 0.6, rauschen(u * 0.0167 + 9.2, v * 0.0167 + 31.4) * 0.72 + rauschen(u * 0.051 + 2.7, v * 0.051 + 60.1) * 0.28);
/** Sandrinnen, die sich vom Ufer bis über die Kante ziehen, 0…1 */
const rinnen = (u, v) => 1 - glatt(0.012, 0.055, abs(rauschen(u * 0.0083 + 3.3, v * 0.0083 + 77.7) - 0.5));

/** Wirkliche Tiefe mit allem, was der Grund an Formen hat. d: Tiefe, die das Land dort hätte [m, positiv] */
export function tiefe(x, z, d) {
  const u = quer(x, z), v = laengs(x, z), T = ebene(u, v, d); if (T < 1.2) return T; const auf = glatt(1.2, 3.4, T), c = rinnen(u, v) * glatt(2, 5, T) * (1 - glatt(16, 26, T)); let D = T + c * 0.5 * min(T, 9);
  const r = riffe(u, v) * auf * (1 - glatt(16, 27, T)) * (1 - c); if (r > 0.003) { const a = u * 0.23 + 1.7 * sin(v * 0.083 + 1), b = v * 0.21 + 1.9 * sin(u * 0.071), q = 0.5 + 0.5 * sin(a) * sin(b), k = rauschen(u * 0.21 + 40, v * 0.21 + 3); D -= min(r * (0.3 + 2.3 * q * q + 1.3 * k * k), 0.7 * (T - 0.8)); }          // Rücken und Köpfe; ein Riff reicht nie bis an die Luft
  D += 0.26 * auf * sin(u * 0.62 + 1.4 * sin(v * 0.09) + 0.8 * sin(u * 0.13)) * (1 - r) * (0.4 + 0.6 * rauschen(u * 0.03, v * 0.03 + 9));          // Dünen
  if (T > 20) { const q = 0.5 + 0.5 * sin(u * 0.041 + 1.8 * sin(v * 0.019)) * sin(v * 0.037 + 1.6 * sin(u * 0.023 + 2)), k = rauschen(u * 0.057 + 6, v * 0.057 + 21); D -= glatt(20, 38, T) * (12 * q * q * q + 3 * k * k); }          // Kuppen in der Tiefe
  return max(D, min(T, 0.7));
}
/** Höhe des Lands mit Meeresgrund. y: nackte Höhe, sea: Meeresspiegel */
export const seegrund = (x, z, y, sea = 0) => (y >= sea ? y : sea - tiefe(x, z, sea - y));

/** Was hier am Grund wächst. T: Wassertiefe, s: Steigung, out: { riff, gras, tang, tief, rinne } je 0…1 */
export function leben(x, z, T, s, out) {
  const u = quer(x, z), v = laengs(x, z), c = rinnen(u, v) * glatt(2, 5, T), r = riffe(u, v) * glatt(1.3, 2.6, T) * (1 - glatt(18, 30, T)) * (1 - c), flach = 1 - glatt(0.35, 0.7, s);
  out.rinne = c; out.riff = r; out.gras = glatt(0.46, 0.58, rauschen(u * 0.0213 + 50, v * 0.0213 + 8)) * glatt(0.8, 1.6, T) * (1 - glatt(8, 12, T)) * (1 - r) * (1 - 0.8 * c) * flach;
  out.tang = glatt(0.5, 0.63, rauschen(u * 0.0098 + 17, v * 0.0098 + 63)) * glatt(4, 6, T) * (1 - glatt(17, 23, T)) * (1 - 0.6 * r) * (1 - c); out.tief = glatt(18, 32, T); return out;
}

/** Zwilling von schelf() für die Grafikkarte */
export const SCHELF_GLSL = /* glsl */ `
float gwSchelf(vec2 p, float d) {
  vec2 q = vec2(0.8 * p.x + 0.6 * p.y + 9.0 * sin(p.y * 0.031 + 1.3 * sin(p.x * 0.017)), 0.8 * p.y - 0.6 * p.x + 9.0 * sin(p.x * 0.029 + 1.1 * sin(p.y * 0.019)));
  float P = 6.0 + 6.0 * terraNoise(q * 0.0047 + vec2(71.3, 19.7)), E = 13.0 + 13.0 * terraNoise(q * 0.0123 + vec2(5.1, 44.9)), D = P * (1.0 - exp(-d / P)); return mix(D, d + 7.0, smoothstep(E, E + 11.0, d));
}
`;
/**
 * Zwilling von leben() für die Grafikkarte: x Riff, y Wiese (Gras oder Tang). Er gilt, wo die Karte (relief.js) nicht hinreicht oder nach einem Sprung an einen
 * anderen Ort noch gerechnet wird. T: Tiefe; darunter kommt von der Farbe des Grunds nichts mehr oben an
 */
export const BEWUCHS_GLSL = /* glsl */ `
vec2 gwBewuchs(vec2 p, float T) {
  if (T < 0.8 || T > 24.0) return vec2(0.0); vec2 q = vec2(0.8 * p.x + 0.6 * p.y + 9.0 * sin(p.y * 0.031 + 1.3 * sin(p.x * 0.017)), 0.8 * p.y - 0.6 * p.x + 9.0 * sin(p.x * 0.029 + 1.1 * sin(p.y * 0.019)));
  float c = (1.0 - smoothstep(0.012, 0.055, abs(terraNoise(q * 0.0083 + vec2(3.3, 77.7)) - 0.5))) * smoothstep(2.0, 5.0, T);
  float r = smoothstep(0.47, 0.6, terraNoise(q * 0.0167 + vec2(9.2, 31.4)) * 0.72 + terraNoise(q * 0.051 + vec2(2.7, 60.1)) * 0.28) * smoothstep(1.3, 2.6, T) * (1.0 - smoothstep(18.0, 30.0, T)) * (1.0 - c), g = 0.0;
  if (T < 12.0) g = smoothstep(0.46, 0.58, terraNoise(q * 0.0213 + vec2(50.0, 8.0))) * smoothstep(0.8, 1.6, T) * (1.0 - smoothstep(8.0, 12.0, T)) * (1.0 - r) * (1.0 - 0.8 * c);
  if (T > 4.0) g = max(g, smoothstep(0.5, 0.63, terraNoise(q * 0.0098 + vec2(17.0, 63.0))) * smoothstep(4.0, 6.0, T) * (1.0 - smoothstep(17.0, 23.0, T)) * (1.0 - 0.6 * r) * (1.0 - c));
  return vec2(r, g);
}
`;

/**
 * Farbe des Meeresgrunds aus dem Farbklang der Welt (uKl, boden.js): Sand, der in der Tiefe zu Schlick wird, Wiesen, das bunt verkrustete Gestein der
 * Riffe. Gemalt und wirklich sieht der Grund darum gleich aus. L: x Riff, y Wiese, z Rinne; T: Tiefe [m]; riff, wiese: was davon an dieser Stelle liegt
 */
export const GRUNDFARBE_GLSL = /* glsl */ `
vec3 gwMeergrund(vec2 p, float T, vec3 L, out float riff, out float wiese) {
  float a = terraNoise(p * 0.11 + 3.0), b = terraNoise(p * 0.47 + 17.0), c = terraNoise(p * 1.7 + 5.0);
  vec3 sand = uKl[7] * mix(vec3(0.56, 0.6, 0.62), vec3(0.95), smoothstep(0.9, 2.4, T)) * (0.88 + 0.2 * b); sand = mix(sand, mix(uKl[8], uKl[5], 0.4) * (0.8 + 0.4 * b), 0.6 * smoothstep(13.0, 40.0, T));
  riff = smoothstep(0.38, 0.58, L.x + (b - 0.5) * 0.55 + (a - 0.5) * 0.35) * smoothstep(0.02, 0.15, L.x); wiese = smoothstep(0.3, 0.52, L.y + (a - 0.5) * 0.5 + (b - 0.5) * 0.4) * smoothstep(0.02, 0.15, L.y) * (1.0 - riff);
  vec3 bunt = mix(uKl[3], uKl[4], smoothstep(0.42, 0.58, a)), stein = mix(mix(uKl[6], uKl[8], 0.45), uKl[5] * 0.8, 0.35 * b); stein = mix(stein, bunt * 0.85, 0.72 * smoothstep(0.42, 0.7, c * 0.6 + b * 0.4)); stein *= 0.62 + 0.6 * c;
  vec3 halm = mix(uKl[0], uKl[1], 0.25 + 0.5 * c) * 0.6; if (uLeidN > 0.5) { float k = terraLeid(p, b); if (k > 0.002) { stein = mix(stein, terraBleich(stein, k, c), 0.35 + 0.6 * smoothstep(0.42, 0.7, c * 0.6 + b * 0.4)); halm = mix(halm, vec3(0.170, 0.135, 0.045) * (0.4 + 0.7 * c), 0.85 * smoothstep(0.25, 0.95, k)); } }          // krankes Riff (render/leid.js)
  return mix(mix(sand, halm, 0.82 * wiese), stein, 0.94 * riff);
}
`;
