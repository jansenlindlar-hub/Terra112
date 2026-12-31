// Schilder mit echten Namen: Ladenschilder über den Schaufenstern und Straßenschilder an den Ecken.
// Die NAMEN und ORTE stammen aus den Kartendaten (OpenStreetMap: Läden und Lokale der POI-Ebene,
// Straßennamen). ERGÄNZT sind Aussehen, Farbe und Schrift der Schilder – echte Firmenschilder und
// Logos gibt es bewusst nicht – sowie die Wahl der Fassade (die dem Eintrag nächste freie Hauswand).
//
// Alle Schilder einer Kachel teilen sich ein Bild (Textatlas), das hier im Worker gezeichnet wird.
// Reine Datenverarbeitung ohne three.js – läuft im Worker, notfalls im Hauptthread.

import { makeCanvas } from '../tile-io.js';
import { hash2 } from '../../core/math.js';
import { ROAD_WIDTH, inTunnel, onBridge, drivesLeft } from './common.js';
import { regionOf, KIND } from './styles.js';
import { addBox } from './structures.js';
import { collectShops, pickName } from './shops.js';

// Schildfarben für Läden: [Grund, Schrift] – gedeckt, wie gemalte Tafeln
const SHOP_PLATES = [['#1d1f22', '#f1eee6'], ['#f1eee6', '#1d1f22'], ['#23382c', '#efe9d6'], ['#5a1f1b', '#f3ead8'], ['#1f2f4a', '#f0f0ec'],
  ['#e8dfc8', '#3a2a1c'], ['#3a2a1c', '#e8dfc8'], ['#f4f2ec', '#8a1f1a'], ['#2b2b2e', '#d9b254'], ['#e9e6de', '#1f3d6b']];
// Straßenschilder nach Weltgegend: [Grund, Schrift, Rand]
const STREET_PLATES = { ce: ['#1f4fa0', '#ffffff', '#ffffff'], fr: ['#1c3f8f', '#ffffff', '#2f7d4f'], uk: ['#f4f4f0', '#111111', '#111111'], na: ['#1f6b3a', '#ffffff', '#ffffff'], oce: ['#f4f4f0', '#111111', '#111111'] };
const STREET_DEFAULT = ['#f4f4f0', '#16306b', '#16306b'];

/**
 * @param {object} col  Kollisionsdaten der Gebäude dieser Kachel (aus buildStructures)
 * @param {MeshBuilder[]|null} det  Detailnetze je Kachelviertel (für die Masten der Straßenschilder)
 * @returns {null | { pos, nrm, uv, glow, idx, image, count }}
 */
export function buildSigns(layers, job, hAt, T, col, det) {
  const high = job.signAtlas === 'high';
  const W = 1024, H = high ? 1024 : 512, CW = 204, CH = 36, cols = Math.floor(W / CW), rows = Math.floor(H / CH), maxPlates = cols * rows;
  const lang = job.lang || 'de';
  const plates = []; // { text, colors, quads: [[p0, p1, p2, p3, n]], glow }
  const yAt = (x, z) => hAt(Math.min(1, Math.max(0, x / T)), Math.min(1, Math.max(0, z / T)));
  const region = regionOf(job.lat ?? 47, job.lon ?? 8);

  // ── Straßenschilder: an den Enden benannter Straßenabschnitte (dort liegen die Kreuzungen)
  const tn = layers.transportation_name;
  const maxStreet = Math.min(24, Math.floor(maxPlates * 0.3));
  if (tn) {
    const k = T / tn.extent, placed = [], colors = STREET_PLATES[region] || STREET_DEFAULT, side = drivesLeft(job.lat ?? 47, job.lon ?? 8) ? -1 : 1;
    const cands = [];
    for (const f of tn.features) {
      if (f.type !== 2 || inTunnel(f.props) || onBridge(f.props)) continue;
      const name = pickName(f.props, lang), cls = f.props.class;
      if (!name || !(cls in ROAD_WIDTH || cls === 'path') || cls === 'motorway' || cls === 'service') continue;
      for (const line of f.geom) {
        const m = line.length / 2;
        if (m < 2) continue;
        let len = 0; for (let i = 1; i < m; i++) len += Math.hypot(line[i * 2] - line[i * 2 - 2], line[i * 2 + 1] - line[i * 2 - 1]) * k;
        if (len < 25) continue;
        for (const [a, b] of [[0, 1], [m - 1, m - 2]]) {
          const x = line[a * 2] * k, z = line[a * 2 + 1] * k;
          let dx = line[b * 2] * k - x, dz = line[b * 2 + 1] * k - z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          cands.push({ x, z, dx, dz, name, half: (ROAD_WIDTH[cls] || 4) / 2, score: hash2(Math.round(x * 5), Math.round(z * 5)) + (cls === 'path' ? 0.5 : 0) });
        }
      }
    }
    cands.sort((a, b) => a.score - b.score);
    for (const c of cands) {
      if (plates.length >= maxStreet) break;
      // 6 m in die Straße hinein, am rechten Rand; nicht im Haus, nicht doppelt
      const px = c.x + c.dx * 6 + c.dz * side * -(c.half + 0.7), pz = c.z + c.dz * 6 - c.dx * side * -(c.half + 0.7);
      if (px < 1 || pz < 1 || px > T - 1 || pz > T - 1 || insideAny(col, px, pz)) continue;
      if (placed.some((q) => q.name === c.name && Math.hypot(q.x - px, q.z - pz) < 90) || placed.some((q) => Math.hypot(q.x - px, q.z - pz) < 3)) continue;
      placed.push({ x: px, z: pz, name: c.name });
      const y = yAt(px, pz) + 2.55, w = 1.02, h = 0.2, quads = [];
      // Tafel parallel zu ihrer Straße, seitlich am Mast (er steht am Tafelende); Vorder- und Rückseite
      const mx = px + c.dx * (w / 2 + 0.03), mz = pz + c.dz * (w / 2 + 0.03);
      for (const s of [1, -1]) {
        const nx = -c.dz * s, nz = c.dx * s, rx = nz, rz = -nx;
        const cx = mx + nx * 0.012, cz = mz + nz * 0.012;
        quads.push([[cx - rx * w / 2, y, cz - rz * w / 2], [cx + rx * w / 2, y, cz + rz * w / 2], [cx + rx * w / 2, y + h, cz + rz * w / 2], [cx - rx * w / 2, y + h, cz - rz * w / 2], [nx, 0, nz]]);
      }
      plates.push({ text: c.name, colors, quads, glow: 0, street: true });
      if (det) {
        const d = det[(pz > T / 2 ? 2 : 0) + (px > T / 2 ? 1 : 0)], g = yAt(px, pz);
        d.mat(0);
        addBox(d, px, pz, c.dx, c.dz, 0.03, 0.03, g - 0.2, g + 2.8, [0.45, 0.46, 0.48], 0, g, KIND.pole);
      }
    }
  }

  // ── Ladenschilder: an der nächsten freien Hauswand, über dem Erdgeschoss
  const shops = collectShops(layers, T, lang).filter((s) => s.name && s.name.length <= 40).sort((a, b) => a.rank - b.rank);
  const used = [];
  for (const s of shops) {
    if (plates.length >= maxPlates) break;
    const spot = facadeNear(col, s.x, s.z);
    if (!spot || spot.len < 1.7) continue;
    const g = yAt(spot.x, spot.z);
    if (spot.top - g < 3.4) continue;
    // Häuser mit Ladenzeile haben über den Schaufenstern ein Schriftband: dort sitzt das Schild mittig
    const b0 = col.band ? col.band[spot.b * 2] : NaN, bh = col.band ? col.band[spot.b * 2 + 1] : 0;
    const onBand = b0 === b0 && b0 > g + 1.9 && b0 < g + 4.2;
    const w = Math.min(2.5, spot.len - 0.3, 0.6 + s.name.length * 0.17), h = Math.min(onBand ? bh * 0.84 : 0.44, w / 4.2);
    // entlang der Wand so legen, dass das Schild nicht über die Hausecke ragt
    const along = Math.min(spot.len - w / 2 - 0.15, Math.max(w / 2 + 0.15, spot.t * spot.len));
    const cx = spot.ax + spot.tx * along + spot.nx * 0.09, cz = spot.az + spot.tz * along + spot.nz * 0.09;
    if (used.some((q) => Math.hypot(q[0] - cx, q[1] - cz) < 2.7)) continue;
    used.push([cx, cz]);
    const y = onBand ? b0 + (bh - h) / 2 : g + 2.62, rx = spot.nz, rz = -spot.nx;
    const hsh = hash2(Math.round(cx * 9), Math.round(cz * 9));
    plates.push({
      text: s.name, colors: SHOP_PLATES[Math.floor(hsh * SHOP_PLATES.length)], glow: hsh < 0.55 ? 1 : 0.5,
      quads: [[[cx - rx * w / 2, y, cz - rz * w / 2], [cx + rx * w / 2, y, cz + rz * w / 2], [cx + rx * w / 2, y + h, cz + rz * w / 2], [cx - rx * w / 2, y + h, cz - rz * w / 2], [spot.nx, 0, spot.nz]]],
      aspect: w / h,
    });
  }
  if (!plates.length) return null;

  // ── Textatlas zeichnen
  const canvas = makeCanvas(W, H), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const pos = [], nrm = [], uv = [], glow = [], idx = [];
  plates.forEach((p, i) => {
    const cx0 = (i % cols) * CW, cy0 = Math.floor(i / cols) * CH, pad = 2;
    // Zelle im Seitenverhältnis des Schilds nutzen (Straßenschild 5:1, Ladenschild nach Länge)
    const asp = p.street ? 5.1 : p.aspect, cw = Math.min(CW - pad * 2, (CH - pad * 2) * asp), ch = Math.min(CH - pad * 2, cw / asp);
    const x0 = cx0 + pad, y0 = cy0 + pad;
    ctx.fillStyle = p.colors[0]; ctx.fillRect(x0 - 1, y0 - 1, cw + 2, ch + 2);
    if (p.street) { ctx.strokeStyle = p.colors[2]; ctx.lineWidth = 1.5; ctx.strokeRect(x0 + 1.5, y0 + 1.5, cw - 3, ch - 3); }
    let size = Math.floor(ch * 0.62), text = p.text;
    const font = (px) => `${p.street ? 600 : 700} ${px}px "Helvetica Neue", Helvetica, Arial, "Noto Sans", sans-serif`;
    ctx.font = font(size);
    while (size > 9 && ctx.measureText(text).width > cw - 10) { size--; ctx.font = font(size); }
    if (ctx.measureText(text).width > cw - 6) { while (text.length > 4 && ctx.measureText(text + '…').width > cw - 6) text = text.slice(0, -1); text += '…'; }
    ctx.fillStyle = p.colors[1];
    ctx.fillText(text, x0 + cw / 2, y0 + ch / 2 + 1);
    const u0 = x0 / W, u1 = (x0 + cw) / W, v0 = y0 / H, v1 = (y0 + ch) / H;
    for (const q of p.quads) {
      const b = pos.length / 3;
      for (let c = 0; c < 4; c++) { pos.push(q[c][0], q[c][1], q[c][2]); nrm.push(q[4][0], q[4][1], q[4][2]); glow.push(p.glow); }
      uv.push(u0, v1, u1, v1, u1, v0, u0, v0);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  });
  const image = typeof canvas.transferToImageBitmap === 'function' ? canvas.transferToImageBitmap() : canvas;
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), uv: new Float32Array(uv), glow: new Float32Array(glow), idx: new Uint16Array(idx), image, count: plates.length };
}

function ringContains(v, start, n, x, z) {
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = v[(start + i) * 2], zi = v[(start + i) * 2 + 1], xj = v[(start + j) * 2], zj = v[(start + j) * 2 + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function insideAny(col, x, z, skip = -1) {
  const count = col.bld.length / 2;
  for (let b = 0; b < count; b++) {
    if (b === skip || x < col.bbox[b * 4] || z < col.bbox[b * 4 + 1] || x > col.bbox[b * 4 + 2] || z > col.bbox[b * 4 + 3]) continue;
    const r = col.bld[b * 2];
    if (ringContains(col.verts, col.rings[r * 2], col.rings[r * 2 + 1], x, z)) return true;
  }
  return false;
}

/**
 * Die dem Punkt nächste freie Außenwand (höchstens 9 m entfernt): Anfang (ax, az), Richtung t, Länge,
 * Lage t (0…1) des Fußpunkts, Außennormale n und Oberkante des Hauses. Wände an einem Nachbarhaus scheiden aus.
 */
export function facadeNear(col, x, z) {
  const count = col.bld.length / 2, v = col.verts, R = 9;
  const hits = [];
  for (let b = 0; b < count; b++) {
    if (x < col.bbox[b * 4] - R || z < col.bbox[b * 4 + 1] - R || x > col.bbox[b * 4 + 2] + R || z > col.bbox[b * 4 + 3] + R) continue;
    if (col.y[b * 2] > -1e4) continue; // aufgeständerte Bauteile tragen keine Schilder
    const r = col.bld[b * 2], start = col.rings[r * 2], n = col.rings[r * 2 + 1];
    let area = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) area += v[(start + j) * 2] * v[(start + i) * 2 + 1] - v[(start + i) * 2] * v[(start + j) * 2 + 1];
    const sgn = area > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = v[(start + i) * 2], az = v[(start + i) * 2 + 1], ex = v[(start + j) * 2] - ax, ez = v[(start + j) * 2 + 1] - az, l2 = ex * ex + ez * ez;
      if (l2 < 2.9) continue;
      let t = ((x - ax) * ex + (z - az) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - ax - ex * t, z - az - ez * t);
      if (d > R) continue;
      const len = Math.sqrt(l2);
      hits.push({ d, b, ax, az, tx: ex / len, tz: ez / len, len, t, nx: (ez / len) * sgn, nz: (-ex / len) * sgn, top: col.y[b * 2 + 1] });
    }
  }
  hits.sort((p, q) => p.d - q.d);
  for (let i = 0; i < Math.min(5, hits.length); i++) {
    const h = hits[i], px = h.ax + h.tx * h.len * h.t, pz = h.az + h.tz * h.len * h.t;
    if (insideAny(col, px + h.nx * 0.7, pz + h.nz * 0.7)) continue; // Brandwand oder Innenhofseite eines Nachbarn
    h.x = px; h.z = pz;
    return h;
  }
  return null;
}
