// Instrumente der Touren – beim Start gerechnet, keine Datei. Jedes ist ein einziger angeschlagener Ton, der später in
// jeder Tonhöhe abgespielt wird: Das kostet beim Spielen fast nichts, auch auf einem warmen Telefon.
// Reine Mathematik (läuft auch in Node): (Abtastrate) → { data: Float32Array, freq }

const TAU = Math.PI * 2;
const rng = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };

function finish(d, sr, peak = 0.8, fadeOut = 0.25) {
  const f = Math.floor(fadeOut * sr);
  for (let i = 0; i < f; i++) d[d.length - 1 - i] *= i / f;
  let m = 1e-9; for (const v of d) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < d.length; i++) d[i] *= peak / m;
  return d;
}

/** Filzklavier: Saiten mit leichter Steifigkeit (Obertöne etwas zu hoch), drei Saiten je Ton, weicher Hammer. */
export function feltPiano(sr) {
  const f0 = 261.63, n = Math.floor(sr * 6), d = new Float32Array(n), r = rng(7), B = 0.00042;
  for (let k = 1; k <= 11; k++) {
    const f = f0 * k * Math.sqrt(1 + B * k * k), a = (1 / k ** 1.75) * Math.exp(-k * 0.16) * (0.75 + 0.5 * r()), t1 = 2.9 / (1 + k * 0.42), t2 = 0.55 / (1 + k * 0.2);
    for (const det of [-0.32, 0.05, 0.38]) {
      const w = (TAU * f * 2 ** (det / 1200)) / sr, ph = r() * TAU;
      for (let i = 0; i < n; i++) { const t = i / sr; d[i] += (a / 3) * Math.sin(w * i + ph) * (0.72 * Math.exp(-t / t1) + 0.28 * Math.exp(-t / t2)); }
    }
  }
  // Anschlag: dumpfes Klopfen des Filzes, kein Klicken
  let lp = 0;
  for (let i = 0; i < sr * 0.09; i++) { lp += 0.035 * ((r() * 2 - 1) - lp); d[i] += lp * 1.3 * Math.exp(-i / (sr * 0.016)); }
  const a = Math.floor(sr * 0.011); for (let i = 0; i < a; i++) d[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a);
  return { data: finish(d, sr), freq: f0 };
}

/** Glas: angestrichene Schale – kommt langsam, schwebt lange. Für Wasser. */
export function glass(sr) {
  const f0 = 523.25, n = Math.floor(sr * 7), d = new Float32Array(n), P = [[1, 1, 4.6], [2.756, 0.16, 2.6], [5.404, 0.05, 1.2], [1.0035, 0.55, 4.9], [2.0, 0.07, 3.0]];
  for (const [m, a, tau] of P) { const w = (TAU * f0 * m) / sr; for (let i = 0; i < n; i++) { const t = i / sr; d[i] += a * Math.sin(w * i + 0.35 * Math.sin(TAU * 0.21 * t)) * Math.exp(-t / tau) * (1 - Math.exp(-t / 0.22)); } }
  return { data: finish(d, sr), freq: f0 };
}

/** Holz: Zungen einer Kalimba – kurz, warm. Für Wald. */
export function wood(sr) {
  const f0 = 392, n = Math.floor(sr * 2.6), d = new Float32Array(n), r = rng(11);
  for (const [m, a, tau] of [[1, 1, 0.85], [5.42, 0.13, 0.12], [2.01, 0.10, 0.4], [8.9, 0.05, 0.05], [1.004, 0.35, 0.7]]) { const w = (TAU * f0 * m) / sr; for (let i = 0; i < n; i++) d[i] += a * Math.sin(w * i) * Math.exp(-i / sr / tau); }
  let lp = 0; for (let i = 0; i < sr * 0.02; i++) { lp += 0.2 * ((r() * 2 - 1) - lp); d[i] += lp * 0.35 * Math.exp(-i / (sr * 0.004)); }
  const a = Math.floor(sr * 0.003); for (let i = 0; i < a; i++) d[i] *= i / a;
  return { data: finish(d, sr), freq: f0 };
}

/** Harfe: gezupfte Saite (Karplus-Strong mit weichem Zupfer). Für Wiesen und Felder. */
export function harp(sr) {
  const f0 = 293.66, n = Math.floor(sr * 4.5), d = new Float32Array(n), N = Math.round(sr / f0), buf = new Float32Array(N), r = rng(23);
  let lp = 0; for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) { if (k === 0) buf[i] = r() * 2 - 1; lp += 0.32 * (buf[i] - lp); buf[i] = lp; }
  let p = 0, last = 0;
  for (let i = 0; i < n; i++) { const q = (p + 1) % N, v = buf[p]; const y = 0.9975 * (0.5 * v + 0.5 * buf[q]); d[i] = v; buf[p] = y; p = q; last = y; }
  void last;
  return { data: finish(d, sr), freq: sr / (N + 0.5) };
}

/** Klangschale: tief, mit Schwebung. Für Gipfel, Schnee und Schwellen einer Tour. */
export function bowl(sr) {
  const f0 = 174.61, n = Math.floor(sr * 11), d = new Float32Array(n);
  for (const [m, a, tau, beat] of [[1, 1, 6.5, 0.7], [2.71, 0.42, 4.2, 1.1], [5.02, 0.16, 2.2, 1.9], [7.9, 0.05, 1.1, 2.6]]) {
    for (const s of [-0.5, 0.5]) { const w = (TAU * (f0 * m + s * beat)) / sr; for (let i = 0; i < n; i++) { const t = i / sr; d[i] += a * 0.5 * Math.sin(w * i) * Math.exp(-t / tau) * (1 - Math.exp(-t / 0.03)); } }
  }
  return { data: finish(d, sr, 0.8, 0.8), freq: f0 };
}

/** Nachhall eines großen, weichen Raums: Rauschen, das von oben her dunkler wird und auf zwei Ohren verschieden ist. */
export function hall(sr, seconds = 6.5) {
  const n = Math.floor(sr * seconds), out = [new Float32Array(n), new Float32Array(n)];
  for (let c = 0; c < 2; c++) {
    const r = rng(101 + c * 57), d = out[c]; let l1 = 0, l2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, k = 0.05 + 0.42 * Math.exp(-t / 1.1), w = r() * 2 - 1;
      l1 += k * (w - l1); l2 += k * (l1 - l2);
      d[i] = l2 * Math.exp(-t / (seconds * 0.21)) * (1 - Math.exp(-t / 0.035)) / Math.sqrt(k);
    }
    finish(d, sr, 0.5, 0.6);
  }
  return out;
}

export const INSTRUMENTS = { piano: feltPiano, glass, wood, harp, bowl };
