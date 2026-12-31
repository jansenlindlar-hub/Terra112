// Bereich „koerper“: Steine, Kristalle, Bauten. Das Programm bestimmt für jede Höhe und jeden Winkel, wie weit der Körper
// reicht und welche Farbe er dort hat. Zahl der gleichen Seiten, Größe und Kuppe wählt es selbst: Aus derselben Sprache
// werden ein Findling, ein sechseckiger Kristall oder ein Turm mit Rippen und Terrassen.
//
// Vorgegeben: Fuß am Boden, oben geschlossen, spiegelgleiche Sektoren, eine sanfte Beule (rau) als Eingang, scharfe Kanten
// wo Flächen sich stark neigen, Verschattung in Rillen. Grenze: Von einer senkrechten Achse aus muss jeder Punkt der
// Oberfläche zu sehen sein – Torbögen und Höhlen kann diese Bauart nicht.

import { makeSig, Machine } from '../lang.js';
import { rng } from '../../core/math.js';
import { oklch, len as LEN } from '../color.js';
import { keepRows } from './ringe.js';

const u01 = (n) => ({ n, lo: 0, hi: 1 }), pm = (n) => ({ n, lo: -1, hi: 1 });
export const KOERPER = makeSig({
  name: 'koerper',
  in: [u01('s'), u01('w'), pm('c'), pm('d'), pm('rau'), pm('r')],                                 // Höhe, Ort im Sektor (0 Mitte, 1 Naht), Himmelsrichtung, Beulen, Zufall
  out: [u01('weit'), u01('ton'), u01('hell'), u01('satt'), u01('glut'), u01('hoch'), u01('breit'), u01('zahl'), u01('kuppe')],
});
const I = new Float64Array(6), O = new Float64Array(9), M = new Float64Array(1), vm = new Machine();
export const KOERPER_GERM = `weit = 0.6 + 0.25 * rau - 0.3 * s * s
ton = 0.1
hell = 0.45 + 0.2 * s
satt = 0.2
glut = 0
hoch = 0.35
breit = 0.6
zahl = 0
kuppe = 1`;

const MAXR = 41, MAXC = 97, px = new Float64Array(MAXR * MAXC), py = new Float64Array(MAXR * MAXC), pz = new Float64Array(MAXR * MAXC), rr = new Float64Array(MAXR * MAXC), col = new Float32Array(MAXR * MAXC * 3), tmp = new Float32Array(3);

/** Formt den Körper und liefert gleich das Netz. budget: höchste Zahl der Dreiecke */
export function build(prog, seed, budget = 6000, share = false) {
  const rnd = rng(seed), R0 = rnd() * 2 - 1, q = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  vm.load(prog);
  I[0] = 0; I[1] = 0; I[2] = 1; I[3] = 0; I[4] = 0; I[5] = R0; vm.run(I, M, O);
  const H = Math.exp(-1.6 + 5.2 * O[5]), W = H * (0.12 + 1.5 * O[6] * O[6]), zahl = O[7] < 0.12 ? 1 : Math.min(12, 2 + Math.floor(O[7] * 11)), kuppe = O[8];
  // Zeilen und Spalten so, dass jeder Sektor gleich viele Spalten hat
  let per = Math.max(2, 2 * Math.round(Math.sqrt(budget * 0.9) / zahl / 2)), cols = per * zahl;
  while (cols > 96 || (cols > 6 && cols * 6 > budget)) { per -= 2; cols = Math.max(2, per) * zahl; if (per <= 2) break; }
  if (cols < 6) cols = 6;
  const rows = Math.max(3, Math.min(MAXR - 1, Math.floor((budget - cols) / (2 * cols))));
  per = cols / zahl;
  const shut = (s) => (s > 0.999 ? 0 : (1 - s ** (3 + 40 * (1 - kuppe))) ** (0.5 * kuppe + 0.12 * (1 - kuppe)));
  // Fern: nicht gleichmäßig, sondern dort Ringe, wo das Profil knickt
  let where = null; if (rows < 20) { const f = new Float64Array(73); for (let k = 0; k < 73; k++) { for (let e = 0; e < 4; e++) { I[0] = k / 72; I[1] = e / 3; I[2] = Math.cos(e * 1.57); I[3] = Math.sin(e * 1.57); I[4] = 0; I[5] = R0; vm.run(I, M, O); f[k] = Math.max(f[k], O[0]); } f[k] *= shut(k / 72); } where = keepRows(f, rows); }
  let glow = 0, top = 0, rad = 0;
  for (let j = 0; j <= rows; j++) {
    const s = where ? where[j] / 72 : j / rows, rise = kuppe * Math.sin(s * 1.5707963) + (1 - kuppe) * s, close = shut(s);
    for (let i = 0; i < cols; i++) {
      const a = (i / cols) * 6.283185307, ca = Math.cos(a), sa = Math.sin(a), w = Math.abs((((i / per) % 1) + 1) % 1 - 0.5) * 2, k = j * cols + i;
      I[0] = s; I[1] = 1 - w; I[2] = ca; I[3] = sa; I[5] = R0;
      I[4] = 0.5 * Math.sin(ca * 2.1 + q[0] + 1.3 * Math.sin(s * 3.1 + sa * 1.7 + q[1])) + 0.32 * Math.sin(sa * 3.7 + s * 4.3 + q[2]) + 0.18 * Math.sin(ca * 7.1 - s * 6.7 + sa * 2.3 + q[3]);
      vm.run(I, M, O);
      const r = W * (0.03 + 0.97 * O[0]) * close;
      px[k] = ca * r; pz[k] = sa * r; py[k] = H * rise; rr[k] = r; glow += O[4];
      oklch(0.33 + 0.52 * O[2], 0.02 + 0.15 * O[3], O[1], tmp); col[k * 3] = tmp[0]; col[k * 3 + 1] = tmp[1]; col[k * 3 + 2] = tmp[2];
      if (r > rad) rad = r; if (py[k] > top) top = py[k];
    }
  }
  return { ...weave(rows, cols, H, share), height: top, radius: Math.max(rad, H * 0.02), glow: glow / ((rows + 1) * cols), zahl, art: zahl >= 3 && H > 2.2 ? 'bau' : 'stein' };
}

const BUF = { p: new Float32Array(200000), n: new Float32Array(200000), c: new Float32Array(200000), i: new Uint32Array(40000) };
/** Netz mit scharfen Kanten: Benachbarte Flächen teilen sich eine Normale nur, wenn sie weniger als etwa 40° abknicken. */
function weave(rows, cols, H, share) {
  const quads = rows * cols, fn = new Float32Array(quads * 3), P = BUF.p, N = BUF.n, C = BUF.c, X = BUF.i; let nv = 0, ni = 0;
  const at = (j, i) => j * cols + ((i % cols) + cols) % cols;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = at(j, i), b = at(j, i + 1), c = at(j + 1, i + 1), d = at(j + 1, i), ux = px[c] - px[a], uy = py[c] - py[a], uz = pz[c] - pz[a], vx = px[d] - px[b], vy = py[d] - py[b], vz = pz[d] - pz[b];
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = LEN(nx, ny, nz) || 1; const k = (j * cols + i) * 3;
    nx /= l; ny /= l; nz /= l; fn[k] = nx; fn[k + 1] = ny; fn[k + 2] = nz;
  }
  // Je Gitterpunkt: Flächen ringsum in Gruppen ähnlicher Neigung, je Gruppe ein Netzpunkt
  const slot = new Int32Array((rows + 1) * cols * 4).fill(-1);
  const corner = (j, i, fj, fi) => {
    const v = at(j, i), me = (fj * cols + ((fi % cols) + cols) % cols) * 3, mx = fn[me], my = fn[me + 1], mz = fn[me + 2], iw = ((i % cols) + cols) % cols, il = iw ? iw - 1 : cols - 1;
    let nx = 0, ny = 0, nz = 0;
    for (let y = j > 0 ? j - 1 : 0; y <= j && y < rows; y++) for (let e = 0; e < 2; e++) { const f = (y * cols + (e ? iw : il)) * 3; if (fn[f] * mx + fn[f + 1] * my + fn[f + 2] * mz > 0.76) { nx += fn[f]; ny += fn[f + 1]; nz += fn[f + 2]; } }
    const l = LEN(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let e = 0; e < 4; e++) {
      const s = slot[v * 4 + e];
      if (s >= 0) { if (Math.abs(N[s * 3] - nx) + Math.abs(N[s * 3 + 1] - ny) + Math.abs(N[s * 3 + 2] - nz) < 0.02) return s; continue; }
      // Verschattung: Rillen und Einzüge sind dunkler als Vorsprünge
      const r = rr[v], up = rr[at(Math.min(rows, j + 2), i)], dn = rr[at(Math.max(0, j - 2), i)], lf = rr[at(j, i - 2)], rt = rr[at(j, i + 2)], m = (Math.max(up, dn) * 0.5 + Math.min(up, dn) * 0.5 + lf + rt) / 3;
      const ao = Math.min(1, Math.max(0.42, 0.86 + 1.7 * (r - m) / (H * 0.16 + m * 0.5 + 1e-6))) * Math.min(1, 0.6 + (py[v] / H) * 3), o = nv * 3;
      P[o] = px[v]; P[o + 1] = py[v]; P[o + 2] = pz[v]; N[o] = nx; N[o + 1] = ny; N[o + 2] = nz; for (let k = 0; k < 3; k++) C[o + k] = col[v * 3 + k] * ao;
      slot[v * 4 + e] = nv; return nv++;
    }
    return slot[v * 4];
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = corner(j, i, j, i), b = corner(j, i + 1, j, i), c = corner(j + 1, i + 1, j, i), d = corner(j + 1, i, j, i);
    X[ni++] = a; X[ni++] = c; X[ni++] = b; if (j < rows - 1) { X[ni++] = a; X[ni++] = d; X[ni++] = c; }
  }
  const res = { nv, tris: ni / 3 };
  if (share) { res.position = P.subarray(0, nv * 3); res.normal = N.subarray(0, nv * 3); res.color = C.subarray(0, nv * 3); res.index = X.subarray(0, ni); return res; }
  res.position = P.slice(0, nv * 3); res.normal = N.slice(0, nv * 3); res.index = X.slice(0, ni); res.color = new Uint8Array(nv * 3);
  for (let i = 0; i < nv * 3; i++) res.color[i] = Math.max(0, Math.min(255, Math.round(C[i] * 255)));
  return res;
}
/** Vorlieben für Körper als Saat */
export const KOERPER_TASTES = [
  ['Kristall', 'note = 0.35 * kontrast + 0.35 * symm + 0.25 * schlank + 0.2 * rand + 0.2 * neu - 0.2 * bunt'],
  ['Bauhütte', 'note = 0.5 * rhythmus + 0.35 * symm + 0.3 * stufen + 0.25 * kontrast + 0.2 * neu'],
  ['Findling', 'note = 0.4 * kontrast - 0.3 * satt - 0.25 * schlank + 0.2 * rand - 0.2 * rhythmus + 0.25 * neu'],
];
