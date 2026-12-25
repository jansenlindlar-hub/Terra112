// Player – Bewegung der Figur durch die Welt.
// Drei Zustände: gehen (walk), fallen/springen (air), fliegen (glide).
// "glide" heißt aus Fassung 1 so und bleibt als Name (Ereignisse, Presence, Tests) – geflogen
// wird heute mit dem Jetpack: Loslassen heißt stabil schweben, die Höhenleiste steigt und sinkt,
// der Stick fliegt. Je höher, desto schneller: von der Gasse bis an den Rand des Orbits ist es
// eine einzige, stufenlose Bewegung.

import { clamp, damp, dampAngle } from '../core/math.js';
import { bus } from '../core/events.js';

const GRAVITY = 22;
const RADIUS = 0.38;
const HEIGHT = 1.7;
export const ORBIT_ALTITUDE = 3200;   // m über Grund – bis hierher fliegt man frei, darüber beginnt der Steigflug ins All
export const HANDOVER_ALTITUDE = 60000; // m – hier übernimmt der Kosmos (app.ascend), ohne Schnitt
export const CLIMB_RATE = 0.21;                // 1/s: im Steigflug wächst die Höhe exponentiell (3 km → 60 km in rund 14 s)

// Tempo zu Fuß (m/s): passt zu den aufgenommenen Gangarten der Figur, damit die Füße nicht rutschen
const WALK = 1.9, RUN = 5.6, SPRINT = 7.0;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = { x: 0, y: 0, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.heading = 0;        // Kompasskurs in Radiant (0 = Norden, π/2 = Osten)
    this.mode = 'glide';
    this.speed = 0;
    this.agl = 0;            // Höhe über dem, worauf man stehen würde
    this.ground = 0;
    this.overWater = false;
    this.under = false;      // taucht
    this.depth = 0;          // Meter unter der Oberfläche
    this.landing = false;
    this.spawned = false;
    this.thrust = 0;         // Schub des Jetpacks 0…1 (für Flammen, Staub, Klang)
    this.boost = false;      // Nachbrenner (Stick am Anschlag bzw. Umschalt)
    this.erd = false;        // unter der Erde (features/genesis/unten): dort trägt die Luft nicht, man bleibt am Boden
    this.distance = { walk: 0, glide: 0 };
    this._contact = 0;
    this._step = 0;
    this._t = 0;
    this._sent = -1;
    this._tmp = { x: 0, z: 0 };
  }

  spawn(x, z, y, heading = 0, mode = 'glide') {
    this.pos.x = x; this.pos.y = y; this.pos.z = z;
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.heading = heading;
    this.landing = false;
    this.under = false; this.depth = 0;
    this.spawned = true;
    this.speed = 0;
    this._setMode(mode);
  }

  _setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this._contact = 0;
    bus.emit('player:mode', mode);
  }

  /** Schub melden – nur bei spürbarer Änderung, damit der Bus ruhig bleibt. */
  _setThrust(v) {
    this.thrust = v;
    if (Math.abs(v - this._sent) > 0.02 || (v === 0 && this._sent !== 0)) { this._sent = v; bus.emit('player:jet', v); }
  }

  /**
   * @param {object} inp { moveX, moveY, lift (-1..1), jump (Flanke), run }
   * @param {number} camBearing Blickrichtung der Kamera – Eingaben sind relativ dazu
   */
  update(dt, inp, camBearing) {
    if (!this.spawned) { if (this.thrust) this._setThrust(0); return; }
    if (!(dt > 0)) return;                 // ein Bild ohne Zeitschritt (z. B. Postkarte) bewegt nichts
    dt = Math.min(dt, 0.05);
    this._t += dt;
    const w = this.world, col = w.collision, pos = this.pos, vel = this.vel;

    let mx = inp.moveX, my = inp.moveY;
    let mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; mag = 1; }
    const sb = Math.sin(camBearing), cb = Math.cos(camBearing);
    const dirX = sb * my + cb * mx, dirZ = -cb * my + sb * mx;

    // Wasser: An der Oberfläche nach unten gezogen, taucht man ein. Boden ist dann der Grund, nicht mehr der Wasserspiegel.
    const level = w.ground(pos.x, pos.z), bed = col.isWater(pos.x, pos.z) ? w.bed(pos.x, pos.z) : NaN, deep = level - bed;
    if (!this.under && this.mode === 'glide' && deep > 2.2 && pos.y < level + 1.4 && inp.lift < -0.12) { this.under = true; pos.y = Math.min(pos.y, level - 0.2); vel.y = -2.6; this._setThrust(0); bus.emit('player:dive', true); }
    else if (this.under && (pos.y > level + 0.25 || !(deep > 0.6))) { this.under = false; pos.y = Math.max(pos.y, level + 0.9); bus.emit('player:dive', false); }
    this.depth = this.under ? Math.max(0, level - pos.y) : 0;
    const terrain0 = this.under ? bed : level;
    const agl0 = Math.max(0, pos.y - terrain0);
    const vx0 = vel.x, vy0 = vel.y, vz0 = vel.z;

    // ── gewünschte Geschwindigkeit
    if (this.mode === 'glide') {
      // Jetpack: am Boden sanft, in der Höhe schnell; der Stick am Anschlag zündet den Nachbrenner
      // Unter Wasser trägt es als ruhiger Antrieb: langsam, mit langem Ausgleiten
      this.boost = !!inp.run && mag > 0.5 && !this.under;
      const vmax = this.under ? (inp.run ? 9.5 : 5.2) : clamp(9 + agl0 * 0.12, 9, 180) * (this.boost ? 1.3 : 1);
      const rate = this.under ? 1.1 : this.boost ? 2.0 : 2.4;
      vel.x = damp(vel.x, dirX * vmax, rate, dt);
      vel.z = damp(vel.z, dirZ * vmax, rate, dt);
      const climb = this.under ? 4.2 : clamp(4 + agl0 * 0.25, 4, this.dive ? 420 : 130);   // dive: Sturz nach dem Wiedereintritt (setzt app.js)
      let vy = inp.lift * climb;
      // Steigflug: Über der freien Flughöhe trägt der Schub immer schneller. Wer die Leiste loslässt, schwebt;
      // wer sie nach unten zieht, kommt ebenso zügig zurück.
      if (agl0 > ORBIT_ALTITUDE) {
        if (inp.lift > 0.1) vy = Math.max(vy, agl0 * CLIMB_RATE * inp.lift);
        else if (inp.lift < -0.1) vy = Math.min(vy, agl0 * 0.45 * inp.lift);
      }
      // Sinken wird zum Boden hin von selbst langsamer: man setzt weich auf, egal wie man die Leiste hält
      const soft = -(1.1 + agl0 * 0.85);
      if (this.under) { this.landing = false; if (inp.jump) vel.y = 5; if (vy < soft) vy = soft; }
      else if (this.landing) vy = Math.max(-70, soft * 0.85 - agl0 * 0.05);
      else if (vy < soft) vy = soft;
      // Schweben: niemand hängt still in der Luft – ein paar Zentimeter Atmen
      if (!this.landing && Math.abs(inp.lift) < 0.05 && agl0 > 0.6) vy += 0.07 * Math.sin(this._t * 1.9) + 0.04 * Math.sin(this._t * 3.1 + 1);
      vel.y = damp(vel.y, vy, this.under ? 1.8 : 4.5, dt);
    } else {
      // gemächlich bei wenig Ausschlag, Laufschritt bei vollem
      const pace = mag < 0.55 ? (mag / 0.55) * WALK : WALK + ((mag - 0.55) / 0.45) * ((inp.run ? SPRINT : RUN) - WALK);
      const rate = this.mode === 'walk' ? 9 : 2.2;
      const k = mag > 0.001 ? pace / mag : 0;
      vel.x = damp(vel.x, dirX * k, rate, dt);
      vel.z = damp(vel.z, dirZ * k, rate, dt);
      if (this.mode === 'air') vel.y -= GRAVITY * dt;
      this.boost = false;
    }

    // ── horizontal bewegen, an Gebäuden entlanggleiten
    const tmp = this._tmp;
    tmp.x = pos.x + vel.x * dt; tmp.z = pos.z + vel.z * dt;
    col.resolve(tmp, RADIUS, pos.y, pos.y + HEIGHT);
    // Weg dieses Bildes. Schiebt die Kollision weiter als gewollt (aus einer Wand heraus, die erst jetzt da ist),
    // dann ist das weder Tempo noch gelaufene Strecke – sonst liefe die Figur einen Moment lang auf der Stelle.
    const moved = Math.min(Math.hypot(tmp.x - pos.x, tmp.z - pos.z), Math.hypot(vel.x, vel.z) * dt);
    pos.x = tmp.x; pos.z = tmp.z;
    this.speed = damp(this.speed, moved / dt, 10, dt);
    if (this.mode === 'glide') this.distance.glide += moved; else this.distance.walk += moved;

    // ── vertikal: Boden ist Gelände oder ein Dach, das man erreichen kann
    const bedNow = this.under ? w.bed(pos.x, pos.z) : NaN, terrain = Number.isNaN(bedNow) ? w.ground(pos.x, pos.z) : bedNow;
    const roof = col.roofAt(pos.x, pos.z, pos.y + 0.55);
    const floor = Math.max(terrain, roof);
    this.overWater = roof === -Infinity && col.isWater(pos.x, pos.z);
    this.ground = terrain;

    if (this.mode === 'walk') {
      if (this.overWater) { this._setMode('glide'); vel.y = 0; }
      else if (inp.jump) { vel.y = this.erd ? 5.2 : 8.8 * (this.sprung || 1); this._setMode('air'); bus.emit('player:jump'); }
      else if (inp.lift > 0.15 && !this.erd) { vel.y = 2.5; pos.y += 0.05; this._setMode('glide'); }
      else if (pos.y - floor > 0.7) this._setMode('air');
      else { pos.y = damp(pos.y, floor, 30, dt); if (Math.abs(pos.y - floor) < 0.01) pos.y = floor; vel.y = 0; }
      // Schritte (für Klang und Spur): einer je halbem Schrittzyklus
      this._step += moved;
      const stride = this.speed < 2 ? 0.72 : this.speed < 4 ? 1.0 : 1.75;
      if (this._step > stride) { this._step = 0; bus.emit('player:step', this.speed); }
    } else if (this.mode === 'air') {
      pos.y += vel.y * dt;
      if ((inp.jump || inp.lift > 0.15) && !this.erd) { vel.y = Math.max(vel.y, -1.5); this._setMode('glide'); }
      else if (pos.y <= floor && vel.y <= 0) {
        pos.y = floor; vel.y = 0;
        this._setMode(this.overWater ? 'glide' : 'walk');
        bus.emit('player:land');
      }
    } else {
      pos.y += vel.y * dt;
      if (inp.jump && !this.under) this.landing = !this.landing;
      if (inp.lift > 0.1) this.landing = false;
      const minY = floor + (this.under ? 0.55 : this.overWater ? 0.9 : 0);
      if (pos.y <= minY) {
        pos.y = minY;
        if (vel.y < 0) vel.y = 0;
        if (this.overWater) { this.landing = false; }
        else {
          // Bodenkontakt: nach kurzem Aufsetzen wird aus Fliegen wieder Gehen
          this._contact += dt;
          if (this.landing || inp.lift < -0.1 || this._contact > 0.3) { this.landing = false; this._setMode('walk'); bus.emit('player:land'); }
        }
      } else this._contact = 0;
      if (pos.y - terrain > HANDOVER_ALTITUDE) bus.emit('player:ceiling');
    }
    this.agl = Math.max(0, pos.y - floor);

    // ── Schub: Schweben braucht knapp die Hälfte; Steigen, Beschleunigen und Nachbrenner mehr
    if (this.mode === 'glide') {
      const ah = Math.hypot(vel.x - vx0, vel.z - vz0) / dt, av = (vel.y - vy0) / dt;
      const want = clamp(0.4 + vel.y * 0.032 + av * 0.035 + ah * 0.022 + (this.boost ? 0.22 : 0) + Math.min(0.14, this.speed * 0.0016), 0.1, 1);
      this._setThrust(this.under ? 0 : damp(this.thrust, want, 7, dt));
    } else if (this.thrust > 0) this._setThrust(this.thrust < 0.02 ? 0 : damp(this.thrust, 0, this.mode === 'walk' ? 9 : 5, dt));

    // ── Blickrichtung folgt der Bewegung
    const hs = Math.hypot(vel.x, vel.z);
    if (hs > 0.35) this.heading = dampAngle(this.heading, Math.atan2(vel.x, -vel.z), this.mode === 'glide' ? 4.5 : 9, dt);
  }
}
