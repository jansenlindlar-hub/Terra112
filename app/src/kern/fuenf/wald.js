// Ein kleiner Wald: gelernte Schätzungen aus vielen flachen Ja-Nein-Bäumen. Jeder Baum bessert aus, was die vorigen noch falsch machten.
//
// Gebraucht wird er, um vor einer Portion Rechenarbeit zu schätzen, wie wahrscheinlich sie den Fall löst und was sie kostet. Das Verfahren ist bekannt (Friedman 2001); die Umsetzung hier ist eigen und klein. Das Lernen
// zählt seine Arbeit mit, das Schätzen ebenso: ein Schritt je Frage an einen Baum.

/** X: Zeilen × d hintereinander · y: Ziele · g: Gewichte (oder null). @returns {{ d, basis, B: [{ f, s, l, r, w }] }} */
export function pflanze(X, y, d, { baeume = 24, tiefe = 3, rate = 0.25, blatt = 40, faecher = 16, zuege = 0.7, r = Math.random, uhr = null } = {}) {
  const n = y.length; let b0 = 0; for (let i = 0; i < n; i++) b0 += y[i]; b0 /= n || 1; const W = { d, basis: b0, B: [] }; if (n < blatt * 2) return W;
  // Schwellen: Grenzen gleich großer Gruppen je Merkmal
  const S = [], bin = new Uint8Array(n * d); for (let f = 0; f < d; f++) { const v = new Float64Array(n); for (let i = 0; i < n; i++) v[i] = X[i * d + f]; v.sort(); const s = []; for (let j = 1; j < faecher; j++) { const x = v[Math.floor((j * n) / faecher)]; if ((!s.length || x > s.at(-1)) && x < v[n - 1]) s.push(x); } S.push(s); for (let i = 0; i < n; i++) { const x = X[i * d + f]; let j = 0; while (j < s.length && x > s[j]) j++; bin[i * d + f] = j; } }
  const res = Float64Array.from(y, (v) => v - b0), idx = Int32Array.from({ length: n }, (_, i) => i), G = new Float64Array(faecher), Z = new Int32Array(faecher); if (uhr) uhr.n += n * d * 4;
  const teile = (I, t) => {
    let s = 0; for (const i of I) s += res[i]; const m = s / I.length; if (t >= tiefe || I.length < blatt * 2) return { w: m * rate, I }; let best = null; const g0 = (s * s) / I.length;
    for (let f = 0; f < d; f++) { if (S[f].length === 0 || r() > zuege) continue; G.fill(0); Z.fill(0); for (const i of I) { const b = bin[i * d + f]; G[b] += res[i]; Z[b]++; } if (uhr) uhr.n += I.length; let gl = 0, nl = 0; for (let j = 0; j < S[f].length; j++) { gl += G[j]; nl += Z[j]; const nr = I.length - nl; if (nl < blatt) continue; if (nr < blatt) break; const q = (gl * gl) / nl + ((s - gl) * (s - gl)) / nr - g0; if (!best || q > best.q) best = { q, f, j }; } }
    if (!best || best.q < 1e-9) return { w: m * rate, I }; const L = [], R = []; for (const i of I) (bin[i * d + best.f] <= best.j ? L : R).push(i); return { f: best.f, s: S[best.f][best.j], l: teile(L, t + 1), r: teile(R, t + 1) }; };
  const wende = (K) => { if (K.I) { for (const i of K.I) res[i] -= K.w; delete K.I; return; } wende(K.l); wende(K.r); };
  for (let b = 0; b < baeume; b++) { const K = teile(idx, 0); wende(K); if (K.f === undefined && Math.abs(K.w) < 1e-9) break; W.B.push(K); } return W;
}
/** Schätzt. uhr: zählt einen Schritt je Frage */
export function schaetze(W, x, uhr = null) { let s = W.basis, n = 0; for (let b = 0; b < W.B.length; b++) { let K = W.B[b]; while (K.f !== undefined) { K = x[K.f] <= K.s ? K.l : K.r; n++; } s += K.w; } if (uhr) uhr.n += n + 1; return s; }
/** Kompakt zum Aufheben: Zahlen gerundet. Wie viele Fragen stehen darin? */
const rund = (v) => Number(v.toPrecision(5)), eng = (K) => (K.f === undefined ? rund(K.w) : [K.f, rund(K.s), eng(K.l), eng(K.r)]), weit = (K) => (Array.isArray(K) ? { f: K[0], s: K[1], l: weit(K[2]), r: weit(K[3]) } : { w: K });
export const waldText = (W) => ({ d: W.d, b: rund(W.basis), B: W.B.map(eng) }), waldAus = (t) => ({ d: t.d, basis: t.b, B: t.B.map(weit) });
export const fragen = (W) => { let n = 0; const g = (K) => { if (K.f === undefined) return; n++; g(K.l); g(K.r); }; W.B.forEach(g); return n; };
