#!/usr/bin/env node
// Raumanzug für TERRA bauen – aus dem NASA-Modell „Extravehicular Mobility Unit“ (gemeinfrei).
//
//   npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions draco3dgltf meshoptimizer
//   node tools/assets/scripts/avatar-suit.mjs
//   node tools/assets/fetch.mjs avatar
//
// Das Original (github.com/nasa/NASA-3D-Resources, fester Commit) ist ein starres Modell des
// Shuttle-Raumanzugs mit Manövriereinheit (MMU): 343 000 Dreiecke, Draco-gepackt, in 25 Teilen,
// einige davon doppelt übereinander. Dieses Skript
//   1. packt Draco aus (die App selbst lädt kein Draco),
//   2. wirft Doppeltes und Unsichtbares weg (zweite Lampen- und Turmsätze, Kopf im Helm),
//   3. entfernt alle Texturen – das sind Flagge, Missionsabzeichen und Beschriftung; die Flächen
//      bleiben als schlichter Stoff (keine Flaggen, keine Behördenlogos in TERRA),
//   4. fasst die Teile zu wenigen Rollen zusammen (Stoff, Lack, Metall, Visier, Streifen, Gurt, Lampe),
//      die die App mit eigenen Materialien belegt,
//   5. vereinfacht jede Rolle (meshoptimizer) auf zusammen rund 22 000 Dreiecke (und 7 000 für "low"),
//   6. stellt das Modell in TERRAs Achsen: Meter, +Y oben, +Z vorn, Ursprung in der Körpermitte.

import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { cacheDir, fetchRaw, packageDir } from './avatar-lib.mjs';

const REPO = 'nasa/NASA-3D-Resources';
const COMMIT = '11ebb4ee043715aefbba6aeec8a61746fad67fa7';
const FILE = '3D Models/Extravehicular Mobility Unit/Extravehicular Mobility Unit.glb';
const OUT = join(cacheDir, 'avatar-build', 'space-suit');

const mod = async (name, file) => import(pathToFileURL(join(packageDir(name), file)).href);
const { NodeIO, Document } = await mod('@gltf-transform/core', 'dist/index.js');
const { ALL_EXTENSIONS } = await mod('@gltf-transform/extensions', 'dist/index.js');
const { weldPrimitive, simplifyPrimitive, compactPrimitive } = await mod('@gltf-transform/functions', 'dist/index.js');
const { MeshoptSimplifier } = await mod('meshoptimizer', 'meshopt_simplifier.js');
const draco3d = (await mod('draco3dgltf', 'draco3dgltf.js')).default;

// Teil des Originals (Reihenfolge der Primitives) → Rolle. null = weglassen.
const ROLES = [
  'fabric', 'metal', 'fabric', 'hard', 'metal', 'hard', null /* Turm mit Flagge, doppelt */, 'metal', null /* Turm doppelt */, 'stripe',
  'fabric', 'metal' /* Schild ohne Beschriftung */, 'metal', 'visor', 'metal', 'tether', 'lamp', 'lens', null /* Kopf im Helm */, 'fabric',
  'fabric' /* Abzeichen, jetzt blank */, 'fabric' /* Flagge, jetzt blank */, 'hard' /* Visierhaube */, null, null,
];
// Zieldreiecke je Rolle: [mittel/hoch, niedrig]
const TARGET = { fabric: [15500, 5200], hard: [1900, 1300], metal: [3200, 900], visor: [520, 420], stripe: [420, 160], tether: [520, 140], lamp: [260, 96], lens: [130, 48] };
// zulässiger Fehler als Anteil der Ausdehnung der Rolle: [mittel/hoch, niedrig] – Kleinteile dürfen grob werden
const ERROR = { fabric: [0.006, 0.02], hard: [0.006, 0.01], metal: [0.008, 0.04], visor: [0.006, 0.006], stripe: [0.01, 0.04], tether: [0.03, 0.1], lamp: [0.08, 0.2], lens: [0.08, 0.2] };

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
const src = await io.read(fetchRaw(REPO, COMMIT, FILE));
await MeshoptSimplifier.ready;
const node = src.getRoot().listNodes().find((n) => n.getMesh());
const M = node.getWorldMatrix();
const prims = node.getMesh().listPrimitives();
if (prims.length !== ROLES.length) throw new Error(`Unerwarteter Aufbau des Originals: ${prims.length} Teile statt ${ROLES.length}`);

// ── 1. Dreiecke je Rolle sammeln, in Weltlage; Inseln, die schon einmal da waren, auslassen
const apply = (x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
const rot = (x, y, z) => [M[0] * x + M[4] * y + M[8] * z, M[1] * x + M[5] * y + M[9] * z, M[2] * x + M[6] * y + M[10] * z];
const soup = {};       // Rolle → { P: [], N: [] }
const seenIslands = new Set(), seenTris = new Set();
let dropped = 0, kept = 0;
prims.forEach((p, pi) => {
  const role = ROLES[pi];
  if (!role) return;
  const pos = p.getAttribute('POSITION').getArray(), nor = p.getAttribute('NORMAL').getArray(), idx = p.getIndices().getArray();
  const key = (i) => `${Math.round(pos[i * 3] * 1e4)},${Math.round(pos[i * 3 + 1] * 1e4)},${Math.round(pos[i * 3 + 2] * 1e4)}`;
  const vid = new Map(), ids = new Int32Array(pos.length / 3);
  for (let i = 0; i < ids.length; i++) { const k = key(i); if (!vid.has(k)) vid.set(k, vid.size); ids[i] = vid.get(k); }
  const parent = Int32Array.from({ length: vid.size }, (_, i) => i);
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  for (let t = 0; t < idx.length; t += 3) { parent[find(ids[idx[t]])] = find(ids[idx[t + 1]]); parent[find(ids[idx[t + 1]])] = find(ids[idx[t + 2]]); }
  const islands = new Map();
  for (let t = 0; t < idx.length; t += 3) { const r = find(ids[idx[t]]); if (!islands.has(r)) islands.set(r, []); islands.get(r).push(t); }
  const out = (soup[role] ||= { P: [], N: [] });
  for (const tris of islands.values()) {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const t of tris) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) { const v = pos[idx[t + c] * 3 + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
    const sig = `${tris.length}|${mn.map((v) => v.toFixed(3))}|${mx.map((v) => v.toFixed(3))}`;
    if (seenIslands.has(sig)) { dropped += tris.length; continue; }
    seenIslands.add(sig);
    for (const t of tris) {
      const tk = [key(idx[t]), key(idx[t + 1]), key(idx[t + 2])].sort().join('|');
      if (seenTris.has(tk)) { dropped++; continue; }
      seenTris.add(tk);
      for (let c = 0; c < 3; c++) { const i = idx[t + c]; out.P.push(...apply(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])); out.N.push(...rot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2])); }
      kept++;
    }
  }
});

// ── 2. Achsen: Das Original schaut nach −Z; Ursprung in die Mitte der Hülle
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (const s of Object.values(soup)) for (let i = 0; i < s.P.length; i++) { const k = i % 3; if (s.P[i] < mn[k]) mn[k] = s.P[i]; if (s.P[i] > mx[k]) mx[k] = s.P[i]; }
const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
for (const s of Object.values(soup)) for (let i = 0; i < s.P.length; i += 3) {
  s.P[i] = -(s.P[i] - c[0]); s.P[i + 1] -= c[1]; s.P[i + 2] = -(s.P[i + 2] - c[2]);
  s.N[i] = -s.N[i]; s.N[i + 2] = -s.N[i + 2];
}
const size = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]];

// ── 3. je Stufe ein GLB: Rollen als Materialien, verschweißt und vereinfacht
async function write(level, file) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const mesh = doc.createMesh('space-suit');
  let total = 0;
  const parts = {};
  for (const [role, s] of Object.entries(soup)) {
    const n = s.P.length / 3;
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(s.P)).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(s.N)).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from({ length: n }, (_, i) => i)).setBuffer(buffer))
      .setMaterial(doc.createMaterial(role).setExtras({ role }).setRoughnessFactor(0.8).setMetallicFactor(0));
    weldPrimitive(prim, {});
    const before = prim.getIndices().getCount() / 3, target = TARGET[role][level];
    if (before > target) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: target / before, error: ERROR[role][level], lockBorder: false });
    // Kleinteile aus vielen getrennten Inseln (Lampen, Gurte) gibt der sorgfältige Vereinfacher nicht her –
    // dort zählt nur noch die grobe Form: zweiter Durchgang ohne Rücksicht auf die Topologie.
    if (prim.getIndices().getCount() / 3 > target * 1.6) {
      const [sloppy] = MeshoptSimplifier.simplifySloppy(new Uint32Array(prim.getIndices().getArray()), prim.getAttribute('POSITION').getArray(), 3, null, target * 3, 0.35);
      prim.getIndices().setArray(sloppy);
    }
    compactPrimitive(prim);
    const after = prim.getIndices().getCount() / 3;
    const idx = prim.getIndices();
    if (prim.getAttribute('POSITION').getCount() < 65536) idx.setArray(new Uint16Array(idx.getArray()));
    mesh.addPrimitive(prim);
    parts[role] = after; total += after;
  }
  doc.createScene('space-suit').addChild(doc.createNode('space-suit').setMesh(mesh));
  doc.getRoot().getAsset().generator = 'TERRA avatar-suit (aus NASA 3D Resources, gemeinfrei)';
  doc.getRoot().setExtras({ terra: { suit: 'emu', source: `${REPO}/${FILE}`, commit: COMMIT, units: 'm', up: '+Y', front: '+Z', origin: 'center', size: size.map((v) => +v.toFixed(3)), triangles: total, parts } });
  mkdirSync(OUT, { recursive: true });
  await io.setVertexLayout('separate').write(join(OUT, file), doc);    // getrennte Attribute: einfacher zu lesen als verschachtelte
  console.log(`✓ ${file}: ${total} Dreiecke`, JSON.stringify(parts));
}
console.log(`Original: ${prims.reduce((a, p) => a + p.getIndices().getCount() / 3, 0)} Dreiecke; behalten ${kept}, Doppeltes/Unsichtbares verworfen ${dropped}; Hülle ${size.map((v) => v.toFixed(2)).join(' × ')} m`);
await write(0, 'model.glb');
await write(1, 'model-low.glb');
console.log(`Fertig → ${OUT}\nWeiter mit: node tools/assets/fetch.mjs avatar`);
