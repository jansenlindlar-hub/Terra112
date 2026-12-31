// Viele bewegte Dinge in einem einzigen Netz. Jeder Punkt weiß, zu welchem Teil er gehört (form.js); Lage, Leuchten und Flügelschlag der Teile
// stehen in einer kleinen Tafel, und nur die wandert in jedem Bild zur Grafikkarte. Ein Zeichenbefehl, egal wie viel sich bewegt.

import * as THREE from '../../../../vendor/three.min.js';
import { patchMaterial } from '../../../render/atmosphere.js';
import { base, isPBR } from '../../../render/materials/common.js';

const PARS = `attribute vec4 aF; attribute vec2 aT; uniform highp sampler2D tMt; uniform float uMtT; varying vec4 vTf; varying vec4 vTt; vec3 mtP, mtN;
void mtTeil() { int t = int(aT.x + 0.5); vec4 a = texelFetch(tMt, ivec2(t, 0), 0), b = texelFetch(tMt, ivec2(t, 1), 0), c = texelFetch(tMt, ivec2(t, 2), 0); vTt = texelFetch(tMt, ivec2(t, 3), 0); vTf = aF; float w = aT.y, ph = uMtT * vTt.w + aT.x * 1.7; vec3 p = position; if (w > 0.0) p.y += w * sin(ph); else if (w < 0.0) p.x -= w * sin(ph + p.z * 5.0 + p.y * 4.0); mtN = vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal)); mtP = vec3(dot(a.xyz, p) + a.w, dot(b.xyz, p) + b.w, dot(c.xyz, p) + c.w); }
`;
const NAH = `{ float n = length(vViewPosition); if (n < 3.2 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uDither.x * 0.61803399) > smoothstep(1.2, 3.2, n)) discard; }
`;      // was der Kamera zu nahe kommt, löst sich auf
const FARBE = `  if (vTf.a > 2.0) { float f = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))); if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uDither.x * 0.61803399) > 0.2 + 0.7 * f) discard; }      // Leuchten über 2: ein Schatten aus Licht, halb durchsichtig
  diffuseColor.rgb = vTf.rgb; tRough = mix(0.62, 0.36, min(vTf.a, 1.0)); tMetal = 0.0; { vec3 li = vTt.rgb; totalEmissiveRadiance += vTf.rgb * uNight * 0.13 + vTf.rgb * min(vTf.a, 1.5) * li * (0.8 + 0.7 * uNight) + vTf.rgb * max(li - 1.0, 0.0) * 0.4; }`;

export class Teile {
  /** @param {object} o { scene, form: fertige Form, n: Zahl der Teile, nah: false, wenn es sich vor der Kamera nicht auflösen soll } */
  constructor({ scene, form, n, nah = true }) {
    const G = form.fertig(), g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(G.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(G.normal, 3)); g.setAttribute('aF', new THREE.BufferAttribute(G.farbe, 4)); g.setAttribute('aT', new THREE.BufferAttribute(G.teil, 2)); g.setIndex(new THREE.BufferAttribute(G.index, 1)); this.alles = G.index.length; this.dreiecke = G.index.length / 3; this.n = n; this.S = scene;
    this.T = new Float32Array(n * 16); this.tafel = new THREE.DataTexture(this.T, n, 4, THREE.RGBAFormat, THREE.FloatType); this.tafel.minFilter = this.tafel.magFilter = THREE.NearestFilter; this.tafel.generateMipmaps = false; for (let i = 0; i < n; i++) this.ruhe(i); this.U = { tMt: { value: this.tafel }, uMtT: { value: 0 } };
    const M = patchMaterial(base({ roughness: 0.5, side: THREE.DoubleSide }), { key: `mg-dinge-${nah ? '' : 'nah-'}${isPBR() ? 'pbr' : 'lite'}`, uniforms: this.U, vertexPars: PARS, vertexBegin: 'vec3 transformed = mtP;', fragmentPars: 'varying vec4 vTf; varying vec4 vTt;', fragmentColor: (nah ? NAH : '') + FARBE }), innen = M.onBeforeCompile; M.shadowSide = THREE.DoubleSide; M.onBeforeCompile = (sh, r) => { innen(sh, r); sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'mtTeil();\nvec3 objectNormal = mtN;'); };
    const D = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); D.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, this.U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PARS).replace('#include <begin_vertex>', 'mtTeil();\nvec3 transformed = mtP;'); }; D.customProgramCacheKey = () => 'mg-dinge-tiefe';
    this.mesh = new THREE.Mesh(g, M); this.mesh.frustumCulled = false; this.mesh.castShadow = isPBR(); this.mesh.receiveShadow = true; this.mesh.customDepthMaterial = D; this.mesh.onBeforeShadow = (r, o, cam, sc) => g.setDrawRange(0, sc.right < 100 ? this.alles : 0); this.mesh.onAfterShadow = () => g.setDrawRange(0, this.alles); scene.add(this.mesh); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  ruhe(i) { const T = this.T, n = this.n; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) T[(r * n + i) * 4 + c] = r === c ? 1 : 0; T.set([1, 1, 1, 0], (3 * n + i) * 4); }
  /** Lage als Matrix, l: [r, g, b] Faktor des Leuchtens, takt: Flügelschlag (rad/s) */
  setz(i, m, l, takt = 0) { const T = this.T, n = this.n, e = m.elements; for (let r = 0; r < 3; r++) { const o = (r * n + i) * 4; T[o] = e[r]; T[o + 1] = e[4 + r]; T[o + 2] = e[8 + r]; T[o + 3] = e[12 + r]; } const o = (3 * n + i) * 4; T[o] = l[0]; T[o + 1] = l[1]; T[o + 2] = l[2]; T[o + 3] = takt; }
  /** Bequemer: Ort, Drehung um y (dazu Neigung), Größe. q: Quaternion statt der Winkel */
  stell(i, x, y, z, { dreh = 0, nick = 0, neig = 0, gross = 1, q = null, hoch = 1 } = {}, l = [1, 1, 1], takt = 0) { this.setz(i, this._m.compose(this._p.set(x, y, z), q || this._q.setFromEuler(this._e.set(nick, dreh, neig)), this._s.set(gross, gross * hoch, gross)), l, takt); }
  licht(i, r, g, b) { const o = (3 * this.n + i) * 4, T = this.T; T[o] = r; T[o + 1] = g; T[o + 2] = b; }
  weg(i) { this._m.makeScale(1e-4, 1e-4, 1e-4); this._m.setPosition(0, -1e4, 0); this.setz(i, this._m, [0, 0, 0]); }
  frame(t) { this.U.uMtT.value = t % 3600; this.tafel.needsUpdate = true; }
  dispose() { this.S.remove(this.mesh); this.geo.dispose(); this.mesh.material.dispose(); this.mesh.customDepthMaterial.dispose(); this.tafel.dispose(); }
}
