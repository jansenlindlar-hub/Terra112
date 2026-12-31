// Klang des Ortes: Was man hört, wenn man stehen bleibt.
//
// Zwei Arten von Klängen, beide nach denselben Regeln an jedem Ort der Erde:
//   Klangbetten   – liegen um den Hörer: Wind (nach echtem Wind, Höhe, freier Lage), Regen (im Wald anders als auf
//                   Stein), das Brummen einer Stadt, Grillen in warmen Nächten.
//   Einzelklänge  – haben einen Ort im Raum und bleiben dort, wenn man sich dreht: Vögel in den Bäumen (am Morgen
//                   viele, im Regen keine), Krähen, ein Hund in der Ferne, der Hahn am Morgen, Vieh auf der Weide,
//                   Glocken zur vollen Stunde der Ortszeit.
// Die Aufnahmen kommen aus der Klangbibliothek (audio/library.js). Fehlt sie, bleiben Wind und Regen erzeugt, und die
// Einzelklänge entfallen. Wann was erklingt, ist aus Tageszeit, Jahreszeit, Wetter, Untergrund und Weltregion
// GESCHÄTZT – ob an einem Ort wirklich ein Hahn kräht, weiß die Karte nicht.

import { KLEIN } from '../core/geraet.js';
import { LoopVoice } from './library.js';
import { regionOf } from '../data/build/styles.js';
import { seasonAt } from '../data/palette.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Regionen, in denen Kirchenglocken zum Ortsbild gehören (grobe Schätzung nach Weltgegend). */
const BELL_REGIONS = new Set(['ce', 'fr', 'uk', 'med', 'nordic', 'ee', 'na', 'latam', 'oce']);

/** Räumliche Schallquelle: Richtung über die Kopfform (HRTF), Lautstärke regelt der Aufrufer selbst. */
export function makePanner(ctx) {
  if (typeof ctx.createPanner !== 'function') return ctx.createGain();
  const p = ctx.createPanner();
  p.panningModel = 'HRTF';
  p.distanceModel = 'linear'; p.rolloffFactor = 0;      // kein eingebauter Abfall mit der Entfernung
  p.refDistance = 1; p.maxDistance = 10000;
  return p;
}
export function placePanner(p, x, y, z, now, tau = 0.05) {
  if (!p.positionX) { p.setPosition?.(x, y, z); return; }
  if (!Number.isFinite(x + y + z)) return;
  p.positionX.setTargetAtTime(x, now, tau); p.positionY.setTargetAtTime(y, now, tau); p.positionZ.setTargetAtTime(z, now, tau);
}
/** Hörer: steht an der Kamera und blickt wie sie (x Ost, y oben, z Süd – dasselbe System wie WebAudio). */
export function placeListener(ctx, x, y, z, bearing, pitch = 0) {
  const l = ctx.listener, now = ctx.currentTime;
  if (!Number.isFinite(x + y + z + bearing + pitch)) return;
  const cp = Math.cos(pitch), fx = Math.sin(bearing) * cp, fy = -Math.sin(pitch), fz = -Math.cos(bearing) * cp;
  if (l.positionX) {
    l.positionX.setTargetAtTime(x, now, 0.03); l.positionY.setTargetAtTime(y, now, 0.03); l.positionZ.setTargetAtTime(z, now, 0.03);
    l.forwardX.setTargetAtTime(fx, now, 0.03); l.forwardY.setTargetAtTime(fy, now, 0.03); l.forwardZ.setTargetAtTime(fz, now, 0.03);
    l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
  } else { l.setPosition?.(x, y, z); l.setOrientation?.(fx, fy, fz, 0, 1, 0); }
}

export class Ambience {
  /**
   * @param {AudioContext} ctx  @param {AudioNode} out Summe  @param {ReverbBus} reverb  @param {SoundLibrary} lib
   * @param {AudioBuffer} noise Rauschpuffer der Klanglandschaft
   */
  constructor(ctx, out, reverb, lib, noise) {
    /* Wer sehr klein ist, hört die große Welt ferner und dumpfer (infinity/gespuer): ein Filter für die ganze Umgebung, sonst weit offen */
    this.fernF = ctx.createBiquadFilter(); this.fernF.type = 'lowpass'; this.fernF.frequency.value = 20000; this.fernF.Q.value = 0.3; this.fernF.connect(out); out = this.fernF;
    this.ctx = ctx; this.out = out; this.reverb = reverb; this.lib = lib;
    // Klangbetten aus Aufnahmen
    this.wind = new LoopVoice(ctx, out, 4);
    this.rain = new LoopVoice(ctx, out, 3);
    this.rainForest = new LoopVoice(ctx, out, 3);
    // Grillen: zwei Aufnahmen, links und rechts
    const side = (pan) => { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = pan; p.connect(out); return p; };
    this.cricketA = new LoopVoice(ctx, side(-0.55), 1.2);
    this.cricketB = new LoopVoice(ctx, side(0.6), 1.2);
    // Fassung 8: Stadt, belebter Platz, Meer, Möwen, Frösche (Aufnahmen, geladen erst wenn gebraucht)
    this.city = new LoopVoice(ctx, out, 4); this.square = new LoopVoice(ctx, out, 4);
    this.sea = new LoopVoice(ctx, out, 5); this.gulls = new LoopVoice(ctx, side(0.35), 4); this.frogs = new LoopVoice(ctx, side(-0.3), 3);
    // Brummen der Stadt: tiefes Rauschen, erzeugt (ferne Motoren, Lüftungen – kein einzelnes Ereignis)
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true; src.playbackRate.value = 0.45;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190; lp.Q.value = 0.4;
    this.hum = ctx.createGain(); this.hum.gain.value = 0;
    src.connect(lp); lp.connect(this.hum); this.hum.connect(out); src.start(0, Math.random());
    this._t = 0; this._voices = 0; this._bellSlot = -1; this._bellQueue = 0; this._bellAt = 0;
    this.events = { birds: 0, crows: 0, dogs: 0, rooster: 0, pasture: 0, bells: 0 };
    this.last = {};
    this.hasBeds = false; this._weg = 0;
    this.dry = false;           // Prüfhilfe: Einzelklänge nur zählen, nicht spielen
  }

  /** 0: wie immer, 1: sehr klein. Nur Wind, Brandung, Vögel und Stadt */
  set tiefe(g) { this.fernF.frequency.setTargetAtTime(20000 * Math.exp(-3.6 * Math.min(1, Math.max(0, g))), this.ctx.currentTime, 0.6); }
  /** Einzelklang an einem Ort der Welt. */
  _emit(buffer, L, o) {
    if (!buffer) return false;
    if (this.dry) return true;
    if (this._voices >= 7) return false;
    const c = this.ctx, now = c.currentTime;
    const src = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter(), pan = makePanner(c), send = c.createGain();
    src.buffer = buffer; src.playbackRate.value = o.rate || 1;
    const off = Math.min(Math.max(0, o.offset || 0), Math.max(0, buffer.duration - 0.5));
    const dur = Math.min((buffer.duration - off) / (o.rate || 1), o.dur || 99), fin = Math.min(0.25, dur * 0.3);
    // mit der Entfernung leiser und dumpfer; ferne Klänge tragen mehr Hall
    const far = clamp01((o.dist - 8) / 250);
    lp.type = 'lowpass'; lp.frequency.value = (o.bright || 12000) * (1 - 0.72 * far);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), now + fin);
    g.gain.setValueAtTime(Math.max(0.0002, o.gain), now + dur - fin);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    send.gain.value = 0.35 + 0.65 * far;
    const px = L.x + Math.sin(o.az) * o.dist, py = L.y + (o.up || 0), pz = L.z - Math.cos(o.az) * o.dist;
    if (pan.positionX) { pan.positionX.value = px; pan.positionY.value = py; pan.positionZ.value = pz; } else pan.setPosition?.(px, py, pz);
    src.connect(lp); lp.connect(g); g.connect(pan); pan.connect(this.out);
    if (this.reverb?.ok) { g.connect(send); send.connect(this.reverb.input); }
    src.start(now, off, dur * (o.rate || 1) + 0.05);
    this._voices++;
    src.onended = () => { this._voices--; for (const n of [lp, g, pan, send]) { try { n.disconnect(); } catch { /* schon fort */ } } };
    return true;
  }

  /**
   * @param {number} dt
   * @param {object} s Zustand: { active, x, y, z, agl, speed, night, rain, storm, wet, hour, temp, wind, lat, lon }
   * @param {object} env Ergebnis von probeSurroundings (oder null)
   */
  update(dt, s, env) {
    this._t += dt;
    const lib = this.lib, on = s.active ? 1 : 0, earth = s.own ? 0 : on;   // earth: Tiere und Städte gibt es nur auf der Erde
    const agl = s.agl || 0, low = 1 - smooth(60, 260, agl), rain = s.rain || 0, storm = s.storm || 0;
    const green = env?.green ?? 0.3, forest = env?.forest ?? 0, hard = env?.hard ?? 0.3, blocked = env?.blocked ?? 0;
    const urban = clamp01(blocked * 1.3 + hard * 0.5);

    // ── Klangbetten
    // Unter der Erde hört man davon nichts. Auf kleinen Geräten gehen die langen Aufnahmen dort aus dem Speicher (ausgepackt gut 50 MB); oben sind sie nach ein, zwei Sekunden wieder da
    if (!s.unten) this._weg = 0; else if (KLEIN && (this._weg += dt) > 4 && this.hasBeds) { for (const k of ['wind', 'rain', 'rainForest', 'cricketA', 'cricketB', 'city', 'square', 'sea', 'gulls', 'frogs']) this[k].setBuffer(null); this.hasBeds = false; lib?.vergiss(); }
    if (lib?.state === 'ready' && !(KLEIN && this._weg > 4)) {
      this.wind.setBuffer(lib.get('wind')); const nass = !KLEIN || rain > 0.02 || !!this.rain.buffer; if (nass) this.rain.setBuffer(lib.get('rain'));     // kleine Geräte holen den Regen erst, wenn es regnet
      if (forest > 0.2 && rain > 0.05) this.rainForest.setBuffer(lib.get('rain-forest'));
      this.hasBeds = !!(this.wind.buffer && (this.rain.buffer || !nass));
    }
    // Wind: der echte Wind des Ortes (m/s), stärker in freier Lage und in der Höhe, gedämpft zwischen Häusern
    const w = clamp01(((s.wind ?? 2) - 1) / 13);
    const exposure = (1 - 0.6 * blocked) * (0.55 + 0.45 * smooth(20, 600, agl));
    const windLevel = on * (0.05 + 0.5 * w + 0.25 * storm) * exposure * (1 - smooth(9000, 30000, agl));
    this.wind.level(windLevel * 1.4, 1.2);
    // Regen: auf Stein prasselt er, unter Bäumen rauscht er im Laub
    const rainLevel = on * rain * (0.4 + 0.25 * storm) * (1 - 0.65 * smooth(100, 900, agl));
    this.rain.level(rainLevel * 2.2 * (1 - 0.6 * forest), 0.8);
    this.rainForest.level(rainLevel * 2.4 * forest, 0.8);
    // Stadt: tiefes Brummen, nachts leiser; reicht weit in die Höhe
    const humLevel = earth * urban * (1 - 0.55 * (s.night || 0)) * (1 - smooth(300, 2500, agl)) * (this.city?.buffer ? 0.008 : 0.02);
    this.hum.gain.setTargetAtTime(humLevel, this.ctx.currentTime, 1.5);
    // Grillen: warme Nächte im Grünen, nicht im Regen. Ohne Temperaturangabe entscheidet die Jahreszeit.
    const season = seasonAt(s.lat ?? 45, new Date(s.now || Date.now()));
    const warm = typeof s.temp === 'number' ? smooth(11, 18, s.temp) : season === 2 ? 1 : season === 1 || season === 3 ? 0.35 : 0;
    const cricketLevel = earth * low * smooth(0.45, 0.9, s.night || 0) * warm * clamp01(green * 1.6) * (1 - clamp01(rain * 3)) * 0.15;
    if (cricketLevel > 0.002 && lib?.state === 'ready') { this.cricketA.setBuffer(lib.get('cricket-evening')); this.cricketB.setBuffer(lib.get('cricket-field')); }
    this.cricketA.level(cricketLevel, 2); this.cricketB.level(cricketLevel * 0.7, 2);
    // ── Fassung 8: Stadt, Platz, Meer, Möwen, Frösche
    const day8 = 1 - (s.night || 0), hour8 = s.hour ?? 12;
    // Stadt: ferner Verkehr, tags lauter; trägt bis in mittlere Höhe
    const cityLevel = earth * smooth(0.25, 0.8, urban) * (0.4 + 0.6 * day8) * (1 - smooth(250, 2200, agl)) * (1 - 0.4 * clamp01(rain * 2)) * 0.5;
    // Belebter Platz: Stimmen und Schritte – nur am Boden, in dichter Bebauung, zu wachen Stunden, nicht im Regen
    const awake = smooth(7, 9.5, hour8) * (1 - smooth(21, 23.5, hour8));
    const squareLevel = earth * low * smooth(0.5, 0.9, urban) * awake * (1 - clamp01(rain * 2.5)) * (1 - storm) * 0.3;
    // Meer: Brandung nahe der Küste (s.sea = Entfernung in Metern), mit dem Wind lauter; Möwen am Tag
    const coast = typeof s.sea === 'number' && Number.isFinite(s.sea) ? 1 - smooth(40, 480, s.sea) : 0;
    const seaLevel = on * coast * (1 - smooth(200, 1500, agl)) * (0.55 + 0.45 * w + 0.3 * storm) * 0.75;
    const gullLevel = earth * coast * low * day8 * (1 - clamp01(rain * 2)) * (1 - storm) * 0.3;
    // Frösche: warme Nächte am Süßwasser (s.fresh), nicht an der Küste
    const frogLevel = earth * low * smooth(0.5, 0.9, s.night || 0) * warm * (s.fresh ? 1 : 0) * (1 - coast) * (1 - clamp01(rain * 2)) * 0.2;
    if (lib?.state === 'ready') {
      if (cityLevel > 0.004) this.city.setBuffer(lib.get('city'));
      if (squareLevel > 0.004) this.square.setBuffer(lib.get('square'));
      if (seaLevel > 0.004) this.sea.setBuffer(lib.get('sea'));
      if (gullLevel > 0.004) this.gulls.setBuffer(lib.get('gulls'));
      if (frogLevel > 0.004) this.frogs.setBuffer(lib.get('frogs'));
    }
    this.city.level(cityLevel, 2); this.square.level(squareLevel, 2.5); this.sea.level(seaLevel, 1.5); this.gulls.level(gullLevel, 2.5); this.frogs.level(frogLevel, 2.5);
    this.last8 = { city: +cityLevel.toFixed(3), square: +squareLevel.toFixed(3), sea: +seaLevel.toFixed(3), gulls: +gullLevel.toFixed(3), frogs: +frogLevel.toFixed(3), coast: +coast.toFixed(2) };
    this.last = { wind: +windLevel.toFixed(3), rain: +rainLevel.toFixed(3), hum: +humLevel.toFixed(4), crickets: +cricketLevel.toFixed(4), urban: +urban.toFixed(2), green: +green.toFixed(2), forest: +forest.toFixed(2), season };

    if (!earth || !lib || lib.state !== 'ready') return;
    // ── Einzelklänge: je Art eine Rate in Ereignissen je Sekunde; ob eines fällt, entscheidet der Zufall
    const L = s, hour = s.hour ?? 12, day = 1 - (s.night || 0);
    const quiet = low * (1 - clamp01(rain * 2.5)) * (1 - storm);
    const dawn = smooth(4.2, 5.6, hour) * (1 - smooth(7.5, 9.5, hour)), dusk = smooth(17, 19, hour) * (1 - smooth(20.5, 22, hour));
    const az = () => Math.random() * Math.PI * 2;
    const roll = (rate) => Math.random() < rate * dt;

    // Vögel: brauchen Grün; im Frühjahr und Sommer und am Morgen am lebhaftesten
    const birdSeason = [0.25, 1, 0.8, 0.45][season];
    const birdRate = quiet * clamp01(green * 1.4 + forest * 0.6) * birdSeason * (0.5 * day + 1.3 * dawn * Math.max(day, 0.4) + 0.4 * dusk * day);
    if (roll(0.3 * birdRate)) {
      const d = 10 + Math.random() * 55;
      if (this._emit(lib.pick('birds'), L, { az: az(), dist: d, up: 3 + Math.random() * 10, gain: 0.16 * (14 / (14 + d)) + 0.02, rate: 0.94 + Math.random() * 0.14, offset: Math.random() * 1.5, dur: 2.2 + Math.random() * 2.6 })) this.events.birds++;
    }
    // Krähen: über Feld und Stadtrand, mehr in der kalten Jahreszeit
    if (roll(0.012 * quiet * day * (season === 0 || season === 3 ? 1.6 : 0.6) * clamp01(0.3 + green))) {
      const d = 40 + Math.random() * 120;
      if (this._emit(lib.pick('crows'), L, { az: az(), dist: d, up: 12 + Math.random() * 20, gain: 0.11 * (40 / (40 + d)) + 0.015, rate: 0.95 + Math.random() * 0.1, offset: Math.random(), dur: 2.5 + Math.random() * 2, bright: 7000 })) this.events.crows++;
    }
    // Hund in der Ferne: wo gewohnt wird, eher abends und nachts
    if (roll(0.006 * quiet * clamp01(urban * 2) * (1 - smooth(0.75, 1, urban)) * (0.5 + 0.8 * dusk + 0.5 * (s.night || 0)))) {
      const d = 90 + Math.random() * 160;
      if (this._emit(lib.pick('dogs'), L, { az: az(), dist: d, gain: 0.05, rate: 0.95 + Math.random() * 0.1, offset: Math.random() * 1.5, dur: 2 + Math.random() * 2.5, bright: 5000 })) this.events.dogs++;
    }
    // Hahn: am Morgen auf dem Land
    if (roll(0.012 * quiet * dawn * (1 - clamp01(urban * 3)) * (1 - forest) * smooth(0.2, 0.6, green))) {
      const d = 80 + Math.random() * 180;
      if (this._emit(lib.pick('rooster'), L, { az: az(), dist: d, gain: 0.055, bright: 6000 })) this.events.rooster++;
    }
    // Vieh auf der Weide: offenes Grünland ohne Häuser, bei Tag
    if (roll(0.012 * quiet * day * smooth(0.55, 0.85, green) * (1 - forest) * (1 - clamp01(urban * 4)))) {
      const d = 70 + Math.random() * 200;
      if (this._emit(lib.pick('pasture'), L, { az: az(), dist: d, gain: 0.06, offset: Math.random() * 1.5, dur: 2.5 + Math.random() * 2.5, bright: 6000 })) this.events.pasture++;
    }
    // Glocken: zur vollen und halben Stunde der Ortszeit, wo Kirchen zum Ortsbild gehören und Häuser stehen
    const slot = Math.floor(hour * 2);
    if (slot !== this._bellSlot) {
      // nur wenn die Uhr von selbst über die Marke läuft – nicht, wenn die Zeit verstellt oder der Ort gewechselt wird
      const ticked = this._bellSlot >= 0 && (slot - this._bellSlot + 48) % 48 === 1;
      this._bellSlot = slot;
      const awake = hour >= 6 && hour < 22.4;
      if (ticked && awake && urban > 0.12 && BELL_REGIONS.has(regionOf(s.lat ?? 0, s.lon ?? 0))) {
        this._bellQueue = slot % 2 === 0 ? 3 : 1;           // volle Stunde: länger
        // die Kirche steht für diesen Ort immer in derselben Richtung
        const h = Math.abs(Math.sin((s.lat ?? 0) * 127.1 + (s.lon ?? 0) * 311.7) * 43758.5453) % 1;
        this._bellDir = h * Math.PI * 2; this._bellDist = 220 + h * 380; this._bellAt = 0;
      }
    }
    if (this._bellQueue > 0 && this._t >= this._bellAt && low > 0.05) {
      const b = lib.pick('bells');
      if (b && this._emit(b, L, { az: this._bellDir, dist: this._bellDist, up: 25, gain: 0.085 * low * (1 - 0.6 * clamp01(rain)), bright: 6500 })) {
        this._bellQueue--; this._bellAt = this._t + b.duration - 0.6; this.events.bells++;
      } else this._bellAt = this._t + 1;                    // noch nicht geladen: gleich noch einmal
    }
  }
}
