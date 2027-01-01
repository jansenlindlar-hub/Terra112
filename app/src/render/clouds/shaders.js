// Shader der Wolken mit Volumen (Fassung 10). Aufbau und Gedanken: clouds.js.

import { ATMO_GLSL } from '../atmosphere.js';

export const FULL_VERT = /* glsl */ `
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/**
 * Der Kern der Wolkenform: aus Körper (wo eine Wolke steht), Gestalt (Rauschen) und Feinheit wird die Dichte 0…1.
 * Ein eigener Baustein, weil GENESIS (src/evolve) ihn neu schreiben darf – Signatur und Wertebereich bleiben.
 */
export const GENE_CLOUD_SEED = /* glsl */ `
// @genesis:begin wolkenform
float gWolkeForm(float body, float form, float fein, float h, float deck) {
  float d = clamp((form - (1.0 - body)) / mix(0.30, 0.62, deck), 0.0, 1.0);
  d = clamp((d - fein * 0.52 * (1.0 - d * 0.55)) * (1.0 + 0.40 * fein), 0.0, 1.0);
  return d * mix(0.42 + 1.05 * h, 1.0, deck);
}
// @genesis:end`;

/** Dichte der Wolken an einem Ort der Welt. p in Metern (x Ost, y Höhe, z Süd), h = Höhe innerhalb der Schicht 0…1. */
const density = (GENE_CLOUD) => /* glsl */ `
uniform sampler3D tShape;
uniform sampler2D tMap;
uniform vec4 uLayer;     // Unterkante, Oberkante [m], Bedeckung, Dichte [1/m]
uniform vec4 uKind;      // geschlossene Decke 0…1, Nebelmeer 0…1, Gewitter 0…1, Zeit
uniform vec2 uDrift;     // Weg, den der Wind die Wolken getragen hat [m]
const float SHAPE_K = 1.0 / 4300.0, MAP_K = 1.0 / 26000.0, KORN = 64.0 * SHAPE_K;
// Breite eines Bildpunkts am Ort der Wolke [m]: Einzelheiten, die kleiner sind, kommen aus der passenden Verkleinerung des Rauschens –
// sonst stehen an fernen Rändern Fransen wie von einem Kamm.
float gFuss = 0.0;
float stufe(float lod, float mal) { return max(lod, log2(max(gFuss * KORN * mal, 1.0))); }

// Nur aus der Karte: Kann hier überhaupt etwas sein? x = Kraft der Wolke, y = ihre Höhe
vec2 cloudMap(vec2 xz) {
  vec4 m = textureLod(tMap, (xz + uDrift) * MAP_K, 0.0);
  float c = clamp((m.r - (1.0 - uLayer.z)) / max(uLayer.z, 0.05), 0.0, 1.0);
  float s = smoothstep(0.0, 0.42, c);
  // Quellwolken: kräftige wachsen hoch, schwache bleiben flach. Decke: überall fast gleich dick.
  float top = mix(0.26 + 0.74 * c * (0.35 + 0.65 * m.g), 0.82 + 0.18 * m.g, max(uKind.x, uKind.y));
  return vec2(mix(s, 0.62 + 0.38 * s, uKind.x), top);
}
${GENE_CLOUD}
float cloudDensity(vec3 p, float h, vec2 m, float lod, float fineK) {
  vec3 q = vec3(p.xz + uDrift, p.y * 1.15).xzy * SHAPE_K;
  q.y -= uKind.w * 0.0011;                                       // die Gestalt quillt langsam nach oben
  if (uKind.y > 0.5) {
    // Nebelmeer: lange Dünung, darauf kleinere Wogen; die Oberfläche fasert aus, darunter ist es gleichmäßig dicht
    vec2 w = (p.xz + uDrift * 0.6);
    float swell = textureLod(tMap, w * (1.0 / 15000.0), 0.0).g, roll = textureLod(tMap, w.yx * (1.0 / 5200.0) + 0.31, 0.0).g;
    float n = textureLod(tShape, vec3(q.x * 2.3, q.y * 3.0, q.z * 2.3), lod).r;
    float surf = 0.60 + 0.22 * swell + 0.12 * roll + 0.10 * (n - 0.5);
    float d = clamp((surf - h) / 0.075, 0.0, 1.0);
    if (d <= 0.0) return 0.0;
    if (fineK > 0.0) d = clamp(d - (1.0 - textureLod(tShape, q * 9.0, lod).g) * 0.55 * fineK * (1.0 - d), 0.0, 1.0);
    return d * d * (3.0 - 2.0 * d);
  }
  float head = 1.0 - smoothstep(m.y * mix(0.25, 0.75, uKind.x), m.y, h), body = m.x * head;
  if (body < 0.03) return 0.0;
  // Gestalt in drei Größen: Türme (500 m), Kuppen (130–250 m), Blumenkohl (40–80 m)
  float ballen = textureLod(tShape, q * 2.17 + 0.13, stufe(lod, 2.17)).g, form = textureLod(tShape, q, stufe(lod, 1.0)).r * 0.45 + ballen * 0.66 - 0.055;
  // Der Boden ist flach, aber nicht wie geschnitten: Zwischen den Ballen setzt die Wolke höher an
  body *= smoothstep(0.0, mix(0.07, 0.16, uKind.x), h - (1.0 - ballen) * 0.15 * (1.0 - uKind.x));
  if (body < 0.03) return 0.0;
  float fein = 0.0;
  if (fineK > 0.0 && form > 1.0 - body) {
    vec3 qf = q * 6.7 + vec3(0.0, uKind.w * 0.004, 0.0);
    fein = textureLod(tShape, qf, stufe(lod, 6.7)).g * 0.62 + textureLod(tShape, qf * 2.63, stufe(lod, 17.6)).g * 0.38;
    fein = mix(fein, 1.0 - fein, clamp(h * 4.0, 0.0, 1.0)) * fineK;   // oben Kuppen, unten Fetzen
  }
  return gWolkeForm(body, form, fein, h, uKind.x);
}`;

/** Ein Sehstrahl durch die Wolkenschicht. Ausgabe: Farbe (vorgewichtet) + Durchlässigkeit; Tiefe vorn, hinten, Mitte [km]. */
export const MARCH = (gene = GENE_CLOUD_SEED) => /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oDep;
uniform mat4 uProjInv, uCamW;
uniform vec3 uCamPos;
#define cameraPosition uCamPos
${ATMO_GLSL}
${density(gene)}
uniform vec3 uLightDir, uLightCol, uAmbTop, uAmbBase, uGlow;
uniform vec4 uFlash;
uniform float uFrame, uGround, uFade;
uniform vec4 uReach;      // Sichtweite [m], Schleierwolken 0…1, Schritte, Schritte zum Licht
uniform vec2 uCirrusOff;
const float R_E = 6371000.0, PI = 3.14159265;

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }

// Wo schneidet der Strahl die Höhe H? (Erdkrümmung eingerechnet) – kleiner und großer Abstand, oder −1
vec2 crossing(float dy, float H) {
  float a = (1.0 - dy * dy) / (2.0 * R_E) + 1e-12, c = uCamPos.y - H, D = dy * dy - 4.0 * a * c;
  if (D < 0.0) return vec2(-1.0);
  float q = -0.5 * (dy + (dy >= 0.0 ? 1.0 : -1.0) * sqrt(D));
  float t0 = q / a, t1 = abs(q) > 1e-12 ? c / q : -1.0;
  return t0 < t1 ? vec2(t0, t1) : vec2(t1, t0);
}
float altAt(float t, float dy) { return uCamPos.y + t * dy + t * t * (1.0 - dy * dy) / (2.0 * R_E); }

// Wie viel der Säule steht über der Höhe x (Anteil der Wolkenhöhe)? Das Integral des Kopfs aus cloudDensity
float darueber(float x) { float r = clamp((x - 0.25) * 1.3333, 0.0, 1.0); return 0.75 * (0.5 - r + r * r * r * (1.0 - 0.5 * r)) + max(0.25 - x, 0.0); }
// Wie viel Wolke liegt zwischen hier und der Sonne?
float lightDepth(vec3 p, float cone) {
  float od = 0.0, len = (uLayer.y - uLayer.x) * 0.045, t = 0.0;
  int n = int(uReach.w);
  for (int i = 0; i < 6; i++) {
    if (i >= n) break;
    float s = len * (i == 0 ? 1.0 : 1.9);
    t += s * (0.6 + 0.4 * cone);
    vec3 q = p + uLightDir * t;
    float h = (q.y - uLayer.x) / (uLayer.y - uLayer.x);
    if (h > 1.0 || h < 0.0) break;
    vec2 m = uKind.y > 0.5 ? vec2(1.0) : cloudMap(q.xz);
    if (m.x > 0.0) od += cloudDensity(q, h, m, 1.0, 0.0) * s;
    len = s; 
  }
  return od * uLayer.w;
}
// Licht in der Wolke: Vorwärtsstreuung (Silberrand) und die vielfach gestreuten Anteile als drei Stufen (Wrenninge 2013)
float scatter(float od, float c) {
  float a = 1.0, b = 1.0, g = 1.0, s = 0.0;
  for (int i = 0; i < 3; i++) {
    float ph = mix(hg(c, 0.82 * g), hg(c, -0.22 * g), 0.42);
    s += b * ph * exp(-od * a);
    a *= 0.25; b *= 0.50; g *= 0.5;
  }
  return s;
}

void main() {
  vec4 v4 = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 d = normalize(mat3(uCamW) * (v4.xyz / v4.w));
  float cosT = dot(d, uLightDir), punkt = max(length(dFdx(d)), length(dFdy(d)));   // Winkel, den ein Bildpunkt einnimmt
  oCol = vec4(0.0, 0.0, 0.0, 1.0); oDep = vec4(200.0, 200.0, 200.0, 1.0);

  // ── Strecke durch die Schicht
  float t0 = 0.0, t1 = 0.0;
  bool hit = uLayer.z > 0.01 && uLayer.w > 0.0;
  if (hit) {
    vec2 lo = crossing(d.y, uLayer.x), hi = crossing(d.y, uLayer.y);
    if (uCamPos.y < uLayer.x) { t0 = lo.y; t1 = hi.y; hit = t1 > 0.0; }
    else if (uCamPos.y > uLayer.y) { hit = hi.x > 0.0; t0 = hi.x; t1 = lo.x > 0.0 ? lo.x : hi.y; }
    else { t0 = 0.0; t1 = lo.x > 0.0 ? lo.x : hi.y; }
    vec2 g = crossing(d.y, uGround);
    if (d.y < 0.0 && g.x > 0.0) t1 = min(t1, g.x);
    t1 = min(t1, uReach.x);
    hit = hit && t1 > t0 + 1.0;
  }

  vec3 L = vec3(0.0); float T = 1.0, zF = -1.0, zB = 0.0, zM = 0.0, wM = 0.0;
  if (hit) {
    int N = int(uReach.z);
    float jit = fract(ign(gl_FragCoord.xy) + uFrame * 0.61803399), len = t1 - t0, curve = len / (len + 2.0 * t0 + 1.0);
    float prev = t0, dick = (uLayer.y - uLayer.x) * uLayer.w, steil = 0.62 / max(uLightDir.y, 0.22);
    for (int i = 0; i < 72; i++) {
      if (i >= N) break;
      float u = (float(i) + jit) / float(N), un = (float(i) + 1.0) / float(N);
      float t = t0 + len * mix(u, u * u, curve), e = t0 + len * mix(un, un * un, curve), ds = e - prev;
      prev = e;
      vec3 p = uCamPos + d * t;
      p.y = altAt(t, d.y);
      float h = (p.y - uLayer.x) / (uLayer.y - uLayer.x);
      if (h <= 0.0 || h >= 1.0) continue;
      vec2 m = uKind.y > 0.5 ? vec2(1.0) : cloudMap(p.xz);
      if (m.x <= 0.0 || h > m.y) continue;
      gFuss = t * punkt;
      float dens = cloudDensity(p, h, m, clamp(log2(ds / 170.0), 0.0, 4.0), 1.0 - smoothstep(9000.0, 22000.0, t));
      dens *= 1.0 - smoothstep(0.78, 1.0, t / uReach.x);
      if (dens <= 0.004) continue;
      float sig = dens * uLayer.w, saeule = uKind.y > 0.5 ? 0.0 : darueber(h / m.y) * m.y * m.x * dick * 0.35, od = lightDepth(p, ign(gl_FragCoord.yx + uFrame));
      // Der kurze Strahl zur Sonne endet mitten in einer hohen Wolke. Was noch darüber liegt, steht in der Karte: dicke Mitte dunkel, dünner Rand hell
      od += max(saeule * steil - od, 0.0) * 0.6;
      // Schwere Unterseiten bei Gewitter
      float gloom = 1.0 - uKind.z * 0.72 * (1.0 - h * 0.6);
      vec3 S = uLightCol * scatter(od, cosT) * (1.0 - 0.45 * exp(-dens * 5.0) * (1.0 - uKind.y)) * gloom;
      S += mix(uAmbBase * (0.55 + 0.45 * exp(-h * dick * 0.10)), uAmbTop, max(smoothstep(0.0, 0.85, h), exp(-saeule * 0.55) * 0.75)) * (0.22 + 0.78 * exp(-(od * 0.06 + saeule * 0.085))) * gloom * 0.0796;
      S += uGlow * (1.0 - h) * (1.0 - h) * 0.0796;                                              // Stadtlicht von unten
      S += vec3(0.72, 0.8, 1.0) * uFlash.w * (0.04 + 0.96 * pow(max(dot(d, normalize(uFlash.xyz)), 0.0), 7.0)) * 0.55;
      float st = exp(-sig * ds), w = T * (1.0 - st);
      L += w * S * 4.0 * PI * 0.93;
      if (zF < 0.0) zF = t;
      zB = t + ds; zM += t * w; wM += w;
      T *= st;
      if (T < 0.012) { T = 0.0; break; }
    }
  }
  if (wM > 0.0) {
    zM /= wM;
    // Luft zwischen Auge und Wolke (dieselbe wie vor dem Land)
    float a = 1.0 - T;
    L = terraAerial(L / max(a, 1e-3), d, zM) * a;
    float cam = clamp((uCamPos.y - uFogBase) * uFogFalloff, -3.0, 30.0), k = d.y * uFogFalloff;
    float fo = 1.0 - exp(-uFogDensity * exp(-cam) * (abs(k) > 1e-6 ? (1.0 - exp(-clamp(zM * k, -30.0, 30.0))) / k : zM));
    L = mix(L, terraFogColor(d) * a, fo);
    oDep = vec4(zF * 0.001, max(zB, zF + 20.0) * 0.001, zM * 0.001, 1.0);
  }

  // ── Schleierwolken in 9 km Höhe: Eisfasern, hinter den Wolken mit Volumen
  if (uReach.y > 0.01 && T > 0.01 && uCamPos.y < 8600.0 && d.y > 0.004) {
    float tc = crossing(d.y, 9000.0).y;
    vec2 cp = uCamPos.xz + d.xz * tc + uDrift * 1.8 + uCirrusOff;
    // Felder, wo Eis in der Luft liegt; darin Fasern, die der Höhenwind auszieht und verbiegt; darin lose Flocken
    float feld = textureLod(tMap, cp * (1.0 / 71000.0) + 0.21, 0.0).g, breit = tc * punkt / max(d.y, 0.02);
    vec2 bieg = vec2(textureLod(tMap, cp * (1.0 / 160000.0) + 0.61, 0.0).g, textureLod(tMap, cp.yx * (1.0 / 140000.0) + 0.17, 0.0).g) - 0.5, f = mat2(0.82, 0.57, -0.57, 0.82) * cp + bieg * 9000.0;
    float faser = mix(0.5, textureLod(tMap, f * vec2(1.0 / 96000.0, 1.0 / 15000.0), 0.0).g, 1.0 - smoothstep(700.0, 3000.0, breit));
    faser = faser * 0.58 + 0.42 * mix(0.5, textureLod(tMap, f * vec2(1.0 / 37000.0, 1.0 / 5300.0) + 0.43, 0.0).g, 1.0 - smoothstep(220.0, 1100.0, breit));
    float grenze = 1.02 - uReach.y * 0.86, c = smoothstep(grenze, grenze + 0.42, feld * 0.62 + faser * 0.38) * smoothstep(0.22, 0.86, faser);
    float al = c * 0.58 * smoothstep(0.004, 0.10, d.y) * (1.0 - smoothstep(9e4, 2.6e5, tc));
    vec3 S = uLightCol * (mix(hg(cosT, 0.72), 0.0796, 0.45)) * 4.0 * PI * 0.34 + uAmbTop * 0.42;
    S = terraAerial(S, d, min(tc, 1.2e5));
    L += T * al * S; T *= 1.0 - al;
  }
  // Ein einziger ungültiger Wert würde sich über das Gedächtnis (RESOLVE) von Bild zu Bild ausbreiten
  float chk = dot(L, vec3(1.0)) + T + oDep.x + oDep.y + oDep.z;
  if (!(chk >= 0.0 && chk < 1e5)) { L = vec3(0.0); T = 1.0; oDep = vec4(200.0, 200.0, 200.0, 1.0); }
  oCol = vec4(L * uFade, mix(1.0, T, uFade));
}`;

/** Bild an Bild: das alte Ergebnis an seinen neuen Platz holen und das neue leicht hineinmischen. */
export const RESOLVE = /* glsl */ `
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oDep;
uniform sampler2D tCur, tCurD, tHis, tHisD;
uniform mat4 uProjInv, uCamW, uPrevVP;
uniform vec3 uCamPos;
uniform vec2 uTexel;
uniform float uBlend;
void main() {
  vec4 c = texture2D(tCur, vUv), dp = texture2D(tCurD, vUv);
  vec4 lo = c, hi = c, m1 = c, m2 = c * c, dn = dp; float zn = dp.z;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    if (x == 0 && y == 0) continue;
    vec2 q = vUv + vec2(float(x), float(y)) * uTexel;
    vec4 s = texture2D(tCur, q); lo = min(lo, s); hi = max(hi, s); m1 += s; m2 += s * s;
    vec4 e = texture2D(tCurD, q); if (e.z < dn.z) dn = e; zn = min(zn, e.z);
  }
  m1 /= 9.0; vec4 sd = sqrt(max(m2 / 9.0 - m1 * m1, 0.0));
  lo = min(m1 - sd * 1.6, lo + sd * 0.5); hi = max(m1 + sd * 1.6, hi - sd * 0.5);
  vec4 v4 = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 d = normalize(mat3(uCamW) * (v4.xyz / v4.w));
  vec4 p = uPrevVP * vec4(uCamPos + d * min(zn, 60.0) * 1000.0, 1.0);
  vec2 q = p.xy / p.w * 0.5 + 0.5;
  float ok = p.w > 0.0 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 ? 1.0 : 0.0;
  vec4 h = texture2D(tHis, ok > 0.5 ? q : vUv), hd = texture2D(tHisD, ok > 0.5 ? q : vUv);
  float chk = dot(h, vec4(1.0)) + dot(hd.xyz, vec3(1.0));
  if (!(chk >= 0.0 && chk < 1e5)) { h = c; hd = dp; ok = 0.0; }
  h = clamp(h, lo, hi);
  float k = mix(1.0, uBlend, ok);
  c = mix(c, m1, 0.45);                                  // das Körnchenmuster des Augenblicks glätten, bevor es ins Gedächtnis geht
  oCol = mix(h, c, k);
  // Tiefe: Wo keine Wolke ist, gilt die der nächsten daneben – sonst hätten Wolkenränder vor dem Land Treppen
  if (dp.z > 150.0) dp = dn;
  oDep = dp.z > 150.0 ? mix(dp, hd, ok * step(hd.z, 150.0) * step(h.a, 0.999)) : hd.z > 150.0 ? dp : mix(hd, dp, max(k, 0.12));
}`;

/** Schattenkarte: Durchlässigkeit der Schicht in Richtung Sonne, von der Unterkante aus. */
export const SHADOW = (gene = GENE_CLOUD_SEED) => /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
layout(location = 0) out vec4 oCol;
${density(gene)}
uniform vec4 uShP;        // Mitte x/z, Breite [m], –
uniform vec3 uLightDir;
void main() {
  vec2 xz = uShP.xy + (vUv - 0.5) * uShP.z;
  vec3 dir = uLightDir; dir.y = max(dir.y, 0.12);
  float H = uLayer.y - uLayer.x, od = 0.0;
  const int N = 7;
  for (int i = 0; i < N; i++) {
    float h = (float(i) + 0.5) / float(N), s = h * H / dir.y;
    vec3 p = vec3(xz.x + dir.x * s, uLayer.x + h * H, xz.y + dir.z * s);
    vec2 m = cloudMap(p.xz);
    if (m.x > 0.0) od += cloudDensity(p, h, m, 1.0, 0.0);
  }
  float t = exp(-od * uLayer.w * (H / dir.y) / float(N) * 0.55);
  oCol = vec4(t, t, t, 1.0);
}`;

/**
 * Das fertige Wolkenbild am Himmel. Gerechnet ist es in einem Viertel der Bildbreite; hier bekommt es zurück, was dabei verloren ging. Erst wird es weich vergrößert (kubisch, in vier
 * Abfragen; die Körner des Gedächtnisses verschwinden dabei). Dann liest jeder Bildpunkt an dem Ort, an dem seine Wolke wirklich schwebt, dasselbe Rauschfeld noch einmal, in den Größen,
 * die für das kleine Bild zu fein waren (7 bis 30 m): Ränder fransen zu Blumenkohl aus, und dicht am Rand bekommen die Köpfe einen Hauch von Licht und Schatten. Weil der Ort stimmt, zieht das mit der Wolke
 */
export const HIMMEL = /* glsl */ `
precision highp float; precision highp sampler3D;
uniform sampler2D tCloud, tCloudD; uniform sampler3D tShape; uniform vec4 uCloudView, uKind; uniform mat4 uProjInv, uCamW; uniform vec3 uCamPos, uLightDir; uniform vec2 uDrift; uniform float uFein;
const float SHAPE_K = 1.0 / 4300.0, KORN = 64.0 * SHAPE_K;
vec4 weich(vec2 uv, vec2 s) {
  vec2 p = uv * s - 0.5, f = fract(p), i = p - f, r = 1.0 - f, w0 = r * r * r / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, g0 = w0 + w1, g1 = 1.0 - g0, a = (i + w1 / g0 - 0.5) / s, b = (i + w3 / g1 + 1.5) / s;
  return g0.y * (g0.x * texture2D(tCloud, a) + g1.x * texture2D(tCloud, vec2(b.x, a.y))) + g1.y * (g0.x * texture2D(tCloud, vec2(a.x, b.y)) + g1.x * texture2D(tCloud, b));
}
void main() {
  vec2 uv = gl_FragCoord.xy * uCloudView.xy, s = vec2(textureSize(tCloud, 0)); vec4 c = weich(uv, s); float z = texture2D(tCloudD, uv).z, a = 1.0 - c.a;
  vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(mat3(uCamW) * (v.xyz / v.w)); float punkt = max(length(dFdx(d)), length(dFdy(d))), steil = length(vec2(dFdx(a), dFdy(a))) / max(length(dFdx(uv) * s), 1e-4);
  float k = uFein * smoothstep(0.35, 1.2, z) * (1.0 - smoothstep(14.0, 26.0, z)) * (1.0 - 0.6 * uKind.y);
  if (a > 0.004 && k > 0.01) {
    float t = z * 1000.0, l1 = log2(max(t * punkt * KORN * 17.6, 1.0)), l2 = log2(max(t * punkt * KORN * 43.0, 1.0)); vec3 p = uCamPos + d * t, q = vec3(p.xz + uDrift, p.y * 1.15).xzy * SHAPE_K, e = uLightDir * 22.0 * SHAPE_K; q.y -= uKind.w * 0.0011;
    float n1 = textureLod(tShape, q * 17.6, l1).g, n2 = textureLod(tShape, q * 43.0 + 0.37, l2).g, m1 = textureLod(tShape, (q + e) * 17.6, l1 + 0.7).g;
    float n = (n1 - 0.5) * 0.64 + (n2 - 0.5) * 0.36, li = n1 - m1, rand = smoothstep(0.03, 0.2, steil);
    float x = clamp(a + n * 4.4 * a * (1.0 - a) * k, 0.0, 1.0); x = mix(x, clamp((x - 0.5) * (1.0 + 1.3 * k) + 0.5, 0.0, 1.0), rand);
    c.rgb *= x / max(a, 0.02) * (1.0 + clamp(li * 0.3, -0.07, 0.1) * k * smoothstep(0.1, 0.6, a) * (0.3 + 0.7 * smoothstep(1.0, 0.9, a))); c.a = 1.0 - x;
  }
  gl_FragColor = c;
}`;
