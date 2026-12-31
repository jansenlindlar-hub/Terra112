// Erfinden: aus vorhandenen Bausteinen neue machen.
//
// Es gibt wenige Arten, zwei Gedächtnisse zu verbinden, und sie kommen in jedem Fach vor: Das eine öffnet das andere (ein Schlüssel, ein Katalysator, eine Voraussetzung), das eine löst das andere aus (ein Übertrag, ein Dominostein),
// das eine vertauscht, was die Tasten des anderen bedeuten (ein Spiegel, ein Rollentausch), oder beide hören auf dieselbe Taste. Dazu kommen kleine Umbauten an einem einzelnen: anders hinsehen, woanders anfangen, zwei Tasten für
// dieselbe Rolle. Alles, was dabei entsteht, ist wieder ein Baustein mit höchstens sechzehn Lagen und kann selbst wieder verbunden werden.
//
// Die Verbindungen sind von mir programmiert. Welche Teile womit verbunden werden, was davon trägt und was in die Bibliothek kommt, entscheidet GENESIS an ihren eigenen ungelösten Fällen. Jede Erfindung behält ihre Bauanleitung:
//   { op, a, b, x }     op: Verbindung · a, b: Nummern der Teile · x: Stelle (Rollen, Werte)
import { HOECHSTE_LAGEN, abdruck, klein, vertauschbar } from './bibliothek.js';

const eins = (m) => [...Array(m.n).keys()];
/** Baut eine Maschine aus Zustandspaaren. schritt(rolle, x, y) → [x', y'] · uhr(x, y) → [x', y'] | null · sicht(x, y) */
function paar(A, B, rollen, schritt, uhr, sicht, hoechst = HOECHSTE_LAGEN) {
  const Q = [[A.s0, B.s0]], nr = new Map([[A.s0 * 64 + B.s0, 0]]), F = rollen + (uhr ? 1 : 0), T = Array.from({ length: F }, () => []); for (let i = 0; i < Q.length; i++) for (let f = 0; f < F; f++) { const [x, y] = f < rollen ? schritt(f, Q[i][0], Q[i][1]) : uhr(Q[i][0], Q[i][1]), s = x * 64 + y; let t = nr.get(s); if (t === undefined) { if (Q.length >= hoechst) return null; t = Q.length; nr.set(s, t); Q.push([x, y]); } T[f].push(t); }
  const m = klein({ n: Q.length, s0: 0, R: T.slice(0, rollen), sonst: uhr ? T[rollen] : null, aus: Q.map(([x, y]) => sicht(x, y)) }); return m.c < 2 || m.n < 2 ? null : m;
}
const laeuft = (M) => (s) => (M.sonst ? M.sonst[s] : s);
/** Was man von beiden sieht. 0 nur B · 1 verschieden · 2 beide · 3 beides nebeneinander · [4, v] B, aber verdeckt, solange A die Ansicht v zeigt */
const SICHTEN = { verschieden: (A, B) => (A.c > 2 || B.c > 2 ? null : (x, y) => (A.aus[x] !== B.aus[y] ? 1 : 0)), beide: (A, B) => (A.c > 2 || B.c > 2 ? null : (x, y) => (A.aus[x] && B.aus[y] ? 1 : 0)), nebeneinander: (A, B) => (A.c * B.c > 9 ? null : (x, y) => A.aus[x] * B.c + B.aus[y]) };
const sichtFn = (A, B, w) => (w === 0 ? (x, y) => B.aus[y] : w === 1 ? SICHTEN.verschieden(A, B) : w === 2 ? SICHTEN.beide(A, B) : w === 3 ? SICHTEN.nebeneinander(A, B) : (x, y) => (A.aus[x] === w - 4 ? 0 : 1 + B.aus[y]));
const sichtListe = (A, allein) => [...(allein ? [0] : []), 1, 2, 3, ...Array.from({ length: Math.min(3, A.c) }, (_, v) => 4 + v)];
/** Jede Verbindung sagt, welche Stellen sie hat und was dabei herauskommt. Die letzte Zahl jeder Stelle ist die Ansicht. Rollen der neuen Maschine: erst die von A, dann die übrigen von B */
export const VERBINDUNGEN = {
  /** Rolle r von B wirkt nur, wenn A gerade die Ansicht v zeigt */
  öffnet: { stellen: (A, B) => B.R.flatMap((_, r) => Array.from({ length: A.c }, (_, v) => v).flatMap((v) => sichtListe(A, true).map((w) => [r, v, w]))), baue: (A, B, [r, v, w]) => { const g = sichtFn(A, B, w); if (!g) return null; const na = A.R.length, ua = laeuft(A), ub = laeuft(B), u = A.sonst || B.sonst; return paar(A, B, na + B.R.length, (f, x, y) => (f < na ? [A.R[f][x], ub(y)] : [ua(x), f - na === r && A.aus[x] !== v ? ub(y) : B.R[f - na][y]]), u ? (x, y) => [ua(x), ub(y)] : null, g); } },
  /** Sobald A die Ansicht v erreicht, wirkt das auf B wie Rolle r. Diese Rolle hat dann keine eigene Taste mehr */
  'löst aus': { stellen: (A, B) => B.R.flatMap((_, r) => Array.from({ length: A.c }, (_, v) => v).flatMap((v) => sichtListe(A, true).map((w) => [r, v, w]))), baue: (A, B, [r, v, w]) => { const g = sichtFn(A, B, w); if (!g) return null; const na = A.R.length, ub = laeuft(B), ua = laeuft(A), O = B.R.map((_, i) => i).filter((i) => i !== r), an = (x, x1, y) => (A.aus[x1] === v && (A.aus[x] !== v || x1 !== x) ? B.R[r][y] : y), u = A.sonst || B.sonst; return paar(A, B, na + O.length, (f, x, y) => { if (f < na) { const x1 = A.R[f][x]; return [x1, an(x, x1, ub(y))]; } const x1 = ua(x); return [x1, an(x, x1, B.R[O[f - na]][y])]; }, u ? (x, y) => { const x1 = ua(x); return [x1, an(x, x1, ub(y))]; } : null, g); } },
  /** Zeigt A die Ansicht v, tauschen zwei Rollen von B ihre Bedeutung */
  vertauscht: { stellen: (A, B) => { const L = []; for (let i = 0; i < B.R.length; i++) for (let j = i + 1; j < B.R.length; j++) for (let v = 0; v < A.c; v++) for (const w of [0, 3]) L.push([i, j, v, w]); return L; }, baue: (A, B, [i, j, v, w]) => { const g = sichtFn(A, B, w); if (!g) return null; const na = A.R.length, ua = laeuft(A), ub = laeuft(B), u = A.sonst || B.sonst; return paar(A, B, na + B.R.length, (f, x, y) => { if (f < na) return [A.R[f][x], ub(y)]; let h = f - na; if (A.aus[x] === v) h = h === i ? j : h === j ? i : h; return [ua(x), B.R[h][y]]; }, u ? (x, y) => [ua(x), ub(y)] : null, g); } },
  /** Eine Taste treibt beide an: Rolle p von A und Rolle r von B; r = −1: jede Taste von B treibt auch p von A */
  'dieselbe Taste': { stellen: (A, B) => A.R.flatMap((_, p) => [...(B.R.length > 1 ? [-1] : []), ...B.R.keys()].flatMap((r) => sichtListe(A, false).map((w) => [p, r, w]))), baue: (A, B, [p, r, w]) => { const g = sichtFn(A, B, w); if (!g) return null; const na = A.R.length, ua = laeuft(A), ub = laeuft(B), u = A.sonst || B.sonst; if (r < 0) { const OA = A.R.map((_, i) => i).filter((i) => i !== p); return paar(A, B, OA.length + B.R.length, (f, x, y) => (f < OA.length ? [A.R[OA[f]][x], ub(y)] : [A.R[p][x], B.R[f - OA.length][y]]), u ? (x, y) => [ua(x), ub(y)] : null, g); } const O = B.R.map((_, i) => i).filter((i) => i !== r); return paar(A, B, na + O.length, (f, x, y) => (f < na ? [A.R[f][x], f === p ? B.R[r][y] : ub(y)] : [ua(x), B.R[O[f - na]][y]]), u ? (x, y) => [ua(x), ub(y)] : null, g); } },
  /** Beide nebeneinander, jede mit eigenen Tasten */
  zusammen: { stellen: (A) => sichtListe(A, false).map((w) => [w]), baue: (A, B, [w]) => { const g = sichtFn(A, B, w); if (!g) return null; const na = A.R.length, ua = laeuft(A), ub = laeuft(B), u = A.sonst || B.sonst; return paar(A, B, na + B.R.length, (f, x, y) => (f < na ? [A.R[f][x], ub(y)] : [ua(x), B.R[f - na][y]]), u ? (x, y) => [ua(x), ub(y)] : null, g); } },
};
/** Umbauten an einer einzelnen Maschine */
export const UMBAUTEN = {
  /** Nur noch sehen, ob es gerade v ist */
  'nur ob': { stellen: (A) => (A.c > 2 ? Array.from({ length: A.c }, (_, v) => [v]) : []), baue: (A, [v]) => klein({ ...A, aus: A.aus.map((x) => (x === v ? 1 : 0)) }) },
  /** Ab einem Wert: genug oder nicht */
  'ab': { stellen: (A) => Array.from({ length: Math.max(0, A.c - 2) }, (_, v) => [v + 1]), baue: (A, [v]) => klein({ ...A, aus: A.aus.map((x) => (x >= v ? 1 : 0)) }) },
  /** Beginnt in einer anderen Lage */
  'beginnt bei': { stellen: (A) => eins(A).slice(1).map((s) => [s]), baue: (A, [s]) => klein({ ...A, s0: s }) },
  /** Zwei Tasten spielen dieselbe Rolle */
  'zwei Tasten für': { stellen: (A) => (A.R.length < 4 ? A.R.map((_, r) => [r]) : []), baue: (A, [r]) => klein({ ...A, R: [...A.R, A.R[r].slice()] }) },
  /** Eine Rolle fällt weg */
  'ohne Rolle': { stellen: (A) => (A.R.length > 1 ? A.R.map((_, r) => [r]) : []), baue: (A, [r]) => klein({ ...A, R: A.R.filter((_, i) => i !== r) }) },
  /** Rückkopplung: Eine Rolle wirkt nur, wenn die eigene Ansicht gerade v ist (oder gerade nicht) */
  'nur wenn selbst': { stellen: (A) => (A.c <= 5 ? A.R.flatMap((_, r) => Array.from({ length: A.c }, (_, v) => v).flatMap((v) => [[r, v, 1], [r, v, 0]])) : []), baue: (A, [r, v, ja]) => klein({ ...A, R: A.R.map((R, i) => (i === r ? R.map((t, s) => ((A.aus[s] === v ? 1 : 0) === ja ? t : s)) : R)) }) },
  /** Man sieht alles, was im Inneren vorgeht */
  'alles zu sehen': { stellen: (A) => (A.c < A.n && A.n <= 9 ? [[]] : []), baue: (A) => klein({ ...A, aus: eins(A) }) },
  /** Eine Taste, bei der die Zeit stehen bleibt: Was von allein läuft, läuft dann nicht */
  'hält die Uhr an': { stellen: (A) => (A.sonst && A.R.length < 4 ? [[1], [2]].filter(([n]) => A.R.length + n < 5) : []), baue: (A, [n]) => klein({ ...A, R: [...A.R, ...Array.from({ length: n }, () => eins(A))] }) },
  /** Was sonst von allein läuft, braucht jetzt eine Taste */
  'von Hand': { stellen: (A) => (A.sonst && A.R.length < 4 ? [[]] : []), baue: (A) => klein({ ...A, R: [...A.R, A.sonst], sonst: null }) },
};
const gut = (m, hoechst) => m && m.c >= 2 && m.n >= 2 && m.n <= hoechst && m.R.length <= 5 && (m.R.length || m.sonst) && m.R.every((R) => m.sonst || R.some((t, s) => t !== s));
/** Baut nach Anleitung. teile(nr) → Maschine */
export function nachAnleitung(x, teile) { const A = teile(x.a); if (x.op in UMBAUTEN) return UMBAUTEN[x.op].baue(A, x.x); return VERBINDUNGEN[x.op].baue(A, teile(x.b), x.x); }
/**
 * Zählt auf, was sich aus A (und B) machen lässt. preis: Bit der Anleitung, dazu kommen die Preise der Teile.
 * @yields {{ m, bau: { op, a, b, x }, bit }}
 */
export function* umbauten(A, nr, hoechst = 12) { for (const [op, U] of Object.entries(UMBAUTEN)) { const S = U.stellen(A); for (const x of S) { const m = U.baue(A, x); if (gut(m, hoechst)) yield { m, bau: { op, a: nr, b: null, x }, bit: 2.6 + Math.log2(S.length) }; } } }
export function* verbindungen(A, a, B, b, hoechst = 12, nur = null) { for (const [op, V] of Object.entries(VERBINDUNGEN)) { if (nur && !nur.includes(op)) continue; const S = V.stellen(A, B); for (const x of S) { const m = V.baue(A, B, x); if (gut(m, hoechst)) yield { m, bau: { op, a, b, x }, bit: 2.6 + Math.log2(S.length) }; } } }
/** Sammelt verschiedene Maschinen mit ihrem Fingerabdruck. Gleiches Verhalten zählt einmal, behalten wird die kürzeste Anleitung */
export class Sammlung {
  constructor(M = []) { this.M = []; this.nach = new Map(); for (const m of M) this.dazu(m, null, m.preis ?? 0); }
  dazu(m, bau, preis) { const s = abdruck(m), i = this.nach.get(s); if (i !== undefined) { const x = this.M[i]; if (preis < x.preis - 1e-9) { x.preis = preis; if (bau) x.bau = bau; } return [i, false]; } const nr = this.M.length; this.nach.set(s, nr); this.M.push({ ...m, nr, bau, preis, v: m.v || vertauschbar(m) }); return [nr, true]; }
}
