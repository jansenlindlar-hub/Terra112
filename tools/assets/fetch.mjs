#!/usr/bin/env node
// Bibliothek bauen: lädt frei lizenzierte Fotos, Materialien und Modelle aus ihren
// Originalquellen, bringt Bilder auf die gewünschte Größe und legt alles mit Herkunft und
// Lizenz unter app/assets/library/<bereich>/ ab. Jede Datei der Bibliothek ist so nachvollziehbar.
//
//   node tools/assets/fetch.mjs <bereich> [--only <id>] [--force]
//
// Quellenliste: tools/assets/sources/<bereich>.json
//   { "area": "ground", "items": [ {
//       "id": "asphalt-01", "kind": "material" | "texture" | "model" | "data",
//       "title": "…", "license": "CC0-1.0", "author": "…", "source": "https://… (Seite des Werks)", "note": "…",
//       "files": [ { "slot": "color", "as": "color.jpg", "url": "https://…" | "local": "pfad/relativ/zum/projekt",
//                    "resize": 1024, "format": "jpg", "quality": 86 } ]
//   } ] }
// Ergebnis: app/assets/library/<bereich>/<id>/<as> und app/assets/library/<bereich>/manifest.json

import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [area, ...flags] = process.argv.slice(2);
if (!area) { console.error('Aufruf: node tools/assets/fetch.mjs <bereich> [--only <id>] [--force]'); process.exit(1); }
const only = flags.includes('--only') ? flags[flags.indexOf('--only') + 1] : null;
const force = flags.includes('--force');

// Nur Lizenzen, die Weitergabe und kommerzielle Nutzung erlauben.
const ALLOWED = /^(CC0-1\.0|PD|PD-NASA|PD-USGov|CC-BY-[34]\.0|CC-BY-SA-4\.0|MIT|BSD-[23]-Clause|Apache-2\.0|OFL-1\.1)$/;
const IMAGE = /\.(jpe?g|png|webp|tga|tiff?|bmp|gif)$/i;

function need(name) {
  for (const base of [root, process.env.TERRA_NODE_MODULES, '/home/claude/lib'].filter(Boolean)) {
    try { return createRequire(join(base, 'noop.js'))(name); } catch { /* nächster Ort */ }
  }
  throw new Error(`Modul "${name}" fehlt – bitte "npm install" im Projekt ausführen.`);
}

const list = JSON.parse(readFileSync(join(root, 'tools/assets/sources', `${area}.json`), 'utf8'));
const outDir = join(root, 'app/assets/library', area);
const cacheDir = join(root, 'tools/assets/.cache');
mkdirSync(outDir, { recursive: true }); mkdirSync(cacheDir, { recursive: true });

function download(url) {
  const file = join(cacheDir, createHash('sha1').update(url).digest('hex') + extname(new URL(url).pathname));
  if (!existsSync(file) || force) {
    console.log('  lade', url);
    execFileSync('curl', ['-fsSL', '--retry', '2', '-m', '600', '-o', file, url], { stdio: ['ignore', 'inherit', 'inherit'] });
  }
  return file;
}

const manifest = { area, items: [] };
let total = 0;
for (const item of list.items) {
  for (const f of ['id', 'kind', 'title', 'license', 'author', 'source']) if (!item[f]) throw new Error(`${item.id || '?'}: Feld "${f}" fehlt`);
  if (!ALLOWED.test(item.license)) throw new Error(`${item.id}: Lizenz "${item.license}" ist nicht zugelassen`);
  const entry = { id: item.id, kind: item.kind, title: item.title, license: item.license, author: item.author, source: item.source, files: {} };
  if (item.note) entry.note = item.note;
  if (item.meta) entry.meta = item.meta;
  mkdirSync(join(outDir, item.id), { recursive: true });
  for (const f of item.files) {
    const slot = f.slot || f.as.replace(/\.[^.]+$/, '');
    const target = join(outDir, item.id, f.as);
    const rel = `${item.id}/${f.as}`;
    if (!only || only === item.id || !existsSync(target)) {
      const input = f.url ? download(f.url) : join(root, f.local);
      if ((f.resize || f.format) && IMAGE.test(input)) {
        const sharp = need('sharp');
        let img = sharp(input, { limitInputPixels: false });
        if (f.resize) img = img.resize({ width: f.resize, height: f.resize, fit: 'inside', withoutEnlargement: true });
        const fmt = (f.format || extname(f.as).slice(1)).replace('jpg', 'jpeg');
        await img.toFormat(fmt, { quality: f.quality || 86, mozjpeg: true }).toFile(target);
      } else copyFileSync(input, target);
    }
    const bytes = statSync(target).size;
    total += bytes;
    entry.files[slot] = { path: rel, bytes };
    if (IMAGE.test(target)) {
      try { const m = await need('sharp')(target, { limitInputPixels: false }).metadata(); entry.files[slot].width = m.width; entry.files[slot].height = m.height; } catch { /* ohne Maße */ }
    }
  }
  manifest.items.push(entry);
  console.log(`✓ ${item.id}  (${item.license}, ${item.author})`);
}
manifest.items.sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`${area}: ${manifest.items.length} Einträge, ${(total / 1048576).toFixed(1)} MB → app/assets/library/${area}/`);
