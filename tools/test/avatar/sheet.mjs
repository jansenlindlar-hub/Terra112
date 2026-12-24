#!/usr/bin/env node
// Kontaktbogen: setzt mehrere Bilder zu einem Raster zusammen (spart beim Ansehen Zeit und Kontext).
//   node tools/test/avatar/sheet.mjs <ziel.jpg> [--cols N] [--w Breite je Bild] [--label] <bild> …
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';

function need(name) {
  for (const base of [process.cwd(), process.env.TERRA_NODE_MODULES, '/home/claude/lib'].filter(Boolean)) {
    try { return createRequire(join(base, 'noop.js'))(name); } catch { /* nächster Ort */ }
  }
  throw new Error(`Modul "${name}" fehlt`);
}
const sharp = need('sharp');
const args = process.argv.slice(2);
const out = args.shift();
let cols = 0, w = 320, label = false, crop = null;
const files = [];
while (args.length) {
  const a = args.shift();
  if (a === '--cols') cols = +args.shift();
  else if (a === '--w') w = +args.shift();
  else if (a === '--label') label = true;
  else if (a === '--crop') crop = args.shift().split(',').map(Number); // links,oben,breite,höhe (Anteile 0…1)
  else files.push(a);
}
if (!out || !files.length) { console.error('Aufruf: sheet.mjs <ziel.jpg> [--cols N] [--w px] [--label] [--crop l,o,b,h] <bild> …'); process.exit(1); }
if (!cols) cols = Math.ceil(Math.sqrt(files.length));
const tiles = [];
let h = 0;
for (const f of files) {
  let img = sharp(f);
  const m = await img.metadata();
  if (crop) img = img.extract({ left: Math.round(crop[0] * m.width), top: Math.round(crop[1] * m.height), width: Math.round(crop[2] * m.width), height: Math.round(crop[3] * m.height) });
  const buf = await img.resize({ width: w }).flatten({ background: '#808080' }).jpeg({ quality: 88 }).toBuffer();
  const mm = await sharp(buf).metadata();
  h = Math.max(h, mm.height);
  tiles.push({ buf, name: basename(f).replace(/\.[^.]+$/, '') });
}
const rows = Math.ceil(tiles.length / cols);
const composite = [];
tiles.forEach((t, i) => {
  const left = (i % cols) * w, top = Math.floor(i / cols) * h;
  composite.push({ input: t.buf, left, top });
  if (label) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="22"><rect width="100%" height="100%" fill="rgba(0,0,0,0.6)"/><text x="5" y="16" font-family="sans-serif" font-size="14" fill="#fff">${t.name.replace(/[<&>]/g, '')}</text></svg>`;
    composite.push({ input: Buffer.from(svg), left, top });
  }
});
await sharp({ create: { width: cols * w, height: rows * h, channels: 3, background: '#202428' } }).composite(composite).jpeg({ quality: 86 }).toFile(out);
console.log(`${out}: ${tiles.length} Bilder, ${cols * w}×${rows * h}`);
