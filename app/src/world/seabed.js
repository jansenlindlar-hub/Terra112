// Der Grund der Gewässer der Erde – und was dort lebt.
//
// Im Meer kommt die Tiefe aus dem Höhenmodell (es enthält den vermessenen Meeresboden, grob aufgelöst). Für Seen und Flüsse
// gibt es keine freie Karte ihres Grundes; dort wächst die Tiefe mit dem Abstand zum Ufer. Beides trifft sich am Ufer bei null.
// Gebaut wird nur ein Stück um den Taucher herum: Weiter sieht man unter Wasser ohnehin nicht.
//
// Das Leben am Grund stammt von GENESIS (src/evolve): Es sind seine Meeresarten, erfunden und nicht von dieser Welt.

import * as THREE from '../../vendor/three.min.js';
import { patchMaterial } from '../render/atmosphere.js';
import { base, isPBR } from '../render/materials/common.js';
import { groundLib, LAYER } from '../render/materials/ground-library.js';
import { GROUND_LIB_GLSL } from '../render/materials/ground.js';
import { hash2 } from '../core/math.js';

const NODE = 8, REACH = [5, 10, 16, 24, 36, 52, 76, 110, 160, 230, 330, 470, 660], N = 88, CELL = 4;
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash2(i, j) * (1 - u) + hash2(i + 1, j) * u) * (1 - v) + (hash2(i, j + 1) * (1 - u) + hash2(i + 1, j + 1) * u) * v; };
const fbm = (x, z) => (noise(x, z) * 0.57 + noise(x * 2.03 + 11, z * 2.03) * 0.29 + noise(x * 4.1, z * 4.1 + 5) * 0.14);
const shoreDepth = (d) => 0.7 + 0.15 * d + 0.0006 * d * d;

export class Seabed {
  constructor({ engine, world, scene }) { this.engine = engine; this.world = world; this.scene = scene; this.nodes = new Map(); this.mesh = null; this.flora = null; this.at = { x: 1e9, z: 0 }; this.idle = 0; this.arten = null; }

  clear() { this.nodes.clear(); this._drop(); }
  _drop() { if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; } this.flora?.dispose(); this.flora = null; this.at.x = 1e9; }

  /** Tiefe an einem Gitterpunkt (m, positiv); 0 = kein Wasser */
  _node(i, j) {
    const key = i * 65536 + j; let v = this.nodes.get(key); if (v !== undefined) return v;
    const C = this.world.collision, x = i * NODE, z = j * NODE; if (!C.isWater(x, z)) v = 0;
    else {
      let d = REACH[REACH.length - 1]; outer: for (let r = 0; r < REACH.length; r++) for (let a = 0; a < 12; a++) if (!C.isWater(x + Math.cos(a * 0.5236 + r) * REACH[r], z + Math.sin(a * 0.5236 + r) * REACH[r])) { d = r ? (REACH[r] + REACH[r - 1]) / 2 : 3; break outer; }
      const sea = -(C.seaDepth?.(x, z) ?? NaN), s = shoreDepth(d); v = Number.isNaN(sea) ? Math.min(s, 46) : Math.min(s, Math.max(sea, 3));
      v += (fbm(x * 0.021 + 7, z * 0.021) - 0.5) * (0.6 + v * 0.34) + (fbm(x * 0.11, z * 0.11 + 3) - 0.5) * 0.7; v = Math.max(0.35, v);
    }
    if (this.nodes.size > 24000) this.nodes.clear(); this.nodes.set(key, v); return v;
  }

  /** Höhe des Grundes (m über Meer) – NaN an Land */
  bed(x, z) {
    if (!this.world.collision.isWater(x, z)) return NaN; const u = x / NODE, w = z / NODE, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j;
    return this.world.ground(x, z) - ((this._node(i, j) * (1 - a) + this._node(i + 1, j) * a) * (1 - b) + (this._node(i, j + 1) * (1 - a) + this._node(i + 1, j + 1) * a) * b);
  }

  _build(cx, cz) {
    const x0 = Math.round(cx / CELL) * CELL - (N / 2) * CELL, z0 = Math.round(cz / CELL) * CELL - (N / 2) * CELL, S = N + 1, P = new Float32Array(S * S * 3), Q = new Float32Array(S * S * 3), H = new Float32Array(S * S), W = this.world, level = this.level;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const b = this.bed(x0 + i * CELL, z0 + j * CELL); H[j * S + i] = Number.isNaN(b) ? Math.min(W.ground(x0 + i * CELL, z0 + j * CELL), level + 0.5) : b; }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, l = H[j * S + Math.max(0, i - 1)], r = H[j * S + Math.min(N, i + 1)], u = H[Math.max(0, j - 1) * S + i], d = H[Math.min(N, j + 1) * S + i], nx = (l - r) / (2 * CELL), nz = (u - d) / (2 * CELL), q = 1 / Math.hypot(nx, 1, nz); P[k * 3] = i * CELL; P[k * 3 + 1] = H[k]; P[k * 3 + 2] = j * CELL; Q[k * 3] = nx * q; Q[k * 3 + 1] = q; Q[k * 3 + 2] = nz * q; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
    if (!this._idx) { const I = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * S + i; I.push(a, a + S, a + 1, a + 1, a + S, a + S + 1); } this._idx = new THREE.BufferAttribute(new Uint16Array(I), 1); } g.setIndex(this._idx);
    if (!this.mesh) { this.mesh = new THREE.Mesh(g, this._material()); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.scene.add(this.mesh); } else { this.mesh.geometry.dispose(); this.mesh.geometry = g; }
    this.mesh.position.set(x0, 0, z0); this.at = { x: cx, z: cz };
  }

  _material() {
    const lib = isPBR(); return patchMaterial(base({ roughness: 0.95 }), {
      key: `terra-seabed-${lib ? 1 : 0}`, uniforms: lib ? { ...groundLib.uniforms } : {}, fragmentPars: lib ? GROUND_LIB_GLSL : '',
      fragmentMap: /* glsl */ `
vec2 p = vTerraWPos.xz; vec3 sN = normalize(vTerraN); float jit = terraNoise(p * 0.13) - 0.5, rock = smoothstep(0.42, 0.75, length(sN.xz) / max(sN.y, 0.1) + jit * 0.5), grit = (1.0 - rock) * smoothstep(0.1, 0.4, terraNoise(p * 0.035 + 9.0) - 0.42);
vec3 sand = vec3(0.50, 0.43, 0.31), stone = vec3(0.17, 0.165, 0.15), pebble = vec3(0.27, 0.25, 0.21), sc = sand * (1.0 - rock - grit) + stone * rock + pebble * grit; sc *= 0.8 + 0.4 * terraNoise(p * 0.7); tRough = 0.95;
// Rippel im Sand, wie sie die Dünung hinterlässt
float rp = sin(dot(p, vec2(0.83, 0.55)) * 6.0 + terraNoise(p * 0.5) * 5.0); sc *= 1.0 + 0.10 * rp * (1.0 - rock) * (1.0 - smoothstep(6.0, 40.0, length(vTerraWPos - cameraPosition)));
${lib ? `if (uGroundLib > 0.01) { const vec3 K = vec3(0.2126, 0.7152, 0.0722); int L = rock > 0.5 ? ${LAYER.rock} : grit > 0.5 ? ${LAYER.gravel} : ${LAYER.sand}; vec4 ls = uLayerScale[L]; vec2 dx = dFdx(p) * ls.xy, dy = dFdy(p) * ls.xy; vec3 t = textureGrad(tGroundColor, vec3(p * ls.xy, float(L)), dx, dy).rgb; vec4 n = textureGrad(tGroundNR, vec3(p * ls.xy, float(L)), dx, dy); sc *= mix(1.0, clamp(dot(t, K) / max(dot(uLayerAvg[L].rgb, K), 0.012), 0.3, 2.0), uGroundLib * 0.85); tNormalW = vec3(n.x * 2.0 - 1.0, 0.0, 1.0 - n.y * 2.0) * uGroundLib; }` : ''}
diffuseColor.rgb *= sc;`,
    });
  }

  /** Arten für das Meer (Schnappschuss von GENESIS) */
  setLife(arten) { this.arten = arten; if (this.flora) this.flora.setKinds(arten, false); }

  /** @param {object} player  @param {THREE.Camera} cam  @param {boolean} under Auge unter Wasser */
  update(dt, player, cam, under) {
    const near = under || player.under || (player.overWater && player.agl < 14);
    if (!near) { if (this.mesh && (this.idle += dt) > 20) this._drop(); if (this.mesh) this.mesh.visible = false; if (this.flora) this.flora.group.visible = false; return; }
    this.idle = 0; const x = player.pos.x, z = player.pos.z, level = this.world.ground(x, z); if (this.level === undefined || Math.abs(level - this.level) > 1.5) { this.level = level; this._drop(); }
    if (!this.mesh || Math.hypot(x - this.at.x, z - this.at.z) > 44) this._build(x, z);
    this.mesh.visible = under;
    if (!this.flora && this.arten?.length) { const B = (px, pz) => { const b = this.bed(px, pz); return Number.isNaN(b) ? this.level : b; }; this.flora = new this.Flora({ scene: this.scene, engine: this.engine, h: B, level: this.level }); this.flora.setKinds(this.arten, true); }
    if (this.flora) { this.flora.group.visible = under; this.flora.update(dt, cam, player, 0.6, 1.4); }
  }
}
