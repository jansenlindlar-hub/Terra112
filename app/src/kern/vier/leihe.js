// Ein Werkzeug von anderswo anprobieren: Welche Tat, welches Zeichen spielt welche Rolle? Entschieden wird nur nach der Wirkung am eigenen Verlauf. Ein Name oder eine Herkunft hilft dabei nicht.

const PM = new Map(), ZAEHL = new Uint8Array(1 << 16), RT = new Int8Array(32);
/** Alle Belegungen von r Rollen mit verschiedenen Ereignissen aus 0 … n−1 */
export function belegungen(n, r) { const s = n * 16 + r; let P = PM.get(s); if (!P) { P = []; const g = (L) => { if (L.length === r) { P.push(L); return; } for (let i = 0; i < n; i++) if (!L.includes(i)) g([...L, i]); }; g([]); PM.set(s, P); } return P; }
/**
 * Legt jedes Werkzeug mit jeder Besetzung an den Verlauf an. Abgebrochen wird, sobald es schon länger ist als das Beste plus Spielraum.
 * @param regal [{ w, preis, nr }] · viele: so viele Vorschläge · grenze: Rang, ab dem es sich nicht mehr lohnt · mitZeichen: Rollen dürfen auch von Zeichen gespielt werden
 * @returns [{ w, B, preis, rang, nr }] die kürzesten zuerst, je Werkzeug höchstens zwei
 */
export function anprobe(l, regal, { viele = 8, grenze = Infinity, spiel = 6, jeWerkzeug = 2, mitZeichen = false } = {}) {
  const { k, q, T, A, O, F, G, KO } = l, W = l.eng ? l.L.weite : 256, L = []; let best = grenze, arbeit = 0;
  for (const x of regal) { const { w } = x, n = w.n, r = w.R.length, nE = mitZeichen ? k + q : k; if (r > nE) continue; const P = belegungen(nE, r); if (P.length > 6000) continue; const preis = x.preis + Math.log2(P.length), je = []; const gr = k * n * (q + 1);
    for (const B of P) { RT.fill(-1, 0, k + q); for (let i = 0; i < r; i++) RT[B[i]] = i; ZAEHL.fill(0, 0, gr); const halt = (Math.min(best, je.length >= jeWerkzeug ? je[je.length - 1].rang : Infinity) + spiel - preis) * 1024; let s = w.s0, b = 0, t = 0; for (; t < T; t++) { if (F[t]) s = w.s0; const a = A[t], o = O[t]; if (G[t] < W) { const z = (a * n + s) * (q + 1), y = ZAEHL[z + q]; b += KO[y * 256 + ZAEHL[z + o]]; if (b > halt) break; if (y < 255) { ZAEHL[z + q]++; ZAEHL[z + o]++; } } const ra = RT[a], ro = mitZeichen ? RT[k + o] : -1; if (ra >= 0) s = w.R[ra][s]; if (ro >= 0) s = w.R[ro][s]; if (ra < 0 && ro < 0 && w.sonst) s = w.sonst[s]; }
      arbeit += t * 2 + 12; if (t < T) continue; const rang = preis + b / 1024; je.push({ w, B, preis, rang, nr: x.nr }); je.sort((p, z) => p.rang - z.rang); if (je.length > jeWerkzeug) je.length = jeWerkzeug; if (rang < best) best = rang; }
    L.push(...je); }
  l.uhr.n += arbeit; return L.sort((a, b) => a.rang - b.rang || a.nr - b.nr).slice(0, viele);
}
