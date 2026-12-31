// Die Muschel mit echter Haut: außen die Aufnahme einer Abalone, in der Schlucht rissiger Kalk in Schichten und Perlmutt von ihrer Innenseite.
// Dasselbe Relief, das man oben sieht, hört man auch (stoffe.js · RELIEF.schale). Aus der Nähe gehen die Fotos in feinere über, damit nie ein einzelner Bildpunkt groß im Bild steht.
//   Außenseite: Abby Crawford (Aufnahme), Eric Chadwick (Werkstoffe), CC BY 4.0, beschnitten · Kalk: Poly Haven, CC0
import * as THREE from '../../../vendor/three.min.js';
import { patchMaterial } from '../../render/atmosphere.js';
import { MASS } from '../muschel.js';
import { url } from './relief.js';
const U = {}; let geladen = null;
/** Alle sechs Bilder, einmal für die ganze Sitzung. Solange sie fehlen, steht ein Ton für sie da */
function bilder() {
  if (geladen) return geladen; const L = new THREE.TextureLoader(), leer = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; }; const hol = (k, n, farbe, w) => { U[k] = { value: farbe ? leer(150, 120, 98) : leer(128, 128, 255) }; return new Promise((ja) => L.load(url(n), (t) => { t.colorSpace = farbe ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = w ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 8; U[k].value = t; ja(true); }, undefined, () => ja(false))); };
  return (geladen = Promise.all([hol('tGsS', 'schale.webp', true), hol('tGsSN', 'schale-n.webp', false), hol('tGsK', 'kalk.webp', true, 1), hol('tGsKN', 'kalk-n.webp', false, 1), hol('tGsP', 'perl.webp', true, 1), hol('tGsPN', 'perl-n.webp', false, 1)]));
}
export const bereit = () => bilder();
/** @param {object} raum uKRaum aus kerbe.js: wie viel Himmel die Schlucht sieht */
export function fotoschale(raum) {
  bilder(); return patchMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0 }), {
    key: 'inf-fotoschale', uniforms: { uKRaum: raum, ...U }, vertexPars: 'attribute float aHim; varying vec3 vK; varying float vHim; varying vec3 vKN; varying vec3 vKX; varying vec3 vKZ;', vertexBegin: '#include <begin_vertex>\nvK = position; vHim = aHim; vKN = normal; vKX = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0)); vKZ = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));',
    fragmentPars: `varying vec3 vK; varying float vHim; varying vec3 vKN, vKX, vKZ; uniform float uKRaum; uniform sampler2D tGsS, tGsSN, tGsK, tGsKN, tGsP, tGsPN;
float gsH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gsN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(mix(gsH(i), gsH(i + vec3(1,0,0)), f.x), mix(gsH(i + vec3(0,1,0)), gsH(i + vec3(1,1,0)), f.x), f.y), mix(mix(gsH(i + vec3(0,0,1)), gsH(i + vec3(1,0,1)), f.x), mix(gsH(i + vec3(0,1,1)), gsH(i + vec3(1,1,1)), f.x), f.y), f.z); }`,
    fragmentColor: `{ float px = max(length(dFdx(vK)), length(dFdy(vK))); vec3 n0 = normalize(vKN); float steil = 1.0 - abs(n0.y), nah = 1.0 - smoothstep(0.03, 0.16, px);
  // Außenseite: das Foto von oben aufgelegt
  vec2 su = vec2(0.5 + ${(0.485 / MASS.a).toFixed(6)} * vK.x, 0.5 - ${(0.485 / MASS.b).toFixed(6)} * (vK.z + 6.0)); vec3 c = texture2D(tGsS, su).rgb, sn = texture2D(tGsSN, su).xyz * 2.0 - 1.0; vec3 d = vec3(sn.x, 0.0, -sn.y) / max(0.35, sn.z) * 0.9; float r = 0.58; if (n0.y < -0.05) { c = mix(texture2D(tGsP, vK.xz / 46.0).rgb, c, 0.15); d *= 0.1; r = 0.3; }
  if (nah > 0.0) {
    // Kalk von drei Seiten. Die Schichten stehen für Jahre: helle Blätter, dunkle Häutchen
    vec3 w = pow(abs(n0), vec3(4.0)); w /= w.x + w.y + w.z; vec3 q = vK / 3.4; vec3 kx = texture2D(tGsK, q.zy).rgb, ky = texture2D(tGsK, q.xz).rgb, kz = texture2D(tGsK, q.xy).rgb, k = kx * w.x + ky * w.y + kz * w.z; vec3 nx = texture2D(tGsKN, q.zy).xyz * 2.0 - 1.0, ny = texture2D(tGsKN, q.xz).xyz * 2.0 - 1.0, nz = texture2D(tGsKN, q.xy).xyz * 2.0 - 1.0; vec3 kd = vec3(0.0, nx.y, nx.x) * w.x + vec3(ny.x, 0.0, ny.y) * w.y + vec3(nz.xy, 0.0) * w.z;
    float zug = 1.9 * gsN(vK * vec3(0.34, 0.5, 0.34)) + 0.5 * gsN(vK * vec3(1.2, 2.2, 1.2)), lagen = vK.y * (2.1 + 0.5 * gsN(vec3(vK.y * 0.5, 3.0, 7.0))) + zug, nr = floor(lagen), im = lagen - nr, art = fract(sin(nr * 12.9898) * 43758.5453), haut = 0.05 + 0.14 * art * art, blatt = (1.0 - smoothstep(haut, haut + 0.06 + 0.4 * px, im)) * smoothstep(0.3, 0.6, gsN(vK * vec3(0.9, 0.3, 0.9) + nr));
    vec3 ton = mix(mix(vec3(0.86, 0.72, 0.60), vec3(1.10, 1.0, 0.88), art), vec3(0.86, 0.58, 0.46), step(0.8, art)); vec3 wand = k * mix(vec3(1.0), ton, 0.75) * mix(1.0, 0.36, blatt * smoothstep(0.2, 0.55, steil)); kd.y -= 0.5 * blatt * steil;
    // Im Grund liegt das Perlmutt frei
    float tiefe = clamp(-(vK.y + 1.5) / 5.0, 0.0, 1.0) * (1.0 - smoothstep(0.32, 0.72, steil)); vec2 pu = vK.xz / 5.2; vec3 p = texture2D(tGsP, pu).rgb, pn = texture2D(tGsPN, pu).xyz * 2.0 - 1.0; vec3 blick = normalize(cameraPosition - vTerraWPos); float f = 1.0 - abs(dot(normalize(vTerraN), blick)); p = mix(p, vec3(dot(p, vec3(0.3, 0.55, 0.15))) * vec3(1.32, 1.2, 1.16), 0.62); p *= 0.92 + 0.16 * cos(6.2832 * (vec3(0.02, 0.36, 0.7) + 0.8 * f + 0.45 * p.g + 0.1 * gsN(vK * 0.8)));
    float gt = smoothstep(0.25, 0.75, tiefe + 0.5 * (k.g - 0.4)); vec3 grund = mix(wand, p * vec3(1.02, 0.97, 0.95), gt); vec3 gd = mix(kd, vec3(pn.x, 0.0, -pn.y) * 0.8, gt); c = mix(c, grund, nah); d = mix(d, gd, nah); r = mix(r, mix(0.86, 0.26, gt), nah);
  }
  diffuseColor.rgb = c * mix(0.5, 1.0, vHim); tNormalW = (vKX * d.x + vec3(0.0, 1.0, 0.0) * d.y + vKZ * d.z) * 0.9; tRough = r; tMetal = 0.0; tSkyVis = vHim * uKRaum; }`,
  });
}
