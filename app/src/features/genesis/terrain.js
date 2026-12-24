// Boden und Meer einer Welt, die aus einer Formel kommt.
//
// GENESIS liefert sein Land als Funktion (Ort → Höhe), einmal für den Prozessor, einmal für die Grafik. Hier wird daraus
// begehbares Gelände ohne Rand: ein Baum aus Kacheln, nah fein (1,3 m), fern grob, der mit einem mitwandert. Die Farben des
// Bodens rechnet GENESIS' eigenes Programm im Shader; TERRA gibt nur die Körnung dazu (Fotos, auf Helligkeit reduziert).

import * as THREE from '../../../vendor/three.min.js';
import { patchMaterial } from '../../render/atmosphere.js';
import { base, isPBR } from '../../render/materials/common.js';
import { groundLib, LAYER } from '../../render/materials/ground-library.js';
import { GROUND_LIB_GLSL } from '../../render/materials/ground.js';

const N = 24, ROOT = 4096, LEAF = 32, STRIDE = N + 1;

/** Kurzer Fingerabdruck eines Programmtexts – neue Programme brauchen eigene Shader. */
export const hashText = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };

function sharedIndex() {
  const idx = [], v = (i, j) => j * STRIDE + i;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
  // Schürze: hängt an den vier Kanten nach unten und schließt die Fugen zu gröberen Nachbarn
  let s = STRIDE * STRIDE;
  const edge = (f, flip) => { for (let k = 0; k < N; k++) { const a = f(k), b = f(k + 1), c = s + k, d = s + k + 1; if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); } s += STRIDE; };
  edge((k) => v(k, 0), true); edge((k) => v(k, N), false); edge((k) => v(0, k), false); edge((k) => v(N, k), true);
  return new THREE.BufferAttribute(new Uint16Array(idx), 1);
}

const DETAIL = /* glsl */ `
${GROUND_LIB_GLSL}
// Körnung aus den Fotos der Bodenbibliothek: nur Helligkeit und Relief, die Farbe bleibt die von GENESIS
void gGrain(int L, float w, vec2 p, vec2 dx, vec2 dy, inout float lum, inout vec2 nrm, inout float rgh) {
  if (w < 0.01) return;
  vec4 sc = uLayerScale[L]; float fl = float(L); const vec3 K = vec3(0.2126, 0.7152, 0.0722);
  vec3 c = textureGrad(tGroundColor, vec3(p * sc.xy, fl), dx * sc.xy, dy * sc.xy).rgb;
  vec3 d = textureGrad(tGroundColor, vec3(vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y) * sc.xy * 0.19 + 0.3, fl), dx * sc.xy * 0.19, dy * sc.xy * 0.19).rgb;
  vec4 n = textureGrad(tGroundNR, vec3(p * sc.xy, fl), dx * sc.xy, dy * sc.xy); float a = max(dot(uLayerAvg[L].rgb, K), 0.012);
  lum += w * mix(1.0, dot(c, K) / a, 0.85) * mix(1.0, dot(d, K) / a, 0.5); nrm += w * (n.xy * 2.0 - 1.0); rgh += w * n.z;
}
`;

export class Terrain {
  constructor({ scene, far = 9000 }) {
    this.scene = scene; this.far = far; this.group = new THREE.Group(); scene.add(this.group);
    this.index = sharedIndex(); this.roots = new Map(); this.queue = []; this.stamp = 0; this.built = 0;
    this.uniforms = { uGenFar: { value: new THREE.Vector2(far * 0.72, far) } };
    this.water = null; this._h = new Float32Array((N + 3) * (N + 3)); this.visible = 0;
  }

  /** @param {object} snap Schnappschuss der Welt (evolve/world.js) */
  setWorld(snap) {
    this.snap = snap; this.h = snap.land.js; const sea = snap.land.sea || 0, g = snap.boden.glsl, l = snap.land.glsl, id = hashText(g + l);
    if (id !== this._id) {
      this._id = id; const lib = isPBR(), uniforms = { ...this.uniforms, ...(lib ? groundLib.uniforms : {}) };
      const old = [this.material, this.water?.material];
      this.material = patchMaterial(base({ roughness: 0.95 }), {
        key: `gen-ground-${id}-${lib ? 1 : 0}`, uniforms,
        fragmentPars: `uniform vec2 uGenFar;\n${lib ? DETAIL : ''}${g}\n`,
        fragmentMap: /* glsl */ `
vec3 gwN = normalize(vTerraN); float gwS = length(gwN.xz) / max(gwN.y, 0.08), gwH = vTerraWPos.y - ${sea.toFixed(2)};
float gwF = clamp(0.78 - gwH / 620.0 - gwS * 0.35, 0.0, 1.0);
vec3 gwC = gBoden(vTerraWPos, gwN, gwH, gwF);
float gwNear = 1.0 - smoothstep(60.0, 520.0, length(vTerraWPos - cameraPosition));
gwC *= 0.86 + 0.28 * terraNoise(vTerraWPos.xz * 0.11) * mix(1.0, terraNoise(vTerraWPos.xz * 0.9 + 7.0) * 1.7, gwNear * 0.5);
tRough = 0.92;
${lib ? /* glsl */ `if (uGroundLib > 0.01 && gwNear > 0.002) {
  vec2 p = vTerraWPos.xz, dx = dFdx(p), dy = dFdy(p); float jit = terraNoise(p * 0.35) - 0.5;
  float wR = smoothstep(0.55, 0.95, gwS + jit * 0.4), wS = (1.0 - wR) * (1.0 - smoothstep(1.5, 7.0, gwH + jit * 5.0)), wM = (1.0 - wR - wS) * smoothstep(0.42, 0.66, gwF + jit * 0.35), wE = max(0.0, 1.0 - wR - wS - wM);
  float lum = 0.0, rgh = 0.0; vec2 nrm = vec2(0.0);
  gGrain(${LAYER.rock}, wR, p, dx, dy, lum, nrm, rgh); gGrain(${LAYER.sand}, wS, p, dx, dy, lum, nrm, rgh); gGrain(${LAYER.meadow}, wM, p, dx, dy, lum, nrm, rgh); gGrain(${LAYER.soil}, wE, p, dx, dy, lum, nrm, rgh);
  float k = gwNear * uGroundLib; gwC *= mix(1.0, clamp(lum, 0.25, 2.2), k * 0.9); tNormalW = vec3(nrm.x, 0.0, -nrm.y) * k * 0.9; tRough = mix(tRough, clamp(rgh, 0.3, 1.0), k);
}` : ''}
gwC = mix(gwC, gwC * vec3(0.55, 0.6, 0.62), 1.0 - smoothstep(0.0, 1.2, gwH)); tRough = mix(tRough, 0.4, 1.0 - smoothstep(0.0, 0.8, gwH));   // nasser Saum
diffuseColor.rgb *= gwC;`,
        fragmentFinal: 'tEdge = smoothstep(uGenFar.x, uGenFar.y, length(vTerraWPos.xz - cameraPosition.xz));\n',
      });
      if (!this.water) { this.water = new THREE.Mesh(disc(this.far * 1.05)); this.water.renderOrder = 2; this.water.frustumCulled = false; this.water.receiveShadow = false; this.scene.add(this.water); }
      this.water.material = patchMaterial(base({ roughness: 0.06 }), {
        key: `gen-water-${id}-${lib ? 1 : 0}`, uniforms: lib ? { ...uniforms } : this.uniforms,
        fragmentPars: `uniform vec2 uGenFar;\n${lib ? 'uniform sampler2D tWaterN;\nuniform float uGroundLib;\n' : ''}${l}\n${g}\n`,
        fragmentMap: /* glsl */ `
float gwD = ${sea.toFixed(2)} - gLand(vTerraWPos.xz);
if (gwD < -0.05) discard;
vec2 wp = vTerraWPos.xz; float gwL = length(vTerraWPos - cameraPosition), gwK = 1.0 - smoothstep(150.0, 2400.0, gwL) * 0.85;
vec2 w1 = wp * 0.085 + uTime * vec2(0.031, 0.022), w2 = wp * 0.27 - uTime * vec2(0.043, 0.014); float hA = terraNoise(w1), hB = terraNoise(w2);
vec2 wg = (vec2(terraNoise(w1 + vec2(0.4, 0.0)), terraNoise(w1 + vec2(0.0, 0.4))) - hA) * 0.42 + (vec2(terraNoise(w2 + vec2(0.4, 0.0)), terraNoise(w2 + vec2(0.0, 0.4))) - hB) * 0.34;
${lib ? 'if (uGroundLib > 0.01) { vec2 u1 = wp * 0.031 + uTime * vec2(0.006, 0.004), u2 = wp * 0.12 - uTime * vec2(0.011, 0.004); wg = mix(wg, (texture2D(tWaterN, u1).rg - 0.5) * 0.7 + (texture2D(tWaterN, u2).rg - 0.5) * 0.55, uGroundLib); }' : ''}
vec3 bed = gBoden(vec3(wp.x, -gwD, wp.y), vec3(0.0, 1.0, 0.0), -gwD, 1.0) * 0.6;
vec3 through = exp(-max(gwD, 0.0) * vec3(0.42, 0.115, 0.085));
vec3 deep = mix(vec3(0.006, 0.05, 0.07), bed * vec3(0.1, 0.35, 0.4), 0.45);
vec3 wc = bed * through + deep * (1.0 - through);
float foam = (1.0 - smoothstep(0.02, 0.5 + 0.35 * sin(uTime * 0.7 + terraNoise(wp * 0.05) * 9.0), gwD)) * smoothstep(0.42, 0.62, terraNoise(wp * 1.3 + uTime * 0.12)) * gwK;
diffuseColor.rgb *= mix(wc, vec3(0.75), foam * 0.8);
tRough = mix(0.05, 0.8, foam); tNormalW = vec3(-wg.x, 0.0, -wg.y) * gwK * 1.3; tMirror = (1.0 - foam) * smoothstep(0.0, 0.25, gwD);`,
        fragmentFinal: 'tEdge = smoothstep(uGenFar.x, uGenFar.y, length(vTerraWPos.xz - cameraPosition.xz));\n',
      });
      for (const m of old) m?.dispose();
      this.group.traverse((o) => { if (o.isMesh) o.material = this.material; });
    }
    this.water.position.y = sea;
    if (this._land !== l) { this._land = l; this.rebuild(); }
  }

  /** Das Land hat sich geändert: alles neu, die alten Kacheln bleiben stehen, bis die neuen da sind. */
  rebuild() { this.stamp++; this.queue.length = 0; }

  _build(node) {
    const { x, z, size } = node, H = this._h, d = size / N, W = N + 3, h = this.h, count = STRIDE * STRIDE + 4 * STRIDE;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = h(x + (i - 1) * d, z + (j - 1) * d);
    const P = new Float32Array(count * 3), Q = new Int8Array(count * 4); let lo = 1e9, hi = -1e9, k = 0;
    const put = (i, j, drop) => {
      const c = (j + 1) * W + i + 1, y = H[c], nx = (H[c - 1] - H[c + 1]) / (2 * d), nz = (H[c - W] - H[c + W]) / (2 * d), l = 127 / Math.hypot(nx, 1, nz);
      P[k * 3] = i * d; P[k * 3 + 1] = y - drop; P[k * 3 + 2] = j * d; Q[k * 4] = nx * l; Q[k * 4 + 1] = l; Q[k * 4 + 2] = nz * l; k++; if (y < lo) lo = y; if (y > hi) hi = y;
    };
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) put(i, j, 0);
    const drop = size * 0.035 + 0.4;
    for (let i = 0; i <= N; i++) put(i, 0, drop); for (let i = 0; i <= N; i++) put(i, N, drop); for (let j = 0; j <= N; j++) put(0, j, drop); for (let j = 0; j <= N; j++) put(N, j, drop);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 4, true)); g.setIndex(this.index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, (lo + hi) / 2, size / 2), Math.hypot(size * 0.708, (hi - lo) / 2 + drop));
    const m = new THREE.Mesh(g, this.material); m.position.set(x, 0, z); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.visible = false; this.group.add(m);
    if (node.mesh) { this.group.remove(node.mesh); node.mesh.geometry.dispose(); }
    node.mesh = m; node.stamp = this.stamp; node.hi = hi; this.built++;
  }

  _node(x, z, size) { return { x, z, size, mesh: null, kids: null, stamp: -1, used: 0, hi: 0 }; }
  _want(node, d) { if (node.stamp !== this.stamp) this.queue.push({ node, d }); }
  _hide(node) { if (node.mesh) node.mesh.visible = false; if (node.kids) for (const k of node.kids) this._hide(k); }

  _select(node, cx, cy, cz) {
    const { x, z, size } = node, dx = Math.max(x - cx, 0, cx - x - size), dz = Math.max(z - cz, 0, cz - z - size), d = Math.hypot(dx, dz, Math.max(0, cy - node.hi) * 0.8); node.used = this.frame;
    this._want(node, d + size * 0.2);
    if (size > LEAF && d < size * 1.25) {
      if (!node.kids) { const s = size / 2; node.kids = [this._node(x, z, s), this._node(x + s, z, s), this._node(x, z + s, s), this._node(x + s, z + s, s)]; }
      let ready = true; for (const k of node.kids) if (!k.mesh) { ready = false; this._want(k, d); }
      if (ready) { if (node.mesh) node.mesh.visible = false; for (const k of node.kids) this._select(k, cx, cy, cz); return; }
      for (const k of node.kids) this._hide(k);
    } else if (node.kids) { for (const k of node.kids) this._hide(k); if (this.frame - (node.kidsUsed || this.frame) > 600) { this._drop(node.kids); node.kids = null; } }
    if (d < size * 1.25) node.kidsUsed = this.frame;
    if (node.mesh) { node.mesh.visible = true; this.visible++; }
  }
  _drop(list) { for (const n of list) { if (n.mesh) { this.group.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = null; } if (n.kids) this._drop(n.kids); n.kids = null; } }

  /** @param {number} ms so viel Rechenzeit darf das Bauen in diesem Bild kosten */
  update(cam, ms = 2) {
    if (!this.h) return; this.frame = (this.frame || 0) + 1; this.visible = 0; this.queue.length = 0;
    const rx = Math.floor(cam.x / ROOT), rz = Math.floor(cam.z / ROOT), r = Math.ceil(this.far / ROOT);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const x = (rx + i) * ROOT, z = (rz + j) * ROOT, dx = Math.max(x - cam.x, 0, cam.x - x - ROOT), dz = Math.max(z - cam.z, 0, cam.z - z - ROOT); if (Math.hypot(dx, dz) > this.far) continue;
      const key = `${rx + i},${rz + j}`; let n = this.roots.get(key); if (!n) this.roots.set(key, (n = this._node(x, z, ROOT)));
      this._select(n, cam.x, cam.y, cam.z);
    }
    for (const [key, n] of this.roots) if (this.frame - n.used > 300) { this._drop([n]); this.roots.delete(key); }
    this.pending = this.queue.length;
    if (this.queue.length) { this.queue.sort((a, b) => a.d - b.d); const end = performance.now() + ms; let k = 0; do this._build(this.queue[k++].node); while (k < this.queue.length && performance.now() < end); }
    if (this.water) this.water.position.set(Math.round(cam.x / 64) * 64, this.water.position.y, Math.round(cam.z / 64) * 64);
  }

  dispose() { this._drop([...this.roots.values()]); this.roots.clear(); this.scene.remove(this.group); if (this.water) { this.scene.remove(this.water); this.water.geometry.dispose(); this.water.material.dispose(); } this.material?.dispose(); this.index = null; }
}

function disc(R) {
  const P = [0, 0, 0], I = [], S = 64, rings = [60, 200, 600, 1600, 4000, R];
  rings.forEach((r) => { for (let i = 0; i < S; i++) { const a = (i / S) * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } });
  for (let i = 0; i < S; i++) I.push(0, 1 + ((i + 1) % S), 1 + i);
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < S; i++) { const a = 1 + k * S + i, b = 1 + k * S + ((i + 1) % S); I.push(a, b, a + S, b, b + S, a + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); return g;
}
