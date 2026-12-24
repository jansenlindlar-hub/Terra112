// Rauschfelder für die Wolken (Fassung 10) – beim Start gerechnet, keine Datei. Ohne three.js: läuft im Worker.
//
//   Raumfeld 64³ (zwei Kanäle, nach allen Seiten kachelbar)
//     r  Gestalt: weiches Rauschen, mit Zellrauschen ausgehöhlt – das ergibt die Blumenkohl-Form von Quellwolken
//     g  Einzelheiten: feines Zellrauschen, das die Ränder ausfranst
//   Karte 256² (vier Kanäle, kachelbar): wo überhaupt Wolken stehen
//     r  Vorkommen, gleichverteilt: „Bedeckung 0,3“ heißt dann wirklich drei Zehntel des Himmels
//     g  wie hoch die Wolke wächst     b, a  Schleierwolken (lange Fasern, zwei Lagen)

const hash = (x, y, z, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(s, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const GRAD = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];

/** Gradientenrauschen mit Periode n je Achse; x, y, z in Zellen. */
function perlin(x, y, z, n, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = fade(xf), v = fade(yf), w = fade(zf);
  let r = 0;
  for (let k = 0; k < 8; k++) {
    const dx = k & 1, dy = (k >> 1) & 1, dz = k >> 2;
    const g = GRAD[(hash(mod(xi + dx, n), mod(yi + dy, n), mod(zi + dz, n), s) * 12) | 0];
    r += (g[0] * (xf - dx) + g[1] * (yf - dy) + g[2] * (zf - dz)) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
  }
  return r;
}

/** Zellrauschen über ein ganzes Gitter: Abstand zum nächsten Kern, umgekehrt (1 = Kern). */
function worleyField(N, n, s, depth = N) {
  const pts = new Float32Array(n * n * n * 3), out = new Float32Array(N * N * depth), nz = depth === 1 ? 1 : n;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (z * n * n + y * n + x) * 3;
    pts[i] = hash(x, y, z, s); pts[i + 1] = hash(x, y, z, s + 1); pts[i + 2] = hash(x, y, z, s + 2);
  }
  const q = n / N;
  for (let z = 0; z < depth; z++) {
    const pz = depth === 1 ? 0.5 : (z + 0.5) * q, cz = Math.floor(pz);
    for (let y = 0; y < N; y++) {
      const py = (y + 0.5) * q, cy = Math.floor(py);
      for (let x = 0; x < N; x++) {
        const px = (x + 0.5) * q, cx = Math.floor(px);
        let best = 9;
        for (let dz = nz === 1 ? 0 : -1; dz <= (nz === 1 ? 0 : 1); dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const ax = cx + dx, ay = cy + dy, az = cz + dz, i = (mod(az, n) * n * n + mod(ay, n) * n + mod(ax, n)) * 3;
          const ex = ax + pts[i] - px, ey = ay + pts[i + 1] - py, ez = nz === 1 ? 0 : az + pts[i + 2] - pz, d = ex * ex + ey * ey + ez * ez;
          if (d < best) best = d;
        }
        out[z * N * N + y * N + x] = 1 - Math.min(1, Math.sqrt(best));
      }
    }
  }
  return out;
}

/** Werte so umsortieren, dass sie gleichverteilt zwischen 0 und 1 liegen (Rang statt Wert). */
function equalize(a) {
  const B = 4096, h = new Float64Array(B + 1);
  let lo = Infinity, hi = -Infinity;
  for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = B / Math.max(hi - lo, 1e-9);
  for (const v of a) h[Math.min(B - 1, ((v - lo) * k) | 0) + 1]++;
  for (let i = 1; i <= B; i++) h[i] += h[i - 1];
  for (let i = 0; i < a.length; i++) { const x = (a[i] - lo) * k, j = Math.min(B - 1, x | 0); a[i] = (h[j] + (h[j + 1] - h[j]) * (x - j)) / a.length; }
  return a;
}
const spread = (a) => { let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const k = 1 / Math.max(hi - lo, 1e-9); for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k; return a; };

/** @returns {{ size: number, shape: Uint8Array, mapSize: number, map: Uint8Array }} */
export function buildCloudNoise(size = 64, mapSize = 256) {
  const N = size, n3 = N * N * N;
  const w1 = worleyField(N, 4, 11), w2 = worleyField(N, 8, 23), w3 = worleyField(N, 16, 37);
  const form = new Float32Array(n3), fine = new Float32Array(n3);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = z * N * N + y * N + x, u = (x + 0.5) / N, v = (y + 0.5) / N, w = (z + 0.5) / N;
    const p = perlin(u * 4, v * 4, w * 4, 4, 5) + 0.5 * perlin(u * 8, v * 8, w * 8, 8, 6) + 0.25 * perlin(u * 16, v * 16, w * 16, 16, 7);
    const pn = Math.min(1, Math.max(0, p * 0.62 + 0.5)), wf = w1[i] * 0.625 + w2[i] * 0.25 + w3[i] * 0.125;
    form[i] = (pn - (wf - 1) * -1 * 0.55) + wf * 0.35;       // Rauschen, um die Zellränder vertieft
    fine[i] = w2[i] * 0.55 + w3[i] * 0.45;
  }
  equalize(form); spread(fine);
  const shape = new Uint8Array(n3 * 2);
  for (let i = 0; i < n3; i++) { shape[i * 2] = form[i] * 255 + 0.5; shape[i * 2 + 1] = fine[i] * 255 + 0.5; }

  const M = mapSize, m2 = M * M;
  const c1 = worleyField(M, 9, 51, 1), c2 = worleyField(M, 21, 63, 1);
  const cover = new Float32Array(m2), grow = new Float32Array(m2), ci1 = new Float32Array(m2), ci2 = new Float32Array(m2);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const i = y * M + x, u = (x + 0.5) / M, v = (y + 0.5) / M;
    const big = perlin(u * 3, v * 3, 0.5, 3, 71) + 0.5 * perlin(u * 6, v * 6, 0.5, 6, 72), mid = perlin(u * 12, v * 12, 0.5, 12, 73) + 0.5 * perlin(u * 24, v * 24, 0.5, 24, 74);
    cover[i] = c1[i] * 0.62 + c2[i] * 0.34 + big * 0.55 + mid * 0.22;
    grow[i] = perlin(u * 7, v * 7, 0.5, 7, 81) + 0.4 * perlin(u * 17, v * 17, 0.5, 17, 82);
    const wv = perlin(u * 5, v * 5, 0.5, 5, 91) * 0.12;
    ci1[i] = perlin(u * 5 + wv * 5, (v + wv) * 26, 0.5, 130, 92) + 0.6 * perlin(u * 11, (v + wv * 1.4) * 58, 0.5, 638, 93) + 0.5 * perlin(u * 3, v * 3, 0.5, 3, 94);
    ci2[i] = perlin(u * 9, (v - wv) * 40, 0.5, 360, 95) + 0.7 * perlin(u * 4, v * 6, 0.5, 12, 96);
  }
  equalize(cover); equalize(grow); equalize(ci1); equalize(ci2);
  const map = new Uint8Array(m2 * 4);
  for (let i = 0; i < m2; i++) { map[i * 4] = cover[i] * 255 + 0.5; map[i * 4 + 1] = grow[i] * 255 + 0.5; map[i * 4 + 2] = ci1[i] * 255 + 0.5; map[i * 4 + 3] = ci2[i] * 255 + 0.5; }
  return { size, shape, mapSize, map };
}
