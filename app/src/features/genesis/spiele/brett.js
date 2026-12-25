// ZWÖLF LICHTER – ein Brettspiel, das es vorher nicht gab. Die Regeln (und nur diese):
//
//   Fünf mal fünf Felder, in der Mitte steht eine Kerze. Zwei Seiten setzen abwechselnd, jede hat zwölf Lichter.
//   1  Gesetzt wird immer neben das zuletzt gesetzte Licht, auch schräg; das erste neben die Kerze. Ist dort alles besetzt, darf man überall hin.
//   2  Einmal im Spiel darf jeder Atem holen und setzen, wo er will.
//   3  Ein Licht, das mindestens zwei fremde mehr neben sich hat als eigene (gerade daneben, nicht schräg), wechselt die Seite.
//   4  Ist das Brett voll, gewinnt, wer mehr hat. Steht es gleich, gewinnt, wer nicht angefangen hat.
//
// Woher die Regeln kommen: Rund dreißig Fassungen wurden mit Suchprogrammen gegeneinander gespielt. In dieser gewinnt der Anziehende etwa jedes zweite
// Mal, wer weiter vorausdenkt, gewinnt fast immer, und mit drei bis vier möglichen Zügen behält man den Überblick.
//
// Reine Rechnung. Seiten: 1 (fängt an) und −1. Felder: 0 … 24, die Mitte (12) bleibt frei.

export const N = 5, MITTE = 12, FELDER = 24;
const nb = (D) => Array.from({ length: 25 }, (_, i) => { const x = i % N, y = (i / N) | 0; return D.map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => b * N + a).filter((k) => k !== MITTE); });
const GERADE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** gerade Nachbarn (für das Wechseln) und alle acht (für das Setzen) */
export const NEBEN = nb(GERADE), UM = nb([...GERADE, [1, 1], [1, -1], [-1, 1], [-1, -1]]);

export class Stand {
  constructor() { this.S = new Int8Array(25); this.dran = 1; this.letzt = MITTE; this.atem = [1, 1]; this.n = 0; }
  kopie() { const k = Object.create(Stand.prototype); k.S = this.S.slice(); k.dran = this.dran; k.letzt = this.letzt; k.atem = [this.atem[0], this.atem[1]]; k.n = this.n; return k; }
  /** Zum Verschicken in den Rechenfaden und zurück */
  alsText() { return [Array.from(this.S), this.dran, this.letzt, this.atem.slice(), this.n]; }
  static ausText([S, dran, letzt, atem, n]) { return Object.assign(new Stand(), { S: Int8Array.from(S), dran, letzt, atem: atem.slice(), n }); }
  get fertig() { return this.n >= FELDER; }
  hat(seite) { return this.atem[seite > 0 ? 0 : 1] > 0; }
  /** Wohin darf man ohne Atem? */
  frei() { const L = UM[this.letzt].filter((i) => !this.S[i]); if (L.length) return L; const A = []; for (let i = 0; i < 25; i++) if (i !== MITTE && !this.S[i]) A.push(i); return A; }
  /** Alle Züge: [Feld, mit Atem?]. Atem nur, wo es ohne nicht ginge */
  zuege() { const L = this.frei(), Z = L.map((i) => [i, false]); if (this.hat(this.dran)) for (let i = 0; i < 25; i++) if (i !== MITTE && !this.S[i] && !L.includes(i)) Z.push([i, true]); return Z; }
  darf(i) { if (i === MITTE || i < 0 || i > 24 || this.S[i] || this.fertig) return null; if (this.frei().includes(i)) return 'frei'; return this.hat(this.dran) ? 'atem' : null; }
  /** Vorsprung der fremden vor den eigenen Nachbarn */
  druck(i, S = this.S) { const s = S[i]; let d = 0; for (const k of NEBEN[i]) if (S[k]) d += S[k] === s ? -1 : 1; return d; }
  /** Setzt für den, der dran ist. @returns {number[]} Felder, die die Seite gewechselt haben */
  setze(i, atem = false) { const S = this.S, w = this.dran; S[i] = w; this.n++; if (atem) this.atem[w > 0 ? 0 : 1]--; const K = []; for (const k of [i, ...NEBEN[i]]) if (S[k] && this.druck(k) >= 2) K.push(k); for (const k of K) S[k] = -S[k]; this.letzt = i; this.dran = -w; return K; }
  /** Was würde kippen? Ohne den Stand zu ändern */
  schau(i) { const S = this.S; S[i] = this.dran; const K = [i, ...NEBEN[i]].filter((k) => S[k] && this.druck(k) >= 2); S[i] = 0; return K; }
  zahl(seite) { let n = 0; for (const x of this.S) if (x === seite) n++; return n; }
  /** 1 oder −1, wenn das Brett voll ist, sonst 0. Gleichstand gehört dem, der nicht angefangen hat */
  get sieger() { if (!this.fertig) return 0; return this.zahl(1) > this.zahl(-1) ? 1 : -1; }
  /** Fingerabdruck der Stellung aus Sicht dessen, der dran ist; gespiegelte und gedrehte Bretter sind dasselbe */
  spur() { let b = null; for (let g = 0; g < 8; g++) { let s = ''; for (let i = 0; i < 25; i++) { const k = dreh(i, g); s += '.ox'[this.S[k] ? (this.S[k] === this.dran ? 1 : 2) : 0]; } s += rueck(this.letzt, g).toString(36) + (this.hat(this.dran) ? 'a' : '-') + (this.hat(-this.dran) ? 'a' : '-'); if (b === null || s < b) b = s; } return b; }
}
/** Eine der acht Drehungen und Spiegelungen */
export function dreh(i, g) { let x = (i % N) - 2, y = ((i / N) | 0) - 2; if (g & 4) x = -x; for (let k = 0; k < (g & 3); k++) [x, y] = [-y, x]; return (y + 2) * N + x + 2; }
const RUECK = Array.from({ length: 8 }, (_, g) => { const R = new Int8Array(25); for (let i = 0; i < 25; i++) R[dreh(i, g)] = i; return R; });
export const rueck = (i, g) => RUECK[g][i];
