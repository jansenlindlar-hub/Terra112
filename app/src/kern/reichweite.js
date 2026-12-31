// Wie weit reicht ein Unterschied?
//
// Grundlage: ein Aufsatz des Auftraggebers vom 25. Dezember 2025, Abschnitt 4.1. Dort wird die Reichweite ℓ eines Zusammenhangs aus Messungen abgeleitet:
// Streuung C0, mittleres Produkt C(r) der Abweichungen je Abstandsklasse, aufsummiert bis zur ersten Nullstelle, geteilt durch C0. Klassen mit weniger als hundert Paaren zählen
// nicht, und an der ersten ungültigen Klasse ist Schluss. Schwankt nichts, ist die Reichweite null: Aus Gleichförmigkeit folgt nichts.
//
// GENESIS benutzt dieselbe Größe an drei Stellen:
//   Gerät        Wie viele Schritte weit reicht die Vergangenheit? (Ein Ereignis vor k Schritten geändert: Steht danach etwas anderes da?)
//   Erfahrung    Wie weit trägt, was an einer Aufgabe geholfen hat, auf andere Aufgaben? (erfahrung.js)
//   Bewegung     Wie lange bleibt der Spieler bei seiner Richtung? So weit lohnt es sich vorauszubauen (ankunft.js)
//
// Der Unterschied zur Vorlage: Gemessen wird, wo es geht, an der Wirkung eines Eingriffs und nicht an der Ähnlichkeit. Zwei Dinge können gleich aussehen und verschieden antworten.
// PRINZIP ist dieselbe Rechnung als Ausdruck in GENESIS' eigener Sprache (sprache.js). Diesen Ausdruck darf sie zerlegen, abwandeln und ersetzen.

import { Raum, feld, rechne, werte } from './sprache.js';

/** Die Rechnung nach Abschnitt 4.1 mit allen drei Abbruchregeln. C[k]: mittleres Produkt in Klasse k, N[k]: Paare, dr: Klassenbreite. @returns {{ l, r0, klassen, wie }} */
export function reichweite({ C0, C, N, dr, mind = 100, hunger = 1e-30 }) {
  if (!(C0 > hunger)) return { l: 0, r0: 0, klassen: 0, wie: 'nichts schwankt' }; let K = 0; while (K < C.length && N[K] >= mind && Number.isFinite(C[K])) K++; if (!K) return { l: 0, r0: 0, klassen: 0, wie: 'zu wenige Paare' };
  const tol = C0 / 1000, mitte = (k) => (k + 0.5) * dr; let r0 = mitte(K - 1), wie = 'bis zum Ende der Messung'; for (let k = 0; k + 1 < K; k++) if (C[k] * C[k + 1] < 0 && Math.max(Math.abs(C[k]), Math.abs(C[k + 1])) >= tol) { r0 = mitte(k) + dr * (Math.abs(C[k]) / (Math.abs(C[k]) + Math.abs(C[k + 1]))); wie = 'Nullstelle'; break; }
  if (wie !== 'Nullstelle') for (let k = 0; k < K; k++) if (Math.abs(C[k]) < tol) { r0 = mitte(k); wie = 'verschwindet im Rauschen'; break; } let s = 0, n = 0; for (let k = 0; k < K && mitte(k) <= r0 + 1e-12; k++) { s += Math.abs(C[k]) * dr; n++; } return { l: s / C0, r0, klassen: n, wie };
}
/** Klassen bilden: L = [{ x: Ort (Zahl oder Reihe), d: gemessener Wert }], abstand(a, b). Paare in fester Reihenfolge, halboffene Klassen, wie im Anhang C der Vorlage */
export function paarung(L, abstand, { dr = 0.1, klassen = 20 } = {}) {
  let W = 0, m = 0; for (const a of L) { m += a.d; W++; } m /= W || 1; let C0 = 0; for (const a of L) C0 += (a.d - m) * (a.d - m); C0 /= W || 1; const S = new Array(klassen).fill(0), N = new Array(klassen).fill(0); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const r = abstand(L[i].x, L[j].x); if (!Number.isFinite(r)) continue; const k = Math.floor(r / dr); if (k < klassen) { S[k] += (L[i].d - m) * (L[j].d - m); N[k]++; } } return { C0, mittel: m, C: S.map((s, k) => (N[k] ? s / N[k] : NaN)), N, dr };
}
/** Dieselbe Rechnung in GENESIS' Sprache, mit der einfachen Abbruchregel der NLE-Probe: Schluss an der ersten Klasse mit zu wenig Paaren oder ohne Zusammenhang. x0 C · x1 Paare · x2 C0 · x3 Klassenbreite */
export const PRINZIP = ['mal', ['durch', ['summe', ['waehle', ['kleiner', ['laufsumme', ['oder', ['kleiner', 'x1', 100], ['kleiner', 'x0', ['durch', 'x2', 1000]]]], 1], 'x0']], 'x2'], 'x3'];
export function ausPrinzip(t, { C0, C, N, dr }) { const R = new Raum(1), v = rechne(t, [feld(R, 'l', [C.map((c) => (Number.isFinite(c) ? c : 0))]), feld(R, 'l', [N]), feld(R, 'z', [C0]), feld(R, 'z', [dr])], R); return v ? werte(R, v)[0] : null; }

// ────────────────────────────────────────────────────────────────────── Im Gerät ──
const gleich = (a, b) => (typeof a === 'number' ? a === b : a.every((v, i) => v === b[i]));
/**
 * Wie weit reicht die Vergangenheit eines Geräts? Aus allen Paaren gesehener Läufe gleicher Länge, die sich in genau einem Ereignis unterscheiden: Lag die Änderung k Schritte zurück, stand danach
 * etwas anderes da? laeufe: [{ e, o }]. @returns {{ W: Anteil mit Wirkung je Abstand, N, l: Reichweite in Schritten, fern: Wirkt der älteste geprüfte Abstand noch? }}
 */
export function rueckblick(V, hoch = 12) {
  const n = new Array(hoch).fill(0), w = new Array(hoch).fill(0); for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) { const a = V[i], b = V[j], m = Math.min(a.e.length, b.e.length); let wo = -1, mehr = 0; for (let t = 0; t < m && mehr < 2; t++) { if (!gleich(a.e[t], b.e[t])) { mehr++; wo = t; } if (mehr === 1 && a.o[t] !== null && b.o[t] !== null && t - wo < hoch) { n[t - wo]++; if (Math.abs(a.o[t] - b.o[t]) > 1e-9) w[t - wo]++; } } }
  const W = n.map((x, k) => (x ? w[k] / x : null)); let l = 0, k = 0; for (; k < hoch && n[k]; k++) l += W[k]; const da = W.map((x, i) => [x, i]).filter((x) => x[0] !== null); return { W, N: n, l, fern: da.length ? (da.at(-1)[0] > 0 ? da.at(-1)[1] : 0) : null, geprueft: da.length };
}
