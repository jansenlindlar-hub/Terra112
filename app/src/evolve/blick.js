// Der Blick: Was sieht das Gehirn (gehirn.js) an einem Entwurf, bevor er gebaut ist?
//
// Zu jedem Bereich gibt es eine Skizze: Das Programm wird an wenigen Stellen so befragt, wie es der Bau später tausendfach
// tut – ein Stamm und zwei Äste statt eines ganzen Baums, ein paar Steine der Fassade statt aller, eine grobe Karte statt
// der Landschaft. Das dauert rund ein Zwanzigstel einer Messung und sagt schon viel darüber, was daraus wird.
// Alle Zahlen kommen ungefähr zwischen −1 und 1 heraus, damit das Netz gut damit rechnen kann.

import { Machine } from './lang.js';
import { rng } from '../core/math.js';
import { fft } from './domains/klang.js';

const RB = rng(7)() * 2 - 1, RW = ((7 * 0.61803) % 1) * 2 - 1, vm = new Machine(), I = new Float64Array(12), O = new Float64Array(32), M = new Float64Array(8);
let X = new Float32Array(512), n = 0, lo = null, sp = null, code = null;
const lauf = () => vm.run(I, M, O), put = (x) => { X[n++] = x > 3 ? 3 : x < -3 ? -3 : x === x ? x : 0; }, nimm = (a, b) => { for (let j = a; j < b; j++) X[n++] = (O[j] - lo[j]) * sp[j] - 1; };
const setz = (...v) => { for (let i = 0; i < v.length; i++) I[i] = v[i]; };

// ── Pflanzen: ein Stamm und zwei Äste wachsen als Linie, mit Biegung und Gedächtnis wie in form.js
const F = new Float64Array(6), ZW = [10, 6, 4, 0], out = { x: 0, y: 0, z: 0, top: 0, weit: 0, zweige: 0, laub: 0, dick: 0, lang: 0 };
function dreh(i, x, y, z, w) { const c = Math.cos(w), s = Math.sin(w), ax = F[i], ay = F[i + 1], az = F[i + 2], d = (x * ax + y * ay + z * az) * (1 - c); F[i] = ax * c + (y * az - z * ay) * s + x * d; F[i + 1] = ay * c + (z * ax - x * az) * s + y * d; F[i + 2] = az * c + (x * ay - y * ax) * s + z * d; }
const SEIL = new Float64Array(3 * 10);
/** Ein Trieb der Ordnung g mit N Knoten von (x, y, z) in Richtung F. halt: an diesen Knoten werden die Antworten genommen, merk: hier wird für Äste gemerkt */
function trieb(g, N, u, L, r, x, y, z, m0, m1, halt, merk) {
  const gg = g / 3, ds = L / N; let acc = 0, lacc = 0, top = y, weit = 0, dick = 0, h = 0, q = 0; M[0] = m0; M[1] = m1;
  for (let k = 0; k <= N; k++) {
    setz(k / N, gg, u, y > 1.5 ? 1.5 : y > 0 ? y : 0, r, k, 0); lauf(); const zw = O[5], lb = O[7]; dick += O[1];
    if (k === halt[h]) { nimm(0, 16); put(x * 2); put(y * 2 - 1); put(z * 2); put(F[1]); h++; }
    if (merk && k === merk[q]) { SEIL.set([x, y, z, F[0], F[1], F[2], F[3], F[4], F[5], O[6]], q * 10); MM[q * 2] = M[0]; MM[q * 2 + 1] = M[1]; q++; }
    if (k < N) acc += zw * zw * ZW[g]; if (lb > 0.08) lacc += (g === 0 ? 0.6 : 0.5) + (g === 0 ? 4 : 1.6) * lb;
    const l = Math.sqrt(x * x + z * z); if (l > weit) weit = l; if (y > top) top = y; if (k === N) break;
    const nb = O[2], bend = ((nb < 0 ? -1 : 1) * (nb < 0 ? -nb : nb) ** 1.5 * 5.2) / N, dr = O[3], li = O[4]; if (bend) dreh(0, F[3], F[4], F[5], bend); if (dr) dreh(3, F[0], F[1], F[2], dr * 1.5);
    if (li) { const ty = li > 0 ? 1 : -1; let bx = -F[2] * ty, bz = F[0] * ty; const ll = Math.sqrt(bx * bx + bz * bz); if (ll > 1e-4) { bx /= ll; bz /= ll; const w = Math.abs(li) * ll * (3.2 / N); dreh(0, bx, 0, bz, w); dreh(3, bx, 0, bz, w); } }
    x += F[0] * ds; y += F[1] * ds; if (y < 0) { y = 0; if (F[1] < 0) F[1] *= -0.15; } z += F[2] * ds;
  }
  out.x = x; out.y = y; out.z = z; out.top = top; out.weit = weit; out.zweige = acc; out.laub = lacc; out.dick = dick / (N + 1); return out;
}
const MM = new Float64Array(8), H0 = [0, 3, 7, 11, 14, 17], H1 = [0, 4, 9], AST = [5, 12];
function form() {
  M[0] = M[1] = 0; setz(0, 0, 0, 0, 0, 0, 0); lauf(); nimm(0, 22); const L = 0.3 + 0.7 * O[0], stamm = 1 + Math.floor(6.9 * O[17] ** 2); put(stamm / 3 - 1);
  F[0] = 0; F[1] = 1; F[2] = 0; F[3] = 1; F[4] = 0; F[5] = 0; const s = trieb(0, 17, 0, L, 0, 0, 0, 0, 0, 0, H0, AST); let top = s.top, weit = s.weit; const nz = s.zweige, nl = s.laub; put(s.dick * 2 - 1); put(Math.log(1 + nz) / 2 - 1); put(Math.log(1 + nl) / 2 - 1);
  let n2 = 0, l1 = 0;
  for (let q = 0; q < 2; q++) {
    const k = q * 10, u = AST[q] / 17, y = SEIL[k + 1], th = SEIL[k + 9] * 2.3, c = Math.cos(th), t = Math.sin(th), fx = SEIL[k + 3], fy = SEIL[k + 4], fz = SEIL[k + 5], sx = SEIL[k + 6], sy = SEIL[k + 7], sz = SEIL[k + 8];
    F[0] = fx * c + sx * t; F[1] = fy * c + sy * t; F[2] = fz * c + sz * t; let a = -F[2], b = F[0]; const l = Math.sqrt(a * a + b * b); if (l > 0.05) { F[3] = a / l; F[4] = 0; F[5] = b / l; } else { F[3] = 1; F[4] = 0; F[5] = 0; }
    M[0] = MM[q * 2]; M[1] = MM[q * 2 + 1]; setz(0, 1 / 3, u, y, q ? -0.4 : 0.4, 0, 0); lauf(); const La = L * (0.06 + 0.86 * O[0]), e = trieb(1, 9, u, La, q ? -0.4 : 0.4, SEIL[k], y, SEIL[k + 2], MM[q * 2], MM[q * 2 + 1], H1, null); n2 += e.zweige; l1 += e.laub; if (nz > 0.9) { if (e.top > top) top = e.top; if (e.weit > weit) weit = e.weit; } put(La * 2 - 1); put(e.dick * 2 - 1);
  }
  put(Math.log(1 + n2) / 2 - 1); put(Math.log(1 + l1) / 2 - 1); put(Math.log(1 + stamm * (1 + nz * (1 + n2 / 2))) / 3 - 1); put(Math.log(1 + stamm * (nl + nz * l1 / 2)) / 3 - 1); put(Math.log(0.05 + top) + 0.5); put(Math.log(0.05 + weit) + 1.5); put(Math.log((0.05 + top) / (0.05 + weit)) / 2);
  M[0] = MM[0]; M[1] = MM[1]; setz(0.47, 0, 0, 0.45, 0, 8, 0.5); lauf(); nimm(6, 16); M[0] = MM[2]; M[1] = MM[3]; setz(0.6, 1 / 3, 0.7, 0.7, -0.4, 5, 0.5); lauf(); nimm(6, 16); M[0] = MM[0]; M[1] = MM[1]; setz(0.5, 2 / 3, 0.5, 0.6, 0.2, 3, 0); lauf(); nimm(0, 16); M[0] = MM[2]; M[1] = MM[3]; setz(1, 0, 0, 1, 0, 17, 1); lauf(); nimm(6, 16);
}
// ── Körper: acht Höhen, je drei Stellen des Umfangs mit wechselnder Rauheit
const KS = [0.03, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 0.96];
function koerper() {
  setz(0, 0, 1, 0, 0, RB); lauf(); nimm(0, 9); const z = O[7] < 0.12 ? 1 : Math.min(12, 2 + Math.floor(O[7] * 11)); put(z / 6 - 1); put(Math.log(0.12 + 1.5 * O[6] * O[6]));
  for (let k = 0; k < 8; k++) for (let e = 0; e < 3; e++) { const a = k * 2.4 + e * 2.1; setz(KS[k], 1 - e * 0.5, Math.cos(a), Math.sin(a), e === 0 ? 0 : e === 1 ? 0.4 : -0.4, RB); lauf(); nimm(0, 5); }
}
// ── Tiere und Menschen: einmal die ganze Länge entlang
function wesen() { setz(0, 0.5, 0, RW); lauf(); nimm(0, 18); let fl = 0, be = 0; for (let k = 1; k <= 10; k++) { setz(k / 10, 0.5, 0, RW); lauf(); nimm(0, 10); fl += O[3]; be += O[5]; } put(fl * 0.4 - 1); put(be * 0.4 - 1); for (const s of [0.2, 0.7]) for (const w of [0, 1]) { setz(s, w, 0, RW); lauf(); nimm(6, 10); } setz(0.4, 0.6, 1, RW); lauf(); nimm(6, 9); setz(1, 0.7, 1, RW); lauf(); nimm(6, 9); }
function mensch() { setz(0, 0.5, 0, RW); lauf(); nimm(0, 21); for (let k = 1; k <= 8; k++) { setz(k / 8, 0.5, 0, RW); lauf(); nimm(0, 5); } for (const s of [0.1, 0.5]) for (const w of [0, 1]) { setz(s, w, 0, RW); lauf(); nimm(1, 4); } setz(0.75, 0.5, 0.5, RW); lauf(); nimm(1, 4); setz(0.05, 0.5, 0.5, RW); lauf(); nimm(1, 4); setz(1, 0.5, 1, RW); lauf(); nimm(1, 4); setz(0.3, 0, 1, RW); lauf(); nimm(1, 4); }
// ── Gebäude: Steine an echten Stellen dieses Baus, mit seinen eigenen Maßen
const BX = [0, 0.34, 0.67, 1], BY = [0, 0.13, 0.3, 0.5, 0.72, 1];
function bauwerk() {
  I.fill(0); I[9] = RB; lauf(); nimm(0, 16); const frei = O[7] > 0.5, W = 3 + 2 * Math.floor(O[2] * (frei ? 5.99 : 6.99)), D = 3 + 2 * Math.floor(O[3] * (frei ? 5.99 : 6.99)), H = 3 + Math.floor(O[4] * 26.99), f = 2 + Math.floor(O[5] * 4.99), E = 3 + Math.floor(O[6] * 2.99), mx = (W - 1) / 2, mz = (D - 1) / 2;
  put(W / 8 - 1); put(D / 8 - 1); put(H / 15 - 1); put(f / 3 - 1); put(E - 4); put(Math.log(H / Math.max(W, D)));
  const steh = (x, y, z) => { const dx = Math.min(x, W - 1 - x), dz = Math.min(z, D - 1 - z), a = Math.min(dx, dz), b = Math.max(dx, dz), t = Math.abs(dx <= dz ? z - mz : x - mx); setz(1 - dx / mx, 1 - dz / mz, y / (H - 1), a > 3 ? 0 : 1 - a * 0.25, b > 3 ? 0 : 1 - b * 0.25, (t % f) / (f - 1), (y % E) / (E - 1), frei ? x / mx - 1 : 0, frei ? z / mz - 1 : 0, RB); lauf(); const v = O[0] >= 0.5 ? 1 : 0; put(v * 2 - 1); put(v ? O[1] * 2 - 1 : 0); return v; };
  for (const q of BY) { const y = Math.round(q * (H - 1)); let c = 0; for (const p of BX) c += steh(Math.round(p * mx), y, 0); c += steh(0, y, Math.round(mz * 0.5)); c += steh(Math.round(mx * 0.5), y, Math.round(mz * 0.5)); c += steh(mx, y, mz); put(c / 3.5 - 1); }
}
// ── Land: eine grobe Karte, gerechnet wie in land.js (vier Stufen mit Verzerrung)
const G = 7, karte = new Float64Array(G * G);
function hoehe(x, z) { const gross = Math.sin(0.31 * x + 0.8) * Math.sin(0.27 * z + 2.1); let P = 1.15 * x + 1.1 * Math.sin(0.83 * z + 1.7) + 0.6, Q = 1.15 * z + 1.1 * Math.sin(0.91 * x + 0.4) + 1.9, h = 0, amp = 1; for (let i = 0; i < 4; i++) { setz(Math.sin(P), Math.sin(Q), h > 3 ? 3 : h < -3 ? -3 : h, i / 3, gross); lauf(); h += O[0] * amp; amp *= 0.46; const a = P * 1.736 - Q * 1.302 + O[1], b = P * 1.302 + Q * 1.736 + O[2]; P = a; Q = b; } h *= 0.6; return h > 1 ? 1 : h < -1 ? -1 : h; }
function land() {
  let m = 0, sea = 0; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const h = hoehe(-3.6 + i * 1.2, -3.6 + j * 1.2); karte[j * G + i] = h; m += h; if (h < 0) sea++; } const N = G * G; m /= N; let s2 = 0, s3 = 0, c = 0, dx = 0, dz = 0, fein = 0, top = 0;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = j * G + i, h = karte[k]; s2 += (h - m) ** 2; s3 += (h - m) ** 3; if (h > top) top = h; if (i + 1 < G) { const d = karte[k + 1] - h; dx += d * d; if ((h < 0) !== (karte[k + 1] < 0)) c++; } if (j + 1 < G) { const d = karte[k + G] - h; dz += d * d; if ((h < 0) !== (karte[k + G] < 0)) c++; } }
  for (let t = 0; t < 14; t++) { const x = -3.6 + 7.2 * ((t * 0.7549) % 1), z = -3.6 + 7.2 * ((t * 0.5698) % 1), h = hoehe(x, z); fein += Math.abs(hoehe(x + 0.13, z) - h) + Math.abs(hoehe(x, z + 0.13) - h); }
  const v = Math.sqrt(s2 / N); put((sea / N) * 2 - 1); put(v * 4 - 1); put(Math.log(0.01 + v) + 2); put(s3 / N / (v ** 3 + 1e-6)); put(c / 20 - 1); put(Math.log((dx + 1e-4) / (dz + 1e-4)) / 2); put(Math.log((dx + dz) / N / (v * v + 1e-6) + 0.01)); put(Math.log((fein / 28 + 1e-4) / (v + 1e-4)) + 1); put(top * 2 - 1); put(m * 3);
  for (let j = 0; j < G; j += 2) for (let i = 0; i < G; i += 2) put(karte[j * G + i] * 2); for (let k = 0; k < 9; k++) { setz(((k % 3) - 1) * 0.8, (Math.floor(k / 3) - 1) * 0.8, 0.3, k / 8, 0.2); lauf(); nimm(0, 3); }
}
// ── Klang: vier kurze Ausschnitte, halb so fein abgetastet, dazu ihr Spektrum. Gemessen wird bei 220 Hz über 1,3 Sekunden (klang.js)
const KN = 128, KF = 11025, KT = 1.3, re = new Float64Array(KN), im = new Float64Array(KN), KW = Float64Array.from({ length: KN }, (_, i) => 0.5 - 0.5 * Math.cos((6.283185 * i) / KN)), KR = (() => { const r = rng(5), v = new Float64Array(KN * 4); for (let i = 0; i < v.length; i++) v[i] = r() * 2 - 1; return v; })();
function klang() {
  const dw = (6.283185307 * 220) / KF, n0 = KT * KF; let alt = 0; I[4] = Math.log2(220 / 55) / 6;
  for (let q = 0; q < 4; q++) {
    const at = Math.floor([0, 0.18, 0.5, 0.88][q] * n0); let e = 0, m = 0, z = 0, last = 0;
    for (let i = 0; i < KN; i++) { const k = at + i; I[0] = k * dw; I[1] = k / KF; I[2] = k / n0; I[3] = KR[q * KN + i]; lauf(); const v = O[0]; re[i] = v; m += v; e += v * v; if (v * last < 0) z++; last = v; }
    m /= KN; e = Math.max(0, e / KN - m * m); for (let i = 0; i < KN; i++) { re[i] = (re[i] - m) * KW[i]; im[i] = 0; } fft(re, im); const l = Math.log(1e-6 + e) / 4 + 1.5; put(l); put(q ? l - alt : 0); alt = l; put(z / 32 - 1);
    let sum = 1e-9; for (let b = 1; b < 64; b++) sum += re[b] * re[b] + im[b] * im[b]; for (let b = 1; b < 64; b += b < 20 ? 1 : b < 32 ? 3 : 8) { let p = 0; const w = b < 20 ? 1 : b < 32 ? 3 : 8; for (let j = 0; j < w && b + j < 64; j++) p += re[b + j] ** 2 + im[b + j] ** 2; put(Math.log(1e-5 + p / sum) / 4 + 1.4); }
  }
}
// ── Selbst erfundene Gebilde: sieben Stellen der Reihe, dazu, was über die Teile des Rezepts bekannt ist (domains/gebilde.js)
const LEER = new Float32Array(23); let rezept = LEER;
/** Vor der Arbeit an einer Gattung: ihre Teile, ihr Ort */
export const zusammenhang = (k) => { rezept = k || LEER; };
function gebilde() {
  setz(0, 0, 1, 0, RB); lauf(); nimm(0, 16); const S = 1 + Math.floor(O[12] * 7.99), N = Math.max(1, Math.min(Math.floor(36 / S), 1 + Math.floor(O[11] * 15.99))); put(S / 4 - 1); put(N / 8 - 1); put(Math.log(S * N) / 1.8 - 1); let an = 0, g = 0;
  for (let k = 0; k < 7; k++) { const j = Math.round((k / 6) * (N - 1)); setz(N > 1 ? j / (N - 1) : 0, j & 1, Math.cos(j * 2.39996), Math.sin(j * 2.39996), k % 3 === 1 ? 0.5 : k % 3 ? -0.5 : 0); lauf(); nimm(0, 11); an += O[10] > 0.5 ? 1 : 0; g += O[5]; } put(an / 3.5 - 1); put(g / 3.5 - 1);
  for (let i = 0; i < 23; i++) X[n++] = rezept[i];
}
const ART = { form, koerper, wesen, mensch, bauwerk, land, klang, gebilde };
/** Bereiche, für die es einen Blick gibt. Der Boden fehlt: Ihn zu vermessen geht so schnell, dass sich Vorausdenken dort nicht lohnt (nachgemessen: 96 % des Ertrags). */
export const SEHBAR = Object.keys(ART);

/** Bereitet den Blick auf Programme einer Signatur vor. @returns {{ n: Zahl der Eingaben, sieh: (Programm, Ziel) }} */
export function blick(id, sig) {
  const L = [], S = []; for (const o of sig.out) for (let c = o.t ? 3 : 1; c > 0; c--) { L.push(o.lo); S.push(2 / (o.hi - o.lo)); } const f = ART[id], q = { n: 0, sieh: null, skizze: null };
  /** Skizze mit dem, was gerade in der Maschine liegt */
  q.skizze = (ziel) => { lo = L; sp = S; X = ziel; n = 0; f(); return n; };
  q.sieh = (c, ziel) => { vm.load(c); M.fill(0); return q.skizze(ziel); };
  q.vm = vm; return q;
}
