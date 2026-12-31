// Nachbearbeitung der Stimmen: gleich laut für alle, weiche Zischlaute, saubere Enden – und zwei Verwandlungen:
// das Flüstern (Kehle ohne Stimmbänder) und die tiefe Stimme des Ersten (mehrere Leiber in einem Mund).
//
// Reine Rechnung auf Zahlenfeldern: läuft in der Sprechwerkstatt (werk.js) und in den Prüfungen.

const TAU = Math.PI * 2, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
function filter(art, f, q, sr, dB = 0) { const w = (TAU * Math.min(f, sr * 0.48)) / sr, c = Math.cos(w), l = Math.sin(w) / (2 * q), A = 10 ** (dB / 40); let b0, b1, b2, a0 = 1 + l, a1 = -2 * c, a2 = 1 - l; if (art === 'tief') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (art === 'hoch') { b1 = -(1 + c); b0 = b2 = -b1 / 2; } else if (art === 'band') { b0 = l; b1 = 0; b2 = -l; } else { b0 = 1 + l * A; b1 = a1; b2 = 1 - l * A; a0 = 1 + l / A; a2 = 1 - l / A; } return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0]; }
export function siebe(d, [b0, b1, b2, a1, a2], neu = false) { const o = neu ? new Float32Array(d.length) : d; let x1 = 0, x2 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + x1; x1 = b1 * x - a1 * y + x2; x2 = b2 * x - a2 * y; o[i] = y; } return o; }

// ── Lautheit nach dem Gehör (BS.1770): 400-ms-Fenster, Stille zählt nicht mit
export function lautheit(a, sr) {
  const K = Math.tan((Math.PI * 1681.974450955533) / sr), V = 10 ** (3.999843853973347 / 20), B = V ** 0.4996667741545416, Q = 0.7071752369554196, n = 1 + K / Q + K * K, k = Math.tan((Math.PI * 38.13547087602444) / sr), q = 0.5003270373238773, m = 1 + k / q + k * k, x = siebe(siebe(a, [(V + (B * K) / Q + K * K) / n, (2 * (K * K - V)) / n, (V - (B * K) / Q + K * K) / n, (2 * (K * K - 1)) / n, (1 - K / Q + K * K) / n], true), [1 / m, -2 / m, 1 / m, (2 * (k * k - 1)) / m, (1 - k / q + k * k) / m]);
  const h = Math.round(sr * 0.1), S = []; for (let p = 0; p < x.length; p += h) { let s = 0; const e = Math.min(x.length, p + h); for (let i = p; i < e; i++) s += x[i] * x[i]; S.push(s / h); } const M = []; for (let i = 0; i < Math.max(1, S.length - 3); i++) { let s = 0, c = 0; for (let j = i; j < Math.min(S.length, i + 4); j++) { s += S[j]; c++; } M.push((2 * s) / Math.max(c, 1)); } const lk = (z) => -0.691 + 10 * Math.log10(z + 1e-12), mw = (L) => L.reduce((p, z) => p + z, 0) / Math.max(1, L.length), A = M.filter((z) => lk(z) > -70); if (!A.length) return -90; const g = lk(mw(A)) - 10; return lk(mw(A.filter((z) => lk(z) > g)));       // zweifach, weil die Stimme aus beiden Lautsprechern kommt
}
/** Dumpfe Aufnahmen aufhellen: dort, wo man Mitlaute versteht (um 2,7 kHz), heraus; der Topfklang um 320 Hz etwas zurück */
export const heller = (a, sr, dB) => siebe(siebe(a, filter('glocke', 2700, 0.6, sr, dB)), filter('glocke', 320, 0.8, sr, -0.4 * dB));
/** Zischlaute zähmen: Wo es über 5 kHz lauter ist als darunter, geht nur dieser Teil zurück */
export function sanft(a, sr, grenze = 0.6) { if (sr < 15000) return a; const f = Math.min(5200, sr * 0.3), T = filter('tief', f, 0.7071, sr), H = filter('hoch', f, 0.7071, sr), t = siebe(siebe(a, T, true), T), h = siebe(siebe(a, H, true), H), an = 1 - Math.exp(-1 / (0.002 * sr)), ab = 1 - Math.exp(-1 / (0.03 * sr)); let eh = 0, eg = 0, g = 1; for (let i = 0; i < a.length; i++) { const x = Math.abs(h[i]), y = Math.abs(a[i]); eh += (x - eh) * (x > eh ? an : ab); eg += (y - eg) * (y > eg ? an : ab); const r = eg > 1e-4 ? eh / eg : 0, z = r > grenze ? Math.max(0.35, grenze / r) : 1; g += (z - g) * (z < g ? an : ab); a[i] = t[i] + h[i] * g; } return a; }          // beide Hälften zusammen ergeben wieder das Ganze (Linkwitz-Riley), darum hört man die Naht nicht
/** Stille am Rand weg, gleiche Lautheit für alle, weiche Enden, nie übersteuert */
export function putze(a, sr, ziel = -18, { vor = 0.02, nach = 0.06 } = {}) {
  const st = Math.round(sr * 0.01); let i0 = 0, i1 = a.length, mx = 0; for (const x of a) { const y = x < 0 ? -x : x; if (y > mx) mx = y; } if (mx < 1e-5) return new Float32Array(Math.round(sr * 0.1)); const th = mx * 0.018; while (i0 < i1 - st && Math.abs(a[i0]) < th) i0 += st >> 1; while (i1 > i0 + st && Math.abs(a[i1 - 1]) < th) i1 -= st >> 1; i0 = Math.max(0, i0 - Math.round(vor * sr)); i1 = Math.min(a.length, i1 + Math.round(nach * sr)); const b = a.slice(i0, i1); let g = 0; for (const x of b) g += x; g /= b.length; for (let i = 0; i < b.length; i++) b[i] = ((b[i] - g) * 0.5) / mx;
  const k = 10 ** ((ziel - lautheit(b, sr)) / 20), r = Math.min(st, b.length >> 1), z = Math.min(r * 5, b.length >> 1); for (let i = 0; i < b.length; i++) { const x = b[i] * k, y = Math.abs(x); b[i] = (y < 0.6 ? x : Math.sign(x) * (0.6 + 0.29 * Math.tanh((y - 0.6) / 0.29))) * Math.min(1, i / r, (b.length - 1 - i) / z); } b.ab = i0; /* so viele Werte sind vorn weggefallen, für die Mundbewegung */ return b;
}

// ── Zeit und Höhe
/** Dehnt (f > 1) oder rafft (f < 1) die Zeit, ohne die Höhe zu ändern: kurze Stücke, die an ähnlichen Stellen aneinandergelegt werden */
export function dehne(a, sr, f) {
  if (Math.abs(f - 1) < 0.01) return a; const W = Math.round(sr * 0.032) & ~1, H = W >> 1, S = Math.round(sr * 0.009), n = Math.ceil((a.length * f) / H), o = new Float32Array(n * H + W), w = Float32Array.from({ length: W }, (_, i) => 0.5 - 0.5 * Math.cos((TAU * i) / W)); let p = 0; for (let k = 0; k < n; k++) { const z = Math.round((k * H) / f); let q = z; if (k) { const ref = p + H; let b = -1e9; for (let d = -S; d <= S; d += 2) { const c = z + d; if (c < 0 || c + H >= a.length || ref + H >= a.length) continue; let s = 0, e = 1e-6; for (let i = 0; i < H; i += 4) { s += a[ref + i] * a[c + i]; e += a[c + i] * a[c + i]; } s /= Math.sqrt(e); if (s > b) { b = s; q = c; } } } for (let i = 0; i < W; i++) { const x = q + i; if (x >= 0 && x < a.length) o[k * H + i] += a[x] * w[i]; } p = q; } return o.subarray(0, Math.round(a.length * f));
}
/** Liest mit anderer Geschwindigkeit: tiefer und länger (r < 1) oder höher und kürzer */
export function lies(a, r) { const n = Math.floor((a.length - 3) / r), o = new Float32Array(Math.max(1, n)); for (let i = 0; i < n; i++) { const p = i * r, q = p | 0, u = p - q, x0 = a[q - 1] || 0, x1 = a[q], x2 = a[q + 1], x3 = a[q + 2]; o[i] = x1 + 0.5 * u * (x2 - x0 + u * (2 * x0 - 5 * x1 + 4 * x2 - x3 + u * (3 * (x1 - x2) + x3 - x0))); } return o; }
/** Höhe ändern, Dauer behalten */
export const hoehe = (a, sr, r) => lies(dehne(a, sr, r), r);

// ── Flüstern: Der Klang der Laute bleibt, nur die Stimmbänder schweigen. Dazu wird aus kurzen Stücken das Spektrum geglättet und die Schwingung durch Rauschen ersetzt
const N = 512, HOP = 128, fenster = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((TAU * i) / N));
function fft(re, im, inv) { for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let l = 2; l <= N; l <<= 1) { const a = ((inv ? 2 : -2) * Math.PI) / l, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < N; i += l) { let cr = 1, ci = 0; for (let k = 0; k < l / 2; k++) { const p = i + k, q = p + l / 2, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } }
/** @param {number} form Hohlräume größer (< 1) oder kleiner (> 1) */
export function fluestern(a, sr, rnd = Math.random, form = 1) {
  const out = new Float32Array(a.length + N), re = new Float32Array(N), im = new Float32Array(N), m = new Float32Array(N / 2 + 1), g = new Float32Array(N / 2 + 1), f = sr / N, B = Math.max(2, Math.round(190 / f)); for (let p = -N + HOP; p < a.length; p += HOP) {
    for (let i = 0; i < N; i++) { const q = p + i; re[i] = q >= 0 && q < a.length ? a[q] * fenster[i] : 0; im[i] = 0; } fft(re, im); for (let i = 0; i <= N / 2; i++) m[i] = Math.hypot(re[i], im[i]);
    for (let i = 0; i <= N / 2; i++) { let s = 0, n = 0; for (let j = -B; j <= B; j++) { const q = i + j; if (q >= 0 && q <= N / 2) { s += m[q]; n++; } } const h = i * f; g[i] = (s / n) * Math.min(1, h / 650) * (h > 2300 ? 1.75 : h > 1100 ? 1.35 : 1); }
    for (let i = 0; i <= N / 2; i++) { const q = i / form, k = q | 0, x = k < N / 2 ? g[k] + (g[k + 1] - g[k]) * (q - k) : 0, w = rnd() * TAU; re[i] = x * Math.cos(w); im[i] = x * Math.sin(w); if (i && i < N / 2) { re[N - i] = re[i]; im[N - i] = -im[i]; } } fft(re, im, true); for (let i = 0; i < N; i++) { const q = p + i; if (q >= 0) out[q] += (re[i] / N) * fenster[i] * (HOP / N) * 2.7; }
  } return out.subarray(0, a.length);
}
/** Ein Atemzug vor dem ersten Wort */
function atemzug(s, sr, rnd) { const d = new Float32Array(Math.round(s * sr)); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; const a = siebe(d, filter('band', 1700, 0.8, sr), true), b = siebe(d, filter('band', 3600, 1.1, sr)); for (let i = 0; i < d.length; i++) { const u = i / d.length; d[i] = (a[i] + 0.6 * b[i]) * Math.sin(Math.PI * u ** 1.6) ** 1.5 * 0.12; } return d; }
/**
 * Das Flüstern der Tiefe: erst zieht jemand Luft ein. Dann spricht es – und eine zweite, größere Kehle spricht einen Lidschlag später dasselbe.
 * @param {boolean} echt ist die Aufnahme schon geflüstert (Thorsten kann das)?
 */
export function unheimlich(a, sr, { echt = false, rnd = Math.random } = {}) { const w = echt ? a : fluestern(a, sr, rnd), z = fluestern(a, sr, rnd, 0.84), v = Math.round(0.42 * sr), d = Math.round(0.052 * sr), o = new Float32Array(v + a.length + d + Math.round(0.35 * sr)); const e = (x) => { let s = 0; for (const y of x) s += y * y; return Math.sqrt(s / x.length) + 1e-6; }, k = (0.5 * e(w)) / e(z), q = 0.09 / e(w); siebe(z, filter('tief', 3000, 0.7, sr)); atemzug(0.4, sr, rnd).forEach((x, i) => { o[i] += x * 0.75; }); for (let i = 0; i < a.length; i++) { o[v + i] += w[i] * q; const j = v + i + d; if (j < o.length) o[j] += z[i] * k * q; } const n = o.length - v - a.length; for (let i = 0; i < n; i++) { const u = i / n; o[v + a.length + i] += (rnd() * 2 - 1) * 0.006 * (1 - u) ** 2; } return siebe(o, filter('hoch', 150, 0.7, sr)); }

// ── Grundton senken, ohne die Laute zu verschieben: jede Schwingung der Stimmbänder wird einzeln ausgeschnitten und in größerem Abstand wieder hingelegt
function grundton(a, sr, lo = 65, hi = 320) {
  const D = Math.max(1, Math.round(sr / 5600)), s = sr / D, n = Math.floor(a.length / D), b = new Float32Array(n); for (let i = 0; i < n; i++) { let x = 0; for (let j = 0; j < D; j++) x += a[i * D + j]; b[i] = x / D; }
  const H = Math.round(s * 0.01), W = Math.round(s * 0.032), p0 = Math.floor(s / hi), p1 = Math.ceil(s / lo), T = [], E = [], C = new Float32Array(p1 + 2); let mx = 0, alt = 0; for (let p = 0; p + W + p1 < n; p += H) { let e = 0; for (let i = 0; i < W; i++) e += b[p + i] ** 2; E.push(e); if (e > mx) mx = e; }
  for (let f = 0; f < E.length; f++) { const p = f * H; if (E[f] < mx * 2e-4) { T.push(0); alt = 0; continue; } let best = 0, k = p0; for (let l = p0; l <= p1; l++) { let c = 0, e = 1e-9; for (let i = 0; i < W; i++) { c += b[p + i] * b[p + i + l]; e += b[p + i + l] ** 2; } C[l] = c / Math.sqrt(e * E[f]); const g = C[l] - 0.0006 * l + (alt && Math.abs(l / alt - 1) < 0.18 ? 0.08 : 0); if (g > best) { best = g; k = l; } } if (C[k] > 0.55) { const x0 = C[k - 1], x2 = C[k + 1], u = (x0 - x2) / (2 * (x0 - 2 * C[k] + x2) || 1); T.push((k + (Math.abs(u) < 1 ? u : 0)) * D); alt = k; } else { T.push(0); alt = 0; } }
  for (let i = 1; i < T.length - 1; i++) if (!T[i - 1] === !T[i + 1]) T[i] = [T[i - 1], T[i], T[i + 1]].sort((x, y) => x - y)[1]; return { T, H: H * D };
}
/** Eine Marke je Schwingung, immer an derselben Stelle: [Ort, Länge, stimmhaft] */
export function marken(a, sr) {
  const { T, H } = grundton(a, sr), M = [], U = Math.round(sr * 0.006); let i = 0, v = 0; while (i < a.length) { const P = T[Math.min(T.length - 1, Math.floor(i / H))] || 0; if (!P) { M.push([i, U, 0]); i += U; v = 0; continue; } const z = v ? i : i + (P >> 1), w = Math.round(P * (v ? 0.16 : 0.5)); let b = -1e9, k = z; for (let j = Math.max(0, z - w); j <= z + w && j < a.length; j++) { const g = v ? a[j] * (1 - 0.5 * ((j - z) / (w + 1)) ** 2) : a[j]; if (g > b) { b = g; k = j; } } if (M.length && k <= M[M.length - 1][0]) k = M[M.length - 1][0] + Math.round(P * 0.6); M.push([k, P, 1]); i = k + Math.round(P); v = 1; } return M;
}
/** @param {number} r 0.72: gut eine Quarte tiefer, 0.5: eine Oktave */
export function tiefer(a, sr, r, M = marken(a, sr)) { const o = new Float32Array(a.length); let t = 0, m = 0; while (t < a.length && M.length) { while (m < M.length - 1 && Math.abs(M[m + 1][0] - t) <= Math.abs(M[m][0] - t)) m++; const [c, P, v] = M[m], W = Math.round(P * (v ? klemm(0.5 + 0.5 / r, 1, 1.25) : 1)), z = Math.round(t); for (let i = -W; i <= W; i++) { const q = c + i, y = z + i; if (q >= 0 && q < a.length && y >= 0 && y < a.length) o[y] += a[q] * (0.5 + 0.5 * Math.cos((Math.PI * i) / W)); } t += v ? P / r : P; } return o; }

/**
 * Die Stimme des Ersten. Drei Leiber sagen im selben Atem dasselbe: der eigentliche, tief und deutlich; einer eine Oktave darunter, mehr zu
 * spüren als zu hören; ein Zweiter knapp daneben – und darüber ein Hauch. Nur der Grundton sinkt weit; der Mund wird bloß etwas größer
 * (KOPF), sonst versteht man ihn nicht. Alle drei hängen an denselben Marken, darum verschmiert nichts.
 * @param {number} r Höhe (0.72: sehr tief) @param {number} k wie stark geschichtet, 0…1
 */
export const KOPF = 0.92;
export function maechtig(a, sr, r = 0.74, k = 0.6, rnd = Math.random) {
  const b = heller(lies(a, KOPF), sr, 6); const q = Math.max(0.5, r / KOPF), M = marken(b, sr), A = tiefer(b, sr, q, M), n = A.length + Math.round(0.12 * sr), o = new Float32Array(n), zu = (x, g, v = 0) => { const p = Math.round(v * sr); for (let i = 0; i < x.length && p + i < n; i++) o[p + i] += x[i] * g; };
  zu(A, 1); zu(siebe(siebe(tiefer(b, sr, q * 0.5, M), filter('tief', 700, 0.7, sr)), filter('hoch', 36, 0.7, sr)), 0.8 * k); zu(siebe(tiefer(b, sr, q * 0.94, M), filter('tief', 1600, 0.7, sr)), 0.52 * k, 0.009); zu(siebe(fluestern(A, sr, rnd, 0.95), filter('hoch', 900, 0.7, sr)), 0.24 * k, 0.004);
  siebe(o, filter('glocke', 120, 0.9, sr, 2.5)); let e = 0; for (const x of o) e += x * x; e = Math.sqrt(e / n) + 1e-6; const g = 0.2 / e; for (let i = 0; i < n; i++) o[i] = Math.tanh(o[i] * g * 1.3) / 1.3; return o;
}
