// Was der Bauer aus eigenen Funden lernt: welche elementaren Schritte in welcher Lage nützlich waren. Daraus werden Preise in Bit; häufige Schritte werden billig und dadurch früher erreicht. Ausgeschlossen wird nie etwas.
import { LAENGEN, RG } from './maschine.js';
const LNR = new Map(LAENGEN.map((R, i) => [JSON.stringify(R), i]));
import { PREISE, art } from './bauer.js';
const BLATT = new Set(['v', 'w', 'u', 't', 'y', 'y2', 'i', 'i1', 'n', 'neu', 'zeile', 'spalte', 'c0', 'c1', 'c2', 'cm', 'ck', 'p', 'a', 'b', 'd', 'm']);
export const LEER_E = () => ({ n: 0, z: {}, lage: {} });
/** Sichtbare Merkmale einer Aufgabe. Kein Name, keine Kennung, keine Lösung */
export function merkmale(B) { const x = B[0].x, y = B[0].y, O = []; O.push(Array.isArray(x[0]) && Array.isArray(x[0][0]) ? 'tabelle' : x.length > 1 && typeof x[1] === 'number' ? 'grenze' : x.length > 1 ? 'zwei' : 'reihe'); if (Array.isArray(y)) O.push(B.every((b) => b.y.length === b.x[0].length) ? 'liste gleich lang' : 'liste kürzer'); else { const n = B.map((b) => b.x[0].flat().length), Y = B.map((b) => +b.y), drin = B.every((b) => b.x[0].flat().includes(+b.y)); O.push(Y.every((v) => v === 0 || v === 1) ? 'null eins' : Y.every((v, i) => Number.isInteger(v) && v >= 0 && v <= n[i]) ? (drin ? 'klein, in der Reihe' : 'klein') : drin ? 'in der Reihe' : Y.some((v) => v < 0) ? 'negativ' : Y.some((v) => !Number.isInteger(v)) ? 'gebrochen' : 'groß'); } return O; }
export function lerne(E, P, B, w = 1) { E.n += w; const L = P.k.map(art); for (const a of L) E.z[a] = (E.z[a] || 0) + w; for (const m of merkmale(B)) { const q = (E.lage[m] ||= {}); for (const a of L) q[a] = (q[a] || 0) + w; } return E; }
/** Preise in ganzen Bit. lage: nur zusammen mit den sichtbaren Merkmalen; ohne Erfahrung bleiben die Elementarpreise */
export function preise(E, B = null, { a = 6, b = 5 } = {}) {
  const namen = Object.keys(PREISE), teil = (blatt) => { const N = namen.filter((n) => BLATT.has(n) === blatt), g = N.map((n) => 2 ** (-1.6 * PREISE[n])), G = g.reduce((s, v) => s + v, 0), sum = N.reduce((s, n) => s + (E.z[n] || 0), 0), P0 = N.map((n, i) => ((E.z[n] || 0) + (a * g[i]) / G) / (sum + a)); let P = P0; if (B) { const M = merkmale(B).map((m) => E.lage[m]).filter(Boolean); if (M.length) { const T = M.map((q) => { const s = N.reduce((t, n) => t + (q[n] || 0), 0); return N.map((n, i) => ((q[n] || 0) + b * P0[i]) / (s + b)); }); P = N.map((_, i) => T.reduce((s, t) => s + t[i], 0) / T.length); } } const mx = Math.max(...P); return N.map((n, i) => [n, blatt ? Math.max(1, Math.round(1 - Math.log2(P[i] / mx))) : Math.max(1, Math.round(-Math.log2(P[i]) - 0.4))]); };
  return { ...Object.fromEntries([...teil(true), ...teil(false)]), ahn: 2, fern: 3 };
}
export const wortlaut = (n) => (/^reg/.test(n) ? RG(n.slice(3)) : n);
/**
 * Beschreibungslänge eines fertigen Programms in Bit nach der eigenen Erfahrung: Übliche Schritte sind kurz, seltene lang. Jede Spur zählt einmal, auch wenn sie mehrfach benutzt wird.
 * Damit ordnet sie Möglichkeiten, die alle zu den Beispielen passen; gebaut wird davon nichts anders
 */
export function laenge(P, E, B = null, { a = 8, b = 6 } = {}) {
  const M = B ? merkmale(B).map((m) => E.lage[m]).filter(Boolean) : [], teil = (blatt) => { const N = Object.keys(PREISE).filter((n) => BLATT.has(n) === blatt), g = N.map((n) => 2 ** (-1.5 * PREISE[n])), G = g.reduce((s, v) => s + v, 0), sum = N.reduce((s, n) => s + (E.z[n] || 0), 0), P0 = N.map((n, i) => ((E.z[n] || 0) + (a * g[i]) / G) / (sum + a)); if (!M.length) return new Map(N.map((n, i) => [n, P0[i]])); const T = M.map((q) => { const s = N.reduce((t, n) => t + (q[n] || 0), 0); return N.map((n, i) => ((q[n] || 0) + b * P0[i]) / (s + b)); }); return new Map(N.map((n, i) => [n, T.reduce((s, t) => s + t[i], 0) / T.length])); };
  /* Eine Schleife um die Schleife und eine ungewöhnliche Länge kosten extra */ const S = (E._t ||= new Map()), k = M.length ? merkmale(B).join('|') : '-', t = S.get(k) || S.set(k, { b: teil(true), o: teil(false) }).get(k); let bits = P.laenge ? 3 + Math.log2(1 + (LNR.get(JSON.stringify(P.laenge)) ?? 60)) : 0; P.k.forEach((q, i) => { const n = art(q), bl = BLATT.has(n); bits -= Math.log2((bl ? t.b : t.o).get(n) ?? 1e-3); if (!bl) bits += 1 + 0.5 * Math.log2(1 + i); }); return bits;
}
