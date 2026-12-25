// Das Meer der Oberwelt, mit allem, was am Ufer geschieht.
//
// Eine einzige Fläche, undurchsichtig gezeichnet: Was man auf dem Grund sieht, rechnet der Shader selbst – Sand, der mit der
// Tiefe erst türkis und dann dunkel wird, und das wandernde Lichtnetz der Wellen darauf. Das ist billiger als wirkliche
// Durchsicht und hat keine Fuge am Strand. Wie tief es ist, sagt nah die Karte (relief.js: mit Inseln und Teichen), fern die
// Formel des Landes; dazu die flachen Säume der nächsten Inseln, damit sie auch von weitem türkis im Wasser liegen.

import * as THREE from '../../../vendor/three.min.js';
import { base, isPBR } from '../../render/materials/common.js';
import { groundLib } from '../../render/materials/ground-library.js';
import { oklch } from '../../evolve/color.js';
import { TIEFE_GLSL } from './relief.js';
import { gewand } from './stoff.js';
import { bodenU } from './boden.js';
import { farbklang, tonMisch, weg } from './farbklang.js';

const INSELN = 8;
const FARBE = (sea, lib) => /* glsl */ `
vec2 wp = vTerraWPos.xz; float gwL = length(vTerraWPos - cameraPosition), gwT = gTiefe(wp, gLand(wp));
for (int i = 0; i < ${INSELN}; i++) { vec4 I = uInsel[i]; if (I.z < 1.0) break; float l = length(wp - I.xy) / I.z; if (l < 2.7) gwT = max(gwT, 1.5 - (l - 1.14) * I.z * 0.085 - max(0.0, l - 1.9) * max(0.0, l - 1.9) * I.z * 1.1); }
if (gwL > uGenFar.y) gwT = -60.0; float gwD = ${sea.toFixed(2)} - gwT; if (gwD < -0.06) discard;
float nah = 1.0 - smoothstep(60.0, 420.0, gwL), mitte = 1.0 - smoothstep(500.0, 3600.0, gwL), ruhig = smoothstep(0.0, 5.0, gwD), n1 = terraNoise(wp * 0.05 + uTime * 0.03);
// Wellen: Dünung, Kräuseln und dazwischen glatte Bahnen, wie sie der Wind auf einer Bucht zeichnet; in der Ferne bleibt nur ein breiterer Glanz
float bahn = smoothstep(0.30, 0.72, terraNoise(vec2(dot(wp, vec2(0.0021, 0.0016)), dot(wp, vec2(-0.0088, 0.0117))) + uTime * 0.006)); vec2 wg = vec2(0.0);
${lib ? `if (uGroundLib > 0.01) { vec2 u0 = wp * 0.0113 + uTime * vec2(0.0021, 0.0013), u1 = vec2(0.6 * wp.x + 0.8 * wp.y, 0.6 * wp.y - 0.8 * wp.x) * 0.041 + uTime * vec2(0.008, 0.005), u2 = vec2(0.8 * wp.x - 0.6 * wp.y, 0.6 * wp.x + 0.8 * wp.y) * 0.151 - uTime * vec2(0.014, 0.006); wg = ((texture2D(tWaterN, u0).rg - 0.5) * 0.20 + (texture2D(tWaterN, u1).rg - 0.5) * 0.34 * mitte + (texture2D(tWaterN, u2).rg - 0.5) * 0.30 * nah) * ruhig * mix(0.45, 1.1, bahn); float ganz = 1.0 - smoothstep(24.0, 80.0, gwL); if (ganz > 0.01) wg += (texture2D(tWaterN, wp * 0.43 + wg * 0.6 + uTime * vec2(0.030, -0.021)).rg - 0.5) * 0.24 * ganz * smoothstep(0.0, 0.6, gwD); wg *= uGroundLib; } else` : ''}
{ vec2 w1 = wp * 0.27 + uTime * vec2(0.21, 0.13), w2 = wp * 0.83 - uTime * vec2(0.33, 0.21); float a = terraNoise(w1), b = terraNoise(w2); wg = (vec2(terraNoise(w1 + vec2(0.4, 0.0)), terraNoise(w1 + vec2(0.0, 0.4))) - a) * 0.22 * mitte + (vec2(terraNoise(w2 + vec2(0.4, 0.0)), terraNoise(w2 + vec2(0.0, 0.4))) - b) * 0.16 * nah; }
// Grund, Wassersäule, Lichtnetz
float t = max(gwD, 0.0); vec3 grund = uKl[7] * mix(0.62, 0.9, smoothstep(0.0, 0.7, t)); if (gwL < 160.0 && t < 7.0) grund *= 1.0 + (1.0 - uNight) * uSunGlint * 1.5 * terraNet(wp * 0.55 + wg * 6.0, uTime * 1.6) * smoothstep(0.05, 0.6, t) * (1.0 - smoothstep(3.0, 7.0, t)) * (1.0 - smoothstep(70.0, 160.0, gwL));
vec3 T = exp(-t * uSchluck), wc = grund * T + mix(uFlach, uTief, 1.0 - exp(-t * 0.11)) * (1.0 - T);
// Brandung: Linien, die auf den Strand zulaufen und dort zerreißen
float z = terraNoise(wp * 0.62 + uTime * 0.05), f = 0.0;
if (t < 3.2 && gwL < 1400.0) { float w = sin(t * 4.1 + uTime * 0.85 + n1 * 5.0 + z * 1.3), auf = 1.0 - smoothstep(0.4, 2.6, t); f = smoothstep(0.72, 0.99, w) * auf * smoothstep(0.30, 0.62, z + 0.25 * auf); f = max(f, (1.0 - smoothstep(0.02, 0.16 + 0.12 * sin(uTime * 0.6 + n1 * 8.0), t)) * smoothstep(0.2, 0.5, z)); f *= 1.0 - smoothstep(500.0, 1400.0, gwL); }
diffuseColor.rgb *= mix(wc, vec3(0.80, 0.83, 0.82), f * 0.85);
if (uNight > 0.01) totalEmissiveRadiance += vec3(0.05, 0.62, 0.72) * (uNight * (f * 0.34 + 0.05 * smoothstep(2.4, 0.2, t) * (0.4 + 0.6 * z)));          // Meeresleuchten
tRough = mix(mix(0.05, 0.22, smoothstep(80.0, 2600.0, gwL)) + 0.05 * bahn, 0.75, f); tNormalW = vec3(-wg.x, 0.0, -wg.y); gwSpec = 1.0;
// In der Ferne sieht man vor allem die Wellenflächen, die einem zugewandt sind: Sie spiegeln den hohen, blauen Himmel, nicht den hellen Rand
tMirror = (1.0 - f) * smoothstep(0.02, 0.5, t) * mix(0.92, 0.46, smoothstep(60.0, 1500.0, gwL)) * mix(1.0, 0.82, bahn); gwHimmel = mix(0.9, 0.0, uMirror) * (1.0 - f);`;

export class Wasser {
  constructor({ scene, far, orte }) { this.scene = scene; this.orte = orte; const n = (this.netz = new THREE.Mesh(scheibe(far, 90000))); n.renderOrder = 2; n.frustumCulled = false; n.receiveShadow = true; scene.add(n); this.U = { uFlach: { value: new THREE.Vector3() }, uTief: { value: new THREE.Vector3() }, uSchluck: { value: new THREE.Vector3(0.62, 0.15, 0.115) }, uInsel: { value: Array.from({ length: INSELN }, () => new THREE.Vector4()) } }; this._t = 0; }
  setze({ key, land, sea, uniforms, snap }) {
    // Türkis, ein Stück auf den Ton der Welt zu: Violettes Land bekommt tieferes Blau, goldenes ein grüneres Wasser
    const q = farbklang(snap), c = [0, 0, 0], h = 0.53 + 0.05 * Math.sign(weg(0.53, q.ton)) * Math.min(1, Math.abs(weg(0.53, q.ton)) / 0.2); oklch(0.62, 0.095, h, c); this.U.uFlach.value.fromArray(c); oklch(0.27, 0.062, tonMisch(h, 0.68, 0.35), c); this.U.uTief.value.fromArray(c);
    const lib = isPBR(), alt = this.netz.material; this.netz.material = gewand(base({ roughness: 0.06 }), { key: `gw-meer-${key}-${lib ? 1 : 0}`, uniforms: { ...uniforms, ...this.U, uKl: bodenU.uKl, ...(lib ? { tWaterN: groundLib.uniforms.tWaterN, uGroundLib: groundLib.uniforms.uGroundLib } : {}) }, fragmentPars: `uniform vec2 uGenFar;\nuniform vec3 uKl[10], uFlach, uTief, uSchluck;\nuniform vec4 uInsel[${INSELN}];\n${lib ? 'uniform sampler2D tWaterN;\nuniform float uGroundLib;\n' : ''}${TIEFE_GLSL}${land}\n`, fragmentMap: FARBE(sea, lib), fragmentFinal: 'tEdge = smoothstep(uGenFar.x, uGenFar.y, length(vTerraWPos.xz - cameraPosition.xz));\n' }); alt?.dispose?.();
  }
  update(cam) {
    this.netz.position.set(Math.round(cam.x / 64) * 64, this.netz.position.y, Math.round(cam.z / 64) * 64); if (--this._t > 0 || !this.orte) return; this._t = 40;
    const L = this.orte.alle.filter((o) => o.nass > 0.02).map((o) => [Math.hypot(o.x - cam.x, o.z - cam.z), o]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < INSELN; i++) { const o = L[i]?.[1]; if (o) this.U.uInsel.value[i].set(o.x, o.z, o.R, 0); else this.U.uInsel.value[i].set(0, 0, 0, 0); }
  }
  dispose() { this.scene.remove(this.netz); this.netz.geometry.dispose(); this.netz.material.dispose(); }
}

/** Scheibe aus Ringen, nah fein, fern grob. Bis R reicht das Land; dahinter (bis zum Horizont) nimmt das Meer die Farbe des Himmels an */
function scheibe(R, weit) {
  const P = [0, 0, 0], I = [], S = 64, rings = [60, 200, 600, 1600, 4000, R, weit];
  rings.forEach((r) => { for (let i = 0; i < S; i++) { const a = (i / S) * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } });
  for (let i = 0; i < S; i++) I.push(0, 1 + ((i + 1) % S), 1 + i);
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < S; i++) { const a = 1 + k * S + i, b = 1 + k * S + ((i + 1) % S); I.push(a, b, a + S, b, b + S, a + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); return g;
}
