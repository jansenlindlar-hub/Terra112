// Der Fluss: Wie viel Rechenarbeit fließt in welchem Lebensabschnitt in welchen Zweig?
//
// Eine Karte mit neun Feldern: drei Abschnitte des Lebens mal drei Zweige. In jedem Feld steht, wie stark es fließt (als Zweierpotenz; null überall heißt: allen gleich viel, jederzeit gleich viel). Was ein Zweig nicht braucht,
// bleibt auf seinem eigenen Unterkonto, bis es für eine Portion reicht. Dazu kann die sichtbare Lage den Fluss umlenken: Wurde die beste Erklärung gerade widerlegt? Ging der Zweig zuletzt leer aus? Kommt die beste
// Erklärung von ihm? Ohne diese neun Lagewerte ist es eine feste Verteilung, mit ihnen eine Mischform: bewährte Grundverteilung, bei Bedarf umgelenkt.
//
// Die Gesamtsumme bleibt immer dieselbe. Verteilt wird, was nach Denken und Buchführen übrig ist, gerechnet vom Rest des Kontos bis zum Lebensende; so ist am Ende alles ausgegeben und nie mehr als da war.
// Von mir: die neun Felder, die drei Lagen, die Portionen. Von GENESIS: die Zahlen darin (tools/kern5/karte5.mjs).
import { PREIS } from '../drei/welt.js';
import { Lebensplan, NZ } from './lebensplan.js';
export const ABSCHNITTE = Object.freeze([0, 0.25, 0.5, 1]), LAGEN = Object.freeze(['gerade widerlegt', 'oft leer', 'die beste Erklärung kommt von hier']), NF = 9, NL = NZ * LAGEN.length;
const phase = (t) => (t < ABSCHNITTE[1] ? 0 : t < ABSCHNITTE[2] ? 1 : 2), zwei = (x) => 2 ** x;
export class Fluss extends Lebensplan {
  /** karte: neun Zahlen (Abschnitt × Zweig) · lage: neun Zahlen (Zweig × Lage) oder null */
  constructor({ karte = null, lage = null, ...o }) { super({ art: 'W', ...o }); this.karte = karte || Array(NF).fill(0); this.lage = lage; this.konten = [0, 0, 0]; this.t0 = 0; this.menge = [0, 1, 2].map((p) => (ABSCHNITTE[p + 1] - ABSCHNITTE[p]) * [0, 1, 2].reduce((s, z) => s + zwei(this.karte[p * NZ + z]), 0)); this.geflossen = Array(NF).fill(0); }
  _fliesse(l) {
    const k = l.kasse, w = k.welt, t = Math.min(1, (w.echt * PREIS) / w.topf); if (t <= this.t0) return; const p = phase(this.t0), len = ABSCHNITTE[p + 1] - ABSCHNITTE[p]; let I = this.menge[p] * ((ABSCHNITTE[p + 1] - this.t0) / len); for (let q = p + 1; q < 3; q++) I += this.menge[q];
    const rest = Math.max(0, k.frei() - this.konten[0] - this.konten[1] - this.konten[2]), F = rest * Math.min(1, (this.menge[p] * (t - this.t0)) / len / Math.max(1e-9, I)); this.t0 = t; let s = 0; const a = [0, 0, 0]; for (let z = 0; z < NZ; z++) { if (!this.geht(l, z)) continue; let e = this.karte[p * NZ + z]; if (this.lage) { const Y = this.Z[z], g = z * LAGEN.length; e += (this.widerlegt ? this.lage[g] : 0) + (Math.min(4, Y.leer) / 2) * this.lage[g + 1] + (this.quelle(l) === z ? this.lage[g + 2] : 0); } s += a[z] = zwei(Math.max(-12, Math.min(12, e))); }
    l.uhr.n += 12; if (s) for (let z = 0; z < NZ; z++) { const x = (F * a[z]) / s; this.konten[z] += x; this.geflossen[p * NZ + z] += x; }
  }
  waehle(l, frei) { this._fliesse(l); let b = null, m = 0; for (let z = 0; z < NZ; z++) { if (!this.geht(l, z)) { /* Ein Zweig, der nichts mehr tun kann, gibt sein Guthaben zurück */ this.konten[z] = 0; continue; } const d = this.konten[z] / this.kosten(z, 1); if (d >= 1 && d > m) { m = d; b = z; } } return b === null || frei < this.kosten(b, 1) ? null : [b, 1]; }
  tue(l, z, i, frei) { const a = this.Z[z].aus, g = super.tue(l, z, i, frei); this.konten[z] -= this.Z[z].aus - a; return g; }
}
/** Volles Guthaben von Anfang an: Wann etwas fließt, entscheidet allein die Karte. Die Obergrenze des Lebens bleibt dieselbe */
export const FLUSSKASSE = Object.freeze({ spaet: 1e-9, vorsorge: true });
export const karteText = (K) => [0, 1, 2].map((p) => { const a = [0, 1, 2].map((z) => zwei(K[p * NZ + z])); return a; }).map((a, p, A) => { const s = A.flat().reduce((x, y, i) => x + y * (ABSCHNITTE[Math.floor(i / 3) + 1] - ABSCHNITTE[Math.floor(i / 3)]), 0); return a.map((x) => Math.round((1000 * x * (ABSCHNITTE[p + 1] - ABSCHNITTE[p])) / s) / 10); });
