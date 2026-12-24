// Bereich „klang“: Das Erbgut ist ein Programm, das Abtastwert für Abtastwert eine Schwingung ausrechnet. Es bekommt den
// laufenden Winkel des Grundtons, die Zeit, ein Rauschen und vier Speicherzellen (damit lassen sich Filter und
// Rückkopplungen bauen) und liefert einen Wert. Gerechnet wird offline in Puffer, nie im Klangfaden.
//
// Hart sind nur die Verträge zum Schutz der Ohren: Spitze höchstens −3 dBFS, kein Gleichanteil, weiches Ein- und
// Ausblenden (keine Knackser), und wer mehr als zwei Hundertstel seiner Kraft oberhalb von 8 kHz hat, wird abgelehnt.

import { makeSig, compile } from '../lang.js';
import { rng } from '../../core/math.js';

export const KLANG = makeSig({
  name: 'klang', mem: 4,
  in: [{ n: 'w', lo: 0, hi: 4e6 }, { n: 't', lo: 0, hi: 30 }, { n: 'e', lo: 0, hi: 1 }, { n: 'r', lo: -1, hi: 1 }, { n: 'f', lo: 0, hi: 1 }],      // Winkel des Grundtons, Sekunden, Anteil der Dauer, Rauschen, Tonhöhe
  out: [{ n: 'ton', lo: -1, hi: 1 }],
});
export const KLANG_GERM = 'ton = 0.6 * sin(w) * exp(-3 * t)';
export const PEAK = 0.7079;                                                              // −3 dBFS

/** Rechnet einen Klang. @returns {Float32Array} höchstens −3 dBFS laut, ohne Gleichanteil, mit weichen Enden */
export function render(prog, sampleRate = 44100, seconds = 2, freq = 220, seed = 1) {
  const n = Math.max(64, Math.min(sampleRate * 30, Math.round(sampleRate * seconds))), out = new Float32Array(n), f = prog.fn || (prog.fn = compile(prog)), I = new Float64Array(5), O = new Float64Array(1), M = new Float64Array(4), rnd = rng(seed);
  const dw = (6.283185307179586 * freq) / sampleRate, dt = 1 / sampleRate, fade = Math.min(n >> 2, Math.round(sampleRate * 0.006)), tail = Math.min(n >> 2, Math.round(sampleRate * 0.03));
  // Tiefpass vierter Ordnung bei 6,5 kHz: Gehörschutz für jede Tonhöhe, nicht nur für die, bei der das Ohr der Schule gemessen hat
  const k = Math.tan((Math.PI * Math.min(6500, sampleRate * 0.45)) / sampleRate), a0 = 1 / (1 + 1.4142 * k + k * k), b0 = k * k * a0, a1 = 2 * (k * k - 1) * a0, a2 = (1 - 1.4142 * k + k * k) * a0, hp = 1 - 6.2832 * 24 / sampleRate;
  I[4] = Math.min(1, Math.max(0, Math.log2(freq / 55) / 6));
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0, v1 = 0, v2 = 0, dc = 0, last = 0, peak = 1e-9;
  for (let i = 0; i < n; i++) {
    I[0] = i * dw; I[1] = i * dt; I[2] = i / n; I[3] = rnd() * 2 - 1;
    f(I, M, O);
    const x = O[0], y = b0 * x + 2 * b0 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y;
    const w = b0 * (y + 2 * u1 + u2) - a1 * v1 - a2 * v2; u2 = u1; u1 = y; v2 = v1; v1 = w;
    dc = hp * (dc + w - last); last = w;
    const v = dc * (i < fade ? i / fade : 1) * (i > n - tail ? (n - i) / tail : 1);
    out[i] = v; if (v > peak) peak = v; else if (-v > peak) peak = -v;
  }
  if (peak > PEAK) { const g = PEAK / peak; for (let i = 0; i < n; i++) out[i] *= g; }
  return out;
}

// ── Messen
export const KLANG_SIGHT = ['zentrum', 'breite', 'rauheit', 'harmonie', 'anschlag', 'ausklang', 'bewegung', 'rausch', 'atem', 'neigung', 'laut', 'ziehen'];
const FN = 1024, re = new Float64Array(FN), im = new Float64Array(FN), win = Float64Array.from({ length: FN }, (_, i) => 0.5 - 0.5 * Math.cos((6.283185307 * i) / FN)), SR = 22050;
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -6.283185307179586 / len, wr = Math.cos(a), wi = Math.sin(a), h = len >> 1; for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < h; k++) { const p = i + k, q = p + h, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}
const HOP = 1536, FR = 18, spec = new Float64Array(FR * (FN / 2)), env = new Float64Array(200);

/** Misst einen Klang (1,3 s bei 22 kHz). @returns {boolean} false: Vertrag verletzt (stumm oder zu schrill) */
export function hear(prog, F, freq = 220) {
  F.fill(0);
  const s = render(prog, SR, (HOP * FR + FN) / SR, freq, 5), n = s.length, B = FN / 2;
  let rms = 0, pk = 0; for (let i = 0; i < n; i++) { rms += s[i] * s[i]; pk = Math.max(pk, Math.abs(s[i])); }
  rms = Math.sqrt(rms / n); if (pk < 0.01 || rms < 0.002) return false;
  const seg = Math.floor(n / env.length); let em = 0, ei = 0;
  for (let k = 0; k < env.length; k++) { let e = 0; for (let i = k * seg; i < (k + 1) * seg; i++) e += s[i] * s[i]; env[k] = Math.sqrt(e / seg); if (env[k] > em) { em = env[k]; ei = k; } }
  let att = 0; while (att < env.length && env[att] < em * 0.7) att++;
  const avg = new Float64Array(B); let flux = 0, total = 0, cs = 0, c0 = 0, c1 = 0;
  for (let f = 0; f < FR; f++) {
    for (let i = 0; i < FN; i++) { re[i] = s[f * HOP + i] * win[i]; im[i] = 0; }
    fft(re, im);
    let sum = 1e-12, cen = 0; for (let b = 1; b < B; b++) { const p = Math.sqrt(re[b] * re[b] + im[b] * im[b]); spec[f * B + b] = p; sum += p; cen += p * b; avg[b] += p * p; }
    total += sum; cs += cen; if (f === 1) c0 = cen / sum; if (f === (FR >> 1)) c1 = cen / sum;
    if (f) { let d = 0, q = 1e-9; for (let b = 1; b < B; b++) { d += Math.abs(spec[f * B + b] - spec[(f - 1) * B + b]); q += spec[f * B + b] + spec[(f - 1) * B + b]; } flux += d / q; }
  }
  let e = 1e-15, hi = 0, gm = 0, sp = 0; const cut = Math.floor((8000 / SR) * FN), mb = cs / total;
  for (let b = 1; b < B; b++) { e += avg[b]; if (b >= cut) hi += avg[b]; }
  if (hi / e > 0.02) return false;
  for (let b = 1; b < B; b++) { gm += Math.log(avg[b] / e + 1e-9); sp += avg[b] * (b - mb) ** 2; }
  // Teiltöne: die stärksten Spitzen, ihre Rauheit untereinander (Plomp und Levelt) und ihr Abstand zur Obertonreihe
  const pks = []; for (let b = 2; b < B - 2; b++) if (avg[b] > avg[b - 1] && avg[b] >= avg[b + 1] && avg[b] > e * 1e-4) pks.push([b, Math.sqrt(avg[b])]);
  pks.sort((a, b) => b[1] - a[1]); const top = pks.slice(0, 12); let rough = 0, ws = 1e-9, har = 0, hs = 1e-9;
  for (let i = 0; i < top.length; i++) { const fi = (top[i][0] * SR) / FN, m = fi / freq; har += top[i][1] * Math.max(0, 1 - Math.abs(m - Math.round(m)) * 5) * (m > 0.6 ? 1 : 0.5); hs += top[i][1]; for (let j = i + 1; j < top.length; j++) { const fj = (top[j][0] * SR) / FN, lo = Math.min(fi, fj), d = Math.abs(fi - fj) / (0.021 * lo + 19), a = Math.min(top[i][1], top[j][1]); rough += a * Math.max(0, Math.exp(-3.5 * d) - Math.exp(-5.75 * d)) * 5; ws += a; } }
  let mod = 0; for (let k = 3; k < env.length - 3; k++) mod += Math.abs(env[k + 3] - 2 * env[k] + env[k - 3]);
  let sx = 0, sy = 0, sxy = 0, sxx = 0, c = 0; for (let b = 2; b < cut; b = Math.ceil(b * 1.25)) { const x = Math.log2(b), y = Math.log2(avg[b] / e + 1e-9); sx += x; sy += y; sxy += x * y; sxx += x * x; c++; }
  let late = 0, early = 1e-9; for (let k = 0; k < env.length; k++) { if (k < env.length * 0.4) early += env[k]; else if (k > env.length * 0.7) late += env[k]; }
  F[0] = Math.log2((mb * SR) / FN / freq + 0.05); F[1] = Math.log2(1 + Math.sqrt(sp / e)); F[2] = rough / ws; F[3] = har / hs; F[4] = Math.log(1 + att); F[5] = Math.log(0.01 + late / early); F[6] = flux / (FR - 1); F[7] = Math.exp(gm / (B - 1)) * B;
  F[8] = mod / (em * env.length); F[9] = c > 2 ? (c * sxy - sx * sy) / (c * sxx - sx * sx) : 0; F[10] = rms / pk; F[11] = Math.log2((c1 + 0.5) / (c0 + 0.5));
  return true;
}
/** Welche Rolle ein Klang in der Welt spielen kann – aus seinen Messwerten, nicht aus seinem Geschmack. */
export function role(F) {
  if (F[7] > 0.12 || (F[3] < 0.25 && F[7] > 0.05)) return 'wasser';
  if (F[5] > -1.4 && F[0] < 1.6) return 'grund';
  if (F[3] > 0.55 && Math.abs(F[11]) < 0.8) return 'stimme';
  return 'wesen';
}
export const KLANG_TASTES = [
  ['Glocke', 'note = 0.45 * harmonie - 0.45 * rauheit - 0.25 * ausklang + 0.2 * breite - 0.2 * rausch + 0.25 * neu'],
  ['Hauch', 'note = 0.35 * anschlag + 0.3 * atem - 0.3 * rauheit - 0.25 * abs(neigung) + 0.2 * rausch + 0.25 * neu'],
  ['Tier', 'note = 0.4 * abs(ziehen) + 0.35 * bewegung + 0.25 * harmonie - 0.3 * rauheit + 0.25 * neu'],
];

/** Wohlklang einer Tonleiter: Summe über alle Paare, einfache Verhältnisse zählen mehr. mask: 12 Bit, Bit 0 = Grundton */
const PAIR = [0, 0.06, 0.24, 0.62, 0.66, 0.9, 0.12, 1, 0.58, 0.68, 0.3, 0.1];
export function scaleScore(mask) { const t = []; for (let i = 0; i < 12; i++) if (mask & (1 << i)) t.push(i); if (t.length < 4 || t.length > 8 || !(mask & 1)) return -1; let s = 0, n = 0, gap = 0; for (let i = 0; i < t.length; i++) { for (let j = i + 1; j < t.length; j++) { s += PAIR[(t[j] - t[i]) % 12]; n++; } gap = Math.max(gap, ((t[(i + 1) % t.length] - t[i] + 12) % 12)); } return s / n + 0.03 * t.length - 0.05 * Math.max(0, gap - 3); }
export const scaleOf = (mask) => { const t = []; for (let i = 0; i < 12; i++) if (mask & (1 << i)) t.push(i); return t; };
