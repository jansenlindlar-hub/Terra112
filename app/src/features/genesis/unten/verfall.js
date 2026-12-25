// Was aus einem Haus wird, wenn lange niemand kommt: Tapeten reißen in Bahnen ab und hängen in Fetzen, Putz fällt vom
// Mauerwerk, Wände brechen durch, Decken kommen herunter – und alles, was fällt, liegt danach auch wirklich darunter.
//
// Alles hier ist echte Form, kein gemalter Fleck: Risskanten aus vielen kleinen Zacken, helles Papier an der Bruchstelle,
// eingerollte Streifen, einzelne Ziegel. Es entsteht im Rechenfaden, einmal je Haus, und kostet danach fast nichts.

import { wurf } from './wuerfel.js';
import { STOFF } from './koerbe.js';
import { WEITE } from './lagen.js';

const S = STOFF, PI = Math.PI, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
const CREME = [0.56, 0.5, 0.385], PUTZ = [0.5, 0.47, 0.42], BRUCH = [0.6, 0.575, 0.52], ZIEGEL = [0.52, 0.47, 0.44];

/** Eine Folge fester Zufallszahlen */
const reihe = (a, b) => { let n = 0; return () => wurf(Math.round(a * 131), Math.round(b * 197), 700 + n++); };

/**
 * Der Umriss eines Risses in der Ebene der Wand: unten (oder oben) breit, läuft er spitz aus – so reißt Papier, wenn man daran zieht.
 * @returns {[number[], number[], number][]} Zeilen von der breiten Seite zur Spitze: [linkes x, rechtes x, y]
 */
function umriss(R, u, w, yA, yB, grob = 1) {
  const l = Math.abs(yB - yA), n = Math.round(klemm(l / 0.05, 7, 34)), L = [], schief = (R() - 0.5) * w * 0.9, form = 0.45 + 0.55 * R(); let a = 0, b = 0;
  for (let i = 0; i <= n; i++) { const t = i / n, h = w * 0.5 * (1 - t) ** form + 0.006; if (R() < 0.22) a += (R() - 0.5) * 0.09 * grob; if (R() < 0.22) b += (R() - 0.5) * 0.09 * grob; a *= 0.86; b *= 0.86; const m = u + schief * t * t; L.push([m - h + a + (R() - 0.5) * 0.028 * grob, m + h + b + (R() - 0.5) * 0.028 * grob, yA + (yB - yA) * t + (i && i < n ? (R() - 0.5) * 0.02 : 0)]); if (L[i][1] < L[i][0] + 0.004) L[i][1] = L[i][0] + 0.004; }
  return L;
}
/** Füllt einen Umriss. ao: Verdeckung am Rand und in der Mitte */
function fuell(K, L, z, m, f, { rand = 0.7, mitte = 0.95, w = 0.3, aus = 0, R = null, nass = 0 } = {}) {
  const k = 1 / (WEITE[m] || 1), e = K.zahl, q = (w * 5.7) % 1; for (const [i, [a, b, y]] of L.entries()) { const da = aus ? aus * (0.25 + 1.5 * R() ** 2) : 0, db = aus ? aus * (0.25 + 1.5 * R() ** 2) : 0, yy = aus && i === L.length - 1 ? y + Math.sign(y - L[0][2]) * aus * 1.6 : y, x = [a - da, (a + b) / 2, b + db]; for (let j = 0; j < 3; j++) K.ecke(x[j], yy, z, 0, 0, 1, m, j === 1 ? mitte : rand, nass, w, ...f, x[j] * k + q, -yy * k + q); }
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < 2; j++) { const a = e + i * 3 + j; K.dreieck(a, a + 1, a + 3); K.dreieck(a + 1, a + 4, a + 3); }
}
/**
 * Ein loser Streifen, der noch an einer Stelle hängt. Vorn das Muster, hinten blankes Papier.
 * @param {number} l Länge, @param {number} b0 Breite oben, @param {number} b1 Breite unten, @param {number} roll wie stark er sich einrollt, @param {boolean} um umgeklappt: man sieht die Rückseite
 */
function fetzen(K, R, u, y, l, b0, b1, roll, um, wand, wf, w) {
  const F = um ? 6 : 0, n = Math.round(klemm(l / 0.08, 6, 14)) + F, M = 3, k = 1 / WEITE[S[wand] ?? S.tapete], P = [], r = 0.012 + 0.022 * R(); let x = 0.004, h = 0, a = um ? PI : 0.16 + 0.2 * R(); const s = l / (n - F), dreh = (R() - 0.5) * 0.35;
  for (let i = 0; i <= n; i++) { const t = Math.max(0, (i - F) / (n - F)); P.push([x, h, a, t]); const falz = i < F, q = falz ? (r * PI) / F : s; if (falz) a -= (PI + 0.1) / F; else a += um ? (0.05 - a) * 0.3 + roll * t ** 5 * 1.7 : (0.05 - a) * 0.25 + roll * t ** 4 * 1.5; x = Math.max(x + Math.sin(a) * q, 0.005); h -= Math.cos(a) * q; }
  for (const seite of [1, -1]) { const e = K.zahl, m = (seite > 0) !== um ? S.tapete : S.pappe, f = m === S.tapete ? wf : CREME; for (let i = 0; i <= n; i++) { const [z, dy, c, t] = P[i], b = (b0 + (b1 - b0) * t ** 0.6) * 0.5, nz = Math.cos(c), ny = Math.sin(c); for (let j = 0; j <= M; j++) { const q = (j / M) * 2 - 1, jag = j === 0 || j === M ? (R() - 0.5) * 0.022 : 0, ende = i === n ? (R() - 0.7) * 0.1 : 0, bieg = 0.12 * q * q * b * (0.4 + t); K.ecke(u + dreh * t * l * 0.4 + q * b + jag, y + dy - ende + seite * ny * 0.0006, z + bieg + seite * nz * 0.0007, 0.25 * q * seite, ny * seite, nz * seite, m, 0.55 + 0.4 * Math.min(1, z * 9), -0.03 - 0.5 * t * t, w, ...f, (u + q * b) * k + w, -(y - (um ? 0 : t * l)) * k); } } for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) { const q = e + i * (M + 1) + j; K.dreieck(q, q + 1, q + M + 1); K.dreieck(q + 1, q + M + 2, q + M + 1); } }
}
/** Ein Stück Tapete auf dem Boden: flach, gewellt oder als Rolle. K steht schon richtig, (x, z) am Boden */
export function rest(K, R, x, z, wf, gross = 1) {
  const d = R() * 6.28, c = Math.cos(d), s = Math.sin(d), art = R(), w = R(), k = 1 / WEITE[S.tapete], N = 7, b = (0.05 + 0.16 * R()) * gross, l = (0.12 + 0.42 * R()) * gross, um = R() < 0.55; const P = []; if (art < 0.42) { const r = 0.018 + 0.03 * R(), win = 3.5 + 4 * R(); for (let i = 0; i <= 11; i++) { const t = i / 11, a = -PI / 2 + t * win, q = r * (1.25 - 0.35 * t); P.push([Math.cos(a) * q, r * 1.25 + Math.sin(a) * q + 0.002, Math.cos(a), Math.sin(a)]); } } else for (let i = 0; i <= N; i++) { const t = i / N, q = Math.sin(t * PI * (1 + 2 * w) + w * 9), y = 0.004 + (0.012 + 0.05 * w * w) * (q * q) * (t > 0.7 ? 1.7 : 1), n = -Math.cos(t * PI * (1 + 2 * w) + w * 9) * 0.3 * w; P.push([(t - 0.5) * l, y, n, 1]); }
  for (const seite of [1, -1]) { const m = (seite > 0) !== um ? S.tapete : S.pappe, f = m === S.tapete ? wf.map((v) => v * 0.8) : CREME.map((v) => v * 0.92), e = K.zahl; P.forEach(([a, y, nx, ny], i) => { const l2 = Math.hypot(nx, ny) || 1; for (const j of [-1, 0, 1]) { const q = j * b * (1 + 0.16 * (R() - 0.5)), n = [nx / l2 * seite, ny / l2 * seite]; K.ecke(x + a * c + q * s, y + n[1] * 0.0007, z - a * s + q * c, n[0] * c, n[1], -n[0] * s, m, 0.72, 0, w, ...f, q * k + w, (i / P.length) * l * k); } }); for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 2; j++) { const q = e + i * 3 + j; K.dreieck(q, q + 1, q + 3); K.dreieck(q + 1, q + 4, q + 3); } }
}
/** Ein kantiges Bruchstück: ein Quader, dessen Ecken verrutscht sind */
function bruchstueck(K, R, x, y, z, a, b, c, m, f) { const d = R() * 6.28, C = Math.cos(d), Z = Math.sin(d), P = [], k = 1 / (WEITE[m] || 1), w = 4 + R(), ne = (R() - 0.5) * 0.7; for (let i = 0; i < 8; i++) { const j = () => 0.55 + 0.6 * R(), u = (i & 1 ? 1 : -1) * a * j(), v = (i & 2 ? 1 : -1) * b * j(), q = (i & 4 ? 1 : -1) * c * j(); P.push([x + u * C + q * Z, y + v + u * ne, z - u * Z + q * C]); } for (const F of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) { const [A, B, D] = [P[F[0]], P[F[1]], P[F[3]]], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, s = n[0] * (A[0] - x) + n[1] * (A[1] - y) + n[2] * (A[2] - z) < 0 ? -1 : 1; n = n.map((q) => (q / l) * s); const e = K.zahl; F.forEach((q, i) => K.ecke(...P[q], ...n, m, n[1] > 0.3 ? 0.95 : 0.6, 0, w, ...f, w + (i === 1 || i === 2 ? a : 0) * 2 * k, w * 3 + (i > 1 ? c : 0) * 2 * k)); K.dreieck(e, e + 1, e + 2); K.dreieck(e, e + 2, e + 3); } }
/** Putzbrocken und Krümel */
export function broeckel(K, R, x, z, streu, n, m = S.putz, f = PUTZ) { for (let i = 0; i < n; i++) { const a = R() * 6.28, q = streu * R() ** 0.7, g = 0.006 + 0.045 * R() ** 3; const h = g * (0.28 + 0.3 * R()); bruchstueck(K, R, x + Math.cos(a) * q, h * 0.8, z + Math.abs(Math.sin(a)) * q * 0.8, g, h, g * (0.5 + 0.5 * R()), m, R() < 0.35 ? [0.47, 0.45, 0.4] : f.map((v) => v * 0.84)); } }

/**
 * Risse, Fetzen und nacktes Mauerwerk an den Wänden eines Zimmers. K wird je Wand gestellt; frei(u, b) sagt, ob dort Platz ist.
 * @param {object} o { l: halbe Wandlänge, sh: Sockelhöhe, H: Raumhöhe, wand, wf, v: Verfall, s: Zufall, frei }
 */
export function wandverfall(K, o) {
  const { l, sh, H, wand, wf, v, s, frei } = o, R = reihe(s, l), tap = wand === 'tapete', oben = H - 0.2, unten = Math.max(sh + 0.05, 0.16); if (!tap && wand !== 'putz') return; const n = Math.round((l * 2 * (tap ? 0.42 : 0.26)) * (0.12 + 1.15 * v) + R() - 0.4), da = [];
  for (let i = 0; i < n; i++) {
    const w = tap ? 0.16 + 0.62 * R() ** 1.4 : 0.3 + 0.9 * R(), u = (R() - 0.5) * (2 * l - w - 0.5), hoch = R() < 0.5, lang = klemm((0.35 + 0.75 * R()) * (oben - unten), 0.4, oben - unten); if (oben - unten < 0.5 || !frei(u, w / 2 + 0.12) || da.some(([a, b]) => Math.abs(a - u) < (b + w) / 2 + 0.05)) { for (let q = 0; q < 6; q++) R(); continue; } da.push([u, w]);
    const yA = hoch ? unten : oben, yB = hoch ? unten + lang : oben - lang, L = umriss(R, u, w, yA, yB), zw = R();
    if (tap) { fuell(K, L, 0.0022, S.pappe, CREME, { rand: 0.92, mitte: 0.95, aus: 0.011, R, w: zw }); fuell(K, L, 0.0034, S.putz, PUTZ, { rand: 0.62, mitte: 0.95, w: zw }); }
    // Darunter das Mauerwerk, wo auch der Putz nicht mehr hält
    if (w > 0.42 && R() < 0.35 + 0.4 * v) { const t0 = Math.min(0.6, 0.2 * R()), L2 = umriss(R, u, w * (tap ? 0.62 : 0.9), yA + (yB - yA) * t0, yA + (yB - yA) * (0.5 + 0.35 * R()), 1.7); fuell(K, L2, 0.0042, S.putz, BRUCH, { rand: 0.95, mitte: 0.9, aus: 0.013, R, w: zw + 0.3 }); fuell(K, L2, 0.0052, S.ziegel, ZIEGEL, { rand: 0.34, mitte: 0.85, w: zw + 0.1 }); broeckel(K, R, u, 0.05, 0.5, 9 + Math.floor(14 * R())); }
    if (!tap) continue;
    // Der Streifen selbst: hängt noch an der Spitze, ist umgeklappt – oder liegt schon unten
    const q = R(), sp = L[L.length - 1], mx = (sp[0] + sp[1]) / 2; if (q < 0.42 && hoch) fetzen(K, R, mx, yB + 0.01, lang * (0.55 + 0.4 * R()), 0.03, w * (0.55 + 0.35 * R()), 0.5 + 0.9 * R(), false, wand, wf, zw); else if (q < 0.62 && !hoch) { const b = L[Math.floor(L.length * 0.55)]; fetzen(K, R, (b[0] + b[1]) / 2, b[2], lang * (0.25 + 0.3 * R()), b[1] - b[0] + 0.03, (b[1] - b[0]) * 1.1 + 0.04, 0.5 + 0.8 * R(), true, wand, wf, zw); }
    const m = 1 + Math.floor((q > 0.55 ? 4 : 2) * R() + lang); for (let j = 0; j < m; j++) rest(K, R, u + (R() - 0.5) * (w + 0.5), 0.09 + 0.5 * R() ** 1.6, wf, 0.8 + 0.5 * R()); broeckel(K, R, u, 0.04, 0.4, 4 + Math.floor(7 * R()));
  }
}

// ───────────────────────────────────────────────────────────────────────────────────── Durchgebrochene Wände ──
//
// Eine Wand bricht nicht an einer Linie. Der Verband gibt nach: Ganze Steine fallen heraus, andere hängen noch, manche sind
// durchgerissen. Der Putz davor löst sich weiter außen, in Schollen mit scharfer Kante, und das Papier reißt noch einmal anders.
// Darum hat hier jede Schicht ihre eigene Kante: Mauerwerk, Mörtel, Putz (zwei Zentimeter dick), Tapete.

const glatt1 = (t, sd) => { const i = Math.floor(t), f = t - i, q = f * f * (3 - 2 * f); return wurf(i, sd, 901) * (1 - q) + wurf(i + 1, sd, 901) * q; };
const STEIN_L = 0.24, STEIN_H = 0.071, FUGE = 0.0105, LAGE_H = STEIN_H + FUGE, TIEF = 0.021;

/**
 * Die Gestalt eines Lochs, für beide Seiten der Wand dieselbe. Winkel a läuft von 0 (rechts am Boden) über oben nach π.
 * W, Hh: das Rechteck, das der Wand fehlt und hier gefüllt wird
 */
export function bruchform(b, h, s, H) {
  const sd = Math.round(s * 9973), W = b + 1.06, Hh = Math.min(h + 0.64, H - 0.3), grund = (a) => { const x = Math.abs(Math.cos(a)) / (b / 2), y = Math.max(0, Math.sin(a)) / h; return (x ** 3.2 + y ** 3.2) ** (-1 / 3.2); };
  const loch = (a) => { const fuss = klemm(1 - Math.sin(a) * grund(a) / 0.42, 0, 1); return klemm(0.03 + 0.34 * (glatt1(a * 1.7 + 3, sd) - 0.45) + 0.2 * (glatt1(a * 4.7, sd + 1) - 0.5), -0.1, 0.24) - 0.2 * fuss * glatt1(a < 1.57 ? 0.4 : 7.4, sd + 2); };
  const rahmen = (a) => { const x = Math.abs(Math.cos(a)), y = Math.max(1e-6, Math.sin(a)); return Math.min(W / 2 / Math.max(x, 1e-6), Hh / y); };
  const putz = (a, q) => Math.min(grund(a) + Math.min(0.47, loch(a) + 0.035 + 0.5 * glatt1(a * 2.3 + q * 5, sd + 10 + q) ** 1.9 + 0.1 * glatt1(a * 7, sd + 12 + q)), rahmen(a) - 0.03 - 0.02 * glatt1(a * 13, sd + 14 + q));
  return { b, h, s, sd, W, Hh, grund, loch, rahmen, putz };
}
/** Eine gebrochene Linie um das Loch: Schollen verschiedener Länge, jede Ecke ein wenig verrutscht. @returns [[a, r]…] */
function kante(F, R, r, klein, gross, rau) { const L = []; let a = 0; while (a < PI) { L.push([a, Math.min(r(a) + (R() - 0.5) * rau, F.rahmen(a) - 0.012)]); a += (klein + (gross - klein) * R() ** 2.2) / Math.max(0.4, r(a)); } L.push([PI, r(PI)]); return L; }
const bei = (L, a) => { let i = 1; while (i < L.length - 1 && L[i][0] < a) i++; const [p, q] = [L[i - 1], L[i]], t = klemm((a - p[0]) / Math.max(1e-6, q[0] - p[0]), 0, 1); return p[1] + (q[1] - p[1]) * t; };
/** Schneidet ein Vieleck unterhalb von y0 ab */
const ueber = (P, y0) => { const O = []; for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], a = A[1] >= y0, b = B[1] >= y0; if (a) O.push(A); if (a !== b) { const t = (y0 - A[1]) / (B[1] - A[1]); O.push([A[0] + (B[0] - A[0]) * t, y0]); } } return O; };
/** Füllt zwischen zwei Linien, innen A(a), außen B(a). u: Mitte des Lochs auf der Wand, sg: ob die Wand von hinten gesehen wird */
function ring(K, W, A, B, u, sg, z, m, f, { ao = () => 1, w = 0, ab = 0, zA = null, nr = null, rand = 1 } = {}) {
  const k = 1 / (WEITE[m] || 1), P = (a, r) => [u + sg * Math.cos(a) * r, Math.max(0, Math.sin(a) * r)]; for (let i = 0; i < W.length - 1; i++) { const a = W[i], b = W[i + 1], pa = P(a, A(a)), pb = P(b, A(b)), qa = P(a, B(a)), qb = P(b, B(b)); let L = [pa, qa, qb, pb]; if (ab) { L = ueber(L, ab); if (L.length < 3) continue; } const e = K.zahl; L.forEach((q, j) => { const innen = !ab && (j === 0 || j === 3), n = nr ? [-sg * Math.cos(a) * nr, -Math.sin(a) * nr, 1 - 0.3 * nr] : [0, 0, 1]; K.ecke(q[0], q[1], innen && zA !== null ? zA : z, ...n, m, ao(q[0], q[1]) * (innen ? rand : 1), 0, w, ...f, q[0] * k + w, -q[1] * k); }); for (let j = 1; j < L.length - 1; j++) K.dreieck(e, e + j, e + j + 1); }
}
/** Ein Riss, der vom Loch in die Wand hineinläuft und sich verzweigt */
function riss(K, R, x, y, w, l, dick, tiefe = 0) { const P = []; let d = dick; const n = Math.ceil(l / 0.05); for (let i = 0; i <= n; i++) { P.push([x, y, d * (1 - i / n) ** 0.8 + 0.0004]); if (tiefe < 2 && i > 1 && R() < 0.13) riss(K, R, x, y, w + (R() < 0.5 ? -1 : 1) * (0.5 + 0.7 * R()), l * (1 - i / n) * 0.6, d * 0.6, tiefe + 1); const q = w + (R() - 0.5) * 1.7; x += Math.cos(q) * 0.05; y += Math.sin(q) * 0.05; if (y < 0.05) break; d = dick * (1 - i / n) * (0.6 + 0.8 * R()); } if (P.length < 3) return; const e = K.zahl; P.forEach(([a, b, c], i) => { const [p, q] = [P[Math.max(0, i - 1)], P[Math.min(P.length - 1, i + 1)]], lx = q[0] - p[0], ly = q[1] - p[1], s = Math.hypot(lx, ly) || 1; for (const v of [-1, 1]) K.ecke(a - (ly / s) * c * v, b + (lx / s) * c * v, 0.0013, 0, 0, 1, S.pappe, 0.5, 0, 0.5, 0.05, 0.045, 0.04, a, b); }); for (let i = 0; i < P.length - 1; i++) { const a = e + i * 2; K.dreieck(a, a + 1, a + 2); K.dreieck(a + 1, a + 3, a + 2); } }
/** Eine Scholle Putz auf dem Boden, oben manchmal noch mit Tapete */
function scholle(K, R, x, y, z, g, wf) { const n = 5 + Math.floor(R() * 3), P = [], d = 0.008 + 0.006 * R(), nx = (R() - 0.5) * 0.7, nz = (R() - 0.5) * 0.7, m = wf ? S.tapete : S.putz, k = 1 / WEITE[m], f = wf ? wf.map((v) => v * 0.8) : BRUCH, w = R(); for (let i = 0; i < n; i++) { const a = ((i + 0.6 * R()) / n) * 6.283, r = g * (0.6 + 0.5 * R()); P.push([Math.cos(a) * r, Math.sin(a) * r]); } const Y = (a, b) => y + Math.abs(nx) * g + Math.abs(nz) * g + a * nx + b * nz, l = Math.hypot(nx, 1, nz), e = K.zahl; for (const [a, b] of P) K.ecke(x + a, Y(a, b) + d, z + b, -nx / l, 1 / l, -nz / l, m, 0.9, 0, w, ...f, a * k + w, b * k); for (let i = 1; i < n - 1; i++) K.dreieck(e, e + i, e + i + 1); for (let i = 0; i < n; i++) { const [a, b] = P[i], [c, q] = P[(i + 1) % n], nn = [q - b, 0, a - c], s = Math.hypot(...nn) || 1, h = K.zahl; for (const [p, v, o] of [[a, b, d], [c, q, d], [c, q, -d], [a, b, -d]]) K.ecke(x + p, Y(p, v) + o, z + v, nn[0] / s, 0.2, nn[2] / s, S.putz, 0.8, 0, w, ...BRUCH, p * 1.5, v * 1.5); K.dreieck(h, h + 1, h + 2); K.dreieck(h, h + 2, h + 3); } }

/**
 * Die eine Seite eines Durchbruchs: Putz, Tapete, Risse, Fetzen. K steht an der Wand (wie wandverfall), u: Mitte des Lochs dort.
 * @param {object} o { F: bruchform, vorn, wand, wf (Tönung der Wand), ao, w, sh (Sockelhöhe) }
 */
export function bruchwand(K, o) {
  const { F, vorn, wand, wf, u, ao, w, sh } = o, q = vorn ? 0 : 1, sg = vorn ? 1 : -1, R = reihe(F.s + q * 0.37, F.b), tap = wand === 'tapete', weich = tap || wand === 'putz', m = S[wand] ?? S.putz, aussen = (a) => F.rahmen(a), eck = Math.atan2(F.Hh, F.W / 2), dunkel = (x, y) => ao(x, y) * 0.92;
  const C1 = kante(F, R, (a) => F.putz(a, q), 0.014, 0.17, 0.05), W1 = [...C1.map((p) => p[0]), eck, PI - eck].sort((a, b) => a - b), r1 = (a) => bei(C1, a);
  // Mörtel hinter und zwischen den Steinen
  const Cm = kante(F, R, (a) => F.grund(a) + F.loch(a) + 0.035, 0.03, 0.1, 0.03), Wm = Cm.map((p) => p[0]); ring(K, Wm, (a) => bei(Cm, a), (a) => Math.max(bei(Cm, a) + 0.01, r1(a) + 0.05), u, sg, -TIEF - 0.0065, S.putz, [0.5, 0.47, 0.42], { ao: () => 0.8, w: 4 + w });
  if (weich) {
    ring(K, W1, r1, aussen, u, sg, -0.0026, S.quader, tap ? [0.56, 0.52, 0.45] : wf.map((v) => v * 1.02), { ao: dunkel, w, rand: 0.85 });                        // die Fläche des Putzes
    ring(K, W1, (a) => r1(a) - 0.004 - 0.012 * wurf(Math.round(a * 60), F.sd, 21 + q), r1, u, sg, -0.0026, S.quader, [0.64, 0.61, 0.55], { zA: -TIEF - 0.004, nr: 0.75, ao: () => 0.95, rand: 0.5, w: w + 0.3 }); // die Bruchkante, zwei Zentimeter dick
    if (tap) { const C0 = kante(F, R, (a) => r1(a) + 0.006 + 0.17 * glatt1(a * 5.1, F.sd + 30 + q) ** 2.6, 0.01, 0.06, 0.012), W0 = [...C0.map((p) => p[0]), eck, PI - eck].sort((a, b) => a - b), r0 = (a) => bei(C0, a), y0 = sh > 0.2 ? sh + 0.05 : 0.0001; ring(K, W0, r0, aussen, u, sg, 0, m, wf, { ao, w, ab: y0 }); ring(K, W0, (a) => r0(a) - 0.0015 - 0.017 * wurf(Math.round(a * 90), F.sd, 25 + q) ** 2.5, (a) => r0(a) + 0.002, u, sg, -0.0009, S.pappe, CREME, { ao: () => 0.95, w, ab: y0 });
      for (let i = 0; i < 3 + 3 * R(); i++) { const a = 0.75 + 1.65 * R(), r = r0(a), x = u + sg * Math.cos(a) * r, y = Math.sin(a) * r; if (y < sh + 0.35) continue; const l = Math.min(y - sh - 0.1, 0.18 + 0.6 * R()), um = R() < 0.35, b0 = 0.05 + 0.13 * R(); fetzen(K, R, x, y + 0.015, l, b0, b0 * (0.35 + 0.8 * R()), 0.4 + 0.9 * R(), um, wand, wf, R()); } }
    else if (sh > 0.2) void 0;
  } else { ring(K, W1, r1, aussen, u, sg, 0, m, wf, { ao, w, rand: 0.8 }); ring(K, W1, (a) => r1(a) - 0.006 - 0.02 * wurf(Math.round(a * 60), F.sd, 21 + q), r1, u, sg, 0, m, wf.map((v) => v * 0.9), { zA: -TIEF - 0.004, nr: 0.75, ao: () => 0.85, rand: 0.45, w: w + 0.2 }); }
  for (let i = 0; i < 4 + Math.floor(4 * R()); i++) { const a = 0.35 + 2.45 * R(), r = r1(a) + (tap ? 0.03 : 0); riss(K, R, u + sg * Math.cos(a) * r, Math.sin(a) * r, Math.atan2(Math.sin(a), sg * Math.cos(a)) + (R() - 0.5) * 0.9, 0.25 + 0.85 * R(), 0.0022 + 0.004 * R()); }
}

/** Das Mauerwerk im Loch und der Schutt davor. K steht in der Mitte der Öffnung, +z ist „vorn“, die Wand ist 2·t dick. seiten: [wand, wf] vorn und hinten */
export function durchbruch(K, F, t, seiten) {
  const { b, h, sd } = F, R = reihe(F.s, b), zz = t - TIEF, ton = () => { const q = R(), g = 0.82 + 0.34 * R(); return (q < 0.6 ? [0.62, 0.37, 0.28] : q < 0.82 ? [0.47, 0.3, 0.255] : q < 0.94 ? [0.66, 0.46, 0.33] : [0.34, 0.27, 0.25]).map((v) => v * g); }, frei = (x, y) => { const a = Math.atan2(y, x), r = Math.hypot(x, y); return [r - F.grund(a) - F.loch(a), Math.max(F.putz(a, 0), F.putz(a, 1)) - F.grund(a) - F.loch(a), a]; };
  K.kiste(0, -0.006, 0, F.W / 2, 0.01, t + 0.02, S.erde, { f: [0.4, 0.36, 0.32], ao: 0.6 });
  // Verband: eine Lage längs (zwei Reihen hintereinander), eine Lage quer durch die ganze Wand
  for (let j = 0; j * LAGE_H < F.Hh; j++) { const y = (j + 0.5) * LAGE_H, quer = j % 2 === 1, L = quer ? 0.115 : STEIN_L, schritt = L + FUGE, off = quer ? 0.0625 : j % 4 === 2 ? 0.125 : 0, n = Math.ceil(F.W / 2 / schritt) + 1; for (let i = -n; i <= n; i++) for (const reih of quer ? [0] : [1, -1]) {
      const x0 = i * schritt + off, za = wurf(i + 50, j, sd, reih + 3), [d, putz] = frei(x0, y), e = d + 0.075 * (za - 0.5) + (reih < 0 ? 0.05 * (wurf(j, sd, 77) - 0.5) : 0); if (Math.abs(x0) > F.W / 2 + 0.02 || e < 0 || d > putz + 0.17) continue;
      const nah = e < 0.13, locker = nah && R() < 0.5, ab = nah && !quer && R() < 0.42, oben = Math.sin(frei(x0, y)[2]) > 0.8; let x = x0, hx = L / 2, hz = quer ? zz : 0.0535, z = quer ? 0 : reih * (zz - 0.0535); const f = ton(); if (ab) { const q = 0.3 + 0.45 * R(); x += Math.sign(x0 || 1) * hx * (1 - q); hx *= q; } if (quer && nah && R() < 0.4) { const s = R() < 0.5 ? 1 : -1, q = 0.35 + 0.4 * R(); z = s * zz * (1 - q); hz = zz * q; }
      const o = locker ? { yaw: (R() - 0.5) * 0.34, kipp: (R() - 0.5) * 0.2, neig: (R() - 0.5) * 0.16 } : { yaw: (R() - 0.5) * 0.02, kipp: (R() - 0.5) * 0.012 }; if (locker) { z += (R() - 0.3) * 0.045 * (reih || (R() < 0.5 ? 1 : -1)); if (oben) x += (R() - 0.5) * 0.02; } K.kiste(x, y - (locker && oben ? 0.004 + 0.014 * R() : 0), z, hx - 0.0008, STEIN_H / 2, hz, S.putz, { ...o, f, w: 4 + R(), ao: nah ? 0.92 : 0.74, fase: nah ? 0.007 : 0.0035 });
      if (ab || (nah && R() < 0.35)) for (let q = 0; q < 2; q++) bruchstueck(K, R, x - Math.sign(x0 || 1) * (hx + 0.004), y + (R() - 0.5) * 0.04, z + (R() - 0.5) * hz * 1.4, 0.012 + 0.016 * R(), 0.01 + 0.016 * R(), 0.012 + 0.022 * R(), S.putz, R() < 0.5 ? f.map((v) => v * 1.12) : [0.5, 0.47, 0.42]);                                                 // ausgerissene Ränder, Mörtel an den Steinen
    } }
  // Der Haufen: höher an den Seiten, in der Mitte ausgetreten
  const rx = b * 0.5 + 0.42, rz = 0.92, N = 26, M = 7, hoch = (x, z) => { const q = (x / rx) ** 2 + (z / rz) ** 2; if (q >= 1) return 0; const g = 0.5 * glatt1(x * 5 + 20, sd + 40) + 0.5 * glatt1(z * 5 + x * 2 + 50, sd + 41); return 0.27 * (1 - q) ** 1.15 * (0.4 + 0.95 * g) * (0.2 + 0.8 * klemm((Math.abs(x) - b * 0.1) / (b * 0.28), 0, 1)) * (x * schwer > 0 ? 1.15 : 0.6) + 0.012 * (1 - q); }, schwer = wurf(sd, 5, 6) < 0.5 ? -1 : 1;
  { const e = K.zahl, k = 1 / WEITE[S.putz], c = K.ecke(0, hoch(0, 0) + 0.004, 0, 0, 1, 0, S.putz, 0.8, 0, 4.4, 0.44, 0.395, 0.335, 0, 0); void e; const e1 = K.zahl; for (let p = 1; p <= M; p++) for (let i = 0; i <= N; i++) { const a = (i / N) * 6.28319, q = (p / M) * (1 + (p === M ? 0.12 * (glatt1(i % N, sd + 44) - 0.5) : 0)), x = Math.cos(a) * rx * q, z = Math.sin(a) * rz * q, y = hoch(x, z), dx = hoch(x + 0.03, z) - hoch(x - 0.03, z), dz = hoch(x, z + 0.03) - hoch(x, z - 0.03), l = Math.hypot(dx, 0.06, dz); K.ecke(x, y + (p === M ? 0.001 : 0.004), z, -dx / l, 0.06 / l, -dz / l, S.putz, p === M ? 0.95 : 0.8, 0, 4.4, 0.44, 0.395, 0.335, x * k, z * k); } for (let i = 0; i < N; i++) K.dreieck(c, e1 + i, e1 + i + 1); for (let p = 0; p < M - 1; p++) for (let i = 0; i < N; i++) { const a = e1 + p * (N + 1) + i; K.dreieck(a, a + 1, a + N + 1); K.dreieck(a + 1, a + N + 2, a + N + 1); } }
  for (let i = 0; i < 52; i++) { const a = R() * 6.283, q = 0.25 + 1.05 * R() ** 0.8, x = (Math.cos(a) + 0.28 * schwer * R()) * rx * q, z = Math.sin(a) * rz * q, ganz = R(), hx = ganz < 0.35 ? 0.12 : 0.035 + 0.06 * R(); if (Math.abs(x) < b * 0.17 && Math.abs(z) < 0.5 && R() < 0.75) continue; const o = { yaw: R() * 6.283, neig: (R() - 0.5) * 0.9 * (q < 0.95 ? 1 : 0.12), kipp: (R() - 0.5) * 0.7 * (q < 0.95 ? 1 : 0.12) }; if (ganz < 0.6) K.kiste(x, hoch(x, z) + 0.026 + (q < 0.95 ? 0.012 * R() : 0), z, hx, STEIN_H / 2, 0.0565, S.putz, { ...o, f: ton(), w: 4 + R(), ao: 0.85, fase: 0.007 }); else bruchstueck(K, R, x, hoch(x, z) + 0.02, z, 0.03 + 0.05 * R(), 0.02 + 0.02 * R(), 0.03 + 0.04 * R(), S.putz, ton()); }
  for (const vor of [1, -1]) K_um(K, vor, () => { const [wand, wf] = seiten[vor > 0 ? 0 : 1], tap = wand === 'tapete'; for (let i = 0; i < 12; i++) { const x = (R() - 0.5) * (b + 0.9), z = t * 0.6 + 0.95 * R() ** 1.3; scholle(K, R, x, hoch(x * vor, z * vor) + 0.004, z, 0.035 + 0.1 * R() ** 1.6, tap && R() < 0.55 ? wf : null); } for (let i = 0; i < 46; i++) { const x = (R() - 0.5) * (b + 1.3), z = t * 0.5 + 1.25 * R(), g = 0.006 + 0.022 * R() ** 2.5; bruchstueck(K, R, x, hoch(x * vor, z * vor) + g * 0.4, z, g, g * 0.6, g * 0.8, S.putz, R() < 0.5 ? ton() : [0.5, 0.47, 0.42]); } if (tap) for (let j = 0; j < 4; j++) rest(K, R, (R() - 0.5) * (b + 0.9), t + 0.35 + 0.7 * R(), wf, 1.15); });
}
/** Dieselbe Stelle von der anderen Seite der Wand */
function K_um(K, vor, f) { if (vor > 0) return f(); const { cd, sd } = K; K.cd = -cd; K.sd = -sd; f(); K.cd = cd; K.sd = sd; }

/** Über einem Schutthaufen: gebrochene Latten und Kabel aus der Decke. K steht am Boden, H: Raumhöhe */
export function deckenbruch(K, H, r, s) {
  const R = reihe(s, r); for (let i = 0; i < 9; i++) { const a = R() * 6.28, q = r * (0.5 + 0.35 * R()), l = 0.25 + 0.75 * R(), x = Math.cos(a) * q, z = Math.sin(a) * q, k = 0.35 + 0.9 * R(); K.zug([[x * 1.25, H + 0.02, z * 1.25, 0.017], [x * (1 - 0.3 * k), H - l * k * 0.8, z * (1 - 0.3 * k), 0.016]], S.holz, { eckig: true, w: R(), f: [0.42, 0.37, 0.31] }); }
  for (let i = 0; i < 3; i++) { const a = R() * 6.28, q = r * 0.5 * R(), l = 0.6 + (H - 1.6) * 0.6 * R(), x = Math.cos(a) * q, z = Math.sin(a) * q, P = []; for (let k = 0; k <= 8; k++) { const t = k / 8; P.push([x + 0.09 * Math.sin(t * 5 + a), H - l * t, z + 0.09 * Math.cos(t * 4 + a), 0.0055]); } K.zug(P, S.eisen, { ecken: 5, w: R(), f: [0.12, 0.12, 0.13], nass: -0.12, zu: false }); }
  for (let i = 0; i < 5; i++) { const a = R() * 6.28, q = r * R(); K.zug([[Math.cos(a) * q - 0.4, 0.05 + 0.1 * R(), Math.sin(a) * q, 0.018], [Math.cos(a) * q + 0.4 * R(), 0.08 + 0.25 * R(), Math.sin(a) * q + 0.4 * (R() - 0.5), 0.017]], S.holz, { eckig: true, w: R(), f: [0.42, 0.37, 0.31] }); } broeckel(K, R, 0, 0, r * 1.7, 40); K_um(K, -1, () => broeckel(K, R, 0, 0, r * 1.7, 40));
}

/** Müll: was Leute dagelassen haben, die nicht mehr da sind. Zerknülltes, Dosen, Pappe, Lumpen, Zeitungen */
export function muell(K, n, s) {
  const R = reihe(s, n); for (let i = 0; i < n; i++) { const a = R() * 6.28, q = 0.75 * R() ** 0.6, x = Math.cos(a) * q, z = Math.sin(a) * q, art = R(), w = R();
    if (art < 0.3) knaeuel(K, x, z, 0.025 + 0.035 * R(), w); else if (art < 0.5) blatt(K, x, 0.003 + i * 0.0006, z, 0.105 + 0.1 * R(), 0.15 + 0.13 * R(), R() * 6.28, w);
    else if (art < 0.66) { const l = R() < 0.7, y = 0.034, d = R() * 6.28; if (l) { const c = Math.cos(d), t = Math.sin(d); K.zug([[x - c * 0.055, y, z - t * 0.055, 0.031], [x - c * 0.05, y, z - t * 0.05, 0.034], [x + c * 0.05, y, z + t * 0.05, 0.034], [x + c * 0.055, y, z + t * 0.055, 0.031]], S.rost, { ecken: 12, w, f: w < 0.5 ? [0.5, 0.3, 0.26] : [0.36, 0.42, 0.44] }); } else K.dreh(x, 0.001, z, [[0, 0.004], [0.031, 0.002], [0.034, 0.008], [0.034, 0.1], [0.031, 0.106], [0.027, 0.1], [0, 0.099]], S.rost, { seg: 12, w, f: [0.4, 0.42, 0.42] }); }
    else if (art < 0.8) { K.kiste(x, 0.012 + 0.03 * R(), z, 0.12 + 0.12 * R(), 0.0025, 0.09 + 0.09 * R(), S.pappe, { yaw: R() * 6.28, neig: (R() - 0.5) * 0.2, kipp: (R() - 0.5) * 0.2, f: [0.5, 0.39, 0.26], w }); } else if (art < 0.9) lumpen(K, x, z, 0.12 + 0.13 * R(), w, [[0.2, 0.12, 0.11], [0.16, 0.18, 0.22], [0.3, 0.27, 0.22]][Math.floor(R() * 2.99)]); else broeckel(K, R, x, z, 0.2, 7); }
}
function knaeuel(K, x, z, r, w) { const N = 7, M = 5, e = K.zahl; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = (i % N) / N * 6.283, b = (j / M) * PI, q = r * (0.72 + 0.5 * wurf(i % N, j, Math.round(w * 999))), n = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; K.ecke(x + n[0] * q, r * 0.8 + n[1] * q * 0.85, z + n[2] * q, n[0] + 0.6 * (wurf(i, j, 5) - 0.5), n[1] + 0.6 * (wurf(i, j, 6) - 0.5), n[2] + 0.6 * (wurf(i, j, 7) - 0.5), S.pappe, 0.6 + 0.35 * wurf(i, j, 8), 0, w, 0.72, 0.69, 0.6, i / N, j / M); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = e + j * (N + 1) + i; K.dreieck(a, a + 1, a + N + 1); K.dreieck(a + 1, a + N + 2, a + N + 1); } }
function blatt(K, x, y, z, b, l, d, w) { const c = Math.cos(d), s = Math.sin(d), e = K.zahl, N = 3; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = (i / N) * 2 - 1, v = (j / N) * 2 - 1, X = u * b, Z = v * l, h = 0.02 * w * (u * v * 0.6 + 0.5 * u * u) + (i === N && j === N ? 0.03 * w : 0); K.ecke(x + X * c + Z * s, y + Math.max(0, h), z - X * s + Z * c, -0.2 * w * v, 1, -0.2 * w * u, S.papier, 0.85, 0, 0.2 + 0.7 * w, 0.62, 0.58, 0.47, (u + 1) / 2, (v + 1) / 2); } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = e + j * (N + 1) + i; K.dreieck(a, a + 1, a + N + 1); K.dreieck(a + 1, a + N + 2, a + N + 1); } }
function lumpen(K, x, z, r, w, f) { const N = 12, M = 5, e = K.zahl, k = 1 / WEITE[S.stoff]; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = (i / N) * 6.283, t = j / M, q = r * t * (1 + 0.35 * Math.sin(a * 2 + w * 20) + 0.16 * Math.sin(a * 5 + w * 9)), h = 0.05 * (1 - t * t) * (0.6 + 0.8 * Math.sin(a * 3 + t * 5 + w * 11) ** 2) + 0.004; K.ecke(x + Math.cos(a) * q, h, z + Math.sin(a) * q, Math.cos(a * 3 + w * 11) * 0.5, 0.8, Math.sin(a * 3 + w * 11) * 0.5, S.stoff, 0.55 + 0.4 * t, 0, w, ...f, Math.cos(a) * q * k, Math.sin(a) * q * k); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = e + j * (N + 1) + i; K.dreieck(a, a + 1, a + N + 1); K.dreieck(a + 1, a + N + 2, a + N + 1); } }
/** Eine ausgehängte Tür, flach am Boden */
export function liegetuer(K, s) { const R = reihe(s, 3), f = [0.36, 0.32, 0.3]; K.kiste(0, 0.035, 0, 0.5, 0.02, 1.06, S.holz, { f, fase: 0.006, neig: 0.02, w: R(), hoch: false }); for (const z of [-0.55, 0.45]) K.kiste(0, 0.057, z, 0.36, 0.006, z < 0 ? 0.36 : 0.44, S.holz, { f: f.map((v) => v * 0.8), fase: 0.005, neig: 0.02, w: R() }); K.dreh(0.43, 0.058, -0.05, [[0.026, 0], [0.028, 0.012], [0.02, 0.05], [0.03, 0.062], [0.026, 0.085], [0, 0.092]], S.eisen, { seg: 12, f: [0.95, 0.72, 0.36] }); broeckel(K, R, 0.2, 0.6, 0.9, 12, S.holz, [0.4, 0.34, 0.28]); }
