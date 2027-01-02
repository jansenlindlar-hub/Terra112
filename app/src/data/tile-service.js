// TileService – die Brücke zwischen Welt und Datenpipeline.
// Verteilt Kachel-Aufträge nach Dringlichkeit auf Worker. Lassen sich keine
// Modul-Worker starten (sehr alte Browser, strenge Sandboxen), rechnet dieselbe
// Pipeline im Hauptthread weiter – langsamer, aber identisch im Ergebnis.

import { KLEIN } from '../core/geraet.js';
import { Ruhe, schlaefer } from '../core/faeden.js';
import { CONFIG } from '../config.js';
import { TileIO } from './tile-io.js';

export class TileService {
  constructor() {
    this.workers = [];
    this.inline = null;
    this.queue = [];          // wartende Aufträge
    this.pending = new Map(); // id → { resolve, reject, job }
    this.nextId = 1;
    this.ioConfig = null;
    this.stats = { pack: 0, cache: 0, net: 0, empty: 0, failed: 0 };
    this.mode = 'none';
    const ende = () => { if (this.mode === 'worker' && this.workers.length && !this.backlog) { for (const w of this.workers) w.worker.terminate(); this.workers = []; this.mode = 'schlaf'; } };
    this.ruhe = new Ruhe(ende, KLEIN ? 30e3 : 300e3); schlaefer(ende);
  }

  /** Lädt Paket-Manifeste und das TileJSON, startet danach die Worker. */
  async init({ store, online = true } = {}) {
    const packs = [];
    for (const url of CONFIG.packs) {
      try {
        const abs = new URL(url, document.baseURI);
        const res = await fetch(abs);
        if (!res.ok) continue;
        const pack = await res.json();
        pack.base = new URL('.', abs).href;
        packs.push(pack);
      } catch { /* Paket nicht vorhanden – kein Problem */ }
    }
    this.packs = packs;

    let vectorTemplate = (await store?.get('vectorTemplate')) || CONFIG.sources.vector.fallbackTemplate;
    this.ioConfig = {
      vectorTemplate,
      terrainTemplate: CONFIG.sources.terrain.template,
      packs,
      cacheName: CONFIG.cache.name,
      online,
    };
    // Telefone: Die Fäden entstehen mit der ersten Kachel. Wer gleich in seine eigene Welt geht, braucht sie nie (drei Fäden, zusammen gut 60 MB)
    if (KLEIN && typeof Worker !== 'undefined') this.mode = 'schlaf'; else await this._startWorkers();

    // Aktuelle Kachel-Adresse im Hintergrund nachladen (OpenFreeMap versioniert seine Pfade).
    this.online = online;
    this.onlineChecked = this._refreshTileJSON(store);
    return this;
  }

  async _refreshTileJSON(store) {
    const url = CONFIG.sources.vector.tilejson;
    if (this.online === false) { this.reachable = false; return false; }
    if (!url) return true;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      const template = json.tiles?.[0];
      if (template && template !== this.ioConfig.vectorTemplate) {
        this.configure({ vectorTemplate: template });
        store?.set('vectorTemplate', template);
      }
      this.reachable = true;
      return true;
    } catch {
      this.reachable = false;
      return false;
    }
  }

  /** Liefert das Welt-Paket, das diese Koordinate abdeckt (oder null). */
  packAt(lat, lon) {
    const z = CONFIG.world.nearZoom, n = 2 ** z;
    const x = Math.floor(((lon + 180) / 360) * n);
    const s = Math.sin((lat * Math.PI) / 180);
    const y = Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
    for (const pack of this.packs || []) {
      const r = pack.vector?.ranges?.[z];
      if (r && x >= r[0] && y >= r[1] && x <= r[2] && y <= r[3]) return pack;
    }
    return null;
  }

  configure(cfg) {
    Object.assign(this.ioConfig, cfg);
    for (const w of this.workers) w.worker.postMessage({ type: 'configure', cfg });
    this.inline?.io.configure(cfg);
  }

  /** Nach einer Pause sind die Fäden fort; der nächste Auftrag holt sie zurück */
  _wecke() { if (this.mode !== 'schlaf') return; this.mode = 'weckt'; this._startWorkers().then(() => this._pump()); }

  async _startWorkers() {
    const count = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 1));
    const url = new URL('./tile-worker.js', import.meta.url);
    try {
      const first = await this._spawn(url);
      if (!first.offscreen) throw new Error('Worker ohne OffscreenCanvas');
      this.workers.push(first);
      for (let i = 1; i < count; i++) this._spawn(url).then((w) => { this.workers.push(w); this._pump(); }).catch(() => {});
      this.mode = 'worker';
    } catch (err) {
      console.info('[terra] Worker nicht verfügbar, Kacheln entstehen im Hauptthread.', err?.message || err);
      for (const w of this.workers) w.worker.terminate();
      this.workers = [];
      const builder = await import('./tile-builder.js');
      this.inline = { io: new TileIO(this.ioConfig), builder, busy: false };
      this.mode = 'inline';
    }
  }

  _spawn(url) {
    return new Promise((resolve, reject) => {
      let worker;
      try { worker = new Worker(url, { type: 'module' }); } catch (err) { reject(err); return; }
      const entry = { worker, busy: false, offscreen: false };
      const timer = setTimeout(() => reject(new Error('Worker antwortet nicht')), 8000);
      worker.onerror = (ev) => { clearTimeout(timer); reject(new Error(ev.message || 'Worker-Fehler')); };
      worker.onmessage = (ev) => {
        const msg = ev.data;
        if (msg.type === 'ready') {
          clearTimeout(timer);
          entry.offscreen = msg.offscreen;
          worker.onerror = (e) => console.error('[terra] Worker-Fehler', e.message);
          resolve(entry);
          return;
        }
        entry.busy = false;
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (p) {
          if (msg.type === 'done') { this._countSources(msg.result); p.resolve(msg.result); }
          else p.reject(new Error(msg.message));
        }
        this._pump();
      };
      worker.postMessage({ type: 'init', cfg: this.ioConfig });
    });
  }

  _countSources(result) {
    if (result.io) this.lastIo = result.io;
    for (const s of Object.values(result.sources || {})) {
      if (s === 'error' || s === 'offline' || s === 'none') this.stats.failed++;
      else if (this.stats[s] !== undefined) this.stats[s]++;
    }
  }

  /**
   * Fordert eine Kachel an. priority: kleiner = dringender (z. B. Entfernung).
   * Gibt { promise, cancel } zurück; cancel wirkt, solange der Auftrag noch wartet.
   */
  request(job, priority = 0) {
    const id = this.nextId++;
    let entry;
    const promise = new Promise((resolve, reject) => {
      entry = { id, job, priority, resolve, reject, cancelled: false };
      this.queue.push(entry);
    });
    this._pump();
    return {
      promise,
      setPriority: (p) => { entry.priority = p; },
      cancel: () => {
        if (entry.cancelled) return;
        entry.cancelled = true;
        const i = this.queue.indexOf(entry);
        if (i >= 0) { this.queue.splice(i, 1); entry.reject(new Error('cancelled')); }
      },
    };
  }

  _take() {
    if (!this.queue.length) return null;
    let best = 0;
    for (let i = 1; i < this.queue.length; i++) if (this.queue[i].priority < this.queue[best].priority) best = i;
    return this.queue.splice(best, 1)[0];
  }

  _pump() {
    if (this.inline) { this._pumpInline(); return; }
    if (this.queue.length) { this.ruhe.halt(); this._wecke(); } else if (!this.pending.size) this.ruhe.an();
    for (const w of this.workers) {
      if (w.busy) continue;
      const entry = this._take();
      if (!entry) return;
      w.busy = true;
      this.pending.set(entry.id, entry);
      w.worker.postMessage({ type: 'build', id: entry.id, job: entry.job });
    }
  }

  async _pumpInline() {
    const inl = this.inline;
    if (inl.busy) return;
    const entry = this._take();
    if (!entry) return;
    inl.busy = true;
    try {
      // Dem Bildaufbau zwischen zwei Kacheln Luft lassen.
      await new Promise((r) => setTimeout(r, 30));
      const fn = entry.job.kind === 'far' ? inl.builder.buildFarTile : inl.builder.buildNearTile;
      const { result } = await fn(entry.job, inl.io);
      this._countSources(result);
      entry.resolve(result);
    } catch (err) {
      entry.reject(err);
    } finally {
      inl.busy = false;
      this._pumpInline();
    }
  }

  get backlog() { return this.queue.length + this.pending.size; }
}
