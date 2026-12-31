// Klangbibliothek: Aufnahmen echter Orte (assets/library/sound, Fassung 7).
// Wie alle Bibliotheken darf sie fehlen: Dann liefert sie null, und wer sie nutzt, bleibt beim erzeugten Klang.
// Geladen und entpackt wird erst, wenn ein Klang gebraucht wird; das Manifest nennt Urheber und Lizenz jeder Datei.

import { KLEIN } from '../core/geraet.js';
import { loadArea, fileUrl } from '../library/library.js';

export class SoundLibrary {
  /** @param {AudioContext} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.items = new Map();     // id → Eintrag
    this.groups = new Map();    // Gruppe (birds, crows, bells …) → ids
    this.buffers = new Map();   // id → AudioBuffer
    this.pending = new Map();
    this.state = 'idle';        // idle · ready · missing
  }

  async init() {
    const m = await loadArea('sound');
    if (!m) { this.state = 'missing'; return; }
    for (const it of m.items) {
      this.items.set(it.id, it);
      const g = it.meta?.group;
      if (g) { if (!this.groups.has(g)) this.groups.set(g, []); this.groups.get(g).push(it.id); }
    }
    this.state = 'ready';
  }

  /** Lädt und entpackt eine Aufnahme (einmal). @returns {Promise<AudioBuffer|null>} */
  load(id) {
    if (this.buffers.has(id)) return Promise.resolve(this.buffers.get(id));
    if (this.pending.has(id)) return this.pending.get(id);
    const url = this.items.has(id) ? fileUrl('sound', id, 'audio') : null;
    if (!url) return Promise.resolve(null);
    const p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((bytes) => this._packeAus(bytes))
      .then((buffer) => { this.buffers.set(id, buffer); return buffer; })
      .catch(() => { this.items.delete(id); return null; });
    this.pending.set(id, p);
    return p;
  }

  /**
   * Der Dekodierer liefert in der Abtastrate des Kontexts, der ihn ruft. Auf kleinen Geräten sind das 32 statt 48 kHz: alles bis 16 kHz bleibt, und Wind, Regen und Meer
   * belegen ein Drittel weniger (zusammen 45 statt 67 MB). Ältere Safari kennen nur die Form mit Rückrufen; neuere liefern zusätzlich ein Versprechen
   */
  _packeAus(bytes) {
    const mit = (c, d) => new Promise((ja, nein) => { const q = c.decodeAudioData(d, ja, nein); if (q && q.then) q.then(ja, nein); }); if (!KLEIN) return mit(this.ctx, bytes);
    if (this._still === undefined) { try { this._still = new OfflineAudioContext(2, 1, 32000); } catch { this._still = null; } } return this._still ? mit(this._still, bytes.slice(0)).catch(() => mit(this.ctx, bytes)) : mit(this.ctx, bytes);
  }

  /** Fertig entpackte Aufnahme oder null (stößt dann das Laden an). */
  get(id) {
    const b = this.buffers.get(id);
    if (b) return b;
    if (this.state === 'ready') this.load(id);
    return null;
  }

  /** Gibt alles her, was länger ist als ab Sekunden. Wer es wieder braucht, holt es mit get() neu */
  vergiss(ab = 8) { for (const [id, b] of this.buffers) if (b.duration > ab) { this.buffers.delete(id); this.pending.delete(id); } }

  /** Zufällige fertige Aufnahme einer Gruppe oder null (stößt das Laden der Gruppe an). */
  pick(group) {
    const ids = this.groups.get(group);
    if (!ids) return null;
    const ready = [];
    for (const id of ids) { const b = this.get(id); if (b) ready.push(b); }
    return ready.length ? ready[(Math.random() * ready.length) | 0] : null;
  }
}

// Blendkurven gleicher Leistung: zwei unabhängige Klänge behalten beim Überblenden ihre Lautstärke
const CURVE_N = 48;
const FADE_IN = new Float32Array(CURVE_N), FADE_OUT = new Float32Array(CURVE_N);
for (let i = 0; i < CURVE_N; i++) { const t = i / (CURVE_N - 1); FADE_IN[i] = Math.sin(t * Math.PI / 2); FADE_OUT[i] = Math.cos(t * Math.PI / 2); }

/**
 * Endlos-Stimme aus einer Aufnahme: Statt hart zu wiederholen, blendet sie das Ende in den Anfang –
 * so knackt nichts, gleich wie die Datei geschnitten und kodiert ist.
 */
export class LoopVoice {
  /** @param {AudioContext} ctx @param {AudioNode} dest @param {number} xfade Überblendzeit in Sekunden */
  constructor(ctx, dest, xfade = 3) {
    this.ctx = ctx; this.xfade = xfade;
    this.out = ctx.createGain(); this.out.gain.value = 0;
    this.out.connect(dest);
    this.buffer = null; this._next = 0; this._timer = null; this._live = new Set(); this.rate = 1;
  }

  /** Pegel weich setzen. */
  level(v, tau = 0.5) { this.out.gain.setTargetAtTime(Math.max(0, v), this.ctx.currentTime, tau); }

  setBuffer(buffer) {
    if (this.buffer === buffer) return;
    this.stop();
    this.buffer = buffer;
    if (buffer) { this._next = 0; this._schedule(true); }
  }

  stop() {
    clearTimeout(this._timer); this._timer = null;
    for (const s of this._live) { try { s.stop(); } catch { /* schon fort */ } }
    this._live.clear();
  }

  _schedule(first) {
    const c = this.ctx, b = this.buffer;
    if (!b) return;
    if (c.state !== 'running') { this._timer = setTimeout(() => this._schedule(first), 400); return; }   // angehalten: warten
    const x = Math.min(this.xfade, b.duration * 0.3), now = c.currentTime;
    if (this._next < now + 0.02) this._next = now + 0.05;
    const t0 = this._next, off = first ? Math.random() * Math.max(0, b.duration - 2 * x - 0.1) : 0, len = b.duration - off;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = b;
    g.gain.setValueAtTime(0, t0);
    g.gain.setValueCurveAtTime(FADE_IN, t0, x);
    g.gain.setValueCurveAtTime(FADE_OUT, t0 + len - x, x);
    src.connect(g); g.connect(this.out);
    src.start(t0, off); src.stop(t0 + len + 0.05);
    this._live.add(src);
    src.onended = () => { this._live.delete(src); try { g.disconnect(); } catch { /* schon fort */ } };
    this._next = t0 + len - x;
    this._timer = setTimeout(() => this._schedule(false), Math.max(60, (this._next - now - 0.8) * 1000));
  }
}
