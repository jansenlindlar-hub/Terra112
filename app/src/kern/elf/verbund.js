// Verbinden in Gedanken: Aus zwei kleinen Wirkungen entsteht eine neue. Reines Rechnen, keine Welt nötig. Was hier herauskommt, ist eine Fantasie, bis es jemand draußen beobachtet hat.
// Ein Teil ist { n, rest, f, Y }: n Lagen, f[r] die Wirkung seiner r-ten Rolle auf die Lagen, rest die Wirkung aller übrigen Ereignisse, Y was es in jeder Lage zeigt (0 oder 1). Lage 0 ist der Anfang.
import { kleinst } from '../neun/geraet9.js';
export const KOPPLUNG = ['neben', 'kette', 'tor', 'sperre', 'zurueck'], AUSGANG = ['zweite', 'und', 'oder', 'verschieden'], TEILUNG = ['getrennt', 'gleicher Auslöser', 'gemeinsames Löschen'];
/** Naturgesetze, die in einer Welt anders sein können, als man denkt. wann: Wann löst das erste Teil das zweite aus? sieht: Gilt für ein Tor der neue oder noch der alte Stand des ersten Teils? */
export const GESETZE = ['an', 'aus', 'solange'].flatMap((wann) => ['neu', 'alt'].map((sieht) => ({ wann, sieht }))), GEWOHNT = GESETZE[0];
/**
 * Ein Schritt des Verbunds. a, b: Lagen der beiden Teile; p, q: Rolle dieses Ereignisses in A und B (−1: keine)
 * kette: B lebt in der Zeit von A, es rückt nur weiter, wenn A auslöst. tor: B bewegt sich nur, solange A an ist. sperre: nur, solange A aus ist. zurueck: A setzt B auf Anfang
 */
export function schritt(A, B, art, G, a, b, p, q) {
  const a2 = p < 0 ? A.rest[a] : A.f[p][a], loest = G.wann === 'an' ? A.Y[a2] && !A.Y[a] : G.wann === 'aus' ? !A.Y[a2] && A.Y[a] : A.Y[a2], an = G.sieht === 'neu' ? A.Y[a2] : A.Y[a], direkt = () => (q < 0 ? B.rest[b] : B.f[q][b]);
  return [a2, art === 'neben' ? direkt() : art === 'kette' ? (loest ? B.f[0][b] : q > 0 ? B.f[q][b] : b) : art === 'tor' ? (an ? direkt() : b) : art === 'sperre' ? (an ? b : direkt()) : loest ? 0 : direkt()];
}
const zeigt = (o, x, y) => (o === 'zweite' ? y : o === 'und' ? x & y : o === 'oder' ? x | y : x ^ y);
/** Welche Ereignisse welche Rolle spielen. Vier Ereignisse genügen für zwei Teile mit je zwei Rollen; null, wenn es nicht passt */
export function rollenplan(A, B, art, teilung, k = 4) { const na = A.f.length, nb = B.f.length, P = new Array(k).fill(-1), Q = new Array(k).fill(-1); for (let i = 0; i < na; i++) P[i] = i; let frei = na; for (let j = art === 'kette' ? 1 : 0; j < nb; j++) { if (teilung === 'gleicher Auslöser' && j === 0) { Q[0] = 0; continue; } if (teilung === 'gemeinsames Löschen' && j === 1 && na > 1) { Q[1] = 1; continue; } if (frei >= k) return null; Q[frei++] = j; } return [P, Q]; }
/** Der ganze Verbund als kleinste Maschine über k Ereignissen. konto zahlt je Übergang */
export function verbinde(A, B, art, ausgang, teilung, G = GEWOHNT, k = 4, konto = null) {
  const R = rollenplan(A, B, art, teilung, k); if (!R) return null; const [P, Q] = R, nr = new Map([[0, 0]]), L = [0], D = [], Y = []; for (let i = 0; i < L.length; i++) { const a = Math.floor(L[i] / B.n), b = L[i] % B.n; Y.push(zeigt(ausgang, A.Y[a], B.Y[b])); D.push(P.map((p, x) => { const [a2, b2] = schritt(A, B, art, G, a, b, p, Q[x]), s = a2 * B.n + b2; if (!nr.has(s)) { nr.set(s, L.length); L.push(s); } return nr.get(s); })); } konto?.zahle(L.length * k * 2, 'verbinden'); return kleinst({ k, D, Y });
}
/** Ein einzelnes Teil als Maschine */
export const allein = (A, k = 4) => kleinst({ k, D: Array.from({ length: A.n }, (_, s) => Array.from({ length: k }, (_, x) => (x < A.f.length ? A.f[x][s] : A.rest[s]))), Y: [...A.Y] });
/** Eine Maschine wieder als Teil lesen: Ihre Ereignisse werden Rollen, das häufigste wird zum Rest. So kann auch ein Verbund Teil eines größeren werden */
export function alsTeil(M) { const S = Array.from({ length: M.k }, (_, x) => M.D.map((z) => z[x])), W = new Map(); S.forEach((f, x) => { const w = f.join(); (W.get(w) || W.set(w, []).get(w)).push(x); }); const O = [...W.values()].sort((p, q) => q.length - p.length || (S[q[0]].every((t, i) => t === i) ? 1 : 0) - (S[p[0]].every((t, i) => t === i) ? 1 : 0) || p[0] - q[0]), rest = O[0]; const f = O.slice(1).flatMap((L) => L.map((x) => S[x])); return { n: M.D.length, rest: S[rest[0]], f: f.length ? f : [S[rest[0]]], Y: M.Y.map(Number) }; }
const PERM = new Map(); export function vertauschungen(k) { if (!PERM.has(k)) { const O = [], geh = (P) => { if (P.length === k) { O.push(P); return; } for (let x = 0; x < k; x++) if (!P.includes(x)) geh([...P, x]); }; geh([]); PERM.set(k, O); } return PERM.get(k); }
/**
 * Der Spiegel für Erfindungen: dieselbe Wirkung unter anderen Namen ergibt denselben Text. Gleich heißt hier wirklich gleich, denn verglichen wird die kleinste Maschine über alle Vertauschungen der Ereignisse und mit umgekehrter Anzeige
 */
export function kanon(M, konto = null) { const n = M.D.length, k = M.k; let best = null; for (const P of vertauschungen(k)) { const nr = new Int16Array(n).fill(-1), L = [0]; nr[0] = 0; const Z = []; for (let i = 0; i < L.length; i++) for (const x of P) { const t = M.D[L[i]][x]; if (nr[t] < 0) { nr[t] = L.length; L.push(t); } Z.push(nr[t]); } const s = Z.map((v) => v.toString(36)).join(''); const y = L.map((q) => +!!M.Y[q]).join(''), u = L.map((q) => +!M.Y[q]).join(''), w = `${s}|${y < u ? y : u}`; if (best === null || w < best) best = w; } konto?.zahle(vertauschungen(k).length * n * k, 'spiegeln'); return best; }
/** Text aus dem Spiegel zurück zur Maschine */
export function ausKanon(w, k = 4) { const [s, y] = w.split('|'), n = s.length / k; return { k, D: Array.from({ length: n }, (_, i) => Array.from({ length: k }, (_, x) => parseInt(s[i * k + x], 36))), Y: [...y].map(Number) }; }
/** Platz in Byte: je Übergang so viele Bit, wie die Lagen brauchen, je Lage ein Bit für die Anzeige, ein Byte Kopf */
export const byteForm = (w, k = 4) => { const n = w.indexOf('|') / k; return 1 + Math.ceil((n * k * Math.max(1, Math.ceil(Math.log2(n))) + n) / 8); };
