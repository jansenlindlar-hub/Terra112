// Das Konto: Was darf eine Untersuchung noch ausgeben, was ist gutgeschrieben, was ist schon zugesagt?
//
// Eine Obergrenze ist kein Verbrauchsziel. Was in einem Abschnitt übrig bleibt, steht im nächsten zur Verfügung; ausgegeben werden kann nur, was schon gutgeschrieben ist. Wächter ist die Uhr selbst: Sie zählt jeden
// Rechenschritt und bricht eine Portion ab, sobald die Grenze erreicht ist. Weder ein Zweig noch die Regel, die verteilt, kommt an sie heran.

export class Erschoepft extends Error { constructor() { super('Das Konto ist erschöpft'); this.name = 'Erschoepft'; } }
/** Zählt Rechenschritte wie das schlichte { n } aus IV, dazu eine Grenze, die nicht überschritten wird */
export class Uhr { constructor(n = 0) { this.z = n; this.grenze = Infinity; } get n() { return this.z; } set n(v) { if (v > this.grenze) { this.z = this.grenze; throw new Erschoepft(); } this.z = v; } }
export class Konto {
  /** summe: höchstens so viel im ganzen Versuch · spitze: höchstens so viel in einem Fall · ruecklage: bleibt für Auswertung und Abschluss */
  constructor({ summe = Infinity, spitze = Infinity, ruecklage = 0 } = {}) { this.summe = summe; this.spitze = spitze; this.ruecklage = ruecklage; this.gut = 0; this.aus = 0; this.zugesagt = 0; this.zuge = []; }
  /** Schreibt gut, höchstens bis zur vereinbarten Summe */
  gutschrift(x) { const y = Math.max(0, Math.min(x, this.summe - this.gut)); this.gut += y; return y; }
  get frei() { return Math.max(0, this.gut - this.aus - this.zugesagt - this.ruecklage); }
  darf(x) { return x <= this.frei + 1e-9; }
  /** Zahlt x, wenn es gedeckt ist. @returns {boolean} */
  zahle(x) { if (!this.darf(x)) return false; this.aus += x; return true; }
  /** Was wirklich verbraucht wurde. Darf die Deckung nie überschreiten; dafür sorgt die Grenze der Uhr */
  buche(x) { this.aus += x; }
  sage_zu(x) { if (!this.darf(x)) return false; this.zugesagt += x; return true; }
  loese(x) { this.zugesagt = Math.max(0, this.zugesagt - x); }
  stand() { return [this.summe === Infinity ? null : this.summe, this.spitze === Infinity ? null : this.spitze, this.ruecklage, this.gut, this.aus, this.zugesagt]; }
  static aus(a) { const k = new Konto({ summe: a[0] ?? Infinity, spitze: a[1] ?? Infinity, ruecklage: a[2] }); [k.gut, k.aus, k.zugesagt] = a.slice(3); return k; }
}
