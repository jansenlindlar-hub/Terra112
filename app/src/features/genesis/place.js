// Die eigene Welt von GENESIS als Ort in TERRA.
//
// Der Rest der App (Figur, Kamera, Ton, Anzeige, Touren) kennt nur eine „Welt“ mit Boden, Kollision, Namen und Kacheln.
// Dieser Ort bringt all das selbst mit – aus Formeln statt aus Karten. Deshalb kann man darin gehen, fliegen und Touren
// machen, ohne dass irgendwo sonst etwas umgebaut werden musste.

import { Terrain } from './terrain.js';
import { Flora } from './flora.js';
import { requestGroundLibrary, updateGroundLibrary } from '../../render/materials/ground-library.js';

const NONE = -Infinity;

export class OwnPlace {
  /** @param {object} o { engine, snap } snap: Schnappschuss aus evolve/world.js */
  constructor({ engine, snap }) {
    this.engine = engine; this.snap = snap; const h = (x, z) => this.snap.land.js(x, z); this.h = h;
    this.terrain = new Terrain({ scene: engine.scene, far: engine.level === 'low' ? 5200 : 9000 });
    this.flora = new Flora({ scene: engine.scene, engine, h });
    const sea = () => this.snap.land.sea || 0, flora = this.flora;
    this.collision = {
      ground: (x, z) => Math.max(h(x, z), sea()), hasDetail: () => true, isWater: (x, z) => h(x, z) < sea(), deckAt: () => NONE, roofAt: () => NONE, insideBuilding: () => false,
      pushOut: (p, r, feet) => flora.pushOut(p, r, feet), resolve: (p, r, feet) => flora.pushOut(p, r, feet), addTile() {}, removeTile() {}, clear() {}, setSolids() {},
    };
    this.tiles = {
      near: new Map(), far: new Map(), lamps: { count: 0 }, roadsVersion: -7, failed: 0, own: true, props: { update() {}, spotsNear: () => [], posters: [] },
      get progress() { return 1; }, counts: { near: 0, far: 0, pending: 0, withStructures: 0 }, reset() {}, update() {}, lightAt: (x, z, out = {}) => Object.assign(out, { lamp: 0, sky: 1, white: 0 }),
      oceanDistance: (x, z, max = 700) => this._sea(x, z, max), treeTop: (x, z, r) => flora.treeTop(x, z, r),
      surfaceAt: (x, z) => { const y = h(x, z), s = Math.hypot(h(x + 1.5, z) - y, h(x, z + 1.5) - y) / 1.5, w = 0.78 - y / 620 - s * 0.35; return y < 3 ? 'sand' : s > 0.75 ? 'rock' : w > 0.52 ? 'grass' : 'earth'; }, _grassAt: () => 0,
    };
    this.labels = {
      placeAt: () => ({ town: this.snap.name, local: null }), streetAt: () => null, addNear() {}, removeNear() {}, addFar() {}, removeFar() {}, clear() {},
      nearby: (x, z) => flora.nearby(x, z).map((b) => ({ kind: 'poi', name: b.k.a.name, x: b.x, y: b.y + 0.35 + b.k.height * 0.05, z: b.z, d: b.d })),
    };
    this._start = this._findStart();
  }

  /** Ein guter Ankunftsort: flaches Land nahe am Wasser, mit Hügeln in Sicht. */
  _findStart() {
    const h = this.h; let best = { x: 0, z: 0, s: -1e9 };
    for (let i = 0; i < 420; i++) {
      const a = i * 2.399963, r = 40 + i * 6.5, x = Math.cos(a) * r, z = Math.sin(a) * r, y = h(x, z); if (y < 2 || y > 60) continue;
      const s = Math.hypot(h(x + 4, z) - y, h(x, z + 4) - y) / 4; let sea = 0, hill = 0; for (let k = 0; k < 8; k++) { const b = (k * Math.PI) / 4; if (h(x + Math.cos(b) * 90, z + Math.sin(b) * 90) < 0) sea++; hill = Math.max(hill, h(x + Math.cos(b) * 600, z + Math.sin(b) * 600) - y); }
      const q = Math.min(sea, 3) * 0.5 + Math.min(1.5, hill / 110) - s * 3 - r / 2500; if (q > best.s) best = { x, z, s: q };
    }
    return best;
  }
  get start() { return this._start; }

  /**
   * Wohin die Ankunft blickt: ins Weite statt gegen den Hang, dorthin, wo etwas wächst und Wasser glänzt, lieber mit der
   * Sonne im Rücken. @param {number} up Augenhöhe über dem Boden [m]  @param {number} sun Richtung der Sonne [Grad]
   */
  viewFrom(x, z, up, sun) {
    const h = this.h, eye = h(x, z) + up, N = 32, turn = Math.PI * 2, life = new Float32Array(N); let most = 1e-6, best = -1e9, out = 0;
    this.flora.each((px, pz, size) => { const dx = px - x, dz = pz - z, l = Math.hypot(dx, dz); if (l > 14 && l < 190) life[((Math.round((Math.atan2(dx, -dz) / turn) * N) % N) + N) % N] += Math.min(6, size) / (l + 20); });
    const grown = (i) => { let s = 0; for (let k = -2; k <= 2; k++) s += life[(i + k + N) % N]; return s; };
    for (let i = 0; i < N; i++) most = Math.max(most, grown(i));
    for (let i = 0; i < N; i++) {
      const b = (i / N) * turn, sx = Math.sin(b), sz = -Math.cos(b); let wall = -1, line = 0, sea = 0;
      for (const r of [25, 60, 110, 180, 300, 480, 800]) { const y = h(x + sx * r, z + sz * r), e = (Math.max(y, 0) - eye) / r; if (r < 200) wall = Math.max(wall, e); else line = Math.max(line, e); if (y < 0) sea++; }
      const q = 1.2 * (grown(i) / most) + 0.22 * Math.min(sea, 3) + 3 * Math.min(line, 0.12) - 6 * Math.max(0, wall + 0.03) + 0.35 * Math.cos(b - ((sun + 180) * Math.PI) / 180);
      if (q > best) { best = q; out = b; }
    }
    return out;
  }

  _sea(x, z, max) { for (let r = 0; r < max; r += Math.max(6, r * 0.22)) for (let k = 0; k < 10; k++) if (this.h(x + Math.cos(k * 0.628) * r, z + Math.sin(k * 0.628) * r) < 0) return r; return Infinity; }

  enter() { this.apply(this.snap, true); requestGroundLibrary(this.engine.tierId, this.engine.anisotropy); }

  /** Neuer Stand: Land, Boden und Arten übernehmen. @param {boolean} calm ohne Wachstumsschau (Ankunft) */
  apply(snap, calm = false) { this.snap = snap; this.terrain.setWorld(snap); this.flora.setKinds(snap.arten, calm); }

  /** Himmel dieser Welt für world/environment.js */
  get sky() { const l = this.snap.luft; return { sunAz: l.sunAz, sunAlt: l.sunAlt, haze: l.haze, tint: l.tint, clouds: l.clouds }; }
  get ready() { return !this.flora.todo.length && this.terrain.built > 24 && this.terrain.pending < 12 && this.flora.cells[0].size > 90; }

  update(dt, cam, wind, hurry = false) {
    updateGroundLibrary(dt);
    this.terrain.update(cam.position, hurry ? 14 : 2.2);
    this.flora.update(dt, cam, null, wind, hurry ? 12 : 1.8);
  }

  leave() { this.terrain.dispose(); this.flora.dispose(); }
}
