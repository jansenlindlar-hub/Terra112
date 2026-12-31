// Kamera: folgt der Figur weich aus der dritten Person. Der Abstand wächst
// mit der Flughöhe – am Boden nah an der Figur, weit oben mit Blick übers Land –,
// aber nur so weit, dass die Figur auch in großer Höhe eine Figur bleibt und kein Punkt wird.
// Im Flug kommt Bewegung ins Bild: Die Kamera legt sich leicht mit in die Kurve, die Figur
// zieht beim Beschleunigen ein Stück voraus, und mit dem Tempo weitet sich der Blickwinkel.
// In engen Räumen darf sie näher heran als sonst (mindest); kommt sie der Figur zu nahe, löst sich diese weich auf.
// Ich-Perspektive: Wer ganz herangezoomt weiter hineinzieht, sieht mit den Augen der Figur
// (sie selbst wird dann nicht gezeichnet); herauszoomen führt zurück.

import * as THREE from '../../vendor/three.min.js';
import { clamp, damp, dampAngle, angleDelta, smoothstep } from '../core/math.js';
import { neu } from '../infinity/schalter.js';
import { blick } from '../infinity/blick.js';

// Kleinster Abstand zur Figur: nah genug für ein Porträt. Weiter hinein geht es in ihre Augen.
const MIN_ZOOM = 1.2;

export class CameraRig {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.bearing = 0;     // Blickrichtung als Kompasskurs (Radiant)
    this.pitch = 0.32;    // positiv = nach unten
    this.zoom = 7.5;      // Grundabstand in Metern
    this.focus = new THREE.Vector3();
    this.distance = 7.5;  // Blickweite: wächst mit der Höhe ohne Grenze – danach richtet die App Schattenbereich und Nahebene
    this.range = 7.5;     // tatsächlicher Abstand der Kamera zur Figur: wächst langsamer und läuft aus
    this.roll = 0;        // Schräglage in Radiant
    this.fovBoost = 0;    // zusätzlicher Blickwinkel in Grad
    this.firstPerson = false;
    this.eye = 0;         // 0 = dritte Person … 1 = Augen der Figur (weicher Übergang)
    this._push = 0;
    this._idle = 99;
    this._look = new THREE.Vector3();
    this._pos = new THREE.Vector3();
    this._lead = new THREE.Vector3();
    this._first = true;
    this._heading = 0;
    this._turn = 0;
    this._fovBase = 0;
    this._fovSet = 0;
    this.close = 0;       // 0 = normaler Abstand … 1 = Porträt
    this.hoehe = 1.75;    // Höhe der Figur: Blickhöhe, Augenhöhe und Abstand wachsen mit ihr (1,75 m: alles wie beim Menschen)
    this._dip = 0; this._dipV = 0; this._mode = 'walk'; this._vy = 0;
    this._stride = 0; this._bob = 0;
    this.mindest = undefined;   // gesetzt (Meter): So nah darf sie der Figur kommen, wenn sonst eine Wand im Weg wäre. undefined: gut drei Meter wie immer
  }

  /** Blick drehen (Pixel-Deltas vom Finger oder der Maus). */
  look(dx, dy) {
    if (dx === 0 && dy === 0) return;
    this.bearing += dx * 0.0052;
    this.pitch = clamp(this.pitch + dy * 0.0042, -0.5, 1.45);
    this._idle = 0;
  }

  /** Zoomen: factor > 1 entfernt, < 1 nähert. */
  dolly(factor) {
    // Am Anschlag weiter hinein: in die Augen der Figur. Hinaus: zurück hinter sie.
    if (this.firstPerson) { if (factor > 1.004) { this._push += Math.log(factor); if (this._push > 0.12) { this.firstPerson = false; this._push = 0; } } return; }
    if (factor < 1 && this.zoom <= MIN_ZOOM + 0.0001) { this._push += -Math.log(factor); if (this._push > 0.3) { this.firstPerson = true; this._push = 0; } }
    else this._push = 0;
    this.zoom = clamp(this.zoom * factor, MIN_ZOOM, 60); this._idle = Math.min(this._idle, 1);
  }

  /** Erschütterung (0 … 1), klingt von selbst ab. */
  shake(amount) { this._shake = Math.max(this._shake || 0, amount); }

  snap(player) { this._first = true; this._clear = undefined; if (this._bl) this._bl.frei = undefined; this.bearing = player.heading; this._heading = player.heading; this._turn = 0; this.roll = 0; this._lead.set(0, 0, 0); }

  /**
   * Geführte Kamera (Touren): Ort und Blick kommen von außen. Hier werden nur die Werte nachgeführt, nach denen sich Schatten,
   * Nahebene und Ton richten – und der weiche Übergang vom bisherigen Bild.
   * @param {{x,y,z,yaw,pitch,roll,fov?}} p  @param {number} mix 0 = noch das alte Bild … 1 = ganz geführt  @param {number} reach Blickweite (m)
   */
  film(dt, p, mix = 1, reach = 40) {
    const cam = this.camera;
    if (!this._film || mix <= 0) { this._film = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov }; this._filmQ = new THREE.Quaternion(); this._filmE = new THREE.Euler(0, 0, 0, 'YXZ'); }
    const e = mix >= 1 ? 1 : mix * mix * (3 - 2 * mix);
    this._filmQ.setFromEuler(this._filmE.set(-p.pitch, -p.yaw, p.roll || 0, 'YXZ'));
    cam.position.set(p.x, p.y, p.z);
    if (e < 1) { cam.position.lerp(this._film.p, 1 - e); cam.quaternion.copy(this._film.q).slerp(this._filmQ, e); } else cam.quaternion.copy(this._filmQ);
    if (p.linse) { cam.fov = p.linse; cam.updateProjectionMatrix(); this._fovSet = null; this.bearing = p.yaw; this.pitch = p.pitch; this.roll = p.roll || 0; this.distance = reach; this.range = 0; this.eye = 1; this._first = true; return; }   // im Film: feste Brennweite, kein Zoom beim Schnitt
    if (cam.fov !== this._fovSet) this._fovBase = cam.fov;
    this.fovBoost = damp(this.fovBoost, p.fov || 0, 0.6, dt);
    this._fovSet = cam.fov = this._fovBase + this.fovBoost;
    cam.updateProjectionMatrix();
    this.bearing = p.yaw; this.pitch = p.pitch; this.roll = p.roll || 0; this.distance = reach; this.range = 0; this.eye = 1;
    this._first = true;                      // nach der Tour setzt die normale Kamera frisch auf
  }
  endFilm() { if (this._film?.fov) { this.camera.fov = this._film.fov; this.camera.updateProjectionMatrix(); } this._film = null; this.eye = 0; }

  update(dt, player) {
    if (neu.kamera && this.world.collision.abstand && !player.erd && this.mindest === undefined) { blick(this, dt, player); return; } this.nahebene = undefined;      // die neue Kamera (infinity/blick.js) gilt überall, wo die Welt Abstände kennt
    const w = this.world;
    this._idle += dt;

    // Ohne Eingriff dreht sich die Kamera sanft hinter die Bewegungsrichtung –
    // so lässt sich TERRA mit einem Daumen spielen.
    if (this._idle > 1.4 && player.speed > 1.2) {
      const diff = angleDelta(this.bearing, player.heading);
      const strength = Math.max(0, Math.cos(diff / 1.25));
      this.bearing = dampAngle(this.bearing, player.heading, 1.1 * strength, dt);
    }

    const gr = this.hoehe / 1.75, weit = gr === 1 ? 1 : gr ** 0.92;       // eine große Gestalt braucht mehr Abstand, aber nicht ganz im selben Maß
    const flying = player.mode === 'glide' || player.mode === 'swim';
    const lift = flying ? Math.min(player.agl, 3400) : Math.min(player.agl, 30);
    const target = this.zoom * weit * (1 + lift / 42);
    this.distance = this._first ? target : damp(this.distance, target, 2.6, dt);
    // Die Kamera selbst geht weniger weit zurück: Das Land sieht aus 800 m Höhe von 55 m hinter der Figur
    // genauso aus wie von 150 m – nur ist die Figur dann noch zu sehen (ganz herangezoomt: 19 m).
    // Bis zu den Dächern gilt praktisch der alte Abstand.
    const reach = this.zoom * weit * (1 + (lift / 42) / (1 + lift / 400));
    this.range = this._first ? reach : damp(this.range, reach, 2.6, dt);
    const dist = this.range;

    // Nachziehen: Im Flug eilt die Figur der Kamera beim Beschleunigen ein Stück voraus
    // und fällt beim Bremsen zurück. Der Versatz ist klein gegen den Kameraabstand.
    const vel = player.vel;
    const leadMax = flying ? Math.min(dist * 0.16, 3 + dist * 0.05) : 0;
    const sp = Math.hypot(vel.x, vel.z);
    const k = sp > 0.01 ? (leadMax * (1 - Math.exp(-sp / 28))) / sp : 0;
    if (this._first) this._lead.set(0, 0, 0);
    else {
      this._lead.x = damp(this._lead.x, -vel.x * k, 1.6, dt);
      this._lead.z = damp(this._lead.z, -vel.z * k, 1.6, dt);
      this._lead.y = damp(this._lead.y, flying ? clamp(-vel.y * 0.05, -leadMax * 0.5, leadMax * 0.5) : 0, 1.6, dt);
    }

    // Nähe: 0 ab gut drei Metern, 1 ganz herangezoomt. Aus der Nähe wandert der Blick zum Gesicht,
    // und der Blickwinkel wird enger (Porträtbrennweite) – die Figur füllt das Bild, ohne zu verzerren.
    const close = clamp((3.2 * weit - dist) / ((3.2 - MIN_ZOOM) * weit), 0, 1);
    this.close = this._first ? close : damp(this.close || 0, close, 5, dt);
    const fy = player.pos.y + 1.45 * gr + Math.min(4, dist * 0.03) + this.close * (gr === 1 ? 0.13 : -0.36 * gr);       // Wesen haben das Gesicht tiefer als Menschen
    if (this._first) this.focus.set(player.pos.x, fy, player.pos.z);
    else {
      // Je schneller, desto straffer folgt der Blick – sonst hinge er bei 100 m/s sechs Meter zurück,
      // und das Vorauseilen käme vom Zufall statt vom Versatz oben.
      const follow = 16 + sp * 0.45;
      this.focus.x = damp(this.focus.x, player.pos.x + this._lead.x, follow, dt);
      this.focus.y = damp(this.focus.y, fy + this._lead.y, 12, dt);
      this.focus.z = damp(this.focus.z, player.pos.z + this._lead.z, follow, dt);
    }

    const cp = Math.cos(this.pitch), sp2 = Math.sin(this.pitch);
    const look = this._look.set(Math.sin(this.bearing) * cp, -sp2, -Math.cos(this.bearing) * cp);

    // Sichtlinie prüfen: Steht ein Gebäude zwischen Kamera und Figur, rückt die Kamera
    // heran – aber nie näher als gut drei Meter. Wände sind von innen durchsichtig
    // (nur Vorderseiten werden gezeichnet), deshalb bleibt der Blick auch in engen Gassen frei.
    // Unter der Erde stimmt das nicht: Dort gilt mindest, und die Linie wird doppelt so fein geprüft.
    const floor = (x, z) => { const b = player.under ? w.bed(x, z) : NaN; return Number.isNaN(b) ? w.ground(x, z) : b; };
    const nah = Number.isFinite(this.mindest) ? Math.max(0.15, this.mindest) : 0, zu = (t) => { const x = this.focus.x - look.x * t, y = this.focus.y - look.y * t, z = this.focus.z - look.z * t; return w.collision.insideBuilding(x, z, y) || y < floor(x, z) + (nah ? 0.25 : 0.4); };
    let want = dist;
    if (want < 140) {
      const steps = nah ? 16 : 8;
      for (let i = 1; i <= steps; i++) {
        if (!zu((i / steps) * dist)) continue;
        if (!nah) { want = Math.max(Math.min(3.4 * weit, dist), ((i - 1) / steps) * dist); break; }
        let a = ((i - 1) / steps) * dist, b = (i / steps) * dist; for (let k = 0; k < 3; k++) { const m = (a + b) / 2; if (zu(m)) b = m; else a = m; }      // die Wand genauer treffen, sonst springt das Bild in Stufen
        want = Math.max(Math.min(nah, dist), a - 0.12); break;
      }
    }
    // Heran schnell, zurück gemächlich – sonst pumpt das Bild beim Gehen an Fassaden entlang.
    this._clear = this._clear === undefined ? want : want < this._clear ? damp(this._clear, want, 14, dt) : damp(this._clear, want, 2.2, dt);
    const d = Math.min(this._clear, dist);
    const pos = this._pos.copy(this.focus).addScaledVector(look, -d);
    const g = floor(pos.x, pos.z);
    const luft = nah ? Math.min(0.9, 0.35 + d * 0.2) : 0.9; if (pos.y < g + luft) pos.y = g + luft;

    // Aufsetzen: Die Kamera federt kurz nach, je härter die Landung, desto tiefer.
    if (!this._first && this._mode !== 'walk' && player.mode === 'walk') this._dipV -= Math.min(2.6, Math.abs(this._vy || 0) * 0.22);
    this._mode = player.mode; this._vy = player.vel.y;
    this._dipV += (-this._dip * 90 - this._dipV * 11) * dt;
    this._dip = this._first ? 0 : clamp(this._dip + this._dipV * dt, -0.45, 0.2);
    // Schritte: Im Gehen wippt der Blick leicht mit – aus den Augen der Figur deutlicher als von hinten.
    const walking = player.mode === 'walk' && player.speed > 0.4;
    this._stride += dt * Math.min(player.speed, 6) * 4.2;
    this._bob = damp(this._bob, walking ? 1 : 0, 6, dt);
    const bob = Math.sin(this._stride) * this._bob * (0.012 + 0.026 * this.eye) * Math.min(1, player.speed / 1.4);
    pos.y += this._dip + bob;
    // Ich-Perspektive: Augenhöhe der Figur, ein Stück vor dem Gesicht; im Flug neigt sich der Blick mit
    this.eye = this._first ? (this.firstPerson ? 1 : 0) : damp(this.eye, this.firstPerson ? 1 : 0, 7, dt);
    player.firstPerson = this.eye > 0.55;                  // das AvatarSystem blendet die eigene Figur dann aus
    player.nah = nah ? smoothstep(0.42, 0.92, Math.hypot(pos.x - player.pos.x, pos.y - fy, pos.z - player.pos.z)) : 1;      // unter 0,9 m löst sie sich auf
    if (this.eye > 0.001) {
      const e = this.eye, eyeY = player.pos.y + 1.63 * gr;
      const ex = player.pos.x + look.x * 0.16, ez = player.pos.z + look.z * 0.16;
      pos.set(pos.x + (ex - pos.x) * e, pos.y + (eyeY - pos.y) * e, pos.z + (ez - pos.z) * e);
      this.camera.position.copy(pos);
      this._eyeLook = this._eyeLook || new THREE.Vector3();
      this.camera.lookAt(this._eyeLook.copy(pos).addScaledVector(look, 10).lerp(this.focus, 1 - e));
    } else {
      this.camera.position.copy(pos);
      this.camera.lookAt(this.focus);
    }

    // Schräglage: in der Kurve neigt sich der Horizont ein wenig mit (höchstens ~7°)
    const rate = dt > 0 && !this._first ? angleDelta(this._heading, player.heading) / dt : 0;
    this._heading = player.heading;
    this._turn = damp(this._turn, clamp(rate, -2.5, 2.5), 4, dt);
    const bank = flying ? clamp(-this._turn * (0.05 + Math.min(0.07, player.speed * 0.0016)), -0.12, 0.12) : 0;
    this.roll = this._first ? 0 : damp(this.roll, bank, 2.5, dt);
    if (Math.abs(this.roll) > 1e-4) this.camera.rotateZ(this.roll);

    // Blickwinkel: weitet sich mit dem Tempo (bis +9°), der Nachbrenner legt etwas drauf.
    // Die Engine setzt den Grundwert bei jeder Größenänderung neu – das wird hier erkannt.
    if (this.camera.fov !== this._fovSet) this._fovBase = this.camera.fov;
    const boost = (flying ? 9 * (1 - Math.exp(-player.speed / 60)) + (player.boost ? 2.5 : 0) : Math.min(2.5, Math.max(0, player.speed - 2.5) * 0.7)) - this.close * (1 - this.eye) * 15;
    this.fovBoost = this._first ? boost : damp(this.fovBoost, boost, 2.2, dt);
    if (this._shake > 0.002) {
      const a = this._shake;
      this.camera.position.x += (Math.random() - 0.5) * a * 0.1; this.camera.position.y += (Math.random() - 0.5) * a * 0.1;
      this.camera.rotateZ((Math.random() - 0.5) * a * 0.012);
      this._shake = damp(a, 0, 4, dt);
    }
    this._fovSet = this.camera.fov = this._fovBase + this.fovBoost;
    this.camera.updateProjectionMatrix();
    this._first = false;
  }
}
