// Das Meer der Oberwelt, mit allem, was am Ufer geschieht.
//
// Nah ist das Wasser wirklich durchsichtig: Gezeichnet werden nur Glanz, Schaum und Wellen, und darunter liegt der Grund mit allem, was dort
// wächst und schwimmt. Wie viel man davon sieht und in welcher Farbe, rechnet jeder Stoff für sich, sobald er unter dem Spiegel liegt
// (render/atmosphere.js · uSee). Weiter weg ist die Fläche undurchsichtig und malt den Grund mit denselben Formeln selbst: Sand, der erst türkis und
// dann dunkel wird, Riffe, Wiesen und das wandernde Lichtnetz. So sieht man keine Grenze, und was das Meer in der Ferne verdeckt, kostet nichts.
// Die sparsame Stufe malt überall.
//
// Wie tief es ist, sagt nah die Karte (relief.js: mit Inseln und Teichen), fern die Formel des Landes; dazu die flachen Säume der nächsten Inseln,
// damit sie auch von weitem türkis im Wasser liegen.
//
// Teiche und Seen (meer/gewaesser.js) sind eigene kleine Flächen in ihrer Höhe, mit demselben Shader: Ihre Tiefe tragen die Ecken selbst.

import * as THREE from '../../../vendor/three.min.js';
import { atmo } from '../../render/atmosphere.js';
import { base, isPBR } from '../../render/materials/common.js';
import { groundLib } from '../../render/materials/ground-library.js';
import { SCHAUM_GLSL } from '../../render/nass.js';
import { oklch } from '../../evolve/color.js';
import { TIEFE_GLSL } from './relief.js';
import { gewand } from './stoff.js';
import { bodenU } from './boden.js';
import { farbklang, tonMisch, weg } from './farbklang.js';
import { rand } from './meer/gewaesser.js';
import { BEWUCHS_GLSL, GRUNDFARBE_GLSL, SCHELF_GLSL } from './meer/grund.js';

const INSELN = 8, SICHT = 1100, KLAR = 128;                     // Teiche sieht man so weit [m]; bis hier ist das Meer durchsichtig [m]
// Tiefe und Bewuchs des Grunds: nah aus der Karte, fern aus der Formel des Landes. Ein Teich weiß es selbst
const GRUND = (sea) => /* glsl */ `
float gwK = gDa(wp); vec4 gwG = gGrund(wp); float gwT = gwG.x;
if (gwK < 0.996) {
  float y = gLand(wp) - ${sea.toFixed(2)}; if (y < 0.0) y = -gwSchelf(wp, -y); y += ${sea.toFixed(2)};
  for (int i = 0; i < ${INSELN}; i++) { vec4 I = uInsel[i]; if (I.z < 1.0) break; float l = length(wp - I.xy) / I.z; if (l < 2.7) y = max(y, 1.5 - (l - 1.14) * I.z * 0.085 - max(0.0, l - 1.9) * max(0.0, l - 1.9) * I.z * 1.1); }
  gwT = mix(y, gwT, gwK); gwG.yzw = mix(vec3(gwL < 2600.0 ? gwBewuchs(wp, ${sea.toFixed(2)} - y) * (1.0 - smoothstep(1500.0, 2600.0, gwL)) : vec2(0.0), 0.0), gwG.yzw, gwK);
}
if (gwL > uGenFar.y) gwT = -60.0; float gwD = ${sea.toFixed(2)} - gwT;`;
// Der Grund liegt unter der Fläche: Gemalt wird, was der Blick unten trifft. So schließt er an den wirklichen Grund der Nähe an, ohne zu springen
const TIEFER = (sea) => /* glsl */ `
vec2 wq = wp; float tq = t; if (t > 0.4 && gwL < 1400.0) { wq += gwV.xz / max(-gwV.y, 0.16) * min(t, 12.0) * (1.0 - smoothstep(600.0, 1400.0, gwL)); if (gwK > 0.004) { vec4 g = gGrund(wq); float k = gwK * gDa(wq); tq = mix(t, max(${sea.toFixed(2)} - g.x, 0.0), k); gwG.yzw = mix(gwG.yzw, g.yzw, k); } }`;
/** art: 0 das Meer von weitem (malt den Grund), 1 ein Teich, 2 der durchsichtige Teil */
const FARBE = (sea, lib, art) => /* glsl */ `
vec2 wp = vTerraWPos.xz; vec3 gwV = vTerraWPos - cameraPosition; float gwL = length(gwV); gwV /= max(gwL, 0.01);
${art === 1 ? 'float gwD = vTiefe; if (gwD < -0.06) discard;' : GRUND(sea) + (art ? '' : ' if (gwD < -0.06) discard;')}
float nah = 1.0 - smoothstep(60.0, 420.0, gwL), mitte = 1.0 - smoothstep(500.0, 3600.0, gwL), ruhig = smoothstep(0.0, 5.0, gwD), n1 = terraNoise(wp * 0.05 + uTime * 0.03);
// Wellen: Dünung, Kräuseln und dazwischen glatte Bahnen, wie sie der Wind auf einer Bucht zeichnet; in der Ferne bleibt nur ein breiterer Glanz
float bahn = smoothstep(0.30, 0.72, terraNoise(vec2(dot(wp, vec2(0.0021, 0.0016)), dot(wp, vec2(-0.0088, 0.0117))) + uTime * 0.006)); vec2 wg = vec2(0.0);
${lib ? `if (uGroundLib > 0.01) { vec2 u0 = wp * 0.0113 + uTime * vec2(0.0021, 0.0013), u1 = vec2(0.6 * wp.x + 0.8 * wp.y, 0.6 * wp.y - 0.8 * wp.x) * 0.041 + uTime * vec2(0.008, 0.005), u2 = vec2(0.8 * wp.x - 0.6 * wp.y, 0.6 * wp.x + 0.8 * wp.y) * 0.151 - uTime * vec2(0.014, 0.006); wg = ((texture2D(tWaterN, u0).rg - 0.5) * 0.20 + (texture2D(tWaterN, u1).rg - 0.5) * 0.34 * mitte + (texture2D(tWaterN, u2).rg - 0.5) * 0.30 * nah) * ruhig * mix(0.45, 1.1, bahn); float ganz = 1.0 - smoothstep(24.0, 80.0, gwL); if (ganz > 0.01) wg += (texture2D(tWaterN, wp * 0.43 + wg * 0.6 + uTime * vec2(0.030, -0.021)).rg - 0.5) * 0.24 * ganz * smoothstep(0.0, 0.6, gwD); wg *= uGroundLib; } else` : ''}
{ vec2 w1 = wp * 0.27 + uTime * vec2(0.21, 0.13), w2 = wp * 0.83 - uTime * vec2(0.33, 0.21); float a = terraNoise(w1), b = terraNoise(w2); wg = (vec2(terraNoise(w1 + vec2(0.4, 0.0)), terraNoise(w1 + vec2(0.0, 0.4))) - a) * 0.22 * mitte + (vec2(terraNoise(w2 + vec2(0.4, 0.0)), terraNoise(w2 + vec2(0.0, 0.4))) - b) * 0.16 * nah; }
float t = max(gwD, 0.0); ${art === 2 ? '' : art ? '' : TIEFER(sea)}
${art === 2 ? '' : `// Grund, Wassersäule, Lichtnetz
float gwR, gwW; vec3 gwB = vec3(1.0), wc = terraTiefe(${art ? 'uKl[7] * mix(0.62, 0.9, smoothstep(0.0, 0.7, t)) * terraLichtnetz(wp + wg * 10.0, t, gwL), t' : 'gwMeergrund(wq, tq, gwG.yzw, gwR, gwW) * terraLichtnetz(wq + wg * 10.0, tq, gwL), tq'}, gwV, gwB); if (uLeidN > 0.5) wc = terraFahneOben(wc, ${art ? 'wp' : 'wq'}, t, gwV);`}
// Brandung: Linien, die auf den Strand zulaufen und dort zerreißen
float z = terraNoise(wp * 0.62 + uTime * 0.05), f = 0.0;
if (t < 3.2 && gwL < 1400.0) { float w = sin(t * 4.1 + uTime * 0.85 + n1 * 5.0 + z * 1.3), auf = 1.0 - smoothstep(0.4, 2.6, t); f = smoothstep(0.72, 0.99, w) * auf * smoothstep(0.30, 0.62, z + 0.25 * auf); f = max(f, (1.0 - smoothstep(0.02, 0.15 + 0.10 * sin(uTime * 0.6 + n1 * 8.0), t)) * smoothstep(0.25, 0.6, z) * 0.62); f *= 1.0 - smoothstep(500.0, 1400.0, gwL); }
// Von nahem ist Schaum ein Netz aus Blasen, das aufreißt und davontreibt
if (f > 0.01 && gwL < 90.0) f = gwSchaum(wp + wg * 1.9 + vec2(uTime * 0.043, -uTime * 0.029), f, gwL);
diffuseColor.rgb *= ${art === 2 ? 'vec3(0.80, 0.83, 0.82) * f * 0.85' : 'mix(wc, vec3(0.80, 0.83, 0.82), f * 0.85)'};
if (uNight > 0.01) totalEmissiveRadiance += vec3(0.05, 0.62, 0.72) * (uNight * (f * 0.34 + 0.05 * smoothstep(2.4, 0.2, t) * (0.4 + 0.6 * z)));          // Meeresleuchten
tRough = mix(mix(0.05, 0.22, smoothstep(80.0, 2600.0, gwL)) + 0.05 * bahn, 0.75, f); tNormalW = vec3(-wg.x, 0.0, -wg.y); gwSpec = 1.0;
// In der Ferne sieht man vor allem die Wellenflächen, die einem zugewandt sind: Sie spiegeln den hohen, blauen Himmel, nicht den hellen Rand
tMirror = (1.0 - f) * smoothstep(0.02, 0.5, t) * mix(0.92, 0.46, smoothstep(60.0, 1500.0, gwL)) * mix(1.0, 0.82, bahn); gwHimmel = mix(0.9, 0.0, uMirror) * (1.0 - f);
${lib ? '' : `// Die einfache Stufe kennt keinen Widerschein, und das ferne Meer wäre schwarz: Himmel und Sonne kommen hier als eigenes Licht dazu, flach gesehen am meisten
{ vec3 wn = normalize(vec3(-wg.x, 1.0, -wg.y)), wr = reflect(gwV, wn); totalEmissiveRadiance += (mix(uFogColor, uZenithColor, sqrt(abs(wr.y))) + uSunColor * (9.0 * uSunGlint * pow(max(dot(wr, uSunDir), 0.0), 160.0))) * ((0.02 + 0.98 * pow(1.0 - max(dot(-gwV, wn), 0.0), 5.0)) * (1.0 - f) * mix(0.92, 0.6, smoothstep(60.0, 1500.0, gwL))); }`}`;

export class Wasser {
  /** @param {object} o { scene, far, orte, klar } klar: nah durchsichtig */
  constructor({ scene, far, orte, klar = false }) {
    this.scene = scene; this.orte = orte; this.klar = klar; const netz = (g) => { const n = new THREE.Mesh(g); n.renderOrder = 2; n.frustumCulled = false; n.receiveShadow = true; scene.add(n); return n; };
    this.netz = netz(scheibe(klar ? [KLAR, 200, 600, 1600, 4000, far, 90000] : [0, 60, 200, 600, 1600, 4000, far, 90000])); this.nah = klar ? netz(scheibe([0, 40, KLAR])) : null; this.seen = new THREE.Group(); scene.add(this.seen);
    this.U = { uInsel: { value: Array.from({ length: INSELN }, () => new THREE.Vector4()) } }; this._t = 0; this.sea = 0;
  }
  setze({ key, land, sea, uniforms, snap }) {
    // Türkis, ein Stück auf den Ton der Welt zu: Violettes Land bekommt tieferes Blau, goldenes ein grüneres Wasser
    const q = farbklang(snap), c = [0, 0, 0], h = 0.53 + 0.05 * Math.sign(weg(0.53, q.ton)) * Math.min(1, Math.abs(weg(0.53, q.ton)) / 0.2); oklch(0.62, 0.095, h, c); atmo.uSeeF.value.fromArray(c); oklch(0.27, 0.062, tonMisch(h, 0.68, 0.35), c); atmo.uSeeT.value.fromArray(c); this.sea = sea;
    const alt = [this.netz.material, this.stoffSee, this.nah?.material], o = { land, sea, uniforms }; this.netz.material = this._stoff({ ...o, key: `gw-meer-${key}`, art: 0 }); this.stoffSee = this._stoff({ ...o, key: 'gw-see', art: 1 }); if (this.nah) this.nah.material = this._stoff({ ...o, key: `gw-klar-${key}`, art: 2 }); for (const m of this.seen.children) m.material = this.stoffSee; for (const m of alt) m?.dispose?.();
  }
  _stoff({ key, land, sea, uniforms, art }) {
    const lib = isPBR(), see = art === 1, film = art === 2;
    // Der Film gibt seinen Glanz dazu und nimmt dem, was darunter liegt, so viel, wie er selbst hell ist: Schaum deckt, klares Wasser nicht. In der Deckkraft steht weiter die Spiegelkraft (render/post.js)
    return gewand(base({ roughness: 0.06, ...(film ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor } : {}) }), {
      key: `${key}-${lib ? 1 : 0}`, film, uniforms: { ...uniforms, ...this.U, uKl: bodenU.uKl, ...(lib ? { tWaterN: groundLib.uniforms.tWaterN, uGroundLib: groundLib.uniforms.uGroundLib } : {}) }, ...(see ? { vertexPars: 'attribute float aTief;\nvarying float vTiefe;\n', vertexMain: 'vTiefe = aTief;\n' } : {}),
      fragmentPars: `${see ? 'varying float vTiefe;\n' : ''}${SCHAUM_GLSL}uniform vec2 uGenFar;\nuniform vec3 uKl[10];\nuniform vec4 uInsel[${INSELN}];\n${lib ? 'uniform sampler2D tWaterN;\nuniform float uGroundLib;\n' : ''}${see ? '' : TIEFE_GLSL + SCHELF_GLSL + BEWUCHS_GLSL + (film ? '' : GRUNDFARBE_GLSL) + land}\n`, fragmentMap: FARBE(sea, lib, art), fragmentFinal: art ? '' : 'tEdge = smoothstep(uGenFar.x, uGenFar.y, length(vTerraWPos.xz - cameraPosition.xz));\n' });
  }

  /** Legt die Flächen der Teiche und Seen. L: Gewässer (meer/gewaesser.js), h: (x, z) → Boden. Unveränderte bleiben liegen */
  fasse(L, h) {
    const alt = new Map(this.seen.children.map((m) => [m.userData.G, m])); for (const G of L) if (!alt.delete(G)) { const m = new THREE.Mesh(teich(G, h), this.stoffSee); m.position.set(G.x, G.spiegel, G.z); m.receiveShadow = true; m.renderOrder = 2; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.G = G; this.seen.add(m); }
    for (const m of alt.values()) { this.seen.remove(m); m.geometry.dispose(); }
  }
  update(cam) {
    const x = Math.round(cam.x / 16) * 16, z = Math.round(cam.z / 16) * 16, S = atmo.uSee.value; for (const n of [this.netz, this.nah]) n?.position.set(x, this.sea, z);
    S.set(this.sea, this.nah ? 1 : 0, (1 - atmo.uNight.value) * atmo.uSunGlint.value * 1.5, 0); atmo.uNass.value.set(this.sea, 0.32 + 0.2 * Math.min(2, atmo.uWind.value), 1, 0);
    if (--this._t > 0) return; this._t = 40; for (const m of this.seen.children) { const G = m.userData.G; m.visible = Math.hypot(G.x - cam.x, G.z - cam.z) < SICHT + G.r; }
    if (!this.orte) return; const L = this.orte.alle.filter((o) => o.nass > 0.02).map((o) => [Math.hypot(o.x - cam.x, o.z - cam.z), o]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < INSELN; i++) { const o = L[i]?.[1]; if (o) this.U.uInsel.value[i].set(o.x, o.z, o.R, 0); else this.U.uInsel.value[i].set(0, 0, 0, 0); }
  }
  dispose() { atmo.uSee.value.y = 0; for (const n of [this.netz, this.nah]) if (n) { this.scene.remove(n); n.geometry.dispose(); n.material.dispose(); } this.scene.remove(this.seen); for (const m of this.seen.children) m.geometry.dispose(); this.stoffSee?.dispose(); }
}

/** Die Fläche eines Teichs: Ringe, zum Ufer hin enger, mit der Tiefe in jeder Ecke. Sie reicht ein Stück unter das Ufer, damit keine Fuge bleibt */
function teich(G, h) {
  const n = Math.min(84, Math.max(28, Math.round(G.r * 2.4))), R = G.gebaut ? [0.5, 0.86, 0.985] : [0.22, 0.42, 0.58, 0.71, 0.81, 0.89, 0.95, 1, 1.05], P = [0, 0, 0], T = [G.spiegel - h(G.x, G.z)], I = []; for (const q of R) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283185, l = q * G.r * (G.gebaut ? 1 : rand(G, a)), x = Math.sin(a) * l, z = Math.cos(a) * l; P.push(x, 0, z); T.push(G.gebaut ? G.tief : G.spiegel - h(G.x + x, G.z + z)); }
  for (let i = 0; i < n; i++) I.push(0, 1 + i, 1 + ((i + 1) % n)); for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) { const a = 1 + k * n + i, b = 1 + k * n + ((i + 1) % n); I.push(a, a + n, b, b, a + n, b + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aTief', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I); g.computeBoundingSphere(); return g;
}

/** Scheibe oder Ring aus Ringen, nah fein, fern grob. R: Halbmesser von innen nach außen, 0 heißt bis zur Mitte. Hinter dem letzten Land nimmt das Meer die Farbe des Himmels an */
function scheibe(R) {
  const S = 64, P = [], I = [], voll = R[0] === 0, ringe = voll ? R.slice(1) : R; if (voll) P.push(0, 0, 0); for (const r of ringe) for (let i = 0; i < S; i++) { const a = (i / S) * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  const o = voll ? 1 : 0; if (voll) for (let i = 0; i < S; i++) I.push(0, 1 + ((i + 1) % S), 1 + i);
  for (let k = 0; k < ringe.length - 1; k++) for (let i = 0; i < S; i++) { const a = o + k * S + i, b = o + k * S + ((i + 1) % S); I.push(a, b, a + S, b, b + S, a + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); return g;
}
