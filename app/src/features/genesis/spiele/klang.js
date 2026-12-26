// Wie die Spiele klingen. Zwei Dinge gehören zusammen: das Orchester, das die Szene trägt, und die kleinen Klänge dessen, was man tut.
//
// Die Musik spielt die Kapelle der Welt (sound.js: szene), nicht das Spiel selbst. Hier wird nur gesagt, welche Stimmen dabei sind, wie sehr
// es eilt und wann alles einen Ton höher rückt. Ein Punkt, ein Tor, ein Überholen ist eine kleine Figur auf Harfe, Marimba oder Celesta, aus
// den Tönen des Akkords, der in diesem Augenblick erklingt: So stört kein Zeichen die Musik, es spielt in ihr mit.
//
// Auch die Wagen haben echte Stimmen: Das Schneckenhaus brummt wie Kontrabässe, die Kapsel schwirrt wie bebende Saiten, die Muschel sirrt wie
// Glas, der Pilz pufft wie eine Tuba, die Qualle singt. Beim Driften steigt ein gläserner Ton mit der Ladung. Gerechnet sind nur Wind, Staub
// und Rutschen.

import { klemm, misch } from './bahn.js';
import { namen, umfang } from '../musik/instrumente.js';

const mod = (a, n) => ((a % n) + n) % n;
/** Zwei Aufnahmen je Bauart [Instrument, Tonhöhe], r: Höhe der zweiten zur ersten, f: Hertz im Stand und bei voller Fahrt, am: Flattern [Hertz, Hertz, Tiefe], filter: Dämpfer, laut, wind */
const ARTEN = {
  schnecke: { a: ['baesse', 34], b: ['fagott', 43], r: 1.004, f: [46, 118], am: [6, 13, 0.35], filter: [260, 1100], laut: 0.8, wind: 0.5 },
  same: { a: ['tremolo', 50], b: ['tremolo', 60], r: 2.01, f: [92, 236], am: [15, 44, 0.75], filter: [600, 3000], laut: 0.62, wind: 0.8 },
  muschel: { a: ['celli', 50], b: ['glas', 70], r: 3.02, f: [98, 262], am: [3, 8, 0.18], filter: [1100, 5200], laut: 0.6, wind: 0.65 },
  pilz: { a: ['blech', 29], b: ['baesse', 28], r: 1, f: [38, 88], am: [8, 21, 0.9], filter: [240, 900], laut: 1, wind: 0.4 },
  qualle: { a: ['choru', 54], b: ['glas', 64], r: 1.503, f: [132, 330], am: [2.2, 5.5, 0.4], filter: [900, 3200], laut: 0.7, wind: 0.5 },
};
/** Welche Rollen (satz.js) bei wie viel Dichte mitspielen: 0 nur, was liegt; 1 das Stück ohne sein Beiwerk; ab 3 alles */
const STIMMEN = [new Set(['flaeche', 'bass']), new Set(['flaeche', 'bass', 'arp', 'akk', 'schlag', 'mel']), new Set(['flaeche', 'bass', 'arp', 'akk', 'schlag', 'mel', 'gegen', 'geste']), null];
/** Figuren im Verhältnis zur Musik: hörbar, aber nicht vor ihr */
const LAUT = 0.6;
/** Was sofort bereitliegen soll: Instrumente und die Stufen, zwischen denen sie gebraucht werden, dann das Schlagwerk */
const VORRAT = { marimba: [1, 17], celesta: [8, 17], vibraphon: [5, 13], harfe: [5, 14], pizzicato: [0, 7], pauken: [0, 0], glas: [4, 11], fagott: [2, 4], horn: [5, 7], trompete: [10, 10], choru: [5, 8], cello: [4, 4] }, SCHLAGWERK = ['bass', 'gran', 'dum', 'holz', 'tick', 'rahmen'], TIEFES = [['baesse', 31], ['blech', 45], ['blech', 51]];

export class Klang {
  /** @param {object} scape Soundscape der App; darin .eigen (sound.js) und unter der Erde .unten (unten/ton.js) @param {object} o { seed, leiter: Halbtöne des Ortes, grund: Hertz } */
  constructor(scape, { seed = 1, leiter = [0, 3, 5, 7, 10], grund = 110 } = {}) { this.s = scape; this.seed = seed; this.leiter = leiter.length > 3 ? leiter : [0, 3, 5, 7, 10]; this.tief = Math.round(69 + 12 * Math.log2(grund / 440)); this.an = false; this.N = []; this.fest = new Set(); this._lade(); }
  get c() { const c = this.s?.ctx; return c && c.state === 'running' ? c : null; }
  /** Die Werkbank der Welt. Gibt es keine, bleiben Wind und Rutschen, aber kein Ton */
  get bank() { return this.s?.eigen?.bank || null; }
  /** Holt, was gleich gebraucht wird, und hält es fest, solange gespielt wird */
  async _lade() { const B = this.bank; if (!B) return; const L = SCHLAGWERK.map((n) => ['trommel', namen('trommel').indexOf(n)]); for (const [i, [a, b]] of Object.entries(VORRAT)) for (let m = this.stufe(a), e = this.stufe(b); m <= e; m++) L.push([i, this._lage(i, m)]); L.push(...TIEFES); for (const [i, m] of L) { if (this.zu) return; const G = await B.ton(i, m).catch(() => null); if (G && !this.zu && !G.fest) { G.fest = true; this.fest.add(G); } } }
  _rausch() { if (this.rb) return this.rb; const c = this.c, b = c.createBuffer(1, c.sampleRate * 1.7, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (this.rb = b); }
  _g(v, an) { const g = this.c.createGain(); g.gain.value = v; g.connect(an); return g; }
  _bus() { if (this.bus) return this.bus; this.bus = this._g(1, this.s.master); this.hall = this.s.reverb?.input ? this._g(0.3, this.s.reverb.input) : null; return this.bus; }

  // ───────────────────────────────────────────────────────────── Einzelne Klänge ──

  /** Stufe n der Töne, die jetzt passen (60 = c1): die des laufenden Akkords und was sich an ihnen nicht reibt; ohne Musik die Leiter des Ortes */
  stufe(n) { const A = this.s.unten?.an ? null : this.s.eigen?.akkord; if (A !== this._A || !this.L) { this._A = A; let L = this.leiter.map((x) => mod(x + this.tief, 12)); if (A) { L = [...new Set(A.toene.map((x) => mod(x, 12)))]; const T = L.slice(); for (const x of A.S || []) if (!L.includes(x) && T.every((t) => { const d = mod(x - t, 12); return d > 1 && d < 11; })) L.push(x); } this.L = [...new Set(L)].map((x) => this.tief + mod(x - this.tief, 12)).sort((a, b) => a - b); } n = Math.round(n) || 0; const k = this.L.length; return this.L[mod(n, k)] + 12 * Math.floor(n / k); }
  _lage(i, m) { const [u, o] = umfang(i); while (m < u) m += 12; while (m > o) m -= 12; return m; }
  /** Ein Ton eines Instruments. m: Tonhöhe oder, bei einer Bank, der Name. in_: später (s), l: Dauer, ein: Ansatz, gleit: Halbtöne bis zum Ende, tempo: nur bei Schlagwerk, pan: Seite */
  klang(i, m, v = 0.5, { in_ = 0, l = 1.4, ein = 0.004, gleit = 0, tempo = 1, hall = 1, pan = null } = {}) {
    const c = this.c, W = this.bank; if (!c || !W) return; this._bus(); const bank = namen(i); m = bank ? bank.indexOf(m) : this._lage(i, m); const G = W.nah(i, m, (this.nr = (this.nr || 0) + 1)); if (!G) return; const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + in_ + 0.004, r = bank ? tempo : (440 * 2 ** ((m - 69) / 12)) / G.f, p = pan !== null && c.createStereoPanner ? c.createStereoPanner() : null; v *= LAUT * G.v * (G.stereo ? 1 : 1.18); s.buffer = G.b; s.playbackRate.setValueAtTime(r, t); if (G.e > 0) { s.loop = true; s.loopStart = G.a; s.loopEnd = G.e; } if (gleit) s.playbackRate.exponentialRampToValueAtTime(r * 2 ** (gleit / 12), t + l);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + ein); s.connect(g); let o = g; if (p) { p.pan.value = klemm(pan, -1, 1); g.connect(p); o = p; } o.connect(this.bus); if (hall && this.hall) o.connect(this.hall); s.onended = () => { s.disconnect(); g.disconnect(); p?.disconnect(); }; s.start(t, G.von); if (!bank) { g.gain.setTargetAtTime(0, t + Math.max(ein, l * 0.7), l * 0.16); s.stop(t + l * 1.6 + 0.2); }
  }
  /** Eine kleine Figur: [[Instrument, Stufe oder Name des Schlags, Stärke, Beginn (s), Dauer (s)]…] */
  figur(L, o = {}) { for (const [i, n, v, in_ = 0, l = 1.4] of L) this.klang(i, typeof n === 'string' ? n : this.stufe(n), v, { in_, l, ...o }); }
  /** Rauschen durch ein Band, das von f0 nach f1 wandert */
  rausch(f0, f1, l, v = 0.2, q = 1.2, { in_ = 0, ziel = null, ein = 0.01 } = {}) { const c = this.c; if (!c) return; this._bus(); const t = c.currentTime + in_, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this._rausch(); s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + l); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + ein); g.gain.exponentialRampToValueAtTime(0.0001, t + l); s.connect(b); b.connect(g); g.connect(ziel || this.bus); s.onended = () => { s.disconnect(); b.disconnect(); g.disconnect(); }; s.start(t, Math.random()); s.stop(t + l + 0.05); }

  ampel(n) { if (n < 3) this.figur([['pauken', 0, 0.8], ['pizzicato', 5, 0.6], ['marimba', 7, 0.6], ['vibraphon', 9, 0.45, 0.01, 0.9]]); else this.figur([['pauken', 0, 1], ['trommel', 'gran', 0.8], ['horn', 5, 0.6, 0, 1], ['horn', 7, 0.55, 0.01, 1], ['trompete', 10, 0.45, 0.02, 1], ...[5, 7, 9, 10, 12, 14].map((k, i) => ['harfe', k, 0.5, 0.035 * i])]); }
  schub(st = 1) { this.rausch(320, 3200 + st * 700, 0.42 + 0.12 * st, 0.17 + 0.04 * st, 0.9); this.figur([0, 1, 2, 3, 4].map((k) => ['harfe', 4 + st + k, 0.34 + 0.04 * k, 0.032 * k])); }
  ladung(st) { this.figur([['celesta', 8 + st * 2, 0.6], ['vibraphon', 6 + st * 2, 0.45, 0.02]]); }
  knospe() { this.figur([...[8, 10, 11, 13].map((k, i) => ['harfe', k, 0.5, i * 0.05]), ['celesta', 15, 0.4, 0.2]]); }
  hab() { this.figur([['marimba', 7, 0.4], ['celesta', 12, 0.5], ['celesta', 14, 0.45, 0.06]]); }
  extra(k) {
    if (k === 'tinte') { this.rausch(900, 130, 0.6, 0.3, 1.4); this.klang('trommel', 'gran', 0.5); for (const m of [44, 45, 51]) this.klang('blech', m, 0.4, { l: 0.7, gleit: -8 }); } else if (k === 'echo') for (let i = 0; i < 4; i++) this.figur([['vibraphon', 9, 0.42 * 0.66 ** i, i * 0.13], ['harfe', 11, 0.42 * 0.66 ** i, i * 0.13 + 0.06]]);
    else if (k === 'blase') { for (const [n, x] of [[7, 0.6], [9, 0.45]]) this.klang('glas', this.stufe(n), x, { l: 1.3, ein: 0.12, gleit: 9 }); } else if (k === 'luft') { this.rausch(260, 2600, 1.6, 0.26, 0.7, { ein: 0.4 }); this.figur([5, 6, 7, 8, 9, 10, 11].map((n, i) => ['harfe', n, 0.3 + 0.03 * i, i * 0.07])); } else { this.rausch(180, 900, 0.9, 0.16, 2); this.klang('baesse', 31, 0.9, { l: 1, ein: 0.12, gleit: 5 }); this.figur([3, 5, 7, 8, 10].map((n, i) => ['marimba', n, 0.5, 0.15 + i * 0.07])); }
  }
  stoss(k) { const v = klemm(k / 12, 0.15, 1); this.klang('trommel', 'dum', 0.9 * v, { hall: 0 }); this.klang('trommel', 'holz', 0.4 * v); this.rausch(1500, 260, 0.13, 0.24 * v, 1.1); }
  wand(k) { const v = klemm(k / 14, 0.15, 1); this.klang('trommel', 'bass', 1.1 * v); this.rausch(420, 120, 0.26, 0.36 * v, 0.9); }
  sprung() { this.rausch(400, 1400, 0.35, 0.08); this.figur([['pizzicato', 4, 0.5], ['pizzicato', 7, 0.5, 0.06], ['marimba', 9, 0.35, 0.12]]); }
  landung(k) { const v = klemm(k / 14, 0.1, 1); this.klang('trommel', 'bass', v, { tempo: 0.86 }); this.rausch(700, 160, 0.2, 0.24 * v); }
  treffer() { this.rausch(1800, 200, 0.5, 0.2); this.klang('trommel', 'rahmen', 0.6); for (const [m, v] of [[45, 0.5], [46, 0.45], [51, 0.4]]) this.klang('blech', m, v, { l: 0.6, gleit: -5 }); }
  vorbei(besser) { this.figur((besser ? [7, 9, 11] : [11, 9, 6]).flatMap((k, i) => [['marimba', k, 0.45, i * 0.075], ['vibraphon', k - 2, 0.3, i * 0.075]])); }
  runde(letzte) { this.figur([...(letzte ? [7, 9, 10, 12, 14] : [7, 9, 12]).map((k, i) => ['harfe', k, 0.5, i * 0.08]), ['celesta', 14, 0.45, 0.3], ...(letzte ? [['pauken', 0, 0.8], ...[[7, 0, 0.17], [7, 0.19, 0.17], [10, 0.38, 1]].flatMap(([k, t, l]) => [['trompete', k + 1, 0.5, t, l], ['horn', k - 2, 0.55, t, l]])] : [['vibraphon', 7, 0.35]])]); }
  /** Im Ziel. p: Platz. Auf dem Treppchen spielt das ganze Orchester, sonst geht es leise heim */
  ziel(p) { const E = this.s.eigen; if (p <= 3 && E?.zeichen) { E.zeichen('geschafft', { v: p === 1 ? 1.15 : 0.85, neben: 0.12 }); return; } this.figur([...[11, 9, 7, 6, 4].map((k, i) => ['harfe', k, 0.5 - 0.03 * i, i * 0.17, 2]), ['klarinette', 9, 0.45, 0.1, 0.8], ['klarinette', 7, 0.45, 0.9, 1.6], ['celli', 0, 0.5, 0, 2.6], ['celli', 2, 0.4, 0.1, 2.5]]); }
  gut(n = 0) { this.figur([['vibraphon', 7 + n, 0.45], ['vibraphon', 9 + n, 0.5, 0.03], ['celesta', 11 + n, 0.45, 0.07]]); }
  schlecht() { this.figur([['fagott', 4, 0.5, 0, 0.18], ['fagott', 2, 0.5, 0.17, 0.4], ['pizzicato', 1, 0.5], ['pizzicato', 0, 0.5, 0.17]]); }
  // Unter Wasser: der Ruf und seine Antworten, Atem, Herzschlag, die Strömung
  ruf() { this.klang('choru', this.stufe(8), 0.8, { l: 1, ein: 0.12, gleit: 7 }); this.klang('cello', this.stufe(4), 0.45, { l: 1.1, ein: 0.14, gleit: 7 }); }
  antwort(d, pan = 0) { const v = 1 / (1 + d / 26), n = 16 - Math.round(d / 7); this.figur([['celesta', n, 0.7 * v], ['celesta', n + 2, 0.5 * v, 0.07], ['glas', n - 5, 0.4 * v, 0, 1.2]], { pan }); }
  atem() { this.rausch(500, 2300, 0.55, 0.16, 0.7, { ein: 0.25 }); this.rausch(1900, 420, 0.7, 0.09, 0.7, { in_: 0.6, ein: 0.1 }); }
  herz() { this.klang('trommel', 'bass', 0.7, { tempo: 0.62, hall: 0 }); this.klang('trommel', 'bass', 0.45, { in_: 0.19, tempo: 0.72, hall: 0 }); }
  strom() { this.rausch(140, 900, 2.6, 0.24, 0.8, { ein: 0.7 }); this.klang('baesse', 31, 0.8, { l: 2.4, ein: 0.7, gleit: 7 }); this.klang('choru', this.stufe(5), 0.35, { l: 2.4, ein: 0.9, gleit: 5 }); }
  fund(n) { const a = 5 + Math.min(5, n); this.figur([...[0, 2, 4, 5].map((k, i) => ['harfe', a + k, 0.5, i * 0.1, 2]), ['glas', a + 2, 0.4, 0.05, 1.8], ['glas', a + 4, 0.35, 0.2, 1.6], ['celesta', a + 7, 0.45, 0.42]]); }
  /** Ein Punkt; in einer Folge steigt er, und viele Punkte klingen voller */
  punkt(folge = 1, wert = 1) { const n = 5 + Math.min(6, folge) * 1.5; this.figur([['vibraphon', n, 0.45], ['marimba', n + 2, 0.5, 0.015], ...(wert > 1 ? [['celesta', n + 4, 0.45, 0.05]] : []), ...(wert > 3 ? [['celesta', n + 6, 0.42, 0.1], ['harfe', n - 2, 0.4, 0.02]] : [])]); }
  /** Jemand anders hat einen Punkt */
  fremd() { this.figur([['pizzicato', 4, 0.2], ['pizzicato', 6, 0.16, 0.03]]); }
  /** Die letzten Sekunden */
  tick(s) { this.figur([['trommel', 'holz', 0.35], ['pizzicato', s === 1 ? 5 : 2, 0.5], ['marimba', s === 1 ? 12 : 9, 0.5], ['marimba', s === 1 ? 10 : 7, 0.4]]); }
  /** Der Takt: voll auf dem Schlag, dazwischen drei leise Schritte dorthin */
  schlag(voll, h = 0) { if (voll) this.figur([['trommel', 'bass', 0.9], ['trommel', 'rahmen', 0.45], ['marimba', 10, 0.5], ['marimba', 7, 0.45], ['vibraphon', 5, 0.35]]); else this.figur([['trommel', 'tick', 0.1 + 0.05 * h], ['pizzicato', 2 + h, 0.12 + 0.05 * h], ['marimba', 4 + h, 0.12 + 0.05 * h]]); }

  // ──────────────────────────────────────────────────────────────── Am Brett ──

  /** Ein Schälchen wird abgesetzt, und sein Licht geht an: ein Zweiklang aus Glas. Mit jedem Licht steigt er ein wenig */
  stein(meins, n = 0) { const k = (meins ? 7 : 4) + Math.floor(n / 6); this.figur([['trommel', 'holz', meins ? 0.32 : 0.24], ['marimba', meins ? 3 : 1, 0.45]]); this.klang('glas', this.stufe(k), 0.3, { in_: 0.05, l: 1.8, ein: 0.12 }); this.klang('glas', this.stufe(k + 2), 0.22, { in_: 0.14, l: 1.7, ein: 0.16 }); }
  /** Ein Licht wechselt die Seite. zuMir: es kommt herüber */
  kippt(zuMir) { this.rausch(zuMir ? 900 : 2600, zuMir ? 3000 : 700, 0.3, 0.05, 1.8, { ein: 0.05 }); this.figur((zuMir ? [5, 7, 9, 10] : [9, 7, 5, 3]).map((k, i) => ['harfe', k, 0.3, i * 0.06])); }
  tippt() { this.klang('trommel', 'tick', 0.07, { hall: 0 }); }
  /** Eins geht aus */
  aus() { this.rausch(1500, 380, 0.16, 0.1, 1.2); this.figur([['pizzicato', 0, 0.2], ['pizzicato', 1, 0.14, 0.02]]); }

  // ────────────────────────────────────────────────────────────── In der Lore ──

  /** Das Rollen läuft durch, bis aus() gerufen wird: tiefes Grollen, das Singen des Eisens, die Bremse, der Spurkranz. setz(Tempo, Bremse 0…1, Kippen 0…1) */
  rollen() {
    const c = this.c; if (!c) return null; this._bus(); const b = c.createBufferSource(); b.buffer = this._rausch(); b.loop = true; const band = (typ, f, q, hall) => { const n = c.createBiquadFilter(), g = this._g(0.0001, this.bus); n.type = typ; n.frequency.value = f; n.Q.value = q; b.connect(n); n.connect(g); if (hall && this.hall) g.connect(this.hall); return { n, g }; }, tief = band('lowpass', 120, 0.8), eisen = band('bandpass', 560, 5, 1), schrei = band('bandpass', 2100, 26, 1), kranz = band('bandpass', 3300, 34, 1), T = [tief, eisen, schrei, kranz], soll = (x, w, z = 0.06) => x.setTargetAtTime(w, c.currentTime, z); b.start();
    return { setz: (v, br = 0, kipp = 0) => { const k = klemm(v / 13, 0, 1.2), t = c.currentTime; soll(tief.g.gain, 0.0001 + 0.55 * k ** 1.2); soll(tief.n.frequency, 85 + 190 * k); soll(eisen.g.gain, 0.0001 + 0.2 * k * k); soll(eisen.n.frequency, 400 + 560 * k); soll(schrei.g.gain, 0.0001 + 0.9 * br * klemm(v / 5, 0, 1), br ? 0.05 : 0.14); soll(schrei.n.frequency, 1450 + 900 * k + 80 * Math.sin(t * 21), 0.03); soll(kranz.g.gain, 0.0001 + 0.7 * klemm((kipp - 0.4) / 0.6, 0, 1), 0.05); soll(kranz.n.frequency, 3000 + 500 * kipp + 120 * Math.sin(t * 33), 0.03); }, aus: () => { for (const q of T) soll(q.g.gain, 0.0001, 0.12); b.stop(c.currentTime + 0.9); setTimeout(() => { b.disconnect(); for (const q of T) { q.n.disconnect(); q.g.disconnect(); } }, 1200); } };
  }
  /** Die Räder gehen über einen Schienenstoß, erst die vorderen, dann die hinteren */
  schiene(l = 1) { for (const [z, k] of [[0, 1], [0.085, 0.75]]) { this.klang('trommel', 'dum', 0.55 * l * k, { in_: z, tempo: 0.72, hall: 0 }); this.rausch(1500, 480, 0.055, 0.2 * l * k, 1.6, { in_: z }); } }
  /** Eisen auf Eisen, so laut, dass man es in den Zähnen spürt */
  kreisch(s = 1) { this.rausch(3000, 1700, s, 0.8, 26, { ein: 0.03 }); this.rausch(4300, 2600, s * 0.7, 0.4, 30, { ein: 0.05 }); this.klang('schauer', 'reibe2', 0.8, { tempo: 1.7 }); }
  /** Die Bremse löst sich */
  loest() { this.klang('trommel', 'amboss', 0.3, { tempo: 0.6 }); this.rausch(2300, 700, 0.09, 0.26, 2); this.rausch(260, 110, 1.3, 0.3, 0.8, { in_: 0.12, ein: 0.3 }); }

  // ───────────────────────────────────────────────────────────── Fahrgeräusche ──

  /** Eine Aufnahme, die im Kreis läuft und deren Höhe dem Tempo folgt */
  _kreis(G, ziel) { const s = this.c.createBufferSource(); s.buffer = G.b; s.loop = true; if (G.e > 0) { s.loopStart = G.a; s.loopEnd = G.e; } s.connect(ziel); s.start(0, G.von); return s; }
  _motor(art, A, B, laut) {
    const c = this.c, Q = ARTEN[art], g = this._g(0.0001, this.bus), pan = c.createStereoPanner ? c.createStereoPanner() : null, f = c.createBiquadFilter(), v = c.createGain(), am = c.createOscillator(), ag = c.createGain(), ga = c.createGain(), gb = c.createGain(); f.type = 'lowpass'; f.Q.value = 0.9; ga.gain.value = A.v; gb.gain.value = B.v * 0.7; ga.connect(f); gb.connect(f); const a = this._kreis(A, ga), b = this._kreis(B, gb); v.gain.value = 1 - Q.am[2] / 2; ag.gain.value = Q.am[2] / 2; f.connect(v); am.connect(ag); ag.connect(v.gain); am.start(); if (pan) { v.connect(pan); pan.connect(g); } else v.connect(g);
    return { Q, g, pan, f, a, b, am, fa: A.f, fb: B.f, laut, aus: () => { g.gain.setTargetAtTime(0.0001, c.currentTime, 0.12); for (const o of [a, b, am]) o.stop(c.currentTime + 0.8); setTimeout(() => { for (const x of [a, b, am, ga, gb, f, v, ag, pan, g]) x?.disconnect(); }, 1200); } };
  }
  /** Motoren anlassen. arten: Bauart je Wagen, der erste ist der eigene */
  async start(arten) {
    const c = this.c; if (!c || this.an) return; this._bus(); this.an = true; const nr = (this.lauf = (this.lauf || 0) + 1), roh = (typ, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = this._g(0.0001, this.bus); s.buffer = this._rausch(); s.loop = true; b.type = typ; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(); return { s, b, g, aus: () => { g.gain.setTargetAtTime(0.0001, c.currentTime, 0.12); s.stop(c.currentTime + 0.8); setTimeout(() => { for (const x of [s, b, g]) x.disconnect(); }, 1200); } }; }; this.wind = roh('bandpass', 700, 0.5); this.rutsch = roh('bandpass', 1900, 3.2); this.luft = ARTEN[arten[0]].wind; this.N = [this.wind, this.rutsch]; this.M = [];
    const B = this.bank; if (!B) return; const hol = ([i, m]) => B.ton(i, m).catch(() => null), Z = await Promise.all([...arten.flatMap((a) => [hol(ARTEN[a].a), hol(ARTEN[a].b)]), hol(['glas', 70])]); if (!this.an || this.lauf !== nr || !this.c) return; this.M = arten.map((a, i) => (Z[2 * i] && Z[2 * i + 1] ? this._motor(a, Z[2 * i], Z[2 * i + 1], i ? 0.55 : 1) : null)); this.N.push(...this.M.filter(Boolean));
    const G = Z[Z.length - 1]; if (G) { const g = this._g(0.0001, this.bus), h = c.createGain(), o = this._kreis(G, g), o2 = this._kreis(G, h); h.gain.value = 0.6; h.connect(g); this.glas = { o, o2, g, f: G.f, v: G.v, aus: () => { g.gain.setTargetAtTime(0.0001, c.currentTime, 0.08); o.stop(c.currentTime + 0.6); o2.stop(c.currentTime + 0.6); setTimeout(() => { for (const x of [o, o2, h, g]) x.disconnect(); }, 900); } }; this.N.push(this.glas); }
  }
  /** W: Wagen der Rechnung (der eigene zuerst), gier: Blickrichtung der Kamera */
  frame(dt, W, gier) {
    const c = this.c; if (!c || !this.an || !this.M || !W.length) return; const t = c.currentTime, ich = W[0], z = 0.05; W.forEach((w, i) => { const m = this.M[i], Q = m?.Q; if (!Q) return; const k = klemm(w.v / 25, 0, 1.5), schub = w.schub > 0 || w.wind > 0 ? 1 : 0; let f = misch(Q.f[0], Q.f[1], k ** 0.85) * (1 + 0.12 * schub) * (w.zeit < 0.8 ? 0.7 : 1) * (w.amBoden ? 1 : 1.1), v = Q.laut * (0.4 + 0.6 * Math.min(1, k + 0.25 * w.gas)) * m.laut, p = 0; if (i) { const dx = w.x - ich.x, dz = w.z - ich.z, d = Math.hypot(dx, dz) || 1, nah = ((w.vx - ich.vx) * dx + (w.vz - ich.vz) * dz) / d; v *= 1 / (1 + (d / 7) ** 1.7); f *= klemm(1 - nah / 130, 0.75, 1.3); p = klemm((dx * Math.cos(gier) + dz * Math.sin(gier)) / (d + 3), -0.9, 0.9); } m.a.playbackRate.setTargetAtTime(f / m.fa, t, z); m.b.playbackRate.setTargetAtTime((f * Q.r) / m.fb, t, z); m.am.frequency.setTargetAtTime(misch(Q.am[0], Q.am[1], k), t, z); m.f.frequency.setTargetAtTime(misch(Q.filter[0], Q.filter[1], k) * (1 + 0.7 * schub), t, z); m.g.gain.setTargetAtTime(Math.max(0.0001, v), t, z); m.pan?.pan.setTargetAtTime(p, t, z); });
    const k = klemm(ich.v / 25, 0, 1.6); this.wind.g.gain.setTargetAtTime(0.0001 + 0.075 * k * k * this.luft, t, 0.1); this.wind.b.frequency.setTargetAtTime(400 + 900 * k, t, 0.1); const d = ich.drift && ich.amBoden ? 1 : 0, l = klemm(ich.laden / 2.3, 0, 1); this.rutsch.g.gain.setTargetAtTime(0.0001 + 0.11 * d * k, t, 0.04); this.rutsch.b.frequency.setTargetAtTime(1500 + 1500 * l, t, 0.05); const Gl = this.glas; if (Gl && this.an) { const f = (440 * 2 ** ((this.stufe(7) - 69) / 12) * (1 + 0.5 * l)) / Gl.f; Gl.o.playbackRate.setTargetAtTime(f, t, 0.05); Gl.o2.playbackRate.setTargetAtTime(f * 1.5, t, 0.05); Gl.g.gain.setTargetAtTime(0.0001 + d * Gl.v * (0.2 + 0.45 * l), t, 0.05); } void dt;
  }
  motorAus() { this.an = false; for (const n of this.N) n.aus(); this.N = []; this.M = null; this.glas = null; }

  // ───────────────────────────────────────────────────────────────────── Musik ──

  /** Unter der Erde wählt unten/ton.js die Musik (spiele/unten.js ruft es dort) */
  get kapelle() { return this.s.unten?.an ? null : this.s.eigen?.szene ? this.s.eigen : null; }
  /** Musik beginnt und spielt ohne Pause weiter, bis musikAus kommt. tempo: Schläge je Minute, die das Spiel gern hätte; art: Klangsprache (musik/stile.js), sonst sucht das Tempo sie aus */
  musik(tempo = 126, art = null) { const E = this.kapelle; if (!E) return; this.spielt = true; E.szene(art || (tempo < 90 ? 'versunken' : tempo >= 122 ? 'rennen' : ['fest', 'held', 'rennen', 'spielzeug'][mod(this.seed, 4)])); this.schicht(0); }
  /** dicht 0…3: wie viele Stimmen spielen; hoch: Halbtöne, um die alles höher rückt; eile: Faktor aufs Tempo */
  schicht(dicht, hoch = 0, eile = 1) { if (this.spielt) this.kapelle?.treibe({ nur: STIMMEN[klemm(Math.round(dicht) || 0, 0, 3)], hoch, eile }); }
  musikAus() { if (!this.spielt) return; this.spielt = false; this.kapelle?.szene(null); }

  ende() { this.zu = true; this.musikAus(); if (this.an) this.motorAus(); for (const G of this.fest) G.fest = false; this.fest.clear(); const b = this.bus, h = this.hall; setTimeout(() => { for (const x of [b, h]) try { x?.disconnect(); } catch { /* schon weg */ } }, 3200); this.bus = this.hall = null; }
}
