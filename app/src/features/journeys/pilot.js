// Der Pilot: fliegt von selbst, überall auf der Erde, ohne vorbereitete Route.
//
// Eine Route von Hand gäbe es nur für ein paar Orte. Dieser Pilot liest das Land, während er fliegt:
//
//   Schauen   Mehrmals in der Sekunde schickt er Fühler voraus – Bögen, die er in der nächsten halben Minute fliegen
//             könnte – und fragt sie ab: Liegt Wasser seitlich, ein Park, ein Tal, eine Dachlandschaft? War ich dort schon?
//             Er folgt dem Bogen, der am meisten verspricht, und hängt an seiner Entscheidung (sonst würde er zappeln).
//             So findet er Flüsse, Ufer und Täler, ohne dass ihm jemand sagt, wo sie sind.
//   Tempo     Bienen und Vögel regeln ihr Tempo danach, wie schnell der Boden durchs Auge zieht. Das tut er auch: nah am
//             Boden langsam, in der Weite schnell. Darum fühlt sich jede Höhe gleich ruhig an.
//   Höhe      Er sieht das höchste Dach und den höchsten Wipfel auf seinem Weg lange vorher und steigt sanft darüber.
//   Gehen     Zu Fuß folgt er echten Wegen und wählt an jeder Gabelung den schöneren: am Wasser, im Grünen, abseits.
//   Blick     Unabhängig vom Flugweg wandert der Blick langsam dorthin, wo etwas zu sehen ist: die tief stehende Sonne,
//             offenes Wasser, eine Silhouette. Er bleibt lange genug, dass man selbst schauen kann.
//
// Alle Vorlieben sind Zahlen (GENES). Die Weiterentwicklung (src/evolve) darf sie verändern.

import { clamp, damp, angleDelta } from '../../core/math.js';

export const GENES = {
  water: 1.0, green: 0.45, relief: 0.6, roofs: 0.35, road: 0.12, novel: 1.0, calm: 0.55, cling: 0.5, sun: 0.35, open: 0.5,
  pace: 1.0, wander: 0.12,
};

/** Was die Abschnitte einer Tour vom Piloten wollen: Höhe über Hindernissen, Mindesthöhe über Grund, Wendigkeit, Blickneigung. */
export const MODES = {
  walk:  { agl: 2.1, over: 0, turn: 0.55, pitch: 0.0, climb: 1.1 },
  skim:  { agl: 11, over: 7, turn: 0.085, pitch: 0.07, climb: 3.2 },
  roofs: { agl: 58, over: 26, turn: 0.062, pitch: 0.19, climb: 4.5 },
  wide:  { agl: 330, over: 160, turn: 0.034, pitch: 0.23, climb: 9 },
  high:  { agl: 1300, over: 500, turn: 0.022, pitch: 0.17, climb: 16 },
  dive:  { agl: 5.5, over: 0, turn: 0.13, pitch: 0.05, climb: 1.3 },
  rest:  { agl: 38, over: 15, turn: 0.03, pitch: 0.13, climb: 2.2 },
};

const TURNS = [-1, -0.62, -0.34, -0.15, 0, 0.15, 0.34, 0.62, 1];
const STEPS = 12;

export class Pilot {
  /** @param {import('./sense.js').Sense} sense  @param {() => number} random */
  constructor(sense, random = Math.random, genes = {}) {
    this.s = sense; this.random = random; this.genes = { ...GENES, ...genes };
    this.x = 0; this.y = 0; this.z = 0; this.psi = 0; this.w = 0; this.v = 0; this.vy = 0;
    this.mode = 'roofs'; this.M = { ...MODES.roofs }; this.wTarget = 0; this.yTarget = 0; this.abs = null;
    this.trail = []; this.lanes = null; this.home = null; this.leash = 6000; this.sunBearing = null; this.sunAlt = 30;
    this.way = []; this.beacon = null; this.t = 0; this._scan = 0; this._best = -1e9; this._bestTurn = 0; this._trailAt = null; this.width = 1;
    this.gaze = 0; this.gazeTarget = 0; this._gazeHold = 6; this.tilt = 0; this.look = { yaw: 0, pitch: 0.2, roll: 0 }; this.lift = 0;
  }

  begin({ x, y, z, heading, v = 0 }) {
    this.x = x; this.y = y; this.z = z; this.psi = heading; this.w = 0; this.v = v; this.vy = 0; this.trail.length = 0; this._trailAt = null;
    this.home = { x, z }; this.way.length = 0; this.yTarget = y; this.gaze = this.gazeTarget = 0; this._scan = 0; this.look.yaw = heading;
  }

  /** Bezugssystem verschoben (die Welt zieht ihren Nullpunkt nach). */
  shift(dx, dz) {
    this.x -= dx; this.z -= dz; for (const p of this.trail) { p.x -= dx; p.z -= dz; } for (const p of this.way) { p.x -= dx; p.z -= dz; }
    if (this.home) { this.home.x -= dx; this.home.z -= dz; } this.beacon = null; if (this._trailAt) { this._trailAt.x -= dx; this._trailAt.z -= dz; } this.s.clear();
  }

  /** @param {string} mode Schlüssel aus MODES  @param {object} [o] abweichende Werte; { abs } hält eine feste Höhe über dem Meer (über den Wolken) */
  setMode(mode, o = {}) {
    this._wish = mode; this._retry = Infinity;
    if (mode !== this.mode) { this.way.length = 0; this._scan = 0; this._lookAt = 0; }
    this.mode = mode; this.M = { ...(MODES[mode] || MODES.roofs), ...o }; this.abs = o.abs ?? null;
  }

  get agl() { const p = this.s.at(this.x, this.z); return this.y - (this.mode === 'dive' ? p.bed : p.g); }

  /** Ort und Richtung in s Sekunden, wenn er so weiterfliegt wie jetzt geplant. */
  ahead(s, out = {}) {
    if (this.mode === 'walk' && this.way.length > 2) {
      const i = Math.min(this.way.length - 1, Math.max(1, Math.round((this.v * s) / 1.5))), p = this.way[i], q = this.way[i - 1];
      out.x = p.x; out.z = p.z; out.psi = Math.atan2(p.x - q.x, -(p.z - q.z)); return out;
    }
    let x = this.x, z = this.z, psi = this.psi, w = this.w; const n = 8, h = s / n;
    for (let i = 0; i < n; i++) { w += (this.wTarget - w) * Math.min(1, h / 3.5); psi += w * h; x += Math.sin(psi) * this.v * h; z -= Math.cos(psi) * this.v * h; }
    out.x = x; out.z = z; out.psi = psi; return out;
  }

  // ───────────────────────────────────────────────────────────── Fühler ──

  /** Bewertet einen Bogen: erst drehen, dann auslaufen. */
  _feel(turn) {
    const G = this.genes, M = this.M, s = this.s, v = Math.max(this.v, 4), H = clamp(300 / v, 34, 46), h = H / STEPS, side = clamp(this.agl * 0.55, 14, 260);
    const W = turn * M.turn; let x = this.x, z = this.z, psi = this.psi, w = this.w, sum = 0, tot = 0, y = this.y;
    for (let i = 1; i <= STEPS; i++) {
      const t = i * h, target = t < H * 0.5 ? W : 0;
      w += (target - w) * Math.min(1, h / 3.5); psi += w * h; const sx = Math.sin(psi), cz = -Math.cos(psi); x += sx * v * h; z += cz * v * h;
      const p = s.at(x, z), l = s.at(x + cz * side, z - sx * side), r = s.at(x - cz * side, z + sx * side), k = Math.exp((-1.1 * i) / STEPS);
      let q = 0;
      if (this.mode === 'dive') {          // unter Wasser: tief genug bleiben, an Hängen und Klippen entlang
        const d = p.water ? p.g - p.bed : 0; q -= d < 7 ? (7 - d) * 0.5 : 0; q += G.relief * Math.min(1.2, Math.abs(l.bed - r.bed) / (side * 0.35)) + 0.35 * Math.max(0, 1 - Math.abs(d - 13) / 18);    // dort ist es hell genug für die Lichtnetze und tief genug für den Blick
        q -= G.novel * this._been(x, z, 34); sum += k * q; tot += k; continue;
      }
      const n = (p.water ? 1 : 0) + (l.water ? 1 : 0) + (r.water ? 1 : 0);
      q += G.water * [0, 0.75, 1, 0.5][n];                                                       // am Ufer entlang schöner als mitten auf dem Wasser
      if (p.kind === 'forest' || p.kind === 'grass' || p.kind === 'path') q += G.green * 0.6;
      if (l.kind === 'forest' || r.kind === 'forest') q += G.green * 0.25;
      q += G.relief * Math.min(1, Math.abs(l.g - r.g) / (side * 0.6));                           // Hang zur Seite: Tal, Ufer, Terrasse
      if (p.house) q += G.roofs * 0.7; if (l.house !== r.house) q += G.roofs * 0.35;
      const need = Math.max(p.top + M.over * 0.6, p.g + M.agl * 0.5) - (y + M.climb * 0.8 * t);  // so hoch käme er bis dahin nicht
      if (need > 0 && this.abs === null) q -= Math.min(4, need / Math.max(6, M.over * 0.5));
      if (!p.known) q -= 0.7;
      const near = this._been(x, z, side * 1.6 + 12); q -= G.novel * near;
      sum += k * q; tot += k;
    }
    let score = sum / tot - G.calm * turn * turn * 0.5 - G.cling * Math.abs(turn * M.turn - this.wTarget) / M.turn * 0.5;
    // zu weit weg vom Ausgangsort: heimwärts wird mit jedem Meter reizvoller
    if (this.home) { const dx = this.home.x - x, dz = this.home.z - z, d = Math.hypot(dx, dz), far = (d - this.leash * 0.8) / (this.leash * 0.2); if (far > 0) score += Math.min(3, far) * 0.9 * Math.cos(angleDelta(psi, Math.atan2(dx, -dz))); }
    if (this.beacon) { const dx = this.beacon.x - this.x, dz = this.beacon.z - this.z; if (Math.hypot(dx, dz) > Math.max(120, this.v * 8)) score += 0.62 * Math.cos(angleDelta(psi, Math.atan2(dx, -dz))); }
    if (this.sunBearing !== null && this.sunAlt > -4 && this.sunAlt < 16) score += G.sun * 0.6 * Math.cos(Math.abs(angleDelta(psi, this.sunBearing)) - 0.6);   // tiefe Sonne: schräg vor sich haben
    return score + G.wander * (this.random() - 0.5);
  }

  /**
   * Leuchtfeuer: Alle ein bis zwei Minuten schaut er weit in die Runde – bis zweieinhalb Kilometer – und merkt sich die
   * vielversprechendste Stelle. Sie zieht ihn, ohne den Weg vorzuschreiben. Ohne sie findet er nur, was vor der Nase liegt.
   */
  _lookout() {
    let best = null, bs = -1e9; const s = this.s, G = this.genes, far = this.mode === 'skim' ? 1500 : 2600, dive = this.mode === 'dive';
    for (let i = 0; i < 22; i++) for (const k of [0.16, 0.3, 0.48, 0.7, 1]) {
      const a = this.psi + (i / 22) * Math.PI * 2, d = far * k * (0.85 + 0.3 * this.random()), x = this.x + Math.sin(a) * d, z = this.z - Math.cos(a) * d, p = s.at(x, z); if (!p.known) continue;
      const n = s.at(x + 90, z), e = s.at(x - 90, z), u = s.at(x, z + 90), v = s.at(x, z - 90), Q = [n, e, u, v], wet = Q.filter((q) => q.water).length + (p.water ? 1 : 0); let q;
      if (dive) { const h = p.water ? p.g - p.bed : -9; q = 1.3 - Math.abs(h - 13) / 15 + Math.min(1.2, Math.max(...Q.map((m) => Math.abs(m.bed - p.bed))) / 26); }
      else q = G.water * [0, 1, 1.5, 1.6, 1.2, 0.7][wet] + G.relief * Math.min(1, (Math.max(...Q.map((m) => m.g)) - Math.min(...Q.map((m) => m.g))) / 70) + G.green * 0.12 * Q.filter((m) => m.kind === 'forest' || m.kind === 'grass').length + G.roofs * 0.16 * Q.filter((m) => m.house).length;
      if (this.home && Math.hypot(x - this.home.x, z - this.home.z) > this.leash * 0.85) q -= 2;
      q -= G.novel * 1.4 * this._been(x, z, 260) + 0.42 * (1 - Math.cos(a - this.psi)) * (d < 500 ? 1.4 : 0.8) + 0.2 * k; q += 0.25 * this.random();
      if (q > bs) { bs = q; best = { x, z, t: this.t }; }
    }
    this.beacon = best; this._lookAt = this.t + 55 + 45 * this.random();
  }

  /** Wie sehr war er hier schon? 0 … 1 (die letzten Sekunden zählen nicht) */
  _been(x, z, r) {
    let b = 0; const T = this.trail, r2 = r * r;
    for (let i = 0; i < T.length - 6; i++) { const dx = T[i].x - x, dz = T[i].z - z, d2 = dx * dx + dz * dz; if (d2 < r2) b = Math.max(b, 1 - d2 / r2); }
    return b;
  }

  // ───────────────────────────────────────────────────────────── Fliegen ──

  _fly(dt) {
    const M = this.M;
    if (this.t > (this._lookAt ?? 0) || (this.beacon && Math.hypot(this.beacon.x - this.x, this.beacon.z - this.z) < Math.max(120, this.v * 8) && this.t > this.beacon.t + 12)) this._lookout();
    // jedes Bild ein Fühler – nach neun Bildern steht die Entscheidung
    const turn = TURNS[this._scan], score = this._feel(turn);
    if (score > this._best) { this._best = score; this._bestTurn = turn; }
    if (++this._scan >= TURNS.length) { this.wTarget = this._bestTurn * M.turn; this._scan = 0; this._best = -1e9; this._climbPlan(); }
    const w0 = this.w;
    this.w = damp(this.w, this.wTarget, 0.3, dt); this.w = w0 + clamp(this.w - w0, -0.03 * dt, 0.03 * dt);
    this.psi += this.w * dt;
    const here = this.s.at(this.x, this.z), dive = this.mode === 'dive', clear = Math.max(2, dive ? this.y - here.bed : this.y - Math.max(here.g + (here.top - here.g) * 0.5, this.deck ?? -1e9));
    const want = Math.min(this.genes.pace * 1.15 * clear ** 0.62, 62) * (this.mode === 'rest' ? 0.32 : dive ? 0.62 : 1);
    this.v = damp(this.v, want, 0.22, dt);
    this.x += Math.sin(this.psi) * this.v * dt; this.z -= Math.cos(this.psi) * this.v * dt;
    // Höhe: gedämpfte Feder auf das Ziel, mit begrenzter Steigrate
    const o = !dive && this.y < here.top + 2.5 && this.abs === null ? 1.1 : dive ? 0.5 : this.mode === 'skim' ? 0.42 : 0.26;
    this.vy += (o * o * (this.yTarget - this.y) - 2 * o * this.vy) * dt; this.vy = clamp(this.vy, -M.climb * 0.8, o > 1 ? 14 : M.climb);
    this.y += this.vy * dt; const floor = (dive ? here.bed : here.g) + 1.4; if (this.y < floor) { this.y = floor; this.vy = Math.max(0, this.vy); }
  }

  /** Zielhöhe aus dem, was auf dem Weg liegt: das höchste Hindernis zählt, je näher, desto dringender. */
  _climbPlan() {
    if (this.abs !== null) { this.yTarget = this.abs; return; }
    if (this.mode === 'dive') {
      let floor = -1e9, level = 0; const o = this._o || (this._o = {}); for (let i = 0; i <= 8; i++) { this.ahead(i * 1.6, o); const p = this.s.at(o.x, o.z); floor = Math.max(floor, p.bed + (i < 3 ? 0 : -0.4)); level = p.g; }
      this.yTarget = Math.min(floor + this.M.agl + 2.2 * Math.sin(this.t * 0.05), level - 2.4); return;
    }
    const M = this.M, reach = clamp(70 / Math.max(2, M.climb), 9, 26); let mean = 0, need = -1e9; const n = 11, o = this._o || (this._o = {});
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * reach; this.ahead(t, o); const p = this.s.at(o.x, o.z); mean += p.g;
      const sx = Math.sin(o.psi), cz = -Math.cos(o.psi), a = this.s.at(o.x + cz * 8, o.z - sx * 8), b = this.s.at(o.x - cz * 8, o.z + sx * 8);
      need = Math.max(need, Math.max(p.top, a.top, b.top) + M.over);
    }
    mean /= n + 1;
    const target = Math.max(mean + M.agl, need) + this.lift;
    this.yTarget = target;
  }

  // ─────────────────────────────────────────────────────────────── Gehen ──

  /** Verlängert den Weg voraus: an jeder Gabelung der schönere Zweig. @returns {boolean} false, wenn es hier keinen Weg gibt */
  _extend() {
    const lanes = this.lanes?.() || []; if (!lanes.length) return this.way.length > 30;
    const last = this.way[this.way.length - 1] || { x: this.x, z: this.z }, before = this.way[Math.max(0, this.way.length - 5)];
    let dirX = Math.sin(this.psi), dirZ = -Math.cos(this.psi);
    if (before && before !== last) { const l = Math.hypot(last.x - before.x, last.z - before.z) || 1; dirX = (last.x - before.x) / l; dirZ = (last.z - before.z) / l; }
    const reach = this.way.length ? 7 : 70; let best = null, bs = -1e9;
    for (const lane of lanes) {
      if (lane.cls === 6 || lane.bridge && lane.cls < 5) continue;                               // Gleise; Autobahnbrücken
      const p = lane.pts, n = p.length / 2; if (lane.len < 14) continue;
      // nächster Punkt der Spur
      let bi = -1, bt = 0, bd = reach * reach;
      for (let i = 0; i < n - 1; i++) {
        const ax = p[i * 2], az = p[i * 2 + 1], ex = p[i * 2 + 2] - ax, ez = p[i * 2 + 3] - az, l2 = ex * ex + ez * ez || 1; if (Math.abs(ax - last.x) > reach + 260 || Math.abs(az - last.z) > reach + 260) continue;
        const t = clamp(((last.x - ax) * ex + (last.z - az) * ez) / l2, 0, 1), dx = ax + ex * t - last.x, dz = az + ez * t - last.z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; bi = i; bt = t; }
      }
      if (bi < 0) continue;
      if (!this.way.length) { const nx = p[bi * 2] + (p[bi * 2 + 2] - p[bi * 2]) * bt, nz = p[bi * 2 + 1] + (p[bi * 2 + 3] - p[bi * 2 + 1]) * bt; let free = true; for (let q = 1; q < 9 && free; q++) if (this.s.at(last.x + ((nx - last.x) * q) / 8, last.z + ((nz - last.z) * q) / 8).house) free = false; if (!free) continue; }   // nicht durch Häuser dorthin
      const s0 = lane.cum[bi] + (lane.cum[bi + 1] - lane.cum[bi]) * bt;
      for (const dir of [1, -1]) {
        const room = dir > 0 ? lane.len - s0 : s0; if (room < 12) continue;
        const L = Math.min(room, 85); let q = 0, c = 0; const a = this._on(lane, s0 + dir * 1, {}), b = this._on(lane, s0 + dir * Math.min(room, 9), {});
        const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, cos = ((b.x - a.x) * dirX + (b.z - a.z) * dirZ) / l;
        if (cos < -0.35) continue;                                                              // nicht umkehren
        for (let s = 6; s < L; s += 9) {
          const o = this._on(lane, s0 + dir * s, {}), e = this.s.at(o.x, o.z), u = this.s.at(o.x + 22, o.z), v = this.s.at(o.x - 22, o.z), x = this.s.at(o.x, o.z + 22), y = this.s.at(o.x, o.z - 22);
          const wet = [u, v, x, y].filter((m) => m.water).length, tree = [e, u, v, x, y].filter((m) => m.kind === 'forest' || m.kind === 'grass' || m.tree).length;
          q += this.genes.water * Math.min(1, wet * 0.6) + this.genes.green * tree * 0.22 - this.genes.novel * 1.6 * this._been(o.x, o.z, 16) - (e.known ? 0 : 0.6) - (e.water && !lane.bridge ? 1 : 0); c++;
        }
        const quiet = lane.cls === 7 ? 0.75 : lane.cls >= 5 ? 0.35 : lane.cls >= 4 ? 0.1 : -0.5;
        const score = q / Math.max(1, c) + quiet + 0.45 * cos + 0.25 * Math.min(1, L / 85) - Math.sqrt(bd) / reach * 0.4 + this.genes.wander * 2 * (this.random() - 0.5);
        if (score > bs) { bs = score; best = { lane, s0, dir, L }; }
      }
    }
    if (!best) return false;
    const { lane, s0, dir, L } = best, o = {}, off = lane.cls === 7 ? 0 : Math.min(6, lane.width / 2 + 1.1);
    let px = last.x, pz = last.z;
    for (let s = 1.5; s < L * 0.8 + 6 && s < (dir > 0 ? lane.len - s0 : s0); s += 1.5) {
      this._on(lane, s0 + dir * s, o); const p = { x: o.x - o.uz * dir * off, z: o.z + o.ux * dir * off };
      this.s.world.collision.pushOut?.(p, 0.9); this.s.world.collision.resolve?.(p, 1.0, this.s.world.ground(p.x, p.z) + 0.4, this.s.world.ground(p.x, p.z) + 2.4);
      if (this.way.length === 0 && Math.hypot(p.x - px, p.z - pz) > 1.6) { const d = Math.hypot(p.x - px, p.z - pz), n = Math.ceil(d / 1.5); for (let i = 1; i < n; i++) this.way.push({ x: px + ((p.x - px) * i) / n, z: pz + ((p.z - pz) * i) / n }); }
      const d = Math.hypot(p.x - px, p.z - pz); if (d > 2.6) { const n = Math.ceil(d / 1.5); for (let i = 1; i < n; i++) this.way.push({ x: px + ((p.x - px) * i) / n, z: pz + ((p.z - pz) * i) / n }); }
      if (d > 0.5) { this.way.push(p); px = p.x; pz = p.z; }
    }
    return true;
  }

  _on(lane, s, o) {
    const c = lane.cum, p = lane.pts; let i = 0; const n = c.length - 2; while (i < n && s > c[i + 1]) i++;
    const l = c[i + 1] - c[i] || 1, t = clamp((s - c[i]) / l, 0, 1); o.ux = (p[i * 2 + 2] - p[i * 2]) / l; o.uz = (p[i * 2 + 3] - p[i * 2 + 1]) / l;
    o.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t; o.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t; return o;
  }

  /** @returns {boolean} false: hier gibt es keinen Weg (mehr) – dann hebt er ab */
  _walk(dt) {
    if (this.way.length < 46) { const n = this.way.length; if (!this._extend() || this.way.length === n) { if (this.way.length < 4) return false; } }
    const pace = 1.65 * this.genes.pace; this.v = damp(this.v, pace, 0.5, dt);
    let go = this.v * dt;
    while (this.way.length > 1 && go > 0) { const p = this.way[0], d = Math.hypot(p.x - (this._wx ?? this.x), p.z - (this._wz ?? this.z)); if (d > go) { const k = go / d; this._wx = (this._wx ?? this.x) + (p.x - (this._wx ?? this.x)) * k; this._wz = (this._wz ?? this.z) + (p.z - (this._wz ?? this.z)) * k; go = 0; } else { this._wx = p.x; this._wz = p.z; go -= d; this.way.shift(); } }
    // runde Ecken: der Weg über die nächsten Meter gemittelt
    let mx = 0, mz = 0, m = 0; const n = Math.min(7, this.way.length); for (let i = 0; i < n; i++) { const k = 1 - i / 8; mx += this.way[i].x * k; mz += this.way[i].z * k; m += k; }
    if (!m) return false;
    mx = (this._wx * 0.9 + (mx / m) * 1.1) / 2; mz = (this._wz * 0.9 + (mz / m) * 1.1) / 2;
    const ox = this.x, oz = this.z; this.x = damp(this.x, mx, 0.9, dt); this.z = damp(this.z, mz, 0.9, dt);
    const sp = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 1e-3);
    const a = this.ahead(3.2, this._o || (this._o = {})), want = sp > 0.1 ? Math.atan2(a.x - this.x, -(a.z - this.z)) : this.psi, old = this.psi;
    this.psi += angleDelta(this.psi, want) * Math.min(1, dt * 0.75); this.w = (this.psi - old) / Math.max(dt, 1e-3);
    const g = this.s.world.ground(this.x, this.z), deck = this.s.world.collision.deckAt?.(this.x, this.z, this.y + 1.5) ?? -Infinity, target = Math.max(g, deck) + this.M.agl + this.lift;
    this.vy += (1.6 * (target - this.y) - 2.5 * this.vy) * dt; this.vy = clamp(this.vy, -Math.max(2.2, (this.y - target) * 0.13), 2.2); this.y += this.vy * dt;
    if (this.y < Math.max(g, deck) + 1.2) this.y = Math.max(g, deck) + 1.2;
    return true;
  }

  // ─────────────────────────────────────────────────────────────── Blick ──

  /** Wohin lohnt es zu schauen? Tastet den Horizont in 15 Richtungen ab. @returns {number} Abweichung von der Flugrichtung (rad) */
  _whereToLook() {
    let best = 0, bs = -1e9; const eye = this.y, scale = clamp(this.agl, 6, 400);
    for (let i = -7; i <= 7; i++) {
      const a = i * 0.14, psi = this.psi + a, sx = Math.sin(psi), cz = -Math.cos(psi); let q = 0, open = 1, lastA = -1;
      for (const k of [3, 6, 11, 20, 36]) {
        const d = scale * k * 0.8 + 14, p = this.s.at(this.x + sx * d, this.z + cz * d), ang = (p.top - eye) / d;
        if (p.water && ang > lastA) q += 0.35 * this.genes.water;
        if (ang > 0.02 && ang > lastA) q += p.house || p.tree ? 0.12 : 0.22 * this.genes.relief;     // eine Silhouette über dem Horizont
        if (d < 60 && ang > 0.12) open -= 0.7;                                                        // eine Wand vor der Nase
        lastA = Math.max(lastA, ang);
      }
      q += this.genes.open * open;
      if (this.sunBearing !== null && this.sunAlt > -5 && this.sunAlt < 18) q += 1.2 * this.genes.sun * Math.exp(-((angleDelta(psi, this.sunBearing) / 0.42) ** 2));
      q -= 0.9 * a * a + 0.35 * Math.exp(-(((a - this.gazeTarget) / 0.2) ** 2));                     // nicht zu weit zur Seite; nicht immer dasselbe
      q += 0.2 * this.random();
      if (q > bs) { bs = q; best = a; }
    }
    return clamp(best, -0.75, 0.75);
  }

  // ──────────────────────────────────────────────────────────── Ein Bild ──

  step(dt) {
    this.t += dt; this.s.tick(dt);
    const T = this._trailAt; if (!T || Math.hypot(T.x - this.x, T.z - this.z) > Math.max(9, this.v * 2.4)) { this._trailAt = { x: this.x, z: this.z }; this.trail.push(this._trailAt); if (this.trail.length > 260) this.trail.shift(); }
    if (this.mode === 'walk') { if (!this._walk(dt)) { this._wx = this._wz = undefined; this.setMode('skim'); this._wish = 'walk'; this._retry = this.t + 16; this.fell = true; this._fly(dt); } }
    else {
      this._wx = this._wz = undefined; this._fly(dt);
      // Hier gab es keinen Weg mehr: ein Stück schweben und es am nächsten wieder zu Fuß versuchen
      if (this._wish === 'walk' && this.t > this._retry) { this._retry = this.t + 12; this.way.length = 0; if (this._extend() && this.way.length > 24) { const w = this.way; this.setMode('walk'); this.way = w; this.fell = true; } else this.way.length = 0; }
    }
    this._gazeHold -= dt;
    if (this._gazeHold <= 0) { this._gazeHold = 15 + 14 * this.random(); this.gazeTarget = this._whereToLook(); }
    // Der Blick folgt sehr langsam: anlaufen, wandern, auslaufen (zwei gedämpfte Stufen hintereinander)
    this._g1 = damp(this._g1 || 0, this.gazeTarget, 0.35, dt); this.gaze = damp(this.gaze, this._g1, 0.5, dt);
    const L = this.look, a = this.ahead(this.mode === 'walk' ? 2.6 : 4, this._o2 || (this._o2 = {}));
    const yaw = a.psi + this.gaze; L.yaw += angleDelta(L.yaw, yaw) * Math.min(1, dt * 0.8);
    const slope = this.mode === 'walk' ? 0 : clamp(-this.vy / Math.max(this.v, 3), -0.1, 0.12);
    L.pitch = damp(L.pitch, this.M.pitch + slope * 0.6 + this.tilt, 0.45, dt);
    L.roll = damp(L.roll, clamp(-this.w * this.v * 0.035, -0.055, 0.055), 0.8, dt);
    return this;
  }
}
