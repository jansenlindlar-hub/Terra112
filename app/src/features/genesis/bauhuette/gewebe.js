// Das Gewebe der Dinge: feine Oberflächen, die niemand eingescannt hat, aus Regeln gewoben.
//
// Die sechzehn Fotos im Vorrat (assets/library/unten) zeigen Fels, Bretter, Erde und Tuch. Behauener Kalkstein, Horn in Schichten,
// die Haut einer Schildkröte, geschmiedetes Eisen und Flechten sind nicht darunter. Sie werden hier einmal von der Grafikkarte
// gerechnet (acht Bilder, zusammen wenige Millisekunden auf einem Telefon) und liegen danach wie Fotos im Speicher: kachelbar,
// mit Mip-Stufen, darum ohne Flimmern in der Ferne, und für alle Bauwerke und Wesen gemeinsam ein einziger Stapel.
//
// Ein Bildpunkt trägt vier Zahlen: Neigung quer, Neigung längs, Höhe, Maske. Was die Maske bedeutet, steht bei jeder Lage.
// Dazu ein kleiner Würfel aus Rauschen (64³). Ein Abruf ersetzt darin vier gerechnete Rauschwerte und wird in der Ferne von
// selbst glatt.

import * as THREE from '../../../../vendor/three.min.js';
import { makeArray, nextFrame } from '../../../render/materials/city-library.js';
import { packung, packStapel, leseGepackt, legeGepackt } from './flaechenstapel.js';

/** Lagen im Stapel */
export const GW = { kalk: 0, holz: 1, eisen: 2, horn: 3, reptil: 4, haut: 5, moos: 6, bruch: 7, schuppenF: 8, hautF: 9, fellF: 10, federF: 11 };
export const NGW = 12;
/** Diese Lagen sind Fotos: die Flanke eines Barsches, Schweinehaut mit Borsten, Ziegenfell, Hühnerfedern (tools/haut). Fehlt eines, bleibt die Lage glatt */
const FOTOS = [[8, 'schuppen'], [9, 'haut'], [10, 'fell'], [11, 'feder']], HAUT = new URL('../../../../assets/library/haut/', import.meta.url);

const FRAG = /* glsl */ `precision highp float; precision highp int; in vec2 vQ; out vec4 aus; uniform int uL; uniform float uS;
uint mi(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float h1(ivec2 p, int per, int k) { p = ((p % per) + per) % per; return float(mi(uint(p.x) * 73856093u ^ uint(p.y) * 19349663u ^ uint(k) * 83492791u) >> 8) / 16777216.0; }
vec2 h2(ivec2 p, int per, int k) { return vec2(h1(p, per, k), h1(p, per, k + 57)); }
/** Rauschen, kachelbar mit der Periode per */
float r1(vec2 x, int per, int k) { vec2 f = fract(x); ivec2 i = ivec2(floor(x)); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h1(i, per, k), h1(i + ivec2(1, 0), per, k), f.x), mix(h1(i + ivec2(0, 1), per, k), h1(i + ivec2(1, 1), per, k), f.x), f.y); }
/** Getrennte Perioden in x und y, für Fasern */
float h1b(ivec2 p, ivec2 per, int k) { p = ((p % per) + per) % per; return float(mi(uint(p.x) * 73856093u ^ uint(p.y) * 19349663u ^ uint(k) * 83492791u) >> 8) / 16777216.0; }
float r2(vec2 x, ivec2 per, int k) { vec2 f = fract(x); ivec2 i = ivec2(floor(x)); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1b(i, per, k), h1b(i + ivec2(1, 0), per, k), f.x), mix(h1b(i + ivec2(0, 1), per, k), h1b(i + ivec2(1, 1), per, k), f.x), f.y); }
float fb(vec2 u, int n, int okt, int k) { float a = 0.5, s = 0.0, g = 0.0; for (int o = 0; o < okt; o++) { s += a * r1(u * float(n), n, k + o); g += a; a *= 0.5; n *= 2; } return s / g; }
/** Zellen: nächster und zweitnächster Kern, Kennzahl des nächsten, Weg dorthin */
vec4 zell(vec2 u, int n, float wild, int k, out vec2 weg) { vec2 x = u * float(n), f = fract(x); ivec2 i = ivec2(floor(x)); float a = 9.0, b = 9.0, id = 0.0; weg = vec2(0.0); for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { ivec2 q = ivec2(z, y); vec2 c = vec2(q) + 0.5 + wild * (h2(i + q, n, k) - 0.5) - f; float d = dot(c, c); if (d < a) { b = a; a = d; id = h1(i + q, n, k + 9); weg = c; } else if (d < b) b = d; } return vec4(sqrt(a), sqrt(b), id, 0.0); }
/** Abstand zur Grenze zwischen zwei Zellen */
float grenze(vec2 u, int n, float wild, int k, out float id) { vec2 x = u * float(n), f = fract(x), m = vec2(0.0); ivec2 i = ivec2(floor(x)), mi2 = ivec2(0); float a = 9.0; for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { ivec2 q = ivec2(z, y); vec2 c = vec2(q) + 0.5 + wild * (h2(i + q, n, k) - 0.5) - f; float d = dot(c, c); if (d < a) { a = d; m = c; mi2 = q; id = h1(i + q, n, k + 9); } } float r = 9.0; for (int y = -2; y <= 2; y++) for (int z = -2; z <= 2; z++) { ivec2 q = mi2 + ivec2(z, y); vec2 c = vec2(q) + 0.5 + wild * (h2(i + q, n, k) - 0.5) - f, d = c - m; if (dot(d, d) > 1e-5) r = min(r, dot(0.5 * (m + c), normalize(d))); } return r; }
float grat(float x) { return 1.0 - abs(2.0 * x - 1.0); }

/** Höhe 0…1 und Maske */
vec2 hoehe(vec2 u) {
  vec2 w; float id;
  if (uL == 0) { // behauener Kalkstein, 1 m: sanfte Wellen, Spuren des Flacheisens in wechselnder Richtung, Poren, Muschelbruch. Maske: Poren und Löcher
    float h = 0.55 + 0.26 * (fb(u, 3, 4, 1) - 0.5); vec4 z = zell(u, 5, 0.9, 20, w); float a = 0.6 + (z.z - 0.5) * 0.9, c = cos(a), s = sin(a); vec2 q = vec2(u.x * c + u.y * s, u.y * c - u.x * s); float hieb = grat(r1(vec2(q.x * 9.0, q.y * 64.0) + z.z * 31.0, 4096, 31)) * smoothstep(0.02, 0.2, z.y - z.x); h += 0.075 * hieb * smoothstep(0.35, 0.7, fb(u, 4, 2, 41));
    vec4 p1 = zell(u, 26, 1.0, 50, w), p2 = zell(u, 70, 1.0, 60, w); float g1 = step(0.83, p1.z) * smoothstep(0.2 + 0.28 * fract(p1.z * 17.0), 0.06, p1.x + 0.12 * (r1(u * 120.0, 120, 70) - 0.5)), g2 = step(0.76, p2.z) * smoothstep(0.34, 0.1, p2.x); h -= 0.27 * g1 + 0.1 * g2; h += 0.08 * (fb(u, 60, 3, 80) - 0.5);
    float ri = abs(fb(u + 0.05 * fb(u, 6, 2, 90), 4, 4, 91) - 0.5), riss = smoothstep(0.012, 0.0, ri) * smoothstep(0.5, 0.75, fb(u, 3, 2, 99)); h -= 0.2 * riss; return vec2(h, clamp(max(g1, 0.6 * g2) + riss, 0.0, 1.0));
  }
  if (uL == 1) { // Holz, längs x 1,6 m, quer y 0,4 m: Jahresringe im Fladerschnitt, Äste, Trockenrisse. Maske: dunkles Spätholz und Risse
    vec2 v = u; float k0 = 0.0; for (int i = 0; i < 3; i++) { vec2 c = vec2(h1(ivec2(i, 3), 99, 5), h1(ivec2(i, 7), 99, 6)), d = fract(u - c + 0.5) - 0.5; d *= vec2(4.0, 1.0); float l = length(d * vec2(1.0, 4.0)); float e = exp(-l * l * 14.0); v.y += d.y * e * 1.6; k0 = max(k0, smoothstep(0.17, 0.1, l)); }
    float y = v.y * 26.0 + 2.6 * r2(u * vec2(3.0, 4.0), ivec2(3, 4), 8) + 0.9 * r2(u * vec2(9.0, 12.0), ivec2(9, 12), 9); y = v.y * 26.0 + (y - v.y * 26.0); float f = fract(y), sp = smoothstep(0.45, 0.92, f) * smoothstep(1.0, 0.95, f); float faser = r2(u * vec2(14.0, 220.0), ivec2(14, 220), 11) * 0.6 + r2(u * vec2(40.0, 420.0), ivec2(40, 420), 12) * 0.4;
    float ri = r2(u * vec2(5.0, 38.0) + vec2(0.0, 0.7 * r2(u * vec2(11.0, 6.0), ivec2(11, 6), 14)), ivec2(5, 38), 13), riss = smoothstep(0.055, 0.0, abs(ri - 0.5)) * smoothstep(0.58, 0.74, r2(u * vec2(4.0, 19.0), ivec2(4, 19), 15)); float h = 0.62 - 0.16 * sp + 0.2 * (faser - 0.5) - 0.42 * riss - 0.08 * k0; return vec2(h, clamp(0.55 * sp + 0.22 * (1.0 - faser) + riss + 0.42 * k0, 0.0, 1.0));
  }
  if (uL == 2) { // geschmiedetes Eisen, 0,6 m: flache Hammerschläge, Narben. Maske: wo der Rost zuerst sitzt
    vec4 a = zell(u, 9, 0.8, 100, w), b = zell(u + 0.37, 6, 0.9, 110, w); float h = 0.5 + 0.2 * smoothstep(0.0, 0.75, a.x) + 0.14 * smoothstep(0.0, 0.8, b.x); float n = fb(u, 5, 5, 120); vec4 p = zell(u, 64, 1.0, 130, w); float ro = smoothstep(0.42, 0.68, n + 0.12 * (fb(u, 40, 2, 135) - 0.5)); h += 0.09 * (fb(u, 48, 3, 140) - 0.5) * (0.3 + 1.4 * ro) - 0.14 * step(0.7, p.z) * smoothstep(0.4, 0.1, p.x) * ro; return vec2(h, n);
  }
  if (uL == 3) { // Horn, längs y 0,5 m Wachstum: Zuwachsränder wie Stufen, feine Längsriefen, Kratzer. Maske: helle, durchscheinende Streifen
    float y = u.y * 9.0 + 0.5 * r2(u * vec2(4.0, 3.0), ivec2(4, 3), 151) + 0.16 * r2(u * vec2(17.0, 5.0), ivec2(17, 5), 152); float i = floor(y), f = fract(y), st = smoothstep(0.0, 0.88, f) * smoothstep(1.0, 0.93, f), y2 = u.y * 41.0 + 0.8 * r2(u * vec2(6.0, 9.0), ivec2(6, 9), 153), f2 = fract(y2); float rie = r2(u * vec2(120.0, 5.0), ivec2(120, 5), 154), h = 0.42 + 0.26 * st + 0.06 * smoothstep(0.0, 0.8, f2) * smoothstep(1.0, 0.85, f2) + 0.07 * (rie - 0.5); vec4 k = zell(u, 7, 1.0, 160, w); float kr = smoothstep(0.03, 0.0, abs(dot(w, vec2(cos(k.z * 6.3), sin(k.z * 6.3))))) * step(0.6, k.z) * smoothstep(0.5, 0.2, k.x); h -= 0.09 * kr; return vec2(h, clamp(0.55 * r2(u * vec2(23.0, 2.0), ivec2(23, 2), 155) + 0.45 * st, 0.0, 1.0));
  }
  if (uL == 4) { // Haut einer Schildkröte, 0,6 m: ungleiche Schilde, dazwischen kleine Körner, tiefe Rillen. Maske: Rille
    float g = grenze(u + 0.018 * (vec2(fb(u, 9, 2, 201), fb(u, 9, 2, 205)) - 0.5), 9, 0.85, 200, id), b = smoothstep(0.02, 0.2, g), k2, g2 = grenze(u, 34, 0.9, 210, k2), kl = smoothstep(0.03, 0.24, g2), gross = step(0.4, id); float h = mix(0.1 + 0.34 * kl, 0.22 + 0.52 * b + 0.1 * smoothstep(0.1, 0.45, g) + 0.05 * (kl - 0.5), gross) * smoothstep(-0.02, 0.06, g) + 0.05 * (fb(u, 60, 2, 220) - 0.5); return vec2(h, 1.0 - mix(kl * 0.75, b, gross) * smoothstep(0.0, 0.05, g));
  }
  if (uL == 5) { // weiche Haut, 0,25 m: Fältchen kreuz und quer, Poren. Maske: Falte
    vec2 v = u + 0.03 * (vec2(fb(u, 5, 3, 251), fb(u, 5, 3, 255)) - 0.5); float g = grenze(v, 17, 0.95, 250, id), g2 = grenze(v + 0.31, 41, 1.0, 260, id), a = smoothstep(0.0, 0.16, g), b = smoothstep(0.0, 0.2, g2); vec4 p = zell(u, 52, 1.0, 270, w); float po = smoothstep(0.2, 0.05, p.x) * step(0.35, p.z); float h = 0.3 + 0.34 * a + 0.16 * b + 0.12 * fb(u, 6, 3, 280) - 0.18 * po; return vec2(h, clamp((1.0 - a) * 0.8 + 0.35 * (1.0 - b) + 0.5 * po, 0.0, 1.0));
  }
  if (uL == 6) { // Moos und Flechten, 0,8 m: kleine Polster. Maske: Krusten der Flechten mit ausgefranstem Rand
    vec4 a = zell(u, 24, 1.0, 300, w), b = zell(u + 0.21, 58, 1.0, 310, w); float h = 0.2 + 0.4 * smoothstep(0.75, 0.0, a.x) + 0.22 * smoothstep(0.75, 0.0, b.x) + 0.16 * fb(u, 90, 2, 320); vec4 k = zell(u + 0.03 * (vec2(fb(u, 24, 3, 331), fb(u, 24, 3, 335)) - 0.5) * 2.0, 6, 1.0, 330, w); float r = 0.16 + 0.34 * fract(k.z * 13.0), fl = step(0.3, k.z) * smoothstep(r, r - 0.09, k.x + 0.16 * (fb(u, 30, 3, 340) - 0.5)); fl *= 0.55 + 0.45 * smoothstep(r - 0.22, r - 0.05, k.x); return vec2(h, fl);
  }
  { // gebrochener Stein, 1,2 m: muschelige Flächen, die in Graten zusammenstoßen. Maske: Grate
    vec2 v = u + 0.05 * (vec2(fb(u, 4, 3, 401), fb(u, 4, 3, 405)) - 0.5); vec2 w1, w2; vec4 a = zell(v, 5, 0.95, 400, w1), b = zell(v + 0.43, 11, 1.0, 410, w2); vec2 n1 = vec2(fract(a.z * 7.0), fract(a.z * 13.0)) - 0.5, n2 = vec2(fract(b.z * 7.0), fract(b.z * 13.0)) - 0.5; float h = 0.5 - 0.42 * dot(w1, n1) + 0.16 * a.x * a.x - 0.17 * dot(w2, n2) + 0.12 * (fb(u, 14, 4, 420) - 0.5) + 0.05 * (fb(u, 70, 2, 430) - 0.5); return vec2(h, smoothstep(0.1, 0.0, a.y - a.x) * 0.7 + 0.4 * smoothstep(0.12, 0.0, b.y - b.x));
  }
}
void main() {
  // Neigung aus der Höhe: je Lage in echten Verhältnissen (Relieftiefe zu Kachelbreite)
  vec2 e = vec2(1.0 / uS, 0.0); vec2 m = hoehe(vQ); vec2 n = vec2(hoehe(vQ + e.xy).x - hoehe(vQ - e.xy).x, hoehe(vQ + e.yx).x - hoehe(vQ - e.yx).x) * uS * 0.5; float t[8] = float[8](0.024, 0.03, 0.03, 0.035, 0.05, 0.05, 0.045, 0.09); n *= t[uL]; if (uL == 1) n *= vec2(0.4, 0.55); n = n / sqrt(1.0 + dot(n, n)); aus = vec4(0.5 - 0.5 * n, clamp(m.x, 0.0, 1.0), clamp(m.y, 0.0, 1.0));
}`;
const VERT = 'precision highp float; in vec3 position; out vec2 vQ; void main() { vQ = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Webt den Stapel. Je Bild eine Lage, damit nichts stockt. @returns {Promise<THREE.DataArrayTexture>} */
async function webe(renderer, S) {
  const gl = renderer.getContext(), st = renderer.state, T = makeArray(renderer, S, NGW, false, Math.min(4, renderer.capabilities.getMaxAnisotropy())), rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uL: { value: 0 }, uS: { value: S } }, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false }), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const q = new THREE.Mesh(g, m), sz = new THREE.Scene(), ka = new THREE.Camera(); q.frustumCulled = false; sz.add(q);
  for (let i = 0; i < FOTOS[0][0]; i++) {
    const alt = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; m.uniforms.uL.value = i; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.render(sz, ka); st.bindFramebuffer(gl.FRAMEBUFFER, renderer.properties.get(rt).__webglFramebuffer); st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(T).__webglTexture); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 0, 0, S, S); st.unbindTexture(); renderer.setRenderTarget(alt); renderer.shadowMap.autoUpdate = auto; await nextFrame();
  }
  const B = await Promise.all(FOTOS.map(([, n]) => fetch(new URL(`${n}.webp`, HAUT)).then((r) => (r.ok ? r.blob() : null)).then((b) => b && createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: S, resizeHeight: S })).catch(() => null)));
  for (const [j, [i]] of FOTOS.entries()) { st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(T).__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); if (B[j]) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, B[j]); else gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(S * S * 4).map((_, k) => ((k & 3) === 3 ? 0 : 128))); B[j]?.close?.(); st.unbindTexture(); await nextFrame(); }
  st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(T).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); st.unbindTexture(); rt.dispose(); m.dispose(); g.dispose(); return T;
}

/** Liest das Gerät die Packung der Grafikkarte, liegen alle zwölf Lagen fertig in einer Datei (tools/haut/gewebe.py): 4 statt 16 MB, und beim Start muss nichts gewoben werden */
async function gepackt(renderer) {
  const r = await fetch(new URL('gewebe.astc', HAUT)); if (!r.ok) throw new Error(`HTTP ${r.status}`); const L = leseGepackt(await r.arrayBuffer()); if (L.length !== NGW) throw new Error('andere Lagen');
  const T = packStapel(renderer, L[0].kante, NGW, L[0].b, Math.min(4, renderer.capabilities.getMaxAnisotropy())); L.forEach((q, i) => legeGepackt(renderer, T, i, q)); return T;
}

/** Vier unabhängige Rauschwerte in einem Würfel, 16 Zellen je Kante, weich zwischen den Zellen */
export function rauschWuerfel() {
  const Z = 16, F = 4, N = Z * F, D = new Uint8Array(N * N * N * 4), G = new Float32Array(Z * Z * Z * 4); let s = 1234567; for (let i = 0; i < G.length; i++) { s = Math.imul(s ^ (s >>> 15), 2246822519) + 374761393; s ^= s >>> 13; G[i] = ((s >>> 0) % 65536) / 65535; }
  const w = Array.from({ length: F }, (_, i) => { const t = i / F; return t * t * (3 - 2 * t); }), id = (x, y, z) => ((((z % Z) + Z) % Z) * Z + (((y % Z) + Z) % Z)) * Z + (((x % Z) + Z) % Z); let o = 0;
  for (let z = 0; z < N; z++) { const k = z >> 2, c = w[z & 3]; for (let y = 0; y < N; y++) { const j = y >> 2, b = w[y & 3]; for (let x = 0; x < N; x++) { const i = x >> 2, a = w[x & 3], e = [id(i, j, k), id(i + 1, j, k), id(i, j + 1, k), id(i + 1, j + 1, k), id(i, j, k + 1), id(i + 1, j, k + 1), id(i, j + 1, k + 1), id(i + 1, j + 1, k + 1)]; for (let q = 0; q < 4; q++) { const v = (n) => G[e[n] * 4 + q], u = (v(0) * (1 - a) + v(1) * a) * (1 - b) + (v(2) * (1 - a) + v(3) * a) * b, t = (v(4) * (1 - a) + v(5) * a) * (1 - b) + (v(6) * (1 - a) + v(7) * a) * b; D[o++] = Math.round((u * (1 - c) + t * c) * 255); } } } }
  const T = new THREE.Data3DTexture(D, N, N, N); T.format = THREE.RGBAFormat; T.type = THREE.UnsignedByteType; T.wrapS = T.wrapT = T.wrapR = THREE.RepeatWrapping; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.unpackAlignment = 1; T.needsUpdate = true; return T;
}

let P = null, da = null;
/** Stapel und Würfel, einmal für alle. @returns {Promise<{ gw, ra }>} */
export function gewebe(renderer, stufe = 'medium') {
  return (P ||= (async () => { const ra = rauschWuerfel(); await nextFrame(); let gw; try { gw = (stufe !== 'low' && packung(renderer) ? await gepackt(renderer).catch((e) => { console.info('[genesis] Gewebe ungepackt:', String(e?.message || e)); return null; }) : null) || await webe(renderer, stufe === 'low' ? 256 : 512); } catch (e) { console.info('[genesis] Gewebe:', String(e?.message || e)); gw = new THREE.DataArrayTexture(new Uint8Array(NGW * 4).map((_, i) => ((i & 3) === 3 ? 0 : 128)), 1, 1, NGW); gw.needsUpdate = true; } return { gw, ra }; })()).then((V) => (da = V));
}
export function gewebeWeg() { da?.gw.dispose(); da?.ra.dispose(); da = null; P = null; }

/** Für den Bildpunkt: Rauschen aus dem Würfel. p in Zellen (wie wn früher), s: Maßstab schon darin; px: Weltgröße eines Bildpunkts mal Maßstab */
export const GEWEBE_GLSL = /* glsl */ `
uniform highp sampler2DArray tGw; uniform highp sampler3D tRa; float gPx;
/** Vier Rauschwerte an der Stelle p, s Zellen je Meter. In der Ferne von selbst glatt */
vec4 rau(vec3 p, float s) { return textureLod(tRa, p * (s * 0.0625), log2(max(s * gPx * 4.0, 1e-4))); }
`;
