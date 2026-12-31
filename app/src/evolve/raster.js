// Ein winziger Zeichner ohne Grafikkarte: Netz → Tiefe, Normale, Farbe je Bildpunkt (Parallelprojektion). Das Urteil
// (judge.js) sieht damit im Worker jede Gestalt als kleines Bild an, das Labor zeichnet damit seine Kontaktbögen.

export class Raster {
  constructor(w, h) {
    this.w = w; this.h = h; const n = w * h;
    this.z = new Float32Array(n); this.c = new Float32Array(n * 3); this.n = new Float32Array(n * 3); this.sx = new Float32Array(65536); this.sy = new Float32Array(65536); this.sz = new Float32Array(65536);
  }

  clear() { this.z.fill(-1e9); return this; }

  /**
   * Zeichnet ein Netz. Blick: um die Hochachse gedreht (az), leicht von oben (tilt).
   * @param {object} m { position, normal, color, index } – color 0…1 oder 0…255 (cs: Teiler)
   * @param {object} v { az, tilt, scale (Bildpunkte je Meter), x, y (Bildpunkt des Fußes), cs, only? }
   */
  mesh(m, v) {
    const { w, h, z, c, n } = this, P = m.position, N = m.normal, C = m.color, X = m.index, nv = P.length / 3, cs = 1 / (v.cs || 1);
    if (this.sx.length < nv) { this.sx = new Float32Array(nv * 1.5); this.sy = new Float32Array(nv * 1.5); this.sz = new Float32Array(nv * 1.5); }
    const { sx, sy, sz } = this, ca = Math.cos(v.az || 0), sa = Math.sin(v.az || 0), ct = Math.cos(v.tilt || 0), st = Math.sin(v.tilt || 0), S = v.scale, ox = v.x, oy = v.y, px = v.px || 0, pz = v.pz || 0, py = v.py || 0;
    for (let i = 0; i < nv; i++) {
      const x = P[i * 3] + px, y = P[i * 3 + 1] + py, q = P[i * 3 + 2] + pz, rx = x * ca + q * sa, rz = q * ca - x * sa;
      sx[i] = ox + rx * S; sy[i] = oy - (y * ct - rz * st) * S; sz[i] = rz * ct + y * st;
    }
    let drawn = 0;
    for (let t = 0; t < X.length; t += 3) {
      const a = X[t], b = X[t + 1], d = X[t + 2], ax = sx[a], ay = sy[a], bx = sx[b], by = sy[b], dx = sx[d], dy = sy[d];
      const area = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
      if (area >= -1e-9) continue;                                                     // Rückseite oder entartet (y zeigt nach unten)
      let x0 = Math.ceil(Math.min(ax, bx, dx) - 0.5), x1 = Math.floor(Math.max(ax, bx, dx) - 0.5), y0 = Math.ceil(Math.min(ay, by, dy) - 0.5), y1 = Math.floor(Math.max(ay, by, dy) - 0.5);
      if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 >= w) x1 = w - 1; if (y1 >= h) y1 = h - 1;
      if (x0 > x1 || y0 > y1) continue;
      const ia = 1 / area;
      for (let y = y0; y <= y1; y++) {
        const fy = y + 0.5;
        for (let x = x0; x <= x1; x++) {
          const fx = x + 0.5, wb = ((fx - ax) * (dy - ay) - (fy - ay) * (dx - ax)) * ia, wd = ((bx - ax) * (fy - ay) - (by - ay) * (fx - ax)) * ia, wa = 1 - wb - wd;
          if (wa < 0 || wb < 0 || wd < 0) continue;
          const q = sz[a] * wa + sz[b] * wb + sz[d] * wd, i = y * w + x;
          if (q <= z[i]) continue;
          if (z[i] < -1e8) drawn++;
          z[i] = q;
          for (let e = 0; e < 3; e++) { c[i * 3 + e] = (C[a * 3 + e] * wa + C[b * 3 + e] * wb + C[d * 3 + e] * wd) * cs; n[i * 3 + e] = N[a * 3 + e] * wa + N[b * 3 + e] * wb + N[d * 3 + e] * wd; }
        }
      }
    }
    return drawn;
  }
}
