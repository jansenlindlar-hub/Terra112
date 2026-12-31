// Menschen auf den Straßen. Passanten gehen auf dem Gehweg neben echten Straßen (dieselben Fahrspuren, die
// der Verkehr nutzt, seitlich versetzt), bleiben stehen, kehren um und weichen der eigenen Figur nicht aus,
// sondern warten kurz. Bei Regen gehen sie schneller, im Gewitter rennen sie – und nachts sind weniger unterwegs.
// Es sind wenige, dafür echte Figuren (avatar/createPedestrian); auf der einfachen Stufe gibt es keine.
//
// Ein Teil von ihnen hat etwas zu tun: Sie warten an der Haltestelle, lesen den Anschlag an der Plakatwand oder
// stehen zu zweit am Wasser. Die Orte dafür kommen aus der Ausstattung (data/build/props.js: SPOT). Wer geht,
// weicht Tischen, Bänken und Kübeln aus. Sitzen und Trinken gibt es nicht – dafür fehlen den Figuren die Bewegungen.

import { bus } from '../core/events.js';
import { createPedestrian } from '../avatar/index.js';
import { LANE_TRAM, LANE_WALK } from '../data/build/streets.js';
import { SPOT } from '../data/build/props.js';

const NEAR = 28, FAR = 85, GONE = 125;   // Meter: hier entstehen sie, hier verschwinden sie
const SIDEWALK = 1.3;                    // Meter neben dem Fahrbahnrand
const STAND_KINDS = [SPOT.stop, SPOT.poster, SPOT.water];   // hier bleibt jemand stehen

export class Pedestrians {
  constructor({ scene, world, traffic, engine }) {
    this.scene = scene; this.world = world; this.traffic = traffic; this.engine = engine;
    this.walkers = [];
    this.count = 0;
    this._pt = { x: 0, z: 0, ux: 0, uz: 1 };
    // Aufgestellt (und damit geladen) werden sie erst, wenn es in eine Welt mit Straßen geht – nie in einer eigenen Welt
    bus.on('world:enter', (e) => { this.reset(); if (!e?.own) this._stelleAuf(); });
    bus.on('world:reanchor', () => this.reset());
    this.setCount(engine.tier.people || 0);
  }

  setCount(n) {
    this.count = n;
    while (this.walkers.length > n) { const w = this.walkers.pop(); this.scene.remove(w.figure.root); w.figure.dispose?.(); }
    if (this.world.active && !this.world.own) this._stelleAuf();
  }

  _stelleAuf() {
    while (this.walkers.length < this.count) {
      const figure = createPedestrian({ quality: this.engine.tierId, seed: this.walkers.length * 3 + 1 });
      figure.root.visible = false;
      this.scene.add(figure.root);
      this.walkers.push({ figure, lane: null, s: 0, dir: 1, side: 1, lateral: 0, edge: false, pace: 1.3, speed: 0, pause: 0, seg: 0, on: false, x: 0, z: 0, ax: 0, az: 0, stand: null });
    }
  }

  reset() { for (const w of this.walkers) { w.lane = null; w.on = false; w.stand = null; w.figure.root.visible = false; } this._standAt = 0; }

  /** Punkt auf dem Gehweg: Fahrspur bei Bogenlänge s, seitlich um die halbe Breite plus Gehweg versetzt. */
  _place(w) {
    const lane = w.lane, cum = lane.cum, last = cum.length - 2, p = lane.pts, o = this._pt;
    let i = Math.min(last, Math.max(0, w.seg));
    while (i < last && w.s > cum[i + 1]) i++;
    while (i > 0 && w.s < cum[i]) i--;
    w.seg = i;
    const l = cum[i + 1] - cum[i] || 1, t = (w.s - cum[i]) / l;
    o.ux = (p[i * 2 + 2] - p[i * 2]) / l; o.uz = (p[i * 2 + 3] - p[i * 2 + 1]) / l;
    // Fußweg: irgendwo auf dem Weg. Straße: auf dem Gehweg – oder, wo keiner Platz hat, am Fahrbahnrand.
    const off = lane.cls === LANE_WALK ? (lane.width / 2 - 0.5) * w.lateral : (w.edge ? Math.max(0.4, lane.width / 2 - 0.9) : lane.width / 2 + SIDEWALK) * w.side;
    o.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t - o.uz * off;
    o.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t + o.ux * off;
    return o;
  }

  /** Straßenstücke in Reichweite der Figur: nur dort lohnt es, jemanden hinzustellen. */
  _around(px, pz) {
    const lanes = this.traffic.lanes;
    if (this._cand && this._candLanes === lanes && Math.hypot(px - this._candX, pz - this._candZ) < 18) return this._cand;
    const out = [];
    for (const lane of lanes) {
      if (lane.cls === LANE_TRAM || lane.bridge || lane.len < 25) continue;
      const p = lane.pts;
      for (let k = 0; k < p.length; k += 2) {
        if (Math.abs(p[k] - px) < FAR && Math.abs(p[k + 1] - pz) < FAR) out.push({ lane, s: lane.cum[k / 2] });
      }
    }
    this._cand = out; this._candLanes = lanes; this._candX = px; this._candZ = pz;
    return out;
  }

  _spawn(w, px, pz, anywhere) {
    const spots = this._around(px, pz);
    if (!spots.length) return false;
    for (let attempt = 0; attempt < 6; attempt++) {
      const spot = spots[(Math.random() * spots.length) | 0], lane = spot.lane;
      w.lane = lane; w.seg = 0;
      w.s = Math.min(lane.len - 3, Math.max(3, spot.s + (Math.random() - 0.5) * 30));
      w.side = Math.random() < 0.5 ? 1 : -1; w.lateral = Math.random() * 2 - 1; w.edge = false;
      let o = this._place(w);
      // In engen Gassen stünde der Gehweg im Haus: dann geht man am Rand der Fahrbahn.
      if (lane.cls !== LANE_WALK && this.world.collision.insideBuilding(o.x, o.z, this.world.ground(o.x, o.z) + 1)) { w.edge = true; o = this._place(w); }
      const d = Math.hypot(o.x - px, o.z - pz);
      if (d > FAR || (!anywhere && d < NEAR)) continue;
      const g = this.world.ground(o.x, o.z);
      if (this.world.collision.insideBuilding(o.x, o.z, g + 1) || this.world.collision.isWater(o.x, o.z)) continue;
      w.dir = Math.random() < 0.5 ? 1 : -1;
      w.pace = 1.05 + Math.random() * 0.5;
      w.pause = Math.random() < 0.2 ? 2 + Math.random() * 4 : 0;
      w.speed = 0; w.on = true;
      return true;
    }
    w.lane = null; w.on = false;
    return false;
  }

  /**
   * Stehplätze vergeben: Wer gerade nicht zu sehen ist (oder beim ersten Mal), bekommt einen freien Ort in der Nähe –
   * Haltestelle, Plakatwand oder Ufer. Am Ufer stehen sie zu zweit. Bei Regen und Sturm bleibt niemand stehen.
   */
  _assignStands(px, pz, awake, first, sky) {
    const props = this.world.tiles?.props;
    if (!props || (sky.wet || 0) > 0.5 || (sky.storm || 0) > 0.3) return;
    const want = Math.max(first ? 2 : 1, Math.round(awake * 0.34));
    let have = 0;
    for (let i = 0; i < awake; i++) if (this.walkers[i].stand) have++;
    if (have >= want) return;
    const list = (this._spots ||= []);
    for (const kind of STAND_KINDS) {
      for (const s of props.spotsNear(kind, px, pz, 70, list)) {
        if (have >= want) return;
        if (s.d < (first ? 5 : 20)) continue;                                   // nicht vor den Augen auftauchen
        if (this.walkers.some((w) => w.stand && Math.hypot(w.stand.x - s.x, w.stand.z - s.z) < 9)) continue;
        // am Wasser ein Paar: zwei nebeneinander, einen guten Schritt vom Rand, Blick aufs Wasser; sonst einer
        const pair = kind === SPOT.water ? 2 : 1, tx = Math.cos(s.yaw), tz = -Math.sin(s.yaw), back = kind === SPOT.water ? 1.3 : 0;
        const bx = s.x - Math.sin(s.yaw) * back, bz = s.z - Math.cos(s.yaw) * back, c = this.world.collision;
        if (c.insideBuilding(bx, bz, this.world.ground(bx, bz) + 1) || c.isWater(bx, bz) || c.isWater(bx + tx * 0.5, bz + tz * 0.5) || c.isWater(bx - tx * 0.5, bz - tz * 0.5)) continue;
        for (let k = 0; k < pair && have < want + (pair - 1); k++) {
          const w = this.walkers.find((q, i) => i < awake && !q.stand && (first || !q.on || Math.hypot(q.x - px, q.z - pz) > 45));
          if (!w) return;
          const off = pair === 2 ? (k ? 0.36 : -0.36) : 0;
          w.stand = { x: bx + tx * off, z: bz + tz * off, yaw: s.yaw + (k ? -0.22 : pair === 2 ? 0.18 : (Math.random() - 0.5) * 0.5), left: 25 + Math.random() * 50 };
          w.on = true; w.lane = null; w.speed = 0; have++;
        }
      }
    }
  }

  /** @param {object} sky Zustand der Umgebung: { night, wet, storm } */
  update(dt, player, sky = {}) {
    if (!this.count) return;
    const px = player.pos.x, pz = player.pos.z;
    // aus der Höhe sieht man keine Menschen: dann ruht das System
    if (player.agl > 260 || !this.traffic.lanes.length) { if (this._shown) { this.reset(); this._shown = false; } return; }
    const first = !this._shown;
    this._shown = true;
    // nachts ist nur gut die Hälfte unterwegs
    const awake = Math.max(1, Math.round(this.count * (1 - 0.45 * (sky.night || 0))));
    const hurry = sky.storm > 0.4 ? 2.4 : 1 + Math.min(1, (sky.wet || 0) * 1.2) * 0.3;
    let searched = false;
    this._standAt = (this._standAt || 0) - dt;
    if (first || this._standAt <= 0) { this._standAt = 2.5; this._assignStands(px, pz, awake, first, sky); }
    for (let i = 0; i < this.walkers.length; i++) {
      const w = this.walkers[i], root = w.figure.root;
      if (i >= awake) { if (w.on) { w.on = false; w.stand = null; root.visible = false; } continue; }
      if (w.stand) {
        // jemand, der steht: wartet, liest, schaut aufs Wasser – bis die Zeit um ist oder man weit fort ist
        const st = w.stand, dist = Math.hypot(st.x - px, st.z - pz);
        st.left -= dt;
        if (dist > GONE || (st.left <= 0 && dist > 30) || (sky.storm || 0) > 0.4) { w.stand = null; w.on = false; root.visible = false; continue; }
        root.position.set(st.x, this.world.ground(st.x, st.z), st.z);
        root.rotation.y = st.yaw;
        if (!root.visible && w.figure.figure && !w.figure.figure.mannequin) root.visible = true;
        w.x = st.x; w.z = st.z;
        if (dist < 90) w.figure.update(dt, { speed: 0, turn: 0, night: sky.night || 0 });
        continue;
      }
      if (!w.on) {
        // höchstens eine Suche je Bild – außer beim ersten Mal, da stehen gleich alle da
        if (!first && searched) continue;
        searched = true;
        if (!this._spawn(w, px, pz, first)) continue;
      }
      let o = this._place(w);
      const dist = Math.hypot(o.x - px, o.z - pz);
      if (dist > GONE) { w.on = false; root.visible = false; continue; }
      // gehen, stehen bleiben, vor der eigenen Figur kurz warten
      const ahead = (px - o.x) * o.ux * w.dir + (pz - o.z) * o.uz * w.dir;
      const blocked = dist < 1.6 && ahead > 0 && player.agl < 3;
      if (w.pause > 0) w.pause -= dt;
      else if (Math.random() < dt * 0.02) w.pause = 2 + Math.random() * 5;
      const target = blocked || w.pause > 0 ? 0 : w.pace * hurry;
      w.speed += (target - w.speed) * Math.min(1, dt * 3.5);
      w.s += w.speed * w.dir * dt;
      // am Ende der Straße kehren sie um
      if (w.s < 2 || w.s > w.lane.len - 2) { w.dir = -w.dir; w.s = Math.min(w.lane.len - 2, Math.max(2, w.s)); w.pause = 0.6; }
      o = this._place(w);
      const g = this.world.ground(o.x, o.z);
      if (this.world.collision.insideBuilding(o.x, o.z, g + 1)) {
        // der Gehweg endet an einer Hauswand: an den Fahrbahnrand wechseln, sonst umkehren
        if (!w.edge && w.lane.cls !== LANE_WALK) w.edge = true; else { w.dir = -w.dir; w.s += w.dir * 1.5; w.pause = 0.4; }
        continue;
      }
      // Tischen, Bänken und Kübeln ausweichen: der Schritt zur Seite kommt weich, nicht als Sprung
      const at = this._at || (this._at = { x: 0, z: 0 });
      at.x = o.x + o.ux * w.dir * 0.5; at.z = o.z + o.uz * w.dir * 0.5;
      const hit = this.world.collision.pushOut(at, 0.42);
      const k = Math.min(1, dt * 4);
      w.ax += ((hit ? at.x - o.x - o.ux * w.dir * 0.5 : 0) - w.ax) * k; w.az += ((hit ? at.z - o.z - o.uz * w.dir * 0.5 : 0) - w.az) * k;
      const wx = o.x + w.ax, wz = o.z + w.az;
      root.position.set(wx, g, wz);
      const yaw = Math.atan2(o.ux * w.dir, o.uz * w.dir);
      let dy = yaw - root.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      root.rotation.y += dy * Math.min(1, dt * 6);
      // die Figur blendet sich selbst ein, sobald ihr Modell steht (ohne Bibliothek bleibt sie unsichtbar)
      if (!root.visible && w.figure.figure && !w.figure.figure.mannequin) root.visible = true;
      w.x = wx; w.z = wz;
      // Bewegung nur rechnen, wo man sie sieht
      if (dist < 90) w.figure.update(dt, { speed: w.speed, turn: dy, night: sky.night || 0 });
    }
  }
}
