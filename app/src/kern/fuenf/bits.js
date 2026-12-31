// Bits: wirklich gepackt, eindeutig lesbar, Bit für Bit gezählt.
//
// Schreiber und Leser für einzelne Bits, dazu einige Arten, eine Zahl zu schreiben. Welche davon GENESIS für ihre Begriffe nimmt, wählt sie selbst nach gemessener Länge (./botschaft.js). Alle Längen sind Bits in einem Uint8Array,
// die unbenutzten am Ende zählen mit, sobald etwas wirklich verschickt wird.
export class Kaputt extends Error { constructor(was) { super(was); this.name = 'Kaputt'; } }
export class Schreiber {
  constructor() { this.B = new Uint8Array(64); this.n = 0; }
  bit(b) { if (this.n >> 3 >= this.B.length) { const C = new Uint8Array(this.B.length * 2); C.set(this.B); this.B = C; } if (b) this.B[this.n >> 3] |= 128 >> (this.n & 7); this.n++; return this; }
  /** Feste Breite */
  zahl(x, breite) { if (!(x >= 0 && x < 2 ** breite)) throw new RangeError(`${x} passt nicht in ${breite} Bit`); for (let i = breite - 1; i >= 0; i--) this.bit(Math.floor(x / 2 ** i) % 2); return this; }
  /** Kleine Zahlen kurz: x ≥ 0 nach Elias (1975), 1, 3, 3, 5, 5, 5, 5, … Bit */
  gamma(x) { const y = x + 1, n = Math.floor(Math.log2(y)); for (let i = 0; i < n; i++) this.bit(0); return this.zahl(y, n + 1); }
  /** Zahl unter m so knapp, wie es ohne Bruchteile geht */
  unter(x, m) { if (m <= 1) return this; const b = Math.ceil(Math.log2(m)), frei = 2 ** b - m; return x < frei ? this.zahl(x, b - 1) : this.zahl(x + frei, b); }
  code([wert, laenge]) { return laenge ? this.zahl(wert, laenge) : this; }
  bytes() { return this.B.slice(0, Math.ceil(this.n / 8)); }
}
export class Leser {
  constructor(B, n = B.length * 8) { this.B = B; this.n = n; this.i = 0; }
  bit() { if (this.i >= this.n) throw new Kaputt('Nachricht endet zu früh'); const b = (this.B[this.i >> 3] >> (7 - (this.i & 7))) & 1; this.i++; return b; }
  zahl(breite) { let x = 0; for (let i = 0; i < breite; i++) x = x * 2 + this.bit(); return x; }
  gamma() { let n = 0; while (!this.bit()) if (++n > 40) throw new Kaputt('keine gültige Zahl'); let y = 1; for (let i = 0; i < n; i++) y = y * 2 + this.bit(); return y - 1; }
  unter(m) { if (m <= 1) return 0; const b = Math.ceil(Math.log2(m)), frei = 2 ** b - m, x = b > 1 ? this.zahl(b - 1) : 0; if (x < frei) return x; const y = x * 2 + this.bit() - frei; if (y >= m) throw new Kaputt('Zahl zu groß'); return y; }
}
/** Kürzeste Kennungen nach Häufigkeit (Huffman 1952), in der Fassung, die der Empfänger allein aus den Längen nachbauen kann. zahl: Häufigkeit je Kennung · hoechst: längste Kennung. @returns Längen je Kennung, 0: kommt nicht vor */
export function laengen(zahl, hoechst = 15) { for (let f = 0; ; f++) { const Q = zahl.map((z, i) => ({ z: z ? Math.max(1, Math.round(z / 2 ** f)) : 0, i, t: 0 })).filter((x) => x.z); if (!Q.length) return zahl.map(() => 0); if (Q.length === 1) return zahl.map((z) => (z ? 1 : 0)); let nr = zahl.length; const L = Q.map((x) => ({ z: x.z, nr: x.i, k: [x.i] })), T = zahl.map(() => 0); while (L.length > 1) { L.sort((a, b) => b.z - a.z || b.nr - a.nr); const a = L.pop(), b = L.pop(); for (const i of [...a.k, ...b.k]) T[i]++; L.push({ z: a.z + b.z, nr: nr++, k: [...a.k, ...b.k] }); } if (Math.max(...T) <= hoechst) return T; } }
/** Aus Längen werden Kennungen: [Wert, Länge] je Zeichen, und eine Tafel zum Lesen */
export function kennungen(T) { const O = T.map((t, i) => [t, i]).filter(([t]) => t).sort((a, b) => a[0] - b[0] || a[1] - b[1]), C = T.map(() => null), lies = new Map(); let w = 0, l = O.length ? O[0][0] : 0; for (const [t, i] of O) { w *= 2 ** (t - l); l = t; C[i] = [w, t]; lies.set(t * 65536 + w, i); w++; } return { C, lies, max: l }; }
export function liesKennung(R, K) { let w = 0; for (let t = 1; t <= K.max; t++) { w = w * 2 + R.bit(); const i = K.lies.get(t * 65536 + w); if (i !== undefined) return i; } throw new Kaputt('unbekannte Kennung'); }
/** Reihenfolge von r verschiedenen Dingen aus k als eine Zahl */
export const auswahlZahl = (B, k) => { const frei = [...Array(k).keys()]; let x = 0, m = 1; for (const b of B) { const i = frei.indexOf(b); x += i * m; m *= frei.length; frei.splice(i, 1); } return [x, m]; };
export const auswahlAus = (x, r, k) => { const frei = [...Array(k).keys()], B = []; for (let j = 0; j < r; j++) { const i = x % frei.length; x = Math.floor(x / frei.length); B.push(frei[i]); frei.splice(i, 1); } return B; };
export const auswahlen = (r, k) => { let m = 1; for (let j = 0; j < r; j++) m *= k - j; return m; };
/** Nur zum Anzeigen */
export const alsNullEins = (B, n = B.length * 8) => Array.from({ length: n }, (_, i) => (B[i >> 3] >> (7 - (i & 7))) & 1).join('');
