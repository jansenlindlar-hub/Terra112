// Wann soll sie ihrer Erfahrung trauen?
//
// Dasselbe Wissen hilft bei der einen Aufgabe und führt bei der anderen in die Irre. Hier entscheidet eine kleine Regel, bevor die große Suche beginnt: mit Erfahrung, ohne, oder beides halb
// und dann ein Kritiker. Gelöscht wird nichts; das Wissen bleibt für diese eine Aufgabe nur verdeckt.
//
//   WIRKUNG     Merkmale aus dem, was das Gerät auf ihre eigenen kleinen Änderungen tat. Nicht wie die Aufgabe aussieht, sondern wie sie antwortet (Folgeauftrag 03 aus dem Forschungspaket)
//   AUSSEHEN    zum Vergleich: Wertebereich, Zahl der Läufe, Länge und Ähnliches
//   Nachbarn    Was half bei den ähnlichsten früheren Aufgaben? fünf Nachbarn, fester Radius oder die Reichweite nach NLE_TOE 4.1 (reichweite.js)
//   Regel       ein Ausdruck über den Merkmalen, den sie aus dem eigenen Protokoll sucht
//   Kritiker    Widersprechen sich zwei Erklärungen, schlägt er den billigsten Versuch vor, dessen Ausgang entscheidet. Mehrheit und Länge zählen nicht (Folgeauftrag 04)

import { Suche } from './suche.js';
import { funktion, gleichZahl } from './merkwerk.js';
import { paarung, reichweite } from './reichweite.js';

const zahl = (e) => (typeof e === 'number' ? e : e[0]), summe = (e) => (typeof e === 'number' ? e : e.reduce((a, b) => a + b, 0));
export const WIRKUNG = ['Anzeige ändert sich', 'wächst mit dem Ereignis', 'Anzeige ist das Ereignis', 'Anzeige plus Ereignis', 'fällt', 'verschiedene Anzeigen', 'Anzeige gegen Ereignis', 'gleich gesehen, verschieden weiter'];
/** V: Läufe, wie der Forscher sie führt (null: nicht gesehen). Ausgewertet werden nur Schritte, vor und nach denen die Anzeige bekannt ist */
export function wirkung(V) {
  const S = []; for (const v of V) for (let t = 1; t < v.e.length; t++) if (v.o[t] !== null && v.o[t - 1] !== null) S.push({ e: v.e[t], x: summe(v.e[t]), a: v.o[t - 1], y: v.o[t] }); const n = S.length || 1, m = (f) => S.reduce((s, q) => s + f(q), 0) / n, d = S.map((q) => q.y - q.a), mx = m((q) => q.x), md = d.reduce((a, b) => a + b, 0) / n, cov = S.reduce((s, q, i) => s + (q.x - mx) * (d[i] - md), 0), vx = S.reduce((s, q) => s + (q.x - mx) ** 2, 0), vd = d.reduce((s, q) => s + (q - md) ** 2, 0), K = new Map(); let wid = 0; for (const q of S) { const k = `${JSON.stringify(q.e)}|${q.a}`; if (K.has(k) && !gleichZahl(K.get(k), q.y)) wid++; K.set(k, q.y); } const hoch = Math.max(1e-9, ...S.map((q) => Math.abs(q.x))), yh = Math.max(0, ...S.map((q) => Math.abs(q.y)));
  return [m((q) => (gleichZahl(q.y, q.a) ? 0 : 1)), vx > 1e-9 && vd > 1e-9 ? cov / Math.sqrt(vx * vd) : 0, m((q) => (gleichZahl(q.y, q.x) ? 1 : 0)), m((q) => (gleichZahl(q.y, q.a + q.x) ? 1 : 0)), m((q) => (q.y < q.a - 1e-9 ? 1 : 0)), new Set(S.map((q) => Math.round(q.y * 1e4))).size / n, Math.min(4, yh / hoch), wid / n];
}
export const AUSSEHEN = ['Zahlen je Ereignis', 'kleinstes Ereignis', 'größtes Ereignis', 'Läufe', 'mittlere Länge', 'größte Anzeige', 'Nullen', 'ganze Zahlen'];
export function aussehen(V, ke) { const E = V.flatMap((v) => v.e.map(zahl)), Y = V.flatMap((v) => v.o.filter((y) => y !== null)); return [ke, Math.min(...E), Math.max(...E), V.length, E.length / V.length, Math.min(60, Math.max(...Y.map(Math.abs))), E.filter((e) => e === 0).length / E.length, Y.filter(Number.isInteger).length / Y.length]; }

/** Ein Gedächtnis dafür, wo Erfahrung half. L: [{ x: Merkmale, d: Ertrag mit − Ertrag ohne, gruppe }] */
export class Nachbarn {
  constructor(L) { this.L = L; const k = L[0].x.length; this.m = Array.from({ length: k }, (_, j) => L.reduce((s, q) => s + q.x[j], 0) / L.length); this.s = this.m.map((m, j) => Math.sqrt(L.reduce((s, q) => s + (q.x[j] - m) ** 2, 0) / L.length) || 1); this.Z = L.map((q) => this.norm(q.x)); }
  norm(x) { return x.map((v, j) => (v - this.m[j]) / this.s[j]); }
  abstand(a, b) { let s = 0; for (let j = 0; j < a.length; j++) s += (a[j] - b[j]) ** 2; return Math.sqrt(s / a.length); }
  nah(x, ohne = null) { const z = this.norm(x); return this.Z.map((q, i) => [this.abstand(z, q), i]).filter(([, i]) => ohne === null || this.L[i].gruppe !== ohne).sort((a, b) => a[0] - b[0] || a[1] - b[1]); }
  /** Mittlerer Vorteil der k nächsten */
  k(x, k = 5, ohne = null) { const N = this.nah(x, ohne).slice(0, k); return N.reduce((s, [, i]) => s + this.L[i].d, 0) / (N.length || 1); }
  /** Mittlerer Vorteil im Umkreis r; niemand da: null */
  umkreis(x, r, ohne = null) { const N = this.nah(x, ohne).filter(([d]) => d <= r); return N.length ? N.reduce((s, [, i]) => s + this.L[i].d, 0) / N.length : null; }
  /** Wie weit trägt ein Vorteil von Aufgabe zu Aufgabe? NLE_TOE 4.1 über den Abständen der Merkmale */
  reichweite(dr = 0.15) { return reichweite(paarung(this.L.map((q, i) => ({ x: this.Z[i], d: q.d })), (a, b) => this.abstand(a, b), { dr, klassen: 24 })); }
}
/**
 * Sucht den Ausdruck, der am besten gesagt hätte, wann Erfahrung hilft (größer als null: mit). Gewählt wird auf den einen Familien, bestätigt auf den anderen
 * @returns {{ regel, lernen, bestaetigt, geprueft }}
 */
export function sucheRegel(L, { budget = 6e7, hoechst = 40 } = {}) {
  const G = [...new Set(L.map((q) => q.gruppe))], A = L.filter((q) => G.indexOf(q.gruppe) % 2 === 0), B = L.filter((q) => G.indexOf(q.gruppe) % 2), S = new Suche({ k: A.length, ein: A[0].x.map((_, j) => ({ typ: 'z', werte: A.map((q) => q.x[j]) })), aus: null, budget, konst: [0, 1, 2, 0.5, 0.25], ops: ['plus', 'minus', 'mal', 'durch', 'klein2', 'gross2', 'kleiner', 'und', 'oder', 'nicht'] }), T = []; let geprueft = 0; const wert = (d) => { let s = 0; for (let i = 0; i < A.length; i++) if (d[i] > 1e-9) s += A[i].d; return s; }; S.beiNeu = (e) => { if (e.typ !== 'z' && e.typ !== 'b') return; geprueft++; T.push({ e, w: wert(e.d) - e.c * 0.15 }); if (T.length > 4000) { T.sort((a, b) => b.w - a.w); T.length = 400; } }; S.blaetter(); S.vorwaerts(7); T.sort((a, b) => b.w - a.w); let best = null; const bw = (t) => { const f = funktion(t); let s = 0; for (const q of B) { const v = f(q.x); if (v > 1e-9) s += q.d; } return s; };
  const immer = { regel: 1, lernen: A.reduce((s, q) => s + q.d, 0), bestaetigt: B.reduce((s, q) => s + q.d, 0) }; for (const x of T.slice(0, hoechst)) { const t = S.term(x.e), b = bw(t), w = x.w + b; if (!best || w > best.w) best = { regel: t, lernen: wert(x.e.d), bestaetigt: b, w }; } return { ...(best && best.bestaetigt > immer.bestaetigt && best.lernen > immer.lernen ? best : immer), beste: best, immer, geprueft };
}
