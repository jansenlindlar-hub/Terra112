// Eine Methode ist eine kurze Liste von Portionen mit Bedingungen. So sieht es aus, wenn Zusammenarbeit zu einer einzigen kleinen Einheit verdichtet wurde: kein Helfer, keine Tafel mehr, nur „tu das, und wenn das und das der Fall ist, dann jenes“.
//
//   { S: [[Zweig, Stufe, Bedingung | null], …] }     Bedingung: [Merkmal, 1 | 0, Schwelle], 1 heißt „höchstens“, 0 heißt „mehr als“
//
// Die Merkmale sind dieselben, die auch der freie Zuteiler sieht. Verändert, gekürzt und verlängert wird sie von GENESIS (tools/kern5/linie5.mjs); welche Handlungen und Bedingungen es überhaupt gibt, steht hier und ist von mir.
import { NAMEN, STUFEN, ZAHL, ZWEIGE } from './werkstatt.js';
import { D, SICHT, sicht } from './zuteiler.js';

export const LAENGSTE = 24;
/** Schwellen, die eine Bedingung annehmen darf */
export const SCHWELLEN = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12]);
const FEIN = { 3: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] };
export const schwellen = (f) => FEIN[f] || SCHWELLEN;
export function pruefeMethode(M) { if (!M || !Array.isArray(M.S) || M.S.length < 1 || M.S.length > LAENGSTE) return 'Länge'; for (const s of M.S) { if (!Array.isArray(s) || s.length !== 3 || !(s[0] >= 0 && s[0] < ZAHL) || !(s[1] >= 0 && s[1] < STUFEN)) return 'Schritt'; if (s[2]) { const [f, r, w] = s[2]; if (!(f >= 0 && f < D) || (r !== 0 && r !== 1) || !Number.isFinite(w)) return 'Bedingung'; } } return M.S[0][2] ? 'Anfang' : null; }
/** Größe in Bit: welche Portion, ob und welche Bedingung */
export const groesseMethode = (M) => M.S.reduce((b, s) => b + Math.log2(ZAHL * STUFEN) + 1 + (s[2] ? Math.log2(D) + 1 + Math.log2(schwellen(s[2][0]).length) : 0), Math.log2(LAENGSTE));
export const methodeText = (M) => M.S.map(([z, i, b]) => `${ZWEIGE[NAMEN[z]][i].slice(0, 2).map((x) => (typeof x === 'number' ? x.toLocaleString('de-DE') : x)).join(' ')}${b ? ` (nur wenn ${SICHT[b[0]]} ${b[1] ? '≤' : '>'} ${String(b[2]).replace('.', ',')})` : ''}`).join(' · ');
export class Methode {
  constructor(M) { this.M = M; this.X = new Float64Array(D); this.braucht = M.S.some((s) => s[2]); }
  /** Der nächste Schritt, dessen Bedingung zutrifft. Bedingungen anzusehen kostet; wer keine hat, zahlt nichts */
  naechster(Z, W) { const S = this.M.S; let gesehen = false; while (Z.pc < S.length) { const [z, i, b] = S[Z.pc++]; if (!W.moeglich(z)) continue; if (b) { if (!gesehen) { sicht(W, this.X); gesehen = true; } W.l.uhr.n += 1; if ((this.X[b[0]] <= b[2] ? 1 : 0) !== b[1]) continue; } return { z, stufe: i, wert: 0 }; } return null; }
}
/** Schreibt eine Methode kurz: ['pass 0', 'kuerzer 0', …], Bedingung optional als drittes und folgende Wörter „Merkmal ≤ Zahl“ */
export const methode = (...T) => ({ S: T.map((t) => { const [z, i] = t.split(' '); return [NAMEN.indexOf(z), Number(i), null]; }) });
