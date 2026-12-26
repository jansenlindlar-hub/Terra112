// Das Urteil: Die Familie sieht sich an, was wirklich entstünde, und stimmt darüber ab – nicht über Zahlen im Entwurf.
//
// Früher zählte ein Wert wie „schmuck“ mit, auch wenn er am Bau nichts änderte. Jetzt gibt es zwei Schritte. Die Vorauswahl
// (entwuerfe.js · schaetze) ist schnell und grob und entscheidet nur, wen man sich ansieht. Dann wird jeder Kandidat aus dem Plan in der
// einfachen Fernstufe gebaut (weite.js, wenige Millisekunden), aus Spielerhöhe, von der Seite und aus der Luft betrachtet und
// vermessen. Alles, was danach kommt – Noten, Stimmen, Geschmack des Spielers –, rechnet nur mit diesen Messwerten.
//
// Zwei Entwürfe, die gleich aussehen, bekommen darum immer dasselbe Urteil.

import { baue } from './entwuerfe.js';
import { FL } from './werkzeug.js';

const klemm = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), N = 48, glocke = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));

/** Umriss eines Netzes: Azimut a, Höhenwinkel e, Halbmesser R, Mitte hm. @returns {Uint8Array} N × N, Zeile 0 unten */
export function umriss(r, a, e, R, hm, n = N) {
  const M = new Uint8Array(n * n), ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e), P = r.p, m = P.length / 3, X = new Float32Array(m), Y = new Float32Array(m); for (let i = 0; i < m; i++) { const x = P[i * 3] * ca - P[i * 3 + 2] * sa, z = P[i * 3] * sa + P[i * 3 + 2] * ca; X[i] = ((x / R) * 0.5 + 0.5) * n; Y[i] = ((((P[i * 3 + 1] - hm) * ce - z * se) / R) * 0.5 + 0.5) * n; }
  for (const I of [r.i, r.j]) for (let t = 0; t < I.length; t += 3) { const a1 = I[t], b1 = I[t + 1], c1 = I[t + 2], x0 = X[a1], y0 = Y[a1], x1 = X[b1], y1 = Y[b1], x2 = X[c1], y2 = Y[c1], q = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(q) < 1e-9) continue; const ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), yb = Math.min(n - 1, Math.floor(Math.max(y0, y1, y2) - 0.5)), xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)), xb = Math.min(n - 1, Math.floor(Math.max(x0, x1, x2) - 0.5)); for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const px = x + 0.5, py = y + 0.5, u = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / q, v = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / q; if (u >= 0 && v >= 0 && u + v <= 1) M[y * n + x] = 1; } } return M;
}
/** Zählt Gipfel im oberen Rand, misst Füllung und Ruhe */
function profil(M, n = N) { const T = []; let voll = 0, x0 = n, x1 = -1, y1 = 0; for (let x = 0; x < n; x++) { let t = -1; for (let y = n - 1; y >= 0; y--) if (M[y * n + x]) { t = y; break; } T.push(t); if (t >= 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, t); } } for (const v of M) voll += v; if (x1 < 0) return { gipfel: 0, voll: 0, breit: 0, hoch: 0, stufen: 0 }; let gipfel = 0, stufen = 0, tal = T[x0], auf = false, berg = T[x0]; for (let x = x0 + 1; x <= x1; x++) { const t = T[x]; stufen += Math.abs(t - T[x - 1]) > 2 ? 1 : 0; if (auf) { if (t > berg) berg = t; else if (berg - t >= 3) { gipfel++; auf = false; tal = t; } } else { if (t < tal) tal = t; else if (t - tal >= 3) { auf = true; berg = t; } } } if (auf) gipfel++; return { gipfel, voll: voll / Math.max(1, (x1 - x0 + 1) * (y1 + 1)), breit: x1 - x0 + 1, hoch: y1 + 1, stufen }; }

/**
 * Baut einen Entwurf in der Fernstufe und misst ihn. @returns Messwerte; `kern` ist eine Kennzahl der Gestalt ohne Farben, `ganz` mit
 */
export function betrachte(g) {
  const r = baue(g, { tief: 1, vorn: 0, fein: 0.1 }), n = r.p.length / 3, R = Math.max(r.radius, (r.hoehe - Math.min(0, r.unter)) * 0.55) * 1.04, hm = r.hoehe / 2; let kern = 2166136261, ganz = 0; for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) kern = Math.imul(kern ^ Math.round(r.p[i * 3 + a] * 16), 16777619); } ganz = kern; for (let i = 0; i < n * 4; i++) { ganz = Math.imul(ganz ^ r.c[i], 16777619); ganz = Math.imul(ganz ^ r.s[i], 16777619); }
  const F = { licht: 0, tuch: 0, alles: 0, oben: [0, 0, 0, 0], unten: [0, 0, 0, 0] }; for (const I of [r.i, r.j]) for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], P = r.p, u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], f = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2, l = r.s[I[t] * 4] % 64, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3; F.alles += f; if (l === FL.glut) F.licht += f; else if (l === FL.tuch || l === FL.stoff) F.tuch += f; else { const Z = y > r.hoehe * 0.6 ? F.oben : F.unten, e = I[t] * 4; for (let k = 0; k < 3; k++) Z[k] += (r.c[e + k] / 255) ** 2 * f; Z[3] += f; } }
  const A = [profil(umriss(r, 0.35, 0.05, R, hm)), profil(umriss(r, 0.35 + Math.PI / 2, 0.05, R, hm)), profil(umriss(r, 0.8, 0.6, R, hm))], hell = (Z) => (Z[3] ? (0.2126 * Z[0] + 0.7152 * Z[1] + 0.0722 * Z[2]) / Z[3] : 0), farbe = (Z) => (Z[3] ? [Z[0] / Z[3], Z[1] / Z[3], Z[2] / Z[3]] : [0, 0, 0]), o = farbe(F.oben), w = farbe(F.unten);
  return { kern: kern >>> 0, ganz: ganz >>> 0, hoehe: r.hoehe, radius: r.radius, schlank: r.hoehe / (2 * r.radius), gipfel: (A[0].gipfel + A[1].gipfel) / 2, stufen: (A[0].stufen + A[1].stufen) / 2, voll: (A[0].voll + A[1].voll) / 2, luft: A[2].voll, licht: F.licht, tuch: F.tuch, flaeche: F.alles, kontrast: Math.hypot(o[0] - w[0], o[1] - w[1], o[2] - w[2]) + Math.abs(hell(F.oben) - hell(F.unten)), hell: hell(F.unten), dreiecke: (r.i.length + r.j.length) / 3 };
}

/** Einzelnoten 0…1. A: der Auftrag, ort: { helligkeit, hang } der Umgebung, falls bekannt */
export function noten(M, A = {}, ort = null) {
  return { silhouette: klemm(0.45 * glocke(M.gipfel, 4.2, 2.6) + 0.3 * glocke(M.voll, 0.56, 0.22) + 0.25 * glocke(Math.log(Math.max(0.1, M.schlank)), Math.log(A.was === 'turm' || A.was === 'leuchtturm' ? 2.1 : A.was === 'burg' ? 0.62 : 0.7), 0.75)), anschluss: klemm(0.55 + 0.45 * glocke(M.stufen, 9, 7)), material: klemm(0.35 + 1.1 * Math.min(0.5, M.kontrast)), umgebung: ort ? klemm(1 - Math.abs(ort.helligkeit - M.hell) * 0.5) : 0.7, spielwert: klemm(0.35 + 0.012 * Math.sqrt(M.flaeche) + 0.1 * Math.log1p(M.licht) * 0.5 + 0.12 * Math.log1p(M.tuch) * 0.6), kosten: M.dreiecke };
}
/** Wünsche, die der Auftrag ausdrücklich nennt, wiegen schwerer als jeder Geschmack */
export const erfuellt = (g, A = {}) => (A.stoff && g.stoff !== A.stoff ? -1 : 0) + (A.zahl?.turm && g.tuerme !== A.zahl.turm ? -1 : 0);
/** Woran die Familie Freude hat: je Mitglied ein Blick auf dieselben Messwerte. x: { id, neigung }, mag: Geschmack des Spielers */
export function stimme(x, M, Z, mag = null) { const h = ((x.id || 1) * 0.618) % 1, q = ((x.id || 1) * 0.377) % 1, k = x.neigung | 0, hoch = Math.log(Math.max(1, M.hoehe) / 16), breit = Math.log(Math.max(1, M.radius) / 14), pracht = klemm(Math.log1p(M.tuch + 0.5 * M.licht) / 4), spitz = klemm(M.gipfel / 8); return 1.1 * Z.silhouette + 0.5 * Z.anschluss + 0.55 * Z.material + 0.35 * Z.umgebung + 0.5 * Z.spielwert - 0.00001 * Z.kosten + (h - 0.35) * hoch * 0.9 + (q - 0.5) * breit * 0.7 + (k === 2 ? 0.25 * pracht : k === 1 ? 0.45 * spitz - 0.3 * pracht : 0.25 * pracht) + (mag ? 0.5 * (mag.hoch * hoch + mag.gross * breit + mag.schmuck * (pracht - 0.4) + mag.turm * (spitz - 0.5)) : 0); }
/** Was ein Lob über den Geschmack sagt, in denselben Größen, mit denen abgestimmt wird: −1…1 */
export const geschmack = (M) => ({ hoch: klemm(Math.log(Math.max(1, M.hoehe) / 16) * 1.6, -1, 1), gross: klemm(Math.log(Math.max(1, M.radius) / 14) * 1.6, -1, 1), schmuck: klemm(Math.log1p(M.tuch + 0.5 * M.licht) / 2 - 1, -1, 1), turm: klemm(M.gipfel / 4 - 1, -1, 1) });
/** Aufbau eines Bauwerks ohne Farbe und Stoff: Daran misst sich, ob etwas neu ist */
export const aufbau = (g, M) => [g.was, `e${g.ecken}`, `t${g.tuerme || g.ecken}`, `d${g.dach}`, `g${Math.round(M.gipfel)}`, `s${Math.round(Math.log(M.schlank) * 3)}`, `f${Math.round(M.voll * 8)}`];
