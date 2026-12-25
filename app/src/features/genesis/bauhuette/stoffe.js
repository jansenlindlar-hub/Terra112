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

export const NLAMPEN = 6;
/** Von den sechzehn eingescannten Oberflächen braucht die Bauhütte oben elf */
const OBEN = ['fels', 'fels2', 'wurzel', 'erde', 'putz', 'dielen', 'bretter', 'holz', 'marmor', 'stoff', 'eisen'];

const ATTR = /* glsl */ `
attribute vec4 aC, aS, aB; uniform float uBau, uFl; uniform vec4 uNabe; varying vec3 vC, vT; varying vec4 vS; varying vec3 vU;
float bh(vec3 p) { p = fract(p * 0.1031 + 0.071); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
/** Wo ist dieses Stück gerade? Es steigt neben der Baustelle aus dem Boden, fliegt in einem Bogen heran und setzt sich */
vec3 bauOrt(vec3 p, vec3 n, float uhr) {
  float L = aS.x; vec3 z = aB.xyz; vec3 up = abs(n.y) > 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), T = normalize(cross(up, n)), B = cross(n, T), d = p - z; vU = vec3(dot(d, T) + bh(z) * 9.0, dot(d, B) + bh(z.zxy + 3.0) * 9.0, 0.0); vT = T; vC = aC.rgb * aC.rgb; vS = vec4(L > 63.5 ? L - 64.0 : L, aS.yzw / 255.0); if (vS.x < 15.5 && vS.y > 0.8) { vU.x = vS.z * 6.28318 * length(d.xz) + bh(z) * 9.0; vS.z = 0.5; }
  if (L > 63.5) { float w = uhr * 0.45, c = cos(w), s = sin(w); vec2 q = p.xy - uNabe.xy; p.xy = uNabe.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c); }
  else if (vS.x > 22.5 && vS.x < 23.5) { float k = vS.y; p += n * (sin(uhr * 2.6 + k * 5.0 + z.x) * 0.16 + sin(uhr * 4.3 + k * 9.0) * 0.05) * k; p.y += sin(uhr * 1.7 + k * 3.0 + z.z) * 0.07 * k; }
  else if (vS.x > 23.5 && vS.x < 24.5) { float k = clamp((p.y - z.y + 0.5) * 0.25, 0.0, 1.2); p.xz += vec2(sin(uhr * 1.2 + z.x * 0.7 + p.y * 0.6), cos(uhr * 1.05 + z.z * 0.6)) * 0.055 * k * k; }
  if (aB.w >= 0.0 && uBau < 5.0) { float k = clamp((uBau - aB.w) / uFl, 0.0, 1.0); vU.z = step(0.9999, k) * exp(-(uBau - aB.w - uFl) / uFl * 0.9);
    if (k < 1.0) { float e = 1.0 - pow(1.0 - k, 2.6), h1 = bh(z + 1.7), h2 = bh(z.yzx + 5.1), a = (1.0 - e) * (1.5 + 3.0 * h1); vec3 ax = normalize(vec3(h1 - 0.5, h2 - 0.3, bh(z.zyx) - 0.5) + 1e-4), q = p - z; q = q * cos(a) + cross(ax, q) * sin(a) + ax * dot(ax, q) * (1.0 - cos(a)); vec2 r = normalize(z.xz + vec2(h1 - 0.5, h2 - 0.5) * 6.0 + 1e-3) * (length(z.xz) + 2.0 + 5.0 * h2); vec3 s = vec3(r.x, -0.8, r.y); p = mix(s, z, e) + q * smoothstep(0.0, 0.12, k) + vec3(0.0, sin(k * 3.14159) * (1.2 + 2.2 * h1), 0.0); vU.z = 1.0; } }
  return p;
}
`;

/** Was ein Bildpunkt eines Bauwerks ist: Farbe, Verdeckung, Rauheit, Metall, Neigung, eigenes Leuchten */
const WERK = /* glsl */ `
uniform float uMoos, uGlut; uniform vec3 uMitt[16]; uniform float uWeit[16];
float wh(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float wn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(wh(i), wh(i + vec3(1, 0, 0)), f.x), mix(wh(i + vec3(0, 1, 0)), wh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(wh(i + vec3(0, 0, 1)), wh(i + vec3(1, 0, 1)), f.x), mix(wh(i + vec3(0, 1, 1)), wh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void werk(vec3 w, vec3 N, vec3 V, vec3 T, float dist, float uhr, out vec3 al, out float ao, out float ra, out float me, out vec3 n, out vec3 em) {
  float L = floor(vS.x + 0.5), g = vS.y; T = normalize(T - N * dot(T, N)); vec3 B = cross(N, T); al = vC; ao = 1.0; ra = 0.85; me = 0.0; n = N; em = vec3(0.0);
  vec2 K = vS.zw, u = vU.xy, dx = dFdx(u), dy = dFdy(u); float px = max(length(dx), length(dy)), gross = wn(w * 0.31), mittel = wn(w * 1.9);
  if (L < 15.5 || (L > 22.5 && L < 23.5)) { // eingescannte Oberfläche
    float lg = L > 20.0 ? 12.0 : L, wt = uWeit[int(lg)]; vec2 t = u / wt; if (lg > 6.5 && lg < 9.5) t = t.yx; vec4 A = textureGrad(tFa, vec3(t, LN(lg)), dx / wt, dy / wt), F = textureGrad(tFo, vec3(t, LN(lg)), dx / wt, dy / wt); vec3 c = A.rgb * A.rgb; vec3 rel = c / max(uMitt[int(lg)], vec3(0.004)); float le = dot(rel, vec3(0.3333)); al = vC * mix(vec3(le), rel, 0.4); al *= 0.92 + 0.16 * gross; ao = mix(1.0, A.a, 0.9); ra = clamp(F.b, 0.25, 1.0); vec2 nei = F.xy * 2.0 - 1.0; if (lg > 6.5 && lg < 9.5) nei = nei.yx; float st = 1.25 * smoothstep(60.0, 8.0, dist);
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
  else { al = vC * (0.86 + 0.25 * mittel); ra = 0.7; }
  em += vec3(1.0, 0.62, 0.26) * vU.z * 0.55 * (0.5 + 0.5 * mittel) * vC;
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
const eigen = (gem, W) => ({ ...gem, uBau: { value: 0 }, uFl: { value: 0.02 }, uNabe: { value: new THREE.Vector4() }, uFuss: { value: W.y || 0 } });
/** Mittlere Helligkeit je Lage in der Reihenfolge der sechzehn */
function mittel16(V, namen) { const o = v3(16); for (let i = 0; i < 16; i++) o[i].setScalar(0.2); const L = ['fels', 'fels2', 'wurzel', 'erde', 'quader', 'ziegel', 'putz', 'dielen', 'bretter', 'holz', 'fliesen', 'marmor', 'stoff', 'eisen', 'rost', 'tapete']; namen.forEach((n, i) => { const m = V.mitt[i]; if (m) o[L.indexOf(n)].set(...m); }); return o; }

/** Der Stoff für die Oberwelt: gleiches Licht, gleicher Dunst wie alles andere dort, nachts dazu die Fackeln des Bauwerks */
export function obenStoff(V) {
  const gem = { tFa: { value: V.farbe }, tFo: { value: V.form }, uMitt: { value: mittel16(V, OBEN) }, uWeit: { value: WEITE.slice() }, uMoos: { value: 0.5 }, uGlut: { value: 0 }, uUhrB: { value: 0 }, uLa: { value: v4(NLAMPEN) }, uLf: { value: v3(NLAMPEN) } };
  const mach = (U, side) => patchMaterial(base({ side, roughness: 0.85 }), { key: `gen-bau-${side === THREE.DoubleSide ? 2 : 1}`, uniforms: U, vertexPars: ATTR + 'uniform float uUhrB;\n', vertexBegin: 'vec3 transformed = bauOrt(position, normalize(normal), uUhrB);\nvT = mat3(modelMatrix) * vT;\n', fragmentPars: `precision highp sampler2DArray;\n${LNO}uniform sampler2DArray tFa, tFo; uniform float uFuss, uUhrB; uniform vec4 uLa[${NLAMPEN}]; uniform vec3 uLf[${NLAMPEN}]; varying vec3 vC, vT, vU; varying vec4 vS;\n${WERK}`,
    fragmentColor: /* glsl */ `{ vec3 bN = normalize(vTerraN), bV = cameraPosition - vTerraWPos, al, n, em; float dist = length(bV), ao, ra, me; bV /= dist;${side === THREE.DoubleSide ? ' if (!gl_FrontFacing) bN = -bN;' : ''} werk(vTerraWPos, bN, bV, vT, dist, uUhrB, al, ao, ra, me, n, em);
  for (int i = 0; i < ${NLAMPEN}; i++) { vec4 q = uLa[i]; if (q.w <= 0.0) continue; vec3 l = q.xyz - vTerraWPos; float d = length(l); if (d < q.w) em += al * uLf[i] * max(0.0, dot(n, l / d) * 0.85 + 0.15) * pow(1.0 - d / q.w, 1.6) / (0.7 + d * d * 0.09); }
  diffuseColor.rgb = al * ao; tRough = ra; tMetal = me; tNormalW = n - bN; totalEmissiveRadiance += em; }\n` });
  return { gem, bau(W) { const U = eigen(gem, W); return { U, stein: mach(U, THREE.FrontSide), tuch: mach(U, THREE.DoubleSide) }; } };
}

/** Der Stoff für die Tiefe: dieselben Steine im Licht der Unterwelt. L: gemeinsame Lichtwerte (unten/licht.js) */
export function untenStoff(L, stufe) {
  const gem = { ...L, uMitt: { value: v3(16) }, uWeit: { value: WEITE.slice() }, uMoos: { value: 0.35 }, uGlut: { value: 1 } }; [[0.1, 0.095, 0.085], [0.13, 0.11, 0.09], [0.09, 0.07, 0.05], [0.07, 0.05, 0.035], [0.12, 0.11, 0.1], [0.16, 0.08, 0.055], [0.3, 0.28, 0.25], [0.12, 0.075, 0.045], [0.1, 0.075, 0.055], [0.12, 0.07, 0.04], [0.3, 0.3, 0.28], [0.4, 0.38, 0.36], [0.12, 0.1, 0.1], [0.09, 0.085, 0.08], [0.14, 0.07, 0.04], [0.2, 0.17, 0.12]].forEach((m, i) => gem.uMitt.value[i].set(...m));
  const D = { SCHATTEN: stufe === 'high' ? 10 : 6, STRAHLEN: 6, NEBEL: '1.0' }, mach = (U, side) => new THREE.ShaderMaterial({ uniforms: U, side, defines: { ...D }, vertexShader: `${ATTR}uniform float uT; varying vec3 vW, vN; void main() { vec3 p = bauOrt(position, normalize(normal), uT); vT = mat3(modelMatrix) * vT; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `${LICHT}\n#define LN(L) (L)\nuniform float uFuss; varying vec3 vC, vT, vU, vW, vN; varying vec4 vS;\n${WERK}\nvoid main() { vec3 G = normalize(vN), V = cameraPosition - vW, al, n, em; float dist = length(V), ao, ra, me; V /= dist; ${side === THREE.DoubleSide ? 'if (!gl_FrontFacing) G = -G; ' : ''}werk(vW, G, V, vT, dist, uT, al, ao, ra, me, n, em); al *= 0.72; gl_FragColor = vec4(beleuchte(al * ao, n, G, ra, mix(0.04, 0.6, me), ao, em, vW), 1.0); }` });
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
