// Fühler: was der Pilot über das Land weiß, durch das er fliegt.
//
// Eine Stelle abzufragen kostet (Dach suchen, Baum suchen, Untergrund lesen), und der Pilot fragt dieselben Stellen in
// jeder Überlegung wieder. Deshalb liegt über dem Land ein Gedächtnis aus 6-m-Feldern, das nach einer Weile vergisst –
// dann sind vielleicht neue Kacheln da.

const CELL = 6, KEEP = 14;
const NOTHING = Object.freeze({ g: 0, bed: 0, top: 0, water: false, kind: null, tree: false, house: false, known: false, t: 0 });

export class Sense {
  constructor(world) { this.world = world; this.map = new Map(); this.t = 0; }

  tick(dt) { this.t += dt; if (this.map.size > 9000) { let n = 0; for (const k of this.map.keys()) { this.map.delete(k); if (++n > 4000) break; } } }
  clear() { this.map.clear(); }

  /** @returns {{g:number, top:number, water:boolean, kind:string|null, tree:boolean, house:boolean, known:boolean}} g Boden oder Wasserspiegel, bed Grund unter Wasser, top höchstes Hindernis (absolut) */
  at(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), key = (cx + 65536) * 131072 + (cz + 65536);
    let s = this.map.get(key);
    if (s && this.t - s.t < (s.known ? KEEP : 1.5)) return s;
    const w = this.world, px = (cx + 0.5) * CELL, pz = (cz + 0.5) * CELL;
    if (!w.groundKnown(px, pz)) { s = { ...NOTHING, g: w.ground(px, pz), t: this.t }; s.top = s.bed = s.g; this.map.set(key, s); return s; }
    const g = w.ground(px, pz), roof = w.collision.roofAt(px, pz, Infinity), tree = w.tiles.treeTop ? w.tiles.treeTop(px, pz, 4) : -Infinity;
    const water = !!w.collision.isWater(px, pz), bed = water ? w.bed?.(px, pz) ?? NaN : NaN;
    s = { g, bed: Number.isNaN(bed) ? g : bed, top: Math.max(g, roof, tree), water, kind: w.tiles.surfaceAt(px, pz), tree: tree > g + 2, house: roof > g + 2, known: true, t: this.t };
    this.map.set(key, s);
    return s;
  }
}
