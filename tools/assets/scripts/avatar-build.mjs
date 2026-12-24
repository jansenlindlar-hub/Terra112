#!/usr/bin/env node
// Menschen und Bewegungen für TERRA bauen – aus der Microsoft-Rocketbox-Bibliothek (MIT).
//
//   node tools/assets/scripts/avatar-build.mjs [--only <id>] [--no-motion]
//   node tools/assets/fetch.mjs avatar            (danach: legt alles in die Bibliothek)
//
// Was hier geschieht (der Weg vom Original zur Datei, wiederholbar):
//   1. Originale holen: FBX (geriggtes Modell) und TGA-Texturen je Figur, dazu Bewegungs-FBX –
//      aus github.com/microsoft/Microsoft-Rocketbox an einem festen Commit.
//   2. FBX mit dem three.js-FBXLoader lesen (unter Node) und als GLB schreiben:
//      Meter, +Y oben, +Z vorn, Füße im Ursprung; ein Skinned-Mesh mit den Teilen Körper, Kopf, Haar;
//      Punkte verschweißt, Gewichte auf 8 Bit; Texturen NICHT eingebettet (siehe CONTRIBUTING).
//   3. Texturen: TGA → PNG in den Zwischenspeicher (fetch.mjs macht daraus JPEG in der Zielgröße);
//      Glanzbild → Rauheit; Haar: Farbe (Ränder aufgefüllt) und Deckkraft getrennt.
//   4. Bewegungen: ausgewählte Rocketbox-Clips (Stehen, Gehen, Laufen) auf 30 Bilder/s, Vorwärtsweg
//      herausgerechnet (Tempo und Schrittlänge stehen in extras), Zyklen auf denselben Auftritt
//      des linken Fußes gedreht, als ein GLB je Skelett (Frau/Mann).
//
// Braucht three und sharp (npm install im Projekt). Heruntergeladenes ist Daten: es wird nur gelesen.

import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { root, cacheDir, need, importFrom, fetchRaw, readTGA, writeGLB, stubDOM } from './avatar-lib.mjs';

const REPO = 'microsoft/Microsoft-Rocketbox';
const COMMIT = '0943055db6ec570bcef9f2c8b41c9e5467c808f9';
const OUT = join(cacheDir, 'avatar-build');

/** Figuren: id in der Bibliothek ← Ordner im Rocketbox-Repo. sex wählt das Bewegungs-Skelett. */
export const FIGURES = [
  { id: 'human-f1', sex: 'f', dir: 'Assets/Avatars/Adults/Female_Adult_04', name: 'Female_Adult_04', tex: 'f004' },
  { id: 'human-m1', sex: 'm', dir: 'Assets/Avatars/Adults/Male_Adult_05', name: 'Male_Adult_05', tex: 'm009' },
  { id: 'human-f2', sex: 'f', dir: 'Assets/Avatars/Adults/Female_Adult_07', name: 'Female_Adult_07', tex: 'f007' },
  { id: 'human-m2', sex: 'm', dir: 'Assets/Avatars/Adults/Male_Adult_12', name: 'Male_Adult_12', tex: 'm007', hair: false },   // Haar ist hier Teil der Kopftextur
];

/** Bewegungen je Skelett: Name in TERRA ← Rocketbox-Clip (Ordner/Datei ohne Geschlechts-Präfix). */
const CLIPS = [
  { name: 'idle', file: 'all_animations_max_motextr_static/{s}_idle_neutral_01', fps: 15 },
  { name: 'breathe', file: 'all_animations_max_motextr_static/{s}_idle_breathe_01', fps: 15 },
  { name: 'look', file: 'all_animations_max_motextr_static/{s}_idle_look_around_01', fps: 15 },
  { name: 'stroll', file: 'all_animations_max_motextr_xy/{s}_walk_stroll_01', gait: true },
  { name: 'walk', file: 'all_animations_max_motextr_xy/{s}_walk_neutral_02', gait: true },
  { name: 'walkfast', file: 'all_animations_max_motextr_xy/{s}_walk_fast_01', gait: true },
  { name: 'jog', file: 'all_animations_max_motextr_xy/{s}_run_slow_01', gait: true },
  { name: 'run', file: 'all_animations_max_motextr_xy/{s}_run_neutral_01', gait: true },
  { name: 'sprint', file: 'all_animations_max_motextr_xy/{s}_run_fast_01', gait: true },
];

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;

stubDOM();
const THREE = await importFrom('three', 'build/three.module.js');
const { FBXLoader } = await importFrom('three', 'examples/jsm/loaders/FBXLoader.js');
const sharp = need('sharp');

function loadFBX(file) {
  const b = readFileSync(file);
  const warn = console.warn; console.warn = () => {};   // der Lader meldet fehlende Texturen – die kommen getrennt
  try { return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); } finally { console.warn = warn; }
}

// ───────────────────────────────────────────────────────────── Skelett ──

/** Knochen eines FBX in Reihenfolge der Hierarchie (Eltern vor Kindern), ohne Hilfsobjekte. */
function collectBones(fbx) {
  const bones = [];
  const top = fbx.getObjectByName('Bip01');
  if (!top) throw new Error('Kein Biped-Skelett (Bip01) gefunden');
  (function walk(o) { if (o.isBone && !/Nub$/.test(o.name)) { bones.push(o); for (const c of o.children) walk(c); } })(top);
  return bones;
}

/**
 * Ausrichtung: FBX kommt in Zentimetern, +Y oben; wohin die Figur schaut, sagt die Nase.
 * Ergebnis: Matrix S (Drehung um Y, damit +Z vorn ist) und Maßstab 0,01.
 */
function facing(fbx) {
  fbx.updateMatrixWorld(true);
  const head = fbx.getObjectByName('Bip01_Head'), nose = fbx.getObjectByName('Bip01_MNose');
  const a = new THREE.Vector3().setFromMatrixPosition(head.matrixWorld), b = new THREE.Vector3().setFromMatrixPosition(nose.matrixWorld);
  const d = b.sub(a); d.y = 0; d.normalize();
  const angle = Math.atan2(d.x, d.z);            // Winkel der Blickrichtung gegen +Z
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -angle);
}

const SCALE = 0.01;
const nodeOf = (b, turn, isRoot) => {
  const t = b.position.clone().multiplyScalar(SCALE), r = b.quaternion.clone();
  if (isRoot) { t.applyQuaternion(turn); r.premultiply(turn); }
  return { name: b.name, translation: t.toArray().map(round6), rotation: r.normalize().toArray().map(round6) };
};
const round6 = (v) => Math.round(v * 1e6) / 1e6;

// ────────────────────────────────────────────────────────────── Figur ──

function buildFigure(fig) {
  const fbxFile = fetchRaw(REPO, COMMIT, `${fig.dir}/Export/${fig.name}.fbx`);
  const fbx = loadFBX(fbxFile);
  let mesh = null;
  fbx.traverse((o) => { if (o.isSkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  if (!mesh) throw new Error(`${fig.name}: kein Skinned-Mesh`);
  const turn = facing(fbx);
  const bones = collectBones(fbx);
  const boneIndex = new Map(bones.map((b, i) => [b, i]));

  // Bind-Pose aus den Inversen des Laders: Welt-Matrix je Knochen zum Zeitpunkt des Bindens.
  const S = new THREE.Matrix4().compose(new THREE.Vector3(), turn, new THREE.Vector3(SCALE, SCALE, SCALE));
  const meshBind = mesh.bindMatrix.clone();
  const ibm = new Float32Array(bones.length * 16);
  const tmp = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  let poseErr = 0;
  bones.forEach((b, i) => {
    const k = mesh.skeleton.bones.indexOf(b);
    // Knochen ohne Einfluss stehen nicht im Skelett des Meshes – für sie gilt die aktuelle Pose.
    const bindWorld = k >= 0 ? tmp.copy(mesh.skeleton.boneInverses[k]).invert() : tmp.copy(b.matrixWorld);
    if (k >= 0) { for (let e = 0; e < 16; e++) poseErr = Math.max(poseErr, Math.abs(bindWorld.elements[e] - b.matrixWorld.elements[e])); }
    // in TERRA-Raum: S · W · (Maßstab heraus), dann invertieren
    bindWorld.premultiply(S).decompose(p, q, s);
    tmp.compose(p, q, new THREE.Vector3(1, 1, 1)).invert();
    ibm.set(tmp.elements, i * 16);
  });

  // Geometrie in den TERRA-Raum backen
  const g = mesh.geometry;
  const toWorld = new THREE.Matrix4().multiplyMatrices(S, meshBind);
  const nrm = new THREE.Matrix3().getNormalMatrix(toWorld);
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const slotOf = (m) => (/opacity/i.test(m.name) ? 'hair' : /head/i.test(m.name) ? 'head' : 'body');
  const groups = g.groups.length ? g.groups : [{ start: 0, count: pos.count, materialIndex: 0 }];
  const parts = new Map(); // slot → { key→index, arrays }
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  let uvMin = 1e9, uvMax = -1e9;
  for (const grp of groups) {
    const slot = slotOf(mats[grp.materialIndex]);
    let part = parts.get(slot);
    if (!part) parts.set(slot, (part = { map: new Map(), P: [], N: [], T: [], J: [], W: [], I: [] }));
    for (let i = grp.start; i < grp.start + grp.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toWorld);
      n.fromBufferAttribute(nor, i).applyMatrix3(nrm).normalize();
      const u = uv.getX(i), w = 1 - uv.getY(i);
      // vier Einflüsse, auf 255 normiert (Summe exakt 255)
      const jw = [0, 1, 2, 3].map((k) => [boneIndex.get(mesh.skeleton.bones[si.getComponent(i, k)]) ?? 0, sw.getComponent(i, k)]).filter((e) => e[1] > 1e-4).sort((a, b) => b[1] - a[1]);
      const sum = jw.reduce((a, e) => a + e[1], 0) || 1;
      const wq = jw.map((e) => Math.round((e[1] / sum) * 255));
      wq[0] += 255 - wq.reduce((a, e) => a + e, 0);
      const J = [0, 0, 0, 0], W = [0, 0, 0, 0];
      jw.forEach((e, k) => { if (wq[k] > 0) { J[k] = e[0]; W[k] = wq[k]; } });
      const key = `${Math.round(v.x * 2e4)},${Math.round(v.y * 2e4)},${Math.round(v.z * 2e4)}|${Math.round(n.x * 100)},${Math.round(n.y * 100)},${Math.round(n.z * 100)}|${Math.round(u * 8192)},${Math.round(w * 8192)}|${J}|${W}`;
      let idx = part.map.get(key);
      if (idx === undefined) {
        idx = part.P.length / 3;
        part.map.set(key, idx);
        part.P.push(v.x, v.y, v.z); part.N.push(n.x, n.y, n.z); part.T.push(u, w); part.J.push(...J); part.W.push(...W);
        for (let k = 0; k < 3; k++) { const c = k === 0 ? v.x : k === 1 ? v.y : v.z; if (c < min[k]) min[k] = c; if (c > max[k]) max[k] = c; }
        uvMin = Math.min(uvMin, u, w); uvMax = Math.max(uvMax, u, w);
      }
      part.I.push(idx);
    }
  }
  // Füße auf y = 0 stellen (die Sohle ist der tiefste Punkt)
  const lift = -min[1];

  // ── glTF zusammensetzen
  const json = {
    asset: { version: '2.0', generator: 'TERRA avatar-build (aus Microsoft Rocketbox, MIT)' },
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], skins: [], materials: [], accessors: [], bufferViews: [],
    extras: { terra: { figure: fig.id, sex: fig.sex, source: `${REPO}/${fig.dir}`, commit: COMMIT, units: 'm', up: '+Y', front: '+Z' } },
  };
  const chunks = [];
  const addView = (arr, target) => { chunks.push(arr); json.bufferViews.push({ byteLength: arr.byteLength, ...(target ? { target } : {}) }); return json.bufferViews.length - 1; };
  const addAcc = (arr, type, componentType, extra = {}, target) => { json.accessors.push({ bufferView: addView(arr, target), componentType, count: arr.length / { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type], type, ...extra }); return json.accessors.length - 1; };

  bones.forEach((b, i) => {
    const node = nodeOf(b, turn, i === 0);
    if (i === 0) node.translation[1] = round6(node.translation[1] + lift);
    const kids = b.children.filter((c) => boneIndex.has(c)).map((c) => boneIndex.get(c));
    if (kids.length) node.children = kids;
    json.nodes.push(node);
  });
  // Die Inversen gelten für die ungehobene Bind-Pose → die Hebung auch dort eintragen
  const liftM = new THREE.Matrix4().makeTranslation(0, -lift, 0);
  for (let i = 0; i < bones.length; i++) { tmp.fromArray(ibm, i * 16).multiply(liftM); ibm.set(tmp.elements, i * 16); }
  json.skins.push({ joints: bones.map((_, i) => i), skeleton: 0, inverseBindMatrices: addAcc(ibm, 'MAT4', 5126) });

  const order = ['body', 'head', 'hair'].filter((k) => parts.has(k));
  const prims = [];
  let tris = 0, verts = 0;
  for (const slot of order) {
    const part = parts.get(slot);
    const P = new Float32Array(part.P); for (let i = 1; i < P.length; i += 3) P[i] += lift;
    const pmin = [1e9, 1e9, 1e9], pmax = [-1e9, -1e9, -1e9];
    for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < pmin[k]) pmin[k] = P[i]; if (P[i] > pmax[k]) pmax[k] = P[i]; }
    const count = P.length / 3;
    const useShortUV = uvMin >= 0 && uvMax <= 1;
    const T = useShortUV ? Uint16Array.from(part.T, (x) => Math.round(x * 65535)) : new Float32Array(part.T);
    const attributes = {
      POSITION: addAcc(P, 'VEC3', 5126, { min: pmin, max: pmax }, 34962),
      NORMAL: addAcc(new Float32Array(part.N), 'VEC3', 5126, {}, 34962),
      TEXCOORD_0: addAcc(T, 'VEC2', useShortUV ? 5123 : 5126, useShortUV ? { normalized: true } : {}, 34962),
      JOINTS_0: addAcc(new Uint8Array(part.J), 'VEC4', 5121, {}, 34962),
      WEIGHTS_0: addAcc(new Uint8Array(part.W), 'VEC4', 5121, { normalized: true }, 34962),
    };
    const I = count < 65536 ? new Uint16Array(part.I) : new Uint32Array(part.I);
    json.materials.push({
      name: slot, extras: { slot },
      pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: slot === 'body' ? 0.85 : 0.6 },
      ...(slot === 'hair' ? { alphaMode: 'MASK', alphaCutoff: 0.4, doubleSided: true } : {}),
    });
    prims.push({ attributes, indices: addAcc(I, 'SCALAR', count < 65536 ? 5123 : 5125, {}, 34963), material: json.materials.length - 1 });
    tris += I.length / 3; verts += count;
  }
  json.meshes.push({ name: fig.id, primitives: prims });
  json.nodes.push({ name: fig.id, mesh: 0, skin: 0 });
  json.scenes[0].nodes = [0, json.nodes.length - 1];
  const height = max[1] + lift;
  Object.assign(json.extras.terra, { height: round6(height), triangles: tris, vertices: verts, bones: bones.length });

  const dir = join(OUT, fig.id);
  const bytes = writeGLB(join(dir, 'model.glb'), json, chunks);
  console.log(`✓ ${fig.id}  ${fig.name}: ${tris} Dreiecke, ${verts} Punkte, ${bones.length} Knochen, ${height.toFixed(3)} m, ${(bytes / 1024).toFixed(0)} KB  (Bind-Abweichung ${poseErr.toExponential(1)}, UV ${uvMin.toFixed(2)}…${uvMax.toFixed(2)})`);
  return { dir, height };
}

// ─────────────────────────────────────────────────────────── Texturen ──

async function buildTextures(fig) {
  const dir = join(OUT, fig.id);
  mkdirSync(dir, { recursive: true });
  const tga = (name) => readTGA(fetchRaw(REPO, COMMIT, `${fig.dir}/Textures/${fig.tex}_${name}.tga`));
  const raw = (t, ch = t.channels) => ({ raw: { width: t.width, height: t.height, channels: ch } });
  for (const part of ['body', 'head']) {
    const c = tga(`${part}_color`);
    await sharp(c.data, raw(c)).png({ compressionLevel: 6 }).toFile(join(dir, `${part}-color.png`));
    const nm = tga(`${part}_normal`);
    await sharp(nm.data, raw(nm)).png({ compressionLevel: 6 }).toFile(join(dir, `${part}-normal.png`));
    // Glanz (hell = glänzend) → Rauheit. Stoff und Haut sind in den Originalen sehr dunkel (matt);
    // Metallteile und Augen hell. Wurzel-Kennlinie, damit Leder und Haut nicht stumpf wirken.
    const sp = tga(`${part}_specular`);
    const rough = Buffer.alloc(sp.width * sp.height);
    for (let i = 0, o = 0; i < rough.length; i++, o += sp.channels) {
      const lum = (sp.data[o] * 0.3 + sp.data[o + 1] * 0.59 + sp.data[o + 2] * 0.11) / 255;
      rough[i] = Math.round(255 * Math.min(0.96, Math.max(0.18, 0.95 - Math.sqrt(lum) * 0.95)));
    }
    await sharp(rough, { raw: { width: sp.width, height: sp.height, channels: 1 } }).png({ compressionLevel: 6 }).toFile(join(dir, `${part}-rough.png`));
  }
  if (fig.hair === false) { console.log(`  Texturen ${fig.id}: Körper, Kopf (Farbe, Normale, Rauheit)`); return; }
  // Haar: Farbe und Deckkraft trennen. Die Farbe wird über den Rand hinaus aufgefüllt, sonst
  // zieht die Verkleinerung das Grau des Hintergrunds in die Haarspitzen.
  const h = tga('opacity_color');
  if (h.channels !== 4) throw new Error(`${fig.name}: Haartextur ohne Deckkraft`);
  const w = h.width, hh = h.height, N = w * hh;
  const alpha = Buffer.alloc(N);
  const rgb = new Float32Array(N * 3), wt = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = h.data[i * 4 + 3] / 255; alpha[i] = h.data[i * 4 + 3]; wt[i] = a; for (let k = 0; k < 3; k++) rgb[i * 3 + k] = h.data[i * 4 + k] * a; }
  // Auffüllen: wiederholt gewichtete Mittel der Nachbarn in leere Pixel schreiben
  const filled = Uint8Array.from(wt, (x) => (x > 0.05 ? 1 : 0));
  const col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) if (filled[i]) for (let k = 0; k < 3; k++) col[i * 3 + k] = rgb[i * 3 + k] / wt[i];
  for (let pass = 0; pass < 24; pass++) {
    const add = [];
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (filled[i]) continue;
      let r = 0, g = 0, b = 0, c = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= hh) continue;
        const j = yy * w + xx;
        if (filled[j]) { r += col[j * 3]; g += col[j * 3 + 1]; b += col[j * 3 + 2]; c++; }
      }
      if (c) add.push(i, r / c, g / c, b / c);
    }
    if (!add.length) break;
    for (let a = 0; a < add.length; a += 4) { const i = add[a]; filled[i] = 1; col[i * 3] = add[a + 1]; col[i * 3 + 1] = add[a + 2]; col[i * 3 + 2] = add[a + 3]; }
  }
  // Rest (weit weg vom Haar): mittlere Haarfarbe
  let mr = 0, mg = 0, mb = 0, mc = 0;
  for (let i = 0; i < N; i++) if (wt[i] > 0.5) { mr += col[i * 3]; mg += col[i * 3 + 1]; mb += col[i * 3 + 2]; mc++; }
  mr /= mc || 1; mg /= mc || 1; mb /= mc || 1;
  const out = Buffer.alloc(N * 3);
  for (let i = 0; i < N; i++) { const f = filled[i]; out[i * 3] = f ? col[i * 3] : mr; out[i * 3 + 1] = f ? col[i * 3 + 1] : mg; out[i * 3 + 2] = f ? col[i * 3 + 2] : mb; }
  await sharp(out, { raw: { width: w, height: hh, channels: 3 } }).png({ compressionLevel: 6 }).toFile(join(dir, 'hair-color.png'));
  await sharp(alpha, { raw: { width: w, height: hh, channels: 1 } }).png({ compressionLevel: 6 }).toFile(join(dir, 'hair-alpha.png'));
  console.log(`  Texturen ${fig.id}: Körper, Kopf (Farbe, Normale, Rauheit), Haar (Farbe, Deckkraft)`);
}

// ────────────────────────────────────────────────────────── Bewegung ──

/** Knochen, deren Drehung gespeichert wird (Gesicht und Finger bleiben in ihrer Ruhestellung). */
const MOTION_BONES = /^Bip01(_Pelvis|_Spine\d?|_Neck|_Head|_[LR]_(Thigh|Calf|Foot|Toe0|Clavicle|UpperArm|Forearm|Hand))?$/;

function buildMotion(sex) {
  const json = {
    asset: { version: '2.0', generator: 'TERRA avatar-build (Bewegungen aus Microsoft Rocketbox, MIT)' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [], animations: [], accessors: [], bufferViews: [],
    extras: { terra: { motion: sex, source: `${REPO}/Assets/Animations`, commit: COMMIT, clips: {} } },
  };
  const chunks = [];
  const addAcc = (arr, type, componentType, extra = {}) => { chunks.push(arr); json.bufferViews.push({ byteLength: arr.byteLength }); json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: arr.length / { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], type, ...extra }); return json.accessors.length - 1; };
  let names = null, turn = null, total = 0;

  for (const def of CLIPS) {
    const file = fetchRaw(REPO, COMMIT, `Assets/Animations/${def.file.replace('{s}', sex)}.max.fbx`);
    const fbx = loadFBX(file);
    const clip = fbx.animations[0];
    const bones = collectBones(fbx).filter((b) => MOTION_BONES.test(b.name));
    if (!names) {
      // Skelett einmal ablegen (Ruhestellung des ersten Clips; die Figuren bringen ihre eigene mit)
      turn = facing(fbx);
      names = bones.map((b) => b.name);
      const index = new Map(bones.map((b, i) => [b, i]));
      bones.forEach((b, i) => { const node = nodeOf(b, turn, i === 0); const kids = b.children.filter((c) => index.has(c)).map((c) => index.get(c)); if (kids.length) node.children = kids; json.nodes.push(node); });
    }
    const track = (name, prop) => clip.tracks.find((t) => t.name === `${name}.${prop}`);
    const src = 30, frames0 = Math.round(clip.duration * src);         // Originalbilder ohne das doppelte Schlussbild
    const sampleQ = (t, name, out) => {
      const tr = track(name, 'quaternion'); const n = tr.times.length;
      const f = Math.min(n - 1, Math.max(0, t * src)), i0 = Math.floor(f), i1 = Math.min(n - 1, i0 + 1), a = f - i0;
      const q0 = new THREE.Quaternion().fromArray(tr.values, i0 * 4), q1 = new THREE.Quaternion().fromArray(tr.values, i1 * 4);
      return out.copy(q0).slerp(q1, a);
    };
    const sampleP = (t, name, out) => {
      const tr = track(name, 'position'); const n = tr.times.length;
      const f = Math.min(n - 1, Math.max(0, t * src)), i0 = Math.floor(f), i1 = Math.min(n - 1, i0 + 1), a = f - i0;
      return out.fromArray(tr.values, i0 * 3).lerp(new THREE.Vector3().fromArray(tr.values, i1 * 3), a);
    };
    // Vorwärtsweg: Bip01 läuft im FBX davon (Motion Extraction liegt als Hilfsobjekt daneben)
    const p0 = sampleP(0, 'Bip01', new THREE.Vector3()), p1 = sampleP(clip.duration, 'Bip01', new THREE.Vector3());
    const travel = p1.clone().sub(p0); travel.y = 0;
    const stride = travel.length() * SCALE, speed = stride / clip.duration;

    // Phase: Zyklen so drehen, dass Bild 0 der Moment ist, in dem der linke Fuß am weitesten vorn steht
    let shift = 0;
    if (def.gait) {
      const fwd = travel.clone().normalize();
      let best = -1e9;
      for (let f = 0; f < frames0; f++) {
        const t = f / src;
        for (const b of collectBones(fbx)) { const tq = track(b.name, 'quaternion'), tp = track(b.name, 'position'); if (tq) sampleQ(t, b.name, b.quaternion); if (tp) sampleP(t, b.name, b.position); }
        fbx.updateMatrixWorld(true);
        const hip = new THREE.Vector3().setFromMatrixPosition(fbx.getObjectByName('Bip01').matrixWorld);
        const l = new THREE.Vector3().setFromMatrixPosition(fbx.getObjectByName('Bip01_L_Foot').matrixWorld).sub(hip).dot(fwd);
        const r = new THREE.Vector3().setFromMatrixPosition(fbx.getObjectByName('Bip01_R_Foot').matrixWorld).sub(hip).dot(fwd);
        if (l - r > best) { best = l - r; shift = f; }
      }
    }
    const fps = def.fps || 30;
    const frames = def.gait ? Math.round(clip.duration * fps) : Math.round(clip.duration * fps) + 1;
    const dur = clip.duration;
    const timeOf = (f) => (def.gait ? (((f / fps) + shift / src) % dur) : Math.min(dur, f / fps));
    const times = Float32Array.from({ length: frames }, (_, f) => f / fps);
    const tAcc = addAcc(times, 'SCALAR', 5126, { min: [0], max: [times[frames - 1]] });
    const channels = [], samplers = [];
    const q = new THREE.Quaternion(), prev = new THREE.Quaternion(), v = new THREE.Vector3();
    names.forEach((name, bi) => {
      const out = new Int16Array(frames * 4);
      for (let f = 0; f < frames; f++) {
        sampleQ(timeOf(f), name, q);
        if (bi === 0) q.premultiply(turn);
        q.normalize();
        if (f > 0 && prev.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);     // gleiche Halbkugel: sauberes Überblenden
        prev.copy(q);
        out[f * 4] = Math.round(q.x * 32767); out[f * 4 + 1] = Math.round(q.y * 32767); out[f * 4 + 2] = Math.round(q.z * 32767); out[f * 4 + 3] = Math.round(q.w * 32767);
      }
      samplers.push({ input: tAcc, output: addAcc(out, 'VEC4', 5122, { normalized: true }), interpolation: 'LINEAR' });
      channels.push({ sampler: samplers.length - 1, target: { node: bi, path: 'rotation' } });
      total += out.byteLength;
    });
    // Hüfte: Höhe und seitliches Pendeln bleiben, der Vorwärtsweg wird abgezogen (Mittel der Höhe steht in extras)
    const root = new Float32Array(frames * 3);
    const fwd = travel.lengthSq() > 0 ? travel.clone().normalize() : new THREE.Vector3(0, 0, 1);
    let meanY = 0;
    for (let f = 0; f < frames; f++) {
      const t = timeOf(f);
      sampleP(t, 'Bip01', v).sub(p0);
      v.addScaledVector(fwd, -(stride / SCALE) * (t / dur));        // gleichmäßiger Vorwärtsweg heraus
      v.y += p0.y;
      v.multiplyScalar(SCALE).applyQuaternion(turn);
      root[f * 3] = v.x; root[f * 3 + 1] = v.y; root[f * 3 + 2] = v.z;
      meanY += v.y / frames;
    }
    samplers.push({ input: tAcc, output: addAcc(root, 'VEC3', 5126), interpolation: 'LINEAR' });
    channels.push({ sampler: samplers.length - 1, target: { node: 0, path: 'translation' } });
    total += root.byteLength;
    const info = { fps, frames, duration: round6(def.gait ? frames / fps : dur), loop: true, ...(def.gait ? { gait: true, speed: round6(speed), stride: round6(stride) } : {}), hip: round6(meanY), source: def.file.replace('{s}', sex) };
    json.animations.push({ name: def.name, channels, samplers, extras: info });
    json.extras.terra.clips[def.name] = info;
    console.log(`  ${sex}/${def.name.padEnd(9)} ${String(frames).padStart(4)} Bilder @${fps}  ${def.gait ? `Tempo ${speed.toFixed(2)} m/s, Schritt ${stride.toFixed(2)} m, Versatz ${shift}` : `${dur.toFixed(1)} s`}`);
  }
  json.extras.terra.bones = names;
  const bytes = writeGLB(join(OUT, `motion-${sex}`, 'motion.glb'), json, chunks);
  console.log(`✓ motion-${sex}: ${CLIPS.length} Clips, ${names.length} Knochen, ${(bytes / 1024).toFixed(0)} KB`);
}

// ─────────────────────────────────────────────────────────────── los ──

for (const fig of FIGURES) {
  if (only && only !== fig.id) continue;
  buildFigure(fig);
  if (!args.includes('--no-textures')) await buildTextures(fig);
}
if (!args.includes('--no-motion') && (!only || only.startsWith('motion'))) for (const sex of ['f', 'm']) buildMotion(sex);
console.log(`Fertig → ${OUT}\nWeiter mit: node tools/assets/fetch.mjs avatar`);
