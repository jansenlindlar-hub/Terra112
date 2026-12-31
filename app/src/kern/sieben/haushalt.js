// Der Haushalt: GENESIS verteilt Rechenzeit auf Fachleute. Fachleute sind alle Wege, die helfen könnten: tiefer selbst suchen, ein Sprachmodell fragen, es mit der eigenen Fachbibliothek fragen, ein kleineres Modell fragen.
// Niemand sagt ihr, wen sie braucht. Sie merkt sich, wer in welcher Lage wie oft geholfen hat und was es gekostet hat, weckt zuerst den mit der besten Aussicht je Sekunde und hört auf, wenn der nächste seinen Preis nicht mehr wert ist.
import { wuerfel } from '../sechs/lex/loeser.js';
export class Haushalt {
  /** minder: Anteil der Weckrufe, der an die geht, die sonst nie drankämen */
  constructor(z = {}, { saat = 1, minder = 0.08, vor = [1, 2] } = {}) { this.z = z; this.r = wuerfel(saat * 7919 + 11); this.minder = minder; this.vor = vor; this.weckrufe = 0; }
  _s(name, lage) { const a = (this.z[name] ||= {}); return (a[lage] ||= [0, 0, 0]); }
  melde(name, lage, gelungen, sekunden) { for (const l of [lage, '*']) { const s = this._s(name, l); s[0]++; if (gelungen) s[1]++; s[2] = Math.round(100 * (s[2] + sekunden)) / 100; } }
  /** Erwarteter Erfolg in dieser Lage: eigene Erfahrung, gestützt auf die Erfahrung in allen Lagen */
  aussicht(name, lage) { const g = this.z[name]?.['*'] || [0, 0, 0], e = this.z[name]?.[lage] || [0, 0, 0], p = (g[1] + this.vor[0]) / (g[0] + this.vor[0] + this.vor[1]); return (e[1] + 3 * p) / (e[0] + 3); }
  kosten(name, sonst = 5) { const g = this.z[name]?.['*']; return g && g[0] ? Math.max(0.05, g[2] / g[0]) : sonst; }
  _beta(a, b) { const g = (k) => { let s = 0; for (let i = 0; i < Math.floor(k); i++) s -= Math.log(1 - this.r()); return s + (k % 1) * -Math.log(1 - this.r()) || 1e-9; }, x = g(a), y = g(b); return x / (x + y); }
  /** In welcher Reihenfolge wecken? Gezogen aus dem, was sie über jeden weiß; Unerprobte bekommen dadurch von selbst eine Chance */
  reihe(lage, namen, preis = {}) { this.weckrufe++; const L = namen.map((n) => { const g = this.z[n]?.['*'] || [0, 0, 0], p = this.aussicht(n, lage), m = Math.min(12, g[0] + 3), x = this._beta(Math.max(0.3, p * m), Math.max(0.3, (1 - p) * m)); return { n, wert: x / this.kosten(n, preis[n] ?? 5), p }; }).sort((a, b) => b.wert - a.wert); if (L.length > 1 && this.r() < this.minder) { const i = 1 + Math.floor(this.r() * (L.length - 1)); L.unshift(...L.splice(i, 1)); L[0].minderheit = 1; } return L; }
  /** Lohnt sich der Nächste noch? lambda: was eine Sekunde anderswo bringt */
  lohnt(name, lage, lambda) { return this.aussicht(name, lage) / this.kosten(name) > lambda; }
  uebersicht() { return Object.entries(this.z).map(([n, l]) => ({ name: n, geweckt: l['*']?.[0] || 0, geholfen: l['*']?.[1] || 0, sekunden: Math.round(l['*']?.[2] || 0), lagen: Object.fromEntries(Object.entries(l).filter(([k]) => k !== '*')) })); }
}
