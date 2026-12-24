// Boden einer Kachel: gemalte Landbedeckung und Distanzfeld-Masken für Straßen, Wasser, Wege.
// Reine Datenverarbeitung ohne three.js – läuft im Worker, notfalls im Hauptthread.

import { makeCanvas } from '../tile-io.js';
import { GROUND, landcoverColor, landuseColor } from '../palette.js';
import { ROAD_WIDTH, PATH_WIDTH, ZONE_LANDUSE, LANDCOVER_ORDER, isTunnel } from './common.js';

export function tracePolygons(ctx, features, k, test) {
  ctx.beginPath();
  let any = false;
  for (const f of features) {
    if (f.type !== 3 || (test && !test(f.props))) continue;
    for (const ring of f.geom) {
      if (ring.length < 6) continue;
      ctx.moveTo(ring[0] * k, ring[1] * k);
      for (let i = 2; i < ring.length; i += 2) ctx.lineTo(ring[i] * k, ring[i + 1] * k);
      ctx.closePath();
      any = true;
    }
  }
  return any;
}

export function traceLines(ctx, features, k, test) {
  ctx.beginPath();
  let any = false;
  for (const f of features) {
    if (f.type !== 2 || (test && !test(f.props))) continue;
    for (const line of f.geom) {
      if (line.length < 4) continue;
      ctx.moveTo(line[0] * k, line[1] * k);
      for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i] * k, line[i + 1] * k);
      any = true;
    }
  }
  return any;
}

/**
 * Zeichnet Linien als Distanzfeld-Rampe: mehrere additive Striche wachsender
 * Breite. Bei 0.5 liegt exakt die Sollkante – der Shader zieht daraus auch aus
 * grober Textur eine scharfe, geglättete Straßenkante.
 */
export function strokeRamp(ctx, widthPx, spreadPx, color) {
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const w = widthPx + spreadPx * ((2 * (i + 0.5)) / steps - 1);
    if (w <= 0.15) continue;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
}

export function paintLandBase(ctx, layers, size, far) {
  ctx.fillStyle = GROUND.base;
  ctx.fillRect(0, 0, size, size);
  const lu = layers.landuse, lc = layers.landcover;
  if (lu) {
    const k = size / lu.extent;
    const classes = new Set();
    for (const f of lu.features) if (ZONE_LANDUSE.has(f.props.class)) classes.add(f.props.class);
    for (const cls of classes) {
      const color = landuseColor(cls);
      if (!color) continue;
      if (tracePolygons(ctx, lu.features, k, (p) => p.class === cls)) { ctx.fillStyle = color; ctx.fill(); }
    }
  }
  if (lc) {
    const k = size / lc.extent;
    for (const cls of LANDCOVER_ORDER) {
      if (cls === 'grass') {
        if (tracePolygons(ctx, lc.features, k, (p) => p.class === 'grass' && !(p.subclass === 'park' || p.subclass === 'garden' || p.subclass === 'village_green'))) { ctx.fillStyle = GROUND.grass; ctx.fill(); }
        if (tracePolygons(ctx, lc.features, k, (p) => p.class === 'grass' && (p.subclass === 'park' || p.subclass === 'garden' || p.subclass === 'village_green'))) { ctx.fillStyle = GROUND.park; ctx.fill(); }
      } else if (tracePolygons(ctx, lc.features, k, (p) => p.class === cls)) { ctx.fillStyle = landcoverColor(cls); ctx.fill(); }
    }
  }
  if (lu && !far) {
    const k = size / lu.extent;
    for (const cls of ['cemetery', 'pitch', 'stadium', 'playground']) {
      if (tracePolygons(ctx, lu.features, k, (p) => p.class === cls)) { ctx.fillStyle = GROUND[cls]; ctx.fill(); }
    }
  }
  const aw = layers.aeroway;
  if (aw) {
    const k = size / aw.extent;
    if (tracePolygons(ctx, aw.features, k)) { ctx.fillStyle = GROUND.aeroway; ctx.fill(); }
    if (traceLines(ctx, aw.features, k)) { ctx.strokeStyle = GROUND.aeroway; ctx.lineWidth = Math.max(1.5, size / 400); ctx.stroke(); }
  }
}


export function paintNearColor(layers, size) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  paintLandBase(ctx, layers, size, false);
  const tr = layers.transportation;
  if (tr) {
    const k = size / tr.extent;
    if (traceLines(ctx, tr.features, k, (p) => (p.class === 'rail' || p.class === 'transit') && !isTunnel(p))) {
      ctx.strokeStyle = 'rgba(120,114,104,0.75)'; ctx.lineWidth = Math.max(1, size / 420); ctx.stroke();
    }
  }
  return canvas;
}

/**
 * Masken-Textur: R = Straßen, G = Wasser, B = Wege und Plätze (jeweils Distanzfeld-artig).
 * Wasser: 0,5 ist die Uferlinie. Landseitig steigt der Wert über etwa 12 m von 0 auf 0,35
 * (Uferzone), wasserseitig über etwa 24 m von 0,66 auf 1 (Tiefe).
 */
export function paintNearMask(layers, size, T) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  const mpp = T / size;                    // Meter pro Texel
  const spread = Math.max(2.5, (4 * size) / 1024);

  const water = layers.water;
  if (water) {
    const k = size / water.extent;
    const open = (p) => !isTunnel(p);
    ctx.globalCompositeOperation = 'lighter';
    if (tracePolygons(ctx, water.features, k, open)) {
      ctx.fillStyle = 'rgb(0,255,0)'; ctx.fill();
      ctx.lineJoin = 'round';
      // Tiefe: zum Ufer hin abdunkeln (noch ist nichts anderes gemalt – die übrigen Kanäle sind leer)
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(0,0,0,0.05)';
      for (let i = 1; i <= 8; i++) { ctx.lineWidth = (6 * i) / mpp; ctx.stroke(); }
      // Uferzone: nur außerhalb des Wassers aufhellen
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size, size);
      for (const f of water.features) {
        if (f.type !== 3 || !open(f.props)) continue;
        for (const ring of f.geom) {
          if (ring.length < 6) continue;
          ctx.moveTo(ring[0] * k, ring[1] * k);
          for (let i = 2; i < ring.length; i += 2) ctx.lineTo(ring[i] * k, ring[i + 1] * k);
          ctx.closePath();
        }
      }
      ctx.clip('evenodd');
      tracePolygons(ctx, water.features, k, open);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgb(0,11,0)';
      for (let i = 1; i <= 8; i++) { ctx.lineWidth = (3 * i) / mpp; ctx.stroke(); }
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  const ww = layers.waterway;
  if (ww) {
    const k = size / ww.extent;
    const widths = { river: 9, canal: 6, stream: 3, ditch: 2, drain: 2 };
    for (const cls of Object.keys(widths)) {
      if (traceLines(ctx, ww.features, k, (p) => p.class === cls && !isTunnel(p))) strokeRamp(ctx, Math.max(2.2, widths[cls] / mpp), spread, 'rgb(0,32,0)');
    }
  }

  const tr = layers.transportation;
  if (tr) {
    const k = size / tr.extent;
    // Plätze, Fußgängerzonen und Stege als Flächen
    ctx.globalCompositeOperation = 'lighter';
    if (tracePolygons(ctx, tr.features, k, (p) => !isTunnel(p))) { ctx.fillStyle = 'rgb(0,0,255)'; ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
    for (const cls of Object.keys(PATH_WIDTH)) {
      if (traceLines(ctx, tr.features, k, (p) => p.class === cls && !isTunnel(p))) strokeRamp(ctx, Math.max(2.1, PATH_WIDTH[cls] / mpp), spread, 'rgb(0,0,32)');
    }
    for (const cls of Object.keys(ROAD_WIDTH)) {
      const w = ROAD_WIDTH[cls];
      if (traceLines(ctx, tr.features, k, (p) => p.class === cls && !p.ramp && !isTunnel(p))) strokeRamp(ctx, Math.max(2.2, w / mpp), spread, 'rgb(32,0,0)');
      if (traceLines(ctx, tr.features, k, (p) => p.class === cls && p.ramp && !isTunnel(p))) strokeRamp(ctx, Math.max(2.2, (w * 0.6) / mpp), spread, 'rgb(32,0,0)');
    }
  }
  return canvas;
}

// ───────────────────────────────────────────── Klassen der Landbedeckung ──
//
// Zweite Masken-Textur für den Boden-Shader (render/materials/ground.js). Sie sagt nicht, wie
// der Boden aussieht, sondern was dort liegt – das Aussehen kommt aus den Foto-Materialien:
//   R  Rasen (Park, Garten, Sportplatz)      ┐ Anteile 0…1, weich gefiltert; der Shader
//   G  Wiese (auch Heide, Feuchtgebiet)      │ verzahnt die Ränder mit Rauschen und der
//   B  Wald                                  ┘ Höhe der Materialien
//   A  Art des Untergrunds darunter (KIND × 32), ungefiltert gelesen; + 16, wo Befestigtes oder Wasser liegt
// Unkartierter Boden gilt als Wiese; um Gebäude liegt ein befestigter Streifen.

export const KIND = { natural: 0, farmland: 1, sand: 2, rock: 3, ice: 4, ballast: 5, hard: 6, paved: 7 };
// Jede Art bekommt eine Eckfarbe des RGB-Würfels; so lassen sich geglättete Kanten nach dem
// Malen eindeutig zurücklesen (jede Farbkomponente kippt bei halber Deckung gleichzeitig).
const kindColor = (k) => `rgb(${k & 1 ? 255 : 0},${k & 2 ? 255 : 0},${k & 4 ? 255 : 0})`;

const LAWN = 'rgb(255,0,0)', MEADOW = 'rgb(0,255,0)', FOREST = 'rgb(0,0,255)', BARE = 'rgb(0,0,0)';
const GARDEN = 'rgb(205,0,0)';          // Wohngebiete: überwiegend Gärten, dazwischen Befestigtes
const UNMAPPED = 'rgb(0,235,0)';        // nichts kartiert: meist Gras, selten kahle Stellen
const LAWN_SUB = new Set(['park', 'garden', 'village_green', 'golf_course', 'recreation_ground', 'grass']);
const LIVED = new Set(['residential', 'school', 'university', 'college', 'kindergarten', 'hospital', 'library', 'zoo']);
const WORKED = new Set(['commercial', 'industrial', 'retail', 'garages', 'bus_station', 'military', 'dam', 'track']);
const APRON = 4.5;                      // m – befestigter Streifen um Gebäude

const isLawn = (p) => p.class === 'grass' && LAWN_SUB.has(p.subclass);
const isGreenCrop = (p) => p.class === 'farmland' && (p.subclass === 'orchard' || p.subclass === 'vineyard' || p.subclass === 'plant_nursery');

/**
 * Malt die Klassen-Maske einer Kachel und liefert sie als RGBA-Bytes (size × size).
 * @param {boolean} far Fernsicht: ohne Gebäude und Kleinteiliges
 */
export function paintClass(layers, size, T, far) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const lu = layers.landuse, lc = layers.landcover, bl = layers.building, aw = layers.aeroway, tr = layers.transportation;
  const mpp = T / size;
  const fill = (layer, test, color) => {
    if (!layer || !tracePolygons(ctx, layer.features, size / layer.extent, test)) return;
    ctx.fillStyle = color; ctx.fill();
  };
  // Gebäude samt Streifen ringsum; Flughafenflächen; Gleise
  const built = (color, aeroColor, railColor) => {
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    if (aw) {
      const k = size / aw.extent;
      if (tracePolygons(ctx, aw.features, k)) { ctx.fillStyle = aeroColor; ctx.fill(); }
      for (const [cls, w] of [['runway', 45], ['taxiway', 20]]) {
        if (traceLines(ctx, aw.features, k, (p) => p.class === cls)) { ctx.strokeStyle = aeroColor; ctx.lineWidth = Math.max(1.2, w / mpp); ctx.stroke(); }
      }
    }
    if (tr && !far && traceLines(ctx, tr.features, size / tr.extent, (p) => p.class === 'rail' && !isTunnel(p))) {
      ctx.strokeStyle = railColor; ctx.lineWidth = Math.max(1.4, 5.5 / mpp); ctx.stroke();
    }
    if (bl && !far && tracePolygons(ctx, bl.features, size / bl.extent)) {
      ctx.fillStyle = color; ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, (2 * APRON) / mpp); ctx.stroke();
    }
  };

  // ── Durchgang 1: Bewuchs
  ctx.fillStyle = UNMAPPED; ctx.fillRect(0, 0, size, size);
  fill(lu, (p) => LIVED.has(p.class), far ? 'rgb(52,0,0)' : GARDEN);   // aus der Ferne: Dächer und Straßen überwiegen (Gärten malt render/materials/far.js je Parzelle)
  fill(lu, (p) => WORKED.has(p.class), far ? 'rgb(40,0,0)' : BARE);    // in der Fernsicht zugleich die Marke „Gewerbe“ (Hallen statt freier Fläche)
  fill(lu, (p) => p.class === 'railway' || p.class === 'quarry', BARE);
  for (const cls of LANDCOVER_ORDER) {
    if (cls === 'grass') {
      fill(lc, (p) => p.class === 'grass' && !isLawn(p), MEADOW);
      fill(lc, isLawn, LAWN);
    } else if (cls === 'farmland') {
      fill(lc, (p) => p.class === 'farmland' && !isGreenCrop(p), BARE);
      fill(lc, isGreenCrop, MEADOW);
    } else fill(lc, (p) => p.class === cls, cls === 'wood' ? FOREST : cls === 'wetland' ? MEADOW : BARE);
  }
  fill(lu, (p) => p.class === 'pitch' || p.class === 'stadium' || p.class === 'cemetery' || p.class === 'playground', LAWN);
  built(BARE, BARE, BARE);
  if (far && tr) {
    // Große Straßen und Gleise: als Schneise im Wald zu sehen. Nur der Wald-Anteil wird ausgedünnt –
    // für eine eigene Fläche ist das Raster der Fernsicht zu grob (rund 50 m je Punkt), auf Wiese und
    // in der Stadt entstünden breite kahle Bänder.
    const k = size / tr.extent;
    ctx.globalCompositeOperation = 'multiply';
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgb(255,255,0)';
    for (const [test, w] of [[(p) => p.class === 'motorway' || p.class === 'trunk', 1.25], [(p) => p.class === 'primary' || p.class === 'secondary' || p.class === 'rail', 0.8]]) {
      if (traceLines(ctx, tr.features, k, (p) => test(p) && !isTunnel(p))) { ctx.lineWidth = w; ctx.stroke(); }
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  const veg = ctx.getImageData(0, 0, size, size).data;

  // ── Durchgang 2: Art des Untergrunds
  ctx.fillStyle = kindColor(KIND.natural); ctx.fillRect(0, 0, size, size);
  fill(lu, (p) => LIVED.has(p.class), kindColor(KIND.paved));
  fill(lu, (p) => WORKED.has(p.class), kindColor(KIND.hard));
  fill(lu, (p) => p.class === 'railway', kindColor(KIND.ballast));
  fill(lu, (p) => p.class === 'quarry', kindColor(KIND.rock));
  for (const cls of LANDCOVER_ORDER) {
    const kind = cls === 'farmland' ? KIND.farmland : cls === 'sand' ? KIND.sand : cls === 'rock' ? KIND.rock : cls === 'ice' ? KIND.ice : KIND.natural;
    if (cls === 'farmland') { fill(lc, (p) => p.class === 'farmland' && !isGreenCrop(p), kindColor(kind)); fill(lc, isGreenCrop, kindColor(KIND.natural)); }
    else fill(lc, (p) => p.class === cls, kindColor(kind));
  }
  fill(lu, (p) => p.class === 'pitch' || p.class === 'stadium' || p.class === 'cemetery' || p.class === 'playground', kindColor(KIND.natural));
  built(kindColor(KIND.paved), kindColor(KIND.hard), kindColor(KIND.ballast));
  const kinds = ctx.getImageData(0, 0, size, size).data;

  // ── Dichte Bebauung (Fassung 7): Wo viele Häuser stehen, ist der Boden dazwischen befestigt – Gassen, Plätze, Kais –,
  // auch wenn die Karte dort keine Nutzung verzeichnet (in vielen Innenstädten der Welt fehlt sie). Gemessen wird
  // der Anteil überbauter Fläche im Umkreis von rund 45 m; kartierte Wiesen, Parks und Wald bleiben, was sie sind.
  let dens = null, dn = 0;
  if (bl && !far) {
    dn = Math.max(24, Math.min(128, Math.round(T / 15)));
    const c2 = makeCanvas(dn, dn), x2 = c2.getContext('2d', { willReadFrequently: true });
    x2.fillStyle = '#000'; x2.fillRect(0, 0, dn, dn);
    if (tracePolygons(x2, bl.features, dn / bl.extent)) { x2.fillStyle = '#fff'; x2.fill(); }
    const px = x2.getImageData(0, 0, dn, dn).data;
    let a = new Float32Array(dn * dn), b = new Float32Array(dn * dn);
    for (let i = 0; i < a.length; i++) a[i] = px[i * 4] / 255;
    const r = Math.max(1, Math.round(45 / (T / dn)));
    for (let pass = 0; pass < 2; pass++) {               // zweimal Kastenfilter ≈ weiche Glocke; am Rand wird der Randwert fortgesetzt
      for (let y = 0; y < dn; y++) for (let x = 0; x < dn; x++) { let sum = 0; for (let k = -r; k <= r; k++) sum += a[y * dn + Math.min(dn - 1, Math.max(0, x + k))]; b[y * dn + x] = sum / (2 * r + 1); }
      for (let y = 0; y < dn; y++) for (let x = 0; x < dn; x++) { let sum = 0; for (let k = -r; k <= r; k++) sum += b[Math.min(dn - 1, Math.max(0, y + k)) * dn + x]; a[y * dn + x] = sum / (2 * r + 1); }
    }
    dens = a;
  }
  const densAt = (u, v) => {
    const fx = Math.min(dn - 1.001, Math.max(0, u * dn - 0.5)), fy = Math.min(dn - 1.001, Math.max(0, v * dn - 0.5));
    const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, i = y0 * dn + x0;
    return (dens[i] * (1 - tx) + dens[i + 1] * tx) * (1 - ty) + (dens[i + dn] * (1 - tx) + dens[i + dn + 1] * tx) * ty;
  };

  const out = new Uint8Array(size * size * 4);
  for (let i = 0, pi = 0; i < out.length; i += 4, pi++) {
    out[i] = veg[i]; out[i + 1] = veg[i + 1]; out[i + 2] = veg[i + 2];
    let kind = (kinds[i] > 127 ? 1 : 0) | (kinds[i + 1] > 127 ? 2 : 0) | (kinds[i + 2] > 127 ? 4 : 0);
    if (dens) {
      const d = densAt(((pi % size) + 0.5) / size, (((pi / size) | 0) + 0.5) / size);
      if (d > 0.07) {
        const k = Math.min(1, (d - 0.07) / 0.1);
        const unmapped = veg[i + 1] > 215 && veg[i] < 30 && veg[i + 2] < 30, garden = veg[i] > 180 && veg[i] < 228 && veg[i + 1] < 30 && veg[i + 2] < 30;
        if (unmapped) { out[i + 1] = veg[i + 1] * (1 - k); if (k > 0.5 && kind === KIND.natural) kind = KIND.paved; }
        else if (garden) out[i] = veg[i] * (1 - 0.75 * k);          // Innenhöfe statt Gärten
      }
    }
    out[i + 3] = kind * 32;
  }
  return out;
}

/**
 * Markiert in der Klassen-Maske (Bit 16 des Alpha-Kanals), wo Straße, Gehweg, Weg oder Wasser liegt –
 * dort wachsen keine Grasbüschel (render/ground-detail.js). Quelle ist die Distanzfeld-Maske.
 */
export function markHard(classData, classSize, maskCanvas) {
  const canvas = makeCanvas(classSize, classSize);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(maskCanvas, 0, 0, classSize, classSize);
  const px = ctx.getImageData(0, 0, classSize, classSize).data;
  for (let i = 0; i < px.length; i += 4) if (px[i] > 50 || px[i + 1] > 70 || px[i + 2] > 90) classData[i + 3] |= 16;
}

/**
 * Luftbild für eine Kachel (z, x, y) aus Kacheln der Stufe zi: ein Ausschnitt der größeren
 * Kachel (zi < z) oder ein Mosaik aus kleineren (zi > z). Liefert null, wenn nichts ankam.
 */
export async function paintImagery(io, z, x, y, zi, size) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  let any = false, failed = false, source = 'none';
  if (zi <= z) {
    const n = 2 ** (z - zi);
    const r = await io.imagery(zi, Math.floor(x / n), Math.floor(y / n));
    if (r.bitmap) {
      const w = r.bitmap.width / n;
      ctx.drawImage(r.bitmap, (x % n) * w, (y % n) * w, w, w, 0, 0, size, size);
      any = true; source = r.source;
    } else failed = r.failed;
  } else {
    const n = 2 ** (zi - z), s = size / n, jobs = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      jobs.push(io.imagery(zi, x * n + i, y * n + j).then((r) => {
        if (r.bitmap) { ctx.drawImage(r.bitmap, i * s, j * s, s, s); any = true; source = r.source; }
        else failed ||= r.failed;
      }));
    }
    await Promise.all(jobs);
  }
  return any ? { canvas, source, partial: failed } : null;
}

/**
 * Schummerung der Fernsicht: Geländeneigung aus dem vollen Höhenraster (feiner als das Netz),
 * als Textur. R, G = Neigung nach Osten und Süden (0,5 = eben), B = Krümmung (Täler dunkler),
 * A = Wasser (weich; nah liefert es die Distanzfeld-Maske).
 */
export function paintRelief(sample, size, T, layers) {
  const out = new Uint8Array(size * size * 4);
  const h = new Float32Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) h[j * size + i] = sample((i + 0.5) / size, (j + 0.5) / size);
  const d = T / size;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = j * size + i;
      const l = h[j * size + (i > 0 ? i - 1 : i)], r = h[j * size + (i < size - 1 ? i + 1 : i)];
      const u = h[(j > 0 ? j - 1 : j) * size + i], b = h[(j < size - 1 ? j + 1 : j) * size + i];
      const sx = (r - l) / (2 * d), sz = (b - u) / (2 * d);                  // Steigung (Höhenmeter je Meter)
      const curve = (l + r + u + b - 4 * h[k]) / d;                           // > 0: Mulde, < 0: Rücken
      out[k * 4] = Math.max(0, Math.min(255, 127.5 + sx * 127.5));
      out[k * 4 + 1] = Math.max(0, Math.min(255, 127.5 + sz * 127.5));
      out[k * 4 + 2] = Math.max(0, Math.min(255, 127.5 + curve * 420));
    }
  }
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
  const water = layers.water, ww = layers.waterway;
  if (water && tracePolygons(ctx, water.features, size / water.extent)) { ctx.fillStyle = '#fff'; ctx.fill(); }
  if (ww && traceLines(ctx, ww.features, size / ww.extent, (p) => p.class === 'river' || p.class === 'canal')) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.3; ctx.stroke(); }
  const wet = ctx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < out.length; i += 4) out[i + 3] = wet[i];
  return out;
}

export function paintFarColor(layers, size) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  paintLandBase(ctx, layers, size, true);
  const water = layers.water;
  if (water) {
    const k = size / water.extent;
    if (tracePolygons(ctx, water.features, k)) { ctx.fillStyle = GROUND.water; ctx.fill(); }
  }
  const ww = layers.waterway;
  if (ww) {
    const k = size / ww.extent;
    if (traceLines(ctx, ww.features, k, (p) => p.class === 'river' || p.class === 'canal')) { ctx.strokeStyle = GROUND.water; ctx.lineWidth = 1.1; ctx.stroke(); }
  }
  const tr = layers.transportation;
  if (tr) {
    const k = size / tr.extent;
    ctx.lineJoin = 'round';
    if (traceLines(ctx, tr.features, k, (p) => (p.class === 'motorway' || p.class === 'trunk' || p.class === 'primary') && !isTunnel(p))) {
      ctx.strokeStyle = 'rgba(241,236,224,0.8)'; ctx.lineWidth = 1.1; ctx.stroke();
    }
    if (traceLines(ctx, tr.features, k, (p) => (p.class === 'secondary' || p.class === 'tertiary') && !isTunnel(p))) {
      ctx.strokeStyle = 'rgba(241,236,224,0.45)'; ctx.lineWidth = 0.7; ctx.stroke();
    }
  }
  return canvas;
}

export function finishCanvas(canvas) {
  // Im Worker als ImageBitmap übergeben (ohne Kopie), sonst das Canvas selbst.
  return typeof canvas.transferToImageBitmap === 'function' ? canvas.transferToImageBitmap() : canvas;
}

/**
 * Meer flach auf Höhe 0 legen (das Höhenmodell enthält dort Meeresboden oder Rauschen).
 * @param {object} [keep] nimmt den Meeresboden auf: keep.bed = Höhen im selben Gitter (0 an Land) – zum Tauchen (world/seabed.js)
 */
export function flattenOcean(layers, heights, N, keep = null) {
  const water = layers.water;
  if (!water) return null;
  const size = N + 1;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
  // Polygone um einen halben Texel verschoben, damit Texelzentren auf Gitterpunkten liegen.
  ctx.translate(0.5, 0.5);
  if (!tracePolygons(ctx, water.features, N / water.extent, (p) => p.class === 'ocean')) return null;
  ctx.fillStyle = '#fff'; ctx.fill();
  const px = ctx.getImageData(0, 0, size, size).data;
  const bed = keep ? (keep.bed = new Float32Array(size * size)) : null;
  for (let i = 0; i < size * size; i++) if (px[i * 4] > 127 && heights[i] < 4) { if (bed) bed[i] = Math.min(heights[i], -2.5); heights[i] = 0; }
  // Grobe Maske (32 × 32 Felder) für den Ton: wo Meer ist, hört man Brandung und Möwen
  const M = OCEAN_MASK, mask = new Uint8Array(M * M);
  let any = 0;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (px[(j * size + i) * 4] > 127) { mask[Math.min(M - 1, Math.floor((j * M) / size)) * M + Math.min(M - 1, Math.floor((i * M) / size))] = 1; any = 1; }
  return any ? mask : null;
}
export const OCEAN_MASK = 32;
