// Bereich „bauwerk“: Gebäude aus Klötzen. Das Programm wird für jeden Platz im Raster gefragt: Steht hier ein Stein, und
// aus welchem Stoff? Es erfährt nur, wo der Platz liegt – wie nah an der Außenwand, an der Ecke, wie hoch, an welcher Stelle
// im Takt der Fassade und des Stockwerks. Wände, Fenster, Decken, Türme und Höfe muss es selbst daraus machen.
//
// Vorgegeben ist nur, was auch draußen gilt: Was keine Verbindung zum Boden hat, fällt weg (Statik). Gemessen wird neben dem
// Aussehen, ob man darin wohnen kann: überdachte Plätze, die man von außen zu Fuß erreicht.
//
// Ein Klotz ist ein schlichter Würfel von einem Meter in einer Farbe – ohne Noppen, ohne Bildmuster.

import { makeSig, Machine } from '../lang.js';
import { rng } from '../../core/math.js';
import { oklch } from '../color.js';

const u01 = (n) => ({ n, lo: 0, hi: 1 }), pm = (n) => ({ n, lo: -1, hi: 1 });
export const BAUWERK = makeSig({
  name: 'bauwerk',
  in: [
    u01('u'), u01('v'),        // Abstand von der Mitte in Breite und Tiefe: 0 Mitte, 1 Außenwand
    u01('s'),                  // Höhe: 0 Boden, 1 Spitze
    u01('wand'),               // 1 in der äußersten Schicht, je Klotz nach innen 0,25 weniger
    u01('ecke'),               // dasselbe für die zweite Richtung: 1 an den Ecken
    u01('takt'), u01('stock'), // Stelle im Muster der Fassade und im Stockwerk, 0…1
    pm('x'), pm('z'),          // links/rechts, hinten/vorn – nur, wenn das Programm auf Spiegelgleichheit verzichtet (frei), sonst 0
    pm('r'),                   // Zufall je Bau
  ],
  out: [
    u01('voll'), u01('stoff'),                                                                       // je Platz: ab 0,5 steht ein Stein; Stoff 1…4
    u01('breit'), u01('tief'), u01('hoch'), u01('feld'), u01('etage'), u01('frei'),                  // einmal je Bau: Maße, Breite eines Fassadenfelds, Höhe eines Stockwerks
    u01('ton'), u01('hell'), u01('satt'), u01('tonb'), u01('hellb'), u01('dach'), u01('dunkel'), u01('licht'),      // Farben: Mauer, Zierde, Dach, Leuchten
  ],
});
export const BAUWERK_GERM = `tuer = step(u, 0.2) * step(s, 0.3) * step(0.99, v)
fenster = step(0.3, stock) * step(stock, 0.7) * step(0.9, takt)
mauer = step(0.99, wand) * (1 - max(tuer, fenster))
haus = max(mauer, step(stock, 0.01))
voll = select(s - 0.72, step(max(u, v), (1 - s) * 3.4), haus)
stoff = select(s - 0.72, 0.6, 0.3 * step(0.99, ecke) + 0.1)
breit = 0.45
tief = 0.35
hoch = 0.25
feld = 0.3
etage = 0.4
frei = 0
ton = 0.18
hell = 0.75
satt = 0.2
tonb = 0.1
hellb = 0.4
dach = 0.06
dunkel = 0.35
licht = 0.2`;
const o = Object.fromEntries(BAUWERK.out.map((x, i) => [x.n, i]));

const MW = 17, MH = 30, NMAX = MW * MW * MH, block = new Uint8Array(NMAX), air = new Uint8Array(NMAX), queue = new Int32Array(NMAX), vm = new Machine(), I = new Float64Array(10), O = new Float64Array(BAUWERK.out.length), M = new Float64Array(1);
const P = new Float32Array(150000), N = new Float32Array(150000), C = new Float32Array(150000), X = new Uint32Array(80000), LA = new Uint8Array(50000), ST = new Uint8Array(50000), c3 = [new Float32Array(3), new Float32Array(3), new Float32Array(3), new Float32Array(3)];
const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** Baut das Haus und liefert gleich das Netz. budget: höchste Zahl der Dreiecke; reicht es nicht, wird jeder zweite Klotz zu einem großen zusammengefasst */
export function bauen(prog, seed, budget = 6000, share = false) {
  vm.load(prog); const rnd = rng(seed), r = rnd() * 2 - 1; I.fill(0); I[9] = r; vm.run(I, M, O);
  const frei = O[o.frei] > 0.5, W = 3 + 2 * Math.floor(O[o.breit] * (frei ? 5.99 : 6.99)), D = 3 + 2 * Math.floor(O[o.tief] * (frei ? 5.99 : 6.99)), H = 3 + Math.floor(O[o.hoch] * 26.99), F = 2 + Math.floor(O[o.feld] * 4.99), E = 3 + Math.floor(O[o.etage] * 2.99), at = (x, y, z) => (y * D + z) * W + x, all = W * D * H;
  oklch(0.34 + 0.56 * O[o.hell], 0.015 + 0.12 * O[o.satt], O[o.ton], c3[0]); oklch(0.28 + 0.6 * O[o.hellb], 0.02 + 0.14 * O[o.satt], O[o.tonb], c3[1]); oklch(0.28 + 0.45 * O[o.dunkel], 0.03 + 0.13 * O[o.satt], O[o.dach], c3[2]); oklch(0.88, 0.05 + 0.1 * O[o.licht], 0.12 + 0.6 * O[o.licht], c3[3]);
  const mx = (W - 1) / 2, mz = (D - 1) / 2; block.fill(0, 0, all);
  for (let y = 0; y < H; y++) for (let z = 0; z <= (frei ? D - 1 : mz); z++) for (let x = 0; x <= (frei ? W - 1 : mx); x++) {
    const dx = Math.min(x, W - 1 - x), dz = Math.min(z, D - 1 - z), a = Math.min(dx, dz), b = Math.max(dx, dz), t = Math.abs(dx <= dz ? z - mz : x - mx);
    I[0] = 1 - dx / mx; I[1] = 1 - dz / mz; I[2] = y / (H - 1); I[3] = a > 3 ? 0 : 1 - a * 0.25; I[4] = b > 3 ? 0 : 1 - b * 0.25; I[5] = (t % F) / (F - 1); I[6] = (y % E) / (E - 1); I[7] = frei ? x / mx - 1 : 0; I[8] = frei ? z / mz - 1 : 0;
    vm.run(I, M, O); if (O[0] < 0.5) continue; const m = 1 + Math.min(3, Math.floor(O[1] * 4));
    block[at(x, y, z)] = m; if (!frei) { block[at(W - 1 - x, y, z)] = m; block[at(x, y, D - 1 - z)] = m; block[at(W - 1 - x, y, D - 1 - z)] = m; }
  }
  // Statik: Nur was über Nachbarn mit dem Boden verbunden ist, steht
  let head = 0, tail = 0; const flood = (ok, mark) => { while (head < tail) { const i = queue[head++], x = i % W, z = Math.floor(i / W) % D, y = Math.floor(i / (W * D)); for (const [a, b, c] of DIR) { const p = x + a, q = y + b, s = z + c; if (p < 0 || p >= W || q < 0 || q >= H || s < 0 || s >= D) continue; const j = at(p, q, s); if (ok(j)) { mark(j); queue[tail++] = j; } } } };
  for (let i = 0; i < W * D; i++) if (block[i]) { block[i] |= 8; queue[tail++] = i; } flood((j) => block[j] && !(block[j] & 8), (j) => { block[j] |= 8; });
  let count = 0, top = 0; const used = [0, 0, 0, 0]; for (let i = 0; i < all; i++) { block[i] = block[i] & 8 ? block[i] & 7 : 0; if (block[i]) { count++; used[block[i] - 1]++; top = Math.max(top, Math.floor(i / (W * D))); } }
  // Wohnraum: Luft, die man von außen durch Türen und Treppenlöcher erreicht, mit Boden darunter und Dach darüber
  air.fill(0, 0, all); head = tail = 0; for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (x === 0 || z === 0 || x === W - 1 || z === D - 1 || y === H - 1) { const i = at(x, y, z); if (!block[i]) { air[i] = 1; queue[tail++] = i; } } flood((j) => !block[j] && !air[j], (j) => { air[j] = 1; });
  let raum = 0; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { let roof = false; for (let y = H - 1; y >= 0; y--) { const i = at(x, y, z); if (block[i]) { roof = true; continue; } if (roof && air[i] && (y === 0 || block[at(x, y - 1, z)])) raum++; } }
  // Was ein Haus vom Klotz unterscheidet: Öffnungen in den Außenwänden, und ein Dach, das sich in kleinen Stufen verjüngt statt auf einmal
  let wand = 0, offen = 0, stufig = 0, pw = 0, pd = 0; for (let y = 0; y <= top; y++) {
    let x0 = W, x1 = -1, z0 = D, z1 = -1, a = 0, b = 0; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (block[at(x, y, z)]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const w = x1 - x0 + 1, d = z1 - z0 + 1; if (y) { stufig += Math.min(2, Math.max(0, pw - w)) + Math.min(2, Math.max(0, pd - d)); } pw = w; pd = d; if (w < 3 || d < 3) continue;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || z === z0 || z === z1) { b++; if (!block[at(x, y, z)]) a++; } if (a < b * 0.75) { wand += b; offen += a; }
  }
  const m = netz(W, H, D, budget); let glow = used[3] / (count || 1);
  let rad = 0; for (let i = 0; i < m.nv; i++) rad = Math.max(rad, P[i * 3] * P[i * 3] + P[i * 3 + 2] * P[i * 3 + 2]);
  const res = { nv: m.nv, tris: m.ni / 3, height: Math.max(0.5, top + 1), radius: Math.max(0.5, Math.sqrt(rad)), glow: Math.min(1, glow * 1.5), parts: count, raum, stoffe: used.filter((n) => n > count * 0.02).length, breite: W, tiefe: D, fenster: wand ? offen / wand : 0, dach: Math.min(1.5, stufig / (W + D)) };
  if (share) return Object.assign(res, { position: P.subarray(0, m.nv * 3), normal: N.subarray(0, m.nv * 3), color: C.subarray(0, m.nv * 3), index: X.subarray(0, m.ni) });
  res.position = P.slice(0, m.nv * 3); res.normal = N.slice(0, m.nv * 3); res.index = X.slice(0, m.ni); res.color = Uint8Array.from({ length: m.nv * 3 }, (_, i) => Math.max(0, Math.min(255, Math.round(C[i] * 255))));
  // Für die Darstellung: welche Ecken zu Leuchtsteinen gehören, und das Gitter der Klötze, damit man das Haus betreten kann
  res.lampe = LA.slice(0, m.nv); res.steine = ST.slice(0, m.nv); res.gitter = { W, H, D, b: block.slice(0, all) };
  return res;
}

const mask = new Int16Array(MW * MH), big = new Uint8Array(NMAX);
/** Kein Stein ist genau wie der andere: feste Zufallszahl 0…1 je Platz */
const grain = (x, y, z) => { let h = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(z + 3, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Netz: gleiche Flächen nebeneinander werden zu Rechtecken zusammengefasst. In der Nähe bleibt jeder Stein für sich, damit man sieht, dass gebaut wurde. */
function netz(W, H, D, budget) {
  let B = block, w = W, h = H, d = D, e = 1; const faces = () => { let n = 0; for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if (B[(y * d + z) * w + x]) for (const [a, b, c] of DIR) { const p = x + a, q = y + b, s = z + c; if (q < 0) continue; if (p < 0 || p >= w || q >= h || s < 0 || s >= d || !B[(q * d + s) * w + p]) n++; } return n; };
  let n = faces(); const single = n * 2 <= Math.min(budget, 5200);
  while (budget < 1200 && w > 5 && n > budget * 0.8 && e < 4) {        // Fernfassung: vier zu eins, die häufigere Belegung gewinnt
    const W2 = Math.ceil(w / 2), H2 = Math.ceil(h / 2), D2 = Math.ceil(d / 2), src = B.slice(0, w * h * d); for (let y = 0; y < H2; y++) for (let z = 0; z < D2; z++) for (let x = 0; x < W2; x++) { let c = 0, all = 0, m = 0; for (let k = 0; k < 8; k++) { const p = x * 2 + (k & 1), q = y * 2 + ((k >> 1) & 1), s = z * 2 + (k >> 2); if (p >= w || q >= h || s >= d) continue; all++; const v = src[(q * d + s) * w + p]; if (v) { c++; m = v; } } big[(y * D2 + z) * W2 + x] = c * 2 >= all ? m : 0; }
    B = big; w = W2; h = H2; d = D2; e *= 2; n = faces();
  }
  let nv = 0, ni = 0; const ox = -W / 2, oz = -D / 2, solid = (x, y, z) => x >= 0 && x < w && y >= 0 && y < h && z >= 0 && z < d && B[(y * d + z) * w + x] > 0;
  for (let f = 0; f < 6; f++) {
    const [ax, ay, az] = DIR[f], n0 = f < 2 ? w : f < 4 ? h : d, nu = f < 2 ? d : w, nw = f < 2 || f > 3 ? h : d, get = (i, u, v) => (f < 2 ? [i, v, u] : f < 4 ? [u, i, v] : [u, v, i]);
    for (let i = 0; i < n0; i++) {
      for (let v = 0; v < nw; v++) for (let u = 0; u < nu; u++) { const [x, y, z] = get(i, u, v); mask[v * nu + u] = solid(x, y, z) && !solid(x + ax, y + ay, z + az) && !(f === 3 && y === 0) ? B[(y * d + z) * w + x] : 0; }
      for (let v = 0; v < nw; v++) for (let u = 0; u < nu; u++) {
        const m = mask[v * nu + u]; if (!m) continue; let lu = 1, lv = 1; if (!single) { while (u + lu < nu && mask[v * nu + u + lu] === m) lu++; grow: while (v + lv < nw) { for (let k = 0; k < lu; k++) if (mask[(v + lv) * nu + u + k] !== m) break grow; lv++; } for (let a = 0; a < lv; a++) for (let b = 0; b < lu; b++) mask[(v + a) * nu + u + b] = 0; }
        if (nv + 4 > 48000 || ni + 6 > 78000) return { nv, ni };
        const [bx, by, bz] = get(i, u, v), tone = single ? 0.92 + 0.14 * grain(bx, by, bz) : 1, col = c3[m - 1], lamp = m === 4 ? 1.25 : 1, side = ay > 0 ? 1 : ay < 0 ? 0.6 : 0.94, first = nv;
        for (let k = 0; k < 4; k++) {
          const cu = k === 1 || k === 2 ? lu : 0, cv = k > 1 ? lv : 0, [px, py, pz] = get(i, u + cu, v + cv), qx = f === 0 ? px + 1 : px, qy = f === 2 ? py + 1 : py, qz = f === 4 ? pz + 1 : pz, j = nv * 3;
          // Verschattung an der Ecke: Steine, die in dieselbe Ecke ragen, nehmen Licht weg; am Fuß wird es dunkler
          const du = cu ? 0 : -1, dv = cv ? 0 : -1, [sx, sy, sz] = get(i, u + cu + du, v + cv + dv), [tx, ty, tz] = get(i, u + cu + du, v + cv + (cv ? -1 : 0)), [rx, ry, rz] = get(i, u + cu + (cu ? -1 : 0), v + cv + dv), s1 = solid(tx + ax, ty + ay, tz + az), s2 = solid(rx + ax, ry + ay, rz + az), ao = s1 && s2 ? 0.5 : 1 - 0.18 * ((s1 ? 1 : 0) + (s2 ? 1 : 0) + (solid(sx + ax, sy + ay, sz + az) ? 1 : 0)), foot = Math.min(1, 0.72 + qy * e * 0.12), q = tone * side * (m === 4 ? 1 : ao * foot) * lamp;
          P[j] = Math.min(W, qx * e) + ox; P[j + 1] = qy * e; P[j + 2] = Math.min(D, qz * e) + oz; N[j] = ax; N[j + 1] = ay; N[j + 2] = az; LA[nv] = m === 4 ? 1 : 0; ST[nv] = m; for (let g = 0; g < 3; g++) C[j + g] = Math.min(1, col[g] * q); nv++;
        }
        const turn = f === 0 || f === 3 || f === 5; if (f === 2 || f === 3 ? f === 2 : turn) { X[ni++] = first; X[ni++] = first + 2; X[ni++] = first + 1; X[ni++] = first; X[ni++] = first + 3; X[ni++] = first + 2; } else { X[ni++] = first; X[ni++] = first + 1; X[ni++] = first + 2; X[ni++] = first; X[ni++] = first + 2; X[ni++] = first + 3; }
      }
    }
  }
  return { nv, ni };
}
import { FORM_SIGHT } from '../judge.js';
/** Zum Blick auf die Gestalt kommt, ob man darin wohnen kann, wie viele Stoffe verbaut sind, wie viel der Wände offen ist (Fenster, Türen) und wie allmählich sich der Bau nach oben verjüngt */
export const BAUWERK_SIGHT = [...FORM_SIGHT, 'raum', 'stoffe', 'fenster', 'dach'];
export const BAUWERK_TASTES = [
  ['Baumeister', 'note = 0.35 * raum + 0.25 * symm + 0.2 * rhythmus + 0.3 * dach + 0.25 * fenster + 0.2 * neu'],
  ['Turmvolk', 'note = 0.4 * schlank + 0.3 * stufen + 0.25 * stoffe + 0.2 * raum - 0.2 * bunt + 0.2 * neu'],
  ['Ruine', 'note = 0.35 * rand + 0.35 * loch - 0.3 * hell + 0.2 * raum + 0.25 * neu'],
];
