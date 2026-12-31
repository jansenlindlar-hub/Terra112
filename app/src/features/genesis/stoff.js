// Gemeinsames aller Stoffe der Oberwelt von GENESIS.
//
// Jeder Stoff bekommt zuerst das Kleid der App (render/atmosphere.js: Dunst, Nahschatten, Streulicht). Dazu kommt hier, was nur
// diese Welt hat: Berge werfen lange Schatten (relief.js), Senken sind etwas dunkler, Blätter und Halme lassen Licht durch, wenn
// die Sonne dahinter steht, und Böen laufen sichtbar über das Land – im Gras wie auf den fernen Wiesen dieselben.

import * as THREE from '../../../vendor/three.min.js';
import { patchMaterial } from '../../render/atmosphere.js';
import { KARTE_GLSL, karteU } from './relief.js';

/**
 * Wo man gerade steht, für alles, was sich danach richtet (Luft, Bewuchs): Stimmung der fünf Lebensräume an Land, Relief der Welt,
 * Anteil unheimlich/sinnlich an dieser Stelle, Höhe des Bodens, Sohle der Täler ringsum, Farbe der fernen Luft. Dazu der Farbklang (klang),
 * die Bodenfarbe von GENESIS als Funktion (boden), die besonderen Orte (orte) und wo man ankommt (heim: x, z, 1/Umkreis, Richtung zum Anflug, Blick). ort: wo man gerade ist. Gefüllt von orte.js und boden.js; auf der Erde leer
 */
export const lage = { S: [0, 0, 0, 0, 0], amp: 500, mut: [0, 0], y: 10, sohle: 0, nacht: 0, dunst: [0.86, 0.82, 0.86], klang: null, boden: null, orte: null, heim: null, ort: [0, 0] };
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Anteil unheimlich [0] und sinnlich [1] an einer Stelle: Höhe h, Steigung s, Feuchte f; Zwilling von gwMut (boden.js) */
export function mut(h, s, f, amp, S, out) { const a = 1 - glatt(9, 26, h), d = glatt(0.45, 0.66, s) * (1 - a), e = glatt(0.36, 0.48, h / amp) * (1 - d) * (1 - a), b = glatt(0.55, 0.65, f) * (1 - a) * (1 - d) * (1 - e), W = [a, b, Math.max(0, 1 - a - b - d - e), d, e]; out[0] = out[1] = 0; for (let i = 0; i < 5; i++) { if (S[i] === 1) out[0] += W[i]; else if (S[i] === 2) out[1] += W[i]; } return out; }
/** Wind: dieselbe Bö für Halme, Kronen und ferne Wiesen. 0 Ruhe … 1 volle Bö */
export const BOE_GLSL = /* glsl */ `
float gBoe(vec2 p, float t) { vec2 q = p * 0.017 - t * vec2(0.092, 0.069); return smoothstep(0.34, 0.86, 0.68 * terraNoise(q) + 0.32 * terraNoise(q * 2.9 + 4.7)); }
`;
/** Dasselbe Rauschen für Vertex-Shader (im Fragment-Shader bringt es die Atmosphäre mit) */
export const RAUSCH_GLSL = /* glsl */ `
float terraHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float terraNoise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(terraHash(i), terraHash(i + vec2(1.0, 0.0)), u.x), mix(terraHash(i + vec2(0.0, 1.0)), terraHash(i + vec2(1.0, 1.0)), u.x), u.y); }
`;
/** … und auf dem Prozessor */
export { rauschen } from './meer/rauschen.js';

/** Laternen in der Nähe: bis zu acht Lichter, die nachts alles anscheinen, was GENESIS kleidet – Pflaster, Mauern, Gras, Leute. uLat: Ort und Stärke, uLatK: wie dunkel es ist (dorfkram.js) */
export const laternenU = { uLat: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -1e5, 0, 0)) }, uLatK: { value: 0 } };
const LATERNEN = /* glsl */ `
if (uLatK > 0.01) { vec3 lN = normalize((vec4(normal, 0.0) * viewMatrix).xyz), lS = vec3(0.0); for (int i = 0; i < 8; i++) { vec4 L = uLat[i]; if (L.w < 0.01) continue; vec3 d = L.xyz - vTerraWPos; float q = dot(d, d); if (q > 256.0) continue; float a = 1.0 - q / 256.0; lS += L.w * (0.22 + 0.78 * clamp(dot(lN, d) / sqrt(q + 1e-3), 0.0, 1.0)) * a * a / (0.8 + 0.42 * q); } reflectedLight.directDiffuse += material.diffuseColor * lS * uLatK * vec3(1.0, 0.56, 0.22); }
`;
const PARS = /* glsl */ `uniform vec4 uLat[8]; uniform float uLatK;

varying vec3 vKarte;       // x Sonne, y Mulde, z Kuppe
float gwSpec = 1.0;        // wie stark der Stoff glänzt (Wiesen kaum)
float gwDurch = 0.0;       // wie stark Gegenlicht durchscheint
float gwDuenn = 0.0;       // dünn wie ein Blütenblatt: So viel Sonne kommt von der Rückseite durch
float gwHimmel = 1.0;      // Anteil des Himmels im Glanz (Wasser spiegelt ihn schon im Bild, render/post.js)
`;
const LICHT = /* glsl */ `
reflectedLight.directSpecular *= vKarte.x; reflectedLight.indirectSpecular *= gwHimmel;
reflectedLight.directDiffuse *= vKarte.x * (1.0 + gwDurch * pow(max(dot(normalize(vTerraWPos - cameraPosition), uSunDir), 0.0), 2.5));
#ifndef GW_RUECK
#define GW_RUECK normalize(vNormal)          // die Seite, durch die es scheint; beim Bild einer fernen Krone ist es die ganze Tafel
#endif
#if NUM_DIR_LIGHTS > 0
if (gwDuenn > 0.0) { vec3 gN = GW_RUECK; gN *= dot(gN, vViewPosition) < 0.0 ? -1.0 : 1.0; reflectedLight.directDiffuse += directionalLights[0].color * BRDF_Lambert(material.diffuseColor * (0.35 + material.diffuseColor)) * (gwDuenn * vKarte.x * max(-dot(gN, directionalLights[0].direction), 0.0)); }      // von hinten beschienen leuchtet es auf, und satter als von vorn
#endif
`;
const GLANZ = 'material.specularColor *= gwSpec; material.specularColorBlended *= gwSpec; material.specularF90 *= gwSpec;\n';

/** „Mach die Bäume blau“: Wunschfarbe für Boden und Gras (B), für Bäume und Sträucher (P) und für Blumen (L). a: wie stark; bei 0 bleibt alles, wie es ist, und es kostet nur einen Vergleich */
export const faerbU = { uFaerbB: { value: new THREE.Vector4() }, uFaerbP: { value: new THREE.Vector4() }, uFaerbL: { value: new THREE.Vector4() } };
/** GLSL: mischt die Wunschfarbe fa in die Farbe der Haut, hell bleibt hell */
export const FAERB = (fa) => `if (${fa}.a > 0.003) { vec3 fd = diffuseColor.rgb; diffuseColor.rgb = mix(fd, ${fa}.rgb * (0.05 + 1.7 * max(fd.r, max(fd.g, fd.b))), ${fa}.a); }\n`;

/**
 * Wie patchMaterial, mit Bergschatten und Durchlicht. Im Farbteil dürfen gwSpec, gwDurch und gwDuenn gesetzt werden.
 * extra.vertexNormal ersetzt die Normale der Ecke (Kacheln des Geländes).
 */
export function gewand(material, extra = {}) {
  const fa = extra.faerb && `uFaerb${extra.faerb}`; if (fa) extra = { ...extra, uniforms: { ...(extra.uniforms || {}), [fa]: faerbU[fa] }, fragmentPars: `uniform vec4 ${fa};\n${extra.fragmentPars || ''}` };
  patchMaterial(material, { ...extra, uniforms: { ...karteU, ...laternenU, ...(extra.uniforms || {}) }, vertexPars: `${KARTE_GLSL}varying vec3 vKarte;\n${extra.vertexPars || ''}`, vertexMain: `${extra.vertexMain || ''}\nvKarte = gKarte(vTerraWPos.xz);\n`, fragmentPars: PARS + (extra.fragmentPars || '') });
  const vor = material.onBeforeCompile; material.onBeforeCompile = (sh, r) => { vor(sh, r); if (extra.vertexNormal) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', extra.vertexNormal); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `${fa ? FAERB(fa) : ''}#include <lights_physical_fragment>\n${GLANZ}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LICHT}${LATERNEN}`); };
  return material;
}
