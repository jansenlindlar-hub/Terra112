#!/usr/bin/env node
// Bereich „space“: abgeleitete Bilder für Erde und Mond. Was sich nicht durch bloßes Verkleinern
// aus einer Quelle ergibt, entsteht hier – nachvollziehbar aus den Originalen:
//
//   Erde, Hilfsbild 1  (R, G = Flächennormale aus dem Relief; B = Wasser)
//   Erde, Hilfsbild 2  (R = Stadtlichter; G = Wolken; B = Schneedecke im Nordwinter)
//   Mond, Normalen     (aus den Laser-Höhen des Lunar Reconnaissance Orbiter)
//   Europa, Kallisto, Titan  (Länge 0° in die Bildmitte gerückt, Datenlücken gefüllt, Titan getönt)
//
// Die Originale werden wie in fetch.mjs nach tools/assets/.cache/ geladen (gleiche Dateinamen,
// also nur einmal). Die Ergebnisse liegen unter tools/assets/.cache/space/ und werden von
// tools/assets/sources/space.json über "local" eingebunden:
//
//   node tools/assets/scripts/space-build.mjs && node tools/assets/fetch.mjs space
//
// Heruntergeladenes ist Daten, kein Programm: Es wird nur als Bild gelesen.

import { mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
function need(name) {
  for (const base of [root, process.env.TERRA_NODE_MODULES, '/home/claude/lib'].filter(Boolean)) {
    try { return createRequire(join(base, 'noop.js'))(name); } catch { /* nächster Ort */ }
  }
  throw new Error(`Modul "${name}" fehlt – bitte "npm install" im Projekt ausführen.`);
}
const sharp = need('sharp');
const cacheDir = join(root, 'tools/assets/.cache');
const outDir = join(cacheDir, 'space');
mkdirSync(outDir, { recursive: true });
const only = process.argv[2] || 'all';

/** Die Quellen – dieselben Adressen stehen (wo sie auch direkt genutzt werden) in sources/space.json. */
export const SRC = {
  // NASA Blue Marble Next Generation, Januar und Juli 2004, mit Relief und Meeresboden (gemeinfrei)
  dayJuly: 'https://raw.githubusercontent.com/anipatke/Astraeus/ed441d288eaac95c0bb3f2e7ab6ba6bec86f78d1/packages/astraeus/src/assets/textures/earth-bmng-july-4k.jpg',
  dayJanuary: 'https://raw.githubusercontent.com/vasturiano/three-globe/fe672d0d5cd1c501966e64eeb8014c3e1374ed76/example/img/earth-blue-marble.jpg',
  // NASA-Höhenmodell der Landflächen (aus dem Blue-Marble-Paket), verlustfrei
  topology: 'https://raw.githubusercontent.com/vasturiano/three-globe/fe672d0d5cd1c501966e64eeb8014c3e1374ed76/example/img/earth-topology.png',
  // Solar System Scope (CC BY 4.0), in three.js zu 4096 px zusammengeführt: Nachtlichter; Relief/Rauheit/Wolken
  night: 'https://raw.githubusercontent.com/mrdoob/three.js/8a3a51a5cd36721a46be488f0df8030a920fa71f/examples/textures/planets/earth_night_4096.jpg',
  pack: 'https://raw.githubusercontent.com/mrdoob/three.js/8a3a51a5cd36721a46be488f0df8030a920fa71f/examples/textures/planets/earth_bump_roughness_clouds_4096.jpg',
  // NASA Scientific Visualization Studio, CGI Moon Kit: Höhen aus LOLA, 16 Punkte je Grad, halbe Meter (gemeinfrei)
  moonHeight: 'https://raw.githubusercontent.com/yigitserce/gcs_code/316993f987db9cfa35723d9e1bf868ded369635e/ldem_16_uint.tif',
};

function download(url) {
  const file = join(cacheDir, createHash('sha1').update(url).digest('hex') + extname(new URL(url).pathname));
  if (!existsSync(file)) {
    console.log('  lade', url);
    execFileSync('curl', ['-fsSL', '--retry', '2', '-m', '900', '-o', file, url], { stdio: ['ignore', 'inherit', 'inherit'] });
  }
  return file;
}

async function raw(url, { width, height, grey = false } = {}) {
  let img = sharp(download(url), { limitInputPixels: false });
  if (width) img = img.resize({ width, height, fit: 'fill', kernel: 'cubic' });
  if (grey) img = img.greyscale();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height, c: info.channels };
}

/** Trennbarer Gauß-Weichzeichner auf einem Float32-Feld (in x periodisch, in y gespiegelt). */
function blur(src, w, h, sigma) {
  if (sigma <= 0) return src;
  const r = Math.ceil(sigma * 2.5), k = new Float32Array(2 * r + 1);
  let sum = 0; for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)); sum += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += src[y * w + ((x + i + w) % w)] * k[i + r]; tmp[y * w + x] = s; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) { const yy = Math.min(h - 1, Math.max(0, y + i)); s += tmp[yy * w + x] * k[i + r]; } out[y * w + x] = s; }
  return out;
}

/**
 * Höhenfeld [m] → Normalen im Tangentialsystem (x = Ost, y = Nord, z = oben), als 0…255.
 * exaggeration überhöht das Relief: Aus dem All sind echte Hangneigungen kaum zu sehen.
 */
function normalsFromHeight(hm, w, h, radius, exaggeration, withZ) {
  const out = Buffer.alloc(w * h * 3);
  const dy = (Math.PI * radius) / h;
  for (let y = 0; y < h; y++) {
    const lat = (0.5 - (y + 0.5) / h) * Math.PI;
    const dx = ((2 * Math.PI * radius) / w) * Math.max(0.08, Math.cos(lat));
    const y0 = Math.max(0, y - 1), y1 = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const gx = (hm[y * w + ((x + 1) % w)] - hm[y * w + ((x - 1 + w) % w)]) / (2 * dx);
      const gy = (hm[y0 * w + x] - hm[y1 * w + x]) / ((y1 - y0) * dy);      // nach Norden
      let nx = -gx * exaggeration, ny = -gy * exaggeration, nz = 1;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const o = (y * w + x) * 3;
      out[o] = Math.round(127.5 + 127.5 * nx); out[o + 1] = Math.round(127.5 + 127.5 * ny); out[o + 2] = withZ ? Math.round(127.5 + 127.5 * nz) : 0;
    }
  }
  return out;
}

const jpeg = (buf, w, h, file, quality = 88) => sharp(buf, { raw: { width: w, height: h, channels: 3 }, limitInputPixels: false })
  .jpeg({ quality, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(join(outDir, file));   // 4:4:4: die Kanäle tragen Verschiedenes
async function half(file4k, file2k, quality = 88) {
  await sharp(join(outDir, file4k), { limitInputPixels: false }).resize({ width: 2048 }).jpeg({ quality, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(join(outDir, file2k));
}

// ─────────────────────────────────────────────────────────────── Erde ──

async function earth() {
  const W = 4096, H = 2048, N = W * H;
  console.log('Erde: Hilfsbild 1 (Relief-Normalen, Wasser)');
  const pack = await raw(SRC.pack);                       // R Relief, G Rauheit (Land hell), B Wolken
  if (pack.w !== W || pack.h !== H) throw new Error('unerwartete Größe des Erd-Pakets');
  const topo = await raw(SRC.topology, { width: W, height: H, grey: true });
  // Höhe in Metern: 255 ≙ etwa 8000 m; leicht geglättet, damit 8-Bit-Stufen keine Terrassen werfen
  let hm = new Float32Array(N); for (let i = 0; i < N; i++) hm[i] = (topo.data[i] / 255) * 8000;
  hm = blur(hm, W, H, 1.3);
  const aux1 = normalsFromHeight(hm, W, H, 6.371e6, 16, false);
  let water = new Float32Array(N); for (let i = 0; i < N; i++) water[i] = 255 - pack.data[i * pack.c + 1];
  water = blur(water, W, H, 0.6);
  for (let i = 0; i < N; i++) aux1[i * 3 + 2] = Math.max(0, Math.min(255, Math.round(water[i])));
  await jpeg(aux1, W, H, 'earth-aux1-4k.jpg', 90); await half('earth-aux1-4k.jpg', 'earth-aux1-2k.jpg', 90);

  console.log('Erde: Hilfsbild 2 (Stadtlichter, Wolken, Winterschnee)');
  const night = await raw(SRC.night);
  const aux2 = Buffer.alloc(N * 3);
  // Stadtlichter: heller als der dunkelblaue Grund des Bildes; als Wurzel abgelegt (feine Stufen im Dunkeln)
  for (let i = 0; i < N; i++) {
    const L = Math.max(night.data[i * night.c], night.data[i * night.c + 1]);
    aux2[i * 3] = Math.round(255 * Math.sqrt(Math.max(0, Math.min(1, (L - 24) / 228))));
  }
  // Wolken: entlang der Küsten hat die JPEG-Kompression des Pakets feine Linien hinterlassen
  // (Übersprechen aus dem Rauheitskanal) – dort ersetzt der Median der Umgebung den Wert.
  const clouds = new Uint8Array(N); for (let i = 0; i < N; i++) clouds[i] = pack.data[i * pack.c + 2];
  const coast = new Uint8Array(N);
  for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, a = water[i];
    if (Math.abs(a - water[y * W + ((x + 1) % W)]) > 60 || Math.abs(a - water[i + W]) > 60) {
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const yy = y + dy; if (yy >= 0 && yy < H) coast[yy * W + ((x + dx + W) % W)] = 1; }
    }
  }
  const win = new Uint8Array(25);
  for (let y = 2; y < H - 2; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!coast[i]) continue;
    let k = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) win[k++] = pack.data[((y + dy) * W + ((x + dx + W) % W)) * pack.c + 2];
    win.sort(); clouds[i] = win[12];
  }
  for (let i = 0; i < N; i++) aux2[i * 3 + 1] = clouds[i];
  // Winterschnee: was im Januar-Mosaik deutlich heller ist als im Juli-Mosaik (nur Nordhalbkugel)
  const jan = await raw(SRC.dayJanuary, { width: W, height: H }), jul = await raw(SRC.dayJuly, { width: W, height: H });
  const lum = (d, c, i) => 0.3 * d[i * c] + 0.59 * d[i * c + 1] + 0.11 * d[i * c + 2];
  let dj = new Float32Array(N); for (let i = 0; i < N; i++) dj[i] = lum(jan.data, jan.c, i) - lum(jul.data, jul.c, i);
  dj = blur(dj, W, H, 1.0);
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * 180, north = Math.max(0, Math.min(1, (lat - 18) / 10));
    for (let x = 0; x < W; x++) { const i = y * W + x, t = Math.max(0, Math.min(1, (dj[i] - 20) / 60)); aux2[i * 3 + 2] = Math.round(255 * t * t * (3 - 2 * t) * north); }
  }
  await jpeg(aux2, W, H, 'earth-aux2-4k.jpg', 88); await half('earth-aux2-4k.jpg', 'earth-aux2-2k.jpg', 88);
}

// ─────────────────────────────────────────────────────────────── Mond ──

async function moon() {
  console.log('Mond: Normalen aus den LOLA-Höhen');
  // grey16 ausdrücklich verlangen – sonst rechnet sharp die 16 Bit stillschweigend auf 8 herunter
  const { data, info } = await sharp(download(SRC.moonHeight), { limitInputPixels: false }).toColourspace('grey16').raw({ depth: 'ushort' }).toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  if (info.channels !== 1) throw new Error('Mond-Höhen: ein Kanal erwartet');
  const u16 = new Uint16Array(data.buffer, data.byteOffset, N);
  let hm = new Float32Array(N); for (let i = 0; i < N; i++) hm[i] = u16[i] * 0.5;      // halbe Meter
  hm = blur(hm, W, H, 0.7);
  const nrm = normalsFromHeight(hm, W, H, 1.7374e6, 1.5, true);
  for (const [size, file] of [[4096, 'moon-normal-4k.jpg'], [2048, 'moon-normal-2k.jpg']]) {
    await sharp(nrm, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).resize({ width: size, height: size / 2, fit: 'fill' })
      .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(join(outDir, file));
  }
}

// ─────────────────────────────────────────────────────── große Monde ──
// Europa, Kallisto und Titan: In den Karten der Quelle liegt 180° Länge in der Bildmitte; TERRA erwartet wie bei
// allen Körpern 0° in der Mitte (u = Länge/360 + 0,5) – also um die halbe Breite versetzt. Flächen ohne Daten
// (schwarz) bekommen den Ton der nächsten gültigen Stelle derselben Spalte, weichgezeichnet: keine erfundene
// Landschaft, nur kein Loch. Titan: die Infrarotkarte der Oberfläche, orange getönt und stark gedämpft – fürs Auge
// verbirgt der Dunst die Oberfläche fast ganz.
const MOONS = 'https://raw.githubusercontent.com/anipatke/Astraeus/ed441d288eaac95c0bb3f2e7ab6ba6bec86f78d1/packages/astraeus-data/src/textures/';
async function moons() {
  for (const [name, file, o] of [['europa', 'europa-2k.jpg', { fill: true }], ['callisto', 'callisto-2k.jpg', { fill: true }], ['titan', 'titan-4k.jpg', { tint: true }]]) {
    const src = await raw(MOONS + file, { width: 2048, height: 1024 }), W = src.w, H = src.h, c = src.c;
    const px = new Float32Array(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + ((x + W / 2) % W)) * c, k = (y * W + x) * 3;                  // halbe Breite versetzt
      px[k] = src.data[i]; px[k + 1] = src.data[i + 1]; px[k + 2] = src.data[i + 2];
    }
    if (o.fill) {
      // Maske: reines Schwarz, um ein paar Punkte geweitet (JPEG-Saum)
      const hole = new Uint8Array(W * H);
      for (let k = 0; k < W * H; k++) hole[k] = Math.max(px[k * 3], px[k * 3 + 1], px[k * 3 + 2]) <= 5 ? 1 : 0;
      const wide = new Uint8Array(W * H), R = 4;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let m = 0;
        for (let dy = -R; dy <= R && !m; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -R; dx <= R; dx++) if (hole[yy * W + ((x + dx + W) % W)]) { m = 1; break; } }
        wide[y * W + x] = m;
      }
      let count = 0;
      for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
        if (!wide[y * W + x]) continue;
        count++;
        let up = y, down = y;
        while (up >= 0 && wide[up * W + x]) up--;
        while (down < H && wide[down * W + x]) down++;
        const from = up >= 0 && (down >= H || y - up <= down - y) ? up : down < H ? down : -1;
        const k = (y * W + x) * 3, j = from < 0 ? -1 : (from * W + x) * 3;
        for (let ch = 0; ch < 3; ch++) px[k + ch] = j < 0 ? 90 : px[j + ch];
      }
      // das Gefüllte weichzeichnen, damit keine Streifen bleiben
      for (let ch = 0; ch < 3; ch++) {
        const plane = new Float32Array(W * H); for (let k = 0; k < W * H; k++) plane[k] = px[k * 3 + ch];
        // zweimal: erst weit (die Spalten verlaufen ineinander), dann am Rand zum Echten hin fein
        for (const sigma of [36, 6]) { const soft = blur(plane, W, H, sigma); for (let k = 0; k < W * H; k++) if (wide[k]) plane[k] = soft[k]; }
        for (let k = 0; k < W * H; k++) if (wide[k]) px[k * 3 + ch] = plane[k];
      }
      console.log(`  ${name}: ${(count / (W * H) * 100).toFixed(1)} % ohne Daten gefüllt`);
    }
    if (o.tint) {
      // die Karte der Quelle hat einen dunklen Rahmen: nach dem Versetzen läge er als Strich in der Bildmitte
      for (let y = 0; y < H; y++) for (let dx = -4; dx <= 4; dx++) {
        const a = (y * W + W / 2 - 5) * 3, b = (y * W + W / 2 + 5) * 3, k = (y * W + W / 2 + dx) * 3, t = (dx + 5) / 10;
        for (let ch = 0; ch < 3; ch++) px[k + ch] = px[a + ch] * (1 - t) + px[b + ch] * t;
      }
      for (let x = 0; x < W; x++) for (let ch = 0; ch < 3; ch++) {
        for (let y = 0; y < 4; y++) { px[(y * W + x) * 3 + ch] = px[(4 * W + x) * 3 + ch]; px[((H - 1 - y) * W + x) * 3 + ch] = px[((H - 5) * W + x) * 3 + ch]; }
      }
      let mean = 0; for (let k = 0; k < W * H; k++) mean += px[k * 3]; mean /= W * H;
      for (let k = 0; k < W * H; k++) {
        const f = 0.9 + 0.30 * (px[k * 3] - mean) / 255;
        px[k * 3] = 224 * f; px[k * 3 + 1] = 163 * f; px[k * 3 + 2] = 86 * f;
      }
    }
    const out = Buffer.alloc(W * H * 3); for (let k = 0; k < out.length; k++) out[k] = Math.max(0, Math.min(255, Math.round(px[k])));
    await sharp(out, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 88, mozjpeg: true }).toFile(join(outDir, `${name}-2k.jpg`));
  }
}

if (only === 'all' || only === 'earth') await earth();
if (only === 'all' || only === 'moon') await moon();
if (only === 'all' || only === 'moons') await moons();
console.log('fertig →', outDir);
