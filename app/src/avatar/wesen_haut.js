// Haut der Wesen: die Shaderteile. Ein einziges Programm für alle Baupläne – was ein Wesen besonders macht, steht in Zahlen
// (Uniforms), nicht im Code. Deshalb kann die Gestalt zur Laufzeit wechseln, ohne dass etwas neu übersetzt werden muss.
//
// Die Eckenrechnung entspricht rahmen() in wesen_geruest.js: Die Knoten aller Ketten liegen in einer kleinen Tafel (tKn, zwei
// Zeilen: Ort und Dicke, Innenseite und Licht), jede Ecke liest dort ihre Stelle.

import { KNOTEN_MAX } from './wesen_geruest.js';

const LID = /* glsl */ `
uniform vec4 uAuge[6];
uniform vec4 uLid;        // Oberlid, Unterlid, Neigung, zugekniffen
// Wie weit liegt die Richtung d (in Achsen des Auges) außerhalb der Lidspalte? > 0: Lid, < 0: Augapfel
float wLid(vec3 d, float seite) {
  float h = asin(clamp(d.y, -1.0, 1.0)), x = atan(d.x, d.z), r = 1.0 - (x * x) / 1.72, k = max(r, 0.0);
  float unten = (-0.82 + uLid.y * 0.95) * sqrt(k), oben = uLid.x * sqrt(k) - uLid.z * x * seite * 0.55;
  oben = mix(oben, unten + 0.02, uLid.w); unten = mix(unten, unten + 0.12, uLid.w);
  return max(max(h - oben, unten - h), -r * 1.2);
}
`;

const RAUSCH = /* glsl */ `
uniform vec4 uMut;        // Erregung 0…1, Tarnung 0…1, Unebenheit, Leuchtkraft 0…2
uniform vec4 uTa;         // Farbe des Felsens, Größe der Figur im Bauplan (m)
float wR3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(0.0, 57.0, 113.0, 170.0) + dot(i, vec3(1.0, 57.0, 113.0))) * 43758.5453), g = fract(sin(vec4(1.0, 58.0, 114.0, 171.0) + dot(i, vec3(1.0, 57.0, 113.0))) * 43758.5453); vec4 a = mix(h, g, f.x); vec2 b = mix(a.xz, a.yw, f.y); return mix(b.x, b.y, f.z); }
// Papillen: feine Höcker, beim Tarnen wachsen sie zu Zacken wie Stein. Dieselbe Höhe bewegt die Ecken und beleuchtet die Haut.
float wPap(vec3 p) { float a = wR3(p * 5.2 / uTa.w * 3.0), b = wR3(p * 13.0 / uTa.w * 3.0 + 7.0); return uTa.w * uMut.z * (0.022 * (a - 0.5) + 0.011 * (b - 0.5)); }
// Natürliche Tarnung: Eine Welle steigt vom Boden her auf (h: Höhe am Körper 0…1, z: Eigensinn der Zelle), dahinter stehen Beulen und Zipfel
uniform vec4 uTn;         // Fortschritt der Welle 0…1, Schreckblässe, Unruhe des Umrisses, Uhr der Farbzellen
float wWelle(float h, float z) { return smoothstep(0.0, 0.3, uTn.x * 1.72 - h * 1.1 - z * 0.32); }
float wZack(vec3 p) { p *= 3.0 / uTa.w; float a = wR3(p * 2.7 + 5.0), b = wR3(p * 8.3 + 3.0), c = 1.0 - abs(2.0 * wR3(p * 17.0 + 9.0) - 1.0); return uTa.w * uTn.z * (0.06 * (a - 0.45) + 0.075 * b * b * b * smoothstep(0.35, 0.8, a + 0.3 * c) + 0.014 * c * c * b); }
`;

export const ECKE_PARS = /* glsl */ `
attribute vec4 aK, aM, aF;
uniform highp sampler2D tKn;
uniform vec4 uMu[5];
uniform vec4 uAo[6];     // wo die Augen sitzen: Stelle an der Kette, Winkel, Länge der Kette, Halbmesser (0: keins)
uniform vec3 uSunDir;
varying vec4 vF;
varying vec3 vU;
varying vec3 vTg;
varying vec4 vL;          // Licht, Offenheit (Verschattung), Dicke, Wölbung (Dellen negativ; beim Auge: Lid)
${LID}${RAUSCH}
vec3 kP, kN;
// 0 am Auge … 1 weit weg davon: Dort bleibt die Haut glatt, sonst wüchsen die Zipfel vor die Pupille
float wOhneAuge(float s, float w, float r) { float m = 1.0; for (int i = 0; i < 6; i++) { vec4 a = uAo[i]; if (a.w < 1e-4) continue; float e = w - a.y; e -= 6.28318 * floor(e / 6.28318 + 0.5); m = min(m, smoothstep(1.0, 2.2, length(vec2((s - a.x) * a.z, e * r)) / a.w)); } return m; }
void wKette(float o, float n, float q, out vec3 C, out vec3 T, out vec3 N, out vec2 d) {
  q = clamp(q, 0.0, n - 1.0); float i = min(floor(q), n - 2.0), f = q - i; int a = int(o + i + 0.5);
  vec4 p = texelFetch(tKn, ivec2(a, 0), 0), r = texelFetch(tKn, ivec2(a + 1, 0), 0), m = texelFetch(tKn, ivec2(a, 1), 0), k = texelFetch(tKn, ivec2(a + 1, 1), 0);
  vec3 A = i > 0.5 ? texelFetch(tKn, ivec2(a - 1, 0), 0).xyz : 2.0 * p.xyz - r.xyz, D = i < n - 2.5 ? texelFetch(tKn, ivec2(a + 2, 0), 0).xyz : 2.0 * r.xyz - p.xyz;
  vec3 m0 = 0.5 * (r.xyz - A), m1 = 0.5 * (D - p.xyz); float f2 = f * f, f3 = f2 * f;
  C = (2.0 * f3 - 3.0 * f2 + 1.0) * p.xyz + (f3 - 2.0 * f2 + f) * m0 + (3.0 * f2 - 2.0 * f3) * r.xyz + (f3 - f2) * m1;
  T = normalize((6.0 * f2 - 6.0 * f) * (p.xyz - r.xyz) + (3.0 * f2 - 4.0 * f + 1.0) * m0 + (3.0 * f2 - 2.0 * f) * m1);
  N = mix(m.xyz, k.xyz, f); N = normalize(N - T * dot(N, T)); d = mix(vec2(p.w, m.w), vec2(r.w, k.w), f);
}
void wEcke() {
  vec3 C, T, N; vec2 d; wKette(aK.x, aK.y, aK.z, C, T, N, d); vec3 B = cross(T, N); vF = aF; vL = vec4(d.y, 1.0, d.x, aK.w < 0.5 ? aM.y : 0.0); vTg = T; float cw = cos(aF.z);
  if (aK.w > 0.5 && aK.w < 1.5) {      // Haut zwischen zwei Ketten, in der Mitte gewölbt
    vec3 C2, T2, N2; vec2 d2; wKette(aM.x, aM.y, aM.z, C2, T2, N2, d2); float u = aM.w; vec3 D = C2 - C, M = normalize(mix(N, N2, u)); float l = length(D), w = position.x / max(4.0 * u * (1.0 - u), 1e-4);
    kP = C + D * u - M * l * position.x; vec3 q = D - M * (u > 0.001 && u < 0.999 ? (1.0 - 2.0 * u) * 4.0 * w * l : 0.0); kN = normalize(cross(q, mix(T, T2, u))); vL.x = mix(d.y, d2.y, u); vTg = mix(T, T2, u); vU = vec3(u * 1.3, aF.y * 1.9, aK.x * 0.37);
  } else {
    vec3 p = position, n = normal; if (aK.w < 0.5) p.xy *= d.x; vU = vec3(position.xy, aM.x + aK.x * 0.713);
    if (aK.w > 2.5) { vU = aM.xyz; float k = smoothstep(-0.05, 0.1, wLid(aM.xyz, aF.w)); vec2 m = p.xy - n.xy * aF.y; p.xy += m * (d.x - 1.0); p += n * (k * 0.085) * aF.y; p.xy -= m / max(length(m), 1e-4) * aF.y * (0.17 * uLid.w - 0.42 * uTn.x); vL.w = k; }   // zugekniffen sinkt das Auge in den Kopf, wie bei Kraken und Fröschen
    else if (aF.x < 1.5) p += n * (wPap(vU) + (uTn.x > 0.001 ? wWelle(clamp(C.y / uTa.w, 0.0, 1.0), 0.4) * wZack(vU) * (aF.x < 0.5 ? wOhneAuge(aF.y, aF.z, length(position.xy)) : 1.0) : 0.0));
    kP = C + N * p.x + B * p.y + T * p.z; kN = N * n.x + B * n.y + T * n.z;
  }
  // Was unten und zwischen den Gliedern liegt, sieht wenig Himmel
  if (aF.x < 2.5) { float enge = aF.x < 0.5 ? exp(-aF.y * 7.0) : exp(-aF.y * 5.0) * (0.45 + 0.55 * max(cw, 0.0)); if (aF.x > 1.5) enge = 0.75 * (1.0 - aF.y * 0.6); vL.y = 1.0 - 0.72 * max(clamp(enge, 0.0, 1.0) * uMu[4].y, smoothstep(0.25, -0.9, kN.y) * (0.45 + 0.45 * uMu[4].z)); }
}
`;

/** Häute sind dünn und haben zwei Seiten: Beim Nachsehen im Schatten rückt der Punkt immer zur Sonne hin, nie von ihr weg – sonst wirft die Haut Flecken auf sich selbst */
export const SCHATTEN_ECKE = [/\w+\( transformedNormal, viewMatrix \)/, (m) => `${m} * ((aF.x > 1.5 && aF.x < 2.5) || aF.x > 4.5 ? sign(dot(${m}, uSunDir) + 1e-5) : 1.0)`];

/** Eigenschaften, die der Farbteil setzt und der Lichtteil liest, dazu Muster aus Zellen */
export const FARB_PARS = /* glsl */ `
varying vec4 vF;
varying vec3 vU;
varying vec3 vTg;
varying vec4 vL;
${LID}${RAUSCH}
uniform vec3 uFa[8];      // vier Farben (Grund, zweiter Ton, Bauch, Licht) vorher und nachher
uniform vec4 uFx;         // Farbwechsel 0…1, Höhe der Wasseroberfläche (Welt), Gefühl (hell), Nacht der Figur
uniform vec4 uMu[5];      // verlauf, zellen, streifen, punkte · schuppen, fell, Zellen je Meter, durch · schiller, leucht, rau, Kopfhalbmesser · linien, sterne, Takt der Farbzellen, Zahl der Lichtfäden · Augenschein, Glieder eng beisammen, Nähe zum Boden, Zeichen von unten
uniform vec4 uAf[2];      // Iris: Farbe, Größe · Grund, Schlitz
uniform vec3 uWf;         // Farbe des Lichts, das durch den Körper läuft
uniform vec4 uAl;         // lange unter der Erde: wie sehr, Rippen, Nässe, Anteil des Halses am Kopf
uniform float uNeu;       // wie weit das Auge die Farbe naher Lampen ausgleicht
uniform float uNahe;      // 1 ganz da … 0 aufgelöst: Die Kamera ist zu nah
uniform vec4 uSt;         // Haut der Unterwelt: Anteil vorher, nachher (wechselt mit derselben Welle wie die Farben), Uhr des Pulses
uniform vec4 uAlU;        // … und was sie mitbringt: alt, Rippen, Nässe, Hals
uniform vec4 uTb;         // Tarnung: Boden unter dem Körper (y der Welt), 1 / Höhe des Körpers, Graustich des Bodens, Stärke des Reliefs
uniform vec3 uTg;         // … Ausgleich, weil Haut und Boden verschieden beleuchtet werden
uniform vec3 uTe;         // … und was fehlt, wo der Boden Licht bekommt, das die Haut nicht erreicht
uniform vec4 uTr;         // … nach welcher Seite dieses Licht zunimmt: Mitte (x, z), Gefälle je Meter (x, z)
uniform vec4 uKl[20];     // je Kleid vier: Farbe + Muster, zweite Farbe + Maß, Licht + Metall, Rauheit/Durchscheinen/Schillern/Leuchten
float wRau = 0.4, wMet = 0.0, wDuenn = 0.0, wAugapfel = 0.0, wHoch = 0.0, wTarn = 0.0, wNass = 0.0; float wHT = 0.0; vec3 wGlut = vec3(0.0), wEigen = vec3(0.0), wLicht = vec3(0.3), wSick = vec3(0.0); float wSonne = 1.0, wU = 0.0; vec4 wAl = vec4(0.0);
vec3 wNeutral(vec3 c) { return mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))), uNeu); }
vec3 wH3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// x: Abstand zur Mitte der nächsten Zelle, yzw: was diese Zelle ausmacht
vec4 wZelle(vec3 p) { vec3 i = floor(p - 0.5); vec4 b = vec4(9.0, 0.0, 0.0, 0.0); for (int k = 0; k < 8; k++) { vec3 g = i + vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1)), h = wH3(g + 17.0); float d = length(g + 0.5 + (h - 0.5) * 0.72 - p); if (d < b.x) b = vec4(d, h); } return b; }
float wStern(vec2 p, float t) { vec2 g = floor(p), f = fract(p) - 0.5; float h = terraHash(g + 3.7), k = fract(h * 37.3); f -= (vec2(k, fract(h * 91.1)) - 0.5) * 0.6; return step(0.5, h) * smoothstep(0.15 * h, 0.0, length(f)) * (0.55 + 0.45 * sin(t * (0.6 + k) + h * 40.0)); }
/*GRUND*/
`;

/** Worauf das Wesen steht, wenn es niemand genauer weiß: Fels in der Farbe uTa. Genaueres setzt umschau.js an dieser Stelle ein */
export const GRUND = /* glsl */ `
void wGrund(vec3 P, vec3 N, float h, out vec3 c, out float rauh, out vec3 ab, out float hoch) { vec3 q = vU * 3.0 / uTa.w; float a = wR3(q * 7.0), b = wR3(q * 24.0); c = uTa.rgb * (0.5 + 0.7 * a + 0.35 * b); rauh = 0.94; ab = vec3(0.0); hoch = 0.6 * a + 0.4 * b; }
`;

/** Haut, die lange kein Licht gesehen hat: blass bis bräunlich, matt, voller Poren und Falten, an Händen und Füßen schmutzig, stellenweise feucht. Rechnet in Metern */
const ALT = /* glsl */ `
    vec3 P = wS == 3.0 ? vU * s : vU; float A = wAl.x, px = length(fwidth(P)), rr = max(length(vU.xy), 0.012), kopfN = wS == 0.0 && z > 0.5 ? 1.0 : 0.0, n1 = wR3(P * 4.3 + 3.1), n2 = wR3(P * 11.7 + 17.0), n3 = wR3(P * 31.0 + 5.0), f1 = n1 * 0.5 + n2 * 0.32 + n3 * 0.18, mulde = wS == 3.0 ? 0.0 : clamp(-vL.w / (0.16 * wKr), 0.0, 1.0) * (wS == 0.0 ? 1.0 : 0.35), fein = smoothstep(0.0034, 0.0009, px), mittel = smoothstep(0.013, 0.003, px), grob = smoothstep(0.03, 0.008, px);
    // Flecken: ausgewaschenes Braun in großen Wolken, darin Stockflecken; blasse Höfe über den Knochen
    vec3 fahl = mix(wC, vec3(dot(wC, vec3(0.3, 0.55, 0.15))) * vec3(1.08, 1.0, 0.89), 0.4 * A); float stock = smoothstep(0.52, 0.68, n2 * 0.6 + n3 * 0.4) * smoothstep(0.34, 0.62, n1), sprenkel = smoothstep(0.62, 0.74, wR3(P * 58.0 + 21.0)) * smoothstep(0.3, 0.6, n2); fahl *= mix(vec3(1.0), vec3(0.66, 0.53, 0.43), 0.85 * A * smoothstep(0.42, 0.66, f1)); fahl *= mix(vec3(1.0), vec3(0.4, 0.31, 0.26), 0.7 * A * stock); fahl *= mix(vec3(1.0), vec3(0.56, 0.45, 0.38), 0.5 * A * sprenkel * mittel); fahl *= 1.0 + 0.36 * A * smoothstep(0.44, 0.28, f1);
    // Äderchen unter dünner Haut, violett und kaum zu sehen
    float duenn = clamp(0.25 + 0.95 * smoothstep(0.42, 0.72, wR3(P * 5.3 + 60.0)) + (wS == 5.0 || wS == 2.0 ? 0.6 : 0.0), 0.0, 1.0), ad = abs(2.0 * wR3(P * vec3(12.0, 12.0, 7.0) + 0.9 * n2) - 1.0); ad = smoothstep(0.09, 0.015, ad) * smoothstep(0.35, 0.6, n1) * grob; fahl = mix(fahl, fahl * vec3(0.62, 0.52, 0.62), 0.6 * A * ad * duenn); wDuenn = mix(wDuenn, 0.1 + 0.6 * duenn, A);
    // Falten: Ringe quer zum Glied, am dichtesten an den Gelenken und am Hals; längs darunter Sehnen
    float hals = kopfN * smoothstep(wAl.w * 1.25, wAl.w * 0.7, s), gel = wS == 1.0 ? max(max(exp(-pow((s - 0.5) / 0.075, 2.0)), exp(-pow((s - 0.9) / 0.05, 2.0))), exp(-pow(s / 0.06, 2.0))) : hals, fk = kopfN * (1.0 - hals) > 0.5 ? 0.12 : 0.24 + 0.95 * gel, q1 = wR3(vec3(P.xy * 9.0, P.z * 44.0 + 0.7 * n2)), q2 = wR3(vec3(P.xy * 24.0, P.z * 128.0 + 0.8 * n3 + 9.0)), tal = smoothstep(0.55, 0.22, q1) * grob;
    wHoch += A * fk * ((q1 - 0.5) * min(0.14 * rr, 0.0085) * mittel + (q2 - 0.5) * min(0.03 * rr, 0.0022) * fein); fahl *= 1.0 - A * fk * (0.36 * tal + 0.2 * smoothstep(0.5, 0.2, q2) * mittel);
    float sehne = pow(0.5 + 0.5 * cos(w * (wS == 1.0 ? 4.0 : 6.0) + 1.8 * n1), 4.0) * max(hals, wS == 1.0 ? 0.75 * smoothstep(0.08, 0.2, s) * smoothstep(1.0, 0.8, s) : 0.0); wHoch += A * sehne * min(0.12 * rr, 0.011) * grob; fahl *= 1.0 + A * (0.24 * sehne - 0.12 * max(hals, step(wS, 1.5) * step(0.5, wS)));
    // Poren und die feine Felderung der Haut
    vec4 po = wZelle(P * 200.0), fe = wZelle(P * 88.0 + 4.0); float pore = smoothstep(0.4, 0.14, po.x) * step(0.25, po.y), feld = smoothstep(0.26, 0.6, fe.x); wHoch -= A * (0.0003 * pore * fein + 0.00055 * feld * fein * (0.5 + n2)); fahl *= 1.0 - A * (0.3 * pore * fein + 0.15 * feld * mittel);
    // Rippen unter der Haut, vom Rückgrat schräg nach vorn hinab; dazwischen eingefallen. Am Rücken die Dornen der Wirbel
    if (wAl.y > 0.01 && wS == 0.0 && kopfN < 0.5) { float aw = abs(w), r = fract((P.z + 0.055 * cos(w) + 0.012 * n1) / 0.066) - 0.5, zone = smoothstep(0.4, 0.54, s) * smoothstep(0.97, 0.84, s) * smoothstep(0.1, 0.5, aw) * smoothstep(3.08, 2.7, aw) * (0.7 + 0.6 * n1), grat = exp(-r * r * 22.0), wirbel = smoothstep(2.72, 3.02, aw) * smoothstep(0.02, 0.1, s) * smoothstep(1.0, 0.94, s), dorn = pow(0.5 + 0.5 * cos(P.z * 120.0), 3.0); wHoch += wAl.y * grob * (0.015 * zone * grat + wirbel * (0.004 + 0.012 * dorn)); fahl *= 1.0 - wAl.y * min(0.7, 0.56 * zone * (1.0 - grat) + 0.4 * wirbel * (1.0 - dorn)); fahl = mix(fahl, fahl * vec3(1.2, 1.15, 1.06), wAl.y * (zone * grat + wirbel * dorn) * 0.7); wDuenn = mix(wDuenn, 0.75, wAl.y * min(1.0, zone * (1.0 - grat))); }
    fahl *= mix(vec3(1.0), vec3(0.3, 0.22, 0.2), 0.85 * mulde * A);
    // Schmutz sitzt an Händen und Füßen und in den Falten
    float dreck = wS == 1.0 ? smoothstep(0.5, 0.98, s + 0.5 * (n2 - 0.5)) : 0.0; dreck = clamp(dreck + 0.35 * tal * gel, 0.0, 1.0); fahl = mix(fahl, vec3(0.085, 0.06, 0.042) * (0.5 + n3), 0.74 * A * dreck);
    float nass = wAl.z * smoothstep(0.52, 0.7, wR3(P * vec3(3.6, 3.6, 2.1) + 40.0) + 0.3 * mulde + 0.12 * tal * gel - 0.2 * dreck); fahl *= 1.0 - 0.3 * nass; wRau = mix(wRau, mix(0.68 + 0.24 * n2, 0.24 + 0.16 * n3 + 0.2 * (1.0 - mittel), nass), A); wC = mix(wC, fahl, A);`;

/** Farbteil: läuft vor der Beleuchtung */
export const FARBE = /* glsl */ `
if (uNahe < 0.995 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uDither.x * 0.61803399) > uNahe) discard;      // gewürfelt; das Gedächtnis des Bildes macht daraus einen Hauch
float wS = floor(vF.x + 0.5), s = vF.y, w = vF.z, z = vF.w, wT = uTime, wKr = uMu[2].w, zelle = 0.5; vec3 wC = vec3(0.5);
if (wS < 7.5) {
  vec3 wP = vU * uMu[1].z * (wS == 3.0 ? s : 1.0); vec4 Z = wZelle(wP);
  #ifdef STANDARD
    vec4 Y = wZelle(wP * 2.6 + 11.0);
  #else
    vec4 Y = vec4(0.6, 0.3, 0.3, 0.3);
  #endif
  // Farbwechsel und Tarnung wandern wie bei einer Krake von den Armspitzen zum Kopf, Zelle für Zelle
  float lam = wS == 1.0 || wS == 2.0 ? 0.32 + 0.68 * s : wS == 3.0 ? 0.2 : 0.3 * (1.0 - s), fx = smoothstep(0.0, 0.3, uFx.x * 1.55 - (1.0 - lam) + (Z.y - 0.5) * 0.35), pulsU = 0.5 + 0.5 * sin(uSt.z * 6.2832 - lam * 6.0); wU = mix(uSt.x, uSt.y, fx); wAl = mix(uAl, uAlU, wU); zelle = Z.y;
  vec3 g = mix(uFa[0], uFa[4], fx), v = mix(uFa[1], uFa[5], fx), b = mix(uFa[2], uFa[6], fx), li = mix(uFa[3], uFa[7], fx); wLicht = li; if (wU > 0.002) { li = mix(li, mix(vec3(0.2, 0.44, 0.26), vec3(0.34, 0.07, 0.06), smoothstep(0.76, 1.0, pulsU)), wU * 0.94); wLicht = mix(wLicht, vec3(0.13, 0.19, 0.16), wU); }
  float tief = 0.0, k = 0.0, puls = 0.5 + 0.5 * sin(uMu[3].z * 6.2832 - lam * 8.0 + Z.w * 2.4), wolke = wR3(vec3(vU.xy, vU.z * 0.8) * 2.3 / uTa.w * 3.0 + vec3(0.0, 0.0, wT * 0.06)) - 0.5, ton = mod(z, 2.0), feinP = wPap(vU);
  wRau = uMu[2].z; wDuenn = uMu[1].w * 0.3;
  if (wS == 3.0) {
    vec3 d = normalize(vU); float l = wLid(d, z);
    if (l > 0.0) { // Lid: dieselbe Haut, weich gerundet, mit einer Falte darüber
      wC = mix(mix(g, v, 0.16 + 0.2 * smoothstep(0.3, 1.1, l) + 0.4 * wolke), b, 0.3 * smoothstep(1.0, 0.1, l)) * 0.96; wC = mix(wC, wC * wC * 1.35 + v * 0.05, smoothstep(0.34, 0.2, Z.x) * uMu[0].y * 0.5); wC = mix(wC, b, 0.2 * smoothstep(0.12, 0.03, l)) * (0.2 + 0.8 * smoothstep(0.0, 0.045 + 0.05 * uLid.w, l)) * (1.0 - 0.32 * smoothstep(0.07, 0.0, abs(l - 0.3 - 0.05 * d.x * d.x)) * step(0.0, d.y)); wRau = uMu[2].z; tief = 1.0; }
    else {
      vec4 G = uAuge[int(w + 0.5)]; vec3 gz = normalize(G.xyz), gx = normalize(cross(vec3(0.0, 1.0, 0.0), gz)), gy = cross(gz, gx); vec2 q = vec2(dot(d, gx), dot(d, gy)); float r = dot(d, gz) < 0.0 ? 2.0 : length(q), R = sin(uAf[0].w), sl = uAf[1].w;
      vec2 pq = abs(q) / (G.w * vec2(mix(1.0, 1.45, sl), mix(1.0, 0.46, sl))); float pd = pow(pow(pq.x, 2.5) + pow(pq.y, 2.5), 0.4), pu = smoothstep(1.12, 0.84, pd) * step(r, 1.5), ir = smoothstep(R + 0.05, R - 0.05, r), a = atan(q.y, q.x), fa = terraNoise(vec2(a * 6.0 + 20.0, r * 4.0)) * 0.6 + terraNoise(vec2(a * 17.0 + 60.0, r * 8.0)) * 0.4;
      float un = 0.5 - 0.5 * clamp(q.y / R, -1.0, 1.0), rr = clamp(r / R, 0.0, 1.0); vec3 fb = uAf[0].rgb, iris = mix(fb * mix(0.04, 0.85, un * un * un), uAf[1].rgb, smoothstep(0.35, 0.98, rr)) * (0.45 + 1.1 * fa); float weiss = smoothstep(0.1, 0.3, uAf[1].g); iris = mix(iris, fb * (0.35 + 1.1 * fa) * (1.0 - 0.75 * smoothstep(0.62, 1.0, rr)), weiss); iris += fb * vec3(1.0, 0.95, 0.8) * 0.5 * un * un * exp(-abs(pd - 1.3) * 4.0); iris += (li * 0.4 + fb) * 0.09 * smoothstep(0.1, 0.02, abs(rr - 0.92)) * (0.35 + 0.65 * un);
      iris = mix(iris, vec3(0.38, 0.44, 0.42) * (0.3 + 0.9 * fa) * (1.0 - 0.55 * smoothstep(0.7, 1.0, rr)), 0.62 * wU); float st = uMu[3].y > 0.01 ? (wStern(q * 13.0 / R + gz.xy * 1.5, wT) + 0.7 * wStern(q * 23.0 / R + 5.0 + gz.xy * 2.4, wT * 1.3)) * uMu[3].y * (1.0 - pu * 0.75) * smoothstep(1.02, 0.8, rr) : 0.0;
      wC = mix(uAf[1].rgb * (1.0 - weiss * (0.3 * smoothstep(0.5, 1.5, r) + 0.35 * smoothstep(0.86, 0.97, 1.0 - abs(2.0 * terraNoise(q * 9.0 + 30.0) - 1.0)) * smoothstep(R, 1.0, r))), iris, ir) * (1.0 - pu * 0.96); wC = mix(wC, vec3(0.16, 0.19, 0.2) * (0.6 + 0.5 * fa), 0.55 * wU * pu); wC = mix(wC, vec3(0.3, 0.32, 0.32), 0.25 * wU * ir * smoothstep(0.35, 0.75, terraNoise(q * 5.0 + 3.0))); wC *= 0.3 + 0.7 * smoothstep(0.02, -0.3, l); wRau = 0.04; wAugapfel = 1.0; wDuenn = 0.0; wGlut += iris * ir * (1.0 - pu) * (0.1 + 0.5 * uFx.w) + mix(li, vec3(0.85, 0.95, 1.0), 0.6) * st * (0.75 + 0.5 * uFx.w); wGlut += (uAf[0].rgb * 0.7 + 0.25) * uMu[4].x * ((1.0 - pu) * smoothstep(0.9, 0.2, rr) * 0.35 + pu * 0.8) * (0.25 + 0.75 * uFx.w); wGlut += vec3(0.62, 0.86, 0.7) * wU * smoothstep(0.95, 0.1, length(q - vec2(0.05, -0.04)) / max(G.w * 1.25, 0.05)) * 0.34 * (0.45 + 0.55 * uFx.w); wNass = smoothstep(-0.06, -0.02, l) * smoothstep(0.0, -0.015, l) * smoothstep(0.1, -0.5, d.y);
    }
  } else if (wS == 4.0) { wC = mix(vec3(0.62, 0.55, 0.45), v, 0.4) * (0.35 + 0.75 * s) * (0.86 + 0.14 * sin(s * 70.0)); wRau = 0.34; wDuenn = 0.1; }
  else if (wS == 6.0) { wC = li * 0.8; wGlut += li * (0.5 + 1.1 * uFx.w) * (0.8 + 0.2 * sin(wT * 1.6 + vU.z * 9.0)); wRau = 0.2; wDuenn = 1.0; }
  else if (wS == 7.0) { wC = mix(mix(g, v, 0.35), vec3(0.03, 0.01, 0.03), z > 0.5 ? smoothstep(0.62, 0.7, s) : 0.85); }
  else {
    // Grundverlauf: am Gesicht der Grundton, zum Rücken, zum Scheitel und zu den Spitzen der zweite; darin ziehen Wolken
    float hinten = 0.5 - 0.5 * cos(w), innen = smoothstep(0.1, 0.72, cos(w)); vec3 hell = b;
    if (wS == 0.0) { k = uMu[0].x * clamp(0.95 * pow(s, 1.5) + 0.42 * hinten * smoothstep(0.05, 0.5, s) + 0.42 * smoothstep(0.24, 0.0, s) + wolke * 0.9, 0.0, 1.0); tief = 0.34 * smoothstep(0.3, 1.0, cos(w)) * (1.0 - smoothstep(0.15, 0.62, s)); }
    else if (wS == 1.0) { k = mix(ton * 0.72, 1.0, 0.85 * smoothstep(0.04, 0.9, s)) * (0.3 + 0.7 * uMu[0].x) + wolke * 0.7; tief = innen * (z > 3.5 ? 0.3 : 1.0); wDuenn = uMu[1].w * (0.25 + 0.6 * s); }
    else { k = clamp((ton * 0.75 + 0.35 * s) * (0.4 + 0.6 * uMu[0].x) + wolke * 0.7, 0.0, 1.0); wDuenn = 0.35 + 0.65 * uMu[1].w; innen = 0.0; }
    wC = mix(mix(g, v, clamp(k, 0.0, 1.0)), hell, tief) * (1.0 + 0.5 * wolke);
    // Farbzellen: große dunkle in Schwärmen, dazwischen feine helle. Sie atmen, und mit Tempo oder Aufregung laufen Wellen durch
    float schwarm = smoothstep(-0.12, 0.22, wR3(vU * 4.2 / uTa.w * 3.0 + 31.0) - 0.5 + 0.25 * k + 0.3 * uMut.x), zr = mix(0.13, 0.52, puls * (0.45 + 0.4 * uMut.x) + 0.35 * schwarm) * (0.5 + 0.8 * Z.z * Z.z), zk = smoothstep(zr + 0.1, zr - 0.1, Z.x) * uMu[0].y * mix(0.22, 1.0, schwarm); vec3 satt = wC * wC * 1.25 + v * 0.06;
    wC = mix(wC, satt, zk * mix(0.8, 0.22, tief)); float yk = smoothstep(0.34 * Y.z + 0.05, 0.34 * Y.z - 0.05, Y.x) * uMu[0].y; wC = mix(wC, Y.w > 0.6 ? mix(wC * 1.5, li, 0.22) + 0.02 : wC * wC * 1.4, yk * mix(0.5, 0.18, tief) * (0.35 + 0.65 * schwarm));
    // Falten am Hals und an den Armansätzen, Papillen überall
    float falte = smoothstep(0.55, 1.0, sin(vU.z * 88.0 / uTa.w + 5.0 * wR3(vU * 9.0 / uTa.w) + 2.0 * sin(w * 2.0))) * (wS == 0.0 ? smoothstep(0.26, 0.05, s) : wS == 1.0 ? smoothstep(0.3, 0.06, s) : 0.0); wHoch += feinP - 0.0011 * uTa.w * falte; wC *= 1.0 - 0.2 * falte; wC *= 1.0 + clamp(feinP * 26.0 / uTa.w, -0.25, 0.25);
    if (uMu[0].z > 0.02) { float st = sin(s * 34.0 / max(wKr * 1.6, 0.2) + 1.4 * sin(w * 2.0) + 2.2 * wolke); wC *= 1.0 - 0.66 * uMu[0].z * smoothstep(0.05, 0.5, st) * (1.0 - 0.6 * tief); }
    if (uMu[1].x > 0.02) { // Schuppen: Bogenlänge von der Bauchlinie aus gemessen, am Rücken treffen sich beide Seiten zum Grat; jede liegt mit rundem Rand über der nächsten, am Rumpf zum Schwanz hin, an den Gliedern zur Spitze
      vec2 q = vec2(abs(w) * length(vU.xy), wS == 0.0 ? -vU.z : vU.z) * uMu[1].z * vec2(1.05, 1.5); float ry = floor(q.y), yr = q.y - ry, vz = 0.5 * mod(ry, 2.0), xr = fract(q.x + vz) - 0.5, d1 = length(vec2(xr, yr * 0.6)), oben = smoothstep(0.52, 0.49, d1), nah = smoothstep(0.5, 0.12, fwidth(q.y)) * uMu[1].x, ko = terraHash(vec2(floor(q.x + vz), ry) + 3.1), ku = terraHash(vec2(floor(q.x + 0.5 - vz), ry + 1.0) + 3.1);
      float hoch = mix(0.35 * smoothstep(0.5, 0.75, d1), 0.55 + 0.45 * smoothstep(0.0, 0.4, d1), oben), rand = oben * smoothstep(0.4, 0.49, d1), spalt = (1.0 - oben) * smoothstep(0.66, 0.5, d1); wC *= 1.0 + nah * (0.3 * (mix(ku, ko, oben) - 0.5) - 0.42 * spalt - 0.16 * oben * smoothstep(0.35, 0.0, yr)); wC = mix(wC, wC * 1.25 + mix(li, vec3(1.0), 0.5) * 0.05, rand * nah * 0.7); wRau = mix(wRau, 0.24, 0.6 * uMu[1].x); wHoch += 0.16 / uMu[1].z * nah * hoch * smoothstep(0.2, 0.05, fwidth(q.y)); }
    if (wS == 1.0 && z >= 1.5 && z < 3.5 && s < 0.985) {      // Saugnäpfe: zwei Reihen, zur Spitze hin immer kleiner
      float n = 27.0 * log(1.0 / (1.0 - 0.945 * s)), row = w < 0.0 ? 0.5 : 0.0, y = fract(n + row) - 0.5, x = (abs(w) - 0.44) * 1.62, d = length(vec2(x, y)) / 0.44, an = smoothstep(0.02, 0.07, s) * smoothstep(1.25, 1.0, abs(w));
      float nah = smoothstep(1.06, 0.96, d) * an; vec3 rim = mix(b, vec3(1.0), 0.22), napf = mix(b * vec3(0.72, 0.42, 0.5), v, 0.35) * 0.55; wC = mix(wC, mix(napf, rim, smoothstep(0.36, 0.62, d)), nah); wC *= 1.0 - 0.35 * smoothstep(0.9, 1.08, d) * smoothstep(1.5, 1.08, d) * an * innen;
      float rs = 0.052 * wKr * (1.0 - s); wHoch += rs * an * (smoothstep(1.05, 0.72, d) - 0.9 * smoothstep(0.66, 0.3, d)); wGlut += li * 0.22 * nah * smoothstep(0.4, 0.0, d) * (0.15 + uFx.w) * uMu[2].y;
    }
    if (wS == 2.0) {        // Schirmhaut und Schwingen: verästelte Adern, ein leuchtender Saum
      float u = z > 3.0 ? s : w, len = z > 3.0 ? w * 13.0 : u * 6.0, qu = z > 3.0 ? u * 5.0 : s * 4.0; float a1 = 1.0 - abs(2.0 * terraNoise(vec2(len * 1.1 + 0.6 * sin(qu * 1.7), qu * 0.7)) - 1.0), a2 = 1.0 - abs(2.0 * terraNoise(vec2(len * 3.1 + 7.0, qu * 2.6)) - 1.0), ad = abs(fract(len + 0.22 * sin(qu * 2.2 + u * 5.0)) - 0.5), strahl = smoothstep(0.06, 0.015, ad) * (z > 3.0 ? 0.9 : 0.55 * smoothstep(0.1, 0.4, s)); float ader = max(strahl, max(smoothstep(0.86, 0.97, a1), 0.6 * smoothstep(0.86, 0.98, a2)) * (z > 3.0 ? 0.35 : 0.9));
      wC = mix(wC, v * 0.35 + g * 0.08, 0.55 * ader); wHoch += 0.007 * wKr * ader; wDuenn *= 1.0 - 0.45 * ader; wC = mix(wC, hell * 0.8 + wC * 0.3, 0.2 * smoothstep(0.55, 1.0, s)); wGlut += li * uMu[2].y * (smoothstep(0.93, 1.0, s) * (0.12 + 0.75 * uFx.w) + ader * 0.1 * uFx.w); }
    if (wS == 5.0) { float ra = smoothstep(0.8, 0.98, abs(sin(w * 7.0 + 0.4 * wolke))) * smoothstep(0.02, 0.2, s); wC = mix(wC, v * 0.4, 0.45 * ra); wHoch += 0.006 * wKr * ra; wDuenn = 0.4 + 0.6 * uMu[1].w; wC = mix(wC, hell, 0.25 * innen * (1.0 - s)); wGlut += li * uMu[2].y * (smoothstep(0.84, 1.0, s) * (0.1 + 0.6 * uFx.w) + ra * smoothstep(0.35, 1.0, s) * (0.03 + 0.2 * uFx.w)); }
    // Rückenzeichnung: ineinander liegende Blätter aus Licht, aufgefädelt aus Perlen; auf den Armen eine Linie bis in die Spitze
    float rad = length(vU.xy), quer = (3.14159 - abs(w)) * rad;
    if (uMu[3].x > 0.02 && wS < 1.5) { float ln = 0.0, pe = 0.0, lauf = 0.6 + 0.4 * sin(wT * 1.3 - s * 9.0);
      if (wS == 0.0) { float nn = uMu[3].w, wa = w + 0.16 * sin(s * 5.5) * sign(w) * smoothstep(0.2, 0.6, s), ab = abs(fract(wa * nn / 6.28318) - 0.5) * 6.28318 / nn * rad, y = fract(s * 24.0 + 0.5 * mod(floor(wa * nn / 6.28318), 2.0)) - 0.5, an = smoothstep(0.0, 0.05, s) * smoothstep(0.985, 0.88, s) * mix(1.0, smoothstep(0.1, 0.5, hinten), smoothstep(0.5, 0.36, s));
        ln = smoothstep(0.02, 0.004, ab / wKr) * 0.75 * an; pe = smoothstep(0.036, 0.02, length(vec2(ab, y * uTa.w * 0.03)) / wKr) * an;
        // Herzlicht: ein Organ unter der Haut, das ruhig schlägt, darin eine Spirale wie eine eingerollte Armspitze
        vec2 hp = vec2(quer * sign(w), (s - 0.53) * uTa.w * 0.74) / wKr; float hr = length(hp), hv = abs(fract(atan(hp.y, hp.x) / 6.28318 + 0.62 * log(max(hr, 0.004))) - 0.5), innenH = smoothstep(0.34, 0.24, hr), spir = smoothstep(0.1, 0.035, hv) * smoothstep(0.31, 0.2, hr) * smoothstep(0.012, 0.03, hr), schlagH = 0.6 + 0.4 * pow(0.5 + 0.5 * sin(wT * 2.1), 5.0); pe *= 1.0 - innenH; ln = max(ln * (1.0 - innenH), spir * 0.85); wGlut += li * uMu[3].x * exp(-hr * hr * 22.0) * (0.1 + 0.6 * uFx.w) * schlagH * (0.5 + uMu[2].y); }
      else { ln = smoothstep(0.16, 0.05, quer / max(rad, 1e-3)) * 0.45 * smoothstep(0.04, 0.12, s) * smoothstep(0.99, 0.93, s); }
      wC = mix(wC, mix(li, b, 0.3), clamp(ln * 0.3 + pe * 0.6, 0.0, 1.0) * uMu[3].x); wGlut += li * uMu[3].x * (ln * (0.05 + 0.4 * uFx.w) + pe * (0.12 + 1.2 * uFx.w)) * lauf * (0.5 + uMu[2].y); }
    // Leuchtpunkte in Reihen, wie Perlenschnüre; dazwischen läuft ein sanfter Puls
    if (uMu[0].w > 0.02 && wS < 1.5) { vec2 q; float da; if (wS == 0.0) { q = vec2(w * 1.75, vU.z / wKr * 5.4); da = smoothstep(0.12, 0.6, hinten) * smoothstep(0.02, 0.1, s) * smoothstep(0.985, 0.9, s) * (1.0 - 0.75 * uMu[3].x); } else { float n = 9.5 * log(1.0 / (1.0 - 0.93 * s)); q = vec2((abs(abs(w) - 3.1416) < 0.45 ? 0.5 + (w > 0.0 ? w - 3.1416 : w + 3.1416) * 1.1 : 9.0), n); da = smoothstep(0.05, 0.1, s) * smoothstep(0.985, 0.9, s); }
      vec2 f = fract(q) - 0.5; float gr = mix(0.62, 1.0, mod(floor(q.y), 2.0)); vec2 me = wS == 0.0 ? vec2(f.x / 1.75 * rad, f.y * wKr / 5.4) : vec2(f.x / 1.1 * rad, f.y * rad * 1.9); float pd = length(me) / ((wS == 0.0 ? 0.023 * wKr : 0.13 * rad) * gr), pl = 0.55 + 0.45 * sin(wT * 1.1 - q.y * 0.8 + floor(q.x) * 1.7 + vU.z * 0.4), pt = smoothstep(1.0, 0.55, pd) * da, hf = exp(-pd * pd * 0.22) * da; wC = mix(wC, mix(li, vec3(1.0), 0.35), pt * uMu[0].w); wGlut += li * uMu[0].w * (pt * (0.35 + 1.5 * uFx.w) + hf * (0.02 + 0.16 * uFx.w)) * pl * (0.5 + uMu[2].y); }
    if (uMu[1].y > 0.02) wRau = mix(wRau, 0.92, uMu[1].y);
    wRau = clamp(wRau + 0.12 * wolke + 0.1 * (Z.x - 0.4), 0.08, 1.0);
  }
  if (wAl.x > 0.01 && wAugapfel < 0.5) { ${ALT} }
  if (wU > 0.004 && wAugapfel < 0.5) wC = mix(wC, dot(wC, vec3(0.3, 0.55, 0.15)) * vec3(1.02, 0.97, 1.13), 0.55 * wU);
  // Unter der Erde scheinen dunkle Adern durch die blasse Haut; im Takt des Pulses läuft ein kranker Schimmer hindurch
  if (wU > 0.004 && wAugapfel < 0.5 && wS != 4.0 && wS != 6.0) { vec3 q = vU * vec3(1.0, 1.0, 0.6) * 4.6 / uTa.w * 3.0; float v1 = 1.0 - abs(2.0 * wR3(q + 2.6 * wolke) - 1.0), v2 = 1.0 - abs(2.0 * wR3(q * 2.7 + 9.0) - 1.0), ast = max(smoothstep(0.84, 0.97, v1), 0.75 * smoothstep(0.86, 0.975, v2) * smoothstep(0.42, 0.8, v1)) * wU, hof = smoothstep(0.55, 0.9, v1) * wU; wC *= mix(vec3(1.0), vec3(0.72, 0.68, 0.82), 0.5 * hof); wC = mix(wC, wC * vec3(0.3, 0.25, 0.42), 0.82 * ast); wHoch += 0.0018 * uTa.w * ast; wGlut = wGlut * (1.0 - 0.5 * wU) + mix(li, vec3(0.1, 0.12, 0.1), 0.6) * ast * smoothstep(0.55, 1.0, pulsU) * (0.03 + 0.1 * uFx.w); }
  // Zeichen von unten: dunkle Adern wachsen von den Armspitzen zum Kopf, darin glimmt es, und ringsum verliert die Haut ihre Farbe
  if (uMu[4].w > 0.004 && wAugapfel < 0.5) { float zq = smoothstep(0.0, 0.28, uMu[4].w * 1.35 - (1.0 - lam) + wolke * 0.3); if (zq > 0.0) { vec3 zp = vU * vec3(1.0, 1.0, 0.7) * 5.5 / uTa.w * 3.0; float a1 = 1.0 - abs(2.0 * wR3(zp + 3.0 * wolke) - 1.0), a2 = 1.0 - abs(2.0 * wR3(zp * 2.7 + 9.0) - 1.0), ad = max(smoothstep(0.8, 0.96, a1), 0.7 * smoothstep(0.84, 0.97, a2) * smoothstep(0.45, 0.8, a1)) * zq, kern = smoothstep(0.95, 1.0, a1) * zq; wC = mix(wC, vec3(dot(wC, vec3(0.3, 0.55, 0.15))) * vec3(0.8, 0.78, 0.86), 0.5 * zq); wC = mix(wC, vec3(0.012, 0.006, 0.016), ad * 0.92); wHoch += 0.0035 * uTa.w * ad * 0.4; wGlut = mix(wGlut, wGlut * vec3(1.1, 0.35, 0.3), zq) + vec3(0.95, 0.1, 0.04) * kern * (0.1 + 0.45 * uFx.w) * (0.55 + 0.45 * sin(wT * 1.9 - lam * 9.0)); } }
  wGlut += (uWf * 0.7 * vL.x) * (wAugapfel > 0.5 ? 0.25 : 1.0) * (0.35 + 0.65 * smoothstep(0.5, 0.1, Z.x)); wC *= 1.0 + 0.35 * uFx.z;
} else {
  // Kleidung
  int i = int(wS - 7.5) * 4; vec4 A = uKl[i], B = uKl[i + 1], L = uKl[i + 2], E = uKl[i + 3]; vec2 q = vec2(w, s) * B.w * 8.0; float m = 0.0, mu = floor(A.w + 0.5); wLicht = L.rgb;
  if (mu == 1.0) m = smoothstep(-0.1, 0.1, sin(q.y * 3.1416)); else if (mu == 2.0) { vec2 f = fract(q + vec2(0.5 * mod(floor(q.y), 2.0), 0.0)) - 0.5; m = smoothstep(0.26, 0.2, length(f)); } else if (mu == 3.0) { float a = sin(q.x * 3.1416 + 1.6 * sin(q.y * 1.5)) * 0.5 + sin(q.y * 4.7 + 1.2 * sin(q.x * 3.1)) * 0.5; m = smoothstep(0.09, 0.03, abs(a)); } else if (mu == 4.0) { vec2 g = floor(q), f = fract(q) - 0.5; float h = terraHash(g + 3.7); f += (vec2(h, fract(h * 17.0)) - 0.5) * 0.5; m = h > 0.45 ? smoothstep(0.12, 0.02, min(abs(f.x) + abs(f.y) * 4.0, abs(f.y) + abs(f.x) * 4.0)) : 0.0; } else if (mu == 5.0) { vec2 f = fract(q + vec2(0.5 * mod(floor(q.y), 2.0), 0.0)) - vec2(0.5, 0.0); m = smoothstep(0.42, 0.52, length(f)); } else if (mu == 6.0) m = smoothstep(0.0, 1.0, s);
  float saum = smoothstep(0.93, 0.955, s); m = max(m, saum * step(z, 0.5)); wC = mix(A.rgb, B.rgb, m); wMet = L.w * (z > 0.5 ? 1.0 : 0.35 + 0.65 * m); wRau = mix(E.x, 0.22, wMet); wDuenn = E.y; wGlut += L.rgb * E.w * (m * 0.8 + 0.12) * (0.18 + 0.9 * uFx.w); wGlut += uWf * vL.x * 0.4;
}
// Natürliche Tarnung: Hinter der Welle trägt die Haut Farbe, Muster und Körnung des Bodens, an derselben Stelle der Welt abgelesen. Ihr eigenes Licht
// geht aus, die Farbzellen flimmern ganz fein weiter. Wird das Wesen aufgeschreckt, erbleicht es für einen Augenblick
if (uTn.x > 0.001) {
  float hT = clamp((vTerraWPos.y - uTb.x) * uTb.y, 0.0, 1.0); wTarn = wWelle(hT, wAugapfel > 0.5 ? 0.5 : 0.35 * zelle + 0.65 * wR3(vU * 27.0 / uTa.w + 40.0)); wHT = hT; if (wTarn > 0.002) { vec3 gc, gab; float gr, gh; wGrund(vTerraWPos, normalize(vTerraN), max(0.0, vTerraWPos.y - uTb.x), gc, gr, gab, gh); gc = mix(gc, vec3(dot(gc, vec3(0.3, 0.55, 0.15))), uTb.z); wEigen = gc * uTe * wTarn * (wAugapfel > 0.5 ? 0.25 : 1.0) * clamp(1.0 + dot(vTerraWPos.xz - uTr.xy, uTr.zw), 0.12, 2.2); gc *= uTg; float an = sin(uTn.w * (1.3 + 2.6 * zelle) + zelle * 71.0 + hT * 3.0), saum = wTarn * (1.0 - wTarn) * 4.0; gc *= 1.0 + 0.055 * an * step(0.35, zelle) + 0.05 * sin(uTn.w * 0.42 - hT * 5.0);
    if (wAugapfel < 0.5) { wC = mix(wC, gc, wTarn) * (1.0 - 0.3 * saum); wRau = mix(wRau, gr, wTarn); wMet *= 1.0 - wTarn; wDuenn *= 1.0 - 0.94 * wTarn; tNormalW += gab * wTarn * uTb.w; wHoch = mix(wHoch, wHoch * 0.3 + (gh - 0.5) * 0.002 * uTa.w * uTb.w + 0.5 * wZack(vU), wTarn); } else wC *= 1.0 - 0.25 * wTarn;
    wGlut *= 1.0 - wTarn * (wAugapfel > 0.5 ? 0.82 : 1.0); } }
if (uTn.y > 0.001 && wAugapfel < 0.5) { wC = mix(wC, vec3(0.86, 0.82, 0.8) * (0.8 + 0.35 * zelle), 0.82 * uTn.y); wGlut += (wLicht * 0.5 + 0.1) * 0.3 * uTn.y; }
wGlut *= uMut.w;
diffuseColor.rgb = max(wC, vec3(0.0)); diffuseColor.a = 1.0; tRough = wRau; tMetal = wMet; tSkyVis = vL.y;
`;

const RELIEF = /* glsl */ `{ // Relief aus der Höhe wHoch: Papillen, Falten, Saugnäpfe, Adern
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), hx = dFdx(wHoch), hy = dFdy(wHoch), m = length(sx) + length(sy); vec3 gr = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - gr * smoothstep(0.03, 0.006, m / uTa.w * 3.0)); }`;

/** Lichtteil: läuft, sobald die Normale feststeht. Haut ist kein Lack: Licht sickert hinein und kommt weich wieder heraus.
 *  Was von der Sonne hindurchsickert, sammelt wSick; hinzu kommt es erst nach der Lichtrechnung, wenn wSonne den Schatten der
 *  Umgebung kennt (den eigenen nicht – sonst wäre gerade die durchleuchtete Seite dunkel). mitSonne() baut das ein. */
export const GLUT = /* glsl */ `
{
  vec3 V = normalize(vViewPosition); ${RELIEF}
  float nv = clamp(dot(normal, V), 0.0, 1.0), fr = pow(1.0 - nv, 3.0), an = 1.0 - wTarn; vec3 farb = diffuseColor.rgb;
  #if NUM_HEMI_LIGHTS > 0
    vec3 himmel = hemisphereLights[0].skyColor;
  #else
    vec3 himmel = ambientLightColor;
  #endif
  #if NUM_DIR_LIGHTS > 0
    vec3 lr = directionalLights[0].direction, lf = directionalLights[0].color; float nl = dot(normal, lr), um = clamp((nl + 0.6) / 1.6, 0.0, 1.0); um = max(um * um - max(nl, 0.0), 0.0); if (wAugapfel < 0.5) {
      wSick += farb * mix(vec3(1.0), vec3(1.25, 0.72, 0.62), 0.6 - 0.35 * wAl.x) * lf * 0.3183 * um * wDuenn * 0.9;
      float gegen = pow(clamp(dot(-V, normalize(lr + normal * 0.25)), 0.0, 1.0), 2.5) + 0.22 * clamp(-nl * faceDirection, 0.0, 1.0) * step(0.5, wDuenn); wSick += (farb * 0.5 + farb * farb * 1.6) * lf * gegen * wDuenn * wDuenn * 0.5; }
    #ifndef STANDARD
      { vec3 hv = normalize(lr + V); float gl = wAugapfel > 0.5 ? 220.0 : mix(90.0, 9.0, wRau); wSick += lf * pow(max(dot(normal, hv), 0.0), gl) * (wAugapfel > 0.5 ? 1.2 : 0.16 * (1.0 - wRau)) * step(0.0, nl); }
    #endif
  #endif
  #if NUM_POINT_LIGHTS > 0
    // Fackeln und Lampen in der Nähe: weicher Rand, Licht hinter Ohren und Häuten scheint durch
    if (wAugapfel < 0.5) for (int i = 0; i < NUM_POINT_LIGHTS; i++) { vec3 d = pointLights[i].position + vViewPosition; float l = length(d); d /= max(l, 1e-3); vec3 c = wNeutral(pointLights[i].color) * getDistanceAttenuation(l, pointLights[i].distance, pointLights[i].decay); float n1 = dot(normal, d), u1 = clamp((n1 + 0.55) / 1.55, 0.0, 1.0); u1 = max(u1 * u1 - max(n1, 0.0), 0.0); totalEmissiveRadiance += farb * c * 0.3183 * (u1 * wDuenn * mix(mix(vec3(1.2, 0.7, 0.6), vec3(1.1, 0.84, 0.66), wAl.x), vec3(0.94, 0.9, 1.0), wU) + wDuenn * wDuenn * clamp(-n1, 0.0, 1.0) * mix(mix(vec3(1.1, 0.45, 0.35), vec3(0.95, 0.62, 0.42), wAl.x), vec3(0.62, 0.58, 0.68), wU)) + mix(farb, vec3(1.0), 0.2) * c * fr * 0.05; }
  #endif
  if (wAugapfel > 0.5) { // nasser Glanz: ein großes weiches Fenster oben, ein kleines Licht gegenüber, der Himmel am Rand
    vec3 R = reflect(-V, normal); float h1 = smoothstep(0.915, 0.975, dot(R, normalize(vec3(-0.42, 0.62, 0.66)))), h2 = smoothstep(0.97, 0.994, dot(R, normalize(vec3(0.44, -0.34, 0.83)))), hz = clamp(dot(himmel, vec3(0.33)), 0.0, 1.0); totalEmissiveRadiance += (vec3(0.88, 0.94, 1.0) * h1 * 0.95 + mix(wLicht, vec3(1.0), 0.3) * 0.5 * h2) * (0.22 + 0.6 * hz) * (0.4 + 0.6 * min(uMut.w, 1.0)) + himmel * fr * 0.36 + himmel * wNass * 0.2; }
  else {
    vec3 sch = 0.5 + 0.5 * cos(6.2832 * (nv * 1.25 + vU.z * 0.16 + wHoch * 9.0 / uTa.w + vec3(0.0, 0.33, 0.62)) + uTime * 0.12); float mitte = smoothstep(0.0, 0.45, 1.0 - nv) * smoothstep(1.0, 0.62, 1.0 - nv);
    totalEmissiveRadiance += (sch * uMu[2].x * (0.2 * mitte + 0.34 * fr) + mix(farb, vec3(1.0), 0.35) * fr * 0.5) * himmel * 0.62 * an;
    totalEmissiveRadiance += (wLicht * uMu[2].y * (1.0 - 0.6 * wU) * uFx.w * (0.03 + 0.42 * fr) * 0.32 + farb * uFx.w * 0.16 * (1.0 - wAl.x) * (0.35 + 0.65 * nv)) * uMut.w * an; }
  if (uMu[1].y > 0.02 && wAugapfel < 0.5 && vF.x < 7.5) totalEmissiveRadiance += farb * himmel * uMu[1].y * pow(1.0 - nv, 1.6) * (0.5 + 0.7 * terraNoise(vec2(vF.z * 26.0, vU.z * 38.0)));
  // Unter der Oberfläche tanzen Lichtkringel über die Haut (ist das Auge selbst unter Wasser oder das Wasser klar, macht das schon die Luft der Welt)
  float tw = uFx.y - vTerraWPos.y; if (tw > 0.0 && uDive.x < 0.5 && uSee.y < 0.5) { float netz = terraNet(vTerraWPos.xz * 0.55 + uSunDir.xz * tw * 0.4, uTime); diffuseColor.rgb *= 1.0 + 2.4 * netz * exp(-tw * 0.12) * clamp((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).y * 0.5 + 0.7, 0.0, 1.0); }
  totalEmissiveRadiance += wGlut + wEigen * (0.35 + 0.65 * clamp(0.5 + 0.5 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.0, 1.0)) * mix(0.55, 1.0, vL.y);
}
`;

/** Lichtteil für die Unterwelt. Wände, Böden und Möbel rechnen dort mit einem eigenen Licht (features/genesis/unten/licht.js, beleuchte), und die Haut nimmt genau dasselbe:
 *  Lampen, die nur in ihrem Zimmer leuchten, Mondlicht durchs Fenster, Blitze, Dunst. So steht das Wesen wirklich im Raum, und getarnt gleicht es dem Boden, ohne dass man
 *  etwas nachmessen müsste. Dazu kommt nur, was Haut von Stein unterscheidet: Licht, das hineinsickert und an dünnen Stellen hindurchscheint. */
export const UNTEN_PARS = /* glsl */ `
vec3 wAus = vec3(0.0);
vec3 wDurch(vec3 N, vec3 w, float duenn, vec3 weich, vec3 hinten) {
  vec3 s = vec3(0.0);
  if (uPF.w > 0.0) { vec3 l = uP - w; float d = length(l); l /= d; float n = dot(N, l), u = clamp((n + 0.55) / 1.55, 0.0, 1.0); s += uPF.rgb * pow(clamp(1.0 - d / uPF.w, 0.0, 1.0), 1.3) / (1.25 + d * d * 0.042) * mix(1.0, kegel(dot(-l, uKegel.xyz)), uKegel.w) * (max(u * u - max(n, 0.0), 0.0) * weich + duenn * clamp(-n, 0.0, 1.0) * hinten); }
  for (int i = 0; i < uL.length(); i++) { vec4 q = uL[i]; if (q.w <= 0.0) continue; vec3 l = q.xyz - w; float d = length(l); if (d > q.w) continue; float r = raum(i, w); if (r <= 0.0) continue; l /= d; float n = dot(N, l), u = clamp((n + 0.55) / 1.55, 0.0, 1.0); s += uLF[i] * r * pow(1.0 - d / q.w, 1.5) / (0.95 + d * d * 0.105) * (max(u * u - max(n, 0.0), 0.0) * weich + duenn * clamp(-n, 0.0, 1.0) * hinten); }
  for (int i = 0; i < 2; i++) if (uFE[i].w > 0.0) { vec3 q = quell(i), l = normalize(q - w); float n = dot(N, l), u = clamp((n + 0.55) / 1.55, 0.0, 1.0); s += uFF * uFE[i].w * scheibe(i, w, q, false) * (max(u * u - max(n, 0.0), 0.0) * weich + duenn * clamp(-n, 0.0, 1.0) * hinten); }
  return s * duenn;
}
`;
export const GLUT_UNTEN = /* glsl */ `
{
  vec3 V = normalize(vViewPosition); ${RELIEF}
  float nv = clamp(dot(normal, V), 0.0, 1.0), fr = pow(1.0 - nv, 3.0), an = 1.0 - wTarn; vec3 farb = diffuseColor.rgb, N = normalize((vec4(normal, 0.0) * viewMatrix).xyz), G = normalize(vTerraN) * faceDirection, em = totalEmissiveRadiance, luft = vec3(0.0085, 0.0100, 0.0125) + 0.0075 * uPF.rgb + 0.03 * uBL.w;      // luft: was ringsum an Licht im Dunst hängt
  if (wAugapfel > 0.5) { // nasser Glanz: Die Lampen spiegeln sich ohnehin darin; dazu ein weiches Fenster, damit der Blick auch im Dunkeln lebt
    vec3 R = reflect(-V, normal); float h1 = smoothstep(0.915, 0.975, dot(R, normalize(vec3(-0.42, 0.62, 0.66)))), h2 = smoothstep(0.97, 0.994, dot(R, normalize(vec3(0.44, -0.34, 0.83)))); em += (vec3(0.88, 0.94, 1.0) * h1 * 6.0 + 2.0 * h2 + 1.4 * fr + 1.2 * wNass) * luft; }
  else {
    vec3 sch = 0.5 + 0.5 * cos(6.2832 * (nv * 1.25 + vU.z * 0.16 + wHoch * 9.0 / uTa.w + vec3(0.0, 0.33, 0.62)) + uTime * 0.12); float mitte = smoothstep(0.0, 0.45, 1.0 - nv) * smoothstep(1.0, 0.62, 1.0 - nv);
    em += (sch * uMu[2].x * (0.6 * mitte + fr) + mix(farb, vec3(1.0), 0.35) * fr * 1.5) * luft * an; em += (wLicht * uMu[2].y * (0.004 + 0.05 * fr) + farb * 0.034 * (1.0 - 0.7 * wAl.x) * (0.35 + 0.65 * nv)) * uMut.w * an;
    if (wDuenn > 0.02) em += farb * wDurch(N, vTerraWPos, wDuenn, mix(mix(vec3(1.2, 0.7, 0.6), vec3(1.1, 0.84, 0.66), wAl.x), vec3(0.94, 0.9, 1.0), wU), mix(mix(vec3(1.1, 0.45, 0.35), vec3(0.95, 0.62, 0.42), wAl.x), vec3(0.66, 0.58, 0.68), wU) * 1.4); }
  if (uMu[1].y > 0.02 && wAugapfel < 0.5 && vF.x < 7.5) em += farb * luft * 3.0 * uMu[1].y * pow(1.0 - nv, 1.6) * (0.5 + 0.7 * terraNoise(vec2(vF.z * 26.0, vU.z * 38.0)));
  // Gegenschattierung, wie bei Tieren in der Natur: Getarnt nimmt die Haut das Licht so an wie der Boden, auf dem sie liegt – unten am meisten
  float ao = vL.y; if (wTarn > 0.002 && wAugapfel < 0.5) { float g = wTarn * mix(0.72, 0.34, wHT); N = normalize(mix(N, vec3(0.0, 1.0, 0.0), g)); G = normalize(mix(G, vec3(0.0, 1.0, 0.0), g)); ao = mix(ao, 1.0, 0.65 * wTarn); }
  wAus = beleuchte(farb, N, G, max(wRau, wAugapfel > 0.5 ? 0.05 : 0.12), wMet > 0.4 ? 0.5 : mix(0.032, 0.05, wNass), ao, em + wGlut, vTerraWPos);
  // Auf alter, nasser Haut darf sich keine rote Lampe spiegeln, als wäre es Blut
  if (uAl.x > 0.5 && wAugapfel < 0.5) wAus.r = min(wAus.r, max(wAus.g, wAus.b) * 1.7 + 0.0015);
}
`;
/** Setzt dieses Licht an die Stelle der eingebauten Lichtrechnung */
export function mitUnten(fs) {
  const a = fs.indexOf('#include <emissivemap_fragment>'), b = fs.indexOf('#include <aomap_fragment>'); if (a < 0 || b < a) return fs; fs = fs.slice(0, a) + GLUT_UNTEN + fs.slice(b);
  return fs.replace(/vec3 outgoingLight = [^;]*;/, '$&\n\toutgoingLight = wAus;').replace('gl_FragColor.rgb = terraAtmosphere(gl_FragColor.rgb, vTerraWPos);', '');
}

export function mitSonne(fs, baustein) {
  fs = fs.replace('#include <lights_fragment_begin>', baustein).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\ntotalEmissiveRadiance += wSick * wSonne;');
  fs = fs.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', '$&\n\t\tdirectLight.color = wNeutral( directLight.color );');
  return fs.replace('vec3 tSc = vDirectionalShadowCoord[ 1 ]', 'wSonne = tFar;\n\t\t\tvec3 tSc = vDirectionalShadowCoord[ 1 ]').replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;)/, '{ float wS1 = $1 directLight.color *= wS1; if ( UNROLLED_LOOP_INDEX == 0 ) wSonne = wS1; }');
}

// ─────────────────────────────────────────────── Drumherum: Ringe, Schein am Boden, Blasen ──
// Ein einziges Netz: ein weicher Fleck am Boden (Schatten am Tag, Schein bei Nacht), vier Lichtringe der Schwimmstöße, Luftblasen.

export const RINGE = 4, BLASEN = 3;
export const DRUM_ECKE = /* glsl */ `
attribute vec4 aE;        // Art (0 Boden, 1 Ring, 2 Blase), Nummer, zwei Zahlen
uniform vec4 uBo[2];      // Boden: Mitte, Halbmesser · Neigung x/z, Schatten, Schein
uniform vec4 uRi[${RINGE * 2}];   // je Ring: Mitte, Alter · Achse, Stärke
uniform vec4 uBl[${BLASEN}];      // je Schwall: Mitte, Alter
uniform float uG;
uniform float uSp;           // Höhe der Wasseroberfläche über den Füßen: dort zerplatzen die Blasen
varying vec4 vE;
void main() {
  vec3 p = vec3(0.0); vE = vec4(aE.x, aE.z, 0.0, 0.0); vec4 m;
  if (aE.x < 0.5) { float r = aE.z * uBo[0].w; vec2 q = vec2(cos(aE.w), sin(aE.w)) * r; p = vec3(uBo[0].x + q.x, uBo[0].y + dot(q, uBo[1].xy), uBo[0].z + q.y); m = modelViewMatrix * vec4(p, 1.0); }
  else if (aE.x < 1.5) { int i = int(aE.y + 0.5); vec4 M = uRi[i * 2], A = uRi[i * 2 + 1]; float a = M.w, g = 1.0 - exp(-a * 2.6), r = uG * (0.1 + 0.62 * g), d = uG * 0.055 * (1.0 - g * 0.6); vec3 ax = normalize(A.xyz), x = normalize(abs(ax.y) < 0.9 ? cross(ax, vec3(0.0, 1.0, 0.0)) : cross(ax, vec3(1.0, 0.0, 0.0))), y = cross(ax, x); p = M.xyz - ax * uG * 0.34 * a + (x * cos(aE.w) + y * sin(aE.w)) * (r + (aE.z - 0.5) * d * 2.0); vE.z = A.w * smoothstep(0.0, 0.08, a) * exp(-a * 2.3); m = modelViewMatrix * vec4(p, 1.0); if (A.w <= 0.0) m = vec4(0.0, 0.0, 2.0, 1.0); }
  else { int i = int(floor(aE.y / 16.0)); float k = aE.y - 16.0 * float(i), h = fract(sin(k * 12.9898 + float(i) * 4.1) * 43758.5453), h2 = fract(h * 91.7), h3 = fract(h * 37.3), a = uBl[i].w - h * 0.5; p = uBl[i].xyz + vec3((h - 0.5) * 0.7 + 0.12 * sin(a * 5.0 + k), a * (0.85 + 0.7 * h2) , (h3 - 0.5) * 0.7 + 0.12 * cos(a * 4.3 + k)) * uG * vec3(0.5, 0.42, 0.5); m = modelViewMatrix * vec4(p, 1.0); float r = uG * (0.007 + 0.016 * h3) * smoothstep(0.0, 0.2, a) * step(uBl[i].w, 3.0); m.xy += (vec2(aE.z, aE.w)) * r; vE = vec4(2.0, aE.z, aE.w, smoothstep(3.0, 2.0, uBl[i].w)); if (a < 0.0 || p.y > uSp - r) m = vec4(0.0, 0.0, 2.0, 1.0); }
  gl_Position = projectionMatrix * m;
}
`;
export const DRUM_FARBE = /* glsl */ `
varying vec4 vE;
uniform vec3 uLi;
uniform vec4 uBo[2];
void main() {
  vec4 c = vec4(0.0);
  if (vE.x < 0.5) { float r = clamp(vE.y, 0.0, 1.0), k = 1.0 - r; c = vec4(uLi * uBo[1].w * k * k * k, uBo[1].z * smoothstep(0.0, 1.0, k) * smoothstep(0.0, 1.0, k)); }
  else if (vE.x < 1.5) { float q = 1.0 - abs(vE.y * 2.0 - 1.0); c = vec4(uLi * vE.z * q * q, 0.0); }
  else { float d = dot(vE.yz, vE.yz); if (d > 1.0) discard; float rand = smoothstep(0.35, 0.95, d), g = smoothstep(0.12, 0.0, length(vE.yz - vec2(-0.35, 0.4))); c = vec4(vec3(0.75, 0.95, 1.0) * (0.10 + 0.4 * rand + 0.9 * g) * vE.w, 0.12 * vE.w); }
  gl_FragColor = c;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
export { KNOTEN_MAX };
