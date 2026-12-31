// Wie sich jeder Stoff im Licht verhält: das Zeichenprogramm der Bauhütte und aller erschaffenen Wesen und Dinge.
//
// Ein einziges Programm für alles, damit eine ganze Burg oder ein Drache mit einem Zug gemalt ist. Woraus eine Fläche ist, steht
// als Kennzahl in ihren Ecken (aS.x, siehe FL in werkzeug.js) und ist je Dreieck eindeutig. Was sie erlebt hat, steht in aM:
//   aM.x  Läufer   Hier rinnt Regen von einem Vorsprung herab
//   aM.y  Wuchs    frei für den Stoff (Pupillenform beim Auge, Alter beim Horn)
//   aM.z  Abrieb   Hier wird gegangen, gegriffen, gerieben
//   aM.w  Richtung Lage der Fläche in ihrer Ebene; ist sie gesetzt, tragen aS.z und aS.w neben der Ecke auch die Maße in Metern
// Bei einem eingescannten Gegenstand (44) steht dort anderes: aS.zw und aM.xy sind seine Stelle im Foto (grob und fein), aM.zw die Nummer des Fotos (fotostapel.js).
// Alte Netze ohne diese Angaben haben überall 0 und sehen aus wie zuvor.
//
// Fugen und Kanten sind nicht aus Dreiecken: Jeder Stein kennt den Abstand eines Bildpunkts zu seinem Rand, in Metern. Daraus
// entstehen Mörtel, abgestoßene Kante und ihr Glanz. Und jeder Stein liegt an einer anderen Stelle der Oberfläche, darum
// wiederholt sich nichts. Das Muster hängt an der Fläche selbst: Bei Wesen wird es an der Ruhelage gelesen und geht mit der Haut mit.
//
// Verdeckung (aC.a) nimmt nur das Licht des Himmels weg, nicht das der Sonne; die hat ihre eigenen Schatten. So wird nichts doppelt dunkel.

import { GEWEBE_GLSL } from './gewebe.js';

/** Zwischenwerte vom Eckpunkt zum Bildpunkt */
export const VARY = `varying vec4 vC4, vP4, vS, vU4, vM; varying vec3 vT;
// Unter der Erde (nur dort gibt es STRAHLEN) steht kein Himmel über dem Wasser, nur ein Rest Helligkeit
#ifdef STRAHLEN
#define HIMMEL_IM_WASSER(v) vec3(0.016, 0.021, 0.024)
#else
#define HIMMEL_IM_WASSER(v) terraSkyColor(v)
#endif
#define vC vC4.rgb
#define vAo vC4.a
#define vP vP4.xyz
#define vH vP4.w
`;

export const ATTR = /* glsl */ `
attribute vec4 aC, aS, aB, aM; uniform float uBau, uFl; uniform vec2 uAtem; uniform vec4 uGl[16]; uniform sampler2D tFotoP; uniform int uFlz; ${VARY}
float bh(vec3 p) { p = fract(p * 0.1031 + 0.071); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 um3(vec3 q, vec3 a, float w) { float c = cos(w), s = sin(w); return q * c + cross(a, q) * s + a * dot(a, q) * (1.0 - c); }
/** Wo ist dieses Stück gerade? Es steigt neben der Baustelle aus dem Boden, fliegt in einem Bogen heran und setzt sich */
vec3 bauOrt(vec3 p, inout vec3 n, float uhr) {
  float gh = floor(abs(aB.w) / 16.0 + 0.001), bw = aB.w - sign(aB.w) * 16.0 * gh, gl = floor(aS.x / 64.0 + 0.001), L = aS.x - 64.0 * gl, g = aS.y / 255.0, ge = aS.y > 208.0 && aS.y < 224.0 ? aS.z / 255.0 : 1.0; vec3 z = aB.xyz; float hz = bh(z);
  vec3 up = abs(n.y) > 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), T = normalize(cross(up, n)), B = cross(n, T), d = p - z; vec2 K = aS.zw / 255.0, D = vec2(0.0), off = vec2(hz, fract(hz * 31.7)) * 9.0, u = vec2(dot(d, T), dot(d, B)) + off;
  vec2 M = aM.xz; if (L > 43.5 && L < 44.5) { u = (aS.zw * 256.0 + aM.xy * 255.0) / 65535.0; ivec2 nr = ivec2(int(aM.z * 255.0 + 0.5), int(aM.w * 255.0 + 0.5)); vec4 q = texelFetch(tFotoP, nr, 0); M = vec2(q.x * 255.0, q.y); D = q.zw; } else if (aM.w > 0.0) { float an = (aM.w * 255.0 - 1.0) * 0.02473695; T = cos(an) * T + sin(an) * B;
    if (g > 0.92) { D = exp2(aM.xy * 20.07874 - 6.6438562); u = K * D + off; M.x = 0.0; K = vec2(0.5); D = vec2(0.0); } // rundherum und längs: Walzen und Röhren
    else { vec2 c = step(127.5, aS.zw); D = exp2((aS.zw - 128.0 * c) * 0.07874016 - 6.6438562); K = c; u = c * D + off; } }
  else if ((L < 15.5 || (L > 35.5 && L < 37.5) || L > 44.5) && g > 0.92) { u.x = K.x * 6.28318 * length(d.xz) + off.x; K.x = 0.5; }
  vC4 = vec4(aC.rgb * aC.rgb, aC.a); vP4 = vec4(p, hz); vS = vec4(L, g, K); vU4 = vec4(u, 0.0, aS.y > 208.0 && aS.y < 224.0 ? ge : aM.y); vM = vec4(M, D); vT = T;
  if ((L > 22.5 && L < 23.5) || (L > 32.5 && L < 33.5) || (L > 44.5 && g < 0.81 && ((uFlz >> int(L - 44.5)) & 1) == 1)) { float k = g; p += n * (sin(uhr * 2.6 + k * 5.0 + z.x) * 0.16 + sin(uhr * 4.3 + k * 9.0) * 0.05) * k; p.y += sin(uhr * 1.7 + k * 3.0 + z.z) * 0.07 * k; }
  else if (L > 23.5 && L < 24.5) { float k = clamp((p.y - z.y + 0.5) * 0.25, 0.0, 1.2); p.xz += vec2(sin(uhr * 1.2 + z.x * 0.7 + p.y * 0.6), cos(uhr * 1.05 + z.z * 0.6)) * 0.055 * k * k; }
  else if (uAtem.x > 0.0 && ((L > 25.5 && L < 29.5) || (L > 38.5 && L < 39.5) || (L > 41.5 && L < 42.5))) p += n * uAtem.x * (0.5 + 0.5 * sin(uhr * uAtem.y)) * (0.35 + 0.65 * smoothstep(0.0, 0.5, ge)); // atmet
  // Bewegte Glieder. Mitte und Art, dann Achse (Länge: Ausschlag) und Tempo: 0 dreht, 1 schwingt, 2 schwebt, 3 läuft (jedes Bein um
  // seine eigene Hüfte, über Kreuz), 4 flattert (beide Flügel, die Spitzen kommen später), 5 und 6 Wellen durch Leib und Schwanz, 7 rollt (jedes Rad um seine Achse),
  // 8 hängt (jedes Stück an seinem eigenen Punkt; G.x: wie weit es dem Ganzen gerade nachhängt)
  gl += 4.0 * gh; if (gl > 0.5) { int i = int(gl + 0.5) * 2 - 2; vec4 G = uGl[i], H = uGl[i + 1]; float am = length(H.xyz), w = uhr * H.w; vec3 a = am > 1e-4 ? H.xyz / am : vec3(0.0, 1.0, 0.0), c = G.xyz;
    if (G.w > 4.5 && G.w < 6.5) { float l = max(0.0, dot(p - vec3(0.0, G.y, G.z), a)), q = ge * am * l * sin(w - l * G.x); if (G.w > 5.5) p.y += q; else p.x += q; }
    else if (G.w > 1.5 && G.w < 2.5) p += ge * H.xyz * sin(w);
    else { if (G.w > 7.5) { c = z; w = am * sin(w + z.x * 1.3 + z.z * 0.9) + G.x; } else if (G.w > 6.5) { c = z; a = vec3(1.0, 0.0, 0.0); w += G.x; } else if (G.w > 3.5) { float s = z.x < 0.0 ? -1.0 : 1.0; c = vec3(s * G.x, G.y, p.z); a = vec3(0.0, 0.0, 1.0); w = s * am * sin(w - max(0.0, abs(p.x) - abs(G.x)) * G.z); }
      else if (G.w > 2.5) { c = vec3(z.x, G.y, z.z); a = vec3(1.0, 0.0, 0.0); w = am * sin(w + G.x + (((z.x > 0.0) == (z.z > -0.02)) == (H.y >= 0.0) ? 0.0 : 3.14159)); }
      else if (G.w > 0.5) w = am * sin(w); w *= ge; p = c + um3(p - c, a, w); n = um3(n, a, w); vT = um3(vT, a, w); } }
  if (bw >= 0.0 && uBau < 5.0) { float k = clamp((uBau - bw) / uFl, 0.0, 1.0); vU4.z = step(0.9999, k) * exp(-(uBau - bw - uFl) / uFl * 0.9);
    if (k < 1.0) { float e = 1.0 - pow(1.0 - k, 2.6), h1 = bh(z + 1.7), h2 = bh(z.yzx + 5.1), a = (1.0 - e) * (1.5 + 3.0 * h1); vec3 ax = normalize(vec3(h1 - 0.5, h2 - 0.3, bh(z.zyx) - 0.5) + 1e-4), q = p - z; q = q * cos(a) + cross(ax, q) * sin(a) + ax * dot(ax, q) * (1.0 - cos(a)); vec2 r = normalize(z.xz + vec2(h1 - 0.5, h2 - 0.5) * 6.0 + 1e-3) * (length(z.xz) + 2.0 + 5.0 * h2); vec3 s = vec3(r.x, -0.8, r.y); p = mix(s, z, e) + q * smoothstep(0.0, 0.12, k) + vec3(0.0, sin(k * 3.14159) * (1.2 + 2.2 * h1), 0.0); vU4.z = 1.0; } }
  return p;
}
`;

/**
 * Was ein Bildpunkt ist: Farbe, feine Verdeckung, Rauheit, Metall, Neigung, eigenes Leuchten.
 * Wer es einbindet, gibt vor: LN(L) Lage im Fotostapel, uFuss Höhe des Bodens; mit OBEN gibt es Sonne, Regen, Schnee und Meer.
 */
export const WERK = /* glsl */ `${GEWEBE_GLSL}
// Farbe eines Bilds (sRGB) zu Licht, ab Stufe 40 höchstens 1,4 Stufen neben der Kurve (docs/farbkette.md)
#ifndef FARB_LIN
#define FARB_LIN(c) ((c) * ((c) * ((c) * 0.305306 + 0.682171) + 0.012523))
#endif
uniform sampler2DArray tFoto; uniform vec4 uFlp[19], uFlm[19]; uniform int uFlz; uniform float uMoos, uGlut, uMass; uniform mat3 uInv; uniform vec3 uMitt[16]; uniform float uWeit[16];
vec3 gOx, gOy;
float wh(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
/** Rauschen im Maß des Körpers: Kleines hat feineres */
vec4 ro(vec3 p, float s) { return textureLod(tRa, p * (s * 0.0625), log2(max(s * gPx * uMass * 4.0, 1e-4))); }
/** Gewebe auf runden Körpern. Eine Seite: 0 x, 1 y, 2 z */
vec4 seite(vec3 p, int i, float la, float wt, out vec3 q) { vec2 u, a, b; if (i == 0) { u = p.yz; a = gOx.yz; b = gOy.yz; } else if (i == 1) { u = p.zx; a = gOx.zx; b = gOy.zx; } else { u = p.xy; a = gOx.xy; b = gOy.xy; } vec4 t = textureGrad(tGw, vec3(u / wt + float(i) * 0.37, la), a / wt, b / wt); vec2 s = t.xy * 2.0 - 1.0; q = i == 0 ? vec3(0.0, s) : i == 1 ? vec3(s.y, 0.0, s.x) : vec3(s, 0.0); return t; }
/** … und von den zwei Seiten, die am besten passen; die Naht liegt dort, wo beide gleich gut sind, und ist weich */
vec4 rundum(vec3 p, vec3 o, float la, float wt, out vec3 q) {
  vec3 a = abs(o); int i = a.x > a.y && a.x > a.z ? 0 : a.y > a.z ? 1 : 2, k = a.x < a.y && a.x < a.z ? 0 : a.y < a.z ? 1 : 2, m = 3 - i - k; if (i == k) { k = (i + 1) % 3; m = (i + 2) % 3; }
  float hi = max(a.x, max(a.y, a.z)), lo = min(a.x, min(a.y, a.z)), mi = a.x + a.y + a.z - hi - lo; vec2 w = clamp((vec2(hi, mi) - 0.5) * 2.0, 0.0, 1.0); w = w * w * w + vec2(1e-3, 0.0); vec3 q1, q2 = vec3(0.0); vec4 r = seite(p, i, la, wt, q1), s = r; if (w.y > 0.03) s = seite(p, m, la, wt, q2); else w.y = 0.0; float g = 1.0 / (w.x + w.y); q = (q1 * w.x + q2 * w.y) * g; return (r * w.x + s * w.y) * g;
}
/** Dasselbe für Fotos mit Strich: Haare, Federn und Schuppen laufen an den Flanken nach hinten und unten, auf dem Rücken nach hinten, an der Brust nach unten */
vec4 strichE(vec3 p, int i, float la, float wt, out vec3 q) { vec3 A = i == 0 ? vec3(0.0, -0.6, 0.8) : i == 1 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), P = i == 0 ? vec3(0.0, 0.8, 0.6) : vec3(1.0, 0.0, 0.0); vec4 t = textureGrad(tGw, vec3(vec2(dot(p, P), dot(p, A)) / wt + float(i) * 0.37, la), vec2(dot(gOx, P), dot(gOx, A)) / wt, vec2(dot(gOy, P), dot(gOy, A)) / wt); t.w = max(0.0, t.w - 0.25) * 1.3333; vec2 s = t.xy * 2.0 - 1.0; q = P * s.x + A * s.y; return t; }
vec4 strich(vec3 p, vec3 o, float la, float wt, out vec3 q) { vec3 a = o * o; a *= a; a /= a.x + a.y + a.z; vec4 r = vec4(0.0); q = vec3(0.0); float g = 0.0; for (int i = 0; i < 3; i++) { if (a[i] < 0.06) continue; vec3 e; r += strichE(p, i, la, wt, e) * a[i]; q += e * a[i]; g += a[i]; } q /= g; return r / g; }
/** Licht, das durch etwas Dünnes hindurchkommt */
vec3 durch(vec3 c, vec3 N, vec3 V, float d) {
#ifdef OBEN
  return c * uSunColor * (max(0.0, -dot(N, uSunDir)) * 0.34 + 0.5 * pow(max(0.0, -dot(V, uSunDir)), 6.0)) * d;
#else
  return c * 0.03 * d;
#endif
}
void werk(vec3 w, vec3 N, vec3 V, vec3 T, float dist, float uhr, out vec3 al, out float ao, out float ra, out float me, out vec3 n, out vec3 em) {
  float L = floor(vS.x + 0.5), g = vS.y; vec3 w1 = dFdx(w), w2 = dFdy(w); gPx = max(length(w1), length(w2)); gOx = dFdx(vP) * uMass; gOy = dFdy(vP) * uMass; T = normalize(T - N * dot(T, N)); vec3 B = cross(N, T); al = vC; ao = 1.0; ra = 0.85; me = 0.0; n = N; em = vec3(0.0);
  vec3 wo = vP * uMass, No = normalize(uInv * N); vec2 K = vS.zw, u = vU4.xy, D = vM.zw; float px = gPx; bool rund = g > 0.8 && g < 0.92;
  // Kugeln, Röhren, Leiber haben keine Seiten: Die Oberfläche kommt aus der Richtung, in die der Punkt am ehesten zeigt
  if (rund) { K = vec2(0.5); D = vec2(0.0); vec3 a = abs(No), t1 = vec3(1.0, 0.0, 0.0), b1 = vec3(0.0, 1.0, 0.0); if (a.y > max(a.x, a.z)) { u = vP.xz; b1 = vec3(0.0, 0.0, 1.0); } else if (a.x > a.z) { u = vP.zy; t1 = vec3(0.0, 0.0, 1.0); } else u = vP.xy; T = t1 * uInv; T = normalize(T - N * dot(T, N)); B = b1 * uInv; B = normalize(B - N * dot(B, N)); }
  // Wie weit wandert die Stelle auf der Fläche von Bildpunkt zu Bildpunkt? Aus dem Ort gerechnet, darum ohne Sprung an Nähten
  vec2 dx = vec2(dot(w1, T), dot(w1, B)), dy = vec2(dot(w2, T), dot(w2, B)); vec4 r0 = rau(w, 0.31), r1 = rau(w, 1.9); float gross = r0.x, mittel = r1.x;
  // Abstand zum Rand des Stücks in Metern
  vec2 E = vec2(9.0); if (D.x > 0.0) E = min(K, 1.0 - K) * D; else if (!rund && L < 23.5) { vec2 kx = vec2(dFdx(K.x), dFdy(K.x)), ky = vec2(dFdx(K.y), dFdy(K.y)); E = min(K, 1.0 - K) * sqrt(vec2(dx.x * dx.x + dy.x * dy.x, dx.y * dx.y + dy.y * dy.y)) / max(vec2(length(kx), length(ky)), vec2(1e-5)); }
  if (L < 15.5 || (L > 22.5 && L < 23.5) || (L > 35.5 && L < 37.5)) {
    bool holz = (L > 1.5 && L < 2.5) || (L > 6.5 && L < 9.5), neu = L > 35.5, eisen = L > 12.5 && L < 14.5, tuch = L > 20.0 && !neu; float hohl = 0.0, hoe = 0.5, stark = 1.0, stein = holz || eisen || tuch ? 0.0 : 1.0; vec2 nei = vec2(0.0); vec3 rel = vec3(1.0), schr = vec3(0.0);
    if (neu) { // Kalkstein, behauen (36) oder gebrochen (37). Kein Stein liegt wie der andere
      float la = L > 36.5 ? 7.0 : 0.0, wt = L > 36.5 ? 1.3 : 1.0; vec2 t = u, a = dx, b = dy; bool q = !rund && fract(vH * 7.0) > 0.5; if (q) { t = t.yx; a = a.yx; b = b.yx; } vec4 G, A = textureGrad(tFa, vec3(t / 1.8, LN(11.0)), a / 1.8, b / 1.8); if (rund) { vec3 q3; gOx /= uMass; gOy /= uMass; G = rundum(vP, No, la, wt, q3); schr = q3 * uInv; gOx *= uMass; gOy *= uMass; } else { G = textureGrad(tGw, vec3(t / wt, la), a / wt, b / wt); nei = G.xy * 2.0 - 1.0; if (q) nei = nei.yx; } hoe = G.z; hohl = G.w; vec3 c = FARB_LIN(A.rgb) / max(uMitt[11], vec3(0.004)); rel = mix(vec3(dot(c, vec3(0.3333))), c, 0.5) * (0.82 + 0.36 * hoe) * 0.66; ra = 0.86 - 0.1 * hoe; ao = 1.0 - 0.45 * hohl; stark = L > 36.5 ? 1.0 : 0.85;
    } else if (holz && L > 6.0) { // Die Maserung läuft längs des Balkens und endet im Hirnholz
      bool quer = D.x > D.y; float hirn = g > 0.25 && g < 0.35 ? 1.0 : 0.0; vec2 t = quer ? u : u.yx, a = quer ? dx : dx.yx, b = quer ? dy : dy.yx, wt = vec2(1.6, 0.4); vec4 G = textureGrad(tGw, vec3(t / wt, 1.0), a / wt, b / wt), A = textureGrad(tFa, vec3(t / 1.4, LN(9.0)), a / 1.4, b / 1.4); nei = G.xy * 2.0 - 1.0; if (!quer) nei = nei.yx; hoe = G.z; hohl = G.w; vec3 c = FARB_LIN(A.rgb) / max(uMitt[9], vec3(0.004)); rel = mix(vec3(1.0), c, 0.55) * (1.12 - 0.5 * hohl); ra = 0.78 - 0.12 * hoe; ao = 1.0 - 0.4 * smoothstep(0.55, 1.0, hohl); stark = 1.0;
      if (hirn > 0.5) { vec2 m = (vec2(fract(vH * 13.0), fract(vH * 29.0)) - 0.5) * 0.9, q = u - vec2(vH, fract(vH * 31.7)) * 9.0; q -= D.x > 0.0 ? (0.5 + m) * D : m * 0.12; float r = length(q) + 0.005 * (rau(w, 31.0).x - 0.5), f = smoothstep(0.55, 0.15, gPx / 0.0075), ri = sin(r * 840.0) * f, wi = atan(q.y, q.x) / 6.28318 + 0.03 * (rau(w, 9.0).x - 0.5), i = floor(wi * 5.0 + vH * 9.0), sp = smoothstep(0.0022 + px * 0.5, 0.0, abs(fract(wi * 5.0 + vH * 9.0) - 0.5) * 1.2566 * r) * smoothstep(0.0, 0.03, r) * step(0.62, fract(sin(i * 12.99 + vH * 78.0) * 43758.5)) * clamp(0.006 / px, 0.0, 1.0); rel = vec3(0.78, 0.76, 0.74) * (1.0 + 0.16 * ri) * (1.0 - 0.7 * sp); hohl = max(0.5 - 0.5 * ri, sp); hoe = 0.5; nei = vec2(0.0); ra = 0.92; ao = 1.0 - 0.5 * sp; }
    } else { // eingescannt
      float lg = L > 20.0 ? 12.0 : L, wt = uWeit[int(lg)] * (L > 11.5 && L < 12.5 && abs(uMass - 1.0) > 0.001 ? 0.34 / uMass : 1.0); vec4 A = textureGrad(tFa, vec3(u / wt, LN(lg)), dx / wt, dy / wt), F = textureGrad(tFo, vec3(u / wt, LN(lg)), dx / wt, dy / wt); vec3 c = FARB_LIN(A.rgb) / max(uMitt[int(lg)], vec3(0.004)); float le = dot(c, vec3(0.3333)); rel = mix(vec3(le), c, 0.4); ao = mix(1.0, A.a, 0.9); ra = clamp(F.b, 0.25, 1.0); nei = F.xy * 2.0 - 1.0; hoe = F.a; hohl = 1.0 - F.a; stark = 1.1;
    }
    float fern = smoothstep(70.0, 9.0, dist); al = vC * rel * (0.92 + 0.16 * gross);
    // Rand des Stücks: Mörtel, abgestoßene Kante. Wo gegangen und gerieben wird, ist die Kante rund und blank
    float nah = clamp(0.016 / px, 0.0, 1.0), abr = vM.y, breit = (0.0035 + 0.0065 * r1.y) * stein, rk = stein * (0.012 + 0.016 * r1.z) + (1.0 - stein) * 0.007 + 0.05 * abr; vec2 E2 = E + ((hoe - 0.5) * 0.02 - 0.012 * smoothstep(0.62, 0.9, r1.w)) * stein; float ei = min(E2.x, E2.y), fuge = tuch ? 0.0 : (1.0 - smoothstep(breit, breit + 0.004 + px * 0.6, ei)) * mix(0.3, 1.0, nah) * mix(0.55, 1.0, stein); vec2 bv = smoothstep(vec2(breit + rk), vec2(breit), E2) * sign(K - 0.5) * nah; if (tuch || E.x > 8.0) bv = vec2(0.0); float kante = max(abs(bv.x), abs(bv.y));
    // Jeder behauene Stein sitzt eine Spur anders und ist zur Mitte hin gewölbt
    vec2 kipp = neu ? ((vec2(fract(vH * 17.0), fract(vH * 23.0)) - 0.5) * 0.09 + (K - 0.5) * 0.1) * nah : vec2(0.0);
    n = normalize(N + (T * nei.x + B * nei.y + schr) * stark * fern * (1.0 - 0.75 * abr) * (1.0 - 0.6 * fuge) + (T * kipp.x + B * kipp.y) + (T * bv.x + B * bv.y) * 0.8);
    al *= 1.0 + kante * (0.16 * stein + 0.1 * abr); al = mix(al, stein > 0.5 ? mix(vec3(dot(vC, vec3(0.3333))), vC, 0.55) * vec3(0.66, 0.62, 0.55) * (0.75 + 0.5 * r1.y) : vC * 0.16, fuge * (stein > 0.5 ? 0.9 : 0.85)); ao *= 1.0 - (stein > 0.5 ? 0.38 : 0.6) * fuge;
    if (eisen) { // Geschmiedet, dunkel; der Rost beginnt an den Kanten, an Befestigungen und dort, wo Wasser läuft
      vec4 G = textureGrad(tGw, vec3(u / 0.6, 2.0), dx / 0.6, dy / 0.6); float rand = exp(-max(ei, 0.0) * 34.0), mr = (L > 13.5 ? 0.66 : 0.3) + 0.24 * rand + 0.4 * vM.x + 0.14 * (1.0 - vAo) - 0.35 * abr, r = smoothstep(1.02 - mr - 0.13, 1.02 - mr + 0.09, G.w); vec3 rost = mix(vec3(0.050, 0.027, 0.016), vec3(0.150, 0.074, 0.036), G.z * G.z) * (0.7 + 0.6 * r1.z); float zunder = L > 13.5 ? 1.0 : mix(0.40, 1.0, abr); al = mix(vC * zunder * (0.7 + 0.6 * G.z), rost, r); me = 0.86 * (1.0 - r); ra = mix(0.50 + 0.2 * G.z + 0.1 * mittel - 0.26 * abr, 0.94, r);          // Schmiedehaut ist schwarz und matt; blank ist nur, was gegriffen wird
       n = normalize(N + (T * (G.x * 2.0 - 1.0) + B * (G.y * 2.0 - 1.0)) * (0.7 + 0.5 * r) * fern + (T * bv.x + B * bv.y) * 0.5); ao = 1.0 - 0.4 * fuge * r; }
    if (L < 11.5 || neu) { // Wetter, jedes mit seiner Ursache: Läufer unter Vorsprüngen, Schmutz und Feuchte am Fuß, Moos im Schatten, Flechten in der Sonne
      float hf = max(w.y - uFuss, 0.0), wand = 1.0 - smoothstep(0.25, 0.7, abs(N.y)), schatt = 1.0 - vAo; vec4 st = rau(vec3(w.x, w.y * 0.06, w.z), 2.7), sf = rau(vec3(w.x, w.y * 0.05, w.z), 11.0); float lauf = smoothstep(0.42, 0.78, st.x * 0.62 + sf.y * 0.42) * wand;
      al *= mix(1.0, 0.62, clamp(lauf * (0.16 + 1.1 * vM.x), 0.0, 1.0)); al *= 0.88 + 0.2 * mittel; float fuss = exp(-hf * (2.6 - 1.4 * st.z)) * wand; al = mix(al, vec3(0.085, 0.066, 0.045) * (0.6 + 0.8 * hoe), 0.5 * fuss * smoothstep(0.25, 0.75, r1.z + 0.25 * hohl + 0.2 * fuge));
      float mo = uMoos * smoothstep(0.52, 0.74, 0.34 * mittel + 0.26 * gross + 0.24 * fuge + 0.16 * hohl + 0.3 * schatt + 0.26 * exp(-hf * 0.7) + 0.2 * max(N.y, 0.0) + 0.22 * vM.x * lauf - 0.5 * abr); if (mo > 0.02) { vec4 M = textureGrad(tGw, vec3(u / 0.8, 6.0), dx / 0.8, dy / 0.8); mo *= smoothstep(0.15, 0.55, M.z + mo * 0.5); al = mix(al, mix(vec3(0.03, 0.05, 0.012), vec3(0.09, 0.13, 0.03), M.z) * (0.75 + 0.5 * r1.w), mo * 0.9); ra = mix(ra, 0.96, mo); n = normalize(mix(n, normalize(N + (T * (M.x * 2.0 - 1.0) + B * (M.y * 2.0 - 1.0)) * 1.2), mo * fern)); ao *= mix(1.0, 0.55 + 0.45 * M.z, mo); }
      if (stein > 0.5) { float fz = smoothstep(0.5, 0.72, r0.y * 0.6 + r1.y * 0.3 + 0.16 * max(N.y, 0.0) - 0.3 * schatt - 0.25 * fuss) * (1.0 - mo); if (fz > 0.02) { vec4 M = textureGrad(tGw, vec3(u / 0.55 + 0.4, 6.0), dx / 0.55, dy / 0.55); al = mix(al, mix(vec3(0.36, 0.36, 0.3), vec3(0.4, 0.27, 0.06), step(0.62, r1.w)) * (0.8 + 0.4 * M.z), M.w * fz * 0.72 * (1.0 - 0.5 * fuge)); } }
      if (holz) { float grau = smoothstep(0.35, 0.8, 0.5 * mittel + 0.5 * vAo) * 0.26 * (1.0 - abr); al = mix(al, vec3(dot(al, vec3(0.3, 0.5, 0.2))) * vec3(1.06, 1.02, 0.96), grau) * 0.86; }
      al *= 1.0 + 0.2 * abr; ra = mix(ra, 0.44, 0.7 * abr);
#ifdef OBEN
      { vec3 nw = nass(w.y - uNass.x, N.y, max(fuge, hohl), r1.y, ra); al *= nw.x; ra = nw.y; n = normalize(mix(n, N, 0.55 * nw.z * max(fuge, hohl))); }
#endif
    }
    if (tuch) { // Tuch mit Saum und Wappen
      vec2 q = (K - vec2(0.5, 0.42)) * vec2(1.6, 2.2); float saum = smoothstep(0.075, 0.055, min(min(K.x, 1.0 - K.x), min(K.y, 1.0 - K.y))), rr = length(q), st2 = smoothstep(0.03, 0.0, abs(rr - 0.52) - 0.05) + smoothstep(0.02, 0.0, max(abs(q.x) - 0.07, abs(q.y) - 0.34)) + smoothstep(0.02, 0.0, abs(rr - 0.2 - 0.09 * cos(atan(q.y, q.x) * 6.0)) - 0.05); float le = dot(rel, vec3(0.3333)); vec3 gold = mix(vec3(0.82, 0.62, 0.26), vec3(0.9), step(0.6, dot(vC, vec3(0.3333)))); al = mix(vC, gold, clamp(saum * 0.9 + st2, 0.0, 1.0) * 0.85) * (0.55 + 0.5 * le) * (0.8 + 0.3 * gross); em = durch(al, N, V, 0.6); ra = 0.92; n = normalize(N + (T * nei.x + B * nei.y) * 0.5); }
  } else if (L < 20.5 && g > 0.4 && g < 0.7) { // Fensterglas in Bleiruten: am Tag dunkel und spiegelnd, abends warm
    float r3 = abs(fract((u.x + u.y) * 4.0) - 0.5), r2 = abs(fract((u.x - u.y) * 4.0) - 0.5), blei = smoothstep(0.44, 0.47, max(r3, r2)) * clamp(0.02 / px, 0.2, 1.0); vec3 z = vec3(floor((u.x + u.y) * 4.0 + 0.5), floor((u.x - u.y) * 4.0 + 0.5), 3.0); float sch = 0.75 + 0.5 * wh(z); em = vC * (0.05 + 1.5 * uGlut) * sch * (1.0 - 0.9 * blei) * (0.8 + 0.4 * mittel); al = mix(vec3(0.03, 0.045, 0.06) + vC * 0.05, vec3(0.03), blei); ra = 0.1 + 0.3 * blei; n = normalize(N + (T * (wh(z + 5.0) - 0.5) + B * (wh(z + 9.0) - 0.5)) * 0.07 * (1.0 - blei)); }
  else if (L < 20.5) { float fl = 0.86 + 0.14 * sin(uhr * 11.0 + w.x * 3.0) * sin(uhr * 7.3 + w.z * 5.0); em = vC * mix(0.35 + 0.65 * uGlut, 2.2, g) * mix(1.0, fl, g) * (0.75 + 0.5 * mittel); al = vC * 0.12; ra = 0.25; }
  else if (L < 21.5) { // Eis, Kristall, Glas, Obsidian: glatt, tief, mit Sprüngen darin
    float nv = max(dot(N, V), 0.0); vec4 a = rau(w + 0.7 * rau(w, 3.1).xyz, 1.6), b = rau(w, 4.3); float ri = abs(a.x - 0.5), ri2 = abs(b.y - 0.5), sp = smoothstep(0.011, 0.0, ri) * 0.55 + smoothstep(0.007, 0.0, ri2) * 0.25, he = dot(vC, vec3(0.3333)); al = vC * (0.5 + 0.55 * rau(w + V * 0.45, 0.8).x); al = mix(al, vec3(0.85) * min(1.0, he * 2.2), sp * 0.5 * smoothstep(0.05, 0.3, he)); em = vC * (0.035 + 0.3 * pow(1.0 - nv, 3.0) + 0.12 * sp) * mix(0.55, 1.0, uGlut) + durch(vC, N, V, 0.35); ra = 0.07 + 0.22 * mittel * mittel; float nk = clamp(0.03 / px, 0.0, 1.0), k = smoothstep(0.05, 0.0, min(E.x, E.y)) * nk; al = mix(al, min(vC * 1.6 + 0.12 * he, vec3(1.0)), k * 0.6); em += vC * k * 0.07; n = normalize(N + (T * sign(K.x - 0.5) * smoothstep(0.06, 0.0, E.x) + B * sign(K.y - 0.5) * smoothstep(0.06, 0.0, E.y)) * 0.5 * nk + 0.09 * (rau(w, 2.3).xyz - 0.5)); }
  else if (L < 22.5) { vec3 q; vec4 G = rundum(vP, No, 2.0, 0.6, q); al = vC * (0.82 + 0.16 * mittel + 0.1 * G.z); ra = 0.2 + 0.14 * G.z + 0.24 * r1.y * mittel; me = 1.0; float k = smoothstep(0.03, 0.006, min(E.x, E.y)) * clamp(0.02 / px, 0.0, 1.0), pat = smoothstep(0.55, 0.85, 1.0 - vAo + 0.4 * mittel); al *= (1.0 - 0.5 * k) * (1.0 - 0.45 * pat); ra += 0.2 * pat; n = normalize(N + (q * uInv) * 0.22 * smoothstep(30.0, 4.0, dist) + (T * sign(K.x - 0.5) + B * sign(K.y - 0.5)) * k * 0.4); }
  else if (L < 24.5) { // Laub: viele kleine Blätter, dazwischen Dunkel; gegen das Licht schimmert es durch
    float nah = smoothstep(34.0, 5.0, dist); vec3 q = w * 7.0 + 0.6 * rau(w, 3.0).xyz, z = floor(q), r = fract(q) - 0.5; float h1 = wh(z), h2 = wh(z.zxy + 4.0), bl = length(r - 0.22 * vec3(h1 - 0.5, h2 - 0.5, 0.0)), blatt = smoothstep(0.62, 0.2, bl); vec4 tf = rau(w, 2.6); float tiefe = tf.x;
    if (g > 0.5) { al = vC * (0.82 + 0.36 * tiefe); n = normalize(N + 0.25 * (tf.xyz - 0.5)); ra = 0.55; em = durch(al * vec3(1.0, 1.15, 0.45), n, V, 0.9 * vAo); } // einzelne Halme und Blätter
    else { al = vC * mix(vec3(1.0), vec3(1.25, 1.12, 0.72), h1 * 0.6) * (0.5 + 0.75 * tiefe) * mix(0.95, 0.35 + 0.95 * blatt, nah); n = normalize(N + nah * 0.95 * vec3(h1 - 0.5, h2 - 0.35, wh(z.yzx) - 0.5) + 0.5 * vec3(tiefe - 0.5, 0.15, tf.y - 0.5)); ao = mix(1.0, 0.45 + 0.55 * blatt, nah * 0.8) * (0.75 + 0.25 * tiefe); ra = 0.62; em = durch(al * vec3(1.0, 1.15, 0.45), n, V, 0.75 * vAo); } }
  else if (L < 25.5) { al = vC * (0.86 + 0.25 * mittel); ra = 0.62 + 0.16 * r1.y; n = normalize(N + 0.05 * (rau(w, 5.0).xyz - 0.5)); }
  else if (L < 26.5) { // Fell. Kurz (g 0,83): glatt, mit Glanz in Wuchsrichtung. Lang: Strähnen, die nach unten fallen; am Rand fängt es das Licht
    float nah = smoothstep(40.0, 4.0, dist), nv = max(dot(N, V), 0.0), r = pow(1.0 - nv, 2.5), kurz = step(g, 0.845); vec3 fl2 = ro(wo, 1.7).xyz - 0.5, qs = kurz > 0.5 ? vec3(1.0, 0.227, 1.0) : vec3(1.0, 0.149, 1.0); float qf = kurz > 0.5 ? 150.0 : 74.0;
    vec4 fa = ro(wo * qs + fl2 * mix(0.095, 0.033, kurz), qf), fb = ro(wo * qs * vec3(1.0, 0.74, 1.0) + fl2 * mix(0.095, 0.033, kurz) + 0.3, qf * 2.3), fc = ro(wo * vec3(1.0, 0.26, 1.0) + fl2 * 0.38, 13.0); float a = fa.x, st = a * 0.45 + fb.x * 0.25 + fc.x * 0.3;
    float hub = mix(0.62, 0.2, kurz) * nah; al = vC * (1.0 - hub * 0.55 + hub * 1.1 * st) * (0.86 + 0.24 * ro(wo, 1.3).y) * (1.0 + 0.16 * clamp(-N.y, 0.0, 1.0)) * (1.0 + mix(0.75, 0.25, kurz) * r); ao = mix(1.0, 0.62 + 0.38 * smoothstep(0.2, 0.7, st), nah * (1.0 - 0.6 * kurz)); ra = mix(0.92, 0.5 + 0.22 * a, kurz); n = normalize(N + nah * mix(0.62, 0.2, kurz) * (vec3(a, fb.y * 0.5 + 0.25, fa.z) - 0.5) + mix(0.3, 0.0, kurz) * nah * (vec3(fc.x, 0.5, fc.y) - 0.5)); { vec3 qf3; float hn = smoothstep(26.0, 3.0, dist); vec4 Gf = strich(wo, No, 10.0, mix(0.62, 0.4, kurz), qf3); al *= mix(1.0, 0.42 + 1.16 * Gf.z, hn * 0.95); n = normalize(n + (qf3 * uInv) * (0.95 * hn)); ao *= 1.0 - 0.4 * Gf.w * hn; } em = durch(al, N, V, 0.12 * r); }
  else if (L > 44.5) { // Fotografierte Oberflächen (flaechenstapel.js). uFlp: Platz, Meter je Kachel, Metall, Art · uFlm: mittlere Farbe, wie weit eingeblendet
    int kn = int(L - 44.5); vec4 F = uFlp[kn], M0 = uFlm[kn]; bool duenn = ((uFlz >> kn) & 1) == 1; float art = F.w, da = smoothstep(0.0, 1.0, M0.a), fern = smoothstep(70.0, 8.0, dist), holz = step(abs(art - 1.0), 0.5), stein = step(art, 0.5) + step(abs(art - 5.0), 0.5), lack = step(abs(art - 6.0), 0.5), web = step(abs(art - 3.0), 0.5), wt = F.y; vec4 A = vec4(0.5), Q = vec4(0.5, 0.5, 0.7, 0.5); vec3 nq = vec3(0.0);
    if (rund && !duenn) { // von den zwei Seiten, die am besten passen, mit weicher Naht
      vec3 a = abs(No); int i = a.x > a.y && a.x > a.z ? 0 : a.y > a.z ? 1 : 2, k2 = a.x < a.y && a.x < a.z ? 0 : a.y < a.z ? 1 : 2, m2 = 3 - i - k2; if (i == k2) m2 = (i + 2) % 3; float hi = max(a.x, max(a.y, a.z)), lo = min(a.x, min(a.y, a.z)), mi = a.x + a.y + a.z - hi - lo; vec2 g2 = clamp((vec2(hi, mi) - 0.5) * 2.0, 0.0, 1.0); g2 = g2 * g2 * g2 + vec2(1e-3, 0.0); g2 /= g2.x + g2.y; vec3 p = vP, d1 = gOx / uMass, d2 = gOy / uMass; A = Q = vec4(0.0);
      for (int s = 0; s < 2; s++) { float gw = s == 0 ? g2.x : g2.y; if (gw < 0.03) continue; int j = s == 0 ? i : m2; vec2 t, b1, b2; if (j == 0) { t = p.zy; b1 = d1.zy; b2 = d2.zy; } else if (j == 1) { t = p.xz; b1 = d1.xz; b2 = d2.xz; } else { t = p.xy; b1 = d1.xy; b2 = d2.xy; } vec4 A1 = textureGrad(FLA, vec3(t / wt + float(j) * 0.37, F.x), b1 / wt, b2 / wt), Q1 = textureGrad(FLO, vec3(t / wt + float(j) * 0.37, F.x), b1 / wt, b2 / wt); A += A1 * gw; Q += Q1 * gw; vec2 q = (Q1.xy * 2.0 - 1.0) * gw; nq += j == 0 ? vec3(0.0, q.y, q.x) : j == 1 ? vec3(q.x, 0.0, q.y) : vec3(q, 0.0); } nq = nq * uInv;
    } else { bool quer = holz > 0.5 && D.x > 0.0 && D.x < D.y; vec2 t = quer ? u.yx : u, a = quer ? dx.yx : dx, b = quer ? dy.yx : dy; if (duenn) { t = u; } A = textureGrad(FLA, vec3(t / wt, F.x), a / wt, b / wt); Q = textureGrad(FLO, vec3(t / wt, F.x), a / wt, b / wt); vec2 q = Q.xy * 2.0 - 1.0; if (quer) q = q.yx; nq = T * q.x + B * q.y; }
    vec3 c = mix(vec3(1.0), FARB_LIN(A.rgb) / max(M0.rgb, vec3(0.004)), da); float hoe = Q.a, hohl = 1.0 - hoe, hirn = holz * step(0.25, g) * step(g, 0.35), schatt = 1.0 - vAo, ei = min(E.x, E.y), nk = clamp(0.012 / px, 0.0, 1.0); al = vC * c * (0.94 + 0.12 * gross); ao = mix(1.0, A.a, 0.85 * da); ra = clamp(mix(0.6, Q.b, da), 0.05, 1.0); me = F.z;
    n = normalize(N + nq * (1.05 * fern * da));
    if (!rund && !duenn && ei < 8.0 && web < 0.5) { vec2 bv = smoothstep(vec2(0.006), vec2(0.0), E) * sign(K - 0.5) * nk; n = normalize(n + (T * bv.x + B * bv.y) * 0.55); }
    if (hirn > 0.5) { float r = length((K - 0.5) * max(D, vec2(0.05)) + (vec2(fract(vH * 13.0), fract(vH * 29.0)) - 0.5) * 0.04) + 0.004 * r1.x, f = smoothstep(0.55, 0.15, px / 0.0075); al = vC * (0.8 + 0.12 * sin(r * 840.0) * f); ra = 0.9; }
    // Gebrauch: Lack platzt an Kanten und Griffen ab, darunter ist Blech, das rostet; Metall ist an den Kanten blank; Staub liegt oben und in den Ecken
    float kw = ei < 8.0 ? exp(-ei * 150.0) * nk : 0.0, na = rau(w, 23.0).x; if (lack > 0.5 && me < 0.6) { float ab = smoothstep(0.9, 0.97, 0.34 * na + 0.2 * r1.y + 0.52 * kw + 0.3 * vM.y); vec3 bl = mix(vec3(0.34, 0.33, 0.32), vec3(0.16, 0.075, 0.035), smoothstep(0.35, 0.65, r1.w + 0.3 * schatt)); al = mix(al, bl, ab * 0.85); me = mix(me, 0.6 * step(r1.w, 0.5), ab); ra = mix(ra, 0.62, ab); }
    else if (me > 0.5) { al *= 1.0 + 0.35 * kw; ra = clamp(ra - 0.12 * kw + 0.1 * (r1.y - 0.5), 0.05, 1.0); al *= 1.0 - 0.4 * smoothstep(0.5, 0.9, schatt + 0.3 * mittel); }
    float st = smoothstep(0.55, 0.95, N.y) * smoothstep(0.42, 0.75, r1.z * 0.6 + r0.y * 0.4) * (1.0 - 0.7 * web); al = mix(al, vec3(dot(al, vec3(0.3333))) * 0.6 + vec3(0.1, 0.092, 0.08), 0.16 * st); ra = mix(ra, 0.92, 0.3 * st * (1.0 - me)); al *= 1.0 - 0.22 * smoothstep(0.35, 0.9, schatt) * (0.6 + 0.8 * r1.x);
    if (web > 0.5 || art > 6.5) { float r = pow(1.0 - max(dot(N, V), 0.0), 3.0); al *= 1.0 + 0.55 * r * web; if (duenn) { vec2 r5 = min(K, 1.0 - K); al *= 1.0 - 0.2 * smoothstep(0.03, 0.0, min(r5.x, r5.y)); em = durch(vC * c, N, V, web > 0.5 ? 0.6 : 0.8); } }
    if (stein > 0.5 || holz > 0.5) { float hf = max(w.y - uFuss, 0.0), wand = 1.0 - smoothstep(0.25, 0.7, abs(N.y)); vec4 st2 = rau(vec3(w.x, w.y * 0.06, w.z), 2.7); al *= mix(1.0, 0.62, clamp(smoothstep(0.42, 0.78, st2.x) * wand * (0.12 + 1.1 * vM.x), 0.0, 1.0)); al = mix(al, vec3(0.085, 0.066, 0.045) * (0.6 + 0.8 * hoe), 0.42 * exp(-hf * (3.2 - 1.4 * st2.z)) * wand * smoothstep(0.3, 0.75, r1.z + 0.25 * hohl)); float mo = uMoos * stein * smoothstep(0.58, 0.78, 0.34 * mittel + 0.26 * gross + 0.22 * hohl + 0.3 * schatt + 0.22 * exp(-hf * 0.7) + 0.16 * max(N.y, 0.0) + 0.22 * vM.x); if (mo > 0.02) { vec4 G6 = textureGrad(tGw, vec3(u / 0.8, 6.0), dx / 0.8, dy / 0.8); mo *= smoothstep(0.2, 0.6, G6.z + mo * 0.4); al = mix(al, mix(vec3(0.03, 0.05, 0.012), vec3(0.09, 0.13, 0.03), G6.z), mo * 0.85); ra = mix(ra, 0.96, mo); } }
#ifdef OBEN
    { vec3 nw = nass(w.y - uNass.x, N.y, hohl, r1.y, ra); al *= mix(nw.x, 1.0, 0.7 * me); ra = nw.y; n = normalize(mix(n, N, 0.5 * nw.z * hohl)); }
#endif
  }
  else if (L > 43.5) { // Eingescannt: Das Foto des Gegenstands selbst. vM: Platz im Stapel, Einblendung, Rauheit, Metall; g 1: umgefärbt, Hell und Dunkel bleiben
    vec4 A = textureGrad(tFoto, vec3(u, floor(vM.x + 0.5)), dFdx(u), dFdy(u)); float da = smoothstep(0.0, 1.0, vM.y), nah = smoothstep(14.0, 1.5, dist); vec3 c = FARB_LIN(A.rgb); float le = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vC * clamp(sqrt(le) * 1.9, 0.05, 1.7), clamp(g, 0.0, 1.0)); al = mix(vC, c, da) * 1.06; ra = vM.z; me = vM.w;
    // Relief aus dem Foto: Hell steht vor, Dunkel liegt tief. Aus der Änderung von Bildpunkt zu Bildpunkt (Mikkelsen), darum ohne weiteres Bild
    float hg = sqrt(le) * da; vec3 r3 = cross(w2, N), r4 = cross(N, w1); float de = dot(w1, r3); vec3 gr = sign(de) * (dFdx(hg) * r3 + dFdy(hg) * r4); n = normalize(abs(de) * N - gr * 0.0035 * nah * (1.0 - 0.7 * me)); ra = clamp(ra + (0.5 - hg) * 0.16 * (1.0 - me) + 0.1 * (r1.y - 0.5), 0.05, 1.0); ao = mix(1.0, 0.72 + 0.28 * smoothstep(0.02, 0.3, hg), nah * da);
#ifdef OBEN
    { vec3 nw = nass(w.y - uNass.x, N.y, 0.3, r1.z, ra); al *= mix(1.0, nw.x, 1.0 - 0.6 * me); ra = nw.y; }
#endif
  }
  else if (L > 42.5) { // Gestrichenes Holz, von beiden Seiten: Farbe blättert, wo es reibt, innen roh
    vec4 G = textureGrad(tGw, vec3(u / vec2(1.6, 0.4), 1.0), dx / vec2(1.6, 0.4), dy / vec2(1.6, 0.4)); float ab = smoothstep(0.55, 0.75, r1.y * 0.6 + G.w * 0.5 + 0.2 * r0.z); al = mix(vC * (0.85 + 0.25 * G.z), vec3(0.3, 0.21, 0.13) * (1.1 - 0.5 * G.w), ab); ra = mix(0.42, 0.8, ab); n = normalize(N + (T * (G.x * 2.0 - 1.0) + B * (G.y * 2.0 - 1.0)) * 0.6 * smoothstep(30.0, 4.0, dist));
#ifdef OBEN
    { vec3 nw = nass(w.y - uNass.x, N.y, G.w, r1.z, ra); al *= nw.x; ra = nw.y; }
#endif
  }
  else if (L > 41.5) { // Fischhaut: kleine Schuppen übereinander, darunter Silber; der Glanz wandert mit dem Blick
    float nah = smoothstep(26.0, 3.0, dist); vec2 s = u * uMass * vec2(15.0, 19.0); s = s.yx; s.x += 0.5 * mod(floor(s.y), 2.0); vec2 f = fract(s) - vec2(0.5, 0.0); float h = wh(vec3(floor(s), 3.0)), r = length(vec2(f.x * 1.08, max(0.0, f.y - 0.3))), rand = smoothstep(0.4, 0.58, r) + smoothstep(0.1, 0.0, f.y) * 0.4, nv = max(dot(N, V), 0.0); vec4 f1 = ro(wo, 1.6); vec3 schim = 0.5 + 0.5 * cos(6.28318 * (nv * 1.1 + h * 0.18 + vec3(0.0, 0.3, 0.62))); al = vC * (0.82 + 0.26 * h) * (0.85 + 0.3 * f1.x) * (1.0 - 0.5 * rand * nah); al = mix(al, al * (0.7 + 0.7 * schim), 0.35); ao = 1.0 - 0.3 * rand * nah; me = 0.22; ra = 0.22 + 0.16 * h; { vec3 qf5; vec4 Gf = strich(wo, No, 8.0, 0.36, qf5); al *= mix(1.0, 0.45 + 1.1 * Gf.z, 0.8 * nah); n = normalize(N + (qf5 * uInv) * (0.8 * nah)); } em = durch(al, N, V, 0.1); }
  else if (L > 28.5 && L < 29.5) { // Federn: Schaft und Äste, wie Dachziegel übereinander
    float nah = smoothstep(60.0, 6.0, dist); vec2 s = u * uMass * vec2(7.0, 3.6); s.y = -s.y; s.x += 0.5 * mod(floor(s.y), 2.0); vec2 f = fract(s) - vec2(0.5, 0.0); float h = wh(vec3(floor(s), 3.0)), r = length(vec2(f.x * 1.1, max(0.0, f.y - 0.35))), rand = smoothstep(0.36, 0.52, r) + smoothstep(0.12, 0.0, f.y) * 0.5; al = vC * (0.72 + 0.5 * h) * (0.75 + 0.4 * ro(wo, 1.6).x) * (1.0 - 0.62 * rand * nah); al *= 1.0 - 0.3 * nah * smoothstep(0.05, 0.0, abs(f.x)) - 0.16 * nah * step(0.5, fract((abs(f.x) + f.y) * 7.0)); ao = 1.0 - 0.45 * rand * nah; ra = 0.72; { vec3 qf4; float hn = smoothstep(30.0, 3.0, dist); vec4 Gf = strich(wo, No, 11.0, 0.42, qf4); al = mix(al, vC * (0.3 + 1.35 * Gf.z) * (0.8 + 0.35 * h), 0.8 * hn); n = normalize(N + (qf4 * uInv) * (0.95 * hn) + nah * (1.0 - 0.7 * hn) * (T * f.x * 0.9 - B * (f.y - 0.5) * 0.7) * 0.5); ao = mix(ao, 1.0 - 0.45 * Gf.w, 0.8 * hn); } em = durch(al, N, V, 0.16); }
  else if (L < 27.5 || (L > 38.5 && L < 39.5)) { // Schuppen (27) und die Haut der Reptilien (39): ungleiche Schilde, dunkle Rillen, an Gelenken gestauchte Falten, stellenweise feucht
    float rep = step(38.0, L), wt = mix(0.72, 0.62, rep), nah = clamp(wt * 0.11 / (gPx * uMass) * 0.22, 0.0, 1.0); vec3 q, q3 = vec3(0.0); vec4 G = rep > 0.5 ? rundum(wo, No, 4.0, wt, q) : strich(wo, No, 8.0, 0.56, q), f1 = ro(wo, 1.7), f2 = ro(wo, 7.0); float gel = clamp(4.0 * vU4.w * (1.0 - vU4.w), 0.0, 1.0) * rep, ri = G.w; vec4 H = rundum(wo * vec3(1.0, 1.7, 1.0), No, 5.0, 0.42, q3);
    al = vC * (0.74 + 0.42 * G.z) * (0.82 + 0.36 * f1.x); al = mix(al, al * vec3(1.16, 1.02, 0.7), smoothstep(0.4, 0.8, f1.y) * 0.5); al *= mix(1.0, 0.36 + 0.24 * rep, ri * mix(0.35, 0.85, nah)); al *= 1.0 - 0.3 * gel * H.w; al = mix(al, vec3(dot(al, vec3(0.3333))) * vec3(1.05, 0.98, 0.88), 0.18 * rep * smoothstep(0.45, 0.8, f2.x));
    float fe = smoothstep(0.52, 0.8, f1.z * 0.6 + f2.y * 0.3 + 0.2 * clamp(-N.y, 0.0, 1.0) + 0.16 * (1.0 - vAo)); ra = mix(0.5 + 0.14 * rep, 0.24, fe * 0.8) + 0.12 * (1.0 - G.z); ao = 1.0 - (0.55 * ri + 0.25 * gel * H.w) * nah; q = q * 1.2 + q3 * (0.25 + 0.7 * gel); n = normalize(N + q * uInv);
#ifdef OBEN
    { vec3 nw = nass(w.y - uNass.x, N.y, ri, f2.z, ra); al *= mix(1.0, nw.x, 0.6); ra = nw.y; }
#endif
  }
  else if (L < 28.5) { // Haut: Poren und Fältchen; das Licht dringt ein und kommt rötlich wieder heraus
    float nah = smoothstep(24.0, 2.5, dist); vec3 q; vec4 G = rundum(wo, No, 5.0, 0.3, q), p2 = ro(wo, 3.2), p3 = ro(wo, 11.0); al = vC * (0.87 + 0.18 * p2.x + 0.06 * p3.x); al = mix(al, al * vec3(1.12, 0.88, 0.84), smoothstep(0.45, 0.8, p2.y) * 0.5); { vec3 qh; vec4 Gh = strich(wo, No, 9.0, 0.46, qh); al *= mix(1.0, 0.72 + 0.56 * Gh.z, 0.6 * nah); q += qh * 0.5; } al *= 1.0 - 0.24 * G.w * nah; float r = pow(1.0 - max(dot(N, V), 0.0), 2.0); em = vC * vec3(1.0, 0.3, 0.17) * (0.02 + 0.07 * r) * (0.4 + 0.6 * vAo) + durch(vC * vec3(1.0, 0.35, 0.2), N, V, 0.1); ra = 0.5 + 0.12 * p3.y + 0.1 * G.w - 0.14 * smoothstep(0.5, 0.8, p2.z); ao = 1.0 - 0.3 * G.w * nah; n = normalize(N + (q * uInv) * 0.55 * nah);
#ifdef OBEN
    { vec3 nw = nass(w.y - uNass.x, N.y, G.w, p3.z, ra); al *= mix(1.0, nw.x, 0.4); ra = nw.y; }
#endif
  }
  else if (L < 30.5) { // Wasser, das fällt oder liegt
    // Klares Wasser hat kaum eigene Farbe: Man sieht den Grund, vom Wellenbild verschoben, darauf den Himmel, umso mehr, je flacher man hinschaut. g > 0,5: Es fließt längs K.y
    float st = 1.0 - smoothstep(0.55, 0.9, abs(N.y)); vec3 q = mix(vec3(vP.x * 0.9 + uhr * 0.12, vP.y, vP.z * 0.9 - uhr * 0.09), vec3(vP.x * 2.2, vP.y * 0.42 + uhr * 1.7, vP.z * 2.2), st); if (g > 0.5) q = vec3(K.x * 1.6, 3.0, K.y * 1.5 - uhr * 0.7);
    vec4 a = rau(q, 1.0), b = rau(q + 0.4, 2.7); float sch = smoothstep(0.52, 0.86, a.x * 0.6 + b.x * 0.42) * mix(0.16, 1.0, st); if (g > 0.5) sch = max(sch, smoothstep(0.1, 0.0, min(K.x, 1.0 - K.x)) * smoothstep(0.45, 0.7, b.x) * 0.5);
    n = normalize(N + mix(0.30, 0.45, st) * (vec3(a.x + 0.7 * b.x, 0.85, a.y + 0.7 * b.y) - 0.85)); float nv = min(abs(dot(n, V)), 1.0), r = 0.02 + 0.98 * pow(1.0 - nv, 5.0); vec3 R = reflect(-V, n), gp = vec3(w.x + n.x * 0.5, 3.0, w.z + n.z * 0.5) * 2.6;
    vec4 g1 = rau(gp, 1.0), g2 = rau(gp + 5.0, 2.3); vec3 gr = mix(vec3(0.050, 0.044, 0.033), vec3(0.20, 0.18, 0.14), smoothstep(0.40, 0.66, g1.x * 0.6 + g2.x * 0.4)) * (0.7 + 0.6 * g2.y); al = mix(gr, vC * vec3(0.5, 0.29, 0.26), clamp(0.72 - 0.42 * nv + 0.3 * st, 0.0, 1.0));
#ifdef STRAHLEN
    // Unter der Erde spiegelt sich die Wand, vom selben Licht getroffen wie das Wasser davor
    al = mix(al, vec3(0.34, 0.31, 0.25) * smoothstep(0.22, 0.8, rau(vec3(w.x * 0.21 + R.x * 1.5, R.y * 1.3, w.z * 0.21 + R.z * 1.5), 1.0).x), clamp(r * 1.5, 0.0, 0.85) * (1.0 - 0.7 * st));
#endif
    al = mix(al, vec3(0.80, 0.86, 0.88), sch * mix(0.5, 0.8, st)); em = HIMMEL_IM_WASSER(normalize(vec3(R.x, max(R.y, 0.04), R.z))) * r * (1.0 - sch) * (1.0 - 0.6 * st); ra = mix(0.07, 0.55, sch); }
  else if (L < 31.5) { // Lava: dunkle Schollen auf Glut, die langsam wandert
    vec3 q = vP * 0.8 + vec3(0.0, uhr * 0.07, 0.0); q += 0.5 * rau(q, 1.7).xyz; float a = abs(rau(q, 1.4).x - 0.5), b = abs(rau(q, 3.6).y - 0.5), gl = smoothstep(0.13, 0.0, a) + 0.45 * smoothstep(0.07, 0.0, b); al = vec3(0.022, 0.018, 0.017) * (0.6 + 0.9 * mittel); em = mix(vC * vec3(1.0, 0.45, 0.2) * 0.12, vC * vec3(2.6, 1.7, 1.0), clamp(gl, 0.0, 1.0)) * (0.8 + 0.2 * sin(uhr * 1.3 + vP.x)); ra = 0.8; }
  else if (L < 32.5 || (L > 40.5 && L < 41.5)) { // Flughaut und Flosse: dünn, geädert oder mit Strahlen; das Licht kommt hindurch
    float fl = step(40.0, L), ad; if (fl > 0.5) { float s = abs(fract(K.y * 11.0) - 0.5) * 2.0; ad = smoothstep(0.55, 0.95, s) * (0.5 + 0.5 * K.x); } else { vec4 a = ro(wo * vec3(1.0, 1.9, 1.0) + 0.3 * ro(wo, 1.3).x, 2.6), b = ro(wo, 7.0); ad = smoothstep(0.05, 0.0, abs(a.x - 0.5)) + 0.5 * smoothstep(0.045, 0.0, abs(b.x - 0.5)); } vec4 c = ro(wo, 1.1); al = vC * (0.78 + 0.4 * c.x) * (1.0 - 0.45 * ad); em = durch(vC * vec3(1.25, 0.8, 0.6), N, V, 1.5 * (1.0 - 0.7 * min(ad, 1.0))); ra = mix(0.5, 0.3, fl); n = normalize(N + 0.2 * (vec3(ad, c.y, c.z) - 0.4)); }
  else if (L < 33.5) { // schlichtes Tuch: Gewebe, Falten, Nähte; gegen das Licht scheint es durch
    float nah = smoothstep(18.0, 2.0, dist); vec2 f = u * 90.0; al = vC * (0.8 + 0.3 * mittel) * (1.0 - 0.14 * nah * (0.5 + 0.5 * sin(f.x) * sin(f.y))); vec2 r = min(K, 1.0 - K); al *= 1.0 - 0.22 * smoothstep(0.035, 0.0, min(r.x, r.y)); em = durch(vC, N, V, 0.8); ra = 0.9; n = normalize(N + 0.16 * (r1.xyz - 0.5)); }
  else if (L < 34.5) { // Ein Stück Himmel: Nebel und Sterne, die im Inneren zu liegen scheinen
    vec3 q = vP * 1.3 * uMass + V * 0.35 + vec3(0.0, uhr * 0.02, 0.0); float a = rau(q, 1.4).x, b = rau(q + 0.6, 3.1).x, nb = smoothstep(0.35, 0.95, a * 0.7 + b * 0.45); vec3 z = floor(q * 11.0), f = fract(q * 11.0) - 0.5; float s1 = wh(z + 3.0), st = smoothstep(0.16, 0.0, length(f + 0.5 * (vec3(wh(z), wh(z + 7.0), wh(z + 13.0)) - 0.5))) * step(0.72, s1) * (0.6 + 0.4 * sin(uhr * 2.0 + s1 * 60.0)), r = pow(1.0 - max(dot(N, V), 0.0), 3.0); al = vec3(0.008, 0.008, 0.02); em = mix(vec3(0.01, 0.012, 0.05), mix(vC, vec3(0.85, 0.25, 0.6), b), nb) * 0.55 + vec3(1.0, 0.95, 0.85) * st * 1.5 + vC * r * 0.8; ra = 0.25; }
  else if (L < 35.5) { // Regenbogen: Die Farbe wandert über den Leib
    float t = vP.y * 0.5 * uMass + vP.z * 0.32 * uMass + uhr * 0.09 + 0.25 * mittel; vec3 h = 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); h = h * h * (3.0 - 2.0 * h); float r = pow(1.0 - max(dot(N, V), 0.0), 2.0); al = h * (0.35 + 0.65 * dot(vC, vec3(0.3333)) + 0.2); em = h * (0.06 + 0.3 * r); ra = 0.4; }
  else if (L < 38.5) { // Horn. g 0,95: K trägt den Wuchs – x rundherum, y von der Mitte zum Rand. Sonst liest es sich rundum
    float nah = 1.0; vec3 q; vec4 G; if (g > 0.92) { vec2 t = vec2(K.x * 5.0, K.y * 1.15 + vH), kx = vec2(dFdx(K.x), dFdy(K.x)), ky = vec2(dFdx(K.y), dFdy(K.y)); if (abs(kx.x) + abs(kx.y) > 0.4) kx = vec2(0.0); G = textureGrad(tGw, vec3(t, 3.0), vec2(kx.x * 5.0, ky.x * 1.15), vec2(kx.y * 5.0, ky.y * 1.15)); vec2 s = G.xy * 2.0 - 1.0; q = T * s.x + B * s.y; } else { G = rundum(wo, No, 3.0, 0.55, q); q = q * uInv; }
    vec4 f1 = rau(w, 1.3), f2 = rau(w, 9.0); float rand = g > 0.92 ? smoothstep(0.8, 1.0, K.y) : 0.0, mitte = g > 0.92 ? smoothstep(0.45, 0.0, K.y) : 0.0; al = vC * mix(0.5, 1.24, G.w) * (0.72 + 0.4 * G.z) * (0.84 + 0.32 * f1.x); if (gPx < 0.012) { vec3 q3; vec3 o1 = gOx, o2 = gOy; gOx /= uMass; gOy /= uMass; vec4 G2 = rundum(vP, No, 3.0, 0.9, q3); gOx = o1; gOy = o2; float na = smoothstep(0.012, 0.003, gPx); al *= mix(1.0, 0.8 + 0.4 * G2.z, na); q += q3 * uInv * 0.45 * na; } al = mix(al, al * vec3(1.5, 1.22, 0.8), mitte * 0.5); al *= 1.0 - 0.5 * rand; al = mix(al, vec3(dot(al, vec3(0.3333))) * vec3(1.15, 1.08, 0.95) + 0.02, 0.35 * smoothstep(0.55, 0.8, f1.y + 0.15 * f2.x)); ra = 0.3 + 0.26 * (1.0 - G.z) + 0.24 * smoothstep(0.5, 0.8, f1.y) + 0.1 * f2.y; ao = 1.0 - 0.4 * rand * nah; n = normalize(N + q * 0.85 * nah); em = durch(vC * vec3(1.2, 0.7, 0.35), N, V, 0.1);
    float fz = uMoos * smoothstep(0.5, 0.74, 0.5 * f1.z + 0.24 * f2.z + 0.34 * (1.0 - vAo) + 0.14 * max(N.y, 0.0)); al = mix(al, vec3(0.05, 0.075, 0.022) * (0.6 + 0.8 * G.z), fz * 0.75); ra = mix(ra, 0.94, fz);
#ifdef OBEN
    { vec3 nw = nass(w.y - uNass.x, N.y, 1.0 - G.z, f2.w, ra); al *= mix(1.0, nw.x, 0.55); ra = nw.y; n = normalize(mix(n, N, 0.4 * nw.z)); }
#endif
  }
  else { // Auge. K.y: Winkel zur Blickrichtung (0 Pupille … 1 hinten), K.x: rundherum. vU4.w: 0 runde Pupille, 1 Schlitz
    float r = K.y * 3.14159, a = K.x * 6.28318, iris = 0.62, sl = vU4.w; vec2 e = vec2(cos(a), sin(a)) * r; float pu = mix(length(e) - 0.24, length(e * vec2(3.4, 0.72)) - 0.32, sl), weich = clamp(px * 2.0 / 0.3, 0.02, 0.4), fas = rau(vec3(cos(a) * 3.0, sin(a) * 3.0, r * 0.7), 3.0).x * 0.6 + rau(vec3(cos(a) * 9.0, sin(a) * 9.0, r * 0.5), 2.0).y * 0.5; vec3 ir = vC * (0.35 + 1.25 * fas) * (0.6 + 0.6 * smoothstep(0.2, 0.55, r)); ir = mix(ir, ir * vec3(1.5, 1.15, 0.6), smoothstep(0.42, 0.26, r)); ir *= 1.0 - 0.75 * smoothstep(iris - 0.13, iris, r); vec3 weiss = vec3(0.62, 0.55, 0.45) * (0.8 + 0.25 * mittel) * (1.0 - 0.35 * smoothstep(0.9, 1.5, r)); al = mix(ir, weiss, smoothstep(iris - 0.02 - weich * 0.2, iris + 0.03 + weich * 0.2, r)); al = mix(vec3(0.004), al, smoothstep(-0.02 - weich * 0.3, 0.03 + weich * 0.3, pu)); ra = 0.045; ao = 1.0;
#ifdef OBEN
    em = ir * uSunColor * 0.16 * step(r, iris) * smoothstep(0.02, 0.1, pu) * (1.0 - 0.8 * max(0.0, dot(N, uSunDir))) * vAo;
#endif
  }
#ifdef OBEN
  if (uSnow > 0.01 && L != 20.0 && L != 31.0) { float s = uSnow * smoothstep(0.35, 0.75, N.y + 0.25 * (mittel - 0.5)) * smoothstep(0.35, 0.7, vAo); al = mix(al, vec3(0.86, 0.89, 0.93), s); ra = mix(ra, 0.75, s); me *= 1.0 - s; n = normalize(mix(n, N, s * 0.8)); }
#endif
  em += vec3(1.0, 0.62, 0.26) * vU4.z * 0.55 * (0.5 + 0.5 * mittel) * vC;
}
`;
