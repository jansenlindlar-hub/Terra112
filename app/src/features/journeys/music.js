// Die Landschaft komponiert.
//
// Eine Tour hat keine Musik „darüber“ – sie entsteht aus dem, was unter der Route liegt. In ruhigem Puls tastet das Stück
// das Land ein paar Sekunden voraus ab:
//   Höhe von Dächern und Hügeln   → Tonhöhe (die Silhouette wird zur Melodie)
//   Wasser, Häuser, Wald, Wiese,  → Klangfarbe: Glas, Filzklavier, Holz, Harfe; Gipfel und Schnee: Klangschale
//   Fels, Schnee
//   links und rechts der Route    → links und rechts im Ohr
//   Sonnenhöhe                    → Tonart (hell am Tag, dunkler zur Nacht) und Klangfarbe der Flächen
//   Flughöhe                      → je höher, desto weniger Töne und desto weiter der Raum
// Grundton und Skala stammen aus den Koordinaten des Ortes. Dieselbe Route klingt deshalb immer verwandt, und keine zwei
// Orte klingen gleich.
//
// Im All gibt es nichts abzutasten. Dort summen die Himmelskörper: Ihre Umlaufzeit, um viele Oktaven nach oben versetzt
// (Töne = 2^n / Umlaufzeit, die Oktaven sind frei gewählt). Die Zahlen sind echt; hören kann man sie im All natürlich nicht.
//
// Kein Heilversprechen: Das ist ruhige Musik, keine Therapie.

import { INSTRUMENTS, hall } from './instruments.js';

const semi = (n) => 2 ** (n / 12);
// Tonleitern von hell nach dunkel; gespielt werden bevorzugt die fünf Töne ohne Halbtonreibung
const MODES = {
  lydisch: { scale: [0, 2, 4, 6, 7, 9, 11], penta: [0, 2, 4, 7, 9], chords: [[0, 4, 7, 11], [2, 6, 9, 14], [-3, 4, 7, 12], [0, 7, 9, 16]] },
  dur: { scale: [0, 2, 4, 5, 7, 9, 11], penta: [0, 2, 4, 7, 9], chords: [[0, 4, 7, 14], [-3, 4, 7, 12], [-7, 0, 4, 9], [-5, 2, 7, 11]] },
  dorisch: { scale: [0, 2, 3, 5, 7, 9, 10], penta: [0, 3, 5, 7, 10], chords: [[0, 3, 7, 14], [-7, 0, 5, 9], [-2, 5, 10, 14], [0, 7, 10, 15]] },
  moll: { scale: [0, 2, 3, 5, 7, 8, 10], penta: [0, 3, 5, 7, 10], chords: [[0, 3, 7, 14], [-4, 3, 8, 12], [-9, 3, 7, 10], [-2, 2, 5, 10]] },
};
/** Umlaufzeiten in Tagen (siderisch; NASA Planetary Fact Sheet) – beim Mond um die Erde, sonst um die Sonne. */
const PERIOD = { mercury: 87.969, venus: 224.701, earth: 365.256, mars: 686.98, jupiter: 4332.589, saturn: 10759.22, uranus: 30685.4, neptune: 60189, moon: 27.3217, io: 1.769, europa: 3.551, ganymede: 7.155, callisto: 16.689, titan: 15.945 };
/** Ton eines Himmelskörpers im Bereich lo … 2·lo Hz. */
export function planetTone(key, lo = 98) {
  const p = PERIOD[key]; if (!p) return null;
  let f = 1 / (p * 86400); while (f < lo) f *= 2;
  return f;
}

/** Alle Instrumente und der Raum, fertig gerechnet (rund eine halbe Sekunde – deshalb meist in music-worker.js). */
export const makeBank = (sr) => ({ inst: Object.fromEntries(Object.entries(INSTRUMENTS).map(([k, make]) => [k, make(sr)])), hall: hall(sr, 6.5) });
/** Dasselbe in einem eigenen Faden; wo das nicht geht, eben hier. */
export function loadBank(sr) {
  return new Promise((done) => {
    const here = () => done(makeBank(sr));
    try { const w = new Worker(new URL('./music-worker.js', import.meta.url), { type: 'module' }), t = setTimeout(() => { w.terminate(); here(); }, 9000); w.onmessage = (e) => { clearTimeout(t); w.terminate(); done(e.data); }; w.onerror = () => { clearTimeout(t); w.terminate(); here(); }; w.postMessage(sr); } catch { here(); }
  });
}

export class JourneyMusic {
  /** @param {BaseAudioContext} ctx  @param {AudioNode} out */
  constructor(ctx, out, random = Math.random, bank = null) {
    this.c = ctx; this.random = random; bank = bank || makeBank(ctx.sampleRate);
    const c = ctx, sr = c.sampleRate;
    this.bus = c.createGain(); this.bus.gain.value = 0;
    this.dry = c.createGain(); this.dry.gain.value = 0.8;
    this.wet = c.createGain(); this.wet.gain.value = 0.9;
    this.send = c.createGain();
    const h = bank.hall, ir = c.createBuffer(2, h[0].length, sr);
    ir.copyToChannel(h[0], 0); ir.copyToChannel(h[1], 1);
    this.conv = c.createConvolver(); this.conv.buffer = ir;
    this.send.connect(this.conv); this.conv.connect(this.wet);
    const soft = c.createDynamicsCompressor(); soft.threshold.value = -20; soft.knee.value = 14; soft.ratio.value = 3; soft.attack.value = 0.02; soft.release.value = 0.5;
    this.dry.connect(soft); this.wet.connect(soft); soft.connect(this.bus); this.bus.connect(out);
    this.buf = {};
    for (const [k, i] of Object.entries(bank.inst)) { const b = c.createBuffer(1, i.data.length, sr); b.copyToChannel(i.data, 0); this.buf[k] = { b, f: i.freq }; }
    // Flächen: vier Stimmen, jede aus zwei leicht verstimmten Wellen durch ein sehr weiches Filter
    const wave = c.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.42, 0.2, 0.11, 0.05, 0.03, 0.015]), { disableNormalization: false });
    this.pad = c.createGain(); this.pad.gain.value = 0.0;
    this.padF = c.createBiquadFilter(); this.padF.type = 'lowpass'; this.padF.frequency.value = 700; this.padF.Q.value = 0.4;
    this.padF.connect(this.pad); this.pad.connect(this.dry); this.pad.connect(this.send);
    this.voices = [0, 1, 2, 3].map((i) => {
      const g = c.createGain(); g.gain.value = 0.0; const p = c.createStereoPanner ? c.createStereoPanner() : null;
      if (p) { p.pan.value = [-0.55, 0.2, -0.15, 0.6][i]; g.connect(p); p.connect(this.padF); } else g.connect(this.padF);
      const o = [-5, 6].map((d) => { const x = c.createOscillator(); x.setPeriodicWave(wave); x.detune.value = d + i; x.connect(g); x.start(); return x; });
      return { g, o, f: 0 };
    });
    // Grund: ein tiefer Sinus, kaum zu hören, eher zu spüren
    this.sub = c.createOscillator(); this.sub.type = 'sine'; this.subG = c.createGain(); this.subG.gain.value = 0; this.sub.connect(this.subG); this.subG.connect(this.dry); this.sub.start();
    // Atemhilfe: ein Hauch, der mit dem Atemrhythmus kommt und geht (nur wenn gewünscht)
    const nl = c.createBuffer(1, sr * 3, sr), nd = nl.getChannelData(0); let l = 0; for (let i = 0; i < nd.length; i++) { l += 0.06 * ((this.random() * 2 - 1) - l); nd[i] = l * 3; }
    this.air = c.createBufferSource(); this.air.buffer = nl; this.air.loop = true; this.airF = c.createBiquadFilter(); this.airF.type = 'bandpass'; this.airF.frequency.value = 420; this.airF.Q.value = 0.7;
    this.airG = c.createGain(); this.airG.gain.value = 0; this.air.connect(this.airF); this.airF.connect(this.airG); this.airG.connect(this.dry); this.airG.connect(this.send); this.air.start();

    this.root = 146.83; this.mode = 'dur'; this.genes = { density: 1, bright: 1 };
    this.t = 0; this.next = 0; this.chordAt = 0; this.chord = 0; this.step = 0; this.last = 4; this.level = 0.9;
    this.space = null; this.on = false; this.history = [];
  }

  /** Ort: Grundton aus den Koordinaten (0 … 1), eine ruhige Lage zwischen E und d#. */
  setPlace(hash) { this.root = 82.41 * semi(Math.floor(hash * 12)); }
  start(fade = 6) { this.on = true; const g = this.bus.gain, n = this.c.currentTime; g.cancelScheduledValues(n); g.setTargetAtTime(this.level, n, fade / 3); this.next = this.t + 2; this.chordAt = 0; }
  stop(fade = 8) { this.on = false; const g = this.bus.gain, n = this.c.currentTime; g.cancelScheduledValues(n); g.setTargetAtTime(0, n, fade / 4); }
  setVolume(v) { this.level = v; if (this.on) this.bus.gain.setTargetAtTime(v, this.c.currentTime, 0.6); }

  /** Einen Ton spielen. @param {number} at Zeitpunkt (Audio-Uhr) */
  note(inst, freq, vel, pan = 0, at = this.c.currentTime, room = 0.7) {
    const c = this.c, i = this.buf[inst], s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    s.buffer = i.b; s.playbackRate.value = freq / i.f;
    f.type = 'lowpass'; f.frequency.value = Math.min(9000, 500 + 5200 * vel * this.genes.bright); f.Q.value = 0.2;
    g.gain.value = vel;
    s.connect(f); f.connect(g);
    let o = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, pan)); g.connect(p); o = p; }
    const a = c.createGain(), b = c.createGain(); a.gain.value = 1 - room * 0.55; b.gain.value = room;
    o.connect(a); o.connect(b); a.connect(this.dry); b.connect(this.send);
    s.start(Math.max(at, c.currentTime));
  }

  _setChord(notes, base, glide) {
    const n = this.c.currentTime;
    notes.forEach((s, i) => {
      const v = this.voices[i], f = base * semi(s) * (i === 3 ? 1 : 1);
      for (const o of v.o) { if (v.f === 0) o.frequency.setValueAtTime(f, n); else { o.frequency.cancelScheduledValues(n); o.frequency.setTargetAtTime(f, n + i * 0.7, glide); } }
      v.f = f; v.g.gain.setTargetAtTime([0.30, 0.22, 0.2, 0.15][i], n, 2.5);
    });
  }

  /**
   * @param {number} dt
   * @param {object} s { sunAlt, height (m über Grund), breath: 0…1|null, sample: (s) => { rel, kind, pan } | null, space: Schlüssel|null, energy: 0…1 }
   *   sample(sekunden voraus): Höhe über der Umgebung (rel, 0…1), Art des Untergrunds, Seite
   */
  update(dt, s) {
    this.t += dt;
    const c = this.c, n = c.currentTime;
    if (!this.on) return;
    const alt = s.sunAlt ?? 20, want = s.space ? 'lydisch' : alt > 14 ? 'lydisch' : alt > 2 ? 'dur' : alt > -7 ? 'dorisch' : 'moll';
    const M = MODES[want]; this.mode = want;
    const tone = s.space ? planetTone(s.space, 78) : null, base = tone || this.root;
    const spaceNow = s.space || '';
    if (this.t >= this.chordAt || spaceNow !== (this.space || '')) {
      this.space = spaceNow || null;
      this._setChord(M.chords[this.chord % M.chords.length], base * (base < 100 ? 2 : 1), 2.2);
      this.chord++; this.chordAt = this.t + (s.space ? 30 : 21) + this.random() * 9;
      if (s.space) this.note('bowl', base * 2, 0.22, (this.random() - 0.5) * 0.8, n, 0.95);
      this.sub.frequency.setTargetAtTime(base < 62 ? base : base / 2, n, 2.5);
    }
    const day = Math.max(0, Math.min(1, (alt + 8) / 30)), high = Math.min(1, (s.height || 0) / 1600), br = s.breath ?? 0.5;
    this.padF.frequency.setTargetAtTime((330 + 620 * day + 260 * high + 380 * (br - 0.5)) * (0.7 + 0.5 * this.genes.bright), n, 0.8);
    this.pad.gain.setTargetAtTime((s.space ? 0.20 : 0.135 + 0.05 * high) * (0.86 + 0.28 * br), n, 0.6);
    this.subG.gain.setTargetAtTime(s.space ? 0.085 : 0.05, n, 3);
    this.airG.gain.setTargetAtTime(s.breath === null || s.breath === undefined ? 0 : 0.004 + 0.032 * br, n, 0.35);
    this.airF.frequency.setTargetAtTime(300 + 420 * br, n, 0.4);

    if (this.t < this.next) return;
    // ── Melodie aus dem Land: ein ruhiger Puls mit Lücken, nie zwei gleiche Abstände
    const pulse = s.space ? 3.6 : 1.55 + 0.9 * high;
    this.next = this.t + pulse * (0.86 + 0.28 * this.random());
    this.step++;
    const q = s.sample ? s.sample(4.5) : null;
    if (!q && !s.space) return;
    const dens = (s.space ? 0.45 : 0.74 - 0.4 * high) * this.genes.density;
    if (this.random() > dens) return;
    if (s.space) {
      const deg = M.penta[Math.floor(this.random() * 5)], oct = this.random() < 0.6 ? 4 : 2;
      this.note(this.random() < 0.75 ? 'glass' : 'piano', base * oct * semi(deg), 0.10 + 0.08 * this.random(), (this.random() - 0.5) * 1.4, n, 0.98);
      return;
    }
    // Höhe → Stufe der Fünftonleiter über gut zwei Oktaven; große Sprünge werden gedämpft, damit es singt
    const target = Math.round(q.rel * 11), move = Math.max(-4, Math.min(4, target - this.last)); this.last = Math.max(0, Math.min(12, this.last + move));
    const f = base * (base < 110 ? 2 : 1) * 2 * semi(M.penta[this.last % 5] + 12 * Math.floor(this.last / 5));
    const inst = q.kind === 'water' ? 'glass' : q.kind === 'house' ? 'piano' : q.kind === 'forest' ? 'wood' : q.kind === 'peak' ? 'bowl' : q.kind === 'road' ? 'piano' : 'harp';
    const vel = (inst === 'bowl' ? 0.2 : inst === 'glass' ? 0.17 : inst === 'wood' ? 0.26 : 0.27) * (0.7 + 0.5 * this.random()) * (1 - 0.35 * high);
    this.history.push(this.last); if (this.history.length > 64) this.history.shift();
    this.note(inst, inst === 'bowl' ? f / 2 : f, vel, q.pan || 0, n, 0.62 + 0.3 * high);
    // manchmal antwortet eine zweite Stimme: die Terz oder Quinte der Leiter, etwas später, leiser, auf der anderen Seite
    if (this.random() < 0.24) this.note(inst, f * semi(M.penta[(this.last + 2) % 5] - M.penta[this.last % 5] + ((this.last % 5) + 2 >= 5 ? 12 : 0)), vel * 0.5, -(q.pan || 0), n + pulse * 0.5, 0.85);
  }

  /** Schwelle einer Tour (Anfang, Wolkendecke, Umlaufbahn, Ende): eine Schale. */
  gong(vel = 0.3) { this.note('bowl', this.root * (this.root < 110 ? 2 : 1), vel, 0, this.c.currentTime, 0.95); }
}
