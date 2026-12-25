// Leben in der Ferne: ein Schwarm am Himmel und Lichtfische in der Bucht.
//
// Der Schwarm sind vierhundert kleine Vögel, die sich wie ein einziges Tuch falten und wieder öffnen; bei Nacht werden daraus
// Lichter in der Blütenfarbe der Welt. Die Fische sieht man nur im Dunkeln: Sie ziehen ihre Bahnen dort, wo das Wasser nah und nicht
// tief ist. Beides rechnet die Grafikkarte aus der Zeit, je ein Zeichenaufruf, und nichts davon muss gespeichert werden.

import * as THREE from '../../../vendor/three.min.js';
import { atmo } from '../../render/atmosphere.js';
import { klangfarbe, K } from './farbklang.js';
import { lage } from './stoff.js';

const KOPF = 'attribute vec4 aR; uniform float uT, uH, uK; uniform vec3 uM; varying float vF, vW; varying vec2 vV;\n';
const VOGEL_V = /* glsl */ `${KOPF}
vec3 ort(vec4 r, float t) {
  float a = r.x * 6.2832, c = r.y * 2.0 - 1.0, s = sqrt(1.0 - c * c), q = pow(r.z, 0.4); vec3 p = vec3(cos(a) * s, c, sin(a) * s) * q;
  p += 0.42 * vec3(sin(p.y * 2.6 + t * 0.71), sin(p.z * 2.2 - t * 0.53 + p.x), sin(p.x * 2.4 + t * 0.62)); p.y += 0.35 * sin(p.x * 1.9 - t * 0.9);
  return uM + vec3(p.x * (24.0 + 9.0 * sin(t * 0.21)), p.y * (7.0 + 3.0 * sin(t * 0.33 + 1.0)), p.z * (15.0 + 6.0 * cos(t * 0.17)));
}
void main() {
  vec3 p = ort(aR, uT), v = ort(aR, uT + 0.25) - p; vec4 m = viewMatrix * vec4(p, 1.0), n = viewMatrix * vec4(v, 0.0); vV = normalize(n.xy + vec2(1e-4, 0.0)); vW = uT * (9.0 + 4.0 * aR.w) + aR.x * 60.0; vF = uK * exp(-length(m.xyz) * 0.0009);
  gl_Position = projectionMatrix * m; gl_PointSize = clamp((0.85 + 0.4 * aR.w) * uH / max(-m.z, 1.0), 1.6, 40.0);
}`;
const VOGEL_F = /* glsl */ `
uniform vec3 uC, uD; uniform float uN; varying float vF, vW; varying vec2 vV;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; float fl = sin(vW), x = abs(q.x), y = q.y - fl * 0.45 * x + 0.1 * x * x, k = smoothstep(0.17 * (1.0 - x) + 0.07, 0.02, abs(y)) * smoothstep(1.0, 0.85, x); k = max(k, smoothstep(0.24, 0.1, length(q * vec2(2.0, 1.0))));
  float g = exp(-dot(q, q) * 3.5); vec3 c = mix(uD, uC * (1.1 + 0.5 * fl), uN); float a = mix(k * 0.85, max(k, g * 0.5), uN) * vF; if (a < 0.01) discard; gl_FragColor = vec4(c, a);
}`;
const FISCH_V = /* glsl */ `${KOPF}
vec2 bahn(vec4 r, float t) { float w = (0.10 + 0.08 * r.w) * (r.x > 0.5 ? 1.0 : -1.0), a = r.x * 6.2832 + t * w, q = 3.0 + 15.0 * r.y; return vec2(cos(a), sin(a)) * q + 2.4 * vec2(sin(t * 0.31 + r.z * 40.0), cos(t * 0.27 + r.w * 50.0)); }
void main() {
  vec2 a = bahn(aR, uT), b = bahn(aR, uT + 0.3); vec3 p = vec3(uM.x + a.x, uM.y + 0.05, uM.z + a.y); vec4 m = viewMatrix * vec4(p, 1.0), n = viewMatrix * vec4(b.x - a.x, 0.0, b.y - a.y, 0.0); vV = normalize(n.xy + vec2(1e-4, 0.0)); vW = uT * 5.0 + aR.x * 40.0; vF = uK * (0.55 + 0.45 * sin(uT * 0.6 + aR.z * 30.0)) * smoothstep(120.0, 60.0, length(m.xyz));
  gl_Position = projectionMatrix * m; gl_PointSize = clamp((1.3 + 1.1 * aR.w) * uH / max(-m.z, 1.0), 2.0, 90.0);
}`;
const FISCH_F = /* glsl */ `
uniform vec3 uC, uD; uniform float uN; varying float vF, vW; varying vec2 vV;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; vec2 l = vec2(dot(q, vV), dot(q, vec2(-vV.y, vV.x))); l.y += 0.14 * sin(vW - l.x * 4.0) * (0.5 - 0.5 * l.x); float leib = smoothstep(1.0, 0.2, length(vec2(l.x * 1.5 - 0.1, l.y * 5.0))), flosse = smoothstep(0.12, 0.0, abs(abs(l.y) - (-l.x - 0.55) * 0.6)) * step(l.x, -0.55) * step(-0.95, l.x), g = exp(-dot(l * vec2(1.0, 1.7), l * vec2(1.0, 1.7)) * 4.0);
  float a = (leib + 0.6 * flosse + 0.35 * g) * vF * uN; if (a < 0.01) discard; gl_FragColor = vec4(mix(uC, vec3(0.75, 1.0, 1.0), leib * 0.5) * 1.2, min(a, 1.0));
}`;

export class Schwarm {
  /** @param {object} engine, @param {function} h (x, z) → Höhe */
  constructor(engine, h) {
    this.engine = engine; this.h = h; this.t = 40; this.z = 0; this.A = null; this.F = null; const n = engine.level === 'low' ? 200 : 420, C = { value: new THREE.Color(1, 0.8, 0.6) }, D = { value: new THREE.Color(0.05, 0.05, 0.07) };
    const mach = (n, v, f, mischung) => { const g = new THREE.BufferGeometry(), R = new Float32Array(n * 4); for (let i = 0; i < R.length; i++) { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; R[i] = x - Math.floor(x); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 4)); const U = { uT: { value: 0 }, uH: { value: 800 }, uK: { value: 0 }, uM: { value: new THREE.Vector3() }, uC: C, uD: D, uN: atmo.uNight }, m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, transparent: true, depthWrite: false, blending: mischung })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; engine.scene.add(m); return { m, U, k: 0 }; };
    this.V = mach(n, VOGEL_V, VOGEL_F, THREE.NormalBlending); this.W = mach(34, FISCH_V, FISCH_F, THREE.AdditiveBlending);
  }
  /** Wo der Schwarm seine Runden dreht: zuerst über der Bucht der Ankunft, sonst irgendwo voraus */
  _anker(px, pz, D) { const H = lage.heim; if (H && Math.hypot(H[0] - px, H[1] - pz) < 700) { const f = H[4] ?? 0; return [H[0] + Math.sin(f) * 210, H[1] - Math.cos(f) * 210]; } return [px + D.x * 240, pz + D.z * 240]; }
  update(dt, cam) {
    this.t += dt; const px = cam.position.x, pz = cam.position.z, nacht = atmo.uNight.value, H = (this.engine.renderHeight || this.engine.renderer?.domElement?.height || 800) / (2 * Math.tan((cam.fov * Math.PI) / 360)), D = (this._d ||= new THREE.Vector3()), { V, W } = this;
    if ((this.z -= dt) < 0) {
      this.z = 1.5; cam.getWorldDirection(D); if (!this.A || Math.hypot(this.A[0] - px, this.A[1] - pz) > 620) this.neu = this._anker(px, pz, D); if (lage.klang) V.U.uC.value.setRGB(...klangfarbe(lage.klang, K.bluete2)).multiplyScalar(1.5); V.U.uD.value.copy(atmo.uFogColor.value).multiplyScalar(0.12);
      // Fische: die nächste Stelle mit zwei bis neun Metern Wasser
      if (nacht > 0.3) { let b = 1e9, s = null; for (let i = 0; i < 40; i++) { const a = i * 2.399963, r = 14 + i * 1.7, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r, y = this.h(x, z); if (y < -2 && y > -9 && r < b) { b = r; s = [x, z]; } } this.fz = !!s; if (s && (!this.F || Math.hypot(this.F[0] - px, this.F[1] - pz) > 75) && W.k < 0.05) { this.F = s; W.U.uM.value.set(s[0], 0, s[1]); } } else this.fz = false;
    }
    if (this.neu && V.k < 0.02) { this.A = this.neu; this.neu = null; } V.k += ((this.A && !this.neu ? 1 : 0) - V.k) * (1 - Math.exp(-dt * 0.7)); const fern = this.F && Math.hypot(this.F[0] - px, this.F[1] - pz) > 95; W.k += ((this.fz && !fern ? 1 : 0) - W.k) * (1 - Math.exp(-dt * 0.9));
    if (this.A) { const t = this.t, x = this.A[0] + 95 * Math.sin(t * 0.045) + 30 * Math.sin(t * 0.13), z = this.A[1] + 80 * Math.cos(t * 0.039) + 24 * Math.cos(t * 0.117), y = Math.max(this.h(x, z), 0) + 38 + 10 * Math.sin(t * 0.09); V.y = V.y === undefined ? y : V.y + (y - V.y) * Math.min(1, dt * 0.6); V.U.uM.value.set(x, V.y, z); }
    for (const S of [V, W]) { S.U.uT.value = this.t; S.U.uH.value = H; S.U.uK.value = S.k; S.m.visible = S.k > 0.02 && (S === V || nacht > 0.05); }
  }
  dispose() { for (const S of [this.V, this.W]) { this.engine.scene.remove(S.m); S.m.geometry.dispose(); S.m.material.dispose(); } }
}
