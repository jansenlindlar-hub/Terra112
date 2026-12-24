// Lichtkarte einer Kachel (Fassung 10) – im Worker gerechnet, im Shader mit einer einzigen Abfrage gelesen.
//
// Bisher leuchteten je Kachel höchstens 200 Laternen als einzelne Lichtflecken; eine Stadt hat Tausende. Und der
// Schatten zwischen hohen Häusern war so hell wie der auf freiem Feld. Beides hängt nur davon ab, wo Laternen und Häuser
// stehen, und das ändert sich nicht – also wird es einmal ausgerechnet und gemerkt (rund 3 m je Bildpunkt):
//   r  Licht aller Laternen, Läden und Schaufenster am Boden (Wurzel, 0 = dunkel); Häuser werfen Schatten
//   g  offener Himmel 0…1: wie viel vom Himmel eine Stelle zwischen den Häusern sieht
//   b  Schein aus Fenstern dicht an den Hauswänden (Wurzel)
//   a  Lichtfarbe: 0 = warm (alte Natriumlampe), 1 = neutral weiß (LED)
// Echt sind Straßen, Häuser und Läden (OpenStreetMap). Wo genau eine Laterne steht und welche Farbe sie hat, ist
// angenommen: alle 31 m am Rand beleuchteter Straßen, Hauptstraßen eher weiß, Wohnstraßen eher warm.

import { hash2 } from '../../core/math.js';

/** Zahlen je Laterne in lampData: x, y (Leuchte), z, Richtung zur Fahrbahn x/z, Lichtfarbe. */
export const LAMP_STRIDE = 6;
export const LAMP_HEIGHT = 6.4;

/** Hausgrundrisse ins Raster malen: Höhe über dem Boden je Rasterpunkt (0 = frei), dazu die Hausnummer. */
function rasterBuildings(col, S, T, groundAt) {
  const H = new Float32Array(S * S), id = new Int32Array(S * S).fill(-1), k = S / T, n = col.bld.length / 2;
  const xs = [];
  for (let b = 0; b < n; b++) {
    const bottom = col.y[b * 2], top = col.y[b * 2 + 1];
    const x0 = col.bbox[b * 4], z0 = col.bbox[b * 4 + 1], x1 = col.bbox[b * 4 + 2], z1 = col.bbox[b * 4 + 3];
    const g = groundAt((x0 + x1) / 2, (z0 + z1) / 2), h = Math.max(2.5, top - g);
    if (bottom > g + 3) continue;                                   // schwebende Teile (Brückenhäuser, Dächer) versperren den Boden nicht
    const j0 = Math.max(0, Math.floor(z0 * k)), j1 = Math.min(S - 1, Math.floor(z1 * k)), rs = col.bld[b * 2], rc = col.bld[b * 2 + 1];
    for (let j = j0; j <= j1; j++) {
      const z = (j + 0.5) / k;
      xs.length = 0;
      for (let r = 0; r < rc; r++) {
        const start = col.rings[(rs + r) * 2], m = col.rings[(rs + r) * 2 + 1];
        for (let a = 0, c = m - 1; a < m; c = a++) {
          const za = col.verts[(start + a) * 2 + 1], zc = col.verts[(start + c) * 2 + 1];
          if (za > z === zc > z) continue;
          const xa = col.verts[(start + a) * 2], xc = col.verts[(start + c) * 2];
          xs.push(xa + ((z - za) / (zc - za)) * (xc - xa));
        }
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const i0 = Math.max(0, Math.ceil(xs[i] * k - 0.5)), i1 = Math.min(S - 1, Math.floor(xs[i + 1] * k - 0.5));
        for (let q = i0; q <= i1; q++) { const p = j * S + q; if (h > H[p]) { H[p] = h; id[p] = b; } }
      }
    }
  }
  return { H, id };
}

/**
 * @param {object} o { size, T, col (Grundrisse wie in structures.js), lamps: Float32Array|number[] (LAMP_STRIDE je Laterne), shops: [{x, z}], groundAt(x, z) }
 * @returns {Uint8Array} RGBA, size²
 */
export function buildLightmap({ size: S, T, col, lamps, shops = [], groundAt }) {
  const { H, id } = rasterBuildings(col, S, T, groundAt), k = S / T, m = T / S;
  const E = new Float32Array(S * S), W = new Float32Array(S * S), spill = new Float32Array(S * S);

  // ── Licht aufs Raster streuen: Beleuchtungsstärke unter einer Leuchte in Höhe h ~ h³ / (d² + h²)^1,5; Häuser verdecken
  const splat = (x, z, h, reach, power, white) => {
    const cx = x * k, cz = z * k, r = reach * k, i0 = Math.max(0, Math.floor(cx - r)), i1 = Math.min(S - 1, Math.ceil(cx + r)), j0 = Math.max(0, Math.floor(cz - r)), j1 = Math.min(S - 1, Math.ceil(cz + r));
    const h2 = h * h;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const p = j * S + i;
      if (H[p] > 0) continue;
      const dx = i + 0.5 - cx, dz = j + 0.5 - cz, d = Math.hypot(dx, dz);
      if (d > r) continue;
      const steps = Math.floor(d);
      let blocked = false;
      for (let s = 1; s < steps && !blocked; s++) {
        const q = Math.floor(cz + (dz * s) / steps) * S + Math.floor(cx + (dx * s) / steps);
        if (H[q] > h * (1 - s / steps) + 0.5) blocked = true;
      }
      if (blocked) continue;
      const dm = d * m, e = power * (h2 / (dm * dm + h2)) ** 1.5 * (1 - (d / r) ** 2);
      E[p] += e; W[p] += e * white;
    }
  };
  for (let i = 0; i < lamps.length; i += LAMP_STRIDE) splat(lamps[i], lamps[i + 2], LAMP_HEIGHT, 26, 1, lamps[i + 5]);
  for (const s of shops) splat(s.x, s.z, 2.6, 13, 0.95, 0.35);

  // ── Schein aus Fenstern: ein paar Meter vor jeder Wand, je Haus verschieden stark
  const R = Math.max(1, Math.round(8 * k));
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const p = j * S + i, b = id[p];
    if (b < 0) continue;
    // nur Randpunkte eines Hauses strahlen ab
    if (i > 0 && i < S - 1 && j > 0 && j < S - 1 && id[p - 1] >= 0 && id[p + 1] >= 0 && id[p - S] >= 0 && id[p + S] >= 0) continue;
    const q = hash2(b * 7 + 3, 11), v = q < 0.3 ? 0.05 : 0.12 + 0.4 * (q - 0.3);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const ii = i + x, jj = j + y;
      if (ii < 0 || jj < 0 || ii >= S || jj >= S) continue;
      const o = jj * S + ii;
      if (H[o] > 0) continue;
      const d = Math.hypot(x, y) * m, e = v * Math.exp(-d / 3.2);
      if (e > spill[o]) spill[o] = e;
    }
  }

  // ── Offener Himmel: In acht Richtungen den höchsten Winkel suchen, unter dem ein Haus steht
  const out = new Uint8Array(S * S * 4);
  const DIR = [[1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0, -1], [0.707, -0.707]], STEP = [1, 2, 3.2, 5, 8, 12.5].map((s) => s * Math.max(1, 3.2 * k));
  // grobe Belegung: weit weg von jedem Haus gibt es nichts zu suchen
  const C = 16, cs = Math.ceil(S / C), coarse = new Uint8Array(cs * cs);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (H[j * S + i] > 0) coarse[((j / C) | 0) * cs + ((i / C) | 0)] = 1;
  const busy = new Uint8Array(cs * cs);
  for (let j = 0; j < cs; j++) for (let i = 0; i < cs; i++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const a = i + x, b = j + y; if (a >= 0 && b >= 0 && a < cs && b < cs && coarse[b * cs + a]) busy[j * cs + i] = 1; }
  let sum = 0, cnt = 0;
  const vis = new Float32Array(S * S).fill(1);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const p = j * S + i;
    if (!busy[((j / C) | 0) * cs + ((i / C) | 0)] || H[p] > 0) continue;
    let v = 0;
    for (let d = 0; d < 8; d++) {
      let t2 = 0;                                                  // tan² des Horizontwinkels
      for (let s = 0; s < STEP.length; s++) {
        const x = Math.round(i + DIR[d][0] * STEP[s]), y = Math.round(j + DIR[d][1] * STEP[s]);
        if (x < 0 || y < 0 || x >= S || y >= S) break;
        const h = H[y * S + x];
        if (h > 0) { const t = h / (STEP[s] * m); if (t * t > t2) t2 = t * t; }
      }
      v += 1 / (1 + t2);                                           // cos² des Horizonts: Anteil des sichtbaren Himmels, mit dem Kosinus gewichtet
    }
    vis[p] = v / 8; sum += v / 8; cnt++;
  }
  // Unter Häusern steht kein Boden, aber die Abfrage mischt Nachbarpunkte: Werte der nächsten freien Punkte hineinziehen
  const mean = cnt ? sum / cnt : 1;
  for (let pass = 0; pass < 2; pass++) for (let j = 1; j < S - 1; j++) for (let i = 1; i < S - 1; i++) {
    const p = j * S + i;
    if (H[p] <= 0 || (pass === 0 && vis[p] !== 1)) continue;
    let v = 0, e = 0, w = 0, b = 0, n = 0;
    for (const q of [p - 1, p + 1, p - S, p + S]) if (H[q] <= 0 || (pass === 1 && vis[q] !== 1)) { v += vis[q]; e += E[q]; w += W[q]; b += spill[q]; n++; }
    if (n) { vis[p] = v / n; E[p] = e / n; W[p] = w / n; spill[p] = b / n; }
  }
  const rim = Math.max(1, 16 * k);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const p = j * S + i, edge = Math.min(1, Math.min(i, j, S - 1 - i, S - 1 - j) / rim), v = busy[((j / C) | 0) * cs + ((i / C) | 0)] ? mean + (vis[p] - mean) * edge : vis[p];
    out[p * 4] = Math.min(255, Math.sqrt(1 - Math.exp(-E[p] * 1.15)) * 255);
    out[p * 4 + 1] = Math.max(0, Math.min(255, v * 255));
    out[p * 4 + 2] = Math.min(255, Math.sqrt(Math.min(1, spill[p])) * 255);
    out[p * 4 + 3] = E[p] > 1e-4 ? Math.min(255, (W[p] / E[p]) * 255) : 90;
  }
  return out;
}
