// Kleine Geräte mit Gedächtnis zum Bauen und Prüfen: für Rätsel in der Welt, für Übungen im Labor und als unabhängiger Prüfer. Alles endliche Maschinen, deshalb lässt sich jede Behauptung über sie beweisen statt nur ausprobieren.
/** Aus Start, Schritt und Ausgabe wird eine vollständige kleinste Tabelle { k, D, Y } */
export function baueGeraet(k, start, schritt, aus, hoechstens = 400) { const js = JSON.stringify, nr = new Map([[js(start), 0]]), L = [start], D = [], Y = []; for (let i = 0; i < L.length; i++) { if (L.length > hoechstens) throw new Error('Das Gerät hat zu viele Zustände'); Y.push(aus(L[i])); D.push(Array.from({ length: k }, (_, x) => { const t = schritt(L[i], x), q = js(t); if (!nr.has(q)) { nr.set(q, L.length); L.push(t); } return nr.get(q); })); } return kleinst({ k, D, Y }); }
/** Gleichwertige Zustände zusammenlegen */
export function kleinst({ k, D, Y }) { let P = Y.map((y) => JSON.stringify(y)), m = new Set(P).size; for (;;) { const K = new Map(), Q = D.map((z, s) => { const q = `${P[s]}|${z.map((t) => P[t]).join()}`; if (!K.has(q)) K.set(q, K.size); return K.get(q); }); P = Q; if (K.size === m) break; m = K.size; } const nr = new Map([[P[0], 0]]), L = [0], D2 = [], Y2 = []; for (let i = 0; i < L.length; i++) { const s = L[i]; Y2.push(Y[s]); D2.push(D[s].map((t) => { if (!nr.has(P[t])) { nr.set(P[t], L.length); L.push(t); } return nr.get(P[t]); })); } return { k, D: D2, Y: Y2 }; }
/** Unabhängiger Prüfer: kürzeste Folge, zu der zwei Geräte Verschiedenes sagen. null heißt bewiesen gleich, für jede noch so lange Eingabe */
export function unterschied(A, B) { const n = B.D.length, da = new Set([0]), Q = [[0, 0, []]]; for (const [a, b, w] of Q) { if ((A.Y[a] ?? null) !== (B.Y[b] ?? null)) return w; for (let x = 0; x < A.k; x++) { const p = A.D[a][x], q = B.D[b][x], s = p * n + q; if (!da.has(s)) { da.add(s); Q.push([p, q, [...w, x]]); } } } return null; }
/** Kürzester Weg zu einem Zustand mit diesem Ergebnis; null heißt bewiesen unerreichbar */
export function weg(G, ziel = 1, von = 0) { const vor = new Map([[von, null]]), Q = [von]; for (const s of Q) { if (G.Y[s] === ziel) { const w = []; for (let z = s; vor.get(z); z = vor.get(z)[0]) w.push(vor.get(z)[1]); return w.reverse(); } for (let x = 0; x < G.k; x++) { const t = G.D[s][x]; if (!vor.has(t)) { vor.set(t, [s, x]); Q.push(t); } } } return null; }
/** Von wie vielen Zuständen aus kommt man noch zum Ziel? Ein faires Rätsel hat keine Sackgasse */
export const sackgassen = (G, ziel = 1) => G.D.map((_, s) => s).filter((s) => !weg(G, ziel, s)).length;
const I = (r, a, b) => a + Math.floor(r() * (b - a + 1)), misch = (r, L) => { const A = [...L]; for (let i = A.length - 1; i > 0; i--) { const j = I(r, 0, i); [A[i], A[j]] = [A[j], A[i]]; } return A; };
/** Bauarten für Schlösser. z: gemischte Zeichen, r: Würfel. Jede gibt [Start, Schritt, offen, Rätselspruch] */
const SCHLOESSER = {
  reihe: (z, r, n) => { const F = z.slice(0, Math.min(n, z.length - 1)), loescht = z[F.length]; return [0, (s, x) => (s === F.length ? s : x === F[s] ? s + 1 : x === loescht ? 0 : s), (s) => s === F.length, 'Es wartet auf eine Reihenfolge. Einer der Steine lässt es alles vergessen.']; },
  streng: (z, r, n) => { const F = Array.from({ length: Math.min(4, n) }, () => z[I(r, 0, z.length - 1)]); for (let i = 1; i < F.length; i++) if (F[i] === F[i - 1]) F[i] = z.find((q) => q !== F[i]); return [0, (s, x) => { if (s === F.length) return s; const w = [...F.slice(0, s), x]; for (let l = Math.min(F.length, w.length); l > 0; l--) if (w.slice(-l).every((q, i) => q === F[i])) return l; return 0; }, (s) => s === F.length, 'Es hört nur auf ein Wort ohne Pause dazwischen.']; },
  zaehlen: (z, r, n) => { const a = z[0], b = z[1], c = Math.min(4, 1 + n); return [0, (s, x) => (s === c ? s : x === a ? s + 1 : x === b ? 0 : s), (s) => s === c, 'Es zählt mit. Ein Stein lässt es von vorn beginnen.']; },
  zugleich: (z, r) => { const [a, b, c] = z; return [0, (s, x) => (s === 3 ? s : x === a ? s | 1 : x === b ? s | 2 : x === c ? 0 : s), (s) => s === 3, 'Zwei Dinge will es wissen, die Reihenfolge ist ihm gleich. Ein Stein macht beide zunichte.']; },
  wippe: (z, r, n) => { const [a, b] = z, c = Math.min(4, n + 1); return [0, (s, x) => (s === c ? s : x === a ? s + 1 : x === b ? Math.max(0, s - 1) : s), (s) => s === c, 'Es wiegt ab. Was der eine Stein gibt, nimmt der andere.']; },
  zweimal: (z, r, n) => { const F = z.slice(0, Math.max(1, Math.min(2, n - 1))); return [[0, -1], ([s, v], x) => (s === F.length ? [s, -1] : x === F[s] ? (v === x ? [s + 1, -1] : [s, x]) : [s, -1]), ([s]) => s === F.length, 'Einmal ist ihm nie genug.']; },
  wechsel: (z, r, n) => { const [a, b] = z, c = 1 + n; return [[0, -1], ([s, v], x) => (s >= c ? [c, -1] : x === a || x === b ? (x === v ? [1, x] : [s + 1, x]) : [0, -1]), ([s]) => s >= c, 'Zwei Steine sprechen miteinander, immer im Wechsel. Wer dazwischenredet, stört sie.']; },
};
/**
 * Ein Schloss, das sich erinnert. k Steine, stufe 0 bis 10. Es hat nachweislich eine Lösung, keine Sackgasse, und Raten in einem Schritt hilft nicht
 */
export function schloss(r, k = 4, stufe = 0) { const N = Object.keys(SCHLOESSER), n = 2 + Math.min(2, Math.floor(stufe / 4)); for (let v = 0; v < 200; v++) { const art = N[I(r, 0, Math.min(N.length - 1, 3 + Math.floor(stufe / 2)))], z = misch(r, Array.from({ length: k }, (_, i) => i)), [start, schritt, offen, spruch] = SCHLOESSER[art](z, r, n), G = baueGeraet(k, start, schritt, (s) => +offen(s)), w = weg(G); if (!w || w.length < 2 || w.length > 8 || sackgassen(G)) continue; return { ...G, art, spruch, loesung: w }; } throw new Error('Kein Schloss gefunden'); }
/** Wie oft öffnet zufälliges Tippen das Schloss innerhalb so vieler Schritte? Gerechnet, nicht ausprobiert */
export function rateChance(G, schritte = 12) { let p = new Array(G.D.length).fill(0); p[0] = 1; let auf = 0; for (let i = 0; i < schritte; i++) { const q = new Array(p.length).fill(0); p.forEach((w, s) => { if (w) for (const t of G.D[s]) { if (G.Y[t]) auf += w / G.k; else q[t] += w / G.k; } }); p = q; } return auf; }
/** Kleine Geräte mit genau einer Eigenheit, für Vorführungen auf dem Gerät. Jedes merkt sich etwas anderes; welche Ereignisse welche Rolle spielen, entscheidet der Würfel. k: Zahl der Ereignisse, mindestens 2 */
const GERAETE = {
  schalter: (z) => [0, (s, x) => (x === z[0] ? 1 : x === z[1] ? 0 : s), (s) => s],
  folge: (z) => [[0, 0], ([v], x) => (v && x === z[1] ? [0, 1] : [x === z[0] ? 1 : v, 0]), ([, y]) => y],
  serie: (z, r) => { const n = 2 + Math.floor(r() * 2); return [0, (s, x) => (x === z[0] ? Math.min(n, s + 1) : 0), (s) => +(s >= n)]; },
  zaehler: (z, r) => { const n = 2 + Math.floor(r() * 2); return [0, (s, x) => (x === z[0] ? (s + 1) % n : z.length > 2 && x === z[1] ? 0 : s), (s) => +(s === n - 1)]; },
  sperre: (z) => [[0, 0], ([v], x) => (x === z[1] ? [1, 0] : z.length > 2 && x === z[2] ? [0, 0] : x === z[0] ? [z.length > 2 ? v : 0, +!v] : [v, 0]), ([, y]) => y],
};
export function zufallsgeraet(r, k) { for (let v = 0; v < 100; v++) { const N = Object.keys(GERAETE), art = N[Math.floor(r() * N.length)], z = misch(r, Array.from({ length: k }, (_, i) => i)), G = baueGeraet(k, ...GERAETE[art](z, r)); if (G.D.length > 1 && G.D.length < 6 && weg(G, 1)) return { ...G, art }; } throw new Error('Kein Gerät gefunden'); }
/** Derselbe Bau mit anderen Rollen: Ereignis x hier ist P[x] dort. Die Entscheidung kann umgekehrt sein */
export const verkleidet = (G, P, um = false) => kleinst({ k: G.k, D: G.D.map((z) => { const n = new Array(G.k); z.forEach((t, x) => { n[P[x]] = t; }); return n; }), Y: G.Y.map((y) => (um ? 1 - y : y)) });
/** Ein Doppelgänger: ein einziger Übergang führt woanders hin, und das macht wirklich einen Unterschied */
export function doppelgaenger(G, r) { for (let v = 0; v < 400; v++) { const s = Math.floor(r() * G.D.length), x = Math.floor(r() * G.k), t = Math.floor(r() * G.D.length); if (t === G.D[s][x]) continue; const N = kleinst({ k: G.k, D: G.D.map((z, i) => (i === s ? z.map((q, j) => (j === x ? t : q)) : [...z])), Y: [...G.Y] }); if (N.D.length === G.D.length && unterschied(G, N)) return N; } return null; }
