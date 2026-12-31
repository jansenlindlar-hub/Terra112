// Das Sparkonto für Rechenzeit. Was ein Bild weniger braucht, als es dauern darf, wird eingezahlt; ausgegeben wird es dort, wo es gerade am meisten bringt:
// Bewuchs, der früher dasteht · Stimmen, die hinter einer Mauer gedämpft klingen · Bewohner, die nicht gegen Wände laufen · GENESIS, die schneller lernt.
// Drei Regeln aus GENESIS IX: Jede Ersparnis wird genau einmal gebucht. Ohne Guthaben gibt niemand etwas aus. Und wer zuletzt nichts gebracht hat, bekommt seltener etwas, aber nie gar nichts.
const jetzt = () => performance.now();
export class Zeitkonto {
  /** hoechst: mehr als so viele Millisekunden lassen sich nicht ansparen, denn ein altes Bild nutzt keinem neuen · jeBild: höchste Ausgabe in einem Bild */
  constructor({ hoechst = 9, jeBild = 2.4, takt = 1000 / 60, vorsicht = 0.55 } = {}) { Object.assign(this, { hoechst, jeBild, takt, vorsicht }); this.stand = 0; this.heute = 0; this.A = []; this.W = {}; this.ein = 0; this.aus = 0; this.bilder = 0; this.strafen = 0; }
  /** Einmal je Bild. abstand: Zeit seit dem letzten Bild · gerechnet: davon hat TERRA selbst gerechnet */
  bild(abstand, gerechnet) {
    this.bilder++; this.heute = 0; if (!(abstand > 0 && abstand < 250)) return; this.A.push(abstand); if (this.A.length > 90) this.A.shift(); if (this.bilder % 30 === 1 || this.A.length < 12) { const S = [...this.A].sort((a, b) => a - b); this.takt = Math.max(7.5, Math.min(34, S[S.length >> 1])); }
    /* Ein verspätetes Bild heißt: Es war nichts übrig, auch wenn die eigene Rechnung kurz war (die Grafikeinheit sieht man von hier aus nicht) */
    if (abstand > this.takt * 1.3 + 1) { this.stand *= 0.4; this.strafen++; return; } const frei = Math.max(0, this.takt * 0.8 - gerechnet) * this.vorsicht, vor = this.stand; this.stand = Math.min(this.hoechst, this.stand + Math.min(3, frei)); this.ein += this.stand - vor;
  }
  _w(name) { return (this.W[name] ||= { preis: 0.3, nutzen: 1, n: 0, ms: 0, bezahlt: 0, abgelehnt: 0, bringt: 0 }); }
  /** Ertrag je Millisekunde: laufend geschätzt, mit einer Untergrenze, damit auch Stille eine Chance behalten */
  ertrag(name) { const w = this._w(name); return Math.max(0.06, w.nutzen) / Math.max(0.05, w.preis); }
  /** Darf ich jetzt? Bei knappem Guthaben kommen zuerst die mit dem höheren Ertrag; geschätzt wird aus den letzten Malen */
  darf(name, preis = null) { const w = this._w(name), p = preis ?? w.preis, beste = Math.max(...Object.keys(this.W).map((k) => this.ertrag(k))), schwelle = p + this.hoechst * 0.5 * (1 - Math.min(1, this.ertrag(name) / beste)); if (this.stand < schwelle || this.heute + p > this.jeBild) { w.abgelehnt++; w.preis *= 0.9985; /* Wer einmal teuer war, bekommt nach einer Weile einen neuen Versuch */ return false; } return true; }
  /** Abrechnen: was es wirklich gekostet hat und was es gebracht hat (0: nichts, 1: sehr viel) */
  bucht(name, ms, nutzen) { const w = this._w(name); w.n++; w.ms += ms; w.preis += (ms - w.preis) * 0.15; w.nutzen += (Math.max(0, Math.min(1, nutzen)) - w.nutzen) * 0.08; w.bringt += nutzen; w.bezahlt += Math.min(ms, this.stand); this.stand = Math.max(0, this.stand - ms); this.heute += ms; this.aus += ms; }
  /** Alles in einem: wenn erlaubt, tun und abrechnen. f gibt [Ergebnis, Nutzen] zurück */
  tu(name, f, preis = null) { if (!this.darf(name, preis)) return undefined; const t = jetzt(), [e, n] = f(); this.bucht(name, jetzt() - t, n); return e; }
  /** Wie voll ist das Konto? 0 bis 1. Für Dinge, die nebenher laufen (Lernfaden), statt in Bildern zu rechnen */
  get voll() { return this.stand / this.hoechst; }
  uebersicht() { return { stand: +this.stand.toFixed(2), takt: +this.takt.toFixed(1), bilder: this.bilder, verspaetet: this.strafen, eingezahlt: Math.round(this.ein), ausgegeben: Math.round(this.aus), posten: Object.fromEntries(Object.entries(this.W).map(([k, w]) => [k, { mal: w.n, ms: +w.ms.toFixed(1), preis: +w.preis.toFixed(3), nutzen: +w.nutzen.toFixed(2), abgelehnt: w.abgelehnt }])) }; }
}
/** Das eine Konto der App. Prüfungen legen sich ein eigenes an */
export const zeit = new Zeitkonto();
