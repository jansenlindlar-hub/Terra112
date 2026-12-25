// Haine: die Bäume der Oberwelt.
//
// GENESIS erfindet Pflanzen, aber keinen Wald – seine höchste reicht einem Baum bis ans Knie. Landschaft braucht Größe: etwas,
// das über den Hügel ragt, Schatten wirft und einen Rand hat, aus dem man heraustritt. Jede Welt bekommt darum fünf eigene
// Baumgestalten, gewachsen aus ihrer Startzahl: Schirme, Wolken, Flammen, Weiden – mit Laub aus einzelnen Blättern in den
// Farben ihres Klangs (farbklang.js). Zwei tragen Laub, zwei blühen, einer ist etwas Besonderes.
//
// Sie stehen in Hainen, nicht im Raster: wald() sagt, wo Wald ist, und der Boden (boden.js) liegt dort im Schatten, auch wenn die
// Bäume selbst nur noch Bilder sind. Jeder Hain hat seine Art. Auf freien Wiesen steht hier und da ein einzelner alter Baum, und
// zu den besonderen Orten führt eine Allee.

import { rng } from '../../core/math.js';
import { oklch } from '../../evolve/color.js';
import { makeName } from '../../evolve/library.js';
import { tonMisch } from './farbklang.js';
import { lage, rauschen } from './stoff.js';

const TAU = 6.283185307, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Wie sehr hier Wald ist, 0…1; Zwilling von gwWald (boden.js). h: Höhe über dem Meer, s: Steigung */
export const wald = (x, z, h, s) => glatt(0.56, 0.665, rauschen(x * 0.0036 + 41.3, z * 0.0036 + 41.3) * 0.62 + rauschen(x * 0.019 + 11.7, z * 0.019 + 11.7) * 0.26 + rauschen(x * 0.083 + 5.3, z * 0.083 + 5.3) * 0.12) * (1 - glatt(0.5, 0.75, s)) * glatt(4, 9, h) * (1 - glatt(0.34, 0.5, h / lage.amp));

// ───────────────────────────────────────────────────────────────── Wuchs ──

/** Sammelt ein Netz: Rohre (Holz) und Blätter */
class Netz {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  ecke(x, y, z, nx, ny, nz, f) { const l = Math.hypot(nx, ny, nz) || 1; this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.c.push(f[0], f[1], f[2]); return this.p.length / 3 - 1; }
  /** Ast: Punkte [x, y, z, Dicke] */
  rohr(P, kanten, f0, f1) {
    let vor = null; const N = P.length; for (let k = 0; k < N; k++) { const a = P[Math.max(0, k - 1)], b = P[Math.min(N - 1, k + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; d.forEach((x, i) => { d[i] = x / l; }); const u = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [1, 0, 0], ul = Math.hypot(...u) || 1; u.forEach((x, i) => { u[i] = x / ul; }); const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], t = k / (N - 1), f = [0, 1, 2].map((i) => misch(f0[i], f1[i], t)), R = [];
      for (let e = 0; e < kanten; e++) { const w = (e / kanten) * TAU, c = Math.cos(w), s = Math.sin(w), nx = u[0] * c + v[0] * s, ny = u[1] * c + v[1] * s, nz = u[2] * c + v[2] * s; R.push(this.ecke(P[k][0] + nx * P[k][3], P[k][1] + ny * P[k][3], P[k][2] + nz * P[k][3], nx, ny, nz, f)); } if (vor) for (let e = 0; e < kanten; e++) { const g = (e + 1) % kanten; this.i.push(vor[e], R[e], vor[g], vor[g], R[e], R[g]); } vor = R; }
  }
  /** Ein Blatt, leicht gefaltet: nah mit runder Kante (vier Dreiecke), fern als Raute (zwei). d: Richtung nach außen (Normale), t: Richtung der Spitze */
  blatt(x, y, z, d, t, l, b, f, rund = false) {
    const s = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]], g = f.map((v) => v * 1.14), P = (q, w, c, n = 0) => this.ecke(x + t[0] * l * q + s[0] * b * w, y + t[1] * l * q + s[1] * b * w - Math.abs(w) * b * 0.22 - q * q * l * 0.12, z + t[2] * l * q + s[2] * b * w, d[0] + s[0] * n, d[1] + s[1] * n, d[2] + s[2] * n, c), a = P(0, 0, f.map((v) => v * 0.74)), h = P(1, 0, g);
    if (!rund) { const e = P(0.44, 1, f, 0.35), i = P(0.44, -1, f, -0.35); this.i.push(a, e, h, a, h, i); return; } const e = P(0.3, 0.92, f, 0.35), e2 = P(0.7, 0.78, g, 0.35), i = P(0.3, -0.92, f, -0.35), i2 = P(0.7, -0.78, g, -0.35); this.i.push(a, e, e2, a, e2, h, a, h, i2, a, i2, i);
  }
  /** Der dunkle Kern einer Laubwolke: hält das Licht auf, damit man nicht hindurchsieht */
  kern(x, y, z, a, b, f0, f1, fein) { const N = fein ? 9 : 5, M = fein ? 5 : 2, R = []; for (let j = 0; j <= M; j++) { const v = (j / M) * Math.PI, L = []; for (let i = 0; i < N; i++) { const u = (i / N) * TAU + j * 0.4, q = 1 + 0.12 * Math.sin(u * 3 + j * 2 + x), d = [Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)], t = klemm(d[1] * 0.5 + 0.42, 0, 1), f = [0, 1, 2].map((k) => misch(f0[k] * 0.62, f1[k] * 0.5, t * t)); L.push(this.ecke(x + d[0] * a * q, y + d[1] * b * q, z + d[2] * a * q, d[0], d[1] + 0.25, d[2], f)); } R.push(L); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const k = (i + 1) % N; this.i.push(R[j][i], R[j][k], R[j + 1][i], R[j][k], R[j + 1][k], R[j + 1][i]); } }
  fertig() { let hoch = 0, rad = 0; for (let i = 0; i < this.p.length; i += 3) { hoch = Math.max(hoch, this.p[i + 1]); rad = Math.max(rad, Math.hypot(this.p[i], this.p[i + 2])); } return { position: Float32Array.from(this.p), normal: Float32Array.from(this.n), color: Uint8Array.from(this.c, (x) => Math.round(klemm(x, 0, 1) * 255)), index: Uint32Array.from(this.i), height: hoch, radius: rad }; }
}

/** Das Gerüst eines Baums: Äste und Laubwolken [x, y, z, Halbmesser waagrecht, senkrecht]. Beide Feinheiten teilen es */
function geruest(art, r) {
  const A = [], W = [], H = { schirm: 9 + 4 * r(), wolke: 8 + 4.5 * r(), flamme: 12 + 6 * r(), weide: 9.5 + 3.5 * r() }[art], dick = H * (0.026 + 0.012 * r()), nx = (r() - 0.5) * 0.22 * H, nz = (r() - 0.5) * 0.22 * H, kr = art === 'schirm' ? 0.62 : art === 'flamme' ? 0.94 : art === 'weide' ? 0.6 : 0.5, stamm = (t) => [nx * t * t + Math.sin(t * 4 + nx) * 0.02 * H, H * kr * t, nz * t * t + Math.cos(t * 3.3 + nz) * 0.02 * H]; { const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([...stamm(t), dick * (i === 0 ? 1.75 : 1 - 0.5 * t)]); } A.push(P); }
  const ast = (t0, a, weit, hoch, d) => { const S = stamm(t0), e = [S[0] + Math.cos(a) * weit, S[1] + hoch, S[2] + Math.sin(a) * weit], P = []; for (let i = 0; i <= 4; i++) { const t = i / 4; P.push([misch(S[0], e[0], t ** 0.8), misch(S[1], e[1], t ** 1.35), misch(S[2], e[2], t ** 0.8), d * (1 - 0.72 * t)]); } A.push(P); return e; };
  if (art === 'schirm') { const n = 5 + Math.floor(3 * r()), R = H * (0.36 + 0.1 * r()); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.5, e = ast(0.72 + 0.26 * r(), a, R * (0.62 + 0.3 * r()), H * (0.24 + 0.08 * r()), dick * 0.5); W.push([e[0], e[1] + H * 0.02, e[2], R * (0.42 + 0.12 * r()), R * 0.17]); } W.push([nx, H * 0.93, nz, R * 0.62, R * 0.2]); }
  else if (art === 'wolke') { const n = 5 + Math.floor(2 * r()), R = H * (0.26 + 0.06 * r()); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.7, e = ast(0.6 + 0.35 * r(), a, R * (0.75 + 0.35 * r()), H * (0.12 + 0.16 * r()), dick * 0.55); W.push([e[0], e[1] + R * 0.2, e[2], R * (0.55 + 0.2 * r()), R * (0.46 + 0.14 * r())]); } W.push([nx, H * 0.8, nz, R * 0.85, R * 0.72]); W.push([nx * 0.5, H * 0.62, nz * 0.5, R * 0.9, R * 0.5]); }
  else if (art === 'flamme') { const n = 7, R = H * (0.105 + 0.03 * r()); for (let i = 0; i < n; i++) { const t = 0.2 + 0.8 * (i / (n - 1)), S = stamm(t), g = Math.sin(Math.PI * (0.16 + 0.8 * t)) ** 0.8; W.push([S[0] + (r() - 0.5) * R * 0.7, S[1] + R * 0.6, S[2] + (r() - 0.5) * R * 0.7, R * (0.45 + 0.85 * g), R * (1 + 0.5 * r())]); } }
  else { const n = 6, R = H * (0.3 + 0.05 * r()); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.5, e = ast(0.7 + 0.28 * r(), a, R * (0.7 + 0.25 * r()), H * (0.22 + 0.08 * r()), dick * 0.5); W.push([e[0], e[1], e[2], R * 0.42, R * 0.26]); } W.push([nx, H * 0.88, nz, R * 0.7, R * 0.34]); }
  return { A, W, H, art };
}

/** Kleidet ein Gerüst ein. fein: nah (rund 3000 Dreiecke) oder fern (rund 300) */
function kleide(G, f, fein, saat) {
  const N = new Netz(), r = rng(saat), { A, W, H, art } = G; A.forEach((P, i) => N.rohr(fein ? P : [P[0], P[Math.floor(P.length / 2)], P[P.length - 1]], fein ? (i ? 4 : 7) : i ? 3 : 4, f.holz, i ? f.ast : f.ast)); let V = 0; for (const w of W) V += (w[3] * w[3] * w[4]) ** (2 / 3); const alle = fein ? 280 : 72, gr = Math.sqrt(V / alle) * (fein ? 2.45 : 2.75);
  for (const [x, y, z, a, b] of W) {
    N.kern(x, y, z, a * 0.66, b * 0.66, f.tief, f.hell, fein); const n = Math.max(6, Math.round((alle * (a * a * b) ** (2 / 3)) / V)); for (let k = 0; k < n; k++) {
      const cy = 1 - (2 * (k + 0.5)) / n, s = Math.sqrt(Math.max(0, 1 - cy * cy)), w = k * 2.399963 + saat, d = [Math.cos(w) * s, cy, Math.sin(w) * s], q = 0.7 + 0.3 * r(), X = x + d[0] * a * q, Y = y + d[1] * b * q, Z = z + d[2] * a * q, no = [d[0] * 0.85 + (r() - 0.5) * 0.35, d[1] * 0.75 + 0.42, d[2] * 0.85 + (r() - 0.5) * 0.35], l = Math.hypot(...no); no.forEach((v, i) => { no[i] = v / l; });
      const licht = klemm(0.28 + 0.62 * (cy * 0.5 + 0.5) + 0.35 * ((Y / H) - 0.6) + (r() - 0.5) * 0.24, 0, 1), F = [0, 1, 2].map((i) => misch(f.tief[i], f.hell[i], licht)); if (f.tupf && r() < f.tupf.wie) for (let i = 0; i < 3; i++) F[i] = misch(F[i], f.tupf.f[i], 0.85);
      for (let e = 0, m = fein ? 2 : 1; e < m; e++) { const v = r() * TAU + e * 2.1, t0 = [Math.cos(v), (r() - 0.66) * 1.1, Math.sin(v)], p = t0[0] * no[0] + t0[1] * no[1] + t0[2] * no[2], t = t0.map((u, i) => u - no[i] * p * 0.62), tl = Math.hypot(...t) || 1; N.blatt(X, Y, Z, no, t.map((u) => u / tl), gr * (0.8 + 0.5 * r()), gr * f.breit * (0.85 + 0.3 * r()), F, fein); }
    }
  }
  if (art === 'weide') { const n = fein ? 80 : 26; for (let k = 0; k < n; k++) { const [x, y, z, a] = W[k % (W.length - 1)], v = k * 2.399963, q = a * (0.5 + 0.6 * r()), X = x + Math.cos(v) * q, Z = z + Math.sin(v) * q, lang = H * (0.22 + 0.26 * r()), m = fein ? 6 : 2; for (let e = 0; e < m; e++) { const t = (e + 0.5) / m, F = [0, 1, 2].map((i) => misch(f.hell[i], f.tief[i], t * 0.6)); N.blatt(X + Math.cos(v) * t * 0.5, y - lang * t, Z + Math.sin(v) * t * 0.5, [Math.cos(v), 0.25, Math.sin(v)], [Math.cos(v + e) * 0.25, -0.95, Math.sin(v + e) * 0.25], (lang / m) * 1.3, gr * 0.26, F); } } }
  return N.fertig();
}

const merk = new Map();
/** Die fünf Bäume einer Welt, in der Gestalt von Arten für flora.js. seed: Startzahl, q: Farbklang */
export function haine(seed, q) {
  const key = `${seed}|${q.gras.toFixed(3)}|${q.bluete.toFixed(3)}|${q.ton2.toFixed(3)}`; if (merk.has(key)) return merk.get(key); const r = rng((seed ^ 0x5bd1) >>> 0), o = (L, C, h) => { const c = [0, 0, 0]; oklch(L, C, ((h % 1) + 1) % 1, c); return c; }, mische = ['schirm', 'wolke', 'flamme', 'weide'].sort(() => r() - 0.5);
  const holz = [o(0.36, 0.035, 0.13), o(0.5, 0.03, tonMisch(0.15, q.bluete, 0.4)), o(0.74, 0.02, q.bluete)], G = q.gras, laub = (L, h, C = 0.1) => ({ tief: o(L - 0.24, C * 0.8, h + 0.03), hell: o(L + 0.09, C * 1.08, h - 0.012) });
  const P = [
    { art: mische[0], f: { ...laub(0.55, G + 0.025), holz: holz[0], ast: holz[1], breit: 0.34 } }, { art: mische[1], f: { ...laub(0.6, tonMisch(G, 0.25, 0.35)), holz: holz[0], ast: holz[1], breit: 0.4, tupf: { wie: 0.1, f: o(0.8, 0.1, q.ton2) } } },
    { art: mische[0] === 'schirm' ? 'wolke' : 'schirm', f: { ...laub(0.68, q.bluete, 0.115), holz: holz[1], ast: holz[1], breit: 0.46, tupf: { wie: 0.22, f: o(0.9, 0.04, q.bluete) } } }, { art: mische[2], f: { ...laub(0.72, q.ton2, 0.095), holz: holz[2], ast: holz[1], breit: 0.4, tupf: { wie: 0.16, f: o(0.86, 0.06, tonMisch(q.ton2, 0.25, 0.5)) } } },
    { art: mische[3], f: { ...laub(0.8, tonMisch(q.bluete, 0.24, 0.5), 0.05), holz: holz[2], ast: holz[2], breit: 0.42 } },
  ];
  const L = P.map(({ art, f }, i) => { const g = geruest(art, rng((seed + i * 7919) >>> 0)); let voll = null, fern = null; const nah = () => (voll ||= kleide(g, f, true, seed % 1000 + i)), weit = () => (fern ||= kleide(g, f, false, seed % 1000 + i)); return { id: `hain${i}`, hain: i + 1, art: 'pflanze', dom: 'form', name: makeName((seed ^ (i * 2654435)) >>> 0, 2), quelltext: `${key}|${i}`, dichte: 1, wind: 0.22, glow: 0, stimmung: 0, geist: 0, gang: null, habitat: () => 0, get height() { return nah().height; }, get radius() { return nah().radius; }, get mesh() { return nah(); }, get lod() { return weit(); } }; });
  merk.clear(); merk.set(key, L); return L;
}

/**
 * Bäume in einem Feld. nimm(x, y, z, Größe, Drehung, Nummer 0…4, Rang)
 * @param {object} o { x0, z0, w: Kante, h, level, frei: (x, z, r) → darf, zu: (x, z, r) → Haus im Weg, r: Zufall }
 */
export function pflanze({ x0, z0, w, h, level, frei, zu, r }, nimm) {
  const d = 8.4, n = Math.floor(w / d); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.15 + 0.7 * r()) * (w / n), z = z0 + (j + 0.15 + 0.7 * r()) * (w / n), a = r(), b = r(), c = r(); const Y = h(x, z), y = Y - level; if (y < 4) continue; const g = rauschen(x * 0.0036 + 41.3, z * 0.0036 + 41.3); if (g < 0.4 && a > 0.012) continue; const s = Math.hypot(h(x + 2.5, z) - Y, h(x, z + 2.5) - Y) / 2.5, dicht = wald(x, z, y, s), allein = a < 0.0065 && s < 0.35 && y < lage.amp * 0.3; if (a > dicht * 0.8 && !allein) continue; if (!frei(x, z, 3) || zu(x, z, 2.5)) continue;
    const art = allein ? (b < 0.5 ? 2 : b < 0.8 ? 3 : 4) : c < 0.2 ? Math.floor(b * 4.99) : Math.min(4, Math.floor(rauschen(x * 0.0061 + 90, z * 0.0061 + 17) * 6.4 - 0.7) + 0) ; nimm(x, Y - 0.12 - 0.5 * s, z, (allein ? 1.05 + 0.4 * b : 0.62 + 0.62 * dicht * (0.5 + 0.5 * b)), c * TAU, klemm(art, 0, 4), b);
  }
}

// ───────────────────────────────────────────────────────────── Weg und Allee ──

/** So weit führt der Weg vom Rand eines Orts ins Land hinaus [m] */
export const WEG = 150;
/** Seitliche Lage des Wegs in v Metern Entfernung von der Mitte (in Koordinaten des Orts); Zwilling im Boden-Shader (orte.js) */
export const wegMitte = (v, R) => Math.sin((v - R * 1.1) * 0.024) * 9 * glatt(R * 1.1, R * 1.1 + 70, v);
/** Alleebäume eines Orts: nimm wie oben */
export function allee(o, h, level, nimm) {
  const R = o.R, r = rng((Math.abs(Math.round(o.x * 13 + o.z * 7)) + 5) >>> 0), art = Math.floor(r() * 4.99), E = o.E, b = (E?.wegbreite || 3) * 0.5 + 3.4; if (!E?.weg) return; for (let v = R * 1.42; v < R * 1.1 + WEG; v += 10.5) for (const s of [-1, 1]) { const u = wegMitte(v, R) + s * (b + 0.7 * r()), w = v + (r() - 0.5) * 1.6, x = o.x + u * o.c + w * o.s, z = o.z - u * o.s + w * o.c, Y = h(x, z), y = Y - level, g = r(); if (y < 1.6 || Math.hypot(h(x + 3, z) - Y, h(x, z + 3) - Y) > 2.4 || (lage.orte && lage.orte.wo(x, z)?.o !== o && lage.orte.wo(x, z)?.l < 1.3)) continue; nimm(x, Y - 0.15, z, 0.62 + 0.18 * g, g * TAU, art, 0.1); }
}
