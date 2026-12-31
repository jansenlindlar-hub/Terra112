// Aus Rohdaten wird Welt: Diese Datei verwandelt eine Vektor-Kachel und eine
// Höhenkachel in fertige Geometrie, Bodentexturen, Kollisionsdaten und Namen.
// Reine Datenverarbeitung ohne three.js – läuft im Worker, notfalls im Hauptthread.
//
// Kachel-lokales System: X = Osten, Z = Süden (0..T Meter ab Nordwest-Ecke),
// Y = Höhe über Meer.
//
// Die Bausteine liegen unter data/build/: ground.js (Boden), structures.js (Gebäude),
// trees.js (Bäume), streets.js (Straßenraum), labels.js (Namen).

import { decodeMVT } from './mvt.js';
import { makeCanvas } from './tile-io.js';
import { gridHeight } from './grid.js';
import { paintNearColor, paintNearMask, paintFarColor, paintClass, paintImagery, paintRelief, markHard, finishCanvas, flattenOcean } from './build/ground.js';
import { buildStructures } from './build/structures.js';
import { forceStyle } from './build/styles.js';
import { plantTrees, TREE_STRIDE } from './build/trees.js';
import { buildStreets } from './build/streets.js';
import { buildSigns } from './build/signs.js';
import { buildProps } from './build/props.js';
import { collectLabels } from './build/labels.js';
import { buildLightmap } from './build/lightmap.js';
import { collectShops } from './build/shops.js';

const NEAR_LAYERS = new Set(['water', 'waterway', 'landcover', 'landuse', 'transportation', 'aeroway', 'building', 'transportation_name', 'place', 'poi', 'mountain_peak', 'water_name']);
const LITE_LAYERS = new Set(['building']);
const FAR_LAYERS = new Set(['water', 'waterway', 'landcover', 'landuse', 'transportation', 'aeroway', 'place', 'mountain_peak', 'water_name']);

// ─────────────────────────────────────────────────────────────── Höhen ──

function makeHeightSampler(grid, z, x, y, ez) {
  if (!grid) return () => 0;
  const s = 2 ** (z - ez);
  const ox = (((x % s) + s) % s) / s, oy = (y % s) / s;
  const { w, data } = grid;
  const max = w - 1;
  return (u, v) => {
    let px = (ox + u / s) * w - 0.5, py = (oy + v / s) * w - 0.5;
    px = px < 0 ? 0 : px > max ? max : px;
    py = py < 0 ? 0 : py > max ? max : py;
    const x0 = Math.floor(px), y0 = Math.floor(py);
    const x1 = x0 < max ? x0 + 1 : x0, y1 = y0 < max ? y0 + 1 : y0;
    const fx = px - x0, fy = py - y0;
    const a = data[y0 * w + x0], b = data[y0 * w + x1], c = data[y1 * w + x0], d = data[y1 * w + x1];
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
}

function buildTerrainMesh(heights, N, T, skirt) {
  const row = N + 1, count = row * row, edge = 4 * row;
  const pos = new Float32Array((count + edge) * 3);
  const nrm = new Int8Array((count + edge) * 3);
  const uv = new Float32Array((count + edge) * 2);
  const d = T / N;
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const k = j * row + i;
      const hl = heights[j * row + (i > 0 ? i - 1 : i)], hr = heights[j * row + (i < N ? i + 1 : i)];
      const hu = heights[(j > 0 ? j - 1 : j) * row + i], hd = heights[(j < N ? j + 1 : j) * row + i];
      const sx = (i > 0 && i < N ? 2 : 1) * d, sz = (j > 0 && j < N ? 2 : 1) * d;
      let nx = (hl - hr) / sx, nz = (hu - hd) / sz;
      const inv = 127 / Math.sqrt(nx * nx + 1 + nz * nz);
      pos[k * 3] = i * d; pos[k * 3 + 1] = heights[k]; pos[k * 3 + 2] = j * d;
      nrm[k * 3] = nx * inv; nrm[k * 3 + 1] = inv; nrm[k * 3 + 2] = nz * inv;
      uv[k * 2] = i / N; uv[k * 2 + 1] = j / N;
    }
  }
  const idx = new Uint16Array(N * N * 6 + 4 * N * 12);
  let t = 0;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * row + i, b = a + 1, c = a + row, e = c + 1;
      idx[t++] = a; idx[t++] = c; idx[t++] = b;
      idx[t++] = b; idx[t++] = c; idx[t++] = e;
    }
  }
  // Schürzen: senkrechte Ränder nach unten verdecken Fugen zwischen Kacheln.
  let s = count;
  const addSkirt = (index) => {
    pos[s * 3] = pos[index * 3]; pos[s * 3 + 1] = pos[index * 3 + 1] - skirt; pos[s * 3 + 2] = pos[index * 3 + 2];
    nrm[s * 3] = nrm[index * 3]; nrm[s * 3 + 1] = nrm[index * 3 + 1]; nrm[s * 3 + 2] = nrm[index * 3 + 2];
    uv[s * 2] = uv[index * 2]; uv[s * 2 + 1] = uv[index * 2 + 1];
    return s++;
  };
  const sides = [
    (i) => i,                      // Norden
    (i) => N * row + i,            // Süden
    (i) => i * row,                // Westen
    (i) => i * row + N,            // Osten
  ];
  for (const side of sides) {
    let prevTop = side(0), prevLow = addSkirt(prevTop);
    for (let i = 1; i <= N; i++) {
      const top = side(i), low = addSkirt(top);
      // beide Umlaufrichtungen – unabhängig davon, von welcher Seite man schaut
      idx[t++] = prevTop; idx[t++] = prevLow; idx[t++] = top;
      idx[t++] = top; idx[t++] = prevLow; idx[t++] = low;
      idx[t++] = prevTop; idx[t++] = top; idx[t++] = prevLow;
      idx[t++] = top; idx[t++] = low; idx[t++] = prevLow;
      prevTop = top; prevLow = low;
    }
  }
  return { pos, nrm, uv, idx };
}

// ──────────────────────────────────────────────────────────── Aufbau ──

/**
 * Detailkachel: Gelände, Bodentexturen, Gebäude, Bäume, Kollision, Namen.
 * job: { z, x, y, ez, T, lat, lang, season, lite, gridN, maskSize, colorSize, trees, maxTrees }
 */
export async function buildNearTile(job, io) {
  const { z, x, y, T } = job;
  forceStyle(job.style || null);   // Prüfhilfe: erzwungener Baustil reist mit dem Auftrag in den Worker
  const lite = !!job.lite;
  // Stadt: job.only === 'detail' liefert nur die Detailnetze und Schilder einer schon gebauten Kachel nach
  // (die Welt holt sie erst, wenn man in die Nähe kommt – siehe world/tile-manager.js)
  const only = job.only === 'detail';
  // Luftbild (optional) gleich mit anfordern; es darf fehlen
  const aerial = job.imagery && !lite && !only ? paintImagery(io, z, x, y, Math.min(z, job.imagery.zNear), 256).catch(() => null) : null;
  const [vec, elev] = await Promise.all([io.vector(z, x, y), io.elevation(job.ez, x >> (z - job.ez), y >> (z - job.ez))]);
  const layers = vec.buffer ? decodeMVT(vec.buffer, lite ? LITE_LAYERS : NEAR_LAYERS) : {};
  const sample = makeHeightSampler(elev.grid, z, x, y, job.ez);

  const N = lite ? 16 : job.gridN || 64;
  const row = N + 1;
  const heights = new Float32Array(row * row);
  let minH = Infinity, maxH = -Infinity;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) heights[j * row + i] = sample(i / N, j / N);
  const sea = {}, ocean = lite ? null : flattenOcean(layers, heights, N, sea);
  for (let i = 0; i < heights.length; i++) { const h = heights[i]; if (h < minH) minH = h; if (h > maxH) maxH = h; }
  const hAt = (u, v) => gridHeight(heights, N, u, v);

  const result = {
    kind: 'near', lite, z, x, y, T, ocean, bed: ocean ? sea.bed : null,
    partial: vec.failed || elev.failed,
    sources: only ? {} : { vector: vec.source, terrain: elev.source },
    minH, maxH,
  };
  if (only) result.only = 'detail';
  const transfer = [];

  let waterMask = null;
  const waterSize = 256;
  if (!lite) {
    const colorCanvas = only ? null : paintNearColor(layers, job.colorSize || 512);
    const maskCanvas = paintNearMask(layers, job.maskSize || 1024, T);
    // Grobe Wasserkarte fürs Gameplay (über Wasser wird geschwebt statt gelaufen).
    const small = makeCanvas(waterSize, waterSize);
    const sctx = small.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(maskCanvas, 0, 0, waterSize, waterSize);
    const spx = sctx.getImageData(0, 0, waterSize, waterSize).data;
    waterMask = new Uint8Array(waterSize * waterSize);
    for (let i = 0; i < waterMask.length; i++) waterMask[i] = spx[i * 4 + 1] > 140 && spx[i * 4] < 90 && spx[i * 4 + 2] < 90 ? 1 : 0;

    if (!only) {
      // Klassen der Landbedeckung für die Foto-Materialien des Bodens (nicht auf der einfachen Stufe)
      if (job.classSize) {
        result.classData = paintClass(layers, job.classSize, T, false);
        result.classSize = job.classSize;
        if (job.grass) markHard(result.classData, job.classSize, maskCanvas);
        transfer.push(result.classData.buffer);
      }
      result.heights = heights; result.N = N;
      result.water = waterMask; result.waterSize = waterSize;
      result.terrain = buildTerrainMesh(heights, N, T, Math.max(30, (maxH - minH) * 0.25));
      result.colorImage = finishCanvas(colorCanvas);
      result.maskImage = finishCanvas(maskCanvas);
      transfer.push(heights.buffer, waterMask.buffer, result.terrain.pos.buffer, result.terrain.nrm.buffer, result.terrain.uv.buffer, result.terrain.idx.buffer);
      if (typeof ImageBitmap !== 'undefined' && result.colorImage instanceof ImageBitmap) transfer.push(result.colorImage, result.maskImage);
      const img = aerial && (await aerial);
      if (img) {
        result.imageryImage = finishCanvas(img.canvas);
        result.sources.imagery = img.source;
        if (typeof ImageBitmap !== 'undefined' && result.imageryImage instanceof ImageBitmap) transfer.push(result.imageryImage);
      }
    }
  }

  // Stadt: Hauptnetz, Kollision und (nah gezeichnete) Detailnetze je Kachelviertel
  const { mb, col, det } = buildStructures(layers, job, hAt, T, lite);
  result.buildings = col.bld.length / 2;
  // Bäume als Liste (Ort, Größe, Art); Geometrie und Fernbilder entstehen im Hauptthread (render/trees.js)
  const treeData = !lite && !only && job.trees !== false ? plantTrees(layers, job, hAt, T, waterMask, waterSize) : null;
  result.trees = treeData ? treeData.length / TREE_STRIDE : 0;
  if (treeData) { result.treeData = treeData; transfer.push(treeData.buffer); }
  let lanes = null, lampList = null;
  if (!lite && job.streets !== false) {
    const st = buildStreets(layers, job, heights, N, T, mb, waterMask, waterSize, result.buildings > 90, det);
    lanes = st?.roads || null; lampList = st?.lamps || null;
    if (st && !only) { result.streets = { marks: st.marks, pools: st.pools, roads: st.roads, decks: st.decks, lampCount: st.lampCount }; transfer.push(...st.transfer); }
  }
  // Lichtkarte: Licht aller Laternen und Läden, offener Himmel zwischen den Häusern (Fassung 10)
  if (!lite && !only && job.lightmap) {
    result.lightSize = job.lightmap;
    result.lightData = buildLightmap({ size: job.lightmap, T, col, lamps: lampList || [], shops: result.buildings > 60 ? collectShops(layers, T) : [], groundAt: (px, pz) => hAt(Math.min(1, Math.max(0, px / T)), Math.min(1, Math.max(0, pz / T))) });
    result.lampData = new Float32Array(lampList || []);
    transfer.push(result.lightData.buffer, result.lampData.buffer);
  }
  const mesh = only ? null : mb.finish();
  if (mesh) {
    result.struct = mesh;
    transfer.push(mesh.pos.buffer, mesh.nrm.buffer, mesh.col.buffer, mesh.wall.buffer, mesh.idx.buffer);
  }
  // Die Detailnetze entstehen immer mit (sonst sähe das Hauptnetz anders aus), verschickt werden sie aber nur,
  // wenn die Welt sie haben will: sie kosten viel Speicher und sind nur aus der Nähe zu sehen.
  if (det && (job.shipDetail || only)) {
    result.detailShipped = true;
    // Ausstattung des Nahbereichs: nur Standorte, die Instanzen entstehen im Hauptthread (world/props.js)
    const pr = job.props ? buildProps(layers, job, hAt, T, col, lanes, waterMask, waterSize) : null;
    if (pr) { result.props = pr; transfer.push(pr.inst.buffer, pr.posters.buffer, pr.solids.buffer, pr.spots.buffer); }
    // Stadt: Schilder mit echten Namen (Läden, Straßen) – ein Textbild je Kachel
    const sg = buildSigns(layers, job, hAt, T, col, det);
    if (sg) {
      result.signs = sg;
      transfer.push(sg.pos.buffer, sg.nrm.buffer, sg.uv.buffer, sg.glow.buffer, sg.idx.buffer);
      if (typeof ImageBitmap !== 'undefined' && sg.image instanceof ImageBitmap) transfer.push(sg.image);
    }
    result.detail = [];
    for (let q = 0; q < det.length; q++) {
      const m = det[q].finish();
      if (!m) continue;
      m.q = q; // Kachelviertel: 0 NW · 1 NO · 2 SW · 3 SO
      result.detail.push(m);
      transfer.push(m.pos.buffer, m.nrm.buffer, m.col.buffer, m.wall.buffer, m.idx.buffer);
    }
  }
  if (!lite && !only) {
    result.collide = {
      verts: new Float32Array(col.verts), rings: new Uint32Array(col.rings), bld: new Uint32Array(col.bld),
      y: new Float32Array(col.y), bbox: new Float32Array(col.bbox),
    };
    transfer.push(result.collide.verts.buffer, result.collide.rings.buffer, result.collide.bld.buffer, result.collide.y.buffer, result.collide.bbox.buffer);
    result.labels = collectLabels(layers, T, job.lang || 'de', false);
    for (const s of result.labels.streets) transfer.push(s.pts.buffer);
  }
  return { result, transfer };
}

/**
 * Fernsicht-Kachel: Relief + gemalte Landbedeckung, dazu Orts- und Gipfelnamen.
 * job: { z, x, y, T, lang, gridN, colorSize }
 */
export async function buildFarTile(job, io) {
  const { z, x, y, T } = job;
  const aerial = job.imagery ? paintImagery(io, z, x, y, job.imagery.zFar, job.imagery.sizeFar).catch(() => null) : null;
  const [vec, elev] = await Promise.all([io.vector(z, x, y), io.elevation(z, x, y)]);
  const layers = vec.buffer ? decodeMVT(vec.buffer, FAR_LAYERS) : {};
  const sample = makeHeightSampler(elev.grid, z, x, y, z);
  const N = job.gridN || 96, row = N + 1;
  const heights = new Float32Array(row * row);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) heights[j * row + i] = sample(i / N, j / N);
  flattenOcean(layers, heights, N);
  let minH = Infinity, maxH = -Infinity;
  for (let i = 0; i < heights.length; i++) { const h = heights[i]; if (h < minH) minH = h; if (h > maxH) maxH = h; }

  const terrain = buildTerrainMesh(heights, N, T, Math.max(200, (maxH - minH) * 0.2));
  const colorImage = finishCanvas(paintFarColor(layers, job.colorSize || 512));
  const result = {
    kind: 'far', z, x, y, T, heights, N, minH, maxH, terrain, colorImage,
    labels: collectLabels(layers, T, job.lang || 'de', true),
    partial: vec.failed || elev.failed,
    sources: { vector: vec.source, terrain: elev.source },
  };
  const transfer = [heights.buffer, terrain.pos.buffer, terrain.nrm.buffer, terrain.uv.buffer, terrain.idx.buffer];
  if (typeof ImageBitmap !== 'undefined' && colorImage instanceof ImageBitmap) transfer.push(colorImage);
  // Für die Foto-Darstellung der Fernsicht: Klassen der Landbedeckung, Schummerung, optional das Luftbild
  if (job.classSize) {
    result.classData = paintClass(layers, job.classSize, T, true);
    result.classSize = job.classSize;
    result.reliefSize = 512;
    result.reliefData = paintRelief(sample, result.reliefSize, T, layers);
    transfer.push(result.classData.buffer, result.reliefData.buffer);
    const img = aerial && (await aerial);
    if (img) {
      result.imageryImage = finishCanvas(img.canvas);
      result.sources.imagery = img.source;
      if (typeof ImageBitmap !== 'undefined' && result.imageryImage instanceof ImageBitmap) transfer.push(result.imageryImage);
    }
  }
  return { result, transfer };
}
