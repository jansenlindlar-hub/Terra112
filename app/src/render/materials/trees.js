// Bäume: Rinde und Laub der 3D-Bäume, Bildflächen für die Ferne – alle im Wind, alle im selben Dunst.
// Nah und fern blenden über ein Punktraster ineinander: Jeder Baum wechselt an seiner eigenen
// Entfernung (uTreeLod.x mal 0,85…1,15), und wo die Bildfläche einen Bildpunkt freigibt, zeichnet
// ihn der 3D-Baum – nie beide, nie keiner.

import * as THREE from '../../../vendor/three.min.js';
import { patchMaterial } from '../atmosphere.js';
import { base, key } from './common.js';

/** Übergang nah ↔ fern: x = mittlere Wechselentfernung in Metern (0 = nur Bildflächen). */
export const treeLod = { uTreeLod: { value: new THREE.Vector2(0, 1) } };

const BAND = '12.0';
// 0 = 3D-Baum, 1 = Bildfläche
const FADE = /* glsl */ `
float terraTreeFade(vec3 worldBase, float seed) {
  if (uTreeLod.x <= 0.0) return 1.0;
  float d = length(cameraPosition.xz - worldBase.xz);
  return clamp((d - uTreeLod.x * (0.85 + 0.3 * seed)) / ${BAND} + 0.5, 0.0, 1.0);
}
`;
const DITHER = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';

// ───────────────────────────────────────────────────── Bildflächen ──

const BILLBOARD_VERTEX_PARS = /* glsl */ `
attribute vec4 aTree;    // Fuß (x, y, z), Höhe
attribute vec4 aTree2;   // Kronenradius, Art, Zufallswert, Drehung
attribute vec3 aTint;
uniform float uGrow;
uniform float uTime;
uniform float uWind;
uniform vec3 uSunDir;
uniform vec2 uTreeLod;
varying vec2 vAtlasUv;
varying vec3 vTint;
varying float vFade;
${FADE}
`;
// Senkrechte Fläche: dreht sich um die Hochachse zur Kamera (im Schattendurchlauf zur Sonne).
// Waagerechte Fläche: die Krone von oben.
const BILLBOARD_VERTEX_BEGIN = /* glsl */ `
vec3 tBase = aTree.xyz;
float tH = aTree.w * uGrow, tR = aTree2.x;
vec3 tWorld = (modelMatrix * vec4(tBase, 1.0)).xyz;
vec2 tTo = cameraPosition.xz - tWorld.xz;
float tLen = max(length(tTo), 0.001);
vec2 tSide = vec2(tTo.y, -tTo.x) / tLen;
float tPh = aTree2.z * 6.2831 + tWorld.x * 0.05;
vec2 tSway = vec2(sin(uTime * 1.1 + tPh), cos(uTime * 0.87 + tPh * 1.3)) * 0.011 * aTree.w * uWind;
vec3 transformed;
vec3 tNormal;
float tCol = floor(aTree2.y + 0.5);
float tFlip = aTree2.z > 0.5 ? -1.0 : 1.0;
if (position.z < 0.5) {
  transformed = tBase + vec3(tSide.x * position.x * tR, position.y * tH, tSide.y * position.x * tR);
  transformed.xz += tSway * position.y * position.y;
  vAtlasUv = vec2((tCol + 0.5 + position.x * tFlip * 0.492) / ${'8.0'}, 0.004 + position.y * 0.488);
  // beleuchtet wie eine Kugel, nicht wie ein Brett
  tNormal = vec3(tSide.x * position.x * 0.85 + tTo.x / tLen * 0.5, position.y * 1.25 - 0.15, tSide.y * position.x * 0.85 + tTo.y / tLen * 0.5);
} else {
  float tSpin = aTree2.w, tc = cos(tSpin), ts = sin(tSpin);
  vec2 tp = vec2(position.x * tc - position.y * ts, position.x * ts + position.y * tc);
  transformed = tBase + vec3(tp.x * tR, tH * (tCol > 2.5 && tCol < 3.5 ? 0.3 : 0.6), tp.y * tR);
  transformed.xz += tSway * 0.4;
  vAtlasUv = vec2((tCol + 0.5 + position.x * 0.492) / ${'8.0'}, 0.748 + position.y * 0.244);
  tNormal = vec3(tp.x * 0.5, 1.0, tp.y * 0.5);
}
vTint = aTint * aTint;
vFade = terraTreeFade(tWorld, aTree2.z);
`;
// ein Stück zur Sonne geneigt: Laub streut Licht, und der Stamm in der Bildmitte bekäme sonst nie Seitenlicht
const BILLBOARD_VERTEX_MAIN = 'vNormal = normalize((viewMatrix * vec4(normalize(tNormal) + uSunDir * 0.35, 0.0)).xyz);\n';
const BILLBOARD_PARS = /* glsl */ `
uniform sampler2D tAtlas;
uniform float uAtlasGain;
varying vec2 vAtlasUv;
varying vec3 vTint;
varying float vFade;
`;
const BILLBOARD_COLOR = /* glsl */ `
{
  vec4 at = texture2D(tAtlas, vAtlasUv);
  diffuseColor.rgb = at.rgb * uAtlasGain * vTint;
  // Gegenlicht scheint durchs Laub – wie bei den 3D-Bäumen, damit beide gleich hell sind
  totalEmissiveRadiance += diffuseColor.rgb * uSunColor * max(dot(-normalize(vNormal), normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz)), 0.0) * 0.3 * step(1.5, uAtlasGain);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94), uSnow * 0.55 * smoothstep(0.2, 0.55, at.g * uAtlasGain * 0.5));
  // feines Geäst verliert in den Mipmaps an Deckung: mit der Entfernung ausgleichen, sonst verschwinden kahle Bäume
  float tFar = smoothstep(50.0, 420.0, length(vTerraWPos - cameraPosition));
  diffuseColor.a = min(1.0, at.a * (1.0 + 2.4 * tFar)) * step(${DITHER}, vFade - 0.001);
}
`;

/** Fernbilder der Bäume einer Kachel. atlas/gain sind geteilte Uniforms aus render/trees.js. */
export function createBillboardMaterial(atlas, gain) {
  const uniforms = { uGrow: { value: 0 }, tAtlas: atlas, uAtlasGain: gain, ...treeLod };
  const mat = new THREE.MeshLambertMaterial({ alphaTest: 0.3, side: THREE.DoubleSide, alphaToCoverage: true });
  patchMaterial(mat, {
    key: 'terra-tree-far', uniforms,
    vertexPars: BILLBOARD_VERTEX_PARS, vertexBegin: BILLBOARD_VERTEX_BEGIN, vertexMain: BILLBOARD_VERTEX_MAIN,
    fragmentPars: BILLBOARD_PARS, fragmentColor: BILLBOARD_COLOR,
    // Kronen werden wie Kugeln beleuchtet, egal von welcher Seite man die Fläche sieht
    fragmentNormal: 'normal = normalize(vNormal);\n',
  });
  mat.userData.uniforms = uniforms;
  mat.userData.sharedMap = true;
  return mat;
}

/** Schatten der Fernbilder: dieselbe Geometrie, zur Sonne gedreht. */
export function createBillboardDepthMaterial(atlas) {
  const mat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  const uniforms = { uGrow: { value: 1 }, uTime: { value: 0 }, uWind: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, tAtlas: atlas, ...treeLod };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + BILLBOARD_VERTEX_PARS)
      .replace('#include <begin_vertex>', BILLBOARD_VERTEX_BEGIN);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tAtlas;\nvarying vec2 vAtlasUv;\nvarying float vFade;\n')
      .replace('#include <alphatest_fragment>', 'if (texture2D(tAtlas, vAtlasUv).a < 0.4 || vFade < 0.5) discard;\n');
  };
  mat.customProgramCacheKey = () => 'terra-tree-far-depth';
  mat.userData.shared = true;
  return mat;
}

// ───────────────────────────────────────────────────── 3D-Bäume ──

const NEAR_VERTEX_PARS = /* glsl */ `
attribute vec2 aWind;    // wie stark sich die Stelle mit dem Stamm biegt, wie stark sie flattert
attribute float aSeed;
uniform float uTime;
uniform float uWind;
uniform vec2 uTreeLod;
varying float vFade;
${FADE}
`;
const NEAR_VERTEX_BEGIN = /* glsl */ `
vec3 transformed = vec3(position);
vec3 tWorld = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
float tPh = aSeed * 6.2831 + tWorld.x * 0.05;
// der Stamm biegt sich als Ganzes, Äste und Laub flattern
transformed.xz += vec2(sin(uTime * 1.1 + tPh), cos(uTime * 0.87 + tPh * 1.3)) * 0.16 * aWind.x * uWind;
transformed += vec3(sin(uTime * 3.3 + position.y * 1.7 + tPh), sin(uTime * 2.7 + position.x * 1.9 + tPh) * 0.6, cos(uTime * 3.9 + position.z * 1.8 + tPh)) * 0.045 * aWind.y * uWind;
vFade = terraTreeFade(tWorld, aSeed);
`;
const NEAR_DISCARD = `if (${DITHER} < vFade) discard;\n`;

/** Rinde der 3D-Bäume. */
export function createBarkMaterial(map, normalMap) {
  const mat = base({ map, normalMap: normalMap || null, roughness: 0.94 });
  if (normalMap) mat.normalScale = new THREE.Vector2(1.1, 1.1);
  patchMaterial(mat, {
    key: key('terra-tree-bark'), uniforms: { ...treeLod },
    vertexPars: NEAR_VERTEX_PARS, vertexBegin: NEAR_VERTEX_BEGIN,
    fragmentPars: 'varying float vFade;\n',
    fragmentColor: NEAR_DISCARD + 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94), uSnow * 0.3 * smoothstep(0.2, 0.9, normalize(vNormal).y * 0.5 + 0.5));\n',
  });
  mat.userData.shared = true;
  return mat;
}

/** Laub der 3D-Bäume: Zweigbilder; leafMean ist die mittlere Farbe des Fotos – der Baum bringt seine eigene mit. */
export function createLeafMaterial(map, leafMean) {
  const mat = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, alphaToCoverage: true });
  mat.color.setRGB(1 / leafMean.x, 1 / leafMean.y, 1 / leafMean.z);
  patchMaterial(mat, {
    key: 'terra-tree-leaf', uniforms: { ...treeLod },
    vertexPars: NEAR_VERTEX_PARS, vertexBegin: NEAR_VERTEX_BEGIN,
    fragmentPars: 'varying float vFade;\n',
    fragmentColor: NEAR_DISCARD + /* glsl */ `
{
  // Gegenlicht scheint durchs Laub; Schnee bleibt oben liegen
  vec3 tN = normalize(vNormal);
  vec3 tSun = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
  totalEmissiveRadiance += diffuseColor.rgb * uSunColor * max(dot(-tN, tSun), 0.0) * 0.3;
  vec3 tUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94), uSnow * 0.6 * smoothstep(0.1, 0.7, dot(tN, tUp)));
}
`,
    fragmentNormal: 'normal = normalize(vNormal);\n',
  });
  mat.userData.shared = true;
  return mat;
}

export function createLeafDepthMaterial(map) {
  const mat = new THREE.MeshDepthMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide });
  mat.userData.shared = true;
  return mat;
}
