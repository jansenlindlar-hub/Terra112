#!/usr/bin/env node
// Prüft die Lage eines Himmelspanoramas am Sternkatalog, statt sie anzunehmen.
// Die hellsten Sterne aus app/assets/data/stars.json müssen im Bild als Sterne zu finden sein.
// Für jede übliche Lage (galaktisch / äquatorial / ekliptikal, Mitte bei 0° oder 180°, Länge nach
// links oder rechts wachsend) wird in der Nähe der vorhergesagten Orte nach Sternbildchen gesucht
// und eine Drehung angepasst (Kabsch). Nur die richtige Lage rastet ein: Dann liegen fast alle
// Sterne innerhalb weniger Zehntelgrad. Ausgegeben wird die angepasste Drehung
// "äquatorial J2000 → Bildsystem"; sie gehört als meta.frame in tools/assets/sources/space.json.
// Im Bildsystem gilt: u = 0.5 − Länge/360, v = 0.5 − Breite/180 (bei "Länge wächst nach links").
//
//   node tools/assets/scripts/space-skycheck.mjs <bild> [anzahl sterne = 80]

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
function need(name) {
  for (const base of [root, process.env.TERRA_NODE_MODULES, '/home/claude/lib'].filter(Boolean)) {
    try { return createRequire(join(base, 'noop.js'))(name); } catch { /* nächster Ort */ }
  }
  throw new Error(`Modul "${name}" fehlt`);
}
const sharp = need('sharp');
const file = process.argv[2], N = +(process.argv[3] || 80);
if (!file) { console.error('Aufruf: node tools/assets/scripts/space-skycheck.mjs <bild> [anzahl]'); process.exit(1); }

const RAD = Math.PI / 180, OBL = 23.4392911 * RAD;
// Zeilen = Achsen des jeweiligen Systems in äquatorialen Koordinaten (J2000)
const FRAMES = {
  galaktisch: [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.44482963, 0.7469822445], [-0.867666149, -0.1980763734, 0.4559837762]],
  äquatorial: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  ekliptikal: [[1, 0, 0], [0, Math.cos(OBL), Math.sin(OBL)], [0, -Math.sin(OBL), Math.cos(OBL)]],
};
const mul = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];
const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const rotZ = (deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / RAD;

const cat = JSON.parse(readFileSync(join(root, 'app/assets/data/stars.json'), 'utf8'));
const stars = [...Array(cat.n).keys()].sort((a, b) => cat.mag[a] - cat.mag[b]).slice(0, N).map((i) => {
  const ra = (cat.ra[i] / 1000) * RAD, dec = (cat.dec[i] / 1000) * RAD;
  return { name: cat.names[i] || '', eq: [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)] };
});
const { data, info } = await sharp(file, { limitInputPixels: false }).greyscale().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const px = (x, y) => data[Math.min(H - 1, Math.max(0, y)) * W + ((x % W) + W) % W];
/** Sternmaß: Spitze (3 × 3) über dem örtlichen Hintergrund (Ring im Abstand von 6 Bildpunkten). */
function prominence(x, y) {
  let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += px(x + dx, y + dy);
  let b = 0; for (let k = 0; k < 8; k++) b += px(x + Math.round(6 * Math.cos(k * 0.785)), y + Math.round(6 * Math.sin(k * 0.785)));
  return s / 9 - b / 8;
}

/** Drehung R mit R·a ≈ b für Paare von Einheitsvektoren: Polarzerlegung der Kreuzkovarianz. */
function kabsch(pairs) {
  let R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const [a, b] of pairs) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R[i][j] += b[i] * a[j];
  const inv = (m) => { const [a, b, c] = m[0], [d, e, f] = m[1], [g, h, i] = m[2]; const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g); return [[(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det], [(f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det], [(d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det]]; };
  for (let k = 0; k < 80; k++) { const it = inv(R); R = R.map((r, i) => r.map((v, j) => 0.5 * (v + it[j][i]))); }
  return R;
}

function fit(start, dir) {
  // Bildsystem ↔ Bildpunkt; dir = −1: Länge wächst nach links (Blick von innen an den Himmel)
  const toPix = (v) => [(0.5 + (dir * Math.atan2(v[1], v[0])) / (2 * Math.PI)) * W, (0.5 - Math.asin(Math.max(-1, Math.min(1, v[2]))) / Math.PI) * H];
  const toVec = (x, y) => { const lon = dir * (x / W - 0.5) * 2 * Math.PI, lat = (0.5 - y / H) * Math.PI; return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]; };
  let M = start, used = [];
  for (const radiusDeg of [5, 2.5, 1.2, 0.8]) {
    const rad = Math.round((radiusDeg / 360) * W), found = [];
    for (const s of stars) {
      const want = mul(M, s.eq), p = toPix(want), cx = Math.round(p[0]), cy = Math.round(p[1]);
      const wide = Math.round(rad / Math.max(0.2, Math.cos((0.5 - cy / H) * Math.PI)));
      let best = -1e9, bx = 0, by = 0;
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -wide; dx <= wide; dx++) { const f = prominence(cx + dx, cy + dy); if (f > best) { best = f; bx = cx + dx; by = cy + dy; } }
      if (best < 25) continue;
      let sx = 0, sy = 0, sw = 0;        // Schwerpunkt des Sternbildchens
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const w = Math.max(0, px(bx + dx, by + dy) - 20); sx += w * dx; sy += w * dy; sw += w; }
      const vec = toVec(bx + (sw ? sx / sw : 0), by + (sw ? sy / sw : 0));
      found.push({ s, vec, err: angle(vec, want) });
    }
    if (found.length < 8) return { matched: 0, median: 99, M };
    const med = found.map((f) => f.err).sort((a, b) => a - b)[found.length >> 1];
    used = found.filter((f) => f.err <= Math.max(0.2, med * 2.2));
    M = kabsch(used.map((f) => [f.s.eq, f.vec]));
  }
  const errs = used.map((f) => angle(mul(M, f.s.eq), f.vec)).sort((a, b) => a - b);
  return { matched: errs.filter((e) => e < 0.4).length, median: errs[errs.length >> 1], p90: errs[Math.floor(errs.length * 0.9)], M };
}

const rows = [];
for (const [name, F] of Object.entries(FRAMES)) for (const lon0 of [0, 180]) for (const dir of [-1, 1]) {
  const start = mm(rotZ(lon0), F);
  const r = fit(start, dir);
  rows.push({ lage: `${name}, Mitte ${lon0}°, Länge wächst nach ${dir < 0 ? 'links' : 'rechts'}`, dir, start, ...r });
}
rows.sort((a, b) => b.matched - a.matched || a.median - b.median);
console.log(`${file}: ${W}×${H}, die ${stars.length} hellsten Sterne des Katalogs`);
console.log('  gefunden (< 0,4°)   Median   Ausgangslage');
for (const r of rows) console.log(`  ${String(r.matched).padStart(4)} von ${stars.length}       ${r.median.toFixed(2).padStart(5)}°   ${r.lage}`);
const best = rows[0];
if (best.matched < stars.length * 0.7 || rows[1].matched > best.matched * 0.6 && Math.abs(angle(mul(rows[1].M, [1, 0, 0]), mul(best.M, [1, 0, 0]))) > 1) {
  console.log('→ NICHT eindeutig – Bild oder Katalog prüfen'); process.exit(2);
}
const off = Math.acos(Math.max(-1, Math.min(1, (mm(best.M, [0, 1, 2].map((i) => [0, 1, 2].map((j) => best.start[j][i])))[0][0] + mm(best.M, [0, 1, 2].map((i) => [0, 1, 2].map((j) => best.start[j][i])))[1][1] + mm(best.M, [0, 1, 2].map((i) => [0, 1, 2].map((j) => best.start[j][i])))[2][2] - 1) / 2))) / RAD;
console.log(`→ eindeutig: ${best.lage}; ${best.matched} von ${stars.length} Sternen innerhalb 0,4°, Median ${best.median.toFixed(2)}°, 90 % unter ${best.p90.toFixed(2)}°`);
console.log(`  Das Bild ist gegenüber dieser Lage um ${off.toFixed(2)}° verdreht. Angepasste Drehung äquatorial J2000 → Bildsystem (meta.frame):`);
console.log('  ' + JSON.stringify(best.M.map((r) => r.map((v) => +v.toFixed(7)))));
