// Klangbibliothek: Aufnahmen echter Orte (assets/library/sound, Fassung 7).
// Wie alle Bibliotheken darf sie fehlen: Dann liefert sie null, und wer sie nutzt, bleibt beim erzeugten Klang.
// Geladen und entpackt wird erst, wenn ein Klang gebraucht wird; das Manifest nennt Urheber und Lizenz jeder Datei.

import { KLEIN } from '../core/geraet.js';
import { loadArea, fileUrl } from '../library/library.js';

/**
 * Kleine Geräte: [Abtastrate, Seiten]. Ein Klangbett ist Rauschen ohne festen Ort. Statt zweier Kanäle liegt darum nur einer im Speicher, und LoopVoice spielt ihn zweimal, links und rechts
 * um eine halbe Länge versetzt: Das bleibt weit und braucht die Hälfte. Wind hat über 8 kHz nichts zu sagen, Meer und Stadt über 11 kHz wenig. Zusammen 7 statt 22 MB für Wind und Meer
 */
const KLEINTON = { wind: [16000, 2], sea: [24000, 2], rain: [32000, 2], 'rain-forest': [32000, 2], city: [22050, 2], square: [24000, 2], gulls: [24000, 1], frogs: [24000, 1], stream: [24000, 0] };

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
      .then((bytes) => this._packeAus(bytes, id))
      .then((buffer) => { this.buffers.set(id, buffer); return buffer; })
      .catch(() => { this.items.delete(id); return null; });
    this.pending.set(id, p);
    return p;
  }

  /**
   * Der Dekodierer liefert in der Abtastrate des Kontexts, der ihn ruft. Auf kleinen Geräten sind das 32 statt 48 kHz: alles bis 16 kHz bleibt, und Wind, Regen und Meer
   * belegen ein Drittel weniger (zusammen 45 statt 67 MB). Ältere Safari kennen nur die Form mit Rückrufen; neuere liefern zusätzlich ein Versprechen
   */
  _packeAus(bytes, id) {
    const mit = (c, d) => new Promise((ja, nein) => { const q = c.decodeAudioData(d, ja, nein); if (q && q.then) q.then(ja, nein); }); if (!KLEIN) return mit(this.ctx, bytes);
    const [rate, seiten] = KLEINTON[id] || [32000, -1]; this._still ||= new Map(); let c = this._still.get(rate); if (c === undefined) { try { c = new OfflineAudioContext(2, 1, rate); } catch { c = null; } this._still.set(rate, c); }
    return (c ? mit(c, bytes.slice(0)).catch(() => mit(this.ctx, bytes)) : mit(this.ctx, bytes)).then((b) => (seiten < 0 ? b : this._einkanal(b, seiten)));
  }

  /** Ein Kanal: der lautere, auf die Stärke gebracht, die vorher jede Seite (seiten 0 oder 2) oder beide zusammen (1, geht danach durch einen Panoramaregler) hatten */
  _einkanal(b, seiten) {
    if (!b || b.numberOfChannels < 2) return b; const n = b.length, X = [b.getChannelData(0), b.getChannelData(1)], E = X.map((d) => { let s = 0; for (let i = 0; i < n; i += 7) s += d[i] * d[i]; return s; }), i = E[1] > E[0] ? 1 : 0, k = Math.sqrt(((seiten === 1 ? 1 : 0.5) * (E[0] + E[1])) / (E[i] || 1)), neu = this.ctx.createBuffer(1, n, b.sampleRate), z = neu.getChannelData(0), x = X[i]; for (let j = 0; j < n; j++) z[j] = x[j] * k; neu.zwei = seiten === 2; return neu;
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
    this.buffer = null; this._bahnen = []; this._live = new Set(); this.rate = 1;
  }

  /** Pegel weich setzen. */
  level(v, tau = 0.5) { this.out.gain.setTargetAtTime(Math.max(0, v), this.ctx.currentTime, tau); }

  setBuffer(buffer) {
    if (this.buffer === buffer) return;
    this.stop();
    this.buffer = buffer; if (!buffer) return;
    // Eine einkanalige Aufnahme (KLEINTON) läuft auf zwei Bahnen, links und rechts, eine halbe Länge auseinander
    const r = Math.random(); this._bahnen = (buffer.zwei && this.ctx.createStereoPanner ? [-1, 1] : [0]).map((p, i) => { let ziel = this.out; if (p) { ziel = this.ctx.createStereoPanner(); ziel.pan.value = p; ziel.connect(this.out); } return { ziel, eigen: !!p, next: 0, uhr: null, r: (r + i * 0.5) % 1 }; });
    for (const B of this._bahnen) this._schedule(true, B);
  }

  stop() {
    for (const B of this._bahnen) { clearTimeout(B.uhr); if (B.eigen) { try { B.ziel.disconnect(); } catch { /* schon fort */ } } } this._bahnen = [];
    for (const s of this._live) { try { s.stop(); } catch { /* schon fort */ } }
    this._live.clear();
  }

  _schedule(first, B) {
    const c = this.ctx, b = this.buffer;
    if (!b || !this._bahnen.includes(B)) return;
    if (c.state !== 'running') { B.uhr = setTimeout(() => this._schedule(first, B), 400); return; }   // angehalten: warten
    const x = Math.min(this.xfade, b.duration * 0.3), now = c.currentTime;
    if (B.next < now + 0.02) B.next = now + 0.05;
    const t0 = B.next, off = first ? B.r * Math.max(0, b.duration - 2 * x - 0.1) : 0, len = b.duration - off;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = b;
    g.gain.setValueAtTime(0, t0);
    g.gain.setValueCurveAtTime(FADE_IN, t0, x);
    g.gain.setValueCurveAtTime(FADE_OUT, t0 + len - x, x);
    src.connect(g); g.connect(B.ziel);
    src.start(t0, off); src.stop(t0 + len + 0.05);
    this._live.add(src);
    src.onended = () => { this._live.delete(src); try { g.disconnect(); } catch { /* schon fort */ } };
    B.next = t0 + len - x;
    B.uhr = setTimeout(() => this._schedule(false, B), Math.max(60, (B.next - now - 0.8) * 1000));
  }
}
