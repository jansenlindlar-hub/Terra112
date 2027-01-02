// Boden und Meer einer Welt, die aus einer Formel kommt.
//
// GENESIS liefert sein Land als Funktion (Ort → Höhe). Hier wird daraus begehbares Gelände ohne Rand: ein Baum aus Kacheln, nah
// fein (0,8 m), fern grob, der mit einem mitwandert. Wie der Boden aussieht, steht in boden.js, das Meer in wasser.js.
//
// Nichts springt: Bevor eine Kachel gegen eine gröbere getauscht wird, hat jede ihrer Ecken schon deren Höhe und Neigung
// angenommen (Übergang im Vertex-Shader). Man sieht Berge wachsen, nicht umschalten.

import { nurFeld } from '../../render/schlank.js';
import { Uferkarte } from '../../render/wasserlicht.js';
import * as THREE from '../../../vendor/three.min.js';
import { bodenStoff, stimmeBoden } from './boden.js';
import { Wasser } from './wasser.js';

const N = 32, ROOT = 4096, LEAF = 32, STRIDE = N + 1, RAND = 2, W = N + 1 + 2 * RAND, FEIN = 1;      // FEIN: Eine Kachel teilt sich, wenn sie näher ist als FEIN × ihre Kantenlänge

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

// normal ist für alle Kacheln dasselbe Feld (ohne das Attribut zeichnet three Facetten); die wirkliche Neigung steht in aN: diese und
// die gröbere Fassung (x, z) · aG: Höhe in der gröberen Fassung, Kantenlänge der Kachel
const UEBERGANG = 'attribute vec4 aN;\nattribute vec2 aG;\nfloat gwMorph;\n';
const NEIGUNG = /* glsl */ `
{ vec3 d = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition; d.y = max(0.0, -d.y) * 0.8; gwMorph = smoothstep(${(1.4 * FEIN).toFixed(2)}, ${(1.94 * FEIN).toFixed(2)}, length(d) / aG.y); }
vec2 gwNN = mix(aN.xy, aN.zw, gwMorph); vec3 objectNormal = vec3(gwNN.x, sqrt(max(0.0, 1.0 - dot(gwNN, gwNN))), gwNN.y);
`;
const HOEHE = 'vec3 transformed = vec3(position.x, mix(position.y, aG.x, gwMorph), position.z);\n';

export class Terrain {
  /** @param {object|null} orte Darstellung der besonderen Orte (orte.js), klar: Das Meer ist nah durchsichtig */
  constructor({ scene, far = 9000, orte = null, klar = false }) {
    this.orte = orte; this.scene = scene; this.far = far; this.klar = klar; this.group = new THREE.Group(); scene.add(this.group);
    this.index = sharedIndex(); this.hoch = new THREE.BufferAttribute(Int8Array.from({ length: (STRIDE * STRIDE + 4 * STRIDE) * 4 }, (_, i) => (i % 4 === 1 ? 127 : 0)), 4, true); this.roots = new Map(); this.queue = []; this.stamp = 0; this.built = 0;
    this.uniforms = { uGenFar: { value: new THREE.Vector2(far * 0.72, far) } };
    this._h = new Float32Array(W * W); this.visible = 0; this.stand = 0;          // stand: ändert sich mit dem Land (infinity/boden.js)
  }

  /** @param {object} snap Schnappschuss der Welt (evolve/world.js) */
  setWorld(snap, h = snap.land.js) {
    this.snap = snap; this.h = h; if (this.orte?.karte) this.orte.karte.h = h; const sea = snap.land.sea || 0, g = snap.boden.glsl, l = snap.land.glsl, id = hashText(g + l); stimmeBoden(snap);
    if (id !== this._id) {
      this._id = id; const alt = this.material; this.material = bodenStoff({ key: id, glsl: g, sea, orte: this.orte, uniforms: this.uniforms, vertexPars: UEBERGANG, vertexNormal: NEIGUNG, vertexBegin: HOEHE });
      if (!this.meer) { this.meer = new Wasser({ scene: this.scene, far: this.far, orte: this.orte, klar: this.klar }); } this.meer.setze({ key: id, land: l, sea, uniforms: this.uniforms, snap });
      alt?.dispose(); this.group.traverse((o) => { if (o.isMesh) o.material = this.material; });
    }
    if (this._land !== l) { this._land = l; this.rebuild(); }
  }
  /** Nur dieser Kreis hat sich geändert (ein neuer Ort, ein Bauplatz): Kacheln darin neu bauen. karte: auch die Karte der Umgebung (relief.js) */
  neuIm(x, z, r, karte = true) {
    this.stand++;
    const o = this.orte?.alle.find((q) => q.x === x && q.z === z); if (o) r = Math.max(r, o.R * 2.8);          // ein Ort formt das Land weiter hinaus, als sein Kreis reicht (einbettung.js)
    const go = (n) => { if (x + r < n.x || x - r > n.x + n.size || z + r < n.z || z - r > n.z + n.size) return; n.stamp = -1; if (n.kids) n.kids.forEach(go); }; for (const n of this.roots.values()) go(n); if (karte) this.orte?.karte?.neu();
  }

  /** Das Land hat sich geändert: alles neu, die alten Kacheln bleiben stehen, bis die neuen da sind. */
  rebuild() { this.stand++; this.stamp++; this.queue.length = 0; this.orte?.karte?.neu(); }

  _build(node) {
    const { x, z, size } = node, H = this._h, d = size / N, h = this.h, count = STRIDE * STRIDE + 4 * STRIDE;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = h(x + (i - RAND) * d, z + (j - RAND) * d);
    const P = new Float32Array(count * 3), Q = new Int16Array(count * 4), G = new Float32Array(count * 2); let lo = 1e9, hi = -1e9, k = 0;
    const put = (i, j, drop) => {
      const c = (j + RAND) * W + i + RAND, y = H[c], nx = (H[c - 1] - H[c + 1]) / (2 * d), nz = (H[c - W] - H[c + W]) / (2 * d), l = 32767 / Math.sqrt(nx * nx + 1 + nz * nz), mx = (H[c - 2] - H[c + 2]) / (4 * d), mz = (H[c - 2 * W] - H[c + 2 * W]) / (4 * d), m = 32767 / Math.sqrt(mx * mx + 1 + mz * mz), oi = i & 1, oj = j & 1;
      // Höhe derselben Stelle in der nächstgröberen Kachel: auf deren Kanten und Diagonalen
      let g = y; if (oi && !oj) g = 0.5 * (H[c - 1] + H[c + 1]); else if (oj && !oi) g = 0.5 * (H[c - W] + H[c + W]); else if (oi && oj) g = (((i - 1) >> 1) + ((j - 1) >> 1)) & 1 ? 0.5 * (H[c - W + 1] + H[c + W - 1]) : 0.5 * (H[c - W - 1] + H[c + W + 1]);
      P[k * 3] = i * d; P[k * 3 + 1] = y - drop; P[k * 3 + 2] = j * d; Q[k * 4] = nx * l; Q[k * 4 + 1] = nz * l; Q[k * 4 + 2] = mx * m; Q[k * 4 + 3] = mz * m; G[k * 2] = g - drop; G[k * 2 + 1] = size; k++; if (y < lo) lo = y; if (y > hi) hi = y;
    };
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) put(i, j, 0);
    const drop = size * 0.03 + 0.4;
    for (let i = 0; i <= N; i++) put(i, 0, drop); for (let i = 0; i <= N; i++) put(i, N, drop); for (let j = 0; j <= N; j++) put(0, j, drop); for (let j = 0; j <= N; j++) put(N, j, drop);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', nurFeld(new THREE.BufferAttribute(P, 3))); g.setAttribute('normal', this.hoch); g.setAttribute('aN', nurFeld(new THREE.BufferAttribute(Q, 4, true))); g.setAttribute('aG', nurFeld(new THREE.BufferAttribute(G, 2))); g.setIndex(this.index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, (lo + hi) / 2, size / 2), Math.hypot(size * 0.708, (hi - lo) / 2 + drop));
    const m = new THREE.Mesh(g, this.material); m.position.set(x, 0, z); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.visible = false; this.group.add(m);
    if (node.mesh) { m.visible = node.mesh.visible; this._weg(node.mesh); }
    node.mesh = m; node.stamp = this.stamp; node.hi = hi; this.built++;
  }

  /** Räumt eine Kachel weg, ohne die geteilten Felder (Index, Normale) mitzunehmen: Sonst verlöre die Kachel, die gerade gebunden ist, ihre Puffer */
  _weg(mesh) { this.group.remove(mesh); const g = mesh.geometry; g.setIndex(null); g.deleteAttribute('normal'); g.dispose(); }
  _node(x, z, size) { return { x, z, size, mesh: null, kids: null, stamp: -1, used: 0, hi: 0 }; }
  _want(node, d) { if (node.stamp !== this.stamp) this.queue.push({ node, d }); }
  _hide(node) { if (node.mesh) node.mesh.visible = false; if (node.kids) for (const k of node.kids) this._hide(k); }

  _select(node, cx, cy, cz) {
    const { x, z, size } = node, dx = Math.max(x - cx, 0, cx - x - size), dz = Math.max(z - cz, 0, cz - z - size), d = Math.hypot(dx, dz, Math.max(0, cy - node.hi) * 0.8); node.used = this.frame;
    this._want(node, d + size * 0.2);
    if (size > LEAF && d < size * FEIN) {
      if (!node.kids) { const s = size / 2; node.kids = [this._node(x, z, s), this._node(x + s, z, s), this._node(x, z + s, s), this._node(x + s, z + s, s)]; }
      let ready = true; for (const k of node.kids) if (!k.mesh) { ready = false; this._want(k, d); }
      if (ready) { if (node.mesh) node.mesh.visible = false; for (const k of node.kids) this._select(k, cx, cy, cz); return; }
      for (const k of node.kids) this._hide(k);
    } else if (node.kids) { for (const k of node.kids) this._hide(k); if (this.frame - (node.kidsUsed || this.frame) > 600) { this._drop(node.kids); node.kids = null; } }
    if (d < size * FEIN) node.kidsUsed = this.frame;
    if (node.mesh) { node.mesh.visible = true; this.visible++; }
  }
  _drop(list) { for (const n of list) { if (n.mesh) { this._weg(n.mesh); n.mesh = null; } if (n.kids) this._drop(n.kids); n.kids = null; } }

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
    this.meer?.update(cam); if (this.meer) (this.ufer ||= new Uferkarte()).frame(cam, this.h, this.meer.sea);
  }

  dispose() { this.ufer?.dispose(); this.ufer = null; { let m = null; this.group.traverse((o) => { if (o.isMesh) m = o; }); if (m) { m.geometry.dispose(); this.group.remove(m); } }          // die letzte nimmt die geteilten Felder mit
    this._drop([...this.roots.values()]); this.roots.clear(); this.scene.remove(this.group); this.meer?.dispose(); this.meer = null; this.material?.dispose(); this.index = null; }
}
