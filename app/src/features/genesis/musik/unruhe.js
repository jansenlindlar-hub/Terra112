// Die Musik der Unterwelt. Sie hat keinen Anfang, kein Ende und keine Schleife: Aus Schichten echter Instrumente, die einander nie im selben
// Abstand begegnen, wird mit der Angst mehr – und kurz bevor etwas geschieht, wird es still.
//
//   0,00  Grund: Kontrabässe, zwei auf fast demselben Ton, die langsam gegeneinander schweben
//   0,03  Metall: gestrichene Becken und Tamtams, irgendwo im Raum; Klavier, das rückwärts anschwillt und in einen tiefen Zweiklang fällt
//   0,12  Kehlen: ein ferner Chor, dessen Töne aneinander vorbeigleiten
//   0,22  Höhe: Glas und Geigen einen Halbton auseinander
//   0,30  Traube: viele Saiten, die anschwellen und auseinanderrutschen; der Bogen stöhnt auf dem Holz
//   0,45  Puls: eine große Trommel, die nicht ganz im Takt ist
//   Jagd  Celli in ungeraden Gruppen, Pauken, Blech, ein Beben, das Runde für Runde höher steigt
//
// Zwei Kunstgriffe halten es spannend, auch wenn lange nichts geschieht. Der Anlauf: Alles wächst auf etwas zu – und bricht ab, ohne dass
// etwas kommt. Und das Lied: Manchmal, wenn es ruhig ist, spielt weit weg jemand den Anfang der Melodie, die sonst nur in sicheren Zimmern
// erklingt, zu langsam und in der falschen Tonart.
//
// Schichten entscheidet, was wann klingt (reine Rechnung, auch ohne Browser); Unruhe spielt es. Auch das hat ein Erbgut: Leiter, Dichte,
// Farben, die Gruppen der Jagd. Jede Tiefe kann darum anders klingen.

import { hz, klemm, rng } from './dsp.js';
import { SCHAUER, STICHE, TROMMELN, haelt, namen, umfang } from './instrumente.js';
import { SCHLAEGE } from './farben.js';
import { RUHE } from './stile.js';

/** Kanäle: [Hallanteil, Dämpfer (Hz) bei Ruhe, bei Angst]. Was weit weg sein soll, ist nass und dumpf */
export const KANAELE = { grund: [0.35, 300, 1500], metall: [1.1, 5200, 9000], klav: [0.9, 2600, 5000], kehle: [1.3, 1500, 3600], hoch: [1, 4800, 9000], traube: [0.7, 1800, 6500], puls: [0.45, 700, 1800], jagd: [0.28, 5000, 12000], lied: [1.4, 2400, 2400], nach: [0.9, 5200, 5200] };
/** Das Erbgut der Unruhe, wo keines angegeben ist */
export const UNRUHE_0 = { g: 2, p: [0, 1, 3, 6, 7, 10], u: { d: [1, 1, 1, 1], f: [0.45, 0.33, 0.22], gr: [3, 3, 2, 3, 3, 2, 2, 2], ri: [0, 0, 1, 0, 3, 1, 0, 6], jt: 136 } };
/** Was zuerst bereitliegen muss: der Grund, dann was einen Schreck ausmacht, dann die übrigen Farben. Der Rest kommt, wenn er gebraucht wird */
const ZUERST = [['baesse', 28], ['baesse', 34], ['stich', 'schrei'], ['stich', 'hieb'], ['stich', 'riss'], ['stich', 'blech'], ['stich', 'sogkurz'], ['schauer', 'metall3'], ['klavier', 36], ['klavier', 48], ['choru', 54], ['choru', 60], ['glas', 78], ['schauer', 'metall1'], ['trommel', 'granleise'], ['celli', 40], ['celli', 47], ['stich', 'soghoch'], ['stich', 'sog'], ['stich', 'rau'], ['schauer', 'metall5'], ['tremolo', 57], ['tremolo', 64]];
const nummer = (i, n) => (typeof n === 'string' ? namen(i).indexOf(n) : n);

export class Schichten {
  /** @param {object} g Erbgut mit g (Grundton 0…11), p (Leiter), u { d: Dichte [Metall, Höhe, Traube, Puls], f: Farben [Metall, Kehle, Holz], gr: Gruppen der Jagd, ri: ihr Lauf, jt: Tempo } */
  constructor(g = UNRUHE_0, rnd = Math.random) { this.g = g; this.r = rnd; this.pc = g.g; this.a = 0; this.j = 0; this.t = 0; this.w = { grund: 0, metall: 3, klav: 7, kehle: 9, hoch: 11, traube: 8, holz: 14, puls: 0, jagd: 0, ton: 30, anlauf: 40, lied: 50 }; this.pn = this.jn = 0; this.stillBis = 0; this.steigt = null; this.phase = rnd() * 6.28; }
  zw(a, b) { return a + (b - a) * this.r(); }
  /** Ein Ton der Leiter in der Nähe von basis */
  _h(basis, n = null) { const L = this.g.p, s = n ?? L[Math.floor(this.r() * L.length)], z = basis + (((this.pc + s - basis) % 12) + 12) % 12; return z > basis + 6 ? z - 12 : z; }
  /** Alles verstummt für sek Sekunden; was gerade anläuft, bricht ab */
  still(sek) { this.stillBis = Math.max(this.stillBis, this.t + sek); this.steigt = null; }
  /** Wie laut jede Schicht gerade sein soll */
  pegel() {
    const a = this.a, j = this.j, s = (x, y) => klemm((a - x) / (y - x), 0, 1), vor = klemm((a - 0.84) / 0.12, 0, 1) * (j > 0.2 ? 0 : 1), ruhe = this.t < this.stillBis ? 0.03 : 1, l = (0.58 + 0.8 * a) * (this.steigt ? 1 + 0.9 * klemm((this.t - this.steigt.von) / this.steigt.sek, 0, 1) : 1);
    return { grund: (0.62 + 0.38 * a) * (1 - 0.7 * vor) * ruhe * l, metall: (0.5 + 0.5 * s(0.05, 0.4)) * (1 - 0.8 * vor) * (1 - 0.6 * j) * ruhe * l, klav: (0.6 + 0.4 * s(0.03, 0.25)) * (1 - s(0.65, 0.85)) * ruhe * l, kehle: s(0.08, 0.3) * (1 - 0.5 * s(0.75, 0.95)) * (1 - 0.7 * j) * (this.t < this.stillBis ? 0.2 : 1) * l, hoch: s(0.16, 0.45) * (1 - 0.5 * vor) * (1 - 0.4 * j) * ruhe * l, traube: s(0.26, 0.7) ** 1.2 * (1 - vor) * ruhe * l, puls: s(0.42, 0.75) * (1 - j) * (1 - 0.5 * vor) * (this.t < this.stillBis ? 0 : 1), jagd: j ** 0.7, lied: ruhe * (1 - s(0.3, 0.5)), nach: 1 };
  }
  /** Lässt dt Sekunden vergehen. @returns {Array} neue Töne: { i, m, v, l: Dauer, an, aus, t: in so vielen Sekunden, gleit: Halbtöne, wo, k: Kanal, rate: Tempo (nur bei Bänken) } */
  schritt(dt, angst, jagt) {
    const E = [], { r, w: W, g } = this, zw = (a, b) => this.zw(a, b), u = g.u, ton = (k, i, m, o) => E.push({ i, m: nummer(i, m), v: 0.5, l: 2, an: 0.01, aus: 0.5, t: 0, gleit: 0, wo: 0, k, rate: 1, ...o }); this.t += dt;
    // Die Spannung atmet auch dann, wenn sich nichts ändert: eine Welle von anderthalb Minuten
    const welle = angst > 0.02 && angst < 0.8 && jagt < 0.1 ? 0.09 * Math.sin(this.t / 14 + this.phase) + 0.05 * Math.sin(this.t / 5.3) : 0, ziel = klemm(angst + welle * Math.min(1, angst * 4), 0, 1); this.a += (ziel - this.a) * (1 - Math.exp(-dt * (ziel > this.a ? 0.9 : 0.22))); this.j = jagt > this.j ? jagt : Math.max(jagt, this.j - dt * 0.2); const a = this.a, j = this.j, still = this.t < this.stillBis;
    if ((W.ton -= dt) < 0) { W.ton = zw(28, 60); this.pc = (this.pc + (r() < 0.6 ? 1 : r() < 0.5 ? 6 : 11)) % 12; }
    if ((W.grund -= dt) < 0) { const l = zw(10, 16), m = this._h(31, 0), v = zw(0.5, 0.68), s = zw(0.06, 0.15); W.grund = l * 0.6; ton('grund', 'baesse', m, { v, l, an: l * 0.35, aus: l * 0.4, wo: -0.3 }); ton('grund', 'baesse', m + s, { v: v * 0.6, l: l * 0.9, an: l * 0.4, aus: l * 0.4, t: 0.6, wo: 0.35 }); if (r() < 0.25 + 0.5 * a) ton('grund', r() < 0.6 ? 'celli' : 'baesse', m + (r() < 0.55 ? 13 : 6), { v: 0.4, l: l * 0.7, an: l * 0.3, aus: l * 0.35, t: l * 0.25, gleit: r() < 0.3 ? zw(-1, 0.6) : 0, wo: zw(-0.4, 0.4) }); }
    if ((W.metall -= dt) < 0) { W.metall = (zw(7, 19) * (1.35 - 0.8 * a)) / u.d[0]; const L = r() < 0.4 + u.f[0] ? ['metall1', 'metall2', 'metall3', 'metall4', 'metall5', 'metall6'] : ['gongkratz', 'reibe1', 'reibe3', 'gonglang', 'oberton1', 'oberton2'], n = L[Math.floor(r() * L.length)], q = zw(0.5, 0.95); if (!still) ton('metall', 'schauer', n, { v: zw(0.35, 0.7), l: 99, rate: q, wo: zw(-0.8, 0.8) }); }
    if ((W.klav -= dt) < 0) { W.klav = zw(12, 28) * (1.3 - 0.6 * a); if (!still && a < 0.75) { const b = this._h(38, 0), x = SCHLAEGE.soghoch[1] * 1.15, v = zw(0.4, 0.7), s = zw(-0.5, 0.5); ton('klav', 'stich', 'soghoch', { v: v * 0.5, l: 99, rate: 0.87, wo: -s }); for (const [m, d] of [[b, 0], [b + 12 + (r() < 0.6 ? 6 : 1), 0.03], ...(r() < 0.5 ? [[b + 25, 0.5 + 0.3 * r()]] : [])]) ton('klav', 'klavier', m, { v, l: 7, aus: 1.5, t: x + d, wo: s }); } }
    if ((W.kehle -= dt) < 0) { W.kehle = zw(9, 20) * (1.4 - 0.7 * a) * (1.3 - u.f[1]); if (a > 0.07) { const b = this._h(57), l = zw(8, 13), D = r() < 0.6 ? [0, 1, 6] : [0, 1, 13]; D.slice(0, a > 0.3 ? 3 : 2).forEach((x, n) => ton('kehle', 'choru', b + x, { v: zw(0.4, 0.6), l: l - n * 0.7, an: l * 0.4, aus: l * 0.4, t: n * zw(0.5, 1.2), gleit: (n % 2 ? -1 : 1) * zw(0.2, 1.4), wo: [-0.6, 0.6, 0][n] })); } }
    if ((W.hoch -= dt) < 0) { W.hoch = zw(7, 14) / u.d[1]; if (a > 0.14) { const l = zw(7, 12), m = this._h(80), s = zw(-0.7, 0.7); ton('hoch', r() < 0.55 ? 'glas' : 'geigen', m, { v: zw(0.3, 0.5), l, an: l * 0.5, aus: l * 0.4, wo: s }); if (a > 0.32) ton('hoch', a > 0.55 ? 'tremolo' : 'geigen', m + 1, { v: 0.36, l: l * 0.8, an: l * 0.45, aus: l * 0.3, t: l * 0.15, gleit: zw(-0.3, 0.8), wo: -s }); } }
    if ((W.traube -= dt) < 0) { W.traube = (zw(7, 14) * (1.25 - 0.6 * a)) / u.d[2]; if (a > 0.24) { if (r() < 0.3) ton('traube', 'stich', r() < 0.6 ? 'hinab' : 'hinauf', { v: zw(0.4, 0.65), l: 99, rate: zw(0.7, 0.95) }); else { const l = zw(6, 10), b = this._h(r() < 0.65 ? 45 : 57), n = a > 0.55 ? 4 : 3; for (let q = 0; q < n; q++) ton('traube', q % 2 ? 'tremolo' : 'celli', b + [0, 1, 2.5, 6.5][q] + zw(-0.15, 0.15), { v: zw(0.36, 0.55), l: l - q * 0.4, an: l * 0.6, aus: l * 0.25, t: q * 0.35, gleit: (q - 1) * zw(0, 0.9), wo: zw(-0.7, 0.7) }); } } }
    if ((W.holz -= dt) < 0) { W.holz = zw(14, 34) * (1.4 - 0.9 * a) * (1.25 - u.f[2]); if (a > 0.28 && !still) { const L = ['stoehn1', 'stoehn2', 'stoehn3', 'kratz1', 'kratz3', 'wimmern1', 'reibe2', 'reibe4']; ton('traube', 'schauer', L[Math.floor(r() * L.length)], { v: zw(0.3, 0.6), l: 99, rate: zw(0.55, 0.9), wo: r() < 0.5 ? -0.85 : 0.85 }); } }
    if (a > 0.4 && j < 0.3 && (W.puls -= dt) < 0) { const s = 60 / ((44 + 46 * a) * u.d[3]); this.pn++; W.puls = s * (this.pn % 7 === 5 ? 1.5 : this.pn % 4 === 3 ? 0.75 : 1); { const v = this.pn % 7 === 0 ? 0.85 : 0.55; ton('puls', 'trommel', 'bass', { v, l: 99, rate: 0.82 }); ton('puls', 'trommel', 'granleise', { v: v * 0.4, l: 99, rate: 0.9 }); } if (a > 0.55 && r() < 0.5) ton('puls', 'pizzicato', this._h(33, 0), { v: 0.5, l: 1.5, t: s * 0.5, wo: 0.4 }); }
    // Der Anlauf: Es steigt und steigt – und dann nichts. Nur wenn lange nichts war und nichts bevorsteht
    if (this.steigt && this.t > this.steigt.von + this.steigt.sek) this.still(zw(2.6, 4.5)); if ((W.anlauf -= dt) < 0) { W.anlauf = zw(55, 110); if (a > 0.24 && a < 0.8 && j < 0.05 && !still) { const sek = SCHLAEGE.hinauf[0] * 0.92; this.steigt = { von: this.t, sek }; ton('hoch', 'stich', 'hinauf', { v: 0.75, l: sek, aus: 0.05 }); ton('hoch', 'stich', 'gewimmel', { v: 0.6, l: sek - 0.3, aus: 0.05, t: 0.3 }); ton('traube', 'stich', 'sog', { v: 0.7, l: 99, t: sek - SCHLAEGE.sog[1] }); for (const x of [0, 1, 6]) ton('traube', 'tremolo', this._h(57, 0) + x, { v: 0.5, l: sek, an: sek * 0.9, aus: 0.05, gleit: 2 + x * 0.3, wo: (x - 3) / 5 }); } }
    // Das Lied der sicheren Zimmer, verkehrt: moll, zu langsam, und es hört mitten im Satz auf
    if ((W.lied -= dt) < 0) { W.lied = zw(110, 220); if (a > 0.02 && a < 0.34 && !still && j < 0.05) { const b = 72 + (((this.pc - 72) % 12) + 12) % 12, bis = 5 + Math.floor(4 * r()), z = 1.05; let e = 0; RUHE.A.m.slice(0, bis).forEach(([t, d, h], k) => { const m = b + (h === 4 ? 3 : h === 9 ? 8 : h === 11 ? 10 : h) - 5; ton('lied', 'celesta', m + zw(-0.12, 0.12), { v: 0.62 - 0.03 * k, l: 3, t: t * z + 0.06 * r(), wo: -0.3 }); e = t * z; if (k % 3 === 0) ton('lied', 'choru', m - 12, { v: 0.36, l: 4.5, an: 1.4, aus: 2, t: t * z, wo: 0.3 }); }); ton('lied', 'glas', this._h(80, 1), { v: 0.4, l: 6, an: 2.4, aus: 3, t: e + 0.6, wo: 0.5 }); } }
    // Die Jagd: ungerade Gruppen, damit man nie weiß, wo die Eins ist
    if (j > 0.12) {
      W.jagd -= dt; let k = 0; while (W.jagd < 0.35 && k++ < 6) {
        const s = 30 / (u.jt - 4 + 34 * j), n = this.jn++, t = Math.max(0, W.jagd), sum = u.gr.reduce((x, y) => x + y, 0); let q = n % sum, i = 0; while (q >= u.gr[i]) q -= u.gr[i++]; const eins = q === 0, runde = Math.floor(n / sum), b = this._h(38, 0) + u.ri[(runde + i) % u.ri.length]; ton('jagd', 'spiccato', b, { v: eins ? 0.95 : 0.55, l: 0.7, t, wo: 0.25 }); if (eins || j > 0.7) ton('jagd', 'spiccato', b + 12, { v: eins ? 0.7 : 0.35, l: 0.6, t, wo: -0.3 });
        if (eins) { if (i % 3) ton('jagd', 'trommel', 'dum', { v: 0.7, l: 99, t, rate: 0.72 }); else ton('jagd', 'pauken', this._h(41, 0), { v: 0.9, l: 2, t }); } if (n % sum === 0) { const h = this._h(57, 0) + (runde % 7); for (const [x, wo] of [[0, -0.5], [1, 0.5], [6, 0]]) ton('jagd', 'tremolo', h + x, { v: 0.6, l: s * sum, an: 0.1, aus: 0.25, gleit: 1, t, wo }); ton('jagd', 'trommel', 'gran', { v: 0.8, l: 99, t }); if (runde % 4 === 2) ton('jagd', 'stich', 'blech', { v: 0.55, l: 99, t }); if (runde % 4 === 1) ton('jagd', 'stich', 'gewimmel', { v: 0.5, l: s * sum * 1.6, aus: 0.4, t }); } if (eins && i === u.gr.length - 3 && r() < 0.5) ton('jagd', 'stich', r() < 0.5 ? 'riss' : 'rau', { v: 0.4, l: 99, t, wo: 0.4 }); W.jagd += s;
      }
    } else { W.jagd = 0; this.jn = 0; }
    return E;
  }
}

export class Unruhe {
  /** @param {AudioContext} ctx @param {AudioNode} ziel @param {AudioNode} hall Eingang des Raums @param {Werkbank} bank @param {object} g Erbgut */
  constructor(ctx, ziel, hall, bank, g = UNRUHE_0) { this.c = ctx; this.bank = bank; this.g = {}; this.lebt = new Map(); this.kn = []; this.S = new Schichten(g); this.aus = ctx.createGain(); this.aus.connect(ziel); this.kn.push(this.aus); for (const [n, [nass, f0]] of Object.entries(KANAELE)) { const a = ctx.createGain(), f = ctx.createBiquadFilter(), w = ctx.createGain(); a.gain.value = 0; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = f0; w.gain.value = nass; a.connect(f); f.connect(this.aus); f.connect(w); w.connect(hall); this.kn.push(a, f, w); this.g[n] = { a, f }; } }
  /** Ein anderes Erbgut, ohne Bruch: Was klingt, klingt aus */
  setz(g) { const S = this.S; this.S = new Schichten(g); Object.assign(this.S, { a: S.a, j: S.j, t: S.t, stillBis: S.stillBis }); }
  /** Lädt, was gleich gebraucht wird, das Wichtigste zuerst. Was zu einem Schreck gehört, bleibt liegen */
  async lade() { for (const [i, m] of ZUERST) { if (this.zu) return; try { const G = await this.bank.ton(i, nummer(i, m)); if (G && i === 'stich') { G.fest = true; (this.fest ||= []).push(G); } } catch { /* dann fehlt eine Farbe */ } } this.da = true; }
  /** Ein Ton. Liegt er noch nicht bereit, wird er für das nächste Mal geholt. ziel: Eingang, sonst der Kanal */
  _ton({ i, m, v, l, an, aus, t, gleit, wo, k, rate }, ziel = null) {
    const L = namen(i); if (!L) { const [u, o] = umfang(i); while (m < u) m += 12; while (m > o) m -= 12; } const G = this.bank.da(i, L ? m : Math.round(m), this.nr = (this.nr || 0) + 1); if (!G) { this.bank.ton(i, L ? m : Math.round(m)).catch(() => {}); return false; } if (this.lebt.size > 25) return false; const c = this.c, s = c.createBufferSource(), g = c.createGain(), t0 = c.currentTime + 0.02 + t, q = L ? rate : hz(m) / G.f, x = g.gain, halt = haelt(i) && G.e > 0; v *= G.v * (G.stereo ? 1 : 1.18); s.buffer = G.b; s.playbackRate.setValueAtTime(q, t0); let e = t0 + l; if (halt) { s.loop = true; s.loopStart = G.a; s.loopEnd = G.e; } else e = Math.min(e, t0 + (G.b.duration - G.von) / q - 0.05); if (gleit) s.playbackRate.linearRampToValueAtTime(q * 2 ** (gleit / 12), e);
    x.setValueAtTime(0, t0); x.linearRampToValueAtTime(v, Math.min(e - 0.02, t0 + an)); const b = Math.max(t0 + an, e - Math.min(aus, l * 0.9)); if (b < e - 0.01) x.setValueAtTime(v, b); x.linearRampToValueAtTime(0, e); s.connect(g); let o = g; if (wo && c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = klemm(wo, -1, 1); g.connect(o); } o.connect(ziel || this.g[k].a); s.start(t0, G.von + (halt && an > 1 ? Math.min(0.3, G.a * 0.4) : 0)); s.stop(e + 0.05); const weg = () => { s.disconnect(); g.disconnect(); if (o !== g) o.disconnect(); }; this.lebt.set(s, weg); s.onended = () => { this.lebt.delete(s); weg(); }; return true;
  }
  /** Der Schlag aus vielen Streichern, Blech und Trommel. v: 0.1 ein Zucken … 1 alles; t: in so vielen Sekunden. @returns {boolean} lag alles bereit? */
  stoss(v, ziel, t = 0) { const P = [['schrei', 'hieb'], ['riss', 'blech'], ['rau', 'hieb'], ['schrei', 'blech'], ['riss', 'hieb']], [oben, unten] = P[(this.sn = ((this.sn ?? Math.floor(this.S.r() * 5)) + 1 + Math.floor(this.S.r() * 2)) % 5)], o = { an: 0.001, aus: 0.3, l: 99, gleit: 0, wo: 0, t, rate: 1 }; let da = false; if (v > 0.45) da = this._ton({ ...o, i: 'stich', m: nummer('stich', oben), v: 1.7 * v, rate: this.S.zw(0.95, 1.06) }, ziel); da = this._ton({ ...o, i: 'stich', m: nummer('stich', v > 0.45 ? unten : 'rau'), v: (v > 0.45 ? 2.1 : 1.5) * v ** 0.8, rate: this.S.zw(0.92, 1.02) }, ziel) || da; if (da && v > 0.55) { this._ton({ ...o, i: 'stich', m: nummer('stich', 'hinab'), v: 0.5 * v, an: 1.6, aus: 3, t: t + 0.9, k: 'nach', rate: 0.8 }); } return da; }
  /** Etwas holt Luft: Rückwärts laufende Saiten, die genau in sek Sekunden abreißen */
  sog(sek, ziel, v = 0.5) { const n = sek >= 3.7 ? 'sog' : 'sogkurz', [d] = SCHLAEGE[n]; return this._ton({ i: 'stich', m: nummer('stich', n), v, l: 99, an: 0.05, aus: 0.01, t: Math.max(0, sek - d - 0.02), gleit: 0, wo: 0, rate: 1 }, ziel); }
  /** Alles verstummt für sek Sekunden */
  still(sek) { this.S.still(sek); this._k = 0; }
  /** @param {number} dt @param {number} angst 0…1 @param {number} jagt 0…1 @param {number} laut 0…1 (0: schweigt, etwa in sicheren Zimmern) */
  update(dt, angst, jagt, laut = 1) { const E = this.S.schritt(dt, angst, jagt); if ((this._k = (this._k || 0) - dt) < 0) { this._k = 0.2; const Q = this.S.pegel(), t = this.c.currentTime, still = this.S.t < this.S.stillBis, a = this.S.a; for (const n in Q) { this.g[n].a.gain.setTargetAtTime(Q[n] * laut * LAUT[n], t, still ? 0.12 : n === 'jagd' ? (jagt > 0.3 ? 0.18 : 0.9) : 1.4); const [, f0, f1] = KANAELE[n]; this.g[n].f.frequency.setTargetAtTime(f0 * (f1 / f0) ** a, t, 1); } } if (laut < 0.02) return; for (const e of E) this._ton(e); }
  ende() { this.zu = true; for (const G of this.fest || []) G.fest = false; for (const [s, weg] of this.lebt) { s.onended = null; try { s.stop(); } catch { /* schon still */ } weg(); } this.lebt.clear(); for (const k of this.kn) try { k.disconnect(); } catch { /* schon weg */ } }
}
/** Mischung der Schichten (Faktor): Alle Töne sind gleich laut aufgenommen, im Raum sollen sie es nicht sein */
export const LAUT = { grund: 0.68, metall: 0.44, klav: 0.5, kehle: 0.2, hoch: 0.34, traube: 0.55, puls: 0.6, jagd: 0.66, lied: 0.1, nach: 0.5 };

/** Dieselbe Musik als Partitur, an einem erdachten Gang entlang: Ruhe, Ahnung, Angst, Stille, Jagd, Entkommen. Für das Ohr und die Prüfung */
export function unruhePartitur(g, sek = 104) {
  const r = rng(g.s >>> 0), S = new Schichten(g, r), sp = [], idx = new Map(), N = [], K = Object.fromEntries(Object.keys(KANAELE).map((k) => [k, []])), dt = 0.1, W = [[0, 0.04, 0], [14, 0.12, 0], [30, 0.4, 0], [48, 0.7, 0], [60, 0.97, 0], [66, 1, 0], [67, 1, 1], [86, 1, 1], [87, 0.5, 0], [sek, 0.1, 0]], bei = (t, k) => { let i = 0; while (i < W.length - 2 && t >= W[i + 1][0]) i++; const u = (t - W[i][0]) / (W[i + 1][0] - W[i][0]); return W[i][k] + (W[i + 1][k] - W[i][k]) * klemm(u, 0, 1); }; let lv = -1;
  for (let t = 0; t < sek; t += dt) { for (const e of S.schritt(dt, bei(t, 1), bei(t, 2))) { const k = `${e.i}|${e.k}`; if (!idx.has(k)) { idx.set(k, sp.length); sp.push({ i: e.i, rolle: { grund: 'bass', metall: 'glanz', klav: 'mel', kehle: 'flaeche', hoch: 'glanz', traube: 'flaeche', puls: 'schlag', jagd: namen(e.i) ? 'schlag' : 'arp', lied: 'mel', nach: 'glanz' }[e.k], a: e.k, l: 20 * Math.log10(LAUT[e.k]), b: 0, n: KANAELE[e.k][0], h: 0.6, an: haelt(e.i) ? 1.5 : 0, kurve: null }); } if (namen(e.i) && e.m < 0) continue; const [u, o] = umfang(e.i); let m = Math.round(e.m); if (!namen(e.i)) { while (m < u) m += 12; while (m > o) m -= 12; } N.push([t + e.t, haelt(e.i) ? e.l * 0.9 : Math.min(e.l, 8), m, klemm(e.v * 1.1, 0.03, 1), idx.get(k), 0, 0]); } if (t - lv >= 0.5) { lv = t; const Q = S.pegel(); for (const k in Q) K[k].push([t, Math.max(0.0005, Q[k])]); } } for (const s of sp) s.kurve = K[s.a]; N.sort((a, b) => a[0] - b[0]);
  return { dauer: sek, spuren: sp, N, teile: [{ b: 'A', v: 0, a: 0, e: 30, kraft: 0.2, t: 0, l: 30 }, { b: 'B', v: 0, a: 30, e: 66, kraft: 0.6, t: 30, l: 36 }, { b: 'C', v: 0, a: 66, e: 87, kraft: 1, t: 66, l: 21 }, { b: 'N', v: 0, a: 87, e: sek, kraft: 0.2, t: 87, l: sek - 87 }], akkorde: [{ t: 0, e: sek, grund: g.g, toene: g.p.map((x) => (x + g.g) % 12), S: new Set(g.p.map((x) => (x + g.g) % 12)) }], schlag: N.map((q) => q.slice(0, 5)), takt: 4, sek: (x) => x, ges: sek };
}
