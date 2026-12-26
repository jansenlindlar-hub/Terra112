// Eine erdachte Reise für Prüfungen: Land, das unter einem vorbeizieht, ohne Karte und ohne Browser. Es antwortet wie Journeys._hear in
// features/journeys/index.js: wie hoch die Kante gegen das Land ringsum liegt (0…1), worüber man fliegt, und auf welcher Seite es steht.
import { rng, same } from '../../app/src/features/genesis/musik/dsp.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Wie rau und wie hoch das Land je Art ist: [Grundhöhe (m), sanfte Wellen (m), einzelne Kanten (m), wie dicht sie stehen (m)] */
const ARTEN = { water: [0, 0, 0, 50], meadow: [6, 9, 3, 120], forest: [10, 8, 19, 16], house: [6, 3, 11, 22], road: [6, 3, 4, 60], peak: [70, 60, 45, 130] };
export class Reiseland {
  /** @param {number} saat @param {Array} folge [[Art, Meter]…], beginnt am Ende von vorn */
  constructor(saat = 1, folge = [['meadow', 260], ['forest', 180], ['water', 240], ['house', 300], ['road', 90], ['meadow', 200], ['peak', 420], ['forest', 160]]) { this.s = saat; this.F = folge; this.l = folge.reduce((a, x) => a + x[1], 0); this.m = null; this.h = null; }
  _art(x) { let z = ((x % this.l) + this.l) % this.l; for (const [a, l] of this.F) { if (z < l) return a; z -= l; } return this.F[0][0]; }
  _rausch(k, x) { const i = Math.floor(x), f = x - i, w = f * f * (3 - 2 * f), z = (j) => rng(same(this.s, k, j))() * 2 - 1; return z(i) * (1 - w) + z(i + 1) * w; }
  /** Höhe der Kante bei x Metern, um v Meter zur Seite versetzt */
  hoehe(x, v = 0) { const [g, w, k, d] = ARTEN[this._art(x)], K = this._rausch(`k${Math.sign(v)}`, x / d); return g + w * (0.7 * this._rausch(`w${Math.sign(v)}`, x / 90) + 0.5 * this._rausch('g', x / 260)) + (K > -0.1 ? k * (0.6 + 0.4 * K) : 0); }
  /** Was man bei x Metern findet. Wie in der App wandern Mittel und Spanne mit jedem Blick mit */
  blick(x, hoch = 30) { const c = this.hoehe(x), l = this.hoehe(x, -1), r = this.hoehe(x, 1); let y = c, seite = 0; if (l > y + 2) { y = l; seite = -0.6; } if (r > y + 2) { y = r; seite = 0.6; } const m = (this.m ??= y); this.m += (y - m) * 0.08; this.h = Math.max(4, (this.h ?? 12) * 0.96 + Math.abs(y - m) * 0.04 * 2.2); void hoch; return { rel: klemm(0.5 + (y - this.m) / (this.h * 3.2), 0, 1), kind: this._art(x), pan: seite }; }
  /** Der ganze Weg auf einmal, wie die Partitur ihn braucht (landschaft.js): je Sekunde eine Stelle */
  weg(sek, tempo = 14, ab = 0) { return Array.from({ length: Math.ceil(sek) + 1 }, (_, t) => { const q = this.blick(ab + t * tempo); return [t, q.rel, q.kind, q.pan]; }); }
}
/** Dazu, wer in welcher Phrase singt: was in ihren ersten Sekunden am häufigsten war */
export function farben(P, w) { return P.phrasen.map(([x, t]) => { const Z = {}; for (const [a, , art] of w) if (a >= t - 1 && a < t + 6) Z[art] = (Z[art] || 0) + 1; const K = Object.keys(Z).sort((a, b) => Z[b] - Z[a]); return [x, K[0]]; }).filter((x) => x[1]); }
