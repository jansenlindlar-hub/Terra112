// Straßenraum: Fahrbahnmarkierungen, Laternen mit Lichtkegeln, Fahrspuren für den Verkehr – dazu Brücken
// als Bauwerk (Platte, Geländer, Pfeiler), Tramgleise mit Fahrleitung, Ampeln und Zebrastreifen an großen
// Kreuzungen und Stadtmöbel an den Stellen, die in den Kartendaten stehen.
//
// Was ist echt, was ergänzt?  ECHT (aus OpenStreetMap): Straßen- und Gleisverlauf, Brücken (wo und wie
// lang), Haltestellen, Poller, Abfalleimer, Trinkbrunnen, Briefkästen, Fahrradständer.  ERGÄNZT: Höhe und
// Bauart der Brücken, Ampeln und Zebrastreifen (die Kartendaten dieses Schemas kennen sie nicht – sie
// stehen dort, wo große Straßen einander kreuzen), Laternen, Masten der Fahrleitung.
//
// Reine Datenverarbeitung ohne three.js – läuft im Worker, notfalls im Hauptthread.

import earcut from '../../../vendor/earcut.js';
import { hash2 } from '../../core/math.js';
import { LAMP_STRIDE, LAMP_HEIGHT } from './lightmap.js';
import { gridHeight } from '../grid.js';
import { ringArea } from '../mvt.js';
import { ROAD_WIDTH, inTunnel, onBridge, drivesLeft, bridgeClearance, bridgeRamp } from './common.js';
import { addBox, addQuad, addPrism } from './structures.js';
import { KIND, styleFor } from './styles.js';

export const MARKED = { motorway: 2, trunk: 2, primary: 1, secondary: 1, tertiary: 0 };
export const TRAFFIC = { motorway: 5, trunk: 4, primary: 3, secondary: 2, tertiary: 1, minor: 0 };
export const LIT = { primary: 1, secondary: 1, tertiary: 1, minor: 1 };
/** Klasse der Tramgleise in den Fahrspur-Daten (roads.idx[2]). */
export const LANE_TRAM = 6;
/** Fußwege und Fußgängerzonen: Spuren nur für Passanten (life/pedestrians.js), nie für Fahrzeuge. */
export const LANE_WALK = 7;
const WALKABLE = { pedestrian: 1, footway: 1, path: 1 };
const UP = [0, 1, 0], DOWN = [0, -1, 0];
const RAIL_GAUGE = 1.2; // m zwischen den Schienen (zwischen Meter- und Normalspur; die Daten kennen die Spurweite nicht)

/**
 * Alles, was eine Straße zur Straße macht.
 * @param {MeshBuilder} mb  Hauptnetz der Kachel  @param {MeshBuilder[]|null} det  Detailnetze je Kachelviertel
 * @returns { marks, pools, roads: { pts, idx, sig }, decks, lampCount, transfer }
 */
export function buildStreets(layers, job, heights, N, T, mb, waterMask, waterSize, urban, det) {
  const tr = layers.transportation;
  if (!tr) return null;
  const ext = tr.extent, k = T / ext, buffer = (64 * ext) / 4096;
  const yAt = (x, z) => gridHeight(heights, N, x / T, z / T);
  const mark = { pos: [], uv: [], col: [], idx: [], count: 0 };
  const pool = { pos: [], uv: [], idx: [], count: 0 };
  const roadPts = [], roadIdx = [], signals = [], decks = [];
  const lat = job.lat ?? 47, lon = job.lon ?? 8;
  const yellow = lon > -170 && lon < -30; // Amerika: gelbe Mittellinie
  const centre = yellow ? [235, 190, 60] : [232, 232, 226];
  const maxLamps = urban ? job.maxLamps ?? 300 : 0;
  const lamps = [], lampOut = [];   // lampOut: alle Laternen der Kachel (LAMP_STRIDE Zahlen je Stück, siehe lightmap.js)
  const left = drivesLeft(lat, lon), side0 = left ? -1 : 1;
  const style = styleFor(lat, lon), concreteLayer = style.layerOf('concrete') || style.layerOf('concrete-board');
  const fine = !!det; // Details (Ampeln, Möbel, Geländer) nur, wenn es Detailnetze gibt
  const dm = (x, z) => det[(z > T / 2 ? 2 : 0) + (x > T / 2 ? 1 : 0)];
  const inTile = (x, z) => x >= 0 && z >= 0 && x < T && z < T;
  const wet = (x, z) => !!waterMask && waterMask[Math.min(waterSize - 1, Math.max(0, Math.floor((z / T) * waterSize))) * waterSize + Math.min(waterSize - 1, Math.max(0, Math.floor((x / T) * waterSize)))] === 1;
  const clipped = (x, y) => x <= -buffer + 1.5 || y <= -buffer + 1.5 || x >= ext + buffer - 1.5 || y >= ext + buffer - 1.5;

  // Band entlang einer Punktfolge, seitlich versetzt; u = Meter entlang der Straße. yOf: Höhe (Brücken!)
  const ribbon = (pts, off, half, rgb, style2, yOf, lift = 0.045) => {
    let prev = -1, dist = 0;
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i], z = pts[i + 1];
      const inside = x >= 0 && z >= 0 && x <= T && z <= T;
      const a = Math.max(0, i - 2), b = Math.min(pts.length - 2, i + 2);
      let dx = pts[b] - pts[a], dz = pts[b + 1] - pts[a + 1];
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      if (i > 0) dist += Math.hypot(x - pts[i - 2], z - pts[i - 1]);
      if (!inside) { prev = -1; continue; }
      const cx = x - dz * off, cz = z + dx * off, y = (yOf ? yOf(i / 2, cx, cz) : yAt(cx, cz)) + lift;
      mark.pos.push(cx - dz * half, y, cz + dx * half, cx + dz * half, y, cz - dx * half);
      mark.uv.push(dist, 0, dist, 1);
      mark.col.push(rgb[0], rgb[1], rgb[2], style2, rgb[0], rgb[1], rgb[2], style2);
      const cur = mark.count; mark.count += 2;
      if (prev >= 0) mark.idx.push(prev, cur, prev + 1, prev + 1, cur, cur + 1);
      prev = cur;
    }
  };
  // einzelnes Rechteck in der Markierungsebene (Zebrastreifen, Haltelinie)
  const markQuad = (cx, cz, ux, uz, hl, hw, rgb, y) => {
    const vx = -uz, vz = ux, b = mark.count;
    for (const [a, c] of [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]]) { mark.pos.push(cx + ux * a + vx * c, y, cz + uz * a + vz * c); mark.uv.push(0, 0); mark.col.push(rgb[0], rgb[1], rgb[2], 255); }
    mark.count += 4;
    mark.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  };

  // in Meter umrechnen und auf höchstens "step" m Schrittweite verfeinern (schmiegt sich ans Gelände)
  const refine = (line, step) => {
    const pts = [];
    let total = 0;
    for (let i = 0; i < line.length - 2; i += 2) {
      const x0 = line[i] * k, z0 = line[i + 1] * k, x1 = line[i + 2] * k, z1 = line[i + 3] * k;
      const l = Math.hypot(x1 - x0, z1 - z0), steps = Math.max(1, Math.ceil(l / step));
      for (let s = 0; s < steps; s++) pts.push(x0 + ((x1 - x0) * s) / steps, z0 + ((z1 - z0) * s) / steps);
      total += l;
    }
    pts.push(line[line.length - 2] * k, line[line.length - 1] * k);
    return { pts, total };
  };

  // ── Vorlauf: Knoten des Straßennetzes (für Kreuzungen) und Brückenenden (für zusammengesetzte Brücken)
  const nodes = new Map();      // "x,y" → { x, z, arms: [{dx, dz, rank, width}], through }
  const bridgeEnds = new Map(); // "x,y" → Anzahl Brückenteile, die hier enden
  const nodeKey = (x, y) => x * 16384 + y + 8192;
  const roadSegs = [];          // [x0, z0, x1, z1, halbe Breite] aller Straßen – für "an welcher Straße liegt das?"
  for (const f of tr.features) {
    if (f.type !== 2) continue;
    const p = f.props, cls = p.class;
    if (onBridge(p)) for (const line of f.geom) {
      if (line.length < 4) continue;
      for (const e of [0, line.length - 2]) { const key = nodeKey(line[e], line[e + 1]); bridgeEnds.set(key, (bridgeEnds.get(key) || 0) + 1); }
    }
    if (!(cls in TRAFFIC) || inTunnel(p) || p.ramp) continue;
    const rank = TRAFFIC[cls], width = ROAD_WIDTH[cls];
    for (const line of f.geom) {
      const m = line.length / 2;
      for (let i = 0; i < m; i++) {
        if (i < m - 1) roadSegs.push(line[i * 2] * k, line[i * 2 + 1] * k, line[i * 2 + 2] * k, line[i * 2 + 3] * k, width / 2);
        if (rank < 1) continue; // Kreuzungen zählen erst ab Sammelstraße
        const x = line[i * 2], y = line[i * 2 + 1];
        if (x < 0 || y < 0 || x >= ext || y >= ext) continue;
        const key = nodeKey(x, y);
        let nd = nodes.get(key);
        if (!nd) nodes.set(key, (nd = { x: x * k, z: y * k, arms: [] }));
        for (const j of [i - 1, i + 1]) {
          if (j < 0 || j >= m) continue;
          let dx = (line[j * 2] - x) * k, dz = (line[j * 2 + 1] - y) * k; const l = Math.hypot(dx, dz);
          if (l < 0.5) continue;
          nd.arms.push({ dx: dx / l, dz: dz / l, rank, width, oneway: p.oneway === 1 ? (j > i ? 1 : -1) : 0 });
        }
      }
    }
  }
  const nearRoad = (x, z, maxD) => {
    let best = maxD, hit = null;
    for (let i = 0; i < roadSegs.length; i += 5) {
      const ax = roadSegs[i], az = roadSegs[i + 1], ex = roadSegs[i + 2] - ax, ez = roadSegs[i + 3] - az, l2 = ex * ex + ez * ez;
      if (l2 < 0.01) continue;
      let t = ((x - ax) * ex + (z - az) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - ax - ex * t, z - az - ez * t);
      if (d < best) { best = d; const l = Math.sqrt(l2); hit = { d, px: ax + ex * t, pz: az + ez * t, dx: ex / l, dz: ez / l, half: roadSegs[i + 4] }; }
    }
    return hit;
  };

  // ── Brücke: Höhenprofil einer Punktfolge. Echte Enden steigen aus dem Gelände an; wo die Linie an der
  //    Kachelgrenze abgeschnitten ist oder ein weiteres Brückenteil anschließt, bleibt sie oben – so
  //    passen die Teile benachbarter Kacheln zusammen.
  const bridgeProfile = (line, pts, cls, layerNo, bias) => {
    const m = pts.length / 2, clear = bridgeClearance(cls, layerNo);
    const sx = line[0], sy = line[1], ex = line[line.length - 2], ey = line[line.length - 1];
    const realStart = !clipped(sx, sy) && (bridgeEnds.get(nodeKey(sx, sy)) || 0) < 2;
    const realEnd = !clipped(ex, ey) && (bridgeEnds.get(nodeKey(ex, ey)) || 0) < 2;
    const s = new Float32Array(m);
    for (let i = 1; i < m; i++) s[i] = s[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    const L = s[m - 1], y = new Float32Array(m);
    for (let i = 0; i < m; i++) {
      const dEnd = Math.min(realStart ? s[i] : 1e9, realEnd ? L - s[i] : 1e9);
      y[i] = yAt(Math.min(T, Math.max(0, pts[i * 2])), Math.min(T, Math.max(0, pts[i * 2 + 1]))) + clear * bridgeRamp(dEnd, clear) + bias;
    }
    return { y, s, L, clear };
  };
  // Fahrbahnplatte mit Seitenflächen, Unterseite, Geländern und Pfeilern
  const buildDeck = (pts, prof, width, kindVariant, railings, piers) => {
    const m = pts.length / 2, half = width / 2, depth = Math.min(1.1, 0.5 + width * 0.04);
    let prev = null;
    for (let i = 0; i < m; i++) {
      const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1);
      let dx = pts[b * 2] - pts[a * 2], dz = pts[b * 2 + 1] - pts[a * 2 + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const x = pts[i * 2], z = pts[i * 2 + 1], y = prof.y[i];
      const cur = { l: [x + dz * half, y, z - dx * half], r: [x - dz * half, y, z + dx * half], x, z, y, dx, dz, s: prof.s[i] };
      if (prev && (inTile(x, z) || inTile(prev.x, prev.z))) {
        const lo = (p, d) => [p[0], p[1] - d, p[2]];
        mb.mat(0, kindVariant);
        addQuad(mb, prev.l, prev.r, cur.r, cur.l, UP, [0.5, 0.5, 0.5], 1, 0, y - 1, KIND.deck, [[0, prev.s], [1, prev.s], [1, cur.s], [0, cur.s]]);
        mb.mat(concreteLayer, 3);
        addQuad(mb, lo(prev.l, depth), lo(cur.l, depth), cur.l, prev.l, [dz, 0, -dx], [0.6, 0.6, 0.58], 0.95, 0, y - 1, KIND.deck);
        addQuad(mb, lo(prev.r, depth), lo(cur.r, depth), cur.r, prev.r, [-dz, 0, dx], [0.6, 0.6, 0.58], 0.95, 0, y - 1, KIND.deck);
        addQuad(mb, lo(prev.l, depth), lo(prev.r, depth), lo(cur.r, depth), lo(cur.l, depth), DOWN, [0.36, 0.36, 0.35], 0.6, 0, y - 1, KIND.deck);
        if (railings && fine && Math.min(cur.y - yAt(Math.min(T, Math.max(0, x)), Math.min(T, Math.max(0, z))), prev.y - yAt(Math.min(T, Math.max(0, prev.x)), Math.min(T, Math.max(0, prev.z)))) > 0.5) {
          const d = dm(Math.min(T - 1, Math.max(0, x)), Math.min(T - 1, Math.max(0, z))), up = (p) => [p[0], p[1] + 1.05, p[2]];
          d.mat(0);
          for (const [p0, p1, ox, oz] of [[prev.l, cur.l, dz, -dx], [prev.r, cur.r, -dz, dx]]) {
            const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
            addQuad(d, p0, p1, up(p1), up(p0), [ox, 0, oz], [0.4, 0.41, 0.42], 1, 0, y - 1, KIND.railing, uv);
            addQuad(d, p0, p1, up(p1), up(p0), [-ox, 0, -oz], [0.4, 0.41, 0.42], 0.85, 0, y - 1, KIND.railing, uv);
          }
        }
        // für Kollision und Verkehr: Abschnitt der Platte
        decks.push(prev.x, prev.z, prev.y, x, z, y, half);
      }
      prev = cur;
    }
    if (piers && prof.clear >= 2.2 && prof.L > 34) {
      const count = Math.max(1, Math.round(prof.L / 26) - 1);
      for (let q = 1; q <= count; q++) {
        const target = (prof.L * q) / (count + 1);
        let i = 0; while (i < m - 1 && prof.s[i] < target) i++;
        const x = pts[i * 2], z = pts[i * 2 + 1];
        if (!inTile(x, z)) continue;
        const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1);
        let dx = pts[b * 2] - pts[a * 2], dz = pts[b * 2 + 1] - pts[a * 2 + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const g = yAt(x, z);
        if (prof.y[i] - g < 1.6) continue;
        mb.mat(concreteLayer, 3);
        addBox(mb, x, z, dx, dz, 0.7, Math.max(1.2, half * 0.72), g - 2.5, prof.y[i] - depth + 0.02, [0.58, 0.58, 0.56], 0, g - 2.5, KIND.deck);
      }
    }
    mb.mat(0);
  };

  // Höhe der nächsten Brückenplatte unter (x, z) – für Gleise, die auf einer Straßenbrücke liegen
  const deckY = (x, z) => {
    let best = -Infinity;
    for (let i = 0; i < decks.length; i += 7) {
      const x0 = decks[i];
      if (x0 !== x0) { i += decks[i + 1] * 7; continue; } // Fläche überspringen
      const z0 = decks[i + 1], ex = decks[i + 3] - x0, ez = decks[i + 4] - z0, l2 = ex * ex + ez * ez;
      if (l2 < 0.01) continue;
      const t = ((x - x0) * ex + (z - z0) * ez) / l2;
      if (t < -0.05 || t > 1.05) continue;
      if (Math.hypot(x - x0 - ex * t, z - z0 - ez * t) > decks[i + 6] + 0.3) continue;
      const y = decks[i + 2] + (decks[i + 5] - decks[i + 2]) * Math.min(1, Math.max(0, t));
      if (y > best) best = y;
    }
    return best;
  };

  // ── 1. Durchlauf: Brücken als Bauwerk. Erst danach wissen Markierungen und Gleise, wie hoch sie liegen.
  const profiles = new Map(); // "Merkmal/Linie" → { pts, total, prof }
  let featureNo = 0;
  for (const f of tr.features) {
    featureNo++;
    const p = f.props, cls = p.class;
    if (!onBridge(p)) continue;
    // Brückenflächen (Plätze und breite Stege über dem Wasser): flache Platte knapp über dem Gelände
    if (f.type === 3) {
      for (const ringRaw of f.geom) {
        if (ringRaw.length < 6) continue;
        const ring = []; let gy = -Infinity, cx = 0, cz = 0;
        for (let i = 0; i < ringRaw.length; i += 2) { const x = ringRaw[i] * k, z = ringRaw[i + 1] * k; ring.push(x, z); cx += x; cz += z; gy = Math.max(gy, yAt(Math.min(T, Math.max(0, x)), Math.min(T, Math.max(0, z)))); }
        const m = ring.length / 2; cx /= m; cz /= m;
        if (Math.abs(ringArea(ring)) < 30 || !inTile(cx, cz)) continue;
        const y = gy + 0.45, tris = earcut(ring, undefined, 2), base = mb.count;
        mb.mat(0, 1);
        for (let i = 0; i < ring.length; i += 2) mb.vertex(ring[i], y, ring[i + 1], 0, 1, 0, [0.5, 0.5, 0.5], 1, 0, 0.5, (ring[i] + ring[i + 1]) * 0.1, 0, KIND.deck);
        for (let i = 0; i < tris.length; i += 3) {
          const a = tris[i], b = tris[i + 1], c = tris[i + 2];
          const up = (ring[b * 2 + 1] - ring[a * 2 + 1]) * (ring[c * 2] - ring[a * 2]) - (ring[b * 2] - ring[a * 2]) * (ring[c * 2 + 1] - ring[a * 2 + 1]);
          if (up >= 0) mb.idx.push(base + a, base + b, base + c); else mb.idx.push(base + a, base + c, base + b);
        }
        mb.mat(concreteLayer, 3);
        for (let i = 0; i < m; i++) {
          const j = (i + 1) % m, a = [ring[i * 2], y, ring[i * 2 + 1]], b = [ring[j * 2], y, ring[j * 2 + 1]];
          addQuad(mb, [a[0], y - 2.2, a[2]], [b[0], y - 2.2, b[2]], b, a, [(a[0] + b[0]) / 2 - cx, 0, (a[2] + b[2]) / 2 - cz], [0.42, 0.42, 0.41], 0.85, 0, y - 2.2, KIND.deck);
        }
        mb.mat(0);
        decks.push(NaN, m, y, 0, 0, 0, 0);          // Kennung "Fläche": Eckenzahl, Höhe – danach die Ecken
        for (let i = 0; i < m; i++) decks.push(ring[i * 2], ring[i * 2 + 1], 0, 0, 0, 0, 0);
      }
      continue;
    }
    if (f.type !== 2) continue;
    const isTram = cls === 'transit' && p.subclass === 'tram', isRail = cls === 'rail' || (cls === 'transit' && !isTram);
    const isPath = cls === 'path' || cls === 'track', isRoad = cls in ROAD_WIDTH && cls !== 'raceway';
    if (!isRoad && !isTram && !isRail && !isPath) continue;
    const width = isRoad ? ROAD_WIDTH[cls] * (p.ramp ? 0.6 : 1) : isPath ? 3 : 4.2;
    for (let li = 0; li < f.geom.length; li++) {
      const line = f.geom[li];
      if (line.length < 4) continue;
      const { pts, total } = refine(line, 6);
      const m = pts.length / 2;
      let any = false;
      for (let i = 0; i < m && !any; i++) any = pts[i * 2] > -30 && pts[i * 2 + 1] > -30 && pts[i * 2] < T + 30 && pts[i * 2 + 1] < T + 30;
      if (!any) continue;
      const prof = bridgeProfile(line, pts, cls, +p.layer || 1, (featureNo % 5) * 0.012);
      profiles.set(featureNo * 64 + li, { pts, total, prof });
      // Tramgleise auf einer Straßenbrücke liegen auf deren Platte; allein bekommen sie eine eigene
      const mid = Math.floor(m / 2);
      if (isTram && nearRoad(pts[mid * 2], pts[mid * 2 + 1], 7)) continue;
      const deckW = isRoad ? (cls === 'service' ? width + 1 : width + (cls === 'motorway' || cls === 'trunk' ? 1.2 : 3.2)) : isPath ? 3.2 : 4.6;
      buildDeck(pts, prof, deckW, isRoad ? 0 : isPath ? 1 : 2, true, cls !== 'service');
    }
  }

  // ── 2. Durchlauf: Markierungen, Fahrspuren, Laternen, Gleise
  let lampPhase = 0;
  const tramLines = [];
  featureNo = 0;
  for (const f of tr.features) {
    featureNo++;
    const p = f.props, cls = p.class;
    if (f.type !== 2 || inTunnel(p)) continue;
    const bridge = onBridge(p);
    const isTram = cls === 'transit' && p.subclass === 'tram';
    const isRoad = cls in ROAD_WIDTH && cls !== 'raceway';
    // Fußwege tragen keine Markierung, aber Menschen: als eigene Spur-Klasse weitergeben
    if (cls === 'path' && !bridge && WALKABLE[p.subclass || 'path']) {
      for (let li = 0; li < f.geom.length; li++) {
        const line = f.geom[li];
        if (line.length < 4) continue;
        const { pts, total } = refine(line, 6);
        if (total < 25) continue;
        // Gassen und Plätze ohne Autos sind in der Stadt ebenso beleuchtet: kleinere Abstände, warmes Licht
        const alley = p.subclass === 'pedestrian' ? 23 : urban && (p.subclass === 'footway' || p.subclass === 'steps') ? 37 : 0;
        if (job.lightmap && maxLamps && alley) {
          let acc = 0, next = 6 + hash2(Math.round(pts[0]), Math.round(pts[1])) * 12, sd = 1;
          for (let i = 2; i < pts.length; i += 2) {
            const seg = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
            acc += seg;
            if (acc < next) continue;
            next = acc + alley; sd = -sd;
            const dx = (pts[i] - pts[i - 2]) / (seg || 1), dz = (pts[i + 1] - pts[i - 1]) / (seg || 1), x = pts[i] - dz * 2.4 * sd, z = pts[i + 1] + dx * 2.4 * sd;
            if (x < 0 || z < 0 || x >= T || z >= T || wet(x, z)) continue;
            lampOut.push(x + dz * sd * 1.45, yAt(x, z) + LAMP_HEIGHT, z - dx * sd * 1.45, dz * sd, -dx * sd, 0.08 * hash2(Math.round(z), Math.round(x)));
          }
        }
        const start = roadPts.length / 2;
        let any = false;
        for (let i = 0; i < pts.length; i += 2) {
          const x = pts[i], z = pts[i + 1];
          if (x < -4 || z < -4 || x > T + 4 || z > T + 4) { if (any) break; continue; }
          roadPts.push(x, z); any = true;
        }
        if (roadPts.length / 2 - start >= 4) roadIdx.push(start, roadPts.length / 2 - start, LANE_WALK, 0, p.subclass === 'pedestrian' ? 50 : 24);
        else roadPts.length = start * 2;
      }
      continue;
    }
    if (!isRoad && !isTram) continue;
    const width = isRoad ? ROAD_WIDTH[cls] * (p.ramp ? 0.6 : 1) : 4.2;
    for (let li = 0; li < f.geom.length; li++) {
      const line = f.geom[li];
      if (line.length < 4) continue;
      const known = bridge ? profiles.get(featureNo * 64 + li) : null;
      if (bridge && !known) continue;
      const { pts, total } = known || refine(line, 9);
      const prof = known ? known.prof : null;
      // Höhe entlang der Linie: Gelände – oder die Brücke (bei Gleisen die Platte, auf der sie liegen)
      const yOf = prof ? (isTram ? (i, x, z) => { const d = deckY(x, z); return d > -Infinity ? d : prof.y[i]; } : (i) => prof.y[i]) : null;
      if (isTram) {
        // Schienen (als blanker Stahl im Detailnetz), Masten und Fahrdraht folgen weiter unten
        tramLines.push({ pts, prof, total, yOf });
        if (total > 40) {
          const start = roadPts.length / 2; let any = false;
          for (let i = 0; i < pts.length; i += 2) {
            const x = pts[i], z = pts[i + 1];
            if (x < -4 || z < -4 || x > T + 4 || z > T + 4) { if (any) break; continue; }
            roadPts.push(x, z); any = true;
          }
          const count = roadPts.length / 2 - start;
          if (count >= 4) roadIdx.push(start, count, LANE_TRAM, 1 | (bridge ? 2 : 0), Math.round(RAIL_GAUGE * 10)); else roadPts.length = start * 2;
        }
        continue;
      }
      if (cls === 'service' || total < 12) continue;

      if (cls in MARKED && !p.ramp) {
        const m = MARKED[cls];
        if (m === 2) {
          ribbon(pts, 0, 0.09, [232, 232, 226], 0, yOf);
          ribbon(pts, width / 2 - 0.55, 0.09, [232, 232, 226], 255, yOf);
          ribbon(pts, -(width / 2 - 0.55), 0.09, [232, 232, 226], 255, yOf);
        } else ribbon(pts, 0, 0.085, centre, m === 1 && yellow ? 255 : 0, yOf);
      }

      if (cls in TRAFFIC && total > 70) {
        const start = roadPts.length / 2;
        let any = false;
        for (let i = 0; i < pts.length; i += 2) {
          const x = pts[i], z = pts[i + 1];
          // Nur Punkte in dieser Kachel (mit kleinem Rand); der Rest gehört den Nachbarn
          if (x < -4 || z < -4 || x > T + 4 || z > T + 4) { if (any) break; continue; }
          roadPts.push(x, z); any = true;
        }
        const count = roadPts.length / 2 - start;
        if (count >= 4) roadIdx.push(start, count, TRAFFIC[cls], (p.oneway === 1 ? 1 : 0) | (bridge ? 2 : 0), Math.round(width * 10));
        else roadPts.length = start * 2;
      }

      if (cls in LIT && maxLamps && !bridge) {
        let d = (hash2(Math.round(pts[0]), Math.round(pts[1])) * 30) % 30, side = lampPhase++ % 2 ? 1 : -1;
        let acc = 0;
        for (let i = 2; i < pts.length; i += 2) {
          const seg = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
          acc += seg;
          if (acc < d) continue;
          d = acc + 31; side = -side;
          const dx = (pts[i] - pts[i - 2]) / (seg || 1), dz = (pts[i + 1] - pts[i - 1]) / (seg || 1);
          const off = (width / 2 + 1.1) * side, x = pts[i] - dz * off, z = pts[i + 1] + dx * off;
          if (x < 0 || z < 0 || x >= T || z >= T) continue;
          if (wet(x, z)) continue;
          lamps.push(x, z, dx * side, dz * side);
          if (job.lightmap) {
            // Leuchte über der Fahrbahn; Hauptstraßen eher weiß (LED), Wohnstraßen eher warm
            const ax = dz * side, az = -dx * side, main = cls === 'primary' || cls === 'secondary' ? 0.62 : cls === 'tertiary' ? 0.4 : 0.18;
            lampOut.push(x + ax * 1.45, yAt(x, z) + LAMP_HEIGHT, z + az * 1.45, ax, az, Math.min(1, Math.max(0, main + (hash2(Math.round(x), Math.round(z)) - 0.5) * 0.5)));
          }
        }
      }
    }
  }

  // ── Laternen: Mast, Ausleger, Leuchte – und ein weicher Lichtkegel auf dem Boden
  // (Mit Lichtkarte entfällt das: Das Licht aller Laternen steht in der Karte, die Masten stellt world/lamps.js nah auf.)
  if (job.lightmap) lamps.length = 0;
  const stride = Math.max(1, Math.ceil(lamps.length / 4 / Math.max(1, maxLamps)));
  let lampCount = lampOut.length / LAMP_STRIDE;
  const pole = [0.16, 0.17, 0.18], head = [0.9, 0.86, 0.74];
  mb.mat(0);
  for (let i = 0; i < lamps.length; i += 4 * stride) {
    const x = lamps[i], z = lamps[i + 1], dx = lamps[i + 2], dz = lamps[i + 3], y = yAt(x, z);
    const H = 6.4;
    addBox(mb, x, z, dx, dz, 0.07, 0.07, y - 0.3, y + H, pole, 0, y, KIND.pole);
    // Ausleger zur Fahrbahn (dorthin zeigt -Normale: Laterne steht außen)
    const ax = dz, az = -dx; // quer zur Straße, zur Fahrbahn hin
    addBox(mb, x + ax * 0.75, z + az * 0.75, ax, az, 0.8, 0.045, y + H - 0.12, y + H, pole, 0, y, KIND.pole);
    addBox(mb, x + ax * 1.45, z + az * 1.45, ax, az, 0.36, 0.13, y + H - 0.24, y + H - 0.1, head, 0, y, KIND.lampHead);
    // Lichtkegel: 3×3-Gitter, ans Gelände geschmiegt
    const R = 12.5, cx = x + ax * 1.45, cz = z + az * 1.45, base = pool.count;
    for (let j = 0; j < 3; j++) for (let ii = 0; ii < 3; ii++) {
      const px = cx + (ii - 1) * R, pz = cz + (j - 1) * R;
      pool.pos.push(px, yAt(Math.min(T, Math.max(0, px)), Math.min(T, Math.max(0, pz))) + 0.09, pz);
      pool.uv.push(ii - 1, j - 1);
      pool.count++;
    }
    for (let j = 0; j < 2; j++) for (let ii = 0; ii < 2; ii++) {
      const a = base + j * 3 + ii;
      pool.idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
    }
    lampCount++;
  }

  if (fine) {
    // ── Fahrleitung der Tram: Masten rechts vom Gleis mit Ausleger, darunter der Fahrdraht
    const wireY = 5.5;
    for (const { pts, prof, total, yOf: railY } of tramLines) {
      const m = pts.length / 2, yOf = (i) => (prof ? prof.y[i] : yAt(Math.min(T, Math.max(0, pts[i * 2])), Math.min(T, Math.max(0, pts[i * 2 + 1]))));
      // Schienen: zwei schmale Bänder knapp über der Fahrbahn
      for (const off of [RAIL_GAUGE / 2, -RAIL_GAUGE / 2]) {
        let prev = null;
        for (let i = 0; i < m; i++) {
          const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1);
          let dx = pts[b * 2] - pts[a * 2], dz = pts[b * 2 + 1] - pts[a * 2 + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          const cx = pts[i * 2] - dz * off, cz = pts[i * 2 + 1] + dx * off;
          if (!inTile(cx, cz)) { prev = null; continue; }
          const y = (railY ? railY(i, cx, cz) : yAt(cx, cz)) + 0.05, hw = 0.045;
          const cur = [[cx - dz * hw, y, cz + dx * hw], [cx + dz * hw, y, cz - dx * hw]];
          if (prev) { const d = dm(cx, cz); d.mat(0); addQuad(d, prev[0], prev[1], cur[1], cur[0], UP, [0.3, 0.31, 0.32], 1, 0, y, KIND.rail); }
          prev = cur;
        }
      }
      if (total < 25) continue;
      let acc = 12 + (hash2(Math.round(pts[0]), Math.round(pts[1])) * 20) % 20, s = 0;
      let wi = 0, wl = 0; // Anfang des laufenden Drahtabschnitts
      for (let i = 1; i < m; i++) {
        const x0 = pts[i * 2 - 2], z0 = pts[i * 2 - 1], x1 = pts[i * 2], z1 = pts[i * 2 + 1], seg = Math.hypot(x1 - x0, z1 - z0) || 1;
        const dx = (x1 - x0) / seg, dz = (z1 - z0) / seg;
        // Fahrdraht: zwei gekreuzte schmale Bänder je Abschnitt von mindestens 14 m
        wl += seg;
        if (wl >= 14 || i === m - 1) {
          const ax = pts[wi * 2], az = pts[wi * 2 + 1];
          if (inTile(x1, z1) && inTile(ax, az)) {
            let ex = x1 - ax, ez = z1 - az; const el = Math.hypot(ex, ez) || 1; ex /= el; ez /= el;
            const d = dm(x1, z1), ya = yOf(wi) + wireY, yb = yOf(i) + wireY, w = 0.02;
            d.mat(0);
            addQuad(d, [ax + ez * w, ya, az - ex * w], [x1 + ez * w, yb, z1 - ex * w], [x1 - ez * w, yb, z1 + ex * w], [ax - ez * w, ya, az + ex * w], UP, [0.03, 0.03, 0.03], 1, 0, ya, KIND.wire);
            addQuad(d, [ax, ya - w, az], [x1, yb - w, z1], [x1, yb + w, z1], [ax, ya + w, az], [ez, 0, -ex], [0.03, 0.03, 0.03], 1, 0, ya, KIND.wire);
          }
          wi = i; wl = 0;
        }
        s += seg;
        if (s < acc) continue;
        acc = s + 46;
        const off = 3.1 * side0, px = x1 - dz * off, pz = z1 + dx * off;
        if (!inTile(px, pz) || wet(px, pz) || prof) continue;
        const y = yAt(px, pz), d = dm(px, pz);
        d.mat(0);
        addBox(d, px, pz, dx, dz, 0.09, 0.09, y - 0.3, y + 7.2, [0.2, 0.22, 0.21], 0, y, KIND.pole);
        addBox(d, (px + x1) / 2, (pz + z1) / 2, dz * side0, -dx * side0, 1.6, 0.04, y + wireY + 0.55, y + wireY + 0.62, [0.2, 0.22, 0.21], 0, y, KIND.pole);
      }
    }

    // ── Große Kreuzungen: Ampeln, Haltelinien, Zebrastreifen. Aus dem Straßennetz erschlossen (siehe oben).
    const junctions = [];
    for (const nd of nodes.values()) {
      if (nd.arms.length < 3) continue;
      let major = 0, top = 0;
      for (const a of nd.arms) { if (a.rank >= 1) major++; if (a.rank > top) top = a.rank; }
      if (major < 3 || (top < 2 && major < 4)) continue;
      junctions.push(nd);
    }
    // nahe beieinander liegende Knoten (Fahrbahnen mit Mittelstreifen) zu einer Kreuzung zusammenfassen
    junctions.sort((a, b) => b.arms.length - a.arms.length);
    const kept = [];
    for (const j of junctions) {
      if (kept.some((q) => Math.hypot(q.x - j.x, q.z - j.z) < 30)) continue;
      kept.push(j);
      if (kept.length >= 60) break;
    }
    for (const j of kept) {
      const phase = hash2(Math.round(j.x * 3 + job.x * 911), Math.round(j.z * 3 + job.y * 577));
      // Hauptachse der Kreuzung: Richtung des breitesten Arms
      let main = j.arms[0];
      for (const a of j.arms) if (a.width > main.width) main = a;
      let reach = 0; for (const a of j.arms) reach = Math.max(reach, a.width / 2);
      for (const a of j.arms) {
        if (a.oneway === 1) continue; // Einbahnstraße, die von der Kreuzung wegführt: niemand wartet hier
        const cross = Math.abs(a.dx * main.dx + a.dz * main.dz) < 0.6 ? 0.5 : 0;
        const d0 = reach + 2.2, sx = j.x + a.dx * d0, sz = j.z + a.dz * d0;
        if (!inTile(sx, sz) || wet(sx, sz)) continue;
        const y = yAt(sx, sz), half = a.width / 2;
        // Zebrastreifen quer über den Arm, davor die Haltelinie für die wartende Seite
        const stripes = Math.max(3, Math.floor(a.width / 1.0));
        for (let q = 0; q < stripes; q++) {
          const c = -half + (q + 0.5) * (a.width / stripes);
          markQuad(sx - a.dz * c + a.dx * 1.4, sz + a.dx * c + a.dz * 1.4, a.dx, a.dz, 1.4, a.width / stripes * 0.27, [236, 236, 230], yAt(sx - a.dz * c, sz + a.dx * c) + 0.05);
        }
        // wartende Fahrzeuge fahren auf die Kreuzung zu, also entgegen der Armrichtung; rechts davon steht die Ampel
        const rs = side0, lane = a.oneway ? 0 : half / 2;
        markQuad(sx + a.dx * 3.6 + a.dz * rs * lane, sz + a.dz * 3.6 - a.dx * rs * lane, -a.dz, a.dx, a.oneway ? half - 0.3 : half / 2 - 0.2, 0.2, [236, 236, 230], y + 0.05);
        const px = sx + a.dx * 3.9 + a.dz * rs * (half + 0.9), pz = sz + a.dz * 3.9 - a.dx * rs * (half + 0.9);
        signals.push(sx + a.dx * 4.6 + a.dz * rs * lane, sz + a.dz * 4.6 - a.dx * rs * lane, -a.dx, -a.dz, phase + cross);
        if (!inTile(px, pz)) continue;
        const d = dm(px, pz), py = yAt(px, pz), sp = [0.1, 0.11, 0.11];
        d.mat(0);
        addBox(d, px, pz, a.dx, a.dz, 0.06, 0.06, py - 0.3, py + 3.3, sp, 0, py, KIND.pole);
        // Signalgeber: Kasten mit drei Lichtern, den Wartenden zugewandt (Blickrichtung +Arm)
        const head2 = (hx, hz, hy) => {
          addBox(d, hx, hz, a.dx, a.dz, 0.13, 0.16, hy, hy + 0.98, [0.02, 0.02, 0.02], 0, py, KIND.signalBox);
          for (let q = 0; q < 3; q++) {
            const ly = hy + 0.2 + (2 - q) * 0.3, fx = hx + a.dx * 0.135, fz = hz + a.dz * 0.135, r = 0.105;
            const pt = (du, dv) => [fx - a.dz * du, ly + dv, fz + a.dx * du];
            const uvp = [[phase, cross], [phase, cross], [phase, cross], [phase, cross]];
            addQuad(d, pt(-r, -r), pt(r, -r), pt(r, r), pt(-r, r), [a.dx, 0, a.dz], [1, 1, 1], 1, 0, py, KIND.lightRed + q, uvp);
          }
        };
        head2(px, pz, py + 2.3);
        if (a.width >= 9.5) {
          // Ausleger über die Fahrbahn mit zweitem Signalgeber
          const ox = -a.dz * rs, oz = a.dx * rs, reachA = half * 0.9 + 0.9;
          addBox(d, px, pz, a.dx, a.dz, 0.08, 0.08, py + 3.3, py + 5.6, sp, 0, py, KIND.pole);
          addBox(d, px + ox * reachA / 2, pz + oz * reachA / 2, ox, oz, reachA / 2, 0.05, py + 5.45, py + 5.6, sp, 0, py, KIND.pole);
          head2(px + ox * reachA, pz + oz * reachA, py + 4.4);
        }
      }
    }

    // ── Stadtmöbel an den Stellen aus den Kartendaten
    const poi = layers.poi;
    if (poi) {
      const pk = T / poi.extent, region = style.id;
      const postCol = region === 'uk' ? [0.5, 0.03, 0.03] : region === 'na' ? [0.05, 0.12, 0.35] : [0.78, 0.58, 0.02];
      const budget = { bollard: 500, waste_basket: 260, drinking_water: 60, post_box: 60, bus_stop: 70, tram_stop: 70, bicycle_parking: 70, recycling: 40 };
      for (const f of poi.features) {
        if (f.type !== 1) continue;
        const sub = f.props.subclass || f.props.class;
        if (!(sub in budget) || budget[sub]-- <= 0) continue;
        if ((+f.props.layer || 0) < 0 || f.props.indoor) continue;
        const x = f.geom[0] * pk, z = f.geom[1] * pk;
        if (!inTile(x, z) || wet(x, z)) continue;
        const y = yAt(x, z), d = dm(x, z), h1 = hash2(Math.round(x * 7), Math.round(z * 7));
        d.mat(0);
        if (sub === 'bollard') addPrism(d, x, z, 0.085, 5, y - 0.1, y + 0.92, [0.2, 0.2, 0.21], 0, y, KIND.bollard);
        else if (sub === 'waste_basket') { addBox(d, x, z, 1, 0, 0.2, 0.2, y, y + 0.95, [0.45, 0.47, 0.48], 0, y, KIND.bollard); addBox(d, x, z, 1, 0, 0.23, 0.23, y + 0.95, y + 1.02, [0.25, 0.26, 0.27], 0, y, KIND.bollard); }
        else if (sub === 'post_box') addBox(d, x, z, Math.cos(h1 * 6.28), Math.sin(h1 * 6.28), 0.24, 0.2, y, y + 1.25, postCol, 0, y, KIND.sign);
        else if (sub === 'drinking_water') {
          // Brunnen: achteckiges Becken mit Stock
          addPrism(d, x, z, 1.15, 8, y - 0.1, y + 0.62, [0.42, 0.42, 0.4], 0, y, KIND.bench, false);
          addPrism(d, x, z, 1.0, 8, y + 0.45, y + 0.5, [0.03, 0.09, 0.1], 0, y, KIND.shelterGlass);
          addPrism(d, x, z, 0.2, 6, y, y + 1.7, [0.45, 0.45, 0.43], 0, y, KIND.bench);
        } else if (sub === 'bicycle_parking') {
          const ux = Math.cos(h1 * 3.14), uz = Math.sin(h1 * 3.14);
          for (const q of [-0.5, 0.5]) addBox(d, x + ux * q, z + uz * q, -uz, ux, 0.4, 0.025, y, y + 0.8, [0.55, 0.56, 0.57], 0, y, KIND.pole);
        } else if (sub === 'recycling') {
          const ux = Math.cos(h1 * 3.14), uz = Math.sin(h1 * 3.14);
          for (let q = 0; q < 2; q++) addBox(d, x + ux * q * 1.5, z + uz * q * 1.5, ux, uz, 0.65, 0.6, y, y + 1.5, q ? [0.1, 0.28, 0.14] : [0.12, 0.2, 0.38], 0, y, KIND.bollard);
        } else {
          // Haltestelle: Wartehalle parallel zur Straße, Rückwand zur Hausseite, mit Bank und Haltestellenschild
          const r = nearRoad(x, z, 22);
          let ux = 1, uz = 0, bx = x, bz = z;
          if (r) {
            ux = r.dx; uz = r.dz;
            let sx2 = x - r.px, sz2 = z - r.pz; const sl = Math.hypot(sx2, sz2);
            // liegt der Punkt auf der Fahrbahn (Tramhalt auf dem Gleis), rückt die Halle an den rechten Rand
            if (sl < r.half + 0.6) { const sd = sl > 0.3 ? Math.sign(sx2 * -uz + sz2 * ux) || side0 : side0; sx2 = -uz * sd; sz2 = ux * sd; bx = r.px + sx2 * (r.half + 1.9); bz = r.pz + sz2 * (r.half + 1.9); }
          }
          if (!inTile(bx, bz) || wet(bx, bz)) continue;
          const by = yAt(bx, bz), vx = -uz, vz = ux;
          // welche Seite zeigt von der Straße weg?
          const away = r ? Math.sign((bx - r.px) * vx + (bz - r.pz) * vz) || 1 : 1;
          const at = (du, dv, yy) => [bx + ux * du + vx * dv * away, by + yy, bz + uz * du + vz * dv * away];
          const dd = dm(bx, bz); dd.mat(0);
          for (const face of [1, -1]) {
            addQuad(dd, at(-1.8, 0.7, 0.15), at(1.8, 0.7, 0.15), at(1.8, 0.7, 2.25), at(-1.8, 0.7, 2.25), [vx * away * face, 0, vz * away * face], [0.3, 0.4, 0.42], 1, 0, by, KIND.shelterGlass);
            addQuad(dd, at(-1.8, -0.5, 0.15), at(-1.8, 0.7, 0.15), at(-1.8, 0.7, 2.25), at(-1.8, -0.5, 2.25), [-ux * face, 0, -uz * face], [0.3, 0.4, 0.42], 1, 0, by, KIND.shelterGlass);
          }
          addQuad(dd, at(-1.95, -0.75, 2.34), at(1.95, -0.75, 2.34), at(1.95, 0.8, 2.42), at(-1.95, 0.8, 2.42), UP, [0.18, 0.19, 0.2], 1, 0, by, KIND.pole);
          addQuad(dd, at(-1.95, -0.75, 2.3), at(1.95, -0.75, 2.3), at(1.95, 0.8, 2.38), at(-1.95, 0.8, 2.38), DOWN, [0.5, 0.5, 0.5], 0.7, 0, by, KIND.pole);
          for (const du of [-1.8, 1.8]) addBox(dd, bx + ux * du - vx * away * 0.5, bz + uz * du - vz * away * 0.5, ux, uz, 0.04, 0.04, by, by + 2.32, [0.18, 0.19, 0.2], 0, by, KIND.pole);
          addBox(dd, bx + vx * away * 0.4, bz + vz * away * 0.4, ux, uz, 1.2, 0.2, by + 0.38, by + 0.46, [0.3, 0.2, 0.12], 0, by, KIND.bench);
          // Haltestellenschild am Mast
          const sxp = bx + ux * 2.6 - vx * away * 0.5, szp = bz + uz * 2.6 - vz * away * 0.5;
          addBox(dd, sxp, szp, ux, uz, 0.035, 0.035, by, by + 2.9, [0.5, 0.5, 0.52], 0, by, KIND.pole);
          addBox(dd, sxp, szp, vx, vz, 0.3, 0.025, by + 2.35, by + 2.95, sub === 'tram_stop' ? [0.05, 0.2, 0.5] : [0.75, 0.6, 0.05], 0, by, KIND.sign);
        }
      }
    }
  }

  const out = { lampCount, transfer: [], lamps: lampOut };
  if (mark.count) {
    out.marks = { pos: new Float32Array(mark.pos), uv: new Float32Array(mark.uv), col: new Uint8Array(mark.col), idx: mark.count > 65535 ? new Uint32Array(mark.idx) : new Uint16Array(mark.idx) };
    out.transfer.push(out.marks.pos.buffer, out.marks.uv.buffer, out.marks.col.buffer, out.marks.idx.buffer);
  }
  if (pool.count) {
    out.pools = { pos: new Float32Array(pool.pos), uv: new Float32Array(pool.uv), idx: pool.count > 65535 ? new Uint32Array(pool.idx) : new Uint16Array(pool.idx) };
    out.transfer.push(out.pools.pos.buffer, out.pools.uv.buffer, out.pools.idx.buffer);
  }
  if (roadIdx.length) {
    // sig: Haltepunkte vor Ampeln als [x, z, Fahrtrichtung x, z, Phase] – der Verkehr hält bei Rot
    out.roads = { pts: new Float32Array(roadPts), idx: new Uint32Array(roadIdx), sig: new Float32Array(signals) };
    out.transfer.push(out.roads.pts.buffer, out.roads.idx.buffer, out.roads.sig.buffer);
  }
  if (decks.length) {
    // Brückenplatten für Kollision und Verkehr: Abschnitte [x0, z0, y0, x1, z1, y1, halbe Breite],
    // Flächen als [NaN, Eckenzahl, Höhe, 0…] gefolgt von je einer Zeile [x, z, 0…] pro Ecke
    out.decks = new Float32Array(decks);
    out.transfer.push(out.decks.buffer);
  }
  return out;
}
