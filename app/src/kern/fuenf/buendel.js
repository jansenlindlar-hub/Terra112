// Bündel: Sätze, die zusammen eine ganze Maschine bauen.
//
// Ein einzelner Satz füllt eine Lücke. Einige zusammen legen alles fest: ◻1 ◻1 = · und ◻2 ◻1 = ◻1 ◻2 und ◻2 ◻2 ◻2 = · ergeben genau sechs Lagen. Gebaut wird durch Aufzählen: Von der Anfangslage aus bekommt jede Taste eine
// Folgelage; sagen zwei Seiten eines Satzes dasselbe, fallen ihre Lagen zusammen (Todd und Coxeter, 1936, hier für Folgen von Tasten statt für Gruppen). Bleibt es endlich, ist das Bündel ein fertiger, ausführbarer Baustein.
//
// GENESIS geht den umgekehrten Weg: Sie nimmt Maschinen, die sie in ihren Leben selbst gefunden hat, und sucht das kürzeste Bündel, das genau diese Maschine baut. Mit anderen Zahlen an den freien Stellen, mit einem
// ausgetauschten Satz oder aus zwei Bündeln zusammen entstehen Maschinen, die sie noch nie gesehen hat. Welche davon etwas taugen, zeigen wieder nur ihre eigenen Leben.
//
//   Bündel     { r: Rollen, S: [[linke Seite, rechte Seite], …], H: [[…]] }   Rollen statt Tasten. S gilt in jeder Lage, H nur am Anfang („Gleich zu Beginn bewirkt B nichts“)
//   Schablone  dasselbe mit freien Zahlen: Aus ◻1 ◻1 ◻1 = · wird „◻1 n-mal = ·“
import { HOECHSTE_LAGEN, abdruck, klein, vertauschbar } from './bibliothek.js';
import { Blatt, alleSaetze, satzDeutsch, verteilungen } from './saetze.js';
export const BAUZEICHEN = 12, PLATZ = 72;
/** Zählt die Lagen eines Bündels auf. @returns {{ n, R: [[Folgelage je Lage] je Rolle], arbeit }} oder null, wenn es nicht endlich klein bleibt */
export function baueBuendel({ r, S, H = [] }, hoechst = HOECHSTE_LAGEN - 1) {
  const D = [], P = []; let lebend = 0, arbeit = 0; const neu = () => { D.push(new Int16Array(r).fill(-1)); P.push(P.length); lebend++; return P.length - 1; }, find = (x) => { while (P[x] !== x) x = P[x] = P[P[x]]; return x; };
  const vereine = (a, b) => { const Q = [[a, b]]; while (Q.length) { let [x, y] = Q.pop(); x = find(x); y = find(y); if (x === y) continue; if (y < x) [x, y] = [y, x]; P[y] = x; lebend--; arbeit += r; for (let i = 0; i < r; i++) { const u = D[x][i], v = D[y][i]; if (v < 0) continue; if (u < 0) D[x][i] = v; else Q.push([u, v]); } } };
  const geh = (s, w) => { for (const a of w) { s = find(s); let t = D[s][a]; if (t < 0) { if (P.length >= PLATZ * 6 || lebend > PLATZ) return -1; t = neu(); D[s][a] = t; } s = find(t); arbeit++; } return s; };
  neu(); for (const [u, v] of H) { const a = geh(0, u), b = geh(0, v); if (a < 0 || b < 0) return null; if (a !== b) vereine(a, b); }
  for (let i = 0; i < P.length; i++) { if (find(i) !== i) continue; for (const [u, v] of S) { if (find(i) !== i) break; const a = geh(i, u), b = geh(i, v); if (a < 0 || b < 0) return null; if (a !== b) vereine(a, b); } if (find(i) !== i) continue; for (let a = 0; a < r; a++) if (D[i][a] < 0 && geh(i, [a]) < 0) return null; }
  // Nachprüfen, bis jeder Satz an jeder Lage gilt
  for (let mal = 0; mal < 20; mal++) { let gut = true; for (let i = 0; i < P.length; i++) { if (find(i) !== i) continue; for (const [u, v] of S) { const a = geh(i, u), b = geh(i, v); if (a < 0 || b < 0) return null; if (find(a) !== find(b)) { vereine(a, b); gut = false; } } } for (const [u, v] of H) { const a = geh(0, u), b = geh(0, v); if (a < 0 || b < 0) return null; if (find(a) !== find(b)) { vereine(a, b); gut = false; } } if (gut) break; } if (lebend > hoechst) return null;
  const nr = new Map([[find(0), 0]]), Q = [find(0)], R = Array.from({ length: r }, () => []); for (const s of Q) for (let a = 0; a < r; a++) { const t = find(D[s][a]); if (!nr.has(t)) { nr.set(t, Q.length); Q.push(t); } R[a].push(nr.get(t)); } return { n: Q.length, R, arbeit };
}
const L2 = Math.log2, laengeS = ([u, v], r) => 2 + (u.length + v.length) * (r > 1 ? L2(r) : 0.6) + L2(1 + u.length) + L2(1 + v.length);
export const laengeB = (B) => 2 + B.S.reduce((s, x) => s + laengeS(x, B.r), 0) + (B.H || []).reduce((s, x) => s + laengeS(x, B.r) + 0.5, 0);
/** Aus einer eigenen Tafel die Rollen: Tasten, die irgendwo etwas bewirken. Was sie nie ausprobiert hat, bleibt offen */
export function rollenAus(B) { const R = []; for (let a = 0; a < B.k; a++) { let w = false; for (let s = 0; s < B.n; s++) { const t = B.D[s * B.k + a]; if (t >= 0 && t !== s) w = true; } if (w) R.push(a); } return R; }
/** Passt die gebaute Maschine zu allem, was die Tafel weiß? */
function passtZu(m, B, Ro) { if (m.n < 2) return false; const zu = new Int16Array(B.n).fill(-1), da = new Set([0]); zu[0] = 0; const Q = [0]; for (const s of Q) for (let j = 0; j < Ro.length; j++) { const t = B.D[s * B.k + Ro[j]]; if (t < 0) continue; const x = m.R[j][zu[s]]; if (zu[t] < 0) { if (da.has(x)) return false; zu[t] = x; da.add(x); Q.push(t); } else if (zu[t] !== x) return false; } return m.n <= B.n + 2; }
/**
 * Das kürzeste Bündel, das genau diese Maschine baut. Am Anfang steht alles darin: jeder kurze Satz, der überall gilt, und jeder Übergang als Satz vom Anfang aus. Dann fliegt heraus, was schon aus dem Rest folgt, zuerst das,
 * was nur am Anfang gilt.
 * Kennt sie höchstens luecken Übergänge noch nicht, müssen sie aus den übrigen Sätzen folgen; sonst gibt es kein Bündel
 * @returns {{ r, S, H, n, R, bit, Ro }} oder null
 */
export function buendelVon(B, { uhr = { n: 0 }, hoechst = 5, viele = 26, luecken = 4 } = {}) {
  const Ro = rollenAus(B), r = Ro.length, k = B.k; if (!r || r > hoechst || B.n < 2 || B.n > HOECHSTE_LAGEN - 1) return null; const W = Array(B.n).fill(null), H = [], a0 = B.arbeit; let offen = 0; W[0] = []; const Q = [0]; for (const s of Q) for (let j = 0; j < r; j++) { const t = B.D[s * k + Ro[j]]; if (t < 0) { if (++offen > luecken) return null; continue; } if (!W[t]) { W[t] = [...W[s], j]; Q.push(t); } else H.push([[...W[s], j], W[t]]); }
  let S = []; for (const x of alleSaetze()) { if (x.s > r) continue; for (const T of verteilungen(r, x.s)) { const c = B.pruefe(x, T.map((i) => Ro[i])); if (c === B.n || (offen && c >= Math.max(2, B.n - 2))) S.push([x.u.map((i) => T[i]), x.v.map((i) => T[i])]); } } uhr.n += B.arbeit - a0; const w = (x) => laengeS(x, r); S.sort((a, b) => w(a) - w(b)); S.length = Math.min(S.length, viele); let HH = H.sort((a, b) => w(b) - w(a)); const gut = (S1, H1) => { const m = baueBuendel({ r, S: S1, H: H1 }); uhr.n += m?.arbeit || PLATZ * 10; return m && m.n === Q.length ? m : null; }; let m = gut(S, HH); if (!m || !passtZu(m, B, Ro)) return null;
  for (let i = 0; i < HH.length;) { const T = HH.filter((_, j) => j !== i), y = gut(S, T); if (y) { HH = T; m = y; } else i++; } for (let i = S.length - 1; i >= 0; i--) { const T = S.filter((_, j) => j !== i), y = gut(T, HH); if (y) { S = T; m = y; } } for (let i = 0; i < HH.length;) { const T = HH.filter((_, j) => j !== i), y = gut(S, T); if (y) { HH = T; m = y; } else i++; } return { r, S, H: HH, n: m.n, R: m.R, bit: laengeB({ r, S, H: HH }), Ro };
}
/** Freie Zahlen: Sätze über eine einzige Taste werden zu [Rolle, Länge des Kreises, Anlauf]; alles andere bleibt */
export function schabloneVon({ r, S, H = [] }) { const frei = [], fest = []; for (const [u, v] of S) if (u.every((a) => a === u[0]) && v.every((a) => a === u[0])) frei.push([u[0], u.length - v.length, v.length]); else fest.push([u, v]); let best = null; for (const T of verteilungen(r, r)) { const um = (w) => w.map((a) => T[a]), F = frei.map(([a, p, m]) => [T[a], p, m]).sort((a, b) => a[0] - b[0]), X = fest.map(([u, v]) => { u = um(u); v = um(v); return v.length > u.length || (v.length === u.length && v.join() < u.join()) ? [v, u] : [u, v]; }).sort((a, b) => a[0].length - b[0].length || (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)), Y = H.map(([u, v]) => [um(u), um(v)]).sort((a, b) => a[0].length - b[0].length || (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)), s = JSON.stringify([r, F.map((f) => [f[0], f[2] ? 1 : 0]), X, Y]); if (!best || s < best.s) best = { s, r, frei: F, fest: X, H: Y }; } return best; }
/** Setzt Zahlen in eine Schablone ein */
export const fuelleSchablone = (T, Z) => ({ r: T.r, S: [...T.frei.map(([a, p, m], i) => { const [p1, m1] = Z?.[i] || [p, m]; return [Array(p1 + m1).fill(a), Array(m1).fill(a)]; }), ...T.fest], H: T.H });
/** Aus einem Bündel wird ein Baustein für den Mitlauf. Zu sehen ist jede Lage für sich; was welche Taste dort zeigt, muss das Leben sagen */
export function alsBaustein(B, preis, x = {}) { const m = baueBuendel(B, BAUZEICHEN); if (!m || m.n < 2) return null; const M = { n: m.n, s0: 0, R: m.R, sonst: null, aus: Array.from({ length: m.n }, (_, i) => i), c: m.n }; return { ...M, preis, v: vertauschbar(M), abdruck: abdruck(M), buendel: B, ...x }; }
export function buendelDeutsch(B, N = ['A', 'B', 'C', 'D', 'E']) { return [...B.S.map((x) => [x, '']), ...(B.H || []).map((x) => [x, 'Gleich zu Beginn: '])].map(([[u, v], davor]) => { const nr = new Map(), f = (w) => w.map((a) => { if (!nr.has(a)) nr.set(a, nr.size); return nr.get(a); }), a = f(u), b = f(v), Na = [...nr.keys()].map((i) => N[i]); return davor + satzDeutsch({ u: a, v: b, s: nr.size }, Na); }); }
export { Blatt, klein };
