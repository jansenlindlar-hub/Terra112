// Der Lebensplan: Wofür gibt eine Bewohnerin ihre Rechenarbeit aus, wann und wie viel?
//
// Drei Zweige können etwas zu einer besseren Erklärung beitragen, und keiner weiß, was die anderen gerade können:
//   A  alte Begriffe   die Suche aus GENESIS III+ nach ein bis drei angeborenen Unterscheidungen, die alles Erlebte trennen
//   T  Tafeln          die Werkstatt: eine Zustandstafel aus dem Erlebten bauen
//   B  Bibliothek      weitere Bausteine der Wissensbibliothek antreten lassen
// Jeder hat eine kleine, eine mittlere und eine große Portion. Nach jedem Schritt draußen darf gerechnet werden, muss aber nicht: Was heute übrig bleibt, steht morgen auf dem Konto.
//
//   G  gleichmäßig   jeder Zweig bekommt gleich viel, sobald sein Anteil für die mittlere Portion reicht
//   W  fest          wie G, aber mit gelernten, auch sehr ungleichen Gewichten
//   N  nächster      der Zweig, dessen letzte Portion am meisten Bit je Rechenschritt gespart hat
//   F  frei          gelernte Regel: Für jeden Zweig eine Neigung aus dem, was sie gerade sieht; ist keine über null, wird gespart
//   Z  zufällig      Portionen wie bei F, Zeitpunkt und Zweig gewürfelt
// Alle haben dieselben Handlungen, dasselbe Konto und sehen dieselben Rückmeldungen. Von mir: Zweige, Portionen, Merkmale, Form der Regel. Von GENESIS: die Zahlen in W und F.
import { zufall } from '../sprache.js';

export const ZWEIGE5 = Object.freeze(['alte Begriffe', 'Tafeln', 'Bibliothek']), NZ = 3;
/** Portionen: A Grenze in Rechenschritten · T Nummer der Methode · B Zahl der Behauptungen */
export const PORTIONEN = Object.freeze([[3e5, 1e6, 3e6], [0, 1, 2], [3000, 12000, 50000]]);
/** Übliche Kosten in Millionen, für die Frage, ob sich eine Portion noch bezahlen lässt; Ausgang ist eine Messung an offenen Leben, danach zählt die eigene Erfahrung */
const UEBLICH = [[0.3, 0.8, 1.6], [0.06, 0.3, 0.9], [0.15, 0.7, 3]];
export const SICHT5 = Object.freeze(['eins', 'gerade widerlegt', 'Anteil des Lebens', 'Guthaben', 'letzter Gewinn', 'seit wann nicht mehr dran', 'Bit je Augenblick', 'die beste Erklärung kommt von hier', 'oft leer', 'wie lange unwiderlegt']);
export const D5 = SICHT5.length;
export class Lebensplan {
  /** w: für F je Zweig D5 Neigungen, dazu zwei Schwellen für die Größe · g: Gewichte für W */
  constructor({ art = 'F', w = null, g = null, saat = 1, mischung = null, methoden, runden = 4 } = {}) { this.art = art; this.w = w; this.g = g || [1, 1, 1]; this.r = zufall(saat * 5077 + 9); this.mischung = mischung; this.methoden = methoden; this.runden = runden; this.Z = Array.from({ length: NZ }, () => ({ mal: 0, letzter: 0, je: 0, T: -20, leer: 0, aus: 0, k: [0, 0, 0], n: [0, 0, 0] })); this.x = new Float64Array(D5); this.seit = 0; this.buch = []; }
  kosten(z, i) { const Y = this.Z[z]; return Y.n[i] ? Y.k[i] / Y.n[i] : UEBLICH[z][i] * 1e6; }
  geht(l, z) { return z === 2 ? !!l.bib && l.bib.offen > 0 : z === 1 ? l.T >= l.L.tafel : true; }
  _sicht(l, z, frei) { const x = this.x, Y = this.Z[z], e = l.E[0], B = l.kasse; x[0] = 1; x[1] = this.widerlegt ? 1 : 0; x[2] = l.T / 220; x[3] = B && B.budget < Infinity ? Math.min(3, (frei / B.budget) * 8) : 1; x[4] = Math.min(3, Y.letzter / 8); x[5] = Math.min(3, (l.T - Y.T) / 20); x[6] = e.fehler ? 1.5 : e.rang / (l.T + 8); x[7] = this.quelle(l) === z ? 1 : 0; x[8] = Math.min(4, Y.leer) / 2; x[9] = Math.min(3, (l.T - Math.max(0, l.ueberraschung)) / 30); l.uhr.n += D5; return x; }
  /** Von welchem Zweig stammt die jetzt beste Erklärung? */
  quelle(l) { const e = l.E[0]; if (!e.m.length || e.fehler) return -1; const w = l.werke.find((y) => e.m.includes(y.i)); return !w ? 0 : w.bib ? 2 : 1; }
  /** @returns {[Zweig, Größe] | null} */
  waehle(l, frei) {
    switch (this.art) {
      case 'F': { let b = null, m = 0; for (let z = 0; z < NZ; z++) { if (!this.geht(l, z)) continue; const x = this._sicht(l, z, frei); let s = 0; for (let i = 0; i < D5; i++) s += this.w[z * D5 + i] * x[i]; if (s > m) { m = s; b = z; } } if (b === null) return null; let i = m > this.w[NZ * D5 + 1] ? 2 : m > this.w[NZ * D5] ? 1 : 0; while (i > 0 && this.kosten(b, i) > frei) i--; return this.kosten(b, i) <= frei * 1.5 ? [b, i] : null; }
      case 'G': case 'W': { const s = this.g[0] + this.g[1] + this.g[2]; let b = null, m = 0; for (let z = 0; z < NZ; z++) { if (this.g[z] <= 0 || !this.geht(l, z)) continue; const soll = l.kasse && l.kasse.budget < Infinity ? (l.kasse.fuerZweige() * this.g[z]) / s : 1e18, d = (soll - this.Z[z].aus) / this.kosten(z, 1); if (d >= 1 && d > m) { m = d; b = z; } } l.uhr.n += 9; return b === null || frei < this.kosten(b, 1) ? null : [b, 1]; }
      case 'N': { let b = null, m = -1; for (let z = 0; z < NZ; z++) { if (!this.geht(l, z)) continue; const Y = this.Z[z], v = Y.mal ? Y.je : 1e9 - z; if (v > m) { m = v; b = z; } } l.uhr.n += 9; if (b === null) return null; if (m <= 0) { let g = Infinity; for (let z = 0; z < NZ; z++) if (this.geht(l, z) && this.Z[z].aus < g) { g = this.Z[z].aus; b = z; } } return frei >= this.kosten(b, 1) ? [b, 1] : null; }
      case 'Z': { const Q = this.mischung; if (this.r() > Q.dichte) return null; const a = Q.a[Math.floor(this.r() * Q.a.length)], z = Math.floor(a / 3); return this.geht(l, z) && this.kosten(z, a % 3) <= frei ? [z, a % 3] : null; }
      default: throw new Error(this.art);
    }
  }
  /** Nach jedem Schritt draußen. top: Hat er die beste Erklärung überrascht? */
  nach(l, top) {
    this.widerlegt = top || l.E[0].fehler > 0; if (this.widerlegt) l._nurGueltige(); if (l.T < 5) return; for (let n = 0; n < this.runden; n++) { const frei = l.kasse ? l.kasse.jetzt() : Infinity; if (frei <= 0) break; const w = this.waehle(l, frei); if (!w) break; this.tue(l, w[0], w[1], frei); if (this.art !== 'F' && this.art !== 'N') continue; this.widerlegt = l.E[0].fehler > 0; }
  }
  tue(l, z, i, frei = Infinity) { const Y = this.Z[z], n0 = l.uhr.n, r0 = l.E[0].fehler ? l._notfalls() : l.E[0].rang; if (z === 0) l._alteBegriffe(Math.min(PORTIONEN[0][i], frei)); else if (z === 1) l._werke(this.methoden[i], frei); else l._mehrBreite(PORTIONEN[2][i], frei); const k = l.uhr.n - n0, r1 = l.E[0].fehler ? l._notfalls() : l.E[0].rang, g = Math.max(0, r0 - r1); Y.mal++; Y.letzter = g; Y.je = g / k; Y.T = l.T; Y.leer = g > 0.01 ? 0 : Y.leer + 1; Y.aus += k; Y.k[i] += k; Y.n[i]++; this.buch.push([l.T, z, i, Math.round(k / 1000), Math.round(g * 10) / 10]); return g; }
}
