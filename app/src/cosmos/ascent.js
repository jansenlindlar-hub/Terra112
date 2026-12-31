// Zwischen Erde und All: der Aufstieg in die Umlaufbahn und das Abtauchen zu einem Ort.
// Beides sind geführte Abläufe des Flugs (flight.script): Für ein paar Sekunden steuert TERRA,
// danach gehört der Flug wieder einem selbst.
//
// Ehrlich dazu: Der Aufstieg ist gerafft. Ein echter Flug in die Umlaufbahn dauert gut acht Minuten;
// hier sind es neun Sekunden. Höhe (bis 420 km, wo die Raumstation fliegt) und Bahngeschwindigkeit
// (7,66 km/s) am Ende sind die echten Werte.

import * as THREE from '../../vendor/three.min.js';
import { R_EARTH } from './bodies.js';
import { dirFromLatLon } from '../render/globe.js';

const ORBIT_ALT = 4.2e5, ORBIT_SPEED = 7660, START_ALT = 2.4e4, KARMAN = 1.0e5;
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const RAD = Math.PI / 180;

/** Ort [m, Ekliptik] zu einer Richtung im erdfesten System und einer Höhe. */
function place(cosmos, v, alt, out) {
  const q = cosmos.meshes.earth.quaternion, e = cosmos.pos.earth, w = tmpA.copy(v).applyQuaternion(q).multiplyScalar(R_EARTH + alt);
  out[0] = e[0] + w.x; out[1] = e[1] - w.z; out[2] = e[2] + w.y;
  return out;
}
/** Richtung vom erdfesten System in Ekliptik-Achsen. */
function toEcl(cosmos, v, out) { const w = tmpA.copy(v).applyQuaternion(cosmos.meshes.earth.quaternion); out[0] = w.x; out[1] = -w.z; out[2] = w.y; return out; }
const tmpA = new THREE.Vector3();

/**
 * Aufstieg über einem Ort: aus dem Dunst steil nach oben, dann in die Bahn einschwenken.
 * @param {object} o { lat, lon, heading (Kompasskurs, rad), seconds?, onSuit?(), onOrbit?(), from? }
 *   from: nahtlose Übernahme aus der Welt – { alt (m), pitch (Blick über dem Horizont, rad), camDist (m), rate (1/s) }.
 *   Dann beginnt der Ablauf genau dort, wo die Welt aufhört: gleiche Höhe, gleicher Blick, gleiche Steigrate.
 */
export function startAscent(cosmos, { lat, lon, heading = 0, seconds = 9, onSuit, onOrbit, from = null }) {
  const alt0 = from ? from.alt : START_ALT, pitch0 = from ? from.pitch : 0.62, dist0 = from ? from.camDist : 9;
  if (from) seconds = from.seconds || 11;
  // Weg im Logarithmus der Höhe: nahtlos mit der Steigrate der Welt beginnen, sanft in der Bahn auslaufen (Hermite)
  const m0 = from ? Math.min(2.6, (from.rate * seconds) / Math.log(ORBIT_ALT / alt0)) : 0;
  const path = (k) => (from ? (k * k * k - 2 * k * k + k) * m0 + (3 * k * k - 2 * k * k * k) : ease(k));
  const fl = cosmos.flight;
  cosmos.timeScale = 1;
  cosmos._ephemeris();
  if (cosmos.mode !== 'flight') { cosmos.mode = 'flight'; cosmos._camValid = false; }
  // erdfest: Ort, Nord, Ost und die Flugrichtung am Boden
  const n0 = dirFromLatLon(lat, lon), la = lat * RAD, lo = lon * RAD;
  const north = new THREE.Vector3(-Math.sin(la) * Math.sin(lo), Math.cos(la), -Math.sin(la) * Math.cos(lo)), east = new THREE.Vector3(Math.cos(lo), 0, -Math.sin(lo));
  const t0 = north.multiplyScalar(Math.cos(heading)).addScaledVector(east, Math.sin(heading)).normalize();
  const radial = new THREE.Vector3(), fwd = new THREE.Vector3(), look = new THREE.Vector3(), p = [0, 0, 0];
  let t = 0, suited = false;
  const pose = (dt) => {
    const k = Math.min(1, t / seconds), e = ease(k);
    const alt = alt0 * Math.pow(ORBIT_ALT / alt0, path(k)), th = 0.2 * k * k;
    radial.copy(n0).multiplyScalar(Math.cos(th)).addScaledVector(t0, Math.sin(th));
    fwd.copy(t0).multiplyScalar(Math.cos(th)).addScaledVector(n0, -Math.sin(th));
    // erst steil nach oben schauen (der Boden liegt im Dunst), dann den Horizont ins Bild holen
    const pitch = pitch0 + (-0.12 - pitch0) * ease(k * 1.15);
    fl.camDist = cosmos.hideAvatar ? dist0 : 9 + (dist0 - 9) * (1 - ease(k * 2.2));
    look.copy(fwd).multiplyScalar(Math.cos(pitch)).addScaledVector(radial, Math.sin(pitch));
    fl.anchor = 'earth'; fl.setPos(place(cosmos, radial, alt, p));
    toEcl(cosmos, look, fl.dir); toEcl(cosmos, radial, fl.up);
    // Anzeige: die echte Bahngeschwindigkeit baut sich auf (der Ablauf selbst ist gerafft)
    const v = ORBIT_SPEED * e; toEcl(cosmos, fwd, fl.vel); fl.vel[0] *= v; fl.vel[1] *= v; fl.vel[2] *= v;
    fl.speed = v; fl.thrust = 1 - ease((k - 0.8) / 0.2) * 0.8;
    // aus dem Dunst heraus: die Blende gibt den Blick in den ersten Sekunden frei
    cosmos.fade = Math.max(from ? 0 : cosmos.fade - dt / 1.8, suited && tSuit < 0.5 ? 0.3 * (1 - tSuit / 0.5) : 0);
    if (!suited && alt >= KARMAN) { suited = true; tSuit = 0; onSuit?.(); }
    if (suited) tSuit += dt;
  };
  let tSuit = 0;
  fl.auto = null; fl.target = 'earth'; fl.locked = true; fl.camDist = dist0;
  cosmos.fade = from ? 0 : 1;
  cosmos._needAvatar('earth');
  pose(0);
  fl.survey(0);
  fl.script = (dt) => {
    t += dt; pose(dt);
    if (t < seconds) return false;
    cosmos.fade = 0; fl.locked = false; fl.thrust = 0;
    fl.speedLog = 4.2;
    onOrbit?.(ORBIT_ALT);
    return true;
  };
}

/**
 * Abtauchen: über den Ort schwenken und sinken. Das Versprechen löst sich, wenn der Dunst erreicht ist.
 * @param {object} o { lat, lon, seconds?, onVeil?() } – onVeil: Zeitpunkt, den Schleier zu schließen
 */
export function startDescent(cosmos, { lat, lon, seconds = 3.6, onVeil }) {
  return new Promise((resolve) => {
    const fl = cosmos.flight;
    cosmos.timeScale = 1;
    const from = cosmos.earthPointBelow(fl.pos([0, 0, 0]));
    const a = dirFromLatLon(from.lat, from.lon), b = dirFromLatLon(lat, lon), v = new THREE.Vector3(), g = [0, 0, 0], p = [0, 0, 0];
    const ang = a.angleTo(b), axis = new THREE.Vector3().crossVectors(a, b);
    if (axis.lengthSq() < 1e-10) axis.set(0, 1, 0); axis.normalize();
    const h0 = Math.max(from.alt, 3e4), h1 = 2.6e4;
    let t = 0, veiled = false;
    fl.auto = null; fl.locked = true; fl.vel = [0, 0, 0];
    fl.script = (dt) => {
      t += dt;
      const k = Math.min(1, t / seconds), e = ease(k);
      v.copy(a).applyAxisAngle(axis, ang * e);
      fl.anchor = 'earth'; fl.setPos(place(cosmos, v, h0 * Math.pow(h1 / h0, e), p));
      // den Ort ins Bild nehmen – ein Stück darüber hinaus zielen, dann liegt er unter dem Raumfahrer
      fl._aim(place(cosmos, b, -R_EARTH * 0.02, g), 2.4, dt);
      fl.thrust = 0.6; fl.speed = (h0 - h1) / seconds * (1 - Math.abs(2 * k - 1));
      if (!veiled && k > 0.62) { veiled = true; onVeil?.(); }
      if (k > 0.72) cosmos.fade = Math.min(1, cosmos.fade + dt / 0.8);
      if (k < 1) return false;
      fl.locked = false; fl.thrust = 0;
      resolve();
      return true;
    };
  });
}

/**
 * Wiedereintritt: über den Ort schwenken, bis zur Übergabehöhe sinken und dort die Haltung halten, bis die Welt
 * übernimmt (app.js blendet dann beide Bilder ineinander). Zwischen rund 130 und 65 km glüht die Luft.
 * @param {object} o { lat, lon, heading (Blick am Ende, Kompasskurs rad), toAlt (m), pitch (rad, negativ = nach unten), camDist (m), seconds? }
 * @returns {{ arrived: Promise<void>, state: { alt, glow }, release(): void }}
 */
export function startReentry(cosmos, { lat, lon, heading = 0, toAlt = 6e4, pitch = -0.5, camDist = 70, seconds = 7.5 }) {
  const fl = cosmos.flight;
  cosmos.timeScale = 1;
  const from = cosmos.earthPointBelow(fl.pos([0, 0, 0]));
  const a = dirFromLatLon(from.lat, from.lon), b = dirFromLatLon(lat, lon), v = new THREE.Vector3(), p = [0, 0, 0];
  const ang = a.angleTo(b), axis = new THREE.Vector3().crossVectors(a, b);
  if (axis.lengthSq() < 1e-10) axis.set(0, 1, 0); axis.normalize();
  // Haltung bei der Übergabe, erdfest: über dem Ort, Blick in Kursrichtung und nach unten geneigt
  const la = lat * RAD, lo = lon * RAD;
  const north = new THREE.Vector3(-Math.sin(la) * Math.sin(lo), Math.cos(la), -Math.sin(la) * Math.cos(lo)), east = new THREE.Vector3(Math.cos(lo), 0, -Math.sin(lo));
  const fwd = north.multiplyScalar(Math.cos(heading)).addScaledVector(east, Math.sin(heading)).normalize();
  const look = fwd.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(b, Math.sin(pitch)).normalize();
  const h0 = Math.max(from.alt, toAlt * 1.25), dist0 = fl.camDist, want = [0, 0, 0];
  const state = { alt: h0, glow: 0, arrived: false, released: false };
  let t = 0, done;
  const arrived = new Promise((resolve) => { done = resolve; });
  const turn = (cur, target, rate) => {
    let l = 0;
    for (let i = 0; i < 3; i++) { cur[i] += (target[i] - cur[i]) * rate; l += cur[i] * cur[i]; }
    l = Math.sqrt(l) || 1; cur[0] /= l; cur[1] /= l; cur[2] /= l;
  };
  fl.auto = null; fl.locked = true; fl.vel = [0, 0, 0];
  fl.script = (dt) => {
    t += dt;
    const k = Math.min(1, t / seconds), e = ease(k);
    v.copy(a).applyAxisAngle(axis, ang * e);
    const alt = h0 * Math.pow(toAlt / h0, e);
    fl.anchor = 'earth'; fl.setPos(place(cosmos, v, alt, p));
    // Blick und Oben gleiten in die Haltung der Übergabe – am Ende liegt sie fest
    const rate = Math.min(1, dt * (1.2 + 5 * ease((k - 0.25) / 0.75)));
    turn(fl.dir, toEcl(cosmos, look, want), k >= 1 ? 1 : rate);
    turn(fl.up, toEcl(cosmos, v, want), k >= 1 ? 1 : rate);
    fl.camDist = dist0 + (camDist - dist0) * e;
    fl.thrust = 0.55; fl.speed = k < 1 ? ((h0 - toAlt) / seconds) * (1 - Math.abs(2 * k - 1)) * 1.6 : 0;
    // Die Luft bremst: Sie glüht vor einem auf, am stärksten zwischen 95 und 72 km, und ist vor der Übergabe wieder klar.
    const up = Math.min(1, Math.max(0, (1.4e5 - alt) / 4.5e4)), down = Math.min(1, Math.max(0, (alt - 6.2e4) / 1.0e4));
    state.glow = up * down; state.alt = alt;
    cosmos.fade = state.glow * (0.3 + 0.08 * Math.sin(t * 31) * Math.sin(t * 13.7));
    if (k >= 1 && !state.arrived) { state.arrived = true; done(); }
    if (!state.released) return false;         // die Haltung halten, bis die Welt übernommen hat
    fl.locked = false; fl.thrust = 0; cosmos.fade = 0;
    return true;
  };
  return { arrived, state, release() { state.released = true; } };
}
