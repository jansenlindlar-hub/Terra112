// Lichter: kleine schwebende Laternen mit einer Notiz, die man an einem Ort
// zurücklässt. Sie bleiben dort (lokal gespeichert) und leuchten auch auf dem
// Globus. In einer späteren Online-Version sind es die Nachrichten, die
// Menschen einander an echten Orten hinterlassen.

import * as THREE from '../../vendor/three.min.js';
import { bus } from '../core/events.js';

const RANGE = 5000;

export class Lanterns {
  constructor({ scene, world, store }) {
    this.scene = scene;
    this.world = world;
    this.store = store;
    this.items = [];            // { id, lat, lon, note, at }
    this.meshes = new Map();    // id → { group, x, z, y }
    this.geo = new THREE.OctahedronGeometry(1);
    this.mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.9) });
    this.glowMat = null;
    this._t = 0;
    bus.on('world:enter', () => this.sync());
    bus.on('world:reanchor', () => this.sync());
    bus.on('tile:ready', (t) => { if (!t.far && !t.lite) this._settle = 0.5; });
  }

  async load() {
    this.items = (await this.store.get('lanterns', [])) || [];
    return this;
  }

  _save() { this.store.set('lanterns', this.items); bus.emit('lanterns:changed', this); }

  _glow() {
    if (this.glowMat) return this.glowMat;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,225,180,1)');
    g.addColorStop(0.3, 'rgba(255,185,110,0.5)');
    g.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.glowMat = new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    return this.glowMat;
  }

  /** Setzt ein Licht an die Position des Wanderers. */
  place(player, note) {
    const g = this.world.toGeo(player.pos.x, player.pos.z, {});
    const item = { id: Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), lat: +g.lat.toFixed(6), lon: +g.lon.toFixed(6), note: String(note || '').slice(0, 90), at: Date.now() };
    this.items.push(item);
    this._save();
    this._spawn(item);
    return item;
  }

  remove(id) {
    this.items = this.items.filter((i) => i.id !== id);
    const m = this.meshes.get(id);
    if (m) { this.scene.remove(m.group); this.meshes.delete(id); }
    this._save();
  }

  _spawn(item) {
    if (this.meshes.has(item.id) || !this.world.active) return;
    const p = this.world.toLocal(item.lat, item.lon, {});
    if (Math.hypot(p.x, p.z) > 80000) return;
    const group = new THREE.Group();
    const body = new THREE.Mesh(this.geo, this.mat);
    body.scale.set(0.2, 0.3, 0.2);
    const glow = new THREE.Sprite(this._glow());
    glow.scale.setScalar(2.4);
    group.add(body, glow);
    group.userData.glow = glow;
    const entry = { group, x: p.x, z: p.z, y: this.world.ground(p.x, p.z) + 1.7, phase: Math.random() * 6, item };
    group.position.set(p.x, entry.y, p.z);
    this.scene.add(group);
    this.meshes.set(item.id, entry);
  }

  /** Laternen für den aktuellen Ort erzeugen, alle anderen entfernen. */
  sync() {
    for (const m of this.meshes.values()) this.scene.remove(m.group);
    this.meshes.clear();
    if (!this.world.active) return;
    for (const item of this.items) this._spawn(item);
    this._settle = 0.5;
  }

  update(dt, focus, night) {
    this._t += dt;
    if (this._settle > 0) {
      this._settle -= dt;
      if (this._settle <= 0) {
        for (const m of this.meshes.values()) {
          const roof = this.world.collision.roofAt(m.x, m.z, Infinity);
          m.y = Math.max(this.world.ground(m.x, m.z), roof) + 1.7;
        }
      }
    }
    for (const m of this.meshes.values()) {
      const near = Math.abs(m.x - focus.x) < RANGE && Math.abs(m.z - focus.z) < RANGE;
      m.group.visible = near;
      if (!near) continue;
      m.group.position.y = m.y + Math.sin(this._t * 1.3 + m.phase) * 0.14;
      m.group.rotation.y = this._t * 0.5 + m.phase;
      m.group.userData.glow.scale.setScalar(1.6 + night * 2.2 + Math.sin(this._t * 2.1 + m.phase) * 0.15);
    }
  }

  /** Laternen in Sichtweite – für die Notiz-Schilder. */
  labelsNear(x, z, range = 70) {
    const out = [];
    for (const m of this.meshes.values()) {
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < range) out.push({ id: m.item.id, note: m.item.note, x: m.x, y: m.group.position.y + 0.7, z: m.z, d });
    }
    return out;
  }
}
