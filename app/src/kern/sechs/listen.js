// Listen als Nummern: Jede Liste kleiner Zahlen (0 … 15) steht genau einmal in einem Baum. Gleiche Listen haben dieselbe Nummer, Anhängen und Wegnehmen kosten einen Schritt, und was einmal über eine Liste ausgerechnet
// wurde, gilt für alle Programme, die später auf dieselbe Liste stoßen. Nummer 0 ist die leere Liste.
export const LMAX = 200;
export class Listenbaum {
  constructor(platz = 1024) { this.p = platz; this.vor = new Int32Array(platz); this.letzt = new Int8Array(platz); this.lang = new Uint8Array(platz); this.kind = new Int32Array(platz * 16).fill(-1); this.ohne1 = new Int32Array(platz).fill(-1); this.n = 1; this.letzt[0] = -1; this.ohne1[0] = 0; this.merk = new Map(); }
  _mehr() { const q = this.p * 2, g = (T, X, f) => { const Y = new T(q * (X.length / this.p)); if (f !== undefined) Y.fill(f); Y.set(X); return Y; }; this.vor = g(Int32Array, this.vor); this.letzt = g(Int8Array, this.letzt); this.lang = g(Uint8Array, this.lang); this.kind = g(Int32Array, this.kind, -1); this.ohne1 = g(Int32Array, this.ohne1, -1); this.p = q; }
  /** s + [x] */
  an(i, x) { if (x < 0 || x > 15 || this.lang[i] >= LMAX) return -1; const j = this.kind[i * 16 + x]; if (j >= 0) return j; if (this.n === this.p) this._mehr(); const m = this.n++; this.vor[m] = i; this.letzt[m] = x; this.lang[m] = this.lang[i] + 1; this.kind[i * 16 + x] = m; return m; }
  /** s[:-1] */
  ohneLetztes(i) { return this.vor[i]; }
  /** s[1:] */
  ohneErstes(i) { const j = this.ohne1[i]; if (j >= 0) return j; const v = this.vor[i], r = this.lang[i] === 1 ? 0 : this.an(this.ohneErstes(v), this.letzt[i]); this.ohne1[i] = r; return r; }
  /** s[-c:] für c ≥ 1 */
  ende(i, c) { while (this.lang[i] > c) i = this.ohneErstes(i); return i; }
  /** s[c:] */
  ab(i, c) { for (let j = 0; j < c && i; j++) i = this.ohneErstes(i); return i; }
  inhalt(i) { const L = new Array(this.lang[i]); for (let j = L.length - 1; j >= 0; j--) { L[j] = this.letzt[i]; i = this.vor[i]; } return L; }
  aus(L) { let i = 0; for (const x of L) { i = this.an(i, x); if (i < 0) return -1; } return i; }
  /** Eine Funktion über den Inhalt, einmal gerechnet und gemerkt. f liefert eine Zahl oder eine Liste (dann wieder eine Nummer); −999: gibt es hier nicht */
  wert(name, i, f) { let M = this.merk.get(name); if (!M) this.merk.set(name, (M = [])); let v = M[i]; if (v === undefined) { this.neu_ = 1; v = f(this.inhalt(i)); if (Array.isArray(v)) v = this.aus(v); else if (v === undefined || v === null || v !== v) v = -999; M[i] = v; } return v; }
}
