// Klanglandschaft. Bis Fassung 6 vollständig erzeugt; seit Fassung 7 dazu Aufnahmen echter Orte (audio/library.js,
// audio/ambience.js), Hall nach Umgebung (audio/reverb.js) und Richtungshören über die Kopfform (HRTF).
// Fehlt die Klangbibliothek oder kann der Browser etwas nicht, bleibt der erzeugte Klang wie bisher.
// Wind nach Höhe und Tempo, Regen nach Wetter, Schritte, das Triebwerk des Jetpacks (jet.js) –
// und leise Glocken, deren Tonart sich aus den Koordinaten ergibt: Jeder Ort klingt ein wenig anders.
// Klänge, die an Dingen der Welt hängen (Wasser am Ufer, Geschirr am Café, Tram, Reifen), liegen in spatial.js.
// Schritte klingen nach dem Untergrund: Pflaster, Asphalt, Kies, Gras, Waldboden, Erde, Sand, Fels – nass anders als trocken.

import { HelmetSound } from './helmet.js';
import { hash2 } from '../core/math.js';
import { bus } from '../core/events.js';
import { JetSound } from './jet.js';
import { SpatialSound } from './spatial.js';
import { SoundLibrary } from './library.js';
import { ReverbBus, probeSurroundings } from './reverb.js';
import { Ambience, placeListener } from './ambience.js';

// Pentatonische Skalen (Halbtöne über dem Grundton)
const SCALES = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 5, 7, 9], [0, 2, 4, 7, 11]];

export class Soundscape {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.root = 146.8;
    this.scale = SCALES[0];
    this._next = 0;
    this._t = 0;
    this._thrust = 0;      // Schub des Jetpacks (Ereignis 'player:jet')
    this.jet = null;
    bus.on('player:jet', (v) => { this._thrust = v; });
    bus.on('player:mode', (mode) => { if (mode === 'glide') this._ignite(); });
    bus.on('player:land', () => this.thump());
    // Ist die Figur ein Wesen aus dem Baukasten, schweigt das Triebwerk; zu hören sind Schwimmstöße und weich aufsetzende Füße
    this.wesen = 0; bus.on('gestalt', (g) => { this.wesen = g.wesen ? g.hoehe : 0; }); bus.on('wesen:stoss', (k) => this.stoss(k)); bus.on('wesen:tritt', (k) => this.tritt(k));
  }

  /** Muss aus einer Nutzergeste heraus aufgerufen werden. */
  start() {
    if (this.ctx || !this.enabled) return;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.0001;
    // Begrenzer vor dem Ausgang: fängt Spitzen ab, wenn mehrere Klänge zusammenfallen (Telefonlautsprecher verzerren schnell)
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -14; limit.knee.value = 8; limit.ratio.value = 8; limit.attack.value = 0.004; limit.release.value = 0.25;
    // Unter Wasser kommt nur Tiefes an (world/dive.js); an der Luft ist dieses Filter offen
    this.water = c.createBiquadFilter(); this.water.type = 'lowpass'; this.water.frequency.value = 20000; this.water.Q.value = 0.4;
    // Wer spricht, hat Vorrang: Alles andere läuft über „leiser“ und macht Platz, solange jemand in der Nähe redet (platz)
    this.leiser = c.createGain(); this.master.connect(this.leiser); this.leiser.connect(this.water); this.water.connect(limit); limit.connect(c.destination);
    // Stimmen haben ihren eigenen Weg am Filter des Wassers vorbei: Brummen weg, Sprachhöhen heraus, Leises und Lautes
    // angeglichen, zuletzt der Regler aus den Einstellungen
    this.stimmen = c.createGain(); this.stimmRegler = c.createGain(); this.stimmRegler.gain.value = this._stimmPegel();
    const tief = c.createBiquadFilter(), klar = c.createBiquadFilter(), gleich = c.createDynamicsCompressor();
    tief.type = 'highpass'; tief.frequency.value = 70; klar.type = 'peaking'; klar.frequency.value = 2700; klar.Q.value = 0.8; klar.gain.value = 4;
    gleich.threshold.value = -28; gleich.knee.value = 14; gleich.ratio.value = 3; gleich.attack.value = 0.004; gleich.release.value = 0.18;
    this.stimmen.connect(tief); tief.connect(klar); klar.connect(gleich); gleich.connect(this.stimmRegler); this.stimmRegler.connect(limit);
    this.master.gain.setTargetAtTime(0.9, c.currentTime, 1.5);
    // Pegelmesser am Ausgang (für Prüfungen: sound.meter())
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 2048;
    limit.connect(this.analyser);
    // Hall des Ortes und Klangbibliothek
    this.reverb = new ReverbBus(c, this.master);
    this.stimmHall = c.createGain(); this.stimmHall.gain.value = Math.min(1.4, this._stimmPegel()); this.stimmHall.connect(this.reverb.input);   // auch der Hall der Stimmen folgt dem Regler
    this.lib = new SoundLibrary(c);
    this.lib.init();
    this._stepSend = c.createGain(); this._stepSend.gain.value = 0.55;
    this._stepSend.connect(this.reverb.input);
    this._probeT = 0; this.env = null;

    // Hallraum: Verzögerung mit Rückkopplung
    this.delay = c.createDelay(1.2);
    this.delay.delayTime.value = 0.42;
    const fb = c.createGain(); fb.gain.value = 0.46;
    const damp = c.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2100;
    this.delay.connect(damp); damp.connect(fb); fb.connect(this.delay);
    const wet = c.createGain(); wet.gain.value = 0.5;
    damp.connect(wet); wet.connect(this.master);

    // Rauschen für Wind, Regen, Schritte
    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const data = this.noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 6 + w * 0.12; }
    const loop = (filterType, freq, q) => {
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const f = c.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.master); src.start();
      return { f, g };
    };
    this.wind = loop('bandpass', 420, 0.6);
    this.deep = loop('lowpass', 150, 0.7);        // das Rauschen in den Ohren beim Tauchen
    this.rain = loop('highpass', 2600, 0.3);
    this.jet = new JetSound(c, this.master, this.noise);
    this.helmet = new HelmetSound(c, this.master, this.noise);
    this.spatial = new SpatialSound(c, this.master, this.noise, { reverb: this.reverb, lib: this.lib });
    this.ambience = new Ambience(c, this.master, this.reverb, this.lib, this.noise);
    if (this._bound) this.spatial.bind(...this._bound);

    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else if (this.enabled) this.ctx.resume(); });
  }

  /** Nach jeder Geste aufrufen: weckt den Audiokontext, falls der Browser ihn angehalten hat. */
  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) this.start();
    else if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
  }

  setEnabled(on) {
    this.enabled = on;
    if (!this.ctx) { if (on) this.start(); return; }
    if (on) this.ctx.resume(); else this.ctx.suspend();
  }

  // ── Stimmen (stimme/stimme.js): lauter und leiser, und Platz für den, der spricht

  /** Lautstärke der Stimmen: 0 stumm, 1 normal, 2 doppelt so laut */
  stimmLaut(v) {
    this.stimmV = Number.isFinite(Number(v)) ? Math.min(2, Math.max(0, Number(v))) : 1;
    if (this.stimmRegler) { const n = this.ctx.currentTime, p = this._stimmPegel(); this.stimmRegler.gain.setTargetAtTime(p, n, 0.03); this.stimmHall.gain.setTargetAtTime(Math.min(1.4, p), n, 0.03); }
    try { localStorage.setItem('terra.stimme', String(this.stimmV)); } catch { /* der Auftakt spricht dann mit normaler Lautstärke */ }
  }
  _stimmPegel() { const v = this.stimmV ?? 1; return v <= 1 ? v ** 1.5 : 1 + (v - 1) * 1.6; }
  /** Jemand spricht dauer Sekunden lang. nah: 0 weit weg … 1 direkt am Ohr */
  platz(nah, dauer) {
    if (!this.leiser || !(nah > 0.04)) return;
    const n = this.ctx.currentTime, g = this.leiser.gain, v = this.stimmV ?? 1, ziel = 1 - 0.62 * Math.min(1, nah) * (v > 0 ? Math.min(1.25, 0.5 + 0.5 * v) : 0);
    this._platzZiel = n < (this._platzBis || 0) ? Math.min(this._platzZiel, ziel) : ziel; this._platzBis = Math.max(this._platzBis || 0, n + dauer);
    g.cancelScheduledValues(n); g.setTargetAtTime(this._platzZiel, n, 0.09); g.setTargetAtTime(1, this._platzBis, 0.4);
  }
  /** Niemand spricht mehr */
  frei() { if (!this.leiser || !this._platzBis) return; const n = this.ctx.currentTime, g = this.leiser.gain; this._platzBis = 0; g.cancelScheduledValues(n); g.setTargetAtTime(1, n, 0.35); }

  /** Weltbezug für den räumlichen Ton: Orte der Ausstattung, Kollision, Fahrzeuge. */
  bind(world, traffic) { this._bound = [world, traffic]; this.spatial?.bind(world, traffic); }

  /** Eintauchen (down) oder Auftauchen: ein Schwall Wasser, der dunkler oder heller wird. */
  splash(down = true) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const c = this.ctx, n = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 0.5;
    f.frequency.setValueAtTime(down ? 1500 : 420, n); f.frequency.exponentialRampToValueAtTime(down ? 220 : 1900, n + 0.7); g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.5, n + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, n + 1.3);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(n, Math.random()); s.stop(n + 1.4);
  }

  /** Tonart des Ortes aus seinen Koordinaten. */
  setPlace(lat, lon) {
    const h = hash2(Math.round(lat * 20), Math.round(lon * 20));
    this.root = 110 * 2 ** (Math.floor(h * 12) / 12);
    this.scale = SCALES[Math.floor(hash2(Math.round(lon * 20), Math.round(lat * 20)) * SCALES.length)];
    this._next = this._t + 2.5;
  }

  _bell(freq, gain) {
    const c = this.ctx, now = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.01;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
    const g2 = c.createGain(); g2.gain.value = 0.22;
    o.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(this.master); g.connect(this.delay);
    o.start(now); o2.start(now); o.stop(now + 4.4); o2.stop(now + 4.4);
  }

  /**
   * Ein Schritt. Der Untergrund bestimmt den Klang, Nässe legt ein Platschen darüber.
   * @param {string} [surface] stone · asphalt · gravel · grass · forest · earth · sand · rock
   * @param {number} [wet] 0 … 1
   */
  step(speed, surface = 'stone', wet = 0) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return; if (this.wesen) { this.lastStep = surface; return; }       // Wesen melden jeden Fuß selbst

    const c = this.ctx, now = c.currentTime, loud = 0.05 + Math.min(0.05, speed * 0.006), r = Math.random;
    // ein Stück Rauschen durch ein Filter: [Art, Frequenz, Güte, Pegel, Dauer, Versatz, Anstieg]
    const burst = (type, freq, q, gain, dur, at = 0, attack = 0.008) => {
      const src = c.createBufferSource(); src.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(), t0 = now + at; g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(this.master); g.connect(this._stepSend);   // der Tritt hallt von den Wänden zurück
      src.start(t0, r() * 1.5, dur + 0.03);
    };
    this.lastStep = surface;
    switch (surface) {
      case 'asphalt': burst('bandpass', 700 + r() * 250, 1, loud * 0.8, 0.085); break;
      case 'gravel': for (let k = 0; k < 3; k++) burst('highpass', 1900 + r() * 900, 0.6, loud * (0.5 + r() * 0.5), 0.035, k * 0.032 + r() * 0.01, 0.004); break;   // Knirschen: mehrere Körner
      case 'grass': burst('lowpass', 650, 0.5, loud * 0.55, 0.13, 0, 0.02); burst('bandpass', 3400, 0.5, loud * 0.14, 0.1, 0.01, 0.02); break;
      case 'forest': burst('lowpass', 520, 0.5, loud * 0.6, 0.14, 0, 0.02); burst('bandpass', 2900, 0.6, loud * 0.2, 0.09, 0.015, 0.015);
        if (r() < 0.1) burst('bandpass', 2400, 5, loud * 0.9, 0.03, 0.03, 0.002); break;                       // ein Zweig knackt
      case 'earth': burst('lowpass', 480, 0.6, loud * 0.75, 0.1, 0, 0.012); break;
      case 'sand': burst('highpass', 1700, 0.3, loud * 0.4, 0.16, 0, 0.03); break;
      case 'rock': burst('bandpass', 1100 + r() * 300, 2, loud, 0.06); burst('highpass', 3800, 0.5, loud * 0.3, 0.014, 0, 0.002); break;
      default: burst('bandpass', 1350 + r() * 450, 1.6, loud, 0.07); burst('highpass', 4200, 0.5, loud * 0.22, 0.012, 0, 0.002);   // Pflaster: klarer Tritt
    }
    if (wet > 0.3) {
      const soft = surface === 'grass' || surface === 'forest' || surface === 'earth';
      if (soft) burst('lowpass', 380, 0.8, loud * 0.5 * wet, 0.12, 0.01, 0.02);                                 // nasser Boden schmatzt
      else burst('highpass', 3000, 0.3, loud * 0.7 * wet, 0.17, 0.005, 0.01);                                   // auf Befestigtem platscht es
    }
  }

  _ignite() {
    if (this.wesen) return;
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running' || !this.jet) return;
    this.jet.ignite(this.noise, this.master);
  }

  /** Ein Schwimmstoß durch Luft oder Wasser: ein weicher Atemzug, darunter ein kaum hörbarer Ton, der absinkt. k: Stärke 0…1 */
  stoss(k = 0.6) {
    if (!this.wesen || !this.ctx || !this.enabled || this.ctx.state !== 'running') return; const c = this.ctx, n = c.currentTime, tief = Math.min(1.6, Math.sqrt(1.6 / this.wesen)), v = (0.026 + 0.05 * k) * (this._t - (this._stossT ?? -9) < 0.5 ? 0.5 : 1); this._stossT = this._t; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.playbackRate.value = 0.7; f.type = 'lowpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(190 * tief, n); f.frequency.linearRampToValueAtTime((420 + 380 * k) * tief, n + 0.22); f.frequency.exponentialRampToValueAtTime(150 * tief, n + 1.0); g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(v, n + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, n + 1.15); s.connect(f); f.connect(g); g.connect(this.master); g.connect(this._stepSend); s.start(n, Math.random()); s.stop(n + 1.2);
    const o = c.createOscillator(), h = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150 * tief, n); o.frequency.exponentialRampToValueAtTime(92 * tief, n + 0.9); h.gain.setValueAtTime(0.0001, n); h.gain.linearRampToValueAtTime(v * 0.55, n + 0.16); h.gain.exponentialRampToValueAtTime(0.0001, n + 1.0); o.connect(h); h.connect(this.master); o.start(n); o.stop(n + 1.1);
  }
  /** Ein weicher Fuß setzt auf: ein kleines Tupfen, bei Saugnäpfen mit einem Hauch von Schmatzen */
  tritt(k = 0.3) {
    if (!this.wesen || !this.ctx || !this.enabled || this.ctx.state !== 'running') return; const c = this.ctx, n = c.currentTime; if (n - (this._trittT || 0) < 0.07) return; this._trittT = n; const v = 0.02 + 0.05 * Math.min(1, k), o = c.createOscillator(), g = c.createGain(), f0 = (150 + 60 * Math.random()) * Math.min(1.5, Math.sqrt(1.4 / this.wesen)); o.type = 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f0 * 0.55, n + 0.09); g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(v, n + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.13); o.connect(g); g.connect(this.master); g.connect(this._stepSend); o.start(n); o.stop(n + 0.15);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = 900 + 500 * Math.random(); f.Q.value = 1.4; h.gain.setValueAtTime(0.0001, n); h.gain.exponentialRampToValueAtTime(v * 0.32, n + 0.01); h.gain.exponentialRampToValueAtTime(0.0001, n + 0.07); s.connect(f); f.connect(h); h.connect(this.master); s.start(n, Math.random()); s.stop(n + 0.09);
  }

  /** Dumpfer Stoß beim Aufsetzen. */
  thump() {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const c = this.ctx, now = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(95, now); o.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.2, now + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    o.connect(g); g.connect(this.master); g.connect(this._stepSend); o.start(now); o.stop(now + 0.3);
    if (!this.wesen) this.step(3);
  }

  /** Donner: nah ein Krachen mit langem Nachrollen, fern nur ein dumpfes Grollen. */
  thunder({ distance = 2000, ground = true } = {}) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const c = this.ctx, now = c.currentTime;
    const near = Math.max(0, 1 - distance / 2500);             // 1 = direkt über mir
    const level = (ground ? 0.9 : 0.5) / (1 + distance / 900);
    const dur = 4 + Math.random() * 3 + distance / 1500;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    src.playbackRate.value = 0.22 + near * 0.2;                 // tief abgespielt wird aus Rauschen ein Grollen
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 110 + near * 700; lp.Q.value = 0.4;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, now);
    const attack = 0.015 + (1 - near) * 0.5;                     // nah schlagartig, fern anschwellend
    g.gain.exponentialRampToValueAtTime(level, now + attack);
    let t = now + attack, v = level;                             // Nachrollen in Wellen
    while (t < now + dur) {
      t += 0.35 + Math.random() * 0.6; v *= 0.45 + Math.random() * 0.45;
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v * (Math.random() < 0.35 ? 1.6 : 1)), t);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    lp.frequency.exponentialRampToValueAtTime(70, now + dur);
    src.connect(lp); lp.connect(g); g.connect(this.master); g.connect(this._stepSend);   // Donner rollt zwischen Häusern und Hängen nach
    src.start(now, Math.random() * this.noise.duration * 0.5); src.stop(t + 1.4);
    if (near > 0.45) {                                           // das Krachen des nahen Einschlags
      const crack = c.createBufferSource(); crack.buffer = this.noise;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.5;
      const cg = c.createGain(); cg.gain.setValueAtTime(level * 0.9 * near, now); cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      crack.connect(bp); bp.connect(cg); cg.connect(this.master); crack.start(now); crack.stop(now + 0.4);
    }
  }

  /** Pegel am Ausgang in dBFS (Effektivwert und Spitze über die letzten rund 40 ms) – für Prüfungen. */
  meter() {
    if (!this.analyser) return null;
    const a = this._meterBuf || (this._meterBuf = new Float32Array(this.analyser.fftSize));
    this.analyser.getFloatTimeDomainData(a);
    let sum = 0, peak = 0;
    for (let i = 0; i < a.length; i++) { sum += a[i] * a[i]; peak = Math.max(peak, Math.abs(a[i])); }
    const db = (v) => (v > 1e-7 ? +(20 * Math.log10(v)).toFixed(1) : -140);
    return { rms: db(Math.sqrt(sum / a.length)), peak: db(peak) };
  }

  /**
   * @param {object} s { active, speed, agl, night, rain, storm, wet, x, y, z, bearing, pitch, hour, temp, wind, lat, lon, now }
   *   – Ort und Blick der Kamera für den räumlichen Ton, Ortszeit und Wetter für den Klang des Ortes
   */
  update(dt, s) {
    this._t += dt;
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const active = s.active ? 1 : 0;
    const under = active && s.under ? 1 : 0;
    this.water.frequency.setTargetAtTime(under ? 620 : 20000, now, under ? 0.05 : 0.12);
    this.deep.g.gain.setTargetAtTime(under * 0.22, now, 0.3);
    this.helmet?.set(s.space || null, dt);                 // im All: nur der Anzug ist zu hören
    s.fresh = this.spatial?._w0 ? 1 : 0;                   // Süßwasser in der Nähe (für die Frösche)
    const height = Math.min(1, s.agl / 800), fast = Math.min(1, s.speed / 60);
    const storm = s.storm || 0;
    // Hörer an die Kamera; Umgebung abtasten (Hall, Anteil Grün/Stein) – ein paar Mal je Sekunde reicht
    placeListener(this.ctx, s.x, s.y, s.z, s.bearing, s.pitch || 0); if (Number.isFinite(s.x + s.y + s.z)) this.kopf = [s.x, s.y, s.z];
    const world = this._bound?.[0], tief = world?.own?.raum?.();      // tief: [Raum, Hallanteil] – unter der Erde weht kein Wind und singt kein Vogel
    this._probeT -= dt;
    if (active && world && this._probeT <= 0 && Number.isFinite(s.x + s.y + s.z)) {
      this._probeT = 0.6;
      if (tief) { this.env = null; this.reverb.set(tief[0], tief[1]); } else try { this.env = probeSurroundings(world, s, s.agl || 0); this.reverb.set(this.env.kind, this.env.wet); } catch { this.env = null; }
    }
    if (tief) { this.wind.g.gain.setTargetAtTime(0, now, 0.4); this.rain.g.gain.setTargetAtTime(0, now, 0.4); this.ambience?.update(dt, { ...s, active: 0 }, null); this.jet?.set(0, 0); this.spatial?.update(dt, { ...s, active: 0 }); return;
    }
    // Mit Aufnahmen trägt das erzeugte Rauschen nur noch den Fahrtwind am Ohr und einen Rest Regen aus der Nähe
    const beds = this.ambience?.hasBeds ? 1 : 0;
    this.wind.g.gain.setTargetAtTime(active * (0.012 * (1 - beds) + height * 0.05 * (1 - 0.6 * beds) + fast * 0.07 + storm * 0.05 * (1 - beds)), now, 0.4);
    this.wind.f.frequency.setTargetAtTime(320 + fast * 900 + height * 260, now, 0.5);
    this.rain.g.gain.setTargetAtTime(active * s.rain * (0.09 + storm * 0.06) * (1 - height * 0.6) * (1 - 0.7 * beds), now, 0.8);
    this.ambience?.update(dt, s, this.env);
    // Triebwerk: hoch oben steht die Kamera weit weg – dort tritt es hinter den Wind zurück
    this.jet?.set(active && !this.wesen ? this._thrust : 0, height);
    this.spatial?.update(dt, s);

    if (active && !this.hush && this._t >= this._next) {     // hush: eine Tour bringt ihre eigene Musik mit
      const calm = s.night > 0.5 ? 1.5 : 1;
      this._next = this._t + (3.2 + Math.random() * 5.5) * calm;
      const deg = this.scale[Math.floor(Math.random() * this.scale.length)];
      const octave = Math.random() < (s.night > 0.5 ? 0.25 : 0.55) ? 2 : 1;
      this._bell(this.root * octave * 2 ** (deg / 12), 0.05 * (1 - height * 0.5));
      if (Math.random() < 0.3) setTimeout(() => { if (this.ctx?.state === 'running') this._bell(this.root * 2 ** ((deg + 7) / 12), 0.03); }, 380);
    }
  }
}
