// Fahrzeuge – geformt statt gestapelt. Jede Karosserie entsteht aus Querschnitten entlang der Länge
// (Bugschürze, Haube, Gürtellinie, Heck) mit ausgeschnittenen Radkästen, darauf die Kabine mit
// Scheiben und Dachholmen; dazu Räder mit Felgen, Scheinwerfer, Rückleuchten, Kennzeichen, Spiegel.
// Acht Typen in zwei Detailstufen (nah / fern). Alles prozedural: Die Formen sind typisch, aber keinem
// echten Modell nachgebaut – es gibt keine Marken.
//
// Achsen: +Z vorn, +Y oben, Ursprung mittig auf der Fahrbahn. Teile (aPart):
//   0 Lack · 1 Glas · 2 Gummi/Kunststoff dunkel · 3 Scheinwerfer · 4 Rückleuchte · 5 Felge/Chrom ·
//   6 Kennzeichen · 7 Zweitfarbe hell (Koffer, Dachband) · 8 Unterboden ·
//   9 Fensterband von Bus und Tram (Scheiben zwischen Holmen, darunter Brüstung, darüber Dachband – im Shader)
// aWheel = (Achshöhe, Achslage z, Radius) für alles, was sich mit dem Rad dreht (sonst 0).

import * as THREE from '../../vendor/three.min.js';

export const PART = { paint: 0, glass: 1, dark: 2, head: 3, tail: 4, rim: 5, plate: 6, second: 7, under: 8, windows: 9 };

// Stückweise lineare Kurve über z; pts = [[z, wert], …] aufsteigend
const curve = (pts) => (z) => {
  if (z <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (z <= pts[i][0]) { const a = pts[i - 1], b = pts[i], t = (z - a[0]) / (b[0] - a[0] || 1); const s = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * s; }
  }
  return pts[pts.length - 1][1];
};

/**
 * Typen. Maße in Metern: L Länge, W Breite, wb Radstand, r Radradius, gc Bodenfreiheit.
 * top: Oberkante des Unterbaus (Kofferraum, Gürtellinie, Haube) über z;  roof: Dachlinie der Kabine über z
 * (wo sie auf die Gürtellinie trifft, endet die Kabine: vorn die Frontscheibe, hinten die Heckscheibe).
 * glassTo: Seitenscheiben nur vor diesem z (Kastenwagen), sonst über die ganze Kabine.
 */
export const VEHICLES = [
  { id: 'small', name: 'Kleinwagen', L: 3.95, W: 1.72, wb: 2.5, r: 0.3, gc: 0.17,
    top: [[-1.975, 0.8], [-1.92, 0.96], [-1.2, 0.99], [0.75, 0.97], [1.6, 0.87], [1.92, 0.8], [1.975, 0.72]],
    roof: [[-1.93, 0.93], [-1.55, 1.42], [-0.3, 1.47], [0.25, 1.44], [0.95, 0.97]] },
  { id: 'sedan', name: 'Limousine', L: 4.7, W: 1.82, wb: 2.8, r: 0.32, gc: 0.16,
    top: [[-2.35, 0.8], [-2.29, 0.97], [-1.4, 1.0], [0.85, 0.97], [1.95, 0.85], [2.29, 0.79], [2.35, 0.71]],
    roof: [[-1.55, 1.0], [-0.85, 1.4], [-0.1, 1.44], [0.35, 1.41], [1.1, 0.98]] },
  { id: 'wagon', name: 'Kombi', L: 4.75, W: 1.82, wb: 2.8, r: 0.32, gc: 0.16,
    top: [[-2.375, 0.8], [-2.31, 0.97], [-1.4, 1.0], [0.85, 0.97], [1.95, 0.85], [2.31, 0.79], [2.375, 0.71]],
    roof: [[-2.3, 0.97], [-1.95, 1.42], [-0.2, 1.47], [0.35, 1.43], [1.1, 0.98]] },
  { id: 'suv', name: 'SUV', L: 4.6, W: 1.9, wb: 2.7, r: 0.37, gc: 0.22,
    top: [[-2.3, 0.92], [-2.24, 1.1], [-1.3, 1.14], [0.8, 1.11], [1.8, 1.03], [2.24, 0.96], [2.3, 0.86]],
    roof: [[-2.24, 1.1], [-1.9, 1.62], [-0.2, 1.68], [0.3, 1.64], [1.05, 1.12]] },
  { id: 'van', name: 'Transporter', L: 5.3, W: 1.98, wb: 3.3, r: 0.35, gc: 0.2, glassTo: 0.55, flatSide: true,
    top: [[-2.65, 1.0], [-2.6, 1.2], [1.45, 1.22], [2.2, 1.08], [2.58, 0.98], [2.65, 0.84]],
    roof: [[-2.62, 1.22], [-2.55, 2.12], [1.1, 2.18], [1.45, 2.1], [2.15, 1.24]] },
  { id: 'truck', name: 'Lkw', L: 7.6, W: 2.4, wb: 4.3, r: 0.46, gc: 0.3, box: { z0: -3.75, z1: 1.9, y0: 1.05, y1: 3.35 }, glassTo: 9, flatSide: true,
    top: [[-3.8, 0.9], [-3.7, 0.98], [1.95, 1.0], [2.0, 1.45], [3.72, 1.44], [3.8, 1.3]],
    roof: [[2.02, 1.46], [2.1, 2.62], [3.0, 2.66], [3.3, 2.5], [3.72, 1.46]] },
  { id: 'bus', name: 'Bus', L: 12, W: 2.55, wb: 5.9, r: 0.48, gc: 0.28, flatSide: true, band: true,
    top: [[-6, 1.05], [-5.95, 1.15], [5.9, 1.15], [6, 1.05]],
    roof: [[-5.96, 1.16], [-5.9, 2.9], [5.6, 2.95], [5.98, 1.2]] },
  { id: 'tram', name: 'Tram', L: 8.6, W: 2.4, wb: 0, r: 0, gc: 0.12, flatSide: true, band: true, noLights: false,
    top: [[-4.3, 0.9], [-4.26, 1.0], [4.26, 1.0], [4.3, 0.9]],
    roof: [[-4.27, 1.02], [-4.1, 3.1], [4.1, 3.1], [4.27, 1.02]] },
];

/** Geometrie eines Typs. fine = Nahstufe (Radkästen, Felgen, Spiegel), sonst die sparsame Fernstufe. */
export function vehicleGeometry(spec, fine = true) {
  const pos = [], nrm = [], part = [], wheel = [];
  const { L, W, wb, r, gc } = spec, half = W / 2, z0 = -L / 2, z1 = L / 2;
  const topAt = curve(spec.top), roofAt = curve(spec.roof);
  const axles = wb > 0 ? [-wb / 2, wb / 2] : [];
  const arch = r + 0.07;
  const push = (p, n, pt, wh) => { pos.push(p[0], p[1], p[2]); nrm.push(n[0], n[1], n[2]); part.push(pt); wheel.push(wh ? wh[0] : 0, wh ? wh[1] : 0, wh ? wh[2] : 0); };
  const tri = (a, b, c, n, pt, wh) => { push(a, n, pt, wh); push(b, n, pt, wh); push(c, n, pt, wh); };
  const flatQuad = (a, b, c, d, dir, pt, wh) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    if (n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0) { n = [-n[0], -n[1], -n[2]]; tri(a, c, b, n, pt, wh); tri(a, d, c, n, pt, wh); } else { tri(a, b, c, n, pt, wh); tri(a, c, d, n, pt, wh); }
  };
  // Viereck mit eigenen (weichen) Normalen; die Umlaufrichtung richtet sich nach ihnen
  const smoothQuad = (a, b, c, d, na, nb, nc, nd, pt, wh) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    if (gx * na[0] + gy * na[1] + gz * na[2] < 0) { push(a, na, pt, wh); push(c, nc, pt, wh); push(b, nb, pt, wh); push(a, na, pt, wh); push(d, nd, pt, wh); push(c, nc, pt, wh); }
    else { push(a, na, pt, wh); push(b, nb, pt, wh); push(c, nc, pt, wh); push(a, na, pt, wh); push(c, nc, pt, wh); push(d, nd, pt, wh); }
  };
  const flatTri = (a, b, c, dir, pt, wh) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    if (gx * dir[0] + gy * dir[1] + gz * dir[2] < 0) tri(a, c, b, dir, pt, wh); else tri(a, b, c, dir, pt, wh);
  };
  const box = (cx, cy, cz, sx, sy, sz, pt) => {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, a0 = cz - sz / 2, a1 = cz + sz / 2;
    flatQuad([x0, y0, a1], [x1, y0, a1], [x1, y1, a1], [x0, y1, a1], [0, 0, 1], pt);
    flatQuad([x0, y0, a0], [x1, y0, a0], [x1, y1, a0], [x0, y1, a0], [0, 0, -1], pt);
    flatQuad([x1, y0, a0], [x1, y0, a1], [x1, y1, a1], [x1, y1, a0], [1, 0, 0], pt);
    flatQuad([x0, y0, a0], [x0, y0, a1], [x0, y1, a1], [x0, y1, a0], [-1, 0, 0], pt);
    flatQuad([x0, y1, a0], [x1, y1, a0], [x1, y1, a1], [x0, y1, a1], [0, 1, 0], pt);
  };

  /**
   * Haut über Querschnitte ziehen. rings[i] = Punkte [x, y] des Querschnitts bei zs[i] (rundum, gleiche
   * Anzahl); Normalen weich aus dem Gitter, Teil je Feld über partOf(i, j). axis(i) = Punkt im Inneren.
   */
  const loft = (zs, rings, partOf, axisY, closed = true) => {
    const ns = zs.length, nr = rings[0].length, P = (i, j) => { const q = rings[i][((j % nr) + nr) % nr]; return [q[0], q[1], zs[i]]; };
    const acc = new Float32Array(ns * nr * 3);
    const faces = [];
    const jmax = closed ? nr : nr - 1;
    for (let i = 0; i < ns - 1; i++) for (let j = 0; j < jmax; j++) {
      const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j);
      let n = [(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])];
      // zweite Hälfte des Felds mitnehmen (zusammengefallene Kanten)
      const n2 = [(c[1] - b[1]) * (d[2] - b[2]) - (c[2] - b[2]) * (d[1] - b[1]), (c[2] - b[2]) * (d[0] - b[0]) - (c[0] - b[0]) * (d[2] - b[2]), (c[0] - b[0]) * (d[1] - b[1]) - (c[1] - b[1]) * (d[0] - b[0])];
      n = [n[0] + n2[0], n[1] + n2[1], n[2] + n2[2]];
      const cx = (a[0] + b[0] + c[0] + d[0]) / 4, cy = (a[1] + b[1] + c[1] + d[1]) / 4;
      const flip = n[0] * cx + n[1] * (cy - axisY(i)) < 0;
      if (flip) n = [-n[0], -n[1], -n[2]];
      for (const [ii, jj] of [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]) { const k = (ii * nr + (((jj % nr) + nr) % nr)) * 3; acc[k] += n[0]; acc[k + 1] += n[1]; acc[k + 2] += n[2]; }
      faces.push([i, j, flip]);
    }
    const N = (i, j) => { const k = (i * nr + (((j % nr) + nr) % nr)) * 3, l = Math.hypot(acc[k], acc[k + 1], acc[k + 2]) || 1; return [acc[k] / l, acc[k + 1] / l, acc[k + 2] / l]; };
    for (const [i, j, flip] of faces) {
      const pt = partOf(i, j);
      if (pt < 0) continue;
      const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j);
      const na = N(i, j), nb = N(i, j + 1), nc = N(i + 1, j + 1), nd = N(i + 1, j);
      if (flip) { push(a, na, pt); push(c, nc, pt); push(b, nb, pt); push(a, na, pt); push(d, nd, pt); push(c, nc, pt); }
      else { push(a, na, pt); push(b, nb, pt); push(c, nc, pt); push(a, na, pt); push(c, nc, pt); push(d, nd, pt); }
    }
  };

  // ── Unterbau: Stationen entlang der Länge, an den Radkästen dichter
  const zset = new Set();
  const add = (z) => { if (z > z0 + 1e-3 && z < z1 - 1e-3) zset.add(+z.toFixed(4)); };
  for (const p of spec.top) add(p[0]);
  if (fine) {
    for (const p of spec.roof) add(p[0]);
    for (let z = z0 + 0.45; z < z1; z += 0.45) add(z);
    for (const az of axles) for (let q = -5; q <= 5; q++) add(az + (arch * q) / 5 * 0.999);
    add(z0 + 0.06); add(z1 - 0.06);
  }
  let zs = [z0, ...[...zset].sort((a, b) => a - b), z1];
  // zu dicht liegende Stationen ausdünnen
  zs = zs.filter((z, i) => i === 0 || i === zs.length - 1 || z - zs[i - 1] > 0.035);
  const bottomAt = (z) => {
    let b = gc;
    if (fine) for (const az of axles) { const dz = Math.abs(z - az); if (dz < arch) b = Math.max(b, r + Math.sqrt(arch * arch - dz * dz) - 0.02); }
    // Schürzen vorn und hinten laufen leicht hoch
    const e = Math.min(z - z0, z1 - z);
    if (e < 0.35) b = Math.max(b, gc + (0.35 - e) * 0.35);
    return b;
  };
  // Breite: zu den Enden hin eingezogen (Grundriss mit runden Ecken)
  const widthAt = (z) => { const e = Math.min(z - z0, z1 - z), k = spec.flatSide ? 0.25 : 0.55; return half * (1 - (e < k ? 0.085 * (1 - e / k) ** 2 : 0)); };
  const bodyRing = (z) => {
    const w = widthAt(z), b = bottomAt(z), t = Math.max(b + 0.12, topAt(z)), s = spec.flatSide ? 0.05 : 0.11;
    const mid = b + (t - b) * 0.55;
    // rechte Hälfte von unten Mitte nach oben Mitte, dann gespiegelt zurück (Fernstufe: vier Punkte)
    const h = fine
      ? [[0, b], [w - 0.14, b], [w - 0.02, b + 0.1], [w, mid], [w - 0.015, t - s], [w - s * 1.5, t - 0.015], [0, t + 0.02]]
      : [[0, b], [w - 0.03, b + 0.04], [w - 0.03, t - 0.05], [0, t + 0.02]];
    const ring = h.slice();
    for (let i = h.length - 2; i >= 1; i--) ring.push([-h[i][0], h[i][1]]);
    return ring;
  };
  const bodyRings = zs.map(bodyRing);
  // Felder: 0 Boden · 1 Schweller-Schräge · 2,3 Seite · 4 Schulter · 5 Oberseite (rechts); links gespiegelt 6…11
  const bodyPart = (i, j) => {
    if (!fine) return j === 0 || j === 5 ? PART.under : PART.paint;
    const jj = j < 6 ? j : 11 - j;
    if (jj === 0) return PART.under;
    if (jj === 1) return PART.dark;
    if (spec.band && jj === 4) return PART.second;
    return PART.paint;
  };
  loft(zs, bodyRings, bodyPart, (i) => topAt(zs[i]) - 0.12);
  // Stirnflächen: Bug und Heck (Fächer zur Mitte)
  for (const [zi, dir] of [[0, -1], [zs.length - 1, 1]]) {
    const ring = bodyRings[zi], z = zs[zi];
    let cy = 0; for (const p of ring) cy += p[1]; cy /= ring.length;
    for (let j = 0; j < ring.length; j++) { const a = ring[j], b = ring[(j + 1) % ring.length]; flatTri([0, cy, z], [a[0], a[1], z], [b[0], b[1], z], [0, 0, dir], PART.paint); }
  }

  // ── Kabine: zwischen dem hinteren und vorderen Fußpunkt der Dachlinie
  const ra = spec.roof[0][0], rb = spec.roof[spec.roof.length - 1][0];
  const cz = [];
  for (const p of spec.roof) cz.push(p[0]);
  if (fine) for (let z = ra + 0.5; z < rb; z += 0.5) cz.push(+z.toFixed(4));
  let czs = [...new Set(cz)].sort((a, b) => a - b);
  czs = czs.filter((z, i) => i === 0 || i === czs.length - 1 || z - czs[i - 1] > 0.05);
  const tumble = spec.flatSide ? 0.05 : 0.17;
  const cabRing = (z) => {
    const belt = topAt(z), h = Math.max(belt + 0.004, roofAt(z)), k = Math.min(1, (h - belt) / 0.42);
    const wbot = widthAt(z) - (spec.flatSide ? 0.02 : 0.05), wtop = wbot - tumble * k;
    const hh = [[wbot, belt], [wtop + 0.035 * k, h - 0.075 * k], [wtop - 0.07 * k, h - 0.006 * k], [0, h + 0.012 * k]];
    const ring = hh.slice();
    for (let i = hh.length - 2; i >= 0; i--) ring.push([-hh[i][0], hh[i][1]]);
    return ring;
  };
  const cabRings = czs.map(cabRing);
  const roofTopZ = spec.roof.length > 3 ? [spec.roof[1][0], spec.roof[spec.roof.length - 2][0]] : [ra, rb];
  const cabPart = (i, j) => {
    const zm = (czs[i] + czs[i + 1]) / 2, side = j === 0 || j === 5, rail = j === 1 || j === 4;
    const front = zm > roofTopZ[1], rear = zm < roofTopZ[0];
    if (front || rear) {
      if (spec.box && rear) return PART.paint;                      // Rückwand des Fahrerhauses
      if (spec.id === 'van' && rear) return PART.paint;
      return side || rail ? PART.paint : spec.band ? PART.windows : PART.glass; // Front-/Heckscheibe zwischen den Säulen
    }
    if (side) return spec.glassTo !== undefined && zm < spec.glassTo && !spec.box ? PART.paint : spec.band ? PART.windows : PART.glass;
    return spec.band ? PART.second : PART.paint;                    // Dach
  };
  loft(czs, cabRings, cabPart, (i) => topAt(czs[i]) + 0.05, false);

  // ── Koffer des Lkw
  if (spec.box) { const b = spec.box; box(0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2, W - 0.04, b.y1 - b.y0, b.z1 - b.z0, PART.second); }

  // ── Räder: Lauffläche, Flanke, Felge mit Speichen
  const seg = fine ? 14 : 6, tw = spec.r > 0.4 ? 0.28 : 0.2;
  for (const az of axles) for (const sx of [-1, 1]) {
    const xo = sx * (half - 0.015), xi = sx * (half - 0.015 - tw), wh = [r, az, r];
    for (let s = 0; s < seg; s++) {
      const a0 = (s / seg) * Math.PI * 2, a1 = ((s + 1) / seg) * Math.PI * 2;
      const p = (a, rad, x) => [x, r + Math.sin(a) * rad, az + Math.cos(a) * rad];
      const n0 = [0, Math.sin(a0), Math.cos(a0)], n1 = [0, Math.sin(a1), Math.cos(a1)];
      // Lauffläche (weich schattiert)
      smoothQuad(p(a0, r, xi), p(a1, r, xi), p(a1, r, xo), p(a0, r, xo), n0, n1, n1, n0, PART.dark, wh);
      const rr = r * 0.64, nx = [sx, 0, 0];
      if (!fine) { flatTri([xo, r, az], p(a0, r, xo), p(a1, r, xo), nx, PART.dark, wh); continue; }
      // Flanke und Felge: fünf Speichen im Wechsel mit dunklen Feldern
      flatQuad(p(a0, rr, xo), p(a1, rr, xo), p(a1, r, xo), p(a0, r, xo), nx, PART.dark, wh);
      const spoke = fine ? Math.floor((s / seg) * 10) % 2 === 0 : true;
      const c0 = [xo - sx * 0.02, r, az], q0 = p(a0, rr, xo), q1 = p(a1, rr, xo);
      flatTri(c0, q0, q1, nx, spoke ? PART.rim : PART.dark, wh);
    }
  }

  // ── Leuchten, Kennzeichen, Kühlergrill, Spiegel
  const front = bodyRings[bodyRings.length - 1], back = bodyRings[0];
  const fTop = Math.max(...front.map((p) => p[1])), bTop = Math.max(...back.map((p) => p[1]));
  const fw = widthAt(z1), bw = widthAt(z0);
  const lamp = (z, dir, x0, x1, y0, y1, pt) => flatQuad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, dir], pt);
  const eps = 0.006;
  if (spec.id === 'tram') {
    // Tram: Lichter an beiden Enden (welches Ende leuchtet, entscheidet der Shader über die Fahrtrichtung)
    for (const sx of [-1, 1]) { lamp(z1 + eps, 1, sx * 0.55, sx * 0.85, 0.62, 0.74, PART.head); lamp(z0 - eps, -1, sx * 0.55, sx * 0.85, 0.62, 0.74, PART.tail); }
  } else {
    const hy = spec.id === 'bus' ? 0.72 : spec.box ? 0.92 : fTop - 0.09, hh = spec.id === 'bus' || spec.box ? 0.16 : 0.11;
    for (const sx of [-1, 1]) {
      lamp(z1 + eps, 1, sx * (fw - 0.42), sx * (fw - 0.1), hy - hh / 2, hy + hh / 2, PART.head);
      const ty = spec.id === 'bus' ? 0.95 : spec.box ? 0.82 : bTop - 0.12;
      lamp(z0 - eps, -1, sx * (bw - 0.4), sx * (bw - 0.09), ty - 0.07, ty + 0.07, PART.tail);
    }
    lamp(z1 + eps, 1, -fw + 0.5, fw - 0.5, hy - hh * 0.9, hy + hh * 0.2, PART.dark);                 // Kühlergrill
    lamp(z1 + eps * 2, 1, -0.26, 0.26, Math.max(gc + 0.14, hy - hh - 0.2), Math.max(gc + 0.25, hy - hh - 0.09), PART.plate);
    lamp(z0 - eps, -1, -0.26, 0.26, Math.max(gc + 0.2, bTop - 0.48), Math.max(gc + 0.31, bTop - 0.37), PART.plate);
    if (fine) {
      const mz = roofTopZ[1] + (rb - roofTopZ[1]) * 0.55, my = topAt(mz) + 0.07;
      for (const sx of [-1, 1]) box(sx * (widthAt(mz) + 0.07), my, mz, 0.15, 0.1, 0.07, spec.flatSide ? PART.dark : PART.paint);
    }
  }
  if (spec.id === 'bus' && fine) {
    // Türen des Busses: dunkle Felder in der rechten Flanke (nur angedeutet)
    for (const dz of [3.9, -0.6]) flatQuad([half + 0.004, 0.38, dz], [half + 0.004, 0.38, dz + 1.25], [half + 0.004, 1.15, dz + 1.25], [half + 0.004, 1.15, dz], [1, 0, 0], PART.glass);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute('aWheel', new THREE.Float32BufferAttribute(wheel, 3));
  g.computeBoundingSphere();
  return g;
}

// ── Lack-Shader: Teile, Rückleuchten mit Bremslicht, drehende Räder
export const VEHICLE_VERTEX_PARS = /* glsl */ `
attribute float aPart;
attribute vec3 aWheel;
attribute vec2 aDrive;      // je Fahrzeug: zurückgelegter Weg (für die Raddrehung); 0 fährt · 1 bremst · 2 parkt (Licht aus)
varying float vPart;
varying float vBrake;
varying vec3 vLocal;
`;
export const VEHICLE_VERTEX_BEGIN = /* glsl */ `
vec3 transformed = vec3(position);
if (aWheel.z > 0.0) {
  float wa = aDrive.x / aWheel.z, wc = cos(wa), ws = sin(wa);
  vec2 wq = transformed.yz - aWheel.xy;
  transformed.yz = aWheel.xy + vec2(wq.x * wc - wq.y * ws, wq.x * ws + wq.y * wc);
}
vPart = aPart; vBrake = aDrive.y; vLocal = position;
`;
export const VEHICLE_FRAGMENT_PARS = /* glsl */ `
float tSkyOcc = 1.0;   // Anteil des Himmels, den eine Scheibe spiegelt (siehe createPaintMaterial)
varying float vPart;
varying float vBrake;
varying vec3 vLocal;
`;
export const VEHICLE_COLOR = /* glsl */ `
{
  float part = floor(vPart + 0.5);
  vec3 paint = diffuseColor.rgb;
  float grime = smoothstep(0.12, 0.7, vLocal.y);               // Straßenschmutz an den Schwellern
  float lightsOn = 1.0 - step(1.5, vBrake), braking = step(0.5, vBrake) * lightsOn;
  tRough = 0.24; tMetal = 0.55;
  // Scheiben: waagrecht gespiegelte Blickstrahlen treffen in der Stadt Häuser, nicht den Himmel (Schätzung)
  vec3 vR = reflect(normalize(vTerraWPos - cameraPosition), normalize(vTerraN));
  float skyOpen = mix(0.3, 1.0, smoothstep(0.0, 0.5, vR.y));
  if (part < 0.5) { diffuseColor.rgb = paint * mix(0.72, 1.0, grime); tRough = mix(0.5, 0.22, grime); }
  else if (part < 1.5) { diffuseColor.rgb = vec3(0.016, 0.02, 0.024); tRough = 0.04; tMetal = 0.0; tSkyOcc = skyOpen;
#ifndef STANDARD
    vec3 vV = normalize(vTerraWPos - cameraPosition);
    totalEmissiveRadiance += mix(uFogColor, uZenithColor, 0.6) * skyOpen * (0.06 + 0.5 * pow(clamp(1.0 - abs(dot(vV, normalize(vTerraN))), 0.0, 1.0), 3.0));
#endif
  }
  else if (part < 2.5) { diffuseColor.rgb = vec3(0.014, 0.014, 0.015); tRough = 0.85; tMetal = 0.0; }
  else if (part < 3.5) { diffuseColor.rgb = vec3(0.85, 0.86, 0.88); tRough = 0.15; tMetal = 0.3; totalEmissiveRadiance += vec3(1.0, 0.95, 0.85) * (0.25 + uNight * 5.5) * lightsOn; }
  else if (part < 4.5) { diffuseColor.rgb = vec3(0.3, 0.012, 0.012); tRough = 0.25; tMetal = 0.0; totalEmissiveRadiance += vec3(1.0, 0.05, 0.03) * (0.08 + uNight * 1.6 + braking * 4.5) * lightsOn; }
  else if (part < 5.5) { diffuseColor.rgb = vec3(0.56, 0.57, 0.59); tRough = 0.3; tMetal = 0.9; }
  else if (part < 6.5) { diffuseColor.rgb = vec3(0.82, 0.82, 0.78); tRough = 0.6; tMetal = 0.0; }
  else if (part < 7.5) { diffuseColor.rgb = vec3(0.78, 0.79, 0.78) * mix(0.8, 1.0, grime); tRough = 0.4; tMetal = 0.15; }
  else if (part < 8.5) { diffuseColor.rgb = vec3(0.01); tRough = 0.95; tMetal = 0.0; }
  else {
    // Fensterband von Bus und Tram: Scheiben zwischen Holmen, Brüstung in Wagenfarbe, oben ein helles Dachband;
    // nachts ist der Fahrgastraum beleuchtet
    float zone = step(1.26, vLocal.y) * step(vLocal.y, 2.42);
    float post = step(fract(vLocal.z / 1.46 + 0.5), 0.075);
    float pane = zone * (1.0 - post);
    vec3 body = mix(paint, vec3(0.78, 0.79, 0.78), step(2.42, vLocal.y)) * mix(0.8, 1.0, grime);
    diffuseColor.rgb = mix(body, vec3(0.016, 0.02, 0.024), pane);
    tRough = mix(0.3, 0.05, pane); tMetal = mix(0.45, 0.0, pane); tSkyOcc = mix(1.0, skyOpen, pane);
    totalEmissiveRadiance += vec3(1.0, 0.9, 0.72) * pane * uNight * 0.5 * lightsOn;
  }
}
`;
