// Himmelstafel: der ganze Himmel eines Augenblicks in einem Bild von 192 × 108 Punkten.
//
// Die Streurechnung (atmos/model.js) kostet je Richtung viele Schritte – zu viel für jeden Bildpunkt. Darum wird sie
// für wenige Richtungen gerechnet (dicht am Horizont fein, sonst grob) und überall nur nachgeschlagen: im Himmel, im
// Dunst vor fernem Land, auf dem Wasser, auf der Erdkugel unter der Welt. Alle lesen dieselbe Tafel – deshalb gibt es
// am Horizont keine Kante. Neu gerechnet wird sie nur, wenn sich Sonnenstand oder Höhe merklich ändern.

import * as THREE from '../../../vendor/three.min.js';
import { atmosphereModel, RG, RT, RAYLEIGH, MIE_S, MIE_E, OZONE, H_R, H_M, MIE_G, T_W, T_H, MS_N } from './model.js';

const v3 = (a) => `vec3(${a.map((x) => x.toExponential(5)).join(', ')})`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const SKYVIEW = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tTrans, tMs;
uniform float uR;            // Radius der Kamera [km]
uniform vec2 uHz;            // Zenitwinkel des Horizonts, Rest bis zum Nadir [rad]
uniform vec2 uSun;           // Sinus und Kosinus der Sonnenhöhe
uniform vec2 uLutSize;
const float RG = ${RG.toFixed(1)}, RT = ${RT.toFixed(1)}, PI = 3.14159265;
const vec3 BR = ${v3(RAYLEIGH)}, BO = ${v3(OZONE)};
const float BMS = ${MIE_S.toExponential(5)}, BME = ${MIE_E.toExponential(5)}, G = ${MIE_G.toFixed(3)};
vec3 trans(float r, float mu) {
  float H = sqrt(RT * RT - RG * RG), rho = sqrt(max(0.0, r * r - RG * RG));
  float d = max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + RT * RT)));
  float d0 = RT - r, d1 = rho + H;
  vec2 uv = vec2((d - d0) / max(d1 - d0, 1e-5), rho / H);
  return texture2D(tTrans, (clamp(uv, 0.0, 1.0) * vec2(${T_W - 1}.0, ${T_H - 1}.0) + 0.5) / vec2(${T_W}.0, ${T_H}.0)).rgb;
}
vec3 sunAt(float r, float mus) {
  float sh = RG / r, ch = -sqrt(max(0.0, 1.0 - sh * sh));
  return trans(r, mus) * smoothstep(-0.0047, 0.0047, mus - ch);
}
vec3 multi(float r, float mus) {
  vec2 uv = vec2(mus * 0.5 + 0.5, (r - RG) / (RT - RG));
  return texture2D(tMs, (clamp(uv, 0.0, 1.0) * ${MS_N - 1}.0 + 0.5) / ${MS_N}.0).rgb;
}
void main() {
  vec2 q = clamp((vUv * uLutSize - 0.5) / (uLutSize - 1.0), 0.0, 1.0);
  float za;
  if (q.y < 0.5) { float c = 1.0 - q.y * 2.0; za = uHz.x * (1.0 - c * c); }
  else { float c = q.y * 2.0 - 1.0; za = uHz.x + uHz.y * c * c; }
  float cosAz = 1.0 - 2.0 * q.x * q.x, mu = cos(za), sz = sin(za);
  float cosT = sz * cosAz * uSun.y + mu * uSun.x;
  float b = uR * mu, dg = b * b - (uR * uR - RG * RG);
  bool ground = q.y >= 0.5 && dg >= 0.0;
  float S = ground ? max(0.0, -b - sqrt(dg)) : max(0.0, -b + sqrt(max(0.0, b * b - (uR * uR - RT * RT))));
  float pR = 3.0 / (16.0 * PI) * (1.0 + cosT * cosT);
  float pM = 3.0 / (8.0 * PI) * ((1.0 - G * G) * (1.0 + cosT * cosT)) / ((2.0 + G * G) * pow(1.0 + G * G - 2.0 * G * cosT, 1.5));
  vec3 L = vec3(0.0), thr = vec3(1.0);
  const int N = 30;
  for (int i = 0; i < N; i++) {
    float a = float(i) / float(N), e = float(i + 1) / float(N);
    a *= a * S; e *= e * S;
    float ds = e - a, s = a + ds * 0.5;
    float rk = sqrt(uR * uR + s * s + 2.0 * uR * mu * s), h = max(0.0, rk - RG);
    float mus = clamp((uR * uSun.x + s * cosT) / rk, -1.0, 1.0);
    float dR = exp(-h / ${H_R.toFixed(2)}), dM = exp(-h / ${H_M.toFixed(2)}), dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0);
    vec3 sR = BR * dR; float sM = BMS * dM;
    vec3 ex = sR + BME * dM + BO * dO;
    vec3 J = sunAt(rk, mus) * (sR * pR + sM * pM) + multi(rk, mus) * (sR + sM);
    vec3 st = exp(-ex * ds);
    L += thr * J * (1.0 - st) / max(ex, vec3(1e-9));
    thr *= st;
  }
  gl_FragColor = vec4(L, 1.0);
}`;

function table(data, w, h) {
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const t = new THREE.DataTexture(half, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

export const LUT_W = 192, LUT_H = 108;

export class SkyLut {
  constructor(renderer) {
    this.renderer = renderer;
    this.model = atmosphereModel();
    this.target = new THREE.WebGLRenderTarget(LUT_W, LUT_H, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.target.texture.generateMipmaps = false;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: SKYVIEW, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        tTrans: { value: table(this.model.trans, T_W, T_H) }, tMs: { value: table(this.model.ms, MS_N, MS_N) },
        uR: { value: RG + 0.4 }, uHz: { value: new THREE.Vector2(1.57, 1.57) }, uSun: { value: new THREE.Vector2(0.5, 0.86) }, uLutSize: { value: new THREE.Vector2(LUT_W, LUT_H) },
      },
    });
    this.tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), this.material);
    this.tri.frustumCulled = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.horizon = new THREE.Vector2(1.57, 1.57);
    this._h = -1; this._s = -9;
  }

  /** @param {number} altM Höhe der Kamera über dem Meer [m]  @param {number} sinSun Sinus der Sonnenhöhe */
  update(altM, sinSun) {
    const h = Math.min(95, Math.max(0.002, altM / 1000));
    if (Math.abs(h - this._h) < 0.004 + this._h * 0.01 && Math.abs(sinSun - this._s) < 0.0006) return false;
    this._h = h; this._s = sinSun;
    const r = RG + h, u = this.material.uniforms, beta = Math.acos(Math.sqrt(Math.max(0, r * r - RG * RG)) / r);
    this.horizon.set(Math.PI - beta, beta);
    u.uR.value = r; u.uHz.value.copy(this.horizon);
    u.uSun.value.set(sinSun, Math.sqrt(Math.max(0, 1 - sinSun * sinSun)));
    const R = this.renderer, prev = R.getRenderTarget(), auto = R.shadowMap.autoUpdate, needs = R.shadowMap.needsUpdate;
    R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false;
    R.setRenderTarget(this.target);
    R.render(this.tri, this.cam);
    R.setRenderTarget(prev);
    R.shadowMap.autoUpdate = auto; R.shadowMap.needsUpdate = needs;
    return true;
  }
}
