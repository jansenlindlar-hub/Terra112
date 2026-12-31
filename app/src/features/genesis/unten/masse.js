// Fels als Dichte im Raum: An jeder Stelle (x, y, z) eine Zahl, größer null in der Luft, kleiner null im Stein. Aus ihr formt
// das Werk (werk.js) die Höhlen, mit Überhängen, Nasen, Säulen und Tropfsteinen.
//
// Der Boden kommt aus demselben Netz, auf dem man geht (netz.js): Was man sieht, stimmt mit dem überein, was einen trägt.

import { aufGang, klemm, wurf } from './netz.js';
import { schicht } from './karst.js';

const misch = (a, b, t) => a + (b - a) * t;
/** Glattes Rauschen im Raum, −1…1 */
export function rau3(x, y, z, s) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w), H = (p, q, r) => { let h = Math.imul(i + p, 374761393) ^ Math.imul(j + q, 668265263) ^ Math.imul(k + r, 1440662683) ^ s; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) & 65535) / 32767.5 - 1; };
  const x00 = H(0, 0, 0), x10 = H(0, 1, 0), x01 = H(0, 0, 1), x11 = H(0, 1, 1), l = misch(misch(x00, H(1, 0, 0), a), misch(x10, H(1, 1, 0), a), b), r = misch(misch(x01, H(1, 0, 1), a), misch(x11, H(1, 1, 1), a), b); return misch(l, r, c);
}

/** Säulen, Tropfsteine und Brocken einer Umgebung. art: 0 Säule, 1 von der Decke, 2 vom Boden, 3 Brocken → [art, x, y0, z, y1, r, seed] */
export function steine(N, M) {
  const L = [], o = {}, e = N.e;
  for (const g of M.G) { if (g.stollen) { const n = Math.floor(g.lang / 9); for (let k = 0; k < n; k++) { const w = wurf(k, g.a.i, 71, g.a.j); if (w > 0.4) continue; const [x, z, a] = aufGang(g, (k + 0.5) / n), s = w < 0.2 ? -1 : 1, X = x + Math.cos(a) * g.w * 0.92 * s, Z = z - Math.sin(a) * g.w * 0.92 * s; N.schnitt(X, Z, o); L.push([3, X, o.unten, Z, 0, 0.25 + 0.35 * w, w]); } continue; }
    const n = Math.floor(g.lang / 2.6); for (let k = 0; k < n; k++) { const w = wurf(k * 7 + g.a.i, g.a.j, 41), w2 = wurf(k, g.a.i, 43, g.a.j), [x, z, a] = aufGang(g, (k + w) / n), s = w2 < 0.5 ? -1 : 1, q = g.w * (0.5 + 0.42 * w), X = x + Math.cos(a) * q * s, Z = z - Math.sin(a) * q * s; N.schnitt(X, Z, o); if (o.d < 0.2 || o.H < 2.2) continue; const h = o.oben - o.unten; if (w2 < 0.62) L.push([1, X, o.oben + 0.4, Z, o.oben - h * (0.12 + 0.34 * w), 0.16 + 0.24 * w, w]); if (w > 0.45) L.push([2, X + 0.1, o.unten - 0.3, Z, o.unten + h * (0.08 + 0.26 * w2), 0.2 + 0.3 * w2, w2]); if (w2 > 0.86) L.push([3, X, o.unten, Z, 0, 0.35 + 0.5 * w, w]); } }
  for (const k of M.K) { if (k.art === 'gang') continue; if (k.haus) { hausfels(L, N, k, o); continue; } const w = (n) => wurf(k.i, k.j, 60 + n, N.seed), S = k.bau ? 0 : k.art === 'halle' ? 3 + Math.floor(w(1) * 5) : w(1) < 0.4 ? 1 : 0; for (let i = 0; i < S; i++) { const a = (i / S) * 6.283 + w(2) * 6, r = k.r * (0.42 + 0.2 * w(10 + i)), x = k.x + Math.cos(a) * r, z = k.z + Math.sin(a) * r; N.schnitt(x, z, o); if (o.d < 1.5) continue; L.push([0, x, o.unten - 0.5, z, o.oben + 0.8, 0.5 + 0.95 * w(20 + i), w(30 + i)]); }
    if (k.bau) { for (let i = 0; i < 34; i++) { const a = w(200 + i) * 6.283, r = k.r * Math.sqrt(w(230 + i)) * 0.95, x = k.x + Math.cos(a) * r, z = k.z + Math.sin(a) * r, q = w(260 + i); N.schnitt(x, z, o); if (o.d < 0.3) continue; L.push([1, x, o.oben + 0.5, z, o.oben - (0.8 + 4.2 * q * q), 0.3 + 0.7 * q, q]); if (o.d < 3.2) L.push([3, x, o.unten, z, 0, 0.5 + 1.3 * q, q]); } continue; }
    const T = k.art === 'halle' ? 26 : 10; for (let i = 0; i < T; i++) { const a = w(200 + i) * 6.283, r = k.r * Math.sqrt(w(230 + i)) * 0.95, x = k.x + Math.cos(a) * r, z = k.z + Math.sin(a) * r, q = w(260 + i); N.schnitt(x, z, o); if (o.d < 0.3) continue; const h = o.oben - o.unten; L.push([1, x, o.oben + 0.5, z, o.oben - h * (0.08 + 0.3 * q), 0.18 + 0.4 * q, q]); if (o.d < k.r * 0.45 && q > 0.35) L.push([2, x, o.unten - 0.3, z, o.unten + Math.min(2.6, h * 0.2 * q), 0.2 + 0.3 * q, q]); if (o.d < 3 && q < 0.35 && e !== 2) L.push([3, x, o.unten, z, 0, 0.4 + 1.1 * q, q]); } }
  // Wo ein Bauwerk steht, ist aufgeräumt: nichts im Weg, nur oben hängt es noch herunter
  const F = M.K.filter((k) => k.bau); if (!F.length) return L; return L.filter((t) => F.every((k) => { const d = Math.hypot(t[1] - k.x, t[3] - k.z); return d > k.r - 3.6 || (t[0] === 1 && t[4] > k.y + k.H * 0.6); }));
}

/** Die Schubladenschränke im Archiv (Schicht 1): Wo stehen sie an der Wand einer Kammer? Jeder bekommt eine gehauene Nische, sonst verschwände er halb im Fels. @returns {Array} [{ i, x, z, yaw, unten, h, w }] */
export function schraenke(N, k, o = {}) { const L = []; if (N.karst || N.e !== 1 || k.haus || (k.art !== 'halle' && k.art !== 'kammer')) return L; const w = (n) => wurf(k.i, k.j, 60 + n, N.seed), n = k.art === 'halle' ? 14 : 5; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.1, r = k.r * 0.93, x = k.x + Math.cos(a) * r, z = k.z + Math.sin(a) * r; if (w(170 + i) < 0.25) continue; N.schnitt(x, z, o); if (o.d < 0.35) continue; L.push({ i, x, z, unten: o.unten, h: Math.min(4.6, (o.oben - o.unten) * 0.66), yaw: Math.atan2(k.x - x, k.z - z), w: w(180 + i), kipp: (w(190 + i) - 0.5) * 0.05 }); } return L; }
/** Platz um einen Schrank: positiv in der Nische */
export function nische(q, x, y, z) { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.yaw), s = Math.sin(q.yaw), u = Math.abs(dx * c - dz * s), v = dx * s + dz * c; return Math.min(1.2 - u, v + 0.5, 1.9 - v, q.unten + q.h + 0.32 - y, 0.7); }

/** Um ein Haus herum: Tropfsteine an der hohen Decke, Brocken und Säulen am Rand, nie vor der Tür */
function hausfels(L, N, k, o) { const h = k.haus, w = (n) => wurf(k.i, k.j, 700 + n, N.seed), frei = (x, z, r) => Math.max(Math.abs(x - h.ox) - h.X, Math.abs(z - h.oz) - h.Z) > r && !h.tueren.some((t) => t.aussen && Math.hypot(x - t.x, z - t.z) < (t.haupt ? 19 : 8)); for (let i = 0; i < 46; i++) { const a = w(i) * 6.283, r = k.r * Math.sqrt(w(60 + i)) * 0.95, x = k.x + Math.cos(a) * r, z = k.z + Math.sin(a) * r, q = w(120 + i); N.schnitt(x, z, o); if (o.d < 0.3) continue; const decke = k.y + k.H, haus = !frei(x, z, 0.6); if (o.innen || haus) { if (q > 0.35) L.push([1, x, decke + 0.6, z, decke - (0.6 + 2.4 * q), 0.25 + 0.5 * q, q]); continue; } L.push([1, x, o.oben + 0.5, z, o.oben - (o.oben - o.unten) * (0.1 + 0.42 * q), 0.25 + 0.55 * q, q]); if (frei(x, z, 2.2) && q > 0.3) L.push(q > 0.86 ? [0, x, o.unten - 0.5, z, o.oben + 0.8, 0.7 + q, q] : q > 0.6 ? [3, x, o.unten, z, 0, 0.5 + 1.2 * q, q] : [2, x, o.unten - 0.3, z, o.unten + 0.6 + 1.8 * q, 0.25 + 0.35 * q, q]); } }
/** Wie weit reichen Boden und Decke hier? Liefert die Werte einer Säule von Stellen für dichte() */
export function lot(N, M, x, z, o) { N.schnitt(x, z, o, M); if (o.innen) { o.unten = o.fels - 0.25; o.oben = o.y + o.H; } o.R = Math.min(Math.max(o.w, 1.1), 4.2); return o; }
/** Dichte an der Höhe y. o: lot(), S: Steine in der Nähe, e: Ebene. o.rinne: So viel tiefer hat ein Bach den Boden ausgewaschen (karst.js) */
export function dichte(o, x, y, z, S, e) {
  const p = o.p < 3 ? 2.3 : 5, rn = o.rinne || 0, H = o.H + 0.5 + rn, m = o.y + H * 0.5 - 0.25 - rn, q = Math.abs(y - m) / (H * 0.5), u = klemm((o.R - o.d) / o.R, 0, 3), k = (u ** p + q ** p) ** (1 / p); let f = Math.min(o.R, H * 0.5) * (1 - k); const boden = y - o.unten, frei = klemm((boden - 0.15) / 1.7, 0, 1), r = o.roh;
  // Gewachsener Fels wirft Falten und Nasen; gehauener Fels zeigt die Kanten der Spitzhacke
  if (f > -1.6 && f < 2.4) { const a = rau3(x * 0.42, y * 0.55, z * 0.42, 11), b = rau3(x * 1.05, y * 1.3, z * 1.05, 23), c = rau3(x * 2.4, y * 2.4, z * 2.4, 37), band = Math.abs(((y * 0.62 + 0.55 * rau3(x * 0.13, y * 0.1, z * 0.13, 5)) % 1 + 1) % 1 - 0.5) * 2; if (o.karst) f += frei * (0.34 * a * r + 0.2 * b * r + 0.1 * c + 0.06 * (1 - r) * b - schicht(x, y, z) * (0.25 + 0.75 * r)); else f += frei * (misch(0.2, 0.72, r) * a + misch(0.2, 0.36, r) * b + misch(0.13, 0.13, r) * c + misch(0.02, 0.24, r) * (band - 0.5)); if (e === 2) { const h = 1 - Math.abs(rau3(x * 0.6, y * 0.6, z * 0.6, 61)); f -= frei * 0.55 * h ** 7; } }
  const s = 0.5; { const h = klemm(0.5 + (0.5 * (boden - f)) / s, 0, 1); f = misch(boden, f, h) - s * h * (1 - h) * 0.6; }
  for (const t of S) { const dx = x - t[1], dz = z - t[3], R = t[5]; let g; const l = Math.sqrt(dx * dx + dz * dz); if (l > R * 2.6 + 0.8) continue; if (t[0] === 0) { const v = klemm((y - t[2]) / (t[4] - t[2]), 0, 1), ta = 1 + 1.3 * (Math.abs(v - 0.46) * 2) ** 3.2; g = l - R * ta * (1 + 0.13 * Math.sin(y * 2.1 + t[6] * 20) + 0.1 * Math.sin(Math.atan2(dz, dx) * 5 + y)); } else if (t[0] === 3) { const v = y - t[2] - R * 0.25; g = Math.sqrt(dx * dx * 0.8 + v * v * 1.7 + dz * dz) - R * (1 + 0.25 * rau3(x * 1.7, y * 1.7, z * 1.7, 71)); } else { const v = (y - t[2]) / (t[4] - t[2]); if (v < -0.4 || v > 1.12) continue; g = l - R * Math.max(0, 1 - v) ** 0.8 * (1 + 0.16 * Math.sin(y * 9 + t[6] * 40)) + (v > 1 ? (v - 1) * 2 : 0); g *= 0.86; } const w = 0.22, h = klemm(0.5 + (0.5 * (g - f)) / w, 0, 1); f = misch(g, f, h) - w * h * (1 - h); }
  return f;
}
