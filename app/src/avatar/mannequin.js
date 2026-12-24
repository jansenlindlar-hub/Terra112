// Ersatzfigur: ein schlichter Pilot aus Grundkörpern. Sie steht sofort da – solange das Modell aus
// der Bibliothek noch lädt, und dauerhaft, falls die Bibliothek fehlt. Ihre Gelenke heißen wie die
// des Biped-Skeletts; darum bewegt derselbe Animator sie (ohne Aufnahmen mit erzeugtem Gang).

import * as THREE from '../../vendor/three.min.js';
import { patchMaterial } from '../render/atmosphere.js';
import { JOINT_BONES, buildRig, bindJoints, Animator } from './motion.js';

// Gelenk: [Elternteil, x, y, z] in Metern, Körperachsen, stehend mit hängenden Armen
const LAYOUT = {
  root: [null, 0, 0.93, 0], pelvis: ['root', 0, 0, 0], spine: ['pelvis', 0, 0.1, 0], chest: ['spine', 0, 0.13, 0], upper: ['chest', 0, 0.13, 0], neck: ['upper', 0, 0.2, 0.005], head: ['neck', 0, 0.075, 0.01],
  clavL: ['neck', 0.03, -0.03, 0], armL: ['clavL', 0.155, -0.02, 0], foreL: ['armL', 0.035, -0.27, 0.008], handL: ['foreL', 0.025, -0.245, 0.04],
  clavR: ['neck', -0.03, -0.03, 0], armR: ['clavR', -0.155, -0.02, 0], foreR: ['armR', -0.035, -0.27, 0.008], handR: ['foreR', -0.025, -0.245, 0.04],
  thighL: ['spine', 0.092, -0.11, 0], calfL: ['thighL', 0.004, -0.42, 0.005], footL: ['calfL', 0, -0.405, -0.01], toeL: ['footL', 0.008, -0.075, 0.13],
  thighR: ['spine', -0.092, -0.11, 0], calfR: ['thighR', -0.004, -0.42, 0.005], footR: ['calfR', 0, -0.405, -0.01], toeR: ['footR', -0.008, -0.075, 0.13],
};

let shared = null;
function parts(world, pbr) {
  const key = `${world}/${pbr}`;
  shared ||= new Map();
  if (shared.has(key)) return shared.get(key);
  const mk = (color, rough = 0.8, metal = 0) => {
    const m = pbr ? new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }) : new THREE.MeshLambertMaterial({ color });
    return world ? patchMaterial(m, { key: `terra-mannequin-${pbr ? 'pbr' : 'lite'}` }) : m;
  };
  const set = { suit: mk('#59606b', 0.82), dark: mk('#23262c', 0.7), helmet: mk('#e9ebee', 0.35, 0.05), visor: mk('#16181d', 0.12, 0.6) };
  shared.set(key, set);
  return set;
}

/**
 * @param {object} o { scene: 'world'|'cosmos', quality }
 * @returns {{ object, joints, animator, rig, height }} – dieselbe Form wie eine Figur aus human.js
 */
export function createMannequin({ scene = 'world', quality = 'medium' } = {}) {
  const mats = parts(scene !== 'cosmos', quality !== 'low');
  const object = new THREE.Group();
  object.name = 'mannequin';
  const node = {};
  for (const [k, [parent, x, y, z]] of Object.entries(LAYOUT)) {
    const b = new THREE.Bone();
    b.name = JOINT_BONES[k];
    b.position.set(x, y, z);
    (parent ? node[parent] : object).add(b);
    node[k] = b;
  }
  const add = (k, geo, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = quality !== 'low'; node[k].add(m); return m; };
  const cap = (r, len, seg = 10) => new THREE.CapsuleGeometry(r, len, 4, seg);
  // Rumpf
  add('pelvis', cap(0.118, 0.08), mats.suit, 0, 0.0, 0, 0, Math.PI / 2);
  add('spine', cap(0.115, 0.1), mats.suit, 0, 0.06, 0);
  add('upper', cap(0.118, 0.12), mats.suit, 0, 0.04, 0, 0, 0).scale.set(1.28, 1, 0.92);
  add('neck', cap(0.05, 0.04), mats.dark, 0, 0.02, 0);
  // Helm mit Visier
  add('head', new THREE.SphereGeometry(0.118, 20, 14), mats.helmet, 0, 0.085, 0.005);
  add('head', new THREE.SphereGeometry(0.1, 16, 10, 0, Math.PI * 2, 0.25 * Math.PI, 0.42 * Math.PI), mats.visor, 0, 0.09, 0.03, Math.PI / 2 - 0.15).scale.set(1.02, 1, 1.02);
  for (const s of ['L', 'R']) {
    add('arm' + s, cap(0.046, 0.19), mats.suit, s === 'L' ? 0.017 : -0.017, -0.135, 0.004);
    add('fore' + s, cap(0.039, 0.18), mats.suit, s === 'L' ? 0.012 : -0.012, -0.12, 0.02, 0.16);
    add('hand' + s, cap(0.034, 0.05), mats.dark, 0, -0.05, 0.012);
    add('thigh' + s, cap(0.072, 0.29), mats.suit, 0, -0.21, 0);
    add('calf' + s, cap(0.052, 0.3), mats.suit, 0, -0.2, -0.004);
    add('foot' + s, cap(0.045, 0.14), mats.dark, 0, -0.05, 0.06, Math.PI / 2 - 0.3);
  }
  const rig = buildRig(object);
  const joints = bindJoints(object);
  const animator = new Animator(rig, joints, null, {});
  return { object, joints, animator, rig, height: 1.75, materials: null, face: null, mannequin: true, bone: (name) => object.getObjectByName(name) };
}
