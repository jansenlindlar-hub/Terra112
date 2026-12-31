// Wie sicher bin ich wirklich? In der Schlussprüfung war GENESIS sich in den meisten Antworten ganz sicher und lag dabei in jedem fünften Fall falsch. Gemerkt hätte sie es beim Üben: Dort stellt
// sie jeder Erklärung drei eigene Fragen, deren Antwort sie vorher sagen muss. Daraus lernt sie hier, wie oft eine Erklärung hält, abhängig davon, wie sicher sie sich war und wie groß die
// Erklärung ist. Die Antwort selbst ändert sich dadurch nicht, nur, was sie über ihre Verlässlichkeit sagt.

const rand = (s) => Math.min(0.98, Math.max(0.02, s)), sicht = (gesagt, groesse) => { const s = rand(gesagt); return [1, Math.log(s / (1 - s)) / 4, (groesse - 9) / 4]; }, sig = (z) => 1 / (1 + Math.exp(-z));
export class Eichung {
  /** @param {{ w: number[], n: number }|null} z ein früherer Stand */
  constructor(z = null) { this.w = z?.w?.slice() || null; this.n = z?.n || 0; }
  /** @param {Array<[number, number, boolean]>} L je Erklärung: gesagte Sicherheit, Größe, hat sie die eigenen Fragen bestanden? */
  lerne(L, { runden = 60, zug = 0.02 } = {}) {
    const X = L.map(([s, c]) => sicht(s, c)), y = L.map((l) => (l[2] ? 1 : 0)), w = [0, 0, 0]; if (L.length < 20) return this; // Newton-Schritte mit leichtem Zug zur Null; drei Zahlen, also von Hand gelöst
    for (let r = 0; r < runden; r++) { const g = w.map((v) => -zug * v * L.length), H = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < 3; i++) H[i][i] = zug * L.length; X.forEach((x, k) => { const p = sig(w[0] * x[0] + w[1] * x[1] + w[2] * x[2]), q = p * (1 - p); for (let i = 0; i < 3; i++) { g[i] += (y[k] - p) * x[i]; for (let j = 0; j < 3; j++) H[i][j] += q * x[i] * x[j]; } }); const d = loese3(H, g); if (!d) break; let m = 0; for (let i = 0; i < 3; i++) { w[i] += d[i]; m = Math.max(m, Math.abs(d[i])); } if (m < 1e-9) break; }
    this.w = w; this.n = L.length; return this;
  }
  /** Die geeichte Sicherheit. Ohne Erfahrung bleibt es bei dem, was gesagt wurde */
  sicher(gesagt, groesse) { if (!this.w) return gesagt; const x = sicht(gesagt, groesse); return sig(this.w[0] * x[0] + this.w[1] * x[1] + this.w[2] * x[2]); }
  zustand() { return this.w ? { w: this.w.slice(), n: this.n } : null; }
}
/** Drei Gleichungen mit drei Unbekannten */
function loese3(A, b) { const M = A.map((z, i) => [...z, b[i]]); for (let i = 0; i < 3; i++) { let p = i; for (let k = i + 1; k < 3; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; if (Math.abs(M[p][i]) < 1e-12) return null; [M[i], M[p]] = [M[p], M[i]]; for (let k = 0; k < 3; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j < 4; j++) M[k][j] -= f * M[i][j]; } } return M.map((z, i) => z[3] / z[i]); }
