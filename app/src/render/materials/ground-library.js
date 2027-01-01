// Bodenbibliothek zur Laufzeit: die Foto-Materialien des Bodens als zwei Texturstapel.
//
// Die Bibliothek (assets/library/ground, siehe docs/ground.md) wird erst beim Landen geholt und
// im Hintergrund gepackt (ground-pack.js, wenn möglich in einem Worker). Bis sie da ist – oder
// wenn sie fehlt – zeigt der Boden-Shader seine prozedurale Darstellung; danach blendet
// uGroundLib die Fotos ein. Alle Bodenkacheln teilen sich diese Uniforms.
//
// Zwei Stapel (sampler2DArray) statt vieler Einzeltexturen: Telefone haben nur 16 Textur-
// Einheiten, und so kostet jedes Material genau zwei Abfragen. Größe je Stufe:
//   medium  Farbe 768 px, Relief 512 px  (rund 64 MB mit Mipmaps – weniger als 14 Texturen zu 1024)
//   high    Farbe 1024 px, Relief 1024 px
//   low     keine Bibliothek, der Shader bleibt prozedural
// Liest das Gerät gepackte Bilder (library/gepackt.js, iPhone), kommen beide Stapel auf jeder Stufe mit vollen 1024 px und brauchen zusammen 21 MB. Dann packt auch kein Worker.

import * as THREE from '../../../vendor/three.min.js';
import { loadArea, fileUrl, loadTexture } from '../../library/library.js';
import { packung, packStapel, holeGepackt, legeGepackt } from '../../library/gepackt.js';
import { nextFrame } from './city-library.js';

export const GROUND_LAYERS = 14;
/** Lagen der Stapel – wie meta.layer in tools/assets/sources/ground.json. */
export const LAYER = { asphalt: 0, asphaltWorn: 1, pavers: 2, cobble: 3, concrete: 4, gravel: 5, ballast: 6, lawn: 7, meadow: 8, forest: 9, soil: 10, sand: 11, rock: 12, snow: 13 };
const SIZES = { medium: [768, 512], high: [1024, 1024] };

function stack(data, size, depth, srgb, anisotropy) {
  const t = new THREE.DataArrayTexture(data, size, size, depth);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = size > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = size > 1;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}
const blank = () => stack(new Uint8Array([128, 128, 128, 255]), 1, 1, false, 1);
function flat() {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
}
const vec4s = (x, y, z, w) => Array.from({ length: GROUND_LAYERS }, () => new THREE.Vector4(x, y, z, w));

export const groundLib = {
  /** 'idle' | 'loading' | 'ready' | 'missing' */
  state: 'idle',
  sizes: null,
  uniforms: {
    tGroundColor: { value: blank() },     // rgb Farbe (sRGB), a Höhe
    tGroundNR: { value: blank() },        // rg Normale, b Rauheit, a Verdeckung
    uGroundLib: { value: 0 },             // 0 = prozedural, 1 = Fotos
    tWaterN: { value: flat() },           // Wellen-Normalen (kachelnd)
    uLayerScale: { value: vec4s(0.3, 0.3, 0, 0) },      // xy Wiederholungen je Meter, z = 1 bei gebautem Muster (Pflaster)
    uLayerAvg: { value: vec4s(0.2, 0.2, 0.2, 0.8) },    // rgb mittlere Farbe (linear), a mittlere Rauheit
    uLayerGain: { value: Array.from({ length: GROUND_LAYERS }, () => new THREE.Vector3(1, 1, 1)) },   // Farbkorrektur je Material (meta.gain)
    uVegTint: { value: new THREE.Vector3(1, 1, 1) },    // Gras je Jahreszeit
    uForestTint: { value: new THREE.Vector4(1, 1, 1, 0) },   // Waldboden: Zielfarbe, a = wie stark umgefärbt wird
    uCropGrain: { value: new THREE.Vector3(0.5, 0.4, 0.16) },
    uCropGreen: { value: new THREE.Vector3(0.13, 0.27, 0.05) },
    uCropBare: { value: 0.3 },            // Anteil offener Äcker
    uCanopy: { value: new THREE.Vector4(0.035, 0.075, 0.02, 1) },   // Kronendach von oben je Jahreszeit; a = wie dicht (im Winter kahl)
    uSnowLine: { value: 2800 },           // m – darüber liegt dauerhaft Schnee
  },
};

let generation = 0;

/** Farben, die von der Jahreszeit abhängen (0 Winter … 3 Herbst), und die Schneegrenze des Ortes. */
export function setGroundSeason(season, lat) {
  const u = groundLib.uniforms;
  u.uVegTint.value.fromArray([[0.98, 0.9, 0.72], [0.95, 1.1, 0.82], [1, 1, 1], [1.08, 0.98, 0.78]][season] || [1, 1, 1]);
  // Das Waldboden-Foto zeigt Herbstlaub; im Frühling und Sommer wird es zu dunklem Mulch umgefärbt.
  u.uForestTint.value.fromArray([[1.22, 1.14, 0.98, 0], [0.105, 0.085, 0.05, 0.7], [0.1, 0.082, 0.05, 0.75], [1.12, 1.02, 0.9, 0]][season] || [1, 1, 1, 0]);
  u.uCropGrain.value.fromArray([[0.2, 0.165, 0.1], [0.15, 0.3, 0.07], [0.5, 0.4, 0.17], [0.36, 0.3, 0.16]][season] || [0.5, 0.4, 0.17]);
  u.uCropGreen.value.fromArray([[0.12, 0.15, 0.07], [0.14, 0.3, 0.06], [0.12, 0.25, 0.05], [0.2, 0.23, 0.07]][season] || [0.12, 0.25, 0.05]);
  u.uCropBare.value = [0.6, 0.35, 0.22, 0.45][season] ?? 0.3;
  u.uCanopy.value.fromArray([[0.105, 0.088, 0.072, 0.5], [0.055, 0.105, 0.028, 1], [0.034, 0.072, 0.02, 1], [0.15, 0.095, 0.03, 1]][season] || [0.034, 0.072, 0.02, 1]);
  if (season === 0 && Math.abs(lat) > 56) u.uCanopy.value.set(0.025, 0.05, 0.022, 0.9);   // Nadelwald bleibt grün
  // grobe Faustregel: am Äquator um 5000 m, bei 46° knapp 2800 m, jenseits von 78° auf Meereshöhe
  u.uSnowLine.value = 5000 * Math.max(0, Math.min(1, 1 - (Math.abs(lat) - 20) / 58));
}

async function packer() {
  try {
    const worker = new Worker(new URL('./ground-pack-worker.js', import.meta.url), { type: 'module' });
    const usable = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Worker antwortet nicht')), 6000);
      worker.onerror = (e) => { clearTimeout(timer); reject(new Error(e.message || 'Worker-Fehler')); };
      worker.onmessage = (ev) => { clearTimeout(timer); resolve(!!ev.data.offscreen); };
      worker.postMessage({});
    }).catch(() => false);
    if (!usable) { worker.terminate(); throw new Error('kein Worker'); }
    const pending = new Map();
    let id = 0;
    worker.onerror = (e) => { for (const p of pending.values()) p.reject(new Error(e.message || 'Worker-Fehler')); pending.clear(); };
    worker.onmessage = (ev) => {
      const p = pending.get(ev.data.id);
      pending.delete(ev.data.id);
      if (p) (ev.data.error ? p.reject(new Error(ev.data.error)) : p.resolve(ev.data));
    };
    const pack = (urls, sizeC, sizeN) => new Promise((resolve, reject) => { pending.set(++id, { resolve, reject }); worker.postMessage({ id, urls, sizeC, sizeN }); });
    pack.close = () => worker.terminate();
    return pack;
  } catch {
    // Kein Modul-Worker: im Hauptthread packen, mit Pausen, damit das Bild nicht stockt.
    const { packMaterial } = await import('./ground-pack.js');
    const pack = async (urls, sizeC, sizeN) => { await new Promise((r) => setTimeout(r, 40)); return packMaterial(urls, sizeC, sizeN); };
    pack.close = () => {};
    return pack;
  }
}

/** Gepackt: Farbe und Form liegen fertig in einer Datei je Material, mit allen Verkleinerungen */
async function loadPacked(renderer, items, anisotropy, token) {
  const u = groundLib.uniforms, waves = await loadTexture('ground', 'water-normal', 'normal', { anisotropy: Math.min(4, anisotropy) }); if (token !== generation) return;
  const color = packStapel(renderer, 1024, GROUND_LAYERS, 6, anisotropy, THREE.RepeatWrapping, true), nr = packStapel(renderer, 1024, GROUND_LAYERS, 5, anisotropy);
  try {
    for (const it of items) {
      const L = it.meta.layer, [c, n] = await holeGepackt(fileUrl('ground', it.id, 'a')); if (token !== generation) { color.dispose(); nr.dispose(); return; }
      legeGepackt(renderer, color, L, c); legeGepackt(renderer, nr, L, n); const s = it.meta.scale || [3, 3];
      u.uLayerScale.value[L].set(1 / s[0], 1 / s[1], it.meta.structured ? 1 : 0, 0); u.uLayerAvg.value[L].fromArray(it.files.a.mittel); u.uLayerGain.value[L].fromArray(it.meta.gain || [1, 1, 1]); await nextFrame();
    }
  } catch (e) { color.dispose(); nr.dispose(); throw e; }
  if (token !== generation) { color.dispose(); nr.dispose(); return; }
  if (waves) u.tWaterN.value = waves; u.tGroundColor.value.dispose(); u.tGroundNR.value.dispose(); u.tGroundColor.value = color; u.tGroundNR.value = nr; groundLib.state = 'ready';
}

async function load([sizeC, sizeN], anisotropy, token, renderer) {
  const manifest = await loadArea('ground');
  if (!manifest) throw new Error('assets/library/ground fehlt');
  const items = manifest.items.filter((it) => Number.isInteger(it.meta?.layer) && it.meta.layer >= 0 && it.meta.layer < GROUND_LAYERS && it.files?.color && it.files?.normal && it.files?.arh);
  if (new Set(items.map((it) => it.meta.layer)).size < GROUND_LAYERS) throw new Error('Bodenmaterialien unvollständig');
  const u = groundLib.uniforms;
  if (renderer && packung(renderer) && items.every((it) => it.files.a?.mittel)) { await loadPacked(renderer, items, anisotropy, token); return; }
  const bytesC = sizeC * sizeC * 4, bytesN = sizeN * sizeN * 4;
  const colorData = new Uint8Array(GROUND_LAYERS * bytesC), nrData = new Uint8Array(GROUND_LAYERS * bytesN);
  const pack = await packer();
  try {
    let next = 0;
    const lane = async () => {
      while (next < items.length && token === generation) {
        const it = items[next++], L = it.meta.layer;
        const r = await pack({ color: fileUrl('ground', it.id, 'color'), normal: fileUrl('ground', it.id, 'normal'), arh: fileUrl('ground', it.id, 'arh') }, sizeC, sizeN);
        if (token !== generation) return;
        colorData.set(r.color, L * bytesC);
        nrData.set(r.nr, L * bytesN);
        const s = it.meta.scale || [3, 3];
        u.uLayerScale.value[L].set(1 / s[0], 1 / s[1], it.meta.structured ? 1 : 0, 0);
        u.uLayerAvg.value[L].set(r.avg[0], r.avg[1], r.avg[2], r.rough);
        u.uLayerGain.value[L].fromArray(it.meta.gain || [1, 1, 1]);
      }
    };
    await Promise.all([lane(), lane(), lane()]);
  } finally { pack.close(); }
  if (token !== generation) return;
  // Wellen-Normalen des Wassers (dürfen fehlen: dann bleibt es bei den errechneten Wellen)
  const waves = await loadTexture('ground', 'water-normal', 'normal', { anisotropy: Math.min(4, anisotropy) });
  if (token !== generation) return;
  if (waves) u.tWaterN.value = waves;

  const color = stack(colorData, sizeC, GROUND_LAYERS, true, anisotropy), nr = stack(nrData, sizeN, GROUND_LAYERS, false, anisotropy);
  // Nach dem Hochladen braucht niemand mehr die Kopie im Arbeitsspeicher.
  color.onUpdate = () => { color.image.data = null; color.onUpdate = null; };
  nr.onUpdate = () => { nr.image.data = null; nr.onUpdate = null; };
  u.tGroundColor.value.dispose(); u.tGroundNR.value.dispose();
  u.tGroundColor.value = color; u.tGroundNR.value = nr;
  groundLib.state = 'ready';
}

/** Bibliothek für diese Qualitätsstufe anfordern (mehrfacher Aufruf ist harmlos). */
export function requestGroundLibrary(tierId, anisotropy = 4, renderer = null) {
  const sizes = SIZES[tierId] || null;
  if (!sizes) { releaseGroundLibrary(); return; }
  if (groundLib.state !== 'idle' && groundLib.sizes === sizes) return;
  releaseGroundLibrary();
  groundLib.sizes = sizes;
  groundLib.state = 'loading';
  const token = generation;
  load(sizes, anisotropy, token, renderer).catch((err) => {
    if (token !== generation) return;
    console.info('[terra] Bodenbibliothek nicht geladen – der Boden bleibt prozedural.', err?.message || err);
    groundLib.state = 'missing';
  });
}

/** Fotos weich einblenden, sobald sie da sind. */
export function updateGroundLibrary(dt) {
  const k = groundLib.uniforms.uGroundLib;
  if (groundLib.state === 'ready' && k.value < 1) k.value = Math.min(1, k.value + dt / 1.2);
}

/** Speicher freigeben (Wechsel auf die einfache Stufe oder auf andere Größen). */
export function releaseGroundLibrary() {
  generation++;
  const u = groundLib.uniforms;
  if (groundLib.state === 'ready') {
    u.tGroundColor.value.dispose(); u.tGroundNR.value.dispose();
    u.tGroundColor.value = blank(); u.tGroundNR.value = blank();
  }
  u.uGroundLib.value = 0;
  groundLib.state = 'idle';
  groundLib.sizes = null;
}
