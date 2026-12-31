// Kachel-Beschaffung in drei Stufen: Welt-Paket → lokaler Cache → Netz.
// Läuft im Worker (oder im Hauptthread als Rückfall). Alles, was einmal aus
// dem Netz kam, liegt danach im Cache des Geräts und funktioniert offline.

import { maybeGunzip } from './mvt.js';
import { decodePNG, unwrapPNG } from './png.js';

const FETCH_TIMEOUT = 15000;

export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export class TileIO {
  /**
   * @param {object} cfg
   *   vectorTemplate, terrainTemplate, imageryTemplate – URL-Muster mit {z}/{x}/{y}
   *   packs – [{ base, vector: {path, ranges}, terrain: {path, ranges}, imagery: {path, ranges} }]
   *   cacheName – Name des Cache-Storage-Eimers (oder null)
   *   online – false sperrt Netzabrufe (nur Pakete + Cache)
   */
  constructor(cfg) {
    this.cfg = { packs: [], online: true, ...cfg };
    this._elev = new Map();
    this._vec = new Map();
    this._img = new Map();
    this._cache = null;
    this.stats = { pack: 0, cache: 0, net: 0, empty: 0, failed: 0 };
  }

  configure(cfg) { Object.assign(this.cfg, cfg); }

  _packUrl(kind, z, x, y) {
    for (const pack of this.cfg.packs) {
      const part = pack[kind];
      const r = part?.ranges?.[z];
      if (r && x >= r[0] && y >= r[1] && x <= r[2] && y <= r[3]) {
        return { url: pack.base + part.path.replace('{z}', z).replace('{x}', x).replace('{y}', y), wrap: part.wrap || null, bundle: part.bundle?.[z] ? { url: pack.base + part.bundle[z].path, at: part.bundle[z].files[`${x}/${y}`] } : null };
      }
    }
    return null;
  }

  /** Alle Kacheln einer Zoomstufe in einer Datei (Vorschau: dort ist die Zahl der Dateien begrenzt) */
  async _fromBundle({ url, at }) {
    if (!at) return null; const all = this._bundles || (this._bundles = new Map());
    if (!all.has(url)) all.set(url, fetch(url).then(async (r) => (r.ok ? unwrapPNG(await r.arrayBuffer()) : null)).catch(() => { all.delete(url); return null; }));
    const buf = await all.get(url); return buf ? buf.slice(at[0], at[0] + at[1]) : null;
  }

  async _cacheHandle() {
    if (this._cache !== null) return this._cache;
    try {
      this._cache = this.cfg.cacheName && typeof caches !== 'undefined' ? await caches.open(this.cfg.cacheName) : false;
    } catch { this._cache = false; }
    return this._cache;
  }

  /** @returns {{buffer: ArrayBuffer|null, source: string, failed: boolean}} */
  async _bytes(kind, z, x, y) {
    const packed = this._packUrl(kind, z, x, y);
    if (packed) {
      try {
        if (packed.bundle) { const buffer = await this._fromBundle(packed.bundle); if (buffer) { this.stats.pack++; return { buffer, source: 'pack', failed: false }; } }
        const res = await fetch(packed.url);
        if (res.ok) {
          let buffer = await res.arrayBuffer();
          // Pakete dürfen ihre Kacheln als PNG verpacken (für Hosts, die nur Bildformate ausliefern).
          if (packed.wrap === 'png') buffer = await unwrapPNG(buffer);
          this.stats.pack++;
          return { buffer, source: 'pack', failed: false };
        }
      } catch { /* Paketdatei fehlt oder ist unlesbar – weiter mit Cache/Netz */ }
    }

    const template = kind === 'vector' ? this.cfg.vectorTemplate : kind === 'imagery' ? this.cfg.imageryTemplate : this.cfg.terrainTemplate;
    if (!template) { this.stats.failed++; return { buffer: null, source: 'none', failed: true }; }
    const url = template.replace('{z}', z).replace('{x}', x).replace('{y}', y);

    const cache = await this._cacheHandle();
    if (cache) {
      try {
        const hit = await cache.match(url);
        if (hit) { this.stats.cache++; return { buffer: await hit.arrayBuffer(), source: 'cache', failed: false }; }
      } catch { /* Cache nicht lesbar */ }
    }

    if (this.cfg.online === false) { this.stats.failed++; return { buffer: null, source: 'offline', failed: true }; }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
    try {
      const res = await fetch(url, { signal: ctrl.signal, mode: 'cors', credentials: 'omit' });
      if (res.status === 204 || res.status === 404) { this.stats.empty++; return { buffer: null, source: 'empty', failed: false }; }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      if (cache) cache.put(url, res.clone()).catch(() => {});
      this.stats.net++;
      return { buffer: await res.arrayBuffer(), source: 'net', failed: false };
    } catch {
      this.stats.failed++;
      return { buffer: null, source: 'error', failed: true };
    } finally {
      clearTimeout(timer);
    }
  }

  _remember(map, key, value, max) {
    map.set(key, value);
    if (map.size > max) map.delete(map.keys().next().value);
    return value;
  }

  /** Rohdaten einer Vektor-Kachel (entpackt). */
  vector(z, x, y) {
    const key = `${z}/${x}/${y}`;
    const hit = this._vec.get(key);
    if (hit) return hit;
    const p = this._bytes('vector', z, x, y).then(async (r) => {
      if (r.buffer) { try { r.buffer = await maybeGunzip(r.buffer); } catch { r.buffer = null; r.failed = true; } }
      if (r.failed) this._vec.delete(key); // Fehlschläge nicht merken – später erneut versuchen
      return r;
    });
    return this._remember(this._vec, key, p, 14);
  }

  /** Höhenkachel als { w, data: Float32Array(w*w) } in Metern über Meer. */
  elevation(z, x, y) {
    const key = `${z}/${x}/${y}`;
    const hit = this._elev.get(key);
    if (hit) return hit;
    const p = this._bytes('terrain', z, x, y).then(async (r) => {
      if (!r.buffer) { if (r.failed) this._elev.delete(key); return { grid: null, source: r.source, failed: r.failed }; }
      try {
        return { grid: await decodeTerrarium(r.buffer), source: r.source, failed: false };
      } catch (err) {
        this._elev.delete(key);
        return { grid: null, source: 'error', failed: true };
      }
    });
    return this._remember(this._elev, key, p, 24);
  }

  /** Luftbild-Kachel als { bitmap: ImageBitmap|null, source, failed } (optional, siehe features/imagery). */
  imagery(z, x, y) {
    const key = `${z}/${x}/${y}`;
    const hit = this._img.get(key);
    if (hit) return hit;
    const p = this._bytes('imagery', z, x, y).then(async (r) => {
      if (!r.buffer) { if (r.failed) this._img.delete(key); return { bitmap: null, source: r.source, failed: r.failed }; }
      try {
        return { bitmap: await createImageBitmap(new Blob([r.buffer])), source: r.source, failed: false };
      } catch {
        this._img.delete(key);
        return { bitmap: null, source: 'error', failed: true };
      }
    });
    return this._remember(this._img, key, p, 40);
  }
}

/** Terrarium-PNG → Höhen in Metern: h = R*256 + G + B/256 - 32768. */
export async function decodeTerrarium(buffer) {
  // Bevorzugt: Bytes direkt aus der Datei (exakt). Nur wenn das nicht geht: über ein Canvas.
  try {
    const png = await decodePNG(buffer);
    if (png.width === png.height && (png.colorType === 2 || png.colorType === 6 || (png.colorType === 3 && png.palette))) {
      const w = png.width, n = w * w, d = png.data, c = png.channels, pal = png.palette;
      const data = new Float32Array(n);
      if (pal) for (let i = 0; i < n; i++) { const k = d[i] * 3; data[i] = pal[k] * 256 + pal[k + 1] + pal[k + 2] / 256 - 32768; }
      else for (let i = 0, j = 0; i < n; i++, j += c) data[i] = d[j] * 256 + d[j + 1] + d[j + 2] / 256 - 32768;
      return { w, data };
    }
  } catch { /* Rückfall unten */ }
  const blob = new Blob([buffer], { type: 'image/png' });
  let bmp;
  try { bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
  catch { bmp = await createImageBitmap(blob); }
  const w = bmp.width;
  const canvas = makeCanvas(w, bmp.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  bmp.close?.();
  const px = ctx.getImageData(0, 0, w, w).data;
  const data = new Float32Array(w * w);
  for (let i = 0, j = 0; i < data.length; i++, j += 4) data[i] = px[j] * 256 + px[j + 1] + px[j + 2] / 256 - 32768;
  return { w, data };
}
