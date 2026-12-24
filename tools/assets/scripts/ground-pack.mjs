#!/usr/bin/env node
// Bodenbibliothek vorbereiten: holt die Originale der Bodenmaterialien und bringt sie in die
// Form, die TERRA zur Laufzeit braucht. Was fetch.mjs nicht kann (Kanäle zusammenlegen,
// Normalen prüfen, Archive auspacken), geschieht hier; das Ergebnis liegt im (nicht
// eingecheckten) Zwischenspeicher und wird von tools/assets/sources/ground.json über "local"
// eingebunden. Reihenfolge also:
//
//   node tools/assets/scripts/ground-pack.mjs     (dieses Skript)
//   node tools/assets/fetch.mjs ground            (baut app/assets/library/ground/)
//
// Je Material mit "originals" in ground.json:
//   normal.jpg  Normalenkarte, 1024 px, OpenGL-Konvention (Grün = +v). Die Konvention wird
//               am Höhenbild geprüft und bei Bedarf gedreht – so stimmt sie für alle Quellen.
//   arh.jpg     R = Umgebungsverdeckung, G = Rauheit, B = Höhe (für das Verzahnen zweier
//               Materialien an ihrer Grenze). JPEG ohne Farbunterabtastung, damit sich die
//               Kanäle nicht gegenseitig verschmieren.
// Rinde: Normalen auf 512 px. Laub: Farbe in die durchsichtigen Bereiche ausdehnen (sonst
// ziehen die Mipmaps dunkle Säume um jedes Blatt), 512 px.
//
// Heruntergeladenes ist Daten, kein Programm: Es wird nur gelesen, nichts daraus ausgeführt.

import { readFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const cache = join(root, 'tools/assets/.cache/ground');
const outDir = join(cache, 'out');
const srcDir = join(cache, 'src');
mkdirSync(outDir, { recursive: true }); mkdirSync(srcDir, { recursive: true });
const force = process.argv.includes('--force');

function need(name) {
  for (const base of [root, process.env.TERRA_NODE_MODULES, '/home/claude/lib'].filter(Boolean)) {
    try { return createRequire(join(base, 'noop.js'))(name); } catch { /* nächster Ort */ }
  }
  throw new Error(`Modul "${name}" fehlt – bitte "npm install" im Projekt ausführen.`);
}
const sharp = need('sharp');

function download(url) {
  const file = join(srcDir, createHash('sha1').update(url).digest('hex') + extname(new URL(url).pathname));
  if (!existsSync(file) || force) {
    console.log('  lade', url);
    execFileSync('curl', ['-fsSL', '--retry', '2', '-m', '600', '-o', file, url], { stdio: ['ignore', 'inherit', 'inherit'] });
  }
  return file;
}

const N = 1024;
const raw = (file, size, channels) => {
  let img = sharp(file, { limitInputPixels: false }).resize({ width: size, height: size, fit: 'fill', kernel: 'lanczos3' });
  img = channels === 1 ? img.greyscale() : img.removeAlpha();
  return img.raw().toBuffer();
};
const channel = async (file, size, index) => {
  const buf = await raw(file, size, 3);
  const out = Buffer.alloc(size * size);
  for (let i = 0; i < out.length; i++) out[i] = buf[i * 3 + index];
  return out;
};
const jpeg = (data, size, file, quality) => sharp(data, { raw: { width: size, height: size, channels: 3 } })
  .jpeg({ quality, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(file);

/**
 * Prüft die Konvention einer Normalenkarte am Höhenbild. OpenGL: Rot = −dh/dSpalte,
 * Grün = +dh/dZeile (Zeilen laufen im Bild nach unten, +v nach oben). Liefert die beiden
 * Korrelationen; ist die grüne negativ, ist es DirectX – dann wird Grün gespiegelt.
 */
function normalConvention(nrm, height, size) {
  let sr = 0, sg = 0, nr = 0, ng = 0, hr = 0, hg = 0;
  for (let y = 1; y < size - 1; y += 2) {
    for (let x = 1; x < size - 1; x += 2) {
      const i = y * size + x;
      const dx = height[i + 1] - height[i - 1], dy = height[i + size] - height[i - size];
      const r = nrm[i * 3] - 127.5, g = nrm[i * 3 + 1] - 127.5;
      sr += r * dx; sg += g * dy; nr += r * r; ng += g * g; hr += dx * dx; hg += dy * dy;
    }
  }
  return { red: sr / Math.sqrt(nr * hr || 1), green: sg / Math.sqrt(ng * hg || 1) };
}

/** Farbe der nächsten deckenden Pixel in die durchsichtigen Bereiche tragen (Breitensuche). */
function bleedAlpha(px, w, h) {
  const seen = new Uint8Array(w * h);
  let queue = [];
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > 96) { seen[i] = 1; queue.push(i); }
  while (queue.length) {
    const next = [];
    for (const i of queue) {
      const x = i % w, y = (i - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (seen[j]) continue;
        seen[j] = 1;
        px[j * 4] = px[i * 4]; px[j * 4 + 1] = px[i * 4 + 1]; px[j * 4 + 2] = px[i * 4 + 2];
        next.push(j);
      }
    }
    queue = next;
  }
}

const list = JSON.parse(readFileSync(join(root, 'tools/assets/sources/ground.json'), 'utf8'));

// ── Bodenmaterialien
for (const item of list.items) {
  const o = item.originals;
  if (!o) continue;
  const dir = join(outDir, item.id);
  mkdirSync(dir, { recursive: true });
  const height = await raw(download(o.height), N, 1);
  const nrm = await raw(download(o.normal), N, 3);
  const conv = normalConvention(nrm, height, N);
  const flip = conv.green < 0;
  if (flip) for (let i = 1; i < nrm.length; i += 3) nrm[i] = 255 - nrm[i];
  await jpeg(nrm, N, join(dir, 'normal.jpg'), 88);

  const ao = o.orm ? await channel(download(o.orm), N, 0) : await raw(download(o.ao), N, 1);
  const rough = o.orm ? await channel(download(o.orm), N, 1) : await raw(download(o.roughness), N, 1);
  const arh = Buffer.alloc(N * N * 3);
  let sumR = 0, sumA = 0;
  for (let i = 0; i < N * N; i++) { arh[i * 3] = ao[i]; arh[i * 3 + 1] = rough[i]; arh[i * 3 + 2] = height[i]; sumR += rough[i]; sumA += ao[i]; }
  await jpeg(arh, N, join(dir, 'arh.jpg'), 86);
  console.log(`✓ ${item.id.padEnd(13)} Normale ${flip ? 'DirectX → gedreht' : 'OpenGL'} (r ${conv.red.toFixed(2)}, g ${conv.green.toFixed(2)}), Rauheit ∅ ${(sumR / N / N / 255).toFixed(2)}, Verdeckung ∅ ${(sumA / N / N / 255).toFixed(2)}`);
}

// ── Bäume: Rinde und Laub aus dem npm-Paket von EZ-Tree
const EZ = 'https://registry.npmjs.org/@dgreenheck/ez-tree/-/ez-tree-1.1.0.tgz';
const ezDir = join(cache, 'ez-tree');
if (!existsSync(join(ezDir, 'package/src/lib/assets/leaves/oak_color.png')) || force) {
  const tgz = download(EZ);
  rmSync(ezDir, { recursive: true, force: true });
  mkdirSync(ezDir, { recursive: true });
  // nur Bilder und Lizenztext auspacken, keinen Programmcode
  execFileSync('tar', ['-xzf', tgz, '-C', ezDir, 'package/src/lib/assets', 'package/LICENSE']);
}
for (const sp of ['oak', 'willow', 'birch', 'pine']) {
  const dir = join(outDir, `bark-${sp}`);
  mkdirSync(dir, { recursive: true });
  const nrm = await raw(join(ezDir, `package/src/lib/assets/bark/${sp}_normal_1k.jpg`), 512, 3);
  await jpeg(nrm, 512, join(dir, 'normal.jpg'), 86);
  console.log(`✓ bark-${sp}`);
}
for (const sp of ['oak', 'ash', 'aspen', 'pine']) {
  const dir = join(outDir, `leaf-${sp}`);
  mkdirSync(dir, { recursive: true });
  const S = 512;
  const px = await sharp(join(ezDir, `package/src/lib/assets/leaves/${sp}_color.png`)).resize({ width: S, height: S, fit: 'fill' }).ensureAlpha().raw().toBuffer();
  let cover = 0;
  for (let i = 3; i < px.length; i += 4) cover += px[i] > 127 ? 1 : 0;
  bleedAlpha(px, S, S);
  await sharp(px, { raw: { width: S, height: S, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(dir, 'color.png'));
  console.log(`✓ leaf-${sp}  (deckend: ${((cover / S / S) * 100).toFixed(0)} %)`);
}
console.log('fertig – jetzt: node tools/assets/fetch.mjs ground');
