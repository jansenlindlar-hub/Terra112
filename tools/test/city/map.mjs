#!/usr/bin/env node
// Lageplan fürs Prüfen: zeichnet die Kartendaten rund um einen Ankunftsort in lokalen Metern
// (x Ost, z Süd – dieselben Zahlen wie view(x, z, …) im Testwerkzeug) als PNG. So findet man
// Brücken, Tramgleise, Kreuzungen und Gassen, ohne im langsamen Browser zu suchen.
//
//   node tools/test/city/map.mjs <ausgabe.png> [lat,lon] [halbe Kantenlänge in m] [Pixel]
//
// Farben: Gebäude grau · Wasser blau · Straßen nach Klasse (dunkel = groß) · Tram rot ·
// Brücken violett umrandet · Bahn schwarz gestrichelt · Fußwege ocker · Haltestellen/Poller als Punkte.

import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeMVT } from '../../../app/src/data/mvt.js';
import { GeoFrame } from '../../../app/src/geo/frame.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const [out, at = '47.3703,8.5446', halfArg = '500', pxArg = '1400'] = process.argv.slice(2);
if (!out) { console.error('Aufruf: node tools/test/city/map.mjs <ausgabe.png> [lat,lon] [halb] [px]'); process.exit(1); }
const [lat, lon] = at.split(',').map(Number), half = +halfArg, px = +pxArg;
const frame = new GeoFrame(lat, lon), Z = 14, T = frame.tileSize(Z);
const s = px / (2 * half), X = (x) => ((x + half) * s).toFixed(1), Y = (z) => ((z + half) * s).toFixed(1);
let sharp;
for (const base of [root, '/home/claude/lib']) { try { sharp = createRequire(join(base, 'noop.js'))('sharp'); break; } catch { /* weiter */ } }

const c0 = frame.tileAtLocal(-half, -half, Z), c1 = frame.tileAtLocal(half, half, Z);
const parts = { water: [], bridgeArea: [], bld: [], road: [], tram: [], rail: [], bridge: [], poi: [], text: [] };
const ROAD = { motorway: ['#333', 16], trunk: ['#444', 13], primary: ['#555', 11], secondary: ['#777', 9.5], tertiary: ['#999', 8], minor: ['#bbb', 6.5], service: ['#d2d2d2', 4] };
for (let ty = c0.y; ty <= c1.y; ty++) for (let tx = c0.x; tx <= c1.x; tx++) {
  const file = join(root, `app/packs/zurich/v/${Z}/${tx}/${ty}.pbf`);
  if (!existsSync(file)) continue;
  let buf = readFileSync(file);
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  const L = decodeMVT(buf), o = frame.tileOrigin(Z, tx, ty);
  const path = (ring, k, close) => { let d = ''; for (let i = 0; i < ring.length; i += 2) d += `${i ? 'L' : 'M'}${X(o.x + ring[i] * k)} ${Y(o.z + ring[i + 1] * k)}`; return d + (close ? 'Z' : ''); };
  for (const f of L.water?.features || []) if (f.type === 3) parts.water.push(`<path d="${f.geom.map((r) => path(r, T / L.water.extent, true)).join('')}" fill="#9cc7e6" fill-rule="evenodd"/>`);
  for (const f of L.building?.features || []) if (f.type === 3) parts.bld.push(`<path d="${f.geom.map((r) => path(r, T / L.building.extent, true)).join('')}" fill="${(+f.props.render_height || 0) > 40 ? '#b78' : '#cfc9bd'}" stroke="#8a8377" stroke-width="0.5" fill-rule="evenodd"/>`);
  const tr = L.transportation;
  for (const f of tr?.features || []) {
    const p = f.props, k = T / tr.extent;
    if (f.type === 3) { if (p.class === 'bridge' || p.brunnel === 'bridge') parts.bridgeArea.push(`<path d="${f.geom.map((r) => path(r, k, true)).join('')}" fill="#e6d4f2" stroke="#9050c0" stroke-width="1"/>`); continue; }
    if (f.type !== 2 || p.brunnel === 'tunnel') continue;
    for (const line of f.geom) {
      const d = path(line, k, false);
      if (p.class === 'transit' && p.subclass === 'tram') parts.tram.push(`<path d="${d}" fill="none" stroke="#e02020" stroke-width="1.6"/>`);
      else if (p.class === 'rail') parts.rail.push(`<path d="${d}" fill="none" stroke="#000" stroke-width="1.4" stroke-dasharray="6 4"/>`);
      else if (ROAD[p.class]) {
        const [col, w] = ROAD[p.class];
        if (p.brunnel === 'bridge') parts.bridge.push(`<path d="${d}" fill="none" stroke="#9050c0" stroke-width="${(w * s + 4).toFixed(1)}" stroke-linecap="butt"/>`);
        parts.road.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${Math.max(1, w * s).toFixed(1)}" stroke-linecap="round"/>`);
      } else if (p.class === 'path') {
        if (p.brunnel === 'bridge') parts.bridge.push(`<path d="${d}" fill="none" stroke="#c080e0" stroke-width="5"/>`);
        parts.road.push(`<path d="${d}" fill="none" stroke="${p.subclass === 'steps' ? '#d08030' : '#e0b070'}" stroke-width="${p.subclass === 'pedestrian' ? 3 : 1.5}"/>`);
      }
    }
  }
  for (const f of L.poi?.features || []) {
    const c = f.props.class, k = T / L.poi.extent, x = X(o.x + f.geom[0] * k), y = Y(o.z + f.geom[1] * k);
    const col = c === 'bus' ? '#1070e0' : c === 'railway' ? '#e02020' : c === 'bollard' ? '#404040' : null;
    if (col) parts.poi.push(`<circle cx="${x}" cy="${y}" r="3" fill="${col}"/>`);
  }
}
let grid = '';
const step = half > 800 ? 200 : half > 300 ? 100 : 50;
for (let v = Math.ceil(-half / step) * step; v <= half; v += step) {
  grid += `<path d="M${X(v)} 0V${px}M0 ${Y(v)}H${px}" stroke="${v === 0 ? '#d00' : '#000'}" stroke-opacity="${v === 0 ? 0.5 : 0.18}" stroke-width="1"/>`;
  grid += `<text x="${X(v)}" y="12" font-size="11" fill="#000" text-anchor="middle">${v}</text><text x="2" y="${Y(v)}" font-size="11" fill="#000" dy="4">${v}</text>`;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" font-family="sans-serif"><rect width="100%" height="100%" fill="#f4f1e8"/>${parts.water.join('')}${parts.bridgeArea.join('')}${parts.bridge.join('')}${parts.road.join('')}${parts.rail.join('')}${parts.bld.join('')}${parts.tram.join('')}${parts.poi.join('')}${grid}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(out);
console.log(out, `· Mitte ${lat},${lon} · ±${half} m · Raster ${step} m`);
