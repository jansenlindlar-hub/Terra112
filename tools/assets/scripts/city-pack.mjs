#!/usr/bin/env node
// Stadt-Materialien aufbereiten: macht aus den Originalbildern (Farbe, Normale, ORM) die zwei Bilder,
// die TERRA je Material lädt – und nur diese:
//   color.jpg  Farbe, kanalweise auf mittleres Grau normiert (Mittelwert 0,4 linear), Verdeckung (AO)
//              anteilig eingerechnet. Im Shader gilt  Albedo = Bild · Gebäudefarbe / 0,4 – so lässt sich
//              jedes Material tönen, und ohne Tönung (Gebäudefarbe = Mittelwert des Fotos) erscheint
//              es in seinen echten Farben. Die Mittelwerte stehen danach in docs/city.md und palette.js.
//   nr.jpg     R, G = Normale (x nach rechts, y nach oben, OpenGL-Konvention), B = Rauheit
// Für Fotos ohne Normalen-/Rauheitsbild (Texturbibliothek des OSM-Wikis) werden beide aus der
// Helligkeit geschätzt (im Eintrag als "bump"/"rough" sichtbar – also erzeugt, nicht gemessen).
//
//   node tools/assets/scripts/city-pack.mjs [--only <id>] [--force]
//   danach:  node tools/assets/fetch.mjs city
//
// Rezepte stehen je Eintrag unter "pack" in tools/assets/sources/city.json:
//   { "color": URL, "normal": URL?, "orm": URL?, "px": 1024, "tile": [nx, ny]?, "vary": 0.08?,
//     "bump": Stärke? (negativ = dunkel ist erhaben), "rough": [Mittel, Kontrast]?, "ao": 0.6?, "desat": 0?,
//     "target": 0.4? (Mittelwert nach der Normierung – kleiner, wenn helle Fugen sonst abgeschnitten würden) }
// Ergebnis: tools/assets/.cache/city/<id>/{color,nr}.jpg und dieselben in halber Kantenlänge
// ({color,nr}-512.jpg, für die Stufe "medium") – fetch.mjs kopiert sie über "local".

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const flags = process.argv.slice(2);
const only = flags.includes('--only') ? flags[flags.indexOf('--only') + 1] : null;
const force = flags.includes('--force');
const TARGET = 0.4; // linearer Mittelwert je Kanal nach der Normierung (je Eintrag über "target" änderbar; meta.gain = 1 / target)

function need(name) {
  for (const base of [root, process.env.TERRA_NODE_MODULES, '/home/claude/lib'].filter(Boolean)) {
    try { return createRequire(join(base, 'noop.js'))(name); } catch { /* nächster Ort */ }
  }
  throw new Error(`Modul "${name}" fehlt – bitte "npm install" im Projekt ausführen.`);
}
const sharp = need('sharp');
const cacheDir = join(root, 'tools/assets/.cache');
mkdirSync(cacheDir, { recursive: true });

function download(url) {
  // gleiche Ablage wie fetch.mjs: ein Original wird nur einmal geholt
  const file = join(cacheDir, createHash('sha1').update(url).digest('hex') + extname(new URL(url).pathname));
  if (!existsSync(file) || force) {
    console.log('  lade', url);
    execFileSync('curl', ['-fsSL', '--retry', '2', '-m', '600', '-o', file, url], { stdio: ['ignore', 'inherit', 'inherit'] });
  }
  return file;
}

const toLin = new Float32Array(256);
for (let i = 0; i < 256; i++) { const s = i / 255; toLin[i] = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }
const toSrgb = (v) => { v = v < 0 ? 0 : v > 1 ? 1 : v; return Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255); };

/** Bild als RGB-Rohdaten in gewünschter Größe; tile = [nx, ny] kachelt das Original vorher. */
async function load(url, w, h, tile) {
  let img = sharp(download(url), { limitInputPixels: false }).removeAlpha().toColourspace('srgb');
  if (tile && (tile[0] > 1 || tile[1] > 1)) {
    const meta = await sharp(download(url)).metadata();
    const one = await img.raw().toBuffer();
    const W = meta.width * tile[0], H = meta.height * tile[1], big = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const s = ((y % meta.height) * meta.width + (x % meta.width)) * 3, d = (y * W + x) * 3;
      big[d] = one[s]; big[d + 1] = one[s + 1]; big[d + 2] = one[s + 2];
    }
    img = sharp(big, { raw: { width: W, height: H, channels: 3 } });
  }
  return img.resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer();
}

/** Kachelbares, weiches Rauschen (Periode = ganzes Bild), Werte −1 … 1. */
function tileNoise(w, h, cells, seed) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = rnd() * 2 - 1;
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = (x / w) * cells, fy = (y / h) * cells, x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0, ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
    const x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
    out[y * w + x] = (g[y0 * cells + x0] * (1 - ux) + g[y0 * cells + x1] * ux) * (1 - uy) + (g[y1 * cells + x0] * (1 - ux) + g[y1 * cells + x1] * ux) * uy;
  }
  return out;
}

const list = JSON.parse(readFileSync(join(root, 'tools/assets/sources/city.json'), 'utf8'));
const stats = {};
for (const item of list.items) {
  const p = item.pack;
  if (!p || (only && only !== item.id)) continue;
  const px = p.px || 1024, n = px * px;
  const outDir = join(cacheDir, 'city', item.id);
  mkdirSync(outDir, { recursive: true });

  // ── Farbe: linear rechnen, Verdeckung einrechnen, je Kanal auf TARGET normieren
  const src = await load(p.color, px, px, p.tile);
  const orm = p.orm ? await load(p.orm, px, px, p.tile) : null;
  const lin = new Float32Array(n * 3);
  const mean = [0, 0, 0];
  const aoK = p.ao ?? 0.6;
  for (let i = 0; i < n; i++) {
    const ao = orm ? 1 - aoK * (1 - orm[i * 3] / 255) : 1;
    for (let c = 0; c < 3; c++) { const v = toLin[src[i * 3 + c]] * ao; lin[i * 3 + c] = v; mean[c] += v; }
  }
  for (let c = 0; c < 3; c++) mean[c] /= n;
  const vary = p.vary ? tileNoise(px, px, 5, 977 + item.id.length * 131) : null;
  const desat = p.desat || 0;
  const color = Buffer.alloc(n * 3), target = p.target || TARGET;
  let clipped = 0;
  for (let i = 0; i < n; i++) {
    let r = (lin[i * 3] / mean[0]) * target, g = (lin[i * 3 + 1] / mean[1]) * target, b = (lin[i * 3 + 2] / mean[2]) * target;
    if (desat) { const l = 0.2126 * r + 0.7152 * g + 0.0722 * b; r += (l - r) * desat; g += (l - g) * desat; b += (l - b) * desat; }
    if (vary) { const k = 1 + vary[i] * p.vary; r *= k; g *= k; b *= k; }
    if (r > 1 || g > 1 || b > 1) clipped++;
    color[i * 3] = toSrgb(r); color[i * 3 + 1] = toSrgb(g); color[i * 3 + 2] = toSrgb(b);
  }
  await sharp(color, { raw: { width: px, height: px, channels: 3 } }).jpeg({ quality: p.quality || 86, mozjpeg: true }).toFile(join(outDir, 'color.jpg'));
  // halbe Kantenlänge für die Stufe "medium" (Telefon): ein Viertel der Datenmenge, kein Verkleinern im Gerät
  await sharp(color, { raw: { width: px, height: px, channels: 3 } }).resize(px / 2, px / 2, { kernel: 'lanczos3' }).jpeg({ quality: p.quality || 86, mozjpeg: true }).toFile(join(outDir, 'color-512.jpg'));

  // ── Normale + Rauheit
  const nr = Buffer.alloc(n * 3);
  let roughMean = 0;
  if (p.normal) {
    const nm = await load(p.normal, px, px, p.tile);
    for (let i = 0; i < n; i++) { nr[i * 3] = nm[i * 3]; nr[i * 3 + 1] = nm[i * 3 + 1]; }
  } else {
    // Höhe aus der Helligkeit (leicht geglättet), Normale aus den Differenzen – mit Umlauf, damit es kachelt
    const hgt = new Float32Array(n), sm = new Float32Array(n);
    for (let i = 0; i < n; i++) hgt[i] = (0.2126 * src[i * 3] + 0.7152 * src[i * 3 + 1] + 0.0722 * src[i * 3 + 2]) / 255;
    const at = (a, x, y) => a[((y + px) % px) * px + ((x + px) % px)];
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
      sm[y * px + x] = (at(hgt, x, y) * 4 + (at(hgt, x - 1, y) + at(hgt, x + 1, y) + at(hgt, x, y - 1) + at(hgt, x, y + 1)) * 2
        + at(hgt, x - 1, y - 1) + at(hgt, x + 1, y - 1) + at(hgt, x - 1, y + 1) + at(hgt, x + 1, y + 1)) / 16;
    }
    const k = (p.bump ?? 2) * (px / 512);
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
      const dx = (at(sm, x + 1, y) - at(sm, x - 1, y)) * k, dy = (at(sm, x, y + 1) - at(sm, x, y - 1)) * k;
      const l = Math.hypot(dx, dy, 1), i = (y * px + x) * 3;
      nr[i] = Math.round((-dx / l) * 127.5 + 127.5); nr[i + 1] = Math.round((dy / l) * 127.5 + 127.5);
    }
  }
  const rm = p.rough || [0.8, 0.25];
  let lumMean = 0;
  if (!orm) { for (let i = 0; i < n; i++) lumMean += src[i * 3 + 1] / 255; lumMean /= n; }
  for (let i = 0; i < n; i++) {
    // ohne Rauheitsbild: dunkle Stellen (Fugen, Poren) etwas rauer als helle
    const r = orm ? orm[i * 3 + 1] : Math.max(0.05, Math.min(1, rm[0] - (src[i * 3 + 1] / 255 - lumMean) * rm[1])) * 255;
    nr[i * 3 + 2] = Math.round(r); roughMean += r / 255;
  }
  await sharp(nr, { raw: { width: px, height: px, channels: 3 } }).jpeg({ quality: p.nrQuality || 88, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(join(outDir, 'nr.jpg'));
  await sharp(nr, { raw: { width: px, height: px, channels: 3 } }).resize(px / 2, px / 2, { kernel: 'lanczos3' }).jpeg({ quality: p.nrQuality || 88, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(join(outDir, 'nr-512.jpg'));

  let metal = 0;
  if (orm) { for (let i = 0; i < n; i++) metal += orm[i * 3 + 2] / 255; metal /= n; }
  const hex = '#' + mean.map((v) => toSrgb(v).toString(16).padStart(2, '0')).join('');
  stats[item.id] = { mean: hex, rough: +(roughMean / n).toFixed(2), metal: +metal.toFixed(2), clipped: +((clipped / n) * 100).toFixed(2) };
  if (clipped / n > 0.01) console.warn(`  ! ${item.id}: ${((clipped / n) * 100).toFixed(1)} % der Bildpunkte abgeschnitten – "target" senken`);
  if (Math.abs((item.meta?.gain || 2.5) - 1 / target) > 0.01) console.warn(`  ! ${item.id}: meta.gain sollte ${(1 / target).toFixed(3)} sein`);
  console.log(`✓ ${item.id.padEnd(18)} Mittel ${hex}  Rauheit ${(roughMean / n).toFixed(2)}  Metall ${metal.toFixed(2)}  beschnitten ${((clipped / n) * 100).toFixed(2)} %`);
}
if (!only) writeFileSync(join(cacheDir, 'city', 'stats.json'), JSON.stringify(stats, null, 1));
