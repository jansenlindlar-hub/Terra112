// Die Musik der Unterwelt. Sie hat keinen Anfang, kein Ende und keine Schleife: Aus Schichten, die einander nie im selben
// Abstand begegnen, wird mit der Angst mehr – und kurz bevor etwas geschieht, wird es wieder still.
//
//   0,00  ein Grundton, der atmet            0,35  Trauben tiefer Saiten, die anschwellen
//   0,05  einzelne Töne eines Klaviers       0,50  ein Puls, der nicht ganz im Takt ist
//   0,20  hohe Töne wie auf Glas             Jagd  Celli, Pauken, Schreie der Geigen
//
// Schichten entscheidet, was wann klingt (reine Rechnung, auch ohne Browser); Unruhe spielt es. Auch das hat ein Erbgut:
// Leiter, Dichte, Farben, die Gruppen der Jagd. Jede Tiefe kann darum anders klingen.

import { hz, klemm, rng } from './dsp.js';
import { TROMMELN, haelt } from './instrumente.js';

const P = { grund: { h: 0.3, w: 0.8, v: 0.4, x: 0.5 }, traube: { h: 0.5, w: 0.7, v: 0.6, x: 0.5 }, hoch: { h: 0.6, w: 0.8, v: 0.5, x: 0.5 }, klav: { h: 0.4, w: 0.4, v: 0.8, x: 0.5 }, dose: { h: 0.6, w: 0.3, v: 0.9, x: 0.5 }, prae: { h: 0.4, w: 0.5, v: 0.7, x: 0.5 }, cello: { h: 0.6, w: 0.1, v: 0.3, x: 0.5 }, trom: { h: 0.4, w: 0.7, v: 0.2, x: 0.5 } }, nr = (n) => TROMMELN.indexOf(n);
/** Grundtöne, aus denen alles andere umgespielt wird: [Instrument, Schrauben, Tonhöhe] */
const VORRAT = [['tiefe', 'grund', 33], ['reibung', 'traube', 48], ['reibung', 'traube', 66], ['flageolett', 'hoch', 81], ['praepariert', 'prae', 45], ['praepariert', 'prae', 60], ['altklavier', 'klav', 57], ['altklavier', 'klav', 69], ['spieluhr', 'dose', 81], ['cello', 'cello', 39], ['cello', 'cello', 48], ...['pauke', 'rahmen', 'rand'].map((n) => ['trommel', 'trom', nr(n)])];
export const KANAELE = { grund: 0.15, klav: 0.9, hoch: 1, traube: 0.6, puls: 0.35, jagd: 0.22 };
/** Das Erbgut der Unruhe, wo keines angegeben ist */
export const UNRUHE_0 = { g: 2, p: [0, 1, 3, 6, 7, 10], u: { d: [1, 1, 1, 1], f: [0.45, 0.33, 0.22], gr: [3, 3, 2, 3, 3, 2, 2, 2], ri: [0, 0, 1, 0, 3, 1, 0, 6], jt: 136 } };

export class Schichten {
  /** @param {object} g Erbgut mit g (Grundton 0…11), p (Leiter), u { d: Dichte [Klavier, Höhe, Traube, Puls], f: Farben [Klavier, präpariert, Spieluhr], gr: Gruppen der Jagd, ri: ihr Lauf, jt: Tempo } */
  constructor(g = UNRUHE_0, rnd = Math.random) { this.g = g; this.r = rnd; this.pc = g.g; this.a = 0; this.j = 0; this.w = { grund: 0, klav: 4, hoch: 9, traube: 12, puls: 0, jagd: 0, ton: 25 }; this.pn = this.jn = 0; }
  zw(a, b) { return a + (b - a) * this.r(); }
  _h(basis, n = null) { const L = this.g.p, s = n ?? L[Math.floor(this.r() * L.length)], z = basis + ((this.pc + s - basis) % 12 + 12) % 12; return z > basis + 6 ? z - 12 : z; }
  /** Wie laut jede Schicht gerade sein soll */
  pegel() { const a = this.a, j = this.j, vor = klemm((a - 0.82) / 0.12, 0, 1) * (j > 0.2 ? 0 : 1), s = (x, y) => klemm((a - x) / (y - x), 0, 1); return { grund: (0.5 + 0.4 * a) * (1 - 0.75 * vor), klav: (0.35 + 0.65 * s(0.03, 0.2)) * (1 - s(0.6, 0.8)) * (1 - vor), hoch: s(0.16, 0.45) * (1 - 0.4 * j), traube: s(0.3, 0.75) ** 1.3 * (1 - vor), puls: s(0.45, 0.8) * (1 - j) * (1 - vor), jagd: j ** 0.7 }; }
  /** Lässt dt Sekunden vergehen. @returns {Array} neue Töne: { i, p, m, v, l: Dauer, an, aus, t: in so vielen Sekunden, gleit, wo, k: Kanal } */
  schritt(dt, angst, jagt) {
    const E = [], { r, w: W, g } = this, zw = (a, b) => this.zw(a, b), u = g.u, ton = (i, p, m, o, k = 'klav') => E.push({ i, p: P[p], n: p, m, v: 0.5, l: 2, an: 0.01, aus: 0.5, t: 0, gleit: 0, wo: 0, k, ...o }); this.a += (angst - this.a) * (1 - Math.exp(-dt * (angst > this.a ? 0.9 : 0.25))); this.j = jagt > this.j ? jagt : Math.max(jagt, this.j - dt * 0.22); const a = this.a, j = this.j;
    if ((W.ton -= dt) < 0) { W.ton = zw(28, 60); this.pc = (this.pc + (r() < 0.6 ? 1 : r() < 0.5 ? 6 : 11)) % 12; }
    if ((W.grund -= dt) < 0) { const l = zw(9, 15); W.grund = l * 0.62; ton('tiefe', 'grund', this._h(30, 0), { v: zw(0.22, 0.36), l, an: l * 0.35, aus: l * 0.4 }, 'grund'); if (r() < 0.3 + 0.4 * a) ton('tiefe', 'grund', this._h(30, r() < 0.6 ? 1 : 6), { v: 0.16, l: l * 0.7, an: l * 0.3, aus: l * 0.3, t: l * 0.3 }, 'grund'); }
    if ((W.klav -= dt) < 0) { W.klav = (zw(5, 17) * (1.25 - 0.6 * a)) / u.d[0]; const n = r() < 0.55 ? 1 : r() < 0.7 ? 2 : 3, w = r(); let t = 0; for (let k = 0; k < n; k++) { if (w < u.f[0]) ton('altklavier', 'klav', this._h(r() < 0.5 ? 57 : 66), { v: zw(0.3, 0.6), l: 5, t, wo: zw(-0.7, 0.7) }); else if (w < u.f[0] + u.f[1]) ton('praepariert', 'prae', this._h(r() < 0.6 ? 45 : 57), { v: zw(0.35, 0.7), l: 1.7, t, wo: zw(-0.8, 0.8) }); else ton('spieluhr', 'dose', this._h(79), { v: zw(0.2, 0.38), l: 2.4, t: t * 0.7, wo: zw(-0.6, 0.6) }); t += zw(0.5, 1.4); } }
    if ((W.hoch -= dt) < 0) { W.hoch = zw(6, 13) / u.d[1]; const l = zw(6, 11), m = this._h(82), s = zw(-0.8, 0.8); if (a > 0.12) { ton('flageolett', 'hoch', m, { v: zw(0.2, 0.4), l, an: l * 0.5, aus: l * 0.4, wo: s }, 'hoch'); if (a > 0.4) ton('flageolett', 'hoch', m + 1, { v: 0.2, l: l * 0.8, an: l * 0.4, aus: l * 0.3, t: l * 0.15, wo: -s }, 'hoch'); } }
    if ((W.traube -= dt) < 0) { W.traube = (zw(5, 12) * (1.2 - 0.5 * a)) / u.d[2]; if (a > 0.25) { const l = zw(5, 9), m = this._h(r() < 0.65 ? 46 : 64), q = r() < 0.4 ? zw(-2, 2.5) : 0; ton('reibung', 'traube', m, { v: zw(0.4, 0.75), l, an: l * 0.6, aus: l * 0.3, gleit: q, wo: zw(-0.5, 0.5) }, 'traube'); if (r() < 0.5) ton('reibung', 'traube', m + (r() < 0.5 ? 1 : 6), { v: 0.4, l: l * 0.8, an: l * 0.5, aus: l * 0.25, t: 0.6, wo: zw(-0.8, 0.8) }, 'traube'); } }
    if (a > 0.4 && j < 0.3 && (W.puls -= dt) < 0) { const s = 60 / ((46 + 44 * a) * u.d[3]); this.pn++; W.puls = s * (this.pn % 7 === 5 ? 1.5 : this.pn % 4 === 3 ? 0.75 : 1); ton('trommel', 'trom', nr('pauke'), { v: this.pn % 7 === 0 ? 0.6 : 0.3, l: 1.8 }, 'puls'); if (a > 0.6 && r() < 0.5) ton('trommel', 'trom', nr('rand'), { v: 0.16, l: 0.3, t: s * 0.5, wo: zw(-0.7, 0.7) }, 'puls'); }
    // Die Jagd: ungerade Gruppen, damit man nie weiß, wo die Eins ist
    if (j > 0.12) { W.jagd -= dt; let k = 0; while (W.jagd < 0.35 && k++ < 6) { const s = 30 / (u.jt - 4 + 34 * j), n = this.jn++, t = Math.max(0, W.jagd), sum = u.gr.reduce((x, y) => x + y, 0); let q = n % sum, i = 0; while (q >= u.gr[i]) q -= u.gr[i++]; const eins = q === 0, runde = Math.floor(n / sum); ton('cello', 'cello', this._h(36, 0) + u.ri[(runde + i) % u.ri.length], { v: eins ? 0.62 : 0.34, l: s * (eins ? 1.05 : 0.8), an: 0.006, aus: 0.05, t, wo: 0.2 }, 'jagd'); if (eins) ton('trommel', 'trom', nr(i % 3 ? 'rahmen' : 'pauke'), { v: i % 3 ? 0.5 : 0.72, l: 1.6, t }, 'jagd'); else if (r() < 0.35 * j) ton('trommel', 'trom', nr('rand'), { v: 0.24, l: 0.3, t, wo: -0.4 }, 'jagd'); if (n % sum === 0) ton('reibung', 'traube', this._h(64) + (runde % 3), { v: 0.62, l: s * sum * 0.95, an: 0.08, aus: 0.4, gleit: runde % 2 ? 1.5 : -0.5, t, wo: -0.3 }, 'jagd'); if (eins && i === u.gr.length - 3 && r() < 0.6) ton('reibung', 'traube', 74 + Math.floor(r() * 6), { v: 0.5, l: 0.5, an: 0.01, aus: 0.4, t, wo: 0.5 }, 'jagd'); W.jagd += s; } } else { W.jagd = 0; this.jn = 0; }
    return E;
  }
}

export class Unruhe {
  /** @param {AudioContext} ctx @param {AudioNode} ziel @param {AudioNode} hall Eingang des Raums @param {Werkbank} bank @param {object} g Erbgut */
  constructor(ctx, ziel, hall, bank, g = UNRUHE_0) { this.c = ctx; this.bank = bank; this.g = {}; this.lebt = new Map(); this.kn = []; this.S = new Schichten(g); this.aus = ctx.createGain(); this.aus.connect(ziel); this.kn.push(this.aus); for (const [n, s] of Object.entries(KANAELE)) { const a = ctx.createGain(), w = ctx.createGain(); a.gain.value = 0; w.gain.value = s; a.connect(this.aus); a.connect(w); w.connect(hall); this.kn.push(a, w); this.g[n] = a; } }
  /** Ein anderes Erbgut, ohne Bruch: Was klingt, klingt aus */
  setz(g) { const S = this.S; this.S = new Schichten(g); Object.assign(this.S, { a: S.a, j: S.j }); }
  /** Lädt nach, was gebraucht wird, das Wichtigste zuerst */
  async lade() { for (const [i, p, m] of VORRAT) { if (this.zu) return; try { const G = await this.bank.ton(i, P[p], m); if (G) G.fest = !this.zu; } catch { /* dann fehlt eine Farbe */ } } this.da = true; }
  /** Ein Ton: aus der nächstliegenden gerechneten Lage umgespielt */
  _ton({ i, p, n, m, v, l, an, aus, t, gleit, wo, k }) { let b = null, bd = 99; for (const [q, w, h] of VORRAT) if (q === i && w === n) { const d = i === 'trommel' ? (h === m ? 0 : 99) : Math.abs(h - m); if (d < bd) { bd = d; b = h; } } const G = b === null ? null : this.bank.da(i, p, b); if (!G || this.lebt.size > 17) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), t0 = c.currentTime + 0.02 + t, r = i === 'trommel' ? 1 : hz(m) / G.f, x = g.gain; s.buffer = G.b; s.playbackRate.setValueAtTime(r, t0); if (gleit) s.playbackRate.linearRampToValueAtTime(r * 2 ** (gleit / 12), t0 + l); let e = t0 + l; if (haelt(i)) { s.loop = true; s.loopStart = G.a; s.loopEnd = G.e; } else e = Math.min(e, t0 + G.b.duration / r - 0.05); x.setValueAtTime(0, t0); x.linearRampToValueAtTime(v, Math.min(e - 0.02, t0 + an)); x.setValueAtTime(v, Math.max(t0 + an, e - aus)); x.linearRampToValueAtTime(0, e); s.connect(g); let o = g; if (wo && c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = klemm(wo, -1, 1); g.connect(o); } o.connect(this.g[k]); s.start(t0); s.stop(e + 0.05); const weg = () => { s.disconnect(); g.disconnect(); if (o !== g) o.disconnect(); }; this.lebt.set(s, weg); s.onended = () => { this.lebt.delete(s); weg(); }; }
  /** @param {number} dt @param {number} angst 0…1 @param {number} jagt 0…1 @param {number} laut 0…1 (0: schweigt, etwa in sicheren Zimmern) */
  update(dt, angst, jagt, laut = 1) { const E = this.S.schritt(dt, angst, jagt); if ((this._k = (this._k || 0) - dt) < 0) { this._k = 0.25; const Q = this.S.pegel(), t = this.c.currentTime; for (const n in Q) this.g[n].gain.setTargetAtTime(Q[n] * laut, t, n === 'jagd' ? (jagt > 0.3 ? 0.18 : 0.9) : 1.5); } if (laut < 0.02) return; for (const e of E) this._ton(e); }
  ende() { this.zu = true; for (const [i, p, m] of VORRAT) { const G = this.bank.da(i, P[p], m); if (G) G.fest = false; } for (const [s, weg] of this.lebt) { s.onended = null; try { s.stop(); } catch { /* schon still */ } weg(); } this.lebt.clear(); for (const k of this.kn) try { k.disconnect(); } catch { /* schon weg */ } }
}

/** Dieselbe Musik als Partitur, an einem erdachten Gang entlang: Ruhe, Ahnung, Angst, Stille, Jagd, Entkommen. Für Prüfung und Hörprobe */
export function unruhePartitur(g, sek = 104) {
  const r = rng(g.s >>> 0), S = new Schichten(g, r), sp = [], idx = new Map(), N = [], K = Object.fromEntries(Object.keys(KANAELE).map((k) => [k, []])), dt = 0.1, W = [[0, 0.04, 0], [14, 0.12, 0], [30, 0.4, 0], [48, 0.7, 0], [60, 0.97, 0], [66, 1, 0], [67, 1, 1], [86, 1, 1], [87, 0.5, 0], [sek, 0.1, 0]], bei = (t, k) => { let i = 0; while (i < W.length - 2 && t >= W[i + 1][0]) i++; const [a, x, u] = [W[i][0], W[i][k], (t - W[i][0]) / (W[i + 1][0] - W[i][0])]; void a; return x + (W[i + 1][k] - x) * klemm(u, 0, 1); };
  let lv = null; for (let t = 0; t < sek; t += dt) { for (const e of S.schritt(dt, bei(t, 1), bei(t, 2))) { const k = `${e.i}|${e.k}`; if (!idx.has(k)) { idx.set(k, sp.length); sp.push({ i: e.i, p: e.p, l: 0, b: e.i === 'reibung' ? -0.2 : 0.2, n: KANAELE[e.k], rolle: { grund: 'bass', klav: 'mel', hoch: 'glanz', traube: 'flaeche', puls: 'schlag', jagd: e.i === 'trommel' ? 'schlag' : 'arp' }[e.k], a: e.k, kanal: e.k, kurve: null }); } N.push([t + e.t, haelt(e.i) ? e.l * 0.9 : e.l, e.m, klemm(e.v * 1.25, 0.03, 1), idx.get(k)]); } if (!lv || t - lv >= 0.5) { lv = t; const Q = S.pegel(); for (const k in Q) K[k].push([t, Math.max(0.0005, Q[k])]); } } for (const s of sp) s.kurve = K[s.kanal]; N.sort((a, b) => a[0] - b[0]);
  return { dauer: sek, spuren: sp, N, teile: [{ b: 'A', v: 0, a: 0, e: 30, kraft: 0.2, t: 0, l: 30 }, { b: 'B', v: 0, a: 30, e: 66, kraft: 0.6, t: 30, l: 36 }, { b: 'C', v: 0, a: 66, e: 87, kraft: 1, t: 66, l: 21 }, { b: 'N', v: 0, a: 87, e: sek, kraft: 0.2, t: 87, l: sek - 87 }], akkorde: [{ t: 0, e: sek, grund: g.g, toene: g.p.map((x) => (x + g.g) % 12), S: new Set(g.p.map((x) => (x + g.g) % 12)) }], schlag: N.map((q) => q.slice()), takt: 4, sek: (x) => x, ges: sek };
}
