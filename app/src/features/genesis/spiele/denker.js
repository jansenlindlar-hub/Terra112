// Der Gegner am Brett. Er kennt nur die Regeln und elf Fragen, die er an eine Stellung stellt; was die Antworten wert sind, weiß er am Anfang nicht. Das
// lernt er aus Partien: Nach jeder schaut er sie noch einmal an und rückt die Gewichte ein Stück in die Richtung, in die sie ausgegangen ist. Ist man
// weg, spielt er im Rechenfaden gegen sich selbst.
//
// Dazu Narben: Die Stelle, an der er eine verlorene Partie verdorben hat, merkt er sich, samt dem falschen Zug. Dort zieht er nie wieder so. Derselbe
// Trick gelingt also kein zweites Mal, und er sagt es einem, wenn er die Stelle wiedererkennt.
//
// Vorausgerechnet wird mit einer kleinen Suche (Alpha-Beta). Reine Rechnung, kein DOM.

import { klemm, wuerfel } from './bahn.js';
import { MITTE, NEBEN, Stand, UM, dreh, rueck } from './brett.js';

export const FRAGEN = ['mehr', 'halt', 'wackelt', 'sicher', 'ecke', 'rand', 'kerze', 'atem', 'wege', 'gerade', 'zug'];
/** So viel ahnt er zu Beginn: mehr Lichter sind wohl besser. Sonst nichts */
export const ANFANG = [0.12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const ECKE = [0, 4, 20, 24], BEIKERZE = NEBEN[MITTE], RAND = Array.from({ length: 25 }, (_, i) => i).filter((i) => (i % 5 === 0 || i % 5 === 4 || i < 5 || i > 19) && !ECKE.includes(i)), ORT = new Int8Array(25).fill(-1); for (const i of ECKE) ORT[i] = 0; for (const i of RAND) ORT[i] = 1; for (const i of BEIKERZE) ORT[i] = 2;

/** Die Antworten auf die Fragen, aus Sicht dessen, der dran ist */
export function sicht(P, F = new Float64Array(FRAGEN.length)) {
  F.fill(0); const S = P.S, w = P.dran; for (let i = 0; i < 25; i++) { const s = S[i]; if (!s) continue; const v = s === w ? 1 : -1; let d = 0, offen = 0; for (const k of NEBEN[i]) { if (!S[k]) offen++; else d += S[k] === s ? 1 : -1; } F[0] += v; F[1] += v * d * 0.25; if (d === -1 && offen) F[2] += v; if (d - offen > -2) F[3] += v; const o = ORT[i]; if (o >= 0) F[4 + o] += v; } F[0] *= 0.5; F[3] *= 0.5; F[7] = (P.hat(w) ? 1 : 0) - (P.hat(-w) ? 1 : 0); let n = 0; for (const k of UM[P.letzt]) if (!S[k]) n++; F[8] = n ? (n - 3) * 0.4 : 1.5; F[9] = n % 2 ? 1 : -1; F[10] = w > 0 ? 1 : -1; return F;
}

export class Denker {
  /** j: gespeicherter Lernstand */
  constructor(j = null) { this.W = ANFANG.slice(); this.n = 0; this.uebte = 0; this.narben = {}; this.F = new Float64Array(FRAGEN.length); if (j) this.lies(j); }
  zustand() { return { W: this.W.map((x) => Number(x.toFixed(4))), n: this.n, u: this.uebte, narben: this.narben }; }
  lies(j) { if (Array.isArray(j?.W) && j.W.length === this.W.length) this.W = j.W.map((x, i) => (Number.isFinite(Number(x)) ? klemm(Number(x), -3, 3) : ANFANG[i])); this.n = Math.max(0, Number(j?.n) || 0) | 0; this.uebte = Math.max(0, Number(j?.u) || 0) | 0; this.narben = {}; if (j?.narben && typeof j.narben === 'object') for (const [k, v] of Object.entries(j.narben).slice(0, 80)) if (/^[.ox]{25}[0-9a-z][a-]{2}$/.test(k) && Array.isArray(v)) this.narben[k] = v.slice(0, 4).map(Number).filter((x) => x >= 0 && x < 50); return this; }

  /** Wie gut steht der, der dran ist? −1 … 1 */
  wert(P) { if (P.fertig) return P.sieger * P.dran; const F = sicht(P, this.F); let s = 0; for (let i = 0; i < F.length; i++) s += F[i] * this.W[i]; return Math.tanh(s); }
  _such(P, t, a, b) { if (P.fertig) return P.sieger * P.dran * (1 + 0.01 * t); if (t <= 0) return this.wert(P); this.knoten++; let best = -9; const L = P.zuege().map(([i, m]) => { const Q = P.kopie(), K = Q.setze(i, m); return [K.length ? 1 + K.length : m ? -1 : 0, Q]; }).sort((x, y) => y[0] - x[0]); for (const [, Q] of L.length > 9 ? L.slice(0, 9) : L) { const v = -this._such(Q, t - 1, -b, -a); if (v > best) best = v; if (v > a) a = v; if (a >= b) break; } return best; }

  /**
   * Der nächste Zug. tiefe: so viele Züge denkt er voraus, laune: 0 immer der beste … 1 oft irgendeiner, r: Zufall
   * @returns {{ feld, atem, wert, erkannt: er war hier schon einmal und hat verloren }}
   */
  ziehe(P, { tiefe = 3, laune = 0, r = Math.random } = {}) {
    this.knoten = 0; const k = P.spur(), narbe = this.narben[k], g0 = narbe ? lage(P) : 0; let L = P.zuege().map(([i, m]) => { const Q = P.kopie(); Q.setze(i, m); return { feld: i, atem: m, wert: -this._such(Q, tiefe - 1, -9, 9) - (m ? 0.02 : 0) }; }); let erkannt = false; if (narbe?.length && L.length > 1) { const M = L.filter((z) => !narbe.includes(kern(z, g0))); if (M.length && M.length < L.length) { L = M; erkannt = true; } } for (const z of L) z.rang = z.wert + laune * 0.9 * (r() - 0.5); L.sort((a, b) => b.rang - a.rang); return { ...L[0], erkannt };
  }

  /** Lernt aus einer Partie. Z: [{ P: Stellung vor dem Zug, … }], sieger: 1 | −1. Zeitliche Unterschiede: Jede Stellung wird der nächsten angeglichen, die letzte dem Ergebnis */
  lerne(Z, sieger, rate = 0.05) {
    const e = Z.length, ziel = new Array(e); let v = 0; for (let i = e - 1; i >= 0; i--) { v = i === e - 1 ? sieger : 0.8 * v + 0.2 * (this.wert(Z[i + 1].P) * Z[i + 1].P.dran); ziel[i] = v; } for (let i = 0; i < Z.length; i++) { const P = Z[i].P, F = sicht(P, new Float64Array(FRAGEN.length)); let s = 0; for (let k = 0; k < F.length; k++) s += F[k] * this.W[k]; const y = Math.tanh(s), d = (ziel[i] * P.dran - y) * (1 - y * y); for (let k = 0; k < F.length; k++) this.W[k] = klemm(this.W[k] + rate * d * F[k] - rate * 0.0015 * this.W[k], -3, 3); }
  }
  /** Sucht in einer verlorenen Partie den Zug, nach dem es bergab ging, und merkt ihn sich. seite: seine Seite. Je früher der Fehler, desto lehrreicher: Bei gleichem Verlust zählt der erste */
  narbe(Z, seite) {
    let worst = null, wv = 0.015; const L = Z.filter((z) => z.P.dran === seite); for (let i = 0; i < L.length; i++) { const z = L[i], zug = z.P.zuege(), t = i < L.length - 6 ? 4 : 6; if (zug.length < 2) continue; const Q = z.P.kopie(); Q.setze(z.feld, z.atem); const war = -this._such(Q, t, -9, 9); let best = -9; for (const [f, m] of zug) { if (f === z.feld || (m && !z.atem)) continue; const R = z.P.kopie(); R.setze(f, m); best = Math.max(best, -this._such(R, t, -9, 9)); } if (best - war > wv * 1.02) { wv = best - war; worst = z; } } if (!worst) return false; const k = worst.P.spur(), n = kern({ feld: worst.feld, atem: worst.atem }, lage(worst.P)), M = (this.narben[k] ||= []); if (!M.includes(n)) M.push(n); const K = Object.keys(this.narben); if (K.length > 60) delete this.narben[K[0]]; return true;
  }
  /** Übt gegen sich selbst. Generator, ein Häppchen je Partie */
  *uebe(partien = 60, seed = 1, rate = 0.035) { const r = wuerfel(seed * 53 + this.uebte + 7); for (let n = 0; n < partien; n++) { const P = new Stand(), Z = []; while (!P.fertig) { const z = this.ziehe(P, { tiefe: 2, laune: Z.length < 5 ? 1 : 0.35, r }); Z.push({ P: P.kopie(), feld: z.feld, atem: z.atem }); P.setze(z.feld, z.atem); } this.lerne(Z, P.sieger, rate); this.uebte++; yield; } return this; }
}

/** In welcher der acht Drehungen steht die Stellung in ihrem Fingerabdruck? Damit eine Narbe auch auf dem gespiegelten Brett wehtut */
function lage(P) { const k = P.spur(); for (let g = 0; g < 8; g++) { let s = ''; for (let i = 0; i < 25; i++) { const q = dreh(i, g); s += '.ox'[P.S[q] ? (P.S[q] === P.dran ? 1 : 2) : 0]; } if (k.startsWith(s) && k[25] === rueck(P.letzt, g).toString(36)) return g; } return 0; }
const kern = (z, g) => rueck(z.feld, g) + (z.atem ? 25 : 0);
