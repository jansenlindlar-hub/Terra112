// Woraus die Bauhütte baut. Ein Stoff für alles: Stein, Holz, Dachziegel, Eis, Metall, Tuch, Laub und Glut stecken in einem
// einzigen Zeichenprogramm, damit eine ganze Burg mit einem Zug gemalt ist.
//
// Hier werden die Bilder geladen und die Stoffe gebaut. Wie sich jeder im Licht verhält, steht in oberflaeche.js, was niemand
// eingescannt hat, wird in gewebe.js gewoben.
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
import { NASS_GLSL } from '../../../render/nass.js';
import { ATTR, VARY, WERK } from './oberflaeche.js';
import { gewebe, gewebeWeg } from './gewebe.js';

export const NLAMPEN = 6;
/** Von den sechzehn eingescannten Oberflächen braucht die Bauhütte oben elf */
const OBEN = ['fels', 'fels2', 'wurzel', 'erde', 'putz', 'dielen', 'bretter', 'holz', 'marmor', 'stoff', 'eisen'];

const eins = (w) => { const t = new THREE.DataArrayTexture(new Uint8Array([...w, ...w]), 1, 1, 2); t.needsUpdate = true; return t; };
const leererWuerfel = () => { const t = new THREE.Data3DTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, 1); t.needsUpdate = true; return t; };
let P = null, da = null;
async function bild(u) { const b = await fetch(u).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }); if (typeof createImageBitmap === 'function') { try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { /* über ein Bild */ } } return new Promise((ja, nein) => { const m = new Image(), q = URL.createObjectURL(b); m.onload = () => { URL.revokeObjectURL(q); ja(m); }; m.onerror = () => nein(new Error('Bild')); m.src = q; }); }
async function lade(renderer, stufe) {
  if (!(await loadFiles('unten'))) throw new Error('Vorrat fehlt'); const S = stufe === 'high' ? 512 : stufe === 'medium' ? 384 : 256, gl = renderer.getContext(), st = renderer.state, an = Math.min(4, renderer.capabilities.getMaxAnisotropy()), V = { farbe: makeArray(renderer, S, OBEN.length, false, an), form: makeArray(renderer, S, OBEN.length, false, Math.min(2, an)), mitt: OBEN.map(() => [0.2, 0.2, 0.2]) }, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), lies = (m) => { g.clearRect(0, 0, S, S); g.drawImage(m, 0, 0, S, S); m.close?.(); return g.getImageData(0, 0, S, S).data; };
  const setz = (t, i, d) => { st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture); const q = st.pixelStorei ? (a, b) => st.pixelStorei(a, b) : (a, b) => gl.pixelStorei(a, b); q(gl.UNPACK_FLIP_Y_WEBGL, false); q(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); q(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); q(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); st.unbindTexture(); };
  for (let i = 0; i < OBEN.length; i++) { const [a, b, d] = await Promise.all(['c', 'f', 'h'].map((k) => bild(fileUrl('unten', OBEN[i], k)))), x = lies(a), y = lies(b), z = lies(d), A = new Uint8Array(S * S * 4), B = new Uint8Array(S * S * 4), m = [0, 0, 0]; for (let k = 0; k < A.length; k += 4) { A[k] = x[k]; A[k + 1] = x[k + 1]; A[k + 2] = x[k + 2]; A[k + 3] = z[k + 1]; B[k] = y[k]; B[k + 1] = y[k + 1]; B[k + 2] = y[k + 2]; B[k + 3] = z[k]; if (!(k & 63)) for (let q = 0; q < 3; q++) { const v = x[k + q] / 255; m[q] += v * (v * (v * 0.305306 + 0.682171) + 0.012523); } } V.mitt[i] = m.map((v) => (v * 16) / (S * S)); setz(V.farbe, i, A); setz(V.form, i, B); await nextFrame(); }
  for (const t of [V.farbe, V.form]) { st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); st.unbindTexture(); await nextFrame(); } return V;
}
/** Oberflächen für oben (einmal geladen, geteilt). Fehlen sie, bleibt alles einfarbig, aber gebaut */
export function steine(renderer, stufe = 'medium') { return (P ||= lade(renderer, stufe).catch((e) => { console.info('[genesis] Steine der Bauhütte:', String(e?.message || e)); return { farbe: eins([128, 128, 128, 230]), form: eins([128, 128, 200, 128]), mitt: OBEN.map(() => [0.25, 0.25, 0.25]) }; }).then(async (V) => { Object.assign(V, await gewebe(renderer, stufe)); return (da = V); })); }
export function steineWeg() { if (!da) { P = null; return; } da.farbe.dispose(); da.form.dispose(); gewebeWeg(); da = null; P = null; }

const LNO = '#define LN(L) ((L) < 3.5 ? (L) : (L) < 9.5 ? (L) - 2.0 : (L) - 3.0)\n', v3 = (n) => Array.from({ length: n }, () => new THREE.Vector3()), v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
/** Eigene Werte eines Bauwerks. gem: was alle teilen */
const eigen = (gem, W) => ({ ...gem, uBau: { value: 0 }, uFl: { value: 0.02 }, uAtem: { value: new THREE.Vector2() }, uGl: { value: v4(16) }, uInv: { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(-(W.d || 0))) }, uMass: { value: W.g?.was === 'plan' ? feinheit(W.g) : 1 }, uFuss: { value: W.y || 0 } });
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
  const gem = { tFa: { value: V.farbe }, tFo: { value: V.form }, tGw: { value: V.gw }, tRa: { value: V.ra }, uMitt: { value: mittel16(V, OBEN) }, uWeit: { value: WEITE.slice() }, uMoos: { value: 0.5 }, uGlut: { value: 0 }, uUhrB: { value: 0 }, uLa: { value: v4(NLAMPEN) }, uLf: { value: v3(NLAMPEN) } };
  const mach = (U, side) => patchMaterial(base({ side, roughness: 0.85 }), { key: `gen-bau-${side === THREE.DoubleSide ? 2 : 1}${ANSICHT}`, uniforms: U, vertexPars: ATTR + 'uniform float uUhrB;\n', vertexBegin: 'vec3 nB = normalize(normal), transformed = bauOrt(position, nB, uUhrB);\nvT = mat3(modelMatrix) * vT; objectNormal = nB;\n#ifndef FLAT_SHADED\nvNormal = normalize(normalMatrix * nB);\n#endif\n', fragmentPars: `${ANSICHT ? `#define ${ANSICHT}\n` : ''}#define OBEN\nprecision highp sampler2DArray;\n${NASS_GLSL}\n${LNO}uniform sampler2DArray tFa, tFo; uniform float uFuss, uUhrB; uniform vec4 uLa[${NLAMPEN}]; uniform vec3 uLf[${NLAMPEN}]; ${VARY}\n${WERK}`,
    fragmentColor: /* glsl */ `{ vec3 bN = normalize(vTerraN), bV = cameraPosition - vTerraWPos, al, n, em; float dist = length(bV), ao, ra, me; bV /= dist;${side === THREE.DoubleSide ? ' if (!gl_FrontFacing) bN = -bN;' : ''} werk(vTerraWPos, bN, bV, vT, dist, uUhrB, al, ao, ra, me, n, em);
  for (int i = 0; i < ${NLAMPEN}; i++) { vec4 q = uLa[i]; if (q.w <= 0.0) continue; vec3 l = q.xyz - vTerraWPos; float d = length(l); if (d < q.w) em += al * uLf[i] * max(0.0, dot(n, l / d) * 0.85 + 0.15) * pow(1.0 - d / q.w, 1.6) / (0.7 + d * d * 0.09); }
  diffuseColor.rgb = al * ao * mix(0.82, 1.0, vAo); tSkyVis = vAo; tRough = ra; tMetal = me; tNormalW = n - bN; totalEmissiveRadiance += em;${ANSICHT ? PRUEF : ''} }\n` });
  return { gem, bau(W) { const U = eigen(gem, W); return { U, stein: mach(U, THREE.FrontSide), tuch: mach(U, THREE.DoubleSide) }; } };
}

/** Der Stoff für die Tiefe: dieselben Steine im Licht der Unterwelt. L: gemeinsame Lichtwerte (unten/licht.js) */
export function untenStoff(L, stufe, renderer) {
  const gem = { ...L, tGw: { value: eins([128, 128, 128, 0]) }, tRa: { value: leererWuerfel() }, uMitt: { value: v3(16) }, uWeit: { value: WEITE.slice() }, uMoos: { value: 0.35 }, uGlut: { value: 1 } }; [[0.1, 0.095, 0.085], [0.13, 0.11, 0.09], [0.09, 0.07, 0.05], [0.07, 0.05, 0.035], [0.12, 0.11, 0.1], [0.16, 0.08, 0.055], [0.3, 0.28, 0.25], [0.12, 0.075, 0.045], [0.1, 0.075, 0.055], [0.12, 0.07, 0.04], [0.3, 0.3, 0.28], [0.4, 0.38, 0.36], [0.12, 0.1, 0.1], [0.09, 0.085, 0.08], [0.14, 0.07, 0.04], [0.2, 0.17, 0.12]].forEach((m, i) => gem.uMitt.value[i].set(...m));
  if (renderer) gewebe(renderer, stufe).then((V) => { gem.tGw.value = V.gw; gem.tRa.value = V.ra; });
  const D = { SCHATTEN: stufe === 'high' ? 10 : 6, STRAHLEN: 6, NEBEL: '1.0' }, mach = (U, side) => new THREE.ShaderMaterial({ uniforms: U, side, defines: { ...D }, vertexShader: `${ATTR}uniform float uT; varying vec3 vW, vN; void main() { vec3 nB = normalize(normal), p = bauOrt(position, nB, uT); vT = mat3(modelMatrix) * vT; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * nB); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `${LICHT}\n#define LN(L) (L)\nuniform float uFuss; varying vec3 vW, vN; ${VARY}\n${WERK}\nvoid main() { vec3 G = normalize(vN), V = cameraPosition - vW, al, n, em; float dist = length(V), ao, ra, me; V /= dist; ${side === THREE.DoubleSide ? 'if (!gl_FrontFacing) G = -G; ' : ''}werk(vW, G, V, vT, dist, uT, al, ao, ra, me, n, em); al *= 0.72; ao *= mix(0.36, 1.0, vAo); gl_FragColor = vec4(beleuchte(al * ao, n, G, ra, mix(0.04, 0.6, me), ao, em, vW), 1.0); }` });
  return { gem, bau(W) { const U = eigen(gem, W); return { U, stein: mach(U, THREE.FrontSide), tuch: mach(U, THREE.DoubleSide) }; } };
}

// ───────────────────────────────────────────────────────────── Feuer, Wasser, Rauch ──

const V_FUNKE = /* glsl */ `attribute vec4 aA, aK; uniform float uT, uGr, uNacht, uBau, uLicht; varying vec4 vF; varying float vA;
void main() { vec3 p = position; float art = aA.x, h = aA.y, u, k = 1.0, g = 0.2; vec3 c = aK.rgb; float a = 1.0; vA = art;
  if (art < 0.5) { float gr = step(0.2, art); u = fract(uT * (0.9 + 0.5 * h) * mix(1.0, 0.7, gr) + h * 7.0); p += vec3(sin(uT * 6.0 + h * 40.0) * 0.05 * u, u * mix(0.52, 1.55, gr), cos(uT * 5.0 + h * 30.0) * 0.05 * u) + vec3(aA.z, 0.0, aA.w) * (1.0 - u) * mix(0.07, 0.34, gr); g = mix(0.3, 0.72, gr) * (1.0 - u * 0.75); a = (1.0 - u) * smoothstep(0.0, 0.1, u) * 1.25; c = mix(c, vec3(1.0, 0.24, 0.05) * (c.r > 0.9 ? 1.0 : 0.0) + c * (c.r > 0.9 ? 0.0 : 1.0), u); }
  else if (art < 1.5) { g = 2.6; a = (0.1 + 0.3 * uNacht) * (0.9 + 0.1 * sin(uT * 9.0 + h * 20.0)); }                                                       // Schein um die Flamme
  else if (art < 2.5) { u = fract(uT * 0.62 + h); vec2 r = vec2(aA.z, aA.w) * (0.6 + 0.9 * u); p += vec3(r.x * u * 1.5, u * 2.6 - u * u * 4.4, r.y * u * 1.5); g = 0.13; a = 0.5 * smoothstep(1.0, 0.8, u) * uLicht; }
  else if (art < 3.5) { u = fract(uT * 0.07 + h); p += vec3(u * 4.0 + sin(u * 9.0 + h * 9.0) * 0.4, u * 8.0, sin(u * 7.0 + h * 5.0) * 0.6); g = 0.45 + 2.3 * u; a = 0.115 * smoothstep(0.0, 0.1, u) * (1.0 - u) * (1.0 - u * 0.4) * uLicht; }
  else { u = fract(uT * 0.05 + h); float w = h * 40.0 + uT * 0.3; p += vec3(cos(w) * (1.0 + 5.0 * aA.z), (u - 0.2) * 4.5, sin(w) * (1.0 + 5.0 * aA.z)); g = 0.16; a = sin(u * 3.14159) * (0.4 + 0.6 * sin(uT * 2.0 + h * 50.0)); }
  a *= step(aK.w, uBau); vF = vec4(c, a); vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uGr * g / max(-v.z, 0.1), 1.0, 220.0); }`;
const F_FUNKE = 'precision highp float; varying vec4 vF; varying float vA; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard; float a = vA > 0.5 && vA < 1.5 ? (1.0 - r) * (1.0 - r) * (0.10 + 1.15 * exp(-9.0 * r)) : 1.0 - r; a *= vF.a; gl_FragColor = vec4(vF.rgb * a * MAL, vA > 1.5 && vA < 3.5 ? a : 0.0); }';
/** Flammen, Springbrunnen, Rauch und Glühpunkte eines Bauwerks in einem Zug. lichter, punkte: aus dem Baukasten */
export function funken(lichter, punkte, mal = 1.6) {
  const p = [], a = [], k = [], R = (() => { let s = 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), dazu = (x, y, z, art, n, f, w = 0.94) => { for (let i = 0; i < n; i++) { p.push(x, y, z); a.push(art, R(), (R() - 0.5) * 2, (R() - 0.5) * 2); k.push(...f, w); } };
  for (const [x, y, z, f, , s, ab = 0.9] of lichter) if (s >= 1 && s < 2) { dazu(x, y - (s > 1.4 ? 0.3 : 0.06), z, s > 1.4 ? 0.25 : 0, s > 1.4 ? 30 : 9, f, ab); dazu(x, y + 0.12, z, 1, 1, f, ab); } for (const [art, x, y, z] of punkte) { if (art === 'wasser') dazu(x, y, z, 2, 130, [0.55, 0.75, 0.85]); if (art === 'rauch') dazu(x, y, z, 3, 16, [0.5, 0.5, 0.52]); if (art === 'glimmen') dazu(x, y, z, 4, 40, [0.6, 0.9, 1]); } if (!p.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 4)); const U = { uT: { value: 0 }, uGr: { value: 900 }, uNacht: { value: 0 }, uBau: { value: 0 }, uLicht: { value: 1 } }; const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: V_FUNKE, fragmentShader: F_FUNKE, defines: { MAL: mal.toFixed(2) }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.renderOrder = 5; return { m, U };
}
