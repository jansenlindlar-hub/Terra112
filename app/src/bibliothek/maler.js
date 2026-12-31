// Der Maler der Bibliothek: Zu jedem Eintrag ein Bild, gerechnet aus dem, was dort steht – ohne Grafikkarte und ohne Seite, also im
// eigenen Faden (malfaden.js) oder unter node --test.
//
//   Werke, Bauten      das Ding selbst, von schräg oben, weich beleuchtet
//   Orte               der Blick vom Tor, wie man dort ankommt
//   Wesen, Kleider     die Figur; Kleider an dem, der sie trägt
//   Häuser der Tiefe   der Grundriss
//   Szenen             ein Streifen: was wann geschieht
//   Musik              die Noten als Ring, einmal herum ist das ganze Stück
//   Funktionen         ihr Muster über zwei Eingängen
//   Spiele             das Spielfeld von oben

import { Raster } from '../evolve/raster.js';
import { LIB, OP, canon, compile, fromJSON, makeSig } from '../evolve/lang.js';
import { lang } from '../evolve/knapp.js';
import { SIG, speciesMesh } from '../evolve/world.js';
import { Bild, luft, ortLies, zeichne } from '../evolve/architekt.js';
import { genre } from '../evolve/genres.js';
import { KLANG, render } from '../evolve/domains/klang.js';
import { LAND, frameLand, landJS } from '../evolve/domains/land.js';
import { bild } from '../avatar/wesen_bild.js';
import { KRAKE, pruefe, pruefeKleid } from '../avatar/bauplan.js';
import { plane, pruefeHaus } from '../features/genesis/unten/haus.js';
import { baue } from '../features/genesis/bauhuette/entwuerfe.js';
import { noten } from '../features/genesis/musik/satz.js';
import { pruefe as pruefeStueck } from '../features/genesis/musik/erbgut.js';
import { rand } from '../features/genesis/spiele/partie.js';
import { pruefeSpiel } from '../features/genesis/spiele/erfinder.js';

const { min, max, abs, floor, ceil, sqrt, sin, cos, atan2, hypot, PI } = Math, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, sRGB = (x) => 255 * klemm(x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055, 0, 1);
/** Grundton je Art, in sRGB 0…1 – dieselben Farben wie die Schilder auf der Seite */
export const TON = { werk: [0.5, 0.82, 0.7], ort: [0.98, 0.72, 0.42], wesen: [0.72, 0.62, 0.96], kleid: [0.96, 0.6, 0.74], stueck: [0.45, 0.76, 0.98], weise: [0.6, 0.6, 0.78], bau: [0.93, 0.78, 0.55], spiel: [0.62, 0.9, 0.5], haus: [0.62, 0.66, 0.74], szene: [0.86, 0.4, 0.38], jaeger: [0.72, 0.72, 0.68], funktion: [0.4, 0.88, 0.9] };

/** Eine Leinwand mit weichen Kanten: Farbe und Deckkraft je Punkt, in sRGB 0…1 */
class Leinwand {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Float32Array(w * h * 4); }
  grund(f) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = f(x / this.w, y / this.h), i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 1; } return this; }
  punkt(x, y, c, a) { if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return; const i = (y * this.w + x) * 4, d = this.d, u = 1 - a; d[i] = d[i] * u + c[0] * a; d[i + 1] = d[i + 1] * u + c[1] * a; d[i + 2] = d[i + 2] * u + c[2] * a; d[i + 3] = d[i + 3] * u + a; }
  scheibe(x, y, r, c, a = 1) { for (let j = floor(y - r - 1); j <= ceil(y + r + 1); j++) for (let i = floor(x - r - 1); i <= ceil(x + r + 1); i++) this.punkt(i, j, c, a * klemm(r + 0.5 - hypot(i + 0.5 - x, j + 0.5 - y), 0, 1)); return this; }
  schein(x, y, r, c, a = 1) { for (let j = floor(y - r); j <= ceil(y + r); j++) for (let i = floor(x - r); i <= ceil(x + r); i++) { const q = 1 - hypot(i + 0.5 - x, j + 0.5 - y) / r; if (q > 0) this.punkt(i, j, c, a * q * q); } return this; }
  linie(x0, y0, x1, y1, b, c, a = 1) { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1e-9; for (let j = floor(min(y0, y1) - b - 1); j <= ceil(max(y0, y1) + b + 1); j++) for (let i = floor(min(x0, x1) - b - 1); i <= ceil(max(x0, x1) + b + 1); i++) { const px = i + 0.5 - x0, py = j + 0.5 - y0, t = klemm((px * dx + py * dy) / l, 0, 1); this.punkt(i, j, c, a * klemm(b / 2 + 0.5 - hypot(px - dx * t, py - dy * t), 0, 1)); } return this; }
  feld(x0, y0, x1, y1, c, a = 1) { for (let j = floor(y0); j < ceil(y1); j++) for (let i = floor(x0); i < ceil(x1); i++) this.punkt(i, j, c, a * klemm(min(i + 1, x1) - max(i, x0), 0, 1) * klemm(min(j + 1, y1) - max(j, y0), 0, 1)); return this; }
  fertig() { const { w, h, d } = this, o = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h * 4; i++) o[i] = 255 * d[i]; return { breite: w, hoehe: h, daten: o }; }
}

// ───────────────────────────────────────────────────────────────────────────── Dinge ──

const zu = (t, sig) => { const q = lang(t, sig.B), p = q && fromJSON(q, sig, null, 1200); return p ? canon(p) : null; }, rezept = (r) => { if (!r || !Array.isArray(r.teile)) return null; const T = r.teile.slice(0, 3).map((q) => (Array.isArray(q) && Object.hasOwn(SIG, q[0]) && q[0] !== 'gebilde' ? { dom: q[0], p: zu(q[1], SIG[q[0]]), seed: 7 } : null)); return T.length && T.every((q) => q?.p) ? { teile: T, ort: String(r.ort), gang: String(r.gang) } : null; };
/** Das Netz eines Werks oder Baus: { position, normal, color, index, height, radius }. null: hat keines */
export function netz(e, dreiecke = 2600) {
  if (e.a === 'werk') { const dom = String(e.i).split('/')[0]; if (dom === 'land') { const p = zu(e.d.p, LAND); return p && landstueck(p); } if (!Object.hasOwn(SIG, dom)) return null; const p = zu(e.d.p, SIG[dom]), r = dom === 'gebilde' ? rezept(e.d.r) : null; return p && (dom !== 'gebilde' || r) ? speciesMesh(p, dom, 7, dreiecke, 1, r) : null; }
  if (e.a === 'bau') { const r = baue(e.d.g, { fein: 0.5, dunkel: e.d.w === 'unten' }), n = r.i.length + r.j.length, X = new Uint32Array(n); X.set(r.i); X.set(r.j, r.i.length); const m = r.p.length, N = new Float32Array(m), C = new Uint8Array(m); for (let i = 0; i < m / 3; i++) for (let k = 0; k < 3; k++) { N[i * 3 + k] = r.n[i * 4 + k] / 127; C[i * 3 + k] = r.c[i * 4 + k] ** 2 / 255; } return { position: r.p, normal: N, color: C, index: X, height: r.hoehe || 10, radius: r.radius || 10 }; } return null;
}
/** Ein Stück Land als kleines Relief */
function landstueck(p, n = 84, weit = 7000) {
  const wert = landJS(frameLand(p), 620), H = new Float32Array(n * n); let lo = 1e9, hi = -1e9; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const y = wert((i / (n - 1) - 0.5) * weit, (j / (n - 1) - 0.5) * weit); H[j * n + i] = y; lo = min(lo, y); hi = max(hi, y); } if (!Number.isFinite(hi - lo)) return null;
  const s = 2 / weit, hoch = 0.5 / max(60, hi), P = new Float32Array(n * n * 3), N = new Float32Array(n * n * 3), C = new Uint8Array(n * n * 3), X = [], st = weit / (n - 1), hg = (a) => (a * hoch) / (2 * st * s); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, y = H[k], u = max(y, 0), a = H[j * n + min(n - 1, i + 1)] - H[j * n + max(0, i - 1)], b = H[min(n - 1, j + 1) * n + i] - H[max(0, j - 1) * n + i], q = 1 / hypot(hg(a), 1, hg(b)), t = klemm(y / max(60, hi), 0, 1), tief = klemm(-y, 0, 90) / 90, c = y < 0 ? [40 - 26 * tief, 110 - 62 * tief, 138 - 60 * tief] : t < 0.025 ? [196, 180, 140] : [66 + 130 * t, 112 + 66 * t, 62 + 112 * t]; P[k * 3] = (i / (n - 1) - 0.5) * 2; P[k * 3 + 1] = u * hoch; P[k * 3 + 2] = (j / (n - 1) - 0.5) * 2; N[k * 3] = y < 0 ? 0 : -hg(a) * q; N[k * 3 + 1] = y < 0 ? 1 : q; N[k * 3 + 2] = y < 0 ? 0 : -hg(b) * q; for (let e = 0; e < 3; e++) C[k * 3 + e] = 255 * (c[e] / 255) ** 2.2; if (i < n - 1 && j < n - 1) X.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
  return { position: P, normal: N, color: C, index: Uint32Array.from(X), height: 0.6, radius: 1.4, flach: true };
}

/** Malt ein Netz: doppelt so groß gerechnet, weich verkleinert, mit Licht von links oben und einem hellen Rand */
function male(L, m, { az = 0.62, tilt = 0.14, fuss = 0.9, fuell = 0.86, ton = [1, 1, 1] } = {}) {
  const Z = 2, W = L.w * Z, H = L.h * Z, R = new Raster(W, H), P = m.position, ca = cos(az), sa = sin(az), ct = cos(tilt), st = sin(tilt); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < P.length; i += 3) { const rx = P[i] * ca + P[i + 2] * sa, rz = P[i + 2] * ca - P[i] * sa, y = P[i + 1] * ct - rz * st; if (rx < x0) x0 = rx; if (rx > x1) x1 = rx; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (!(x1 > x0) || !(y1 > y0)) return L;
  const s = min((W * fuell) / (x1 - x0), (H * fuell) / (y1 - y0)); R.clear().mesh(m, { az, tilt, scale: s, x: W / 2 - ((x0 + x1) / 2) * s, y: H * fuss + y0 * s + min(0, (H * fuss - (y1 - y0) * s - H * 0.05)) * 0, cs: 255 }); const oben = H * fuss - (y1 - y0) * s, mitte = (H - (y1 - y0) * s) / 2, hub = floor(oben - max(mitte, min(oben, H * 0.06)));
  let hs = 0, hn = 0; for (let q = 0; q < W * H; q += 7) if (R.z[q] > -1e8) { hs += Math.log(0.004 + 0.3 * R.c[q * 3] + 0.6 * R.c[q * 3 + 1] + 0.1 * R.c[q * 3 + 2]); hn++; } const licht = hn ? klemm((0.16 / Math.exp(hs / hn)) ** 0.62, 0.62, 3.4) : 1;                  // dunkle Dinge so weit aufhellen, dass man sie auf dunklem Grund erkennt
  const o = [0, 0, 0]; for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { let a = 0; o[0] = o[1] = o[2] = 0; for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) { const q = (y * Z + j + hub) * W + x * Z + i; if (q < 0 || q >= W * H || R.z[q] < -1e8) continue; const nx = R.n[q * 3], ny = R.n[q * 3 + 1], nz = R.n[q * 3 + 2], l = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1), vx = nx * ca + nz * sa, vz = (nz * ca - nx * sa) * ct + ny * st, hell = 0.3 + 0.24 * (0.5 + 0.5 * ny * l) + 0.95 * max(0, (-0.5 * vx + 0.62 * ny + 0.55 * vz) * l), rd = (1 - klemm(abs(vz * l), 0, 1)) ** 3 * 0.22; a++; for (let e = 0; e < 3; e++) o[e] += R.c[q * 3 + e] * hell * 1.35 * licht + rd * ton[e]; } if (a) L.punkt(x, y, [sRGB(o[0] / a) / 255, sRGB(o[1] / a) / 255, sRGB(o[2] / a) / 255], a / (Z * Z)); } return L;
}
const buehne = (L, t) => { L.schein(L.w / 2, L.h * 0.9, L.w * 0.5, [t[0] * 0.5, t[1] * 0.5, t[2] * 0.5], 0.34); return L; };

// ─────────────────────────────────────────────────────────────────────────── Je Art ──

const NACHT = [0.035, 0.06, 0.09], mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const MALT = {
  werk(e, w, h) { const dom = String(e.i).split('/')[0]; if (dom === 'klang') return klang(e, w, h); const m = netz(e); if (!m?.index?.length) return null; return male(buehne(new Leinwand(w, h), TON.werk), m, m.flach ? { az: 0.7, tilt: 0.75, fuss: 0.94, fuell: 0.95 } : {}).fertig(); },
  bau(e, w, h) { const m = netz(e); return m && male(buehne(new Leinwand(w, h), TON.bau), m, { az: 0.55, tilt: 0.32, fuell: 0.92 }).fertig(); },
  ort(e, w, h) { const E = ortLies(e.d.E, SIG); if (!E) return null; const g = genre(E.genre), Z = 2, b = new Bild(w * Z, h * Z); luft(zeichne(E, g, speciesMesh, b, 'tor', 1, false)); const o = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) s += b.c[((y * Z + j) * w * Z + x * Z + i) * 3 + c]; s /= Z * Z; o[(y * w + x) * 4 + c] = sRGB(s * 1.15 / (1 + s * 0.22)); if (!c) o[(y * w + x) * 4 + 3] = 255; } return { breite: w, hoehe: h, daten: o }; },
  wesen(e, w, h) { return weich((W, H) => bild(pruefe(e.d.plan), [], { breite: W, hoehe: H, nah: 0.12 }), w, h); },
  kleid(e, w, h) { const k = pruefeKleid(e.d.plan), kopf = ['krone', 'hut', 'maske', 'brille', 'kapuze', 'blueten', 'ohrring', 'horn'].includes(k.art); return weich((W, H) => bild(e.d.an ? pruefe(e.d.an) : KRAKE, [k], { breite: W, hoehe: H, nah: kopf ? 0.62 : 0.34 }), w, h); },
  jaeger(e, w, h) { const B = weich((W, H) => bild(pruefe(e.d.p), [], { breite: W, hoehe: H, nah: 0.1, winkel: 32 }), w, h), D = B.daten; for (let i = 0; i < D.length; i += 4) { const y = floor(i / 4 / w) / h, l = 0.2126 * D[i] + 0.7152 * D[i + 1] + 0.0722 * D[i + 2], k = 0.72 - 0.4 * y; D[i] = (D[i] * 0.45 + l * 0.55) * k * 1.04; D[i + 1] = (D[i + 1] * 0.45 + l * 0.55) * k; D[i + 2] = (D[i + 2] * 0.45 + l * 0.55) * k * 1.02; } return B; },
  haus(e, w, h) {
    const H = plane(pruefeHaus(e.d.g)), L = new Leinwand(w, h).grund((x, y) => mix3([0.045, 0.085, 0.125], NACHT, hypot(x - 0.5, y - 0.45) * 1.3)), s = min((w * 0.86) / (2 * H.X), (h * 0.86) / (2 * H.Z)), X = (x) => w / 2 + x * s, Y = (z) => h / 2 + z * s, warm = [0.98, 0.76, 0.44], wand = [0.62, 0.78, 0.9]; for (let i = 0; i < w; i += max(6, s * 2)) L.linie(i, 0, i, h, 0.5, wand, 0.07); for (let i = 0; i < h; i += max(6, s * 2)) L.linie(0, i, w, i, 0.5, wand, 0.07);
    for (const r of H.raeume) { const c = r.art === 'zuflucht' ? warm : r.regel !== 'keine' ? [0.75, 0.3, 0.3] : r.art === 'flur' || r.art === 'halle' ? [0.4, 0.55, 0.66] : [0.3, 0.42, 0.52]; L.feld(X(r.x0), Y(r.z0), X(r.x1), Y(r.z1), c, r.art === 'zuflucht' ? 0.5 : 0.2); } for (const l of H.lampen) L.schein(X(l.x), Y(l.z), min(l.r * s * 0.42, w * 0.12), warm, 0.2); for (const d of H.dinge) if (d.k && !d.oben) L.scheibe(X(d.x), Y(d.z), max(0.5, 0.26 * s), wand, 0.4);
    for (const r of H.raeume) for (const [a, b, c, d] of [[r.x0, r.z0, r.x1, r.z0], [r.x0, r.z1, r.x1, r.z1], [r.x0, r.z0, r.x0, r.z1], [r.x1, r.z0, r.x1, r.z1]]) L.linie(X(a), Y(b), X(c), Y(d), max(1, s * 0.2), wand, 0.85); for (const t of H.tueren) { const b = t.b / 2; L.linie(X(t.x - (t.achse ? 0 : b)), Y(t.z - (t.achse ? b : 0)), X(t.x + (t.achse ? 0 : b)), Y(t.z + (t.achse ? b : 0)), max(1.6, s * 0.34), t.haupt ? warm : t.art === 'bruch' ? [0.8, 0.35, 0.3] : [0.1, 0.17, 0.23], 1); } return L.fertig();
  },
  szene(e, w, h) {
    const S = Array.isArray(e.d.s) ? e.d.s : [], L = new Leinwand(w, h).grund((x, y) => mix3([0.11, 0.035, 0.045], [0.02, 0.02, 0.03], abs(y - 0.5) * 1.8)); let ende = 1; for (const x of S) ende = max(ende, (Number(x.t) || 0) + (Number(x.dauer) || 0.5)); const X = (t) => w * (0.08 + (0.84 * t) / ende), M = h / 2, F = { licht: [0.98, 0.86, 0.55], ton: [0.5, 0.72, 0.95], stimme: [0.72, 0.6, 0.95], gestalt: [0.92, 0.9, 0.86], schlag: [0.95, 0.35, 0.3], tuer: [0.7, 0.55, 0.4] }; L.linie(w * 0.05, M, w * 0.95, M, 1, [0.7, 0.4, 0.4], 0.5);
    S.forEach((x, i) => { const t = X(Number(x.t) || (i / max(1, S.length - 1)) * ende), c = F[x.k] || [0.75, 0.62, 0.6], g = x.k === 'schlag' || x.k === 'gestalt' ? 0.42 : 0.24, u = i % 2 ? 1 : -1; L.linie(t, M, t, M + u * h * g, 1.2, c, 0.75); if (x.k === 'schlag') { L.schein(t, M, h * 0.42, c, 0.5); L.scheibe(t, M, h * 0.05, c); } else if (x.k === 'gestalt') { L.scheibe(t, M + u * h * g, h * 0.055, c); L.feld(t - h * 0.035, M + u * h * g, t + h * 0.035, M + u * h * g + h * 0.13, c, 0.9); } else if (x.k === 'licht') L.schein(t, M + u * h * g, h * 0.15, c, 0.85); else L.scheibe(t, M + u * h * g, h * 0.03, c); }); return L.fertig();
  },
  stueck(e, w, h) {
    const g = pruefeStueck(e.d.g); if (!g) return null; const P = noten(g), T = TON.stueck, L = new Leinwand(w, h).grund((x, y) => mix3([0.045, 0.085, 0.15], [0.02, 0.03, 0.06], hypot(x - 0.5, y - 0.5) * 1.5)), cx = w / 2, cy = h / 2, R = min(w, h) * 0.46, F = { mel: [0.99, 0.82, 0.5], gegen: [0.99, 0.62, 0.55], bass: [0.4, 0.5, 0.95], akk: T, arp: [0.5, 0.92, 0.82], flaeche: [0.48, 0.5, 0.9], glanz: [0.95, 0.95, 1], schlag: [0.75, 0.55, 0.5] }; let lo = 127, hi = 0; for (const n of P.N) { lo = min(lo, n[2]); hi = max(hi, n[2]); }
    for (const S of P.teile) { const a = (S.a / P.dauer) * 2 * PI - PI / 2; L.linie(cx + cos(a) * R * 0.18, cy + sin(a) * R * 0.18, cx + cos(a) * R, cy + sin(a) * R, 0.6, T, 0.16); } for (const n of P.N) { const r = R * (0.2 + 0.78 * klemm((n[2] - lo) / max(6, hi - lo), 0, 1)), rolle = P.spuren[n[4]]?.rolle, c = F[rolle] || T, m = rolle === 'mel', a0 = (n[0] / P.dauer) * 2 * PI - PI / 2, da = (min(n[1], 6) / P.dauer) * 2 * PI, k = max(1, ceil((da * r) / 1.6)); if (m) L.schein(cx + cos(a0) * r, cy + sin(a0) * r, 4.5, c, 0.3 * n[3]); for (let i = 0; i <= k; i++) { const a = a0 + (da * i) / k; L.scheibe(cx + cos(a) * r, cy + sin(a) * r, m ? 0.95 : 0.55, c, (m ? 0.95 : 0.66) * (0.45 + 0.55 * n[3]) * (1 - (0.6 * i) / k)); } } return L.fertig();
  },
  weise(e, w, h) { const N = (Array.isArray(e.d.L) ? e.d.L : []).slice(0, 24), L = new Leinwand(w, h).grund((x, y) => mix3([0.09, 0.08, 0.13], [0.03, 0.03, 0.05], hypot(x - 0.5, y - 0.5) * 1.4)); N.forEach((m, i) => { const x = w * (0.1 + (0.8 * (i + 0.5)) / N.length); if (m === null) return; const y = h * (0.78 - (klemm(m, -12, 24) + 12) / 62); L.linie(x, y, x, h * 0.86, 1, TON.weise, 0.3); L.schein(x, y, h * 0.09, TON.weise, 0.5); L.scheibe(x, y, h * 0.022, [0.9, 0.9, 1]); }); return L.fertig(); },
  funktion(e, w, h) { const f = funktion(e.d); if (!f) return null; const L = new Leinwand(w, h), V = new Float32Array(w * h * 3); let lo = Infinity, hi = -Infinity; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = f((x / w - 0.5) * 5, (0.5 - y / h) * 5), i = (y * w + x) * 3; for (let k = 0; k < 3; k++) { const v = Number.isFinite(o[k]) ? klemm(o[k], -60, 60) : 0; V[i + k] = v; if (v < lo) lo = v; if (v > hi) hi = v; } } const S = Float32Array.from(V).sort(), a = S[floor(S.length * 0.03)], b = max(a + 1e-3, S[floor(S.length * 0.97)]), eins = f.eins; return L.grund((x, y) => { const i = (floor(y * h) * w + floor(x * w)) * 3, q = (k) => klemm((V[i + k] - a) / (b - a), 0, 1), t = q(0); return eins ? mix3(mix3([0.03, 0.07, 0.14], TON.funktion, glatt(0.05, 0.75, t)), [1, 0.96, 0.8], glatt(0.7, 1, t)) : [0.08 + 0.85 * q(0), 0.1 + 0.82 * q(1), 0.14 + 0.8 * q(2)]; }).fertig(); },
  spiel(e, w, h) {
    const G = pruefeSpiel(e.d.g), f = G.feld, L = new Leinwand(w, h).grund((x, y) => mix3([0.05, 0.1, 0.07], [0.02, 0.035, 0.03], hypot(x - 0.5, y - 0.5) * 1.5)), cx = w / 2, cy = h / 2, s = (min(w, h) * 0.41) / (f.r * 1.2), T = TON.spiel; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = (x + 0.5 - cx) / s, Z = (y + 0.5 - cy) / s, l = hypot(X, Z), r = rand(f, atan2(X, Z)); if (l < r) L.punkt(x, y, mix3([0.13, 0.24, 0.15], [0.24, 0.38, 0.2], l / r), 0.85); const k = abs(l - r) * s; if (k < 1.6) L.punkt(x, y, T, 0.9 * (1 - k / 1.6)); }
    let z = (f.saat | 0) || 1; const R = () => { z = Math.imul(z ^ (z >>> 15), 2246822507) + 0x9e3779b9 | 0; return (z >>> 0) / 4294967296; }, F = { sammeln: [0.99, 0.85, 0.45], fangen: [0.98, 0.62, 0.8], tragen: [0.6, 0.85, 0.99], schieben: [0.85, 0.78, 0.99], treffen: [0.99, 0.7, 0.4], takt: [0.6, 0.99, 0.85], halten: [0.75, 0.95, 0.5], meiden: [0.95, 0.35, 0.3] }; for (const d of G.dinge) for (let i = 0; i < min(14, d.n || 1); i++) { const a = R() * 2 * PI, r = rand(f, a) * (0.18 + 0.7 * sqrt(R())), x = cx + sin(a) * r * s, y = cy + cos(a) * r * s, c = F[d.k] || T; if (d.k === 'halten') { for (let q = 0; q < 40; q++) L.scheibe(x + cos(q / 6.4) * h * 0.09, y + sin(q / 6.4) * h * 0.09, 0.8, c, 0.8); break; } L.schein(x, y, h * 0.07, c, 0.5); L.scheibe(x, y, h * 0.02, c); } return L.fertig();
  },
};
/** Größer gerechnet, weich verkleinert */
function weich(mal, w, h, Z = 2) { const B = mal(w * Z, h * Z), D = B.daten, o = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, a = 0; for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) { const q = ((y * Z + j) * w * Z + x * Z + i) * 4, k = D[q + 3]; r += D[q] * k; g += D[q + 1] * k; b += D[q + 2] * k; a += k; } const q = (y * w + x) * 4; if (a) { o[q] = r / a; o[q + 1] = g / a; o[q + 2] = b / a; o[q + 3] = a / (Z * Z); } } return { breite: w, hoehe: h, daten: o }; }
/** Ein Klang als Bild seiner Lautstärke über die Zeit */
function klang(e, w, h) { const p = zu(e.d.p, KLANG); if (!p) return null; const d = render(p, 11025, 2.4, 220), L = new Leinwand(w, h).grund((x, y) => mix3([0.05, 0.1, 0.13], [0.02, 0.04, 0.06], abs(y - 0.5) * 1.7)), n = floor(w * 0.8); let m = 1e-6; for (const v of d) m = max(m, abs(v)); for (let i = 0; i < n; i++) { let a = 0, q = 0; const von = floor((i / n) * d.length), bis = floor(((i + 1) / n) * d.length); for (let k = von; k < bis; k++) { a = max(a, abs(d[k])); if (k > von && d[k] * d[k - 1] < 0) q++; } const y = (a / m) * h * 0.36, t = klemm((q / max(1, bis - von)) * 14, 0, 1); L.linie(w * 0.1 + i, h / 2 - y, w * 0.1 + i, h / 2 + y, 0.9, mix3(TON.stueck, [1, 0.8, 0.5], t), 0.85); } return L.fertig(); }
/** Eine Funktion von GENESIS als Rechnung über zwei Zahlen. null: lässt sich nicht rechnen */
export function funktion(d) {
  if (!Array.isArray(d.q) || !Array.isArray(d.t) || d.q.some((q) => !Array.isArray(q))) return null; try { const M = new Map((Array.isArray(d.mit) ? d.mit.slice(0, 24) : []).map(([i, t, r, q, w]) => [i, { id: i, name: `f${i}`, nodes: q, t, rt: r === 1 ? 1 : 0, w: w || 0 }])), ICH = 1e6; if ([d.q, ...[...M.values()].map((x) => x.nodes)].some((N) => N.some((q) => q[0] >= LIB && !M.has(q[0])))) return null; let tief = 0; const stufe = (N, k) => { tief = max(tief, k); if (k < 9) for (const q of N) if (q[0] >= LIB) stufe(M.get(q[0]).nodes, k + 1); }; stufe(d.q, 0); if (tief > 8) return null;
    const V = (t) => t === 1, def = { id: ICH, name: 'f', nodes: d.q, t: d.t, rt: d.r === 1 ? 1 : 0, w: d.w || 0 }, sig = makeSig({ name: 'bild', in: [{ n: 'x', t: 'f', lo: -4, hi: 4 }, { n: 'y', t: 'f', lo: -4, hi: 4 }], out: [{ n: 'r', t: def.rt ? 'v' : 'f', lo: -1e6, hi: 1e6 }] }), K = [], args = []; let f = 0; for (const t of def.t) if (V(t)) { K.push([0, 0.6]); K.push([OP.vec, 0, 1, sig.B + K.length - 1]); args.push(sig.B + K.length - 1); } else if (f < 2) args.push(f++); else { K.push([0, [0.7, 1.6, 0.35, 2.2][(f++ - 2) % 4]]); args.push(sig.B + K.length - 1); }
    const p = canon({ sig, nodes: [...K, [ICH, ...args]], outs: [sig.B + K.length] }, { get: (id) => (id === ICH ? def : M.get(id) || null) }); if (!p) return null; const m = compile(p), I = new Float64Array(2), O = new Float64Array(3), g = (x, y) => { I[0] = x; I[1] = y; m(I, null, O); return O; }; g.eins = !def.rt; return g;
  } catch { return null; }
}
/** @returns {{ breite, hoehe, daten: Uint8ClampedArray }|null} null: davon gibt es kein Bild */
export function malen(e, w, h) { const f = MALT[e?.a]; if (!f || !e.d) return null; try { return f(e, w, h); } catch (x) { console.info('[genesis] Bibliotheksbild', e.a, e.i, x?.message || x); return null; } }
