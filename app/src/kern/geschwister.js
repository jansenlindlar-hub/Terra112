// Geschwister einer Erklärung: Maschinen, die ihr fast gleichen und alles Gesehene ebenso erklären.
//
// Die Suche wirft weg, was auf den Beobachtungen dasselbe ergibt; das hält sie schnell und macht sie blind für den Zweifel. „Ab 5“ und „ab 6“ sind dann dieselbe Erklärung, solange
// die 5 noch nie vorkam. Hier wird das nachgeholt, wie es GENESIS I bei den Schaltern tat (versuche.js, Schritt 4): Jede gefundene Erklärung bekommt ihre Nachbarn gegenübergestellt.
// Verändert wird immer nur eine Stelle: eine Zahl, ein Vergleich, eine Größe, ein Rechenschritt, ein Anfangswert.

import { schluessel } from './sprache.js';
import { Lauf, erklaert, maengel, umfang, werkzeichen } from './merkwerk.js';

const ANDERE = { plus: ['minus', 'gross2'], minus: ['plus'], gross2: ['klein2', 'plus'], klein2: ['gross2'], und: ['oder'], oder: ['und'] };
/** Alle Ausdrücke, die sich an genau einer Stelle unterscheiden. namen: Größen, die hier stehen dürfen */
export function* nachbarn(t, namen, weit) {
  if (typeof t === 'number') { if (Number.isInteger(t)) { for (let d = 1; d <= weit; d++) { yield t + d; yield t - d; } } else for (const f of [0.5, 1, -0.5, -1]) yield t + f; return; } if (typeof t === 'string') { for (const n of namen) if (n !== t) yield n; return; }
  if (t[0] === 'kleiner') yield ['nicht', ['kleiner', t[2], t[1]]]; if (t[0] === 'nicht' && Array.isArray(t[1]) && t[1][0] === 'kleiner') yield ['kleiner', t[1][2], t[1][1]]; if (t[0] === 'gleich') { yield ['kleiner', t[1], t[2]]; yield ['kleiner', t[2], t[1]]; yield ['nicht', ['kleiner', t[1], t[2]]]; } for (const o of ANDERE[t[0]] || []) yield [o, ...t.slice(1)]; for (let i = 1; i < t.length; i++) for (const n of nachbarn(t[i], namen, weit)) { const u = t.slice(); u[i] = n; yield u; }
}
/**
 * @param {object} M Merkwerk, das V erklärt @param {Array} V gesehene Läufe
 * @returns {{ L: [Merkwerk], schritte, geprueft }} Nachbarn, die V ebenfalls erklären
 */
export function geschwister(M, V, { budget = 3e5, weit = 6, hoechst = 60, da = new Set([werkzeichen(M)]) } = {}) {
  const L = [], T = V.reduce((s, v) => s + v.e.length, 0), n = M.merker.length, ke = M.ke, regelNamen = Array.from({ length: ke + 1 + n }, (_, i) => `x${i}`), ausNamen = Array.from({ length: ke + 1 + 2 * n }, (_, i) => `x${i}`); let schritte = 0, geprueft = 0; const pruefe = (N) => { if (schritte >= budget || L.length >= hoechst) return false; const k = werkzeichen(N); if (da.has(k)) return true; da.add(k); if (maengel(N)) return true; geprueft++; const lauf = new Lauf(N); let gut = true, m = 0; for (const v of V) { m += v.e.length; if (!erklaert(N, [v], lauf)) { gut = false; break; } } schritte += m * umfang(N); if (gut) L.push(N); return true; };
  // Abwechselnd aus jeder Quelle, damit ein kleines Budget nicht bei der ersten Stelle verbraucht ist
  const Q = [(function* () { for (const a of nachbarn(M.aus, ausNamen, weit)) yield { ...M, aus: a }; })(), ...M.merker.flatMap((m, j) => [(function* () { for (const g of nachbarn(m.g, regelNamen, weit)) yield { ...M, merker: M.merker.map((q, i) => (i === j ? { ...q, g } : q)) }; })(), (function* () { for (const s of [0, 1, -1, 'e']) if (s !== m.s) yield { ...M, merker: M.merker.map((q, i) => (i === j ? { ...q, s } : q)) }; })()])]; while (Q.length) for (let i = 0; i < Q.length; i++) { const { value, done } = Q[i].next(); if (done) { Q.splice(i--, 1); continue; } if (!pruefe(value)) return { L, schritte, geprueft, T }; } return { L, schritte, geprueft, T };
}
export { schluessel };
