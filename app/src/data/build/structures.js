// Gebäude: Wände mit Geschossraster, Dächer (flach, Sattel, Walm, Mansarde – auch um Innenhöfe) mit Traufe,
// Schornsteine, Gauben, Balkone, Eingänge, Gesimse, Dachaufbauten, Kollisionsdaten. Material und Farbe je
// Haus kommen aus dem Baustil der Weltregion (styles.js) – eine Schätzung, die Kartendaten kennen sie nicht.
// Reine Datenverarbeitung ohne three.js – läuft im Worker, notfalls im Hauptthread.

import earcut from '../../../vendor/earcut.js';
import { groupRings, ringArea } from '../mvt.js';
import { parseCssColor } from '../palette.js';
import { hash2, clamp } from '../../core/math.js';
import { styleFor, pick, pickColor, KIND, LAYOUT } from './styles.js';
import { collectShops } from './shops.js';

export class MeshBuilder {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.wall = []; this.idx = []; this.count = 0; this.code = 0; }
  /**
   * Foto-Schicht (0 = keine) und Variante für alle folgenden Flächen setzen.
   * Variante bei Wänden: Fensteranordnung (LAYOUT), +4 = Ladenzeile im Erdgeschoss.
   */
  mat(layer = 0, variant = 0) { this.code = 64 * layer + 1024 * variant; return this; }
  // type: Flächenart (KIND in styles.js) – Wandklassen 0–9, Dächer und Bauteile 10–19, Straßenraum ab 30
  vertex(x, y, z, nx, ny, nz, c, shade, seed, wu, wv, grow, type = 10) {
    this.pos.push(x, y, z);
    this.nrm.push(nx * 127, ny * 127, nz * 127);
    this.col.push(Math.min(255, c[0] * shade * 255), Math.min(255, c[1] * shade * 255), Math.min(255, c[2] * shade * 255), seed);
    this.wall.push(wu, wv, grow, type + this.code);
    return this.count++;
  }
  finish() {
    if (!this.count) return null;
    return {
      pos: new Float32Array(this.pos), nrm: new Int8Array(this.nrm), col: new Uint8Array(this.col),
      wall: new Float32Array(this.wall), idx: this.count > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx),
    };
  }
}

/** Ring an einem achsenparallelen Rechteck beschneiden (Sutherland–Hodgman). */
export function clipRing(ring, min, max) {
  let pts = ring;
  for (let edge = 0; edge < 4; edge++) {
    const out = [];
    const axis = edge < 2 ? 0 : 1, bound = edge % 2 === 0 ? min : max, keepGreater = edge % 2 === 0;
    const n = pts.length;
    for (let i = 0; i < n; i += 2) {
      const ax = pts[i], ay = pts[i + 1];
      const j = (i + 2) % n, bx = pts[j], by = pts[j + 1];
      const av = axis === 0 ? ax : ay, bv = axis === 0 ? bx : by;
      const aIn = keepGreater ? av >= bound : av <= bound, bIn = keepGreater ? bv >= bound : bv <= bound;
      if (aIn) out.push(ax, ay);
      if (aIn !== bIn) {
        const t = (bound - av) / (bv - av);
        out.push(ax + (bx - ax) * t, ay + (by - ay) * t);
      }
    }
    pts = out;
    if (pts.length < 6) return null;
  }
  return pts;
}

export function cleanRing(ring, k) {
  // Kachel-Einheiten → Meter, doppelte Punkte entfernen.
  const out = [];
  let px = NaN, pz = NaN;
  for (let i = 0; i < ring.length; i += 2) {
    const x = ring[i] * k, z = ring[i + 1] * k;
    if (Math.abs(x - px) < 0.02 && Math.abs(z - pz) < 0.02) continue;
    out.push(x, z); px = x; pz = z;
  }
  const n = out.length;
  if (n >= 4 && Math.abs(out[0] - out[n - 2]) < 0.02 && Math.abs(out[1] - out[n - 1]) < 0.02) out.length = n - 2;
  return out.length >= 6 ? out : null;
}

export function isConvex(ring) {
  const n = ring.length / 2;
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = ((i + 1) % n) * 2, c = ((i + 2) % n) * 2;
    const cross = (ring[b] - ring[a]) * (ring[c + 1] - ring[b + 1]) - (ring[b + 1] - ring[a + 1]) * (ring[c] - ring[b]);
    if (Math.abs(cross) < 0.05) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s; else if (s !== sign) return false;
  }
  return sign !== 0;
}

export function addTriangle(mb, a, b, c, color, shade, seed, wantUp, outward, bottom, type = 11) {
  // a, b, c: [x, y, z]; Umlaufsinn so wählen, dass die Normale passt.
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-6) return;
  nx /= len; ny /= len; nz /= len;
  const flip = wantUp ? ny < 0 : nx * outward[0] + nz * outward[1] < 0;
  if (flip) { nx = -nx; ny = -ny; nz = -nz; }
  const i0 = mb.vertex(a[0], a[1], a[2], nx, ny, nz, color, shade, seed, -1, 0, a[1] - bottom, type);
  const i1 = mb.vertex(b[0], b[1], b[2], nx, ny, nz, color, shade, seed, -1, 0, b[1] - bottom, type);
  const i2 = mb.vertex(c[0], c[1], c[2], nx, ny, nz, color, shade, seed, -1, 0, c[1] - bottom, type);
  if (flip) mb.idx.push(i0, i2, i1); else mb.idx.push(i0, i1, i2);
}

export function addWalls(mb, ring, isHole, bottom, top, color, seed, windows, floors, type = 0, ground = bottom, extra = 0) {
  const n = ring.length / 2;
  const area = ringArea(ring);
  // Normale zeigt vom umschlossenen Bereich weg; bei Löchern in den Hof hinein.
  const sign = (area > 0 ? 1 : -1) * (isHole ? -1 : 1);
  const H = top + extra - bottom;
  // Geschossraster: v = 0 auf Geländehöhe, ganze Zahlen an den Geschossdecken
  const floorH = (top - ground) / floors;
  const vBottom = (bottom - ground) / floorH, vTop = floors + extra / floorH;
  // Flächen ohne Fenster behalten Material und Schicht, bekommen aber die Anordnung "ohne" (Variante 3)
  const code = mb.code, layer = Math.floor((code % 1024) / 64);
  const blank = 64 * layer + 1024 * LAYOUT.blank;
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = ((i + 1) % n) * 2;
    const x0 = ring[a], z0 = ring[a + 1], x1 = ring[b], z1 = ring[b + 1];
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    if (len < 0.08) continue;
    const nx = (dz / len) * sign, nz = (-dx / len) * sign;
    // schmale Wandstücke bleiben fensterlos (Zelle 0 beginnt und endet in der Wand)
    const cells = len >= 2.4 ? Math.max(1, Math.round(len / 3.1)) : 0;
    const t = type, y1 = top + extra;
    mb.code = cells && windows ? code : blank;
    // u wächst immer entlang der Tangente (-n.z, n.x): so kennt der Shader die Richtung für die Fenstertiefe
    const uA = sign > 0 ? 0 : cells, uB = sign > 0 ? cells : 0;
    const i0 = mb.vertex(x0, bottom, z0, nx, 0, nz, color, 0.9, seed, uA, vBottom, 0, t);
    const i1 = mb.vertex(x1, bottom, z1, nx, 0, nz, color, 0.9, seed, uB, vBottom, 0, t);
    const i2 = mb.vertex(x1, y1, z1, nx, 0, nz, color, 1, seed, uB, vTop, H, t);
    const i3 = mb.vertex(x0, y1, z0, nx, 0, nz, color, 1, seed, uA, vTop, H, t);
    // Dreieck (i0, i1, i2) hat die Normale (-dz, dx); passend zur gewünschten Seite drehen.
    if (sign > 0) mb.idx.push(i0, i2, i1, i0, i3, i2);
    else mb.idx.push(i0, i1, i2, i0, i2, i3);
  }
  mb.code = code;
}

/** Innenseite der Attika (Dachrand): dieselben Kanten, nach innen gewandt. */
export function addRim(mb, ring, isHole, y0, y1, color, seed, bottom) {
  const n = ring.length / 2, sign = (ringArea(ring) > 0 ? 1 : -1) * (isHole ? -1 : 1);
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = ((i + 1) % n) * 2;
    const x0 = ring[a], z0 = ring[a + 1], x1 = ring[b], z1 = ring[b + 1];
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    if (len < 0.08) continue;
    const nx = (-dz / len) * sign, nz = (dx / len) * sign;
    const i0 = mb.vertex(x0, y0, z0, nx, 0, nz, color, 0.62, seed, -1, 0, y0 - bottom, 13);
    const i1 = mb.vertex(x1, y0, z1, nx, 0, nz, color, 0.62, seed, -1, 0, y0 - bottom, 13);
    const i2 = mb.vertex(x1, y1, z1, nx, 0, nz, color, 0.8, seed, -1, 0, y1 - bottom, 13);
    const i3 = mb.vertex(x0, y1, z0, nx, 0, nz, color, 0.8, seed, -1, 0, y1 - bottom, 13);
    if (sign > 0) mb.idx.push(i0, i1, i2, i0, i2, i3); else mb.idx.push(i0, i2, i1, i0, i3, i2);
  }
}

export function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
    const zi = ring[i + 1], zj = ring[j + 1];
    if ((zi > z) !== (zj > z) && x < ((ring[j] - ring[i]) * (z - zi)) / (zj - zi) + ring[i]) inside = !inside;
  }
  return inside;
}

/**
 * Ring um d nach innen versetzen (Gehrung). Liefert null, wenn das Ergebnis
 * entartet – dann bleibt das Dach flach. Grundlage für Mansard- und Walmdächer.
 */
export function insetRing(ring, d) {
  const n = ring.length / 2, area = ringArea(ring), s = area > 0 ? 1 : -1, out = new Array(n * 2);
  for (let i = 0; i < n; i++) {
    const p = ((i + n - 1) % n) * 2, c = i * 2, q = ((i + 1) % n) * 2;
    let ax = ring[c] - ring[p], az = ring[c + 1] - ring[p + 1], bx = ring[q] - ring[c], bz = ring[q + 1] - ring[c + 1];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la < 0.05 || lb < 0.05) return null;
    ax /= la; az /= la; bx /= lb; bz /= lb;
    // Innen-Normalen der beiden Kanten
    const n1x = -az * s, n1z = ax * s, n2x = -bz * s, n2z = bx * s;
    const k = 1 + n1x * n2x + n1z * n2z;
    if (k < 0.25) return null; // spitze Ecke: Gehrung liefe davon
    out[c] = ring[c] + ((n1x + n2x) / k) * d; out[c + 1] = ring[c + 1] + ((n1z + n2z) / k) * d;
  }
  const a2 = ringArea(out);
  if (a2 * s <= 0 || Math.abs(a2) < Math.abs(area) * 0.22) return null;
  for (let i = 0; i < n; i++) {
    if (!pointInRing(out[i * 2], out[i * 2 + 1], ring)) return null;
    // Kanten dürfen sich nicht kreuzen
    const a = i * 2, b = ((i + 1) % n) * 2;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = j * 2, e = ((j + 1) % n) * 2;
      const d1 = (out[b] - out[a]) * (out[c + 1] - out[a + 1]) - (out[b + 1] - out[a + 1]) * (out[c] - out[a]);
      const d2 = (out[b] - out[a]) * (out[e + 1] - out[a + 1]) - (out[b + 1] - out[a + 1]) * (out[e] - out[a]);
      const d3 = (out[e] - out[c]) * (out[a + 1] - out[c + 1]) - (out[e + 1] - out[c + 1]) * (out[a] - out[c]);
      const d4 = (out[e] - out[c]) * (out[b + 1] - out[c + 1]) - (out[e + 1] - out[c + 1]) * (out[b] - out[c]);
      if (d1 * d2 < 0 && d3 * d4 < 0) return null;
    }
  }
  return out;
}

/** Quader auf einem Dach (Technik, Treppenhaus). */
export function addBox(mb, cx, cz, ux, uz, hw, hd, y0, y1, color, seed, bottom, type) {
  const vx = -uz, vz = ux;
  const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [cx + ux * a + vx * b, cz + uz * a + vz * b]);
  for (let i = 0; i < 4; i++) {
    const p = c[i], q = c[(i + 1) % 4];
    const ex = q[0] - p[0], ez = q[1] - p[1], l = Math.hypot(ex, ez) || 1;
    let nx = ez / l, nz = -ex / l;
    const flip = nx * ((p[0] + q[0]) / 2 - cx) + nz * ((p[1] + q[1]) / 2 - cz) < 0;
    if (flip) { nx = -nx; nz = -nz; }
    const i0 = mb.vertex(p[0], y0, p[1], nx, 0, nz, color, 0.78, seed, -1, 0, y0 - bottom, type);
    const i1 = mb.vertex(q[0], y0, q[1], nx, 0, nz, color, 0.78, seed, -1, 0, y0 - bottom, type);
    const i2 = mb.vertex(q[0], y1, q[1], nx, 0, nz, color, 1, seed, -1, 0, y1 - bottom, type);
    const i3 = mb.vertex(p[0], y1, p[1], nx, 0, nz, color, 1, seed, -1, 0, y1 - bottom, type);
    if (flip) mb.idx.push(i0, i1, i2, i0, i2, i3); else mb.idx.push(i0, i2, i1, i0, i3, i2);
  }
  const b = mb.count;
  for (const p of c) mb.vertex(p[0], y1, p[1], 0, 1, 0, color, 1.05, seed, -1, 0, y1 - bottom, type);
  // Umlaufsinn so, dass die Oberseite nach oben zeigt
  const up = (c[1][1] - c[0][1]) * (c[2][0] - c[0][0]) - (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]);
  if (up >= 0) mb.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); else mb.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
}

export const ROOF_METAL = [0.33, 0.35, 0.38];
const UP = [0, 1, 0], DOWN = [0, -1, 0];

// ───────────────────────────────────────────────────── Flächen-Helfer ──

/**
 * Viereck a→b→c→d (umlaufend) mit gewünschter Blickrichtung dir: die Normale zeigt in den Halbraum von dir.
 * uv: optional vier Paare [u, v] für die Fensterachse/Geschoss-Koordinaten (sonst −1, 0 = ohne Raster).
 */
export function addQuad(mb, a, b, c, d, dir, color, shade, seed, bottom, type, uv) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  let vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  let len = Math.hypot(nx, ny, nz);
  if (len < 1e-7) {
    // a, b, c liegen auf einer Linie (zusammengefallene Kante): Normale aus a, c, d
    vx = d[0] - a[0]; vy = d[1] - a[1]; vz = d[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    nx = wy * vz - wz * vy; ny = wz * vx - wx * vz; nz = wx * vy - wy * vx;
    len = Math.hypot(nx, ny, nz);
    if (len < 1e-7) return;
  }
  nx /= len; ny /= len; nz /= len;
  const flip = nx * dir[0] + ny * dir[1] + nz * dir[2] < 0;
  if (flip) { nx = -nx; ny = -ny; nz = -nz; }
  const p = [a, b, c, d], i = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) i[k] = mb.vertex(p[k][0], p[k][1], p[k][2], nx, ny, nz, color, shade, seed, uv ? uv[k][0] : -1, uv ? uv[k][1] : 0, p[k][1] - bottom, type);
  if (flip) mb.idx.push(i[0], i[2], i[1], i[0], i[3], i[2]); else mb.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
}

/** Dreieck mit gewünschter Blickrichtung dir. */
export function addTri(mb, a, b, c, dir, color, shade, seed, bottom, type) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-7) return;
  nx /= len; ny /= len; nz /= len;
  const flip = nx * dir[0] + ny * dir[1] + nz * dir[2] < 0;
  if (flip) { nx = -nx; ny = -ny; nz = -nz; }
  const i0 = mb.vertex(a[0], a[1], a[2], nx, ny, nz, color, shade, seed, -1, 0, a[1] - bottom, type);
  const i1 = mb.vertex(b[0], b[1], b[2], nx, ny, nz, color, shade, seed, -1, 0, b[1] - bottom, type);
  const i2 = mb.vertex(c[0], c[1], c[2], nx, ny, nz, color, shade, seed, -1, 0, c[1] - bottom, type);
  if (flip) mb.idx.push(i0, i2, i1); else mb.idx.push(i0, i1, i2);
}

/** Quader wie addBox, zusätzlich mit Unterseite (für alles, was man von unten sieht: Balkone, Vordächer). */
export function addSlab(mb, cx, cz, ux, uz, hw, hd, y0, y1, color, seed, bottom, type) {
  addBox(mb, cx, cz, ux, uz, hw, hd, y0, y1, color, seed, bottom, type);
  const vx = -uz, vz = ux;
  const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [cx + ux * a + vx * b, y0, cz + uz * a + vz * b]);
  addQuad(mb, c[0], c[1], c[2], c[3], DOWN, color, 0.55, seed, bottom, type);
}

/** Stehender Zylinder als Prisma (Wassertank, Poller, Mast). */
export function addPrism(mb, cx, cz, r, sides, y0, y1, color, seed, bottom, type, cap = true) {
  const ring = [];
  for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2; ring.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  for (let i = 0; i < sides; i++) {
    const p = ring[i], q = ring[(i + 1) % sides];
    const dir = [(p[0] + q[0]) / 2 - cx, 0, (p[1] + q[1]) / 2 - cz];
    addQuad(mb, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], dir, color, 0.92, seed, bottom, type);
  }
  if (cap) for (let i = 1; i < sides - 1; i++) addTri(mb, [ring[0][0], y1, ring[0][1]], [ring[i][0], y1, ring[i][1]], [ring[i + 1][0], y1, ring[i + 1][1]], UP, color, 1.05, seed, bottom, type);
}

// ─────────────────────────────────────────────────────── Ring-Helfer ──

/**
 * Ring um d versetzen (Gehrung; d > 0 = zum umschlossenen Bereich hin). Ohne Prüfung – siehe insetChecked.
 * w: optionale Gewichte je Kante (Kante i läuft von Ecke i zu Ecke i+1); 0 lässt eine Kante stehen – so
 * bleiben Brandwände senkrecht, und das Dach bekommt dort einen Giebel statt eines Walms.
 */
export function offsetRing(ring, d, w) {
  const n = ring.length / 2, s = ringArea(ring) > 0 ? 1 : -1, out = new Array(n * 2);
  for (let i = 0; i < n; i++) {
    const pi = (i + n - 1) % n, p = pi * 2, c = i * 2, q = ((i + 1) % n) * 2;
    let ax = ring[c] - ring[p], az = ring[c + 1] - ring[p + 1], bx = ring[q] - ring[c], bz = ring[q + 1] - ring[c + 1];
    const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
    ax /= la; az /= la; bx /= lb; bz /= lb;
    const n1x = -az * s, n1z = ax * s, n2x = -bz * s, n2z = bx * s;
    const d1 = d * (w ? w[pi] : 1), d2 = d * (w ? w[i] : 1);
    const det = n1x * n2z - n1z * n2x;
    let ox, oz;
    if (Math.abs(det) < 0.08) {
      // fast gerade weiter: entlang der gemittelten Normale
      let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz) || 1;
      ox = (mx / ml) * (d1 + d2) / 2; oz = (mz / ml) * (d1 + d2) / 2;
    } else {
      ox = (d1 * n2z - d2 * n1z) / det; oz = (d2 * n1x - d1 * n2x) / det;
      // spitze Ecken kappen statt davonlaufen lassen
      const lim = 3.4 * Math.max(Math.abs(d1), Math.abs(d2)), l = Math.hypot(ox, oz);
      if (l > lim && l > 0) { ox *= lim / l; oz *= lim / l; }
    }
    out[c] = ring[c] + ox; out[c + 1] = ring[c + 1] + oz;
  }
  return out;
}

function selfIntersects(out) {
  const n = out.length / 2;
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = ((i + 1) % n) * 2;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = j * 2, e = ((j + 1) % n) * 2;
      const d1 = (out[b] - out[a]) * (out[c + 1] - out[a + 1]) - (out[b + 1] - out[a + 1]) * (out[c] - out[a]);
      const d2 = (out[b] - out[a]) * (out[e + 1] - out[a + 1]) - (out[b + 1] - out[a + 1]) * (out[e] - out[a]);
      const d3 = (out[e] - out[c]) * (out[a + 1] - out[c + 1]) - (out[e + 1] - out[c + 1]) * (out[a] - out[c]);
      const d4 = (out[e] - out[c]) * (out[b + 1] - out[c + 1]) - (out[e + 1] - out[c + 1]) * (out[b] - out[c]);
      if (d1 * d2 < 0 && d3 * d4 < 0) return true;
    }
  }
  return false;
}

/** Abstand eines Punkts zum Rand eines Rings. */
function distToRing(px, pz, b) {
  let best = Infinity;
  for (let j = 0, m = b.length; j < m; j += 2) {
    const k = (j + 2) % m, ex = b[k] - b[j], ez = b[k + 1] - b[j + 1], l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((px - b[j]) * ex + (pz - b[j + 1]) * ez) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(px - b[j] - ex * t, pz - b[j + 1] - ez * t);
    if (d < best) best = d;
  }
  return best;
}

/** Wie insetRing, aber mit Kantengewichten und wählbarem Mindestrest der Fläche; Kanten dürfen sich nicht umkehren. */
function insetChecked(ring, d, minFrac, w) {
  const n = ring.length / 2, area = ringArea(ring), s = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const p = ((i + n - 1) % n) * 2, c = i * 2, q = ((i + 1) % n) * 2;
    const ax = ring[c] - ring[p], az = ring[c + 1] - ring[p + 1], bx = ring[q] - ring[c], bz = ring[q + 1] - ring[c + 1];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la < 0.05 || lb < 0.05) return null;
    if (1 + (ax * bx + az * bz) / (la * lb) < 0.25) return null; // spitze Ecke: Gehrung liefe davon
  }
  const out = offsetRing(ring, d, w);
  const a2 = ringArea(out);
  if (a2 * s <= 0 || Math.abs(a2) < Math.abs(area) * minFrac) return null;
  for (let i = 0; i < n; i++) {
    // Ecken an stehenden Kanten liegen genau auf dem Rand – dort mit Toleranz prüfen
    if (!pointInRing(out[i * 2], out[i * 2 + 1], ring) && distToRing(out[i * 2], out[i * 2 + 1], ring) > 0.06) return null;
    // eine Kante, die ihre Richtung umkehrt, ist über ihren Mittelpunkt hinaus geschrumpft
    const j = (i + 1) % n;
    if ((out[j * 2] - out[i * 2]) * (ring[j * 2] - ring[i * 2]) + (out[j * 2 + 1] - out[i * 2 + 1]) * (ring[j * 2 + 1] - ring[i * 2 + 1]) < 0) return null;
  }
  return selfIntersects(out) ? null : out;
}

/** Größter gültiger Versatz nach innen (Binärsuche) – daraus wird der First eines Walm- oder Satteldachs. */
function maxInset(ring, hi, w) {
  const first = insetChecked(ring, 0.6, 0.01, w);
  if (!first) return null;
  let lo = 0.6, best = first, bestD = 0.6;
  for (let it = 0; it < 7; it++) {
    const mid = (lo + hi) / 2, r = insetChecked(ring, mid, 0.01, w);
    if (r) { best = r; bestD = lo = mid; } else hi = mid;
  }
  return { ring: best, d: bestD };
}

/** Kleinster Abstand der Ecken von ring a zu den Kanten von ring b. */
function ringDistance(a, b) {
  let best = Infinity;
  for (let i = 0; i < a.length; i += 2) { const d = distToRing(a[i], a[i + 1], b); if (d < best) best = d; }
  return best;
}

/** Kante i eines Rings: Anfang, Ende, Länge, Richtung t und nach außen weisende Normale o. */
function edgeOf(ring, i, sign) {
  const n = ring.length / 2, a = i * 2, b = ((i + 1) % n) * 2;
  const x0 = ring[a], z0 = ring[a + 1], x1 = ring[b], z1 = ring[b + 1];
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1e-6;
  return { x0, z0, x1, z1, len, tx: dx / len, tz: dz / len, ox: (dz / len) * sign, oz: (-dx / len) * sign };
}

const DOOR_COLORS = [[0.05, 0.1, 0.07], [0.16, 0.08, 0.04], [0.08, 0.11, 0.16], [0.55, 0.53, 0.5], [0.22, 0.05, 0.04], [0.03, 0.03, 0.035], [0.3, 0.2, 0.12]];
const TANK_COLORS = [[0.04, 0.04, 0.045], [0.75, 0.76, 0.76], [0.1, 0.25, 0.5], [0.55, 0.56, 0.57]];

// ─────────────────────────────────────────────────────────── Aufbau ──

/** Flache Kappe oder Flachdach: Ringe (erster außen, weitere Löcher) auf Höhe y triangulieren. */
function addCap(mb, rings, y, color, seed, bottom, kind) {
  const flat = [], holeIdx = [];
  for (let r = 0; r < rings.length; r++) { if (r > 0) holeIdx.push(flat.length / 2); for (const v of rings[r]) flat.push(v); }
  const tris = earcut(flat, holeIdx.length ? holeIdx : undefined, 2);
  const base = mb.count;
  for (let i = 0; i < flat.length; i += 2) mb.vertex(flat[i], y, flat[i + 1], 0, 1, 0, color, 1, seed, -1, 0, y - bottom, kind);
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i], b = tris[i + 1], c = tris[i + 2];
    const up = (flat[b * 2 + 1] - flat[a * 2 + 1]) * (flat[c * 2] - flat[a * 2]) - (flat[b * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1]);
    if (up >= 0) mb.idx.push(base + a, base + b, base + c); else mb.idx.push(base + a, base + c, base + b);
  }
}

/** Der Zufallswert des Fassaden-Shaders (terraHash in render/atmosphere.js), hier nachgerechnet. */
function shaderHash(x, y) {
  const fr = (v) => v - Math.floor(v);
  let a = fr(x * 0.1031), b = fr(y * 0.1031), c = a;
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d; b += d; c += d;
  return fr((a + b) * c);
}

/**
 * @returns { mb, col, det } – Hauptnetz, Kollisionsdaten und (außer bei leichten Kacheln oder job.detail === false)
 *   vier Detailnetze, eines je Kachelviertel: Schornsteine, Gauben, Balkone, Türen, Gesimse, Dachaufbauten.
 *   Die Details werden nur in der Nähe gezeichnet (tile-manager) – so bleibt die Dreieckszahl im Rahmen.
 */
export function buildStructures(layers, job, hAt, T, lite) {
  const layer = layers.building;
  const mb = new MeshBuilder();
  // band: je Haus Unterkante und Höhe des Schriftbands der Ladenzeile (NaN = keine) – nur für die Schilder im Worker
  // door: Ort der Haustür je Gebäude (x, z; NaN = keine), lay: Fensterordnung – für die Ausstattung (data/build/props.js)
  const col = { verts: [], rings: [], bld: [], y: [], bbox: [], band: [], door: [], lay: [], _door: null };
  const det = !lite && job.detail !== false ? [new MeshBuilder(), new MeshBuilder(), new MeshBuilder(), new MeshBuilder()] : null;
  if (!layer) return { mb, col, det };
  const ext = layer.extent, k = T / ext;
  const buffer = (64 * ext) / 4096 - 1;
  const seedBase = (job.x * 7919 + job.y * 104729) | 0;
  // Baustil der Weltgegend (geschätzt, siehe styles.js) – Materialien, Farben, Dachformen
  const style = styleFor(job.lat ?? 47, job.lon ?? 8);
  const south = (job.lat ?? 47) >= 0 ? 1 : -1; // Solarmodule schauen zum Äquator
  const brickLayer = style.layerOf('brick-dark') || style.layerOf('brick-red');
  const concreteLayer = style.layerOf('concrete') || style.layerOf('concrete-board');
  const slope0 = 0.84 * style.rise; // Dachneigung als Steigung (0,84 ≈ 40°)

  // ── 1. Durchlauf: Grundrisse sammeln. Für Brandwände muss jedes Haus seine Nachbarn kennen.
  const items = [];
  for (const f of layer.features) {
    if (f.type !== 3 || f.props.hide_3d) continue;
    const rawH = +f.props.render_height || 0;
    const minH = Math.max(0, +f.props.render_min_height || 0);
    const tint = parseCssColor(f.props.colour);
    for (const poly of groupRings(f.geom)) {
      // Wurde das Gebäude am Kachelpuffer abgeschnitten? Dann exakt an der Kachelkante trennen,
      // damit die Nachbarkachel nahtlos anschließt. Sonst gehört es der Kachel, in der sein Zentrum liegt.
      let touches = false;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const outerRaw = poly[0];
      for (let i = 0; i < outerRaw.length; i += 2) {
        const x = outerRaw[i], y = outerRaw[i + 1];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      if (minX <= -buffer || minY <= -buffer || maxX >= ext + buffer || maxY >= ext + buffer) touches = true;
      let rings;
      if (touches) {
        rings = [];
        for (let r = 0; r < poly.length; r++) {
          const c = clipRing(poly[r], 0, ext);
          if (c) rings.push(c); else if (r === 0) { rings = null; break; }
        }
        if (!rings) continue;
      } else {
        const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
        if (cx < 0 || cy < 0 || cx >= ext || cy >= ext) continue;
        rings = poly;
      }
      const clean = [];
      for (let r = 0; r < rings.length; r++) {
        const c = cleanRing(rings[r], k);
        if (c) clean.push(c); else if (r === 0) { clean.length = 0; break; }
      }
      if (!clean.length) continue;
      const outer = clean[0];
      const areaSigned = ringArea(outer);
      if (Math.abs(areaSigned) < 7) continue;
      let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
      for (let i = 0; i < outer.length; i += 2) {
        const x = outer[i], z = outer[i + 1];
        if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
        if (z < bz0) bz0 = z; if (z > bz1) bz1 = z;
      }
      items.push({ clean, outer, areaSigned, touches, rawH, minH, tint, bx0, bz0, bx1, bz1 });
    }
  }
  // Raster über die Grundrisse: "Steht an dieser Stelle ein anderes Haus?"
  const CELL = 40, gridW = Math.ceil(T / CELL) + 2, grid = new Map();
  if (!lite) {
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      if (it.minH > 0.5) continue;
      const x0 = Math.floor(it.bx0 / CELL), x1 = Math.floor(it.bx1 / CELL), z0 = Math.floor(it.bz0 / CELL), z1 = Math.floor(it.bz1 / CELL);
      for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) {
        const key = (gz + 1) * gridW + gx + 1;
        let list = grid.get(key);
        if (!list) grid.set(key, (list = []));
        list.push(idx);
      }
    }
  }
  const occupied = (x, z, self) => {
    const list = grid.get((Math.floor(z / CELL) + 1) * gridW + Math.floor(x / CELL) + 1);
    if (!list) return false;
    for (const idx of list) {
      const it = items[idx];
      if (it === self || x < it.bx0 || x > it.bx1 || z < it.bz0 || z > it.bz1) continue;
      if (pointInRing(x, z, it.outer)) return true;
    }
    return false;
  };

  // Läden und Lokale aus den Kartendaten: Das Haus, in dem (oder an dem) einer liegt, bekommt Schaufenster.
  if (!lite) {
    for (const sh of collectShops(layers, T)) {
      const list = grid.get((Math.floor(sh.z / CELL) + 1) * gridW + Math.floor(sh.x / CELL) + 1);
      if (!list) continue;
      let hit = null, near = 3.5;
      for (const idx of list) {
        const it = items[idx];
        if (sh.x < it.bx0 - 4 || sh.x > it.bx1 + 4 || sh.z < it.bz0 - 4 || sh.z > it.bz1 + 4) continue;
        if (pointInRing(sh.x, sh.z, it.outer)) { hit = it; break; }
        const d = distToRing(sh.x, sh.z, it.outer);
        if (d < near) { near = d; hit = it; }
      }
      if (hit) hit.shop = true;
    }
  }

  // ── 2. Durchlauf: bauen
  for (const item of items) {
    const { clean, outer, areaSigned, touches, rawH, minH, tint } = item;
    const area = Math.abs(areaSigned), sgn = areaSigned > 0 ? 1 : -1;

    // Zentrum, Bodenhöhen
    let cx = 0, cz = 0;
    const n = outer.length / 2;
    let gMin = Infinity, gMax = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = outer[i * 2], z = outer[i * 2 + 1];
      cx += x; cz += z;
      const g = hAt(x / T, z / T);
      if (g < gMin) gMin = g; if (g > gMax) gMax = g;
    }
    cx /= n; cz /= n;
    const gAvg = (gMin + gMax) / 2;

    // Abgeschnittene Gebäude bekommen ihren Zufall nur aus den Attributen – so wählen
    // beide Nachbarkacheln dieselbe Farbe und Höhe für ihre Hälfte.
    const hs = touches
      ? hash2(Math.round(rawH * 10), Math.round(minH * 10) + 17)
      : hash2(Math.round(cx * 2) + seedBase, Math.round(cz * 2) - seedBase);
    const hs2 = hash2(Math.round(hs * 100000), 91);
    // weitere, voneinander unabhängige Würfe für Material, Farbe, Dach, Fensteranordnung, Bauteile
    const hk = Math.round(hs * 1e6);
    const rnd = (salt) => hash2(hk, salt);
    const r1 = rnd(173), r2 = rnd(311), r3 = rnd(733), r4 = rnd(1201), r5 = rnd(1787), r6 = rnd(2311), r7 = rnd(2917);

    // Höhe: aus den Daten – oder, wo OpenStreetMap keine kennt (Standardwert 5 m), geschätzt.
    let h = rawH;
    const unknown = !(h > 0) || Math.abs(h - 5) < 0.01;
    if (unknown) {
      h = touches ? 9 + hs * 7
        : area > 4000 ? 8 + hs * 6
          : 6.2 + hs * 5.5 + Math.min(15, Math.sqrt(area) * 0.22) * (0.45 + hs2 * 0.55);
    }
    if (lite && area < 70 && h < 14) continue;

    const elevated = minH > 0.5;
    const bottom = elevated ? gAvg + minH : gMin - (lite ? 7 : 1.6);
    let top = gAvg + h;
    if (top < gMax + 2.4) top = gMax + 2.4;
    if (top - bottom < 1) continue;

    // Klasse nach Größe, daraus Wandmaterial, Farbe und Fensteranordnung
    const cls = h > 45 ? 'tower' : area > 1600 && h < 32 && hs > 0.3 ? 'hall' : area < 280 && h <= 13 ? 'house' : 'block';
    const wall = pick(style.walls[cls], r1);
    const wtype = wall.kind;
    let wallColor = pickColor(wall, r2);
    if (tint) wallColor = [wallColor[0] * 0.3 + tint[0] * 0.7, wallColor[1] * 0.3 + tint[1] * 0.7, wallColor[2] * 0.3 + tint[2] * 0.7];
    const glassy = wtype === KIND.glass;
    let layout = glassy ? LAYOUT.curtain : LAYOUT.punched;
    if (wtype === KIND.sheet) layout = r3 < 0.35 ? LAYOUT.ribbon : LAYOUT.blank;
    else if (cls === 'hall') layout = r3 < 0.6 ? LAYOUT.ribbon : LAYOUT.blank;
    else if (wtype === KIND.concrete && r3 < 0.4) layout = LAYOUT.ribbon;
    // Ladenzeile: wo die Kartendaten einen Laden oder ein Lokal verzeichnen
    // (die Daten kennen längst nicht jeden Laden – darum bekommt ein kleiner Teil der Stadthäuser trotzdem einen)
    const shop = !glassy && cls !== 'hall' && (item.shop || (cls === 'block' && h > 8.5 && r4 < 0.14) || (cls === 'tower' && r4 < 0.6)) ? 4 : 0;
    const wallVariant = layout + shop;
    const seed = Math.floor(hs2 * 255);
    const blankKind = glassy ? KIND.plain : wtype;
    // Bauteile dieses Hauses landen im Detailnetz seines Kachelviertels
    const dm = det ? det[(cz > T / 2 ? 2 : 0) + (cx > T / 2 ? 1 : 0)] : null;

    // ── Dachform. Geneigte Dächer entstehen aus dem größten gültigen Versatz des Grundrisses nach innen:
    //    freie Seiten steigen zum First, Seiten an einem Nachbarhaus (Brandwände) bleiben senkrecht und
    //    werden zum Giebel. So laufen die Firste geschlossener Zeilen wie in echt parallel zur Straße.
    const pitchedRoof = pick(style.roofs.pitched, r6), flatRoofMat = pick(style.roofs[cls === 'hall' ? 'hall' : 'flat'], r6);
    const pitchedColor = pickColor(pitchedRoof, r7), flatColor = glassy ? [0.2, 0.21, 0.23] : pickColor(flatRoofMat, r7);
    const bodyH = top - gMax;
    let roof = null, roofH = 0;
    const wantPitched = !lite && !elevated && !touches && !glassy && cls !== 'hall' && cls !== 'tower' && n <= 48 && area < 9000 && bodyH > 4.2 && h < 42
      && r5 < style.pitched[cls === 'house' ? 'house' : 'block'];
    if (wantPitched) {
      // Gewichte: 0 an Brandwänden. Freistehende Rechtecke bekommen ein Satteldach (Giebel an den kurzen Seiten).
      const w = new Array(n);
      let free = 0;
      for (let i = 0; i < n; i++) {
        const ed = edgeOf(outer, i, sgn);
        const att = ed.len > 0.8 && occupied((ed.x0 + ed.x1) / 2 + ed.ox * 0.45, (ed.z0 + ed.z1) / 2 + ed.oz * 0.45, item);
        w[i] = att ? 0 : 1; if (!att) free++;
      }
      if (free === n && n === 4 && clean.length === 1 && area < 420 && isConvex(outer)) {
        const e0 = edgeOf(outer, 0, sgn), e1 = edgeOf(outer, 1, sgn);
        if (Math.abs(e0.tx * e1.tx + e0.tz * e1.tz) < 0.2) { const o = e0.len >= e1.len ? 1 : 0; w[o] = w[o + 2] = 0; }
      }
      if (free === 0) w.fill(1);
      const found = maxInset(outer, Math.sqrt(area) + 1, w);
      if (found) {
        let D = found.d;
        // Innenhöfe: der Versatz darf höchstens bis zur Mitte des schmalsten Flügels reichen
        for (let r = 1; r < clean.length; r++) D = Math.min(D, ringDistance(clean[r], outer) * 0.47);
        for (let r = 1; r < clean.length; r++) for (let q = r + 1; q < clean.length; q++) D = Math.min(D, ringDistance(clean[r], clean[q]) * 0.47);
        if (D > 0.9) {
          roofH = Math.min(D * slope0, bodyH * 0.42, bodyH - 2.6, 8);
          const mansard = rnd(3301) < (style.mansard ?? 0) && bodyH > 9;
          if (mansard) roofH = Math.min(roofH, 3.4);
          // sehr breite Häuser: statt eines flachen Walms steile Ränder und oben ein Flachdach
          let Dr = D;
          if (mansard || roofH / D < 0.42) Dr = Math.min(D, roofH / (mansard ? 1.7 : 0.78));
          if (roofH > 0.9 && Dr > 0.5) {
            const inner = Dr === found.d ? found.ring : insetChecked(outer, Dr, 0.01, w);
            const holes = [];
            let ok = !!inner;
            for (let r = 1; r < clean.length && ok; r++) {
              const hr = offsetRing(clean[r], -Dr); // vom Hof weg, ins Haus hinein
              if (selfIntersects(hr) || Math.abs(ringArea(hr)) < Math.abs(ringArea(clean[r]))) ok = false;
              for (let i = 0; i < hr.length && ok; i += 2) if (!pointInRing(hr[i], hr[i + 1], inner)) ok = false;
              holes.push(hr);
            }
            if (ok) roof = { D: Dr, inner, holes, slope: roofH / Dr, mansard, w };
          }
        }
      }
      if (!roof) roofH = 0;
    }
    const wallTop = top - roofH;
    const windows = wallTop - gAvg > 4.2;
    const floors = Math.max(1, Math.round((wallTop - gAvg) / (glassy ? 3.7 : 3.2)));
    const floorH = (wallTop - gAvg) / floors;
    // Flachdächer bekommen eine Attika (umlaufender Dachrand)
    const flatRoof = !roof;
    const rim = flatRoof && !lite && wallTop - gAvg > 5 ? (glassy ? 1.1 : 0.42) : 0;
    const eaveOut = dm ? style.eave * (area < 45 ? 0.6 : 1) : 0; // ohne Detailnetze (Stufe "low", ferne Kacheln) schließt das Dach bündig ab
    const trimColor = [wallColor[0] * 0.78, wallColor[1] * 0.76, wallColor[2] * 0.74];

    // ── Wände
    mb.mat(wall.layer, wallVariant);
    for (let r = 0; r < clean.length; r++) {
      addWalls(mb, clean[r], r > 0, bottom, wallTop, wallColor, seed, windows, floors, wtype, gAvg, rim);
      // Innenseite der Attika: nur aus der Nähe und von oben zu sehen → Detailnetz
      if (rim) { const rt = dm || mb; rt.mat(wall.layer, LAYOUT.blank); addRim(rt, clean[r], r > 0, top, top + rim, wallColor, seed, bottom); rt.mat(0); mb.mat(wall.layer, wallVariant); }
    }

    // ── Dach
    if (roof) {
      const { D, inner, holes, slope, mansard, w } = roof;
      const e = eaveOut, yE = wallTop - e * slope;
      // Kappe: klein (fast ein First) im Dachmaterial, groß als Flachdach
      const capArea = Math.abs(ringArea(inner)), capFlat = mansard || capArea > Math.max(20, area * 0.12);
      const ringsIn = [inner, ...holes];
      // die zwei längsten freien Seiten tragen Gauben
      let long1 = -1, long2 = -1, ll1 = 0, ll2 = 0;
      for (let i = 0; i < n; i++) {
        if (w[i] === 0) continue;
        const l = Math.hypot(outer[((i + 1) % n) * 2] - outer[i * 2], outer[((i + 1) % n) * 2 + 1] - outer[i * 2 + 1]);
        if (l > ll1) { long2 = long1; ll2 = ll1; long1 = i; ll1 = l; } else if (l > ll2) { long2 = i; ll2 = l; }
      }
      for (let r = 0; r < clean.length; r++) {
        const ring = clean[r], rin = ringsIn[r], m = ring.length / 2;
        const s = (ringArea(ring) > 0 ? 1 : -1) * (r > 0 ? -1 : 1);
        const wr = r === 0 ? w : null;
        const eave = e > 0.05 ? offsetRing(ring, r > 0 ? e : -e, wr) : ring;
        for (let i = 0; i < m; i++) {
          const j = (i + 1) % m, ed = edgeOf(ring, i, s);
          const c = [rin[j * 2], top, rin[j * 2 + 1]], d2 = [rin[i * 2], top, rin[i * 2 + 1]];
          if (wr && wr[i] === 0) {
            // Brandwand: senkrechter Giebel in der Wandebene, im Wandmaterial
            mb.mat(wall.layer, LAYOUT.blank);
            addQuad(mb, [ring[i * 2], wallTop, ring[i * 2 + 1]], [ring[j * 2], wallTop, ring[j * 2 + 1]], c, d2, [ed.ox, 0, ed.oz], wallColor, 1, seed, bottom, blankKind);
            continue;
          }
          const a = [eave[i * 2], yE, eave[i * 2 + 1]], b = [eave[j * 2], yE, eave[j * 2 + 1]];
          mb.mat(pitchedRoof.layer);
          addQuad(mb, a, b, c, d2, UP, pitchedColor, 0.92 + 0.08 * hash2(seed + i, 77), seed, bottom, pitchedRoof.kind);
          if (e > 0.05 && ed.len > 0.8) {
            // Untersicht des Dachüberstands (schräg von der Traufkante zur Wand): das sieht man von der Straße aus
            const ys = yE - 0.3;
            dm.mat(0);
            addQuad(dm, [ring[i * 2], ys, ring[i * 2 + 1]], [ring[j * 2], ys, ring[j * 2 + 1]], b, a, [ed.ox * 0.4, -1, ed.oz * 0.4], trimColor, 0.92, seed, bottom, KIND.trim);   // Untersicht: hell gestrichen, im Schatten vom Rückstrahllicht des Bodens erhellt
          }
          // Gauben auf den längeren freien Dachseiten
          if (dm && r === 0 && !mansard && (i === long1 || i === long2) && ed.len > 4.6 && slope > 0.5 && roofH > 2.1 && rnd(3701) < style.dormer) {
            const a0 = 0.5, hd = 1.15, wd = 1.2, a1 = a0 + hd / slope;
            // Abstand zu den Dachecken: an einem Walm die volle Tiefe, an einem Giebel wenig
            const m0 = w[(i + m - 1) % m] === 0 ? 0.9 : a1 + 0.3, m1 = w[j] === 0 ? 0.9 : a1 + 0.3;
            const count = Math.min(3, Math.floor((ed.len - m0 - m1 + 0.4) / 3.1));
            if (a1 < D - 0.1 && count > 0) {
              const sp = (ed.len - m0 - m1) / count, uL = sgn > 0 ? 0 : 1;
              for (let q = 0; q < count; q++) {
                const mid = m0 + sp * (q + 0.5);
                const at = (du, dv, y) => [ed.x0 + ed.tx * (mid + du) - ed.ox * dv, y, ed.z0 + ed.tz * (mid + du) - ed.oz * dv];
                const yb = wallTop + a0 * slope, yt = yb + hd;
                const fbl = at(-wd / 2, a0, yb), fbr = at(wd / 2, a0, yb), ftl = at(-wd / 2, a0, yt), ftr = at(wd / 2, a0, yt);
                const bl = at(-wd / 2, a1, yt), br = at(wd / 2, a1, yt);
                dm.mat(wall.layer, LAYOUT.punched);
                addQuad(dm, fbl, fbr, ftr, ftl, [ed.ox, 0, ed.oz], wallColor, 1, seed, bottom, wtype, [[uL, 4.05], [1 - uL, 4.05], [1 - uL, 5], [uL, 5]]);
                dm.mat(wall.layer, LAYOUT.blank);
                addTri(dm, fbl, ftl, bl, [-ed.tx, 0, -ed.tz], wallColor, 0.85, seed, bottom, blankKind);
                addTri(dm, fbr, ftr, br, [ed.tx, 0, ed.tz], wallColor, 0.85, seed, bottom, blankKind);
                dm.mat(pitchedRoof.layer);
                addQuad(dm, at(-wd / 2 - 0.1, a0 - 0.14, yt + 0.02), at(wd / 2 + 0.1, a0 - 0.14, yt + 0.02), at(wd / 2 + 0.1, a1, yt + 0.1), at(-wd / 2 - 0.1, a1, yt + 0.1), UP, pitchedColor, 0.96, seed, bottom, pitchedRoof.kind);
              }
            }
          }
        }
      }
      // Kappe (mit Innenhöfen) auf Firsthöhe
      const capMat = capFlat ? flatRoofMat : pitchedRoof, capColor = capFlat ? flatColor : [pitchedColor[0] * 0.9, pitchedColor[1] * 0.9, pitchedColor[2] * 0.9];
      mb.mat(capMat.layer);
      addCap(mb, ringsIn, top, capColor, seed, bottom, capMat.kind);
      if (dm) {
        // Schornsteine: knapp unter dem First auf einer freien Dachseite, ragen darüber hinaus
        if (rnd(3511) < style.chimney) {
          const m = inner.length / 2, count = area > 520 ? 2 : 1;
          for (let q = 0; q < count; q++) {
            let i = Math.floor(rnd(3541 + q * 7) * m);
            for (let tries = 0; tries < m && w[i] === 0; tries++) i = (i + 1) % m;
            const j = (i + 1) % m, f1 = 0.2 + rnd(3547 + q * 7) * 0.6;
            const ix = inner[i * 2] + (inner[j * 2] - inner[i * 2]) * f1, iz = inner[i * 2 + 1] + (inner[j * 2 + 1] - inner[i * 2 + 1]) * f1;
            const ox = outer[i * 2] + (outer[j * 2] - outer[i * 2]) * f1, oz = outer[i * 2 + 1] + (outer[j * 2 + 1] - outer[i * 2 + 1]) * f1;
            const px = ix + (ox - ix) * 0.22, pz = iz + (oz - iz) * 0.22;
            const ed = edgeOf(outer, i, sgn);
            dm.mat(brickLayer);
            addBox(dm, px, pz, ed.tx, ed.tz, 0.42, 0.3, top - roofH * 0.3, top + 0.6 + rnd(3553 + q) * 0.6, brickLayer ? [0.3, 0.2, 0.16] : trimColor, seed, bottom, KIND.trim);
          }
        }
        // Solarmodule liegen auf der Dachseite, die zur Sonne schaut
        if (rnd(3601) < style.solar * 1.3 && !mansard && slope > 0.3) {
          let bi = -1, bs = 0.35;
          for (let i = 0; i < n; i++) {
            if (w[i] === 0) continue;
            const ed = edgeOf(outer, i, sgn), sc = ed.oz * south * Math.min(1, ed.len / 8);
            if (sc > bs && ed.len > 5) { bs = sc; bi = i; }
          }
          if (bi >= 0) {
            const ed = edgeOf(outer, bi, sgn), dep = Math.min(D - 1.2, 3.4), wS = 1.04 * Math.floor((ed.len - 2 * (dep + 1.2)) / 1.04);
            if (dep > 1.4 && wS > 2) {
              const mid = ed.len / 2, lift = 0.1;
              const at = (du, dv) => [ed.x0 + ed.tx * (mid + du) - ed.ox * dv, wallTop + dv * slope + lift, ed.z0 + ed.tz * (mid + du) - ed.oz * dv];
              dm.mat(0);
              addQuad(dm, at(-wS / 2, 0.6), at(wS / 2, 0.6), at(wS / 2, 0.6 + dep), at(-wS / 2, 0.6 + dep), UP, [0.02, 0.03, 0.06], 1, seed, bottom, KIND.solar);
            }
          }
        }
      }
    } else {
      // Flachdach (mit Innenhöfen)
      mb.mat(glassy ? 0 : flatRoofMat.layer);
      addCap(mb, clean, top, flatColor, seed, bottom, glassy ? KIND.roofFlat : flatRoofMat.kind);
      if (!lite) {
        // längste Kante gibt die Ausrichtung der Aufbauten vor
        let lx = 1, lz = 0, best = 0;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, ex = outer[j * 2] - outer[i * 2], ez = outer[j * 2 + 1] - outer[i * 2 + 1], l = Math.hypot(ex, ez);
          if (l > best) { best = l; lx = ex / l; lz = ez / l; }
        }
        const span = Math.sqrt(area) * 0.3;
        const fits = (px, pz, hw, hd, margin) => {
          for (const [a, c] of [[-hw - margin, -hd - margin], [hw + margin, -hd - margin], [hw + margin, hd + margin], [-hw - margin, hd + margin]]) {
            const qx = px + lx * a - lz * c, qz = pz + lz * a + lx * c;
            if (!pointInRing(qx, qz, outer)) return false;
            for (let r = 1; r < clean.length; r++) if (pointInRing(qx, qz, clean[r])) return false;
          }
          return true;
        };
        // Hochhaus: zurückgesetztes Technikgeschoss als Krone, darauf manchmal ein Mast
        let crownTop = top;
        if (cls === 'tower' && clean.length === 1) {
          const crown = insetRing(outer, clamp(Math.sqrt(area) * 0.12, 1.8, 4.5));
          if (crown) {
            crownTop = top + 3.2 + rnd(3803) * 3.4;
            mb.mat(glassy ? wall.layer : 0, glassy ? LAYOUT.curtain : LAYOUT.blank);
            addWalls(mb, crown, false, top, crownTop, glassy ? wallColor : [0.3, 0.31, 0.33], seed, glassy, 1, glassy ? wtype : KIND.unit, top, 0);
            mb.mat(0);
            addCap(mb, [crown], crownTop, [0.2, 0.21, 0.23], seed, bottom, KIND.roofFlat);
            if (rnd(3811) < 0.4) addBox(mb, cx, cz, 1, 0, 0.09, 0.09, crownTop, crownTop + 7 + rnd(3821) * 14, [0.6, 0.6, 0.62], seed, bottom, KIND.pole);
          }
        }
        // Technik und Treppenhäuser auf größeren Flachdächern
        if (area > 240 && h > 9 && crownTop === top) {
          const count = Math.min(5, 1 + Math.floor(hs * 2.4) + (area > 1800 ? 2 : 0));
          mb.mat(0);
          for (let b = 0; b < count; b++) {
            const q1 = hash2(seed + b * 13, 5), q2 = hash2(seed + b * 7, 11), q3 = hash2(seed + b * 3, 23);
            const px = cx + (q1 - 0.5) * 2 * span, pz = cz + (q2 - 0.5) * 2 * span;
            const hw = (glassy ? 2.4 : 1.1) + q3 * 2.2, hd = 0.9 + q1 * 1.8, bh = (glassy ? 3 : 1.1) + q2 * 1.9;
            if (fits(px, pz, hw, hd, 0.8)) addBox(mb, px, pz, lx, lz, hw, hd, top, top + bh, [ROOF_METAL[0] * (0.8 + q3 * 0.5), ROOF_METAL[1] * (0.8 + q3 * 0.5), ROOF_METAL[2] * (0.8 + q3 * 0.5)], seed, bottom, KIND.unit);
          }
        }
        if (dm && crownTop === top && area > 60) {
          // Solarfeld: Reihen geneigter Module, zum Äquator gewandt
          if (rnd(3601) < style.solar && area > 120) {
            const rows = Math.min(4, Math.floor(span / 1.9)), cols = Math.min(5, Math.floor(span / 1.2));
            dm.mat(0);
            for (let a = 0; a < rows; a++) for (let b = 0; b < cols; b++) {
              const px = cx - span * 0.5 + (b + 0.5) * 2.2, pz = cz - span * 0.5 + (a + 0.5) * 2.4;
              if (!fits(px, pz, 1.1, 1, 0.4)) continue;
              const y0 = top + 0.12, y1 = top + 0.75, zs = 0.75 * south;
              const p0 = [px - 1.04, y0, pz + zs], p1 = [px + 1.04, y0, pz + zs], p2 = [px + 1.04, y1, pz - zs], p3 = [px - 1.04, y1, pz - zs];
              addQuad(dm, p0, p1, p2, p3, UP, [0.02, 0.03, 0.06], 1, seed, bottom, KIND.solar);
              addQuad(dm, p0, p1, p2, p3, DOWN, [0.25, 0.25, 0.26], 0.7, seed, bottom, KIND.pole);
            }
          }
          // Wassertanks (wo sie zum Straßenbild gehören)
          if (rnd(3901) < style.tank) {
            const count = 1 + (rnd(3907) < 0.35 ? 1 : 0);
            for (let q = 0; q < count; q++) {
              const px = cx + (rnd(3911 + q) - 0.5) * span, pz = cz + (rnd(3917 + q) - 0.5) * span;
              if (!fits(px, pz, 0.8, 0.8, 0.3)) continue;
              const tc = TANK_COLORS[Math.floor(rnd(3923 + q) * TANK_COLORS.length)], r0 = 0.55 + rnd(3929) * 0.25;
              dm.mat(0);
              addBox(dm, px, pz, lx, lz, r0 * 0.9, r0 * 0.9, top, top + 0.7, [0.3, 0.3, 0.31], seed, bottom, KIND.pole);
              addPrism(dm, px, pz, r0, 8, top + 0.7, top + 0.7 + r0 * 2.1, tc, seed, bottom, KIND.bollard);
            }
          }
          // Außengeräte der Klimaanlagen, Antennen
          if (rnd(3941) < style.ac) {
            const count = 1 + Math.floor(rnd(3947) * 3);
            dm.mat(0);
            for (let q = 0; q < count; q++) {
              const px = cx + (rnd(3953 + q) - 0.5) * span * 1.3, pz = cz + (rnd(3967 + q) - 0.5) * span * 1.3;
              if (fits(px, pz, 0.5, 0.25, 0.2)) addBox(dm, px, pz, lx, lz, 0.45, 0.2, top, top + 0.65, [0.72, 0.73, 0.72], seed, bottom, KIND.unit);
            }
          }
          if (rnd(3989) < 0.12 && h > 12) {
            const px = cx + (rnd(4001) - 0.5) * span, pz = cz + (rnd(4003) - 0.5) * span;
            if (fits(px, pz, 0.2, 0.2, 0.2)) { dm.mat(0); addBox(dm, px, pz, 1, 0, 0.035, 0.035, top, top + 2.5 + rnd(4007) * 3.5, [0.5, 0.5, 0.52], seed, bottom, KIND.pole); }
          }
        }
      }
    }

    // ── Bauteile an der Fassade (nur im Detailnetz), an freien Seiten
    if (dm && !elevated && windows && layout !== LAYOUT.blank) {
      // die zwei längsten freien Außenkanten sind die Schauseiten
      let e1 = -1, e2 = -1, len1 = 0, len2 = 0;
      for (let i = 0; i < n; i++) {
        const ed = edgeOf(outer, i, sgn);
        if (ed.len < 2.4) continue;
        if (roof ? roof.w[i] === 0 : occupied((ed.x0 + ed.x1) / 2 + ed.ox * 0.45, (ed.z0 + ed.z1) / 2 + ed.oz * 0.45, item)) continue;
        if (ed.len > len1) { e2 = e1; len2 = len1; e1 = i; len1 = ed.len; } else if (ed.len > len2) { e2 = i; len2 = ed.len; }
      }
      const cellsOf = (len) => (len >= 2.4 ? Math.max(1, Math.round(len / 3.1)) : 0);
      // Eingang: Tür in einer Fensterachse der längsten Seite, bei manchen mit Vordach; Hallen bekommen ein Tor
      if (e1 >= 0 && !shop && !glassy) {
        const ed = edgeOf(outer, e1, sgn), cells = cellsOf(ed.len);
        const ci = Math.min(cells - 1, Math.floor(rnd(4201) * cells)), mid = ((ci + 0.5) / cells) * ed.len;
        const gate = cls === 'hall';
        const dw = gate ? 1.7 : 0.56, dh = gate ? 3.6 : 2.15, out = 0.045;
        const gy = hAt((ed.x0 + ed.tx * mid) / T, (ed.z0 + ed.tz * mid) / T);
        const at = (du, y) => [ed.x0 + ed.tx * (mid + du) + ed.ox * out, y, ed.z0 + ed.tz * (mid + du) + ed.oz * out];
        col._door = [ed.x0 + ed.tx * mid, ed.z0 + ed.tz * mid];
        const dc = gate ? [0.42, 0.44, 0.46] : DOOR_COLORS[Math.floor(rnd(4211) * DOOR_COLORS.length)];
        dm.mat(0, gate ? 1 : 0);   // Variante 1 = Tor (Rolltor oder Garagentor aus der Bibliothek "facade")
        addQuad(dm, at(-dw, gy - 0.05), at(dw, gy - 0.05), at(dw, gy + dh), at(-dw, gy + dh), [ed.ox, 0, ed.oz], dc, 1, seed, bottom, KIND.door, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        if (!gate && rnd(4217) < 0.3) {
          const y0 = gy + dh + 0.16, y1 = y0 + 0.09;
          const c0 = at(-0.95, y1), c1 = at(0.95, y1), o0 = [c0[0] + ed.ox * 0.95, y1, c0[2] + ed.oz * 0.95], o1 = [c1[0] + ed.ox * 0.95, y1, c1[2] + ed.oz * 0.95];
          const lo = (p) => [p[0], y0, p[2]];
          addQuad(dm, c0, c1, o1, o0, UP, trimColor, 1, seed, bottom, KIND.trim);
          addQuad(dm, lo(c0), lo(c1), lo(o1), lo(o0), DOWN, trimColor, 0.6, seed, bottom, KIND.trim);
          addQuad(dm, lo(o0), lo(o1), o1, o0, [ed.ox, 0, ed.oz], trimColor, 0.9, seed, bottom, KIND.trim);
        }
      }
      // Balkone: Platte und Geländer vor jeder zweiten Fensterachse der Schauseite, ab dem ersten Obergeschoss
      if (e1 >= 0 && len1 >= 5.5 && floors >= (cls === 'house' ? 2 : 3) && layout === LAYOUT.punched && cls !== 'hall' && rnd(4301) < style.balcony) {
        let budget = cls === 'house' ? 1 : 6;
        const solid = rnd(4307) < 0.35; // gemauerte Brüstung statt Stabgeländer
        const railColor = solid ? wallColor : [0.07, 0.075, 0.08], slabColor = solid ? wallColor : [0.5, 0.5, 0.49];
        const ed = edgeOf(outer, e1, sgn), cells = cellsOf(ed.len);
        const cw = ed.len / cells, bw = Math.min(1.25, cw * 0.42), bd = 1.1, start = rnd(4321) < 0.5 ? 0 : 1;
        const kind = solid ? blankKind : KIND.railing, uv = solid ? null : [[0, 0], [1, 0], [1, 1], [0, 1]];
        for (let fl = 1; fl < floors && budget > 0; fl++) {
          for (let ci = start; ci < cells && budget > 0; ci += 2) {
            budget--;
            const mid = (ci + 0.5) * cw, y = gAvg + fl * floorH + 0.02, y0 = y - 0.16, y1 = y + 1.02;
            const at = (du, dv, yy) => [ed.x0 + ed.tx * (mid + du) + ed.ox * dv, yy, ed.z0 + ed.tz * (mid + du) + ed.oz * dv];
            // Platte: oben, unten, Stirn
            dm.mat(solid ? wall.layer : concreteLayer, LAYOUT.blank);
            addQuad(dm, at(-bw, 0, y), at(bw, 0, y), at(bw, bd, y), at(-bw, bd, y), UP, slabColor, 1, seed, bottom, KIND.trim);
            addQuad(dm, at(-bw, 0, y0), at(bw, 0, y0), at(bw, bd, y0), at(-bw, bd, y0), DOWN, slabColor, 0.55, seed, bottom, KIND.trim);
            // Geländer: vorn (von außen und innen sichtbar) und an den Seiten; die Stirn der Platte gehört dazu
            dm.mat(solid ? wall.layer : 0, LAYOUT.blank);
            const f0 = at(-bw, bd, y0), f1 = at(bw, bd, y0), f2 = at(bw, bd, y1), f3 = at(-bw, bd, y1);
            addQuad(dm, f0, f1, f2, f3, [ed.ox, 0, ed.oz], railColor, 1, seed, bottom, kind, uv);
            addQuad(dm, f0, f1, f2, f3, [-ed.ox, 0, -ed.oz], railColor, 0.8, seed, bottom, kind, uv);
            addQuad(dm, at(-bw, 0, y0), f0, f3, at(-bw, 0, y1), [-ed.tx, 0, -ed.tz], railColor, 0.9, seed, bottom, kind, uv);
            addQuad(dm, f1, at(bw, 0, y0), at(bw, 0, y1), f2, [ed.tx, 0, ed.tz], railColor, 0.9, seed, bottom, kind, uv);
          }
        }
      }
      // Gesims unter der Dachkante klassischer Häuser mit Flachdach
      if (flatRoof && cls === 'block' && (wtype === KIND.plaster || wtype === KIND.stone || wtype === KIND.brick) && rnd(4401) < 0.5 && n <= 16) {
        const outRing = offsetRing(outer, -0.24), y0 = top - 0.38, y1 = top - 0.06;
        dm.mat(wall.layer, LAYOUT.blank);
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, ed = edgeOf(outer, i, sgn);
          if (ed.len < 0.6) continue;
          const a = [outRing[i * 2], y0, outRing[i * 2 + 1]], b = [outRing[j * 2], y0, outRing[j * 2 + 1]];
          const a1 = [a[0], y1, a[2]], b1 = [b[0], y1, b[2]];
          addQuad(dm, a, b, b1, a1, [ed.ox, 0, ed.oz], wallColor, 1.04, seed, bottom, KIND.trim);
          addQuad(dm, [outer[i * 2], y0, outer[i * 2 + 1]], [outer[j * 2], y0, outer[j * 2 + 1]], b, a, DOWN, wallColor, 0.6, seed, bottom, KIND.trim);
          addQuad(dm, a1, b1, [outer[j * 2], y1, outer[j * 2 + 1]], [outer[i * 2], y1, outer[i * 2 + 1]], UP, wallColor, 1.05, seed, bottom, KIND.trim);
        }
      }
    }
    mb.mat(0);
    if (dm) dm.mat(0);

    if (!lite) {
      // Kollisionsdaten: Ringe + Unter-/Oberkante + Bounding-Box
      let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
      const ringStart = col.rings.length / 2;
      for (const ring of clean) {
        col.rings.push(col.verts.length / 2, ring.length / 2);
        for (let i = 0; i < ring.length; i += 2) {
          const x = ring[i], z = ring[i + 1];
          col.verts.push(x, z);
          if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
          if (z < bz0) bz0 = z; if (z > bz1) bz1 = z;
        }
      }
      col.bld.push(ringStart, clean.length);
      // Standhöhe auf geneigten Dächern: etwas unter dem First
      col.y.push(elevated ? bottom : -1e5, roof ? top - roofH * 0.4 : top);
      col.bbox.push(bx0, bz0, bx1, bz1);
      col.band.push(shop && windows ? gAvg + 0.79 * floorH : NaN, 0.14 * floorH);
      col.door.push(col._door ? col._door[0] : NaN, col._door ? col._door[1] : NaN); col._door = null;
      // Fensterordnung des Hauses: Plakate hängen nur an Wandpfeilern oder fensterlosen Wänden. Häuser mit Fensterläden
      // (dieselbe Entscheidung wie im Fassaden-Shader, mit etwas Sicherheitsabstand) haben keinen freien Pfeiler: Kennung 4.
      col.lay.push(!windows ? LAYOUT.blank : layout === LAYOUT.punched && shaderHash(seed, 71) <= (style.shutters ?? 0.3) + 0.03 ? 4 : layout);
    }
  }
  return { mb, col, det };
}
