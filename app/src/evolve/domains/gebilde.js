// Bereich „gebilde“: Dinge, die sich die Familie selbst ausdenkt.
//
// Alle anderen Bereiche sind vorgegeben: Pflanzen, Steine, Tiere, Häuser … Hier erfinden die Geister eigene Gattungen
// (evolve/rat.js). Eine Gattung ist ein REZEPT: ein bis drei Teile, die es in dieser Welt schon gibt (ein Stein, eine
// Blume, ein Haus), ein Ort (Boden, Luft, Himmel, Wasser, Meeresgrund) und eine Art, sich zu bewegen. Wie aus den Teilen
// ein Ding wird, sagt ein PROGRAMM: Es läuft eine Reihe von Teilen entlang und gibt jedem Platz, Neigung, Größe und Farbe.
//
// Vorgegeben: Alles dreht sich um eine senkrechte Achse und wiederholt sich dort in gleichen Sektoren (symm). In der Mitte
// kann ein Kern stehen, an dessen Oberfläche sich Teile halten (halt). Höchstens MAXT Teile.

import { makeSig, Machine } from '../lang.js';
import { rng } from '../../core/math.js';
import { oklab, len as LEN } from '../color.js';

const u01 = (n) => ({ n, lo: 0, hi: 1 }), pm = (n) => ({ n, lo: -1, hi: 1 });
export const GEBILDE = makeSig({
  name: 'gebilde', mem: 2,
  in: [u01('t'), u01('g'), pm('c'), pm('d'), pm('r')],                                          // Stelle in der Reihe, jedes zweite Teil, goldener Winkel (Kosinus, Sinus), Zufall je Teil
  out: [
    u01('weit'), { n: 'wink', lo: -3, hi: 3 }, u01('hoch'), pm('dreh'), pm('neig'), u01('gross'), u01('welch'), pm('streck'), pm('ton'), pm('hell'), u01('halt'),
    u01('zahl'), u01('symm'), u01('breit'), u01('kern'), u01('tempo'),                          // einmal je Ding, am ersten Teil gelesen
  ],
});
const o = Object.fromEntries(GEBILDE.out.map((x, i) => [x.n, i]));
export const GEBILDE_GERM = `weit = 0.6
wink = 0
hoch = 0.6 * t
dreh = 0
neig = 0.15
gross = 0.5 - 0.2 * t
welch = 0.9 * g
streck = 0
ton = 0
hell = 0
halt = 0
zahl = 0.25
symm = 0.5
breit = 0.45
kern = 0.5
tempo = 0.3`;
/** Wo eine Gattung zu Hause ist, und wie sie sich bewegt */
export const ORTE = ['boden', 'luft', 'himmel', 'wasser', 'meer'];
export const GAENGE = ['steht', 'schwebt', 'dreht', 'kreist', 'zieht', 'pulst'];
/** Welcher Gang geht an welchem Ort? */
export const GEHT = { boden: ['steht', 'dreht', 'pulst', 'zieht'], luft: ['schwebt', 'dreht', 'kreist', 'zieht', 'pulst'], himmel: ['schwebt', 'dreht', 'kreist'], wasser: ['schwebt', 'dreht', 'zieht', 'pulst'], meer: ['steht', 'dreht', 'pulst'] };
/** Teile dürfen aus diesen Bereichen kommen. Menschen sind keine Bauteile. */
export const TEILE = ['form', 'koerper', 'wesen', 'bauwerk'];

const MAXT = 36, EBENE = [320, 150, 40], KERN = [1100, 420, 120], HB = 14, AB = 16;
const I = new Float64Array(5), O = new Float64Array(16), M = new Float64Array(2), vm = new Machine(), LAB = [0, 0, 0];
const B = { p: new Float32Array(90000), n: new Float32Array(90000), c: new Float32Array(90000), i: new Uint32Array(90000), b: new Uint8Array(120000) };

/**
 * Bereitet ein Rezept vor: Jedes Teil wird in drei Feinheiten gebaut, auf Höhe 1 gebracht und vermessen.
 * @param {object} rez { teile: [{ dom, p: Programm, seed }], ort, gang }, @param {function} netz (Programm, Bereich, Zufall, Dreiecke) → Netz (world.js)
 */
export function ruesten(rez, netz) {
  if (rez.fertig) return rez; rez.boden = rez.ort === 'boden' || rez.ort === 'meer';
  rez.fertig = rez.teile.map((t) => ({ t, netz: (tris, zeig = 0) => { const m = netz(t.p, t.dom, t.seed || 7, tris, 1, null, zeig), h = Math.max(1e-3, m.height), s = 1 / Math.max(h, m.radius * 1.1), p = new Float32Array(m.position.length); for (let i = 0; i < p.length; i++) p[i] = m.position[i] * s; return { p, n: m.normal, c: m.color, x: m.index, h: h * s, r: m.radius * s, tris: m.index.length / 3, glow: m.glow || 0, b: m.blatt || null }; }, stufe: [], kern: [], zeig: [], zkern: [] }));
  // Was das Gehirn über die Teile wissen muss: Gestalt und Farbe, dazu Ort und Gang
  const K = rez.kontext = new Float32Array(3 * 6 + 5); rez.fertig.forEach((q, i) => { const m = teil(rez, i, 1), n = m.c.length * 85; let r = 0, g = 0, b = 0; for (let k = 0; k < m.c.length; k += 3) { r += m.c[k]; g += m.c[k + 1]; b += m.c[k + 2]; } oklab(r / n, g / n, b / n, LAB); K.set([Math.log(m.h / m.r + 0.05), LAB[0] * 2 - 1, LAB[1] * 6, LAB[2] * 6, Math.log(m.tris) / 3 - 1.6, TEILE.indexOf(q.t.dom) / 1.5 - 1], i * 6); });
  K[18 + ORTE.indexOf(rez.ort)] = 1; return rez;
}
const teil = (rez, i, e) => (rez.fertig[i].stufe[e] ||= rez.fertig[i].netz(EBENE[e])), kernnetz = (rez, e) => (rez.fertig[0].kern[e] ||= rez.fertig[0].netz(KERN[e]));
/** Dieselben Teile für die Anzeige (blatt.js). An einem Gebilde bleibt jedes Blatt ein einzelnes Blatt, so groß es auch ist: Daraus sind seine Segel und Flügel */
const zeigteil = (rez, i, e) => (rez.fertig[i].zeig[e] ||= rez.fertig[i].netz(EBENE[e], 1e-3)), zeigkern = (rez, e) => (rez.fertig[0].zkern[e] ||= rez.fertig[0].netz(KERN[e], 1e-3));
/** Umriss des Kerns: wie weit er in jeder Höhe und Richtung reicht – daran halten sich Teile */
function umriss(k) {
  if (k.um) return k.um; const U = k.um = new Float32Array(HB * AB); for (let i = 0; i < k.p.length; i += 3) { const h = Math.min(HB - 1, Math.max(0, Math.floor((k.p[i + 1] / k.h) * HB))), a = Math.floor(((Math.atan2(k.p[i + 2], k.p[i]) / 6.283185 + 1) % 1) * AB) % AB, r = LEN(k.p[i], k.p[i + 2]); if (r > U[h * AB + a]) U[h * AB + a] = r; }
  for (let h = 0; h < HB; h++) { let s = 0, n = 0; for (let a = 0; a < AB; a++) if (U[h * AB + a] > 0) { s += U[h * AB + a]; n++; } for (let a = 0; a < AB; a++) if (!U[h * AB + a]) U[h * AB + a] = n ? s / n : h ? U[(h - 1) * AB + a] : 0.2; } return U;
}

let nv = 0, ni = 0;
/** Setzt ein Netz an seinen Platz: Achsen X, Y, Z des Teils (Einheitsvektoren), Größe quer und längs, Farbe über eine 3×3-Matrix */
function setze(m, x, y, z, X, Y, Z, q, l, F, boden) {
  const { p, n, c, x: ix } = m, k0 = nv, N = p.length / 3; if ((nv + N) * 3 > B.p.length || ni + ix.length > B.i.length) return false;
  for (let i = 0; i < N; i++) {
    const a = i * 3, e = nv * 3, px = p[a] * q, py = p[a + 1] * l, pz = p[a + 2] * q; B.p[e] = x + X[0] * px + Y[0] * py + Z[0] * pz; const h = y + X[1] * px + Y[1] * py + Z[1] * pz; B.p[e + 1] = boden && h < 0 ? 0 : h; B.p[e + 2] = z + X[2] * px + Y[2] * py + Z[2] * pz;
    const nx = n[a] / q, ny = n[a + 1] / l, nz = n[a + 2] / q; let ux = X[0] * nx + Y[0] * ny + Z[0] * nz, uy = X[1] * nx + Y[1] * ny + Z[1] * nz, uz = X[2] * nx + Y[2] * ny + Z[2] * nz; const L = LEN(ux, uy, uz) || 1; B.n[e] = ux / L; B.n[e + 1] = uy / L; B.n[e + 2] = uz / L;
    const r = c[a] / 255, g = c[a + 1] / 255, b = c[a + 2] / 255; for (let j = 0; j < 3; j++) { const v = F ? F[j * 3] * r + F[j * 3 + 1] * g + F[j * 3 + 2] * b : j ? (j > 1 ? b : g) : r; B.c[e + j] = v > 0 ? (v < 1 ? v : 1) : 0; } for (let j = 0; j < 4; j++) B.b[nv * 4 + j] = m.b ? m.b[i * 4 + j] : 0; nv++;
  }
  for (let i = 0; i < ix.length; i++) B.i[ni++] = k0 + ix[i]; return true;
}
const FM = new Float64Array(9), XA = [1, 0, 0], YA = [0, 1, 0], ZA = [0, 0, 1], X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0], X2 = [0, 0, 0], Z2 = [0, 0, 0];
/** Farbton drehen (um die Grauachse, Helligkeit bleibt ungefähr) und heller oder dunkler machen */
function farbe(w, k) { const c = Math.cos(w), s = Math.sin(w), a = 0.299, b = 0.587, d = 0.114; FM[0] = a + c * (1 - a) + s * 0.168; FM[1] = b - c * b + s * 0.33; FM[2] = d - c * d - s * 0.497; FM[3] = a - c * a - s * 0.328; FM[4] = b + c * (1 - b) + s * 0.035; FM[5] = d - c * d + s * 0.292; FM[6] = a - c * a + s * 1.25; FM[7] = b - c * b - s * 1.05; FM[8] = d + c * (1 - d) - s * 0.203; for (let i = 0; i < 9; i++) FM[i] *= k; return FM; }

/**
 * Baut ein Ding. @param {object} rez gerüstetes Rezept, @param {number} budget höchste Zahl der Dreiecke, zeig: für die Anzeige, mit Blattstoff. Aufgebaut ist es beide Male gleich; gezählt werden
 * darum immer die Dreiecke der einfachen Teile
 * @returns {object} Netz, dazu Höhe, Radius, Zahl der Teile, wie viele Sorten vorkommen, Anteil der Teile mit Halt, Tempo
 */
export function gebilde(prog, rez, seed, budget = 6000, share = false, zeig = false) {
  const rnd = rng(seed), e0 = budget > 4000 ? 0 : budget > 1500 ? 1 : 2, N = rez.fertig.length; nv = ni = 0; vm.load(prog); M[0] = M[1] = 0;
  I[0] = 0; I[1] = 0; I[2] = 1; I[3] = 0; I[4] = rnd() * 2 - 1; vm.run(I, M, O); const S = 1 + Math.floor(O[o.symm] * 7.99), n = Math.max(1, Math.min(Math.floor(MAXT / S), 1 + Math.floor(O[o.zahl] * 15.99))), R = 0.1 + 1.25 * O[o.breit] ** 1.5, ks = O[o.kern], tempo = O[o.tempo];
  let kern = null, kh = 0, kq = 1, U = null, zahl = 0, teile = 0, halt = 0, sorten = 0, glow = 0; const drin = [0, 0, 0];
  if (ks > 0.12) { kern = kernnetz(rez, e0); kq = Math.min((0.2 + 0.85 * ks) / kern.h, (0.45 + 1.1 * R) / kern.r); kh = kern.h * kq; U = umriss(kern); setze(zeig ? zeigkern(rez, e0) : kern, 0, 0, 0, XA, YA, ZA, kq, kq, null, rez.boden); zahl += kern.tris; teile++; drin[0]++; glow += kern.glow * 2; }
  M[0] = M[1] = 0;
  for (let j = 0; j < n; j++) {
    if (j) { I[0] = j / (n - 1); I[1] = j & 1; I[2] = Math.cos(j * 2.39996); I[3] = Math.sin(j * 2.39996); I[4] = rnd() * 2 - 1; vm.run(I, M, O); } else { I[0] = 0; I[4] = I[4]; vm.run(I, M, O); }
    const w = Math.min(N - 1, Math.floor(O[o.welch] * N)), haus = rez.teile[w].dom === 'bauwerk', an = kern && O[o.halt] > 0.5, gr = O[o.gross], q0 = 0.1 + 0.75 * gr * gr, st = O[o.streck], F = O[o.ton] || O[o.hell] ? farbe(O[o.ton] * Math.abs(O[o.ton]) * 3.14159, Math.exp(0.8 * O[o.hell])) : null, wi = O[o.wink], ho = O[o.hoch], we = O[o.weit], dr = O[o.dreh], ne = O[o.neig];
    let e = e0, m = teil(rez, w, e); while (e < 2 && zahl + m.tris * S > budget * 0.96) m = teil(rez, w, ++e); if (zahl + m.tris * S > budget * 1.02) continue; const bild = zeig ? zeigteil(rez, w, e) : m;
    const q = q0 / Math.max(m.h, m.r), ql = q * Math.exp(0.8 * st), qq = q * Math.exp(-0.3 * st);
    for (let s = 0; s < S; s++) {
      const a = ((s + wi) / S) * 6.283185, ca = Math.cos(a), sa = Math.sin(a); let r = R * we, y = ho, al = ne * 2;
      if (an) { const hb = Math.min(HB - 1, Math.floor(ho * HB)), ab = Math.floor(((a / 6.283185 + 9) % 1) * AB) % AB; r = U[hb * AB + ab] * kq * 0.93; y = Math.min(0.985, (hb + 0.5) / HB) * kh; al = (1 - ho * ho) * 1.25 + ne * 0.9; halt++; } if (haus) al *= 0.08;              // Häuser stehen aufrecht
      const c = Math.cos(al), t = Math.sin(al); Y[0] = ca * t; Y[1] = c; Y[2] = sa * t; X[0] = ca * c; X[1] = -t; X[2] = sa * c; Z[0] = -sa; Z[1] = 0; Z[2] = ca;                 // X zeigt nach außen, Z seitwärts
      const v = dr * 3.14159, cv = Math.cos(v), sv = Math.sin(v); for (let k = 0; k < 3; k++) { X2[k] = X[k] * cv + Z[k] * sv; Z2[k] = Z[k] * cv - X[k] * sv; }
      if (!setze(bild, ca * r, y, sa * r, X2, Y, Z2, qq, ql, F, rez.boden)) break; zahl += m.tris; teile++; drin[w]++;
    } glow += m.glow * S;
  }
  for (const x of drin) if (x) sorten++; let lo = 1e9, hi = -1e9, rad = 1e-3; for (let i = 0; i < nv; i++) { const y = B.p[i * 3 + 1], r = B.p[i * 3] ** 2 + B.p[i * 3 + 2] ** 2; if (y < lo) lo = y; if (y > hi) hi = y; if (r > rad) rad = r; } if (rez.boden && lo > 0) lo = 0; if (lo) for (let i = 1; i < nv * 3; i += 3) B.p[i] -= lo;
  const res = { nv, tris: ni / 3, height: Math.max(1e-3, hi - lo), radius: Math.sqrt(rad), teile, sorten, halt: teile > 1 ? halt / (teile - (kern ? 1 : 0)) : 0, glow: Math.min(1, glow / Math.max(1, teile)), tempo, gang: rez.gang };
  if (share) { res.position = B.p.subarray(0, nv * 3); res.normal = B.n.subarray(0, nv * 3); res.color = B.c.subarray(0, nv * 3); res.index = B.i.subarray(0, ni); return res; }
  res.position = B.p.slice(0, nv * 3); res.normal = B.n.slice(0, nv * 3); res.index = B.i.slice(0, ni); res.color = new Uint8Array(nv * 3); for (let i = 0; i < nv * 3; i++) res.color[i] = Math.round(B.c[i] * 255); if (zeig) res.blatt = B.b.slice(0, nv * 4); return res;
}

export const GEBILDE_SIGHT_EXTRA = ['sorten', 'halt'];
/** Vorlieben, mit denen eine neue Gattung beginnen kann */
export const GEBILDE_TASTES = [
  ['Krone', 'note = 0.4 * symm + 0.35 * rhythmus + 0.3 * loch + 0.25 * kontrast + 0.2 * neu'],
  ['Garten', 'note = 0.4 * halt + 0.35 * sorten + 0.3 * kontrast + 0.2 * bunt + 0.2 * neu'],
  ['Wunder', 'note = 0.5 * neu + 0.3 * rand + 0.25 * stufen + 0.2 * satt'],
];
