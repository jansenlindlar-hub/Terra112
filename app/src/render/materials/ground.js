// Boden: Asphalt, Gehwege, Pflaster, Wiesen, Wald, Acker, Fels – und Wasser mit bewegter Oberfläche.
//
// Wo was liegt, sagen zwei Masken aus dem Worker (data/build/ground.js):
//   tMask   Straßen, Wasser, Wege als Distanzfelder – daraus entstehen scharfe Kanten
//   tClass  Landbedeckung: Anteile Rasen/Wiese/Wald und die Art des Untergrunds
// Wie es aussieht, kommt aus fotografierten Materialien (ground-library.js). Fehlt die
// Bibliothek, lädt sie noch oder läuft die einfache Stufe, zeichnet der Shader den Boden
// prozedural – derselbe Shader, per uGroundLib überblendet.
//
// Gekachelt wird im Weltraster (Meter), in zwei Maßstäben: die feine Kachel für die Nähe, eine
// gut fünfmal größere, gedrehte moduliert sie und trägt die Struktur in die Ferne. Dahinter
// mitteln die Mipmaps alles zur Durchschnittsfarbe – nichts flimmert, nichts wiederholt sich sichtbar.

import * as THREE from '../../../vendor/three.min.js';
import { patchMaterial } from '../atmosphere.js';
import { base, key, isPBR } from './common.js';
import { groundLib, GROUND_LAYERS, LAYER } from './ground-library.js';

/** Kantenlänge der Klassen-Maske je Qualitätsstufe (0 = keine, einfache Stufe). */
export const groundClassSize = (tierId) => (tierId === 'low' ? 0 : 512);

const PARS = /* glsl */ `
uniform sampler2D tMask;
#ifdef TERRA_LIGHT
uniform sampler2D tLight;
#endif
uniform float uReveal;
float tSpecOcc = 1.0;   // wie viel Himmel sich im Boden spiegelt: trocken wenig (die Häuser verdecken ihn), nass und im Wasser viel
`;

/** Uniforms der Bodenbibliothek und Gemeinsames von Nah- und Fernsicht (siehe far.js). */
export const GROUND_LIB_GLSL = /* glsl */ `
uniform highp sampler2DArray tGroundColor;
uniform highp sampler2DArray tGroundNR;
uniform float uGroundLib;
uniform vec4 uLayerScale[${GROUND_LAYERS}];
uniform vec4 uLayerAvg[${GROUND_LAYERS}];
uniform vec3 uLayerGain[${GROUND_LAYERS}];
uniform vec3 uVegTint;
uniform vec4 uForestTint;
uniform vec3 uCropGrain;
uniform vec3 uCropGreen;
uniform float uCropBare;
uniform vec4 uCanopy;
uniform float uSnowLine;

// Ackerland: Die Fläche ist kartiert – Schläge und Frucht sind erzeugt (in der Welt verankert,
// deshalb nah und fern dieselben). Liefert x = im Feld (0 am Rain), y = offener Acker,
// z = Getreide, w = Helligkeit des Schlags; fr = Koordinaten längs und quer zu den Saatreihen.
vec4 terraField(vec2 p, float jitter, float px, out vec2 fr) {
  fr = vec2(0.94 * p.x + 0.342 * p.y, -0.342 * p.x + 0.94 * p.y);
  vec2 fc = fr / vec2(68.0, 215.0);
  fc.y += 0.5 * terraHash(vec2(floor(fc.x), 3.0));
  vec2 cell = floor(fc), ff = fract(fc);
  float crop = terraHash(cell + 3.7);
  float rim = min(min(ff.x, 1.0 - ff.x) * 68.0, min(ff.y, 1.0 - ff.y) * 215.0);
  float bare = step(crop, uCropBare);
  return vec4(smoothstep(0.5, 1.6 + px, rim + jitter), bare, step(0.62, crop) * (1.0 - bare), 0.82 + 0.36 * terraHash(cell + 19.1));
}
`;

const PARS_LIB = /* glsl */ `
uniform sampler2D tClass;
uniform float uInvT;
uniform sampler2D tWaterN;
uniform float uWind;
${GROUND_LIB_GLSL}
vec3 gCol; vec2 gNrm; float gRough; float gAO; float gHeight; float gSum;
vec4 gImg = vec4(0.0);    // Luftbild: rgb Farbe an dieser Stelle, a = wie stark sie gilt

// Eine Lage aufnehmen. tint.rgb färbt; mit tint.a wird stattdessen umgefärbt (nur die Helligkeit des Fotos bleibt).
// img: Anteil, zu dem das Luftbild die Farbe stellt (1 bei gewachsenem Boden, 0 bei Gebautem).
void gLayer(int L, float w, vec4 tint, float img, vec2 p, vec2 dx, vec2 dy, float detail) {
  if (w < 0.004) return;
  vec4 sc = uLayerScale[L];
  vec4 av = uLayerAvg[L];
  float fl = float(L);
  vec2 uv = p * sc.xy;
  vec4 c1 = textureGrad(tGroundColor, vec3(uv, fl), dx * sc.xy, dy * sc.xy);
  // zweiter Maßstab, gedreht; bei gebauten Mustern (Pflaster) unscharf, damit keine Riesensteine entstehen
  vec2 k2 = sc.xy * 0.173;
  float blur = 1.0 + 7.0 * sc.z;
  vec3 c2 = textureGrad(tGroundColor, vec3(vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y) * k2 + 0.31, fl),
    vec2(0.8 * dx.x - 0.6 * dx.y, 0.6 * dx.x + 0.8 * dx.y) * k2 * blur, vec2(0.8 * dy.x - 0.6 * dy.y, 0.6 * dy.x + 0.8 * dy.y) * k2 * blur).rgb;
  vec3 col = c1.rgb * mix(vec3(1.0), c2 / max(av.rgb, vec3(0.012)), 0.62);
  const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
  float lum = dot(col, LUMA) / max(dot(av.rgb, LUMA), 0.012);
  col = mix(col * uLayerGain[L] * tint.rgb, tint.rgb * lum, tint.a);
  col = mix(col, gImg.rgb * mix(1.0, lum, 0.8), gImg.a * img);
  vec4 nr = vec4(0.5, 0.5, av.a, 1.0);
  if (detail > 0.004) nr = mix(nr, textureGrad(tGroundNR, vec3(uv, fl), dx * sc.xy, dy * sc.xy), detail);
  // an der Grenze zweier Materialien setzt sich durch, was höher steht: Steine vor Fugen, Halme vor Erde
  float ww = w * mix(1.0, 0.2 + 1.6 * c1.a, 4.0 * w * (1.0 - w));
  gCol += ww * col; gNrm += ww * (nr.xy * 2.0 - 1.0); gRough += ww * nr.z; gAO += ww * nr.w; gHeight += ww * c1.a; gSum += ww;
}
`;

// ── Masken lesen: Straße, Gehweg, Bordstein, Weg, Wasser, Ufer
const MASKS = /* glsl */ `
vec3 gcol = texture2D(map, vMapUv).rgb;
vec3 mk = texture2D(tMask, vMapUv).rgb;
vec2 wp = vTerraWPos.xz;
float camDist = length(vTerraWPos - cameraPosition);
float near1 = 1.0 - smoothstep(25.0, 140.0, camDist);
float near2 = 1.0 - smoothstep(120.0, 700.0, camDist);
float n1 = terraNoise(wp * 1.7);
float n2 = terraNoise(wp * 0.07);
float n3 = terraNoise(wp * 0.33 + 17.0);
float n4 = terraNoise(wp * 7.0);

float aaR = clamp(fwidth(mk.r) * 0.8, 0.012, 0.25);
float road = smoothstep(0.5 - aaR, 0.5 + aaR, mk.r);
float walk = smoothstep(0.24 - aaR, 0.24 + aaR, mk.r) * (1.0 - road);
float curb = smoothstep(0.42, 0.5, mk.r) * (1.0 - road);
float aaB = clamp(fwidth(mk.b) * 0.8, 0.012, 0.25);
float path = smoothstep(0.5 - aaB, 0.5 + aaB, mk.b);
float aaG = clamp(fwidth(mk.g) * 0.8, 0.012, 0.25);
float water = smoothstep(0.5 - aaG, 0.5 + aaG, mk.g) * (1.0 - road) * (1.0 - path);
float shore = smoothstep(0.29, 0.5, mk.g) * (1.0 - water) * (1.0 - road);     // nasser Saum direkt am Wasser
float beach = smoothstep(0.02, 0.3, mk.g) * (1.0 - water);                    // Uferzone, etwa 12 m
float hard = max(road, max(walk, path));
`;

// ── Prozedurale Darstellung (einfache Stufe; Rückfall, solange die Bibliothek fehlt)
const PROCEDURAL = /* glsl */ `
// Wiese, Feld, Wald: feine Körnung und Flecken, damit die Fläche aus der Nähe nicht gemalt wirkt
float blades = (n4 - 0.5) * 0.22 * near1 + (n1 - 0.5) * 0.16 * near2;
gcol *= 0.92 + 0.14 * n2 + blades + 0.1 * (n3 - 0.5);
gcol = mix(gcol, gcol * vec3(1.06, 1.02, 0.86), smoothstep(0.55, 0.8, n3) * 0.35);

// Wege und Plätze: Kies / Pflaster
vec2 pv = wp / 0.9;
float joints = max(step(fract(pv.x + 0.5 * floor(pv.y)), 0.05), step(fract(pv.y), 0.06)) * near1;
vec3 paving = vec3(0.33, 0.31, 0.27) * (0.86 + 0.2 * n1 + 0.1 * n3) * (1.0 - joints * 0.22);
gcol = mix(gcol, paving, path * 0.92);
// Gehweg mit Plattenfugen und Bordstein
vec2 sv = wp / 0.62;
float slabs = max(step(fract(sv.x), 0.045), step(fract(sv.y), 0.045)) * near1;
vec3 sidewalk = vec3(0.26, 0.255, 0.245) * (0.88 + 0.16 * n1 + 0.1 * n3) * (1.0 - slabs * 0.25);
gcol = mix(gcol, sidewalk, walk * 0.9);
gcol = mix(gcol, vec3(0.36, 0.36, 0.35), curb * 0.7 * near2);
// Asphalt: Körnung, Flicken, feine Risse
float patches = smoothstep(0.52, 0.6, terraNoise(wp * 0.05 + 40.0));
float cracks = (1.0 - smoothstep(0.0, 0.035, abs(terraNoise(wp * 0.45 + 7.0) - 0.5))) * near1;
vec3 asphalt = vec3(0.052, 0.054, 0.06) * (0.82 + 0.3 * n4 * near1 + 0.16 * n1 + 0.12 * n2) * (1.0 - patches * 0.22) * (1.0 - cracks * 0.45);
gcol = mix(gcol, asphalt, road);
`;

// ── Foto-Materialien nach Landbedeckung; überblendet die prozedurale Darstellung
const PHOTO = /* glsl */ `
float dryRough = mix(0.96, 0.82, hard);
vec2 gN = vec2(0.0);
float gH = 0.5;
float urbanK = 0.0;
if (uGroundLib > 0.001) {
  vec2 dWx = dFdx(wp), dWy = dFdy(wp);
  float detail = 1.0 - smoothstep(110.0, 380.0, camDist);
  float nLow = terraNoise(wp * 0.011 + 7.0);

  // Klassen leicht verzogen lesen: Grenzen folgen dann nicht dem Texelraster
  vec2 warp = (vec2(terraNoise(wp * 0.21 + 5.0), terraNoise(wp * 0.21 + 71.0)) - 0.5) * 3.2 + (vec2(n1, n4) - 0.5) * 0.45;
  vec2 cuv = clamp(vMapUv + warp * uInvT, 0.0, 0.9999);
  vec4 cls = texture2D(tClass, cuv);
  float kind = floor(texelFetch(tClass, ivec2(cuv * vec2(textureSize(tClass, 0))), 0).a * 7.96875 + 0.02);
  urbanK = step(4.5, kind);

  // Bewuchs: Der Anteil wird gegen eine Rauschschwelle entschieden – Flecken statt Schleier
  float thr = 0.07 + 0.86 * smoothstep(0.26, 0.74, 0.5 * n2 + 0.3 * n3 + 0.2 * n1);
  float vegSum = cls.r + cls.g + cls.b;
  float vegOn = smoothstep(thr - 0.07, thr + 0.07, min(vegSum, 1.0));
  vec3 share = cls.rgb / max(vegSum, 0.001);
  share *= share;
  share /= max(share.r + share.g + share.b, 0.001);
  float steep = (1.0 - smoothstep(0.64, 0.8, normalize(vTerraN).y)) * (1.0 - urbanK);

  float wWalk = walk * urbanK;                       // Gehweg nur, wo gebaut ist – draußen wächst das Bankett zu
  float wPath = path * (1.0 - road) * (1.0 - wWalk);
  float wNat = max(1.0 - road - wWalk - wPath, 0.0);
  vec4 plain = vec4(vec3(0.94 + 0.12 * nLow), 0.0);
  vec4 veg = vec4(uVegTint * mix(vec3(1.1, 1.04, 0.8), vec3(0.88, 0.98, 0.96), nLow) * (0.9 + 0.2 * n2), 0.0);

  gCol = vec3(0.0); gNrm = vec2(0.0); gRough = 0.0; gAO = 0.0; gHeight = 0.0; gSum = 0.0;
#ifdef TERRA_IMAGERY
  // Luftbild: trägt die Farbe der Landschaft. Aus der Nähe gewinnen die Materialien an Eigenfarbe
  // (das Bild hat nur etwa 10 m je Bildpunkt); in der Stadt bleibt Gebautes bei seiner Farbe.
  gImg = vec4(texture2D(tImagery, vMapUv).rgb * 0.9, mix(0.5, 0.92, smoothstep(40.0, 320.0, camDist)) * (1.0 - urbanK));
#endif
  if (road > 0.004) {
    // neuer Asphalt, in großen Flecken von rissigem abgelöst
    float worn = smoothstep(0.46, 0.6, 0.65 * terraNoise(wp * 0.031 + 40.0) + 0.35 * n2);
    gLayer(${LAYER.asphalt}, road * (1.0 - worn), plain, 0.0, wp, dWx, dWy, detail);
    gLayer(${LAYER.asphaltWorn}, road * worn, plain, 0.0, wp, dWx, dWy, detail);
  }
  gLayer(${LAYER.pavers}, wWalk, plain, 0.0, wp, dWx, dWy, detail);
  if (wPath > 0.004) {
    // Plätze und Gassen in der Stadt: Kopfsteinpflaster; im Wald Erde; sonst Kies
    float inWood = smoothstep(0.35, 0.65, cls.b) * (1.0 - urbanK);
    gLayer(${LAYER.cobble}, wPath * urbanK, plain, 0.0, wp, dWx, dWy, detail);
    gLayer(${LAYER.soil}, wPath * inWood, vec4(0.8, 0.76, 0.72, 0.0), 1.0, wp, dWx, dWy, detail);
    gLayer(${LAYER.gravel}, wPath * (1.0 - urbanK) * (1.0 - inWood), plain, 0.0, wp, dWx, dWy, detail);
  }
  // Uferzone: draußen liegt am Wasser Kies statt Wiese
  float wBeach = wNat * beach * (1.0 - urbanK) * smoothstep(0.25, 0.6, beach + (n3 - 0.5) * 0.5);
  wNat -= wBeach;
  gLayer(${LAYER.gravel}, wBeach, vec4(0.74, 0.72, 0.68, 0.0), 0.0, wp, dWx, dWy, detail);
  if (wNat > 0.004) {
    float wv = wNat * vegOn * (1.0 - steep);
    gLayer(${LAYER.lawn}, wv * share.r, veg, 1.0, wp, dWx, dWy, detail);
    gLayer(${LAYER.meadow}, wv * share.g, veg, 1.0, wp, dWx, dWy, detail);
    // Wald aus der Ferne: Von oben sieht man zwischen den Bäumen Kronen, nicht den Boden
    float canopy = smoothstep(70.0, 230.0, camDist) * uCanopy.a;
    float wf = wv * share.b;
    gLayer(${LAYER.forest}, wf * (1.0 - canopy), uForestTint, 0.0, wp, dWx, dWy, detail);   // unter den Kronen: das Luftbild zeigt nur das Dach
    if (wf * canopy > 0.004) {
      float cn = 0.6 * terraNoise(wp * 0.15) + 0.4 * terraNoise(wp * 0.41 + 9.0);
      float wc = wf * canopy;
      vec3 canopyCol = mix(uCanopy.rgb * (0.85 + 0.3 * nLow), gImg.rgb, gImg.a);
      gCol += wc * canopyCol * (0.5 + 1.0 * cn) * smoothstep(0.2, 0.42, cn);
      gRough += wc * 0.9; gAO += wc; gHeight += wc * 0.5; gSum += wc;
    }
    gLayer(${LAYER.rock}, wNat * steep, plain, 1.0, wp, dWx, dWy, detail);
    float wb = wNat * (1.0 - vegOn) * (1.0 - steep);
    if (wb > 0.004) {
      if (kind < 0.5) gLayer(${LAYER.soil}, wb, plain, 1.0, wp, dWx, dWy, detail);
      else if (kind < 1.5) {
        // Ackerland: Die Fläche ist kartiert – Schläge, Frucht und Saatreihen sind erzeugt.
        float px = length(vec2(dot(dWx, vec2(0.94, 0.342)), dot(dWy, vec2(0.94, 0.342))));
        vec2 fr;
        vec4 field = terraField(wp, (n3 - 0.5) * 0.9, px, fr);
        float inField = field.x, bare = field.y, grain = field.z, tone = field.w;
        // Saatreihen und Fahrgassen; aus der Ferne ausgeblendet, sonst flimmern sie
        float rows = sin(fr.x * 10.47) * (1.0 - smoothstep(0.07, 0.2, px));
        float lanes = smoothstep(0.86, 0.97, cos(fr.x * 0.349)) * (1.0 - smoothstep(0.5, 1.6, px));
        float green = (1.0 - bare) * (1.0 - grain);
        float shade = tone * (1.0 + 0.1 * rows) * (1.0 - 0.3 * lanes);
        gLayer(${LAYER.meadow}, wb * (1.0 - inField), veg, 1.0, wp, dWx, dWy, detail);
        gLayer(${LAYER.soil}, wb * inField * bare, vec4(vec3(0.17, 0.12, 0.078) * shade * (1.0 - 0.12 * rows), 0.75), 1.0, wp, dWx, dWy, detail);
        gLayer(${LAYER.meadow}, wb * inField * grain, vec4(uCropGrain * shade, 0.85), 1.0, wp, dWx, dWy, detail);
        gLayer(${LAYER.lawn}, wb * inField * green, vec4(uCropGreen * shade, 0.8), 1.0, wp, dWx, dWy, detail);
      }
      else if (kind < 2.5) gLayer(${LAYER.sand}, wb, plain, 1.0, wp, dWx, dWy, detail);
      else if (kind < 3.5) gLayer(${LAYER.rock}, wb, plain, 1.0, wp, dWx, dWy, detail);
      else if (kind < 4.5) gLayer(${LAYER.snow}, wb, vec4(0.86, 0.94, 1.0, 0.0), 1.0, wp, dWx, dWy, detail);
      else if (kind < 5.5) gLayer(${LAYER.ballast}, wb, vec4(0.78, 0.74, 0.7, 0.0), 0.0, wp, dWx, dWy, detail);
      else if (kind < 6.5) {
        // Höfe und Gewerbeflächen: Beton oder alter Asphalt, in großen Feldern
        float slab = step(0.5, terraNoise(wp * 0.013 + 80.0));
        gLayer(${LAYER.concrete}, wb * slab, plain, 0.0, wp, dWx, dWy, detail);
        gLayer(${LAYER.asphaltWorn}, wb * (1.0 - slab), plain, 0.0, wp, dWx, dWy, detail);
      } else {
        float old = step(0.58, terraNoise(wp * 0.019 + 33.0));
        gLayer(${LAYER.pavers}, wb * (1.0 - old), plain, 0.0, wp, dWx, dWy, detail);
        gLayer(${LAYER.cobble}, wb * old, plain, 0.0, wp, dWx, dWy, detail);
      }
    }
  }
  float inv = 1.0 / max(gSum, 0.001);
  vec3 pcol = gCol * inv * mix(1.0, gAO * inv, 0.85);
  // Bordstein: heller Stein zwischen Fahrbahn und Gehweg
  pcol = mix(pcol, vec3(0.4, 0.4, 0.385) * (0.88 + 0.2 * n1), curb * urbanK * 0.75 * near2);
  gcol = mix(gcol, pcol, uGroundLib);
  // trockener Boden glänzt nicht: Rauheit aus den Fotos, nach oben gestaucht
  dryRough = mix(dryRough, mix(0.66, 1.0, gRough * inv), uGroundLib);
  gN = gNrm * inv * uGroundLib;
  gH = mix(0.5, gHeight * inv, uGroundLib);
}
`;

// ── Nässe und Schnee
const WEATHER = /* glsl */ `
// Nässe: dunkler, glatter, mit Pfützen in Senken
float puddle = smoothstep(0.5, 0.68, terraNoise(wp * 0.13 + 9.0)) * hard * uWet;
float wetK = uWet * (0.55 + 0.45 * hard);
gcol *= 1.0 - wetK * 0.38;
tRough = mix(mix(0.96, 0.82, hard), mix(0.5, 0.2, hard), wetK);
tRough = mix(tRough, 0.03, puddle);

// Schnee: bleibt auf Wiesen und Dächern liegen, auf Fahrbahnen nur als Matsch
float snowN = terraNoise(wp * 0.21 + 3.0);
float snowK = uSnow * smoothstep(0.2, 0.6, snowN + uSnow * 0.55) * (1.0 - road * 0.72) * (1.0 - water);
gcol = mix(gcol, vec3(0.84, 0.87, 0.93) * (0.94 + 0.08 * n1), snowK);
tRough = mix(tRough, 0.7, snowK);
`;

// Mit Fotos: Das Wasser steht dort, wo das Material tief liegt (Fugen, Senken); Schnee füllt zuerst die Tiefen.
const WEATHER_LIB = /* glsl */ `
float wetK = uWet * (0.55 + 0.45 * hard);
float level = smoothstep(0.4, 0.72, terraNoise(wp * 0.13 + 9.0)) * uWet;
float puddle = smoothstep(0.0, 0.1, level * 1.3 - 0.34 - gH * 0.55) * hard;   // Pfützen stehen in flachen Senken, zuerst in den Fugen
gcol *= 1.0 - wetK * 0.4;
tRough = mix(dryRough, mix(0.5, 0.2, hard), wetK);
tRough = mix(tRough, 0.03, puddle);
gcol *= 1.0 - 0.35 * puddle;
gN *= 1.0 - puddle;
// Regen: jeder Tropfen schlägt einen Ring, der ausläuft (nur in der Nähe; in der Ferne mitteln sich die Ringe weg)
if (uRain > 0.02 && near1 > 0.01) {
  float film = max(puddle, wetK * hard * 0.35);
  for (int k = 0; k < 2; k++) {
    vec2 rp = wp / (k == 0 ? 0.42 : 0.27) + float(k) * 19.7;
    vec2 ri = floor(rp);
    float rh = terraHash(ri + 0.37);
    vec2 rc = fract(rp) - 0.5 - (vec2(terraHash(ri + 3.1), terraHash(ri + 7.7)) - 0.5) * 0.5;
    float t = fract(uTime * (0.7 + 0.6 * rh) + rh * 9.0);
    float rd = length(rc), front = t * 0.46;
    float ring = sin((rd - front) * 70.0) * smoothstep(0.07, 0.0, abs(rd - front)) * (1.0 - t) * step(rh, 0.35 + 0.6 * uRain);
    gN += rc / max(rd, 0.02) * ring * 0.42 * film * near1 * uRain;
  }
}
tSpecOcc = mix(0.5, 1.0, clamp(max(puddle, wetK * (0.5 + 0.5 * hard)), 0.0, 1.0));

float snowN = terraNoise(wp * 0.21 + 3.0);
float snowK = uSnow * smoothstep(0.2, 0.6, snowN + uSnow * 0.55 + (0.5 - gH) * 0.35 * uGroundLib) * (1.0 - road * 0.72);
// über der Schneegrenze liegt er immer – außer an steilen Wänden
float alpine = smoothstep(-130.0, 170.0, vTerraWPos.y - uSnowLine + (n2 - 0.5) * 320.0) * smoothstep(0.55, 0.75, normalize(vTerraN).y) * (1.0 - hard);
snowK = max(snowK, alpine) * (1.0 - water);
vec3 snowCol = vec3(0.84, 0.87, 0.93) * (0.94 + 0.08 * n1);
if (snowK > 0.004 && uGroundLib > 0.001) {
  vec4 ss = uLayerScale[${LAYER.snow}];
  vec2 sx = dFdx(wp) * ss.xy, sy = dFdy(wp) * ss.xy;
  vec3 sc = textureGrad(tGroundColor, vec3(wp * ss.xy, ${LAYER.snow}.0), sx, sy).rgb;
  vec4 sn = textureGrad(tGroundNR, vec3(wp * ss.xy, ${LAYER.snow}.0), sx, sy);
  snowCol = mix(snowCol, sc * vec3(0.97, 1.0, 1.05), uGroundLib);
  gN = mix(gN, (sn.xy * 2.0 - 1.0) * near2, snowK * uGroundLib);
}
gcol = mix(gcol, snowCol, snowK);
tRough = mix(tRough, 0.7, snowK);
`;

// ── Wasser: bewegte Oberfläche; gespiegelt wird der echte Himmel des Ortes
const WATER = /* glsl */ `
gcol = mix(gcol, gcol * 0.78 + vec3(0.015, 0.02, 0.02), shore * 0.6 * (1.0 - snowK));
vec3 wV = normalize(cameraPosition - vTerraWPos);
vec2 w1 = wp * 0.085 + uTime * vec2(0.031, 0.022);
vec2 w2 = wp * 0.27 - uTime * vec2(0.043, 0.014);
vec2 w3 = wp * 0.9 + uTime * vec2(-0.09, 0.07);
float e = 0.4;
float hA = terraNoise(w1), hB = terraNoise(w2), hC = terraNoise(w3);
vec2 wg = (vec2(terraNoise(w1 + vec2(e, 0.0)), terraNoise(w1 + vec2(0.0, e))) - hA) * 0.42
        + (vec2(terraNoise(w2 + vec2(e, 0.0)), terraNoise(w2 + vec2(0.0, e))) - hB) * 0.34
        + (vec2(terraNoise(w3 + vec2(e, 0.0)), terraNoise(w3 + vec2(0.0, e))) - hC) * 0.16 * near2;
float rippleFade = 1.0 - smoothstep(150.0, 1800.0, camDist) * 0.8;
vec3 waterDeep = mix(vec3(0.006, 0.045, 0.062), vec3(0.016, 0.1, 0.105), hA * 0.5 + shore);
gcol = mix(gcol, waterDeep, water);
#ifdef STANDARD
  tRough = mix(tRough, 0.045 + 0.05 * (1.0 - rippleFade), water);
  tNormalW = GROUND_NORMAL * (1.0 - water) + vec3(-wg.x, 0.0, -wg.y) * rippleFade * 1.5 * water + vec3(0.0, 1e-5, 0.0) * puddle;
#else
  vec3 wN = normalize(vec3(-wg.x * rippleFade, 1.0, -wg.y * rippleFade));
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(wN, wV), 0.0), 5.0);
  vec3 wR = reflect(-wV, wN);
  wR.y = abs(wR.y);
  vec3 skyR = mix(terraFogColor(normalize(vec3(wR.x, 0.02, wR.z))), uZenithColor, pow(clamp(wR.y, 0.0, 1.0), 0.55));
  float glint = pow(max(dot(wR, uSunDir), 0.0), 260.0) * uSunGlint;
  totalEmissiveRadiance += water * (skyR * fres * 0.92 + uSunColor * glint * 3.0);
#endif

diffuseColor.rgb *= gcol;
tMirror = clamp(max(water, max(puddle * 0.9, wetK * hard * 0.30)), 0.0, 1.0) * (1.0 - snowK) * uReveal;
diffuseColor.rgb = mix(uFogColor * 0.5, diffuseColor.rgb, uReveal);
`;

// Die Normalen aus den Fotos liegen im Weltraster: Rot zeigt nach Osten (+x), Grün nach Norden (−z).
// ── Wasser mit Bibliothek: Wellen aus einer Normalenkarte in drei gegeneinander laufenden Lagen,
// Tiefe (heller, grüner am Ufer), ein Saum am Rand. Gespiegelt wird weiter der echte Himmel.
const WATER_LIB = /* glsl */ `
gcol = mix(gcol, gcol * 0.72 + vec3(0.012, 0.016, 0.016), shore * 0.7 * (1.0 - snowK));
if (water > 0.002) {
  vec2 wx = dFdx(wp), wy = dFdy(wp);
  float depth = clamp((mk.g - 0.66) / 0.3, 0.0, 1.0);          // 0 am Ufer … 1 ab etwa 24 m
  float rippleFade = 1.0 - smoothstep(150.0, 1800.0, camDist) * 0.8;
  float hA = terraNoise(wp * 0.085 + uTime * vec2(0.031, 0.022));
  // Wellen: der Wind macht sie höher, am Ufer laufen sie flach aus
  vec2 u1 = wp * 0.023 + uTime * vec2(0.012, 0.007);
  vec2 u2 = wp * vec2(0.083, 0.079) - uTime * vec2(0.022, 0.013) + 0.37;
  vec2 u3 = wp * 0.31 + uTime * vec2(-0.05, 0.055);
  vec2 wg = (textureGrad(tWaterN, u1, wx * 0.023, wy * 0.023).rg - 0.5) * 1.05
          + (textureGrad(tWaterN, u2, wx * 0.083, wy * 0.079).rg - 0.5) * 0.8
          + (textureGrad(tWaterN, u3, wx * 0.31, wy * 0.31).rg - 0.5) * 0.55 * near2;
  wg *= (0.5 + 0.55 * clamp(uWind, 0.0, 2.0)) * (0.3 + 0.7 * depth);
  if (uGroundLib < 0.999) {
    // bis die Normalenkarte da ist: errechnete Wellen
    vec2 w1 = wp * 0.085 + uTime * vec2(0.031, 0.022), w2 = wp * 0.27 - uTime * vec2(0.043, 0.014);
    float e = 0.4, hB = terraNoise(w2);
    vec2 pg = (vec2(terraNoise(w1 + vec2(e, 0.0)), terraNoise(w1 + vec2(0.0, e))) - hA) * 0.42
            + (vec2(terraNoise(w2 + vec2(e, 0.0)), terraNoise(w2 + vec2(0.0, e))) - hB) * 0.34;
    wg = mix(pg, wg, uGroundLib);
  }
  // Wasserfarbe: im Flachen scheint der Grund durch (Kies, heller und grüner), in der Tiefe wird es dunkel und blau.
  // In bebautem Gebiet steht das Wasser an einer Mauer – dort ist es gleich tief.
  float shallow = (1.0 - smoothstep(0.0, 0.55, depth)) * (1.0 - urbanK);
  vec3 wcol = mix(vec3(0.03, 0.085, 0.078), vec3(0.006, 0.03, 0.045), smoothstep(0.0, 0.9, depth + urbanK)) * (0.88 + 0.24 * hA);
  if (shallow > 0.02 && uGroundLib > 0.5) {
    vec4 bs = uLayerScale[${LAYER.gravel}];
    vec2 bp = (wp + wg * 0.6) * bs.xy * 0.7;                                   // der Grund verzieht sich unter den Wellen
    vec3 bed = textureGrad(tGroundColor, vec3(bp, ${LAYER.gravel}.0), wx * bs.xy * 0.7, wy * bs.xy * 0.7).rgb;
    wcol = mix(wcol, bed * vec3(0.42, 0.56, 0.5), shallow * 0.75);
  }
  // Saum: wo die Welle ausläuft, wird das Wasser hell
  float lap = depth + 0.03 * sin(uTime * 0.9 + n2 * 19.0);
  float foam = (1.0 - smoothstep(0.0, 0.07, lap)) * smoothstep(0.4, 0.75, 0.6 * n1 + 0.4 * n4) * near1 * (1.0 - urbanK);
  wcol = mix(wcol, vec3(0.45, 0.5, 0.5), foam * 0.3);
  // an der Kaimauer liegt ihr Schatten auf dem Wasser
  wcol *= 1.0 - 0.45 * urbanK * (1.0 - smoothstep(0.5, 0.56, mk.g));
  gcol = mix(gcol, wcol, water);
  tRough = mix(tRough, 0.05 + 0.05 * (1.0 - rippleFade) + 0.25 * foam, water);
  gN = mix(gN, wg * rippleFade * 1.3, water);
  tSpecOcc = mix(tSpecOcc, mix(1.6, 0.0, uMirror), water);                      // Wasser liegt frei unter dem Himmel (oder spiegelt im Bild, dann ohne das Rundumbild)
}
// Kaikante: In bebautem Gebiet endet das Land am Wasser mit einer Mauerkrone aus hellem Stein und einer Schattenfuge
// (die Karte kennt nur die Uferlinie; dass dort eine Mauer steht, ist eine Annahme für dicht bebaute Ufer).
if (urbanK > 0.5) {
  float edge = (1.0 - water) * (1.0 - road);
  float coping = smoothstep(0.466, 0.478, mk.g) * edge * near2;
  float joint = step(fract((wp.x + wp.y) / 1.4), 0.04) * near1;
  vec3 stone = vec3(0.47, 0.455, 0.43) * (0.86 + 0.22 * n1 + 0.1 * n3) * (1.0 - 0.3 * joint);
  gcol = mix(gcol, stone * (1.0 - wetK * 0.3), coping * 0.92);
  gcol *= 1.0 - 0.4 * smoothstep(0.452, 0.466, mk.g) * (1.0 - smoothstep(0.466, 0.472, mk.g)) * edge * near1;   // Fuge zum Belag
  gN *= 1.0 - coping;
  tRough = mix(tRough, mix(0.7, 0.3, wetK), coping);
}
tNormalW = vec3(gN.x, 0.0, -gN.y) * 1.15 + vec3(0.0, 1e-5, 0.0) * puddle;

diffuseColor.rgb *= gcol;
tMirror = clamp(max(water, max(puddle * 0.9, wetK * hard * 0.30)), 0.0, 1.0) * (1.0 - snowK) * uReveal;
diffuseColor.rgb = mix(uFogColor * 0.5, diffuseColor.rgb, uReveal);
`;


// ── Lichtkarte (Fassung 10): Licht aller Laternen, Schein aus Fenstern, offener Himmel zwischen den Häusern
const LIGHTMAP = /* glsl */ `
#ifdef TERRA_LIGHT
{
  vec4 lm = texture2D(tLight, vMapUv);
  tSkyVis = mix(1.0, lm.g, 0.92);
  if (uNight > 0.003) {
    float E = -log(max(1.0 - lm.r * lm.r, 0.012)) * 0.87, wsp = lm.b * lm.b * (0.35 + 1.4 * uLit);
    vec3 L = mix(vec3(1.0, 0.56, 0.24), vec3(0.88, 0.92, 1.0), lm.a) * E * 0.62 + vec3(1.0, 0.68, 0.38) * wsp * 0.7;
    // Streulicht der Umgebung: Was ringsum auf Straßen und Wände fällt, erhellt auch die Gasse ohne eigene Laterne
    vec4 far = textureLod(tLight, vMapUv, 4.6); L += mix(vec3(1.0, 0.62, 0.32), vec3(0.9, 0.93, 1.0), far.a) * (far.r * far.r * 0.17 + far.b * far.b * 0.12) * (0.45 + 0.55 * lm.g);
    L /= 1.0 + 0.42 * dot(L, vec3(0.2126, 0.7152, 0.0722));                                    // unter der Leuchte nicht ausreißen
    totalEmissiveRadiance += diffuseColor.rgb * L * uNight * (1.0 - water * 0.92) * uReveal;
  }
}
#else
// In der Ferne glimmen beleuchtete Straßen schwach
totalEmissiveRadiance += uNight * (road * 0.035 + walk * 0.05 + path * 0.02) * (1.0 - near2 * 0.6) * vec3(1.0, 0.74, 0.42);
#endif
`;

/**
 * Bodenmaterial einer Detailkachel.
 * @param {THREE.Texture} colorTex gemalte Grundfarbe (einfache Stufe und Rückfall)
 * @param {THREE.Texture} maskTex Distanzfelder: Straße, Wasser, Wege
 * @param {THREE.Texture|null} classTex Klassen der Landbedeckung (nur mit PBR)
 * @param {number} tileSize Kantenlänge der Kachel in Metern
 * @param {THREE.Texture|null} imageryTex Luftbild der Kachel (optional, features/imagery)
 * @param {THREE.Texture|null} lightTex Lichtkarte der Kachel (data/build/lightmap.js)
 */
export function createGroundMaterial(colorTex, maskTex, classTex = null, tileSize = 1000, imageryTex = null, lightTex = null) {
  const lib = isPBR() && !!classTex;
  const aerial = lib && !!imageryTex;
  const uniforms = { tMask: { value: maskTex }, uReveal: { value: 1 } };
  if (lib) Object.assign(uniforms, { tClass: { value: classTex }, uInvT: { value: 1 / tileSize } }, groundLib.uniforms);
  if (aerial) uniforms.tImagery = { value: imageryTex };
  if (lightTex) uniforms.tLight = { value: lightTex };
  const mat = base({ map: colorTex });
  const fragmentMap = lib
    ? MASKS + 'if (uGroundLib < 0.999) {\n' + PROCEDURAL + '}\n' + PHOTO + WEATHER_LIB + WATER_LIB + LIGHTMAP
    : MASKS + PROCEDURAL + WEATHER + WATER.replace('GROUND_NORMAL', 'vec3(0.0)') + LIGHTMAP;
  patchMaterial(mat, {
    key: key('terra-ground') + (lib ? '-lib' : '') + (aerial ? '-aerial' : '') + (lightTex ? '-light' : ''), uniforms,
    fragmentPars: (lightTex ? '#define TERRA_LIGHT\n' : '') + (aerial ? '#define TERRA_IMAGERY\nuniform sampler2D tImagery;\n' : '') + PARS + (lib ? PARS_LIB : ''), fragmentMap,
  });
  if (lib) {
    // Himmelsspiegelung nach Lage: trockener Boden in der Straße spiegelt kaum Himmel, Pfützen und Wasser voll (tSpecOcc)
    const inner = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      inner(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= tSpecOcc * mix(1.0, tSkyVis, 0.7);');
    };
  }
  mat.userData.uniforms = uniforms;
  return mat;
}

/** Grasbüschel nahe der Kamera (render/ground-detail.js); die Farbe folgt dem Bodenfoto darunter. */
export function createGrassMaterial(map, range) {
  const mat = new THREE.MeshLambertMaterial({ alphaTest: 0.3, side: THREE.DoubleSide, alphaToCoverage: true });
  patchMaterial(mat, {
    key: 'terra-grass', uniforms: { tGrass: { value: map }, uGrassR: { value: range }, ...groundLib.uniforms },
    vertexPars: 'attribute vec4 aGrass;\nattribute vec2 aGrass2;\nuniform float uTime;\nuniform float uWind;\nuniform float uGrassR;\nvarying vec2 vGrassUv;\nvarying float vGrassKind;\n',
    vertexBegin: /* glsl */ `
float gc = cos(aGrass2.x), gs = sin(aGrass2.x);
vec3 gq = vec3(position.x * gc - position.z * gs, position.y, position.x * gs + position.z * gc);
// zum Rand des Teppichs hin schrumpfen die Büschel, damit nichts abbricht
float gd = length(cameraPosition.xz - aGrass.xz);
float gk = aGrass.w * (1.0 - smoothstep(uGrassR * 0.62, uGrassR * 0.98, gd));
vec3 transformed = aGrass.xyz + gq * vec3(0.62, 0.36, 0.62) * gk;
transformed.xz += vec2(sin(uTime * 1.9 + aGrass.x * 0.7 + aGrass.z * 0.4), cos(uTime * 1.6 + aGrass.z * 0.6 + aGrass.x * 0.3)) * 0.05 * position.y * gk * uWind;
vGrassUv = uv;
vGrassKind = aGrass2.y;
`,
    vertexMain: 'vNormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);\n',
    fragmentPars: 'uniform sampler2D tGrass;\nvarying vec2 vGrassUv;\nvarying float vGrassKind;\n' + GROUND_LIB_GLSL,
    fragmentColor: /* glsl */ `
{
  vec4 g = texture2D(tGrass, vGrassUv);
  vec2 wp = vTerraWPos.xz;
  // dieselbe Tönung wie der Boden darunter
  vec3 tint = uVegTint * mix(vec3(1.1, 1.04, 0.8), vec3(0.88, 0.98, 0.96), terraNoise(wp * 0.011 + 7.0)) * (0.9 + 0.2 * terraNoise(wp * 0.07));
  vec3 base = mix(uLayerAvg[${LAYER.lawn}].rgb * uLayerGain[${LAYER.lawn}], uLayerAvg[${LAYER.meadow}].rgb * uLayerGain[${LAYER.meadow}], vGrassKind) * tint;
  diffuseColor.rgb = base * (0.42 + 0.9 * g.r) * (0.5 + 0.55 * vGrassUv.y);
  diffuseColor.a = g.a * (1.0 - smoothstep(0.25, 0.6, uSnow));
}
`,
    fragmentNormal: 'normal = normalize(vNormal);\n',
  });
  return mat;
}
