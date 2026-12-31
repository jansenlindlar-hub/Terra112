// Formen des Meeres: Korallen, Schwämme, Anemonen, Tang, Gestein – gewachsen aus Zufallszahlen, nicht gezeichnet.
//
// Ein Riff wirkt nur, wenn es dicht ist. Tausend einzelne Korallen wären auf einem Telefon tausend Entscheidungen; darum wachsen hier ganze Stöcke:
// ein Stein, rundum besetzt mit zwanzig, dreißig Gewächsen, als ein einziges Netz. Ein paar davon genügen: Gedreht, vergrößert, anders getönt
// sieht keiner aus wie der andere. Was GENESIS selbst für das Meer erfunden hat, sitzt mit in den Stöcken. Die Formen folgen der Startzahl der Welt, die
// Farben ihrem Farbklang; mit seinem Artenbestand werden sie bunter und zahlreicher.
//
// Reine Rechnung ohne three.js; gebaut wird im eigenen Faden (werk.js). Jede Ecke trägt neben Ort und Normale vier kleine Zahlen: wie weich sie in der
// Dünung schwingt, wie viel Licht sie erreicht, welches Muster ihre Haut hat, und in der Farbe, wie sehr sie leuchtet.

import { rng } from '../../../core/math.js';
import { oklch } from '../../../evolve/color.js';

const TAU = 6.283185307, GOLD = 2.399963, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, { sin, cos, sqrt, abs, max, min, PI, hypot } = Math;
const farbe = (a, b, t) => [misch(a[0], b[0], t), misch(a[1], b[1], t), misch(a[2], b[2], t)], hell = (f, k) => [f[0] * k, f[1] * k, f[2] * k], norm = (v) => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Haut: 0 Gestein mit Krusten, 1 Äste mit Kelchen, 2 Windungen, 3 Poren, 4 Blatt, 5 weiches Fleisch, 6 Holz (Form.faser: Die Maserung läuft bei 0 entlang z, bei 0.5 quer dazu in der Ebene x–y, etwa einen gebogenen Spant entlang, bei 1 entlang y) */
export const HAUT = { stein: 0, ast: 1, hirn: 2, pore: 3, blatt: 4, weich: 5, holz: 6 };

/** Sammelt ein Netz. Der Pinsel (haut, weich, licht, glut, faser) gilt für alle Ecken, die danach kommen */
export class Form {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; this.i = []; this.haut = 0; this.weich = 0; this.licht = 1; this.glut = 0; this.faser = 0; }
  get zahl() { return this.p.length / 3; }
  ecke(x, y, z, n, f, licht = this.licht, weich = this.weich) { this.p.push(x, y, z); this.n.push(n[0], n[1], n[2]); this.c.push(f[0], f[1], f[2], this.glut); this.w.push(weich, licht, this.haut, this.faser); return this.p.length / 3 - 1; }
  /** Rohr entlang der Punkte P [x, y, z, Halbmesser]; fu(t) Farbe, li(t) Licht, we(t) Weichheit */
  rohr(P, kanten, fu, { spitz = false, li = null, we = null, wulst = null } = {}) {
    let vor = null, u = null; const N = P.length; for (let k = 0; k < N; k++) {
      const a = P[max(0, k - 1)], b = P[min(N - 1, k + 1)], d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), t = k / (N - 1), f = fu(t), l = li ? li(t) : this.licht, w = we ? we(t) : this.weich; if (!u) u = norm(kreuz(d, abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); { const q = u[0] * d[0] + u[1] * d[1] + u[2] * d[2]; u = norm([u[0] - q * d[0], u[1] - q * d[1], u[2] - q * d[2]]); } const v = kreuz(d, u);
      if (spitz && k === N - 1) { const e = this.ecke(P[k][0], P[k][1], P[k][2], d, f, l, w); for (let i = 0; i < kanten; i++) this.i.push(vor[i], vor[(i + 1) % kanten], e); return; }
      const R = []; for (let i = 0; i < kanten; i++) { const x = (i / kanten) * TAU, c = cos(x), s = sin(x), n = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s], r = P[k][3] * (wulst ? wulst(x, t) : 1); R.push(this.ecke(P[k][0] + n[0] * r, P[k][1] + n[1] * r, P[k][2] + n[2] * r, n, f, l, w)); } if (vor) for (let i = 0; i < kanten; i++) { const g = (i + 1) % kanten; this.i.push(vor[i], vor[g], R[i], vor[g], R[g], R[i]); } vor = R;
    }
  }
  /** Drehkörper um y: Profil [[Radius, Höhe]…]; beule(Winkel, t) Faktor auf den Radius */
  dreh(P, kanten, fu, { beule = null, li = null, we = null, innen = false } = {}) {
    let vor = null; const N = P.length; for (let k = 0; k < N; k++) { const a = P[max(0, k - 1)], b = P[min(N - 1, k + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = hypot(dr, dy) || 1, t = k / (N - 1), nr = (dy / l) * (innen ? -1 : 1), ny = (-dr / l) * (innen ? -1 : 1), f = fu(t), R = []; for (let i = 0; i < kanten; i++) { const x = (i / kanten) * TAU, c = cos(x), s = sin(x), r = P[k][0] * (beule ? beule(x, t) : 1); R.push(this.ecke(c * r, P[k][1], s * r, [c * nr, ny, s * nr], f, li ? li(t) : this.licht, we ? we(t) : this.weich)); } if (vor) for (let i = 0; i < kanten; i++) { const g = (i + 1) % kanten; this.i.push(vor[i], vor[g], R[i], vor[g], R[g], R[i]); } vor = R; }
  }
  /** Ein Band aus Punkten [x, y, z] mit Seite s und halber Breite b(t) */
  band(P, s, b, n, fu, { we = null, li = null } = {}) { let vor = null; const N = P.length; for (let k = 0; k < N; k++) { const t = k / (N - 1), w = b(t), f = fu(t), l = li ? li(t) : this.licht, q = we ? we(t) : this.weich, p = P[k]; if (w < 1e-4 && vor) { this.i.push(vor[0], vor[1], this.ecke(p[0], p[1], p[2], n, f, l, q)); return; } const e = [this.ecke(p[0] - s[0] * w, p[1] - s[1] * w, p[2] - s[2] * w, n, f, l, q), this.ecke(p[0] + s[0] * w, p[1] + s[1] * w, p[2] + s[2] * w, n, f, l, q)]; if (vor) this.i.push(vor[0], vor[1], e[0], vor[1], e[1], e[0]); vor = e; } }
  /** Hängt eine andere Form an: Ort o, nach oben zeigt u, gedreht um a, Maß s; dunkel: Licht am Fuß */
  fuege(F, o, u, a, s, { ton = null, licht = 1 } = {}) {
    const y = norm(u), x0 = norm(kreuz(y, abs(y[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1])), z0 = kreuz(x0, y), c = cos(a), d = sin(a), X = [x0[0] * c + z0[0] * d, x0[1] * c + z0[1] * d, x0[2] * c + z0[2] * d], Z = kreuz(X, y), ab = this.zahl, { p, n, c: f, w } = F;
    for (let i = 0; i < p.length; i += 3) { const [q, r, t] = [p[i] * s, p[i + 1] * s, p[i + 2] * s], [k, l, m] = [n[i], n[i + 1], n[i + 2]]; this.p.push(o[0] + X[0] * q + y[0] * r + Z[0] * t, o[1] + X[1] * q + y[1] * r + Z[1] * t, o[2] + X[2] * q + y[2] * r + Z[2] * t); this.n.push(X[0] * k + y[0] * l + Z[0] * m, X[1] * k + y[1] * l + Z[1] * m, X[2] * k + y[2] * l + Z[2] * m); const e = (i / 3) * 4; this.c.push(ton ? min(1, f[e] * ton[0]) : f[e], ton ? min(1, f[e + 1] * ton[1]) : f[e + 1], ton ? min(1, f[e + 2] * ton[2]) : f[e + 2], f[e + 3]); this.w.push(w[e] * s, w[e + 1] * licht, w[e + 2], w[e + 3]); }
    for (const q of F.i) this.i.push(q + ab);
  }
  /** Fertig für die Grafikkarte; der Umlauf jedes Dreiecks folgt der Normale seiner Ecken (beidseitig gezeichnet wäre es sonst von vorn dunkel) */
  fertig() {
    const { p, n, i: I } = this, z = this.zahl; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; if ((uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } }
    let hoch = 0, tief = 0, rad = 0; for (let i = 0; i < p.length; i += 3) { hoch = max(hoch, p[i + 1]); tief = min(tief, p[i + 1]); rad = max(rad, hypot(p[i], p[i + 2])); }
    const N8 = new Int8Array(z * 4), C8 = new Uint8Array(z * 4), W8 = new Uint8Array(z * 4); for (let i = 0; i < z; i++) { const l = hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) { N8[i * 4 + k] = Math.round((n[i * 3 + k] / l) * 127); C8[i * 4 + k] = Math.round(klemm(this.c[i * 4 + k], 0, 1) * 255); } C8[i * 4 + 3] = Math.round(klemm(this.c[i * 4 + 3], 0, 1) * 255); W8[i * 4] = Math.round(klemm(this.w[i * 4], 0, 1) * 255); W8[i * 4 + 1] = Math.round(klemm(this.w[i * 4 + 1], 0, 1) * 255); W8[i * 4 + 2] = this.w[i * 4 + 2]; W8[i * 4 + 3] = Math.round(this.w[i * 4 + 3] * 255); }
    return { p: Float32Array.from(p), n: N8, c: C8, w: W8, i: z > 65535 ? Uint32Array.from(I) : Uint16Array.from(I), hoch, tief, rad };
  }
}

// ──────────────────────────────────────────────────────────────── Farben ──

/** Farben eines Riffs: die beiden Blütentöne der Welt, ihre Gegenüber und das kräftige Rosa, Gelb und Blau, das im Wasser am weitesten leuchtet. q: Töne { bluete, ton2, gras, ton } in Umdrehungen */
export function palette(q, seed) {
  const r = rng(seed * 7 + 5), c = [0, 0, 0], F = (L, C, h) => { oklch(L, C, ((h % 1) + 1) % 1, c); return c.slice(); }, T = [q.bluete, q.ton2, q.bluete + 0.5, 0.02 + 0.04 * r(), 0.25 + 0.03 * r(), 0.78 + 0.05 * r(), 0.55 + 0.06 * r(), q.ton2 + 0.42, 0.12 + 0.04 * r()];
  return { reihe: T.map((h) => ({ a: F(0.4 + 0.07 * r(), 0.13 + 0.03 * r(), h + 0.025), b: F(0.7 + 0.1 * r(), 0.15 + 0.03 * r(), h - 0.02 + 0.03 * r()) })), stein: F(0.52, 0.03, q.ton), stein2: F(0.33, 0.03, q.ton + 0.06), kruste: [F(0.5, 0.13, q.bluete), F(0.58, 0.12, q.ton2), F(0.48, 0.12, 0.95), F(0.55, 0.09, q.gras)], tang: F(0.5, 0.1, misch(0.26, q.gras, 0.35)), tang2: F(0.7, 0.12, misch(0.24, q.gras, 0.3)), gras: F(0.52, 0.11, q.gras), gras2: F(0.74, 0.13, q.gras - 0.02), glut: [F(0.82, 0.13, 0.5), F(0.8, 0.14, q.bluete), F(0.84, 0.13, 0.42), F(0.78, 0.14, 0.72)] };
}

// ─────────────────────────────────────────────────────────────── Gewächse ──
// Alle stehen im Ursprung, wachsen nach oben und sind etwa einen Meter groß. f: { a unten, b an den Spitzen }, g: fein (nah) oder grob (fern)

const WUCHS = {
  /** Geweihkoralle: Äste, die sich teilen und dem Licht entgegenbiegen */
  geweih(N, r, f, g) {
    N.haut = HAUT.ast; const eng = 0.35 + 0.5 * r(), kurz = 0.6 + 0.16 * r(), ast = (p, d, l, q, tief, h) => { const m = [p[0] + d[0] * l * 0.55, p[1] + d[1] * l * 0.55, p[2] + d[2] * l * 0.55, q * 0.86], e = norm([d[0], d[1] + 0.35, d[2]]), z = [m[0] + e[0] * l * 0.5, m[1] + e[1] * l * 0.5, m[2] + e[2] * l * 0.5, q * (tief ? 0.72 : 0.42)]; N.rohr(g ? [[...p, q], m, z] : [[...p, q], z], 3, (t) => farbe(f.a, f.b, klemm(h + 0.34 * t, 0, 1)), { li: (t) => 0.45 + 0.55 * klemm(h + 0.3 * t, 0, 1), spitz: !tief && !g }); if (!tief) return; const n = 2 + (r() < 0.45 ? 1 : 0), w0 = r() * TAU; for (let k = 0; k < n; k++) { const w = w0 + (k / n) * TAU + r() * 0.6, s = eng * (0.7 + 0.6 * r()), u = norm(kreuz(e, [0.3, 0.2, 1])), v = kreuz(e, u); ast(z.slice(0, 3), norm([e[0] + (u[0] * cos(w) + v[0] * sin(w)) * s, e[1] + (u[1] * cos(w) + v[1] * sin(w)) * s, e[2] + (u[2] * cos(w) + v[2] * sin(w)) * s]), l * kurz * (0.8 + 0.4 * r()), z[3] * 0.92, tief - 1, h + 0.33); } };
    const n = g ? 4 : 3; for (let k = 0; k < n; k++) { const w = k * GOLD + r(), s = 0.25 + 0.55 * (k / n); ast([cos(w) * 0.06, -0.05, sin(w) * 0.06], norm([cos(w) * s, 1, sin(w) * s]), 0.36 + 0.1 * r(), 0.055 + 0.015 * r(), g ? 2 : 1, 0); }
  },
  /** Tischkoralle: eine Platte auf kurzem Fuß, der Rand gewellt */
  tisch(N, r, f, g) {
    N.haut = HAUT.ast; const S = g ? 28 : 13, w1 = r() * 6, w2 = r() * 6, H = 0.34 + 0.2 * r(), rand = (a) => 1 + 0.13 * sin(a * 3 + w1) + 0.08 * sin(a * 5 + w2); N.dreh([[0.1, -0.1], [0.07, H * 0.6], [0.2, H * 0.92]], g ? 6 : 4, (t) => farbe(hell(f.a, 0.6), f.a, t), { li: (t) => 0.55 - 0.3 * t });
    N.dreh([[0.2, H * 0.92], [0.93, H * 1.02]], S, () => hell(f.a, 0.55), { beule: rand, li: () => 0.32, innen: true }); N.dreh(g ? [[1, H * 1.03], [0.96, H * 1.1], [0.62, H * 1.09], [0.3, H * 1.05], [0.01, H * 1.04]] : [[1, H * 1.03], [0.6, H * 1.1], [0.01, H * 1.05]], S, (t) => farbe(f.b, f.a, glatt(0.05, 0.6, t) * 0.8), { beule: (a, t) => misch(rand(a), 1, t) * (1 + 0.02 * sin(a * 9)) });
  },
  /** Hirnkoralle: eine Kuppel mit Windungen */
  hirn(N, r, f, g) { N.haut = HAUT.hirn; const w = r() * 6, P = []; const M = g ? 6 : 3; for (let k = 0; k <= M; k++) { const t = k / M, a = t * PI * 0.5; P.push([cos(a) * (1 + 0.12 * (1 - t)) * 0.62 + 0.002, sin(a) * 0.5 - 0.06]); } N.dreh(P, g ? 13 : 7, (t) => farbe(f.a, f.b, 0.25 + 0.6 * t), { beule: (a) => 1 + 0.09 * sin(a * 2 + w) + 0.05 * sin(a * 3 + 2 * w), li: (t) => 0.45 + 0.55 * glatt(0, 0.5, t) }); },
  /** Fächer: eine Fläche aus feinen Zweigen, quer zur Strömung */
  faecher(N, r, f, g) {
    N.haut = HAUT.weich; if (!g) { const S = 9; let vor = null; for (let k = 0; k <= S; k++) { const a = misch(-1.15, 1.15, k / S), q = 0.92 + 0.1 * sin(k * 2.1), e = [N.ecke(sin(a) * 0.12, 0.12, 0, [0, 0, 1], f.a, 0.6, 0.1), N.ecke(sin(a) * q * 0.72, 0.16 + cos(a) * q * 0.86, 0, [0, 0.2, 1], hell(f.b, 0.85), 1, 0.7)]; if (vor) N.i.push(vor[0], vor[1], e[0], vor[1], e[1], e[0]); vor = e; } N.rohr([[0, -0.06, 0, 0.035], [0, 0.2, 0, 0.025]], 3, () => f.a); return; }
    const ast = (x, y, a, l, b, tief) => { const w = a + (r() - 0.5) * 0.24, X = x + sin(w) * l, Y = y + cos(w) * l, h = klemm(Y, 0, 1), P = [[x, y, 0.02 * sin(x * 9 + y * 5)], [X, Y, 0.02 * sin(X * 9 + Y * 5)]]; N.band(P, [cos(w), -sin(w), 0], (t) => b * (1 - 0.3 * t), [0, 0.25, 1], (t) => farbe(f.a, f.b, klemm(misch(y, Y, t) * 1.1, 0, 1)), { we: (t) => 0.75 * misch(y, Y, t), li: (t) => 0.55 + 0.45 * misch(y, Y, t) }); if (tief < 1) return; ast(X, Y, w - 0.3 - 0.16 * r(), l * 0.82, b * 0.72, tief - 1); ast(X, Y, w + 0.3 + 0.16 * r(), l * 0.82, b * 0.72, tief - 1); if (r() < 0.42) ast(X, Y, w, l * 0.74, b * 0.66, tief - 1); void h; };
    for (const a of [-0.5, 0, 0.5]) ast(0, -0.04, a, 0.3, 0.028, 3);
  },
  /** Röhrenschwämme, oben offen */
  roehren(N, r, f, g) { N.haut = HAUT.pore; const n = g ? 4 + Math.floor(3 * r()) : 4; for (let k = 0; k < n; k++) { const w = k * GOLD + r(), q = 0.07 + 0.17 * sqrt(k / n), H = (0.5 + 0.5 * r()) * (1 - 0.35 * k / n), R = 0.075 + 0.045 * r(), x = cos(w) * q, z = sin(w) * q, nx = cos(w) * 0.16, nz = sin(w) * 0.16, S = g ? 10 : 5; N.rohr([[x, -0.08, z, R * 0.7], [x + nx * 0.4, H * 0.5, z + nz * 0.4, R * 0.95], [x + nx, H, z + nz, R * 1.12]], S, (t) => farbe(f.a, f.b, t), { li: (t) => 0.45 + 0.55 * t, wulst: (a, t) => 1 + 0.08 * sin(a * 3 + t * 5 + w) }); if (g) N.rohr([[x + nx, H, z + nz, R * 1.12], [x + nx * 0.98, H + 0.012, z + nz * 0.98, R * 0.82], [x + nx * 0.7, H * 0.72, z + nz * 0.7, R * 0.55]], S, (t) => hell(f.b, 1.1 - 0.95 * t), { li: (t) => 1 - 0.85 * t }); else { const m = N.ecke(x + nx, H + 0.005, z + nz, [0, 1, 0], hell(f.a, 0.25), 0.3), L = []; for (let i = 0; i < S; i++) L.push(N.ecke(x + nx + cos(i / S * TAU) * R, H, z + nz + sin(i / S * TAU) * R, [0, 1, 0], f.b)); for (let i = 0; i < S; i++) N.i.push(m, L[i], L[(i + 1) % S]); } } },
  /** Anemone: ein Polster aus Fangarmen, das die Dünung bürstet */
  anemone(N, r, f, g) { N.haut = HAUT.weich; const n = g ? 25 : 9, l = 0.36 + 0.14 * r(); N.dreh([[0.3, -0.05], [0.36, 0.08], [0.02, 0.14]], g ? 9 : 5, () => hell(f.a, 0.8), { li: () => 0.5 }); for (let k = 0; k < n; k++) { const w = k * GOLD, q = sqrt((k + 0.5) / n), s = q * 0.95, L = l * (0.8 + 0.45 * r()) * (g ? 1 : 1.15), x = cos(w) * q * 0.32, z = sin(w) * q * 0.32, d = norm([cos(w) * s, 1.1 - 0.5 * q, sin(w) * s]), b = g ? 0.024 : 0.05; N.rohr(g ? [[x, 0.08, z, b], [x + d[0] * L * 0.55, 0.08 + d[1] * L * 0.55, z + d[2] * L * 0.55, b * 0.85], [x + d[0] * L * 1.05, 0.08 + d[1] * L * 0.94, z + d[2] * L * 1.05, b * 0.95], [x + d[0] * L * 1.1, 0.08 + d[1] * L * 1.0, z + d[2] * L * 1.1, 0]] : [[x, 0.05, z, b], [x + d[0] * L, 0.08 + d[1] * L, z + d[2] * L, 0]], 3, (t) => (t > 0.6 ? f.b : farbe(f.a, f.b, t * 0.55)), { spitz: true, we: (t) => 0.95 * t, li: (t) => 0.4 + 0.6 * t }); } },
  /** Fassschwamm */
  fass(N, r, f, g) { N.haut = HAUT.pore; const w = r() * 6, H = 0.7 + 0.3 * r(), n = 7 + Math.floor(4 * r()); N.dreh([[0.26, -0.08], [0.42, H * 0.35], [0.44, H * 0.7], [0.34, H], [0.24, H * 0.98], [0.16, H * 0.5]].slice(0, g ? 6 : 5), g ? 16 : 8, (t) => (t > 0.72 ? hell(f.a, 0.4) : farbe(f.a, f.b, t * 1.2)), { beule: (a, t) => (t > 0.7 ? 1 : 1 + 0.07 * sin(a * n + w) + 0.05 * sin(a * 2 + w)), li: (t) => (t > 0.72 ? 0.25 : 0.45 + 0.7 * t) }); },
  /** Blattkoralle: Schalen, ineinander gerollt */
  blatt(N, r, f, g) { N.haut = HAUT.blatt; const n = g ? 8 : 5, dreh = r() * 6; for (let k = 0; k < n; k++) { const w = dreh + k * GOLD, q = 0.1 + 0.5 * (k / n), auf = 0.62 - 0.36 * (k / n), B = 1.25 - 0.3 * r(), S = g ? 5 : 3, M = g ? 3 : 1; let vor = null; for (let j = 0; j <= S; j++) { const a = w + misch(-B, B, j / S) * 0.62, R = []; for (let i = 0; i <= M; i++) { const t = i / M, l = q * 0.35 + (0.34 + 0.2 * k / n) * t, y = -0.04 + auf * t ** 0.8 * (1 + 0.1 * sin(j * 2.4 + k)) - 0.06 * t * t, c = cos(a), s = sin(a); R.push(N.ecke(c * l, y, s * l, norm([-c * 0.6, 0.75, -s * 0.6]), farbe(f.a, f.b, t * t), 0.35 + 0.65 * t)); } if (vor) for (let i = 0; i < M; i++) N.i.push(vor[i], R[i], vor[i + 1], R[i], R[i + 1], vor[i + 1]); vor = R; } } },
  /** Weichkoralle: ein Bäumchen mit Knospen */
  baum(N, r, f, g) { N.haut = HAUT.weich; N.weich = 0.4; const kugel = (x, y, z, R, h) => { const S = g ? 5 : 4, P = [[0.001, -R], [R * 0.9, -R * 0.3], [R * 0.75, R * 0.6], [0.001, R]]; let vor = null; for (let k = 0; k < 4; k++) { const L = []; for (let i = 0; i < S; i++) { const a = i / S * TAU + k * 0.5, n = norm([cos(a) * P[k][0], P[k][1], sin(a) * P[k][0]]); L.push(N.ecke(x + cos(a) * P[k][0], y + P[k][1], z + sin(a) * P[k][0], n, farbe(f.a, f.b, klemm(h + 0.25 * k / 3, 0, 1)), 0.45 + 0.4 * h + 0.05 * k, 0.55 * y)); } if (vor) for (let i = 0; i < S; i++) { const e = (i + 1) % S; N.i.push(vor[i], vor[e], L[i], vor[e], L[e], L[i]); } vor = L; } }; N.rohr([[0, -0.06, 0, 0.09], [0.02, 0.35, 0.01, 0.06], [0.03, 0.72, 0, 0.03]], g ? 6 : 4, (t) => farbe(f.a, f.b, 0.6 + 0.3 * t), { we: (t) => 0.4 * t }); const n = g ? 10 : 6; for (let k = 0; k < n; k++) { const t = 0.32 + 0.68 * (k / (n - 1)), w = k * GOLD + 1, q = 0.3 * sin(PI * (0.25 + 0.68 * t)); kugel(cos(w) * q, 0.12 + 0.72 * t, sin(w) * q, (g ? 0.125 : 0.16) * (1.1 - 0.35 * t), t); } N.weich = 0; },
  /** Riesenmuschel mit farbigem Mantel */
  muschel(N, r, f, g) { N.haut = HAUT.blatt; const S = g ? 9 : 5, w = 0.55; for (const e of [-1, 1]) { let vor = null; for (let k = 0; k <= S; k++) { const a = misch(-1.35, 1.35, k / S), z = 0.085 * cos(a * 7) * cos(a), x = sin(a) * 0.62, h = cos(a) * 0.52; const R = [N.ecke(x * 0.7, 0, e * 0.05, norm([x, 0.1, e]), [0.42, 0.38, 0.34], 0.5), N.ecke(x, h * 0.62 + 0.05, e * (0.3 * w + 0.12 + z), norm([x * 0.4, 0.1, e]), [0.66, 0.62, 0.55], 0.8), N.ecke(x * 0.96, h + 0.06, e * (0.34 * w + z), norm([x * 0.2, 0.8, e * 0.5]), [0.8, 0.76, 0.68], 1), N.ecke(x * 0.82, h * 0.86 + 0.05, e * (0.16 * w + z * 0.8), norm([0, 1, -e * 0.4]), f.b, 0.95, 0.12), N.ecke(x * 0.66, h * 0.6, e * 0.015, norm([0, 1, -e]), f.a, 0.45, 0.05)]; if (vor) for (let i = 0; i < 4; i++) N.i.push(vor[i], R[i], vor[i + 1], R[i], R[i + 1], vor[i + 1]); vor = R; } } },
  /** Kleines, das die Lücken füllt: Finger, Knubbel, Scheiben, Algenbüschel – wenige Dreiecke, dafür viele davon */
  finger(N, r, f, g) { N.haut = HAUT.ast; const n = g ? 7 : 4; for (let k = 0; k < n; k++) { const w = k * GOLD + r(), q = 0.34 * sqrt(k / n), H = (0.5 + 0.5 * r()) * (1 - 0.5 * q), c = cos(w), s = sin(w); N.rohr([[c * q, -0.08, s * q, 0.12], [c * q * 1.5, H, s * q * 1.5, 0]], 4, (t) => farbe(f.a, f.b, t), { spitz: true, li: (t) => 0.35 + 0.65 * t }); } },
  knubbel(N, r, f, g) { N.haut = HAUT.hirn; const S = g ? 12 : 5; N.dreh([[0.52, -0.12], [0.55, 0.12], [0.36, 0.4], [0.01, 0.5]], S, (t) => farbe(f.a, f.b, 0.2 + 0.7 * t), { beule: (a) => 1 + 0.12 * sin(a * 2 + r() * 0.1), li: (t) => 0.4 + 0.6 * t }); },
  scheiben(N, r, f, g) { N.haut = HAUT.blatt; for (let k = 0; k < (g ? 3 : 2); k++) { const F = new Form(), S = g ? 15 : 7; F.haut = HAUT.blatt; F.dreh([[0.05, -0.03], [0.5, 0.05], [0.01, 0.02]], S, (t) => farbe(f.b, f.a, abs(t - 0.5) * 2), { beule: (a, t) => 1 + 0.14 * sin(a * 3 + k), li: () => 0.9 }); N.fuege(F, [0.16 * k - 0.1, 0.04 + 0.17 * k, 0.12 * sin(k * 3)], [0.24 * cos(k * 2), 1, 0.24 * sin(k * 2)], k * 2, 1 - 0.2 * k, { licht: 0.65 + 0.17 * k }); } },
  algen(N, r, f, g) { N.haut = HAUT.weich; for (let k = 0; k < (g ? 9 : 5); k++) { const w = k * GOLD + r(), c = cos(w), s = sin(w), q = 0.24 * sqrt(k / 9), H = 0.55 + 0.5 * r(); N.band([[c * q, -0.05, s * q], [c * (q + 0.14), H * 0.6, s * (q + 0.14)], [c * (q + 0.36), H, s * (q + 0.36)]], [-s, 0, c], (t) => (t > 0.99 ? 0 : 0.075 * (1 - 0.4 * t)), norm([c * 0.3, 1, s * 0.3]), (t) => farbe(f.a, f.b, t), { we: (t) => 0.9 * t, li: (t) => 0.35 + 0.65 * t }); } },
  /** Röhrenwürmer der Tiefe: Bündel mit leuchtenden Kronen */
  wuermer(N, r, f, g) { N.haut = HAUT.weich; const n = g ? 13 : 6; for (let k = 0; k < n; k++) { const w = k * GOLD + r(), q = 0.34 * sqrt((k + 0.3) / n), H = 0.45 + 0.55 * r(), x = cos(w) * q, z = sin(w) * q, x1 = x * 1.5, z1 = z * 1.5; N.glut = 0; N.rohr([[x, -0.05, z, 0.026], [x1, H, z1, 0.022]], g ? 4 : 3, (t) => farbe([0.35, 0.33, 0.3], [0.6, 0.58, 0.52], t), { we: (t) => 0.25 * t, li: (t) => 0.4 + 0.6 * t }); N.glut = 0.9; const m = g ? 7 : 4; for (let i = 0; i < m; i++) { const a = i / m * TAU + k, d = [cos(a) * 0.09, 0.09, sin(a) * 0.09]; N.band([[x1, H - 0.01, z1], [x1 + d[0] * 0.7, H + d[1], z1 + d[2] * 0.7], [x1 + d[0] * 1.35, H + d[1] * 1.15, z1 + d[2] * 1.35]], [-sin(a), 0, cos(a)], (t) => 0.018 * (1 - t * t), norm([-d[0], 0.5, -d[2]]), (t) => farbe(f.a, f.b, t), { we: (t) => 0.3 + 0.4 * t }); } } N.glut = 0; },
  /** Leuchtende Knospen auf dünnen Stielen */
  lampen(N, r, f, g) { N.haut = HAUT.weich; const n = g ? 9 : 5; for (let k = 0; k < n; k++) { const w = k * GOLD + r(), q = 0.3 * sqrt(k / n), H = 0.35 + 0.75 * r(), x = cos(w) * q, z = sin(w) * q, bx = x + cos(w) * 0.22 * H, bz = z + sin(w) * 0.22 * H, R = 0.045 + 0.05 * r(); N.glut = 0.08; N.rohr([[x, -0.04, z, 0.018], [misch(x, bx, 0.3), H * 0.6, misch(z, bz, 0.3), 0.013], [bx, H, bz, 0.01]], 3, () => hell(f.a, 0.5), { we: (t) => 0.8 * t * H }); N.glut = 1; const S = g ? 6 : 4; let vor = null; for (let j = 0; j < 4; j++) { const a = j / 3 * PI, L = []; for (let i = 0; i < S; i++) { const b = i / S * TAU, n3 = [sin(a) * cos(b), -cos(a), sin(a) * sin(b)]; L.push(N.ecke(bx + n3[0] * R, H + R * 0.8 + n3[1] * R * 1.25, bz + n3[2] * R, n3, farbe(f.a, f.b, j / 3), 1, 0.8 * H)); } if (vor) for (let i = 0; i < S; i++) { const e = (i + 1) % S; N.i.push(vor[i], vor[e], L[i], vor[e], L[e], L[i]); } vor = L; } } N.glut = 0; },
};

/** Ein Stein: Kugel aus Ringen, verbeult, unten flach. R, H: Breite und Höhe in Metern, voll 0…1: wie viel davon verkrustet ist. @returns {function} Punkt und Normale zu einer Richtung */
function stein(N, r, { R, H, fein, farben, kruste = 1, voll = 0 }) {
  const w = [r() * 9, r() * 9, r() * 9, r() * 9], d = (x, y, z) => 1 + 0.24 * sin(x * 2.1 + w[0]) * sin(z * 2.4 + w[1]) + 0.16 * sin(y * 3.7 + x * 2.9 + w[2]) + 0.13 * abs(sin(z * 5.1 + y * 4.3 + 1.2 * sin(x * 3.3) + w[3])) - 0.06 + (fein ? 0.07 * sin(x * 9 + w[1]) * sin(z * 10.3 + y * 7) : 0), ort = (n) => { const q = d(n[0], n[1], n[2]); return [n[0] * R * q, max(-0.35 * H, n[1] * H * q * (n[1] < 0 ? 0.4 : 1)), n[2] * R * q]; };
  const S = fein ? 22 : 9, M = fein ? 9 : 4, nrm = (n) => { const e = 0.06, t1 = norm(abs(n[1]) > 0.9 ? kreuz(n, [1, 0, 0]) : kreuz(n, [0, 1, 0])), t2 = kreuz(n, t1), A = ort(norm([n[0] + t1[0] * e, n[1] + t1[1] * e, n[2] + t1[2] * e])), B = ort(norm([n[0] - t1[0] * e, n[1] - t1[1] * e, n[2] - t1[2] * e])), C = ort(norm([n[0] + t2[0] * e, n[1] + t2[1] * e, n[2] + t2[2] * e])), D = ort(norm([n[0] - t2[0] * e, n[1] - t2[1] * e, n[2] - t2[2] * e])); let v = kreuz([A[0] - B[0], A[1] - B[1], A[2] - B[2]], [C[0] - D[0], C[1] - D[1], C[2] - D[2]]); v = norm(v); return v[0] * n[0] + v[1] * n[1] + v[2] * n[2] < 0 ? [-v[0], -v[1], -v[2]] : v; };
  N.haut = HAUT.stein; let vor = null; for (let j = 0; j <= M; j++) { const a = misch(-0.32, 0.5, j / M) * PI, L = []; for (let i = 0; i < S; i++) { const b = i / S * TAU + j * 0.31, n = [cos(a) * cos(b), sin(a), cos(a) * sin(b)], p = ort(n), v = nrm(n), k = sin(p[0] * 2.3 + w[0]) * sin(p[2] * 2.7 + w[1]) + 0.6 * sin(p[1] * 4 + w[2]), f = k > 0.25 - 1.3 * voll && kruste ? farbe(farben.stein, farben.kruste[Math.floor(abs(k * 7 + w[3])) % 4], 0.75 * kruste) : farbe(farben.stein2, farben.stein, 0.5 + 0.5 * v[1]); L.push(N.ecke(p[0], p[1], p[2], v, f, 0.28 + 0.72 * glatt(-0.3, 0.75, p[1] / H + 0.35 * v[1]))); } if (vor) for (let i = 0; i < S; i++) { const g = (i + 1) % S; N.i.push(vor[i], vor[g], L[i], vor[g], L[g], L[i]); } vor = L; }
  return (n) => ({ p: ort(n), n: nrm(n) });
}

const REGEL = ['geweih', 'hirn', 'tisch', 'faecher', 'roehren', 'anemone', 'blatt', 'fass', 'baum', 'geweih', 'muschel', 'anemone'], KLEIN = ['finger', 'knubbel', 'scheiben', 'algen', 'finger', 'knubbel'];
/** Wie sehr ein Gewächs nach oben strebt, statt von der Wand abzustehen */
const AUF = { tisch: 7, geweih: 1.3, faecher: 2.2, roehren: 1.4, fass: 1.6, baum: 1.2, muschel: 1.4, blatt: 0.8, wuermer: 1.3, lampen: 2, algen: 1.2, finger: 0.7 };

/**
 * Ein Riffstock: Stein, rundum besetzt – ein paar große Gewächse, die ihn prägen, und viel Kleines dazwischen. @param {number} nr der wievielte, reich 0…1:
 * wie viele Arten und wie dicht @param {Array} arten Netze eigener Meeresgewächse von GENESIS { p, n, c, i, h, r }
 * @param {object} o { art: 'stock' | 'garten' | 'glut' }
 */
export function riffstock(seed, nr, farben, arten, fein, reich, { art = 'stock' } = {}) {
  const r = rng(seed * 131 + nr * 977 + (art === 'glut' ? 5 : 0)), N = new Form(), gross = art === 'stock', tief = art === 'glut', R = gross ? 1.35 + 0.7 * r() : 0.45 + 0.25 * r(), H = gross ? 0.65 + 0.85 * r() : 0.18 + 0.14 * r(), auf = stein(N, r, { R, H, fein, farben, kruste: tief ? 0.25 : 1 }), W = tief ? ['wuermer', 'lampen', 'lampen', 'faecher', 'wuermer', 'roehren'] : REGEL, reihe = farben.reihe, nah = (g, k) => (tief ? { a: hell(farben.glut[g % 4], 0.55), b: farben.glut[g % 4] } : reihe[(g * 2 + k) % reihe.length]);
  const leit = [W[Math.floor(r() * W.length)], W[Math.floor(r() * W.length)]], sorten = max(3, Math.round(3 + reich * 6)), gruppe = Array.from({ length: sorten }, () => ({ w: W[Math.floor(r() * W.length)], f: Math.floor(r() * 9) }));
  const setze = (n, versatz, waehle) => { for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, y = gross ? 1 - 1.08 * t : 1 - 0.85 * t, s = sqrt(max(0, 1 - y * y)), w = k * GOLD + nr + versatz, { p, n: v } = auf(norm([cos(w) * s, y, sin(w) * s])), [F, name, g] = waehle(k, t, r(), r(), r()), a = r() * TAU, licht = 0.5 + 0.5 * glatt(-0.2, 0.7, p[1] / H); if (F?.zahl) N.fuege(F, [p[0] - v[0] * 0.06 * g, p[1] - v[1] * 0.06 * g, p[2] - v[2] * 0.06 * g], norm([v[0], v[1] + (AUF[name] ?? 0.25), v[2]]), a, g, { licht }); } };
  setze(Math.round((gross ? 9 : 4) + (gross ? 6 : 3) * reich), 0, (k, t, a, b, c) => {
    const eigen = !tief && arten.length && a > 0.8 - 0.15 * reich, q = a < 0.45 ? { w: leit[k % 2], f: nr * 3 + (k % 2) * 2 } : gruppe[Math.floor(b * sorten)], g = gross ? (0.55 + 0.6 * c) * (1.2 - 0.45 * t) : 0.34 + 0.36 * c, F = new Form(); if (eigen) { const A = arten[Math.floor(b * arten.length)]; if (fein || A.i.length < 900) fremd(F, A); return [F, 'algen', g]; }
    WUCHS[q.w](F, rng(seed + nr * 71 + k * 13), nah(q.f, 0), fein); return [F, q.w, g];
  });
  setze(Math.round((gross ? 20 : 7) + (gross ? 16 : 5) * reich) >> (fein ? 0 : 1), 1.3, (k, t, a, b, c) => { const F = new Form(), q = KLEIN[Math.floor(a * KLEIN.length)]; WUCHS[q](F, rng(seed + nr * 37 + k * 17), nah(Math.floor(b * 9), k), fein); return [F, q, (gross ? 0.2 + 0.3 * c : 0.12 + 0.16 * c) * (fein ? 1 : 1.3)]; });
  return N.fertig();
}

/** Ein Riff von weitem: ein verkrusteter Stein, dicht besetzt mit Büschen und flachen Platten in den gedämpften Farben der nahen Stöcke. Eine einzige Form für alle; Größe und Ton kommen vom Platz */
export function riffFern(seed, farben) {
  const r = rng(seed * 53 + 11), N = new Form(), auf = stein(N, r, { R: 1.5, H: 1.35, fein: false, farben, voll: 0.6 }), n = 25;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, y = 1 - 1.05 * t, s = sqrt(1 - y * y), w = k * GOLD, { p, n: v } = auf(norm([cos(w) * s, y, sin(w) * s])), f = farben.reihe[(k * 4) % farben.reihe.length], m = 0.8 + 0.4 * r(), a = hell(farbe(f.a, farben.stein2, 0.4), m), b = hell(farbe(f.b, farben.stein, 0.4), m), platte = k % 4 === 1, q = r() * 6, F = new Form(); F.haut = k % 4 === 2 ? HAUT.hirn : HAUT.ast;
    if (platte) F.dreh([[1, 0.24], [0.02, 0.34]], 7, (t) => farbe(b, a, 0.7 * t), { beule: (w, t) => (t < 0.5 ? 1 + 0.16 * sin(w * 3 + q) : 1) }); else F.dreh([[0.42, -0.1], [0.46, 0.38], [0.02, 0.6]], 5, (t) => farbe(a, b, t), { beule: (w, t) => 1 + 0.24 * sin(w * 2 + q + 3 * t), li: (t) => 0.3 + 0.7 * t });
    N.fuege(F, p, norm([v[0], v[1] + (platte ? 5 : 0.8), v[2]]), q, (platte ? 0.42 + 0.3 * r() : 0.34 + 0.4 * r()) * (1.15 - 0.35 * t));
  }
  return N.fertig();
}

/** Ein Gewächs von GENESIS als Teil eines Stocks. A: { position, normal, color, index } aus seinem Netz, Höhe h */
function fremd(F, A) { const s = 1 / max(A.h, A.r * 1.3, 0.01), ab = F.zahl; F.haut = HAUT.blatt; for (let i = 0; i < A.p.length; i += 3) { const y = A.p[i + 1] * s; F.ecke(A.p[i] * s, y, A.p[i + 2] * s, [A.n[i], A.n[i + 1], A.n[i + 2]], [min(1, A.c[i] / 255 * 1.5 + 0.03), min(1, A.c[i + 1] / 255 * 1.5 + 0.03), min(1, A.c[i + 2] / 255 * 1.5 + 0.03)], 0.45 + 0.55 * klemm(y * 1.6, 0, 1), 0.35 * klemm(y, 0, 1)); } for (const q of A.i) F.i.push(q + ab); }

/** Ein einzelner Felsbrocken, bis auf Krusten kahl */
export function brocken(seed, nr, farben, fein) { const r = rng(seed * 17 + nr * 313 + 9), N = new Form(); stein(N, r, { R: 0.9 + 0.3 * r(), H: 0.55 + 0.5 * r(), fein, farben, kruste: 0.55 }); return N.fertig(); }

/** Tang: ein Stiel, der sich mit Blättern zum Licht zieht. Höhe 1, die Breite gilt für zehn Meter */
export function tang(seed, farben, fein) {
  const r = rng(seed * 29 + 3), N = new Form(), G = fein ? 9 : 3, st = (t) => [0.012 * sin(t * 7 + 1), t, 0.012 * cos(t * 5)], we = (t) => t ** 1.3; N.haut = HAUT.blatt; N.rohr(Array.from({ length: G + 1 }, (_, k) => [...st(k / G), 0.0032 * (1 - 0.5 * k / G)]), 3, (t) => farbe(farben.tang, farben.tang2, t), { we, li: (t) => 0.5 + 0.5 * t });
  const n = fein ? 36 : 13; for (let k = 0; k < n; k++) { const t = 0.05 + 0.94 * ((k + 0.4 * r()) / n), w = k * GOLD, o = st(t), l = (0.11 + 0.06 * r()) * (1 - 0.35 * t) * (fein ? 1 : 1.35), b = l * (fein ? 0.15 : 0.24), c = cos(w), s = sin(w), p = (q) => [o[0] + c * l * q, o[1] + l * (0.5 * q - 0.42 * q * q), o[2] + s * l * q]; N.band(fein ? [p(0), p(0.33), p(0.7), p(1)] : [p(0), p(0.5), p(1)], [-s, 0, c], (q) => b * sin(PI * min(1, 0.12 + 0.88 * q)) ** 0.7 * (q > 0.99 ? 0 : 1), norm([-c * 0.25, 1, -s * 0.25]), (q) => farbe(farben.tang, farben.tang2, 0.25 + 0.75 * q * (0.6 + 0.4 * t)), { we: (q) => we(t) + 0.06 * q, li: () => 0.55 + 0.45 * t }); }
  return N.fertig();
}
/** Ein Büschel Seegras, Höhe 1 */
export function seegras(farben, halme = 9) { const N = new Form(); N.haut = HAUT.blatt; for (let k = 0; k < halme; k++) { const w = k * GOLD, q = 0.3 * sqrt((k + 0.3) / halme), h = 0.6 + 0.4 * ((k * 0.618) % 1), a = w + 0.8 * ((k * 0.754) % 1), n = 0.22 + 0.2 * ((k * 0.37) % 1), c = cos(a), s = sin(a), x = cos(w) * q, z = sin(w) * q; N.band([0, 0.36, 0.7, 1].map((t) => [x + c * n * h * t * t, h * t * (1 - 0.08 * t), z + s * n * h * t * t]), [-s, 0, c], (t) => (t > 0.99 ? 0 : 0.034 * (1 - 0.35 * t)), norm([-c * 0.35, 0.9, -s * 0.35]), (t) => farbe(farben.gras, farben.gras2, t), { we: (t) => t * t, li: (t) => 0.35 + 0.65 * t }); } return N.fertig(); }
