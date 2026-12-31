// Schwebende Beschriftungen als HTML über der 3D-Ansicht: Ortsnamen, Gipfel,
// Orte von Interesse, Notizen an Laternen, Namen anderer Wanderer.
// HTML statt Textur: gestochen scharf in jeder Auflösung und jeder Schrift.
//
// Zwei Schilder übereinander liest niemand. In der Welt weicht darum das weniger wichtige: Es verblasst, bis es wieder Platz hat.

import * as THREE from '../../vendor/three.min.js';

/** Wer wem weicht: Menschen zuerst, dann Notizen, dann Orte in der Nähe, dann Ferne */
const RANG = { peer: 0, note: 1, poi: 2, place: 3, water: 3, peak: 4, town: 5 };
/**
 * Entscheidet, welche Schilder stehen dürfen. S: Schilder mit l, o, r, u (Kasten in Punkten), rang, tiefe und zu (0 … 1, wie sehr es gerade zu sehen ist), belegt: Kästen, die frei bleiben müssen.
 * Setzt je Schild frei. Was schon steht, gilt ein Fünftel näher, als es ist: Sonst wechselten zwei gleich ferne sich im Takt der Schritte ab
 */
export function ausduennen(S, belegt = []) {
  const B = belegt.slice(), nah = (e) => e.tiefe * (e.zu > 0.5 ? 0.8 : 1); for (const e of S.sort((p, q) => p.rang - q.rang || nah(p) - nah(q))) { e.frei = !B.some((k) => e.l < k.r && e.r > k.l && e.o < k.u && e.u > k.o); if (e.frei) B.push(e); } return S;
}

export class LabelLayer {
  constructor(root, engine) {
    this.root = root;
    this.engine = engine;
    this.items = new Map(); // key → { el, item }
    this._v = new THREE.Vector3(); this._S = []; this._meide = [];
  }

  /** Flächen des Bildschirms, auf denen kein Schild der Welt stehen soll (Ortsname, Knöpfe, Leiste). Gemessen wird höchstens zweimal je Sekunde, mit der neuen Liste */
  meide(auswahl) { this._meide = [...document.querySelectorAll(auswahl)].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0).map((q) => ({ l: q.left, r: q.right, o: q.top, u: q.bottom })); }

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
        entry = { el, item: null, text: null, b: 0, zu: 0 };
        this.items.set(item.key, entry);
        if (item.onTap) el.addEventListener('click', () => entry.item.onTap?.());
      }
      const text = item.text + (item.sub ? '\n' + item.sub : '');
      if (entry.text !== text) {
        entry.text = text; entry.b = 0;
        entry.el.textContent = item.text; // nie innerHTML: Namen kommen aus fremden Daten
        if (item.sub) { const s = document.createElement('small'); s.textContent = item.sub; entry.el.appendChild(s); }
      }
      if (entry.cls !== item.cls) { entry.cls = item.cls; entry.b = 0; entry.el.className = 'wl ' + item.cls; }
      entry.item = item;
    }
    for (const [key, entry] of this.items) {
      if (!seen.has(key)) { entry.el.remove(); this.items.delete(key); }
    }
  }

  clear() { this.set([]); }

  /** Positionen aktualisieren – jedes Bild. */
  place(camera) {
    const w = this.engine.width, h = this.engine.height, v = this._v, S = this._S; S.length = 0;
    for (const e of this.items.values()) {
      const { el, item } = e; let x, y, alpha;
      if (item.sx !== undefined) { x = item.sx; y = item.sy; alpha = item.alpha ?? 1; e.zu = 1; }
      else {
        v.set(item.x, item.y, item.z).applyMatrix4(camera.matrixWorldInverse);
        if (v.z > -0.5) { el.style.opacity = '0'; e.zu = 0; continue; }
        const depth = -v.z;
        v.applyMatrix4(camera.projectionMatrix);
        x = (v.x * 0.5 + 0.5) * w; y = (-v.y * 0.5 + 0.5) * h;
        const range = item.range || 200;
        alpha = Math.max(0, Math.min(1, (range - depth) / (range * 0.25))) * (item.alpha ?? 1);
        if (x < -80 || x > w + 80 || y < -20 || y > h + 40) alpha = 0;
        if (alpha > 0.02) { if (!e.b) { e.b = el.offsetWidth; e.h = el.offsetHeight; } e.l = x - e.b / 2 - 4; e.r = x + e.b / 2 + 4; e.o = y - e.h - 2; e.u = y; e.tiefe = depth; e.rang = RANG[item.cls] ?? 2; S.push(e); } else e.zu = 0;
      }
      e.alpha = alpha; e.x = x; e.y = y;
    }
    for (const e of ausduennen(S, this._meide)) e.zu += ((e.frei ? 1 : 0) - e.zu) * 0.14;
    for (const e of this.items.values()) { if (e.x === undefined || e.alpha === undefined) continue; e.el.style.opacity = (e.alpha * e.zu).toFixed(2); e.el.style.transform = `translate(-50%, -100%) translate(${e.x.toFixed(1)}px, ${e.y.toFixed(1)}px)`; }
  }
}
