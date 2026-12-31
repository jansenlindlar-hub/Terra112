// Die Ankunft: der erste Blick auf die Welt.
//
// Man kommt nur einmal zum ersten Mal an. Darum wird die Stelle nicht gewürfelt, sondern gesucht wie von jemandem mit einer
// Kamera: ein Hang, von dem aus das Land abfällt; ein Wahrzeichen in Reichweite, nicht genau in der Mitte; dahinter Wasser, in
// dem das Licht liegt, und Hügel, die sich hintereinander staffeln; die Sonne schräg vorn oder seitlich, damit Gras und Blüten
// leuchten und die Schatten Form geben. Und Blumen vor den Füßen. Weil man beim ersten Mal hierher fliegt, zählt auch der Weg.
//
// Gerechnet wird mit der Höhe des Landes allein (samt Orten, einbettung.js) – die Pflanzen kommen erst danach.

import { bodenU, maske } from './boden.js';
import { lage, mut } from './stoff.js';
import { wald } from './haine.js';

const TAU = 6.283185307, N = 32, D = [28, 60, 105, 170, 260, 390, 580, 860, 1300, 2000], klemm = (x, a, b) => (x < a ? a : x > b ? b : x), wrap = (a) => a - TAU * Math.round(a / TAU), glocke = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
/** Wie gern man ein Genre als Erstes sieht */
const LUST = { eden: 1, fantasie: 1, stille: 0.9, eis: 0.85, spielzeug: 0.8, versunken: 0.85, ruine: 0.85, samt: 0.8, kosmos: 0.75, uhrwerk: 0.75, zukunft: 0.8, fieber: 0.6, glut: 0.5, horror: 0.12 };
const lust = (g) => (LUST[g?.a] ?? 0.6) * (g?.b ? 0.55 + 0.45 * (LUST[g.b] ?? 0.6) : 1);

/** Richtung zur Sonne (Bogenmaß) zur Stunde uhr – wie place.js · sky */
const sonne = (place, uhr) => ((place.snap.luft.sunAz + (((uhr - 12.5) / 24) * TAU * 57.29578) * 0.9) * Math.PI) / 180;

/** Strahlen je Rundblick und ihre Messweiten, auch für regieblick.js */
export const STRAHLEN = N, SICHTWEITEN = D;
/** Rundblick von einer Stelle: je Richtung offen (0…1), Wasser (0…1), Staffelung (Zahl der Hügelkanten) */
export function rundblick(h, x, z, eye) {
  const auf = new Float32Array(N), see = new Float32Array(N), kanten = new Float32Array(N);
  for (let i = 0; i < N; i++) { const b = (i / N) * TAU, sx = Math.sin(b), sz = -Math.cos(b); let m = -1, nah = -1, k0 = 0; for (let k = 0; k < D.length; k++) { const y = h(x + sx * D[k], z + sz * D[k]), e = (Math.max(y, 0) - eye) / D[k]; if (D[k] < 200) nah = Math.max(nah, e); if (e > m - 0.003) { if (y < 0) see[i] += k > 2 ? 0.2 : 0.1; if (k > 4 && y > 4 && e > m + 0.006 && k - k0 > 0) { kanten[i]++; k0 = k; } } if (e > m) m = e; } auf[i] = 1 - klemm((nah + 0.05) / 0.12, 0, 1) - klemm((m - 0.1) / 0.15, 0, 0.8); see[i] = Math.min(1, see[i]); }
  return { auf, see, kanten };
}
/** Bewertet alle Richtungen einer Stelle. @returns {[number, number]} [Güte, Richtung] */
function beste(place, x, z, y, up, sun) {
  const h = place.h, eye = y + up, R = rundblick(h, x, z, eye), L = [], O = place.orte.alle; for (const o of O) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d < o.R + 40 || d > 2600) continue; const zy = Math.max(o.basis || 0, h(o.x, o.z)) + 24; let frei = true; for (let k = 1; k < 9 && frei; k++) { const t = k / 9; if (h(x + dx * t, z + dz * t) > eye + (zy - eye) * t) frei = false; } if (frei) L.push([Math.atan2(dx, -dz), lust(o.genre), d]); }
  const dorf = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const m = place.flora.dorf?.mitte(Math.floor(x / 420) + i, Math.floor(z / 420) + j); if (m) dorf.push([Math.atan2(m.x - x, z - m.z), Math.hypot(m.x - x, m.z - z)]); }
  const M = {}, WD = [24, 50, 85, 130], WA = new Float32Array(N * 4); for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = (i / N) * TAU, px = x + Math.sin(a) * WD[k], pz = z - Math.cos(a) * WD[k]; WA[i * 4 + k] = wald(px, pz, h(px, pz), 0.1); } const holz = (b, k) => WA[(((Math.round((b / TAU) * N) % N) + N) % N) * 4 + k]; let gut = -1e9, be = 0; for (let i = 0; i < N * 2; i++) {
    const b = (i / (N * 2)) * TAU; let auf = 0, see = 0, kanten = 0, w = 0; for (let j = -3; j <= 3; j++) { const k = ((Math.round(i / 2 + j) % N) + N) % N, g = 1 - Math.abs(j) * 0.2; auf += R.auf[k] * g; see += R.see[k] * g; kanten += R.kanten[k] * g; w += g; } auf /= w; see /= w; kanten /= w;
    let nah = 0, fern = 0; for (const [a, v, d] of L) { const q = Math.abs(wrap(a - b)); if (q > 0.62) continue; nah = Math.max(nah, v * glocke(d, 330, 190) * glocke(q, 0.13, 0.2)); fern = Math.max(fern, v * glocke(d, 900, 520) * glocke(q, 0.2, 0.24)); } let zu = 0; for (const [a, d] of dorf) if (d < 190) zu = Math.max(zu, glocke(wrap(a - b), 0, 0.5) * (1 - d / 190));
    let bl = 0; for (const [d, s] of [[16, -0.2], [26, 0.15], [44, -0.1], [70, 0.2]]) { const px = x + Math.sin(b + s) * d, pz = z - Math.cos(b + s) * d, py = h(px, pz); bl += maske(px, pz, py, Math.hypot(h(px + 3, pz) - py, h(px, pz + 3) - py) / 3, 0, M).bluet * 0.25; }
    const s = Math.abs(wrap(b - sun)), q = 1.7 * nah + 0.75 * fern + 1.15 * see * (1.35 - 0.5 * see) + 0.32 * Math.min(2.5, kanten) + 1.05 * (0.2 + 0.8 * glocke(s, 0.95, 0.55)) + 0.7 * bl + 1.5 * auf - 1.1 * zu - 0.75 * (holz(b, 0) + holz(b - 0.1, 1) + holz(b + 0.1, 2) + 0.6 * holz(b, 3)) + 0.22 * (holz(b - 0.52, 2) + holz(b + 0.52, 2) + holz(b - 0.42, 3) + holz(b + 0.42, 3));      // vorn frei, an den Seiten darf Wald den Blick rahmen
    if (q > gut) { gut = q; be = b; }
  } return [gut, be];
}

/**
 * Wie schön fliegt man hierher? Der Auftakt (auftakt.js) kommt niedrig über das Wasser herein, der Morgensonne entgegen, und durch ein
 * Tor gut vierzig Meter vor dem Ziel. Gemessen wird wie dort: Wasser auf dem Weg, keine Berge davor, ebener Grund für das Tor
 */
function anflug(h, x, z, be, sun) {
  let gut = -9, an = be; const y0 = h(x, z); for (let i = -6; i <= 6; i++) { const f = be + Math.PI + i * 0.2, ux = Math.sin(f), uz = -Math.cos(f); let nass = 0, hoch = 0, lo = 1e9, hi = -1e9; for (let d = 30; d <= 500; d += 23.5) { const y = h(x + ux * d, z + uz * d); if (y < -0.3) nass += d > 130 ? 1 : -0.6; hoch = Math.max(hoch, y - y0 - 10); } for (let k = -2; k <= 2; k++) { const y = h(x + ux * 44 - uz * k * 5, z + uz * 44 + ux * k * 5); lo = Math.min(lo, y); hi = Math.max(hi, y); } const v = 1.7 * (nass / 21) - 0.05 * Math.abs(i) + 0.45 * Math.cos(f + Math.PI - sun) - 0.03 * hoch - 0.12 * Math.max(0, hi - lo - 1.5) - (lo < 0.6 ? 0.8 : 0); if (v > gut) { gut = v; an = f; } }
  return [gut, an];
}

/** Rings um die Ankunft gilt ein eigener Boden: Blumenbänder statt Fels (boden.js) */
function heim(B) { lage.heim = B ? [B.x, B.z, 1 / 190, B.an, B.be] : null; bodenU.uHeim.value.set(B?.x || 0, B?.z || 0, B ? 1 / 190 : 0); }

/** In einer erschaffenen Welt: eben, trocken, mit Weitblick – und ohne den Blumenkranz der ersten */
function findeFlach(place) {
  heim(null); const h = place.h, sea = place.snap.land.sea || 0; let b = { x: 0, z: 0, be: 0, an: 0, s: -1e9 }; for (let i = 0; i < 260; i++) { const a = i * 2.399963, r = 40 + 900 * Math.sqrt(i / 260), x = Math.cos(a) * r, z = Math.sin(a) * r, y = h(x, z); if (y < sea + 1.2) continue; let steil = 0, weit = -1e9, be = 0; for (let k = 0; k < 8; k++) { const w = k * 0.7854, sx = Math.sin(w), cz = -Math.cos(w); steil = Math.max(steil, Math.abs(h(x + sx * 9, z + cz * 9) - y) / 9); let hoch = -1e9; for (const d of [60, 140, 300, 620]) hoch = Math.max(hoch, (h(x + sx * d, z + cz * d) - y - 6) / d); const s = 0.9 * Math.exp(-Math.max(0, hoch) * 9) + 0.5 * Math.min(1, Math.max(0, hoch) * 6); if (s > weit) { weit = s; be = w; } } const s = weit - steil * 4 - r * 0.0004 - Math.max(0, y - 180) * 0.004; if (s > b.s) b = { x, z, be, an: be, s }; } return b;
}

/** Sucht die Stelle der Ankunft. alle: die besten, eine je Gegend, statt nur der ersten. @returns {{ x, z, be, s }} be: Blickrichtung dazu */
export function findeStart(place, uhr = 8.7, alle = false) {
  if (place.snap.welt) return findeFlach(place); const h = place.h, sun = sonne(place, uhr), O = place.orte.alle, P = []; heim(null); const wo = O.length ? O.slice(0, 18) : [{ x: 0, z: 0, R: 0 }];
  for (const o of wo) for (let k = 0; k < 22; k++) { const a = k * 2.399963, r = (o.R || 0) * 1.45 + 110 + 340 * Math.sqrt((k + 0.5) / 22); P.push([o.x + Math.cos(a) * r, o.z + Math.sin(a) * r]); } for (let i = 0; i < 160; i++) { const a = i * 2.399963, r = 60 + 2200 * Math.sqrt(i / 160); P.push([wo[0].x + Math.cos(a) * r, wo[0].z + Math.sin(a) * r]); }
  const mu = [0, 0], S = place.snap.stimmung || [0, 0, 0, 0, 0], amp = place.snap.land.amp || 500, V = [], M = {};
  for (const [x, z] of P) { const y = h(x, z); if (y < 7 || y > 150 || !place.orte.frei(x, z, 1, 30)) continue; const s = Math.hypot(h(x + 5, z) - y, h(x, z + 5) - y) / 5; if (s > 0.42) continue; mut(y, s, klemm(0.78 - y / 620 - s * 0.35, 0, 1), amp, S, mu); let n = 0; for (const o of O) { const d = Math.hypot(o.x - x, o.z - z); n = Math.max(n, lust(o.genre) * glocke(d, 340, 200)); } V.push([n - 1.3 * mu[0] - 1.4 * wald(x, z, y, s) - 0.8 * s + 0.5 * maske(x, z, y, s, 0, M).bluet + 0.3 * glocke(y, 34, 26), x, z, y, mu[0]]); }
  V.sort((a, b) => b[0] - a[0]); const L = []; for (const [, x, z, y, u] of V.slice(0, 64)) { const [g, be] = beste(place, x, z, y, 14, sun); const [q, an] = anflug(h, x, z, be, sun); L.push({ x, z, be, an, s: g - 1.25 * u + 0.9 * q }); }
  L.sort((a, b) => b.s - a.s); if (alle) return L.filter((a, i) => !L.slice(0, i).some((b) => Math.hypot(a.x - b.x, a.z - b.z) < 260)); const B = L[0] || { x: 0, z: 0, be: 0, an: 0, s: -9 }; heim(B); return B;
}
/** Wohin man blickt, wenn man an einer Stelle ankommt. up: Augenhöhe [m], sun: Richtung der Sonne [Grad] @returns {number} Bogenmaß */
export function blickwahl(place, x, z, up, sun) { const s = place._start; if (s?.be !== undefined && Math.hypot(s.x - x, s.z - z) < 1) return s.be; return beste(place, x, z, place.h(x, z), Math.min(up, 14), (sun * Math.PI) / 180)[1]; }

