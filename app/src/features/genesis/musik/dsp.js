// Das Rechenwerk für allen Klang: Schwingungen, Filter, Faltung, Räume und ein Maß dafür, wie laut etwas wirkt.
//
// Reine Rechnung auf Zahlenfeldern, ohne Browser. Dieselben Zeilen laufen im Werkzeugfaden der App (werkbank.js), in den
// Prüfungen und beim Rechnen der mitgelieferten Stücke – was dort gemessen wird, ist darum auch das, was man hört.

import { rng } from '../../../core/math.js';

export { rng };
export const TAU = Math.PI * 2, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hz = (m) => 440 * 2 ** ((m - 69) / 12), db = (x) => 10 ** (x / 20), inDb = (v) => 20 * Math.log10(Math.max(1e-9, v));
/** Aus Stärke (0…1) und Pegel (dB) einer Note wird ein Faktor */
export const staerke = (v, l) => v ** 1.35 * db(l);
/** Eine Zahl aus beliebigen Zutaten, für Zufall, der jedes Mal derselbe ist */
export function same(...L) { let h = 2166136261; for (const x of L) { const s = String(x); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h = Math.imul(h ^ (h >>> 13), 1274126177); } return h >>> 0; }
export const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(TAU * r());

/** Zählt eine gedämpfte Schwingung zu d dazu: a · e^(−6,9 t / t60) · sin(…) ab Stelle von */
export function ton(d, sr, f, a, t60, ph = 0, von = 0, bis = d.length) {
  const w = (TAU * f) / sr; if (!(w > 0) || w > 2.9 || Math.abs(a) < 1e-7) return; const r = Math.exp(-6.9078 / (t60 * sr)), c = 2 * r * Math.cos(w), q = r * r, n = Math.min(bis, von + Math.ceil((t60 * sr * Math.log(Math.abs(a) * 1e6 + 1.01)) / 6.9078)); let y1 = (a * Math.sin(ph - w)) / r, y2 = (a * Math.sin(ph - 2 * w)) / q;
  for (let i = von; i < n; i++) { const y = c * y1 - q * y2; y2 = y1; y1 = y; d[i] += y; }
}
export function rauschen(n, r) { const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = r() * 2 - 1; return d; }

/** Filter zweiter Ordnung. art: tief, hoch, band, glocke, hochregal, tiefregal, kerbe */
export function biquad(art, f, Q, sr, dB = 0) {
  const w = (TAU * klemm(f, 5, sr * 0.485)) / sr, c = Math.cos(w), s = Math.sin(w), l = s / (2 * Q), A = 10 ** (dB / 40), q = 2 * Math.sqrt(A) * l; let b0, b1, b2, a0 = 1 + l, a1 = -2 * c, a2 = 1 - l;
  switch (art) {
    case 'tief': b1 = 1 - c; b0 = b2 = b1 / 2; break; case 'hoch': b1 = -(1 + c); b0 = b2 = -b1 / 2; break; case 'band': b0 = l; b1 = 0; b2 = -l; break; case 'kerbe': b0 = b2 = 1; b1 = -2 * c; break;
    case 'glocke': b0 = 1 + l * A; b1 = -2 * c; b2 = 1 - l * A; a0 = 1 + l / A; a2 = 1 - l / A; break;
    case 'hochregal': b0 = A * (A + 1 + (A - 1) * c + q); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - q); a0 = A + 1 - (A - 1) * c + q; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - q; break;
    default: b0 = A * (A + 1 - (A - 1) * c + q); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - q); a0 = A + 1 + (A - 1) * c + q; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - q;
  } return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
/** Lässt d durch ein Filter laufen (an Ort und Stelle) */
export function siebe(d, [b0, b1, b2, a1, a2]) { let x1 = 0, x2 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + x1; x1 = b1 * x - a1 * y + x2; x2 = b2 * x - a2 * y; d[i] = y; } return d; }
/** Ein Filter, dessen Frequenz sich bewegt. f: (Anteil 0…1) → Hz */
export function siebeLauf(d, art, f, Q, sr, dB = 0) { let x1 = 0, x2 = 0, k = null; for (let i = 0; i < d.length; i++) { if ((i & 63) === 0) k = biquad(art, f(i / d.length, i / sr), typeof Q === 'function' ? Q(i / d.length) : Q, sr, dB); const x = d[i], y = k[0] * x + x1; x1 = k[1] * x - k[3] * y + x2; x2 = k[2] * x - k[4] * y; d[i] = y; } return d; }
/** Hüllkurve aus Stützpunkten [[Sekunde, Wert]…] auf d legen, dazwischen gerade */
export function huelle(d, sr, P) { let j = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; while (j < P.length - 2 && t >= P[j + 1][0]) j++; const [a, x] = P[j], [b, y] = P[Math.min(P.length - 1, j + 1)]; d[i] *= b > a ? x + (y - x) * klemm((t - a) / (b - a), 0, 1) : y; } return d; }
/** Weiche Enden gegen Knacksen */
export function enden(d, sr, an = 0.002, aus = 0.03) { const a = Math.round(an * sr), z = Math.round(aus * sr), n = d.length; for (let i = 0; i < a && i < n; i++) d[i] *= i / a; for (let i = 0; i < z && i < n; i++) d[n - 1 - i] *= i / z; return d; }
export function spitze(d) { let m = 0; for (let i = 0; i < d.length; i++) { const a = d[i] < 0 ? -d[i] : d[i]; if (a > m) m = a; } return m; }
export const mal = (d, k) => { for (let i = 0; i < d.length; i++) d[i] *= k; return d; };

// ── Schnelle Umwandlung in Teiltöne und zurück
const DREH = new Map();
function dreh(n) { let T = DREH.get(n); if (T) return T; const c = new Float64Array(n / 2), s = new Float64Array(n / 2), v = new Uint32Array(n); for (let i = 0; i < n / 2; i++) { c[i] = Math.cos((TAU * i) / n); s[i] = -Math.sin((TAU * i) / n); } for (let i = 0, j = 0; i < n; i++) { v[i] = j; let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; } T = { c, s, v }; DREH.set(n, T); return T; }
export function fft(re, im, zurueck = false) {
  const n = re.length, { c, s, v } = dreh(n); for (let i = 0; i < n; i++) { const j = v[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let l = 2; l <= n; l <<= 1) { const h = l >> 1, z = n / l; for (let k = 0, q = 0; k < h; k++, q += z) { const wr = c[q], wi = zurueck ? -s[q] : s[q]; for (let i = k; i < n; i += l) { const p = i + h, xr = re[p] * wr - im[p] * wi, xi = re[p] * wi + im[p] * wr; re[p] = re[i] - xr; im[p] = im[i] - xi; re[i] += xr; im[i] += xi; } } }
  if (zurueck) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
/** Faltet links und rechts zugleich mit einer Raumantwort und zählt das Ergebnis zu [ol, or] dazu */
export function falte(L, R, hl, hr, ol, or, k = 1) {
  const m = Math.max(hl.length, hr.length); let n = 4096; while (n < m * 2) n <<= 1; const B = n - m, Hr = new Float64Array(n), Hi = new Float64Array(n), re = new Float64Array(n), im = new Float64Array(n); Hr.set(hl); Hi.set(hr); fft(Hr, Hi);
  for (let p = 0; p < L.length; p += B) {
    re.fill(0); im.fill(0); const e = Math.min(B, L.length - p); let still = true; for (let i = 0; i < e; i++) { re[i] = L[p + i]; im[i] = R[p + i]; if (still && (re[i] || im[i])) still = false; } if (still) continue; fft(re, im);
    for (let i = 0; i <= n / 2; i++) { const j = (n - i) & (n - 1), ar = (re[i] + re[j]) / 2, ai = (im[i] - im[j]) / 2, br = (im[i] + im[j]) / 2, bi = (re[j] - re[i]) / 2, cr = (Hr[i] + Hr[j]) / 2, ci = (Hi[i] - Hi[j]) / 2, dr = (Hi[i] + Hi[j]) / 2, di = (Hr[j] - Hr[i]) / 2, xr = ar * cr - ai * ci, xi = ar * ci + ai * cr, yr = br * dr - bi * di, yi = br * di + bi * dr; re[i] = xr - yi; im[i] = xi + yr; if (j !== i) { re[j] = xr + yi; im[j] = yr - xi; } }
    fft(re, im, true); const z = Math.min(n, ol.length - p); for (let i = 0; i < z; i++) { ol[p + i] += k * re[i]; or[p + i] += k * im[i]; }
  }
}

// ── Lautheit nach dem Gehör (BS.1770): So laut wirkt es, nicht so laut ist es
const K1 = (sr) => { const K = Math.tan((Math.PI * 1681.974450955533) / sr), Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, Q = 0.7071752369554196, a = 1 + K / Q + K * K; return [(Vh + (Vb * K) / Q + K * K) / a, (2 * (K * K - Vh)) / a, (Vh - (Vb * K) / Q + K * K) / a, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a]; };
const K2 = (sr) => { const K = Math.tan((Math.PI * 38.13547087602444) / sr), Q = 0.5003270373238773, a = 1 + K / Q + K * K; return [1 / a, -2 / a, 1 / a, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a]; };
/** Lautheit in Blöcken von 400 ms (alle 100 ms). @returns {Float64Array} mittlere Quadrate */
export function bloecke(Z, sr) { const n = Z[0].length, h = Math.round(sr * 0.1), N = Math.max(1, Math.ceil(n / h)), S = new Float64Array(N); for (const d of Z) { const x = siebe(siebe(Float32Array.from(d), K1(sr)), K2(sr)); for (let i = 0; i < n; i++) S[(i / h) | 0] += x[i] * x[i]; } const M = new Float64Array(Math.max(1, N - 3)); for (let i = 0; i < M.length; i++) { let s = 0; for (let j = 0; j < 4 && i + j < N; j++) s += S[i + j]; M[i] = s / (4 * h); } return M; }
const lk = (x) => -0.691 + 10 * Math.log10(x + 1e-12);
/** Lautheit des Ganzen in LUFS, mit Tor gegen Stille. Z: [links, rechts] oder [mono] */
export function lufs(Z, sr) { const M = bloecke(Z.length === 1 ? [Z[0], Z[0]] : Z, sr), A = M.filter((x) => lk(x) > -70); if (!A.length) return -90; const g = lk(A.reduce((s, x) => s + x, 0) / A.length) - 10, B = A.filter((x) => lk(x) > g); return lk(B.reduce((s, x) => s + x, 0) / Math.max(1, B.length)); }
/** Lautester Augenblick (400 ms) in LUFS */
export function lautest(Z, sr) { let m = 0; for (const x of bloecke(Z.length === 1 ? [Z[0], Z[0]] : Z, sr)) if (x > m) m = x; return lk(m); }

// ── Räume: errechnete Antworten, keine Messungen
/**
 * Wie ein Raum antwortet. o: { t: Nachhall in Sekunden bei mittleren Tönen, tief, hoch: Faktoren für tiefe und hohe, vor: Vorlauf (s),
 * masse: [Breite, Höhe, Länge] in Metern für die ersten Rückwürfe, wand: wie viel eine Wand zurückwirft, hell: Hz, ab denen sie schluckt,
 * dicht: Sekunden bis der Hall dicht ist, flatter: [Sekunden, Stärke], echo: [Sekunden, Stärke], spaet: Pegel des Nachhalls }
 * @returns {[Float32Array, Float32Array]} links, rechts; auf gleiche Kraft gebracht
 */
export function raumantwort(sr, o, seed = 1) {
  const { t = 1.2, tief = 1.1, hoch = 0.45, vor = 0.008, masse = null, wand = 0.8, hell = 5200, dicht = 0.03, flatter = null, echo = null, spaet = 1, breit = 1 } = o, n = Math.ceil(sr * (vor + t * Math.max(1, tief) * 1.02 + (echo ? echo[0] : 0) + 0.05)), r = rng(seed * 7919 + 13), aus = [new Float32Array(n), new Float32Array(n)], V = Math.floor(vor * sr);
  // Nachhall: Rauschen in vier Bändern, jedes klingt für sich ab
  const T = [t * tief, t, t * Math.sqrt(hoch), t * hoch], kl = 1 - Math.exp((-TAU * 220) / sr), km = 1 - Math.exp((-TAU * 1300) / sr), kh = 1 - Math.exp((-TAU * hell) / sr), D = T.map((x) => Math.exp(-6.9078 / (x * sr))), M = rauschen(n, r);
  for (let c = 0; c < 2; c++) { const d = aus[c]; let a = 0, b = 0, e = 0, g0 = 1, g1 = 1, g2 = 1, g3 = 1; for (let i = V; i < n; i++) { const u = r() * 2 - 1, x = u * (0.55 + 0.45 * breit) + M[i] * 0.6 * (1 - 0.8 * breit); a += kl * (x - a); b += km * (x - b); e += kh * (x - e); const q = (i - V) / sr, an = q < dicht ? (q / dicht) ** 1.5 : 1; d[i] = spaet * 0.32 * an * (a * 2.2 * g0 + (b - a) * 1.25 * g1 + (e - b) * g2 + (x - e) * 0.5 * g3); g0 *= D[0]; g1 *= D[1]; g2 *= D[2]; g3 *= D[3]; } }
  // Erste Rückwürfe: Spiegelbilder der Quelle an den sechs Wänden, bis zur vierten Ordnung
  if (masse) { const [X, Y, Z] = masse, ohr = [X * 0.44, Math.min(1.6, Y * 0.6), Z * 0.38], q = [X * 0.61, Math.min(1.5, Y * 0.55), Z * 0.66], d0 = Math.hypot(ohr[0] - q[0], ohr[1] - q[1], ohr[2] - q[2]); for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) for (let k = -4; k <= 4; k++) { const N = Math.abs(i) + Math.abs(j) + Math.abs(k); if (!N || N > 4) continue; const p = [i & 1 ? (i + 1) * X - q[0] : i * X + q[0], j & 1 ? (j + 1) * Y - q[1] : j * Y + q[1], k & 1 ? (k + 1) * Z - q[2] : k * Z + q[2]], w = wand ** N; for (let c = 0; c < 2; c++) { const l = Math.hypot(p[0] - ohr[0] - (c ? 0.09 : -0.09), p[1] - ohr[1], p[2] - ohr[2]), s = p[0] - ohr[0], u = ((l - d0) / 343) * sr + V * 0.6, h = Math.floor(u), f = u - h, g = (1.5 * w * d0) / l * (1 + (c ? 0.35 : -0.35) * klemm(s / l * 1.6, -1, 1)); if (h > 1 && h < n - 3) { const z = Math.min(0.45, 0.14 * N); aus[c][h - 1] += g * z * 0.5; aus[c][h] += g * (1 - f) * (1 - z); aus[c][h + 1] += g * (f * (1 - z) + z * 0.5); } } } }
  if (flatter) for (let c = 0; c < 2; c++) for (let k = 1; k < 40; k++) { const i = Math.floor((vor + k * flatter[0] * (c ? 1.013 : 1)) * sr); if (i < n - 1) { const g = flatter[1] * 0.82 ** k * (k & 1 ? 1 : -0.9); aus[c][i] += g * 0.7; aus[c][i + 1] += g * 0.3; } }
  if (echo) for (let c = 0; c < 2; c++) { const d = aus[c], v = Math.floor(echo[0] * (c ? 1.07 : 1) * sr); let e = 0; for (let i = n - 1; i >= v; i--) { e += 0.22 * (d[i - v] - e); d[i] += e * echo[1]; } }
  let e = 0; for (const d of aus) { enden(d, sr, 0, 0.04); siebe(d, biquad('hoch', 55, 0.7, sr)); for (const x of d) e += x * x; } const g = 1 / Math.sqrt(e / 2 + 1e-9); for (const d of aus) mal(d, g); return aus;
}
