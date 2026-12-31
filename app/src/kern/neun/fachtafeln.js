// Jedes Fachgebiet behält seinen eigenen kleinen Vorrat. So verdrängt Neues das Alte nicht, und keines muss vergessen werden (Idee der Fachtafeln aus dem Auftrag, hier für Bausteine).
// Welche Tafel zu einer Aufgabe passt, sagt niemand. GENESIS beginnt mit der, die zuletzt geholfen hat, und gibt den anderen den Rest. Gelingt keine, bleibt der gemeinsame Vorrat.
import { Eigenvorrat } from './eigenvorrat.js';
import { Vorfuehrung, deckel } from './vorfuehrung.js';
export class Fachtafeln {
  /** T: { name: Zahlen eines Eigenvorrats } · zuletzt: Reihenfolge nach letztem Erfolg */
  constructor(T = {}, zuletzt = []) { this.T = Object.fromEntries(Object.entries(T).map(([n, d]) => [n, d instanceof Eigenvorrat ? d : new Eigenvorrat(d)])); this.zuletzt = zuletzt; this.P = new Map(); this.geholfen = {}; }
  pool(n, k, h) { const q = `${n}|${k}|${h}`; if (!this.P.has(q)) this.P.set(q, this.T[n].besetze(k, h)); return this.P.get(q); }
  get bytes() { return Object.values(this.T).reduce((a, e) => a + e.bytes, 0); }
  reihe() { const N = Object.keys(this.T); return [...this.zuletzt.filter((n) => this.T[n]), ...N.filter((n) => !this.zuletzt.includes(n))]; }
  /** B: Beispiele · konto · frage, fragen wie bei Vorfuehrung. Die erste Tafel bekommt die Hälfte des Vorrats, jede weitere die Hälfte des Rests */
  lerne(B, k, konto, { frage = null, fragen = 0, preis = 40 } = {}) { const R = this.reihe(); let offen = fragen, bestes = null; for (const [i, n] of R.entries()) { const teil = i === R.length - 1 ? konto.rest : Math.floor(konto.rest / 2), K = konto.teil(teil), V = new Vorfuehrung(B, k, K, { pool: this.pool(n, k, deckel(teil)), frage: offen ? frage : null, fragen: offen, preis }), l = V.lerne(); offen -= V.gestellt; if (l) { bestes = { l, V, tafel: n }; break; } } if (bestes) { this.geholfen[bestes.tafel] = (this.geholfen[bestes.tafel] || 0) + 1; this.zuletzt = [bestes.tafel, ...this.zuletzt.filter((n) => n !== bestes.tafel)]; } return bestes; }
}
