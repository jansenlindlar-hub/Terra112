// Die Landschaft komponiert.
//
// Eine Tour hat keine Musik „darüber“ – sie entsteht aus dem, was unter der Route liegt:
//   Umriss von Dächern und Hügeln → wohin die Melodie greift und wie hoch die Harfe rollt
//   Wasser, Häuser, Wald, Wiese …  → wer singt, und in welcher Farbe es aufblitzt
//   links und rechts der Route     → links und rechts im Ohr
//   Sonnenhöhe                     → Leiter, hell am Tag, dunkler zur Nacht
//   Flughöhe                       → Holzbläser und Cello über dem Boden, Hörner, Chor und weite Geigen in der Luft
// Der Grundton stammt aus den Koordinaten des Ortes; dieselbe Route klingt darum immer verwandt. Im All gibt ihn der Himmelskörper, dem man nahe ist (planets.js).
//
// Gespielt wird das von aufgenommenen Instrumenten (../genesis/musik/reise.js). Sind die Aufnahmen nicht zu haben, spielt der gerechnete Rückfall
// (music-synth.js), und beim nächsten Mal wird wieder gefragt.
//
// Kein Heilversprechen: Das ist ruhige Musik, keine Therapie.

import { bus } from '../../core/events.js';
import { planetTone } from './planets.js';

export { planetTone };
/** Lädt das Orchester. Seine Aufnahmen kommen erst, wenn es spielen soll. @returns {Promise<Function|null>} für new JourneyMusic; null: Es geht auch ohne */
export const loadBank = () => import('../genesis/musik/reise.js').then((m) => m.Reise, (e) => { console.info('[music]', e?.message || e); return null; });

export class JourneyMusic {
  /** @param {BaseAudioContext} ctx  @param {AudioNode} out  @param {() => number} random  @param {Function|null} bank aus loadBank; fehlt es, wird es selbst geholt */
  constructor(ctx, out, random = Math.random, bank = null) { this.c = ctx; this.out = out; this.random = random; this.bank = bank; this.on = false; this.level = 0.9; this.place = 0.36; this.fade = 6; this.reise = this.synth = this.air = null; }

  /** Ort: Grundton aus den Koordinaten (0 … 1) */
  setPlace(hash) { this.place = hash; this.reise?.ort(hash); this.synth?.setPlace(hash); }
  setVolume(v) { this.level = v; this.reise?.laut(v); this.synth?.setVolume(v); }
  /** Schwelle einer Tour (Anfang, Wolkendecke, Umlaufbahn, Ende) */
  gong(vel = 0.3) { if (this.reise?.an) this.reise.schwelle(vel); else if (this.synth?.on) this.synth.gong(vel); }

  start(fade = 6) { this.on = true; bus.emit('tour:musik', { an: true, zeit: fade }); this.fade = fade; if (!this.waits) this.waits = this._begin().catch((e) => console.info('[music]', e?.message || e)).finally(() => { this.waits = null; }); }
  stop(fade = 8) { this.on = false; bus.emit('tour:musik', { an: false, zeit: fade }); this.reise?.halt(fade); this.synth?.stop(fade); this._breath(null); }
  /** Orchester oder Rückfall? Gefragt wird bei jedem Beginn */
  async _begin() {
    const Reise = this.bank || (this.bank = await loadBank()), R = (this.reise ||= Reise && new Reise({ ctx: this.c, ziel: this.out, zufall: this.random })); if (R) { R.ort(this.place); R.laut(this.level); if (await R.bereit()) { this.synth?.stop(3); if (this.on) R.start(this.fade); return; } }
    const { SynthMusic, loadSynthBank } = await import('./music-synth.js'), S = (this.synth ||= new SynthMusic(this.c, this.out, this.random, await loadSynthBank(this.c.sampleRate))); S.setPlace(this.place); S.setVolume(this.level); if (this.on) S.start(this.fade);
  }

  /**
   * @param {number} dt
   * @param {object} s { sunAlt, height (m über Grund), breath: 0…1|null, sample: (s) => { rel, kind, pan } | null, space: Schlüssel|null }
   *   sample(sekunden voraus): Höhe über der Umgebung (rel, 0…1), Art des Untergrunds, Seite
   */
  update(dt, s) { if (!this.on) return; if (this.reise?.an) { this.reise.takt(dt, { ...s, ton: s.space ? planetTone(s.space, 78) : null }); this._breath(s.breath ?? null); } else if (this.synth?.on) this.synth.update(dt, s); }

  /** Atemhilfe: ein Hauch, der mit dem Atemrhythmus kommt und geht, nur wenn gewünscht. x: 0 aus … 1 ein; null: keine */
  _breath(x) {
    const c = this.c, n = c.currentTime; if (x === null) { const A = this.air; if (!A) return; this.air = null; A.g.gain.setTargetAtTime(0, n, 0.4); A.s.stop(n + 3); A.s.onended = () => { for (const k of [A.s, A.f, A.g]) k.disconnect(); }; return; }
    if (!this.air) { const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); let l = 0; for (let i = 0; i < d.length; i++) { l += 0.06 * (this.random() * 2 - 1 - l); d[i] = l * 3; } s.buffer = b; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.out); s.start(); this.air = { s, f, g }; }
    this.air.g.gain.setTargetAtTime(0.004 + 0.032 * x, n, 0.35); this.air.f.frequency.setTargetAtTime(300 + 420 * x, n, 0.4);
  }
}
