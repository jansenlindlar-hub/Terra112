// Woraus die Bauhütte baut. Ein Stoff für alles: Stein, Holz, Dachziegel, Eis, Metall, Tuch, Laub und Glut stecken in einem
// einzigen Zeichenprogramm, damit eine ganze Burg mit einem Zug gemalt ist.
//
// Fugen und Kanten sind nicht aus Dreiecken: Jeder Stein kennt den Abstand eines Bildpunkts zu seinem Rand. Daraus entstehen die
// Fuge, die abgestoßene Kante und ihr Glanz. Und jeder Stein liegt an einer anderen Stelle der eingescannten Oberfläche, darum
// wiederholt sich nichts.
//
// Das Bauen selbst rechnet die Grafikkarte: Ein Stück kennt seinen Platz und seine Zeit. Der Fortschritt ist eine einzige Zahl.

import * as THREE from '../../../../vendor/three.min.js';
import { patchMaterial } from '../../../render/atmosphere.js';
import { base } from '../../../render/materials/common.js';
import { loadFiles, fileUrl } from '../../../library/library.js';
import { makeArray, nextFrame } from '../../../render/materials/city-library.js';
import { WEITE } from '../unten/lagen.js';
import { LICHT } from '../unten/licht.js';
import { feinheit } from '../schoepfung/plan.js';

export const NLAMPEN = 6;
/** Von den sechzehn eingescannten Oberflächen braucht die Bauhütte oben elf */
const OBEN = ['fels', 'fels2', 'wurzel', 'erde', 'putz', 'dielen', 'bretter', 'holz', 'marmor', 'stoff', 'eisen'];

const ATTR = /* glsl */ `
attribute vec4 aC, aS, aB; uniform float uBau, uFl; uniform vec4 uGl[6]; varying vec3 vC, vT, vP; varying vec4 vS; varying vec3 vU; varying float vAo;
float bh(vec3 p) { p = fract(p * 0.1031 + 0.071); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 um3(vec3 q, vec3 a, float w) { float c = cos(w), s = sin(w); return q * c + cross(a, q) * s + a * dot(a, q) * (1.0 - c); }
/** Wo ist dieses Stück gerade? Es steigt neben der Baustelle aus dem Boden, fliegt in einem Bogen heran und setzt sich */
vec3 bauOrt(vec3 p, inout vec3 n, float uhr) {
  float gl = floor(aS.x / 64.0 + 0.001), L = aS.x - 64.0 * gl, ge = aS.y > 208.0 && aS.y < 224.0 ? aS.z / 255.0 : 1.0; vP = p; vAo = aC.a; vec3 z = aB.xyz; vec3 up = abs(n.y) > 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), T = normalize(cross(up, n)), B = cross(n, T), d = p - z; vU = vec3(dot(d, T) + bh(z) * 9.0, dot(d, B) + bh(z.zxy + 3.0) * 9.0, 0.0); vT = T; vC = aC.rgb * aC.rgb; vS = vec4(L, aS.yzw / 255.0); if (L < 15.5 && vS.y > 0.92) { vU.x = vS.z * 6.28318 * length(d.xz) + bh(z) * 9.0; vS.z = 0.5; }
  if ((L > 22.5 && L < 23.5) || (L > 32.5 && L < 33.5)) { float k = vS.y; p += n * (sin(uhr * 2.6 + k * 5.0 + z.x) * 0.16 + sin(uhr * 4.3 + k * 9.0) * 0.05) * k; p.y += sin(uhr * 1.7 + k * 3.0 + z.z) * 0.07 * k; }
  else if (vS.x > 23.5 && vS.x < 24.5) { float k = clamp((p.y - z.y + 0.5) * 0.25, 0.0, 1.2); p.xz += vec2(sin(uhr * 1.2 + z.x * 0.7 + p.y * 0.6), cos(uhr * 1.05 + z.z * 0.6)) * 0.055 * k * k; }
  // Bewegte Glieder. Mitte und Art, dann Achse (Länge: Ausschlag) und Tempo: 0 dreht, 1 schwingt, 2 schwebt, 3 läuft (jedes Bein um
  // seine eigene Hüfte, über Kreuz), 4 flattert (beide Flügel, die Spitzen kommen später), 5 und 6 Wellen durch Leib und Schwanz, 7 rollt (jedes Rad um seine Achse)
  if (gl > 0.5) { int i = int(gl + 0.5) * 2 - 2; vec4 G = uGl[i], H = uGl[i + 1]; float am = length(H.xyz), w = uhr * H.w; vec3 a = am > 1e-4 ? H.xyz / am : vec3(0.0, 1.0, 0.0), c = G.xyz;
    if (G.w > 4.5 && G.w < 6.5) { float l = max(0.0, dot(p - vec3(0.0, G.y, G.z), a)), q = ge * am * l * sin(w - l * G.x); if (G.w > 5.5) p.y += q; else p.x += q; }
    else if (G.w > 1.5 && G.w < 2.5) p += ge * H.xyz * sin(w);
    else { if (G.w > 6.5) { c = z; a = vec3(1.0, 0.0, 0.0); w += G.x; } else if (G.w > 3.5) { float s = z.x < 0.0 ? -1.0 : 1.0; c = vec3(s * G.x, G.y, p.z); a = vec3(0.0, 0.0, 1.0); w = s * am * sin(w - max(0.0, abs(p.x) - abs(G.x)) * G.z); }
      else if (G.w > 2.5) { c = vec3(z.x, G.y, z.z); a = vec3(1.0, 0.0, 0.0); w = am * sin(w + G.x + (((z.x > 0.0) == (z.z > -0.02)) == (H.y >= 0.0) ? 0.0 : 3.14159)); }
      else if (G.w > 0.5) w = am * sin(w); w *= ge; p = c + um3(p - c, a, w); n = um3(n, a, w); vT = um3(vT, a, w); } }
  if (aB.w >= 0.0 && uBau < 5.0) { float k = clamp((uBau - aB.w) / uFl, 0.0, 1.0); vU.z = step(0.9999, k) * exp(-(uBau - aB.w - uFl) / uFl * 0.9);
    if (k < 1.0) { float e = 1.0 - pow(1.0 - k, 2.6), h1 = bh(z + 1.7), h2 = bh(z.yzx + 5.1), a = (1.0 - e) * (1.5 + 3.0 * h1); vec3 ax = normalize(vec3(h1 - 0.5, h2 - 0.3, bh(z.zyx) - 0.5) + 1e-4), q = p - z; q = q * cos(a) + cross(ax, q) * sin(a) + ax * dot(ax, q) * (1.0 - cos(a)); vec2 r = normalize(z.xz + vec2(h1 - 0.5, h2 - 0.5) * 6.0 + 1e-3) * (length(z.xz) + 2.0 + 5.0 * h2); vec3 s = vec3(r.x, -0.8, r.y); p = mix(s, z, e) + q * smoothstep(0.0, 0.12, k) + vec3(0.0, sin(k * 3.14159) * (1.2 + 2.2 * h1), 0.0); vU.z = 1.0; } }
  return p;
}
`;

/** Was ein Bildpunkt eines Bauwerks ist: Farbe, Verdeckung, Rauheit, Metall, Neigung, eigenes Leuchten */
const WERK = /* glsl */ `
uniform float uMoos, uGlut, uMass; uniform mat3 uInv; uniform vec3 uMitt[16]; uniform float uWeit[16];
float wh(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float wn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(wh(i), wh(i + vec3(1, 0, 0)), f.x), mix(wh(i + vec3(0, 1, 0)), wh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(wh(i + vec3(0, 0, 1)), wh(i + vec3(1, 0, 1)), f.x), mix(wh(i + vec3(0, 1, 1)), wh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void werk(vec3 w, vec3 N, vec3 V, vec3 T, float dist, float uhr, out vec3 al, out float ao, out float ra, out float me, out vec3 n, out vec3 em) {
  float L = floor(vS.x + 0.5), g = vS.y; T = normalize(T - N * dot(T, N)); vec3 B = cross(N, T); al = vC; ao = 1.0; ra = 0.85; me = 0.0; n = N; em = vec3(0.0);
  vec3 wo = vP * uMass; vec2 K = vS.zw, u = vU.xy;
  // Kugeln, Röhren, Leiber haben keine Seiten: Die Oberfläche kommt aus der Richtung, in die der Punkt am ehesten zeigt
  if (g > 0.8 && g < 0.92) { K = vec2(0.5); vec3 a = abs(uInv * N), t1 = vec3(1.0, 0.0, 0.0), b1 = vec3(0.0, 1.0, 0.0); if (a.y > max(a.x, a.z)) { u = vP.xz; b1 = vec3(0.0, 0.0, 1.0); } else if (a.x > a.z) { u = vP.zy; t1 = vec3(0.0, 0.0, 1.0); } else u = vP.xy; T = t1 * uInv; T = normalize(T - N * dot(T, N)); B = b1 * uInv; B = normalize(B - N * dot(B, N)); }
  vec2 dx = dFdx(u), dy = dFdy(u); float px = max(length(dx), length(dy)), gross = wn(w * 0.31), mittel = wn(w * 1.9);
  if (L < 15.5 || (L > 22.5 && L < 23.5)) { // eingescannte Oberfläche
    float lg = L > 20.0 ? 12.0 : L, wt = uWeit[int(lg)] * (L > 11.5 && L < 12.5 && abs(uMass - 1.0) > 0.001 ? 0.34 / uMass : 1.0); vec2 t = u / wt; if (lg > 6.5 && lg < 9.5) t = t.yx; vec4 A = textureGrad(tFa, vec3(t, LN(lg)), dx / wt, dy / wt), F = textureGrad(tFo, vec3(t, LN(lg)), dx / wt, dy / wt); vec3 c = A.rgb * A.rgb; vec3 rel = c / max(uMitt[int(lg)], vec3(0.004)); float le = dot(rel, vec3(0.3333)); al = vC * mix(vec3(le), rel, 0.4); al *= 0.92 + 0.16 * gross; ao = mix(1.0, A.a, 0.9); ra = clamp(F.b, 0.25, 1.0); vec2 nei = F.xy * 2.0 - 1.0; if (lg > 6.5 && lg < 9.5) nei = nei.yx; float st = 1.25 * smoothstep(60.0, 8.0, dist);
    // Fuge und Kante: Wie weit ist es bis zum Rand dieses Steins?
    vec2 du = sqrt(vec2(dx.x * dx.x + dy.x * dy.x, dx.y * dx.y + dy.y * dy.y)), kx = vec2(dFdx(K.x), dFdy(K.x)), ky = vec2(dFdx(K.y), dFdy(K.y)), E = min(K, 1.0 - K) * du / max(vec2(length(kx), length(ky)), vec2(1e-5)); E += (F.a - 0.5) * 0.022 * step(L, 6.5); float ei = min(E.x, E.y), stein = step(L, 6.5) + step(10.5, L) * step(L, 11.5), nah = clamp(0.016 / px, 0.0, 1.0), wb = mix(0.02, 0.05, stein);
    float fuge = (1.0 - smoothstep(0.003, 0.012 + px * 0.6, ei)) * mix(0.35, 1.0, nah), kante = smoothstep(wb, 0.004, ei) * nah; vec2 sg = sign(K - 0.5), bv = smoothstep(vec2(wb), vec2(0.002), E) * sg * nah; if (L > 20.0) { fuge = 0.0; kante = 0.0; bv = vec2(0.0); }
    n = normalize(N + (T * nei.x - B * nei.y) * st + (T * bv.x + B * bv.y) * 0.75); al *= 1.0 + 0.28 * kante * (0.4 + F.a) * stein; al = mix(al, vC * vec3(0.34, 0.32, 0.3), fuge * 0.82 * mix(0.75, 1.0, stein)); ao *= 1.0 - 0.45 * fuge;
    // Wetter: dunkle Läufer, Schmutz am Fuß, Moos, wo Wasser stehen bleibt
    if (L < 11.5) { float lauf = wn(vec3(w.x * 1.3, w.y * 0.16, w.z * 1.3)); al *= mix(1.0, 0.66, smoothstep(0.52, 0.86, lauf) * (1.0 - abs(N.y)) * 0.8); al *= 0.8 + 0.32 * mittel; float mo = uMoos * smoothstep(0.5, 0.72, mittel * 0.55 + gross * 0.35 + 0.28 * max(N.y, 0.0) + 0.16 * fuge + 0.22 * exp(-max(w.y - uFuss, 0.0) * 0.55) - 0.06 + 0.12 * F.a); al = mix(al, vec3(0.045, 0.075, 0.018) * (0.5 + 1.2 * F.a), mo * 0.85); ra = mix(ra, 0.95, mo); }
    if (L > 20.0) { // Tuch mit Saum und Wappen
      vec2 q = (K - vec2(0.5, 0.42)) * vec2(1.6, 2.2); float saum = smoothstep(0.075, 0.055, min(min(K.x, 1.0 - K.x), min(K.y, 1.0 - K.y))), rr = length(q), st2 = smoothstep(0.03, 0.0, abs(rr - 0.52) - 0.05) + smoothstep(0.02, 0.0, max(abs(q.x) - 0.07, abs(q.y) - 0.34)) + smoothstep(0.02, 0.0, abs(rr - 0.2 - 0.09 * cos(atan(q.y, q.x) * 6.0)) - 0.05); vec3 gold = mix(vec3(0.82, 0.62, 0.26), vec3(0.9), step(0.6, dot(vC, vec3(0.3333)))); al = mix(vC, gold, clamp(saum * 0.9 + st2, 0.0, 1.0) * 0.85) * (0.55 + 0.5 * le) * (0.8 + 0.3 * gross); em = al * 0.04; ra = 0.92; n = normalize(N + (T * nei.x - B * nei.y) * 0.5); }
    if (L > 12.5) { me = 0.55 * smoothstep(0.7, 0.3, ra); }
  } else if (L < 20.5 && g > 0.4 && g < 0.7) { // Fensterglas in Bleiruten: am Tag dunkel und spiegelnd, abends warm
    float r1 = abs(fract((u.x + u.y) * 4.0) - 0.5), r2 = abs(fract((u.x - u.y) * 4.0) - 0.5), blei = smoothstep(0.44, 0.47, max(r1, r2)) * clamp(0.02 / px, 0.2, 1.0), sch = 0.75 + 0.5 * wh(vec3(floor((u.x + u.y) * 4.0 + 0.5), floor((u.x - u.y) * 4.0 + 0.5), 3.0)); em = vC * (0.07 + 1.5 * uGlut) * sch * (1.0 - 0.9 * blei) * (0.8 + 0.4 * mittel); al = mix(vec3(0.03, 0.045, 0.06) + vC * 0.05, vec3(0.03), blei); ra = 0.14 + 0.3 * blei; }
  else if (L < 20.5) { float fl = 0.86 + 0.14 * sin(uhr * 11.0 + w.x * 3.0) * sin(uhr * 7.3 + w.z * 5.0); em = vC * mix(0.35 + 0.65 * uGlut, 2.2, g) * mix(1.0, fl, g) * (0.75 + 0.5 * mittel); al = vC * 0.12; ra = 0.25; }
  else if (L < 21.5) { // Eis, Kristall, Glas, Obsidian: glatt, tief, mit Sprüngen darin
    float nv = max(dot(N, V), 0.0), ri = abs(wn(w * 1.6 + wn(w * 3.1)) - 0.5), ri2 = abs(wn(w * 4.3 + 7.0) - 0.5), sp = smoothstep(0.03, 0.0, ri) * 0.8 + smoothstep(0.02, 0.0, ri2) * 0.35, he = dot(vC, vec3(0.3333)); al = vC * (0.5 + 0.55 * wn(w * 0.8 + V * 0.35)); al = mix(al, vec3(0.85) * min(1.0, he * 2.2), sp * 0.5 * smoothstep(0.05, 0.3, he)); em = vC * (0.035 + 0.3 * pow(1.0 - nv, 3.0) + 0.12 * sp) * mix(0.55, 1.0, uGlut); ra = 0.07 + 0.22 * mittel * mittel; vec2 kx = vec2(dFdx(K.x), dFdy(K.x)), ky = vec2(dFdx(K.y), dFdy(K.y)), E = min(K, 1.0 - K) * sqrt(vec2(dx.x * dx.x + dy.x * dy.x, dx.y * dx.y + dy.y * dy.y)) / max(vec2(length(kx), length(ky)), vec2(1e-5)); float k = smoothstep(0.05, 0.0, min(E.x, E.y)) * clamp(0.03 / px, 0.0, 1.0); al = mix(al, min(vC * 1.6 + 0.12 * he, vec3(1.0)), k * 0.6); em += vC * k * 0.07; n = normalize(N + (T * sign(K.x - 0.5) * smoothstep(0.06, 0.0, E.x) + B * sign(K.y - 0.5) * smoothstep(0.06, 0.0, E.y)) * 0.5 * clamp(0.03 / px, 0.0, 1.0) + 0.09 * (vec3(wn(w * 2.3), wn(w * 2.3 + 9.0), wn(w * 2.3 + 17.0)) - 0.5)); }
  else if (L < 22.5) { al = vC * (0.8 + 0.3 * mittel); ra = 0.24 + 0.3 * wn(w * 5.0) * mittel; me = 1.0; vec2 kx = vec2(dFdx(K.x), dFdy(K.x)), ky = vec2(dFdx(K.y), dFdy(K.y)), E = min(K, 1.0 - K) * sqrt(vec2(dx.x * dx.x + dy.x * dy.x, dx.y * dx.y + dy.y * dy.y)) / max(vec2(length(kx), length(ky)), vec2(1e-5)); float k = smoothstep(0.03, 0.006, min(E.x, E.y)) * clamp(0.02 / px, 0.0, 1.0); al *= 1.0 - 0.55 * k; n = normalize(N + (T * sign(K.x - 0.5) + B * sign(K.y - 0.5)) * k * 0.4); }
  else if (L < 24.5) { // Laub: viele kleine Blätter, dazwischen Dunkel; gegen das Licht schimmert es durch
    float nah = smoothstep(34.0, 5.0, dist); vec3 q = w * 7.0 + 0.6 * vec3(wn(w * 3.0), wn(w * 3.0 + 5.0), wn(w * 3.0 + 9.0)), z = floor(q), r = fract(q) - 0.5; float h1 = wh(z), h2 = wh(z.zxy + 4.0), bl = length(r - 0.22 * vec3(h1 - 0.5, h2 - 0.5, 0.0)), blatt = smoothstep(0.62, 0.2, bl), tiefe = wn(w * 2.6);
    al = vC * mix(vec3(1.0), vec3(1.25, 1.12, 0.72), h1 * 0.6) * (0.5 + 0.75 * tiefe) * mix(0.95, 0.35 + 0.95 * blatt, nah); n = normalize(N + nah * 0.95 * vec3(h1 - 0.5, h2 - 0.35, wh(z.yzx) - 0.5) + 0.5 * vec3(tiefe - 0.5, 0.15, wn(w * 2.6 + 8.0) - 0.5)); ao = mix(1.0, 0.45 + 0.55 * blatt, nah * 0.8) * (0.75 + 0.25 * tiefe); ra = 0.72; em = al * vec3(0.9, 1.1, 0.4) * 0.045; }
  else if (L < 25.5) { al = vC * (0.86 + 0.25 * mittel); ra = 0.7; }
  else if (L < 26.5) { // Fell. Kurz (g 0,83): glatt, mit Glanz in Wuchsrichtung. Lang: Strähnen, die nach unten fallen; am Rand fängt es das Licht
    float nah = smoothstep(40.0, 4.0, dist), nv = max(dot(N, V), 0.0), r = pow(1.0 - nv, 2.5), kurz = step(g, 0.845); vec3 fl2 = vec3(wn(wo * 1.7), wn(wo * 1.7 + 5.0), wn(wo * 1.7 + 9.0)) - 0.5;
    vec3 q = wo * mix(vec3(74.0, 11.0, 74.0), vec3(150.0, 34.0, 150.0), kurz) + fl2 * mix(7.0, 5.0, kurz); float a = wn(q), b = wn(q * vec3(2.3, 1.7, 2.3) + 5.0), c = wn(wo * vec3(13.0, 3.4, 13.0) + fl2 * 5.0), st = a * 0.45 + b * 0.25 + c * 0.3;
    float hub = mix(0.62, 0.2, kurz) * nah; al = vC * (1.0 - hub * 0.55 + hub * 1.1 * st) * (0.86 + 0.24 * wn(wo * 1.3)) * (1.0 + 0.16 * clamp(-N.y, 0.0, 1.0)) * (1.0 + mix(0.75, 0.25, kurz) * r); ao = mix(1.0, 0.62 + 0.38 * smoothstep(0.2, 0.7, st), nah * (1.0 - 0.6 * kurz)); ra = mix(0.92, 0.5 + 0.22 * a, kurz); n = normalize(N + nah * mix(0.62, 0.2, kurz) * (vec3(a, b * 0.5 + 0.25, wn(q + 23.0)) - 0.5) + mix(0.3, 0.0, kurz) * nah * (vec3(c, 0.5, wn(wo * vec3(13.0, 3.4, 13.0) + 31.0)) - 0.5)); }
  else if (L < 27.5 || (L > 28.5 && L < 29.5)) { // Schuppen, und länger gezogen: Federn
    float fe = step(28.0, L), nah = smoothstep(60.0, 6.0, dist); vec2 s = u * uMass * mix(vec2(9.0, 7.0), vec2(7.0, 3.6), fe); s.y = -s.y; s.x += 0.5 * mod(floor(s.y), 2.0); vec2 f = fract(s) - vec2(0.5, 0.0); float h = wh(vec3(floor(s), 3.0)), r = length(vec2(f.x * 1.1, max(0.0, f.y - 0.35))), rand = smoothstep(0.36, 0.52, r) + smoothstep(0.12, 0.0, f.y) * 0.5; al = vC * (0.72 + 0.5 * h) * (0.75 + 0.4 * wn(wo * 1.6)); al = mix(al, al.brg, 0.1 * h * (1.0 - fe)); al *= 1.0 - 0.62 * rand * nah; if (fe > 0.5) al *= 1.0 - 0.3 * nah * smoothstep(0.05, 0.0, abs(f.x)) - 0.16 * nah * step(0.5, fract((abs(f.x) + f.y) * 7.0)); ao = 1.0 - 0.45 * rand * nah; ra = mix(0.36, 0.8, fe); n = normalize(N + nah * (T * f.x * 0.9 - B * (f.y - 0.5) * 0.7) * mix(1.0, 0.5, fe)); }
  else if (L < 28.5) { float p1 = wn(wo * 34.0), p2 = wn(wo * 3.2); al = vC * (0.84 + 0.18 * p2 + 0.1 * p1); al = mix(al, al * vec3(1.12, 0.88, 0.84), smoothstep(0.45, 0.8, p2) * 0.5); al *= 1.0 - 0.1 * smoothstep(0.62, 0.9, wn(wo * 120.0)) * smoothstep(5.0, 1.0, dist); em = vC * vec3(1.0, 0.3, 0.17) * (0.02 + 0.075 * pow(1.0 - max(dot(N, V), 0.0), 2.0)); ra = 0.52 + 0.2 * p1; n = normalize(N + 0.16 * smoothstep(24.0, 3.0, dist) * (vec3(p1, wn(wo * 34.0 + 9.0), wn(wo * 34.0 + 19.0)) - 0.5)); }
  else if (L < 30.5) { // Wasser, das fällt oder liegt
    float st = 1.0 - smoothstep(0.55, 0.9, abs(N.y)); vec3 q = mix(vec3(vP.x * 0.9 + uhr * 0.12, vP.y, vP.z * 0.9 - uhr * 0.09), vec3(vP.x * 2.2, vP.y * 0.42 + uhr * 1.7, vP.z * 2.2), st); float a = wn(q), b = wn(q * 2.7 + 3.0), sch = smoothstep(0.52, 0.86, a * 0.6 + b * 0.42) * mix(0.25, 1.0, st), r = pow(1.0 - max(dot(N, V), 0.0), 4.0); al = mix(vC * (0.7 + 0.5 * a), vec3(0.86, 0.93, 0.95), sch * 0.85); em = vC * 0.05 + vec3(0.5, 0.7, 0.8) * r * 0.05; ra = mix(0.08, 0.55, sch); n = normalize(N + 0.5 * mix(0.35, 0.8, st) * (vec3(a, 0.5, wn(q + 13.0)) - 0.5)); }
  else if (L > 34.5) { // Regenbogen: Die Farbe wandert über den Leib
    float t = vP.y * 0.5 * uMass + vP.z * 0.32 * uMass + uhr * 0.09 + 0.25 * mittel; vec3 h = 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); h = h * h * (3.0 - 2.0 * h); float r = pow(1.0 - max(dot(N, V), 0.0), 2.0); al = h * (0.35 + 0.65 * dot(vC, vec3(0.3333)) + 0.2); em = h * (0.06 + 0.3 * r); ra = 0.4; }
  else if (L > 33.5) { // Ein Stück Himmel: Nebel und Sterne, die im Inneren zu liegen scheinen
    vec3 q = vP * 1.3 * uMass + V * 0.35 + vec3(0.0, uhr * 0.02, 0.0); float a = wn(q * 1.4), b = wn(q * 3.1 + 5.0), nb = smoothstep(0.35, 0.95, a * 0.7 + b * 0.45); vec3 z = floor(q * 11.0), f = fract(q * 11.0) - 0.5; float s1 = wh(z + 3.0), st = smoothstep(0.16, 0.0, length(f + 0.5 * (vec3(wh(z), wh(z + 7.0), wh(z + 13.0)) - 0.5))) * step(0.72, s1) * (0.6 + 0.4 * sin(uhr * 2.0 + s1 * 60.0)), r = pow(1.0 - max(dot(N, V), 0.0), 3.0); al = vec3(0.008, 0.008, 0.02); em = mix(vec3(0.01, 0.012, 0.05), mix(vC, vec3(0.85, 0.25, 0.6), b), nb) * 0.55 + vec3(1.0, 0.95, 0.85) * st * 1.5 + vC * r * 0.8; ra = 0.25; }
  else if (L > 32.5) { // schlichtes Tuch: Gewebe, Falten, Nähte; gegen das Licht scheint es durch
    float nah = smoothstep(18.0, 2.0, dist); vec2 f = u * 90.0; al = vC * (0.8 + 0.3 * mittel) * (1.0 - 0.14 * nah * (0.5 + 0.5 * sin(f.x) * sin(f.y))); vec2 r = min(K, 1.0 - K); al *= 1.0 - 0.22 * smoothstep(0.035, 0.0, min(r.x, r.y)); em = vC * 0.05; ra = 0.9; n = normalize(N + 0.16 * (vec3(mittel, wn(w * 1.9 + 7.0), wn(w * 1.9 + 13.0)) - 0.5)); }
  else if (L > 31.5) { // Flughaut: dünn, geädert, das Licht schimmert hindurch
    float a = abs(wn(wo * vec3(2.6, 5.0, 2.6) + 0.8 * wn(wo * 1.3)) - 0.5), b = abs(wn(wo * 7.0 + 3.0) - 0.5), ad = smoothstep(0.05, 0.0, a) + 0.5 * smoothstep(0.045, 0.0, b); al = vC * (0.78 + 0.4 * wn(wo * 1.1)) * (1.0 - 0.45 * ad); em = vC * vec3(1.25, 0.8, 0.6) * (0.075 + 0.05 * (1.0 - ad)); ra = 0.55; n = normalize(N + 0.22 * (vec3(a, b, wn(wo * 5.0)) - 0.25)); }
  else { // Lava: dunkle Schollen auf Glut, die langsam wandert
    vec3 q = vP * 0.8 + vec3(0.0, uhr * 0.07, 0.0); q += 0.5 * vec3(wn(q * 1.7), wn(q * 1.7 + 4.0), wn(q * 1.7 + 8.0)); float a = abs(wn(q * 1.4) - 0.5), b = abs(wn(q * 3.6 + 2.0) - 0.5), gl = smoothstep(0.13, 0.0, a) + 0.45 * smoothstep(0.07, 0.0, b); al = vec3(0.022, 0.018, 0.017) * (0.6 + 0.9 * mittel); em = mix(vC * vec3(1.0, 0.45, 0.2) * 0.12, vC * vec3(2.6, 1.7, 1.0), clamp(gl, 0.0, 1.0)) * (0.8 + 0.2 * sin(uhr * 1.3 + vP.x)); ra = 0.8; }
  ao *= mix(0.36, 1.0, vAo); em += vec3(1.0, 0.62, 0.26) * vU.z * 0.55 * (0.5 + 0.5 * mittel) * vC;
}
`;

const eins = (w) => { const t = new THREE.DataArrayTexture(new Uint8Array([...w, ...w]), 1, 1, 2); t.needsUpdate = true; return t; };
let P = null, da = null;
async function bild(u) { const b = await fetch(u).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }); if (typeof createImageBitmap === 'function') { try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { /* über ein Bild */ } } return new Promise((ja, nein) => { const m = new Image(), q = URL.createObjectURL(b); m.onload = () => { URL.revokeObjectURL(q); ja(m); }; m.onerror = () => nein(new Error('Bild')); m.src = q; }); }
async function lade(renderer, stufe) {
  if (!(await loadFiles('unten'))) throw new Error('Vorrat fehlt'); const S = stufe === 'high' ? 512 : stufe === 'medium' ? 384 : 256, gl = renderer.getContext(), st = renderer.state, an = Math.min(4, renderer.capabilities.getMaxAnisotropy()), V = { farbe: makeArray(renderer, S, OBEN.length, false, an), form: makeArray(renderer, S, OBEN.length, false, Math.min(2, an)), mitt: OBEN.map(() => [0.2, 0.2, 0.2]) }, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), lies = (m) => { g.clearRect(0, 0, S, S); g.drawImage(m, 0, 0, S, S); m.close?.(); return g.getImageData(0, 0, S, S).data; };
  const setz = (t, i, d) => { st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture); const q = st.pixelStorei ? (a, b) => st.pixelStorei(a, b) : (a, b) => gl.pixelStorei(a, b); q(gl.UNPACK_FLIP_Y_WEBGL, false); q(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); q(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); q(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); st.unbindTexture(); };
  for (let i = 0; i < OBEN.length; i++) { const [a, b, d] = await Promise.all(['c', 'f', 'h'].map((k) => bild(fileUrl('unten', OBEN[i], k)))), x = lies(a), y = lies(b), z = lies(d), A = new Uint8Array(S * S * 4), B = new Uint8Array(S * S * 4), m = [0, 0, 0]; for (let k = 0; k < A.length; k += 4) { A[k] = x[k]; A[k + 1] = x[k + 1]; A[k + 2] = x[k + 2]; A[k + 3] = z[k + 1]; B[k] = y[k]; B[k + 1] = y[k + 1]; B[k + 2] = y[k + 2]; B[k + 3] = z[k]; if (!(k & 63)) for (let q = 0; q < 3; q++) m[q] += (x[k + q] / 255) ** 2; } V.mitt[i] = m.map((v) => (v * 16) / (S * S)); setz(V.farbe, i, A); setz(V.form, i, B); await nextFrame(); }
  for (const t of [V.farbe, V.form]) { st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); st.unbindTexture(); await nextFrame(); } return V;
}
/** Oberflächen für oben (einmal geladen, geteilt). Fehlen sie, bleibt alles einfarbig, aber gebaut */
export function steine(renderer, stufe = 'medium') { return (P ||= lade(renderer, stufe).catch((e) => { console.info('[genesis] Steine der Bauhütte:', String(e?.message || e)); return { farbe: eins([128, 128, 128, 230]), form: eins([128, 128, 200, 128]), mitt: OBEN.map(() => [0.25, 0.25, 0.25]) }; }).then((V) => (da = V))); }
export function steineWeg() { if (!da) { P = null; return; } da.farbe.dispose(); da.form.dispose(); da = null; P = null; }

const LNO = '#define LN(L) ((L) < 3.5 ? (L) : (L) < 9.5 ? (L) - 2.0 : (L) - 3.0)\n', v3 = (n) => Array.from({ length: n }, () => new THREE.Vector3()), v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
/** Eigene Werte eines Bauwerks. gem: was alle teilen */
const eigen = (gem, W) => ({ ...gem, uBau: { value: 0 }, uFl: { value: 0.02 }, uGl: { value: v4(6) }, uInv: { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(-(W.d || 0))) }, uMass: { value: W.g?.was === 'plan' ? feinheit(W.g) : 1 }, uFuss: { value: W.y || 0 } });
/** Mittlere Helligkeit je Lage in der Reihenfolge der sechzehn */
function mittel16(V, namen) { const o = v3(16); for (let i = 0; i < 16; i++) o[i].setScalar(0.2); const L = ['fels', 'fels2', 'wurzel', 'erde', 'quader', 'ziegel', 'putz', 'dielen', 'bretter', 'holz', 'fliesen', 'marmor', 'stoff', 'eisen', 'rost', 'tapete']; namen.forEach((n, i) => { const m = V.mitt[i]; if (m) o[L.indexOf(n)].set(...m); }); return o; }

/** Diagnose für die Prüfszene (pruefung/): grau, kenn oder streif. Gilt nur für Stoffe, die danach entstehen; im Spiel kostet es nichts */
let ANSICHT = '';
export function pruefAnsicht(a) { ANSICHT = { grau: 'PR_GRAU', kenn: 'PR_KENN', streif: 'PR_STREIF' }[a] || ''; }
const PRUEF = /* glsl */ `
#ifdef PR_GRAU
  diffuseColor.rgb = vec3(0.42) * mix(0.55, 1.0, vAo); tRough = 0.95; tMetal = 0.0; tNormalW = vec3(0.0); totalEmissiveRadiance = vec3(0.0);
#endif
#ifdef PR_KENN
  { float L = floor(vS.x + 0.5); diffuseColor.rgb = vec3(0.0); tMetal = 0.0; tNormalW = vec3(0.0); totalEmissiveRadiance = 0.12 + 0.75 * fract(vec3(0.17, 0.53, 0.91) + L * vec3(0.379, 0.617, 0.283)); }
#endif
#ifdef PR_STREIF
  { vec3 nN = normalize(bN + tNormalW), l = normalize(vec3(0.94, 0.16, 0.3)), h = normalize(l + bV); float d = max(0.0, dot(nN, l)), s = pow(max(0.0, dot(nN, h)), mix(160.0, 6.0, tRough)) * (1.0 - tRough) * 1.6; diffuseColor.rgb = vec3(0.0); tMetal = 0.0; totalEmissiveRadiance = vec3(0.02 + 0.62 * d * mix(0.4, 1.0, ao) + s); }
#endif
`;

/** Der Stoff für die Oberwelt: gleiches Licht, gleicher Dunst wie alles andere dort, nachts dazu die Fackeln des Bauwerks */
export function obenStoff(V) {
  const gem = { tFa: { value: V.farbe }, tFo: { value: V.form }, uMitt: { value: mittel16(V, OBEN) }, uWeit: { value: WEITE.slice() }, uMoos: { value: 0.5 }, uGlut: { value: 0 }, uUhrB: { value: 0 }, uLa: { value: v4(NLAMPEN) }, uLf: { value: v3(NLAMPEN) } };
  const mach = (U, side) => patchMaterial(base({ side, roughness: 0.85 }), { key: `gen-bau-${side === THREE.DoubleSide ? 2 : 1}${ANSICHT}`, uniforms: U, vertexPars: ATTR + 'uniform float uUhrB;\n', vertexBegin: 'vec3 nB = normalize(normal), transformed = bauOrt(position, nB, uUhrB);\nvT = mat3(modelMatrix) * vT; objectNormal = nB;\n#ifndef FLAT_SHADED\nvNormal = normalize(normalMatrix * nB);\n#endif\n', fragmentPars: `${ANSICHT ? `#define ${ANSICHT}\n` : ''}precision highp sampler2DArray;\n${LNO}uniform sampler2DArray tFa, tFo; uniform float uFuss, uUhrB; uniform vec4 uLa[${NLAMPEN}]; uniform vec3 uLf[${NLAMPEN}]; varying vec3 vC, vT, vU, vP; varying vec4 vS; varying float vAo;\n${WERK}`,
    fragmentColor: /* glsl */ `{ vec3 bN = normalize(vTerraN), bV = cameraPosition - vTerraWPos, al, n, em; float dist = length(bV), ao, ra, me; bV /= dist;${side === THREE.DoubleSide ? ' if (!gl_FrontFacing) bN = -bN;' : ''} werk(vTerraWPos, bN, bV, vT, dist, uUhrB, al, ao, ra, me, n, em);
  for (int i = 0; i < ${NLAMPEN}; i++) { vec4 q = uLa[i]; if (q.w <= 0.0) continue; vec3 l = q.xyz - vTerraWPos; float d = length(l); if (d < q.w) em += al * uLf[i] * max(0.0, dot(n, l / d) * 0.85 + 0.15) * pow(1.0 - d / q.w, 1.6) / (0.7 + d * d * 0.09); }
  diffuseColor.rgb = al * ao; tSkyVis = vAo; tRough = ra; tMetal = me; tNormalW = n - bN; totalEmissiveRadiance += em;${ANSICHT ? PRUEF : ''} }\n` });
  return { gem, bau(W) { const U = eigen(gem, W); return { U, stein: mach(U, THREE.FrontSide), tuch: mach(U, THREE.DoubleSide) }; } };
}

/** Der Stoff für die Tiefe: dieselben Steine im Licht der Unterwelt. L: gemeinsame Lichtwerte (unten/licht.js) */
export function untenStoff(L, stufe) {
  const gem = { ...L, uMitt: { value: v3(16) }, uWeit: { value: WEITE.slice() }, uMoos: { value: 0.35 }, uGlut: { value: 1 } }; [[0.1, 0.095, 0.085], [0.13, 0.11, 0.09], [0.09, 0.07, 0.05], [0.07, 0.05, 0.035], [0.12, 0.11, 0.1], [0.16, 0.08, 0.055], [0.3, 0.28, 0.25], [0.12, 0.075, 0.045], [0.1, 0.075, 0.055], [0.12, 0.07, 0.04], [0.3, 0.3, 0.28], [0.4, 0.38, 0.36], [0.12, 0.1, 0.1], [0.09, 0.085, 0.08], [0.14, 0.07, 0.04], [0.2, 0.17, 0.12]].forEach((m, i) => gem.uMitt.value[i].set(...m));
  const D = { SCHATTEN: stufe === 'high' ? 10 : 6, STRAHLEN: 6, NEBEL: '1.0' }, mach = (U, side) => new THREE.ShaderMaterial({ uniforms: U, side, defines: { ...D }, vertexShader: `${ATTR}uniform float uT; varying vec3 vW, vN; void main() { vec3 nB = normalize(normal), p = bauOrt(position, nB, uT); vT = mat3(modelMatrix) * vT; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * nB); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `${LICHT}\n#define LN(L) (L)\nuniform float uFuss; varying vec3 vC, vT, vU, vP, vW, vN; varying float vAo; varying vec4 vS;\n${WERK}\nvoid main() { vec3 G = normalize(vN), V = cameraPosition - vW, al, n, em; float dist = length(V), ao, ra, me; V /= dist; ${side === THREE.DoubleSide ? 'if (!gl_FrontFacing) G = -G; ' : ''}werk(vW, G, V, vT, dist, uT, al, ao, ra, me, n, em); al *= 0.72; gl_FragColor = vec4(beleuchte(al * ao, n, G, ra, mix(0.04, 0.6, me), ao, em, vW), 1.0); }` });
  return { gem, bau(W) { const U = eigen(gem, W); return { U, stein: mach(U, THREE.FrontSide), tuch: mach(U, THREE.DoubleSide) }; } };
}

// ───────────────────────────────────────────────────────────── Feuer, Wasser, Rauch ──

const V_FUNKE = /* glsl */ `attribute vec4 aA, aK; uniform float uT, uGr, uNacht, uBau, uLicht; varying vec4 vF; varying float vA;
void main() { vec3 p = position; float art = aA.x, h = aA.y, u, k = 1.0, g = 0.2; vec3 c = aK.rgb; float a = 1.0; vA = art;
  if (art < 0.5) { float gr = step(0.2, art); u = fract(uT * (0.9 + 0.5 * h) * mix(1.0, 0.7, gr) + h * 7.0); p += vec3(sin(uT * 6.0 + h * 40.0) * 0.05 * u, u * mix(0.52, 1.55, gr), cos(uT * 5.0 + h * 30.0) * 0.05 * u) + vec3(aA.z, 0.0, aA.w) * (1.0 - u) * mix(0.07, 0.34, gr); g = mix(0.3, 0.72, gr) * (1.0 - u * 0.75); a = (1.0 - u) * smoothstep(0.0, 0.1, u) * 1.25; c = mix(c, vec3(1.0, 0.24, 0.05) * (c.r > 0.9 ? 1.0 : 0.0) + c * (c.r > 0.9 ? 0.0 : 1.0), u); }
  else if (art < 1.5) { g = 2.6; a = (0.1 + 0.3 * uNacht) * (0.9 + 0.1 * sin(uT * 9.0 + h * 20.0)); }                                                       // Schein um die Flamme
  else if (art < 2.5) { u = fract(uT * 0.62 + h); vec2 r = vec2(aA.z, aA.w) * (0.6 + 0.9 * u); p += vec3(r.x * u * 1.5, u * 2.6 - u * u * 4.4, r.y * u * 1.5); g = 0.13; a = 0.5 * smoothstep(1.0, 0.8, u) * uLicht; }
  else if (art < 3.5) { u = fract(uT * 0.07 + h); p += vec3(u * 4.0 + sin(u * 9.0 + h * 9.0) * 0.4, u * 8.0, sin(u * 7.0 + h * 5.0) * 0.6); g = 0.7 + 2.8 * u; a = 0.16 * smoothstep(0.0, 0.1, u) * (1.0 - u) * uLicht; }
  else { u = fract(uT * 0.05 + h); float w = h * 40.0 + uT * 0.3; p += vec3(cos(w) * (1.0 + 5.0 * aA.z), (u - 0.2) * 4.5, sin(w) * (1.0 + 5.0 * aA.z)); g = 0.16; a = sin(u * 3.14159) * (0.4 + 0.6 * sin(uT * 2.0 + h * 50.0)); }
  a *= step(aK.w, uBau); vF = vec4(c, a); vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uGr * g / max(-v.z, 0.1), 1.0, 220.0); }`;
const F_FUNKE = 'precision highp float; varying vec4 vF; varying float vA; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard; float a = vA > 0.5 && vA < 1.5 ? pow(1.0 - r, 2.6) : 1.0 - r; a *= vF.a; gl_FragColor = vec4(vF.rgb * a * MAL, vA > 1.5 && vA < 3.5 ? a : 0.0); }';
/** Flammen, Springbrunnen, Rauch und Glühpunkte eines Bauwerks in einem Zug. lichter, punkte: aus dem Baukasten */
export function funken(lichter, punkte, mal = 1.6) {
  const p = [], a = [], k = [], R = (() => { let s = 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), dazu = (x, y, z, art, n, f, w = 0.94) => { for (let i = 0; i < n; i++) { p.push(x, y, z); a.push(art, R(), (R() - 0.5) * 2, (R() - 0.5) * 2); k.push(...f, w); } };
  for (const [x, y, z, f, , s, ab = 0.9] of lichter) if (s >= 1 && s < 2) { dazu(x, y - (s > 1.4 ? 0.3 : 0.06), z, s > 1.4 ? 0.25 : 0, s > 1.4 ? 30 : 9, f, ab); dazu(x, y + 0.12, z, 1, 1, f, ab); } for (const [art, x, y, z] of punkte) { if (art === 'wasser') dazu(x, y, z, 2, 130, [0.55, 0.75, 0.85]); if (art === 'rauch') dazu(x, y, z, 3, 16, [0.5, 0.5, 0.52]); if (art === 'glimmen') dazu(x, y, z, 4, 40, [0.6, 0.9, 1]); } if (!p.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 4)); const U = { uT: { value: 0 }, uGr: { value: 900 }, uNacht: { value: 0 }, uBau: { value: 0 }, uLicht: { value: 1 } }; const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: V_FUNKE, fragmentShader: F_FUNKE, defines: { MAL: mal.toFixed(2) }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.renderOrder = 5; return { m, U };
}
