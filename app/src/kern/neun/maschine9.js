// Gelernte Erinnerungen als kleine Maschinen. Jede hat einen gespeicherten Zustand, und der nächste ergibt sich nur aus diesem Zustand und dem neuen Zeichen. Wer die ganze Vorgeschichte noch einmal liest, hätte mehr Gedächtnis, als er angibt.
// Vier Bauarten: tabelle (Übergangstabelle), fenster (die letzten Zeichen), merkmale (vorgegebene Zähler und Schalter) und zellen (Speicherstellen mit einem Bit).
import { alsZahl } from './konto.js';
import { merkmalSchritt, merkmalStart } from './merkmale.js';
export const start = (M) => (M.art === 'tabelle' ? 0 : M.art === 'fenster' ? '' : M.art === 'merkmale' ? M.R.map(merkmalStart) : M.C.map((c) => c.an || 0));
/** Eine Zelle: je Zeichen eine Handlung am Bit. H hält, S setzt, L löscht, U dreht um; T: dieselbe Liste für den Fall, dass die Schaltzelle (g) an ist */
export const zellSchritt = (c, bits, i, x) => { const h = (c.g >= 0 && bits[c.g] ? c.T : c.H)[x]; return h === 'H' ? bits[i] : h === 'S' ? 1 : h === 'L' ? 0 : 1 - bits[i]; };
export function weiter(M, z, x) { if (M.art === 'tabelle') return M.D[z][x]; if (M.art === 'fenster') return (z + x.toString(36)).slice(-M.w); if (M.art === 'merkmale') return z.map((s, i) => merkmalSchritt(M.R[i], s, x)); return M.C.map((c, i) => zellSchritt(c, z, i, x)); }
/** Antwort zum gespeicherten Zustand; undefined heißt: Diese Lage hat sie nie gesehen */
export const sagt = (M, z) => (M.art === 'tabelle' ? M.Y[z] : M.P[M.art === 'fenster' ? z : z.join('')]);
/** Eine Folge vollständig durchlaufen. Bei Geräten (M.je) gehört die Antwort zum letzten Übergang */
export function laufe9(M, w) { if (M.je) { let z = 0, y; for (const c of w) { const x = alsZahl(c); y = M.Y[z][x]; z = M.D[z][x]; } return y; } let z = start(M); for (const c of w) z = weiter(M, z, alsZahl(c)); return sagt(M, z); }
/** Jede Bauart als vollständige Tabelle der erreichbaren Zustände */
export function alsTabelle(M, k, hoechstens = 5000) { if (M.art === 'tabelle') return M; const s0 = start(M), nr = new Map([[JSON.stringify(s0), 0]]), L = [s0], D = [], Y = []; for (let i = 0; i < L.length; i++) { if (L.length > hoechstens) return null; Y.push(sagt(M, L[i])); D.push(Array.from({ length: k }, (_, x) => { const t = weiter(M, L[i], x), q = JSON.stringify(t); if (!nr.has(q)) { nr.set(q, L.length); L.push(t); } return nr.get(q); })); } return { art: 'tabelle', D, Y }; }
/** Kleinste gleichwertige Tabelle: Zustände, die nie verschieden antworten, werden zu einem. konto zählt die Vergleiche */
export function kleinste9(M, konto = null) {
  const n = M.D.length, k = M.D[0].length, je = !!M.je; let P = M.Y.map((y) => JSON.stringify(y ?? null)), m = new Set(P).size; for (;;) { konto?.zahle(n * (k + 1), 'verkleinern'); const K = new Map(), Q = new Array(n); for (let s = 0; s < n; s++) { let q = P[s]; for (let x = 0; x < k; x++) q += `|${P[M.D[s][x]]}`; let v = K.get(q); if (v === undefined) K.set(q, (v = K.size)); Q[s] = v; } P = Q; if (K.size === m) break; m = K.size; }
  const nr = new Map([[P[0], 0]]), L = [0], D = [], Y = []; for (let i = 0; i < L.length; i++) { const s = L[i]; Y.push(M.Y[s]); D.push(M.D[s].map((t) => { let v = nr.get(P[t]); if (v === undefined) { nr.set(P[t], (v = L.length)); L.push(t); } return v; })); } return { art: 'tabelle', ...(je ? { je: 1 } : {}), D, Y };
}
/** Kürzeste Folge, an der zwei eigene Modelle verschieden antworten; null, wenn sie für jede Eingabe gleich sind. Die Wahrheit kommt hier nicht vor */
export function streit(A, B, k, konto = null, meide = null) { const Q = [[0, 0, '']], da = new Set([0]), m = B.D.length; for (const [a, b, w] of Q) { if (!A.je && (A.Y[a] ?? null) !== (B.Y[b] ?? null) && !meide?.has(w)) return w; konto?.zahle(2 * k, 'vergleichen'); for (let x = 0; x < k; x++) { if (A.je && A.Y[a][x] !== B.Y[b][x]) return w + x.toString(36); const p = A.D[a][x], q = B.D[b][x], s = p * m + q; if (!da.has(s)) { da.add(s); Q.push([p, q, w + x.toString(36)]); } } } return null; }
/** Größe des dauerhaft gespeicherten Modells in Byte, dicht gepackt: je Übergang so viele Bit, wie die Zahl der Zustände braucht */
export function bytes9(M) { if (M.art === 'tabelle') { const n = M.D.length, k = M.D[0].length, b = Math.max(1, Math.ceil(Math.log2(n))); return Math.ceil((n * k * b + n * (M.je ? k * 4 : 1)) / 8) + 2; } if (M.art === 'zellen') return Math.ceil((M.C.length * (M.C[0]?.H.length || 0) * 2 * 2) / 8) + M.C.length + Math.ceil(2 ** M.C.length / 8) + 2; return JSON.stringify(M).length; }
/** Bit für den laufenden Zustand */
export const bit9 = (M, k) => (M.art === 'tabelle' ? Math.max(1, Math.ceil(Math.log2(M.D.length))) : M.art === 'zellen' ? M.C.length : M.art === 'fenster' ? Math.ceil(M.w * Math.log2(k + 1)) : M.R.reduce((a, r) => a + Math.ceil(Math.log2((r.c || 1) + 2)), 0));
