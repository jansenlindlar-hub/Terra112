// Bibliothek – Fotos, Materialien und Modelle, die TERRA mitbringt.
// Sie liegen unter assets/library/<bereich>/; je Bereich beschreibt ein manifest.json jede Datei
// mit Herkunft, Urheber und Lizenz (gebaut von tools/assets/fetch.mjs). Geladen wird erst, wenn
// etwas gebraucht wird; fehlt die Bibliothek oder ein Eintrag, liefert sie null – wer sie nutzt,
// hält dafür eine prozedurale Darstellung bereit. So startet TERRA auch ohne sie.

import * as THREE from '../../vendor/three.min.js';
import { unwrapPNG } from '../data/png.js';
import { packung, holeGepackt, gepackteTextur } from './gepackt.js';

const ROOT = new URL('../../assets/library/', import.meta.url);
const areas = new Map();     // bereich → Promise<manifest | null>
const textures = new Map();  // schlüssel → Promise<THREE.Texture | null>
const byId = new Map();      // "bereich/id" → Eintrag

/** Manifest eines Bereichs laden (einmal). @returns {Promise<object|null>} */
export function loadArea(area) {
  if (!areas.has(area)) {
    areas.set(area, fetch(new URL(`${area}/manifest.json`, ROOT)).then((r) => (r.ok ? r.json() : null)).then((m) => {
      if (m) for (const it of m.items) byId.set(`${area}/${it.id}`, it);
      return m;
    }).catch(() => null));
  }
  return areas.get(area);
}

const bundles = new Map();   // bereich → Promise<manifest | null>
/**
 * Wie loadArea, dazu die Dateien selbst, wenn der Bereich als ein einziges Paket kommt (Vorschau, tools/make-preview.mjs:
 * Dort ist die Zahl der Dateien begrenzt). Einzeln ausgelieferte Bereiche bleiben, wie sie sind.
 */
export function loadFiles(area) {
  if (!bundles.has(area)) {
    bundles.set(area, loadArea(area).then(async (m) => {
      if (!m?.bundle) return m;
      try {
        const res = await fetch(new URL(`${area}/${m.bundle.path}`, ROOT)), all = new Uint8Array(await unwrapPNG(await res.arrayBuffer()));
        for (const it of m.items) for (const f of Object.values(it.files || {})) { const e = m.bundle.files[f.path]; if (e) f.blob = new Blob([all.subarray(e[0], e[0] + e[1])], { type: e[2] }); }
      } catch { return null; }
      return m;
    }));
  }
  return bundles.get(area);
}

/** Eintrag nachschlagen (nach loadArea). */
export const getItem = (area, id) => byId.get(`${area}/${id}`) || null;

/** Adresse einer Datei eines Eintrags, z. B. fileUrl('ground', 'asphalt-01', 'color') – oder die Datei selbst (Blob), wenn sie in einem Paket kam. */
export function fileUrl(area, id, slot) {
  const f = getItem(area, id)?.files?.[slot];
  return f ? f.blob || new URL(`${area}/${f.path}`, ROOT).href : null;
}

/** Rohdaten einer Datei. Dateien mit wrap: "png" (für Umgebungen, die nur Bilder ausliefern) werden ausgepackt. */
export async function loadBytes(area, id, slot) {
  await loadArea(area);
  const f = getItem(area, id)?.files?.[slot];
  if (!f) return null;
  try {
    const res = await fetch(new URL(`${area}/${f.path}`, ROOT));
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (f.wrap !== 'png') return buf;
    const out = await unwrapPNG(buf);            // liefert die Bytes als ArrayBuffer (ältere Fassung: als Uint8Array)
    return out instanceof ArrayBuffer ? out : out.buffer;
  } catch { return null; }
}

/**
 * Textur aus der Bibliothek. Farbbilder kommen als sRGB, alles andere (Normalen, Rauheit …) linear.
 * Liest das Gerät gepackte Bilder und liegt eines daneben (Name im Manifest mit der Endung ".a"), kommt dieses: mit voller Auflösung, auch wenn max kleiner ist, denn es braucht
 * trotzdem weniger Speicher. Ein solches Bild hat kein image zum Auslesen (roh: true verlangt das gewöhnliche).
 * @param {object} [o] { srgb, repeat = true, anisotropy = 4, flipY = true, mipmaps = true, max: größte Kantenlänge, roh }
 * @returns {Promise<THREE.Texture|null>}
 */
export function loadTexture(area, id, slot = 'color', o = {}) {
  const k = `${area}/${id}/${slot}/${o.flipY === false ? 'n' : 'f'}${o.roh ? 'r' : ''}`;
  if (!textures.has(k)) {
    textures.set(k, loadArea(area).then(async () => {
      const url = fileUrl(area, id, slot), pack = !o.roh && o.flipY === false && fileUrl(area, id, `${slot}.a`);
      if (pack && packung()) { try { return gepackteTextur((await holeGepackt(pack))[0], { srgb: o.srgb ?? (slot === 'color' || slot === 'emissive'), repeat: o.repeat !== false, anisotropy: o.anisotropy ?? 4 }); } catch (e) { console.info('[terra] Gepacktes Bild nicht geladen:', `${area}/${id}/${slot}`, String(e?.message || e)); } }
      if (!url) return null;
      return new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          let source = img;
          if (o.max && Math.max(img.width, img.height) > o.max) {        // Telefone: Grafikspeicher ist dort knapper als Auflösung
            const c = document.createElement('canvas'), k = o.max / Math.max(img.width, img.height), g = c.getContext('2d'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
            g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); source = c;
          }
          const t = new THREE.Texture(source);
          t.colorSpace = (o.srgb ?? (slot === 'color' || slot === 'emissive')) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          if (o.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = o.anisotropy ?? 4;
          t.flipY = o.flipY !== false;
          t.generateMipmaps = o.mipmaps !== false;
          t.minFilter = o.mipmaps !== false ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
          t.needsUpdate = true;
          resolve(t);
        };
        img.onerror = () => resolve(null);
        img.src = url;
      });
    }));
  }
  return textures.get(k);
}

/** Quellenangaben aller geladenen Bereiche – für "Über TERRA". */
export async function credits(areaNames) {
  const out = [];
  for (const area of areaNames) {
    const m = await loadArea(area);
    if (m) for (const it of m.items) out.push({ area, id: it.id, title: it.title, author: it.author, license: it.license, source: it.source });
  }
  return out;
}

/** Welche Bereiche es gibt, steht in assets/library/index.json (["ground", "city", …]). */
export async function listAreas() {
  try { const r = await fetch(new URL('index.json', ROOT)); return r.ok ? await r.json() : []; } catch { return []; }
}
