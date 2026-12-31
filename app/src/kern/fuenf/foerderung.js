// Förderung: Welche Idee verdient noch eine Chance, auch wenn sie bisher nichts brachte?
//
// Statt eine Idee nach der anderen allein gegen den Stand zu prüfen, bekommt jede in der Hälfte aller Leben einen Platz, in zufälliger Gesellschaft. So sagt jedes Leben etwas über alle Ideen zugleich, und man sieht auch, was
// allein schadet und zusammen hilft (der Gedanke des faktoriellen Versuchs, R. A. Fisher 1935). Aus denselben Zahlen arbeiten sechs Rollen:
//   Entdecken      Wer löst Fragen, an denen in demselben Leben sonst alle scheitern?
//   Kombinieren    Welcher Partner hebt, was einer allein nicht bringt?
//   Verteidigen    Gibt es ein sichtbares Merkmal der Welt, bei dem die Idee trägt?
//   Fördern        Wo bringt die nächste Portion Leben vermutlich am meisten? Mit ihr kommt eine von drei Hilfen: weitersuchen, ein Partner, ein eigenes Einsatzgebiet
//   Widerlegen     Neue Leben, vorher festgelegt, ab wann die Vermutung als gescheitert gilt
//   Zurückblicken  Wie weit lagen frühere Einschätzungen daneben, und in welche Richtung?
//
// Von mir: die Rechnung und die Rollen. Von GENESIS: welche Idee, welche Hilfe, wann Schluss ist, und die Zahlen ihrer eigenen Förderregel, gelernt an Ideen, deren Ausgang sie inzwischen kennt.
import { zufall } from '../sprache.js';
/** Zerlegt A = L·Lᵀ und löst A·x = b; dazu die Diagonale der Umkehrung und beliebige Streuungen */
export class Loeser { constructor(A, n) { this.n = n; const L = (this.L = Float64Array.from(A)); for (let j = 0; j < n; j++) { let d = L[j * n + j]; for (let k = 0; k < j; k++) d -= L[j * n + k] ** 2; d = Math.sqrt(Math.max(1e-12, d)); L[j * n + j] = d; for (let i = j + 1; i < n; i++) { let s = L[i * n + j]; for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]; L[i * n + j] = s / d; } } }
  vor(b) { const { n, L } = this, y = Float64Array.from(b); for (let i = 0; i < n; i++) { let s = y[i]; for (let k = 0; k < i; k++) s -= L[i * n + k] * y[k]; y[i] = s / L[i * n + i]; } return y; }
  zurueck(y) { const { n, L } = this, x = Float64Array.from(y); for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let k = i + 1; k < n; k++) s -= L[k * n + i] * x[k]; x[i] = s / L[i * n + i]; } return x; }
  loese(b) { return this.zurueck(this.vor(b)); }
  /** cᵀ·A⁻¹·c */
  streuung(c) { const y = this.vor(c); let s = 0; for (const v of y) s += v * v; return s; } }
/**
 * Schätzt aus allen Leben die Wirkung jeder Idee und jedes Paars. D: [{ an: Bitmaske, leben: Kennung, q }]
 * @returns {{ n, wirkung(an, statt) → [Mittel, Streuung], einzel: [[Mittel, Streuung]], paar(i, j) }} in Punkten
 */
export function schaetzeWirkung(D, n, { t1 = 1.2, t2 = 0.8 } = {}) {
  const P = n + (n * (n - 1)) / 2, ix = (i, j) => (i > j ? ix(j, i) : n + i * n - (i * (i + 1)) / 2 + j - i - 1), zeile = (an) => { const x = new Float64Array(P); for (let i = 0; i < n; i++) x[i] = (an >> i) & 1 ? 0.5 : -0.5; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) x[ix(i, j)] = 2 * x[i] * x[j]; return x; };
  const G = new Map(); for (const d of D) { if (!G.has(d.leben)) G.set(d.leben, []); G.get(d.leben).push(d); } const A = new Float64Array(P * P), b = new Float64Array(P); let N = 0, yy = 0; const R = []; for (const L of G.values()) { if (L.length < 2) continue; const X = L.map((d) => zeile(d.an)), m = new Float64Array(P); let my = 0; for (const x of X) for (let i = 0; i < P; i++) m[i] += x[i] / L.length; for (const d of L) my += d.q / L.length; L.forEach((d, l) => { const x = X[l]; for (let i = 0; i < P; i++) x[i] -= m[i]; const y = d.q - my; R.push([x, y]); yy += y * y; N++; for (let i = 0; i < P; i++) { if (!x[i]) continue; b[i] += x[i] * y; for (let j = 0; j <= i; j++) A[i * P + j] += x[i] * x[j]; } }); N--; }
  let s2 = yy / Math.max(1, N); let w = null, S = null; for (let mal = 0; mal < 2; mal++) { const B = Float64Array.from(A); for (let i = 0; i < P; i++) B[i * P + i] += s2 / (i < n ? t1 * t1 : t2 * t2); S = new Loeser(B, P); w = S.loese(b); let r = 0; for (const [x, y] of R) { let e = y; for (let i = 0; i < P; i++) e -= x[i] * w[i]; r += e * e; } s2 = r / Math.max(1, N); }
  const unterschied = (c) => { let m = 0; for (let i = 0; i < P; i++) m += c[i] * w[i]; return [m, Math.sqrt(s2 * S.streuung(c))]; }, wirkung = (an, statt = 0) => { const a = zeile(an), c = zeile(statt); for (let i = 0; i < P; i++) a[i] -= c[i]; return unterschied(a); }; const eins = (i) => { const c = new Float64Array(P); c[i] = 1; return unterschied(c); };
  return { n, N: D.length, rauschen: Math.sqrt(s2), wirkung, einzel: Array.from({ length: n }, (_, i) => eins(i)), paar: (i, j) => eins(ix(i, j)), w, ziehe: (r) => { const z = Float64Array.from({ length: P }, () => { let s = 0; for (let i = 0; i < 12; i++) s += r(); return (s - 6) * Math.sqrt(s2); }), e = S.zurueck(z), v = Float64Array.from(w, (x, i) => x + e[i]); return (an) => { const a = zeile(an); let m = 0; for (let i = 0; i < P; i++) m += a[i] * v[i]; return m; }; } };
}
/** Die beste Gesellschaft nach einer Schätzung: immer die eine Änderung, die am meisten bringt, bis nichts mehr hilft. fest: nicht anfassen · frei: nur diese dürfen dazu */
export function besteAuswahl(wert, n, { start = 0, frei = (1 << n) - 1, preis = 0 } = {}) { let an = start, w = wert(an); for (let mal = 0; mal < 60; mal++) { let b = null, m = 1e-6; for (let i = 0; i < n; i++) { if (!((frei >> i) & 1)) continue; const x = an ^ (1 << i), d = wert(x) - w - ((x >> i) & 1 ? preis : -preis); if (d > m) { m = d; b = x; } } for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (!((frei >> i) & 1) || !((frei >> j) & 1)) continue; const x = an ^ (1 << i) ^ (1 << j), d = wert(x) - w - 2 * preis; if (d > m) { m = d; b = x; } } if (b === null) break; an = b; w = wert(an); } return an; }
/** Entdecken: seltene richtige Antworten. D mit r: [Bitmaske richtiger Antworten je Zeitpunkt]. Je Leben zählt eine Frage, die genau eine der Fassungen löste; Gutschrift an die Ideen, die nur dort an waren */
export function selteneStaerken(D, n) { const G = new Map(); for (const d of D) { if (!G.has(d.leben)) G.set(d.leben, []); G.get(d.leben).push(d); } const s = new Float64Array(n), m = new Float64Array(n); for (const L of G.values()) { if (L.length < 3) continue; for (let p = 0; p < 3; p++) { let ein = 0, mehr = 0; for (const d of L) { mehr |= ein & d.r[p]; ein |= d.r[p]; } const nur = ein & ~mehr; if (!nur) continue; for (const d of L) { const z = zaehle(d.r[p] & nur); if (!z) continue; for (let i = 0; i < n; i++) { const hier = (d.an >> i) & 1, sonst = L.reduce((x, y) => x + (y === d ? 0 : (y.an >> i) & 1), 0) / (L.length - 1); s[i] += z * (hier - sonst); m[i] += z * Math.abs(hier - sonst); } } } } return Array.from(s, (x, i) => (m[i] ? x / m[i] : 0)); }
const zaehle = (x) => { let c = 0; x >>>= 0; while (x) { x &= x - 1; c++; } return c; };
/** Merkmale eines Kandidaten im Augenblick der Entscheidung. Nur was bis dahin zu sehen war */
export function merkmale(S, i, basis, selten, zahl) { const [m, s] = S.wirkung(basis | (1 << i), basis & ~(1 << i)); let bp = -1, bm = -Infinity; for (let j = 0; j < S.n; j++) if (j !== i) { const [x] = S.wirkung(basis | (1 << i) | (1 << j), basis & ~(1 << i)); if (x > bm) { bm = x; bp = j; } } const [pm, ps] = S.paar(i, bp); return { i, m, s, z: m / s, partner: bp, mitPartner: bm, paar: pm, paarS: ps, selten: selten[i], zahl }; }
/** Die Förderregel: erwarteter Nutzen einer Portion. a: gelernte Zahlen [Mittel, Unsicherheit, Partner, seltene Stärke] */
export const FOERDER0 = Object.freeze([1, 0.5, 0.5, 2]);
export const reiz = (x, a = FOERDER0) => a[0] * x.m + a[1] * x.s + a[2] * Math.max(0, x.mitPartner - Math.max(0, x.m)) + a[3] * x.selten;
/** Welche Hilfe? Für alle Auswahlarten dieselbe Regel: Wo ist nach heutigem Wissen am meisten zu holen, gemessen am oberen Rand der Schätzung? @returns ['weiter'] | ['partner', j] | ['gebiet', Merkmal, Wert] */
export function hilfe(x, gebiete) { const L = [[x.m + 0.7 * x.s, ['weiter']], [x.mitPartner + 0.7 * x.paarS - 0.3, ['partner', x.partner]], ...gebiete.map(([name, w, m, s]) => [m + 0.7 * s - 0.5, ['gebiet', name, w]])]; L.sort((a, b) => b[0] - a[0]); return L[0][1]; }
export { zufall };
