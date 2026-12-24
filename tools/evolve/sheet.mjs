// Kontaktbogen: zeichnet Gestalten nebeneinander als PNG – ohne Browser und ohne Grafikkarte.
// Licht: Sonne mit Schlagschatten, Himmelslicht von oben, dieselbe Filmkurve wie in der App (Näherung).
// Dient dem Labor zum Ansehen; die App selbst zeichnet mit three.js.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { Raster } from '../../app/src/evolve/raster.js';

const crcT = Int32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => { const b = Buffer.alloc(8 + data.length + 4); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };

/** Schreibt ein RGB-Bild (Uint8, w·h·3) als PNG. */
export function writePNG(file, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 7 })), chunk('IEND', Buffer.alloc(0))]));
}

const tone = (x) => { const a = x * (x + 0.0245786) - 0.000090537, b = x * (0.983729 * x + 0.432951) + 0.238081; return Math.max(0, Math.min(1, a / b)); };
const srgb = (x) => Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055));

/** Zeichnet ein Netz in ein Quadrat der Kantenlänge s (vierfach abgetastet). Farben: Uint8 linear. */
export function shot(m, s, { az = 0.6, tilt = 0.22, sky = [0.62, 0.74, 0.86], ground = [0.30, 0.31, 0.27], sun = [1, 0.93, 0.82], glow = 0, height, radius, fill = 0.86 } = {}) {
  const S = s * 2, r = new Raster(S, S).clear(), H = height || 1, R = radius || 0.5, L = [-0.52, 0.72, 0.46], ll = Math.hypot(...L); L.forEach((v, i) => { L[i] = v / ll; });
  const scale = Math.min((S * fill) / (H * Math.cos(tilt) + R * 2 * Math.sin(tilt) + 1e-6), (S * fill) / (R * 2 + 1e-6)), fy = S * 0.93 - R * Math.sin(tilt) * scale;
  const cs = m.color instanceof Uint8Array ? 255 : 1, view = { az, tilt, scale, x: S / 2, y: fy, cs };
  // Boden als große Scheibe
  const gp = [], gn = [], gc = [], gi = [], B = 40, gr = S / scale;
  gp.push(0, 0, 0); gn.push(0, 1, 0); gc.push(...ground.map((x) => x * cs));
  for (let i = 0; i <= B; i++) { const a = (i / B) * Math.PI * 2; gp.push(Math.cos(a) * gr, 0, Math.sin(a) * gr); gn.push(0, 1, 0); gc.push(...ground.map((x) => x * cs)); if (i) gi.push(0, i + 1, i); }
  r.mesh({ position: gp, normal: gn, color: gc, index: gi }, view);
  r.mesh(m, view);
  // Schattenkarte aus Sicht der Sonne
  const Q = 420, sh = new Raster(Q, Q).clear(), saz = Math.atan2(-L[0], L[2]), stilt = Math.asin(L[1]), ext = Math.hypot(H, R * 2) * 0.62 + 1e-6, ss = Q / (2 * ext), sv = { az: saz, tilt: stilt, scale: ss, x: Q / 2, y: Q / 2 + (H * 0.5 * Math.cos(stilt)) * ss, cs };
  const flip = { ...m, index: m.index };
  sh.mesh(flip, sv);
  const out = new Float32Array(s * s * 3), ca = Math.cos(az), sa = Math.sin(az), ct = Math.cos(tilt), st = Math.sin(tilt), la = Math.cos(saz), lb = Math.sin(saz), lc = Math.cos(stilt), ld = Math.sin(stilt), bias = ext * 0.012;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, z = r.z[i], k = ((y >> 1) * s + (x >> 1)) * 3; let col;
    const g = Math.pow(1 - y / S, 0.8);
    const bg = [sky[0] * (0.75 + 0.35 * g), sky[1] * (0.78 + 0.28 * g), sky[2] * (0.82 + 0.2 * g)];
    if (z < -1e8) col = bg;
    else {
      const rx = (x + 0.5 - S / 2) / scale, ry = (fy - y - 0.5) / scale, wy = ry * ct + z * st, rz = z * ct - ry * st, wx = rx * ca - rz * sa, wz = rx * sa + rz * ca;
      let nx = r.n[i * 3], ny = r.n[i * 3 + 1], nz = r.n[i * 3 + 2]; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const lx = wx * la + wz * lb, lz = wz * la - wx * lb, u = Q / 2 + lx * ss, v = sv.y - (wy * lc - lz * ld) * ss, d = lz * lc + wy * ld;
      let lit = 0; for (let e = 0; e < 4; e++) { const qx = Math.floor(u + (e & 1) - 0.5), qy = Math.floor(v + (e >> 1) - 0.5); lit += qx < 0 || qy < 0 || qx >= Q || qy >= Q || sh.z[qy * Q + qx] < d + bias ? 0.25 : 0; }
      const ndl = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) * lit, wrap = 0.18 * lit * Math.max(0, 0.6 - (nx * L[0] + ny * L[1] + nz * L[2])), hemi = 0.5 + 0.5 * ny, far = Math.min(1, Math.max(0, (Math.hypot(wx, wz) / gr - 0.25) * 1.6));
      col = [0, 1, 2].map((e) => { const a = r.c[i * 3 + e], v2 = a * (sun[e] * 2.7 * (ndl + wrap) + (sky[e] * hemi + ground[e] * (1 - hemi)) * 0.95) + a * glow * 0.9; return wy < 1e-3 && z > -1e8 && Math.abs(ny - 1) < 1e-6 ? v2 * (1 - far) + bg[e] * far : v2; });
    }
    for (let e = 0; e < 3; e++) out[k + e] += tone(col[e] / 0.6 * 0.62) / 4;
  }
  const px = new Uint8Array(s * s * 3);
  for (let i = 0; i < px.length; i++) px[i] = srgb(out[i]);
  return px;
}

/** Setzt Einzelbilder (gleich groß) zu einem Bogen zusammen. */
export function sheet(file, shots, s, cols) {
  const rows = Math.ceil(shots.length / cols), W = cols * s, H = rows * s, px = new Uint8Array(W * H * 3).fill(24);
  shots.forEach((p, n) => { const cx = (n % cols) * s, cy = Math.floor(n / cols) * s; for (let y = 0; y < s; y++) px.set(p.subarray(y * s * 3, (y + 1) * s * 3), ((cy + y) * W + cx) * 3); });
  writePNG(file, W, H, px);
}
