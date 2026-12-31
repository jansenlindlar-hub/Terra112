// Fernsicht: Relief bis zum Horizont, löst sich im Dunst auf.
//
// Mit der Bodenbibliothek trägt die Fernsicht dieselben Farben wie der Nahbereich in der Ferne
// (die Durchschnittsfarben der Foto-Materialien, nach derselben Klassen-Maske), dazu:
//   Schummerung   Geländeneigung aus dem vollen Höhenraster statt nur aus dem groben Netz
//   Wald          Kronendach, Ackerland in Schlägen (dieselbe Funktion wie nah), Siedlungen als
//                 erzeugte Parzellen mit Dächern, Gärten und Straßen (nachts mit Lichtern), Fels an
//                 Steilhängen, Schnee über der Schneegrenze
//   Luftbild      wenn vorhanden (features/imagery), als Grundfarbe
// Ohne Bibliothek (oder auf der einfachen Stufe): die gemalte Landbedeckung von früher.

import * as THREE from '../../../vendor/three.min.js';
import { patchMaterial } from '../atmosphere.js';
import { farView } from '../engine.js';
import { isPBR } from './common.js';
import { GROUND_LIB_GLSL } from './ground.js';
import { groundLib, LAYER } from './ground-library.js';

const FAR_VERTEX_PARS = 'uniform mat4 uFarProj;\n';
const FAR_PARS = /* glsl */ `
uniform vec3 uRingCenter;
uniform vec2 uRingFade;
`;
// Am Rand des geladenen Rings löst sich das Gelände im Horizontdunst auf (vor den Wolken, siehe terraAtmosphere).
const FAR_FINAL = 'tEdge = smoothstep(uRingFade.x, uRingFade.y, length(vTerraWPos.xz - uRingCenter.xz));\n';
const SNOW_LEGACY = 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.87, 0.93), uSnow * 0.8 * smoothstep(0.3, 0.6, terraNoise(vTerraWPos.xz * 0.004) + uSnow * 0.4));\n';

const FAR_PARS_LIB = /* glsl */ `
uniform sampler2D tClass;
uniform sampler2D tRelief;
uniform float uInvT;
${GROUND_LIB_GLSL}
vec3 fWN = vec3(0.0, 1.0, 0.0);
vec3 fAvg(int L) { return uLayerAvg[L].rgb * uLayerGain[L]; }

// Siedlung von weitem: Dächer auf Parzellen, dazwischen Gärten oder Höfe, Straßen um die Blöcke, bei
// Sonne ein Schlagschatten, nachts Lichter. Erzeugt – kein einzelnes Haus stimmt. dens 0…1: Dichte,
// big 1: Gewerbe (große flache Dächer), green: Anteil der Parzellen mit Garten. Verläuft zur
// Durchschnittsfarbe (und zu einem Schimmer), bevor die Parzellen kleiner als zwei Bildpunkte werden.
vec3 fTown(vec2 wp, float px, float dens, float big, float green, vec3 cGreen, vec3 cTrees, vec3 cYard, vec3 cStreet, out float glow) {
  float ang = floor(terraNoise(wp * 0.0017 + 3.0) * 5.0) * 0.31;          // je Viertel anders ausgerichtet
  float ca = cos(ang), sa = sin(ang);
  vec2 lot = mix(vec2(19.0, 25.0), vec2(46.0, 60.0), big);
  vec2 q = vec2(ca * wp.x - sa * wp.y, sa * wp.x + ca * wp.y) / lot;
  vec2 id = floor(q), f = fract(q);
  float h1 = terraHash(id), h2 = terraHash(id + 7.3), h3 = terraHash(id + 19.1);
  vec2 e = clamp(vec2(px) / lot, 0.03, 0.5);
  float ft = 1.0 - smoothstep(0.3, 0.75, px / lot.x);
  float sunK = (1.0 - uNight) * clamp(uSunGlint, 0.0, 1.0) * smoothstep(0.02, 0.2, uSunDir.y);

  // Straßen um Blöcke aus 4 × 3 Parzellen
  vec2 bf = fract(q / vec2(4.0, 3.0));
  vec2 st = 1.0 - smoothstep(vec2(0.17, 0.13) - e, vec2(0.17, 0.13) + e, min(bf, 1.0 - bf) * vec2(4.0, 3.0));
  float street = max(st.x, st.y);

  // Dach: ein Rechteck je Parzelle, jede zehnte bleibt frei
  float s = mix(0.85, 1.4, dens);
  vec2 hs = mix(vec2(0.2, 0.17), vec2(0.31, 0.29), vec2(h1, h3)) * s;
  vec2 c = 0.5 + (vec2(h2, h3) - 0.5) * 0.08;
  float has = step(0.1, h1);
  vec2 d = abs(f - c) - hs;
  float roof = has * (1.0 - smoothstep(-e.x, e.x, max(d.x, d.y)));
  vec3 roofC = big > 0.5
    ? (h2 < 0.45 ? vec3(0.27, 0.27, 0.28) : h2 < 0.8 ? vec3(0.42, 0.41, 0.4) : vec3(0.15, 0.15, 0.16))
    : (h2 < 0.5 ? vec3(0.34, 0.15, 0.105) : h2 < 0.85 ? vec3(0.27, 0.27, 0.28) : vec3(0.15, 0.15, 0.16));
  vec3 roofMean = big > 0.5 ? vec3(0.2985, 0.295, 0.298) : vec3(0.287, 0.192, 0.1745);
  vec2 sun = vec2(ca * uSunDir.x - sa * uSunDir.z, sa * uSunDir.x + ca * uSunDir.z);
  // Satteldach: die der Sonne zugewandte Hälfte heller
  roofC *= (0.82 + 0.36 * h3) * (1.0 + (1.0 - big) * step(h2, 0.85) * 0.24 * sign(f.x - c.x) * sun.x * sunK);
  // Schlagschatten des Hauses
  vec2 off = clamp(sun / max(uSunDir.y, 0.22) * mix(7.0, 11.0, h2) / lot, vec2(-0.45), vec2(0.45));
  vec2 d2 = abs(f + off - c) - hs;
  float shade = has * (1.0 - smoothstep(-e.x, e.x, max(d2.x, d2.y))) * (1.0 - roof) * sunK;

  float gOn = step(fract(h3 * 7.13 + h1 * 3.7), green);
  vec3 yard = mix(cYard * (0.85 + 0.3 * h2), mix(cGreen, cTrees, step(0.7, h2)) * (0.8 + 0.4 * h1), gOn);
  vec3 col = mix(yard, roofC, roof) * (1.0 - 0.32 * shade);
  col = mix(col, cStreet, street);

  float cov = 0.211 * s * s;
  vec3 meanC = mix(mix(mix(cYard, mix(cGreen, cTrees, 0.3), green), roofMean, cov), cStreet, 0.16) * (1.0 - 0.027 * sunK);

  // Lichter: ein Punkt an der Hauswand, die Straßen matt beleuchtet
  float r = max(0.13, e.x * 1.3);
  float litShare = 0.12 + 0.8 * uLit;
  vec2 lp = f - c - vec2((hs.x + 0.06) * sign(h2 - 0.5), 0.0);
  float gl = has * step(h3, litShare) * exp(-dot(lp, lp) / (r * r)) * 0.0169 / (r * r) + street * 0.035;
  // Weiter weg (Fassung 10): keine gleichmäßig glimmende Fläche, sondern einzelne Lichter – in Feldern, die mit der
  // Entfernung größer werden, damit jeder Punkt so groß bleibt, wie das Auge ihn noch trennt
  float mean = 0.048 * litShare + 0.0056, lv = max(log2(max(px, 1.0) * 2.6 / 24.0), 0.0), l0 = floor(lv), spark = 0.0;
  for (int k = 0; k < 2; k++) {
    float cs = 24.0 * exp2(l0 + float(k)); vec2 cq = wp / cs, ci = floor(cq), cf = fract(cq) - 0.5;
    float a1 = terraHash(ci + 3.1 + l0 + float(k)), a2 = terraHash(ci + 17.7), a3 = terraHash(ci + 41.3);
    float rr = 0.20 + 0.10 * a3;
    spark += step(a1, 0.30) * smoothstep(rr, rr * 0.35, length(cf - (vec2(a2, a3) - 0.5) * 0.5)) * (0.4 + 2.2 * a2 * a2) * (k == 0 ? 1.0 - (lv - l0) : lv - l0);
  }
  glow = mix(mean * (0.22 + 15.0 * spark), gl, ft);

  return mix(meanC, col, ft) * (0.9 + 0.2 * terraNoise(wp * 0.006 + 11.0));
}
`;

// Ersetzt <map_fragment>
const FAR_MAP = /* glsl */ `
vec3 fcol = texture2D(map, vMapUv).rgb;
float fWater = 0.0;
if (uGroundLib > 0.001) {
  vec2 wp = vTerraWPos.xz;
  vec2 dWx = dFdx(wp), dWy = dFdy(wp);
  float px = 0.5 * (length(dWx) + length(dWy));            // Meter je Bildpunkt
  float fine = 1.0 - smoothstep(6.0, 26.0, px);            // feine Muster nur, solange sie nicht flimmern
  float nA = terraNoise(wp * 0.0042), nB = terraNoise(wp * 0.0013 + 7.0), nC = terraNoise(wp * 0.021 + 3.0);

  // Schummerung: Neigung aus dem Höhenraster
  vec4 rl = texture2D(tRelief, vMapUv);
  vec2 slope = (rl.rg - 0.5) * 2.0;
  fWN = normalize(vec3(-slope.x, 1.0, -slope.y));
  float aaW = clamp(fwidth(rl.a) * 0.8, 0.02, 0.3);
  fWater = smoothstep(0.5 - aaW, 0.5 + aaW, rl.a);

  // Klassen leicht verzogen lesen, Bewuchs gegen eine Rauschschwelle entscheiden (wie nah)
  vec2 warp = (vec2(terraNoise(wp * 0.011 + 5.0), terraNoise(wp * 0.011 + 71.0)) - 0.5) * 70.0;
  vec2 cuv = clamp(vMapUv + warp * uInvT, 0.0, 0.9999);
  vec4 cls = texture2D(tClass, cuv);
  float kind = floor(texelFetch(tClass, ivec2(cuv * vec2(textureSize(tClass, 0))), 0).a * 7.96875 + 0.02);
  float thr = 0.07 + 0.86 * smoothstep(0.26, 0.74, 0.45 * nA + 0.35 * nC + 0.2 * terraNoise(wp * 0.07));
  float vegSum = cls.r + cls.g + cls.b;
  float isWork = step(5.5, kind) * step(kind, 6.5);
  float halls = isWork * smoothstep(0.05, 0.11, cls.r);       // Gewerbe trägt eine kleine Marke im Rasen-Anteil (data/build/ground.js)
  // Freies Land ist in der Fernsicht immer bewachsen gemalt; was an Flächengrenzen darunter fällt, ist
  // nur die Mischung zweier Rasterpunkte (rund 50 m) – ohne die Untergrenze entstünden kahle Säume.
  float vegAmt = max(min(vegSum, 1.0) - 0.16 * isWork, kind < 0.5 ? 0.92 : 0.0);
  float vegOn = smoothstep(thr - 0.12, thr + 0.12, vegAmt);
  vec3 share = cls.rgb / max(vegSum, 0.001);
  share *= share;
  share /= max(share.r + share.g + share.b, 0.001);
  float steep = 1.0 - smoothstep(0.64, 0.8, fWN.y);

  vec3 vegTint = uVegTint * mix(vec3(1.1, 1.04, 0.8), vec3(0.88, 0.98, 0.96), nB) * (0.9 + 0.2 * nA);
  float cn = 0.6 * terraNoise(wp * 0.019) + 0.4 * mix(0.5, terraNoise(wp * 0.11 + 9.0), fine);
  vec3 forestFloor = mix(fAvg(${LAYER.forest}), uForestTint.rgb, uForestTint.a);
  vec3 cForest = mix(forestFloor, uCanopy.rgb * (0.66 + 0.68 * cn), uCanopy.a);
  vec3 cVeg = (fAvg(${LAYER.lawn}) * share.r + fAvg(${LAYER.meadow}) * share.g) * vegTint + cForest * share.b;

  vec3 cBase;
  float townGlow = 0.0;
  if (kind < 0.5) cBase = fAvg(${LAYER.soil});
  else if (kind < 1.5) {
    vec2 fr;
    vec4 field = terraField(wp, (nC - 0.5) * 0.9, px, fr);
    float lanes = smoothstep(0.86, 0.97, cos(fr.x * 0.349)) * (1.0 - smoothstep(0.5, 1.6, px));
    vec3 crop = mix(mix(uCropGreen, uCropGrain, field.z), vec3(0.17, 0.12, 0.078), field.y) * field.w * (1.0 - 0.3 * lanes);
    cBase = mix(fAvg(${LAYER.meadow}) * vegTint, crop, field.x);
  }
  else if (kind < 2.5) cBase = fAvg(${LAYER.sand});
  else if (kind < 3.5) cBase = fAvg(${LAYER.rock});
  else if (kind < 4.5) cBase = fAvg(${LAYER.snow}) * vec3(0.86, 0.94, 1.0);
  else if (kind < 5.5) cBase = fAvg(${LAYER.ballast}) * vec3(0.78, 0.74, 0.7);
  else if (kind < 6.5) {
    // Höfe, Rollfelder: helles Grau; Gewerbe: Hallen
    vec3 plain = mix(fAvg(${LAYER.asphaltWorn}), fAvg(${LAYER.concrete}), 0.42) * (0.85 + 0.3 * mix(0.5, terraNoise(wp * 0.09 + 80.0), fine));
    float gl;
    vec3 town = fTown(wp, px, 0.8, 1.0, 0.12, fAvg(${LAYER.lawn}) * vegTint, cForest, plain, fAvg(${LAYER.asphalt}), gl);
    cBase = mix(plain, town, halls);
    townGlow = gl * halls * 0.6;
  }
  else {
    cBase = fTown(wp, px, terraNoise(wp * 0.0011 + 40.0), 0.0, clamp(0.25 + cls.r * 1.6, 0.0, 0.92), fAvg(${LAYER.lawn}) * vegTint, cForest,
      fAvg(${LAYER.pavers}), mix(fAvg(${LAYER.pavers}), fAvg(${LAYER.asphalt}), 0.6), townGlow);
  }
  vec3 lcol = mix(cBase, cVeg, vegOn);
  lcol = mix(lcol, fAvg(${LAYER.rock}), steep * step(kind, 4.5));
#ifdef TERRA_IMAGERY
  // Luftbild als Grundfarbe; die Klassen liefern nur noch die feine Körnung
  vec3 img = texture2D(tImagery, vMapUv).rgb * 0.9;
  const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
  lcol = img * mix(1.0, clamp(dot(lcol, LUMA) / max(dot(mix(cBase, cVeg, 0.5), LUMA), 0.02), 0.6, 1.5), 0.35 * fine);
#endif
  // Täler dunkler, Rücken heller – macht das Relief lesbar, auch bei hohem Sonnenstand
  lcol *= 1.0 - 0.34 * clamp((rl.b - 0.5) * 2.0, -1.0, 1.0) - 0.22 * steep;
  // Schnee: vom Wetter und dauerhaft über der Schneegrenze
  float snowK = uSnow * 0.85 * smoothstep(0.3, 0.6, nA + uSnow * 0.4);
  float alpine = smoothstep(-130.0, 170.0, vTerraWPos.y - uSnowLine + (nA - 0.5) * 320.0) * smoothstep(0.5, 0.72, fWN.y);
  lcol = mix(lcol, fAvg(${LAYER.snow}) * vec3(0.97, 1.0, 1.05), max(snowK, alpine));
  // Wasser: dunkel, darauf der Himmel (wie nah auf der einfachen Stufe)
  vec3 wV = normalize(cameraPosition - vTerraWPos);
  float fres = 0.03 + 0.97 * pow(1.0 - max(wV.y, 0.0), 5.0);
  vec3 wR = reflect(-wV, vec3(0.0, 1.0, 0.0));
  vec3 skyR = mix(terraFogColor(normalize(vec3(wR.x, 0.02, wR.z))), uZenithColor, pow(clamp(wR.y, 0.0, 1.0), 0.55));
  lcol = mix(lcol, vec3(0.008, 0.05, 0.066), fWater);
  totalEmissiveRadiance += fWater * skyR * fres * mix(0.6, 0.92, uNight) * uGroundLib * (1.0 - uMirror);
  tMirror = fWater * uGroundLib;
  totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * (townGlow * (1.0 - vegOn) * (1.0 - fWater) * uNight * 1.35 * uGroundLib);
  fWN = normalize(mix(fWN, vec3(0.0, 1.0, 0.0), fWater));
  fcol = mix(fcol, lcol, uGroundLib);
} else {
  fcol = mix(fcol, vec3(0.84, 0.87, 0.93), uSnow * 0.8 * smoothstep(0.3, 0.6, terraNoise(vTerraWPos.xz * 0.004) + uSnow * 0.4));
}
diffuseColor.rgb *= fcol;
`;

export const farRing = { uRingCenter: { value: new THREE.Vector3() }, uRingFade: { value: new THREE.Vector2(30000, 40000) } };

/**
 * Material einer Fernsicht-Kachel.
 * @param {THREE.Texture} colorTex gemalte Landbedeckung (Rückfall)
 * @param {object} [o] { classTex, reliefTex, imageryTex, tileSize } – für die Foto-Darstellung
 */
export function createFarMaterial(colorTex, o = {}) {
  const lib = isPBR() && !!o.classTex && !!o.reliefTex;
  const aerial = lib && !!o.imageryTex;
  const mat = new THREE.MeshLambertMaterial({ map: colorTex });
  const uniforms = { ...farRing, ...farView };
  if (lib) Object.assign(uniforms, { tClass: { value: o.classTex }, tRelief: { value: o.reliefTex }, uInvT: { value: 1 / (o.tileSize || 26000) } }, groundLib.uniforms);
  if (aerial) uniforms.tImagery = { value: o.imageryTex };
  patchMaterial(mat, {
    key: 'terra-far' + (lib ? '-lib' : '') + (aerial ? '-aerial' : ''), uniforms, vertexPars: FAR_VERTEX_PARS, vertexMain: 'gl_Position = uFarProj * mvPosition;\n',
    fragmentFinal: FAR_FINAL,
    fragmentPars: (aerial ? '#define TERRA_IMAGERY\nuniform sampler2D tImagery;\n' : '') + FAR_PARS + (lib ? FAR_PARS_LIB : ''),
    ...(lib
      ? { fragmentMap: FAR_MAP, fragmentNormal: 'normal = normalize(mix(normal, (viewMatrix * vec4(fWN, 0.0)).xyz, uGroundLib));\n' }
      : { fragmentColor: SNOW_LEGACY }),
  });
  mat.userData.uniforms = uniforms;
  return mat;
}
