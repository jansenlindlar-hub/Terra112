#!/usr/bin/env node
// Kontaktbogen: setzt mehrere Bilder zu einem Raster zusammen (spart beim Ansehen Zeit und Kontext).
//   node tools/test/city/sheet.mjs <ausgabe.jpg> <spalten> <bild> [<bild> …]   (--w <Zellenbreite>, Vorgabe 390)
import { createRequire } from 'node:module';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
let sharp;
for (const base of [root, '/home/claude/lib']) { try { sharp = createRequire(join(base, 'noop.js'))('sharp'); break; } catch { /* weiter */ } }
const args = process.argv.slice(2);
let cellW = 390;
const wi = args.indexOf('--w'); if (wi >= 0) { cellW = +args[wi + 1]; args.splice(wi, 2); }
const [out, colsArg, ...files] = args;
const cols = +colsArg, rows = Math.ceil(files.length / cols);
const metas = await Promise.all(files.map((f) => sharp(f).metadata()));
const cellH = Math.round(cellW * metas[0].height / metas[0].width);
const comps = [];
for (let i = 0; i < files.length; i++) {
  const buf = await sharp(files[i]).resize(cellW, cellH, { fit: 'cover' }).toBuffer();
  const label = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cellW}" height="18"><rect width="100%" height="100%" fill="#000" fill-opacity="0.6"/><text x="4" y="13" font-size="12" font-family="sans-serif" fill="#fff">${basename(files[i]).replace(/\.[a-z]+$/, '')}</text></svg>`);
  const left = (i % cols) * cellW, top = Math.floor(i / cols) * cellH;
  comps.push({ input: buf, left, top }, { input: label, left, top });
}
await sharp({ create: { width: cols * cellW, height: rows * cellH, channels: 3, background: '#222' } }).composite(comps).jpeg({ quality: 86 }).toFile(out);
console.log(out, `${cols * cellW}×${rows * cellH}`);
