// Was man sieht, hält auch. Aus den gezeichneten Dreiecken eines Bauwerks oder Dings wird alles, woran man sich stößt und worauf man steht.
//
// Die Bauhütte beschreibt Mauern und Böden schon als glatte Formen (werkzeug.js · fest). Sie bleiben, weil man an ihnen ohne Ruckeln entlanggleitet.
// Vieles hatte aber keine Form: Säulen, Bänke, Geländer, Brunnenränder, fast alle erfundenen Dinge. Hier wird jedes Stück geprüft: Steckt es ganz in einer
// der glatten Formen, ist es erledigt. Sonst kommen seine wirklichen Dreiecke in einen Baum aus Kästen und halten selbst auf. Umgekehrt fällt eine Form weg, wenn
// ringsum gar nichts gezeichnet ist – sonst liefe man gegen Luft.
//
// Entsteht im Rechenfaden, gleich nach dem Netz (werk.js), und gilt darum für alles: für Entworfenes, Erfundenes und was erst nachts dazukommt.

const DUENN = 0.05, FLACH = 0.21, DICK = 0.45, HALT = 128, PI = Math.PI;       // FLACH: So dick ist ein Boden (formen.js · PLATTE). Balken und Platten darunter, bis DICK, halten von der Seite und von unten auf, tragen aber nicht; was noch tiefer reicht, ist ein Sockel
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), wink = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Dreiecke in einem Baum aus Kästen. T: 9 Zahlen je Dreieck, N: Normale, L: Stoff – alles in der Reihenfolge der Blätter.
 * Knoten in Vorordnung: K 6 Zahlen (x0, x1, y0, y1, z0, z1), W [weiter, von, zahl]: weiter ist der nächste Knoten, wenn dieser nicht passt; zahl 0: kein Blatt
 */
// Jedes Mal frische Felder: Der Rechenfaden gibt sie weg, ein geteiltes leeres Feld wäre beim zweiten Mal schon verschenkt, und der Faden stürbe daran
const leer = () => ({ T: new Float32Array(0), N: new Float32Array(0), L: new Uint8Array(0), K: new Float32Array(0), W: new Int32Array(0), n: 0, x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 });
export function gitter(T0, N0, L0) {
  const n = T0.length / 9; if (!n) return leer(); const B = new Float32Array(n * 6), M = new Float32Array(n * 3), I = new Uint32Array(n); for (let t = 0; t < n; t++) { const o = t * 9; I[t] = t; for (let a = 0; a < 3; a++) { const p = T0[o + a], q = T0[o + 3 + a], r = T0[o + 6 + a], lo = Math.min(p, q, r), hi = Math.max(p, q, r); B[t * 6 + a * 2] = lo; B[t * 6 + a * 2 + 1] = hi; M[t * 3 + a] = (lo + hi) / 2; } }
  const K = new Float32Array(Math.max(1, n) * 12), W = new Int32Array(Math.max(1, n) * 6); let k = 0; const teile = (von, bis) => {
    const me = k++, o = me * 6; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity, a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity, c0 = Infinity, c1 = -Infinity; for (let i = von; i < bis; i++) { const q = I[i] * 6, m = I[i] * 3; if (B[q] < x0) x0 = B[q]; if (B[q + 1] > x1) x1 = B[q + 1]; if (B[q + 2] < y0) y0 = B[q + 2]; if (B[q + 3] > y1) y1 = B[q + 3]; if (B[q + 4] < z0) z0 = B[q + 4]; if (B[q + 5] > z1) z1 = B[q + 5]; const u = M[m], v = M[m + 1], w = M[m + 2]; if (u < a0) a0 = u; if (u > a1) a1 = u; if (v < b0) b0 = v; if (v > b1) b1 = v; if (w < c0) c0 = w; if (w > c1) c1 = w; } K[o] = x0; K[o + 1] = x1; K[o + 2] = y0; K[o + 3] = y1; K[o + 4] = z0; K[o + 5] = z1;
    if (bis - von <= 5) { W[me * 3 + 1] = von; W[me * 3 + 2] = bis - von; } else { const da = a1 - a0, db = b1 - b0, dc = c1 - c0, ax = da >= db && da >= dc ? 0 : db >= dc ? 1 : 2, mitte = ax === 0 ? (a0 + a1) / 2 : ax === 1 ? (b0 + b1) / 2 : (c0 + c1) / 2; let i = von, j = bis - 1; while (i <= j) { if (M[I[i] * 3 + ax] < mitte) i++; else { const h = I[i]; I[i] = I[j]; I[j] = h; j--; } } if (i === von || i === bis || Math.max(da, db, dc) < 1e-7) i = (von + bis) >> 1; teile(von, i); teile(i, bis); } W[me * 3] = k; };
  teile(0, n); const T = new Float32Array(n * 9), N = new Float32Array(n * 3), L = new Uint8Array(n); for (let i = 0; i < n; i++) { const t = I[i]; for (let q = 0; q < 9; q++) T[i * 9 + q] = T0[t * 9 + q]; N[i * 3] = N0[t * 3]; N[i * 3 + 1] = N0[t * 3 + 1]; N[i * 3 + 2] = N0[t * 3 + 2]; L[i] = L0[t]; } return { T, N, L, K: K.slice(0, k * 6), W: W.slice(0, k * 3), n, x0: K[0], x1: K[1], y0: K[2], y1: K[3], z0: K[4], z1: K[5] };
}

/** Liegt der Punkt in einer der glatten Formen (oder höchstens rand davor)? */
export function inForm(F, x, y, z, rand) {
  for (const f of F) {
    if (f.t === 'w') { if (y < f.y0 - 0.3 || y > f.y1 + rand) continue; const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, s = ((x - f.x0) * ux + (z - f.z0) * uz) / l, q = Math.abs((x - f.x0) * uz - (z - f.z0) * ux) / l; if (q > f.d + rand || s < -rand - 0.12 || s > l + rand + 0.12) continue; if (f.L?.some((o) => Math.abs(s - o[0]) < o[1] - rand && y > o[2] + rand && y < o[3] - rand)) continue; return true; }
    if (f.t === 'r') { if (y < f.y0 - 0.3 || y > f.y1 + rand) continue; const d = Math.hypot(x - f.x, z - f.z); if (d > f.r + rand || d < f.r - f.d - rand) continue; const a = Math.atan2(x - f.x, z - f.z); if (f.L?.some((o) => Math.abs(wink(a - o[0])) < o[1] - rand / f.r && y > o[2] + rand && y < o[3] - rand)) continue; return true; }
    if (f.t === 'k') { if (y < f.y0 - 0.3 || y > f.y1 + rand) continue; if (Math.hypot(x - f.x, z - f.z) <= f.r + rand) return true; }
  } return false;
}
/** Wie weit steht ein Punkt, der zu einer Form zählt, vor deren glatter Fläche? Merkt sich je Form den größten Vorsprung (vor): Kamera und Licht halten davor an, der Leib gleitet weiter an der glatten */
function vorsprung(F, x, y, z) {
  let b = null, bw = 0.2; for (const f of F) { if (f.t !== 'w' && f.t !== 'r' && f.t !== 'k') continue; let e; if (y < f.y0 - 0.3 || y > f.y1 + 0.1) continue; if (f.t === 'w') { const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, s = ((x - f.x0) * ux + (z - f.z0) * uz) / l, q = Math.abs((x - f.x0) * uz - (z - f.z0) * ux) / l; e = Math.max(q - f.d, -s, s - l); } else { const d = Math.hypot(x - f.x, z - f.z); e = f.t === 'k' ? d - f.r : Math.max(d - f.r, f.r - f.d - d); } if (e < bw) { bw = e; b = f; } } if (b && bw > (b.vor || 0)) b.vor = Math.min(0.12, bw + 0.004);
}
/** Gehört der Punkt zu einem glatten Boden? tief: So weit darunter zählt noch dazu. Treppen: 2 – sie tragen glatt, aber jede Stufe ist auch von der Seite und von unten fest */
function imBoden(F, x, y, z, tief) {
  let da = 0; for (const f of F) {
    if (f.t === 'f') { if (y > f.y + 0.07 || y < f.y - tief) continue; const dx = x - f.x, dz = z - f.z; if (f.rund) { if (dx * dx + dz * dz > (f.hx + 0.12) ** 2) continue; } else { const c = Math.cos(f.d), s = Math.sin(f.d); if (Math.abs(dx * c - dz * s) > f.hx + 0.12 || Math.abs(dx * s + dz * c) > f.hz + 0.12) continue; } return 1; }
    if (f.t === 't') { const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, t = ((x - f.x0) * ux + (z - f.z0) * uz) / (l * l), q = Math.abs((x - f.x0) * uz - (z - f.z0) * ux) / l; if (t < -0.06 || t > 1.08 || q > f.b + 0.1) continue; const h = f.y0 + (f.y1 - f.y0) * klemm(t + 0.12 / l, 0, 1); if (y < h + 0.12 && y > h - DICK) da = 2; }
    if (f.t === 's') { const dx = x - f.x, dz = z - f.z, r = Math.hypot(dx, dz); if (r < f.r0 - 0.2 || r > f.r1 + 0.2 || y > f.y1 + 0.2 || y < f.y0 - 0.5) continue; let a = Math.atan2(dx, dz) - f.a0; a = ((a % (2 * PI)) + 2 * PI) % (2 * PI); const h = f.y0 + (a / (2 * PI)) * f.steig + 0.12, k = Math.round((y - h) / f.steig), e = y - h - k * f.steig; if (h + k * f.steig > f.y1 + 0.125) continue; if (e < 0.16 && e > -DICK) da = 2; }          // hinter der letzten Stufe beginnt der Boden, der trägt selbst
  } return da;
}

/**
 * Alles Feste eines Netzes. r: Ergebnis von baue() (p, b, s, i, fest). Verändert nichts daran.
 * @returns {{ fest: object[], netz: object, weg: number, stuecke: number }} glatte Formen, die wirklich zu sehen sind, und die Dreiecke von allem übrigen
 */
export function festnetz(r) {
  const UNTEN = -0.25 - (r.luft || 0);          // luft: So weit unter seinem Nullpunkt steht ein Bauwerk frei (Stege auf Pfählen). Sonst gilt, was tiefer liegt, als vergraben
  const { p, b, i: I, s } = r, V = p.length / 3, stueck = new Int32Array(V); let n = 0; for (let v = 1; v < V; v++) { const o = v * 4, a = o - 4; if (b[o] !== b[a] || b[o + 1] !== b[a + 1] || b[o + 2] !== b[a + 2] || b[o + 3] !== b[a + 3]) n++; stueck[v] = n; } const S = V ? n + 1 : 0;
  // Umfang je Stück. Was sich bewegt (Räder, Flügel, Fahnen), gehört nicht zum Festen
  const B = new Float32Array(S * 6).fill(Infinity), an = new Int32Array(S).fill(-1), bis = new Int32Array(S), regt = new Uint8Array(S), da = new Uint32Array(S); for (let k = 0; k < S; k++) B[k * 6 + 1] = B[k * 6 + 3] = B[k * 6 + 5] = -Infinity;
  for (let v = 0; v < V; v++) { const k = stueck[v], o = k * 6, x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2]; if (an[k] < 0) an[k] = v; bis[k] = v + 1; if (x < B[o]) B[o] = x; if (x > B[o + 1]) B[o + 1] = x; if (y < B[o + 2]) B[o + 2] = y; if (y > B[o + 3]) B[o + 3] = y; if (z < B[o + 4]) B[o + 4] = z; if (z > B[o + 5]) B[o + 5] = z; if (s[v * 4] >= 64 || Math.abs(b[v * 4 + 3]) >= 8) regt[k] = 1; }
  for (let k = 0; k < I.length; k += 3) da[stueck[I[k]]]++;
  // 1. Welche Formen sieht man wirklich? Rundum abgetastet; wo weniger als die Hälfte der Stellen ein festes Dreieck in Griffweite hat, steht dort nichts
  const alle = netzAus(r, stueck, (k) => !regt[k]), sicht = (x, y, z, q) => punktnah(alle, x, y, z, q) < q, F = []; let weg = 0;
  for (const f of r.fest) { if (f.t !== 'w' && f.t !== 'r' && f.t !== 'k') { F.push(f); continue; } let m = 0, g = 0; const lo = Math.max(f.y0, -0.2), hi = Math.min(f.y1, lo + 7); for (let u = 0; u < 3; u++) { const y = lo + (hi - lo) * [0.12, 0.45, 0.8][u]; if (f.t === 'w') { const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, k = klemm(Math.ceil(l / 0.7), 2, 16); for (let j = 0; j < k; j++) { const e = ((j + 0.5) / k) * l; if (f.L?.some((o) => Math.abs(e - o[0]) < o[1] && y > o[2] && y < o[3])) continue; for (const w of [-1, 1]) { m++; g += sicht(f.x0 + (ux / l) * e + (uz / l) * w * f.d, y, f.z0 + (uz / l) * e - (ux / l) * w * f.d, 0.15); } } } else { const k = klemm(Math.ceil(f.r * 5), 8, 22); for (let j = 0; j < k; j++) { const a = (j / k) * 2 * PI; if (f.t === 'r' && f.L?.some((o) => Math.abs(wink(a - o[0])) < o[1] && y > o[2] && y < o[3])) continue; m++; g += sicht(f.x + Math.sin(a) * f.r, y, f.z + Math.cos(a) * f.r, 0.13 + 0.02 * f.r); } } } if (m && g / m < (f.t === 'k' ? 0.75 : 0.5)) weg++; else F.push(f); }          // ein aufrechter Stein ist keine Walze: dann lieber seine wirklichen Flächen
  // 2. Welche Stücke stecken schon in einer Form oder einem Boden? Der Rest hält mit seinen eigenen Dreiecken. rest: 1 hält nur von der Seite und von unten auf (der Boden darüber trägt glatt), 2 trägt auch selbst
  // Geprüft werden Ecken und Mitten der Flächen: Eine Scheibe im Fenster hat ihre Ecken in der Mauer, sie selbst steht im Freien
  const rest = new Uint8Array(S), zeug = new Uint8Array(S); let zahl = 0; for (let k = 0; k < S; k++) { if (regt[k] || !da[k]) continue; const o = k * 6; if (B[o + 3] < UNTEN || Math.max(B[o + 1] - B[o], B[o + 3] - B[o + 2], B[o + 5] - B[o + 4]) < DUENN) continue; zeug[k] = 1; }
  const wo = (k, x, y, z) => { if (y <= UNTEN) return; if (inForm(F, x, y, z, 0.085)) { vorsprung(F, x, y, z); return; } const q = imBoden(F, x, y, z, FLACH); if (q === 1) return; rest[k] = Math.max(rest[k], q === 2 || imBoden(F, x, y, z, DICK) ? 1 : 2); };          // 1: gehört unter eine Lauffläche, 2: steht frei
  for (let k = 0; k < S; k++) if (zeug[k]) { const st = Math.max(1, Math.floor((bis[k] - an[k]) / 28)); for (let v = an[k]; v < bis[k] && rest[k] < 2; v += st) wo(k, p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); }
  const nr = new Uint32Array(S); for (let i = 0; i < I.length; i += 3) { const k = stueck[I[i]]; if (!zeug[k] || rest[k] === 2) continue; const st = Math.max(1, Math.floor(da[k] / 40)); if (nr[k]++ % st) continue; const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; wo(k, (p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3); }
  for (let k = 0; k < S; k++) if (rest[k]) zahl++;
  return { fest: F, netz: netzAus(r, stueck, (k) => rest[k], (k) => rest[k] === 1), weg, stuecke: zahl };
}
/** Sammelt die festen Dreiecke der gewählten Stücke. nurHalt: diese tragen nicht, sie halten nur auf (Bit 128 im Stoff) */
function netzAus({ p, i: I, s }, stueck, nimm, nurHalt = null) {
  let n = 0; const M = new Uint8Array(I.length / 3); for (let k = 0; k < I.length; k += 3) if (nimm(stueck[I[k]])) { M[k / 3] = 1; n++; } const T = new Float32Array(n * 9), N = new Float32Array(n * 3), L = new Uint8Array(n); let o = 0;
  for (let k = 0; k < I.length; k += 3) { if (!M[k / 3]) continue; const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue; for (let q = 0; q < 3; q++) { T[o * 9 + q] = p[a + q]; T[o * 9 + 3 + q] = p[b + q]; T[o * 9 + 6 + q] = p[c + q]; } N[o * 3] = nx / l; N[o * 3 + 1] = ny / l; N[o * 3 + 2] = nz / l; L[o] = (s[I[k] * 4] % 64) + (nurHalt?.(stueck[I[k]]) ? HALT : 0); o++; }
  return gitter(o === n ? T : T.slice(0, o * 9), o === n ? N : N.slice(0, o * 3), o === n ? L : L.slice(0, o));
}
/** Felder, die beim Schicken aus dem Rechenfaden mitwandern */
export const lasten = (G) => [G.T.buffer, G.N.buffer, G.L.buffer, G.K.buffer, G.W.buffer];

// ───────────────────────────────────────────────────────────────────────────── Fragen an das Gitter ──

const Z = new Float64Array(3);
/** Ruft f(t) für jedes Dreieck auf, dessen Kasten diesen Kasten berührt; f gibt true zurück: genug */
export function nah(G, x0, x1, y0, y1, z0, z1, f) {
  if (!G.n) return; const { K, W, T } = G, E = W.length / 3; for (let i = 0; i < E; ) { const o = i * 6, w = i * 3; if (K[o] > x1 || K[o + 1] < x0 || K[o + 2] > y1 || K[o + 3] < y0 || K[o + 4] > z1 || K[o + 5] < z0) { i = W[w]; continue; } const zahl = W[w + 2]; for (let t = W[w + 1], e = t + zahl; t < e; t++) { const q = t * 9, a = T[q], b = T[q + 3], c = T[q + 6]; if ((a > x1 && b > x1 && c > x1) || (a < x0 && b < x0 && c < x0)) continue; const u = T[q + 2], v = T[q + 5], s = T[q + 8]; if ((u > z1 && v > z1 && s > z1) || (u < z0 && v < z0 && s < z0)) continue; const g = T[q + 1], h = T[q + 4], j = T[q + 7]; if ((g > y1 && h > y1 && j > y1) || (g < y0 && h < y0 && j < y0)) continue; if (f(t)) return; } i++; }
}
/** Nächster Punkt eines Dreiecks (nach Ericson). Schreibt ihn nach Z */
function naechster(T, o, x, y, z) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2], bx = T[o + 3], by = T[o + 4], bz = T[o + 5], cx = T[o + 6], cy = T[o + 7], cz = T[o + 8], abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = x - ax, apy = y - ay, apz = z - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; if (d1 <= 0 && d2 <= 0) { Z[0] = ax; Z[1] = ay; Z[2] = az; return; }
  const bpx = x - bx, bpy = y - by, bpz = z - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz; if (d3 >= 0 && d4 <= d3) { Z[0] = bx; Z[1] = by; Z[2] = bz; return; } const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); Z[0] = ax + v * abx; Z[1] = ay + v * aby; Z[2] = az + v * abz; return; }
  const cpx = x - cx, cpy = y - cy, cpz = z - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz; if (d6 >= 0 && d5 <= d6) { Z[0] = cx; Z[1] = cy; Z[2] = cz; return; } const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); Z[0] = ax + w * acx; Z[1] = ay + w * acy; Z[2] = az + w * acz; return; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); Z[0] = bx + w * (cx - bx); Z[1] = by + w * (cy - by); Z[2] = bz + w * (cz - bz); return; } const k = 1 / (va + vb + vc), v = vb * k, w = vc * k; Z[0] = ax + abx * v + acx * w; Z[1] = ay + aby * v + acy * w; Z[2] = az + abz * v + acz * w;
}
const S = new Int32Array(96), kasten2 = (K, o, x, y, z) => { const a = x < K[o] ? K[o] - x : x > K[o + 1] ? x - K[o + 1] : 0, b = y < K[o + 2] ? K[o + 2] - y : y > K[o + 3] ? y - K[o + 3] : 0, c = z < K[o + 4] ? K[o + 4] - z : z > K[o + 5] ? z - K[o + 5] : 0; return a * a + b * b + c * c; };
/** Abstand eines Punkts zum nächsten Dreieck, höchstens weit. aus: { x, y, z, l } nächster Punkt und Stoff */
export function punktnah(G, x, y, z, weit, aus = null) {
  if (!G.n) return weit; const { K, W, T, L } = G; let b = weit, b2 = b * b, s = 0; S[s++] = 0; while (s) { const i = S[--s], o = i * 6; if (kasten2(K, o, x, y, z) >= b2) continue; const zahl = W[i * 3 + 2]; if (zahl) { for (let t = W[i * 3 + 1], e = t + zahl; t < e; t++) { naechster(T, t * 9, x, y, z); const d2 = (Z[0] - x) ** 2 + (Z[1] - y) ** 2 + (Z[2] - z) ** 2; if (d2 < b2) { b2 = d2; if (aus) { aus.x = Z[0]; aus.y = Z[1]; aus.z = Z[2]; aus.l = L[t] & 63; } } } if (b2 < 1e-12) return 0; continue; } const l = i + 1, r = W[l * 3], dl = kasten2(K, l * 6, x, y, z), dr = kasten2(K, r * 6, x, y, z); if (dl < dr) { if (dr < b2) S[s++] = r; if (dl < b2) S[s++] = l; } else { if (dl < b2) S[s++] = l; if (dr < b2) S[s++] = r; } } return Math.sqrt(b2);
}
/** Höchste begehbare Fläche an dieser Stelle, die nicht über maxY liegt */
export function netzDeck(G, x, z, maxY) { let y = -Infinity; const { T, N, L } = G; nah(G, x, x, -1e9, maxY, z, z, (t) => { if (N[t * 3 + 1] < 0.55 || L[t] >= HALT) return false; const o = t * 9, ax = T[o], az = T[o + 2], bx = T[o + 3], bz = T[o + 5], cx = T[o + 6], cz = T[o + 8], q = (bz - az) * (cx - ax) - (bx - ax) * (cz - az); if (q < 1e-9) return false; const u = ((bz - z) * (cx - x) - (bx - x) * (cz - z)) / q, v = ((cz - z) * (ax - x) - (cx - x) * (az - z)) / q, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) return false; const h = u * T[o + 1] + v * T[o + 4] + w * T[o + 7]; if (h <= maxY && h > y) y = h; return false; }); return y; }
/** Trifft die Strecke a → b etwas? @returns {number} 0…1 Anteil bis zum ersten Treffer, 1: frei */
export function netzStrahl(G, ax, ay, az, bx, by, bz, aus = null) {
  if (!G.n) return 1; const dx = bx - ax, dy = by - ay, dz = bz - az, { K, W, T, N, L } = G, ix = 1 / (Math.abs(dx) < 1e-12 ? 1e-12 : dx), iy = 1 / (Math.abs(dy) < 1e-12 ? 1e-12 : dy), iz = 1 / (Math.abs(dz) < 1e-12 ? 1e-12 : dz), E = W.length / 3; let best = 1;
  for (let i = 0; i < E; ) { const o = i * 6; let lo = 0, hi = best; { const a = (K[o] - ax) * ix, b = (K[o + 1] - ax) * ix; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); } { const a = (K[o + 2] - ay) * iy, b = (K[o + 3] - ay) * iy; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); } { const a = (K[o + 4] - az) * iz, b = (K[o + 5] - az) * iz; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); } if (lo > hi + 1e-7) { i = W[i * 3]; continue; }
    for (let t = W[i * 3 + 1], e = t + W[i * 3 + 2]; t < e; t++) { const q0 = t * 9, nx = N[t * 3], ny = N[t * 3 + 1], nz = N[t * 3 + 2], q = nx * dx + ny * dy + nz * dz; if (Math.abs(q) < 1e-9) continue; const s = ((T[q0] - ax) * nx + (T[q0 + 1] - ay) * ny + (T[q0 + 2] - az) * nz) / q; if (s < 0 || s >= best) continue; const x = ax + dx * s, y = ay + dy * s, z = az + dz * s; let drin = true; for (let c = 0; c < 3 && drin; c++) { const u = q0 + c * 3, v = q0 + ((c + 1) % 3) * 3, ux = T[v] - T[u], uy = T[v + 1] - T[u + 1], uz = T[v + 2] - T[u + 2], wx = x - T[u], wy = y - T[u + 1], wz = z - T[u + 2]; if ((uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz < -1e-7) drin = false; } if (!drin) continue; best = s; if (aus) { aus.nx = nx; aus.ny = ny; aus.nz = nz; aus.l = L[t] & 63; } } i++; }
  return best;
}
