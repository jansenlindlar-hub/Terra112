// Kollision und Höhenabfragen. Ein globales Raster über alle geladenen Kacheln
// beantwortet: Wie hoch ist der Boden hier? Stehe ich in einem Gebäude? Auf
// welchem Dach? Ist hier Wasser? Arbeitet rein auf Zahlen – kein three.js.

import { gridHeight } from '../data/grid.js';

const CELL = 64; // Meter
const PLATTE = 0.7;  // so dick ist eine Brückenplatte
const cellKey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

export class Collision {
  constructor() {
    this.tiles = new Map();   // key → Kachel-Datensatz (Detail)
    this.far = new Map();     // key → Kachel-Datensatz (Fernsicht, nur Höhen)
    this.cells = new Map();   // Rasterzelle → [tileId * 65536 + Gebäudeindex]
    this.byId = new Map();
    this.solids = new Map();  // key → feste Kleinkörper der Ausstattung (Kreise mit Oberkante), siehe world/props.js
    this._nextId = 1;
    this._last = null;
    this._lastFar = null;
  }

  addTile(key, ox, oz, T, data) {
    const t = {
      id: this._nextId++, key, ox, oz, T,
      heights: data.heights, N: data.N, water: data.water, waterSize: data.waterSize,
      col: data.collide, cellKeys: [],
      bed: data.bed || null, decks: data.streets?.decks || null, // Brückenplatten (siehe data/build/streets.js)
    };
    this.tiles.set(key, t);
    this.byId.set(t.id, t);
    const c = t.col;
    if (c) {
      const count = c.bld.length / 2;
      for (let b = 0; b < count; b++) {
        const x0 = Math.floor((ox + c.bbox[b * 4]) / CELL), z0 = Math.floor((oz + c.bbox[b * 4 + 1]) / CELL);
        const x1 = Math.floor((ox + c.bbox[b * 4 + 2]) / CELL), z1 = Math.floor((oz + c.bbox[b * 4 + 3]) / CELL);
        for (let cz = z0; cz <= z1; cz++) {
          for (let cx = x0; cx <= x1; cx++) {
            const k = cellKey(cx, cz);
            let list = this.cells.get(k);
            if (!list) { this.cells.set(k, (list = [])); }
            list.push(t.id * 65536 + b);
            t.cellKeys.push(k);
          }
        }
      }
    }
  }

  removeTile(key) {
    const t = this.tiles.get(key);
    if (!t) return;
    this.tiles.delete(key);
    this.solids.delete(key);
    this.byId.delete(t.id);
    if (this._last === t) this._last = null;
    for (const k of new Set(t.cellKeys)) {
      const list = this.cells.get(k);
      if (!list) continue;
      const kept = list.filter((ref) => Math.floor(ref / 65536) !== t.id);
      if (kept.length) this.cells.set(k, kept); else this.cells.delete(k);
    }
  }

  addFar(key, ox, oz, T, heights, N) { this.far.set(key, { ox, oz, T, heights, N }); }
  removeFar(key) { const t = this.far.get(key); if (this._lastFar === t) this._lastFar = null; this.far.delete(key); }

  clear() { this.tiles.clear(); this.solids.clear(); this.far.clear(); this.cells.clear(); this.byId.clear(); this._last = this._lastFar = null; }

  _tileAt(x, z) {
    const l = this._last;
    if (l && x >= l.ox && z >= l.oz && x < l.ox + l.T && z < l.oz + l.T) return l;
    for (const t of this.tiles.values()) {
      if (x >= t.ox && z >= t.oz && x < t.ox + t.T && z < t.oz + t.T) return (this._last = t);
    }
    return null;
  }

  /** Geländehöhe (m über Meer). NaN, wenn hier noch nichts geladen ist. */
  ground(x, z) {
    const t = this._tileAt(x, z);
    if (t) return gridHeight(t.heights, t.N, (x - t.ox) / t.T, (z - t.oz) / t.T);
    let f = this._lastFar;
    if (!(f && x >= f.ox && z >= f.oz && x < f.ox + f.T && z < f.oz + f.T)) {
      f = null;
      for (const c of this.far.values()) {
        if (x >= c.ox && z >= c.oz && x < c.ox + c.T && z < c.oz + c.T) { f = this._lastFar = c; break; }
      }
    }
    return f ? gridHeight(f.heights, f.N, (x - f.ox) / f.T, (z - f.oz) / f.T) : NaN;
  }

  /** Meeresboden aus dem Höhenmodell (m, negativ) – NaN, wo es keinen gibt (Land, Seen, Kachel fehlt). */
  seaDepth(x, z) { const t = this._tileAt(x, z); return t?.bed ? gridHeight(t.bed, t.N, (x - t.ox) / t.T, (z - t.oz) / t.T) : NaN; }

  /** true, wenn die Detailkachel hier geladen ist. */
  hasDetail(x, z) { return !!this._tileAt(x, z); }

  isWater(x, z) {
    const t = this._tileAt(x, z);
    if (!t || !t.water) return false;
    const s = t.waterSize;
    const i = Math.min(s - 1, Math.floor(((x - t.ox) / t.T) * s)), j = Math.min(s - 1, Math.floor(((z - t.oz) / t.T) * s));
    return t.water[j * s + i] === 1;
  }

  /** Prüft Punkt gegen ein Gebäude; liefert Innen-Status und nächsten Kantenpunkt. */
  _probe(t, b, lx, lz, out) {
    const c = t.col;
    const ringStart = c.bld[b * 2], ringCount = c.bld[b * 2 + 1];
    let inside = false, best = Infinity, bx = 0, bz = 0;
    for (let r = 0; r < ringCount; r++) {
      const start = c.rings[(ringStart + r) * 2], n = c.rings[(ringStart + r) * 2 + 1];
      let within = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = c.verts[(start + i) * 2], zi = c.verts[(start + i) * 2 + 1];
        const xj = c.verts[(start + j) * 2], zj = c.verts[(start + j) * 2 + 1];
        if (zi > lz !== zj > lz && lx < ((xj - xi) * (lz - zi)) / (zj - zi) + xi) within = !within;
        // nächster Punkt auf der Kante j→i
        const ex = xi - xj, ez = zi - zj;
        const len2 = ex * ex + ez * ez;
        let tt = len2 > 0 ? ((lx - xj) * ex + (lz - zj) * ez) / len2 : 0;
        tt = tt < 0 ? 0 : tt > 1 ? 1 : tt;
        const px = xj + ex * tt, pz = zj + ez * tt;
        const d = (lx - px) * (lx - px) + (lz - pz) * (lz - pz);
        if (d < best) { best = d; bx = px; bz = pz; }
      }
      if (r === 0) inside = within;
      else if (within) inside = false; // im Innenhof
    }
    out.inside = inside; out.dist = Math.sqrt(best); out.px = bx; out.pz = bz;
    return out;
  }

  _candidates(x, z, r, fn) {
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
    const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        const list = this.cells.get(cellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const ref = list[i];
          const t = this.byId.get(Math.floor(ref / 65536));
          if (t) fn(t, ref % 65536);
        }
      }
    }
  }

  /**
   * Höhe der Brückenplatte am Punkt, die nicht über maxY liegt (sonst -Infinity). Platten ragen ein Stück
   * über ihre Kachel hinaus; darum werden alle Kacheln in Reichweite gefragt.
   */
  deckAt(x, z, maxY) {
    let best = -Infinity;
    for (const t of this.tiles.values()) {
      const d = t.decks;
      if (!d || x < t.ox - 40 || z < t.oz - 40 || x > t.ox + t.T + 40 || z > t.oz + t.T + 40) continue;
      const lx = x - t.ox, lz = z - t.oz;
      for (let i = 0; i < d.length; i += 7) {
        const x0 = d[i];
        if (x0 !== x0) {
          // Fläche: [NaN, Eckenzahl, Höhe], danach die Ecken
          const n = d[i + 1], y = d[i + 2];
          if (y <= maxY && y > best) {
            let inside = false;
            for (let a = 0, b = n - 1; a < n; b = a++) {
              const xa = d[i + 7 + a * 7], za = d[i + 8 + a * 7], xb = d[i + 7 + b * 7], zb = d[i + 8 + b * 7];
              if (za > lz !== zb > lz && lx < ((xb - xa) * (lz - za)) / (zb - za) + xa) inside = !inside;
            }
            if (inside) best = y;
          }
          i += n * 7;
          continue;
        }
        const z0 = d[i + 1], ex = d[i + 3] - x0, ez = d[i + 4] - z0, l2 = ex * ex + ez * ez;
        if (l2 < 1e-4) continue;
        const tt = ((lx - x0) * ex + (lz - z0) * ez) / l2;
        if (tt < -0.02 || tt > 1.02) continue;
        const px = lx - x0 - ex * tt, pz = lz - z0 - ez * tt;
        if (px * px + pz * pz > d[i + 6] * d[i + 6]) continue;
        const y = d[i + 2] + (d[i + 5] - d[i + 2]) * (tt < 0 ? 0 : tt > 1 ? 1 : tt);
        if (y <= maxY && y > best) best = y;
      }
    }
    return best;
  }

  /** Höchste Dachkante oder Brückenplatte unter dem Punkt, die nicht über maxY liegt (sonst -Infinity). */
  roofAt(x, z, maxY) {
    let top = this.deckAt(x, z, maxY);
    const probe = this._p || (this._p = {});
    this._candidates(x, z, 0, (t, b) => {
      const c = t.col, lx = x - t.ox, lz = z - t.oz;
      if (lx < c.bbox[b * 4] || lz < c.bbox[b * 4 + 1] || lx > c.bbox[b * 4 + 2] || lz > c.bbox[b * 4 + 3]) return;
      const yTop = c.y[b * 2 + 1];
      if (yTop > maxY || yTop <= top) return;
      if (this._probe(t, b, lx, lz, probe).inside) top = yTop;
    });
    return top;
  }

  /** Liegt der Punkt (in Höhe y) im Inneren eines Gebäudes? */
  insideBuilding(x, z, y) {
    let hit = false;
    const probe = this._p || (this._p = {});
    this._candidates(x, z, 0, (t, b) => {
      if (hit) return;
      const c = t.col, lx = x - t.ox, lz = z - t.oz;
      if (lx < c.bbox[b * 4] || lz < c.bbox[b * 4 + 1] || lx > c.bbox[b * 4 + 2] || lz > c.bbox[b * 4 + 3]) return;
      if (y >= c.y[b * 2 + 1] || y <= c.y[b * 2]) return;
      if (this._probe(t, b, lx, lz, probe).inside) hit = true;
    });
    return hit;
  }

  /**
   * Schiebt einen Kreis (Radius r, Füße auf feetY, Kopf auf headY) aus Gebäuden heraus.
   * Verändert pos {x, z} direkt; gibt true zurück, wenn etwas im Weg war.
   */
  /**
   * Feste Kleinkörper einer Kachel setzen oder (data = null) entfernen: Tische, Bänke, Poller, große Steine.
   * data: [x, z, Radius, Oberkante über Grund, …] in kachellokalen Metern.
   */
  setSolids(key, data, stride = 4) {
    const t = this.tiles.get(key);
    if (!data || !data.length || !t) { this.solids.delete(key); return; }
    const grid = new Map();
    for (let i = 0; i < data.length; i += stride) {
      const k = Math.floor(data[i] / 8) * 4096 + Math.floor(data[i + 1] / 8);
      let list = grid.get(k);
      if (!list) grid.set(k, (list = []));
      list.push(i);
    }
    this.solids.set(key, { ox: t.ox, oz: t.oz, T: t.T, data, grid });
  }

  /**
   * Schiebt einen Kreis (Radius r) aus den festen Kleinkörpern. feetY/headY wie bei resolve; ohne Höhen zählt jeder Körper.
   * @returns {boolean} ob etwas im Weg stand
   */
  pushOut(pos, r, feetY = -1e9, headY = 1e9) {
    let any = false;
    for (const s of this.solids.values()) {
      const lx = pos.x - s.ox, lz = pos.z - s.oz;
      if (lx < -3 || lz < -3 || lx > s.T + 3 || lz > s.T + 3) continue;
      const cx = Math.floor(lx / 8), cz = Math.floor(lz / 8), d = s.data;
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gz = cz - 1; gz <= cz + 1; gz++) {
          const list = s.grid.get(gx * 4096 + gz);
          if (!list) continue;
          for (const i of list) {
            const reach = d[i + 2] + r;
            let dx = pos.x - s.ox - d[i], dz = pos.z - s.oz - d[i + 1];
            if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;
            const dist = Math.hypot(dx, dz);
            if (dist >= reach) continue;
            if (feetY > -1e8) { const g = this.ground(s.ox + d[i], s.oz + d[i + 1]); if (feetY >= g + d[i + 3] - 0.12 || headY <= g) continue; }
            if (dist > 1e-4) { dx /= dist; dz /= dist; } else { dx = 1; dz = 0; }
            pos.x = s.ox + d[i] + dx * (reach + 0.01);
            pos.z = s.oz + d[i + 1] + dz * (reach + 0.01);
            any = true;
          }
        }
      }
    }
    return any;
  }

  /** Abstand eines Punkts zum nächsten Festen – Boden, Häuser, Kleinkörper, Brücken –, höchstens weit. Nie zu groß, darum dürfen Kamera und Licht ihm trauen (infinity/blick.js) */
  abstand(x, y, z, weit) {
    const g = this.ground(x, z); if (Number.isFinite(g)) { const e = Math.min(1, weit), s = Math.max(Math.abs(this.ground(x + e, z) - g) || 0, Math.abs(this.ground(x - e, z) - g) || 0, Math.abs(this.ground(x, z + e) - g) || 0, Math.abs(this.ground(x, z - e) - g) || 0) / Math.max(1e-3, e); weit = Math.min(weit, (y - g) / Math.sqrt(1 + 1.6 * s * s)); if (weit <= 0) return 0; }
    const probe = this._p2 || (this._p2 = {}); this._candidates(x, z, weit, (t, b) => { if (weit <= 0) return; const c = t.col, lx = x - t.ox, lz = z - t.oz; if (lx < c.bbox[b * 4] - weit || lz < c.bbox[b * 4 + 1] - weit || lx > c.bbox[b * 4 + 2] + weit || lz > c.bbox[b * 4 + 3] + weit) return; const h = Math.max(0, y - c.y[b * 2 + 1], c.y[b * 2] - y); if (h >= weit) return; this._probe(t, b, lx, lz, probe); weit = Math.min(weit, Math.hypot(probe.inside ? 0 : probe.dist, h)); });
    for (const s of this.solids.values()) { const lx = x - s.ox, lz = z - s.oz; if (weit <= 0 || lx < -3 || lz < -3 || lx > s.T + 3 || lz > s.T + 3) continue; const cx = Math.floor(lx / 8), cz = Math.floor(lz / 8), d = s.data; for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) for (const i of s.grid.get(gx * 4096 + gz) || []) { const w = Math.max(0, Math.hypot(lx - d[i], lz - d[i + 1]) - d[i + 2]); if (w < weit) weit = Math.min(weit, Math.hypot(w, Math.max(0, y - this.ground(s.ox + d[i], s.oz + d[i + 1]) - d[i + 3]))); } }
    return Math.max(0, weit > 0 ? this._deckweit(x, y, z, weit) : 0);
  }
  /** Abstand zu den Brückenplatten, auch von der Seite */
  _deckweit(x, y, z, weit) {
    for (const t of this.tiles.values()) { const d = t.decks; if (!d || x < t.ox - 40 - weit || z < t.oz - 40 - weit || x > t.ox + t.T + 40 + weit || z > t.oz + t.T + 40 + weit) continue; const lx = x - t.ox, lz = z - t.oz; for (let i = 0; i < d.length; i += 7) { const x0 = d[i];
      if (x0 !== x0) { const n = d[i + 1], h = d[i + 2], v = Math.max(0, y - h, h - PLATTE - y); if (v < weit) { let drin = false, b = Infinity; for (let a = 0, q = n - 1; a < n; q = a++) { const xa = d[i + 7 + a * 7], za = d[i + 8 + a * 7], xb = d[i + 7 + q * 7], zb = d[i + 8 + q * 7], ex = xb - xa, ez = zb - za, l = ex * ex + ez * ez, u = l > 0 ? Math.max(0, Math.min(1, ((lx - xa) * ex + (lz - za) * ez) / l)) : 0; b = Math.min(b, Math.hypot(lx - xa - ex * u, lz - za - ez * u)); if (za > lz !== zb > lz && lx < ((xb - xa) * (lz - za)) / (zb - za) + xa) drin = !drin; } weit = Math.min(weit, Math.hypot(drin ? 0 : b, v)); } i += n * 7; continue; }
      const z0 = d[i + 1], ex = d[i + 3] - x0, ez = d[i + 4] - z0, l = ex * ex + ez * ez; if (l < 1e-4) continue; const u = Math.max(0, Math.min(1, ((lx - x0) * ex + (lz - z0) * ez) / l)), h = d[i + 2] + (d[i + 5] - d[i + 2]) * u, v = Math.max(0, y - h, h - PLATTE - y); if (v < weit) weit = Math.min(weit, Math.hypot(Math.max(0, Math.hypot(lx - x0 - ex * u, lz - z0 - ez * u) - d[i + 6]), v)); } } return weit;
  }
  /** Tiefste Brückenunterseite über min: So hoch ist es darunter frei */
  decke(x, z, min) { let h = min, y = Infinity; for (let k = 0; k < 6; k++) { const o = this.deckAt(x, z, h + 12 * (k + 1)); if (o > min && o - PLATTE < y) y = Math.max(min, o - PLATTE); if (o <= min) continue; const drunter = this.deckAt(x, z, o - 0.05); if (drunter > min) { y = Math.max(min, drunter - PLATTE); h = min; continue; } break; } return y; }
  /** Freie Strecke von a nach b als Anteil 0…1 */
  strahl(a, b) { const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (L < 1e-6) return 1; let s = 0; for (let k = 0; k < 60 && s < L; k++) { const u = s / L, d = this.abstand(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u, 6); if (d < 0.01) return u; s += Math.max(0.03, d); } return 1; }

  resolve(pos, r, feetY, headY) {
    let any = this.solids.size ? this.pushOut(pos, r, feetY, headY) : false;
    const probe = this._p || (this._p = {});
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      this._candidates(pos.x, pos.z, r, (t, b) => {
        const c = t.col;
        if (feetY >= c.y[b * 2 + 1] - 0.35 || headY <= c.y[b * 2]) return;
        const lx = pos.x - t.ox, lz = pos.z - t.oz;
        if (lx < c.bbox[b * 4] - r || lz < c.bbox[b * 4 + 1] - r || lx > c.bbox[b * 4 + 2] + r || lz > c.bbox[b * 4 + 3] + r) return;
        this._probe(t, b, lx, lz, probe);
        if (probe.inside) {
          let dx = probe.px - lx, dz = probe.pz - lz;
          const d = Math.hypot(dx, dz);
          if (d > 1e-4) { dx /= d; dz /= d; } else { dx = 1; dz = 0; }
          pos.x = t.ox + probe.px + dx * (r + 0.02);
          pos.z = t.oz + probe.pz + dz * (r + 0.02);
          moved = true;
        } else if (probe.dist < r) {
          let dx = lx - probe.px, dz = lz - probe.pz;
          const d = Math.hypot(dx, dz);
          if (d > 1e-4) { dx /= d; dz /= d; } else { dx = 1; dz = 0; }
          pos.x = t.ox + probe.px + dx * (r + 0.02);
          pos.z = t.oz + probe.pz + dz * (r + 0.02);
          moved = true;
        }
      });
      if (!moved) break;
      any = true;
    }
    return any;
  }
}
