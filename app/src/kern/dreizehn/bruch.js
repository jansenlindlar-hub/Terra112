// Genaue Brüche und ein Kalender ohne Ende. Zeitreisen dürfen weit führen: Mit gewöhnlichen Kommazahlen wäre nach tausend Jahren aus einem Viertel Takt etwas anderes geworden.
const ggt = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a || 1n; };
export class Bruch {
  constructor(z, n = 1n) { z = BigInt(z); n = BigInt(n); if (n === 0n) throw new Error('Durch null geteilt'); if (n < 0n) { z = -z; n = -n; } const g = ggt(z, n); this.z = z / g; this.n = n / g; }
  /** Aus „1000,25“, „1000.25“, „1/3“ oder einer ganzen Zahl */
  static aus(x) { if (x instanceof Bruch) return x; if (typeof x === 'bigint') return new Bruch(x); const s = String(x).trim().replace(/\s/g, '').replace(',', '.'); const b = /^(-?\d+)\/(\d+)$/.exec(s); if (b) return new Bruch(b[1], b[2]); const m = /^(-?)(\d*)(?:\.(\d+))?$/.exec(s); if (!m || (!m[2] && !m[3])) throw new Error(`Keine Zahl: ${x}`); const k = m[3] || '', v = BigInt((m[2] || '0') + k); return new Bruch(m[1] ? -v : v, 10n ** BigInt(k.length)); }
  plus(b) { b = Bruch.aus(b); return new Bruch(this.z * b.n + b.z * this.n, this.n * b.n); }
  minus(b) { b = Bruch.aus(b); return new Bruch(this.z * b.n - b.z * this.n, this.n * b.n); }
  mal(b) { b = Bruch.aus(b); return new Bruch(this.z * b.z, this.n * b.n); }
  durch(b) { b = Bruch.aus(b); return new Bruch(this.z * b.n, this.n * b.z); }
  /** Abschneiden nach unten, wie es eine Anzeige tut */
  get ab() { const q = this.z / this.n; return this.z < 0n && q * this.n !== this.z ? q - 1n : q; }
  /** Auf die nächste ganze Zahl, genau die Hälfte nach oben */
  get nah() { return new Bruch(2n * this.z + this.n, 2n * this.n).ab; }
  get auf() { return -new Bruch(-this.z, this.n).ab; }
  get null() { return this.z === 0n; }
  get zahl() { const g = this.z / this.n; return Number(g) + Number(this.z - g * this.n) / Number(this.n); }
  betrag() { return this.z < 0n ? new Bruch(-this.z, this.n) : this; }
  gleich(b) { b = Bruch.aus(b); return this.z === b.z && this.n === b.n; }
  kleiner(b) { b = Bruch.aus(b); return this.z * b.n < b.z * this.n; }
  toString() { return this.n === 1n ? String(this.z) : `${this.z}/${this.n}`; }
  toJSON() { return this.toString(); }
}
/** Tage seit dem 1. Januar 1970 im gregorianischen Kalender, für jedes Jahr, auch sehr ferne */
export function tagNr(jahr, monat, tag) { let j = BigInt(jahr) - (monat <= 2 ? 1n : 0n); const e = (j >= 0n ? j : j - 399n) / 400n, je = j - e * 400n, t = BigInt(Math.floor((153 * (monat + (monat > 2 ? -3 : 9)) + 2) / 5) + tag - 1), te = je * 365n + je / 4n - je / 100n + t; return e * 146097n + te - 719468n; }
export function datum(nr) { let z = BigInt(nr) + 719468n; const e = (z >= 0n ? z : z - 146096n) / 146097n, te = z - e * 146097n, je = (te - te / 1460n + te / 36524n - te / 146096n) / 365n, t = te - (365n * je + je / 4n - je / 100n), m = (5n * t + 2n) / 153n, tag = Number(t - (153n * m + 2n) / 5n) + 1, monat = Number(m < 10n ? m + 3n : m - 9n); return { jahr: je + e * 400n + (monat <= 2 ? 1n : 0n), monat, tag }; }
const LANG = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], schalt = (j) => (j % 4n === 0n && j % 100n !== 0n) || j % 400n === 0n;
/** „30.12.2126“, „2126-12-30“ oder nur ein Jahr. null, wenn es kein gültiges Datum ist */
export function liesDatum(s, heute = null) { s = String(s).trim().replace(/\s+/g, ''); let m = /^(\d{1,2})\.(\d{1,2})\.(\d{1,18})$/.exec(s), j, mo, t; if (m) [t, mo, j] = [+m[1], +m[2], BigInt(m[3])]; else if ((m = /^(\d{1,18})-(\d{1,2})-(\d{1,2})$/.exec(s))) [j, mo, t] = [BigInt(m[1]), +m[2], +m[3]]; else if ((m = /^(?:jahr)?(\d{1,18})$/i.exec(s.replace(/\.(?=\d{3})/g, ''))) && heute) [j, mo, t] = [BigInt(m[1]), heute.monat, heute.tag]; else return null; if (mo < 1 || mo > 12 || t < 1 || t > LANG[mo - 1]) return null; if (mo === 2 && t === 29 && !schalt(j)) { if (m[0].includes('.') || m[0].includes('-')) return null; t = 28; } return { jahr: j, monat: mo, tag: t, nr: tagNr(j, mo, t) }; }
const MONAT = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], punkte = (j) => { const s = String(j); return s.length > 4 ? s.replace(/\B(?=(\d{3})+$)/g, '.') : s; };
export const schreibDatum = (nr) => { const d = datum(nr); return `${d.tag}. ${MONAT[d.monat - 1]} ${punkte(d.jahr)}`; };
export const kurzDatum = (nr) => { const d = datum(nr); return `${String(d.tag).padStart(2, '0')}.${String(d.monat).padStart(2, '0')}.${d.jahr}`; };
export const heuteNr = (d = new Date()) => tagNr(d.getFullYear(), d.getMonth() + 1, d.getDate());
export { punkte };
