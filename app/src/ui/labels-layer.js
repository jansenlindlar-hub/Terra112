// Schwebende Beschriftungen als HTML über der 3D-Ansicht: Ortsnamen, Gipfel,
// Orte von Interesse, Notizen an Laternen, Namen anderer Wanderer.
// HTML statt Textur: gestochen scharf in jeder Auflösung und jeder Schrift.

import * as THREE from '../../vendor/three.min.js';

export class LabelLayer {
  constructor(root, engine) {
    this.root = root;
    this.engine = engine;
    this.items = new Map(); // key → { el, item }
    this._v = new THREE.Vector3();
  }

  /**
   * Setzt die aktuelle Menge an Beschriftungen.
   * item: { key, cls, text, sub?, x, y, z }  (Weltkoordinaten)
   *    oder { key, cls, text, sx, sy, alpha, onTap? }  (Bildschirmkoordinaten)
   */
  set(list) {
    const seen = new Set();
    for (const item of list) {
      seen.add(item.key);
      let entry = this.items.get(item.key);
      if (!entry) {
        const el = document.createElement('div');
        el.className = 'wl ' + item.cls;
        el.style.opacity = '0';
        this.root.appendChild(el);
        entry = { el, item: null, text: null };
        this.items.set(item.key, entry);
        if (item.onTap) el.addEventListener('click', () => entry.item.onTap?.());
      }
      const text = item.text + (item.sub ? '\n' + item.sub : '');
      if (entry.text !== text) {
        entry.text = text;
        entry.el.textContent = item.text; // nie innerHTML: Namen kommen aus fremden Daten
        if (item.sub) { const s = document.createElement('small'); s.textContent = item.sub; entry.el.appendChild(s); }
      }
      if (entry.cls !== item.cls) { entry.cls = item.cls; entry.el.className = 'wl ' + item.cls; }
      entry.item = item;
    }
    for (const [key, entry] of this.items) {
      if (!seen.has(key)) { entry.el.remove(); this.items.delete(key); }
    }
  }

  clear() { this.set([]); }

  /** Positionen aktualisieren – jedes Bild. */
  place(camera) {
    const w = this.engine.width, h = this.engine.height, v = this._v;
    for (const { el, item } of this.items.values()) {
      let x, y, alpha;
      if (item.sx !== undefined) { x = item.sx; y = item.sy; alpha = item.alpha ?? 1; }
      else {
        v.set(item.x, item.y, item.z).applyMatrix4(camera.matrixWorldInverse);
        if (v.z > -0.5) { el.style.opacity = '0'; continue; }
        const depth = -v.z;
        v.applyMatrix4(camera.projectionMatrix);
        x = (v.x * 0.5 + 0.5) * w; y = (-v.y * 0.5 + 0.5) * h;
        const range = item.range || 200;
        alpha = Math.max(0, Math.min(1, (range - depth) / (range * 0.25))) * (item.alpha ?? 1);
        if (x < -80 || x > w + 80 || y < -20 || y > h + 40) alpha = 0;
      }
      el.style.opacity = alpha.toFixed(2);
      el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }
}
