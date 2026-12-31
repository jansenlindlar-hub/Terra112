// Bodendetails nahe der Kamera: Grasbüschel auf Rasen und Wiese – nur auf der Stufe „high“.
//
// Ein festes Raster von Büscheln (halber Meter Abstand) liegt wie ein Teppich um die Figur und
// wandert mit: Läuft man weiter, werden nur die Reihen neu belegt, die am Rand hinzukommen.
// Wo Gras wächst, sagt die Klassen-Maske der Kachel (data/build/ground.js): volle Rasen- und
// Wiesenflächen, nicht auf Straßen, Wegen, Wasser. Ein instanzierter Zeichenaufruf.
// Die Halme sind erzeugt (kein Foto); ihre Farbe folgt dem Bodenfoto darunter.

import * as THREE from '../../vendor/three.min.js';
import { hash2, rng } from '../core/math.js';
import { createGrassMaterial } from './materials/ground.js';

const N = 104;          // Büschel je Seite
const CELL = 0.48;      // m
const RANGE = (N * CELL) / 2;

/** Halme als Bild: Helligkeit und Deckkraft, die Farbe kommt im Shader vom Boden. */
function bladeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  const rand = rng(4711);
  for (let i = 0; i < 84; i++) {
    const x = 5 + rand() * 246, h = 40 + rand() * 84, lean = (rand() - 0.5) * 44, w = 1.1 + rand() * 1.7;
    const l = 95 + rand() * 130;
    ctx.fillStyle = `rgb(${l | 0},${l | 0},${l | 0})`;
    ctx.beginPath();
    ctx.moveTo(x - w, 128);
    ctx.quadraticCurveTo(x - w * 0.6 + lean * 0.35, 128 - h * 0.55, x + lean, 128 - h);
    ctx.quadraticCurveTo(x + w * 0.6 + lean * 0.35, 128 - h * 0.55, x + w, 128);
    ctx.closePath(); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}

export class GroundDetail {
  /**
   * @param {object} o { root, sample(x, z) → 0 kein Gras | 1 Rasen | 2 Wiese | -1 unbekannt, ground(x, z) → Höhe }
   */
  constructor({ root, sample, ground, shadows }) {
    this.sample = sample; this.ground = ground;
    const g = new THREE.InstancedBufferGeometry();
    const pos = [], uv = [], idx = [];
    for (let q = 0; q < 3; q++) {
      const a = (q / 3) * Math.PI, cx = Math.cos(a) * 0.5, cz = Math.sin(a) * 0.5, b = q * 4, u0 = q * 0.31;
      pos.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz);
      uv.push(u0, 0, u0 + 0.36, 0, u0 + 0.36, 1, u0, 1);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * N * 4), 4);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(N * N * 2), 2);
    this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aGrass', this.a);     // x, y, z, Größe (0 = keins)
    g.setAttribute('aGrass2', this.b);    // Drehung, Wiese (1) oder Rasen (0)
    g.instanceCount = N * N;
    this.texture = bladeTexture();
    this.mesh = new THREE.Mesh(g, createGrassMaterial(this.texture, RANGE));
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = !!shadows;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    root.add(this.mesh);
    this.cx = this.cz = null;
    this.stamp = -1;
    this.count = 0;
  }

  _fill(gx, gz) {
    const slot = ((((gz % N) + N) % N) * N + (((gx % N) + N) % N));
    const r1 = hash2(gx, gz), r2 = hash2(gx + 7919, gz - 104729);
    const x = (gx + 0.15 + r1 * 0.7) * CELL, z = (gz + 0.15 + r2 * 0.7) * CELL;
    const kind = this.sample(x, z);
    const a = this.a.array, b = this.b.array;
    if (kind > 0 && hash2(gx * 3 + 1, gz * 5 + 2) < (kind === 1 ? 0.82 : 0.9)) {
      a[slot * 4] = x; a[slot * 4 + 1] = this.ground(x, z) - 0.02; a[slot * 4 + 2] = z;
      a[slot * 4 + 3] = (kind === 2 ? 1.25 : 0.72) * (0.7 + r2 * 0.6);
      b[slot * 2] = r1 * 6.2832; b[slot * 2 + 1] = kind === 2 ? 1 : 0;
    } else a[slot * 4 + 3] = 0;
  }

  /**
   * @param {number} fx,fz Mitte (die Figur)  @param {number} agl Höhe der Kamera über dem Boden
   * @param {number} stamp ändert sich, wenn neue Kacheln dazugekommen sind
   */
  update(fx, fz, agl, stamp) {
    if (agl > 45) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    const cx = Math.floor(fx / CELL), cz = Math.floor(fz / CELL), h = N / 2;
    if (this.cx === null || stamp !== this.stamp || Math.abs(cx - this.cx) >= N || Math.abs(cz - this.cz) >= N) {
      for (let gz = cz - h; gz < cz + h; gz++) for (let gx = cx - h; gx < cx + h; gx++) this._fill(gx, gz);
    } else if (cx === this.cx && cz === this.cz) return;
    else {
      // nur die neu hinzugekommenen Spalten und Reihen belegen
      const x0 = cx > this.cx ? this.cx + h : cx - h, x1 = cx > this.cx ? cx + h : this.cx - h;
      for (let gx = x0; gx < x1; gx++) for (let gz = cz - h; gz < cz + h; gz++) this._fill(gx, gz);
      const z0 = cz > this.cz ? this.cz + h : cz - h, z1 = cz > this.cz ? cz + h : this.cz - h;
      for (let gz = z0; gz < z1; gz++) for (let gx = cx - h; gx < cx + h; gx++) this._fill(gx, gz);
    }
    this.cx = cx; this.cz = cz; this.stamp = stamp;
    this.a.needsUpdate = true; this.b.needsUpdate = true;
  }

  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.texture.dispose();
  }
}
