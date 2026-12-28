// Womit sich eine Fähigkeit und eine offene Frage beschreiben lassen, ohne dass ein Name oder eine Herkunft vorkommt: durch ihre beobachtete Wirkung, in wenigen Zahlen.
//
//   Fähigkeit   Was nimmt sie entgegen, was ändert sie, wie lange klingt eine kleine Störung nach, zählt die Reihenfolge, hört sie auf Zeichen? Gemessen an denselben vier kleinen Proben für alle (fundus.js).
//               Der Nachhall einer Störung als Maß für die Reichweite folgt einer Anregung aus Abschnitt 4.1 der ersten Arbeit
//   Frage       Was bleibt falsch? Zwei Augenblicke sehen für die beste Erklärung gleich aus und gehen verschieden aus: Wie weit liegt der Unterschied zurück, ist es die Reihenfolge, eine Anzahl, eine Wiederholung?

import { PROBE } from './proben.js';
import { Fluss, groesse, rollen, teile, typ } from './strom.js';
import { musterfassung } from './fundus.js';

const MERK = new Map();
export const WIRKUNG = ['Ereignis', 'Werte', 'Regung', 'Nachhall', 'Reihenfolge', 'Zeichen', 'Wiederholung', 'Kreis', 'Rollen', 'Größe', 'Lagen', 'ruht oft'];
/** Zwölf Zahlen zwischen 0 und 1 */
export function wirkungVon(x) {
  const s = JSON.stringify(x), da = MERK.get(s); if (da) return da; const W = new Float64Array(12); W[0] = typ(x) === 'E' ? 1 : 0; W[8] = rollen(x).t / 4; W[9] = Math.min(1, groesse(x) / 14); if (rollen(x).l) { MERK.set(s, W); return W; }
  const p = PROBE, y = musterfassung(x), Y = new Fluss(p).gib(y), n = p.lang; let N = 0, mx = 0, reg = 0, still = 0, nach = 0, nn = 0, reih = 0, rn = 0, zei = 0; const gl = [0, 0, 0, 0];
  for (const L of p.laeufe) { const v = L.von; for (let t = 0; t < n; t++) { const w = Y[v + t]; if (w > mx) mx = w; if (!w) still++; N++; if (t) { const d = w !== Y[v + t - 1] ? 1 : 0; reg += d; const g = t > 1 && L.a[t - 1] === L.a[t - 2] ? 0 : 2; gl[g] += d; gl[g + 1]++; } }
    for (const [t0, u] of L.tat) { let d = 0; for (let t = t0 + 1; t < n; t++) if (Y[u + t] !== Y[v + t]) d++; nach += Math.min(8, d) / 8; nn++; } for (const [t0, u] of L.zeichen) { for (let t = t0 + 1; t < n; t++) if (Y[u + t] !== Y[v + t]) { zei++; break; } } for (const [t0, u] of L.tausch) { rn++; for (let t = t0 + 1; t < n; t++) if (Y[u + t] !== Y[v + t]) { reih++; break; } } }
  let lagen = 1; for (const z of teile(y)) lagen *= z[0] === 'zähl' || z[0] === 'pendel' ? z[3] : z[0] === 'halte' ? 4 : 1; W[1] = Math.min(1, (mx + 1) / 8); W[2] = reg / N; W[3] = nach / nn; W[4] = rn ? reih / rn : 0; W[5] = zei / nn; W[6] = Math.abs(gl[0] / (gl[1] || 1) - gl[2] / (gl[3] || 1)); W[7] = JSON.stringify(y).includes('"r"') ? 1 : 0; W[10] = typ(x) === 'W' ? Math.min(1, Math.log2(lagen) / 6) : 0; W[11] = still / N; if (MERK.size > 20000) MERK.clear(); MERK.set(s, W); return W;
}

export const LUECKE = ['Tasten', 'Zeichen', 'Dauer', 'Bit je Augenblick', 'Ausnahmen', 'Reichweite', 'Reihenfolge', 'Anzahl', 'Wiederholung', 'Zeichen verschieden', 'Ausgänge', 'Tafelgröße'];
/** Die Widersprüche der besten einfachen Erklärung: Paare von Augenblicken, gleiche Tat, gleiches Feld, verschiedenes Zeichen */
export function widersprueche(l, e, hoechst = 40) { const L = [], erst = new Map(), { A, O, V, M, G } = l, W = l.eng ? l.L.weite : 256; for (let t = 0; t < l.T && L.length < hoechst; t++) { if (G[t] >= W) continue; let z = A[t]; for (let j = 0; j < e.m.length; j++) z = z * e.w[j] + V[t * M + e.m[j]]; for (let o = 0; o < l.q; o++) if (o !== O[t] && erst.has(z * l.q + o)) L.push([erst.get(z * l.q + o), t]); erst.set(z * l.q + O[t], t); } return L; }
/** Zwölf Zahlen über eine Lücke. P: Widersprüche (Paare von Augenblicken) */
export function lueckeVon(l, e, P, tafel = 0) {
  const { A, O, F, G, k } = l, g = new Float64Array(12); g[0] = k / 6; g[1] = l.q / 4; g[2] = Math.min(1, l.T / 256); g[3] = Math.min(1, e.bit / 1024 / Math.max(1, l.T)); g[4] = Math.min(1, (e.fehler || 0) / Math.max(1, l.T) * 4); g[11] = Math.min(1, tafel / 16); const aus = new Set(); let weit = 0, reih = 0, anz = 0, wdh = 0, zei = 0;
  for (const [s, t] of P) { aus.add(O[s]); aus.add(O[t]); const n = Math.min(G[s], G[t]); let c = 0; while (c < n && A[s - 1 - c] === A[t - 1 - c]) c++; weit += Math.min(8, c); const H = new Int8Array(k * 2); let ws = 0, wt = 0; for (let i = 1; i <= G[s]; i++) { H[A[s - i]]++; if (i > 1 && A[s - i] === A[s - i + 1]) ws++; } for (let i = 1; i <= G[t]; i++) { H[A[t - i]]--; if (i > 1 && A[t - i] === A[t - i + 1]) wt++; } let d = 0; for (let a = 0; a < k; a++) if (H[a]) d++; if (!d) reih++; if (d === 1) anz++; if (ws !== wt) wdh++; let z = 0; for (let i = 1; i <= Math.min(n, c + 1); i++) if (O[s - i] !== O[t - i]) z = 1; zei += z; }
  const n = P.length || 1; g[5] = weit / n / 8; g[6] = reih / n; g[7] = anz / n; g[8] = wdh / n; g[9] = zei / n; g[10] = aus.size / 3; return g;
}
/** Was die Zentrale über ein mögliches Paar sieht: die Lücke, die Wirkung beider Teile, wo Lücke und Wirkung zusammenpassen, und wie viel schon gefunden ist. B darf fehlen */
export const EIN = 44, NULLWIRKUNG = new Float64Array(12);
export function eingang(g, hA, hB = NULLWIRKUNG, schon = 0) { const x = new Float64Array(EIN); x.set(g, 0); x.set(hA, 12); x.set(hB, 24); x[36] = g[5] * hA[3]; x[37] = g[6] * hB[4]; x[38] = g[9] * hB[5]; x[39] = g[8] * hB[6]; x[40] = g[7] * hA[1]; x[41] = Math.min(1, schon / 40); x[42] = hB === NULLWIRKUNG ? 1 : 0; x[43] = 1; return x; }
