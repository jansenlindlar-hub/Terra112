// Was Ringflug und Tauchen gemeinsam haben: Die Krake schwimmt frei durch Luft oder Wasser, gelenkt mit einem Finger (eingabe.js, Griff), gerechnet in
// flug.js. Solange gespielt wird, führt das Spiel Figur und Kamera (es setzt sich an die Stelle von app.guide). Danach ist alles wie vorher.

import * as THREE from '../../../../vendor/three.min.js';
import { getLanguage } from '../../../ui/i18n.js';
import { klemm, winkel } from './bahn.js';
import { Griff } from './eingabe.js';
import { Flieger } from './flug.js';

export const setz = (v, x, y, z) => { v.x = x; v.y = y; v.z = z; };
/** Wo es unheimlich ist, steht Nebel und die Farben sind fahl. Solange gespielt wird, lichtet er sich, sonst sieht man nichts; danach zieht er von selbst wieder zu */
export function klareLuft(place) { const S = place.himmel; if (!S) return; S.nebel = Math.min(S.nebel, 0.05); S.fahl = Math.min(S.fahl, 0.12); S.haze = Math.min(S.haze, 3); S.decke = Math.min(S.decke, 0.55); }

export class Flugspiel {
  /** @param {object} o { app, spiel, place, rahmen, merk, klang, name, ort, fertig(E), ergebnis(E, neu) }  @param {object} flug Werte für Flieger */
  constructor(o, flug = {}) {
    Object.assign(this, o); this.t = 0; this.pt = 0; this.phase = 'bau'; this.lang = getLanguage(); this.F = new Flieger(flug); this.krake = this.app.avatars.krake; const p = this.app.player; this.her = { x: p.pos.x, y: p.pos.y, z: p.pos.z, h: p.heading }; this.cam = { yaw: 0, nick: 0.1, d: 5.6, fov: 0, wackel: 0, x: 0, y: 0, z: 0 }; this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this._ziel = new THREE.Vector3(); this._m = new THREE.Matrix4(); this._auf = new THREE.Vector3(0, 1, 0); this._q = new THREE.Quaternion(); this.unterWasser = false;
    this.regie = { active: true, spiel: true, tick() {}, drive: () => true, shoot: (dt) => this._kamera(dt), shifted() {}, arrived() {}, loadAt: null, climbRate: 1, ascentSeconds: 0, reentrySeconds: 0 };
  }
  /** Figur und Kamera übernehmen */
  uebernimm() { const { app } = this; this.guideAlt = app.guide; app.guide = this.regie; app.input.setMode('none'); app.player.offen = true; this.griff = new Griff({ tipp: () => this.tipp(), pause: () => this.pause() }); document.body.append(this.griff.el); this.griff.schalte(true); }
  tipp() {}
  pause() { if (this.halt || !this.haltbar) return; this.halt = true; this.griff.schalte(false); this.klang.schicht(0, 0, 0.8); this.rahmen.pause(() => { this.rahmen.zu(); this.halt = false; this.griff.schalte(true); this.klang.schicht(this.dicht || 1, 0, 1); }, () => { this.rahmen.zu(); this.weg(); }); }
  get haltbar() { return ['auf', 'spiel'].includes(this.phase); }
  boden(x, z) { return this.place.h(x, z); }
  get meer() { return this.place.snap.land.sea || 0; }

  /** Stellt die Figur dorthin, wo der Flieger ist */
  _figur() { const p = this.app.player, F = this.F, g = this.boden(F.x, F.z), h = this.krake?.height || 1.8, y = F.y - h * 0.45; setz(p.pos, F.x, y, F.z); setz(p.vel, F.vx, F.vy, F.vz); p.speed = Math.hypot(F.vx, F.vz); p.heading = F.psi; p.mode = 'glide'; const w = this.unterWasser && F.y < this.meer - 0.1; p.under = w; p.depth = w ? Math.max(0, this.meer - y) : 0; p.ground = g; p.agl = Math.max(0, y - g); p.thrust = klemm(F.v / F.v0, 0, 1); p.nah = 1; p.firstPerson = false; p.landing = false; p.overWater = g < this.meer; }

  _kamera(dt) {
    const cam = this.app.engine.camera, rig = this.app.rig, C = this.cam, F = this.F; dt = this.halt ? 0 : Math.min(dt, 0.05); const s = this._blick(dt); C.yaw = winkel(C.yaw + winkel(s.yaw - C.yaw) * (1 - Math.exp(-dt * s.folge))); C.nick += (s.nick - C.nick) * (1 - Math.exp(-dt * 3.6)); C.d += (s.d - C.d) * (1 - Math.exp(-dt * 3)); const c = Math.cos(C.nick), dx = Math.sin(C.yaw) * c, dy = Math.sin(C.nick), dz = -Math.cos(C.yaw) * c; const sn = Math.sin(C.nick) * s.hoch, ux = -Math.sin(C.yaw) * sn, uy = c * s.hoch, uz = Math.cos(C.yaw) * sn;       // quer zur Flugrichtung nach oben, damit die Krake auch im Sturzflug nicht vor dem steht, wohin sie will
    let x = F.x - dx * C.d + ux, y = F.y - dy * C.d + uy, z = F.z - dz * C.d + uz; y = Math.max(y, this.boden(x, z) + 0.7); if (this.unterWasser && F.y < this.meer - 0.9) y = Math.min(y, this.meer - 0.3); C.wackel *= Math.exp(-dt * 6); if (C.wackel > 0.01) { x += (Math.random() - 0.5) * C.wackel * 0.3; y += (Math.random() - 0.5) * C.wackel * 0.3; }
    cam.position.set(x, y, z); this._ziel.set(F.x + dx * 14 + ux * 0.35, F.y + dy * 14 + uy * 0.35, F.z + dz * 14 + uz * 0.35); this._m.lookAt(cam.position, this._ziel, this._auf); cam.quaternion.setFromRotationMatrix(this._m); this._e.setFromQuaternion(cam.quaternion, 'YXZ'); const roll = klemm(-F.lx * 0.085, -0.1, 0.1) * s.roll; this._e.z = roll; cam.quaternion.setFromEuler(this._e); if (cam.fov !== rig._fovSet) rig._fovBase = cam.fov; C.fov += (s.fov - C.fov) * (1 - Math.exp(-dt * 4)); rig.fovBoost = C.fov; cam.fov = rig._fovSet = rig._fovBase + C.fov; cam.updateProjectionMatrix(); rig.bearing = -this._e.y; rig.pitch = -this._e.x; rig.roll = roll; rig.distance = 9; rig.range = 9; rig._first = true; C.x = x; C.y = y; C.z = z;
  }
  /** Wohin die Kamera will: { yaw, nick, d, hoch, fov, folge, roll } */
  _blick() { const F = this.F, k = klemm(F.v / 26, 0, 1); return { yaw: F.psi, nick: F.nick * 0.72 - 0.05, d: 6.3 + 2 * k, hoch: 2.35, fov: -2 + 9 * k + (F.schub > 0 ? 6 : 0), folge: 4.6, roll: 1 }; }

  weg() { if (this.gehtWeg) return; this.gehtWeg = true; this.griff?.schalte(false); this.rahmen.wechsel(() => this.raeume()).catch((e) => console.error('[terra] Spiel', e)); }
  raeume() {
    if (this.tot) return; this.tot = true; const { app } = this, p = app.player, h = this.her; if (app.guide === this.regie) app.guide = this.guideAlt || null; p.offen = false; p.under = false; p.depth = 0; setz(p.pos, h.x, Math.max(h.y, this.place.h(h.x, h.z)), h.z); setz(p.vel, 0, 0, 0); p.heading = h.h; p.mode = 'walk'; p.speed = 0; p.agl = 0; p.thrust = 0; this.krake?.gefuehl?.('ruhig', 0); this.griff?.weg(); this.rahmen.anzeigeZu(); this.klang.ende(); this.bildWeg?.(); app.rig.snap(p); app.rig.fovBoost = 0; if (app.state === 'world') app.input.setMode('world'); this.fertig?.(this.E || null);
  }
}
