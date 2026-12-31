// Die Gabel: Bis hierher sind sich alle Erklärungen einig, ab hier nicht mehr.
//
// Überall in GENESIS II steckt dieselbe Bewegung. Nimm zwei, die sich bisher gleich verhalten, und suche die kleinste Lage, in der sie es nicht mehr tun:
//
//   zwei Regeln                der Eingriff, bei dem sie Verschiedenes vorhersagen      → eine Frage (signal.js)
//   zwei Vergangenheiten       das Kleinste, was man sich merken muss, um sie zu unterscheiden → ein Begriff (merksuche.js)
//   zwei verborgene Zustände   die Folge von Handgriffen, auf die sie verschieden antworten → ein Messgerät (messgeraet.js)
//   zwei Arten zu lernen       die kleine Welt, in der sie verschieden weit kommen      → eine Lektion (innen.js)
//
// Hier steht der gemeinsame Kern: der kürzeste Trenner. Er durchläuft gemeinsam, in welche Zustände zwei Merkwerke geraten können. Findet er einen Unterschied, ist
// der Lauf dorthin der kürzeste überhaupt. Sind alle erreichbaren Zustände abgesucht, ohne dass einer auftaucht, ist BEWIESEN, dass kein erlaubter Versuch die beiden
// trennt. Geht vorher das Budget aus, ist es offen. Das eine mit dem anderen zu verwechseln wäre die häufigste Art, sich zu täuschen.

import { Lauf, gleichZahl, umfang } from './merkwerk.js';

/** Alle Ereignisse, die man hineingeben darf. erlaubt: [[von, bis]] je Zahl */
export function ereignisse(erlaubt, hoch = 400) { let L = [[]]; for (const [a, b] of erlaubt) { const N = []; for (const p of L) for (let v = a; v <= b; v++) N.push([...p, v]); L = N; if (L.length > hoch) return null; } return erlaubt.length === 1 ? L.map((e) => e[0]) : L; }
const kenn = (L) => { let s = L.erst ? '*' : ''; for (const v of L.x) s += `${Math.round(v * 1e5)},`; return s; };
/**
 * Der kürzeste Lauf, nach dem zwei Merkwerke Verschiedenes anzeigen.
 * @param {object} o { laenge: so lang darf ein Lauf höchstens sein, budget: Zustände, unterscheide: (a, b) → boolean, gesperrt: (Lauf) → boolean }
 * @returns {{ art: 'trennt', lauf, a, b } | { art: 'gleich', bewiesen: true, zustaende } | { art: 'offen', zustaende, tiefe }}, dazu schritte
 */
export function trenner(A, B, erlaubt, { laenge = 6, budget = 20000, unterscheide = (a, b) => !gleichZahl(a, b), gesperrt = null } = {}) {
  const E = ereignisse(erlaubt), LA = new Lauf(A), LB = new Lauf(B), je = umfang(A) + umfang(B); let schritte = 0, n = 0; if (!E) return { art: 'offen', zustaende: 0, tiefe: 0, schritte }; let R = [{ a: LA.neu().stand(), b: LB.neu().stand(), w: null, e: null }]; const da = new Set();
  for (let t = 1; t <= laenge; t++) {
    const N = []; for (const k of R) for (const e of E) {
      if (n >= budget) return { art: 'offen', zustaende: n, tiefe: t - 1, schritte }; n++; schritte += je; const ya = LA.setze(k.a).tu(e), yb = LB.setze(k.b).tu(e), q = { w: k, e }; if (unterscheide(ya, yb)) { const lauf = weg(q); if (!gesperrt?.(lauf)) return { art: 'trennt', lauf, a: ya, b: yb, zustaende: n, schritte }; }
      const s = `${kenn(LA)}|${kenn(LB)}`; if (da.has(s)) continue; da.add(s); if (t < laenge) { q.a = LA.stand(); q.b = LB.stand(); N.push(q); }
    } if (!N.length) break; R = N;
  } return { art: 'gleich', bewiesen: true, zustaende: n, schritte };
}
const weg = (k) => { const L = []; for (let q = k; q && q.w; q = q.w) L.push(q.e); return L.reverse(); };

/** Fasst zusammen, was sich in allen Lagen gleich verhält. verhalten(h, lage) → Zahl oder Text. @returns [{ L: Erklärungen, w: Gewicht zusammen, kopf: die gewichtigste, bild }] */
export function arme(H, lagen, verhalten) { const M = new Map(); for (const h of H) { const b = lagen.map((l) => { const y = verhalten(h, l); return typeof y === 'number' ? Math.round(y * 1e4) : y; }).join('|'); let a = M.get(b); if (!a) M.set(b, (a = { L: [], w: 0, kopf: h, bild: b })); a.L.push(h); a.w += h.w; if (h.w > a.kopf.w) a.kopf = h; } return [...M.values()].sort((p, q) => q.w - p.w || (p.bild < q.bild ? -1 : 1)); }
