// Nachbau der Tonknoten eines Browsers für Prüfungen ohne Browser. Er erzeugt keinen Klang. Er zählt, was gebaut, gestartet und wieder
// weggeräumt wird, schreibt auf Wunsch mit, was wann mit welcher Höhe klingt, und schimpft über alles, was auch ein Browser nicht erlaubt.
//
// Dazu eine erdachte Bibliothek: dieselben Instrumente, Töne und Längen wie im echten Verzeichnis, aber Stille statt Klang. So läuft der ganze
// Weg über die Aufnahmen – holen, zuschneiden, auspacken, Schleife setzen –, ohne dass ein MP3-Dekodierer nötig wäre.
import { readFileSync } from 'node:fs';

export const warte = (ms) => new Promise((r) => setTimeout(r, ms));

export class Regler {
  constructor(v = 0) { this.v = v; this.plan = []; } get value() { return this.v; } set value(x) { if (!Number.isFinite(x)) throw new Error(`Regler: ${x}`); this.v = x; }
  _p(art, x, t) { if (!Number.isFinite(x) || !Number.isFinite(t)) throw new Error(`Regler: ${x} um ${t}`); this.v = x; if (this.plan.length < 64) this.plan.push([art, x, t]); return this; }
  setValueAtTime(x, t) { return this._p('=', x, t); } linearRampToValueAtTime(x, t) { return this._p('/', x, t); } exponentialRampToValueAtTime(x, t) { if (!(x > 0)) throw new Error(`exponentiell auf ${x}`); return this._p('^', x, t); } setTargetAtTime(x, t, k) { if (!(k >= 0)) throw new Error(`Zeitkonstante ${k}`); return this._p('~', x, t); }
  cancelScheduledValues() { return this; }
}
export class Knoten {
  constructor(c, art) { this.art = art; this.nach = new Set(); this.von = new Set(); c.alle.add(this); }
  connect(z) { if (!z) throw new Error('verbinden ohne Ziel'); this.nach.add(z); z.von?.add(this); return z; }
  disconnect(z) { if (z) { if (!this.nach.has(z)) throw new Error('war nicht verbunden'); this.nach.delete(z); z.von?.delete(this); } else { for (const q of this.nach) q.von?.delete(this); this.nach.clear(); } }
}
export class Kontext {
  /** @param {number} sr Abtastrate @param {object} o { mit: Gestartetes mitschreiben, dekodiert: kann Aufnahmen auspacken } */
  constructor(sr = 48000, { mit = false, dekodiert = false } = {}) { this.sampleRate = sr; this.state = 'running'; this.t = 0; this.alle = new Set(); this.Q = new Set(); this.destination = new Knoten(this, 'aus'); this.listener = {}; this.gestartet = 0; this.schrieb = mit ? [] : null; if (dekodiert) this.decodeAudioData = (b) => dekodiere(this, b); }
  get currentTime() { return this.t; } _k(art, R = {}) { const k = new Knoten(this, art); for (const n in R) k[n] = new Regler(R[n]); return k; }
  createGain() { return this._k('gain', { gain: 1 }); } createBiquadFilter() { return this._k('filter', { frequency: 350, Q: 1, gain: 0, detune: 0 }); } createStereoPanner() { return this._k('seite', { pan: 0 }); } createDynamicsCompressor() { return this._k('verdichter', { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }); } createWaveShaper() { return this._k('kurve'); } createConvolver() { return this._k('hall'); } createPanner() { return this._k('ort', { positionX: 0, positionY: 0, positionZ: 0 }); }
  createBuffer(k, n, sr) { if (!(n > 0) || !(sr >= 8000 && sr <= 96000)) throw new Error(`Puffer ${k} ${n} ${sr}`); const F = Array.from({ length: k }, () => new Float32Array(n)); return { numberOfChannels: k, length: n, sampleRate: sr, duration: n / sr, getChannelData: (i) => F[i], copyToChannel: (d, i) => F[i].set(d) }; }
  _quelle(art, R) { const k = this._k(art, R), c = this; k.start = (t = 0, von = 0) => { if (k.an || !(t >= 0) || !(von >= 0)) throw new Error('falsch gestartet'); k.an = true; k.t0 = Math.max(t, c.t); c.Q.add(k); c.gestartet++; c.schrieb?.push(k); }; k.stop = (t = 0) => { if (!k.an || !(t >= 0)) throw new Error('falsch angehalten'); k.ende = Math.max(t, c.t); }; return k; }
  createBufferSource() { return this._quelle('puffer', { playbackRate: 1, detune: 0 }); } createOscillator() { const k = this._quelle('schwinger', { frequency: 440, detune: 0 }); k.setPeriodicWave = (w) => { if (!w?.welle) throw new Error('keine Welle'); }; return k; } createPeriodicWave(re, im) { if (re.length !== im.length) throw new Error('Welle: ungleich lang'); return { welle: true }; }
  /** Lässt die Zeit laufen und beendet, was zu Ende ist. @returns {number} wie viele Quellen gerade klingen */
  weiter(dt) { this.t += dt; let n = 0; for (const q of [...this.Q]) { const e = Math.min(q.ende ?? Infinity, q.art === 'puffer' && !q.loop ? q.t0 + q.buffer.duration / Math.max(0.05, q.playbackRate.value) : Infinity); if (e <= this.t) { this.Q.delete(q); q.onended?.(); } else if (q.t0 <= this.t) n++; } return n; }
  get haengend() { return [...this.alle].filter((k) => k.nach.size || k.von.size).length; }
}
/** Ein stiller Kontext: rechnet nichts, gibt aber einen Puffer der richtigen Länge zurück */
export class Stiller extends Kontext { constructor(k, n, sr) { if (typeof k === 'object') ({ numberOfChannels: k, length: n, sampleRate: sr } = k); super(sr, { mit: true, dekodiert: true }); this.length = n; this.k = k; Stiller.letzter = this; } async startRendering() { this.t = this.length / this.sampleRate; return this.createBuffer(this.k, this.length, this.sampleRate); } }
/** Das Nötigste von src/audio/soundscape.js: Ausgang und Hall */
export function scape(c) { const master = c.createGain(); master.connect(c.destination); const input = c.createGain(), slots = [0, 1].map(() => { const conv = c.createConvolver(), g = c.createGain(); conv.connect(g); g.connect(master); return { conv, g, kind: null, linked: false }; }); return { ctx: c, master, reverb: { input, ok: true, slots, kind: null } }; }

// ─────────────────────────────────────────────────────────────── Die erdachte Bibliothek ──

export const VERZEICHNIS = JSON.parse(readFileSync(new URL('../../app/assets/library/musik/manifest.json', import.meta.url), 'utf8'));
/** Eine Datei wie die echte, nur steht an jedem Tonanfang, wie lang er ist, wann er einsetzt und mit wie vielen Kanälen */
function datei(id) { const e = VERZEICHNIS.items.find((x) => x.id === id), b = new ArrayBuffer(e.files.audio.bytes), v = new DataView(b); for (const [, o, , d, ein] of e.meta.toene) { v.setFloat32(o, d); v.setFloat32(o + 4, ein); v.setUint8(o + 8, e.meta.k); } return b; }
/** Der Vorlauf steht, wie in manchen Browsern, als Stille davor. vorlauf: Abtastwerte */
export let vorlauf = 0; export const setzVorlauf = (n) => { vorlauf = n; };
async function dekodiere(c, bytes) { const v = new DataView(bytes), d = v.getFloat32(0), ein = v.getFloat32(4), k = v.getUint8(8); if (!(d > 0) || !(k === 1 || k === 2)) throw new Error('kein Ton an dieser Stelle'); const n = Math.round(d * c.sampleRate) + vorlauf, b = c.createBuffer(k, n, c.sampleRate); for (let q = 0; q < k; q++) b.getChannelData(q).fill(0.1, vorlauf + Math.round(ein * c.sampleRate)); return b; }
/** Für new Aufnahmen(ctx, hole). geholt zählt mit, fehlt: Instrumente, die es nicht gibt, ms: Verzögerung */
export function bibliothek({ fehlt = [], ms = 0, ohne = false } = {}) { const hole = async (id) => { if (ms) await warte(ms); if (ohne) throw new Error('kein Netz'); hole.geholt.push(id); if (!id) return VERZEICHNIS; if (fehlt.includes(id)) return null; return datei(id); }; hole.geholt = []; return hole; }
