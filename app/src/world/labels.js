// Namens-Index: Straßen, Viertel, Orte, Gewässer, Gipfel und Orte von Interesse
// aus den geladenen Kacheln. Beantwortet "Wo bin ich?" und "Was ist hier?".

const PLACE_LOCAL = new Set(['neighbourhood', 'quarter', 'suburb', 'hamlet', 'village', 'isolated_dwelling', 'island']);
const PLACE_TOWN = new Set(['city', 'town', 'village']);

export class LabelIndex {
  constructor() { this.near = new Map(); this.far = new Map(); }

  addNear(key, ox, oz, labels) { if (labels) this.near.set(key, { ox, oz, ...labels }); }
  removeNear(key) { this.near.delete(key); }
  addFar(key, ox, oz, labels) { if (labels) this.far.set(key, { ox, oz, ...labels }); }
  removeFar(key) { this.far.delete(key); }
  clear() { this.near.clear(); this.far.clear(); }

  /** Name der Straße unter dem Punkt (innerhalb von maxDist Metern) oder null. */
  streetAt(x, z, maxDist = 16) {
    let best = maxDist * maxDist, name = null;
    for (const t of this.near.values()) {
      const lx = x - t.ox, lz = z - t.oz;
      for (const s of t.streets) {
        const p = s.pts;
        for (let i = 0; i + 3 < p.length; i += 2) {
          const ax = p[i], az = p[i + 1], ex = p[i + 2] - ax, ez = p[i + 3] - az;
          const len2 = ex * ex + ez * ez;
          let tt = len2 > 0 ? ((lx - ax) * ex + (lz - az) * ez) / len2 : 0;
          tt = tt < 0 ? 0 : tt > 1 ? 1 : tt;
          const dx = lx - ax - ex * tt, dz = lz - az - ez * tt;
          const d = dx * dx + dz * dz;
          if (d < best) { best = d; name = s.name; }
        }
      }
    }
    return name;
  }

  /** Viertel/Dorf in der Nähe und die nächste Stadt: { local, town }. */
  placeAt(x, z) {
    let local = null, localD = 2600 * 2600, town = null, townScore = Infinity;
    const scan = (tiles) => {
      for (const t of tiles.values()) {
        for (const p of t.places) {
          const dx = t.ox + p.x - x, dz = t.oz + p.z - z, d = dx * dx + dz * dz;
          if (PLACE_LOCAL.has(p.cls) && d < localD) { localD = d; local = p.name; }
          if (PLACE_TOWN.has(p.cls)) {
            // Große Orte dürfen weiter weg sein als kleine.
            const reach = p.cls === 'city' ? 30000 : p.cls === 'town' ? 9000 : 2500;
            const score = Math.sqrt(d) / reach;
            if (score < 1 && score < townScore) { townScore = score; town = p.name; }
          }
        }
      }
    };
    scan(this.near); scan(this.far);
    if (local === town) local = null;
    return { local, town };
  }

  /** Sammelt Kandidaten für schwebende Beschriftungen rund um einen Punkt. */
  nearby(x, z, { pois = 0, poiRange = 150, places = 0, placeRange = 4000, peaks = 0, peakRange = 45000, towns = 0, townRange = 40000 } = {}) {
    const out = [];
    const take = (list, max) => { list.sort((a, b) => a.score - b.score); for (let i = 0; i < Math.min(max, list.length); i++) out.push(list[i]); };
    if (pois > 0) {
      const list = [];
      for (const t of this.near.values()) {
        for (const p of t.pois) {
          const dx = t.ox + p.x - x, dz = t.oz + p.z - z, d = Math.hypot(dx, dz);
          if (d < poiRange) list.push({ kind: 'poi', name: p.name, cls: p.cls, x: t.ox + p.x, z: t.oz + p.z, d, score: d + p.rank * 4 });
        }
      }
      take(list, pois);
    }
    if (places > 0) {
      const list = [];
      for (const t of this.near.values()) {
        for (const p of t.places) {
          if (PLACE_TOWN.has(p.cls) && p.cls !== 'village') continue;
          const dx = t.ox + p.x - x, dz = t.oz + p.z - z, d = Math.hypot(dx, dz);
          if (d < placeRange) list.push({ kind: p.cls === 'water' ? 'water' : 'place', name: p.name, x: t.ox + p.x, z: t.oz + p.z, d, score: d });
        }
      }
      take(list, places);
    }
    if (towns > 0) {
      const list = [];
      for (const t of this.far.values()) {
        for (const p of t.places) {
          if (p.cls !== 'city' && p.cls !== 'town') continue;
          const dx = t.ox + p.x - x, dz = t.oz + p.z - z, d = Math.hypot(dx, dz);
          if (d < townRange && d > 1500) list.push({ kind: 'town', name: p.name, x: t.ox + p.x, z: t.oz + p.z, d, score: d * (p.cls === 'city' ? 0.4 : 1) + p.rank * 500 });
        }
      }
      take(list, towns);
    }
    if (peaks > 0) {
      const list = [];
      const seen = new Set();
      const scan = (tiles) => {
        for (const t of tiles.values()) {
          for (const p of t.peaks) {
            if (seen.has(p.name)) continue;
            const dx = t.ox + p.x - x, dz = t.oz + p.z - z, d = Math.hypot(dx, dz);
            if (d < peakRange) { seen.add(p.name); list.push({ kind: 'peak', name: p.name, ele: p.ele, x: t.ox + p.x, z: t.oz + p.z, d, score: d + p.rank * 2500 - p.ele }); }
          }
        }
      };
      scan(this.near); scan(this.far);
      take(list, peaks);
    }
    return out;
  }
}
