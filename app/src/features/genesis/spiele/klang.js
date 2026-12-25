// Wie die Spiele klingen – alles gerechnet, keine Dateien. Jede Bauart hat ihre eigene Stimme: Das Schneckenhaus brummt, die Kapsel
// schwirrt, die Muschel sirrt, der Pilz pufft, die Qualle singt. Beim Driften steigt ein gläserner Ton mit der Ladung.
//
// Dazu eine Musik, die sich jede Strecke selbst ausdenkt: Tonleiter des Ortes, ein Motiv aus der Startzahl, Schichten, die mit den Runden
// dazukommen. In der letzten Runde wird sie schneller und rückt höher. Nichts davon ist aufgenommen oder nachgespielt.

import { klemm, misch, wuerfel } from './bahn.js';

const ARTEN = { schnecke: { a: 'sawtooth', b: 'triangle', r: 0.5, f: [46, 118], am: [6, 13, 0.35], filter: [210, 900], laut: 0.12, wind: 0.5 }, same: { a: 'triangle', b: 'sawtooth', r: 2.01, f: [92, 236], am: [15, 44, 0.75], filter: [500, 2400], laut: 0.075, wind: 0.8 }, muschel: { a: 'triangle', b: 'sine', r: 3.02, f: [98, 262], am: [3, 8, 0.18], filter: [900, 4200], laut: 0.085, wind: 0.65 }, pilz: { a: 'square', b: 'sine', r: 0.5, f: [38, 88], am: [8, 21, 0.9], filter: [170, 620], laut: 0.12, wind: 0.4 }, qualle: { a: 'sine', b: 'sine', r: 1.503, f: [132, 330], am: [2.2, 5.5, 0.4], filter: [800, 2600], laut: 0.12, wind: 0.5 } };

export class Klang {
  constructor(scape, { seed = 1, leiter = [0, 3, 5, 7, 10], grund = 110 } = {}) { this.s = scape; this.seed = seed; this.leiter = leiter.length > 3 ? leiter : [0, 3, 5, 7, 10]; this.grund = grund; this.an = false; this.N = []; }
  get c() { const c = this.s?.ctx; return c && c.state === 'running' ? c : null; }
  _rausch() { if (this.rb) return this.rb; const c = this.c, b = c.createBuffer(1, c.sampleRate * 1.7, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (this.rb = b); }
  _g(v, an) { const g = this.c.createGain(); g.gain.value = v; g.connect(an); return g; }
  _bus() { if (this.bus) return this.bus; const c = this.c; this.bus = this._g(1, this.s.master); this.mus = this._g(0.0001, this.s.master); this.hall = null; if (this.s.reverb?.input) { this.hall = this._g(0.22, this.s.reverb.input); this.mus.connect(this._g(0.3, this.s.reverb.input)); } void c; return this.bus; }

  // ───────────────────────────────────────────────────────────── Einzelne Töne ──

  /** Ton von f0 nach f1 in l Sekunden */
  ton(f0, f1, l, v = 0.2, art = 'sine', { ein = 0.006, in_ = 0, ziel = null, fm = 0, hall = 0 } = {}) { const c = this.c; if (!c) return; this._bus(); const t = c.currentTime + in_, o = c.createOscillator(), g = c.createGain(); o.type = art; o.frequency.setValueAtTime(Math.max(20, f0), t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + l); if (fm) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = f0 * 2.01; mg.gain.setValueAtTime(f0 * fm, t); mg.gain.exponentialRampToValueAtTime(1, t + l * 0.6); m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(t + l + 0.05); } g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + ein); g.gain.exponentialRampToValueAtTime(0.0001, t + l); o.connect(g); g.connect(ziel || this.bus); if (hall && this.hall) g.connect(this.hall); o.start(t); o.stop(t + l + 0.04); }
  /** Rauschen durch ein Band, das von f0 nach f1 wandert */
  rausch(f0, f1, l, v = 0.2, q = 1.2, { in_ = 0, ziel = null, ein = 0.01 } = {}) { const c = this.c; if (!c) return; this._bus(); const t = c.currentTime + in_, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this._rausch(); s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + l); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + ein); g.gain.exponentialRampToValueAtTime(0.0001, t + l); s.connect(b); b.connect(g); g.connect(ziel || this.bus); s.start(t, Math.random()); s.stop(t + l + 0.05); }
  stufe(n) { const L = this.leiter; n = Math.round(n) || 0; return this.grund * 2 ** ((L[((n % L.length) + L.length) % L.length] + 12 * Math.floor(n / L.length)) / 12); }

  ampel(n) { if (n < 3) { this.ton(this.stufe(5), this.stufe(5), 0.42, 0.2, 'triangle', { fm: 1.2, hall: 1 }); this.rausch(900, 300, 0.12, 0.09); } else { for (const k of [10, 12, 14]) this.ton(this.stufe(k), this.stufe(k), 1.1, 0.13, 'triangle', { fm: 1.6, hall: 1 }); this.rausch(500, 5200, 0.7, 0.12, 0.8); } }
  schub(st = 1) { this.rausch(320, 3200 + st * 700, 0.42 + 0.12 * st, 0.17 + 0.04 * st, 0.9); this.ton(this.stufe(3 + st), this.stufe(8 + st), 0.3, 0.09, 'sawtooth'); }
  ladung(st) { this.ton(this.stufe(8 + st * 2), this.stufe(8 + st * 2), 0.3, 0.12, 'triangle', { fm: 2.4, hall: 1 }); }
  knospe() { [0, 2, 4, 7].forEach((k, i) => this.ton(this.stufe(9 + k), this.stufe(9 + k), 0.24, 0.1, 'triangle', { in_: i * 0.05, fm: 1.4, hall: 1 })); }
  hab() { this.ton(this.stufe(14), this.stufe(14), 0.4, 0.1, 'triangle', { fm: 2, hall: 1 }); }
  extra(k) { if (k === 'tinte') { this.rausch(900, 130, 0.6, 0.3, 1.4); this.ton(190, 70, 0.4, 0.2); } else if (k === 'echo') for (let i = 0; i < 4; i++) this.ton(this.stufe(7), this.stufe(9), 0.3, 0.13 * 0.62 ** i, 'sine', { in_: i * 0.13, fm: 1, hall: 1 }); else if (k === 'blase') { this.ton(320, 1100, 0.7, 0.14, 'sine', { hall: 1 }); this.ton(880, 240, 1.1, 0.09, 'sine', { in_: 0.7, hall: 1 }); } else if (k === 'luft') this.rausch(260, 2600, 1.6, 0.26, 0.7, { ein: 0.4 }); else { this.ton(60, 180, 0.9, 0.24, 'triangle', { hall: 1 }); this.rausch(180, 900, 0.9, 0.16, 2); [0, 2, 4, 5, 7].forEach((q, i) => this.ton(this.stufe(5 + q), this.stufe(5 + q), 0.5, 0.07, 'triangle', { in_: i * 0.07, hall: 1 })); } }
  stoss(k) { const v = klemm(k / 12, 0.15, 1); this.ton(150, 48, 0.2, 0.34 * v, 'sine'); this.rausch(1500, 260, 0.13, 0.3 * v, 1.1); }
  wand(k) { const v = klemm(k / 14, 0.15, 1); this.rausch(420, 120, 0.26, 0.4 * v, 0.9); this.ton(90, 42, 0.18, 0.24 * v); }
  sprung() { this.ton(210, 520, 0.34, 0.1, 'sine'); this.rausch(400, 1400, 0.35, 0.08); }
  landung(k) { const v = klemm(k / 14, 0.1, 1); this.ton(120, 44, 0.24, 0.36 * v); this.rausch(700, 160, 0.2, 0.24 * v); }
  treffer() { this.ton(520, 110, 0.6, 0.16, 'sawtooth'); this.rausch(1800, 200, 0.5, 0.2); }
  vorbei(besser) { const a = besser ? [7, 9] : [9, 7]; a.forEach((k, i) => this.ton(this.stufe(k), this.stufe(k), 0.18, 0.08, 'triangle', { in_: i * 0.08, fm: 1 })); }
  runde(letzte) { (letzte ? [7, 9, 11, 12, 14] : [7, 9, 12]).forEach((k, i) => this.ton(this.stufe(k), this.stufe(k), 0.5, 0.13, 'triangle', { in_: i * 0.09, fm: 1.5, hall: 1 })); }
  /** Fanfare aus der eigenen Leiter; p: Platz */
  ziel(p) { const L = p === 1 ? [5, 7, 9, 10, 12, 14, 15, 17] : p <= 3 ? [5, 7, 9, 12, 10, 12] : [9, 7, 5, 7, 5]; L.forEach((k, i) => { this.ton(this.stufe(k), this.stufe(k), 0.9, 0.13, 'triangle', { in_: i * 0.13, fm: 1.5, hall: 1 }); if (p <= 3) this.ton(this.stufe(k - 5), this.stufe(k - 5), 0.7, 0.07, 'sawtooth', { in_: i * 0.13 }); }); }
  gut(n = 0) { this.ton(this.stufe(9 + n), this.stufe(9 + n), 0.35, 0.14, 'triangle', { fm: 1.8, hall: 1 }); }
  schlecht() { this.ton(180, 90, 0.35, 0.16, 'triangle'); }
  // Unter Wasser: der Ruf und seine Antworten, Atem, Herzschlag, die Strömung
  ruf() { this.ton(520, 1240, 0.5, 0.13, 'sine', { ein: 0.05, hall: 1 }); this.ton(260, 620, 0.6, 0.07, 'triangle', { ein: 0.06, hall: 1 }); }
  antwort(d, pan = 0) { const c = this.c; if (!c) return; this._bus(); const p = c.createStereoPanner ? c.createStereoPanner() : null, v = 0.15 / (1 + d / 26); if (p) { p.pan.value = pan; p.connect(this.bus); if (this.hall) p.connect(this.hall); setTimeout(() => { try { p.disconnect(); } catch { /* schon weg */ } }, 1800); } const n = 16 - Math.round(d / 7); this.ton(this.stufe(n), this.stufe(n), 0.9, v, 'sine', { fm: 0.7, ziel: p || this.bus }); this.ton(this.stufe(n + 2), this.stufe(n + 2), 0.6, v * 0.5, 'sine', { in_: 0.09, ziel: p || this.bus }); }
  atem() { this.rausch(500, 2300, 0.55, 0.16, 0.7, { ein: 0.25 }); this.rausch(1900, 420, 0.7, 0.09, 0.7, { in_: 0.6, ein: 0.1 }); }
  herz() { this.ton(62, 38, 0.17, 0.4, 'sine'); this.ton(54, 34, 0.2, 0.28, 'sine', { in_: 0.17 }); }
  strom() { this.rausch(140, 900, 2.6, 0.24, 0.8, { ein: 0.7 }); this.ton(70, 180, 2.4, 0.14, 'sine', { ein: 0.5, hall: 1 }); }
  fund(n) { [0, 2, 4, 7].forEach((k, i) => this.ton(this.stufe(7 + k + Math.min(5, n)), this.stufe(7 + k + Math.min(5, n)), 0.9, 0.11, 'triangle', { in_: i * 0.11, fm: 1.4, hall: 1 })); }
  /** Ein Punkt; in einer Folge steigt der Ton, und viele Punkte klingen voller */
  punkt(folge = 1, wert = 1) { const n = 7 + Math.min(6, folge) * 2 - 2; this.ton(this.stufe(n), this.stufe(n), 0.28, 0.13, 'triangle', { fm: 1.6, hall: 1 }); if (wert > 1) this.ton(this.stufe(n + 2), this.stufe(n + 2), 0.3, 0.09, 'triangle', { in_: 0.05, fm: 1.4, hall: 1 }); if (wert > 3) this.ton(this.stufe(n + 4), this.stufe(n + 4), 0.4, 0.09, 'triangle', { in_: 0.1, fm: 1.4, hall: 1 }); }
  /** Jemand anders hat einen Punkt */
  fremd() { this.ton(this.stufe(4), this.stufe(4), 0.14, 0.035, 'triangle', { fm: 0.8 }); }
  /** Die letzten Sekunden */
  tick(s) { this.ton(this.stufe(s === 1 ? 12 : 9), this.stufe(s === 1 ? 12 : 9), 0.12, 0.12, 'triangle', { fm: 2 }); this.rausch(2600, 1800, 0.05, 0.05); }
  /** Der Takt: voll auf dem Schlag, dazwischen drei leise Schritte dorthin */
  schlag(voll, h = 0) { if (voll) { this.ton(110, 52, 0.3, 0.34, 'sine'); this.rausch(1800, 400, 0.12, 0.16); this.ton(this.stufe(10), this.stufe(10), 0.4, 0.1, 'triangle', { fm: 1.5, hall: 1 }); } else { this.rausch(3200, 2600, 0.04, 0.03 + 0.02 * h, 3); this.ton(this.stufe(4 + h), this.stufe(4 + h), 0.08, 0.03 + 0.015 * h, 'triangle'); } }

  // ──────────────────────────────────────────────────────────────── Am Brett ──

  /** Ein Schälchen wird abgesetzt und sein Licht geht an. Mit jedem Licht steigt der Ton ein wenig */
  stein(meins, n = 0) { this.ton(meins ? 410 : 250, meins ? 330 : 190, 0.07, 0.16, 'triangle'); this.rausch(meins ? 2100 : 1300, 700, 0.05, 0.14, 1.4); const k = (meins ? 7 : 3) + Math.floor(n / 5); this.ton(this.stufe(k), this.stufe(k), 1.4, 0.07, 'sine', { in_: 0.05, ein: 0.05, fm: 0.5, hall: 1 }); }
  /** Ein Licht wechselt die Seite. zuMir: es kommt herüber */
  kippt(zuMir) { const a = zuMir ? 5 : 9, b = zuMir ? 10 : 2; this.ton(this.stufe(a), this.stufe(b), 0.42, 0.1, 'sine', { ein: 0.04, hall: 1 }); this.rausch(zuMir ? 900 : 2600, zuMir ? 3000 : 700, 0.3, 0.07, 1.8, { ein: 0.05 }); }
  tippt() { this.ton(this.stufe(10), this.stufe(10), 0.09, 0.02, 'sine', { fm: 0.4 }); }
  /** Eins geht aus */
  aus() { this.rausch(1500, 380, 0.16, 0.1, 1.2); this.ton(210, 120, 0.12, 0.05, 'sine'); }

  // ────────────────────────────────────────────────────────────── In der Lore ──

  /** Das Rollen läuft durch, bis aus() gerufen wird: tiefes Grollen, das Singen des Eisens, die Bremse, der Spurkranz. setz(Tempo, Bremse 0…1, Kippen 0…1) */
  rollen() {
    const c = this.c; if (!c) return null; this._bus(); const b = c.createBufferSource(); b.buffer = this._rausch(); b.loop = true; const band = (typ, f, q, hall) => { const n = c.createBiquadFilter(), g = this._g(0.0001, this.bus); n.type = typ; n.frequency.value = f; n.Q.value = q; b.connect(n); n.connect(g); if (hall && this.hall) g.connect(this.hall); return { n, g }; }, tief = band('lowpass', 120, 0.8), eisen = band('bandpass', 560, 5, 1), schrei = band('bandpass', 2100, 26, 1), kranz = band('bandpass', 3300, 34, 1), T = [tief, eisen, schrei, kranz], soll = (x, w, z = 0.06) => x.setTargetAtTime(w, c.currentTime, z); b.start();
    return { setz: (v, br = 0, kipp = 0) => { const k = klemm(v / 13, 0, 1.2), t = c.currentTime; soll(tief.g.gain, 0.0001 + 0.55 * k ** 1.2); soll(tief.n.frequency, 85 + 190 * k); soll(eisen.g.gain, 0.0001 + 0.2 * k * k); soll(eisen.n.frequency, 400 + 560 * k); soll(schrei.g.gain, 0.0001 + 0.9 * br * klemm(v / 5, 0, 1), br ? 0.05 : 0.14); soll(schrei.n.frequency, 1450 + 900 * k + 80 * Math.sin(t * 21), 0.03); soll(kranz.g.gain, 0.0001 + 0.7 * klemm((kipp - 0.4) / 0.6, 0, 1), 0.05); soll(kranz.n.frequency, 3000 + 500 * kipp + 120 * Math.sin(t * 33), 0.03); }, aus: () => { for (const q of T) soll(q.g.gain, 0.0001, 0.12); b.stop(c.currentTime + 0.9); setTimeout(() => { for (const q of T) try { q.g.disconnect(); } catch { /* schon weg */ } }, 1200); } };
  }
  /** Die Räder gehen über einen Schienenstoß, erst die vorderen, dann die hinteren */
  schiene(l = 1) { for (const [z, k] of [[0, 1], [0.085, 0.75]]) { this.ton(126, 58, 0.1, 0.24 * l * k, 'sine', { in_: z }); this.rausch(1500, 480, 0.055, 0.2 * l * k, 1.6, { in_: z }); } }
  /** Eisen auf Eisen, so laut, dass man es in den Zähnen spürt */
  kreisch(s = 1) { this.rausch(3000, 1700, s, 0.8, 26, { ein: 0.03 }); this.rausch(4300, 2600, s * 0.7, 0.4, 30, { ein: 0.05 }); this.ton(1460, 880, s, 0.03, 'sawtooth', { ein: 0.04, hall: 1 }); }
  /** Die Bremse löst sich */
  loest() { this.ton(320, 110, 0.13, 0.14, 'square'); this.rausch(2300, 700, 0.09, 0.26, 2); this.rausch(260, 110, 1.3, 0.3, 0.8, { in_: 0.12, ein: 0.3 }); }

  // ───────────────────────────────────────────────────────────── Fahrgeräusche ──

  _motor(art, laut) { const c = this.c, Q = ARTEN[art], t = c.currentTime, g = this._g(0.0001, this.bus), pan = c.createStereoPanner ? c.createStereoPanner() : null, f = c.createBiquadFilter(), a = c.createOscillator(), b = c.createOscillator(), am = c.createOscillator(), ag = c.createGain(), v = c.createGain(); f.type = 'lowpass'; f.Q.value = 1.4; a.type = Q.a; b.type = Q.b; am.type = 'sine'; v.gain.value = 1 - Q.am[2] / 2; ag.gain.value = Q.am[2] / 2; a.connect(f); b.connect(f); f.connect(v); am.connect(ag); ag.connect(v.gain); if (pan) { v.connect(pan); pan.connect(g); } else v.connect(g); for (const o of [a, b, am]) o.start(t); return { Q, g, pan, f, a, b, am, laut, aus: () => { g.gain.setTargetAtTime(0.0001, c.currentTime, 0.12); for (const o of [a, b, am]) o.stop(c.currentTime + 0.8); setTimeout(() => { try { g.disconnect(); } catch { /* schon weg */ } }, 1200); } }; }
  /** Motoren anlassen. arten: Bauart je Wagen, der erste ist der eigene */
  start(arten) {
    const c = this.c; if (!c) return; this._bus(); this.an = true; this.M = arten.map((a, i) => this._motor(a, i ? 0.55 : 1)); const roh = (typ, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = this._g(0.0001, this.bus); s.buffer = this._rausch(); s.loop = true; b.type = typ; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(); return { s, b, g, aus: () => { g.gain.setTargetAtTime(0.0001, c.currentTime, 0.12); s.stop(c.currentTime + 0.8); } }; }; this.wind = roh('bandpass', 700, 0.5); this.rutsch = roh('bandpass', 1900, 3.2); const o = c.createOscillator(), o2 = c.createOscillator(), g = this._g(0.0001, this.bus); o.type = 'triangle'; o2.type = 'sine'; o.connect(g); o2.connect(g); o.start(); o2.start(); this.glas = { o, o2, g, aus: () => { g.gain.setTargetAtTime(0.0001, c.currentTime, 0.08); o.stop(c.currentTime + 0.6); o2.stop(c.currentTime + 0.6); } }; this.N = [...this.M, this.wind, this.rutsch, this.glas];
  }
  /** W: Wagen der Rechnung (der eigene zuerst), gier: Blickrichtung der Kamera */
  frame(dt, W, gier) {
    const c = this.c; if (!c) return; if (this.takt) this._musik(); if (!this.an || !this.M) return; const t = c.currentTime, ich = W[0], z = 0.05; W.forEach((w, i) => { const m = this.M[i], Q = m?.Q; if (!Q) return; const k = klemm(w.v / 25, 0, 1.5), schub = w.schub > 0 || w.wind > 0 ? 1 : 0; let f = misch(Q.f[0], Q.f[1], k ** 0.85) * (1 + 0.12 * schub) * (w.zeit < 0.8 ? 0.7 : 1) * (w.amBoden ? 1 : 1.1), v = Q.laut * (0.4 + 0.6 * Math.min(1, k + 0.25 * w.gas)) * m.laut, p = 0; if (i) { const dx = w.x - ich.x, dz = w.z - ich.z, d = Math.hypot(dx, dz) || 1, nah = ((w.vx - ich.vx) * dx + (w.vz - ich.vz) * dz) / d; v *= 1 / (1 + (d / 7) ** 1.7); f *= klemm(1 - nah / 130, 0.75, 1.3); p = klemm((dx * Math.cos(gier) + dz * Math.sin(gier)) / (d + 3), -0.9, 0.9); } m.a.frequency.setTargetAtTime(f, t, z); m.b.frequency.setTargetAtTime(f * Q.r, t, z); m.am.frequency.setTargetAtTime(misch(Q.am[0], Q.am[1], k), t, z); m.f.frequency.setTargetAtTime(misch(Q.filter[0], Q.filter[1], k) * (1 + 0.7 * schub), t, z); m.g.gain.setTargetAtTime(Math.max(0.0001, v), t, z); m.pan?.pan.setTargetAtTime(p, t, z); });
    const k = klemm(ich.v / 25, 0, 1.6); this.wind.g.gain.setTargetAtTime(0.0001 + 0.075 * k * k * this.M[0].Q.wind, t, 0.1); this.wind.b.frequency.setTargetAtTime(400 + 900 * k, t, 0.1); const d = ich.drift && ich.amBoden ? 1 : 0, l = klemm(ich.laden / 2.3, 0, 1); this.rutsch.g.gain.setTargetAtTime(0.0001 + 0.11 * d * k, t, 0.04); this.rutsch.b.frequency.setTargetAtTime(1500 + 1500 * l, t, 0.05); this.glas.o.frequency.setTargetAtTime(this.stufe(10) * (1 + 0.5 * l), t, 0.05); this.glas.o2.frequency.setTargetAtTime(this.stufe(10) * (1.5 + 0.75 * l), t, 0.05); this.glas.g.gain.setTargetAtTime(0.0001 + d * (0.012 + 0.03 * l), t, 0.05); void dt;
  }
  motorAus() { for (const n of this.N) n.aus(); this.N = []; this.M = null; this.an = false; }

  // ───────────────────────────────────────────────────────────────────── Musik ──

  /** Musik beginnt. tempo: Schläge je Minute */
  musik(tempo = 126) {
    const c = this.c; if (!c) return; this._bus(); const r = wuerfel(this.seed * 7 + 3), n = this.leiter.length; this.takt = { bpm: tempo, t: c.currentTime + 0.08, s: 0, dicht: 0, hoch: 0 }; const weg = [0, 0, 0, 0]; for (let i = 1; i < 4; i++) weg[i] = [0, 3, 4, -2, 2, 5, -1][Math.floor(r() * 7)]; this.akk = weg; const takt = (d) => Array.from({ length: 16 }, (_, i) => (r() < d * (i % 4 === 0 ? 1.5 : i % 2 === 0 ? 1 : 0.45) ? 1 : 0)); this.mot = [takt(0.55), takt(0.5)]; this.mot[0][0] = 1; let p = n + Math.floor(r() * 3); this.mel = Array.from({ length: 32 }, () => { p += [-2, -1, -1, 0, 1, 1, 2, 3][Math.floor(r() * 8)]; if (p > n * 3) p -= 4; if (p < n - 1) p += 3; return p; }); this.arp = Array.from({ length: 8 }, () => Math.floor(r() * 5)); this.bass = takt(0.5); this.bass[0] = 1; this.bass[8] = r() < 0.7 ? 1 : 0; this.schwing = 0.03 + 0.1 * r(); this.klang = ['triangle', 'sine', 'square'][Math.floor(r() * 3)]; this.mus.gain.cancelScheduledValues(c.currentTime); this.mus.gain.setTargetAtTime(0.5, c.currentTime, 0.6);
  }
  /** dicht 0…3: wie viele Schichten spielen; hoch: Stufen, um die alles höher rückt; eile: Faktor aufs Tempo */
  schicht(dicht, hoch = 0, eile = 1) { if (this.takt) Object.assign(this.takt, { dicht, hoch, eile }); }
  musikAus(l = 0.8) { const c = this.s?.ctx; if (this.takt && c) this.mus.gain.setTargetAtTime(0.0001, c.currentTime, l / 3); this.takt = null; }
  _musik() {
    const c = this.c, T = this.takt, bis = c.currentTime + 0.16; if (T.t < c.currentTime - 0.5) T.t = c.currentTime + 0.05; while (T.t < bis) {
      const s = T.s, i = s % 16, bar = Math.floor(s / 16), a = this.akk[bar % 4] + T.hoch, sech = 60 / (T.bpm * (T.eile || 1)) / 4, an = T.t - c.currentTime + (i % 2 ? sech * this.schwing : 0), o = { ziel: this.mus, in_: Math.max(0, an) }; if (i % 8 === 0 || (T.dicht > 1 && i === 10 && bar % 2)) { this.ton(128, 44, 0.22, 0.5, 'sine', o); this.rausch(2600, 700, 0.03, 0.1, 0.8, o); } if (T.dicht > 0 && i % 8 === 4) { this.rausch(1900, 900, 0.13, 0.2, 0.9, o); this.ton(330, 180, 0.09, 0.12, 'triangle', o); } if (i % 2 === 0 || (T.dicht > 1 && Math.random() < 0.5)) this.rausch(7200, 6200, 0.035, i % 4 === 2 ? 0.12 : 0.06, 1.6, o);
      if (this.bass[i]) this.ton(this.stufe(a) / 2, this.stufe(a) / 2, sech * 2.4, 0.3, 'triangle', o); if (i % 2 === 0) { const k = this.arp[(s / 2) % 8]; this.ton(this.stufe(a + this.leiter.length + k), this.stufe(a + this.leiter.length + k), 0.2, 0.075, 'triangle', { ...o, fm: 0.9 }); } if (T.dicht > 0 && this.mot[bar % 2][i]) { const k = this.mel[(i + (bar % 2) * 16) % 32] + a; this.ton(this.stufe(k), this.stufe(k), sech * 3.2, 0.09, this.klang, { ...o, fm: this.klang === 'square' ? 0 : 1.7 }); if (T.dicht > 2) this.ton(this.stufe(k + 2), this.stufe(k + 2), sech * 2.6, 0.045, 'triangle', o); } if (T.dicht > 1 && i === 0) for (const k of [0, 2, 4]) this.ton(this.stufe(a + this.leiter.length + k), this.stufe(a + this.leiter.length + k), sech * 15, 0.035, 'sawtooth', { ...o, ein: sech * 3 }); T.s++; T.t += sech;
    }
  }

  ende() { this.musikAus(1.2); if (this.N.length) this.motorAus(); const b = this.bus, m = this.mus, h = this.hall; setTimeout(() => { for (const x of [b, m, h]) try { x?.disconnect(); } catch { /* schon weg */ } }, 3200); this.bus = this.mus = this.hall = null; }
}
