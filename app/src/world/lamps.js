// Laternen (Fassung 10): Ihr Licht steht in der Lichtkarte jeder Kachel (data/build/lightmap.js). Hier steht, was man
// von ihnen SIEHT: nah den Mast mit Ausleger, in der Ferne den Lichtpunkt – Tausende davon, ein Zeichenaufruf je Kachel.
// Aus der Höhe liegt eine Stadt nachts so da, wie man sie aus dem Flugzeug kennt: als Netz aus Lichtern.

import * as THREE from '../../vendor/three.min.js';
import { patchMaterial, atmo, ATMO_GLSL } from '../render/atmosphere.js';
import { LAMP_STRIDE, LAMP_HEIGHT } from '../data/build/lightmap.js';

const REACH = 150, MOVE = 14;     // Masten bis 150 m; neu ausgewählt wird, wenn man 14 m weiter ist

const POINT_VERT = /* glsl */ `
attribute float aWhite;
uniform float uPxScale, uPx;
uniform float uRain, uFogDensity, uNight;
varying vec3 vW; varying vec3 vC; varying float vK;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 v = viewMatrix * w;
  gl_Position = projectionMatrix * v;
  float d = max(-v.z, 0.5), haze = clamp(uRain + uFogDensity * 1500.0, 0.0, 1.0);
  float real = 1.7 * uPxScale / d;                        // Durchmesser des Scheins in Bildpunkten
  float size = clamp(real, 2.2 * uPx, 46.0 * uPx);
  gl_PointSize = size;
  // Kleiner als ein Bildpunkt kann er nicht werden – dann wird er im selben Maß schwächer
  float dim = min(1.0, (real * real) / (size * size));
  vK = haze;
  vC = mix(vec3(1.0, 0.56, 0.22), vec3(0.86, 0.92, 1.0), aWhite) * 26.0 * max(dim, 0.0012) * uNight * mix(0.10 + 0.25 * haze, 1.0, smoothstep(9.0, 75.0, d)) * smoothstep(1.5, 6.0, d) * step(0.02, uNight);   // nah leuchtet die Leuchte selbst, dort genügt ein Hauch
}`;
const POINT_FRAG = /* glsl */ `
varying vec3 vW; varying vec3 vC; varying float vK;
#define TERRA_SCHNITT
${ATMO_GLSL}
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float k = exp(-r * r * 26.0) + (0.012 + 0.07 * vK) * max(1.0 - r, 0.0) * max(1.0 - r, 0.0);
  vec3 c = vC * k;
  gl_FragColor = vec4(max(terraAtmosphere(c, vW) - terraAtmosphere(vec3(0.0), vW), 0.0), 0.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function merged(boxes) {
  const pos = [], nrm = [], idx = [];
  for (const [w, h, d, x, y, z] of boxes) {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z);
    const base = pos.length / 3;
    pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array);
    for (const i of g.index.array) idx.push(base + i);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); out.setIndex(idx);
  return out;
}

export class LampField {
  constructor({ root, engine }) {
    this.root = root; this.engine = engine;
    this.tiles = new Map();
    this.count = 0;
    this._at = { x: 1e9, z: 1e9, stamp: -1 }; this._stamp = 0;
    this.uniforms = { ...atmo, uPxScale: { value: 800 }, uPx: { value: 1 } };
    this.points = new THREE.ShaderMaterial({ vertexShader: POINT_VERT, fragmentShader: POINT_FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false });
    this.points.userData.shared = true;
    this.posts = this.heads = null;
  }

  _makePosts() {
    const n = this.engine.tierId === 'high' ? 200 : 110, std = this.engine.tier.pbr;
    const M = std ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
    const post = patchMaterial(new M({ color: 0x24272b, ...(std ? { roughness: 0.55, metalness: 0.6 } : {}) }), { key: 'terra-lamp-post' });
    const head = patchMaterial(new M({ color: 0xffffff, ...(std ? { roughness: 0.4, metalness: 0 } : {}) }), { key: 'terra-lamp-head', fragmentColor: 'totalEmissiveRadiance += diffuseColor.rgb * uNight * 14.0;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55), 0.7);\n' });
    this.posts = new THREE.InstancedMesh(merged([[0.13, LAMP_HEIGHT + 0.1, 0.13, 0, LAMP_HEIGHT / 2 - 0.05, 0], [0.24, 0.5, 0.24, 0, 0.25, 0], [1.65, 0.07, 0.07, 0.8, LAMP_HEIGHT + 0.06, 0], [0.74, 0.07, 0.24, 1.45, LAMP_HEIGHT + 0.03, 0]]), post, n);
    this.heads = new THREE.InstancedMesh(merged([[0.62, 0.05, 0.19, 1.45, LAMP_HEIGHT - 0.03, 0]]), head, n);
    for (const m of [this.posts, this.heads]) { m.frustumCulled = false; m.count = 0; this.root.add(m); }
    this.posts.castShadow = this.engine.tier.shadows > 0; this.posts.receiveShadow = false;
  }

  addTile(key, ox, oz, data) {
    this.removeTile(key);
    if (!data?.length) return;
    const n = data.length / LAMP_STRIDE, pos = new Float32Array(n * 3), white = new Float32Array(n);
    for (let i = 0; i < n; i++) { const o = i * LAMP_STRIDE; pos[i * 3] = data[o]; pos[i * 3 + 1] = data[o + 1]; pos[i * 3 + 2] = data[o + 2]; white[i] = data[o + 5]; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aWhite', new THREE.BufferAttribute(white, 1));
    const mesh = new THREE.Points(g, this.points);
    mesh.position.set(ox, 0, oz); mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.renderOrder = 4;
    this.root.add(mesh);
    this.tiles.set(key, { ox, oz, data, mesh, n });
    this.count += n; this._stamp++;
  }

  removeTile(key) {
    const t = this.tiles.get(key);
    if (!t) return;
    t.mesh.parent?.remove(t.mesh); t.mesh.geometry.dispose();
    this.tiles.delete(key); this.count -= t.n; this._stamp++;
  }

  clear() { for (const k of [...this.tiles.keys()]) this.removeTile(k); if (this.posts) this.posts.count = this.heads.count = 0; }
  dispose() { this.clear(); for (const m of [this.posts, this.heads]) if (m) { m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); } this.posts = this.heads = null; }

  /** @param {number} x,z Ort der Figur  @param {number} agl Höhe der Kamera über Grund */
  update(x, z, agl) {
    const on = atmo.uNight.value > 0.02, e = this.engine;
    for (const t of this.tiles.values()) t.mesh.visible = on;
    this.uniforms.uPxScale.value = e.renderHeight / (2 * Math.tan((e.camera.fov * Math.PI) / 360));
    this.uniforms.uPx.value = Math.max(0.75, e.renderHeight / (e.height || 800));
    if (!this.tiles.size) return;
    if (!this.posts) this._makePosts();
    if (agl > 220) { this.posts.count = this.heads.count = 0; this._at.x = 1e9; return; }
    if (Math.hypot(x - this._at.x, z - this._at.z) < MOVE && this._at.stamp === this._stamp) return;
    this._at = { x, z, stamp: this._stamp };
    const near = [];
    for (const t of this.tiles.values()) {
      for (let i = 0; i < t.data.length; i += LAMP_STRIDE) {
        const dx = t.ox + t.data[i] - x, dz = t.oz + t.data[i + 2] - z, d2 = dx * dx + dz * dz;
        if (d2 < REACH * REACH) near.push([d2, t, i]);
      }
    }
    near.sort((a, b) => a[0] - b[0]);
    const cap = this.posts.instanceMatrix.count, m = this._m || (this._m = new THREE.Matrix4()), c = this._c || (this._c = new THREE.Color());
    const n = Math.min(cap, near.length);
    for (let k = 0; k < n; k++) {
      const [, t, i] = near[k], d = t.data, ax = d[i + 3], az = d[i + 4];
      m.makeRotationY(Math.atan2(-az, ax));
      m.setPosition(t.ox + d[i] - ax * 1.45, d[i + 1] - LAMP_HEIGHT, t.oz + d[i + 2] - az * 1.45);
      this.posts.setMatrixAt(k, m); this.heads.setMatrixAt(k, m);
      const w = d[i + 5];
      this.heads.setColorAt(k, c.setRGB(1 + (0.86 - 1) * w, 0.56 + (0.92 - 0.56) * w, 0.22 + 0.78 * w));
    }
    this.posts.count = this.heads.count = n;
    this.posts.instanceMatrix.needsUpdate = this.heads.instanceMatrix.needsUpdate = true;
    if (this.heads.instanceColor) this.heads.instanceColor.needsUpdate = true;
    e.requestShadowUpdate();
  }
}
