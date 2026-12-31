// Bereiche „land“ und „boden“: Höhenfeld und Farbe der eigenen Welt.
//
// Wie bei den Pflanzen ist das Erbgut kein Bauplan, sondern ein kleiner Schritt, der auf jeder Größenstufe wieder läuft:
// Großform, Täler, Hügel, Kuppen. Er erfährt die Wellen dieser Stufe und die Höhe bisher und sagt, was dazukommt und wie
// die nächste Stufe verbogen wird. Daraus werden Grate, Ebenen, Terrassen oder Inselketten – je nachdem, was er rechnet.
// Vorgegeben ist der Rahmen: vier Stufen, je gedreht und 2,17-fach feiner, als Wellen aus Sinus.
//
// Keine Texturen, keine Zufallstabellen: Nur so liefern Prozessor (Gehen, Bepflanzen) und Grafikkarte (Zeichnen) dieselbe
// Höhe. Befehle mit Sprüngen (step, floor, fract, select) sind hier verboten – das Land bleibt stetig, aus Bauart.
//
// Der Boden ist ein zweites Programm: aus Höhe, Neigung, Feuchte und zwei Fleckenmustern werden Farbton, Helligkeit und
// Buntheit. Die Umrechnung in Rot, Grün, Blau (drei verschobene Kosinuswellen) ist vorgegeben, alles davor schreibt GENESIS.

import { makeSig, Builder, Machine, compile, toGLSL, ranges, glf, instructions, OP, GUARD } from '../lang.js';
import { oklab, len as LEN } from '../color.js';

const pm = (n, r = 1) => ({ n, lo: -r, hi: r }), u01 = (n) => ({ n, lo: 0, hi: 1 });
/** Der Schritt je Größenstufe: a, b die beiden Wellen dieser Stufe, h Höhe bisher, i Stufe 0…1, gross die Lage im Kontinent */
export const LAND = makeSig({ name: 'land', in: [pm('a'), pm('b'), pm('h', 3), u01('i'), pm('gross')], out: [pm('dazu', 1.5), pm('wx', 2), pm('wz', 2)] });
const LANDF = makeSig({ name: 'landschaft', in: [pm('x', 60), pm('z', 60)], out: [pm('hoehe')] });
export const BODEN = makeSig({ name: 'boden', in: [pm('hoch'), u01('steil'), u01('feucht'), pm('fleck'), pm('korn')], out: [{ n: 'farbe', t: 'v', lo: 0, hi: 1 }] });
const BODENF = makeSig({ name: 'bodenkarte', in: [pm('x', 600), pm('z', 600), pm('hoch'), u01('steil'), u01('feucht')], out: [{ n: 'farbe', t: 'v', lo: 0, hi: 1 }] });
export const LAND_LIMIT = 60, BODEN_LIMIT = 48, AMP = [260, 900], OCTAVES = 4;

/** Baut aus dem Schritt die ganze Landschaft (alle Stufen ausgerollt, vereinfacht) als ein Programm. */
export function frameLand(step) {
  const b = new Builder(LANDF), k = (v) => b.k(v), mul = (x, y) => b.mk(OP.mul, x, y), add = (x, y) => b.mk(OP.add, x, y), mad = (x, m, c) => add(mul(x, k(m)), c), sin = (x) => b.mk(OP.sin, x);
  const x = 0, z = 1;
  const gross = mul(sin(mad(x, 0.31, k(0.8))), sin(mad(z, 0.27, k(2.1))));
  let X = add(mul(x, k(1.15)), mad(sin(mad(z, 0.83, k(1.7))), 1.1, k(0.6))), Z = add(mul(z, k(1.15)), mad(sin(mad(x, 0.91, k(0.4))), 1.1, k(1.9))), h = k(0), amp = 1;
  for (let i = 0; i < OCTAVES; i++) {
    const [d, wx, wz] = b.embed(step, [sin(X), sin(Z), h, k(Math.round((i * 1000) / (OCTAVES - 1)) / 1000), gross]);
    h = add(h, mul(d, k(amp))); amp *= 0.46;
    if (i === OCTAVES - 1) break;
    const nx = add(add(mul(X, k(1.736)), mul(Z, k(-1.302))), wx), nz = add(add(mul(X, k(1.302)), mul(Z, k(1.736))), wz);
    X = nx; Z = nz;
  }
  return b.finish([mul(h, k(0.6))]);
}
/** Boden mit seinen zwei Fleckenmustern (groß: rund 300 m, fein: rund 12 m) als ein Programm. */
export function frameGround(p) {
  const b = new Builder(BODENF), k = (v) => b.k(v), mul = (x, y) => b.mk(OP.mul, x, y), add = (x, y) => b.mk(OP.add, x, y), sin = (x) => b.mk(OP.sin, x), x = 0, z = 1;
  const wave = (f, g, q) => { const s = sin(add(mul(z, k(g)), k(q))); return mul(sin(add(mul(x, k(f)), mul(s, k(1.4)))), sin(add(add(mul(z, k(f * 0.9)), mul(x, k(g * 0.7))), mul(s, k(0.8))))); };
  return b.finish(b.embed(p, [2, 3, 4, wave(1.9, 1.1, 0.3), wave(41, 27, 1.3)]));
}

const BAN = new Set([OP.step, OP.floor, OP.fract, OP.sel]);
/** Stetig, kurz genug und ohne unbewiesene Division? p: ganze Landschaft (frameLand). @returns {string|null} Grund der Ablehnung */
export function landContract(p) {
  if (instructions(p) > LAND_LIMIT) return 'zu viele Befehle';
  for (const q of p.nodes) if (BAN.has(q[0])) return 'nicht stetig';
  const g = ranges(p).g;
  for (const f of g) if (f & (GUARD.div | GUARD.wide | GUARD.limit)) return 'Division oder Winkel nicht beweisbar sicher';
  return null;
}
export const bodenContract = (p) => (instructions(p) > BODEN_LIMIT ? 'zu viele Befehle' : null);

/** Höhe in Metern als JavaScript-Funktion (x, z in Metern) */
export function landJS(p, amp) { const f = compile(p), I = new Float64Array(2), O = new Float64Array(1); return (x, z) => { I[0] = x * 0.001; I[1] = z * 0.001; f(I, null, O); return O[0] * amp; }; }
export const landGLSL = (p, amp) => `${toGLSL(p, 'gLandK', 'Land von GENESIS (Kilometer, Anteil der Höhe)')}\nfloat gLand(vec2 p) { return gLandK(p.x * 0.001, p.y * 0.001) * ${glf(amp)}; }`;

/** Farbton, Helligkeit, Buntheit → lineares RGB; dieselbe Formel steht in bodenGLSL. */
export function earthColor(t, l, s, out, i = 0) {
  const a = 0.05 + 0.62 * l * l, b = 0.55 * s;
  for (let k = 0; k < 3; k++) out[i + k] = Math.min(1, Math.max(0, a * (1 + b * Math.cos(6.28318 * (t - k * 0.3333)))));
}
/** Dieselbe Bodenfarbe auf dem Prozessor: (x, z in Metern, Höhe in Metern, Steigung, Feuchte 0…1, out: lineares RGB) – für Bewuchs und Farbklang der Oberwelt */
export function bodenJS(p) { const f = compile(p), I = new Float64Array(5), O = new Float64Array(3); return (x, z, h, steigung, feucht, out) => { I[0] = x * 0.01; I[1] = z * 0.01; I[2] = Math.min(1, Math.max(-1, h / 900)); I[3] = Math.min(1, Math.max(0, 1 - 1 / Math.sqrt(1 + steigung * steigung))); I[4] = Math.min(1, Math.max(0, feucht)); f(I, null, O); earthColor(O[0], O[1], O[2], out); return out; }; }
export const bodenGLSL = (p) => `${toGLSL(p, 'gBodenT', 'Boden von GENESIS (Farbton, Helligkeit, Buntheit)')}
vec3 gBoden(vec3 p, vec3 n, float h, float feucht) {
  vec3 t = gBodenT(p.x * 0.01, p.z * 0.01, clamp(h / 900.0, -1.0, 1.0), clamp(1.0 - n.y, 0.0, 1.0), clamp(feucht, 0.0, 1.0));
  return clamp((0.05 + 0.62 * t.y * t.y) * (1.0 + 0.55 * t.z * cos(6.28318 * (vec3(t.x) - vec3(0.0, 0.3333, 0.6666)))), 0.0, 1.0);
}`;
/** Vorschlag für die Feuchte 0…1: nah am Meer und in Senken nass, oben und am Hang trocken. Vorgegeben, nicht entwickelt. */
export const moisture = (h, slope) => Math.min(1, Math.max(0, 0.78 - h / 620 - slope * 0.35));

export const LAND_GERM = 'dazu = a * b\nwx = 0.4 * a\nwz = 0.4 * b';
export const BODEN_GERM = 'farbe = vec3(0.3 - 0.2 * steil, 0.5 + 0.3 * hoch + 0.05 * fleck, 0.4)';

/** Was das Auge am Land misst (Karte 8 × 8 km und Stichproben der Steigung im Schrittmaß). */
export const LAND_SIGHT = ['meer', 'rau', 'steil', 'klippe', 'eben', 'kueste', 'relief', 'wieder', 'schief', 'gipfel', 'richtung', 'wechsel'];
const LN = 48, map = new Float64Array(LN * LN), vm = new Machine(), I = new Float64Array(5), O = new Float64Array(3);
const at = (x, z) => { I[0] = x; I[1] = z; vm.run(I, null, O); return O[0]; };

/** @returns {boolean} false: Vertrag verletzt – kein Land, oder nirgends begehbar */
export function lookLand(p, amp, F) {
  F.fill(0); vm.load(p);
  const D = 8 / (LN - 1);
  let sea = 0, s1 = 0, s2 = 0, mean = 0;
  for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) { const h = at(-4 + i * D, -4 + j * D); map[j * LN + i] = h; if (h < 0) sea++; mean += h; }
  mean /= LN * LN;
  let coast = 0, peaks = 0, c1 = 0, c2 = 0, xx = 0, zz = 0, xz = 0, change = 0, sign = 0;
  for (let j = 1; j < LN - 1; j++) for (let i = 1; i < LN - 1; i++) {
    const k = j * LN + i, h = map[k], dx = map[k + 1] - h, dz = map[k + LN] - h;
    if ((h < 0) !== (map[k + 1] < 0)) coast++; if ((h < 0) !== (map[k + LN] < 0)) coast++;
    if (h > 0.02 && h > map[k - 1] && h > map[k + 1] && h > map[k - LN] && h > map[k + LN]) peaks++;
    c1 += Math.abs(dx) + Math.abs(dz); xx += dx * dx; zz += dz * dz; xz += dx * dz;
    if (i + 7 < LN && j + 7 < LN) { c2 += Math.abs(map[k + 7] - h) + Math.abs(map[k + 7 * LN] - h); sign++; }
    s2 += (h - mean) ** 2; s1 += (h - mean) ** 3;
  }
  const n = (LN - 2) ** 2, va = Math.sqrt(s2 / n);
  if (va * amp < 6 || sea > LN * LN * 0.97) return false;
  let walk = 0, cliff = 0, flat = 0, sl = 0, q = 0, wall = 0, cut = 0, dead = 0;
  for (let t = 0; t < 260; t++) {
    const x = -3.8 + 7.6 * ((t * 0.7548776662) % 1), z = -3.8 + 7.6 * ((t * 0.5698402909) % 1), h = at(x, z);
    // Technischer Vertrag: Wände, die kein Geländenetz zeigen kann (steiler als 75° auf zwei Metern), und abgeschnittene Ebenen
    if (LEN(at(x + 0.002, z) - h, at(x, z + 0.002) - h) * amp / 2 > 3.7) wall++; if (h > 0.985 || h < -0.985) cut++;
    if (h < 0) continue;
    const g = LEN(at(x + 0.02, z) - h, at(x, z + 0.02) - h) * amp / 20; q++; sl += Math.min(3, g); if (g > 1) cliff++; else walk++; if (g < 0.12) flat++; if (g < 0.001) dead++;
  }
  if (q < 6 || walk < q * 0.15 || wall > 8 || cut > 30 || dead > q * 0.5) return false;
  // Wiederholung: ähnelt die Karte sich selbst nach einer Verschiebung?
  let rep = 0;
  for (const [a, b] of [[12, 0], [0, 12], [17, 0], [0, 17], [12, 12], [22, 0], [0, 22], [17, 17], [22, 22]]) { let r = 0, w = 0; for (let j = 0; j + b < LN; j += 2) for (let i = 0; i + a < LN; i += 2) { r += (map[j * LN + i] - mean) * (map[(j + b) * LN + i + a] - mean); w++; } rep = Math.max(rep, r / (w * va * va + 1e-9)); }
  for (let j = 2; j < LN - 2; j += 3) for (let i = 2; i < LN - 2; i += 3) { const k = j * LN + i; change += Math.abs(map[k - 2] + map[k + 2] + map[k - 2 * LN] + map[k + 2 * LN] - 4 * map[k]); }
  const tr = xx + zz, det = Math.sqrt(Math.max(0, (xx - zz) ** 2 / 4 + xz * xz));
  F[0] = sea / (LN * LN); F[1] = Math.log((c2 / (sign || 1) + 1e-4) / (c1 / n + 1e-4)); F[2] = sl / q; F[3] = cliff / q; F[4] = flat / q; F[5] = coast / LN;
  F[6] = va * amp / 300; F[7] = rep; F[8] = s1 / n / (va ** 3 + 1e-9); F[9] = Math.log(1 + peaks); F[10] = tr > 1e-9 ? (2 * det) / tr : 0; F[11] = Math.log(1e-4 + change / 300 / va);
  return true;
}
/** Anteil der Stellen, an denen es auf zwei Metern steiler als 75° ist – Risse und Wände, die ein Geländenetz nicht zeigen kann */
export function rifts(p, amp, n = 3000) {
  vm.load(p); let k = 0; for (let t = 0; t < n; t++) { const x = -6 + 12 * ((t * 0.7548776662) % 1), z = -6 + 12 * ((t * 0.5698402909) % 1), h = at(x, z); if (LEN(at(x + 0.002, z) - h, at(x, z + 0.002) - h) * amp / 2 > 3.7) k++; } return k / n;
}
/** Wo man wohnen kann: Anteil der Stellen im Umkreis von drei Kilometern, die trocken, nicht zu hoch und so eben sind, dass ein Haus darauf steht */
export function bauland(p, amp, n = 420) {
  vm.load(p); let k = 0; for (let t = 0; t < n; t++) { const x = -3 + 6 * ((t * 0.7548776662) % 1), z = -3 + 6 * ((t * 0.5698402909) % 1), h = at(x, z), y = h * amp; if (y > 2 && y < 170 && Math.abs(at(x + 0.022, z) - h) * amp < 4.4 && Math.abs(at(x, z + 0.022) - h) * amp < 4.4) k++; } return k / n;
}
/** Drei Vorlieben für Landschaften als Saat */
export const LAND_TASTES = [
  ['Inselreich', 'note = 0.5 * kueste - 0.35 * abs(meer - 0.3) - 0.3 * wieder - 0.25 * klippe + 0.2 * neu'],
  ['Hochland', 'note = 0.5 * relief + 0.3 * gipfel - 0.4 * wieder - 0.4 * meer - 0.3 * abs(klippe - 0.4) + 0.2 * rau + 0.2 * neu'],
  ['Weite', 'note = 0.4 * eben + 0.4 * rau - 0.4 * wieder + 0.25 * kueste - 0.3 * richtung + 0.2 * neu'],
];

/** Boden: gemessen wird auf dem Land, das es gerade gibt. */
export const BODEN_SIGHT = ['hell', 'kontrast', 'satt', 'bunt', 'zonen', 'fels', 'fein', 'nass', 'abhebung', 'kette'];
const spots = { n: 0, d: new Float64Array(0), pal: [0.5, 0, 0] };
/** Merkt sich Stichproben des Landes, auf denen Böden angesehen werden. palette: mittlere Farbe des Bewuchses in OKLab */
export function prepareGround(p, amp, palette = [0.5, 0, 0]) {
  vm.load(p); const L = [];
  for (let t = 0; t < 420 && L.length < 220 * 5; t++) { const x = -3.8 + 7.6 * ((t * 0.7548776662) % 1), z = -3.8 + 7.6 * ((t * 0.5698402909) % 1), h = at(x, z); if (h < -0.02) continue; const g = LEN(at(x + 0.02, z) - h, at(x, z + 0.02) - h) * amp / 20; L.push(x * 10, z * 10, h * amp / 900, 1 - 1 / LEN(1, g), moisture(h * amp, g)); }
  spots.d = Float64Array.from(L); spots.n = L.length / 5; spots.pal = palette;
}
const rgb = new Float64Array(3), lab = new Float64Array(3), bx = new Float64Array(3);
export function lookGround(p, F) {
  F.fill(0); vm.load(p);
  const { n, d } = spots; if (n < 20) return false;
  let L1 = 0, L2 = 0, A = 0, B = 0, C = 0, fine = 0, hl = 0, hh = 0, sL = 0, sN = 0, fL = 0, fN = 0, chain = 0, pl = 0, pa = 0, pb = 0; const zone = new Float64Array(12);
  for (let i = 0; i < n; i++) {
    const k = i * 5; I.set(d.subarray(k, k + 5)); vm.run(I, null, O); earthColor(O[0], O[1], O[2], rgb); oklab(rgb[0], rgb[1], rgb[2], lab);
    const l = lab[0], a = lab[1], b = lab[2]; L1 += l; L2 += l * l; A += a; B += b; C += LEN(a, b);
    const z = Math.min(3, Math.max(0, Math.floor(d[k + 2] * 6))); zone[z * 3] += l; zone[z * 3 + 2]++; hh += d[k + 2]; hl += l * d[k + 2];
    if (d[k + 3] > 0.25) { sL += l; sN++; } else { fL += l; fN++; }
    I[0] += 0.05; I[1] += 0.03; vm.run(I, null, bx); earthColor(bx[0], bx[1], bx[2], rgb); oklab(rgb[0], rgb[1], rgb[2], lab); fine += LEN(lab[0] - l, lab[1] - a, lab[2] - b);
    if (i) chain += LEN(l - pl, a - pa, b - pb); pl = l; pa = a; pb = b;
  }
  const m = L1 / n; let zs = 0, zn = 0; for (let z = 0; z < 4; z++) if (zone[z * 3 + 2] > 3) { zs += Math.abs(zone[z * 3] / zone[z * 3 + 2] - m); zn++; }
  F[0] = m; F[1] = Math.sqrt(Math.max(0, L2 / n - m * m)); F[2] = C / n; F[3] = C > 1e-6 ? 1 - LEN(A, B) / C : 0; F[4] = zn ? zs / zn : 0; F[5] = sN && fN ? sL / sN - fL / fN : 0; F[6] = Math.log(0.002 + fine / n);
  F[7] = hl / n - m * hh / n; F[8] = LEN(m - spots.pal[0], A / n - spots.pal[1], B / n - spots.pal[2]); F[9] = chain / n;
  return true;
}
export const BODEN_TASTES = [
  ['Erdig', 'note = 0.4 * kontrast + 0.3 * abs(zonen) - 0.35 * satt - 0.3 * abs(fein - 0.3) + 0.3 * abhebung + 0.15 * neu'],
  ['Farbig', 'note = 0.4 * bunt + 0.25 * satt + 0.3 * abs(fels) - 0.3 * abs(fein) + 0.2 * abhebung + 0.2 * neu'],
];
