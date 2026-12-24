// Gemeinsame Helfer der Avatar-Werkzeuge: Module finden, Originale laden, TGA lesen, GLB schreiben.
// (Kein eigenes Programm – wird von avatar-build.mjs und avatar-suit.mjs eingebunden.)

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export const cacheDir = join(root, 'tools/assets/.cache');
const BASES = [root, process.env.TERRA_NODE_MODULES, '/home/claude/lib'].filter(Boolean);

/** CommonJS-Modul (z. B. sharp) aus dem Projekt oder der gemeinsamen Werkzeugkiste. */
export function need(name) {
  for (const base of BASES) { try { return createRequire(join(base, 'noop.js'))(name); } catch { /* nächster Ort */ } }
  throw new Error(`Modul "${name}" fehlt – bitte "npm install" im Projekt ausführen.`);
}

/** Pfad eines installierten Pakets (für ES-Module wie three/examples/jsm/…). */
export function packageDir(name) {
  for (const base of BASES) { const p = join(base, 'node_modules', name); if (existsSync(join(p, 'package.json'))) return p; }
  throw new Error(`Paket "${name}" fehlt – bitte "npm install" im Projekt ausführen.`);
}
export const importFrom = (pkg, file) => import(pathToFileURL(join(packageDir(pkg), file)).href);

/** Datei aus einem GitHub-Repo an einem festen Commit holen (einmal; danach aus dem Zwischenspeicher). */
export function fetchRaw(repo, commit, path, sub = 'avatar-src') {
  const file = join(cacheDir, sub, repo.replace('/', '__'), path);
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true });
    const url = `https://raw.githubusercontent.com/${repo}/${commit}/${path.split('/').map(encodeURIComponent).join('/')}`;
    console.log('  lade', url);
    execFileSync('curl', ['-fsSL', '--retry', '2', '-m', '600', '-o', file, url], { stdio: ['ignore', 'inherit', 'inherit'] });
  }
  return file;
}

/** TGA (unkomprimiert oder RLE, 24/32 Bit) → { width, height, channels, data } mit Ursprung oben links. */
export function readTGA(file) {
  const b = readFileSync(file);
  const idLen = b[0], type = b[2], width = b.readUInt16LE(12), height = b.readUInt16LE(14), bpp = b[16], desc = b[17];
  if ((type !== 2 && type !== 10) || (bpp !== 24 && bpp !== 32)) throw new Error(`${file}: TGA-Typ ${type}/${bpp} Bit wird nicht unterstützt`);
  const ch = bpp / 8, n = width * height;
  const out = Buffer.alloc(n * ch);
  let p = 18 + idLen;
  const put = (i) => { const o = i * ch; out[o] = b[p + 2]; out[o + 1] = b[p + 1]; out[o + 2] = b[p]; if (ch === 4) out[o + 3] = b[p + 3]; };
  if (type === 2) for (let i = 0; i < n; i++, p += ch) put(i);
  else {
    for (let i = 0; i < n;) {
      const head = b[p++], count = (head & 127) + 1;
      if (head & 128) { for (let k = 0; k < count; k++) put(i++); p += ch; }
      else for (let k = 0; k < count; k++, p += ch) put(i++);
    }
  }
  if (!(desc & 0x20)) { // Ursprung unten links → Zeilen umdrehen
    const row = width * ch, tmp = Buffer.alloc(row);
    for (let y = 0; y < height >> 1; y++) {
      const a = y * row, c = (height - 1 - y) * row;
      out.copy(tmp, 0, a, a + row); out.copy(out, a, c, c + row); tmp.copy(out, c);
    }
  }
  return { width, height, channels: ch, data: out };
}

/**
 * GLB schreiben. json.buffers wird gesetzt; chunks sind Typed Arrays, die als bufferViews in dieser
 * Reihenfolge hintereinander liegen (json.bufferViews muss byteLength tragen; byteOffset wird ergänzt).
 */
export function writeGLB(file, json, chunks) {
  let offset = 0;
  const parts = [];
  chunks.forEach((c, i) => {
    const bytes = Buffer.from(c.buffer, c.byteOffset, c.byteLength);
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { parts.push(Buffer.alloc(pad)); offset += pad; }
    json.bufferViews[i].byteOffset = offset;
    json.bufferViews[i].byteLength = bytes.length;
    json.bufferViews[i].buffer = 0;
    parts.push(bytes); offset += bytes.length;
  });
  const padEnd = (4 - (offset % 4)) % 4;
  if (padEnd) { parts.push(Buffer.alloc(padEnd)); offset += padEnd; }
  json.buffers = [{ byteLength: offset }];
  let text = Buffer.from(JSON.stringify(json), 'utf8');
  if (text.length % 4) text = Buffer.concat([text, Buffer.alloc(4 - (text.length % 4), 0x20)]);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + text.length + 8 + offset, 8);
  const h1 = Buffer.alloc(8); h1.writeUInt32LE(text.length, 0); h1.writeUInt32LE(0x4e4f534a, 4);
  const h2 = Buffer.alloc(8); h2.writeUInt32LE(offset, 0); h2.writeUInt32LE(0x004e4942, 4);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.concat([head, h1, text, h2, ...parts]));
  return 12 + 8 + text.length + 8 + offset;
}

/** GLB lesen → { json, bin } (bin als Buffer über den Binärteil). */
export function readGLB(file) {
  const b = readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: kein GLB`);
  const jl = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
  const bl = b.readUInt32LE(20 + jl);
  return { json, bin: b.subarray(28 + jl, 28 + jl + bl) };
}

/** Kleiner DOM-Ersatz, damit three-Lader unter Node laufen (Texturen werden nicht geladen, nur benannt). */
export function stubDOM() {
  globalThis.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {}, style: {} }) };
  globalThis.window ??= globalThis;
  globalThis.self ??= globalThis;
}
