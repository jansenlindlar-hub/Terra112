// Der Grund der Gewässer der Erde – und was dort lebt.
//
// Im Meer kommt die Tiefe aus dem Höhenmodell (es enthält den vermessenen Meeresboden, grob aufgelöst). Für Seen und Flüsse
// gibt es keine freie Karte ihres Grundes; dort wächst die Tiefe mit dem Abstand zum Ufer – errechnet, nicht gemessen. Beides trifft
// sich am Ufer: Dort steht man knöcheltief, nach wenigen Metern trägt das Wasser, auch in einem schmalen Kanal.
// Gemerkt wird je Gitterpunkt nur der Abstand zum Ufer, im Wasser positiv, an Land negativ; dazwischen wird gemittelt. So liegt die
// Uferlinie auch zwischen zwei Punkten richtig. Nah am Ufer gilt ein feineres Gitter, sonst hätte ein Kanal keine Mitte. Gebaut wird nur ein Stück um den Taucher herum: Weiter sieht man unter Wasser nicht.
//
// Das Leben am Grund stammt von GENESIS (src/evolve): Es sind seine Meeresarten, erfunden und nicht von dieser Welt.

import * as THREE from '../../vendor/three.min.js';
import { patchMaterial } from '../render/atmosphere.js';
import { base, isPBR } from '../render/materials/common.js';
import { groundLib, LAYER } from '../render/materials/ground-library.js';
import { GROUND_LIB_GLSL } from '../render/materials/ground.js';
import { hash2 } from '../core/math.js';

const NODE = 8, FEIN = 3, REACH = [2.5, 5, 8, 12, 17, 24, 36, 52, 76, 110, 160, 230, 330, 470, 660], N = 88, CELL = 4, SEE = 46;      // SEE: tiefer wird kein Binnengewässer [m]
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash2(i, j) * (1 - u) + hash2(i + 1, j) * u) * (1 - v) + (hash2(i, j + 1) * (1 - u) + hash2(i + 1, j + 1) * u) * v; };
const fbm = (x, z) => (noise(x, z) * 0.57 + noise(x * 2.03 + 11, z * 2.03) * 0.29 + noise(x * 4.1, z * 4.1 + 5) * 0.14);
/** Tiefe [m] bei d Metern Abstand zum Ufer: erst zügig, dann gemächlich */
export const uferTiefe = (d) => 0.25 + 0.27 * Math.min(d, 12) + 0.15 * Math.max(0, d - 12) + 0.0006 * d * d;

export class Seabed {
  constructor({ engine, world, scene }) { this.engine = engine; this.world = world; this.scene = scene; this.nodes = new Map(); this.fein = new Map(); this.mesh = null; this.flora = null; this.at = { x: 1e9, z: 0 }; this.idle = 0; this.arten = null; }

  clear() { this.nodes.clear(); this.fein.clear(); this._drop(); }
  _drop() { if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; } this.flora?.dispose(); this.flora = null; this._bau = null; this.at.x = 1e9; }

  /** Abstand zum Ufer an einem Gitterpunkt [m]: positiv im Wasser, an Land negativ (dort nur bis zum dritten Ring gesucht). M: Gitter mit Weite g */
  _node(M, g, i, j) {
    const key = i * 65536 + j; let v = M.get(key); if (v !== undefined) return v;
    const C = this.world.collision, x = i * g, z = j * g, nass = C.isWater(x, z), n = nass ? REACH.length : 3; v = REACH[n - 1];
    ring: for (let r = 0; r < n; r++) for (let k = 0; k < 12; k++) {
      const a = k * 0.5236 + r, s = Math.sin(a), c = Math.cos(a); if (C.isWater(x + c * REACH[r], z + s * REACH[r]) === nass) continue;
      v = REACH[r]; for (const q of [0, 0.13, -0.13, 0.26, -0.26, 0.39, -0.39]) { const sq = Math.sin(a + q), cq = Math.cos(a + q); let lo = 0, hi = v; if (C.isWater(x + cq * hi, z + sq * hi) === nass) continue; for (let e = 0; e < 6; e++) { const m = (lo + hi) / 2; if (C.isWater(x + cq * m, z + sq * m) === nass) lo = m; else hi = m; } v = hi; }          // Zwölf Richtungen sind grob: Daneben kann das Ufer noch näher sein
      break ring;
    }
    if (M.size > 30000) M.clear(); M.set(key, (v = nass ? v : -v)); return v;
  }
  _mitte(M, g, x, z) { const u = x / g, w = z / g, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j; return (this._node(M, g, i, j) * (1 - a) + this._node(M, g, i + 1, j) * a) * (1 - b) + (this._node(M, g, i, j + 1) * (1 - a) + this._node(M, g, i + 1, j + 1) * a) * b; }

  /** Wassertiefe an einer nassen Stelle [m] */
  tiefe(x, z) {
    let d = this._mitte(this.nodes, NODE, x, z); if (d < 14) { const k = Math.max(0, (d - 9) / 5); d = d * k + this._mitte(this.fein, FEIN, x, z) * (1 - k); } d = Math.max(0, d);
    const s = uferTiefe(d), meer = this.world.collision.seaDepth?.(x, z) ?? NaN, v = Math.min(s, Number.isNaN(meer) ? SEE : Math.max(-meer, 3));
    return Math.max(0.2, v + Math.min(1, d / 6) * ((fbm(x * 0.021 + 7, z * 0.021) - 0.5) * (0.6 + v * 0.34) + (fbm(x * 0.11, z * 0.11 + 3) - 0.5) * 0.7));
  }

  /** Höhe des Grundes (m über Meer) – NaN an Land */
  bed(x, z) { return this.world.collision.isWater(x, z) ? this.world.ground(x, z) - this.tiefe(x, z) : NaN; }

  /** Baut den Grund um (cx, cz) in Portionen: Zeile um Zeile, höchstens ms Millisekunden je Bild. Bis er fertig ist, bleibt der alte liegen. @returns {boolean} fertig? */
  _build(cx, cz, ms) {
    const S = N + 1, W = this.world, level = this.level; let B = this._bau; if (!B) B = this._bau = { cx, cz, x0: Math.round(cx / CELL) * CELL - (N / 2) * CELL, z0: Math.round(cz / CELL) * CELL - (N / 2) * CELL, H: new Float32Array(S * S), j: 0 }; const { x0, z0, H } = B, end = performance.now() + ms;
    for (; B.j < S; B.j++) { if (performance.now() > end) return false; for (let i = 0; i < S; i++) { const x = x0 + i * CELL, z = z0 + B.j * CELL, b = this.bed(x, z); H[B.j * S + i] = Number.isNaN(b) ? Math.min(W.ground(x, z), level + 0.5) : b; } }
    const P = new Float32Array(S * S * 3), Q = new Float32Array(S * S * 3); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, l = H[j * S + Math.max(0, i - 1)], r = H[j * S + Math.min(N, i + 1)], u = H[Math.max(0, j - 1) * S + i], d = H[Math.min(N, j + 1) * S + i], nx = (l - r) / (2 * CELL), nz = (u - d) / (2 * CELL), q = 1 / Math.hypot(nx, 1, nz); P[k * 3] = i * CELL; P[k * 3 + 1] = H[k]; P[k * 3 + 2] = j * CELL; Q[k * 3] = nx * q; Q[k * 3 + 1] = q; Q[k * 3 + 2] = nz * q; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
    if (!this._idx) { const I = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * S + i; I.push(a, a + S, a + 1, a + 1, a + S, a + S + 1); } this._idx = new THREE.BufferAttribute(new Uint16Array(I), 1); } g.setIndex(this._idx);
    if (!this.mesh) { this.mesh = new THREE.Mesh(g, this._material()); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.scene.add(this.mesh); } else { this.mesh.geometry.dispose(); this.mesh.geometry = g; }
    this.mesh.position.set(x0, 0, z0); this.at = { x: B.cx, z: B.cz }; this._bau = null; return true;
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
    if (this._bau || !this.mesh || Math.hypot(x - this.at.x, z - this.at.z) > 44) this._build(x, z, 3);
    const nass = under || cam.position.y < this.level + 0.5; if (this.mesh) this.mesh.visible = nass;          // auch, während die Linse noch halb im Wasser steht
    if (!this.flora && this.arten?.length) { const B = (px, pz) => { const b = this.bed(px, pz); return Number.isNaN(b) ? this.level : b; }; this.flora = new this.Flora({ scene: this.scene, engine: this.engine, h: B, level: this.level }); this.flora.setKinds(this.arten, true); }
    if (this.flora) { this.flora.group.visible = nass; this.flora.update(dt, cam, player, 0.6, 1.4); }
  }
}
