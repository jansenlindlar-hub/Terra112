// Menschen aus der Bibliothek: geriggte Figuren (Microsoft Rocketbox, MIT) als GLB, Texturen als
// eigene JPEGs. Eine Figur wird einmal geladen (Vorlage) und beliebig oft aufgestellt (Instanz mit
// eigenem Skelett; Geometrie, Materialien und Texturen sind geteilt).

import { webe } from './stoffart.js';
import * as THREE from '../../vendor/three.min.js';
import { GLTFLoader } from '../../vendor/gltf-loader.js';
import { clone as cloneSkinned } from '../../vendor/skeleton-utils.js';
import { loadArea, loadBytes, loadTexture, getItem } from '../library/library.js';
import { isTouchDevice } from '../core/quality.js';
import { patchMaterial } from '../render/atmosphere.js';
import { figureById, FIGURES, menuOrder } from './figures.js';
import { buildRig, bindJoints, loadMotion, Animator } from './motion.js';
import { lebendesGesicht } from '../figur/gesicht.js';
import { beleuchtbar, verfeinere } from '../figur/licht.js';

const templates = new Map();   // id → Promise<Vorlage|null>
const _v = new THREE.Vector3();

/** Welche Figuren die Bibliothek tatsächlich enthält (für das Menü). */
export async function availableFigures() {
  await Promise.all([loadArea('avatar'), import('../figur/eigene.js').then((m) => m.geladen()).catch(() => null)]);
  return menuOrder(FIGURES.filter((f) => f.wesen || f.echt || f.eigen || getItem('avatar', f.id)));
}

/**
 * Vorlage einer Figur laden: Modell, Skelett-Rig, Bewegungen. Liefert null, wenn die Bibliothek
 * (oder diese Figur) fehlt – dann tritt die Ersatzfigur an ihre Stelle.
 */
export function loadFigure(id, lite = false) {
  const key = lite ? id + '#lite' : id;
  if (!templates.has(key)) templates.set(key, loadTemplate(id, lite).catch((err) => { console.info('[terra] Figur nicht geladen:', id, err?.message || err); return null; }));
  return templates.get(key);
}

/** Eine eigene Figur wurde verändert oder gelöscht: Beim nächsten Aufstellen wird sie neu geladen. Was schon steht, bleibt stehen; der Grafikspeicher der alten Fassung geht mit der letzten Figur, die sie noch trägt */
export function vergissFigur(id) { for (const k of [id, `${id}#lite`]) { const p = templates.get(k); templates.delete(k); p?.then((tpl) => { if (!tpl) return; tpl.vergessen = true; if (!tpl.nutzer) verwirf(tpl); }); } }
const BILDER = ['map', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'];
function verwirf(tpl) { for (const set of tpl.materials.values()) for (const m of set.list) { for (const k of BILDER) { const t = m[k]; if (!t) continue; t.dispose(); t.image?.close?.(); } m.dispose(); } tpl.materials.clear(); for (const m of Object.values(tpl.meshes)) m?.geometry.dispose(); }

/** lite: das leichte Modell nehmen, wenn die Figur eines mitbringt (fein gebaute Figuren: für Stufe „Sparsam“ und für die Figuren anderer). */
async function loadTemplate(id, lite = false) {
  // Eigene Figuren (figur/eigene.js) entstehen auf dem Gerät aus ihrer Beschreibung; Bilder kommen von dort, nicht aus der Bibliothek
  const eigen = /^ich-/.test(id) ? await import('../figur/eigene.js').then((m) => m.vorlage(id)) : null;
  const def = figureById(id);
  const [light, motion] = await Promise.all([lite && !eigen ? loadBytes('avatar', id, 'model-lite') : null, loadMotion(def.motion)]);
  const bytes = eigen?.bytes || light || await loadBytes('avatar', id, 'model');
  if (!bytes) return null;
  const gltf = await new Promise((resolve, reject) => new GLTFLoader().parse(bytes, '', resolve, reject));
  const scene = gltf.scene;
  const meshes = { body: null, head: null, hair: null, gear: null, glass: null };     // gear (Stiefel, Schnallen, Augen …) und glass (Brille: Fassung + durchsichtige Gläser) haben nur die fein gebauten Figuren
  scene.traverse((o) => { if (o.isSkinnedMesh) { const slot = o.material?.userData?.slot || o.material?.name; if (slot in meshes) { meshes[slot] = o; o.userData.slot = slot; } } });
  if (!meshes.body) throw new Error('Modell ohne Körper');
  const info = gltf.parser.json.extras?.terra || {};
  const rig = buildRig(scene); rig.spreiz = info.spreiz || 0;

  // Sohlen auf den Boden: Stand-Pose einnehmen und den tiefsten Punkt des Körpers suchen
  let groundOffset = 0;
  if (motion) {
    const anim = new Animator(rig, bindJoints(scene), motion, { seed: 0 });
    anim.idleT = 0;
    anim.update(0, { mode: 'idle', speed: 0 });
    scene.updateMatrixWorld(true);
    meshes.body.skeleton.update();
    let min = Infinity;
    // Sohlen können im Körper oder – bei Figuren mit eigenem Schuhwerk – im Zubehör liegen
    for (const part of [meshes.body, meshes.gear]) {
      if (!part) continue;
      const pos = part.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { if (pos.getY(i) > 0.25) continue; part.getVertexPosition(i, _v); if (_v.y < min) min = _v.y; }
    }
    if (Number.isFinite(min)) groundOffset = -min;
  }
  // Großzügige, feste Hüllkugel: die Pose ändert sich laufend, neu rechnen wäre teuer
  const sphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7);
  for (const m of Object.values(meshes)) if (m) { m.boundingSphere = sphere; m.geometry.boundingSphere = sphere; }
  return { id, def, scene, meshes, rig, motion, groundOffset, height: info.height || 1.75, info, materials: new Map(), bild: eigen?.bild || null };
}

/**
 * Grafikspeicher der Menschen freigeben (rund 86 MB je Figur), solange eine andere Gestalt unterwegs ist. Was im Arbeitsspeicher
 * liegt, bleibt: Taucht der Mensch wieder auf, lädt three.js die Bilder von selbst neu hoch.
 */
export function ruheFiguren() { for (const p of templates.values()) p.then((tpl) => { if (!tpl) return; if (tpl.bild) { /* eigene Figur: Ihre Bilder gibt es hier nur einmal, sie kommen aus dem Speicher des Geräts neu */ if (!tpl.nutzer) vergissFigur(tpl.id); return; } for (const set of tpl.materials.values()) for (const m of set.list) { for (const k of BILDER) m[k]?.dispose(); m.dispose(); } for (const m of Object.values(tpl.meshes)) m?.geometry.dispose(); }); }

// ───────────────────────────────────────────────────────── Materialien ──

/**
 * Materialien einer Figur, je Szene und Stufe einmal erzeugt und zwischen allen Instanzen geteilt.
 * @param {object} o { scene: 'world' | 'cosmos', level: 'full' | 'lite' | 'low', msaa: boolean }
 *   full: Farbe 1024 + Normale + Rauheit (eigene Figur ab "medium")
 *   lite: Farbe 512, ohne Normale (fremde Figuren, Passanten)
 *   low:  Farbe 512 auf einfacher Beleuchtung (Stufe "low")
 */
export function figureMaterials(tpl, o) {
  const key = `${o.scene}/${o.level}/${o.msaa ? 'a' : ''}`;
  if (tpl.materials.has(key)) return tpl.materials.get(key);
  const world = o.scene !== 'cosmos', full = o.level === 'full', low = o.level === 'low';
  const set = { night: 0, list: [] };
  // Auf Telefonen behalten nur Haut und Gesicht ihre 2048 Punkte; Relief, Rauheit, Haar und Zubehör sind mit 1024 nicht zu
  // unterscheiden und sparen rund 90 MB Grafikspeicher.
  const phone = isTouchDevice(), fine = /^(body|head)-color$/, tex = (slot, srgb) => (tpl.bild ? (s, o) => tpl.bild(s, o) : (s, o) => loadTexture('avatar', tpl.id, s, o))(slot, { srgb, flipY: false, repeat: false, anisotropy: full ? 8 : 4, max: phone && !fine.test(slot) ? 1024 : 0 });
  for (const slot of ['body', 'head', 'hair', 'gear', 'glass']) {
    if (!tpl.meshes[slot]) continue;
    const mat = low
      ? new THREE.MeshLambertMaterial({ color: 0xffffff })
      : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: slot === 'body' ? 0.86 : slot === 'hair' ? (tpl.info.hairRough ?? 0.62) : 0.6, metalness: 0, envMapIntensity: 0.85 });
    mat.name = `${tpl.id}-${slot}`;
    if (tpl.meshes[slot].geometry.attributes.color) mat.vertexColors = true;     // eigene Figuren: Schatten in der Tiefe des Haars, weicher Haaransatz
    if (slot === 'hair') {
      if (!low && Number.isFinite(tpl.info.hairEnv)) mat.envMapIntensity = tpl.info.hairEnv;     // schwarzes Haar: der Himmel soll sich kaum spiegeln
      mat.side = THREE.DoubleSide; mat.alphaTest = 0.42;
      if (o.msaa) mat.alphaToCoverage = true;
      mat.shadowSide = THREE.DoubleSide;
    }
    if (slot === 'glass') {
      // Brille: ein Material für Fassung und Gläser – die Deckkraft steht in einem eigenen Bild (Fassung deckend, Gläser getönt)
      mat.transparent = true; mat.depthWrite = false; mat.side = THREE.DoubleSide;
      if (!low) { mat.roughness = 0.2; mat.envMapIntensity = 1.1; }
      tex('glass-alpha', false).then((t) => { if (t) { mat.alphaMap = t; mat.needsUpdate = true; } });
    }
    if (tpl.bild && slot === 'body' && !low) webe(mat, world); else if (world) patchMaterial(mat, { key: `terra-human-${low ? 'lite' : 'pbr'}` });
    if (tpl.info.mimik && !low && (slot === 'head' || (slot === 'hair' && tpl.meshes.hair.geometry.attributes._strang))) verfeinere(mat, slot === 'head' ? 'haut' : 'haar');
    if (world && !low) beleuchtbar(mat);
    const done = () => { mat.needsUpdate = true; };
    set[slot] = mat; set.list.push(mat);
    const small = full || slot === 'glass' ? '' : '-s';
    mat.userData.ready = tex(`${slot}-color${small}`, true).then((t) => {
      if (!t) return;
      mat.map = t;
      // nachts ein Hauch Eigenlicht, damit die Figur lesbar bleibt (Stärke über setNight)
      if (world) { mat.emissiveMap = t; mat.emissive.set(0xffffff); mat.emissiveIntensity = 0; }
      done();
    });
    if (slot === 'hair') tex(`hair-alpha${small}`, false).then((t) => { if (t) { mat.alphaMap = t; done(); } });
    // fein gebaute Figuren bringen ein Relief der Haarsträhnen mit
    if (slot === 'hair' && full && tpl.info.hairNormal) tex('hair-normal', false).then((t) => { if (t) { mat.normalMap = t; mat.normalScale.set(0.7, -0.7); done(); } });
    else if (full || slot === 'glass') {
      // Rocketbox-Normalen: Grün zeigt im Bild nach oben; mit UV-Ursprung oben links heißt das −1 (wie GLTFLoader)
      tex(`${slot}-normal`, false).then((t) => { if (t) { mat.normalMap = t; mat.normalScale.set(1, -1); done(); } });
      // Rauheit (Grün); Figuren mit der Angabe orm tragen im selben Bild auch Metall (Blau) – Goldpaspeln, Schnallen
      const orm = Array.isArray(tpl.info.orm) && tpl.info.orm.includes(slot);
      tex(`${slot}-rough`, false).then((t) => { if (t) { mat.roughnessMap = t; mat.roughness = 1; if (orm) { mat.metalnessMap = t; mat.metalness = 1; } done(); } });
    }
  }
  set.ready = Promise.all(set.list.map((m) => m.userData.ready));
  /** Nacht 0…1: schwaches Eigenlicht der Figur; lamp: Laternenlicht an ihrem Ort (0…), white: dessen Farbe (0 warm, 1 weiß). */
  set.setNight = (n, lamp = 0, white = 0.3) => {
    const k = n * (0.07 + 0.42 * Math.min(1.2, lamp)); if (Math.abs(set.night - k) < 0.004) return; set.night = k; const w = lamp > 0.02 ? Math.min(1, lamp * 2) : 0;
    for (const m of set.list) if (m.emissiveMap) { m.emissiveIntensity = k; m.emissive.setRGB(1, 1 - w * (0.32 - 0.24 * white), 1 - w * (0.62 - 0.55 * white)); }
  };
  tpl.materials.set(key, set);
  return set;
}

// ──────────────────────────────────────────────────────────── Instanz ──

/**
 * Eine Figur aufstellen.
 * @param {object} o { scene, level, msaa, shadow, cull, seed, geometries: { body, head, hair } (optional, ersetzt die Geometrie) }
 * @returns {{ object: THREE.Object3D, joints, animator, materials, meshes, bone(name) }}
 */
export function instantiate(tpl, o) {
  const object = cloneSkinned(tpl.scene);
  const materials = figureMaterials(tpl, o);
  const meshes = {};
  object.traverse((n) => {
    if (!n.isSkinnedMesh) return;
    const slot = n.userData.slot;
    meshes[slot] = n;
    if (o.geometries?.[slot]) n.geometry = o.geometries[slot];     // z. B. mit flachgedrückter Kapuze unter dem Jetpack
    n.material = materials[slot];
    n.castShadow = o.shadow !== false && slot !== 'glass'; n.receiveShadow = false;
    if (slot === 'glass') n.renderOrder = 3;
    n.boundingSphere = tpl.meshes[slot].boundingSphere;
    if (o.cull === false) n.frustumCulled = false;
  });
  const joints = bindJoints(object);
  const animator = new Animator(tpl.rig, joints, tpl.motion, { groundOffset: tpl.groundOffset, seed: o.seed });
  const face = o.face === false && !tpl.info.mimik ? null : tpl.info.mimik ? lebendesGesicht(object, o.seed) : makeFace(object, o.seed, tpl.info.blink);
  tpl.nutzer = (tpl.nutzer || 0) + 1; let weg = false; const frei = () => { if (weg) return; weg = true; if (--tpl.nutzer <= 0 && tpl.vergessen) verwirf(tpl); };
  return { object, joints, animator, materials, meshes, face, frei, bone: (name) => object.getObjectByName(name) };
}

/**
 * Lidschlag und kleine Augenbewegungen über die Gesichtsknochen des Skeletts.
 * Der Kopfknochen des Biped hat lokal +X nach oben, +Y nach vorn, +Z nach links: Das Oberlid
 * fährt also entlang −X zu; die Augen drehen um X (seitlich) und Z (auf/ab).
 */
function makeFace(object, seed = Math.random() * 10, blink = null) {
  // Weg des Oberlids im Kopfraum: [abwärts, nach vorn] in Metern. Figuren mit kugeligem Augapfel (MakeHuman)
  // brauchen den Schritt nach vorn, sonst taucht das Lid in den Augapfel ein.
  const lidDown = blink ? blink[0] : 0.0098, lidOut = blink ? blink[1] || 0 : 0, lidRest0 = blink ? blink[2] || 0 : 0;   // [2]: Lid in Ruhe etwas gesenkt (0…1)
  const lids = ['Bip01_LEyeBlinkTop', 'Bip01_REyeBlinkTop'].map((n) => object.getObjectByName(n)).filter(Boolean);
  const eyes = ['Bip01_LEye', 'Bip01_REye'].map((n) => object.getObjectByName(n)).filter(Boolean);
  const lidRest = lids.map((b) => b.position.clone()), eyeRest = eyes.map((b) => b.quaternion.clone());
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  const face = {
    blink: 0,                       // 0 = offen, 1 = zu
    next: 1.2 + (seed % 3.1), since: 9, gazeT: 0, gx: 0, gy: 0, tx: 0, ty: 0,
    update(dt) {
      face.next -= dt; face.since += dt;
      if (face.next < 0) { face.next = 2.4 + Math.random() * 4.6; face.since = 0; }
      // zu in 70 ms, auf in 130 ms
      const s = face.since;
      face.blink = s < 0.07 ? s / 0.07 : s < 0.2 ? 1 - (s - 0.07) / 0.13 : 0;
      lids.forEach((b, i) => { b.position.copy(lidRest[i]); const c = lidRest0 + (1 - lidRest0) * face.blink; b.position.x -= lidDown * c; b.position.y += lidOut * c; });
      // der Blick springt in kleinen Sätzen
      face.gazeT -= dt;
      if (face.gazeT < 0) { face.gazeT = 0.7 + Math.random() * 2.6; face.tx = (Math.random() - 0.5) * 0.26; face.ty = (Math.random() - 0.5) * 0.1; }
      const k = Math.min(1, dt * 20);
      face.gx += (face.tx - face.gx) * k; face.gy += (face.ty - face.gy) * k;
      qa.setFromAxisAngle(X, face.gx); qb.setFromAxisAngle(Z, face.gy);
      eyes.forEach((b, i) => { b.quaternion.copy(eyeRest[i]).premultiply(qb).premultiply(qa); });
    },
  };
  return face;
}
