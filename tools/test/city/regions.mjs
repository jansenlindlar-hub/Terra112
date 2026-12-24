#!/usr/bin/env node
// Baustile aller Weltgegenden ohne Browser durchspielen: Die Zürich-Kachel wird mit dem Stil jeder der
// 14 Gegenden gebaut (Gebäude und Straßenraum). Geprüft wird, dass nichts abbricht, dass jede Ecke eine
// gültige Foto-Schicht nennt, und gezählt, welche Materialien die Gegend tatsächlich verwendet.
// Das ist eine Probe der Tabellen und des Generators – kein Bild; gerendert ist nur Mitteleuropa geprüft.
//   node tools/test/city/regions.mjs [Kachel "8580/5737"]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const imp = (p) => import(pathToFileURL(join(here, 'app/src', p)).href);
const { decodeMVT } = await imp('data/mvt.js');
const { buildStructures } = await imp('data/build/structures.js');
const { buildStreets } = await imp('data/build/streets.js');
const { styleFor, KIND } = await imp('data/build/styles.js');

const [tile = '8580/5737'] = process.argv.slice(2), [x, y] = tile.split('/').map(Number), T = 1657;
let buf = readFileSync(join(here, `app/packs/zurich/v/14/${x}/${y}.pbf`));
if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
const PLACES = { ce: [47.37, 8.54], fr: [48.85, 2.35], uk: [51.5, -0.12], med: [41.9, 12.5], nordic: [59.33, 18.06], ee: [50.45, 30.5], na: [40.7, -74], latam: [-23.5, -46.6],
  mena: [30.04, 31.24], ssa: [6.5, 3.4], sa: [19.07, 72.87], ea: [35.68, 139.7], sea: [13.75, 100.5], oce: [-33.87, 151.2] };
const pitchedKinds = new Set([KIND.roofTile, KIND.roofMetal, KIND.roofSlate]);
let bad = 0;
for (const [id, [lat, lon]] of Object.entries(PLACES)) {
  const style = styleFor(lat, lon);
  if (style.id !== id) { console.log(`✗ ${id}: Ort landet in "${style.id}"`); bad++; continue; }
  try {
    const layers = decodeMVT(buf);
    const job = { z: 14, x, y, T, lat, lon, maxLamps: 200 };
    const { mb, det } = buildStructures(layers, job, () => 408, T, false);
    const N = 64, heights = new Float32Array((N + 1) * (N + 1)).fill(408);
    buildStreets(layers, job, heights, N, T, mb, null, 256, true, det);
    // je Ecke: Code = Art (Bits 0–5) + Schicht+1 (Bits 6–9) + Variante (Bits 10–12)
    const used = new Map(); let outOfRange = 0, nan = 0, roofFlat = 0, roofPitched = 0;
    for (const m of [mb, ...(det || [])]) {
      for (let i = 0; i < m.count; i++) {
        const code = m.wall[i * 4 + 3], kind = code % 64, layer = Math.floor((code % 1024) / 64) - 1;
        if (layer >= style.layers.length) outOfRange++;
        if (layer >= 0) used.set(style.layers[layer], (used.get(style.layers[layer]) || 0) + 1);
        if (kind === KIND.roofFlat) roofFlat++; else if (pitchedKinds.has(kind)) roofPitched++;
      }
      for (let i = 0; i < m.pos.length; i++) if (m.pos[i] !== m.pos[i]) nan++;
    }
    const tris = mb.idx.length / 3 + (det || []).reduce((s, d) => s + d.idx.length / 3, 0);
    const top = [...used.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v * 100) / [...used.values()].reduce((a, b) => a + b, 0))}%`).slice(0, 6).join(', ');
    const ok = !outOfRange && !nan;
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${id.padEnd(7)} ${String(style.layers.length).padStart(2)} Schichten · ${String(Math.round(tris / 1000)).padStart(4)}k Dreiecke · Dachecken geneigt ${Math.round((roofPitched * 100) / Math.max(1, roofPitched + roofFlat))} % · ${top}${outOfRange ? ` · ${outOfRange} Ecken mit ungültiger Schicht` : ''}${nan ? ` · ${nan} NaN` : ''}`);
  } catch (e) { bad++; console.log(`✗ ${id}: ${String(e.stack || e).split('\n').slice(0, 3).join(' | ')}`); }
}
console.log(bad ? `${bad} Gegend(en) mit Fehlern` : 'alle 14 Gegenden gebaut, keine ungültige Schicht, kein NaN');
process.exit(bad ? 1 : 0);
