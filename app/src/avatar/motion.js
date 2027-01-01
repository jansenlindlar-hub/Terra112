// Bewegung der Figuren.
//
// Zwei Quellen, die übereinander liegen:
//   1. Aufgenommene Clips aus der Bibliothek (Rocketbox, MIT): Stehen, Schlendern, Gehen, Laufen,
//      Sprinten. Sie werden nach Tempo überblendet; die Phase läuft mit dem zurückgelegten Weg,
//      deshalb rutschen die Füße nicht.
//   2. Erzeugte Haltungen am Skelett für alles, wofür es keine Aufnahmen gibt: Abheben, Schweben,
//      Vorwärtsflug, Sinken, Landen, Fallen, Schwerelosigkeit – dazu Atmen, Kopf in die Kurve,
//      nachhängende Beine. Sie sind als Drehungen in Körperachsen gegen eine Ruhestellung
//      (Stand, Arme hängen) notiert und gelten so für jede Figur mit Biped-Skelett.
//
// Körperachsen wie in der Schnittstelle von createAvatar: +X links, +Y oben, +Z vorn.
// Drehsinn: +X neigt nach vorn (Bein/Arm nach hinten), +Y dreht nach links, +Z kippt nach rechts
// (linker Arm abgespreizt).

import * as THREE from '../../vendor/three.min.js';
import { loadBytes } from '../library/library.js';
import { clamp, damp, smoothstep } from '../core/math.js';

/** Kurznamen der bewegten Gelenke ↔ Knochen des Biped-Skeletts. */
export const JOINT_BONES = {
  root: 'Bip01', pelvis: 'Bip01_Pelvis', spine: 'Bip01_Spine', chest: 'Bip01_Spine1', upper: 'Bip01_Spine2', neck: 'Bip01_Neck', head: 'Bip01_Head',
  clavL: 'Bip01_L_Clavicle', armL: 'Bip01_L_UpperArm', foreL: 'Bip01_L_Forearm', handL: 'Bip01_L_Hand',
  clavR: 'Bip01_R_Clavicle', armR: 'Bip01_R_UpperArm', foreR: 'Bip01_R_Forearm', handR: 'Bip01_R_Hand',
  thighL: 'Bip01_L_Thigh', calfL: 'Bip01_L_Calf', footL: 'Bip01_L_Foot', toeL: 'Bip01_L_Toe0',
  thighR: 'Bip01_R_Thigh', calfR: 'Bip01_R_Calf', footR: 'Bip01_R_Foot', toeR: 'Bip01_R_Toe0',
};
export const JOINTS = Object.keys(JOINT_BONES);
const NJ = JOINTS.length;
const J = Object.fromEntries(JOINTS.map((k, i) => [k, i]));
const SIDED = ['clav', 'arm', 'fore', 'hand', 'thigh', 'calf', 'foot', 'toe'];

// ───────────────────────────────────────────────────────────── Clips ──

const sets = new Map(); // id → Promise<MotionSet|null>

/** Bewegungssatz aus der Bibliothek ('motion-f' | 'motion-m'). Liefert null, wenn er fehlt. */
export function loadMotion(id) {
  if (!sets.has(id)) sets.set(id, loadBytes('avatar', id, 'motion').then((buf) => (buf ? parseMotion(buf) : null)).catch((err) => { console.info('[terra] Bewegungen nicht lesbar:', id, err?.message || err); return null; }));
  return sets.get(id);
}

/** Liest das Bewegungs-GLB direkt (eigenes, festes Format aus avatar-build.mjs – kein Lader nötig). */
export function parseMotion(buffer) {
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('kein GLB');
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLen)));
  const bin = 20 + jsonLen + 8;
  const info = json.extras?.terra;
  if (!info?.bones) throw new Error('keine TERRA-Bewegungsdatei');
  const data = (acc) => {
    const a = json.accessors[acc], bv = json.bufferViews[a.bufferView];
    const n = a.count * (a.type === 'VEC4' ? 4 : a.type === 'VEC3' ? 3 : 1);
    const start = bin + (bv.byteOffset || 0) + (a.byteOffset || 0);
    const out = new Float32Array(n);
    if (a.componentType === 5122) for (let i = 0; i < n; i++) out[i] = dv.getInt16(start + i * 2, true) / 32767;
    else for (let i = 0; i < n; i++) out[i] = dv.getFloat32(start + i * 4, true);
    return out;
  };
  // Knochen der Datei → Gelenk-Index (Reihenfolge von JOINTS)
  const boneOfNode = json.nodes.map((n) => JOINTS.findIndex((k) => JOINT_BONES[k] === n.name));
  const clips = new Map();
  for (const anim of json.animations) {
    const meta = info.clips[anim.name] || anim.extras;
    const frames = meta.frames;
    const clip = { name: anim.name, fps: meta.fps, frames, duration: meta.duration, gait: !!meta.gait, speed: meta.speed || 0, stride: meta.stride || 0, hip: meta.hip, q: new Float32Array(frames * NJ * 4), root: new Float32Array(frames * 3), has: new Uint8Array(NJ) };
    for (let f = 0; f < frames; f++) for (let j = 0; j < NJ; j++) clip.q[(f * NJ + j) * 4 + 3] = 1;
    for (const ch of anim.channels) {
      const j = boneOfNode[ch.target.node];
      if (j < 0) continue;
      const values = data(anim.samplers[ch.sampler].output);
      if (ch.target.path === 'rotation') { clip.has[j] = 1; for (let f = 0; f < frames; f++) for (let k = 0; k < 4; k++) clip.q[(f * NJ + j) * 4 + k] = values[f * 4 + k]; }
      else if (ch.target.path === 'translation' && j === J.root) clip.root.set(values.subarray(0, frames * 3));
    }
    clips.set(clip.name, clip);
  }
  return { clips, gaits: [...clips.values()].filter((c) => c.gait).sort((a, b) => a.speed - b.speed) };
}

/** Eine Pose: lokale Drehungen aller Gelenke + Lage der Hüfte. */
class Pose {
  constructor() { this.q = new Float32Array(NJ * 4); this.root = new Float32Array(3); this.w = 0; }
  clear() { this.q.fill(0); this.root.fill(0); this.w = 0; }

  /** Clip an Bildposition f (gebrochen) mit Gewicht w dazumischen. loop: letztes Bild geht ins erste über. */
  add(clip, f, w, loop) {
    if (w <= 0.0005) return;
    const n = clip.frames;
    let i0 = Math.floor(f), a = f - i0, i1 = i0 + 1;
    if (loop) { i0 = ((i0 % n) + n) % n; i1 = (i0 + 1) % n; } else { i0 = clamp(i0, 0, n - 1); i1 = Math.min(n - 1, i0 + 1); }
    const src = clip.q, q = this.q, b0 = i0 * NJ * 4, b1 = i1 * NJ * 4;
    for (let j = 0; j < NJ; j++) {
      const o = j * 4, p0 = b0 + o, p1 = b1 + o;
      // zwischen zwei Bildern mischen (gleiche Halbkugel), dann gewichtet aufsummieren
      let s = src[p0] * src[p1] + src[p0 + 1] * src[p1 + 1] + src[p0 + 2] * src[p1 + 2] + src[p0 + 3] * src[p1 + 3] < 0 ? -a : a;
      const x = src[p0] * (1 - a) + src[p1] * s, y = src[p0 + 1] * (1 - a) + src[p1 + 1] * s, z = src[p0 + 2] * (1 - a) + src[p1 + 2] * s, ww = src[p0 + 3] * (1 - a) + src[p1 + 3] * s;
      s = q[o] * x + q[o + 1] * y + q[o + 2] * z + q[o + 3] * ww < 0 ? -w : w;
      q[o] += x * s; q[o + 1] += y * s; q[o + 2] += z * s; q[o + 3] += ww * s;
    }
    const r0 = i0 * 3, r1 = i1 * 3;
    for (let k = 0; k < 3; k++) this.root[k] += (clip.root[r0 + k] * (1 - a) + clip.root[r1 + k] * a) * w;
    this.w += w;
  }

  finish() {
    const q = this.q, inv = this.w > 0 ? 1 / this.w : 0;
    for (let j = 0; j < NJ; j++) {
      const o = j * 4, l = Math.hypot(q[o], q[o + 1], q[o + 2], q[o + 3]);
      if (l > 1e-6) { q[o] /= l; q[o + 1] /= l; q[o + 2] /= l; q[o + 3] /= l; } else { q[o] = q[o + 1] = q[o + 2] = 0; q[o + 3] = 1; }
    }
    this.root[0] *= inv; this.root[1] *= inv; this.root[2] *= inv;
  }
}

// ─────────────────────────────────────────────────────────────── Rig ──

const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _e = new THREE.Euler(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m = new THREE.Matrix4();

/**
 * Rig: die bewegten Gelenke einer Figur samt Ruhestellung.
 * Aus der Bind-Pose (Arme schräg abgespreizt) wird die Ruhestellung gerechnet: Arme hängen locker.
 * Dazu je Gelenk conj = Kehrwert der Welt-Drehung des Elternknochens in der Ruhestellung – damit
 * lassen sich Drehungen in Körperachsen auf beliebig orientierte Knochen übertragen.
 * @param {THREE.Object3D} model Wurzel der Figur (steht in Körperachsen, Füße im Ursprung)
 */
export function buildRig(model) {
  const bones = JOINTS.map((k) => model.getObjectByName(JOINT_BONES[k]));
  if (bones.some((b) => !b)) throw new Error('Skelett unvollständig: ' + JOINTS.filter((_, i) => !bones[i]).join(', '));
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const worldQ = (b, out) => { _m.multiplyMatrices(inv, b.matrixWorld); return out.setFromRotationMatrix(_m); };
  const worldP = (b, out) => out.setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv);

  // Arme aus der A-Pose hängen lassen: kürzeste Drehung des Oberarms in die Zielrichtung
  for (const s of [1, -1]) {
    const arm = bones[s > 0 ? J.armL : J.armR], fore = bones[s > 0 ? J.foreL : J.foreR], hand = bones[s > 0 ? J.handL : J.handR];
    const dir = worldP(fore, _v1).sub(worldP(arm, _v2)).normalize();
    const d = _q1.setFromUnitVectors(dir, _v2.set(s * 0.13, -1, 0.03).normalize());
    const c = worldQ(arm.parent, _q2).invert();
    arm.quaternion.premultiply(_q3.copy(c).invert()).premultiply(d).premultiply(c);
    model.updateMatrixWorld(true);
    // Unterarm fast gestreckt, ganz leicht nach vorn gebeugt
    const dirF = worldP(hand, _v1).sub(worldP(fore, _v2)).normalize();
    const df = _q1.setFromUnitVectors(dirF, _v2.set(s * 0.10, -1, 0.16).normalize());
    const cf = worldQ(fore.parent, _q2).invert();
    fore.quaternion.premultiply(_q3.copy(cf).invert()).premultiply(df).premultiply(cf);
    model.updateMatrixWorld(true);
  }
  // Finger locker einrollen (Biped: Beugung um die lokale Z-Achse)
  model.traverse((o) => {
    const m = /^Bip01_[LR]_Finger(\d)(\d?)$/.exec(o.name);
    if (m) o.quaternion.multiply(_q1.setFromAxisAngle(_v1.set(0, 0, 1), m[1] === '0' ? 0.12 : 0.26 + 0.05 * +m[1] + (m[2] ? 0.1 : 0)));
  });
  model.updateMatrixWorld(true);

  const rig = { ref: new Float32Array(NJ * 4), conj: new Float32Array(NJ * 4), hip: new THREE.Vector3(), names: JOINTS };
  bones.forEach((b, j) => {
    b.quaternion.toArray(rig.ref, j * 4);
    (j === J.root ? _q1.identity() : worldQ(b.parent, _q1).invert()).toArray(rig.conj, j * 4);
  });
  worldP(bones[J.root], rig.hip);
  // Maße für die Haltungen
  const y = (k) => worldP(bones[J[k]], _v1).y;
  rig.thigh = y('thighL') - y('calfL'); rig.calf = y('calfL') - y('footL'); rig.ankle = y('footL');
  rig.shoulder = y('armL'); rig.eye = y('head') + 0.09;
  return rig;
}

/** Gelenke einer Instanz (Klon) in Rig-Reihenfolge. */
export const bindJoints = (object) => JOINTS.map((k) => object.getObjectByName(JOINT_BONES[k]));

// ─────────────────────────────────────────────────────────── Haltungen ──

// Drehungen [x, y, z] in Radiant gegen die Ruhestellung; Seiten-Gelenke stehen für links,
// rechts wird gespiegelt (y und z mit umgekehrtem Vorzeichen).
const POSES = {
  // Schweben: Beine hängen locker, Arme leicht abgespreizt zum Ausbalancieren
  hover: { chest: [-0.03, 0, 0], upper: [-0.05, 0, 0], head: [0.03, 0, 0], clav: [0, 0, 0.05], arm: [-0.12, 0.1, 0.36], fore: [-0.5, 0.25, 0], hand: [0, 0, -0.08], thigh: [-0.16, -0.04, 0.07], calf: [0.34, 0, 0], foot: [0.34, 0, 0], toe: [0.1, 0, 0] },
  // Vorwärtsflug: gestreckt, Arme nach hinten, Kopf im Nacken, Füße gestreckt
  cruise: { spine: [-0.03, 0, 0], chest: [-0.1, 0, 0], upper: [-0.13, 0, 0], neck: [-0.25, 0, 0], head: [-0.36, 0, 0], clav: [0.05, 0, -0.02], arm: [0.46, -0.2, 0.2], fore: [-0.2, 0, 0], hand: [0, 0, 0.1], thigh: [0.14, 0, 0.035], calf: [0.14, 0, 0], foot: [0.68, 0, 0], toe: [0.25, 0, 0] },
  // Steigen: aufrecht, Arme näher am Körper, Zehen nach unten
  climb: { upper: [-0.06, 0, 0], head: [-0.16, 0, 0], arm: [-0.04, 0.05, 0.2], fore: [-0.32, 0.2, 0], thigh: [-0.05, 0, 0.04], calf: [0.12, 0, 0], foot: [0.62, 0, 0], toe: [0.2, 0, 0] },
  // Sinken: Knie gebeugt, Arme breit – der Körper bremst
  sink: { chest: [0.04, 0, 0], upper: [0.06, 0, 0], head: [0.2, 0, 0], clav: [0, 0, 0.08], arm: [-0.22, 0.2, 0.66], fore: [-0.56, 0.3, 0], thigh: [-0.4, -0.06, 0.11], calf: [0.68, 0, 0], foot: [0.06, 0, 0] },
  // Landeanflug dicht über dem Boden: Beine suchen den Boden, Knie federbereit
  flare: { upper: [0.05, 0, 0], head: [0.24, 0, 0], arm: [-0.2, 0.15, 0.5], fore: [-0.5, 0.2, 0], thigh: [-0.3, 0, 0.06], calf: [0.5, 0, 0], foot: [-0.14, 0, 0] },
  // Fallen ohne Schub: Arme hoch und breit, Beine angezogen
  fall: { chest: [0.08, 0, 0], upper: [0.08, 0, 0], head: [0.16, 0, 0], clav: [0, 0, 0.16], arm: [-0.3, 0.3, 1.05], fore: [-0.75, 0.2, 0], thigh: [-0.5, -0.08, 0.16], calf: [0.82, 0, 0], foot: [0.22, 0, 0] },
  // Schwerelos: neutrale Körperhaltung – Hüfte und Knie gebeugt, Arme schweben vor dem Körper
  space: { spine: [0.04, 0, 0], chest: [0.08, 0, 0], upper: [0.1, 0, 0], neck: [0.1, 0, 0], head: [0.04, 0, 0], clav: [0, 0, 0.08], arm: [-0.68, 0.25, 0.34], fore: [-1.0, 0.5, 0], hand: [0, 0, -0.1], thigh: [-0.6, -0.1, 0.14], calf: [0.86, 0, 0], foot: [0.4, 0, 0], toe: [0.1, 0, 0] },
  // In die Hocke (Landestoß, Absprung): Hüfte sinkt, die Füße bleiben flach
  crouch: { upper: [0.22, 0, 0], head: [-0.12, 0, 0], arm: [-0.18, 0, 0.12], fore: [-0.35, 0, 0], thigh: [-0.6, 0, 0.03], calf: [1.12, 0, 0], foot: [-0.52, 0, 0] },
};
const POSE_NAMES = Object.keys(POSES);
const BASES = ['spine', 'chest', 'upper', 'neck', 'head', ...SIDED];

/** Einfacher Gang ohne Aufnahmen (für die Ersatzfigur): Beine und Arme schwingen gegengleich. */
function proceduralGait(d, phase, amount, run) {
  const s = Math.sin(phase * 2 * Math.PI), c = Math.cos(phase * 2 * Math.PI);
  const swing = (0.42 + run * 0.35) * amount, knee = (0.5 + run * 0.6) * amount;
  for (const [side, sg] of [['L', 1], ['R', -1]]) {
    const t = d['thigh' + side], k = d['calf' + side], f = d['foot' + side], a = d['arm' + side], e = d['fore' + side];
    t[0] += -swing * s * sg; k[0] += knee * Math.max(0, -c * sg) + 0.08 * amount; f[0] += 0.15 * s * sg * amount;
    a[0] += swing * 0.8 * s * sg; e[0] += -(0.25 + run * 0.9) * amount + 0.2 * s * sg * amount;
  }
  d.upper[1] += 0.08 * s * amount; d.chest[0] += (0.04 + run * 0.14) * amount;
}

// ─────────────────────────────────────────────────────────── Animator ──

const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

/**
 * Bewegt eine Figur. Je Figur ein Animator; Rig und Clips werden geteilt.
 * update(dt, state) setzt die Knochen und liefert in .out, was die Figur als Ganzes tut:
 *   pitch, roll (Neigung des ganzen Körpers um die Hüfte), drop (Hüfte tiefer, Meter), fly (0…1).
 */
export class Animator {
  /**
   * @param {object} rig aus buildRig()
   * @param {THREE.Object3D[]} joints aus bindJoints()
   * @param {object|null} motion aus loadMotion() – ohne Aufnahmen läuft ein einfacher erzeugter Gang
   * @param {object} [o] { groundOffset: Meter, um die die Hüfte gehoben wird, damit die Sohlen aufsetzen; seed }
   */
  constructor(rig, joints, motion, o = {}) {
    this.rig = rig; this.joints = joints; this.motion = motion;
    this.groundOffset = o.groundOffset || 0;
    this.seed = o.seed ?? Math.random() * 100;
    this.pose = new Pose();
    this.delta = {};
    for (const k of JOINTS) this.delta[k] = [0, 0, 0];
    this.w = Object.fromEntries(POSE_NAMES.map((k) => [k, 0]));
    this.t = this.seed; this.phase = hash(this.seed); this.idleT = hash(this.seed + 1) * 9;
    this.fly = 0; this.air = 0; this.space = 0; this.moving = 0;
    this.speed = 0; this.accel = 0; this.lat = 0; this.lagX = 0; this.lagZ = 0; this.lagVX = 0; this.lagVZ = 0;
    this.pitch = 0; this.roll = 0; this.crouch = 0; this.crouchV = 0; this.look = 0; this.lookAt = 6 + hash(this.seed + 2) * 10;
    this.headYaw = 0; this.wasGround = true; this.vy = 0;
    this.footL = 0; this.footR = 0; this.slope = 0;
    this.out = { pitch: 0, roll: 0, drop: 0, fly: 0, thrust: 0, stride: 0 };
  }

  setMotion(motion) { this.motion = motion; }

  /**
   * @param {object} s { mode: 'idle'|'walk'|'run'|'air'|'jet'|'glide'|'space', speed, vertical, turn, agl?, landing?, feet?, slope? }
   *   feet: [links, rechts] – Bodenhöhe unter den Füßen gegen den Ursprung der Figur (m); slope: Steigung voraus (rad)
   *   turn in rad/s, positiv = Rechtskurve (wie ein wachsender Kompasskurs)
   */
  update(dt, s) {
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const mode = s.mode || 'idle';
    const flying = mode === 'jet' || mode === 'glide', falling = mode === 'air', weightless = mode === 'space';
    const ground = !flying && !falling && !weightless;
    const speed = Math.max(0, s.speed || 0), vertical = s.vertical || 0, turn = s.turn || 0;

    // geglättete Größen: Beschleunigung längs (aus dem Tempo) und quer (aus der Kurve)
    const a = dt > 0 ? clamp((speed - this.speed) / dt, -40, 40) : 0;
    this.speed = speed;
    this.accel = damp(this.accel, a, 5, dt);
    this.lat = damp(this.lat, clamp(turn * speed, -30, 30), 5, dt);
    this.vy = damp(this.vy, vertical, 6, dt);
    this.fly = damp(this.fly, flying ? 1 : 0, flying ? 5 : 7, dt);
    this.air = damp(this.air, falling ? 1 : 0, 6, dt);
    this.space = damp(this.space, weightless ? 1 : 0, 3, dt);
    const off = Math.max(this.fly, this.air, this.space);        // Anteil "nicht am Boden"

    // Aufsetzen: aus dem Flug oder Fall auf den Boden → kurz in die Knie
    if (ground && !this.wasGround) this.crouchV += clamp(1.2 + Math.abs(this._lastVy || 0) * 0.5, 1.2, 5.5);
    if (!ground && this.wasGround && flying) this.crouchV -= 2.2;     // Abstoß beim Abheben
    this.wasGround = ground; this._lastVy = vertical;
    // gedämpfte Feder für die Hocke
    this.crouchV += (-this.crouch * 70 - this.crouchV * 13) * dt;
    this.crouch = clamp(this.crouch + this.crouchV * dt, -0.25, 1);

    // ── 1. Grundpose aus den Aufnahmen
    const pose = this.pose, rig = this.rig, m = this.motion;
    const d = this.delta;
    for (const k of JOINTS) { const e = d[k]; e[0] = e[1] = e[2] = 0; }
    let stride = 0;
    if (m) {
      pose.clear();
      const g = m.gaits, idle = m.clips.get('idle');
      const v = ground ? speed : 0;
      const go = smoothstep(0.04, 0.42, v);                         // 0 = stehen, 1 = gehen (schon bei wenig Tempo ganz im Gang)
      this.moving = go;
      // zwei benachbarte Gangarten nach Tempo
      let i = 0;
      while (i < g.length - 2 && v > g[i + 1].speed) i++;
      const lo = g[i], hi = g[i + 1];
      let f = clamp((v - lo.speed) / (hi.speed - lo.speed), 0, 1);
      // Gehen ↔ Laufen sind verschiedene Bewegungen: schmaler Übergang statt langer Mischung
      if (lo.name === 'walkfast' && hi.name === 'jog') f = smoothstep(0.3, 0.75, f);
      stride = lo.stride + (hi.stride - lo.stride) * f;
      // Der Takt folgt dem Weg (Tempo / Schrittlänge) – so bleiben die Füße stehen. Ganz langsam wird
      // daraus ein bedächtiges Setzen der Füße; schneller als die schnellste Aufnahme läuft sie etwas rascher.
      const cadence = v > 0.02 ? clamp(v / stride, 0.3 / lo.duration, 1.45 / hi.duration) : 0;
      this.phase = (this.phase + cadence * dt) % 1;
      if (go > 0.001) { pose.add(lo, this.phase * lo.frames, go * (1 - f), true); pose.add(hi, this.phase * hi.frames, go * f, true); }
      // Stand: ruhige Grundaufnahme, ab und zu ein Blick in die Runde
      this.idleT += dt;
      if (ground && go < 0.05) { this.lookAt -= dt; if (this.lookAt < 0 && this.look === 0) { this.look = 1e-3; this._lookT = 0; } } else if (go > 0.3) { this.look = 0; this.lookAt = 5 + hash(this.t) * 9; }
      let wLook = 0;
      const lk = m.clips.get('look');
      if (this.look > 0 && lk) {
        this._lookT += dt;
        wLook = smoothstep(0, 0.7, this._lookT) * (1 - smoothstep(lk.duration - 0.8, lk.duration, this._lookT));
        if (this._lookT >= lk.duration) { this.look = 0; this.lookAt = 7 + hash(this.t) * 14; wLook = 0; }
      }
      const wIdle = 1 - go;
      if (wIdle > 0.001) {
        pose.add(idle, this.idleT * idle.fps, wIdle * (1 - wLook), true);
        if (wLook > 0) pose.add(lk, this._lookT * lk.fps, wIdle * wLook, false);
      }
      pose.finish();
    } else {
      // ohne Aufnahmen: Ruhestellung + erzeugter Gang
      pose.q.set(rig.ref); pose.root[0] = 0; pose.root[1] = rig.hip.y; pose.root[2] = 0;
      const v = ground ? speed : 0, go = smoothstep(0.08, 0.8, v), run = smoothstep(2.0, 4.5, v);
      this.moving = go;
      stride = 1.25 + run * 1.6;
      this.phase = (this.phase + (v > 0.02 ? clamp(v / stride, 0.5, 2.6) : 0) * dt) % 1;
      if (go > 0.001) proceduralGait(d, this.phase, go, run);
      pose.root[1] -= (0.02 + run * 0.03) * go * (0.5 - 0.5 * Math.cos(this.phase * 4 * Math.PI));
    }

    // ── 2. In der Luft treten die Aufnahmen zurück: Gliedmaßen gehen in die Ruhestellung
    if (off > 0.001) {
      const q = pose.q, ref = rig.ref;
      for (let j = 0; j < NJ; j++) {
        const o = j * 4;
        const sg = q[o] * ref[o] + q[o + 1] * ref[o + 1] + q[o + 2] * ref[o + 2] + q[o + 3] * ref[o + 3] < 0 ? -off : off;
        q[o] = q[o] * (1 - off) + ref[o] * sg; q[o + 1] = q[o + 1] * (1 - off) + ref[o + 1] * sg; q[o + 2] = q[o + 2] * (1 - off) + ref[o + 2] * sg; q[o + 3] = q[o + 3] * (1 - off) + ref[o + 3] * sg;
        const l = Math.hypot(q[o], q[o + 1], q[o + 2], q[o + 3]) || 1;
        q[o] /= l; q[o + 1] /= l; q[o + 2] /= l; q[o + 3] /= l;
      }
      pose.root[0] *= 1 - off; pose.root[2] *= 1 - off; pose.root[1] += (rig.hip.y - pose.root[1]) * off;
    }

    // ── 3. Gewichte der Haltungen
    const w = this.w;
    const sf = 1 - Math.exp(-speed / 24);                             // Tempo-Anteil 0…1 (10 m/s ≈ 0,34; 60 m/s ≈ 0,92)
    const up = clamp(this.vy / 9, 0, 1), down = clamp(-this.vy / 7, 0, 1);
    const near = flying && s.agl !== undefined ? 1 - smoothstep(0.6, 5.5, s.agl) : 0;   // dicht über dem Boden
    const flare = near * Math.max(down, s.landing ? 1 : 0.35) * (1 - sf);
    const cruise = sf * (1 - flare);
    const vert = (1 - cruise) * (1 - flare);
    w.cruise = this.fly * cruise;
    w.climb = this.fly * vert * up;
    w.sink = this.fly * vert * down * (1 - up);
    w.flare = this.fly * flare;
    w.hover = this.fly * vert * (1 - up) * (1 - down);
    w.fall = this.air;
    w.space = this.space;
    w.crouch = Math.max(0, this.crouch) * (1 - off * 0.7);

    for (const name of POSE_NAMES) {
      const ww = w[name];
      if (ww < 0.001) continue;
      const p = POSES[name];
      for (const k of BASES) {
        const e = p[k];
        if (!e) continue;
        if (J[k] !== undefined) { const t = d[k]; t[0] += e[0] * ww; t[1] += e[1] * ww; t[2] += e[2] * ww; }
        else { const l = d[k + 'L'], r = d[k + 'R']; l[0] += e[0] * ww; l[1] += e[1] * ww; l[2] += e[2] * ww; r[0] += e[0] * ww; r[1] -= e[1] * ww; r[2] -= e[2] * ww; }
      }
    }

    // ── 4. Lebendigkeit: Atmen, Blick in die Kurve, nachhängende Beine, kleine Unruhe
    const t = this.t;
    const breath = Math.sin(t * 1.7), breath2 = Math.sin(t * 1.7 - 0.9);
    d.upper[0] += -0.012 * breath * (1 - this.moving * 0.6); d.chest[0] += -0.008 * breath2;
    d.clavL[2] += 0.012 * breath; d.clavR[2] -= 0.012 * breath;
    this.headYaw = damp(this.headYaw, clamp(-turn * (0.22 + off * 0.2), -0.6, 0.6), 4, dt);   // turn > 0 = Rechtskurve
    d.head[1] += this.headYaw * 0.6; d.neck[1] += this.headYaw * 0.4; d.upper[1] += this.headYaw * 0.25 * (1 - this.moving * 0.5);
    if (ground) {
      // Beschleunigen neigt den Oberkörper nach vorn, Bremsen richtet ihn auf
      const lean = clamp(this.accel * 0.018, -0.14, 0.2);
      d.chest[0] += lean * 0.5; d.upper[0] += lean * 0.5;
      d.upper[2] += clamp(this.lat * 0.012, -0.12, 0.12);
    }
    if (off > 0.01) {
      // Feder: Beine hängen der Beschleunigung nach und pendeln aus
      const tx = clamp(this.accel * 0.035, -0.45, 0.45) * this.fly, tz = clamp(this.lat * 0.02, -0.3, 0.3) * this.fly;
      this.lagVX += ((tx - this.lagX) * 38 - this.lagVX * 6.5) * dt; this.lagX += this.lagVX * dt;
      this.lagVZ += ((tz - this.lagZ) * 38 - this.lagVZ * 6.5) * dt; this.lagZ += this.lagVZ * dt;
      const sway = (k, sp) => Math.sin(t * sp + this.seed * k);
      const calm = this.fly * (1 - w.cruise * 0.6) + this.space * 0.6;
      for (const [side, sg] of [['L', 1], ['R', -1]]) {
        const th = d['thigh' + side], ca = d['calf' + side], ar = d['arm' + side], fo = d['fore' + side];
        th[0] += this.lagX * (1 + 0.15 * sg) + 0.03 * sway(1.3 + sg, 0.9) * calm; th[2] += this.lagZ + 0.02 * sway(2.1 + sg, 0.7) * calm;
        ca[0] += Math.max(0, -this.lagX) * 0.5 + Math.abs(this.lagZ) * 0.3 + 0.04 * sway(3.2 + sg, 1.1) * calm;
        ar[0] += this.lagX * 0.5 + 0.03 * sway(4.1 + sg, 0.8) * calm; ar[2] += sg * (0.03 * sway(5.3 + sg, 0.6) * calm + Math.abs(this.lagZ) * 0.4) + this.lagZ * 0.5;
        fo[0] += 0.05 * sway(6.7 + sg, 1.0) * calm;
      }
      if (this.air > 0.01) {
        // Fallen: Arme und Beine rudern, je schneller desto mehr
        const flail = this.air * clamp(Math.abs(this.vy) / 14, 0.15, 1);
        d.armL[0] += 0.22 * flail * Math.sin(t * 7.1); d.armR[0] += 0.22 * flail * Math.sin(t * 6.3 + 2);
        d.armL[2] += 0.12 * flail * Math.sin(t * 5.7 + 1); d.armR[2] -= 0.12 * flail * Math.sin(t * 6.1 + 4);
        d.thighL[0] += 0.16 * flail * Math.sin(t * 6.6 + 3); d.thighR[0] += 0.16 * flail * Math.sin(t * 5.9 + 5);
      }
    }

    // ── 4b. Schräger Boden: Die Hüfte folgt dem tieferen Fuß, das andere Bein beugt sich, die Füße
    // legen sich an die Steigung. (Kein volles IK – der Fuß bleibt dabei unter der Hüfte.)
    const fl = ground && s.feet ? clamp(s.feet[0], -0.3, 0.3) : 0, fr = ground && s.feet ? clamp(s.feet[1], -0.3, 0.3) : 0;
    this.footL = damp(this.footL, fl, 12, dt); this.footR = damp(this.footR, fr, 12, dt);
    this.slope = damp(this.slope, ground ? clamp(s.slope || 0, -0.5, 0.5) : 0, 8, dt);
    const base = Math.min(this.footL, this.footR);
    if (this.footL !== 0 || this.footR !== 0 || this.slope !== 0) {
      const leg = rig.thigh + rig.calf;
      for (const [side, lift] of [['L', this.footL - base], ['R', this.footR - base]]) {
        const a = Math.acos(clamp(1 - lift / leg, 0.2, 1));
        d['thigh' + side][0] -= a; d['calf' + side][0] += 2 * a; d['foot' + side][0] -= a + this.slope * 0.8;
      }
      // bergauf lehnt sich der Körper etwas vor, bergab zurück
      d.chest[0] += this.slope * 0.12 * this.moving; d.upper[0] += this.slope * 0.12 * this.moving;
    }

    if (rig.spreiz) { d.armL[2] += rig.spreiz; d.armR[2] -= rig.spreiz; d.foreL[2] -= rig.spreiz * 0.45; d.foreR[2] += rig.spreiz * 0.45; } /* kräftige Figuren: Arme neben dem Bauch */
    // ── 5. Drehungen anwenden: L' = C · D · C⁻¹ · L
    const q = pose.q, conj = rig.conj, joints = this.joints;
    for (let j = 0; j < NJ; j++) {
      const e = d[JOINTS[j]], o = j * 4;
      _q1.fromArray(q, o);
      if (e[0] !== 0 || e[1] !== 0 || e[2] !== 0) {
        _q2.fromArray(conj, o);
        _q3.setFromEuler(_e.set(e[0], e[1], e[2], 'ZXY'));
        _q1.premultiply(_q3.premultiply(_q2).multiply(_q2.invert()));
      }
      joints[j].quaternion.copy(_q1);
    }

    // ── 6. Hüfte und Körperneigung
    const drop = rig.thigh * (1 - Math.cos(0.6 * w.crouch)) + rig.calf * (1 - Math.cos(0.52 * w.crouch));
    joints[J.root].position.set(pose.root[0], pose.root[1] + this.groundOffset * (1 - off) - drop + base * (1 - off), pose.root[2]);

    // Neigung des ganzen Körpers: nach vorn mit Tempo und Beschleunigung, in die Kurve gelegt
    const pitchT = this.fly * clamp(0.07 + 0.92 * cruise + this.accel * 0.03 * (1 - flare) - down * 0.05, -0.4, 1.12) + this.air * 0.12 + this.space * 0.08;
    const rollT = this.fly * clamp(this.lat * 0.035, -0.75, 0.75) + (ground ? clamp(this.lat * 0.012, -0.12, 0.12) * this.moving : 0);
    this.pitch = damp(this.pitch, pitchT, 3.2, dt);
    this.roll = damp(this.roll, rollT, 3.6, dt);
    const o = this.out;
    // leichtes Schwanken im Schwebeflug – niemand hängt still in der Luft
    const wob = this.fly * (1 - cruise * 0.7);
    o.pitch = this.pitch + wob * 0.018 * Math.sin(t * 1.3 + this.seed) + this.space * 0.03 * Math.sin(t * 0.21 + this.seed);
    o.roll = this.roll + wob * 0.015 * Math.sin(t * 0.9 + this.seed * 2) + this.space * 0.04 * Math.sin(t * 0.17 + 1);
    o.drop = drop; o.fly = this.fly; o.stride = stride; o.off = off;
    return o;
  }
}
