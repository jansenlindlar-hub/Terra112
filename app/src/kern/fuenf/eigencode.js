// Eigencode: Wie schreibt GENESIS eine Maschine auf, wenn sie schon viele gesehen hat?
//
// Eine Erklärung ist umso glaubwürdiger, je kürzer sie das Erlebte macht. Dafür muss man auch die Erklärung selbst aufschreiben, und wie lang das wird, hängt von der Schreibweise ab. Bisher kostete jeder Übergang gleich viel:
// die Nummer der Ziellage. Hier lernt sie aus ihren eigenen früheren Maschinen, was häufig ist, und gibt dem Häufigen kurze Zeichen:
//   bleibt      die Taste ändert hier nichts
//   neu         führt in eine Lage, die noch nicht vorkam
//   Anfang      führt an den Anfang zurück
//   wie andere  führt dorthin, wohin von hier schon eine andere Taste führte
//   wie immer   führt dorthin, wohin diese Taste auch von anderswo führte
//   irgendwo    alles andere
// Eine Lage kann auf mehreren Wegen gemeint sein; dann zählen alle zusammen. Und jede Taste entwickelt innerhalb einer Maschine ihre eigene Gewohnheit: Was sie bisher tat, wird ab da billiger. Das Ergebnis ist ein echter
// Bitcode (Summe der Wahrscheinlichkeiten höchstens 1), keine Punktzahl.
//
// Von mir: die sechs Zeichen und die Rechnung. Von GENESIS: wie kurz welches ist und wie schnell eine Taste ihre Gewohnheit bekommt.
export const ZEICHEN6 = Object.freeze(['bleibt', 'neu', 'Anfang', 'wie andere', 'wie immer', 'irgendwo']), NC = 6;
const C = new Float64Array(NC), M = new Uint8Array(NC), G = new Float64Array(NC * 16);
/** Nummeriert die Lagen in der Reihenfolge, in der man ihnen begegnet. D: [[Ziel je Taste]] */
export function begegnung(D, k) { const nr = new Int16Array(D.length).fill(-1), Q = [0]; nr[0] = 0; for (let i = 0; i < Q.length; i++) for (let a = 0; a < k; a++) { const t = D[Q[i]][a]; if (t >= 0 && nr[t] < 0) { nr[t] = Q.length; Q.push(t); } } return { nr, Q }; }
/** @returns Bits. zaehle: Float64Array(NC), dann werden die erwarteten Anteile der Zeichen dort dazugezählt (für das Lernen) */
export function codeBits(D, k, { w, traege }, zaehle = null) {
  const { nr, Q } = begegnung(D, k); let bits = 1.5 * Math.log2(D.length + 1), da = 1; G.fill(0, 0, NC * k); const ziele = Array.from({ length: k }, () => new Uint8Array(D.length + 1)), zz = new Uint8Array(k), hier = new Uint8Array(D.length + 1);
  for (let i = 0; i < Q.length; i++) { hier.fill(0); let hz = 0; for (let a = 0; a < k; a++) { const t0 = D[Q[i]][a]; if (t0 < 0) continue; const t = nr[t0], neu = t === da; C[0] = t === i ? 1 : 0; C[1] = neu ? 1 : 0; C[2] = t === 0 ? 1 : 0; C[3] = hier[t] ? 1 / hz : 0; C[4] = ziele[a][t] ? 1 / zz[a] : 0; C[5] = neu ? 0 : 1 / da; M[0] = 1; M[1] = 1; M[2] = 1; M[3] = hz ? 1 : 0; M[4] = zz[a] ? 1 : 0; M[5] = 1; let s = 0, p = 0; const g0 = a * NC; for (let c = 0; c < NC; c++) if (M[c]) { const g = traege * w[c] + G[g0 + c]; s += g; p += g * C[c]; } bits -= Math.log2(p / s); let q = 0; for (let c = 0; c < NC; c++) if (M[c] && C[c]) { const g = ((traege * w[c] + G[g0 + c]) * C[c]) / p; C[c] = g; q += g; } else C[c] = 0; for (let c = 0; c < NC; c++) { G[g0 + c] += C[c] / q; if (zaehle) zaehle[c] += C[c] / q; }
      if (neu) da++; if (!hier[t]) { hier[t] = 1; hz++; } if (!ziele[a][t]) { ziele[a][t] = 1; zz[a]++; } } } return bits;
}
export const FLACH = Object.freeze({ w: [0.25, 0.2, 0.1, 0.15, 0.15, 0.15], traege: 3 });
/** Lernt die Schreibweise aus eigenen Maschinen: abwechselnd die erwarteten Zeichen zählen und die Kürzen anpassen, dann die beste Trägheit wählen. L: [{ D, k }] */
export function lerneCode(L, { runden = 12 } = {}) { let best = null; for (const traege of [0.5, 1, 1.5, 2, 3, 4, 6, 10]) { let w = FLACH.w.slice(), b = 0; for (let r = 0; r < runden; r++) { const z = new Float64Array(NC); b = 0; for (const x of L) b += codeBits(x.D, x.k, { w, traege }, z); const s = z.reduce((x, y) => x + y, 0) + 6; w = Array.from(z, (x) => (x + 1) / s); } if (!best || b < best.bits) best = { w, traege, bits: b, maschinen: L.length }; } return best; }
