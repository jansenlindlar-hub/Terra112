// Regen und Schnee: ein Würfel aus Partikeln, der mit der Kamera mitwandert.
// Die Tropfen bleiben dabei ortsfest (Modulo-Trick) – man läuft durch sie hindurch.

import * as THREE from '../../vendor/three.min.js';
import { atmo } from './atmosphere.js';

const COUNT = 1500;
const BOX = new THREE.Vector3(46, 30, 46);

const COMMON = /* glsl */ `
uniform vec3 uCam;
uniform vec3 uBox;
uniform float uTime;
uniform float uSpeed;
uniform vec2 uWind;
attribute vec3 aSeed;
vec3 dropPos(float fall) {
  vec3 p = aSeed * uBox;
  p.y -= uTime * uSpeed * (0.75 + aSeed.x * 0.5) + fall;
  p.xz += uWind * uTime;
  return mod(p - uCam, uBox) - uBox * 0.5 + uCam;
}`;

export class Precipitation {
  constructor(scene) {
    const seeds = new Float32Array(COUNT * 2 * 3), ends = new Float32Array(COUNT * 2);
    for (let i = 0; i < COUNT; i++) {
      const x = Math.random(), y = Math.random(), z = Math.random();
      seeds.set([x, y, z, x, y, z], i * 6);
      ends[i * 2 + 1] = 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 2 * 3), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
    this.uniforms = {
      uCam: { value: new THREE.Vector3() }, uBox: { value: BOX }, uTime: { value: 0 },
      uSpeed: { value: 22 }, uWind: { value: new THREE.Vector2(1.5, 0.5) }, uAlpha: { value: 0 }, uLen: { value: 0.9 }, uPx: { value: 300 },
    };
    this.rain = new THREE.LineSegments(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: COMMON + /* glsl */ `
        attribute float aEnd; uniform float uLen;
        void main() { vec3 p = dropPos(0.0); p.y += aEnd * uLen; p.xz += uWind * aEnd * 0.03; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uAlpha; void main() { gl_FragColor = vec4(0.78, 0.84, 0.92, uAlpha); }`,
    }));
    this.snow = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: COMMON + /* glsl */ `
        attribute float aEnd; uniform float uPx;
        void main() {
          vec3 p = dropPos(0.0);
          p.x += sin(uTime * 0.9 + aSeed.z * 40.0) * 0.5;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aEnd * clamp(0.09 * uPx / -mv.z, 1.0, 9.0);
        }`,
      fragmentShader: /* glsl */ `uniform float uAlpha; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.5, 0.2, d) * uAlpha); }`,
    }));
    for (const o of [this.rain, this.snow]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 6; scene.add(o); }
  }

  update(dt, camera, rain, snow, pxScale, wind = null, light = 1) {
    const u = this.uniforms;
    if (wind) u.uWind.value.set(wind.x, wind.z);
    u.uTime.value += dt;
    u.uCam.value.copy(camera.position);
    u.uPx.value = pxScale;
    const unten = atmo.uDive.value.x > 0.5, snowing = snow > 0.03 && !unten, raining = !unten && snow <= 0.03 && rain > 0.03;          // unter Wasser fällt nichts
    this.rain.visible = raining;
    this.snow.visible = snowing;
    if (raining) { u.uSpeed.value = 24 + Math.max(0, rain - 1) * 14; u.uLen.value = 0.7 + rain * 0.7; u.uAlpha.value = Math.min(0.5, 0.12 + rain * 0.22) * light; }
    if (snowing) { u.uSpeed.value = 1.6; u.uAlpha.value = 0.5 + snow * 0.4; }
  }
}
