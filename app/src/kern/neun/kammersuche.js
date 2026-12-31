// Lernen aus einer Aufzeichnung: Es gibt nur mitgelieferte Beispiele, niemanden zum Fragen, aber einen großen Vorrat fertiger Merkmale. Gesucht ist eine Kombination, die alles erklärt.
// Direkt gesucht wächst die Arbeit mit dem Quadrat des Vorrats: jedes Merkmal mit jedem. Die Gedankenexperiment-Kammer macht daraus zwei kurze Listen: Sie blendet versuchsweise einen Einfluss aus, findet in der einfacheren Welt ein einzelnes Merkmal und sucht nach der Rückkehr nur noch das zweite.
// Welchen Einfluss sie ausblendet, sagt der Lern-Spiegel: das Zeichen, das in den bisher verwechselten Fällen auffällig oft nur auf einer Seite steht. „Das seltenste zuerst“ ist die einfache Vergleichsregel; sie fällt auf seltene Störzeichen herein.
import { alsZahl } from './konto.js';
import { merkmalSchritt, merkmalStart, vorrat } from './merkmale.js';
export class Aufzeichnung {
  /** B: [{ w, y }] · k Zeichen · konto */
  constructor(B, k, konto, { pool = null } = {}) { this.B = [...B].sort((a, b) => a.w.length - b.w.length); this.k = k; this.konto = konto; this.R = pool || vorrat(k); this.W = new Map(); this.K = []; this.geprueft = 0; }
  wert(i, j) { this.konto.zahle(1, 'nachschlagen'); const q = i * 4096 + j; let s = this.W.get(q); if (s === undefined) { const w = this.B[j].w; this.konto.zahle(w.length, 'merkmale'); s = merkmalStart(this.R[i]); for (const c of w) s = merkmalSchritt(this.R[i], s, alsZahl(c)); this.W.set(q, s); } return s; }
  /** Erklärt diese Kombination alle Fälle (oder die der vereinfachten Welt)? Zuerst an bekannten Verwechslungen, die neueste zuerst */
  trennt(I, welt = null) {
    this.geprueft++; for (let n = this.K.length - 1; n >= 0; n--) { const [a, b] = this.K[n]; if (welt && (!welt.has(a) || !welt.has(b))) continue; if (I.every((i) => this.wert(i, a) === this.wert(i, b))) return null; }
    const T = new Map(); for (let j = 0; j < this.B.length; j++) { if (welt && !welt.has(j)) continue; const s = I.map((i) => this.wert(i, j)).join(); this.konto.zahle(1, 'tabelle'); const q = T.get(s); if (q === undefined) T.set(s, j); else if (this.B[q].y !== this.B[j].y) { this.K.push([q, j]); return null; } } return new Map([...T].map(([s, j]) => [s, this.B[j].y]));
  }
  modell(I, T) { return { art: 'merkmale', R: I.map((i) => this.R[i]), P: Object.fromEntries([...T].map(([s, y]) => [s.split(',').join(''), y])) }; }
}
export function einzeln(A, welt = null) { for (let i = 0; i < A.R.length; i++) { const T = A.trennt([i], welt); if (T) return [i, T]; } return null; }
/** Jedes Merkmal mit jedem. guenstig: kleine Merkmale zuerst miteinander, sonst der Reihe nach */
export function direkt(A, { guenstig = true } = {}) { const e = einzeln(A); if (e) return { I: [e[0]], T: e[1], offen: 0 }; const n = A.R.length; if (guenstig) { for (let q = 1; q < 2 * n - 2; q++) for (let i = Math.max(0, q - n + 1); i < (q + 1) >> 1; i++) { const T = A.trennt([i, q - i]); if (T) return { I: [i, q - i], T, offen: 0 }; } } else for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const T = A.trennt([i, j]); if (T) return { I: [i, j], T, offen: 0 }; } return null; }
const haeufig = (A) => { const H = new Array(A.k).fill(0); for (const b of A.B) { A.konto.zahle(b.w.length, 'zählen'); for (const c of b.w) H[alsZahl(c)]++; } return H; };
/** Wer wählt, was ausgeblendet wird? */
export const WAHL = {
  seltenstes: (A) => { const H = haeufig(A); return H.map((h, x) => [h, x]).sort((a, b) => a[0] - b[0]).map((q) => q[1]); },
  blind: (A, r) => { const L = Array.from({ length: A.k }, (_, x) => x); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; },
  spiegel: (A) => { const n = A.B.length, E = new Array(A.k).fill(0); for (const b of A.B) { A.konto.zahle(b.w.length, 'zählen'); for (const x of new Set([...b.w].map(alsZahl))) E[x]++; } const G = E.map((m, x) => { const p = m / n; let z = 0; const c = x.toString(36); for (const [a, b] of A.K) { A.konto.zahle(1, 'spiegel'); z += A.B[a].w.includes(c) !== A.B[b].w.includes(c); } const erwartet = 2 * p * (1 - p) * A.K.length; return { x, wert: ((z + 1) / (erwartet + 1)) * (n - m >= 20 ? 1 : 0.2), gesehen: z, erwartet }; }).sort((a, b) => b.wert - a.wert); A.spiegel = G; return G.map((g) => g.x); },
};
/**
 * Höchstens so viele Vereinfachungen, wie erlaubt sind. Vor jeder steht im Buch, was sie erwartet; alles aus der einfachen Welt heißt TOY_HYPOTHESIS, bis die unveränderten Fälle es bestätigen
 */
export function kammersuche(A, { wahl = 'spiegel', versuche = 2, korrektur = true, r = null } = {}) {
  const e = einzeln(A); if (e) return { I: [e[0]], T: e[1], offen: 0, buch: [{ zu: true, warum: 'ein einzelnes Merkmal genügt' }] }; const buch = []; let nr = 0;
  for (const x of WAHL[wahl](A, r).slice(0, versuche)) {
    nr++; const c = x.toString(36), n = {}; A.konto.zahle(A.B.length, 'kopie'); const welt = new Set(); A.B.forEach((b, j) => { if (!b.w.includes(c)) { welt.add(j); n[b.y] = 1; } }); const q = { nr, ohne: x, faelle: welt.size, erwartet: 'ein einzelnes Merkmal erklärt alle Fälle ohne dieses Zeichen', dagegen: 'auch ohne dieses Zeichen genügt kein einzelnes Merkmal', etikett: 'TOY_HYPOTHESIS' }; buch.push(q); if (welt.size < 10 || Object.keys(n).length < 2) { q.ergebnis = 'die einfache Welt ist zu klein'; continue; }
    for (let i = 0; i < A.R.length; i++) { const T = A.trennt([i], welt); if (!T) continue; q.grundregel ??= A.R[i]; if (!korrektur) return { I: [i], T, offen: nr, ohne: x, buch }; if (q.riss === undefined) { let falsch = 0, fremd = 0; for (let j = 0; j < A.B.length; j++) if (!welt.has(j)) { const y = T.get(String(A.wert(i, j))); if (y === undefined) fremd++; else if (y !== A.B[j].y) falsch++; } q.riss = falsch; q.unsicher = fremd; } for (let m = 0; m < A.R.length; m++) { if (m === i) continue; const U = A.trennt([i, m]); if (U) { q.ergebnis = 'nach der Rückkehr genügt eine kleine Korrektur'; q.korrektur = A.R[m]; return { I: [i, m], T: U, offen: nr, ohne: x, buch }; } } } q.ergebnis = q.grundregel ? 'Grundregel gefunden, aber keine Korrektur dazu' : 'die Annahme ist widerlegt';
  } return { I: null, offen: nr, buch };
}
