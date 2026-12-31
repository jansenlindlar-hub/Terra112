// Himmelszeichen: Über jedem besonderen Ort steht etwas, woran man ihn von weitem erkennt.
//
// Über dem Eis weht ein Polarlicht, über dem Sternenraum hängt ein Planet mit Ring, über dem Uhrwerk dreht sich ein Zifferblatt
// aus Messinglicht. Im Garten Eden spannt sich ein Regenbogen, versunkene Orte tragen ihre Wasseroberfläche über sich, im
// Märchen steigen Ballons auf. Man sieht es, bevor man das Wahrzeichen erkennt, und weiß: Dort ist es anders als hier.
//
// Jedes Zeichen ist ein einziger Zeichenaufruf ohne Textur: eine Fläche, ein Band oder ein Schwarm aus Punkten, gezeichnet von
// einem gemeinsamen Shader. Es schreibt keine Tiefe, verblasst im Dunst und ist bei Tag nur ein Hauch von dem, was es nachts ist.

import * as THREE from '../../../vendor/three.min.js';
import { genre } from '../../evolve/genres.js';
import { oklch } from '../../evolve/color.js';
import { atmo } from '../../render/atmosphere.js';

const TAU = 6.283185307, MAX = 6, WEIT = 4300;
/**
 * Je Genre: Form, Nummer im Shader, g Größe (in Radien des Orts), y Höhe der Mitte, tag: wie viel davon bei Tag bleibt. hinter: So weit
 * steht es, vom Betrachter aus gesehen, hinter dem Wahrzeichen – wie ein Mond, der mit einem zieht; ist man drinnen, bleibt es stehen.
 * nah: verblasst, wenn man eintritt
 */
const ART = {
  eis: { form: 'band', nr: 0, g: 2.7, y: 1.7, tag: 0.62, hinter: 1.5 }, kosmos: { form: 'schild', nr: 1, g: 1.45, y: 2.35, tag: 0.92, hinter: 2.3 }, uhrwerk: { form: 'schild', nr: 2, g: 1.25, y: 1.02, tag: 0.62, hinter: 0.75 }, eden: { form: 'schild', nr: 3, g: 2.3, y: 0.05, tag: 1, nah: true }, zukunft: { form: 'rohr', nr: 4, g: 1.04, y: 0, tag: 0.42 }, fantasie: { form: 'wendel', nr: 5, g: 0.8, y: 0.25, tag: 1 }, versunken: { form: 'kuppel', nr: 6, g: 1.24, y: 0, tag: 0.8 },
  stille: { form: 'schild', nr: 7, g: 1.7, y: 1.35, tag: 0.8, hinter: 0.6 }, fieber: { form: 'schild', nr: 8, g: 0.95, y: 1.35, tag: 0.75, hinter: 1.0 }, ruine: { form: 'schild', nr: 9, g: 1.5, y: 1.1, tag: 0.9, nah: true }, glut: { form: 'schild', nr: 10, g: 1.25, y: 1.2, tag: 0.95, nah: true }, samt: { form: 'punkte', nr: 0, n: 90, g: 1.15, y: 1.5, tag: 0.7 }, horror: { form: 'punkte', nr: 1, n: 64, g: 1.1, y: 1.0, tag: 1 }, spielzeug: { form: 'punkte', nr: 2, n: 16, g: 1.2, y: 1.2, tag: 1 },
};

const RAUSCH = /* glsl */ `
float zh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float zn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(zh(i), zh(i + vec2(1.0, 0.0)), u.x), mix(zh(i + vec2(0.0, 1.0)), zh(i + vec2(1.0, 1.0)), u.x), u.y); }
`;
const FORM_V = /* glsl */ `
varying vec2 vP; varying float vD, vS; void main() { vP = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); vD = length(w.xyz - cameraPosition); vS = 1.0 - abs(dot(normalize(position + 1e-5), normalize(w.xyz - cameraPosition))); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FORM_F = /* glsl */ `
uniform int uArt; uniform float uT, uK, uN, uZ; uniform vec3 uA, uB, uC, uL, uDunst; varying vec2 vP; varying float vD, vS;
${RAUSCH}
float strich(float d, float b) { float w = fwidth(d) * 1.2 + 1e-5; return smoothstep(b + w, b - w * 0.2, abs(d)); }
float netz(vec2 p) { float a = zn(p + vec2(uT * 0.21, -uT * 0.13)), b = zn(mat2(0.6, -0.8, 0.8, 0.6) * p * 1.37 - vec2(uT * 0.17, uT * 0.19) + 5.3), n = max(1.0 - abs(a + b - 1.0) * 2.1, 0.0); return n * n * n; }
void main() {
  vec2 p = vP; float r = length(p), a = atan(p.y, p.x); vec4 c = vec4(0.0);          // rgb schon mit Deckkraft malgenommen; Deckkraft 0 heißt: Es ist nur Licht
  if (uArt == 0) {          // Polarlicht: Falten, die langsam wandern, unten scharf, nach oben verwehend
    float u = p.x * 3.4, v = p.y * 0.5 + 0.5, falt = zn(vec2(u * 1.1 + uT * 0.05, uT * 0.03)), st = zn(vec2(u * 9.0 + falt * 5.0, uT * 0.12)) * 0.65 + zn(vec2(u * 31.0 + falt * 9.0, uT * 0.2)) * 0.35, h = 0.12 + 0.2 * falt, k = smoothstep(h - 0.05, h + 0.04, v) * exp(-(v - h) * (2.2 + 2.4 * (1.0 - st)));
    k *= smoothstep(0.15, 0.85, st) * smoothstep(1.0, 0.72, abs(p.x)); c.rgb = mix(uA, uB, smoothstep(h, h + 0.55, v)) * k * 1.5;
  } else if (uArt == 1) {   // Planet mit Ring
    const float R = 0.40; vec2 ax = vec2(cos(0.38), sin(0.38)); float s = dot(p, ax), t = dot(p, vec2(-ax.y, ax.x)), rr = length(vec2(s, t / 0.24)), ri = smoothstep(0.52, 0.55, rr) * smoothstep(0.97, 0.93, rr) * (0.35 + 0.65 * zn(vec2(rr * 46.0, 3.0))) * (1.0 - 0.8 * smoothstep(0.012, 0.0, abs(rr - 0.78)));
    float k = r / R, w = fwidth(k); if (k < 1.0 + w) { vec3 n = vec3(p / R, sqrt(max(0.0, 1.0 - k * k))); float l = clamp(dot(n, uL) * 1.15 + 0.06, 0.0, 1.0), y = dot(n.xy, vec2(-ax.y, ax.x)), bd = zn(vec2(y * 7.0 + 0.7 * zn(vec2(dot(n.xy, ax) * 3.0 + uT * 0.01, y * 5.0)), 1.0)); vec3 f = mix(mix(uA, uB, bd), uC, smoothstep(0.62, 0.85, zn(vec2(y * 17.0, 8.0))) * 0.5); f *= (0.045 + l) * (1.0 - 0.55 * ri * step(0.0, t) * step(k, 1.0)); f += uA * pow(1.0 - n.z, 3.0) * 0.5 * (0.15 + l); c = vec4(f, 1.0) * smoothstep(1.0 + w, 1.0 - w, k); }
    c.rgb += mix(uA, uC, 0.4) * exp(-max(k - 1.0, 0.0) * 7.0) * 0.16 * step(1.0, k); if (t < 0.0 || k > 1.0) { float li = 0.25 + 0.75 * clamp(uL.z * 0.4 + 0.65, 0.0, 1.0); vec4 q = vec4(mix(uC, uB, zn(vec2(rr * 23.0, 9.0))) * li, 1.0) * ri * 0.78; c = q + c * (1.0 - q.a); }
  } else if (uArt == 2) {   // Zifferblatt: Ringe, Teilung, Zähne, zwei Zeiger und ein Unruhrad
    float q = strich(r - 0.93, 0.006) + strich(r - 0.80, 0.0035) + strich(r - 0.30, 0.004) + strich(r - 0.985, 0.003) * step(0.5, fract(a / ${TAU.toFixed(6)} * 72.0 + uT * 0.02)), g60 = abs(fract(a / ${TAU.toFixed(6)} * 60.0) - 0.5) / 60.0 * ${TAU.toFixed(6)} * r, g12 = abs(fract(a / ${TAU.toFixed(6)} * 12.0) - 0.5) / 12.0 * ${TAU.toFixed(6)} * r; float dw = fwidth(r) + 1e-4;
    q += (1.0 - smoothstep(0.0, 0.003 + dw, abs(g60 - ${(0.5 / 60 * TAU).toFixed(6)} * r))) * smoothstep(0.83, 0.84, r) * smoothstep(0.90, 0.89, r) * 0.6; q += (1.0 - smoothstep(0.002, 0.009 + dw, abs(g12 - ${(0.5 / 12 * TAU).toFixed(6)} * r))) * smoothstep(0.66, 0.67, r) * smoothstep(0.79, 0.78, r);
    for (int i = 0; i < 2; i++) { float w = i == 0 ? -uT * 0.10 : -uT * 0.0083 - 1.0, l = i == 0 ? 0.76 : 0.5; vec2 z = vec2(cos(w), sin(w)); float s = dot(p, z), d = abs(dot(p, vec2(-z.y, z.x))); q += smoothstep(0.008 + dw + 0.012 * (1.0 - s / l), 0.002, d) * step(-0.08, s) * step(s, l); } { vec2 o = p - vec2(-0.02, -0.52); float ro = length(o), ao = atan(o.y, o.x) + sin(uT * 2.4) * 1.1; q += strich(ro - 0.13, 0.004) + strich(sin(ao * 3.0) * ro * 0.33, 0.003) * step(ro, 0.13) * 0.6; }
    q = min(q, 1.4); c = vec4(mix(uA, uC, 0.35 + 0.35 * sin(a * 2.0 + uT * 0.2)) * q * 0.95, q * 0.5); c.rgb += uA * 0.03 * smoothstep(1.0, 0.2, r);
  } else if (uArt == 3) {   // Regenbogen, darüber blass der zweite in umgekehrter Folge
    if (p.y < -0.02) discard; float t = (r - 0.80) / 0.095, t2 = (1.045 - r) / 0.09; vec3 f = vec3(0.0); if (t > -0.6 && t < 1.7) f += clamp(vec3(1.5 - abs(t * 3.2 - 3.0), 1.45 - abs(t * 3.2 - 1.75), 1.5 - abs(t * 3.2 - 0.6)), 0.0, 1.0) * 0.34; if (t2 > -0.4 && t2 < 1.4) f += clamp(vec3(1.4 - abs(t2 * 3.2 - 3.0), 1.4 - abs(t2 * 3.2 - 1.75), 1.4 - abs(t2 * 3.2 - 0.6)), 0.0, 1.0) * 0.07; f *= smoothstep(-0.02, 0.22, p.y) * (0.75 + 0.25 * zn(vec2(a * 3.0, uT * 0.05))); f += vec3(0.05) * smoothstep(0.80, 0.4, r) * smoothstep(0.0, 0.2, p.y); c = vec4(f * (1.0 - 0.85 * uN), 0.0);
  } else if (uArt == 4) {   // Lichtgitter: Raster, das nach oben ausläuft, darin steigende Ringe
    float v = p.y * 0.5 + 0.5, u = (p.x * 0.5 + 0.5) * 48.0, g = strich(fract(u) - 0.5, 0.012) * 0.5 + strich(fract(v * 22.0) - 0.5, 0.016) * 0.5, z = step(0.86, zh(floor(vec2(u + 0.5, v * 22.0 + 0.5 - floor(uT * 0.7))))); float q = 0.0; for (int i = 0; i < 3; i++) { float w = fract(uT * 0.045 + float(i) / 3.0); q += smoothstep(0.02, 0.0, abs(v - w)) * (1.0 - w); } float au = pow(1.0 - v, 1.7); c.rgb = uA * (g * 0.34 + z * g * 1.1) * au + mix(uA, uB, v) * q * 0.75 + uA * 0.05 * au * au;
  } else if (uArt == 5) {   // Wendel aus Licht um das Wahrzeichen
    float v = p.x * 0.5 + 0.5, k = exp(-p.y * p.y * 7.0), pu = 0.35 + 0.65 * smoothstep(0.55, 1.0, sin(v * 38.0 - uT * 1.3) * 0.5 + 0.5), f = zn(vec2(v * 60.0 - uT * 0.8, p.y * 3.0)); c.rgb = mix(uA, uB, v) * k * pu * (0.35 + 0.8 * f) * smoothstep(0.0, 0.08, v) * smoothstep(1.0, 0.7, v) * mix(2.6, 1.25, uN); c.rgb += uC * step(0.93, zh(floor(vec2(v * 240.0, p.y * 5.0)) + floor(uT * 2.0))) * k * 0.9 * smoothstep(1.0, 0.6, v);
  } else if (uArt == 6) {   // Wasser über allem: eine Kuppel, deren Oberfläche man von unten sieht; von weitem ein riesiger Tropfen im Land
    float n = netz(p * 7.0) + 0.5 * netz(p * 15.0 + 3.0), rand = vS * vS * vS, fu = smoothstep(1.0, 0.93, r); c = vec4(mix(uA, uC, clamp(n, 0.0, 1.0)) * (0.05 + 0.85 * n * (0.35 + 0.65 * smoothstep(0.95, 0.3, r)) + 0.55 * rand) * fu, (0.10 + 0.25 * rand) * fu); c.rgb += uA * 0.5 * smoothstep(0.02, 0.0, abs(r - 0.985));
  } else if (uArt == 7) {   // Halo: ein stiller Ring, durch den Wellen gehen
    float h = smoothstep(0.035, 0.0, abs(r - 0.72)) * 0.5 + smoothstep(0.16, 0.0, r - 0.72) * step(0.72, r) * 0.16, w = 0.0; for (int i = 0; i < 2; i++) { float t = fract(uT * 0.03 + float(i) * 0.5); w += smoothstep(0.02, 0.0, abs(r - t * 0.98)) * (1.0 - t) * 0.16; } h += smoothstep(0.12, 0.0, length(p - vec2(0.72, 0.0))) * 0.35 + smoothstep(0.12, 0.0, length(p + vec2(0.72, 0.0))) * 0.35; c.rgb = mix(uC, uA, smoothstep(0.70, 0.80, r) * 0.6) * (h + w) * 0.62;
  } else if (uArt == 8) {   // Wirbel wie aus Zucker gezogen
    float s = sin(a * 5.0 + 7.5 * sqrt(r) * (1.0 + 0.15 * sin(uT * 0.3)) - uT * 0.35), k = smoothstep(-0.25, 0.25, s), ra = smoothstep(1.0, 0.86, r + 0.05 * sin(a * 9.0 + uT)) * smoothstep(0.02, 0.14, r); vec3 f = mix(uA, mix(uB, uC, 0.5 + 0.5 * sin(a * 2.0 + r * 6.0 - uT * 0.2)), k); c = vec4(f * 0.75 * ra, ra) * (0.34 + 0.18 * sin(r * 20.0 - uT * 1.1) * 0.5);
  } else if (uArt == 9) {   // Lichtbahnen durch alten Staub
    float q = 0.0; for (int i = 0; i < 5; i++) { float f = float(i), x = -0.72 + 0.36 * f + 0.07 * sin(uT * 0.05 + f * 2.0), b = 0.05 + 0.05 * zh(vec2(f, 3.0)), d = abs(p.x - x - (p.y + 1.0) * 0.34) - b * (1.0 + 0.25 * (1.0 - p.y)); q += smoothstep(0.05, -0.03, d) * (0.5 + 0.5 * zn(vec2(p.x * 5.0 - uT * 0.05, p.y * 3.0 + f))); } c.rgb = uA * q * smoothstep(1.0, 0.1, p.y) * smoothstep(-1.0, -0.55, p.y) * smoothstep(1.0, 0.7, abs(p.x)) * 0.26 * (1.0 - 0.9 * uN);
  } else {                  // Esse: Rauch, von unten rot beleuchtet, darin Funken
    float v = p.y * 0.5 + 0.5, x = p.x / (0.16 + 0.75 * v * v + 0.1 * v), n = zn(vec2(x * 2.2, v * 5.0 - uT * 0.28)) * 0.6 + zn(vec2(x * 5.0 + 7.0, v * 12.0 - uT * 0.55)) * 0.4, k = smoothstep(1.0, 0.25, abs(x) + (0.5 - n) * 0.9) * smoothstep(0.0, 0.08, v) * smoothstep(1.0, 0.45, v); vec3 f = mix(uDunst * 0.16, uA * 1.3, exp(-v * 5.0) * (0.35 + n)); c = vec4(f, 1.0) * k * 0.62; vec2 g = vec2(x * 9.0 + sin(v * 9.0 + uT), v * 26.0 - uT * 2.2), i = floor(g); c.rgb += vec3(1.0, 0.45, 0.12) * smoothstep(0.22, 0.05, length(fract(g) - 0.5)) * step(0.88, zh(i)) * smoothstep(0.8, 0.1, v) * k * 1.6;
  }
  float luft = exp(-vD * uZ), k = uK * luft; if (max(max(c.r, c.g), max(c.b, c.a)) * k < 0.003) discard; gl_FragColor = c * k;
}`;
const PUNKT_V = /* glsl */ `
attribute vec4 aR; uniform int uArt; uniform float uT, uG, uHoch, uH; varying vec4 vR; varying float vD, vW;
void main() {
  vec3 p; float s; vR = aR; float a = aR.x * ${TAU.toFixed(6)};
  if (uArt == 0) { float y = fract(aR.y + uT * (0.006 + 0.005 * aR.z)); a += uT * 0.02 * (aR.z - 0.3); float q = sqrt(aR.w) * (0.35 + 0.65 * y); p = vec3(cos(a) * q * uG, (y - 0.42) * uHoch, sin(a) * q * uG) + vec3(sin(uT * 0.4 + aR.x * 40.0), 0.0, cos(uT * 0.31 + aR.z * 40.0)) * 1.6; s = (1.3 + 1.1 * aR.z) * smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.8, y); vW = y; }
  else if (uArt == 1) { a += uT * (0.16 + 0.10 * aR.z); float q = 0.45 + 0.55 * aR.y; p = vec3(cos(a) * q * uG, (aR.w - 0.5) * uHoch * 0.35 + 3.0 * sin(uT * 0.7 + aR.x * 30.0), sin(a) * q * uG); s = 2.6 + 1.6 * aR.z; vW = uT * (7.0 + 3.0 * aR.w) + aR.x * 50.0; }
  else { a += uT * 0.012; float q = 0.25 + 0.75 * aR.y; p = vec3(cos(a) * q * uG, (aR.w - 0.45) * uHoch * 0.9 + 4.0 * sin(uT * 0.11 + aR.x * 20.0), sin(a) * q * uG); s = 9.0 + 8.0 * aR.z; vW = aR.z; }
  vec4 w = modelMatrix * vec4(p, 1.0), m = viewMatrix * w; vD = length(w.xyz - cameraPosition); gl_Position = projectionMatrix * m; gl_PointSize = clamp(s * uH / max(-m.z, 0.5), 1.5, 260.0);
}`;
const PUNKT_F = /* glsl */ `
uniform int uArt; uniform float uT, uK, uN, uZ; uniform vec3 uA, uB, uC, uL, uDunst; varying vec4 vR; varying float vD, vW;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; vec4 c = vec4(0.0);
  if (uArt == 0) { float k = smoothstep(0.42, 0.34, max(abs(q.x) * (1.15 - 0.3 * q.y), abs(q.y) * 0.86)), g = exp(-dot(q, q) * 4.5), fl = 0.85 + 0.15 * sin(uT * 3.0 + vR.x * 60.0); vec3 f = mix(vec3(1.0, 0.52, 0.2), uA, 0.35 * vR.z); c = vec4(f * (k * (1.35 - 0.55 * q.y) + g * 0.35) * fl, k * 0.85); }
  else if (uArt == 1) { float fl = sin(vW), x = abs(q.x), y = q.y - fl * 0.42 * x + 0.12 * x * x, k = smoothstep(0.13 * (1.0 - x) + 0.05, 0.02, abs(y)) * smoothstep(0.95, 0.85, x); k = max(k, smoothstep(0.2, 0.1, length(q * vec2(2.2, 1.0)))); c = vec4(uDunst * 0.05, 1.0) * k; }
  else { vec2 b = q - vec2(0.0, 0.25); float r = length(b * vec2(1.0, 0.88)) / 0.62, w = fwidth(r) * 1.3; vec3 f = mod(floor(atan(b.x, b.y + 1.35) * 9.0 + 20.0), 2.0) < 1.0 ? mix(uA, uB, step(0.5, vR.x)) : mix(uC, vec3(1.0, 0.96, 0.9), 0.6); float l = 0.5 + 0.6 * clamp(dot(vec3(b / 0.62, sqrt(max(0.0, 1.0 - r * r))), uL), 0.0, 1.0); f *= l + uN * 0.5; float k = smoothstep(1.0 + w, 1.0 - w, r), ko = step(abs(q.x), 0.11) * step(-0.92, q.y) * step(q.y, -0.70), se = step(abs(abs(q.x) - 0.11 - (q.y + 0.70) * 0.35), 0.018) * step(-0.70, q.y) * step(q.y, -0.30); c = vec4(f, 1.0) * k; c = mix(c, vec4(0.16, 0.09, 0.05, 1.0), max(ko, se * (1.0 - k))); }
  float k = uK * exp(-vD * uZ); if (max(max(c.r, c.g), max(c.b, c.a)) * k < 0.004) discard; gl_FragColor = c * k;
}`;

export class Zeichen {
  constructor(engine) { this.engine = engine; this.t = 0; this.da = new Map(); this.G = {}; this._r = new THREE.Vector3(); this._z = 0; }
  _geo(form, n) {
    const key = form + (n || ''); if (this.G[key]) return this.G[key]; let g; if (form === 'schild') g = new THREE.PlaneGeometry(2, 2); else if (form === 'scheibe') { g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); } else if (form === 'kuppel') { g = new THREE.SphereGeometry(1, 44, 14, 0, TAU, 0, Math.PI / 2); const P = g.attributes.position, V = g.attributes.uv; for (let i = 0; i < P.count; i++) V.setXY(i, P.getX(i) * 0.5 + 0.5, P.getZ(i) * 0.5 + 0.5); } else if (form === 'rohr') { g = new THREE.CylinderGeometry(1, 1, 2.3, 48, 1, true); g.translate(0, 1.15, 0); }
    else if (form === 'punkte') { g = new THREE.BufferGeometry(); const R = new Float32Array(n * 4); for (let i = 0; i < R.length; i++) R[i] = (i * 0.754877 + Math.sin(i * 12.9898 + 1) * 0.5 + 9) % 1; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 4)); }
    else { const N = form === 'band' ? 60 : 150, P = [], U = [], I = []; for (let i = 0; i <= N; i++) { const t = i / N; for (const s of [0, 1]) { if (form === 'band') { const x = (t - 0.5) * 2; P.push(x, (s - 0.5) * 0.9, 0.24 * Math.sin(t * 7.3) + 0.12 * Math.sin(t * 17)); U.push(t, s); } else { const w = t * TAU * 3.4, r = 1 - 0.72 * t; P.push(Math.cos(w) * r, t * 2.5 + (s - 0.5) * 0.26, Math.sin(w) * r); U.push(t, s); } } if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } } g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); }
    return (this.G[key] = g);
  }
  _mach(o, art) {
    const g = (o.g ||= genre(o.genre)), A = ART[art]; if (!A) return null; const f = (h, L, C) => { const c = [0, 0, 0]; oklch(L, C, h, c); return { value: new THREE.Vector3(...c) }; }, h = g.h, sp = Math.min(1.3, g.ch), klein = this.engine.level === 'low';
    const U = { uArt: { value: A.nr }, uT: { value: 0 }, uK: { value: 0 }, uN: atmo.uNight, uZ: { value: 0.00017 }, uA: f(A.nr === 9 && A.form === 'schild' ? 0.2 : art === 'eis' ? 0.44 : h[0], 0.78, 0.13 * sp), uB: f(h[1] ?? h[0], 0.7, 0.14 * sp), uC: f(h[2] ?? h[0], 0.86, 0.09 * sp), uL: { value: new THREE.Vector3(0, 0, 1) }, uDunst: atmo.uFogColor, uG: { value: o.R * A.g }, uHoch: { value: o.R * 2.4 }, uH: { value: 800 } };
    const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: A.form === 'punkte' ? PUNKT_V : FORM_V, fragmentShader: A.form === 'punkte' ? PUNKT_F : FORM_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    const geo = this._geo(A.form, A.form === 'punkte' ? (klein ? Math.ceil(A.n * 0.5) : A.n) : 0), m = A.form === 'punkte' ? new THREE.Points(geo, mat) : new THREE.Mesh(geo, mat); m.renderOrder = 5; m.frustumCulled = false; this.engine.scene.add(m); return { o, A, m, U, k: 0, dreh: (o.x * 0.013 + o.z * 0.007) % TAU };
  }
  _weg(Z) { this.engine.scene.remove(Z.m); Z.m.material.dispose(); }

  /** @param {object[]} nah [Abstand zum Rand, Ort], nächste zuerst */
  update(dt, cam, nah, hoehe) {
    // Eine Mischung aus zwei Genres trägt beide Zeichen
    this.t += dt; if ((this._z -= dt) < 0) { this._z = 0.7; const soll = nah.filter(([d, o]) => d < WEIT && ART[o.genre?.a]).slice(0, this.engine.level === 'low' ? 3 : MAX).map((x) => x[1]); for (const o of soll) for (const art of [o.genre.a, o.genre.b]) if (ART[art] && !this.da.has(o.id + art)) this.da.set(o.id + art, this._mach(o, art)); for (const Z of this.da.values()) Z.soll = soll.includes(Z.o); }
    const px = cam.position.x, pz = cam.position.z, nacht = atmo.uNight.value, H = (this.engine.renderHeight || 800) / (2 * Math.tan((cam.fov * Math.PI) / 360)), S = atmo.uSunDir.value;
    for (const [id, Z] of this.da) {
      const { o, A, m, U } = Z, R = o.R; Z.k += ((Z.soll ? 1 : 0) - Z.k) * (1 - Math.exp(-dt * 0.8)); if (!Z.soll && Z.k < 0.01) { this._weg(Z); this.da.delete(id); continue; }
      if (Z.y === undefined || Z.stand !== o.basis) { Z.y = hoehe(o.x, o.z); Z.stand = o.basis; } const dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz), y = Math.max(Z.y, 0) + A.y * R + (A.form === 'schild' && A.nr !== 3 ? 10 : 6), soll = Math.atan2(dx, dz); if (Z.w === undefined) Z.w = soll; else if (d > 0.8 * R) { let q = soll - Z.w; q -= TAU * Math.round(q / TAU); Z.w += Math.max(-0.3 * dt, Math.min(0.3 * dt, q)) + (Math.abs(q) > 1 ? q * dt : 0); }
      const w = Z.w, c = Math.cos(w), s = Math.sin(w), g = R * A.g, h = (A.hinter || 0) * R; U.uT.value = this.t; U.uK.value = Z.k * (A.tag + (1 - A.tag) * nacht) * (A.nah ? Math.min(1, Math.max(0, (d / R - 0.25) / 0.9)) : 1); U.uH.value = H; m.visible = U.uK.value > 0.01; m.position.set(o.x - s * h, y, o.z - c * h); U.uL.value.set(S.x * c - S.z * s, S.y, S.x * s + S.z * c);
      if (A.form === 'schild') { m.rotation.set(0, w, 0); m.scale.set(A.nr > 8 ? g * 0.9 : g, g, g); } else if (A.form === 'kuppel') m.scale.set(g, g * 0.72, g); else if (A.form === 'band') { m.rotation.set(0, w + 0.25 * Math.sin(Z.dreh), 0); m.scale.set(g, g * 0.55, g); } else if (A.form === 'rohr' || A.form === 'wendel') m.scale.set(g, R, g);
    }
  }
  dispose() { for (const Z of this.da.values()) this._weg(Z); this.da.clear(); for (const k in this.G) this.G[k].dispose(); this.G = {}; }
}
