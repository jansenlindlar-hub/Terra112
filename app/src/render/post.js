// Nachbearbeitung – der Schritt vom "Spielbild" zum Kinobild.
// Die Welt wird in ein HDR-Zwischenbild gezeichnet (Licht darf heller als Weiß sein), danach folgen:
//   Umgebungsverdeckung  – weiche Kontaktschatten in Ecken und unter Dachkanten
//   Spiegelung           – Wasser und nasse Straßen zeigen, was wirklich dahinter steht (Fassung 10)
//   Gedächtnis           – das scharfe Bild entsteht aus vielen aufeinanderfolgenden (Fassung 10, siehe unten)
//   Bloom                – helle Lichter überstrahlen (Sonne, Fenster, Laternen)
//   Lichtstrahlen        – die Sonne bricht durch Lücken zwischen Häusern und Wolken
//   Auge                 – die Belichtung gewöhnt sich an Hell und Dunkel (Fassung 10)
//   Filmkurve + Farblook – ACES-Tonemapping, Sättigung, Kontrast, Farbstich nach Tageszeit
//   Vignette, Filmkorn, leichte Farbsäume
// Alles in eigenen kleinen Shadern, ohne Zusatzbibliothek.
//
// Je ruhiger, desto schärfer: TERRA zeichnet nur einen Teil der Bildpunkte und verschiebt das Raster in jedem Bild um
// einen Bruchteil davon. Das letzte Bild wandert mit der Kamera an seinen neuen Platz und nimmt die neuen Punkte auf
// (zeitliche Hochskalierung, wie sie auch Konsolen nutzen). Im Flug hält das die Kanten ruhig und kostet weit weniger
// als volle Auflösung mit Kantenglättung; wer stehen bleibt oder langsam schwebt, sieht das Bild binnen einer halben
// Sekunde schärfer werden, als es in einem Durchgang möglich wäre. Weil die Zahl der Punkte sich ohne Umbau der Puffer
// ändern lässt (nur der Ausschnitt wird kleiner), kann die Leistungsregelung sie in jedem Bild nachstellen.
//
// Drei Größen also (Fassung 0.24): gezeichnet wird iw × ih, das Gedächtnis hält w × h, und das fertige Bild hat W × H, auf Telefonen jeden Punkt des
// Bildschirms. Der letzte Schritt legt das Gedächtnis mit einem scharfen Filter auf den Bildschirm; Korn und Filmkurve rechnen dort schon in voller Feinheit.

import * as THREE from '../../vendor/three.min.js';
import { atmo, ATMO_GLSL } from './atmosphere.js';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const PREFILTER = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold; uniform float uGain;
void main() {
  vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c *= 0.25 * uGain;
  c = min(c, vec3(9.0));
  float br = max(c.r, max(c.g, c.b));
  float knee = uThreshold * 0.6;
  float soft = clamp(br - uThreshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-4);
  gl_FragColor = vec4(c * max(soft, br - uThreshold) / max(br, 1e-4), 1.0);
}`;

// 13-Punkt-Verkleinerung (ruhig, ohne Flimmern heller Punkte)
const DOWN = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 uTexel;
void main() {
  vec2 t = uTexel;
  vec3 a = texture2D(tSrc, vUv + t * vec2(-2.0, -2.0)).rgb, b = texture2D(tSrc, vUv + t * vec2(0.0, -2.0)).rgb, c = texture2D(tSrc, vUv + t * vec2(2.0, -2.0)).rgb;
  vec3 d = texture2D(tSrc, vUv + t * vec2(-2.0, 0.0)).rgb, e = texture2D(tSrc, vUv).rgb, f = texture2D(tSrc, vUv + t * vec2(2.0, 0.0)).rgb;
  vec3 g = texture2D(tSrc, vUv + t * vec2(-2.0, 2.0)).rgb, h = texture2D(tSrc, vUv + t * vec2(0.0, 2.0)).rgb, i = texture2D(tSrc, vUv + t * vec2(2.0, 2.0)).rgb;
  vec3 j = texture2D(tSrc, vUv + t * vec2(-1.0, -1.0)).rgb, k = texture2D(tSrc, vUv + t * vec2(1.0, -1.0)).rgb;
  vec3 l = texture2D(tSrc, vUv + t * vec2(-1.0, 1.0)).rgb, m = texture2D(tSrc, vUv + t * vec2(1.0, 1.0)).rgb;
  vec3 o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  gl_FragColor = vec4(o, 1.0);
}`;

const UP = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 uTexel; uniform float uSpread;
void main() {
  vec2 t = uTexel * uSpread;
  vec3 s = texture2D(tSrc, vUv).rgb * 4.0;
  s += (texture2D(tSrc, vUv + vec2(t.x, 0.0)).rgb + texture2D(tSrc, vUv - vec2(t.x, 0.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, t.y)).rgb + texture2D(tSrc, vUv - vec2(0.0, t.y)).rgb) * 2.0;
  s += texture2D(tSrc, vUv + t).rgb + texture2D(tSrc, vUv - t).rgb + texture2D(tSrc, vUv + vec2(t.x, -t.y)).rgb + texture2D(tSrc, vUv + vec2(-t.x, t.y)).rgb;
  gl_FragColor = vec4(s / 16.0 + texture2D(tAdd, vUv).rgb, 1.0);
}`;

const RAYS = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 uSun; uniform float uAspect;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  const int N = 22;
  vec2 delta = (vUv - uSun) * (0.9 / float(N));
  vec2 uv = vUv - delta * ign(gl_FragCoord.xy);
  vec3 acc = vec3(0.0);
  float w = 1.0;
  for (int i = 0; i < N; i++) { uv -= delta; acc += min(texture2D(tSrc, uv).rgb, vec3(3.0)) * w; w *= 0.94; }
  // nur in der Nähe der Sonne am Bild
  vec2 d = (vUv - uSun) * vec2(uAspect, 1.0);
  gl_FragColor = vec4(acc / float(N) * smoothstep(1.25, 0.1, length(d)), 1.0);
}`;

// uUv: Anteil des Tiefenpuffers, der in diesem Bild benutzt wird (die Auflösung ändert sich ohne Umbau)
const SSAO = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tDepth; uniform mat4 uProj; uniform mat4 uProjInv; uniform float uRadius; uniform vec2 uSize; uniform vec2 uUv; uniform float uFrame, uSicht;          // uSicht: so weit sieht man [m]. Im Dunst und unter Wasser liegt über dem Fernen eigenes Licht, da gibt es keine dunklen Ecken mehr
vec3 viewPos(vec2 uv) {
  float d = texture2D(tDepth, uv * uUv).x;
  vec4 p = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  float depth = texture2D(tDepth, vUv * uUv).x;
  if (depth >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 p = viewPos(vUv);
  // Normale aus Nachbartiefen; jeweils die Seite mit dem kleineren Sprung (saubere Kanten)
  vec2 px = 1.0 / uSize;
  vec3 r = viewPos(vUv + vec2(px.x, 0.0)) - p, l = p - viewPos(vUv - vec2(px.x, 0.0));
  vec3 u = viewPos(vUv + vec2(0.0, px.y)) - p, d = p - viewPos(vUv - vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float dist = -p.z;
  float radius = uRadius * (1.0 + dist * 0.012);
  float ang = fract(ign(gl_FragCoord.xy) + uFrame * 0.61803399) * 6.2831853;
  vec3 t = normalize(vec3(cos(ang), sin(ang), 0.0) - n * dot(vec3(cos(ang), sin(ang), 0.0), n));
  vec3 b = cross(n, t);
  float occ = 0.0;
  for (int i = 0; i < AO_N; i++) {
    float fi = float(i) + 0.5;
    float a = fi * 2.399963, rr = sqrt(fi / float(AO_N));
    vec3 h = vec3(cos(a) * rr, sin(a) * rr, sqrt(max(0.0, 1.0 - rr * rr)));
    vec3 s = p + (t * h.x + b * h.y + n * h.z) * radius * (0.25 + 0.75 * fi / float(AO_N));
    vec4 q = uProj * vec4(s, 1.0);
    vec2 suv = q.xy / q.w * 0.5 + 0.5;
    float sz = viewPos(suv).z;
    float range = smoothstep(0.0, 1.0, radius / max(abs(p.z - sz), 1e-3));
    occ += step(s.z + 0.06 + dist * 0.002, sz) * range;
  }
  float ao = 1.0 - occ / float(AO_N);
  ao = mix(ao, 1.0, smoothstep(0.36, 1.0, dist / uSicht));
  gl_FragColor = vec4(ao, dist, 0.0, 1.0);
}`;

const AOBLUR = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 uDir;
void main() {
  vec2 c = texture2D(tSrc, vUv).rg;
  float sum = c.r * 0.3, wsum = 0.3;
  for (int i = -3; i <= 3; i++) {
    if (i == 0) continue;
    vec2 s = texture2D(tSrc, vUv + uDir * float(i)).rg;
    float w = (1.0 - abs(float(i)) / 4.5) * smoothstep(1.0, 0.0, abs(s.g - c.g) / (0.6 + c.g * 0.03));
    sum += s.r * w; wsum += w;
  }
  gl_FragColor = vec4(sum / wsum, c.g, 0.0, 1.0);
}`;

// Spiegelung: Wo ein Material spiegelt, schreibt es 1 − Spiegelkraft in den Alphakanal des Zwischenbilds. Von dort läuft
// ein Strahl über die Wasserfläche durch den Tiefenpuffer, bis er auf ein Haus, ein Boot, ein Ufer trifft; trifft er
// nichts, zeigt er die Ferne (Berge, Wolken, Sonne) an der gespiegelten Stelle des Bilds, und was dort nicht im Bild ist,
// ersetzt der gerechnete Himmel. Ergebnis: rgb = Spiegelbild × Fresnel, a = 1, wo überhaupt gespiegelt wird.
const SSR = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tScene, tDepth;
uniform mat4 uProj, uProjInv, uCamW, uView;
uniform vec3 uCamPos; uniform vec2 uUv; uniform float uFrame, uGroundY, uWave;
#define cameraPosition uCamPos
${ATMO_GLSL}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float depthAt(vec2 uv) { return texture2D(tDepth, uv * uUv).x; }
float viewZ(float d) { return uProjInv[3].z / (uProjInv[2].w * (d * 2.0 - 1.0) + uProjInv[3].w); }
vec3 sceneAt(vec2 uv) { return min(texture2D(tScene, uv * uUv).rgb, vec3(24.0)); }
void main() {
  gl_FragColor = vec4(0.0);
  float mirror = 1.0 - texture2D(tScene, vUv * uUv).a;
  if (mirror < 0.04) return;
  float d = depthAt(vUv);
  vec4 h = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rayV = h.xyz / h.w; rayV /= -rayV.z;
  vec3 dirW = normalize(mat3(uCamW) * rayV);
  bool far = d >= 0.99999;
  // Fernsicht: ihre Tiefe ist schon gelöscht – das Wasser dort liegt auf der Höhe des Geländes
  float t = far ? clamp((uCamPos.y - uGroundY) / max(-dirW.y, 0.002), 50.0, 60000.0) : 0.0;
  vec3 P = far ? uCamPos + dirW * t : (uCamW * vec4(rayV * -viewZ(d), 1.0)).xyz;
  vec3 V = -dirW;
  float dist = length(P - uCamPos);
  // Wellen: nah als Neigung, fern nur noch als Verwischung in die Höhe
  float n1 = terraNoise(P.xz * 0.21 + uTime * vec2(0.13, 0.09)), n2 = terraNoise(P.xz * 0.21 + vec2(17.3, 4.1) - uTime * vec2(0.10, 0.12));
  float n3 = terraNoise(P.xz * 0.9 - uTime * vec2(0.31, 0.22)), n4 = terraNoise(P.xz * 0.9 + vec2(7.7, 31.0) + uTime * vec2(0.27, 0.33));
  float j1 = fract(ign(gl_FragCoord.xy) + uFrame * 0.61803399), j2 = fract(ign(gl_FragCoord.yx + 31.7) + uFrame * 0.75487767);
  float near = exp(-dist / 260.0), amp = uWave * (0.25 + 0.75 * mirror);
  vec2 tilt = ((vec2(n1, n2) - 0.5) * 0.055 + (vec2(n3, n4) - 0.5) * 0.04 * near) * amp;
  vec2 smear = (vec2(j1, j2) - 0.5) * vec2(0.03, 0.03) * amp + normalize(dirW.xz + 1e-5) * (j1 - 0.5) * 0.045 * amp;
  vec3 N = normalize(vec3(tilt.x + smear.x, 1.0, tilt.y + smear.y));
  vec3 R = reflect(dirW, N);
  R.y = abs(R.y) + 0.002;
  R = normalize(R);
  float nv = clamp(dot(N, V), 0.0, 1.0), F = 0.022 + 0.978 * pow(1.0 - nv, 5.0);
  F = min(F, 0.86);

  vec3 col = terraSkyColor(R); float conf = 1.0;
  // Sonne im Spiegelbild trägt schon der Glanz des Materials; hier zählt, was im Bild steht
  bool hit = false; vec2 huv = vec2(0.0);
  if (!far) {
    vec3 o = (uView * vec4(P + vec3(0.0, 0.05, 0.0), 1.0)).xyz, r = mat3(uView) * R;
    float len = 1.2 + dist * 0.02, s = len * (0.3 + j2), prev = 0.0;
    for (int i = 0; i < SSR_N; i++) {
      vec3 q = o + r * s;
      if (q.z > -0.4) break;
      vec4 c = uProj * vec4(q, 1.0);
      vec2 uv = c.xy / c.w * 0.5 + 0.5;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
      float sd = depthAt(uv);
      if (sd < 0.99999) {
        float sz = viewZ(sd), diff = sz - q.z;               // > 0: der Strahl ist hinter der Fläche
        if (diff > 0.0 && diff < max(3.0, (s - prev) * 2.2 + dist * 0.01)) {
          float a = prev, b = s;
          for (int k = 0; k < 4; k++) {
            float m = 0.5 * (a + b); vec4 cm = uProj * vec4(o + r * m, 1.0); vec2 um = cm.xy / cm.w * 0.5 + 0.5;
            if (viewZ(depthAt(um)) > (o + r * m).z) { b = m; uv = um; } else a = m;
          }
          // Flach gesehen liegt zwischen zwei Zeilen der Tiefe viel Wasser: Was nicht über den Spiegel ragt, ist er selbst
          vec4 hw = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 hv = hw.xyz / hw.w; float hy = uCamPos.y + dot(vec3(uCamW[0].y, uCamW[1].y, uCamW[2].y), hv / -hv.z * -viewZ(depthAt(uv)));
          if (hy > P.y + 0.03 + dist * 0.0025) { hit = true; huv = uv; break; }
        }
      }
      prev = s; s += len; len *= 1.32;
    }
  }
  if (!hit) {
    vec4 c = uProj * vec4(mat3(uView) * R, 0.0);             // unendlich weit weg
    vec2 uv = c.xy / c.w * 0.5 + 0.5;
    if (c.w > 0.0 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 && depthAt(uv) >= 0.99999) { hit = true; huv = uv; }
  }
  if (hit) {
    vec2 e = smoothstep(vec2(0.0), vec2(0.06, 0.05), huv) * smoothstep(vec2(0.0), vec2(0.06, 0.05), 1.0 - huv);
    col = mix(col, sceneAt(huv), e.x * e.y);
  }
  vec3 outc = col * F;
  if (!(dot(outc, vec3(1.0)) < 1e4)) outc = vec3(0.0);
  gl_FragColor = vec4(outc, 1.0);          // die Spiegelkraft selbst kommt beim Zusammensetzen aus dem Bild in voller Schärfe
}`;

// Das Gedächtnis des Bildes (zeitliche Hochskalierung).
const TEMPORAL = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tScene, tDepth, tHist, tAO, tSSR;
uniform vec2 uIn;        // Punkte dieses Bildes (Breite, Höhe)
uniform vec2 uUv;        // benutzter Anteil der Puffer
uniform vec2 uOut;       // Punkte des fertigen Bildes
uniform vec2 uJit;       // Versatz des Rasters in Punkten
uniform mat4 uProjInv, uCamW, uPrevVP;
uniform vec3 uCamPos; uniform float uGroundY, uMaxN, uReset, uAO, uSSR;
uniform vec4 uMover; uniform vec3 uMoverD; uniform float uKenn;
float Y[9];             // Helligkeit der neun Nachbarn
vec3 enc(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 dec(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 2e-3); }
float viewZ(float d) { return uProjInv[3].z / (uProjInv[2].w * (d * 2.0 - 1.0) + uProjInv[3].w); }
// Altes Bild scharf lesen (Catmull-Rom in fünf Abfragen, Jimenez 2016)
vec4 history(vec2 uv) {
  vec2 p = uv * uOut, c = floor(p - 0.5) + 0.5, f = p - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2, t0 = (c - 1.0) / uOut, t3 = (c + 2.0) / uOut, t12 = (c + w2 / w12) / uOut;
  vec4 s = texture2D(tHist, vec2(t12.x, t0.y)) * (w12.x * w0.y) + texture2D(tHist, vec2(t0.x, t12.y)) * (w0.x * w12.y) + texture2D(tHist, t12) * (w12.x * w12.y)
         + texture2D(tHist, vec2(t3.x, t12.y)) * (w3.x * w12.y) + texture2D(tHist, vec2(t12.x, t3.y)) * (w12.x * w3.y);
  float w = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
  return s / w;
}
// Kanten von Dingen, die sich bewegen, haben kein Gedächtnis: Was gerade erst frei wurde, zeigt die Treppen des groben Rasters. Dort – und nur dort –
// wird entlang der Kante gemittelt (nach Lottes, FXAA), bis das Gedächtnis übernimmt. c: Farbe hier, px: Ort im Raster, k: wie sehr
vec3 kante(vec3 c, vec2 px, float k) {
  float mi = min(Y[4], min(min(Y[1], Y[7]), min(Y[3], Y[5]))), ma = max(Y[4], max(max(Y[1], Y[7]), max(Y[3], Y[5]))); if (ma - mi < max(0.02, ma * 0.10)) return c;
  vec2 d = vec2((Y[0] + Y[2]) - (Y[6] + Y[8]), (Y[0] + Y[6]) - (Y[2] + Y[8])); d *= 1.0 / (min(abs(d.x), abs(d.y)) + max((Y[0] + Y[2] + Y[6] + Y[8]) * 0.03, 0.008)); d = clamp(d, -5.0, 5.0);
  vec2 g = 1.0 / vec2(textureSize(tScene, 0)), o = (px - uJit) * g, r1 = 0.5 * g, r2 = uIn * g - r1;
  vec3 A = 0.5 * (enc(max(texture2D(tScene, clamp(o - d * g * 0.1667, r1, r2)).rgb, 0.0)) + enc(max(texture2D(tScene, clamp(o + d * g * 0.1667, r1, r2)).rgb, 0.0)));
  vec3 B = 0.5 * A + 0.25 * (enc(max(texture2D(tScene, clamp(o - d * g * 0.5, r1, r2)).rgb, 0.0)) + enc(max(texture2D(tScene, clamp(o + d * g * 0.5, r1, r2)).rgb, 0.0))); float l = dot(B, vec3(0.299, 0.587, 0.114));
  vec3 C = l < mi || l > ma ? A : B; return dot(C, vec3(1.0)) < 9.0 ? mix(c, C, k) : c;
}
void main() {
  vec2 px = vUv * uIn;
  ivec2 i0 = ivec2(floor(px - uJit)), hiI = ivec2(uIn) - 1;
  vec3 sum = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0), lo = vec3(1e3), hi = vec3(0.0); float ws = 0.0, wm = 0.0, dmin = 1.0, mirS = 0.0, kenn = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 q = clamp(i0 + ivec2(x, y), ivec2(0), hiI);
    vec4 s = texelFetch(tScene, q, 0);
    vec2 dl = vec2(q) + 0.5 + uJit - px;
    float w = exp(-2.1 * dot(dl, dl));
    vec3 c = enc(max(s.rgb, 0.0));
    if (!(dot(c, vec3(1.0)) < 9.0)) c = vec3(0.0);
    sum += c * w; ws += w; wm = max(wm, w); mirS += clamp(1.0 - s.a, 0.0, 1.0) * w;
    m1 += c; m2 += c * c; lo = min(lo, c); hi = max(hi, c); Y[(y + 1) * 3 + x + 1] = dot(c, vec3(0.299, 0.587, 0.114));
    float dq = texelFetch(tDepth, q, 0).x; if (dq < dmin) { dmin = dq; kenn = s.a; }
  }
  // Die eigene Figur steht mit Deckkraft 2 im Bild (avatar/avatars.js). Sie fliegt mit der Kamera mit, der Boden daneben nicht
  bool fig = false;
  // Wo war dieser Punkt im letzten Bild?
  vec4 h = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rayV = h.xyz / h.w; rayV /= -rayV.z;
  vec3 W;
  if (dmin >= 0.99999) { vec3 dw = normalize(mat3(uCamW) * rayV); W = uCamPos + dw * (dw.y < -0.002 ? clamp((uCamPos.y - uGroundY) / -dw.y, 100.0, 90000.0) : 90000.0); }
  else W = (uCamW * vec4(rayV * -viewZ(dmin), 1.0)).xyz;
  if (uMover.w > 0.0) { float e = distance(W, uMover.xyz) / uMover.w; if (uKenn > 0.5 ? kenn > 1.5 && e < 1.5 : e < 1.0) { fig = uKenn > 0.5; W -= uMoverD; } }
  vec4 p = uPrevVP * vec4(W, 1.0);
  vec2 q = p.xy / p.w * 0.5 + 0.5;
  bool ok = uReset < 0.5 && p.w > 0.0 && q.x > 0.001 && q.x < 0.999 && q.y > 0.001 && q.y < 0.999;
  vec3 cur = sum / ws; m1 /= 9.0;
  // Die Zahl der gesammelten Bilder trägt ein Vorzeichen: negativ heißt, hier war die Figur. Ist sie weitergeschwungen, darf ihr altes Bild nicht stehen bleiben (und umgekehrt).
  // Am Rand wandert die Grenze mit dem Raster um einen Punkt; dort genügt ein Nachbar von gleicher Art
  float alt = 0.0;
  if (ok) {
    ivec2 hq = ivec2(q * uOut), hm = ivec2(uOut) - 1; alt = texelFetch(tHist, clamp(hq, ivec2(0), hm), 0).a;
    if (uKenn > 0.5 && uMover.w > 0.0 && (alt < 0.0) != fig) {
      int r = int(ceil(1.2 * uOut.x / uIn.x)); bool da = false;
      for (int i = 0; i < 4; i++) if ((texelFetch(tHist, clamp(hq + ivec2(i < 2 ? -r : r, (i & 1) == 0 ? -r : r), ivec2(0), hm), 0).a < 0.0) == fig) da = true;
      if (!da) ok = false;
    }
    alt = abs(alt);
  }
  float jung = 1.0 - smoothstep(1.0, 4.0, ok ? alt : 0.0); if (jung > 0.02) cur = kante(cur, px, jung);
  vec3 sd = sqrt(max(m2 / 9.0 - m1 * m1, 0.0));

  // Verdeckung und Spiegelung gelten für das neue Bild; ihr Rauschen mittelt das Gedächtnis weg
  vec3 lit = dec(cur), lit0 = lit;
  lit *= mix(1.0, texture2D(tAO, vUv).r, uAO);
  vec3 curE, shift, litLo = lit, litHi = lit;
  if (uSSR > 0.0) {
    // Das Spiegelbild rauscht (jeder Punkt würfelt seine Welle): fünf Nachbarn mitteln und den Rahmen so weit fassen,
    // wie sie streuen – dann darf das Gedächtnis den Rest glätten. Gerechnet ist es in halber Auflösung; wie stark es
    // gilt, sagt das Bild selbst in voller Schärfe (mir) – sonst hätten Ufer und Figuren vor Wasser Treppen.
    float mir = mirS / ws;
    if (mir > 0.02) {
      vec2 e = 1.6 / vec2(textureSize(tSSR, 0));
      vec4 sr = vec4(0.0); vec3 mn = vec3(1e3), mx = vec3(0.0);
      for (int i = 0; i < 9; i++) {
        vec2 o = i == 0 ? vec2(0.0) : i < 5 ? vec2(i < 3 ? -1.0 : 1.0, (i & 1) == 0 ? 1.0 : -1.0) : vec2(i == 5 ? -2.4 : i == 6 ? 2.4 : 0.0, i == 7 ? -2.4 : i == 8 ? 2.4 : 0.0);
        if (i == 5 && sr.a > 0.35) break;                  // die weiter entfernten nur, wenn nah nichts Gültiges liegt
        vec4 q = texture2D(tSSR, vUv + o * e);
        float w = q.a * (i == 0 ? 0.3 : 0.175);
        sr += vec4(q.rgb / max(q.a, 1e-3), 1.0) * w;
        if (q.a > 0.5) { mn = min(mn, q.rgb / q.a); mx = max(mx, q.rgb / q.a); }
      }
      if (sr.a > 0.0) { vec3 r = sr.rgb / sr.a; lit += r * mir; litLo += min(mn, r) * mir; litHi += max(mx, r) * mir; }
    }
  }
  curE = enc(lit); shift = curE - cur;
  vec3 sLo = min(enc(litLo) - cur, shift), sHi = max(enc(litHi) - cur, shift);
  lo += min(sLo, 0.0); hi += max(sHi, 0.0);

  float n = 0.0; vec3 old = curE;
  if (ok) {
    vec4 g = history(q);
    n = clamp(alt, 0.0, 64.0);
    old = enc(max(g.rgb, 0.0));
    if (!(dot(old, vec3(1.0)) < 9.0)) { old = curE; n = 0.0; }
    float speed = length((q - vUv) * uOut);
    // Was aus dem Rahmen der Nachbarpunkte fällt, war etwas anderes: zurückholen. Je ruhiger, desto weiter der Rahmen.
    float k = mix(2.6, 1.15, clamp(speed * 0.5, 0.0, 1.0));
    vec3 a = max(m1 + sLo - sd * k, lo - sd * 0.25), b = min(m1 + sHi + sd * k, hi + sd * 0.25);
    vec3 cl = clamp(old, a, b);
    float weg = clamp(length(cl - old) * 6.0, 0.0, 1.0); n *= 1.0 - 0.75 * weg; weg *= 1.0 - jung; if (weg > 0.1) curE += kante(cur, px, weg) - cur;          // auch wo das Gedächtnis verworfen wird
    n = min(n, mix(uMaxN, min(uMaxN, 9.0), clamp(speed * 0.35, 0.0, 1.0)));
    old = cl;
  }
  float al = clamp(wm / (n * 0.55 + wm), 0.02, 1.0);
  gl_FragColor = vec4(dec(mix(old, curE, al)), fig ? -n - wm : n + wm);
}`;

// Das Auge: mittlere Helligkeit des Bildes (Mitte zählt mehr) und langsames Nachziehen, heller schneller als dunkler.
const EYE = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSrc, tPrev; uniform vec2 uUv; uniform float uRate, uReset;
void main() {
  float s = 0.0, w = 0.0;
  for (int y = 0; y < 9; y++) for (int x = 0; x < 9; x++) {
    vec2 p = (vec2(float(x), float(y)) + 0.5) / 9.0;
    vec2 d = p - vec2(0.5, 0.46);
    float k = exp(-dot(d, d) * 3.2);
    float l = dot(min(texture2D(tSrc, p * uUv).rgb, vec3(6.0)), vec3(0.2126, 0.7152, 0.0722));
    s += log2(max(l, 1e-4)) * k; w += k;
  }
  float l = exp2(s / w), o = texture2D(tPrev, vec2(0.5)).r;
  if (!(l > 0.0 && l < 1e4)) l = o;
  float r = uReset > 0.5 || !(o > 0.0) ? 1.0 : 1.0 - exp(-uRate * (l > o ? 1.6 : 0.9));
  gl_FragColor = vec4(mix(o, l, r), 0.0, 0.0, 1.0);
}`;

// Das Auge sieht nicht nur ein Bild, es wandert: In der schattigen Gasse öffnet es sich, am Himmel darüber schließt es sich.
// Dafür ein grobes Bild der örtlichen Helligkeit (Logarithmus), weich und mit kurzem Gedächtnis.
const LOC = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSrc, tPrev; uniform vec2 uUv, uCell; uniform float uRate, uReset;
void main() {
  float s = 0.0, w = 0.0;
  for (int y = 0; y < 5; y++) for (int x = 0; x < 5; x++) {
    vec2 o = (vec2(float(x), float(y)) - 2.0) * 0.55, p = clamp(vUv + o * uCell, 0.003, 0.997);
    float k = exp(-dot(o, o) * 1.1);
    s += log2(max(dot(min(texture2D(tSrc, p * uUv).rgb, vec3(6.0)), vec3(0.2126, 0.7152, 0.0722)), 1e-4)) * k; w += k;
  }
  float l = s / w, o = texture2D(tPrev, vUv).r;
  if (!(l > -20.0 && l < 20.0)) l = o;
  gl_FragColor = vec4(mix(o, l, uReset > 0.5 ? 1.0 : uRate), 0.0, 0.0, 1.0);
}`;
const LOC_W = 18, LOC_H = 32;
/**
 * Kontrollansicht (Adresse mit ?roh=1): alles aus, was das Bild erst nach dem Zeichnen schöner macht – Überstrahlen, Lichtstrahlen, örtliche Anpassung,
 * Farbblick, Vignette, Korn, Farbsäume. Es bleiben die Belichtung des Auges und die Filmkurve, ohne die ein HDR-Bild nicht auf den Schirm passt. So zeigt sich,
 * ob Material und Licht für sich tragen. Eine Tiefenunschärfe gibt es in TERRA nicht
 */
export const ROH = new URLSearchParams(globalThis.location?.search || '').get('roh') === '1';
const nackt = (l) => ({ exposure: l.exposure, eye: l.eye, eyeMax: l.eyeMax, key: l.key, threshold: 99, bloom: 0, local: 0, sat: 1, contrast: 1, vignette: 0, grain: 0 });

/** Filmkurve, linear → linear. Ein eigener Baustein, weil GENESIS (src/evolve) ihn neu schreiben darf. */
export const GENE_TONE_SEED = /* glsl */ `
// @genesis:begin filmkurve
// ACES-Filmkurve (Näherung nach Stephen Hill)
vec3 gTon(vec3 c) {
  c = vec3(dot(c, vec3(0.59719, 0.35458, 0.04823)), dot(c, vec3(0.07600, 0.90834, 0.01566)), dot(c, vec3(0.02840, 0.13383, 0.83777)));
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  c = vec3(dot(c, vec3(1.60475, -0.53108, -0.07367)), dot(c, vec3(-0.10208, 1.10813, -0.00605)), dot(c, vec3(-0.00327, -0.07276, 1.07602)));
  return clamp(c, 0.0, 1.0);
}
// @genesis:end`;

// Kinoschärfe: Unscharf wird, was vor oder hinter der Schärfeebene liegt, so stark wie bei einem echten Objektiv. Scharfes blutet nicht in Unscharfes, Vorderes darf überlaufen
const SCHAERFE = /* glsl */ `
varying vec2 vUv; uniform sampler2D tSrc, tDepth; uniform mat4 uProjInv; uniform vec2 uUvS, uUvD, uPx; uniform float uFokus, uBlende, uMax;
float tiefe(vec2 uv) { vec4 p = uProjInv * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv * uUvD).r * 2.0 - 1.0, 1.0); return -p.z / p.w; }
float kreis(float z) { return clamp(uBlende * abs(z - uFokus) / max(z, 0.05), 0.0, uMax); }
void main() {
  float z0 = tiefe(vUv), r0 = kreis(z0); vec3 s = texture2D(tSrc, vUv * uUvS).rgb; float g = 1.0, w = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  for (int i = 0; i < 40; i++) { float r = sqrt((float(i) + 0.5) / 40.0) * uMax, a = float(i) * 2.39996323 + w; vec2 uv = clamp(vUv + vec2(cos(a), sin(a)) * r * uPx, 0.0, 1.0); float z = tiefe(uv), rz = kreis(z), n = z > z0 + 0.03 ? min(rz, r0) : rz, m = smoothstep(r - 1.2, r + 1.2, n); vec3 q = texture2D(tSrc, uv * uUvS).rgb; m *= 1.0 + 0.8 * smoothstep(1.2, 5.0, max(q.r, max(q.g, q.b))); s += q * m; g += m; }
  gl_FragColor = vec4(s / g, 1.0);
}`;

const COMPOSITE = (tone = GENE_TONE_SEED) => /* glsl */ `
varying vec2 vUv;
uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tAO; uniform sampler2D tRays; uniform sampler2D tEye; uniform sampler2D tLoc;
uniform float uExposure, uBloom, uRays, uAO, uSat, uContrast, uVignette, uGrain, uTime, uFringe, uFade, uSharp, uKey, uEyeK, uEyeMax, uLocK, uDrall, uWelle, uUhr, uHalo;
uniform vec3 uTint; uniform vec3 uShadowTint; uniform vec3 uFadeColor; uniform float uAlpha; uniform vec2 uUv, uTexel; uniform float uGross;
${tone}
vec3 zus(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 aus(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 2e-3); }
/**
 * Vom Bildgedächtnis auf den feineren Bildschirm: kubisch in fünf Abfragen, mit mehr Zug als Catmull-Rom (uGross 0,5 … 0,8), damit Kanten stehen statt zu
 * verschwimmen. Ein heller oder dunkler Saum kann nicht entstehen: Der Wert bleibt nahe bei dem, was die vier nächsten Punkte hergeben.
 */
vec3 fein(vec2 uv) {
  vec2 g = 1.0 / uTexel, p = uv * g - 0.5, c = floor(p), f = p - c, f2 = f * f, f3 = f2 * f; float A = uGross;
  vec2 w0 = -A * f + 2.0 * A * f2 - A * f3, w1 = 1.0 + (A - 3.0) * f2 + (2.0 - A) * f3, w2 = A * f + (3.0 - 2.0 * A) * f2 + (A - 2.0) * f3, w3 = A * (f3 - f2), w12 = w1 + w2;
  vec2 m = (c + 0.5 + w2 / w12) * uTexel, l = (c - 0.5) * uTexel, r = (c + 2.5) * uTexel; ivec2 i = ivec2(c), hi = ivec2(g) - 1;
  vec3 a = zus(texelFetch(tScene, clamp(i, ivec2(0), hi), 0).rgb), b = zus(texelFetch(tScene, clamp(i + ivec2(1, 0), ivec2(0), hi), 0).rgb), d = zus(texelFetch(tScene, clamp(i + ivec2(0, 1), ivec2(0), hi), 0).rgb), e = zus(texelFetch(tScene, clamp(i + 1, ivec2(0), hi), 0).rgb);
  vec3 mn = min(min(a, b), min(d, e)), mx = max(max(a, b), max(d, e)), sp = (mx - mn) * 0.18;
  vec4 s = vec4(zus(texture2D(tScene, m).rgb), 1.0) * (w12.x * w12.y) + vec4(zus(texture2D(tScene, vec2(m.x, l.y)).rgb), 1.0) * (w12.x * w0.y) + vec4(zus(texture2D(tScene, vec2(l.x, m.y)).rgb), 1.0) * (w0.x * w12.y)
         + vec4(zus(texture2D(tScene, vec2(r.x, m.y)).rgb), 1.0) * (w3.x * w12.y) + vec4(zus(texture2D(tScene, vec2(m.x, r.y)).rgb), 1.0) * (w12.x * w3.y);
  return aus(clamp(s.rgb / s.a, max(mn - sp, 0.0), min(mx + sp, 0.9995)));
}
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  vec2 c2 = vUv - 0.5, wv = vUv;
  // Fiebertraum (features/genesis/luft.js): Das Bild atmet, die Farben wandern
  if (uWelle > 0.002) wv += uWelle * (0.25 - c2 * c2).x * 4.0 * vec2(sin(vUv.y * 8.0 + uUhr * 0.8) * 0.0045, sin(vUv.x * 6.0 - uUhr * 0.62) * 0.006);
  vec2 uv = clamp(wv, 0.0, 1.0) * uUv;
  vec3 col;
  if (uFringe > 0.0) {
    vec2 off = c2 * dot(c2, c2) * uFringe * uUv;
    col = vec3(texture2D(tScene, uv + off).r, texture2D(tScene, uv).g, texture2D(tScene, uv - off).b);
  } else col = uGross > 0.0 ? fein(uv) : texture2D(tScene, uv).rgb;
  if (uSharp > 0.0) {
    // Schärfe zurückholen, die das Gedächtnis kostet – nur so viel, wie die Nachbarn hergeben (kein Heiligenschein)
    vec3 a = texture2D(tScene, uv + vec2(uTexel.x, 0.0)).rgb, b = texture2D(tScene, uv - vec2(uTexel.x, 0.0)).rgb;
    vec3 c = texture2D(tScene, uv + vec2(0.0, uTexel.y)).rgb, d = texture2D(tScene, uv - vec2(0.0, uTexel.y)).rgb;
    vec3 mn = min(col, min(min(a, b), min(c, d))), mx = max(col, max(max(a, b), max(c, d)));
    col = clamp(col + (col * 4.0 - a - b - c - d) * uSharp, mn, mx);
  }
  col *= mix(1.0, texture2D(tAO, vUv).r, uAO);
  // Das Auge gewöhnt sich – aber nur ein Stück weit: Nacht bleibt Nacht, Mittag bleibt hell
  if (uEyeK > 0.0) {
    float avg = max(texture2D(tEye, vec2(0.5)).r, 1e-3);
    col *= clamp(pow(uKey / avg, uEyeK), 0.62, uEyeMax);
    // Örtlich: Schatten heller, helle Flächen dunkler als der Durchschnitt. Die eigene Helligkeit des Punkts zählt mit –
    // so bleibt an der Kante zwischen Haus und Himmel kein Schein stehen.
    if (uLocK > 0.0) {
      float own = log2(max(dot(texture2D(tScene, uv).rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-4));
      col *= exp2(clamp((log2(avg) - mix(texture2D(tLoc, vUv).r, own, 0.4)) * uLocK, -1.1, 1.3));
    }
  }
  { vec3 bl = texture2D(tBloom, vUv).rgb; col += bl * uBloom; if (uHalo > 0.0) col += vec3(1.0, 0.27, 0.08) * max(max(bl.r, bl.g) - 0.12, 0.0) * uHalo; }   // Lichthof: helles Licht streut im Film rötlich zurück
  col += texture2D(tRays, vUv).rgb * uRays;
  col *= uExposure;
  col = gTon(col / 0.6);
  // ab hier im Anzeige-Farbraum (sRGB): dort wirken Kontrast und Farblook so, wie das Auge sie liest
  col = mix(col * 12.92, 1.055 * pow(max(col, 0.0031308), vec3(0.41666)) - 0.055, step(0.0031308, col));
  // Farblook: Schatten leicht getönt, Lichter leicht warm oder kühl, je nach Tageszeit
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat);
  if (uDrall > 0.002) { float a = uDrall * (0.5 * sin(uUhr * 0.17) + 0.42 * sin(uUhr * 0.29 + vUv.x * 2.4 + l * 3.0)); const vec3 kk = vec3(0.57735); col = max(col * cos(a) + cross(kk, col) * sin(a) + kk * dot(kk, col) * (1.0 - cos(a)), 0.0); }
  col = mix(col, col * col * (3.0 - 2.0 * col), (uContrast - 1.0) * 4.0);
  col *= mix(vec3(1.0), uTint, smoothstep(0.3, 0.9, l));
  col += uShadowTint * 2.5 * (1.0 - smoothstep(0.0, 0.5, l));
  col *= mix(1.0 - uVignette, 1.0, smoothstep(0.85, 0.3, length(c2 * vec2(1.0, 0.9))));
  col = mix(col, uFadeColor, uFade);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
  gl_FragColor.rgb += (hash(gl_FragCoord.xy + fract(uTime) * 311.0) - 0.5) * uGrain;
  gl_FragColor.a = uAlpha;
}`;

function pass(fragmentShader, uniforms, defines) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, toneMapped: false });
}
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const JITTER = Array.from({ length: 32 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

export class PostFX {
  constructor(renderer) {
    this.renderer = renderer;
    const gl = renderer.getContext();
    this.supported = renderer.capabilities.isWebGL2 !== false && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.options = { msaa: 4, ssao: false, rays: true, fringe: true, temporal: 0, ged: 1, ssr: 0, aoSamples: 8 };          // ged: Breite des Gedächtnisses im Verhältnis zur Leinwand
    this.scene = null; this.still = null;        // still: Ziel für Globus und Kosmos (volle Auflösung, Kantenglättung des Geräts)
    this.mips = [];
    this.W = 0; this.H = 0; this.w = 0; this.h = 0;
    this.scale = 1;                               // Anteil der Bildbreite, der wirklich gezeichnet wird (nur mit Gedächtnis)
    this.maxScale = 1;
    this.iw = 0; this.ih = 0;
    this.frame = 0;
    this.jitter = [0, 0];
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
    this.tri.frustumCulled = false;
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true;
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); this.black.needsUpdate = true;
    const v2 = (x = 0, y = 0) => ({ value: new THREE.Vector2(x, y) }), m4 = () => ({ value: new THREE.Matrix4() }), t = () => ({ value: null });
    this.m = {
      pre: pass(PREFILTER, { tSrc: t(), uTexel: v2(), uThreshold: { value: 1.0 }, uGain: { value: 1 } }),
      down: pass(DOWN, { tSrc: t(), uTexel: v2() }),
      up: pass(UP, { tSrc: t(), tAdd: t(), uTexel: v2(), uSpread: { value: 1.0 } }),
      rays: pass(RAYS, { tSrc: t(), uSun: v2(), uAspect: { value: 1 } }),
      ssao: pass(SSAO, { tDepth: t(), uProj: m4(), uProjInv: m4(), uRadius: { value: 1.6 }, uSize: v2(), uUv: v2(1, 1), uFrame: { value: 0 }, uSicht: { value: 700 } }, { AO_N: 10 }),
      blur: pass(AOBLUR, { tSrc: t(), uDir: v2() }),
      ssr: pass(SSR, { ...atmo, tScene: t(), tDepth: t(), uProj: m4(), uProjInv: m4(), uCamW: m4(), uView: m4(), uCamPos: { value: new THREE.Vector3() }, uUv: v2(1, 1), uFrame: { value: 0 }, uGroundY: { value: 0 }, uWave: { value: 1 } }, { SSR_N: 18 }),
      temporal: pass(TEMPORAL, {
        tScene: t(), tDepth: t(), tHist: t(), tAO: { value: this.white }, tSSR: { value: this.black }, uIn: v2(), uUv: v2(1, 1), uOut: v2(), uJit: v2(), uProjInv: m4(), uCamW: m4(), uPrevVP: m4(),
        uCamPos: { value: new THREE.Vector3() }, uGroundY: { value: 0 }, uMaxN: { value: 24 }, uReset: { value: 1 }, uAO: { value: 0 }, uSSR: { value: 0 }, uMover: { value: new THREE.Vector4(0, 0, 0, 0) }, uMoverD: { value: new THREE.Vector3() }, uKenn: { value: 0 },
      }),
      eye: pass(EYE, { tSrc: t(), tPrev: t(), uUv: v2(1, 1), uRate: { value: 0.05 }, uReset: { value: 1 } }),
      loc: pass(LOC, { tSrc: t(), tPrev: t(), uUv: v2(1, 1), uCell: v2(1 / LOC_W, 1 / LOC_H), uRate: { value: 0.2 }, uReset: { value: 1 } }),
      schaerfe: pass(SCHAERFE, { tSrc: t(), tDepth: t(), uProjInv: m4(), uUvS: v2(1, 1), uUvD: v2(1, 1), uPx: v2(), uFokus: { value: 3 }, uBlende: { value: 0 }, uMax: { value: 16 } }),
      comp: pass(COMPOSITE(), {
        tScene: t(), tBloom: t(), tAO: t(), tRays: t(), tEye: t(), tLoc: t(), uEyeMax: { value: 1.75 }, uLocK: { value: 0 },
        uExposure: { value: 1 }, uBloom: { value: 0.1 }, uRays: { value: 0 }, uAO: { value: 0.85 }, uSat: { value: 1.06 }, uContrast: { value: 1.04 },
        uVignette: { value: 0.22 }, uGrain: { value: 0.018 }, uTime: { value: 0 }, uFringe: { value: 0.012 }, uFade: { value: 0 }, uAlpha: { value: 1 }, uSharp: { value: 0 }, uGross: { value: 0 }, uKey: { value: 0.3 }, uDrall: { value: 0 }, uWelle: { value: 0 }, uUhr: { value: 0 }, uHalo: { value: 0 }, uEyeK: { value: 0 },
        uTint: { value: new THREE.Color(1, 1, 1) }, uShadowTint: { value: new THREE.Color(0, 0, 0) }, uFadeColor: { value: new THREE.Color(0, 0, 0) }, uUv: v2(1, 1), uTexel: v2(),
      }),
    };
    this._prevVP = new THREE.Matrix4(); this._projInv = new THREE.Matrix4(); this._vp = new THREE.Matrix4();
    this._mover = new THREE.Vector3(); this._reset = true; this._eyeReset = true;
    this.eyeT = null;
  }

  configure(options) {
    Object.assign(this.options, options);
    this.maxScale = this.options.temporal || 1;
    this.scale = Math.min(this.scale, this.maxScale) || this.maxScale;
    if (!this.options.temporal) this.scale = 1;
    this.setAoSamples(this.options.aoSamples || 10);
    this.setSsrSteps(this.options.ssr || 18);
    this.w = 0; // Ziele beim nächsten Bild neu anlegen
  }

  /** Neue Filmkurve einsetzen (GLSL-Text mit gTon) – für GENESIS. Mit null zurück zur mitgelieferten. */
  setTone(source) { const m = this.m.comp; m.fragmentShader = COMPOSITE(source || GENE_TONE_SEED); m.needsUpdate = true; }
  setAoSamples(n) { const d = this.m.ssao.defines; if (d.AO_N !== n) { d.AO_N = n; this.m.ssao.needsUpdate = true; } }
  setSsrSteps(n) { const d = this.m.ssr.defines; if (d.SSR_N !== n) { d.SSR_N = n; this.m.ssr.needsUpdate = true; } }

  get temporal() { return this.options.temporal > 0; }
  /**
   * Behält dieses Gerät eine Deckkraft von 2 im Zwischenbild? Daran erkennt das Bildgedächtnis die eigene Figur (avatar/avatars.js). Einmal gemessen, an einem einzigen Punkt; kappt die
   * Grafikkarte bei 1, gilt wie bis Fassung 0.23 eine Kugel um die Figur
   */
  _kennung() {
    const r = this.renderer, gl = r.getContext(), T = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false }), m = pass('void main() { gl_FragColor = vec4(0.25, 0.5, 0.75, 1.0); }', {}), f = new Float32Array(4), vor = r.getRenderTarget();
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = m.blendDstAlpha = THREE.ZeroFactor; m.blendSrcAlpha = THREE.ConstantAlphaFactor; m.blendAlpha = 2;
    try { this._draw(m, T); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, f); } catch { f.fill(0); }
    r.setRenderTarget(vor); T.dispose(); m.dispose(); return Math.abs(f[3] - 2) < 0.05 && Math.abs(f[1] - 0.5) < 0.05;
  }
  /** Zeichnet das Gedächtnis gerade frisch (Ankunft, Schnitt)? Das alte Bild verwerfen. */
  cut() { this._reset = true; this._eyeReset = true; }
  /** Anteil der Bildbreite, der gezeichnet wird – jederzeit änderbar, ohne die Puffer neu anzulegen. */
  setScale(s) { this.scale = this.temporal ? Math.min(this.maxScale, Math.max(0.42, s)) : 1; }

  _target(w, h, opts = {}) {
    const t = new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...opts });
    t.texture.generateMipmaps = false;
    return t;
  }

  _resize() {
    const size = this.renderer.getDrawingBufferSize(this._sz || (this._sz = new THREE.Vector2())), o = this.options, tmp = this.temporal, g = tmp ? Math.min(1, o.ged || 1) : 1;
    const w = Math.round(size.x * g), h = Math.round(size.y * g); this.W = size.x; this.H = size.y;
    if (w !== this.w || h !== this.h) {
      this.w = w; this.h = h;
      for (const k of ['scene', 'still', 'aoA', 'aoB', 'rayT', 'ssrT', 'hisA', 'hisB', 'schT']) { this[k]?.dispose(); this[k] = null; }
      for (const m of this.mips) { m.down.dispose(); m.up.dispose(); }
      const aw = Math.ceil(w * this.maxScale), ah = Math.ceil(h * this.maxScale);
      const samples = tmp ? 0 : Math.min(o.msaa, this.renderer.capabilities.maxSamples || 0);
      // Eine lesbare Tiefe brauchen Verdeckung, Spiegelung und Gedächtnis; ohne sie bleibt es beim einfachen
      // Tiefenpuffer – das spart auf Telefonen das Auflösen der Tiefe in jedem Bild.
      const opts = { depthBuffer: true, samples };
      if (o.ssao || tmp) { opts.depthTexture = new THREE.DepthTexture(aw, ah); opts.depthTexture.type = THREE.UnsignedIntType; }
      else opts.resolveDepthBuffer = false;
      if (tmp) { opts.minFilter = opts.magFilter = THREE.LinearFilter; }
      this.scene = this._target(aw, ah, opts);
      this.mips = [];
      let mw = Math.floor(w / 2), mh = Math.floor(h / 2);
      for (let i = 0; i < 6 && mw > 8 && mh > 8; i++) {
        this.mips.push({ down: this._licht(mw, mh), up: this._licht(mw, mh), w: mw, h: mh });
        mw = Math.floor(mw / 2); mh = Math.floor(mh / 2);
      }
      this.rayT = this._licht(Math.floor(w / 4), Math.floor(h / 4));
      if (!this.locA) { this.locA = this._target(LOC_W, LOC_H); this.locB = this._target(LOC_W, LOC_H); }
      if (!this.eyeA) { this.eyeA = this._target(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.eyeB = this._target(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this._eyeReset = true; }
    }
    this.iw = tmp ? Math.max(8, Math.round(w * this.scale)) : w; this.ih = tmp ? Math.max(8, Math.round(h * this.scale)) : h;
  }

  /** Was nur ein Bild der Welt braucht: Gedächtnis, Verdeckung, Spiegelung. Entsteht mit dem ersten und geht, wenn Globus oder Kosmos eine Weile den Schirm haben */
  _welt() {
    const o = this.options, { w, h } = this, hw = Math.floor(this.scene.width / 2), hh = Math.floor(this.scene.height / 2);
    if (this.temporal && !this.hisA) { this.hisA = this._target(w, h); this.hisB = this._target(w, h); this._reset = true; }
    if (o.ssao && !this.aoA) { this.aoA = this._target(hw, hh); this.aoB = this._target(hw, hh); }
    if (o.ssr && this.temporal && !this.ssrT) this.ssrT = this._target(hw, hh);
    this._fern = 0;
  }
  _gib(...K) { for (const k of K) { this[k]?.dispose(); this[k] = null; } }
  /** Hinter dem Schleier gewechselt: Was die andere Seite brauchte, geht sofort zurück, nicht erst nach ein paar Sekunden. @param {boolean} welt true: Die Welt ist verlassen, false: der Globus */
  ruhe(welt) { if (welt) this._gib('hisA', 'hisB', 'aoA', 'aoB', 'ssrT', 'schT'); else this._gib('still'); this._reset = true; }

  /** Ziel für reines Licht ohne Durchsicht: drei Zahlen in 32 statt 64 Bit, wo die Grafikkarte das zeichnen kann */
  _licht(w, h, opts = {}) {
    if (this.knapp === undefined) { this.knapp = false; if (this.renderer.getContext().getExtension('EXT_color_buffer_float')) { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, depthBuffer: false }), r = this.renderer, war = r.getRenderTarget(), gl = r.getContext(); try { r.setRenderTarget(t); this.knapp = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; } catch { /* dann mit 64 */ } r.setRenderTarget(war); t.dispose(); } }
    return this._target(w, h, this.knapp ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, ...opts } : opts);
  }

  /**
   * Beginnt ein Bild der Welt: gibt das HDR-Ziel zurück und versetzt das Raster der Kamera. Danach zeichnen, dann render().
   * @param {THREE.Camera} camera  @param {THREE.Matrix4} farProj Projektion der Fernsicht (bekommt denselben Versatz)
   */
  begin(camera, farProj) {
    this._resize(); this._welt();
    this._projInv.copy(camera.projectionMatrixInverse);
    this._vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frame = (this.frame + 1) % 4096;
    if (!this.temporal) return this.scene;
    const j = JITTER[this.frame % JITTER.length];
    this.jitter = j;
    this._pe = [camera.projectionMatrix.elements[8], camera.projectionMatrix.elements[9]];
    const dx = (2 * j[0]) / this.iw, dy = (2 * j[1]) / this.ih;
    camera.projectionMatrix.elements[8] += dx; camera.projectionMatrix.elements[9] += dy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    if (farProj) { farProj.elements[8] += dx; farProj.elements[9] += dy; }
    this.scene.viewport.set(0, 0, this.iw, this.ih); this.scene.scissor.set(0, 0, this.iw, this.ih); this.scene.scissorTest = true;
    return this.scene;
  }
  /** Versatz wieder herausnehmen (Beschriftungen und Eingabe rechnen mit derselben Kamera). */
  end(camera) {
    if (!this._pe) return;
    camera.projectionMatrix.elements[8] = this._pe[0]; camera.projectionMatrix.elements[9] = this._pe[1];
    camera.projectionMatrixInverse.copy(this._projInv);
    this._pe = null;
  }

  /** HDR-Ziel für eigenständige Szenen (Globus, Kosmos): volle Auflösung, Kantenglättung des Geräts, kein Gedächtnis. */
  get target() {
    this._resize();
    if (!this.temporal) return this.scene;
    if (!this.still) this.still = this._licht(this.w, this.h, { depthBuffer: true, samples: Math.min(this.options.msaa || 2, this.renderer.capabilities.maxSamples || 0), resolveDepthBuffer: false });
    this._stillAge = 0;
    return this.still;
  }

  _draw(material, target) {
    this.tri.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.tri, this.cam);
  }

  /**
   * @param {object} p { camera, look, sun: {x, y, strength}|null, time, fade?, fadeColor?, world?, mover?, groundY?, dt? }
   *   look: { exposure, bloom, sat, contrast, tint, shadowTint, vignette, grain, key }
   *   world: true = Bild der Welt (Verdeckung, Spiegelung, Gedächtnis); sonst eine eigenständige Szene
   *   mover: { x, y, z, r } die eigene Figur – sie bewegt sich mit der Kamera, nicht mit der Welt
   */
  render(p) {
    const m = this.m, r = this.renderer, o = this.options, world = !!p.world, tmp = world && this.temporal;
    const shadowAuto = r.shadowMap.autoUpdate, needs = r.shadowMap.needsUpdate;
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    const cam = p.camera, from = world || !this.temporal ? this.scene : this.still;
    // Was gerade niemand braucht, gibt seinen Speicher zurück: das große Ziel für Globus und Kosmos gleich nach der Ankunft in der Welt, umgekehrt das Gedächtnis der Welt nach ein paar Sekunden
    if (!world && this.still) { this._stillAge = 0; if (this.hisA && ++this._fern > 240) this._gib('hisA', 'hisB', 'aoA', 'aoB', 'ssrT', 'schT'); } else if (this.still && ++this._stillAge > 24) this._gib('still');
    if (this.schT && world && !(p.fokus?.blende > 0.5) && ++this._schAlter > 120) this._gib('schT');
    const su = this.iw / this.scene.width, sv = this.ih / this.scene.height;

    // Umgebungsverdeckung
    let ao = this.white;
    if (o.ssao && world && cam && this.scene.depthTexture && this.aoA) {
      const u = m.ssao.uniforms;
      u.tDepth.value = this.scene.depthTexture; u.uUv.value.set(su, sv);
      u.uProj.value.copy(cam.projectionMatrix); u.uProjInv.value.copy(this._projInv);
      u.uSize.value.set(this.aoA.width, this.aoA.height); u.uFrame.value = tmp ? this.frame % 64 : 0; u.uSicht.value = atmo.uDive.value.x > 0.5 ? 46 : 700;
      this._draw(m.ssao, this.aoA);
      m.blur.uniforms.tSrc.value = this.aoA.texture; m.blur.uniforms.uDir.value.set(1.4 / this.aoA.width, 0);
      this._draw(m.blur, this.aoB);
      m.blur.uniforms.tSrc.value = this.aoB.texture; m.blur.uniforms.uDir.value.set(0, 1.4 / this.aoA.height);
      this._draw(m.blur, this.aoA);
      ao = this.aoA.texture;
    }

    let source = from.texture, uvx = 1, uvy = 1;
    if (tmp) {
      let ssr = this.black;
      if (this.ssrT && p.mirror !== false) {
        const u = m.ssr.uniforms;
        u.tScene.value = this.scene.texture; u.tDepth.value = this.scene.depthTexture; u.uUv.value.set(su, sv);
        u.uProj.value.copy(cam.projectionMatrix); u.uProjInv.value.copy(this._projInv); u.uCamW.value.copy(cam.matrixWorld); u.uView.value.copy(cam.matrixWorldInverse);
        u.uCamPos.value.copy(cam.position); u.uFrame.value = this.frame % 1024; u.uGroundY.value = p.groundY || 0; u.uWave.value = p.wave ?? 1;
        this._draw(m.ssr, this.ssrT);
        ssr = this.ssrT.texture;
      }
      const u = m.temporal.uniforms, mv = p.mover;
      u.tScene.value = this.scene.texture; u.tDepth.value = this.scene.depthTexture; u.tHist.value = this.hisA.texture; u.tAO.value = ao; u.tSSR.value = ssr;
      u.uIn.value.set(this.iw, this.ih); u.uUv.value.set(su, sv); u.uOut.value.set(this.w, this.h); u.uJit.value.set(this.jitter[0], this.jitter[1]);
      u.uProjInv.value.copy(this._projInv); u.uCamW.value.copy(cam.matrixWorld); u.uPrevVP.value.copy(this._prevVP); u.uCamPos.value.copy(cam.position);
      u.uGroundY.value = p.groundY || 0; u.uReset.value = this._reset ? 1 : 0; u.uAO.value = ao === this.white ? 0 : 0.85; u.uSSR.value = ssr === this.black ? 0 : 1;
      if (this.kenn === undefined) { this.kenn = this._kennung(); u.uKenn.value = this.kenn ? 1 : 0; }
      if (mv) { u.uMover.value.set(mv.x, mv.y, mv.z, mv.r); u.uMoverD.value.set(mv.x - this._mover.x, mv.y - this._mover.y, mv.z - this._mover.z); this._mover.set(mv.x, mv.y, mv.z); } else u.uMover.value.w = 0;
      this._draw(m.temporal, this.hisB);
      [this.hisA, this.hisB] = [this.hisB, this.hisA];
      this._prevVP.copy(this._vp); this._reset = false;
      source = this.hisA.texture; ao = this.white;
      if (p.fokus && p.fokus.blende > 0.5) { const s = m.schaerfe.uniforms; this.schT ||= this._licht(this.w, this.h); this._schAlter = 0; s.tSrc.value = source; s.tDepth.value = this.scene.depthTexture; s.uUvD.value.set(su, sv); s.uProjInv.value.copy(this._projInv); s.uPx.value.set(1 / this.w, 1 / this.h); s.uFokus.value = p.fokus.d; s.uBlende.value = p.fokus.blende; s.uMax.value = Math.max(4, Math.min(26, this.w * 0.0135)); this._draw(m.schaerfe, this.schT); source = this.schT.texture; }
    }

    const look = ROH ? nackt(p.look) : p.look;
    // Auge: Belichtung aus der mittleren Helligkeit
    const eyeK = world ? look.eye ?? 0.5 : 0;
    if (eyeK > 0) {
      const u = m.eye.uniforms;
      u.tSrc.value = source; u.tPrev.value = this.eyeA.texture; u.uUv.value.set(uvx, uvy); u.uRate.value = Math.min(0.2, p.dt || 0.016) * 1.1; u.uReset.value = this._eyeReset ? 1 : 0;
      this._draw(m.eye, this.eyeB);
      [this.eyeA, this.eyeB] = [this.eyeB, this.eyeA];
      if (look.local > 0) {
        const l = m.loc.uniforms;
        l.tSrc.value = source; l.tPrev.value = this.locA.texture; l.uUv.value.set(uvx, uvy); l.uRate.value = 1 - Math.exp(-Math.min(0.2, p.dt || 0.016) * 5); l.uReset.value = this._eyeReset ? 1 : 0;
        this._draw(m.loc, this.locB);
        [this.locA, this.locB] = [this.locB, this.locA];
      }
      this._eyeReset = false;
    }

    // Bloom-Kette
    let src = source, sw = this.w, sh = this.h;
    for (let i = 0; i < this.mips.length; i++) {
      const mip = this.mips[i];
      const mat = i === 0 ? m.pre : m.down;
      mat.uniforms.tSrc.value = src; mat.uniforms.uTexel.value.set(1 / sw, 1 / sh);
      if (i === 0) mat.uniforms.uThreshold.value = look.threshold ?? 1.0;
      this._draw(mat, mip.down);
      src = mip.down.texture; sw = mip.w; sh = mip.h;
    }
    let up = this.mips[this.mips.length - 1].down.texture;
    for (let i = this.mips.length - 2; i >= 0; i--) {
      const mip = this.mips[i], below = this.mips[i + 1];
      m.up.uniforms.tSrc.value = up; m.up.uniforms.tAdd.value = mip.down.texture;
      m.up.uniforms.uTexel.value.set(1 / below.w, 1 / below.h);
      this._draw(m.up, mip.up);
      up = mip.up.texture;
    }

    // Lichtstrahlen aus dem hellen Anteil
    let rays = this.black, rayStrength = 0;
    if (o.rays && p.sun && p.sun.strength > 0.01 && this.mips.length > 1) {
      m.rays.uniforms.tSrc.value = this.mips[1].down.texture;
      m.rays.uniforms.uSun.value.set(p.sun.x, p.sun.y);
      m.rays.uniforms.uAspect.value = this.w / this.h;
      this._draw(m.rays, this.rayT);
      rays = this.rayT.texture; rayStrength = ROH ? 0 : p.sun.strength;
    }

    const u = m.comp.uniforms;
    u.tScene.value = source; u.uUv.value.set(uvx, uvy); u.uTexel.value.set(1 / this.w, 1 / this.h);
    u.tBloom.value = up; u.tAO.value = ao; u.uAO.value = ao === this.white ? 0 : 0.85; u.tRays.value = rays; u.tEye.value = this.eyeA.texture; u.tLoc.value = this.locA.texture; u.uEyeMax.value = look.eyeMax ?? 1.75; u.uLocK.value = eyeK > 0 ? look.local || 0 : 0;
    const gross = this.W > this.w * 1.02; u.uGross.value = gross ? (tmp ? 0.72 : 0.55) : 0; u.uSharp.value = tmp && !gross ? 0.16 : 0; u.uKey.value = look.key ?? 0.3; u.uEyeK.value = eyeK;
    u.uExposure.value = look.exposure ?? 1; u.uBloom.value = look.bloom ?? 0.1; u.uRays.value = rayStrength;
    u.uDrall.value = look.drall || 0; u.uWelle.value = look.welle || 0; u.uUhr.value = (performance.now() / 1000) % 1000;
    u.uSat.value = look.sat ?? 1.05; u.uContrast.value = look.contrast ?? 1.04;
    u.uVignette.value = look.vignette ?? 0.22; u.uGrain.value = look.grain ?? 0.018;
    u.uFringe.value = o.fringe && !ROH ? 0.012 : 0; u.uHalo.value = look.halation || 0;
    u.uTime.value = p.time || 0;
    if (look.tint) u.uTint.value.copy(look.tint); else u.uTint.value.setRGB(1, 1, 1);
    if (look.shadowTint) u.uShadowTint.value.copy(look.shadowTint); else u.uShadowTint.value.setRGB(0, 0, 0);
    u.uFade.value = p.fade || 0;
    if (p.fadeColor) u.uFadeColor.value.copy(p.fadeColor);
    // alpha < 1: Dieses Bild legt sich halb durchsichtig über das, was schon auf dem Schirm steht (Überblenden zweier Szenen).
    const alpha = p.alpha ?? 1;
    u.uAlpha.value = alpha; m.comp.transparent = alpha < 1;
    this._draw(m.comp, null);

    r.shadowMap.autoUpdate = shadowAuto; r.shadowMap.needsUpdate = needs;
  }
}
