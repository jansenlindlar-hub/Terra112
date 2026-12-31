// Bäume: wo sie stehen, wie groß sie sind und welcher Art.
// Reine Datenverarbeitung ohne three.js – läuft im Worker, notfalls im Hauptthread.
//
// Kartiert sind Wald, Parks, Gärten und Wohngebiete (als Flächen) – nicht der einzelne Baum.
// Die Standorte werden deshalb in diese Flächen gestreut: dicht im Wald, locker im Park,
// vereinzelt in Gärten. Die Art folgt der Region (Breite, Höhe) und der Landbedeckung.
// Das Ergebnis ist eine schlichte Liste; daraus entstehen im Hauptthread sowohl die echten
// 3D-Bäume nahe der Kamera als auch die Fernbilder (render/trees.js).

import { makeCanvas } from '../tile-io.js';
import { hash2 } from '../../core/math.js';
import { ROAD_WIDTH, isTunnel } from './common.js';
import { tracePolygons, traceLines } from './ground.js';

/** Werte je Baum: x, y, z (kachel-lokal, y = Fuß), Höhe, Kronenradius, Drehung, Art, Zufallswert. */
export const TREE_STRIDE = 8;
/** Arten – Reihenfolge wie die Spalten des Baumbildes in render/trees.js. */
export const SPECIES = { oak: 0, linden: 1, birch: 2, spruce: 3, pine: 4, shrub: 5 };

const PARKLIKE = new Set(['park', 'garden', 'village_green', 'recreation_ground', 'golf_course']);

/**
 * @returns {Float32Array|null} Baumliste (TREE_STRIDE Werte je Baum)
 */
export function plantTrees(layers, job, hAt, T, waterMask, waterSize) {
  const size = 384;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
  const lu = layers.landuse, lc = layers.landcover, tr = layers.transportation, bl = layers.building;
  // Rot: Dichte (255 Wald, 150 Gebüsch, 90 Park, 40 Garten, 16 Wiese) · Grün: Obstgarten · Blau: gesperrt
  const fill = (layer, test, color) => { if (layer && tracePolygons(ctx, layer.features, size / layer.extent, test)) { ctx.fillStyle = color; ctx.fill(); } };
  fill(lu, (p) => p.class === 'residential' || p.class === 'cemetery' || p.class === 'school' || p.class === 'university' || p.class === 'hospital' || p.class === 'zoo', 'rgb(40,0,0)');
  fill(lc, (p) => p.class === 'grass' && (p.subclass === 'meadow' || p.subclass === 'grassland' || p.subclass === 'heath' || p.subclass === 'allotments'), 'rgb(16,0,0)');
  fill(lc, (p) => p.class === 'grass' && PARKLIKE.has(p.subclass), 'rgb(90,0,0)');
  fill(lc, (p) => p.class === 'grass' && (p.subclass === 'scrub' || p.subclass === 'shrubbery'), 'rgb(150,0,0)');
  fill(lc, (p) => p.class === 'farmland' && p.subclass === 'orchard', 'rgb(0,255,0)');
  fill(lc, (p) => p.class === 'wood', 'rgb(255,0,0)');
  fill(lu, (p) => p.class === 'pitch' || p.class === 'stadium' || p.class === 'playground' || p.class === 'railway', 'rgb(0,0,0)');
  // Sperrflächen: Gebäude (mit Abstand) und Straßen
  ctx.globalCompositeOperation = 'lighter';
  const mpp = T / size;
  if (bl && tracePolygons(ctx, bl.features, size / bl.extent)) { ctx.fillStyle = 'rgb(0,0,255)'; ctx.fill(); ctx.strokeStyle = 'rgb(0,0,255)'; ctx.lineWidth = 5 / mpp; ctx.stroke(); }
  if (tr) {
    const k = size / tr.extent;
    for (const cls of Object.keys(ROAD_WIDTH)) {
      if (traceLines(ctx, tr.features, k, (p) => p.class === cls && !isTunnel(p))) { ctx.strokeStyle = 'rgb(0,0,255)'; ctx.lineWidth = (ROAD_WIDTH[cls] + 3) / mpp + 0.6; ctx.stroke(); }
    }
    if (traceLines(ctx, tr.features, k, (p) => (p.class === 'rail' || p.class === 'path' || p.class === 'track') && !isTunnel(p))) { ctx.strokeStyle = 'rgb(0,0,255)'; ctx.lineWidth = 3.5 / mpp + 0.4; ctx.stroke(); }
    if (tracePolygons(ctx, tr.features, k)) { ctx.fillStyle = 'rgb(0,0,255)'; ctx.fill(); }
  }
  const px = ctx.getImageData(0, 0, size, size).data;

  // Region: Nadelwald im Norden und im Gebirge, Kiefern am Mittelmeer, in den Tropen nur Laub
  const lat = Math.abs(job.lat || 0);
  const boreal = Math.min(1, Math.max(0, (lat - 50) / 12));
  const medit = lat > 30 && lat < 44 ? 1 - Math.abs(lat - 37) / 7 : 0;
  const tropic = lat < 23.5;
  const treeLine = Math.max(0, 5000 * Math.max(0, Math.min(1, 1 - (lat - 20) / 58)) - 750);   // Schneegrenze minus 750 m

  const maxTrees = job.maxTrees ?? 3000;
  const spacing = 7.6;
  const cells = Math.max(8, Math.floor(T / spacing));
  const cand = [];
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const r1 = hash2(i + job.x * 131, j + job.y * 137), r2 = hash2(i - job.y * 59, j + job.x * 61);
      const u = (i + 0.12 + r1 * 0.76) / cells, v = (j + 0.12 + r2 * 0.76) / cells;
      const p = (Math.min(size - 1, Math.floor(v * size)) * size + Math.min(size - 1, Math.floor(u * size))) * 4;
      if (px[p + 2] > 110) continue;
      const d = px[p], orchard = px[p + 1] > 128;
      const r3 = hash2(i * 3 + 11, j * 5 + job.x);
      // Zonen: 3 Wald, 2 Gebüsch, 1 Park, 0 Garten/Wiese, 4 Obstgarten (in Reihen)
      let zone = -1;
      if (d > 200) zone = r3 < 0.9 ? 3 : -1;
      else if (orchard) zone = i % 2 === 0 && j % 2 === 0 ? 4 : -1;
      else if (d > 120) zone = r3 < 0.32 ? 2 : -1;
      else if (d > 60) zone = r3 < 0.17 ? 1 : -1;
      else if (d > 28) zone = r3 < 0.04 ? 0 : -1;
      else if (d > 8) zone = r3 < 0.005 ? 0 : -1;
      if (zone < 0) continue;
      if (waterMask && waterMask[Math.min(waterSize - 1, Math.floor(v * waterSize)) * waterSize + Math.min(waterSize - 1, Math.floor(u * waterSize))]) continue;
      cand.push(u, v, r3, zone);
    }
  }
  const total = cand.length / 4;
  if (!total) return null;
  // Zu viele für diese Stufe: ausdünnen und die Kronen im Wald etwas weiten, damit das Dach geschlossen bleibt
  const keep = total > maxTrees ? maxTrees / total : 1;
  const widen = Math.min(1.45, 1 / Math.sqrt(Math.max(keep, 0.2)));
  const out = new Float32Array(Math.min(total, Math.ceil(maxTrees * 1.08) + 16) * TREE_STRIDE);
  let n = 0;
  for (let t = 0; t < total && (n + 1) * TREE_STRIDE <= out.length; t++) {
    const u = cand[t * 4], v = cand[t * 4 + 1], zone = cand[t * 4 + 3];
    // eigene Zufallswerte für Größe und Art (der Wert aus der Auswahl oben wäre voreingenommen)
    const r4 = hash2(t * 17 + job.x, t * 29 + job.y), r5 = hash2(t * 7 + job.y, t * 13 - job.x), r = hash2(t * 31 + 5, job.x * 7 + job.y * 3 + t);
    if (keep < 1 && zone === 3 && r4 > keep) continue;
    const g = hAt(u, v);
    if (g > treeLine) continue;
    const high = Math.min(1, Math.max(0, (g - (treeLine - 900)) / 700));   // Richtung Baumgrenze: Nadelholz, kleiner
    let species, ht, rad;
    if (zone === 2) { species = SPECIES.shrub; ht = 1.6 + r4 * 2.4; rad = ht * (0.55 + r5 * 0.25); }
    else if (zone === 4) { species = SPECIES.oak; ht = 4 + r4 * 1.6; rad = ht * 0.46; }
    else {
      const conifer = r5 < (tropic ? 0 : 0.2 + 0.6 * boreal + 0.55 * high - 0.1 * medit) * (zone === 3 ? 1 : 0.45);
      if (conifer) species = medit > 0.3 && r4 < medit * 0.8 ? SPECIES.pine : r4 < 0.24 ? SPECIES.pine : SPECIES.spruce;
      else if (zone === 0 && r4 < 0.3) species = SPECIES.shrub;
      else species = r < 0.14 + 0.3 * boreal ? SPECIES.birch : r < 0.56 ? SPECIES.oak : SPECIES.linden;
      const base = zone === 3 ? 17 : zone === 1 ? 12 : 7, span = zone === 3 ? 11 : zone === 1 ? 10 : 6;
      ht = (base + r4 * span) * (1 - 0.45 * high) * (tropic && zone === 3 ? 1.3 : 1);
      if (species === SPECIES.shrub) { ht = 1.4 + r4 * 2.2; rad = ht * 0.6; }
      else if (species === SPECIES.spruce) rad = ht * (0.2 + r4 * 0.06);
      else if (species === SPECIES.pine) rad = ht * (0.27 + r4 * 0.08);
      else if (species === SPECIES.birch) rad = ht * (0.25 + r4 * 0.07);
      else rad = ht * (species === SPECIES.oak ? 0.44 : 0.34) * (0.9 + r5 * 0.22) * (zone === 3 ? 0.85 : 1);
      if (zone === 3) rad *= widen;
    }
    const o = n * TREE_STRIDE;
    out[o] = u * T; out[o + 1] = g - 0.15; out[o + 2] = v * T;
    out[o + 3] = ht; out[o + 4] = rad; out[o + 5] = r5 * 6.2832; out[o + 6] = species; out[o + 7] = r4;
    n++;
  }
  return n ? out.subarray(0, n * TREE_STRIDE).slice() : null;
}
