// Das Netz eines Wesens: Ecken, die an Stellen von Ketten hängen (wesen_geruest.js). Gebaut wird es einmal je Bauplan; danach
// bewegt der Shader (wesen_haut.js) jede Ecke mit ihrer Kette mit. Dieselbe Rechnung steht hier noch einmal für den Prozessor
// (auswerten) – für Vorschaubilder und für das Urteil von GENESIS im Rechenfaden, ganz ohne Grafikkarte.
//
// Je Ecke 18 Zahlen: Ort und Normale in Kettenachsen (N, B, T) · aK: erster Knoten, Zahl der Knoten, Stelle q, Art ·
// aM: bei Häuten die zweite Kette und der Weg u hinüber, beim Auge die Richtung im Auge, beim Schlauch Länge und Wölbung (Dellen
// negativ) · aF: Stoff, Länge s, Winkel w, Beigabe.
// Art: 0 Schlauch (wird mit der Kette dicker und dünner), 1 Haut zwischen zwei Ketten, 2 starr an einer Stelle, 3 Auge.

import { KNOTEN_MAX, PI, TAU, aufHaut, geruest, glatt, inKette, klemm, mix, rahmen } from './wesen_geruest.js';
import { Bewegung } from './wesen_bewegung.js';
import { pruefe, pruefeKleid } from './bauplan.js';

export const SCHLAUCH = 0, HAUT = 1, STARR = 2, AUGE_ = 3, STOFF = { rumpf: 0, glied: 1, haut: 2, auge: 3, horn: 4, ohr: 5, knopf: 6, innen: 7, kleid: 8 };
const FELD = 18, EMAX = 60000; let V = null, I = null, uhr = 0;
/** Das Zwischenfeld (6 MB) gibt es nur, solange gebaut wird */
const feld = () => { V ||= new Float32Array(EMAX * FELD); I ||= new Uint32Array(EMAX * 6); clearTimeout(uhr); uhr = setTimeout(() => { V = I = null; }, 5000); uhr?.unref?.(); };

/** Schreibt Ecken und Dreiecke in ein großes Heft; am Ende wird das Gebrauchte herausgeschnitten */
export class Heft {
  constructor() { feld(); this.n = 0; this.m = 0; }
  ecke(px, py, pz, nx, ny, nz, o, n, q, art, a, b, c, d, stoff, s, w, z) { if (this.n >= EMAX) return this.n - 1; const i = this.n++ * FELD; V[i] = px; V[i + 1] = py; V[i + 2] = pz; V[i + 3] = nx; V[i + 4] = ny; V[i + 5] = nz; V[i + 6] = o; V[i + 7] = n; V[i + 8] = q; V[i + 9] = art; V[i + 10] = a; V[i + 11] = b; V[i + 12] = c; V[i + 13] = d; V[i + 14] = stoff; V[i + 15] = s; V[i + 16] = w; V[i + 17] = z; return this.n - 1; }
  dreieck(a, b, c) { if (this.m + 3 > I.length || a === b || b === c || a === c) return; I[this.m++] = a; I[this.m++] = b; I[this.m++] = c; }
  /** Gitter aus nr Reihen zu nc Ecken, beginnend bei a; um: Vorderseite umkehren */
  gitter(a, nr, nc, um = false) { for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) { const p = a + r * nc + c, q = p + nc; if (um) { this.dreieck(p, q + 1, p + 1); this.dreieck(p, q, q + 1); } else { this.dreieck(p, p + 1, q + 1); this.dreieck(p, q + 1, q); } } }
}

/** Schlauch um eine Kette. o: { von, bis, ringe, seiten, stoff, z, dicht (Ringe zur Spitze hin dichter), form(u, w) → Zuschlag zum Halbmesser, innen: nach innen gekehrt } */
export function schlauch(H, k, o) {
  const { von = 0, bis = 1, ringe, seiten, stoff, z = 0, dicht = 1, form = null, innen = 0, stauch = 1, art = SCHLAUCH } = o, a0 = H.n, L = k.lang, e = 0.004; for (let r = 0; r <= ringe; r++) {
    const f = r / ringe, u = von + (bis - von) * (dicht === 1 ? f : 1 - (1 - f) ** dicht), q = k.q(u), [x, y] = k.dicke(u), [x1, y1] = k.dicke(Math.max(0, u - e)), [x2, y2] = k.dicke(Math.min(1, u + e)), du = (Math.min(1, u + e) - Math.max(0, u - e)) * L; for (let c = 0; c <= seiten; c++) {
      const w = -PI + (TAU * c) / seiten, C = Math.cos(w), S = Math.sin(w), z0 = form ? form(u, w) : 0, zu = form ? (form(Math.min(1, u + 0.02), w) - form(Math.max(0, u - 0.02), w)) / (0.04 * L) : 0, zw = form ? (form(u, w + 0.06) - form(u, w - 0.06)) / 0.12 : 0, rx = x * stauch + z0, ry = y * stauch + z0; let nx = C * Math.max(ry, 1e-5), ny = S * Math.max(rx, 1e-5); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const steil = du > 1e-6 ? klemm(((Math.hypot(x2 * C, y2 * S) - Math.hypot(x1 * C, y1 * S)) / du) + zu, -6, 6) : 0; if (form) { const m = zw / Math.max(rx, 0.02); nx += S * m; ny -= C * m; } let nz = -steil; const m = (innen ? -1 : 1) / (Math.hypot(nx, ny, nz) || 1); H.ecke(rx * C, ry * S, 0, nx * m, ny * m, nz * m, k.o, k.n, q, art, u * L, z0, 0, 0, stoff, u, w, z);
    }
  } H.gitter(a0, ringe + 1, seiten + 1, !!innen); return a0;
}

/** Starrer Kegel an einer Stelle einer Kette: Hörner, Schnabel, Krallen, Trichter. mitte(f) → Punkt der Achse, dick(f) → Halbmesser, beides in Kettenachsen */
export function kegel(H, k, t, o) {
  const { mitte, dick, ringe, seiten, stoff, z = 0, platt = 1 } = o, a0 = H.n, q = k.q(t), P = []; for (let r = 0; r <= ringe; r++) P.push(mitte(r / ringe)); let ex = null; for (let r = 0; r <= ringe; r++) {
    const f = r / ringe, p = P[r], a = P[Math.max(0, r - 1)], b = P[Math.min(ringe, r + 1)], T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...T) || 1; for (let i = 0; i < 3; i++) T[i] /= l; if (!ex) { ex = Math.abs(T[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0]; } const d = ex[0] * T[0] + ex[1] * T[1] + ex[2] * T[2]; ex = [ex[0] - d * T[0], ex[1] - d * T[1], ex[2] - d * T[2]]; const m = Math.hypot(...ex) || 1; ex = ex.map((x) => x / m); const ey = [T[1] * ex[2] - T[2] * ex[1], T[2] * ex[0] - T[0] * ex[2], T[0] * ex[1] - T[1] * ex[0]], R = dick(f), dr = (dick(Math.min(1, f + 0.02)) - dick(Math.max(0, f - 0.02))) / Math.max(1e-5, (Math.min(1, f + 0.02) - Math.max(0, f - 0.02)) * l * ringe * 0.5); for (let c = 0; c <= seiten; c++) { const w = (TAU * c) / seiten, C = Math.cos(w), S = Math.sin(w) * platt, n = [0, 1, 2].map((i) => ex[i] * C + ey[i] * Math.sin(w) / platt - T[i] * klemm(dr, -4, 4)), nl = Math.hypot(...n) || 1; H.ecke(p[0] + (ex[0] * C + ey[0] * S) * R, p[1] + (ex[1] * C + ey[1] * S) * R, p[2] + (ex[2] * C + ey[2] * S) * R, n[0] / nl, n[1] / nl, n[2] / nl, k.o, k.n, q, STARR, f, 0, 0, 0, stoff, f, w - PI, z); }
  } H.gitter(a0, ringe + 1, seiten + 1);
}

/** Haut zwischen zwei Ketten. rand(u) → bis zu welcher Länge sie reicht (0…1 auf beiden Ketten) */
export function flaeche(H, k1, k2, o) {
  const { von = 0.03, rand, spalten, reihen, stoff, z = 0, woelb = 0.12, s1 = null, s2 = null, wv = null } = o, a0 = H.n; for (let r = 0; r <= reihen; r++) for (let c = 0; c <= spalten; c++) { const u = c / spalten, v = r / reihen, e = rand(u), s = von + (e - von) * v; H.ecke(4 * u * (1 - u) * woelb, 0, 0, 1, 0, 0, k1.o, k1.n, k1.q(s1 ? s1(s, u) : s), HAUT, k2.o, k2.n, k2.q(s2 ? s2(s, u) : s), u, stoff, v, wv ? wv(u) : u, z); } H.gitter(a0, reihen + 1, spalten + 1); return a0;
}

/** Tiefe einer Schwinge an der Stelle u: am Körper breit, zur Spitze schmal, der Rand in Bögen wie Federn */
const tiefe = (g, u) => { const b = g.haut * g.lang * 0.42, f = (0.62 + 0.38 * Math.sin(PI * klemm(0.12 + u * 0.95, 0, 1))) * (1 - 0.62 * u ** 2.2) * Math.sqrt(Math.max(0, 1 - u ** 9)), n = 5 + Math.round(g.saum * 7), z = Math.abs(Math.sin(u * PI * n)); return b * f * (1 - g.saum * 0.34 * (1 - z ** 0.6)); };

/**
 * Alle Ecken und Dreiecke eines Wesens in Kettenachsen.
 * @param {object} G Gerüst  @param {number} dreiecke so viele sollen es etwa werden  @param {object[]} kleider Zutaten aus wesen_kleid.js ({ bau(H, f, slot) })
 */
export function bau(G, dreiecke = 28000, kleider = []) {
  // Erst zählen, dann bauen: Die Feinheit f wird so gewählt, dass die Summe passt
  const probe = (f) => { const H = new Heft(); teile(H, G, f, kleider); return H; }; let f = Math.sqrt(dreiecke / 21000), H = probe(f); for (let i = 0; i < 2; i++) { const n = H.m / 3; if (Math.abs(n / dreiecke - 1) < 0.06) break; f = klemm(f * Math.sqrt(dreiecke / Math.max(n, 1)), 0.12, 2.4); H = probe(f); }
  return { ecken: V.slice(0, H.n * FELD), index: I.slice(0, H.m), n: H.n, feld: FELD, feinheit: f };
}

function teile(H, G, f, kleider) {
  const p = G.plan, R = G.rumpf, Ko = G.kopf, gz = (x, m) => Math.max(m, Math.round(x * f)), A = p.augen;
  // Um die Augen wölbt sich die Haut zu Höhlen auf, sonst säßen sie wie aufgeklebt
  const uneben = (r, kr, n) => (u, w) => r * 0.045 * (0.4 + p.haut.warzig) * (Math.sin(w * 2 + u * 7 + n) * Math.sin(u * 13 + w + n * 2) + 0.6 * Math.sin(w * 3 - u * 17 + n * 3)) * glatt(0, 0.08, u) * glatt(1, 0.9, u);
  // Ein Schädel unter dünner Haut: [seitlich, hoch, Weite, Höhe] in Kopf-Halbmessern, spiegelbildlich – Höhlen, wo Augen wären, Brauen, Nase, Joch, Wangen, Schläfen, Kinn
  const D = [], sk = p.kopf.schaedel; if (sk > 0.05 && G.frei) for (const [x, y, g, h, m] of [[0.42, 0.1, 0.3, A.zahl ? -0.1 : -0.24], [0.36, 0.46, 0.26, 0.07], [0, -0.12, 0.13, -0.09, 1], [0, 0.16, 0.14, 0.06, 1], [0.78, -0.16, 0.24, 0.09], [0.8, -0.56, 0.32, -0.17], [1.2, 0.3, 0.34, -0.1], [0, -0.95, 0.24, 0.07, 1]]) for (const e of m ? [0] : [-1, 1]) { const P = aufHaut(Ko, G.km, e * x, y, Ko.hals * 0.7); D.push({ t: P.t, w: P.w, r: Math.max(0.03, P.r), g: g * G.kr, h: h * sk * G.kr }); }
  const hof = (k) => { const L = k === Ko ? G.augen : [], un = uneben(k === R ? G.r : G.kr, 0, 1.7); return (u, w) => { let s = un(u, w); for (const a of L) { const rr = Math.hypot(a.ort[0], a.ort[1]), aw = Math.atan2(a.ort[1], a.ort[0]), dw = Math.atan2(Math.sin(w - aw), Math.cos(w - aw)) * rr, d = (((u - a.t) * k.lang) ** 2 + dw * dw) / (a.r * 1.28) ** 2; if (d < 6) s += a.r * 0.36 * A.heraus * Math.exp(-d * 1.15); } for (const d of D) { const rr = d.r, dw = Math.atan2(Math.sin(w - d.w), Math.cos(w - d.w)) * rr, e = (((u - d.t) * k.lang) ** 2 + dw * dw) / (d.g * d.g); if (e < 6) s += d.h * Math.exp(-e) * glatt(1, 0.93, u); } return s; }; }, schlank = klemm(R.lang / (G.r * 3.4), 0.8, 2.6);
  // Rumpf
  { const seiten = gz(44, 8), ringe = gz(50 * schlank ** 0.7, 9), form = G.frei ? uneben(G.r, 0, 0.4) : hof(R); if (G.glocke) { schlauch(H, R, { ringe, seiten, stoff: STOFF.rumpf, form }); schlauch(H, R, { ringe: gz(20, 4), seiten, stoff: STOFF.innen, bis: 0.62, stauch: 0.9, innen: 1 }); } else schlauch(H, R, { ringe, seiten, stoff: STOFF.rumpf, form }); }
  if (G.frei) schlauch(H, Ko, { ringe: gz(38 * (1 + 0.5 * sk), 9), seiten: gz(32 * (1 + 0.5 * sk), 8), stoff: STOFF.rumpf, z: 1, form: hof(Ko) });
  // Glieder
  const soft = (g) => g.steif < 0.5; for (const k of G.glieder) {
    const g = k.g, naepfe = g.naepfe > 0.35 ? 2 : 0, wing = k.rolle === 'fluegel' || k.rolle === 'flosse', dick = klemm(g.dick / (0.05 * G.hoehe), 0.45, 1.25), seiten = gz(14 * (g.flach < 0.5 ? 0.85 : 1) * dick ** 0.5, 4), ringe = gz((soft(g) ? 50 : 28) * klemm(g.lang / (0.55 * G.hoehe), 0.35, 1.25), 5); const un = uneben(g.dick, 0, k.w * 3 + k.j); schlauch(H, k, { ringe, seiten, stoff: STOFF.glied, z: g.ton + naepfe + (soft(g) ? 0 : 4), dicht: soft(g) ? 1.22 : 1, form: f > 0.45 && !wing ? (u, w) => un(u, w) * 0.9 * (1 - u) : null, art: wing ? STARR : SCHLAUCH }); const o = k.dicke(0.93);
    if (wing) { const nu = gz(30, 7), nv = gz(7, 2), a0 = H.n, s = k.seite || 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = 0.02 + 0.975 * (i / nu), v = j / nv, c = tiefe(g, u); H.ecke(-0.07 * c * Math.sin(PI * v * 0.8) + 0.012 * c, s * (c * v - k.dicke(u)[1] * 0.4), 0, -1, 0, 0, k.o, k.n, k.q(u), SCHLAUCH, 0, 0, 0, 0, STOFF.haut, v, u, g.ton + 4); } H.gitter(a0, nu + 1, nv + 1, s > 0); }
    if (g.ende === 'finger' || g.ende === 'pfote') { const n = g.ende === 'finger' ? 4 : 3, d = Math.max(o[0], 0.01), kralle = g.ende === 'pfote'; for (let i = 0; i < n; i++) { const q = n === 4 && i === 3 ? 1.35 : (i / (n === 4 ? 2 : n - 1) - 0.5) * 0.95, l = d * (kralle ? 2.1 : 3.4) * (i === 3 ? 0.7 : 1) * g.zehen, b = Math.sin(q), c = Math.cos(q); kegel(H, k, 0.95, { mitte: (x) => [d * (kralle ? 0.25 : 0.1) * x - (kralle ? 0 : -0.5 * d * x * x), b * (d * 0.45 + l * x), c * (l * x) - d * 0.3], dick: (x) => d * (kralle ? 0.46 : 0.34) * (1 - (0.35 + 0.3 * Math.min(1, g.zehen - 1)) * x) * (1 + 0.16 * Math.sin(x * 9.4) * Math.min(1, Math.max(0, g.zehen - 1))) * Math.sqrt(Math.max(0, 1 - x ** 6)), ringe: gz(6 * Math.min(2, g.zehen ** 0.6), 3), seiten: gz(7, 4), stoff: STOFF.glied, z: g.ton }); } }
    if (g.ende === 'knopf') { const r = Math.max(0.02, g.dick * 0.52); kegel(H, k, 1, { mitte: (x) => [0, 0, r * (-1.1 + 2.2 * x)], dick: (x) => r * 1.12 * Math.sqrt(Math.max(0, 1 - (2 * x - 1) ** 2)), ringe: gz(9, 5), seiten: gz(10, 6), stoff: STOFF.knopf }); }
  }
  // Häute im Kranz: von Arm zu Arm, am Rand in Bögen
  p.glieder.forEach((g, gi) => { if (g.ordnung !== 'kranz' || g.haut < 0.05) return; const L = G.glieder.filter((k) => k.gi === gi), n = L.length; for (let j = 0; j < n; j++) flaeche(H, L[j], L[(j + 1) % n], { rand: (u) => g.haut * (1 - 0.5 * g.saum * Math.sin(PI * u) ** 0.8), spalten: gz((11 * 8) / n, 3), reihen: gz(13, 3), stoff: STOFF.haut, z: g.ton }); });
  // Ohren, Fühler, Hörner, Kamm
  for (const k of G.ohren) schlauch(H, k, { ringe: gz(16, 5), seiten: gz(16, 6), stoff: STOFF.ohr, z: 0.5 });
  for (const k of G.fuehler) { schlauch(H, k, { ringe: gz(16, 6), seiten: gz(6, 4), stoff: STOFF.glied, z: 0.9, dicht: 1.3 }); if (p.fuehler.knopf > 0.15) { const r = 0.045 * G.kr * (1 + p.fuehler.knopf * 2.4); kegel(H, k, 0.97, { mitte: (x) => [0, 0, r * (-1 + 2 * x)], dick: (x) => r * Math.sqrt(Math.max(0, 1 - (2 * x - 1) ** 2)), ringe: gz(8, 4), seiten: gz(9, 5), stoff: STOFF.knopf }); } }
  for (const h of G.hoerner) { const n = h.P.n, oben = inKette(Ko, h.P.t, [0, 1, 0]), vorn = inKette(Ko, h.P.t, [h.seite * 0.25, 0, -1]), a = n.map((x, i) => x * 0.55 + oben[i] * 0.75), l = Math.hypot(...a), b = p.hoerner.bogen; for (let i = 0; i < 3; i++) a[i] /= l; kegel(H, Ko, h.P.t, { mitte: (x) => a.map((y, i) => h.P.o[i] - n[i] * h.dick * 0.6 + y * h.lang * x * (1 - 0.18 * Math.abs(b) * x) + vorn[i] * h.lang * 0.55 * b * x * x), dick: (x) => h.dick * (1 - x) ** 0.8 * (1 + 0.1 * p.hoerner.rillen * Math.sin(x * 46)), ringe: gz(p.hoerner.rillen > 0.3 ? 26 : 14, 5), seiten: gz(10, 5), stoff: STOFF.horn }); }
  if (p.kamm.hoch > 0.03) { const K = p.kamm, nu = gz(44, 8), nv = gz(5, 2), a0 = H.n, zn = 4 + Math.round(9 * K.zacken); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const x = i / nu, u = mix(K.von, K.bis, x), v = j / nv, r = R.dicke(klemm(u, 0.02, 0.98))[0], h = K.hoch * G.r * Math.sin(PI * x) ** 0.7 * (1 - K.zacken * 0.62 * (1 - Math.abs(Math.sin(PI * zn * x)))); H.ecke(-(r * 0.94 + h * v), 0, h * v * 0.0, 0, 1, 0, R.o, R.n, R.q(u), STARR, 0, 0, 0, 0, STOFF.haut, v, x, 0.8); } H.gitter(a0, nu + 1, nv + 1); }
  // Mund: der Trichter sitzt wie bei Kraken seitlich unter dem Kopf, nicht als Nase
  { const M = p.mund, r = G.kr * 0.13 * M.gross; if (M.art === 'trichter') { const P = aufHaut(Ko, G.km, 1.75, A.hoch - 0.5, G.frei ? Ko.hals * 0.7 : 0), n = P.n, un = inKette(Ko, P.t, [0.2, -0.75, -0.35]), a = n.map((x, i) => x + un[i]), l = Math.hypot(...a); kegel(H, Ko, P.t, { mitte: (x) => a.map((y, i) => P.o[i] + (y / l) * r * (x < 0.66 ? -0.9 + 2.6 * x : 0.816 - 1.6 * (x - 0.66))), dick: (x) => (x < 0.66 ? r * (1.5 - 1.15 * x + 0.5 * x ** 3) : r * (0.885 - 1.0 * (x - 0.66))), ringe: gz(14, 7), seiten: gz(16, 7), stoff: STOFF.innen, z: 1 }); }
    else if (M.art === 'schnabel') { const v = G.kv, d = [0, -0.22, 1], P = aufHaut(Ko, G.km, 0, A.hoch - 0.3, G.frei ? Ko.hals * 0.7 : 0), a = inKette(Ko, P.t, d), un = inKette(Ko, P.t, [0, -1, 0]), l = Math.hypot(...a); for (const u of [0, 1]) kegel(H, Ko, P.t, { mitte: (x) => a.map((y, i) => P.o[i] - P.n[i] * r * 1.2 + (y / l) * r * (u ? 3.6 : 5.4) * x + un[i] * r * (u ? 0.55 + 0.1 * x : 1.5 * x * x)), dick: (x) => r * (u ? 0.8 : 1.25) * (1 - x) ** 0.7, ringe: gz(9, 5), seiten: gz(9, 5), stoff: STOFF.horn, z: 1, platt: 0.8 }); void v; }
    else if (M.art === 'maul') { const L = []; for (let i = 0; i <= 8; i++) { const w = (i / 8 - 0.5) * 0.95 * Math.min(1.5, M.gross), P = aufHaut(Ko, G.km, w, A.hoch - 0.6 + (0.03 + 0.42 * M.laune) * (i / 4 - 1) ** 2, G.frei ? Ko.hals * 0.7 : 0); L.push(P); } const m = L[4], q0 = Ko.q(m.t), dick = r * 0.24; const orte = L.map((P) => [P.o[0] * 1.004, P.o[1] * 1.004, (P.t - m.t) * Ko.lang]); kegel(H, Ko, m.t, { mitte: (x) => { const y = x * 8, i = Math.min(7, Math.floor(y)), g = y - i; return [0, 1, 2].map((e) => mix(orte[i][e], orte[i + 1][e], g)); }, dick: (x) => dick * Math.sqrt(Math.max(0, 1 - (2 * x - 1) ** 4)), ringe: gz(16, 8), seiten: gz(6, 4), stoff: STOFF.innen, z: 0 }); void q0; } }
  // Augen: Kugeln in eigenen Achsen; die Lider macht der Shader, indem er die Haut darüber anhebt
  G.augen.forEach((a, i) => { const nr = gz(22 * (a.r / (A.gross * G.kr)) ** 0.5, 6), nc = gz(28 * (a.r / (A.gross * G.kr)) ** 0.5, 8), a0 = H.n, q = Ko.q(a.t); for (let r = 0; r <= nr; r++) for (let c = 0; c <= nc; c++) { const h = -PI / 2 + (PI * r) / nr, w = (TAU * c) / nc, x = Math.cos(h) * Math.sin(w), y = Math.sin(h), z = Math.cos(h) * Math.cos(w), d = [0, 1, 2].map((e) => a.x[e] * x + a.y[e] * y + a.z[e] * z); H.ecke(a.ort[0] + d[0] * a.r, a.ort[1] + d[1] * a.r, a.ort[2] + d[2] * a.r, d[0], d[1], d[2], Ko.o, Ko.n, q, AUGE_, x, y, z, i, STOFF.auge, a.r, i, a.seite); } H.gitter(a0, nr + 1, nc + 1, det(a) < 0); });
  kleider.forEach((k, i) => k.bau?.(H, gz, STOFF.kleid + i));
}
const det = (a) => a.x[0] * (a.y[1] * a.z[2] - a.y[2] * a.z[1]) - a.x[1] * (a.y[0] * a.z[2] - a.y[2] * a.z[0]) + a.x[2] * (a.y[0] * a.z[1] - a.y[1] * a.z[0]);

// ──────────────────────────────────────────────── Dieselbe Rechnung ohne Grafikkarte ──

/** Ecken in Ruhe- oder beliebiger Haltung ausrechnen (Knoten aus Bewegung.aus). @returns {{position: Float32Array, normal: Float32Array}} */
export function auswerten(N, B) {
  const { ecken: E, n } = N, A = B.aus, Z = KNOTEN_MAX * 4, P = new Float32Array(n * 3), M = new Float32Array(n * 3), X = new Float64Array(KNOTEN_MAX * 3), S = new Float64Array(KNOTEN_MAX * 3), D = new Float64Array(KNOTEN_MAX); for (let i = 0; i < KNOTEN_MAX; i++) { for (let e = 0; e < 3; e++) { X[i * 3 + e] = A[i * 4 + e]; S[i * 3 + e] = A[Z + i * 4 + e]; } D[i] = A[i * 4 + 3]; }
  const r = new Float64Array(14), t = new Float64Array(14); let lo = -1, lq = -1; for (let i = 0; i < n; i++) {
    const b = i * FELD, o = E[b + 6], q = E[b + 8], art = E[b + 9]; if (o !== lo || q !== lq) { rahmen(X, S, D, null, o, E[b + 7], q, r); lo = o; lq = q; } let x, y, z, a, c, d; if (art === HAUT) {
      rahmen(X, S, D, null, E[b + 10], E[b + 11], E[b + 12], t); const u = E[b + 13], dx = t[0] - r[0], dy = t[1] - r[1], dz = t[2] - r[2], l = Math.hypot(dx, dy, dz) * E[b]; let mx = mix(r[6], t[6], u), my = mix(r[7], t[7], u), mz = mix(r[8], t[8], u); const m = Math.hypot(mx, my, mz) || 1; mx /= m; my /= m; mz /= m; x = r[0] + dx * u - mx * l; y = r[1] + dy * u - my * l; z = r[2] + dz * u - mz * l; const tx = mix(r[3], t[3], u), ty = mix(r[4], t[4], u), tz = mix(r[5], t[5], u), k = -(1 - 2 * u) * 4 * (E[b] / Math.max(1e-4, 4 * u * (1 - u) || 1e-4)) * (u > 0.001 && u < 0.999 ? 1 : 0) * Math.hypot(dx, dy, dz), sx = dx + mx * k, sy = dy + my * k, sz = dz + mz * k; a = sy * tz - sz * ty; c = sz * tx - sx * tz; d = sx * ty - sy * tx;
    } else { const w = art === SCHLAUCH ? r[12] : 1, au = art === AUGE_ ? r[12] - 1 : 0, s = E[b + 2], n0 = E[b + 3], n1 = E[b + 4], n2 = E[b + 5], p = E[b] * w + (E[b] - n0 * E[b + 15]) * au, q2 = E[b + 1] * w + (E[b + 1] - n1 * E[b + 15]) * au; x = r[0] + r[6] * p + r[9] * q2 + r[3] * s; y = r[1] + r[7] * p + r[10] * q2 + r[4] * s; z = r[2] + r[8] * p + r[11] * q2 + r[5] * s; a = r[6] * n0 + r[9] * n1 + r[3] * n2; c = r[7] * n0 + r[10] * n1 + r[4] * n2; d = r[8] * n0 + r[11] * n1 + r[5] * n2; }
    const l = 1 / (Math.hypot(a, c, d) || 1); P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; M[i * 3] = a * l; M[i * 3 + 1] = c * l; M[i * 3 + 2] = d * l;
  } return { position: P, normal: M };
}

const wild = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Farbe einer Ecke wie im Shader, nur ohne Feinheiten, die auf eine Ecke nicht passen (linear 0…1) */
export function farbe(p, slot, s, w, z, x, y, zz, kleider, out, delle = 0) {
  const H = p.haut, g = H.grund, v = H.zweit, b = H.bauch, l = H.licht; let k = 0, c = 0, m = 1, L = 0; const ton = z % 2;
  if (slot >= STOFF.kleid) { const q = kleider[slot - STOFF.kleid]; const f = q?.plan || { farbe: [0.4, 0.2, 0.2], zweit: [0.8, 0.7, 0.3], muster: 'keines' }; k = f.muster === 'verlauf' ? s : f.muster === 'keines' ? 0 : wild(Math.floor(s * 9), Math.floor(w * 5), 1) > 0.6 ? 1 : 0; for (let i = 0; i < 3; i++) out[i] = mix(f.farbe[i], f.zweit[i], k); return out; }
  if (slot === STOFF.auge) { const d = zz; const iris = d > Math.cos(p.augen.iris) ? 1 : 0, pu = d > Math.cos(0.3) ? 1 : 0; for (let i = 0; i < 3; i++) out[i] = pu ? p.augen.grund[i] : iris ? p.augen.farbe[i] * 0.8 : p.augen.grund[i] * 1.6; return out; }
  if (slot === STOFF.horn) { for (let i = 0; i < 3; i++) out[i] = mix(0.55, v[i], 0.45) * (0.45 + 0.6 * s); return out; } if (slot === STOFF.knopf) { for (let i = 0; i < 3; i++) out[i] = Math.min(1, l[i] * 1.05); return out; } if (slot === STOFF.innen) { for (let i = 0; i < 3; i++) out[i] = b[i] * 0.35; return out; }
  if (slot === STOFF.rumpf) { k = H.verlauf * klemm(0.9 * s ** 1.4 + 0.32 * (0.5 - 0.5 * Math.cos(w)), 0, 1); c = 0.55 * glatt(0.2, 0.95, Math.cos(w)) * (1 - s); } else if (slot === STOFF.glied) { k = mix(ton, 1, 0.55 * s) * (0.35 + 0.65 * H.verlauf); c = glatt(0.15, 0.75, Math.cos(w)) * (z > 3.5 ? 0.3 : 1); } else { k = (ton * 0.8 + 0.2 * s) * (0.4 + 0.6 * H.verlauf); L = 0.35 * s ** 6; }
  if (H.streifen > 0.05) m *= 1 - 0.62 * H.streifen * glatt(0.1, 0.5, Math.sin((s * 15) / H.mass + 1.2 * Math.sin(w * 2))); if (H.zellen > 0.05) m *= 1 - 0.4 * H.zellen * (wild(Math.floor((x * 9) / H.mass), Math.floor((y * 9) / H.mass), Math.floor((zz * 9) / H.mass)) > 0.62 ? 1 : 0); if (H.punkte > 0.05 && wild(Math.floor((x * 12) / H.mass), Math.floor((y * 12) / H.mass), Math.floor((zz * 12) / H.mass) + 7) > 0.93) L += 0.8 * H.punkte; if (H.schuppen > 0.05) m *= 1 - 0.3 * H.schuppen * (0.5 + 0.5 * Math.sin((s * 60) / H.mass));
  let dreck = 0; if (H.alt > 0.05) { const n = 0.5 + 0.5 * Math.sin(x * 9 + 1.7 * Math.sin(y * 7)) * Math.sin(zz * 8 + 1.3 * Math.sin(x * 5)); m *= (1 - 0.42 * H.alt * glatt(0.5, 0.75, n)) * (1 - 0.72 * H.alt * delle); if (slot === STOFF.rumpf && z < 0.5 && Math.abs(w) > 0.3) m *= 1 - 0.3 * H.rippen * glatt(0.42, 0.55, s) * glatt(0.96, 0.85, s) * (Math.sin((y + 0.055 * Math.cos(w)) * 95) > 0 ? 1 : 0); if (slot === STOFF.glied) dreck = 0.7 * H.alt * glatt(0.5, 0.98, s); }      // Flecken, Rippen und Schmutz der Verfolger, nur grob
  for (let i = 0; i < 3; i++) out[i] = klemm(mix(mix(mix(g[i], v[i], k), b[i], c) * m, [0.09, 0.063, 0.045][i], dreck) + l[i] * L * (0.3 + 0.7 * H.leucht), 0, 1); return out;
}

/** Netz und Haltung zusammen, ohne Grafikkarte. Lädt die Kleider erst, wenn es welche gibt (die Schneiderei kennt dieses Modul). */
let schneider = null; export const mitSchneider = (f) => { schneider = f; };
/** Wie netz(), aber mit allem, was der Bildner braucht (Farben 0…1, Ecken, Blickrichtungen) */
export function netzTeile(plan, kleider = [], { pose = 'steht', fein = 2500 } = {}) {
  const p = pruefe(plan), G = geruest(p), K = schneider && kleider.length ? schneider(G, kleider.map(pruefeKleid)) : [], B = new Bewegung(G, K.flatMap((k) => k.ketten || []), 3), s = { mode: pose === 'steht' ? 'idle' : 'jet', speed: 0, agl: pose === 'steht' ? 0 : 5, night: 0, wasser: pose === 'schwimmt' ? 3 * G.hoehe : 0, thrust: 0.45 }; B.update(0, 0, 0, 0, 0, s); for (let i = 0; i < 14; i++) B.update(0.07, 0, 0, pose === 'steht' ? 0 : 0.07 * 5 * i, 0, s);
  const N = bau(G, fein, K), { position, normal } = auswerten(N, B), farben = new Float32Array(N.n * 3), f = [0, 0, 0], E = N.ecken; let top = 0, r = 0; for (let i = 0; i < N.n; i++) { const b = i * FELD, slot = E[b + 14]; if (slot === STOFF.auge) farbe(p, slot, 0, 0, 0, E[b + 10], E[b + 11], E[b + 12], K, f); else farbe(p, slot, E[b + 15], E[b + 16], E[b + 17], position[i * 3], position[i * 3 + 1], position[i * 3 + 2], K, f, E[b + 9] === SCHLAUCH && slot === STOFF.rumpf ? klemm(-E[b + 11] / (0.16 * G.kr), 0, 1) : 0); for (let e = 0; e < 3; e++) farben[i * 3 + e] = klemm(f[e], 0, 1); top = Math.max(top, position[i * 3 + 1]); r = Math.max(r, Math.hypot(position[i * 3], position[i * 3 + 2])); }
  return { position, normal, farben, index: N.n < 65536 ? new Uint16Array(N.index) : N.index, height: top, radius: r, ecken: E, feld: FELD, augen: B.auge, G, plan: p };
}
/**
 * Ein fertiges Dreiecksnetz in Ruhehaltung, für Vorschaubilder und das Urteil von GENESIS.
 * @param {object} plan  @param {object[]} kleider  @param {object} o { pose: 'steht' | 'fliegt' | 'schwimmt', fein: Zahl der Dreiecke (2500), licht: Verschattung einrechnen (false) }
 * @returns {{ position: Float32Array, normal: Float32Array, color: Uint8Array, index: Uint16Array|Uint32Array, height, radius }} Farben linear, 0…255
 */
export function netz(plan, kleider = [], o = {}) { const t = netzTeile(plan, kleider, o), color = new Uint8Array(t.farben.length); for (let i = 0; i < color.length; i++) color[i] = Math.round(255 * t.farben[i]); return { position: t.position, normal: t.normal, color, index: t.index, height: t.height, radius: t.radius }; }
