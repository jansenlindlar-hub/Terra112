// Ein Konto für alles, was gerechnet wird. Jeder Schritt wird bezahlt, bevor er geschieht; reicht der Rest nicht, geschieht er nicht.
// Einheit E: ein Zustandsübergang, ein Nachschlagen oder ein Vergleich. Eine Frage an die Umgebung kostet FRAGE und dazu ein E je Zeichen, weil das Gerät so lange laufen muss.
export const FRAGE = 40;
export class Leer extends Error { constructor(c, rest) { super(`Vorrat aufgebraucht: Der nächste Schritt kostet ${c}, übrig sind ${rest}`); this.leer = true; } }
export class Konto {
  constructor(grenze = Infinity) { this.grenze = grenze; this.n = 0; this.teile = {}; }
  get rest() { return this.grenze - this.n; }
  kann(c) { return this.n + c <= this.grenze; }
  zahle(c, wofuer = 'rechnen') { if (!(this.n + c <= this.grenze)) throw new Leer(c, this.rest); this.n += c; this.teile[wofuer] = (this.teile[wofuer] || 0) + c; }
  /** Ein Unterkonto mit eigener Grenze, das aus diesem Konto bezahlt wird */
  teil(grenze) { const K = this, T = new Konto(Math.min(grenze, this.rest)); T.zahle = function (c, w) { if (!(this.n + c <= this.grenze)) throw new Leer(c, this.rest); K.zahle(c, w); this.n += c; }; return T; }
}
/**
 * Der Zugang des Lerners zur Welt: Beispiele, eigene Fragen und ein Zwischenspeicher für schon gehörte Antworten. Was die Welt im Innern tut, bleibt ihm verborgen.
 * welt: { k, beispiele: [{ w, y }], frage(w) → y, spur: bool } · Folgen sind Zeichenketten, ein Zeichen je Messwert ('0', '1', …)
 */
export class Zugang {
  constructor(welt, konto, { preis = FRAGE, merken = true } = {}) { Object.assign(this, { welt, konto, preis, merken }); this.k = welt.k; this.B = welt.beispiele; this.M = new Map(); this.fragen = 0; this.zeichen = 0; this.gehoert = 0; this.log = []; for (const b of this.B) this.M.set(b.w, b.y); }
  /** Antwort auf eine Folge: aus dem Speicher (1 E) oder als bezahlte Frage */
  f(w, warum = 'fragen') { if (this.merken) { this.konto.zahle(1, 'nachschlagen'); const y = this.M.get(w); if (y !== undefined) { this.gehoert++; return y; } } return this.neu(w, warum); }
  /** Immer neu fragen, auch wenn die Antwort schon bekannt scheint (für Welten, die nicht jedes Mal gleich antworten) */
  neu(w, warum = 'fragen') { this.konto.zahle(this.preis + w.length, warum); this.fragen++; this.zeichen += w.length; const y = this.welt.frage(w); if (Array.isArray(y)) { for (let i = 0; i < w.length; i++) this.M.set(w.slice(0, i + 1), y[i]); this.log.push(w); return y[w.length - 1]; } this.M.set(w, y); this.log.push(w); return y; }
  kennt(w) { return this.M.has(w); }
}
export const ZEICHEN = '0123456789abcdefghijklmnopqrstuvwxyz';
export const alsText = (w) => w.map((x) => ZEICHEN[x]).join(''), alsZahl = (c) => ZEICHEN.indexOf(c);
