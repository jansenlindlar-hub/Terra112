// Baut die Vorschau für die Claude-App: dieselbe App, nur anders verpackt.
//   node tools/make-preview.mjs [zielordner]          Vorgabe: ../TERRA-Vorschau
//
// Eine Seite in Claude liefert nur bekannte Dateiarten aus (Text, Bilder, Ton, Schriften). Figuren (.glb) und Karten (.pbf)
// werden deshalb als Bild verpackt: Länge und Bytes stehen in den Bildpunkten, src/data/png.js packt sie wieder aus.
// Service Worker und Installationsdatei gibt es dort nicht; ohne Netz funktionieren die mitgelieferten Orte.
// Eine Fassung darf dort höchstens 512 Dateien haben. Deshalb kommen die Kacheln eines Ortspakets je Zoomstufe in eine Datei
// (src/data/tile-io.js), Fassaden und Stadtmaterial je Bereich in eine (src/library/library.js, loadFiles), und vom
// Stadtmaterial reist nur die Größe für Telefone mit. Die Lizenzen stehen in der App unter „Über TERRA“.
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { deflateSync, crc32 as zcrc } from 'node:zlib';
import { join, relative, dirname, resolve } from 'node:path';
import { fassung } from './fassung.mjs';

const root = new URL('../app/', import.meta.url).pathname, out = resolve(process.argv[2] || new URL('../../TERRA-Vorschau', import.meta.url).pathname);
const SKIP = [/^sw(-files)?\.js$/, /^manifest\.webmanifest$/, /\.map$/, /^assets\/icons\/icon(-512|-maskable-512)?\.(png|svg)$/, /^assets\/library\/ground\/.*LICENSE\.txt$/], WRAP = /\.(glb|pbf)$/;

const crc = zcrc || (() => { const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }); return (b) => { let c = ~0 >>> 0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; }; })();
const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)) >>> 0, 8 + data.length); return b; };

/** Beliebige Bytes als RGB-Bild: vier Bytes Länge (kleinstes zuerst), dann die Daten, mit Nullen aufgefüllt */
export function wrapPNG(bytes) {
  const n = bytes.length + 4, w = Math.max(1, Math.ceil(Math.sqrt(n / 3))), h = Math.ceil(n / (w * 3)), raw = Buffer.alloc(h * (w * 3 + 1)), src = Buffer.alloc(w * 3 * h);
  src.writeUInt32LE(bytes.length, 0); Buffer.from(bytes).copy(src, 4);
  for (let y = 0; y < h; y++) src.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const files = []; const walk = (dir) => { for (const name of readdirSync(dir).sort()) { const full = join(dir, name); if (statSync(full).isDirectory()) walk(full); else files.push(relative(root, full).split('\\').join('/')); } };
walk(root); rmSync(out, { recursive: true, force: true });
let bytes = 0, wrapped = 0; const put = (rel, data) => { const p = join(out, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, data); bytes += data.length; };
const TYPE = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' }, BUNDLED = ['facade', 'city'];
/** Mehrere Dateien hintereinander: { data, files: { name: [Anfang, Länge, Art] } } */
const join_ = (list) => { const at = {}; let off = 0; for (const [name, data, type] of list) { at[name] = type ? [off, data.length, type] : [off, data.length]; off += data.length; } return { data: Buffer.concat(list.map((x) => x[1])), files: at }; };
for (const rel of files) {
  if (SKIP.some((re) => re.test(rel))) continue; const data = readFileSync(join(root, rel));
  if (rel.endsWith('.glb')) { put(`${rel}.png`, wrapPNG(data)); wrapped++; }
  else if (/^packs\/[^/]+\/pack\.json$/.test(rel)) {
    const j = JSON.parse(data), dir = dirname(rel);
    for (const kind of ['vector', 'terrain', 'imagery']) { const part = j[kind]; if (!part) continue; part.bundle = {}; for (const z of Object.keys(part.ranges)) {
      const re = new RegExp(`^${dir}/${part.path.replace('{z}', z).replace('.', '\\.').replace('{x}', '(\\d+)').replace('{y}', '(\\d+)')}$`), hit = files.map((f) => re.exec(f)).filter(Boolean); if (!hit.length) continue;
      const b = join_(hit.map((m) => [`${m[1]}/${m[2]}`, readFileSync(join(root, m[0]))])), path = `${kind}-${z}.png`; put(`${dir}/${path}`, wrapPNG(b.data)); wrapped += hit.length; part.bundle[z] = { path, files: b.files };
    } }
    put(rel, Buffer.from(JSON.stringify(j)));
  }
  else if (/^packs\//.test(rel)) continue;                                                    // Kacheln stecken in den Paketen je Zoomstufe
  else if (BUNDLED.some((a) => rel.startsWith(`assets/library/${a}/`))) {
    if (!rel.endsWith('/manifest.json')) continue; const j = JSON.parse(data), dir = dirname(rel), use = new Set();
    for (const it of j.items) { const F = it.files; for (const s of ['color', 'nr']) if (F[`${s}512`]) { F[s] = F[`${s}512`]; } for (const f of Object.values(F)) if (f.path) use.add(f.path); }
    const b = join_([...use].map((p) => [p, readFileSync(join(root, dir, p)), TYPE[p.split('.').pop()]])); put(`${dir}/alles.png`, wrapPNG(b.data)); wrapped += use.size; j.bundle = { path: 'alles.png', files: b.files }; put(rel, Buffer.from(JSON.stringify(j)));
  }
  else if (/manifest\.json$/.test(rel) && data.includes('.glb"')) {
    const j = JSON.parse(data); for (const it of j.items || []) for (const f of Object.values(it.files || {})) if (WRAP.test(f.path)) { f.path += '.png'; f.wrap = 'png'; }
    put(rel, Buffer.from(JSON.stringify(j, null, 1)));
  } else if (rel === 'index.html') put(rel, Buffer.from(String(data).replace(/<link rel="manifest"[^>]*>\n?/, '').replace(/data-fassung="[^"]*"/, `data-fassung="${fassung(root)}"`)));
  else put(rel, data);
}
const count = (d) => readdirSync(d).reduce((n, f) => n + (statSync(join(d, f)).isDirectory() ? count(join(d, f)) : 1), 0);
console.log(`Vorschau in ${out}: ${count(out)} Dateien (höchstens 512), ${wrapped} Dateien stecken in Bildern, ${(bytes / 1e6).toFixed(1)} MB`);
