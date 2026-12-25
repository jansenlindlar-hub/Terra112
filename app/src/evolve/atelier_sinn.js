// Der Sinn für Gestalten: Was macht ein Wesen schön, das man selbst sein möchte – und was ein Kleid?
//
// Angesehen wird dreierlei: der Bauplan (Verhältnisse, Farben), das Netz (wo steht es, wo ist sein Schwerpunkt) und ein kleines
// Bild von schräg vorn, wie man es im Menü und aus der Ferne sieht (Umriss, Gliederung, Kontrast, Augen). Daraus werden gut
// vierzig Zahlen. Mit welchem Gewicht sie zählen, ist gelernt: 473 Wesen und 334 Kleider, gewürfelt und gezüchtet, wurden
// gemalt, einzeln angesehen und benotet (tools/evolve/atelier.mjs). Von da an lernt atelier.js weiter, aus
// dem, was der Mensch anzieht.

import { netzTeile } from '../avatar/wesen_netz.js';
import '../avatar/wesen_kleid.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), { max, min, abs, sqrt, hypot, log } = Math;
/** Ton (0…1), Sättigung und Helligkeit einer linearen Farbe */
export function tsh(c) { const r = max(0, c[0]) ** 0.4545, g = max(0, c[1]) ** 0.4545, b = max(0, c[2]) ** 0.4545, h = max(r, g, b), d = h - min(r, g, b), t = d < 1e-4 ? 0 : h === r ? ((g - b) / d + 6) % 6 : h === g ? (b - r) / d + 2 : (r - g) / d + 4; return [t / 6, h > 1e-4 ? d / h : 0, h]; }
const nah = (t, m, w) => { let d = abs(t - m); if (d > 0.5) d = 1 - d; return Math.exp(-(d * d) / (2 * w * w)); };
const abstand = (a, b) => { const d = abs(a - b); return d > 0.5 ? 1 - d : d; };

// ──────────────────────────────────────────────────────────────────────────────── Wesen ──

const N = 72, Z = new Float32Array(N * N), W = new Int32Array(N * N);
/** Kleines Bild eines Netzes von schräg vorn: welches Dreieck wo vorn liegt. @returns Maße des Umrisses */
function umriss(T, winkel = 0.56) {
  const { position: P, index: I } = T, m = P.length / 3, c = Math.cos(winkel), s = Math.sin(winkel), X = new Float32Array(m), Y = new Float32Array(m), Q = new Float32Array(m); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < m; i++) { const x = P[i * 3] * c - P[i * 3 + 2] * s, y = P[i * 3 + 1]; X[i] = x; Y[i] = y; Q[i] = P[i * 3] * s + P[i * 3 + 2] * c; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const k = (N - 2) / max(x1 - x0, y1 - y0, 1e-3), ox = N / 2 - ((x0 + x1) / 2) * k, oy = N / 2 - ((y0 + y1) / 2) * k; Z.fill(-1e9); W.fill(-1);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], d = I[t + 2], ax = X[a] * k + ox, ay = Y[a] * k + oy, bx = X[b] * k + ox, by = Y[b] * k + oy, cx = X[d] * k + ox, cy = Y[d] * k + oy, f = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (f < 1e-6 && f > -1e-6) continue;
    const u0 = max(0, Math.floor(min(ax, bx, cx))), u1 = min(N - 1, Math.ceil(max(ax, bx, cx))), v0 = max(0, Math.floor(min(ay, by, cy))), v1 = min(N - 1, Math.ceil(max(ay, by, cy)));
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const px = u + 0.5, py = v + 0.5, q = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / f; if (q < 0) continue; const r = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / f; if (r < 0 || q + r > 1) continue; const z = Q[a] * q + Q[b] * r + Q[d] * (1 - q - r), o = v * N + u; if (z > Z[o]) { Z[o] = z; W[o] = t; } }
  }
  return { breit: x1 - x0, hoch: y1 - y0, k };
}

export const WESEN_MERKMALE = ['eins', 'kranz', 'glocke', 'aufrecht', 'vierbein', 'lang', 'schwinge', 'fuell', 'fuell2', 'rand', 'duenn', 'dick', 'kopf', 'kopf2', 'auge', 'blick', 'versteckt', 'einauge', 'ohren', 'stand', 'schief', 'satt', 'satt2', 'gruen', 'kuehl', 'rosa', 'glut', 'oliv', 'hell', 'spanne', 'klang', 'licht', 'zier', 'stufen', 'kontrast', 'hals', 'fremd', 'bauch', 'kopfklein', 'kopfriesig', 'halsbruch', 'platt', 'ungleich'];
/** @param {object} plan geprüfter Bauplan  @param {object|null} T fertige Netzteile (sonst werden sie gebaut)  @returns {Float64Array} siehe WESEN_MERKMALE */
export function wesenMerkmale(plan, T = null) {
  T ||= netzTeile(plan, [], { fein: 1500 }); const p = T.plan, R = p.rumpf, { G, ecken: E, feld, farben: F, position: P, index: I } = T, U = umriss(T), gl = p.glieder, r = R.lang * R.dick, H = max(0.3, T.height), kranz = gl.some((g) => g.ordnung === 'kranz' && g.rolle === 'bein') ? 1 : 0, glocke = R.glocke >= 0.5 ? 1 : 0, beine = gl.filter((g) => g.rolle === 'bein'), bz = beine.reduce((s, g) => s + g.zahl, 0), flug = gl.some((g) => g.rolle === 'fluegel') ? 1 : 0, frei = p.kopf.frei >= 0.5;
  // Das Bild lesen: Fläche, Randlänge, Augen, Stufen der Breite von oben nach unten, Farben
  let n = 0, rand = 0, au = 0, hs = 0, hs2 = 0, farb = [0, 0, 0], tief = 0; const zeile = new Float64Array(N); for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { const o = v * N + u, t = W[o]; if (t < 0) continue; n++; zeile[v]++; if (!u || !v || u === N - 1 || v === N - 1 || W[o - 1] < 0 || W[o + 1] < 0 || W[o - N] < 0 || W[o + N] < 0) rand++; else if (abs(Z[o] - Z[o - 1]) + abs(Z[o] - Z[o - N]) > 0.16 * H) tief++; const i = I[t], q = i * 3; if (E[i * feld + 14] === 3) au++; else { const l = 0.3 * F[q] + 0.6 * F[q + 1] + 0.1 * F[q + 2], h = max(0, l) ** 0.4545; hs += h; hs2 += h * h; for (let e = 0; e < 3; e++) farb[e] += F[q + e]; } }
  const na = max(1, n - au), hm = hs / na, kontrast = sqrt(max(0, hs2 / na - hm * hm)), fl = n / (N * N); let stufen = 0, last = 0; for (let v = 2; v < N; v += 3) { const w = (zeile[v] + zeile[v - 1] + zeile[v - 2]) / 3, d = w - last; if (abs(d) > 3.5) stufen++; last = w; }
  // Schwerpunkt über der Standfläche? Gewogen wird mit den Dicken von Rumpf und Kopf
  let sx = 0, sz = 0, sm = 0, f0 = 1e9, f1 = -1e9, y0 = 1e9; for (let i = 0; i < P.length; i += 3) if (P[i + 1] < y0) y0 = P[i + 1]; for (let i = 0; i < P.length / 3; i += 2) { const st = E[i * feld + 14], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (st === 0) { sz += z; sx += x; sm++; } if (y - y0 < 0.06 * H) { if (z < f0) f0 = z; if (z > f1) f1 = z; } } const cz = sz / max(1, sm), tiefe = max(0.08 * H, f1 - f0), stand = beine.length ? klemm(tiefe / H, 0, 1.4) : 0.7, schief = beine.length ? klemm(max(0, f0 - cz, cz - f1) / H * 3, 0, 1.5) : 0;
  // Farben: der Eindruck des ganzen Bildes, dazu wie Grund, zweiter Ton und Licht zueinander stehen
  const m = tsh(farb.map((x) => x / na)), a = tsh(p.haut.grund), b = tsh(p.haut.zweit), li = tsh(p.haut.licht), dt = abstand(a[0], b[0]), s = m[1], kg = p.kopf.frei >= 0.5 ? (2 * p.kopf.gross) / H : (2 * r * 0.8) / H, ag = p.augen.zahl ? p.augen.gross : 0, dick = beine.length ? beine.reduce((q, g) => q + (g.dick * (1 + g.muskel * 0.4)) / g.lang, 0) / beine.length : 0.06, duenn = gl.length ? gl.reduce((q, g) => q + klemm(0.03 - g.dick / g.lang, 0, 0.03) * 33, 0) / gl.length : 0;
  return gleich(WESEN_MASS, [1, kranz, glocke, !kranz && !glocke && R.auf > 0.6 ? 1 : 0, bz >= 4 && R.auf <= 0.4 && R.lang / max(0.05, r) < 13 ? 1 : 0, R.auf < 0.5 && R.lang / max(0.05, r) >= 13 ? 1 : 0, flug, fl * 2.2, klemm(fl - 0.34, 0, 1) * 4, rand / sqrt(max(1, n)) / 9, duenn, klemm(dick * 5, 0, 1.6), klemm(kg * 1.8, 0, 1.6), klemm(kg - 0.5, 0, 1) * 2 + klemm(0.13 - kg, 0, 1) * 7, ag * 1.8, klemm(log(1 + (au / max(1, n)) * 90) / 2.4, 0, 1.4), p.augen.zahl && au < 3 ? 1 : 0, p.augen.zahl === 1 || (au >= 3 && p.augen.zahl === 3) ? 1 : 0, p.ohren.zahl ? klemm(p.ohren.lang * p.ohren.breit, 0, 1.5) : 0, stand, schief,
    s, s * s, nah(m[0], 0.3, 0.07) * s, nah(m[0], 0.63, 0.09) * s, nah(m[0], 0.9, 0.07) * s, nah(m[0], 0.03, 0.045) * s, nah(m[0], 0.17, 0.05) * s * (1 - m[2] * 0.5), m[2], klemm(dt * 4, 0, 1.4), klemm(abstand(a[0], li[0]) * 2.4, 0, 1.2), p.haut.leucht * (0.4 + 0.6 * max(p.haut.linien, p.haut.punkte)), klemm((p.hoerner.zahl ? 0.5 : 0) + (p.fuehler.zahl ? 0.35 : 0) + p.kamm.hoch * 0.5, 0, 1.3), stufen / 9, kontrast * 6, p.kopf.frei >= 0.5 ? klemm(p.kopf.hals / 4, 0, 1.4) : 0, klemm(gl.length / 4, 0, 1) + (gl.some((g) => g.rolle === 'band') ? 0.3 : 0),
    klemm((2 * r) / H - (kranz || glocke ? 0.55 : 0.34), 0, 1) * 2.5, frei ? klemm(0.55 - p.kopf.gross / r, 0, 0.5) * 2.4 : 0, frei ? klemm(p.kopf.gross / r - 1.5, 0, 1.2) : 0, frei ? klemm((p.kopf.halsdick * p.kopf.gross) / r - 0.75, 0, 1) * 2 : 0, abs(log(R.flach)) * 1.6, klemm(max(0, ...gl.map((g) => g.lang / H)) - 1.6, 0, 2) * 0.6]);
}

// ─────────────────────────────────────────────────────────────────────────────── Kleider ──

const ARTEN = ['umhang', 'rock', 'schal', 'baender', 'kragen', 'krone', 'hut', 'maske', 'platten', 'reifen'], EDEL = ['krone', 'reifen', 'platten', 'maske'];
export const KLEID_MERKMALE = ['eins', ...ARTEN.slice(1), 'lang', 'weit', 'saum', 'voll', 'satt', 'satt2', 'grell', 'gelb', 'kuehl', 'rosa', 'glut', 'hell', 'dunkel', 'klang', 'fern', 'abstand', 'ruhig', 'verlauf', 'metall_edel', 'metall_stoff', 'licht', 'hauch', 'schiller'];
/** @returns {Float64Array} siehe KLEID_MERKMALE */
export function kleidMerkmale(k) {
  const a = tsh(k.farbe), b = tsh(k.zweit), dt = abstand(a[0], b[0]) * min(1, a[1] * 2) * min(1, b[1] * 2), edel = EDEL.includes(k.art) ? 1 : 0, voll = k.art === 'reifen' ? (k.zahl / 8) * (0.4 + k.weit) : k.art === 'platten' ? k.zahl / 10 : 0, ein = k.muster === 'keines' ? 1 : 0, w = ein ? 0 : k.muster === 'verlauf' ? 0.4 : 0.6;
  return gleich(KLEID_MASS, [1, ...ARTEN.slice(1).map((x) => (x === k.art ? 1 : 0)), k.lang, k.weit, k.saum, voll, a[1], a[1] * a[1], nah(a[0], 0.32, 0.075) * a[1] * a[2], nah(a[0], 0.17, 0.04) * a[1] * a[2], nah(a[0], 0.66, 0.1) * a[1], nah(a[0], 0.92, 0.07) * a[1], nah(a[0], 0.04, 0.045) * a[1], a[2], klemm(0.45 - a[2], 0, 0.45) * 2, w * klemm(1 - abs(dt - 0.12) * 7, 0, 1), w * klemm(dt - 0.22, 0, 0.3) * 4, w * abs(a[2] - b[2]), ein, k.muster === 'verlauf' ? 1 : 0, edel * k.metall, (1 - edel) * k.metall, k.leucht, k.durch, k.schiller]);
}

// ─────────────────────────────────────────────────────────────────────────────── Gelernt ──

/** Ein Merkmal, das selten und klein ist (ein Hauch Grün), soll trotzdem etwas lernen können: Jedes wird durch seine Streuung unter
    den Beispielen geteilt. Danach wiegen alle gleich viel, und nur das Gelernte macht den Unterschied */
const gleich = (M, f) => { const aus = new Float64Array(f.length); for (let i = 0; i < f.length; i++) aus[i] = f[i] * M[i]; return aus; };
export const WESEN_MASS = Float64Array.from([1, 2.605, 2.477, 2.695, 2.629, 2.753, 2.39, 6.955, 12, 4.285, 10.968, 3.298, 5.118, 12, 4.495, 3.381, 4.855, 3.072, 1.836, 2.271, 4.816, 8.277, 10.828, 12, 5.857, 7.719, 9.023, 12, 10.094, 2.468, 3.054, 5.405, 2.561, 3.472, 5.582, 3.624, 4.502, 9.769, 10.74, 8.457, 3.412, 4.939, 8.645]);
export const KLEID_MASS = Float64Array.from([1, 3.398, 2.876, 3.307, 3.398, 3.08, 3.047, 4.55, 3.497, 3.732, 2.556, 3.457, 3.516, 6.718, 5.173, 3.473, 7.439, 9.802, 2.776, 4.119, 7.778, 5.055, 7.577, 5.585, 10.596, 8.498, 2.254, 2.556, 4.925, 2.888, 3.245, 3.828, 3.679]);
/** Gewichte aus den benoteten Beispielen (tools/evolve/atelier.mjs lernen). Die Summe aus Gewicht mal Merkmal ist eine Note von 0 bis 10 */
export const WESEN_AHNUNG = Float64Array.from([3.438, -0.125, -0.146, -0.186, 0.094, -0.069, 0.169, 0.01, -0.259, 0.056, -0.091, -0.203, 0.204, -0.254, -0.177, 0.523, -0.089, -0.329, 0.032, 0.182, 0.033, 0.042, -0.048, -0.225, 0.123, -0.005, 0.063, -0.296, 0.163, -0.174, -0.049, 0.018, 0.119, 0.211, 0.132, 0.08, -0.059, -0.174, -0.279, -0.23, 0.002, -0.201, 0.038]);
export const KLEID_AHNUNG = Float64Array.from([6.877, -0.112, 0.072, -0.095, 0.181, 0.139, 0.078, -0.501, -0.178, -0.109, 0.291, 0.071, 0.101, -0.274, -0.044, 0.117, -0.495, -0.293, 0.014, 0.013, -0.146, -0.309, -0.136, 0.069, -0.034, -0.495, -0.25, 0.098, -0.022, -0.01, 0.116, 0.027, -0.039]);
