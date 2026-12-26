// Stoffe des Meeres. Einer für alles, was fest sitzt – Gestein, Korallen, Schwämme, Tang, Seegras, Wracks –, einer für alles, was schwimmt, einer für
// Quallen. Je weniger Schattierer, desto weniger ruckelt es, wenn man zum ersten Mal abtaucht.
//
// Die Haut entsteht aus zwei, drei Rauschwerten am Ding selbst: Kelche an den Ästen, Windungen, Poren, Adern; nur Gestein hat das Korn aus der Fotobibliothek des
// Bodens, damit eine Felswand unter Wasser so echt ist wie eine an Land. Bewegt wird alles von derselben Strömung (render/stroemung.js);
// wer hindurchschwimmt, schiebt Gras und Tang zur Seite. In der Tiefe, wo vom Tageslicht nur Blau bleibt, strahlt vieles in seiner eigenen Farbe.

import * as THREE from '../../../../vendor/three.min.js';
import { base, isPBR } from '../../../render/materials/common.js';
import { GROUND_LIB_GLSL } from '../../../render/materials/ground.js';
import { LAYER, groundLib } from '../../../render/materials/ground-library.js';
import { ATMO_GLSL, SEE_GLSL, atmo } from '../../../render/atmosphere.js';
import { LEID_GLSL } from '../../../render/leid.js';
import { STROM_GLSL } from '../../../render/stroemung.js';
import { gewand } from '../stoff.js';

/** Für alle: wer hier taucht (Ort, Halbmesser) */
export const meerU = { uTaucher: { value: new THREE.Vector4(0, -1e4, 0, 1) } };
/** Wie tief liegt dieser Punkt, und wie dunkel ist es hier? */
const TIEFE = 'float ti = clamp((uDive.x > 0.5 ? uDive.y : uSee.x) - vTerraWPos.y, 0.0, 60.0);';

// ─────────────────────────────────────────────────────────── Was fest sitzt ──

const RIFF_PARS = `attribute vec4 aW;\nvarying vec3 vO;\nvarying vec4 vW;\nuniform vec4 uTaucher;\n${STROM_GLSL}${LEID_GLSL}`;
const RIFF_BEGIN = /* glsl */ `
vec3 transformed = position; vO = aW.w > 0.7 ? position.xzy : aW.w > 0.3 ? vec3(position.z, 0.0, position.x + position.y) : position; vW = vec4(aW.xyz, 0.0);          // aW.w: Lauf der Maserung (formen.js) · vW.w: wie krank dieser Stock ist (render/leid.js)
if (uLeidN > 0.5) {
#ifdef USE_INSTANCING
  vec2 st = instanceMatrix[3].xz; vW.w = terraLeid(st, fract(sin(dot(st, vec2(12.9898, 78.233))) * 43758.5453));
#else
  vW.w = terraLeid((modelMatrix * vec4(position, 1.0)).xz, 0.5);
#endif
}
#ifdef USE_INSTANCING
{ float m2 = dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), m = sqrt(m2); vO *= m; if (aW.x > 0.004) {
  vec3 w = (instanceMatrix * vec4(position, 1.0)).xyz; vec2 d = terraDuenung(w) * (0.13 * aW.x * m); vec3 v = vec3(d.x, -dot(d, d) * 0.5 / max(position.y * m, 0.15), d.y);
  // Wer hindurchschwimmt, schiebt es beiseite
  vec3 t = w - uTaucher.xyz; float l = length(t); if (l < uTaucher.w) v += t * vec3(1.0, 0.25, 1.0) / max(l, 0.05) * (uTaucher.w - l) * min(1.0, aW.x * 1.6) * 0.75;
  transformed += (transpose(mat3(instanceMatrix)) * v) / m2; } }
#endif
`;
// Gestein. Gelesen wird je Bildpunkt nur die Seite, die er zeigt – von oben, von vorn oder von links –, sonst zöge das Muster an Wänden Streifen. Wo zwei gelten, würfelt er,
// und das Bildgedächtnis mischt. Zurück kommt die Helligkeit des Korns, in nr sein Relief
const STEIN = (lib) => /* glsl */ `${lib ? GROUND_LIB_GLSL : ''}
float gwStein(vec3 N, vec3 dX, vec3 dY, float nah, out vec3 nr) {
  vec3 w = max(N * N - 0.2, 0.0), u = vec3(1.0, 0.0, 0.0), v = vec3(0.0, 1.0, 0.0); float z = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uDither.x * 0.61803399) * max(w.x + w.y + w.z, 1e-4); vec2 q = vTerraWPos.xy, ex = dX.xy, ey = dY.xy;
  if (z < w.y) { q = vTerraWPos.xz; ex = dX.xz; ey = dY.xz; v = vec3(0.0, 0.0, 1.0); } else if (z < w.y + w.x) { q = vTerraWPos.zy; ex = dX.zy; ey = dY.zy; u = vec3(0.0, 0.0, 1.0); }
${lib ? `  if (uGroundLib > 0.01) { const float L = ${LAYER.rock}.0; vec2 s = uLayerScale[${LAYER.rock}].xy * 0.62; vec4 c = textureGrad(tGroundColor, vec3(q * s, L), ex * s, ey * s), n = textureGrad(tGroundNR, vec3(q * s, L), ex * s, ey * s); nr = (u * (n.x * 2.0 - 1.0) - v * (n.y * 2.0 - 1.0)) * (1.5 * nah * uGroundLib); return mix(1.0, clamp(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)) / max(dot(uLayerAvg[${LAYER.rock}].rgb, vec3(0.2126, 0.7152, 0.0722)), 0.012), 0.3, 1.9), nah * uGroundLib); }
` : ''}  float a = terraNoise(q * 3.1), b = terraNoise(q * 11.0 + 7.0), c = terraNoise(q * 23.0 + 3.0); nr = (u * (b - 0.5) + v * (c - 0.5)) * (0.9 * nah); return mix(1.0, 0.45 + 0.5 * a + 0.35 * b + 0.25 * c, nah);
}
`;
// aW: Weichheit, Licht, Haut (formen.js · HAUT) · Deckkraft der Eckenfarbe: wie sehr es leuchtet
const RIFF_HAUT = /* glsl */ `
vec3 gwX = dFdx(vTerraWPos), gwY = dFdy(vTerraWPos);
{ float gl = diffuseColor.a, ha = floor(vW.z * 255.0 + 0.5), l = length(vTerraWPos - cameraPosition), nah = 1.0 - smoothstep(9.0, 26.0, l); diffuseColor.a = 1.0; vec3 q = vO; float k = 0.62;
  if (ha < 0.5) { vec3 nr; k = (gwStein(normalize(vTerraN), gwX, gwY, 1.0 - smoothstep(22.0, 54.0, l), nr) - 0.45) / 0.9; tNormalW = nr; nah = 1.0; }
  else if (nah > 0.01) {
    if (ha < 1.5) k = 0.36 + 0.55 * smoothstep(0.35, 0.75, terraNoise(vec2(atan(q.z, q.x) * 3.0 + q.x * 14.0, q.y * 24.0 + q.z * 14.0) * 1.7));
    else if (ha < 2.5) k = 0.28 + 0.62 * smoothstep(0.15, 0.7, abs(sin((terraNoise(q.xz * 4.0 + 3.0) + 0.5 * terraNoise(q.zy * 5.0)) * 21.0 + q.y * 6.0)));
    else if (ha < 3.5) k = 0.25 + 0.6 * smoothstep(0.18, 0.5, terraNoise(vec2(atan(q.z, q.x) * 7.0, q.y * 21.0) + q.xz * 9.0));
    else if (ha < 4.5) k = 0.45 + 0.4 * terraNoise(vec2(dot(q.xz, vec2(5.0, 7.0)), q.y * 1.5) * 2.4);
    else if (ha < 5.5) k = 0.52 + 0.2 * terraNoise(q.xz * 9.0 + q.y * 7.0);
    else { float o = dot(q.xy, vec2(0.83, 1.0)); k = 0.12 + 0.5 * terraNoise(vec2(o * 15.0, q.z * 0.8)) + 0.42 * terraNoise(vec2(o * 47.0, q.z * 2.2)); k *= 1.0 - 0.6 * smoothstep(0.66, 0.82, terraNoise(vec2(o * 29.0 + 5.0, q.z * 1.1))); }          // Holz: Fasern und Risse
  }
  if (nah < 0.99 && ha < 3.5) { k = mix(0.16 + 0.92 * terraNoise(q.xz * 2.6 + q.yy * vec2(1.7, 2.1)), k, nah); nah = 1.0; }          // von weitem bleiben von der Zeichnung die großen Flecken
  // Krank: Korallen, Schwämme und Anemonen bleichen aus und veralgen; Halme und Tang werden nur braun
  if (vW.w > 0.002 && ha < 5.5) { diffuseColor.rgb = ha > 3.5 && ha < 4.5 ? mix(diffuseColor.rgb, vec3(0.170, 0.135, 0.045) * (0.6 + 0.8 * k), 0.85 * smoothstep(0.25, 0.95, vW.w)) : terraBleich(diffuseColor.rgb, vW.w, nah > 0.01 ? k : terraNoise(q.xz * 3.0 + q.y * 2.0)); gl *= 1.0 - 0.95 * vW.w; }
  float weich = step(3.5, ha) * step(ha, 5.5); diffuseColor.rgb *= mix(1.0, 0.45 + 0.9 * k, nah) * mix(0.5, 1.0, vW.y); tSkyVis = mix(0.3, 1.0, vW.y); tRough = 0.82; gwSpec = 0.35; gwDuenn = 0.5 * weich; gwDurch = 0.6 * weich;
  ${TIEFE} float dk = max(uNight, smoothstep(9.0, 30.0, ti)); totalEmissiveRadiance += diffuseColor.rgb * (gl * (0.12 + 1.5 * dk) * (0.75 + 0.25 * sin(uTime * 0.9 + dot(vTerraWPos.xz, vec2(0.7, 0.9)))) + 0.05 * dk * step(0.5, ha) * (1.0 - vW.w)); }
`;
// Halme und Blätter nehmen das Licht von beiden Seiten gleich an: Ihre Normale zeigt immer dorthin, wohin sie gebaut ist
const RIFF_NORMAL = 'if (vW.z * 255.0 > 3.4) normal = normalize(vNormal);\n';
/** Der Stoff für alles Feste */
export const riffStoff = (lib = isPBR()) => gewand(base({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), { key: `gw-riff-${lib ? 1 : 0}`, uniforms: { ...meerU, ...(lib ? groundLib.uniforms : {}) }, vertexPars: RIFF_PARS, vertexBegin: RIFF_BEGIN, fragmentPars: `varying vec3 vO;\nvarying vec4 vW;\n${STEIN(lib)}`, fragmentNormal: RIFF_NORMAL, fragmentColor: RIFF_HAUT });

// ───────────────────────────────────────────────────────────── Was schwimmt ──

// Vorn ist +z, die Länge ist 1. aW: Ruder (0…1 entlang einer Flosse), Licht, frei, 1 = Fisch (Farbe aus uTon) · je Tier aO: Ort, Länge · aV: Richtung, Phase
// · aF: Höhe des Leibs, Streifen, Leuchten, Ton (ganze Zahl). uGang: Welle seitlich, Welle auf und ab, Flügelschlag, Ruderschlag
const TIER_PARS = 'attribute vec4 aW, aO, aV, aF; uniform vec4 uGang; varying vec4 vW, vF; varying vec3 vO; vec3 gwX, gwY, gwZ;\n';
const TIER_NORMAL = 'gwZ = normalize(aV.xyz); gwX = normalize(cross(vec3(0.0, 1.0, 0.0), gwZ) + vec3(1e-5, 0.0, 0.0)); gwY = cross(gwZ, gwX); vec3 objectNormal = gwX * normal.x + gwY * normal.y + gwZ * normal.z;\n';
const TIER_BEGIN = /* glsl */ `
vec3 q = position; vW = aW; vF = aF; vO = position; q.y *= mix(1.0, aF.x, aW.w); float hin = 0.5 - q.z, ph = aV.w, br = abs(q.x);          // hin: 0 an der Nase, 1 am Schwanz
q.x += uGang.x * sin(ph - hin * 5.2) * (0.12 + hin * hin); q.y += uGang.y * sin(ph - hin * 3.4) * (0.1 + hin * hin) + uGang.z * sin(ph - br * 2.4) * pow(br, 1.35) + uGang.w * aW.x * sin(ph - q.z * 2.0); q.z += uGang.w * 0.55 * aW.x * cos(ph - q.z * 2.0);
vec3 transformed = aO.xyz + (gwX * q.x + gwY * q.y + gwZ * q.z) * aO.w;
`;
const TIER_HAUT = /* glsl */ `
{ float gl = diffuseColor.a, fi = step(0.5, vW.w), nah = 1.0 - smoothstep(10.0, 24.0, length(vTerraWPos - cameraPosition) / (1.0 + 6.0 * (1.0 - fi))); diffuseColor.a = 1.0; vec3 q = vO;
  if (fi > 0.5) {
    float st = vF.y * smoothstep(0.3, 0.7, 0.5 + 0.5 * sin(q.z * mix(16.0, 34.0, fract(vF.y * 7.3)) + 1.5)); diffuseColor.rgb *= uTon[int(vF.w + 0.01)] * (1.0 - 0.75 * st); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.75, 0.78), 0.5 * smoothstep(0.03, -0.09, q.y));
    float au = length((q.yz - vec2(0.018, 0.345)) * vec2(1.0, 1.0)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.01), vec3(0.85), smoothstep(0.016, 0.022, au)), smoothstep(0.034, 0.028, au) * nah);
  } else { float k = terraNoise(q.xz * 13.0 + q.y * 5.0) * 0.6 + terraNoise(q.zx * 41.0) * 0.4; diffuseColor.rgb *= mix(1.0, 0.66 + 0.68 * k, nah); }
  diffuseColor.rgb *= mix(0.62, 1.0, vW.y); tRough = 0.36; gwSpec = 1.0; tSkyVis = 0.7 + 0.3 * vW.y; gwDuenn = 0.4 * (1.0 - vW.y);
  ${TIEFE} float dk = max(uNight, smoothstep(12.0, 30.0, ti)), linie = vF.z * smoothstep(0.03, 0.012, abs(q.y + 0.012)) * smoothstep(0.25, 0.5, abs(fract(q.z * 9.0) - 0.5)); totalEmissiveRadiance += (diffuseColor.rgb * (0.04 * dk + gl * (0.1 + 1.6 * dk)) + uTon[int(vF.w + 0.01)] * linie * (0.15 + 2.6 * dk)); }
`;
/** Fische und große Tiere. ton: acht Farben (uniform), gang: siehe oben */
export const tierStoff = (ton, gang) => gewand(base({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.4 }), { key: 'gw-tier', uniforms: { uGang: { value: new THREE.Vector4(...gang) }, uTon: ton }, vertexPars: TIER_PARS, vertexNormal: TIER_NORMAL, vertexBegin: TIER_BEGIN, fragmentPars: 'uniform vec3 uTon[8];\nvarying vec4 vW, vF;\nvarying vec3 vO;\n', fragmentColor: TIER_HAUT });

/**
 * Quallen: durchscheinende Glocken, die pumpen und im Dunkeln leuchten. aW.x: 0 Glocke, 1 Arm · aO: Ort, Größe · aV: Fahrt x, z, Phase, Ton. Sie werden vor der
 * Wasseroberfläche gezeichnet, darum sieht man sie auch von oben
 */
export const quallenStoff = (ton) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...atmo, ...meerU, uTon: ton },
  vertexShader: /* glsl */ `attribute vec4 aW, aO, aV; uniform vec3 uTon[8]; varying vec4 vQ; varying vec3 vN, vP, vC; ${STROM_GLSL}
void main() {
  float ph = uStromT * (1.5 + 0.6 * fract(aV.w * 7.3)) + aV.z, pu = 0.5 + 0.5 * sin(ph), gl = 1.0 - step(0.01, aW.x), arm = max(-position.y, 0.0); vec3 q = position;
  q.xz *= mix(1.0, 1.12 - 0.3 * pu * smoothstep(0.4, 0.0, q.y), gl); q.y *= mix(1.0, 0.84 + 0.26 * pu, gl); q.xz += aW.x * arm * (0.16 * vec2(sin(uStromT * 0.8 + aV.z + arm * 2.1 + position.x * 5.0), cos(uStromT * 0.7 + aV.z * 1.7 + arm * 1.8 + position.z * 5.0)) + 0.12 * terraDuenung(aO.xyz - vec3(0.0, arm * 2.0, 0.0)) - 0.3 * aV.xy);
  vec3 w = aO.xyz + q * aO.w; w.xz += aV.xy * position.y * aO.w * 0.35; vP = w; vN = normal; vC = uTon[int(fract(aV.w) * 7.99)]; vQ = vec4(gl, position.y, atan(position.z, position.x), pu); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`,
  fragmentShader: /* glsl */ `varying vec4 vQ; varying vec3 vN, vP, vC; ${ATMO_GLSL}${SEE_GLSL}
void main() {
  vec3 d = vP - cameraPosition; float l = length(d); vec3 v = d / l; float r = 1.0 - abs(dot(v, normalize(vN))), unten = uDive.x > 0.5 ? 1.0 : 0.0, ti = clamp((unten > 0.5 ? uDive.y : uSee.x) - vP.y, 0.0, 60.0), dk = max(uNight, smoothstep(6.0, 24.0, ti)), ri = 0.5 + 0.5 * sin(vQ.z * 8.0);
  float a = mix(0.4 * (1.0 - smoothstep(0.2, 2.2, -vQ.y)), 0.14 + 0.6 * r * r + 0.12 * ri * smoothstep(0.05, 0.35, vQ.y), vQ.x); vec3 c = vC * (uDiveCol * 2.4 + 0.10 * (1.0 - uNight)) + vC * dk * (0.35 + 1.3 * r * r + 0.55 * ri * vQ.x + 0.3 * vQ.w) * terraEigen(ti), T;
  if (unten > 0.5) { c = terraWater(c, vP) - terraWater(vec3(0.0), vP); a *= exp(-l * 0.03); } else { c = terraTiefe(c, ti, v, T); if (uLeidN > 0.5) c = terraFahneOben(c, vP.xz, ti, v); a *= T.g; }
  gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
