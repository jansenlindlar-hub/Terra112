// Räumlicher Ton: Klänge, die an Dingen der Welt hängen. Das Wasser plätschert dort, wo das Ufer ist, das Geschirr
// klirrt am Tisch des Cafés, die Tram rollt heran und wieder fort. Dreht man sich, wandern die Klänge mit –
// links bleibt links von der Blickrichtung. Alles ist erzeugt (gefiltertes Rauschen, kurze Sinustöne), keine Dateien.
//
// Sparsam gebaut: vier Dauerstimmen (zweimal Wasser, Tram, Reifen) und kurze Einzelklänge (Geschirr, Glocke).
// Jede Stimme: Quelle → Klangfilter → Dämpfung (Abstand, Häuser dazwischen) → Pegel → Richtung → Summe.
// Seit Fassung 7: Die Richtung rechnet der Browser über die Kopfform (HRTF) – mit Kopfhörern liegen Klänge auch vorn,
// hinten und oben, nicht nur links und rechts. Jede Stimme gibt einen Teil in den Hall des Ortes (audio/reverb.js),
// und das Wasser kommt, wenn die Klangbibliothek da ist, aus einer Aufnahme fließenden Wassers statt aus Rauschen.
// Lautstärke nach Abstand zur Kamera (auch in der Höhe: von oben dünnt der Straßenklang aus), leise Pegel für
// Telefonlautsprecher. Glocke und Geschirr sind Ereignisse mit Pausen, keine Schleifen.

import { SPOT } from '../data/build/props.js';
import { makePanner, placePanner } from './ambience.js';
import { LoopVoice } from './library.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Pegel nach Abstand: bis ref Meter voll, dann abfallend, bei max Metern still. */
const fall = (d, ref, max) => (ref / Math.max(ref, d)) * (1 - smooth(max * 0.6, max, d));

export class SpatialSound {
  /** @param {AudioContext} ctx @param {AudioNode} out Summe @param {AudioBuffer} noise Rauschen */
  constructor(ctx, out, noise, { reverb = null, lib = null } = {}) {
    this.ctx = ctx; this.out = out; this.noise = noise; this.reverb = reverb; this.lib = lib;
    this.world = null; this.traffic = null;
    this.voices = {
      water0: this._voice([['bandpass', 620, 0.5, 1]]),
      water1: this._voice([['bandpass', 760, 0.5, 1]]),
      tram: this._voice([['lowpass', 210, 0.7, 0.5], ['bandpass', 940, 7, 1]]),     // Rollen tief, dazu das Singen der Räder
      tyres: this._voice([['bandpass', 1100, 0.45, 1]]),
    };
    this._t = 0; this._scan = 0; this._clink = 2; this._bellAt = -99; this._tramD = 1e9; this._spots = [];
    this.last = {};                  // für Prüfungen: was gerade klingt
    this.events = { clink: 0, bell: 0 };
  }

  /** Weltbezug: Orte der Ausstattung (world.tiles.props), Kollision, Fahrzeuge. */
  bind(world, traffic) { this.world = world; this.traffic = traffic; }

  _pan() { return makePanner(this.ctx); }

  /** Anteil einer Stimme in den Hall des Ortes. */
  _send(node, amount) {
    if (!this.reverb?.ok) return;
    const g = this.ctx.createGain(); g.gain.value = amount;
    node.connect(g); g.connect(this.reverb.input);
    return g;
  }

  _voice(filters) {
    const c = this.ctx, lp = c.createBiquadFilter(), g = c.createGain(), pan = this._pan(), shape = [];
    lp.type = 'lowpass'; lp.frequency.value = 9000; g.gain.value = 0;
    for (const [type, freq, q, rate] of filters) {
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true; src.playbackRate.value = rate;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const fg = c.createGain(); fg.gain.value = 1;
      src.connect(f); f.connect(fg); fg.connect(lp); src.start(0, Math.random() * 1.5);
      shape.push({ f, g: fg });
    }
    lp.connect(g); g.connect(pan); pan.connect(this.out);
    this._send(g, 0.4);
    return { lp, g, pan, shape, blocked: 0, check: Math.random() * 0.35, x: 0, y: 0, z: 0, on: false };
  }

  /** Lage relativ zum Hörer: Abstand, Stereo-Lage (−1 links … 1 rechts), vorn/hinten (1 … −1). */
  _where(L, x, y, z) {
    const dx = x - L.x, dz = z - L.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, y - L.y);
    const rel = Math.atan2(dx, -dz) - L.bearing;
    return { d, pan: Math.sin(rel) * 0.9 * Math.min(1, flat / 1.5), front: Math.cos(rel) };
  }

  /** Steht ein Haus zwischen Hörer und Quelle? (drei Stichproben auf der Sichtlinie) */
  _blocked(L, x, y, z) {
    const col = this.world?.collision;
    if (!col) return false;
    for (const t of [0.25, 0.5, 0.75]) if (col.insideBuilding(L.x + (x - L.x) * t, L.z + (z - L.z) * t, L.y + (y + 1.2 - L.y) * t)) return true;
    return false;
  }

  /** Dauerstimme an einen Ort legen (oder mit level 0 verstummen lassen). */
  _set(name, dt, L, x, y, z, level, ref, max, bright = 9000) {
    const v = this.voices[name], now = this.ctx.currentTime;
    if (!(level > 0) || !Number.isFinite(x + y + z + L.x + L.y + L.z + L.bearing)) { if (v.on) { v.g.gain.setTargetAtTime(0, now, 0.25); v.on = false; } this.last[name] = null; return; }
    const w = this._where(L, x, y, z);
    v.check -= dt;
    if (v.check <= 0) { v.check = 0.35; v.blocked = this._blocked(L, x, y, z) ? 1 : 0; }
    // hinter Häusern dumpfer und leiser; mit dem Abstand verliert der Klang die Höhen; von hinten etwas matter
    const gain = level * fall(w.d, ref, max) * (v.blocked ? 0.5 : 1) * (0.82 + 0.18 * w.front);
    const cut = (v.blocked ? 850 : bright) * (1 - 0.55 * smooth(ref, max, w.d)) * (0.8 + 0.2 * w.front);
    v.g.gain.setTargetAtTime(gain, now, 0.12);
    v.lp.frequency.setTargetAtTime(Math.max(300, cut), now, 0.2);
    placePanner(v.pan, x, y, z, now, 0.06);
    v.on = true;
    this.last[name] = { d: +w.d.toFixed(1), pan: +w.pan.toFixed(2), gain: +gain.toFixed(4), cut: Math.round(cut), blocked: !!v.blocked };
  }

  /** Kurzer Einzelklang an einem Ort: Töne [Frequenz, Pegel, Dauer, Versatz]. */
  _ping(L, x, y, z, tones, ref, max, noiseBurst = 0) {
    const c = this.ctx, now = c.currentTime, w = this._where(L, x, y, z);
    const blocked = this._blocked(L, x, y, z), level = fall(w.d, ref, max) * (blocked ? 0.45 : 1);
    this.last.ping = { d: +w.d.toFixed(1), pan: +w.pan.toFixed(2), level: +level.toFixed(3), blocked };
    if (level < 0.02) return false;
    const pan = this._pan(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = blocked ? 1400 : 11000;
    if (pan.positionX) { pan.positionX.value = x; pan.positionY.value = y; pan.positionZ.value = z; } else pan.setPosition?.(x, y, z);
    lp.connect(pan); pan.connect(this.out);
    const send = this._send(lp, 0.5);
    let end = now;
    for (const [freq, gain, dur, at] of tones) {
      const o = c.createOscillator(), g = c.createGain(), t0 = now + at;
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * level), t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(lp); o.start(t0); o.stop(t0 + dur + 0.02);
      end = Math.max(end, t0 + dur + 0.05);
    }
    if (noiseBurst) {
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 600;
      g.gain.setValueAtTime(noiseBurst * level, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      src.connect(f); f.connect(g); g.connect(lp); src.start(now, Math.random(), 0.08);
    }
    setTimeout(() => { try { pan.disconnect(); lp.disconnect(); send?.disconnect(); } catch { /* schon fort */ } }, (end - now) * 1000 + 200);
    return true;
  }

  /**
   * @param {object} s { active, x, y, z, bearing (Kamera), night, wet, rain, storm }
   */
  update(dt, s) {
    if (!s.active || !this.world) { for (const name of Object.keys(this.voices)) this._set(name, dt, s, 0, 0, 0, 0); return; }
    this._t += dt;
    const L = s, props = this.world.tiles?.props, now = this.ctx.currentTime;
    // ── Wasser am Ufer: die zwei nächsten Stellen, jede mit eigenem, langsamem Wellengang
    this._scan -= dt;
    if (this._scan <= 0 && props) {
      this._scan = 0.4;
      const near = props.spotsNear(SPOT.water, L.x, L.z, 70, this._spots);
      this._w0 = near[0] ? { x: near[0].x, y: near[0].y, z: near[0].z } : null;
      const b = near.find((q) => this._w0 && Math.hypot(q.x - this._w0.x, q.z - this._w0.z) > 14);
      this._w1 = b ? { x: b.x, y: b.y, z: b.z } : null;
      this._cafes = props.spotsNear(SPOT.cafe, L.x, L.z, 34, []).slice(0, 3);
    }
    // Wasser aus der Aufnahme, sobald sie geladen ist: das Rauschen der beiden Stimmen verstummt, die Aufnahme tritt an seine Stelle
    if (!this._stream && this.lib?.state === 'ready' && (this._w0 || this._w1)) {
      const b = this.lib.get('stream');
      if (b) {
        this._stream = [this.voices.water0, this.voices.water1].map((v) => {
          for (const sh of v.shape) sh.g.gain.setTargetAtTime(0, now, 0.5);
          const loop = new LoopVoice(this.ctx, v.lp, 2);
          loop.setBuffer(b); loop.level(3.4, 0.5);          // die Aufnahme ist leiser gepackt als das Rauschen
          return loop;
        });
      }
    }
    const swell = (ph) => 0.55 + 0.45 * Math.sin(this._t * 0.9 + ph) * Math.sin(this._t * 0.37 + ph * 1.7);
    const calm = 1 - 0.5 * Math.min(1, s.rain || 0);     // im Regen geht das Plätschern im Rauschen unter
    if (this._w0) this._set('water0', dt, L, this._w0.x, this._w0.y - 0.6, this._w0.z, 0.075 * swell(0) * calm, 5, 46, 5200); else this._set('water0', dt, L, 0, 0, 0, 0);
    if (this._w1) this._set('water1', dt, L, this._w1.x, this._w1.y - 0.6, this._w1.z, 0.06 * swell(2.1) * calm, 5, 46, 5200); else this._set('water1', dt, L, 0, 0, 0, 0);

    // ── Geschirr am besetzten Café: einzelne Klänge mit Pausen – bei Tag und trockenem Wetter
    this._clink -= dt;
    if (this._clink <= 0) {
      this._clink = 1.4 + Math.random() * 4.5;
      const open = (s.night || 0) < 0.85 && (s.wet || 0) < 0.3 && (s.storm || 0) < 0.2;
      const c = open && this._cafes?.length ? this._cafes[(Math.random() * this._cafes.length) | 0] : null;
      if (c) {
        const f = 2300 + Math.random() * 1900, soft = 0.022 + Math.random() * 0.016, tones = [[f, soft, 0.16 + Math.random() * 0.1, 0], [f * 2.76, soft * 0.35, 0.09, 0]];
        if (Math.random() < 0.45) tones.push([f * (0.9 + Math.random() * 0.25), soft * 0.7, 0.14, 0.07 + Math.random() * 0.08]);
        if (this._ping(L, c.x, c.y, c.z, tones, 3, 30, Math.random() < 0.3 ? 0.03 : 0)) this.events.clink++;
      }
    }

    // ── Tram und Reifen: die nächsten Fahrzeuge
    let tram = null, car = null, td = 110, cd = 46;
    for (const c of this.traffic?.cars || []) {
      if (!c.on || c.lead || c.grow < 0.5) continue;
      const d = Math.hypot(c.x - L.x, c.z - L.z, c.y - L.y);
      if (c.tram) { if (d < td) { td = d; tram = c; } } else if (Math.abs(c.v) > 1.5 && d < cd) { cd = d; car = c; }
    }
    if (tram) {
      const v = Math.min(1, Math.abs(tram.v) / 9), vt = this.voices.tram;
      vt.shape[1].g.gain.setTargetAtTime(0.25 + v * 0.75, now, 0.3);           // das Singen wächst mit dem Tempo
      vt.shape[1].f.frequency.setTargetAtTime(760 + v * 380, now, 0.3);
      this._set('tram', dt, L, tram.x, tram.y + 1, tram.z, 0.05 + 0.16 * v, 7, 105, 7000);
      // Glocke: nur diese Tram, nur wenn sie fahrend näher kommt – und dann lange nicht wieder
      if (td < 48 && td < this._tramD - 0.02 && Math.abs(tram.v) > 2 && this._t - this._bellAt > 28) {
        this._bellAt = this._t;
        if (this._ping(L, tram.x, tram.y + 2.5, tram.z, [[1245, 0.11, 0.55, 0], [1868, 0.05, 0.4, 0], [1245, 0.1, 0.6, 0.42], [1868, 0.045, 0.45, 0.42]], 8, 80)) this.events.bell++;
      }
      this._tramD = td;
    } else { this._set('tram', dt, L, 0, 0, 0, 0); this._tramD = 1e9; }
    if (car) {
      const v = Math.min(1, Math.abs(car.v) / 12), wet = Math.min(1, s.wet || 0), vt = this.voices.tyres;
      vt.shape[0].f.frequency.setTargetAtTime(900 + v * 500 + wet * 1500, now, 0.3);   // nasse Fahrbahn zischt heller
      this._set('tyres', dt, L, car.x, car.y + 0.3, car.z, (0.03 + 0.07 * v) * (1 + wet * 0.6), 5, 44, 8000);
    } else this._set('tyres', dt, L, 0, 0, 0, 0);
  }
}
