// Relief: Der Fels bekommt Beulen, Brüche und Fugen im Netz selbst, nicht nur im Licht.
//
// Das Steinmetzwerk (werk.js) formt eine Höhle in Maschen von rund einem halben Meter. Das gibt den Gang, aber keinen Stein: Jede Wand sähe aus wie ein
// Foto auf einer Plane. Wo jemand nahe steht, teilt dieses Programm darum jedes Dreieck in sechzehn und schiebt die neuen Ecken dorthin, wo echter Fels
// läge. Zwei Dinge bestimmen wohin: die Höhen des eingescannten Gesteins (hoehen.js), aufgelegt wie im Schattierer (licht.js, dreiseitig), sodass ein
// Stein im Bild auch im Raum vorsteht – und Klüfte: Fels bricht in Blöcke, jeder liegt ein wenig schief, dazwischen klaffen Fugen.
//
// Nachbarn dürfen verschieden fein sein. Damit am Rand eines Stücks kein Spalt bleibt, stehen dort nur die groben Ecken vor, und zwar überall gleich; was
// dazwischenliegt, bleibt auf der geraden Kante. Am Fuß der Wand läuft alles aus: Der Boden ist der, auf dem man geht.

import { HOEHEN } from './hoehen.js';
import { rau3 } from './masse.js';
import { GESTEIN } from './lagen.js';

const G = 64, T = {}, misch = (a, b, t) => a + (b - a) * t, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), stufe = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const tafel = (n) => (T[n] ||= Uint8Array.from(atob(HOEHEN[n]), (c) => c.charCodeAt(0)));
function hol(t, u, v) { u = (u - Math.floor(u)) * G - 0.5; v = (v - Math.floor(v)) * G - 0.5; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, i0 = i & 63, i1 = (i + 1) & 63, j0 = (j & 63) * G, j1 = ((j + 1) & 63) * G; return ((t[j0 + i0] * (1 - a) + t[j0 + i1] * a) * (1 - b) + (t[j1 + i0] * (1 - a) + t[j1 + i1] * a) * b) / 255 - 0.5; }
/** Höhe des Gesteins an einer Stelle, −0,5…0,5, von drei Seiten aufgelegt wie im Bild */
function scan(t, w, x, y, z, nx, ny, nz) { let a = nx ** 6, b = ny ** 6, c = nz ** 6; const l = a + b + c || 1; a /= l; b /= l; c /= l; x /= w; y /= w; z /= w; let s = 0; if (a > 0.03) s += a * hol(t, (z + 0.17) * (nx < 0 ? 1 : -1), -y); if (b > 0.03) s += b * hol(t, x, z); if (c > 0.03) s += c * hol(t, (x + 0.61) * (nz > 0 ? 1 : -1), -(y + 0.33)); return s; }
const zahl = (i, j, k, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683) ^ Math.imul(s, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return h; }, K = { v: 0, k: 1 };
/** Klüfte: In welchem Block liegt die Stelle, wie steht er vor (v, rund −1…1), und wie weit ist die nächste Fuge (k, 0 in der Fuge)? */
function kluft(x, y, z, g, s) {
  x /= g; y /= g * 0.66; z /= g; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let d1 = 99, d2 = 99, H = 0, bx = 0, by = 0, bz = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const h = zahl(i + a, j + b, k + c, s), px = i + a + 0.5 + ((h & 255) / 255 - 0.5) * 0.86 - x, py = j + b + 0.5 + (((h >> 8) & 255) / 255 - 0.5) * 0.86 - y, pz = k + c + 0.5 + (((h >> 16) & 255) / 255 - 0.5) * 0.86 - z, d = px * px + py * py + pz * pz; if (d < d1) { d2 = d1; d1 = d; H = h; bx = px; by = py; bz = pz; } else if (d < d2) d2 = d; }
  const q = Math.imul(H, 2654435769) >>> 0, r0 = (q & 1023) / 511.5 - 1, r1 = ((q >> 10) & 1023) / 511.5 - 1, r2 = ((q >> 20) & 1023) / 511.5 - 1, r3 = (((q >>> 5) ^ (H >>> 3)) & 1023) / 511.5 - 1; K.v = 0.62 * r0 - (bx * r1 + by * r2 + bz * r3) * 0.85; K.k = klemm((Math.sqrt(d2) - Math.sqrt(d1)) / 0.24, 0, 1); return K;
}
/** Wie stark das Gestein einer Schicht vorsteht: Klüfte groß, Klüfte klein, Scan (in Metern) */
const HUB = { 0: [0.26, 0.085, 0.24], 1: [0.22, 0.08, 0.2], 2: [0, 0.05, 0.22], karst: [0.16, 0.05, 0.2] };

/** @param {string|number} art Schicht 0…2 oder 'karst' */
export function gestein(art) {
  const [N, W] = GESTEIN[art], a = tafel(N[0]), b = tafel(N[1]), [h1, h2, h3] = HUB[art];
  /** Welches der beiden Gesteine steht hier an? 0…1. Der Schattierer bekommt dieselbe Zahl (aM.z) */
  const wahl = (x, y, z) => stufe(0.42, 0.62, 0.5 + 0.5 * rau3(x * 0.21 + 5, y * 0.21 + 5, z * 0.21 + 5, 3) + 0.15 * rau3(x * 0.62 + 11, y * 0.62 + 11, z * 0.62 + 11, 7));
  /** So weit steht der Fels hier vor (Meter, längs der Normale zur Luft hin). roh: 0 gehauen … 1 gewachsen, fuss: Höhe über dem Boden, sel: wahl() */
  const hub = (x, y, z, nx, ny, nz, roh, fuss, sel, fuge = null) => {
    const frei = klemm((fuss - 0.1) / 0.8, 0, 1) * (ny > 0.75 ? klemm((1 - ny) * 4, 0, 1) : 1); if (frei <= 0) { if (fuge) fuge.v = 0; return 0; } const wx = x + 0.16 * rau3(x * 1.1, y * 1.1, z * 1.1, 91), wy = y + 0.16 * rau3(x * 1.1, y * 1.1, z * 1.1, 92), wz = z + 0.16 * rau3(x * 1.1, y * 1.1, z * 1.1, 93), ruhig = roh < 0 ? misch(1, 0.12, Math.min(1, -roh)) : 1, kr = misch(0.6, 1, Math.max(0, roh)); let s = 0, f = 0;
    if (h1) { const q = kluft(wx, wy, wz, 1.45, 5), k = q.k; s += h1 * kr * (q.v * k - 0.42 * (1 - k)); f = 1 - k; } if (h2) { const q = kluft(wx, wy, wz, 0.52, 6), k = q.k; s += h2 * (q.v * k - 0.5 * (1 - k)); f = Math.max(f, 0.6 * (1 - k)); }
    s += h3 * (sel < 0.02 ? scan(a, W[0], x, y, z, nx, ny, nz) : sel > 0.98 ? scan(b, W[1], x, y, z, nx, ny, nz) : misch(scan(a, W[0], x, y, z, nx, ny, nz), scan(b, W[1], x, y, z, nx, ny, nz), sel)); if (fuge) fuge.v = f * frei; return frei * ruhig * (s - 0.08);
  };
  return { wahl, hub };
}

/**
 * Teilt ein Stück Höhle und schiebt es zurecht. r: { p, n, a: [Schatten, nass, roh, Höhe über dem Boden], i } aus werk.js, stufen: 0, 1, 2 (jedes Dreieck 1, 4, 16)
 * @returns {{ p: Float32Array, n: Int8Array ×4 (glatt, fürs Auflegen der Bilder), b: Int8Array ×4 (mit Relief, fürs Licht), a: Float32Array [Schatten, nass, Gestein, Höhe], i }}
 */
export function relief(r, art, stufen = 0) {
  const { wahl, hub } = gestein(art), P = Array.from(r.p), N = Array.from(r.n), A = Array.from(r.a); let I = r.i, V = null; const n0 = P.length / 3, EL = [null], rand = new Set();
  { const M = new Map(); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + ((e + 1) % 3)], k = a < b ? a * 4194304 + b : b * 4194304 + a; M.set(k, (M.get(k) || 0) + 1); } V = M; for (const [k, z] of M) if (z === 1) { rand.add(Math.floor(k / 4194304)); rand.add(k % 4194304); } }
  const kante = new Set(); for (const [k, z] of V) if (z === 1) kante.add(k); const El = [], er = []; void EL;
  for (let s = 0; s < stufen; s++) {
    const M = new Map(), J = new Uint32Array(I.length * 4), neu = []; let w = 0; const mitte = (a, b) => { const k = a < b ? a * 4194304 + b : b * 4194304 + a; let m = M.get(k); if (m !== undefined) return m; m = P.length / 3; M.set(k, m); const a3 = a * 3, b3 = b * 3, a4 = a * 4, b4 = b * 4; P.push((P[a3] + P[b3]) / 2, (P[a3 + 1] + P[b3 + 1]) / 2, (P[a3 + 2] + P[b3 + 2]) / 2); const x = N[a3] + N[b3], y = N[a3 + 1] + N[b3 + 1], z = N[a3 + 2] + N[b3 + 2], l = Math.hypot(x, y, z) || 1; N.push(x / l, y / l, z / l); for (let c = 0; c < 4; c++) A.push((A[a4 + c] + A[b4 + c]) / 2); if (kante.has(k)) { El[m] = [a, b]; er.push(m); neu.push(a < m ? a * 4194304 + m : m * 4194304 + a, b < m ? b * 4194304 + m : m * 4194304 + b); } return m; };
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], x = mitte(a, b), y = mitte(b, c), z = mitte(c, a); J[w++] = a; J[w++] = x; J[w++] = z; J[w++] = x; J[w++] = b; J[w++] = y; J[w++] = z; J[w++] = y; J[w++] = c; J[w++] = x; J[w++] = y; J[w++] = z; } I = J; for (const k of neu) kante.add(k);
  }
  const n = P.length / 3, p = new Float32Array(n * 3), a = new Float32Array(n * 4), b = new Float32Array(n * 3), F = { v: 0 }, fest = new Uint8Array(n);
  for (let k = 0; k < n; k++) { const k3 = k * 3, k4 = k * 4, x = P[k3], y = P[k3 + 1], z = P[k3 + 2], nx = N[k3], ny = N[k3 + 1], nz = N[k3 + 2], sel = wahl(x, y, z), e = El[k]; if (e) { const a3 = e[0] * 3, b3 = e[1] * 3; for (let c = 0; c < 3; c++) p[k3 + c] = (p[a3 + c] + p[b3 + c]) / 2; F.v = 0; } else { const h = hub(x, y, z, nx, ny, nz, A[k4 + 2], A[k4 + 3], sel, F); p[k3] = x + nx * h; p[k3 + 1] = y + ny * h; p[k3 + 2] = z + nz * h; } a[k4] = A[k4] * (1 - 0.45 * F.v * F.v); a[k4 + 1] = A[k4 + 1]; a[k4 + 2] = sel; a[k4 + 3] = A[k4 + 3]; }
  for (let t = 0; t < I.length; t += 3) { const q = I[t] * 3, v = I[t + 1] * 3, w = I[t + 2] * 3, ux = p[v] - p[q], uy = p[v + 1] - p[q + 1], uz = p[v + 2] - p[q + 2], wx = p[w] - p[q], wy = p[w + 1] - p[q + 1], wz = p[w + 2] - p[q + 2]; let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; if (x * N[q] + y * N[q + 1] + z * N[q + 2] < 0) { x = -x; y = -y; z = -z; } for (const e of [q, v, w]) { b[e] += x; b[e + 1] += y; b[e + 2] += z; } }
  // Am Rand kennt das Netz nur die halbe Umgebung. Dort folgt die Neigung aus dem Relief selbst, damit beide Nachbarn dasselbe Licht zeigen
  const d = 0.3; for (const k of rand) { const k3 = k * 3, k4 = k * 4, x = P[k3], y = P[k3 + 1], z = P[k3 + 2], nx = N[k3], ny = N[k3 + 1], nz = N[k3 + 2], s = Math.abs(ny) > 0.8 ? [1, 0, 0] : [0, 1, 0]; let tx = s[1] * nz - s[2] * ny, ty = s[2] * nx - s[0] * nz, tz = s[0] * ny - s[1] * nx; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const qx = ny * tz - nz * ty, qy = nz * tx - nx * tz, qz = nx * ty - ny * tx, sel = a[k4 + 2], ro = A[k4 + 2], fu = A[k4 + 3], h = (e, f) => hub(x + tx * e + qx * f, y + ty * e + qy * f, z + tz * e + qz * f, nx, ny, nz, ro, fu, sel), g1 = (h(d, 0) - h(-d, 0)) / (2 * d), g2 = (h(0, d) - h(0, -d)) / (2 * d); b[k3] = nx - tx * g1 - qx * g2; b[k3 + 1] = ny - ty * g1 - qy * g2; b[k3 + 2] = nz - tz * g1 - qz * g2; fest[k] = 1; }
  for (const k of er) { const [e, f] = El[k]; for (let c = 0; c < 3; c++) { const l1 = Math.hypot(b[e * 3], b[e * 3 + 1], b[e * 3 + 2]) || 1, l2 = Math.hypot(b[f * 3], b[f * 3 + 1], b[f * 3 + 2]) || 1; b[k * 3 + c] = b[e * 3 + c] / l1 + b[f * 3 + c] / l2; } }
  const v8 = (S) => { const o = new Int8Array(n * 4); for (let k = 0; k < n; k++) { const k3 = k * 3, l = Math.hypot(S[k3], S[k3 + 1], S[k3 + 2]) || 1; for (let c = 0; c < 3; c++) o[k * 4 + c] = Math.round((S[k3 + c] / l) * 127); } return o; };
  return { p, n: v8(N), b: v8(b), a, i: n > 65535 ? (I instanceof Uint32Array ? I : Uint32Array.from(I)) : Uint16Array.from(I), stufe: stufen, n0 };
}
