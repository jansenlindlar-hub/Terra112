// Player – Bewegung der Figur durch die Welt.
// Vier Zustände: gehen (walk), fallen/springen (air), fliegen (glide), schwimmen (swim). Dazu kommt tauchen (under).
// "glide" heißt aus Fassung 1 so und bleibt als Name (Ereignisse, Presence, Tests) – geflogen
// wird heute mit dem Jetpack: Loslassen heißt stabil schweben, die Höhenleiste steigt und sinkt,
// der Stick fliegt. Je höher, desto schneller: von der Gasse bis an den Rand des Orbits ist es
// eine einzige, stufenlose Bewegung.
//
// Wasser ist kein Hindernis, sondern ein Weg – jedes Wasser, an jeder Stelle: Wer hineinläuft, watet, bis es ihn trägt, schwimmt dann und
// taucht. Hinaus geht es an jedem Ufer zu Fuß; ist es zu steil, zieht sich die Figur hinauf. Alle Tiefen sind in Körperhöhen gemessen, und
// nirgends wird die Figur versetzt: Jeder Wechsel ändert nur, wohin es sie zieht. Unter Wasser lenken dieselben Finger wie an Land, die Tiefe
// kommt aus dem Blick und der Höhenleiste; der große Knopf ist die Abkürzung (tauchbar, siehe ui/hud.js). tauche() und auftauchen() tun
// dasselbe auf Zuruf. Es gilt für jede Welt, die ground, bed und collision.isWater kennt: die Gewässer der Erde und die von GENESIS.

import { clamp, damp, dampAngle, angleDelta } from '../core/math.js';
import { bus } from '../core/events.js';
import { neu } from '../infinity/schalter.js';
import { STUFE as TRITT } from '../infinity/formen.js';
import { bewege, richte, takte } from '../infinity/gang.js';

const GRAVITY = 22;
const RADIUS = 0.38;
const HEIGHT = 1.7;
export const ORBIT_ALTITUDE = 3200;   // m über Grund – bis hierher fliegt man frei, darüber beginnt der Steigflug ins All
export const HANDOVER_ALTITUDE = 60000; // m – hier übernimmt der Kosmos (app.ascend), ohne Schnitt
export const CLIMB_RATE = 0.21;                // 1/s: im Steigflug wächst die Höhe exponentiell (3 km → 60 km in rund 14 s)

// Tempo zu Fuß (m/s): passt zu den aufgenommenen Gangarten der Figur, damit die Füße nicht rutschen
const WALK = 1.9, RUN = 5.6, SPRINT = 7.0;

/**
 * Wasser in Körperhöhen: Ab knie- bis hüfttiefem Wasser (tauchen) kann man untertauchen, bis zur Brust (waten) steht man, darüber schwimmt man.
 * liegt: So tief hängen die Füße beim Schwimmen; oben: Steigen sie höher, ist der Kopf über Wasser.
 */
export const TIEFE = { tauchen: 0.5, waten: 0.66, liegt: 0.8, oben: 0.62 };
const SCHWIMMT = 3.4, SCHWIMMT_SCHNELL = 5.4;   // m/s an der Oberfläche
const STUFE = 0.32, KLETTERN = 5.5;             // m: So hoch darf der Boden in einem Schritt steigen; darüber zieht sich die Figur hinauf (m/s)
const SPRUNGWEITE = 8;                          // m: So weit reicht der Sprung vom Ufer ins Wasser, und so weit voraus sucht der Knopf danach
const TAUCHFLUG = 45;                           // m: Bis zu dieser Höhe über Wasser heißt der Knopf „Tauchen“
const RUHEBLICK = 0.24;                         // rad: So weit schaut die Kamera ohnehin nach unten; erst der Rest lenkt in die Tiefe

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
    this.wasser = undefined; // so tief liegen die Füße im Wasser [m], für die Haltung der Figur (avatars.js); undefined: im Trockenen
    this.tauchbar = false;   // Hier führt der große Knopf ins Wasser hinab
    this.steigt = false;     // auf dem Weg nach oben (auftauchen())
    this.neigung = RUHEBLICK;       // Blick der Kamera nach unten [rad], trägt world/dive.js jedes Bild ein
    this.takt = 0;           // zählt die Bilder, in denen update() lief: Steht der Zähler, führt gerade jemand anders die Figur
    this.hoehe = 1.75;       // Körperhöhe [m] (Ereignis 'gestalt')
    // Der neue Körper (infinity/gang.js): Halbmesser des tragenden Leibs, so weit reicht er vorn und hinten darüber hinaus, so klein kann er sich machen (Teil der Höhe)
    this.halb = 0.245; this.vorn = this.hinten = 0; this.biegsam = 0.6; this.duck = 0;   // duck: wie weit er sich gerade duckt, 0…0,4
    this.huepf = 0;          // So viel fehlt dem Leib noch bis auf die Stufe, auf der die Füße schon stehen [m]
    this.platz = Infinity;   // so hoch ist es über den Füßen frei [m]
    this.gut = null; this.rettungen = 0; this._landet = false;
    this.tempo = 1; this.schwung = 1;    // Wer kleiner ist, geht langsamer und springt niedriger, gemessen am eigenen Leib aber gleich gut (infinity/groesse.js)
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
    this._hier = { spiegel: 0, grund: 0, tief: 0 }; this._dort = { spiegel: 0, grund: 0, tief: 0 };
    this._ruheImWasser();
    bus.on('gestalt', (g) => { this.hoehe = g.hoehe || 1.75; { const m = this.hoehe / 1.72, an = neu.mass && Math.abs(m - 1) > 0.03; this.tempo = an ? (m > 1 ? Math.sqrt(m) : m ** 0.65) : 1; this.schwung = an ? Math.sqrt(m) : 1; } this.halb = clamp(g.halb || 0.14 * this.hoehe, 0.1 * this.hoehe, 0.24 * this.hoehe); this.vorn = g.vorn || 0; this.hinten = g.hinten || 0; this.biegsam = g.biegsam || 0.6; });
  }

  spawn(x, z, y, heading = 0, mode = 'glide') {
    this.pos.x = x; this.pos.y = y; this.pos.z = z;
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.heading = heading;
    this.landing = false;
    this.under = false; this.depth = 0; this.wasser = undefined;
    this._ruheImWasser();
    this.spawned = true;
    this.speed = 0;
    this._setMode(mode);
  }

  _ruheImWasser() {
    this.tauchbar = this.steigt = false;
    this._ziel = null;       // unterwegs ins Wasser (tauche()): { x, z, t }
    this._hinab = null;      // Höhe, bis zu der es nach dem Eintauchen von selbst hinabgeht
    this._sperre = 0;        // s: So lange kehrt der letzte Wechsel zwischen oben und unten nicht um
    this._haelt = 0;         // s: hängt an einer steilen Kante und zieht sich hinauf
    this._suche = 0;         // s bis zur nächsten Suche nach Wasser voraus
    this._kopfueber = 0;     // s: So lange schwimmt man schon mit steil gesenktem Blick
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

  // ───────────────────────────────────────────────────────── Wasser ──

  /** Spiegel, Grund und Tiefe an einer Stelle [m]. An Land ist der Boden beides und die Tiefe 0; Brücken und Dächer zählen hier nicht. */
  _messe(x, z, out) {
    const w = this.world; out.spiegel = out.grund = w.ground(x, z);
    if (w.collision.isWater(x, z)) { const b = w.bed(x, z); if (b < out.spiegel) out.grund = b; }
    out.tief = out.spiegel - out.grund; return out;
  }

  /**
   * Die nächste Stelle, an der man untertauchen kann.
   * @param {number} weit Umkreis [m]  @param {number|null} kurs nur in dieser Richtung (±50°); null: ringsum  @param {number} soll Mindesttiefe [m]
   * @returns {{ x: number, z: number, d: number, tief: number }|null}
   */
  tauchgrund(weit = SPRUNGWEITE, kurs = null, soll = TIEFE.tauchen * this.hoehe) {
    const { x, z } = this.pos, N = this._dort, da = (px, pz, d) => (this._messe(px, pz, N).tief >= soll ? { x: px, z: pz, d, tief: N.tief } : null); const hier = da(x, z, 0); if (hier) return hier;
    for (let r = 1.5; r <= weit; r += Math.max(1.5, r * 0.12)) {
      const n = kurs === null ? 20 : 5;
      for (let k = 0; k < n; k++) { const a = kurs === null ? (k / n) * 6.283185 : kurs + ((k + 1) >> 1) * (k & 1 ? 0.42 : -0.42), Z = da(x + Math.sin(a) * r, z - Math.cos(a) * r, r); if (Z) return Z; }
    }
    return null;
  }

  /**
   * Abtauchen: im Wasser sofort, vom Ufer mit einem Sprung, aus der Luft oder von weiter weg im Flug.
   * @param {number} weit bis zu dieser Entfernung [m] darf das Wasser liegen; 0: nur, was der Knopf anbietet (nah und in Blickrichtung)
   * @returns {boolean} false: Hier ist kein Wasser, in das man tauchen könnte
   */
  tauche(weit = 0) {
    if (!this.spawned || this.erd || this.sitz) return false;
    if (this.under) { this.steigt = false; this._hinab = this.pos.y - 2.5; return true; }
    const kurs = weit > 0 ? null : this._blick ?? this.heading, um = weit || SPRUNGWEITE, Z = (this.mode !== 'glide' && this.tauchgrund(0)) || this.tauchgrund(um, kurs, 1.1 * this.hoehe) || this.tauchgrund(um, kurs); if (!Z) return false;      // wer schon im Wasser ist, taucht auf der Stelle; sonst lieber dort, wo es richtig tief ist
    this.landing = this.steigt = this.tauchbar = false; this._ziel = { x: Z.x, z: Z.z, t: 0 };
    if (this.mode === 'walk' && Z.d > 0) {
      if (Z.d <= SPRUNGWEITE + 1) this._springe(Z); else { this.vel.y = 4; this._setMode('glide'); }
    }
    return true;
  }

  /** Vom Ufer im Bogen hinein, je weiter, desto höher – und nicht genau auf die Kante */
  _springe(Z) {
    const { pos, vel } = this, f = 1 + 1.2 / Z.d, weiter = this._messe(pos.x + (Z.x - pos.x) * f, pos.z + (Z.z - pos.z) * f, this._dort).tief >= Z.tief * 0.8; if (weiter) Z = { x: pos.x + (Z.x - pos.x) * f, z: pos.z + (Z.z - pos.z) * f, d: Z.d + 1.2 };
    const hoch = Math.max(0, pos.y - this.world.ground(Z.x, Z.z)), vy = 4.5 + 0.55 * Z.d, T = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * hoch)) / GRAVITY, v = Z.d / T, dx = (Z.x - pos.x) / Z.d, dz = (Z.z - pos.z) / Z.d;
    vel.x = dx * v; vel.z = dz * v; vel.y = vy; this.heading = Math.atan2(dx, -dz); this._setMode('air'); bus.emit('player:jump');
  }

  /** Auftauchen: steigt bis an die Oberfläche und schwimmt dort weiter. @returns {boolean} false: war gar nicht unter Wasser */
  auftauchen() { if (!this.under) return false; this.steigt = true; this._hinab = null; return true; }

  /** Der Spiegel schließt sich über der Figur. L: Wasser an dieser Stelle, vy: So schnell geht es mindestens hinab */
  _eintauchen(L, vy) {
    const H = this.hoehe; this._ziel = null; this.under = true; this.steigt = this.landing = this.tauchbar = false; this.mode = 'glide'; this._contact = this._kopfueber = 0; this._sperre = 0.9;
    const bremst = clamp(L.tief / (4 * H), 0.12, 0.7); this.vel.x *= bremst; this.vel.z *= bremst;                       // das Wasser fängt den Schwung auf, im Flachen fast ganz: Sonst rutschte man gleich wieder ans Ufer
    this.vel.y = Math.min(this.vel.y, vy); this._hinab = L.spiegel - clamp(L.tief * 0.62, TIEFE.waten * H, TIEFE.waten * H + 3);
    this._setThrust(0); bus.emit('player:dive', true);
  }

  /** An der Oberfläche: Von hier an trägt das Wasser. platsch: Stärke des Aufpralls 0…1, wenn sie von oben kommt */
  _anDieOberflaeche(platsch = 0) {
    const war = this.under; this.under = this.steigt = this.landing = false; this.depth = 0; this._hinab = null; this._kopfueber = 0; this._setMode('swim');
    if (war) { this._ziel = null; this._sperre = 0.45; bus.emit('player:dive', false); } else if (platsch > 0.05) bus.emit('player:platsch', Math.min(1, platsch));
  }

  /** Tiefster Platz der Füße unter Wasser: In flachem Wasser legt sich der Körper hin, die Füße sind dann nur noch ein Rechenpunkt */
  _unten(L) { return Math.min(L.grund + 0.12, L.spiegel - TIEFE.waten * this.hoehe); }

  /** Bietet der große Knopf gerade das Tauchen an? Fünfmal je Sekunde genügt */
  _pruefeTauchen(dt, camBearing) {
    this._blick = camBearing; if ((this._suche -= dt) > 0) return; this._suche = 0.2;
    this.tauchbar = !this.under && !this.erd && !this.sitz && !this._ziel && this.mode !== 'air' && (this.mode !== 'glide' || this.agl < TAUCHFLUG) && !!this.tauchgrund(SPRUNGWEITE, camBearing);
  }

  /** Was heißt der große Knopf hier? @returns {boolean} true: nichts mit Wasser – springen, abheben, landen */
  _knopf(inp) {
    if (!inp.jump) return false;
    if (this._ziel && this.mode !== 'air') { this._ziel = null; return false; }          // unterwegs: doch nicht
    if (this.under) { if (this.steigt) this.steigt = false; else this.auftauchen(); return false; }
    return !(this.tauchbar && this.tauche());
  }

  /**
   * Unterwegs ins Wasser (tauche()): lenkt die Figur zum Ziel. Wer selbst steuert, übernimmt sofort wieder.
   * @returns {{ x, z, vy, d }|null} Richtung (Länge 0…1), Sinken, Entfernung – oder null: Der Mensch führt
   */
  _fuehre(dt, inp, mag, L) {
    const Z = this._ziel; if (!Z) return null; Z.t += dt; const dx = Z.x - this.pos.x, dz = Z.z - this.pos.z, d = Math.hypot(dx, dz);
    if (Z.t > 25 || (Z.t > 0.3 && inp.lift > 0.1) || (Z.t > 0.5 && d > 6 && mag > 0.4)) { this._ziel = null; return null; }
    if (this.mode === 'air') return null; const k = d > 0.3 ? Math.min(1, d / 3) / d : 0, hoch = this.pos.y - L.spiegel;
    return { x: dx * k, z: dz * k, d, vy: d > 5 ? clamp((3 - hoch) * 1.3, -30, 6) : -clamp(5 + hoch * 0.9, 5, 42) };
  }

  /** Wechsel zwischen Luft, Oberfläche und Tiefe – nur der Zustand ändert sich, nie der Ort */
  _wechsel(dt, inp, vor, L, Z) {
    const H = this.hoehe, y = this.pos.y, hinab = inp.lift < -0.12, geht = L.tief >= TIEFE.tauchen * H;
    if (this.under) {
      if (L.tief < (TIEFE.tauchen - 0.04) * H || (y > L.spiegel - TIEFE.oben * H && !this._sperre)) this._anDieOberflaeche();
      return;
    }
    if (!geht || this._sperre || this.mode === 'air') return;
    this._kopfueber = this.mode === 'swim' && vor > 0.3 && this.neigung > 0.72 ? this._kopfueber + dt : 0;         // Wer beim Schwimmen steil nach unten schaut, will hinunter
    if (((Z || hinab) && y < L.spiegel - 0.2 * H) || this._kopfueber > 0.35) this._eintauchen(L, -2.6);
  }

  /** Sinken und Steigen unter Wasser: Leiste, Weg nach oben, erstes Hinabgleiten – und beim Schwimmen der Blick. @returns {number} gewünschtes Tempo nach oben [m/s] */
  _tauchfahrt(inp, vor, L) {
    if (Math.abs(inp.lift) > 0.05) { this._hinab = null; if (inp.lift < 0) this.steigt = false; }
    if (this.steigt) return clamp(2.6 + this.depth * 0.4, 3, 10);
    if (this._hinab !== null) { if (this.pos.y > Math.max(this._hinab, this._unten(L) + 0.05)) return -3; this._hinab = null; }
    const n = angleDelta(RUHEBLICK, this.neigung), blick = Math.abs(vor) > 0.1 && Math.abs(n) > 0.1 ? -Math.sin(n - Math.sign(n) * 0.1) * vor * (inp.run ? 8 : 4.6) : 0;
    return inp.lift * 4.2 + blick;
  }

  // ───────────────────────────────────────────────────────── Ein Bild ──

  /**
   * @param {object} inp { moveX, moveY, lift (-1..1), jump (Flanke), run }
   * @param {number} camBearing Blickrichtung der Kamera – Eingaben sind relativ dazu
   */
  update(dt, inp, camBearing) {
    if (!this.spawned) { if (this.thrust) this._setThrust(0); return; }
    if (!(dt > 0)) return;                 // ein Bild ohne Zeitschritt (z. B. Postkarte) bewegt nichts
    this.takt++; if (!neu.halt) { this._schritt(Math.min(dt, 0.05), inp, camBearing); return; }
    const [n, h] = takte(dt), weiter = n > 1 ? { ...inp, jump: false } : inp; for (let i = 0; i < n; i++) { this._schritt(h, i ? weiter : inp, camBearing); richte(this, h); this.protokoll?.(h, i ? weiter : inp, camBearing); }
  }

  /** Ein Zeitschritt */
  _schritt(dt, inp, camBearing) {
    this._t += dt; this._sperre = Math.max(0, this._sperre - dt); this._haelt = Math.max(0, this._haelt - dt);
    const w = this.world, col = w.collision, pos = this.pos, vel = this.vel, H = this.hoehe;

    let mx = inp.moveX, my = inp.moveY;
    let mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; mag = 1; }
    const sb = Math.sin(camBearing), cb = Math.cos(camBearing);
    let dirX = sb * my + cb * mx, dirZ = -cb * my + sb * mx;

    const L = this._messe(pos.x, pos.z, this._hier);
    this._pruefeTauchen(dt, camBearing);
    const jump = this._knopf(inp), Z = this._fuehre(dt, inp, mag, L);
    if (Z) { dirX = Z.x; dirZ = Z.z; mag = Math.min(1, Math.hypot(dirX, dirZ)); }
    this._wechsel(dt, inp, my, L, Z);
    this.depth = this.under ? Math.max(0, L.spiegel - pos.y) : 0;
    const agl0 = Math.max(0, pos.y - (this.under ? L.grund : L.spiegel));
    const vx0 = vel.x, vy0 = vel.y, vz0 = vel.z;

    // ── gewünschte Geschwindigkeit
    if (this.under) {
      // Unter Wasser ein ruhiger Antrieb: langsam, mit langem Ausgleiten
      const v = (inp.run ? 9.5 : 5.2) * this.tempo; this.boost = false;
      vel.x = damp(vel.x, dirX * v, 1.1, dt);
      vel.z = damp(vel.z, dirZ * v, 1.1, dt);
      vel.y = damp(vel.y, this._tauchfahrt(inp, my, L), 1.8, dt);
    } else if (this.mode === 'glide') {
      // Jetpack: am Boden sanft, in der Höhe schnell; der Stick am Anschlag zündet den Nachbrenner
      this.boost = !!inp.run && mag > 0.5;
      const vmax = clamp(9 * this.tempo + agl0 * 0.12, 9 * this.tempo, 180) * (this.boost ? 1.3 : 1);
      const rate = this.boost ? 2.0 : 2.4;
      vel.x = damp(vel.x, dirX * vmax, rate, dt);
      vel.z = damp(vel.z, dirZ * vmax, rate, dt);
      const climb = clamp(4 * this.tempo + agl0 * 0.25, 4 * this.tempo, this.dive ? 420 : 130);   // dive: Sturz nach dem Wiedereintritt (setzt app.js)
      let vy = inp.lift * climb;
      // Steigflug: Über der freien Flughöhe trägt der Schub immer schneller. Wer die Leiste loslässt, schwebt;
      // wer sie nach unten zieht, kommt ebenso zügig zurück.
      if (agl0 > ORBIT_ALTITUDE) {
        if (inp.lift > 0.1) vy = Math.max(vy, agl0 * CLIMB_RATE * inp.lift);
        else if (inp.lift < -0.1) vy = Math.min(vy, agl0 * 0.45 * inp.lift);
      }
      // Sinken wird zum Boden hin von selbst langsamer: man setzt weich auf, egal wie man die Leiste hält. In Wasser darf man zügiger hinein
      const soft = -((L.tief > 0.3 ? 2.4 : 1.1) + agl0 * 0.85);
      if (Z) vy = Z.vy;
      else if (this.landing) vy = Math.max(-70, soft * 0.85 - agl0 * 0.05);
      else if (vy < soft) vy = soft;
      // Schweben: niemand hängt still in der Luft – ein paar Zentimeter Atmen
      if (!this.landing && !Z && Math.abs(inp.lift) < 0.05 && agl0 > 0.6) vy += 0.07 * Math.sin(this._t * 1.9) + 0.04 * Math.sin(this._t * 3.1 + 1);
      vel.y = damp(vel.y, vy, 4.5, dt);
    } else if (this.mode === 'swim') {
      // An der Oberfläche trägt das Wasser wie eine Feder, und der Körper wippt mit der Dünung
      const v = (inp.run ? SCHWIMMT_SCHNELL : SCHWIMMT) * this.tempo; this.boost = false;
      vel.x = damp(vel.x, dirX * v, 2.1, dt);
      vel.z = damp(vel.z, dirZ * v, 2.1, dt);
      vel.y += ((L.spiegel - TIEFE.liegt * H + 0.035 * Math.sin(this._t * 1.3) + 0.02 * Math.sin(this._t * 2.3 + 1) - pos.y) * 13 - vel.y * 4.4) * dt;
    } else {
      // gemächlich bei wenig Ausschlag, Laufschritt bei vollem; im Wasser umso schwerer, je tiefer man steht
      const pace = this.tempo * (this.lastet ?? 1) * (mag < 0.55 ? (mag / 0.55) * WALK : WALK + ((mag - 0.55) / 0.45) * ((inp.run ? SPRINT : RUN) - WALK)) * (1 - 0.55 * clamp((this.wasser || 0) / (TIEFE.waten * H), 0, 1)) * (this.flink || 1);
      const rate = this.mode === 'walk' ? 9 : 2.2;
      const k = mag > 0.001 ? pace / mag : 0;
      if (!(this.mode === 'air' && this._ziel)) {              // im Sprung ins Wasser trägt der Schwung
        vel.x = damp(vel.x, dirX * k, rate, dt);
        vel.z = damp(vel.z, dirZ * k, rate, dt);
      }
      if (this.mode === 'air') vel.y -= GRAVITY * (this.schwer || 1) * dt;
      this.boost = false;
    }

    // ── horizontal bewegen, an Gebäuden entlanggleiten
    const tmp = this._tmp;
    let N, roof, hub = 0, geschafft = null, gefallen = false; if (neu.halt) { ({ N, roof, hub, weg: geschafft, gefallen } = bewege(this, dt, mag)); tmp.x = pos.x; tmp.z = pos.z; } else {
    tmp.x = pos.x + vel.x * dt; tmp.z = pos.z + vel.z * dt;
    col.resolve(tmp, RADIUS, pos.y, pos.y + HEIGHT);
    N = this._messe(tmp.x, tmp.z, this._dort); roof = col.roofAt(tmp.x, tmp.z, pos.y + 0.55);
    if (roof === -Infinity && !this.erd && (hub = this._kante(dt, N, mag))) { tmp.x = pos.x; tmp.z = pos.z; N = L; }
    }
    // Weg dieses Bildes. Schiebt die Kollision weiter als gewollt (aus einer Wand heraus, die erst jetzt da ist),
    // dann ist das weder Tempo noch gelaufene Strecke – sonst liefe die Figur einen Moment lang auf der Stelle.
    const moved = hub > 0 ? hub : geschafft ?? Math.min(Math.hypot(tmp.x - pos.x, tmp.z - pos.z), Math.hypot(vel.x, vel.z) * dt);
    pos.x = tmp.x; pos.z = tmp.z;
    this.speed = damp(this.speed, moved / dt, 10, dt);
    if (this.mode === 'glide') this.distance.glide += moved; else this.distance.walk += moved;

    // ── vertikal: Boden ist Gelände oder ein Dach, das man erreichen kann. Im Wasser ist es der Grund, soweit man darin steht
    this.overWater = roof === -Infinity && N.tief > 0;
    const traegt = this.overWater && N.tief > TIEFE.waten * H;                       // zu tief zum Stehen
    const terrain = this.under ? N.grund : N.spiegel;
    const floor = Math.max(terrain, roof), steht = this.overWater ? N.grund : floor;
    this.ground = terrain;

    if (this.under) this._vertikalUnten(dt, N);
    else if (this.mode === 'walk') {
      if (jump) { vel.y = this.schwung * (this.erd ? 5.2 : 8.8 * (this.sprung || 1)) * (1 - 0.5 * clamp((this.wasser || 0) / (TIEFE.waten * H), 0, 1)); this._setMode('air'); bus.emit('player:jump'); }
      else if (inp.lift > 0.15 && !this.erd) { vel.y = 2.5 * this.schwung; pos.y += 0.05 * Math.min(1, this.schwung); this._setMode('glide'); }
      else if (this._haelt > 0) { if (!(hub > 0) && !neu.halt) this._setzeAuf(dt, Math.max(pos.y, steht)); vel.y = 0; }
      else if (traegt && pos.y < N.spiegel + 0.05) this._anDieOberflaeche(0.2 + this.speed * 0.06);
      else if (gefallen || pos.y - steht > (neu.halt ? 0.4 * H : 0.7)) this._setMode('air');                    // über eine Kante hinaus, auch über Wasser: erst fallen
      else { if (!neu.halt) this._setzeAuf(dt, steht); vel.y = 0; }                    // Der neue Körper steht schon richtig (gang.js)
      // Schritte (für Klang und Spur): einer je halbem Schrittzyklus
      this._step += moved;
      const sv = this.speed / this.tempo, stride = (sv < 2 ? 0.72 : sv < 4 ? 1.0 : 1.75) * (this.tempo === 1 ? 1 : this.hoehe / 1.72);
      if (this._step > stride) { this._step = 0; bus.emit('player:step', this.speed); }
    } else if (this.mode === 'swim') {
      const y = pos.y + vel.y * dt; pos.y = y < N.grund ? Math.max(y, damp(pos.y, N.grund, 20, dt)) : y;
      if (!this.overWater || N.tief < (TIEFE.waten - 0.08) * H) { vel.y = 0; this._setMode('walk'); }                      // wieder Grund unter den Füßen
      else if (jump || (inp.lift > 0.15 && !this._sperre)) { vel.y = Math.max(vel.y, 4.5); this._setMode('glide'); }
    } else if (this.mode === 'air') {
      if (this._landet) { this._landet = false; if (N.tief < TIEFE.tauchen * H) this._ziel = null; this._setMode('walk'); bus.emit('player:land'); }            // Der Hang kam entgegen
      else {
      const y = pos.y; pos.y += vel.y * dt;
      if ((jump || inp.lift > 0.15) && !this.erd && !this._ziel) { vel.y = Math.max(vel.y, -1.5); this._setMode('glide'); }
      else if (traegt && vel.y <= 0 && pos.y < N.spiegel - 0.25 * H) this._fallInsWasser(N);
      else if (pos.y <= steht && vel.y <= 0) {
        pos.y = Math.min(y, steht); vel.y = 0; if (N.tief < TIEFE.tauchen * H) this._ziel = null;            // von der Seite auf eine Stufe: den Rest hebt das Gehen
        this._setMode('walk');
        bus.emit('player:land');
      }
      }
    } else this._vertikalFlug(dt, inp, jump, N, floor, steht, traegt);

    // Am Grund eigener Welten steht mehr als Boden: Fels, Wracks und Riffe (features/genesis/meer). Dort erfährt man auch, wer taucht
    const meer = w.own?.meer; if (meer) { meer.gast(this); if (this.under) meer.schiebe(pos, clamp(0.3 * H, 0.35, 0.95), H, dt); }

    this.wasser = this.under ? Math.max(N.spiegel - pos.y, 1.3 * H) : this.overWater && this.mode !== 'glide' && pos.y < N.spiegel - 0.02 ? N.spiegel - pos.y : undefined;       // Unter Wasser liegt der Körper immer ganz im Wasser, auch im flachen
    this.agl = Math.max(0, pos.y - floor);

    // ── Schub: Schweben braucht knapp die Hälfte; Steigen, Beschleunigen und Nachbrenner mehr
    if (this.mode === 'glide') {
      const ah = Math.hypot(vel.x - vx0, vel.z - vz0) / dt, av = (vel.y - vy0) / dt;
      const want = clamp(0.4 + vel.y * 0.032 + av * 0.035 + ah * 0.022 + (this.boost ? 0.22 : 0) + Math.min(0.14, this.speed * 0.0016), 0.1, 1);
      this._setThrust(this.under ? 0 : damp(this.thrust, want, 7, dt));
    } else if (this.thrust > 0) this._setThrust(this.thrust < 0.02 ? 0 : damp(this.thrust, 0, this.mode === 'walk' ? 9 : 5, dt));

    // ── Blickrichtung folgt der Bewegung
    const hs = Math.hypot(vel.x, vel.z);
    if (hs > 0.35 * this.tempo) this.heading = dampAngle(this.heading, Math.atan2(vel.x, -vel.z), this.mode === 'glide' ? 4.5 : this.mode === 'swim' ? 5 : 9, dt);
  }

  /**
   * Steile Ufer, Kaimauern, Klippen: Ist es dort, wo es hingeht (N), zu hoch für einen Schritt, bleibt die Figur davor. Wer weiterdrängt, zieht
   * sich hinauf – zu Fuß, schwimmend und unter Wasser; im Flug hebt es einen darüber. Im Fallen gleitet man nur an der Wand hinab.
   * @returns {number} 0: Der Weg ist frei; > 0: so viel ging es gerade hinauf [m]; < 0: aufgehalten
   */
  _kante(dt, N, mag) {
    const { pos, vel, mode } = this, soll = this.under ? this._unten(N) : mode === 'glide' && N.tief > 0 ? -Infinity : N.grund, hub = soll - pos.y - (neu.halt ? (mode === 'walk' ? TRITT : 0.18) * this.hoehe * 0.98 : STUFE); if (hub <= 0) return 0;
    if (mode === 'air' || mag < 0.2) { vel.x = vel.z = 0; return -1; }
    const v = this.under ? 0.6 * KLETTERN : mode === 'glide' ? Math.max(8, 1.2 * Math.hypot(vel.x, vel.z)) : KLETTERN, y = Math.min(hub + 0.02, v * dt); pos.y += y; vel.y = Math.max(0, mode === 'glide' ? vel.y : 0); this._haelt = 0.15; if (mode === 'swim') this._setMode('walk');
    return y;
  }

  /** Zu Fuß folgt die Höhe dem Boden: Stufen und Bordsteine zügig, aber nie in einem Satz */
  _setzeAuf(dt, soll) { const y = this.pos.y, v = Math.max(7, 1.3 * Math.hypot(this.vel.x, this.vel.z)) * dt, n = clamp(damp(y, soll, 30, dt), y - v, y + v); this.pos.y = Math.abs(n - soll) < 0.01 ? soll : n; }

  /** Unter Wasser: Der Grund hält auf, ohne zu stoßen */
  _vertikalUnten(dt, N) {
    const { pos, vel } = this, unten = this._unten(N), y = pos.y + vel.y * dt; if (y >= unten) { pos.y = y; return; }
    if (vel.y < 0) vel.y = 0; pos.y = pos.y < unten ? Math.min(damp(pos.y, unten, 14, dt), neu.halt ? pos.y + 6 * dt : Infinity) : unten;
  }

  /** Aus der Luft in tiefes Wasser: mit Absicht (tauche()) gleich hinab, sonst eintauchen und wieder hochkommen */
  _fallInsWasser(N) {
    const v = -this.vel.y; if (this._ziel) { this.vel.y = clamp(this.vel.y * 0.6, -7, -3); this._eintauchen(N, -3); bus.emit('player:platsch', Math.min(1, 0.3 + v * 0.07)); return; }
    this.vel.y = Math.max(this.vel.y * 0.5, -9); this._anDieOberflaeche(0.25 + v * 0.07);
  }

  /** Im Flug: aufsetzen, wo Land ist; über Wasser schweben – oder hinein, wenn man es will */
  _vertikalFlug(dt, inp, jump, N, floor, steht, traegt) {
    const { pos, vel } = this; pos.y += vel.y * dt;
    if (pos.y - floor > HANDOVER_ALTITUDE) bus.emit('player:ceiling');
    if (jump) this.landing = !this.landing;
    if (inp.lift > 0.1) this.landing = false;
    if (this.overWater) {
      const hinein = this.landing || !!this._ziel || inp.lift < -0.12;
      if (hinein && traegt) { if (pos.y < N.spiegel - TIEFE.oben * this.hoehe) this._anDieOberflaeche(0.3); return; }
      if (!hinein) { this._contact = 0; const ue = 0.9 * Math.min(1, this.schwung); if (pos.y < N.spiegel + ue) vel.y = Math.max(vel.y, (N.spiegel + ue - pos.y) * 4 - 0.2); return; }       // wer nur darüber fliegt, wird sanft getragen
    }
    if (pos.y > steht) { this._contact = 0; return; }
    pos.y = steht; if (vel.y < 0) vel.y = 0;
    // Bodenkontakt: nach kurzem Aufsetzen wird aus Fliegen wieder Gehen
    this._contact += dt;
    if (this.landing || inp.lift < -0.1 || this._contact > 0.3) { this.landing = false; this._setMode('walk'); bus.emit('player:land'); }
  }
}
