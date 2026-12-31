// Das Kleid der Dinge an einem besonderen Ort: Woraus sind sie?
//
// GENESIS entwirft Formen und Farben, aber keinen Stoff – ohne ihn sähe eine Säule im Eis aus wie eine im Märchen, nur blauer. Hier
// bekommt jedes Genre seinen: Eis hat Sprünge und glitzert, in der Glut klaffen glühende Risse, das Uhrwerk ist aus Messing mit
// Grünspan, durch die Dinge des Sternenraums sieht man in die Tiefe des Alls, im Märchen sind sie lackiert wie Spielzeug.
//
// Ein einziger Shader für alle, die Art kommt als Zahl herein: So wird nichts neu übersetzt, wenn man einen Ort betritt, und im Bild
// entscheidet die Grafikkarte nur einmal je Ding. Muster stehen am Ding selbst (vLok), nicht in der Welt; was dichter liegt als die
// Bildpunkte, blendet aus. Die Grundtöne (dunkler Stein, heller Schnee) stecken schon in den Farben der Ecken, damit auch die Bilder
// für die Ferne (flora.js · Karten) stimmen.

import * as THREE from '../../../vendor/three.min.js';
import { oklab, oklch } from '../../evolve/color.js';

const NR = { eden: 1, fantasie: 2, zukunft: 3, horror: 4, fieber: 5, samt: 6, versunken: 7, eis: 8, glut: 9, ruine: 10, spielzeug: 11, kosmos: 12, uhrwerk: 13, stille: 14 };
/**
 * Grundton je Stoff: [Helligkeit von, bis, Farbe r, g, b (linear), Anteil, zu dem hin gemischt wird]. Die Helligkeit (OKLab) gilt für
 * das Ding im Mittel – so ist Eis immer hell und die Schmiede dunkel, aber nichts so schwarz, dass man die Form nicht mehr sieht
 */
const TON = { 1: [0.56, 0.84, 0, 0, 0, 0], 2: [0.52, 0.8, 0, 0, 0, 0], 3: [0.33, 0.5, 0.06, 0.1, 0.17, 0.3], 4: [0.33, 0.47, 0.06, 0.066, 0.075, 0.25], 5: [0.56, 0.8, 0, 0, 0, 0], 6: [0.43, 0.68, 0.32, 0.03, 0.055, 0.12], 7: [0.45, 0.7, 0.05, 0.24, 0.2, 0.2], 8: [0.72, 0.9, 0.5, 0.74, 0.92, 0.36], 9: [0.28, 0.4, 0.045, 0.034, 0.03, 0.35], 10: [0.52, 0.74, 0.36, 0.3, 0.2, 0.32], 11: [0.62, 0.88, 0, 0, 0, 0], 12: [0.42, 0.62, 0.025, 0.022, 0.08, 0.12], 13: [0.45, 0.68, 0.5, 0.3, 0.1, 0.36], 14: [0.78, 0.92, 0.8, 0.78, 0.8, 0.36] };
export const stoffNr = (a) => NR[a] || 0;
const lab = [0, 0, 0], rgb = [0, 0, 0], klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Farben je Ecke (linear, 0…255) auf den Grundton des Stoffs bringen */
export function grundton(c, nr) {
  const T = TON[nr]; if (!T) return c; const n = c.length / 3; let m = 0; for (let i = 0; i < c.length; i += 3) { oklab(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, lab); m += lab[0] / n; } let u = klemm((m - T[0] + 0.35) / (T[1] - T[0] + 0.55), 0, 1); u *= u * (3 - 2 * u); const ziel = T[0] + (T[1] - T[0]) * u;      // gestaucht, nicht abgeschnitten: Was heller war, bleibt heller
  for (let i = 0; i < c.length; i += 3) { oklab(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, lab); oklch(klemm(ziel + (lab[0] - m) * 0.9, T[0] - 0.13, Math.min(0.96, T[1] + 0.12)), Math.hypot(lab[1], lab[2]), Math.atan2(lab[2], lab[1]) / 6.283185307, rgb); for (let k = 0; k < 3; k++) c[i + k] = Math.round(klemm(rgb[k] * (1 - T[5]) + T[2 + k] * T[5], 0, 1) * 255); } return c;
}
/** Werte für ein Ding ohne besonderen Stoff */
export const OHNE = new THREE.Vector4(0, 0, 0, 0);

export const KLEID_PARS = /* glsl */ `
uniform int uStoff; uniform vec4 uKlA; uniform vec4 uKlB;          // Art; Musterfarbe und Zufall; zweiter Farbton und Leuchtkraft
float kLinie(float x, float b, float w) { return (1.0 - smoothstep(b, b + w * 1.5, 0.5 - abs(fract(x) - 0.5))) * (1.0 - smoothstep(0.2, 0.55, w)); }      // Linien bei ganzen Zahlen, halbe Breite b, w: Schritt je Bildpunkt
float kGrat(float n, float m) { return max(0.0, 1.0 - abs(n + m - 1.0) * 2.4); }      // Netz aus Graten zwischen zwei Rauschfeldern
// Funkeln: In jedem kleinen Würfel sitzt vielleicht ein Splitter, der aufblitzt, wenn er die Sonne ins Auge wirft
float kFunkel(vec3 q, vec3 bl, vec3 nW, float viel) { vec3 i = floor(q), f = fract(q) - 0.5; float a = terraHash(i.xz + i.y * 17.3), b = terraHash(i.zy * 1.7 + i.x * 5.1), g = pow(max(dot(reflect(bl, normalize(nW + (vec3(a, b, fract(a * 7.7 + b)) - 0.5) * 1.2)), uSunDir), 0.0), 50.0) * 2.5 + step(0.965, fract(a * 13.0 + uTime * (0.10 + 0.2 * b))) * 0.5, w = length(fwidth(q)); return g * step(1.0 - viel, b) * smoothstep(0.24, 0.02, dot(f, f)) * (1.0 - smoothstep(0.5, 1.4, w)); }
`;

export const KLEID = /* glsl */ `
if (uStoff > 0) {
  vec3 p = vLok.xyz * uForm.w, bl = normalize(vTerraWPos - cameraPosition), nW = inverseTransformDirection(normalize(vNormal), viewMatrix); nW = faceforward(nW, bl, nW);
  float auf = clamp(-dot(nW, bl), 0.0, 1.0), fr = (1.0 - auf) * (1.0 - auf); fr *= fr; float gross = smoothstep(0.7, 3.0, uForm.w), tag = 1.0 - uNight, w3 = length(fwidth(p)), rr = max(length(p.xz), 0.02), wi = atan(p.z, p.x) * 0.1591549, n1 = terraNoise(p.xz * 0.9 + p.y * vec2(0.55, -0.4) + uKlA.w * 31.0), n2 = terraNoise(vec2(p.x - p.z, p.y * 1.3) * 0.8 + uKlA.w * 17.0); vec3 A = uKlA.rgb, B = uKlB.rgb, dif = diffuseColor.rgb, glanz = vec3(0.0);
  if (uStoff == 1) {            // Paradies: Tau auf allem
    dif *= 0.92 + 0.22 * n1; glanz += vec3(1.0, 0.95, 0.85) * kFunkel(p * 7.0, bl, nW, 0.10) * tag; gwDuenn += 0.1;
  } else if (uStoff == 2) {     // Fantasie: Perlmutt, die Spitzen glimmen
    vec3 ir = 0.5 + 0.5 * cos(6.2832 * (auf * 0.85 + vLok.w * 0.45 + n1 * 0.35) + vec3(0.0, 2.1, 4.2)); dif = mix(dif, dif * (0.55 + 1.05 * ir), 0.62); glanz += (ir * 0.10 + A * 0.16) * fr + A * vLok.w * vLok.w * vLok.w * (0.03 + 0.35 * uNight) * gross + mix(vec3(1.0), A, 0.5) * kFunkel(p * 4.0, bl, nW, 0.14) * 0.8; tRough = 0.35; gwSpec = 0.9;
  } else if (uStoff == 3) {     // Zukunft: Platten mit Leuchtfugen, durch die Pulse laufen
    float ny = p.y * 0.42, nz = floor(clamp(rr * 1.6, 3.0, 14.0)), wy = fwidth(ny), wz = w3 / rr * 0.159 * nz, l1 = kLinie(ny, 0.018, wy), l2 = kLinie(wi * nz + 0.5 * mod(floor(ny), 2.0), 0.022, wz), z = terraHash(floor(vec2(wi * nz + 0.5 * mod(floor(ny), 2.0), ny)) + uKlA.w * 9.0), pu = smoothstep(0.90, 1.0, fract(ny * 0.09 - uTime * 0.11 + uKlA.w)); dif *= 0.82 + 0.3 * z; tMetal = 0.55; tRough = 0.24 + 0.3 * z; gwSpec = 1.0;
    glanz += A * gross * (max(l1, l2) * (0.10 + 0.75 * uNight + 1.6 * pu) + step(0.90, z) * (0.05 + 0.32 * uNight) * (0.75 + 0.25 * sin(uTime * 1.7 + z * 90.0))) + A * fr * 0.10;
  } else if (uStoff == 4) {     // Horror: nass, und darunter schlägt etwas
    float g = kGrat(n1, terraNoise(p.zy * 1.1 - p.x * 0.3 + 4.0)); g *= g * g; float at = 0.5 + 0.5 * sin(uTime * 0.85 - vLok.w * 3.0); dif *= 0.72 + 0.5 * n2; tRough = 0.30 + 0.4 * n1; gwSpec = 0.95; glanz += vec3(0.42, 0.012, 0.008) * g * gross * (0.02 + 0.30 * at * at) * (0.35 + 0.65 * uNight) + vec3(0.10, 0.15, 0.17) * fr * 0.28;
  } else if (uStoff == 5) {     // Fiebertraum: Farben, die über die Dinge kriechen
    float s = sin((p.y * 0.8 + 1.7 * n1 + 0.6 * sin(uTime * 0.23 + p.x * 0.3)) * 3.4 - uTime * 0.45 + 6.2832 * wi), w = 0.12 + w3 * 2.6, s2 = sin(p.y * 1.9 - 2.4 * n2 + uTime * 0.31 + 12.566 * wi); dif = mix(dif, B * 0.9, smoothstep(-w, w, s) * 0.62 * gross); dif = mix(dif, A * 0.95, smoothstep(0.82 - w, 0.82 + w, s2) * 0.8 * gross); tRough = 0.32; gwSpec = 0.9; glanz += dif * (0.05 + 0.18 * uNight) + mix(A, B, 0.5 + 0.5 * sin(uTime * 0.4 + p.y)) * fr * 0.22;
  } else if (uStoff == 6) {     // Samt: in der Mitte dunkel, am Rand schimmert der Flor
    float f = 1.0 - auf; dif *= 0.58 + 1.7 * f * f; dif += mix(B, vec3(1.0, 0.55, 0.45), 0.4) * f * f * f * 0.16; dif *= 0.9 + 0.2 * n1; tRough = 1.0; gwSpec = 0.12; gwDuenn += 0.12; glanz += vec3(1.0, 0.42, 0.22) * kFunkel(p * 3.0, bl, nW, 0.05) * 0.35 * gross;
  } else if (uStoff == 7) {     // Versunken: Licht tanzt darüber, unten wächst Tang
    vec2 q = vTerraWPos.xz * 0.55 + vTerraWPos.y * vec2(0.31, 0.23); float t = uTime * 0.35, g = kGrat(terraNoise(q + vec2(t, -t * 0.7)), terraNoise(mat2(0.6, -0.8, 0.8, 0.6) * q * 1.4 - vec2(t * 0.8, t) + 5.0)); g *= g * g; dif *= 0.80 + 0.3 * n1; dif = mix(dif, vec3(0.03, 0.12, 0.06) * (0.6 + 0.9 * n2), smoothstep(0.42, 0.02, vLok.w + (n2 - 0.5) * 0.3) * 0.7 * gross); dif += dif * g * 1.7 * (0.35 + 0.65 * max(nW.y, 0.0)); glanz += vec3(0.16, 0.62, 0.55) * g * (0.03 + 0.16 * uNight) + A * fr * 0.08; tRough = 0.26; gwSpec = 0.9;
  } else if (uStoff == 8) {     // Eis: Sprünge im Innern, Schnee auf allem, was nach oben zeigt
    float sn = smoothstep(0.42, 0.8, nW.y + (n1 - 0.5) * 0.7) * gross, g = kGrat(n1, n2); g *= g; g *= g * g; dif = mix(dif * (0.74 + 0.4 * n2), vec3(0.86, 0.93, 1.0), sn); dif += vec3(0.5, 0.75, 0.9) * g * 0.45 * (1.0 - sn); tRough = mix(0.08 + 0.2 * n2, 0.9, sn); gwSpec = 1.0; gwDuenn += 0.32 * (1.0 - sn); glanz += vec3(0.20, 0.62, 0.95) * (fr * 0.30 + g * 0.35 + 0.10 * (1.0 - vLok.w) * gross * uNight + 0.055) * (1.0 - sn) + vec3(0.9, 0.96, 1.0) * kFunkel(p * 6.0, bl, nW, 0.22);
  } else if (uStoff == 9) {     // Glut: schwarze Kruste, darunter ist es flüssig
    float g = kGrat(terraNoise(p.xz * 0.62 + p.y * vec2(0.5, 0.36) + uKlA.w * 13.0), n2), h = g * g; h *= h; float he = (1.15 - 0.75 * vLok.w) * (0.75 + 0.35 * sin(uTime * 0.7 + n1 * 9.0)); dif *= (0.6 + 0.6 * n1) * (1.0 - 0.6 * h); tRough = 0.95; gwSpec = 0.35; glanz += (mix(vec3(0.9, 0.10, 0.012), vec3(1.0, 0.50, 0.10), h * h) * h * 1.25 + vec3(0.42, 0.045, 0.006) * g * g * 0.16) * he * mix(0.35, 1.0, gross) * (0.75 + 0.6 * uNight);
  } else if (uStoff == 10) {    // Verlorene Zeit: behauener Stein, Moos auf den Simsen
    float ny = p.y * 1.15, nz = floor(clamp(rr * 3.2, 4.0, 24.0)), ro = floor(ny), wy = fwidth(ny), wz = w3 / rr * 0.159 * nz, fu = max(kLinie(ny, 0.035, wy), kLinie(wi * nz + 0.5 * mod(ro, 2.0), 0.03, wz)) * gross * (1.0 - uForm.y), z = terraHash(vec2(floor(wi * nz + 0.5 * mod(ro, 2.0)), ro)); dif *= mix(1.0, 0.80 + 0.36 * z, gross) * (0.84 + 0.3 * n1) * (1.0 - 0.55 * fu); float mo = smoothstep(0.35, 0.75, nW.y + (n1 - 0.45) * 1.1) + 0.8 * fu * smoothstep(0.45, 0.7, n2) + smoothstep(0.22, 0.0, vLok.w) * smoothstep(0.4, 0.6, n1); dif = mix(dif, vec3(0.13, 0.19, 0.035) * (0.6 + 0.9 * n2), clamp(mo, 0.0, 0.85) * gross); tRough = 0.95; gwSpec = 0.4;
  } else if (uStoff == 11) {    // Märchen: Lack, Streifen und Tupfen
    float k = floor(1.0 + uKlA.w * 2.99), s; if (k < 1.5) s = sin(p.y * 2.3 / max(1.0, uForm.w * 0.12)); else if (k < 2.5) s = sin(6.2832 * wi * floor(clamp(rr * 1.2, 3.0, 9.0)) + p.y * 1.4 / max(1.0, uForm.w * 0.1)); else { vec2 q = vec2(wi * floor(clamp(rr * 4.0, 5.0, 26.0)), p.y * 0.62); q.x += 0.5 * mod(floor(q.y), 2.0); s = 0.31 - length(fract(q) - 0.5); s *= 3.0; } float w = 0.03 + w3 * 1.6; dif = mix(dif, mix(B, vec3(1.0, 0.95, 0.88), 0.55 + 0.45 * step(0.5, fract(uKlA.w * 7.0))), smoothstep(-w, w, s) * 0.78 * gross * (1.0 - 0.6 * uForm.y)); dif *= 1.0 - 0.3 * smoothstep(0.7, 1.0, 1.0 - auf); tRough = 0.16; gwSpec = 1.0; tSkyVis = max(tSkyVis, 0.72);
  } else if (uStoff == 12) {    // Sternenraum: Durch die Dinge sieht man hinaus. Die Sterne stehen in der Ferne, nicht auf der Oberfläche
    vec3 q = bl * 46.0, i = floor(q), z = vec3(terraHash(i.xy + i.z * 7.1), terraHash(i.yz + i.x * 3.7), terraHash(i.zx + i.y * 5.3)); float d = length(fract(q) - 0.2 - 0.6 * z), nb = terraNoise(bl.xz * 3.1 + bl.y * vec2(2.3, 1.1) + uTime * 0.012) * 0.65 + terraNoise(bl.zy * 7.0 + bl.x * 3.0) * 0.35, st = smoothstep(0.17, 0.02, d) * step(0.55, z.x) * (0.55 + 0.45 * sin(uTime * (0.8 + 2.0 * z.y) + z.z * 40.0)); glanz += (vec3(0.9, 0.93, 1.0) * st * (0.35 + 1.3 * z.y * z.y) + mix(A, B, smoothstep(0.35, 0.7, nb)) * nb * nb * 0.26) * smoothstep(0.05, 0.45, auf) * mix(0.5, 1.0, gross) + mix(A, vec3(0.6, 0.7, 1.0), 0.5) * fr * 0.16; dif *= 0.8; tRough = 0.3; gwSpec = 0.8;
  } else if (uStoff == 13) {    // Uhrwerk: Messing, gebürstet und genietet, in den Winkeln Grünspan
    float ny = p.y * 0.8, nz = floor(clamp(rr * 4.0, 8.0, 40.0)), wy = fwidth(ny), wz = w3 / rr * 0.159 * nz, ri = kLinie(ny, 0.025, wy) * gross, pt = smoothstep(0.66, 0.86, n2 * 0.8 + 0.42 * smoothstep(0.45, 0.0, vLok.w) + 0.22 * (0.5 - nW.y * 0.5)) * 0.65; vec2 q = vec2(fract(wi * nz) - 0.5, (fract(ny + 0.5) - 0.5) * 1.25 * nz / (6.2832 * rr) - 0.3); float ni = smoothstep(0.2, 0.1, length(q)) * (1.0 - smoothstep(0.1, 0.4, wz)) * gross; dif *= 0.86 + 0.24 * terraNoise(vec2(wi * 60.0, p.y * 0.6)); dif *= 1.0 - 0.6 * ri; dif += dif * ni * 0.5; dif = mix(dif, vec3(0.10, 0.34, 0.27) * (0.7 + 0.6 * n1), pt); tMetal = 0.5 * (1.0 - pt) * (1.0 - 0.6 * uForm.y); dif = mix(dif * 1.25, vec3(0.80, 0.50, 0.17) * (0.45 + 1.1 * dot(dif, vec3(0.333))), 0.45 * (1.0 - pt)); tRough = mix(0.28 + 0.2 * n1, 0.85, pt); gwSpec = 1.0; glanz += vec3(1.0, 0.55, 0.18) * (fr * 0.12 + ri * 0.10 + 0.012);
  } else {                      // Traumstille: mattes Porzellan, durch das langsam ein Schein steigt
    dif = mix(dif, mix(vec3(0.90, 0.80, 0.74), mix(vec3(0.98, 0.94, 0.90), A, 0.25), vLok.w), 0.5); dif *= 0.96 + 0.08 * n1; tRough = 0.55; gwSpec = 0.6; tSkyVis = max(tSkyVis, 0.8); gwDuenn += 0.3; glanz += dif * (0.075 + 0.05 * vLok.w) * (1.0 - 0.7 * uNight); float s = fract(p.y * 0.05 - uTime * 0.02 + uKlA.w); glanz += mix(A, vec3(1.0, 0.95, 0.92), 0.7) * (fr * 0.16 + smoothstep(0.86, 0.97, s) * smoothstep(1.0, 0.97, s) * 0.10 * gross);
  }
  diffuseColor.rgb = max(dif, 0.0); totalEmissiveRadiance += glanz * (uKlB.w * mix(uStoff == 12 ? 4.5 : 2.2, 1.0, uNight));          // bei Tag braucht Leuchten mehr Kraft, sonst sieht man es nicht
}
`;
