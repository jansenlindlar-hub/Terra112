// Lichtspuren: Wo man gegangen ist, bleiben leuchtende Punkte auf dem Boden –
// auch beim nächsten Besuch. Die Erde merkt sich die eigenen Wege.
// Gespeichert werden nur Koordinaten, lokal auf dem Gerät.

import * as THREE from '../../vendor/three.min.js';
import { ATMO_GLSL, atmo } from '../render/atmosphere.js';
import { bus } from '../core/events.js';

const MAX_POINTS = 14000;
const VISIBLE_RANGE = 3500;

const VERT = /* glsl */ `
uniform float uScale;
varying vec3 vW;
void main() {
  vW = (modelMatrix * vec4(position, 1.0)).xyz;
  vec4 mv = viewMatrix * vec4(vW, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(0.7 * uScale / -mv.z, 2.0, 42.0);
}`;
const FRAG = /* glsl */ `
varying vec3 vW;
${ATMO_GLSL}
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.08, d);
  float dist = length(vW - cameraPosition);
  float fade = 1.0 - smoothstep(500.0, 1800.0, dist);
  vec3 col = vec3(1.0, 0.62, 0.30) * (0.55 + uNight * 1.4);
  gl_FragColor = vec4(col * a * fade, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Traces {
  constructor({ scene, world, store, engine }) {
    this.world = world;
    this.store = store;
    this.engine = engine;
    this.points = [];       // [lat, lon, lat, lon, …] – ältere zuerst
    this._last = null;
    this._dirty = false;
    this._drape = 0;
    this.uniforms = { ...atmo, uScale: { value: 800 } };
    const geo = new THREE.BufferGeometry();
    this.buffer = new Float32Array(MAX_POINTS * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(this.buffer, 3));
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    this.mesh = new THREE.Points(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
    this.visibleIdx = [];   // Index in points für jeden sichtbaren Punkt
    bus.on('world:enter', () => { this._last = null; this.rebuild(); });
    bus.on('world:reanchor', () => this.rebuild());
    bus.on('tile:ready', (t) => { if (!t.far && !t.lite) this._drape = 0.6; });
  }

  async load() {
    this.points = (await this.store.get('traces', [])) || [];
    setInterval(() => this.flush(), 12000);
    addEventListener('pagehide', () => this.flush());
    return this;
  }

  flush() { if (this._dirty) { this._dirty = false; this.store.set('traces', this.points); } }

  clear() { this.points = []; this._dirty = true; this.rebuild(); this.flush(); }

  get meters() { return this.points.length / 2 * 4; }

  /** Sichtbare Punkte für das aktuelle Bezugssystem neu aufbauen. */
  rebuild() {
    const frame = this.world.frame, out = {};
    let n = 0;
    this.visibleIdx.length = 0;
    if (this.world.active) {
      for (let i = 0; i < this.points.length && n < MAX_POINTS; i += 2) {
        const lat = this.points[i], lon = this.points[i + 1];
        if (Math.abs(lat - frame.lat0) > 0.5) continue;
        const p = frame.toLocal(lat, lon, out);
        if (Math.abs(p.x) > 60000 || Math.abs(p.z) > 60000) continue;
        this.buffer[n * 3] = p.x; this.buffer[n * 3 + 1] = -1e5; this.buffer[n * 3 + 2] = p.z;
        this.visibleIdx.push(i);
        n++;
      }
    }
    this.count = n;
    this._drape = 0.05;
    this.mesh.geometry.setDrawRange(0, n);
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }

  _drapeNow(fx, fz) {
    const w = this.world, b = this.buffer;
    for (let i = 0; i < this.count; i++) {
      const x = b[i * 3], z = b[i * 3 + 2];
      if (Math.abs(x - fx) > VISIBLE_RANGE || Math.abs(z - fz) > VISIBLE_RANGE || !w.collision.hasDetail(x, z)) { b[i * 3 + 1] = -1e5; continue; }
      b[i * 3 + 1] = w.collision.ground(x, z) + 0.22;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }

  update(dt, player) {
    this.uniforms.uScale.value = this.engine.renderer.domElement.height / (2 * Math.tan((this.engine.camera.fov * Math.PI) / 360));
    if (!this.world.active || !player.spawned) return;

    // Aufzeichnen: beim Gehen dicht, beim Gleiten gar nicht (die Spur gehört dem Boden)
    if (player.mode === 'walk') {
      const l = this._last;
      if (!l || Math.hypot(player.pos.x - l.x, player.pos.z - l.z) > 4) {
        this._last = { x: player.pos.x, z: player.pos.z };
        const g = this.world.toGeo(player.pos.x, player.pos.z, {});
        this.points.push(+g.lat.toFixed(6), +g.lon.toFixed(6));
        if (this.points.length > MAX_POINTS * 2) { this.points.splice(0, 2000); this.rebuild(); }
        else if (this.count < MAX_POINTS) {
          const n = this.count++;
          this.buffer[n * 3] = player.pos.x; this.buffer[n * 3 + 1] = player.pos.y + 0.22; this.buffer[n * 3 + 2] = player.pos.z;
          this.mesh.geometry.setDrawRange(0, this.count);
          this.mesh.geometry.attributes.position.needsUpdate = true;
        }
        this._dirty = true;
      }
    } else this._last = null;

    if (this._drape > 0) {
      this._drape -= dt;
      if (this._drape <= 0) this._drapeNow(player.pos.x, player.pos.z);
    }
  }
}
