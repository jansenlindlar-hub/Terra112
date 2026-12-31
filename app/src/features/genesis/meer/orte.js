// Orte zum Entdecken am Grund des Meeres: Riffe, Tangwälder, Felsbögen, Grotten, Wracks, versunkene Hallen, Leuchtgründe und Stellen, an denen Wale ziehen.
//
// Nichts davon ist gespeichert. Die Welt liegt in Feldern von 240 Metern; jedes Feld sucht sich aus fester Zufallsfolge eine Stelle, die zu einem dieser Orte
// passt, und behält sie, solange das Land dasselbe ist – auch die Kennung, damit sich Karte und Aufträge darauf verlassen können. Nah am Ankunftsort trägt
// jedes Feld bis zu drei, weiter draußen höchstens eines; dort werden es mit den Epochen von GENESIS mehr.
//
// Bauwerke brauchen ebenen Grund: ebne() glättet ihn unter ihnen, und das Gelände (place.js) baut ihn so.
//
// Gesucht wird nebenher in kleinen Portionen, von der Ankunft nach außen. Reine Rechnung ohne three.js.

import { makeName } from '../../../evolve/library.js';
import { cap } from '../../../evolve/world.js';
import { leben } from './grund.js';
import { inSprache, namen } from './worte.js';

const FELD = 240, WEIT = 11, NAH = 520, SOCKEL = { bogen: 9, grotte: 15, wrack: 13, ruine: 11 }, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), wurf = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Was ein Ort braucht. T: Wassertiefe, L: Bewuchs (grund.js), s: Steigung; wert: wie gern er dort läge */
const WUNSCH = {
  riff: (T, L, s) => (T > 2.6 && T < 10 && L.riff > 0.6 && s < 0.7 ? L.riff : 0), tang: (T, L, s) => (T > 6 && T < 17 && L.tang > 0.55 && s < 0.8 ? L.tang : 0), bogen: (T, L, s) => (T > 9.2 && T < 30 && s < 0.5 ? 1.2 - s - T / 60 : 0), grotte: (T, L, s) => (T > 11.5 && T < 36 && s < 0.42 ? 1.2 - s - T / 70 : 0),
  wrack: (T, L, s) => (T > 7.5 && T < 34 && s < 0.3 && L.riff < 0.5 ? 1.2 - 2 * s - T / 80 : 0), ruine: (T, L, s) => (T > 7.4 && T < 28 && s < 0.24 && L.riff < 0.4 ? 1.2 - 2 * s - T / 70 : 0), glut: (T, L, s) => (T > 24 && T < 80 && s < 0.8 ? 0.8 : 0), wal: (T, L, s) => (T > 34 && s < 1 ? 0.6 : 0),
};
const ARTEN = Object.keys(WUNSCH);

/** Reicht einer der Kreise { x, z, r } in diesen Ort hinein? */
const belegt = (o, kreise) => kreise.some((k) => k && Math.hypot(o.x - k.x, o.z - k.z) < k.r + (SOCKEL[o.art] || 6));

export class Meeresorte {
  /** @param {object} o { h: (x, z) → Höhe, sea, seed, x, z: Ankunft, reich 0…1, frei: (x, z, r) → darf hier etwas stehen? } */
  constructor({ h, sea = 0, seed = 1, x = 0, z = 0, reich = 0.5, frei = null }) {
    this.h = h; this.sea = sea; this.seed = seed; this.reich = reich; this.frei = frei; this.alle = []; this.netz = new Map(); const i0 = Math.floor(x / FELD), j0 = Math.floor(z / FELD), F = []; for (let i = -WEIT; i <= WEIT; i++) for (let j = -WEIT; j <= WEIT; j++) { const cx = (i0 + i + 0.5) * FELD, cz = (j0 + j + 0.5) * FELD, d = Math.hypot(cx - x, cz - z); if (d < WEIT * FELD) F.push([i0 + i, j0 + j, d]); }
    this.offen = F.sort((a, b) => a[2] - b[2]); this.zahl = Object.fromEntries(ARTEN.map((a) => [a, 0]));
  }
  get fertig() { return !this.offen.length; }
  /** Sucht weiter, höchstens ms Millisekunden. kreise: hier steht schon etwas anderes. @returns {object[]} neue Orte */
  suche(ms = 1, kreise = null) { const end = performance.now() + ms, neu = []; while (this.offen.length && performance.now() < end) for (const o of this._feld(...this.offen.shift())) { if (kreise?.length && belegt(o, kreise)) continue; this.alle.push(o); neu.push(o); if (SOCKEL[o.art]) { const R = SOCKEL[o.art] * 1.7; for (let i = Math.floor((o.x - R) / 64); i <= Math.floor((o.x + R) / 64); i++) for (let j = Math.floor((o.z - R) / 64); j <= Math.floor((o.z + R) / 64); j++) { const k = i * 65536 + j, L = this.netz.get(k); if (L) L.push(o); else this.netz.set(k, [o]); } } } return neu; }
  /** Nimmt Orte weg, die in einem dieser Kreise { x, z, r } lägen. @returns {object[]} die weggenommenen */
  meide(kreise) { if (!kreise?.length) return []; const weg = this.alle.filter((o) => belegt(o, kreise)); if (!weg.length) return weg; const W = new Set(weg); this.alle = this.alle.filter((o) => !W.has(o)); for (const [k, L] of this.netz) { const q = L.filter((o) => !W.has(o)); if (q.length) this.netz.set(k, q); else this.netz.delete(k); } return weg; }
  /** Halbmesser des Grunds, den ein Ort ebnet (0: keiner) */
  static sockel(art) { return SOCKEL[art] || 0; }
  /** Grund mit ebenen Plätzen unter den Bauwerken. y: Höhe ohne */
  ebne(x, z, y) { const L = y < this.sea && this.netz.size ? this.netz.get(Math.floor(x / 64) * 65536 + Math.floor(z / 64)) : null; if (L) for (const o of L) { const R = SOCKEL[o.art], t = klemm((Math.hypot(x - o.x, z - o.z) / R - 0.72) / 0.95, 0, 1), w = 1 - t * t * (3 - 2 * t); if (w > 0) y += (o.y + (y - o.y) * 0.08 - y) * w; } return y; }

  _feld(i, j, d) {
    const { h, seed, sea } = this; if (d > 620 && wurf(i, j, seed + 1) > 0.42 + 0.5 * this.reich) return []; const L = {}, P = [], aus = [];
    for (let k = 0; k < (d < NAH ? 44 : 26); k++) { const x = (i + 0.08 + 0.84 * wurf(i, j, seed + 100 + k)) * FELD, z = (j + 0.08 + 0.84 * wurf(i, j, seed + 200 + k)) * FELD, y = h(x, z), T = sea - y; if (T < 2.6 || (this.frei && !this.frei(x, z, 14))) continue; let eng = 0; for (let e = 0; e < 8 && !eng; e++) if (sea - h(x + 24 * Math.sin(e * 0.7854), z + 24 * Math.cos(e * 0.7854)) < 3.4) eng = 1; const s = Math.hypot(h(x + 5, z) - h(x - 5, z), h(x, z + 5) - h(x, z - 5)) / 10; leben(x, z, T, s, L); for (let a = 0; a < ARTEN.length; a++) { const w = eng && SOCKEL[ARTEN[a]] ? 0 : WUNSCH[ARTEN[a]](T, L, s); if (w > 0) P.push({ w, a, x, z, y, T }); } }
    // Was es noch kaum gibt, geht vor; so bleibt die Mischung bunt. Zwei Orte im selben Feld halten Abstand
    for (let n = 0; n < (d < NAH ? 3 : 1); n++) {
      let q = null, b = 0; for (const p of P) { const a = ARTEN[p.a], v = ((0.35 + p.w) * (0.55 + 0.9 * wurf(i, j, seed + 300 + p.a)) * (SOCKEL[a] ? 1.35 : 1)) / (1 + 0.8 * this.zahl[a]); if (v > b && aus.every((o) => o.art !== a && Math.hypot(o.x - p.x, o.z - p.z) > 62)) { b = v; q = p; } } if (!q) break;
      const art = ARTEN[q.a], s = Math.floor(wurf(i, j, seed + 7 + n) * 1e6) + 1; this.zahl[art]++; aus.push({ id: `meer_${i}_${j}${n ? `_${n}` : ''}`, art, namen: namen(art, cap(makeName(s * 13 + seed, 2))), get name() { return inSprache(this.namen); }, x: q.x, z: q.z, tiefe: q.T, y: q.y, seed: s, dreh: wurf(i, j, seed + 9 + n) * 6.2832 });
    }
    return aus;
  }
  /** Der nächste Ort, wahlweise nur bestimmte Arten */
  nah(x, z, arten = null) { let b = null, bd = 1e9; for (const o of this.alle) { if (arten && !arten.includes(o.art)) continue; const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; b = o; } } return b ? { o: b, d: bd } : null; }
}
