// Die Zentrale: ein kleines neuronales Netz, das hier auf dem Gerät aus eigenen Erfahrungen lernt, was sich für eine offene Frage zu versuchen lohnt. Sie sieht nur, was vor der Entscheidung bekannt ist.
//
// Daneben stehen drei einfache Ratgeber, die jederzeit übernehmen können: eine Tabelle, eine feste Regel und der Würfel. Alle bekommen dieselben Angebote. Wer besser rät, zeigt nur der Vergleich.

import { zufall } from '../sprache.js';

export class Netzchen {
  constructor(ein, mitte, saat = 1) { this.ein = ein; this.mitte = mitte; const r = zufall(saat * 6151 + 11), g = () => (r() + r() + r() - 1.5) * 0.5; this.U = Float64Array.from({ length: ein * mitte }, g); this.V = Float64Array.from({ length: mitte + 1 }, () => g() * 0.4); this.mU = new Float64Array(ein * mitte).fill(1e-4); this.mV = new Float64Array(mitte + 1).fill(1e-4); this.n = 0; this.h = new Float64Array(mitte); }
  sage(x) { const { ein, mitte, U, V, h } = this; let y = V[mitte]; for (let j = 0; j < mitte; j++) { let s = 0; for (let i = 0; i < ein; i++) s += U[j * ein + i] * x[i]; h[j] = Math.tanh(s); y += V[j] * h[j]; } return y; }
  /** Ein Lernschritt: Vorhersage gegen das, was wirklich geschah. @returns Abweichung vor dem Schritt */
  lerne(x, soll, rate = 0.03) { const { ein, mitte, U, V, h, mU, mV } = this, f = this.sage(x) - soll, e = Math.max(-1.5, Math.min(1.5, f)); for (let j = 0; j < mitte; j++) { const g = e * V[j] * (1 - h[j] * h[j]); for (let i = 0; i < ein; i++) { if (!x[i]) continue; const d = g * x[i] + 1e-4 * U[j * ein + i], z = j * ein + i; mU[z] = 0.99 * mU[z] + 0.01 * d * d; U[z] -= (rate * d) / Math.sqrt(mU[z] + 1e-3); } const d = e * h[j] + 1e-4 * V[j]; mV[j] = 0.99 * mV[j] + 0.01 * d * d; V[j] -= (rate * d) / Math.sqrt(mV[j] + 1e-3); } mV[mitte] = 0.99 * mV[mitte] + 0.01 * e * e; V[mitte] -= (rate * e) / Math.sqrt(mV[mitte] + 1e-3); this.n++; return f; }
  text() { return { ein: this.ein, mitte: this.mitte, U: Array.from(this.U), V: Array.from(this.V), mU: Array.from(this.mU), mV: Array.from(this.mV), n: this.n }; }
  static aus(d) { const z = new Netzchen(d.ein, d.mitte); for (const k of ['U', 'V', 'mU', 'mV']) z[k] = Float64Array.from(d[k]); z.n = d.n; return z; }
  /** Eine Kopie mit mehr oder weniger Zellen in der Mitte. Neue Zellen beginnen fast stumm, die schwächsten gehen zuerst */
  umgebaut(mitte, saat = 1) { const z = new Netzchen(this.ein, mitte, saat), I = [...Array(this.mitte).keys()].sort((a, b) => Math.abs(this.V[b]) - Math.abs(this.V[a])).slice(0, mitte); I.forEach((a, j) => { for (let i = 0; i < this.ein; i++) { z.U[j * this.ein + i] = this.U[a * this.ein + i]; z.mU[j * this.ein + i] = this.mU[a * this.ein + i]; } z.V[j] = this.V[a]; z.mV[j] = this.mV[a]; }); for (let j = I.length; j < mitte; j++) z.V[j] *= 0.05; z.V[mitte] = this.V[this.mitte]; z.mV[mitte] = this.mV[this.mitte]; z.n = this.n; return z; }
}
/** Ein Ratgeber ordnet Angebote. art: 'netz' | 'tabelle' | 'regel' | 'würfel'. Angebot: { ein: () => Eingang (nur das Netz liest ihn), art: kurze Bezeichnung für die Tabelle, groesse } */
export class Ratgeber {
  constructor(art = 'netz', { ein = 44, mitte = 12, saat = 1 } = {}) { this.art = art; this.netz = art === 'netz' ? new Netzchen(ein, mitte, saat) : null; this.arbeit = 0; this.T = {}; this.w = zufall(saat * 733 + 5); this.gelernt = 0; }
  wert(a) { switch (this.art) { case 'netz': this.arbeit += 600; return this.netz.sage(a.ein()); case 'tabelle': { const x = this.T[a.art]; return x ? x[0] / (x[1] + 2) : 0.05; } case 'regel': return -a.groesse; default: return this.w(); } }
  /** Was kam wirklich heraus? wert zwischen 0 und 1 */
  lerne(a, wert) { this.gelernt++; if (this.netz) { this.arbeit += 2400; this.netz.lerne(a.ein(), wert); } const x = (this.T[a.art] ||= [0, 0]); x[0] += wert; x[1]++; }
  daten() { return { art: this.art, netz: this.netz?.text() || null, T: this.T, w: this.w.stand(), gelernt: this.gelernt }; }
  static aus(d) { const r = new Ratgeber(d.art); r.netz = d.netz ? Netzchen.aus(d.netz) : null; r.T = d.T; r.w.setze(d.w); r.gelernt = d.gelernt; return r; }
}
