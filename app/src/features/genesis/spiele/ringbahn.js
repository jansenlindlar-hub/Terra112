// Bahnen aus Lichtringen über einem Ort. GENESIS entwirft viele: geschlossene Kurven aus Schwingungen, mit Aufstiegen, Stürzen und Bögen dicht über dem
// Boden. Jede wird von gerechneten Piloten abgeflogen (flug.js), und behalten wird die, die am meisten zu bieten hat und trotzdem fliegbar ist.
//
// Hier steht auch, wie der eigene beste Flug aufgeschrieben wird, damit er als Schatten mitfliegen kann. Reine Rechnung.

import { TAU, glatt, klemm, streu, winkel, wuerfel } from './bahn.js';
import { Flieger, Lotse, durchflug } from './flug.js';

export const TAKT = 0.15, STRAFE = 3;

/** Ein Entwurf. o: { seed, x, z, R: Halbmesser des Orts, h(x, z), meer, hart: [[x, z, r, Oberkante], …] } → { ringe, lang } oder null */
export function entwirf({ seed, x, z, R, h, meer = 0, hart = [] }) {
  const r = wuerfel(seed), um = R < 56 ? 3 : r() < 0.3 && R > 60 ? 1 : 2, W = [], n = 280, G = klemm(R * (um === 1 ? 1.35 : 1.0), um === 1 ? 88 : 44, 120), a = [0.5, 0.42, 0.34, 0.3, 0.2, 0.12].map((q) => [(r() * 2 - 1) * G * q * (um === 1 ? 0.7 : 1), r() * TAU]), b = Array.from({ length: 4 }, (_, k) => [((r() - 0.5) * 34) / (k * 0.6 + 1), r() * TAU]), hoch = 13 + 15 * r(), ph = r() * TAU, dr = r() < 0.5 ? -1 : 1, tief = r() * TAU, tiefB = 0.5 + 0.5 * r();
  for (let i = 0; i < n; i++) { const u = (i / n) * TAU, w = ph + dr * u * um; let q = G, y = hoch; for (let k = 0; k < 6; k++) { q += a[k][0] * Math.sin((k + 1) * u + a[k][1]); if (k < 4) y += b[k][0] * Math.sin((k + 1) * u + b[k][1]); } { const e = Math.abs(winkel(u - tief)); y = y * glatt(0.1, tiefB + 0.35, e) + 3 * (1 - glatt(0.1, tiefB + 0.35, e)); } q = Math.max(16, q); const px = x + Math.sin(w) * q, pz = z - Math.cos(w) * q; W.push([px, 0, pz, y]); }
  // Höhe über Land und Wasser; Wahrzeichen werden überflogen oder umflogen
  for (const p of W) { let g = Math.max(h(p[0], p[2]), meer); for (const [hx, hz, hr, ho] of hart) { const d = Math.hypot(p[0] - hx, p[2] - hz); if (d < hr + 7) g = Math.max(g, ho * glatt(hr + 7, hr + 3, d) + g * (1 - glatt(hr + 7, hr + 3, d))); } p[1] = g + klemm(p[3], 5.2, 62); } for (let k = 0; k < 7; k++) { const Y = W.map((p) => p[1]); for (let i = 0; i < n; i++) W[i][1] = Math.max(Y[i] * 0.4 + 0.3 * (Y[(i + 1) % n] + Y[(i + n - 1) % n]), k > 3 ? Y[i] - 1 : -1e9); }
  const L = [0]; for (let i = 0; i < n; i++) { const p = W[i], q = W[(i + 1) % n]; L.push(L[i] + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); } const lang = L[n], zahl = klemm(Math.round(lang / 47), 12, 26), bei = (s) => { s = ((s % lang) + lang) % lang; let i = 0; while (L[i + 1] < s) i++; const t = (s - L[i]) / (L[i + 1] - L[i] || 1), p = W[i], q = W[(i + 1) % n]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; }; if (lang < 700 || lang > 1320) return null;
  const ringe = []; for (let i = 1; i <= zahl; i++) { const s = (i / zahl) * lang, p = bei(s), v = bei(s - 7), k = bei(s + 7), l = Math.hypot(k[0] - v[0], k[1] - v[1], k[2] - v[2]) || 1; ringe.push({ x: p[0], y: p[1], z: p[2], nx: (k[0] - v[0]) / l, ny: (k[1] - v[1]) / l, nz: (k[2] - v[2]) / l, r: 4.6 - 0.9 * r() }); } const p = bei(0), q = bei(9), start = { x: p[0], y: p[1], z: p[2], psi: Math.atan2(q[0] - p[0], -(q[2] - p[2])) }; return { ringe, lang, start, seed, bei };
}

/** Fliegt eine Bahn ab. @returns {{ zeit, durch, mitte, fehlt, tief: kleinster Abstand zum Boden }} */
export function flieg(B, koennen, seed, h, meer = 0) {
  const F = new Flieger(), P = new Lotse(koennen, seed), dt = 1 / 24; F.setze(B.start.x, B.start.y, B.start.z, B.start.psi); let i = 0, t = 0, durch = 0, mitte = 0, fehlt = 0, tief = 1e9; while (i < B.ringe.length && t < 160) { const Z = B.ringe[i]; P.denke(F, Z, B.ringe[i + 1], dt); const x = F.x, y = F.y, z = F.z; F.schritt(dt, P.lenk, P.hoch); const g = Math.max(h(F.x, F.z), meer); tief = Math.min(tief, F.y - g); if (F.y < g + 1.6) F.y = g + 1.6; t += dt; const e = durchflug(Z, x, y, z, F); if (e === 'vorbei') { fehlt++; i++; } else if (e) { durch++; if (e === 'mitte') { mitte++; F.schwung(); } i++; } } return { zeit: t + fehlt * STRAFE, durch, mitte, fehlt: fehlt + (B.ringe.length - i), tief };
}

/** Wie viel Spaß verspricht eine Bahn? 0 … 10, dazu die Messwerte */
export function benote(B, h, meer = 0) {
  const R = B.ringe, n = R.length, k = flieg(B, 1, 3, h, meer), a = flieg(B, 0.35, 5, h, meer), a2 = flieg(B, 0.35, 8, h, meer); let wende = 0, alt = 0, lo = 1e9, hi = -1e9, nah = 0, steil = 0, knick = 0; for (let i = 0; i < n; i++) { const q = R[i], p = R[(i + 1) % n], w = winkel(Math.atan2(p.nx, -p.nz) - Math.atan2(q.nx, -q.nz)); if (Math.abs(w) > 0.12) { if (alt && Math.sign(w) !== alt) wende++; alt = Math.sign(w); } knick = Math.max(knick, Math.abs(w)); lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); if (q.y - Math.max(h(q.x, q.z), meer) < 9) nah++; steil = Math.max(steil, Math.abs(Math.asin(klemm(q.ny, -1, 1)))); }
  const M = { zeit: k.zeit, anfaenger: (a.zeit + a2.zeit) / 2, durch: k.durch / n, durchA: (a.durch + a2.durch) / 2 / n, mitte: k.mitte / n, wende, spanne: hi - lo, nah: nah / n, steil, knick, ringe: n }; const note = 10 * klemm((M.durch - 0.7) / 0.3, 0, 1) * klemm((M.durchA - 0.35) / 0.35, 0, 1) ** 0.5 * (0.4 + 0.2 * klemm(wende / 5, 0, 1) + 0.18 * klemm((M.spanne - 8) / 24, 0, 1) + 0.12 * klemm(M.nah / 0.3, 0, 1) + 0.1 * klemm((steil - 0.2) / 0.35, 0, 1)) * (k.zeit < 34 || k.zeit > 85 ? 0.5 : 1) * (knick > 1.45 ? 0.7 : 1); return { note, M };
}

/** Sucht die beste Bahn. o wie bei entwirf, dazu versuche. Generator: ein Häppchen je Entwurf */
export function* sucheRinge(o) { const h = o.h; let best = null, n = 0; for (let i = 0; i < (o.versuche || 60); i++) { const B = entwirf({ ...o, seed: streu(`ring/${o.seed}/${i}`) }); if (B) { n++; const q = benote(B, h, o.meer); if (q.note > (best?.note || 0)) best = { ...q, B, seed: B.seed }; } yield; if (best && best.note > 9 && i > 14) break; } if (!best || best.note < 4) return null; best.probiert = n; return best; }

// ─────────────────────────────────────────────────────────────── Der eigene Flug als Schatten ──

/** Schreibt einen Flug auf: ganze Dezimeter gegen den Startpunkt, in festem Takt */
export class Schreiber { constructor(x, y, z) { this.o = [x, y, z]; this.L = []; this.t = 0; } nimm(dt, x, y, z) { this.t += dt; while (this.t >= TAKT) { this.t -= TAKT; if (this.L.length < 2397) this.L.push(Math.round((x - this.o[0]) * 10), Math.round((y - this.o[1]) * 10), Math.round((z - this.o[2]) * 10)); } } }
export class Geist {
  constructor(L, x, y, z) { this.L = L; this.o = [x, y, z]; this.n = Math.floor((L?.length || 0) / 3); }
  /** Ort zur Zeit t → { x, y, z, psi } oder null, wenn er schon im Ziel ist */
  bei(t, out = {}) { const u = t / TAKT - 1, n = this.n; if (n < 3 || u > n - 1) return null; const i = klemm(Math.floor(u), 0, n - 2), f = klemm(u - i, 0, 1), L = this.L, g = (j, k) => L[klemm(j, 0, n - 1) * 3 + k], w = [0, 1, 2].map((k) => { const a = g(i - 1, k), b = g(i, k), c = g(i + 1, k), d = g(i + 2, k); return (0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f)) / 10; }); out.x = this.o[0] + w[0]; out.y = this.o[1] + w[1]; out.z = this.o[2] + w[2]; const dx = g(i + 1, 0) - g(i, 0), dz = g(i + 1, 2) - g(i, 2); if (dx || dz) out.psi = Math.atan2(dx, -dz); return out; }
  /** Wann kam er durch die Ringe? */
  zeiten(ringe) { const Z = []; let i = 0, a = null; for (let t = 0; t < (this.n + 1) * TAKT && i < ringe.length; t += 0.05) { const p = this.bei(t, {}); if (!p) break; const q = ringe[i], d = (p.x - q.x) * q.nx + (p.y - q.y) * q.ny + (p.z - q.z) * q.nz; if (a !== null && a <= 0 && d > 0 && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < q.r + 14) { Z.push(t); i++; a = null; continue; } a = d; } return Z; }
}
