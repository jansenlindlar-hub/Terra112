#!/usr/bin/env node
// Dreiecke je Kachel: baut die Gebäude (und, wenn vorhanden, den Straßenraum) der Zürich-Kacheln ohne
// Browser und zählt. Für Vorher/Nachher: zweites Argument = Wurzel einer anderen Arbeitskopie.
//   node tools/test/city/count.mjs [Kacheln "8580/5737,8579/5736"] [andere Wurzel]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const [tilesArg = '8580/5737,8579/5737,8580/5736,8579/5735', other] = process.argv.slice(2);
const roots = [here, ...(other ? [resolve(other)] : [])];
const T = 1657, lat = 47.3703, lon = 8.5446;

for (const root of roots) {
  const imp = (p) => import(pathToFileURL(join(root, 'app/src', p)).href);
  const { decodeMVT } = await imp('data/mvt.js');
  const { buildStructures } = await imp('data/build/structures.js');
  let streetsMod = null;
  try { streetsMod = await imp('data/build/streets.js'); } catch { /* ohne */ }
  console.log('──', root);
  for (const t of tilesArg.split(',')) {
    const [x, y] = t.split('/').map(Number);
    let buf = readFileSync(join(here, `app/packs/zurich/v/14/${x}/${y}.pbf`));
    if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
    const layers = decodeMVT(buf);
    const job = { z: 14, x, y, T, lat, lon, maxLamps: 200 };
    const t0 = performance.now();
    const { mb, col, det } = buildStructures(layers, job, () => 408, T, false);
    const tb = mb.idx.length / 3, vb = mb.count;
    const ms0 = performance.now() - t0;
    const dCounts = det ? det.map((d) => d.idx.length / 3) : [];
    let extra = '';
    if (streetsMod) {
      try {
        const N = 64, heights = new Float32Array((N + 1) * (N + 1)).fill(408);
        const st = streetsMod.buildStreets(layers, job, heights, N, T, mb, null, 256, true, det);
        const dAfter = det ? det.map((d) => d.idx.length / 3).reduce((a, b) => a + b, 0) - dCounts.reduce((a, b) => a + b, 0) : 0;
        extra = `  + Straßenraum ${(mb.idx.length / 3 - tb).toFixed(0)} Dreiecke im Strukturnetz, ${dAfter} in den Details` + (st?.marks ? `, Markierungen ${st.marks.idx.length / 3}` : '') + (st?.detail ? `, Details ${st.detail.idx.length / 3}` : '');
      } catch (e) { extra = '  (Straßenraum: ' + String(e.message).slice(0, 80) + ')'; }
    }
    console.log(`${t}: ${col.bld.length / 2} Gebäude · ${tb.toFixed(0)} Dreiecke · ${vb} Ecken · ${(tb / Math.max(1, col.bld.length / 2)).toFixed(0)} je Gebäude · ${ms0.toFixed(0)} ms${det ? ` · Details je Viertel ${dCounts.join(' / ')} = ${dCounts.reduce((a, b) => a + b, 0)}` : ''}${extra}`);
  }
}
