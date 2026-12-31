// Haine: die Bäume der Oberwelt.
//
// GENESIS erfindet Pflanzen, aber keinen Wald – seine höchste reicht einem Baum bis ans Knie. Landschaft braucht Größe: etwas,
// das über den Hügel ragt, Schatten wirft und einen Rand hat, aus dem man heraustritt. Jede Welt bekommt darum fünf eigene
// Baumgestalten, gewachsen aus ihrer Startzahl: Schirme, Wolken, Flammen, Weiden – mit Zweigen voller Blätter (laub.js) in den
// Farben ihres Klangs (farbklang.js). Zwei tragen Laub, zwei blühen, einer ist etwas Besonderes. Dazu zwei Sträucher, die Hänge und Waldränder füllen.
//
// Sie stehen in Hainen, nicht im Raster: wald() sagt, wo Wald ist, und der Boden (boden.js) liegt dort im Schatten, auch wenn die
// Bäume selbst nur noch Bilder sind. Jeder Hain hat seine Art. Auf freien Wiesen steht hier und da ein einzelner alter Baum, und
// zu den besonderen Orten führt eine Allee.

import { rng } from '../../core/math.js';
import { oklch } from '../../evolve/color.js';
import { ZWEIG, packe, zweig as angabe } from '../../evolve/domains/blatt.js';
import { makeName } from '../../evolve/library.js';
import { tonMisch } from './farbklang.js';
import { LAUB, NADEL, naechste } from './natur.js';
import { lage, rauschen } from './stoff.js';

const TAU = 6.283185307, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Wie sehr hier Wald ist, 0…1; Zwilling von gwWald (boden.js). h: Höhe über dem Meer, s: Steigung */
export const wald = (x, z, h, s) => glatt(0.56, 0.665, rauschen(x * 0.0036 + 41.3, z * 0.0036 + 41.3) * 0.62 + rauschen(x * 0.019 + 11.7, z * 0.019 + 11.7) * 0.26 + rauschen(x * 0.083 + 5.3, z * 0.083 + 5.3) * 0.12) * (1 - glatt(0.5, 0.75, s)) * glatt(4, 9, h) * (1 - glatt(0.34, 0.5, h / lage.amp));

// ───────────────────────────────────────────────────────────────── Wuchs ──

/** Hin und her zwischen 0,06 und 0,94: legt ein Bild ohne Naht über eine Fläche */
const zick = (q) => 0.06 + 0.88 * Math.abs((((q % 2) + 2) % 2) - 1);
/** Sammelt ein Netz: Rohre (Holz) und Zweige. b: die vier Zahlen für den Blattstoff (evolve/domains/blatt.js), 0 heißt Holz */
class Netz {
  constructor() { this.p = []; this.n = []; this.c = []; this.b = []; this.i = []; }
  /** t, u: Stelle im Bild des Zweigs, längs 0 … 1 und quer −1 … 1; k: Kachel (laub.js), −1 heißt Holz; z0: Zufall 0 … 1, fern: Ast statt Zweig */
  ecke(x, y, z, nx, ny, nz, f, t = 0, u = 0, k = -1, z0 = 0, fern = false, holz = null) { const l = Math.hypot(nx, ny, nz) || 1; if (k < 0) this.b.push(...(holz || [0, 0, 0, 0])); else packe(this.b, this.p.length / 3, t, u, ZWEIG, angabe(k, z0, fern), 0, z0); this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.c.push(f[0], f[1], f[2]); return this.p.length / 3 - 1; }
  /**
   * Ast: Punkte [x, y, z, Dicke]. rinde: Nummer der Rinde (1 Eiche, 2 Birke, 3 Kiefer, 4 Weide), 0: keine. Jede Ecke weiß, wie viele Meter sie den Ast hinauf liegt und wo am Umfang; der Umfang trägt eine ganze Zahl
   * von Bildern, darum schließt sich das Muster. stamm: Wurzelanläufe und Wülste, wie sie ein alter Stamm hat
   */
  rohr(P, kanten, f0, f1, rinde = 0, stamm = 0) {
    let vor = null, weg = 0; const N = P.length, mal = klemm(Math.round((TAU * P[0][3] * 0.8) / 1.1), 1, 8), K = kanten + 1; for (let k = 0; k < N; k++) { const a = P[Math.max(0, k - 1)], b = P[Math.min(N - 1, k + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; if (k) weg += Math.hypot(P[k][0] - a[0], P[k][1] - a[1], P[k][2] - a[2]); d.forEach((x, i) => { d[i] = x / l; }); const u = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [1, 0, 0], ul = Math.hypot(...u) || 1; u.forEach((x, i) => { u[i] = x / ul; }); const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], t = k / (N - 1), f = [0, 1, 2].map((i) => misch(f0[i], f1[i], t)), R = [], fuss = stamm * Math.exp(-weg * 2.4);
      for (let e = 0; e < K; e++) { const w = ((e % kanten) / kanten) * TAU, c = Math.cos(w), s = Math.sin(w), r = P[k][3] * (1 + 0.34 * fuss * Math.max(0, Math.sin(w * 4 + stamm * 9)) ** 1.5 + 0.05 * stamm * Math.sin(w * 3 + weg * 1.7 + stamm * 5)), nx = u[0] * c + v[0] * s, ny = u[1] * c + v[1] * s, nz = u[2] * c + v[2] * s; R.push(this.ecke(P[k][0] + nx * r, P[k][1] + ny * r, P[k][2] + nz * r, nx, ny, nz, f, 0, 0, -1, 0, false, rinde ? [klemm(Math.round(weg * 10), 0, 255), Math.round((e / kanten) * 255), rinde, mal * 16 + 8] : null)); } if (vor) for (let e = 0; e < kanten; e++) this.i.push(vor[e], R[e], vor[e + 1], vor[e + 1], R[e], R[e + 1]); vor = R; }
  }
  /**
   * Ein Zweig als Fläche mit Bild (laub.js), nah in der Mitte gewölbt und zur Spitze hin hängend (vier Dreiecke), fern flach (zwei). n: Normale für das Licht – sie gehört der Laubwolke, nicht der
   * Fläche, sonst sähe man die Tafeln –, t: wohin er wächst, s: quer dazu, l: Länge, b: halbe Breite, f0, f1: Farbe am Ansatz und an der Spitze, k: Kachel des Bilds, fern: Ast statt Zweig
   */
  zweig(x, y, z, n, t, s, l, b, f0, f1, k, fein = false, fern = !fein) {
    const z0 = (this.p.length * 0.2360679) % 1, p = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], P = (q, w, c) => this.ecke(x + t[0] * l * q + s[0] * b * w - p[0] * b * 0.3 * Math.abs(w), y + t[1] * l * q + s[1] * b * w - p[1] * b * 0.3 * Math.abs(w) - q * q * l * 0.14, z + t[2] * l * q + s[2] * b * w - p[2] * b * 0.3 * Math.abs(w), n[0] + s[0] * w * 0.3, n[1] + s[1] * w * 0.3, n[2] + s[2] * w * 0.3, c, q, w, k, z0, fern);
    if (!fein) { const a = P(0, -1, f0), e = P(0, 1, f0), g = P(1, 1, f1), h = P(1, -1, f1); this.i.push(a, e, g, a, g, h); return; }
    const a = P(0, -1, f0), m = P(0, 0, f0), e = P(0, 1, f0), g = P(1, 1, f1), o = P(1, 0, f1), h = P(1, -1, f1); this.i.push(a, m, o, a, o, h, m, e, g, m, g, o);
  }
  /** Der dunkle Kern einer Laubwolke: hält das Licht auf, damit man nicht hindurchsieht. Auch er besteht aus Zweigen (Kachel k): Von unten sähe man sonst einen Klumpen */
  kern(x, y, z, a, b, f0, f1, fein, k = -1) { const N = fein ? 10 : 5, M = fein ? 5 : 2, R = []; for (let j = 0; j <= M; j++) { const v = (j / M) * Math.PI, L = []; for (let i = 0; i < N; i++) { const u = (i / N) * TAU + j * 0.4, q = 1 + 0.12 * Math.sin(u * 3 + j * 2 + x), d = [Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)], t = klemm(d[1] * 0.5 + 0.42, 0, 1), f = [0, 1, 2].map((k) => misch(f0[k] * 0.62, f1[k] * 0.5, t * t)); L.push(this.ecke(x + d[0] * a * q, y + d[1] * b * q, z + d[2] * a * q, d[0], d[1] + 0.25, d[2], f, zick(j), zick(i) * 2 - 1, k, 0, true)); } R.push(L); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const k = (i + 1) % N; this.i.push(R[j][i], R[j][k], R[j + 1][i], R[j][k], R[j + 1][k], R[j + 1][i]); } }
  fertig() { let hoch = 0, rad = 0; for (let i = 0; i < this.p.length; i += 3) { hoch = Math.max(hoch, this.p[i + 1]); rad = Math.max(rad, Math.hypot(this.p[i], this.p[i + 2])); } return { position: Float32Array.from(this.p), normal: Float32Array.from(this.n), color: Uint8Array.from(this.c, (x) => Math.round(klemm(x, 0, 1) * 255)), blatt: Uint8Array.from(this.b), index: Uint32Array.from(this.i), height: hoch, radius: rad }; }
}

/** Das Gerüst eines Baums: Äste und Laubwolken [x, y, z, Halbmesser waagrecht, senkrecht]. Beide Feinheiten teilen es */
function geruest(art, r) {
  const A = [], W = [], H = { schirm: 9 + 4 * r(), wolke: 8 + 4.5 * r(), flamme: 12 + 6 * r(), weide: 9.5 + 3.5 * r(), strauch: 1.75 + 1.1 * r() }[art], dick = H * (0.026 + 0.012 * r()), nx = (r() - 0.5) * 0.22 * H, nz = (r() - 0.5) * 0.22 * H, kr = art === 'schirm' ? 0.62 : art === 'flamme' ? 0.94 : art === 'weide' ? 0.6 : 0.5, stamm = (t) => [nx * t * t + Math.sin(t * 4 + nx) * 0.02 * H, H * kr * t, nz * t * t + Math.cos(t * 3.3 + nz) * 0.02 * H]; { const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([...stamm(t), dick * (i === 0 ? 1.75 : 1 - 0.5 * t)]); } A.push(P); }
  const ast = (t0, a, weit, hoch, d) => { const S = stamm(t0), e = [S[0] + Math.cos(a) * weit, S[1] + hoch, S[2] + Math.sin(a) * weit], P = []; for (let i = 0; i <= 4; i++) { const t = i / 4; P.push([misch(S[0], e[0], t ** 0.8), misch(S[1], e[1], t ** 1.35), misch(S[2], e[2], t ** 0.8), d * (1 - 0.72 * t)]); } A.push(P); return e; };
  if (art === 'strauch') { A.length = 0; const n = 6; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.7, q = H * (0.16 + 0.2 * r()), y = H * (0.42 + 0.22 * r()), P = []; for (let k = 0; k <= 3; k++) { const t = k / 3; P.push([Math.cos(a) * q * t ** 0.8, y * t - 0.05, Math.sin(a) * q * t ** 0.8, dick * 0.62 * (1 - 0.6 * t)]); } A.push(P); W.push([Math.cos(a) * q * 1.15, y, Math.sin(a) * q * 1.15, H * (0.24 + 0.09 * r()), H * (0.2 + 0.08 * r())]); } W.push([0, H * 0.7, 0, H * 0.3, H * 0.27]); }
  else if (art === 'schirm') { const n = 5 + Math.floor(3 * r()), R = H * (0.36 + 0.1 * r()); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.5, e = ast(0.72 + 0.26 * r(), a, R * (0.62 + 0.3 * r()), H * (0.24 + 0.08 * r()), dick * 0.5); W.push([e[0], e[1] + H * 0.02, e[2], R * (0.42 + 0.12 * r()), R * 0.17]); } W.push([nx, H * 0.93, nz, R * 0.62, R * 0.2]); }
  else if (art === 'wolke') { const n = 5 + Math.floor(2 * r()), R = H * (0.26 + 0.06 * r()); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.7, e = ast(0.6 + 0.35 * r(), a, R * (0.75 + 0.35 * r()), H * (0.12 + 0.16 * r()), dick * 0.55); W.push([e[0], e[1] + R * 0.2, e[2], R * (0.55 + 0.2 * r()), R * (0.46 + 0.14 * r())]); } W.push([nx, H * 0.8, nz, R * 0.85, R * 0.72]); W.push([nx * 0.5, H * 0.62, nz * 0.5, R * 0.9, R * 0.5]); }
  else if (art === 'flamme') { const n = 7, R = H * (0.105 + 0.03 * r()); for (let i = 0; i < n; i++) { const t = 0.2 + 0.8 * (i / (n - 1)), S = stamm(t), g = Math.sin(Math.PI * (0.16 + 0.8 * t)) ** 0.8; W.push([S[0] + (r() - 0.5) * R * 0.7, S[1] + R * 0.6, S[2] + (r() - 0.5) * R * 0.7, R * (0.45 + 0.85 * g), R * (1 + 0.5 * r())]); } }
  else { const n = 6, R = H * (0.3 + 0.05 * r()); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.5, e = ast(0.7 + 0.28 * r(), a, R * (0.7 + 0.25 * r()), H * (0.22 + 0.08 * r()), dick * 0.5); W.push([e[0], e[1], e[2], R * 0.42, R * 0.26]); } W.push([nx, H * 0.88, nz, R * 0.7, R * 0.34]); }
  return { A, W, H, art };
}

/** Welche Zweige zu welcher Gestalt passen (Kacheln in laub.js); die Startzahl wählt */
const KACHEL = { schirm: [0, 1], wolke: [6, 0], flamme: [1, 1, 5], weide: [4], strauch: [0, 1] };
/** Quer zu einer Richtung t, um v gedreht */
const quer = (t, v) => { const c = Math.cos(v), e = Math.sin(v), h = Math.abs(t[1]) < 0.92 ? [t[2], 0, -t[0]] : [1, 0, 0], hl = Math.hypot(...h) || 1, i = h.map((q) => q / hl), j = [t[1] * i[2] - t[2] * i[1], t[2] * i[0] - t[0] * i[2], t[0] * i[1] - t[1] * i[0]]; return [0, 1, 2].map((q) => i[q] * c + j[q] * e); };
/**
 * Die Zweige an einer Stelle [X, Y, Z] der Laubwolke; d: Richtung nach außen, auf: wie sehr sie nach oben streben, gr: Größe, C: Farbe, k: Kachel. Nah sind es zwei, die aus der Wolke herauswachsen, jeder
 * um seine Achse anders gedreht; mal sieht man die Fläche, mal die Kante. Innen beginnen sie im Dunkeln, an der Spitze stehen sie im Licht. Fern ist es eine große Tafel; die liegt auf der Wolke wie eine
 * Schindel, damit wenige davon von jeder Seite dicht sind
 */
function zweige(N, r, X, Y, Z, d, auf, gr, grenze, breit, C, k, fein) {
  const no = [d[0] * 0.9, d[1] * 0.8 + 0.4, d[2] * 0.9]; for (let e = 0, m = fein ? 2 : 1; e < m; e++) {
    const v = r() * TAU + e * 2.1, l = Math.min(gr * (1.15 + 0.6 * r()), grenze), b = l * breit, c = Math.cos(v), s = Math.sin(v);
    if (fein) { const t = [d[0] * 0.8 + c * 0.62, d[1] * 0.62 + auf + (r() - 0.5) * 0.7, d[2] * 0.8 + s * 0.62], tl = Math.hypot(...t) || 1, u = t.map((g) => g / tl); N.zweig(X - u[0] * l * 0.66, Y - u[1] * l * 0.66, Z - u[2] * l * 0.66, no, u, quer(u, r() * TAU), l, b, C.map((g) => g * 0.72), C.map((g) => g * 1.3), k, true); continue; }
    const t0 = [c, (r() - 0.66) * 1.1, s], p = t0[0] * d[0] + t0[1] * d[1] + t0[2] * d[2], t = t0.map((g, i) => g - d[i] * p * 0.75), tl = Math.hypot(...t) || 1, u = t.map((g) => g / tl), q = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], ql = Math.hypot(...q) || 1; N.zweig(X - u[0] * l * 0.45, Y - u[1] * l * 0.45, Z - u[2] * l * 0.45, no, u, q.map((g) => g / ql), l, b, C.map((g) => g * 0.92), C.map((g) => g * 1.12), k);
  }
}

/** Kleidet ein Gerüst ein. fein: nah (rund 2500 Dreiecke) oder fern (rund 300) */
function kleide(G, f, fein, saat) {
  const N = new Netz(), r = rng(saat), { A, W, H, art } = G; A.forEach((P, i) => N.rohr(fein ? P : [P[0], P[Math.floor(P.length / 2)], P[P.length - 1]], fein ? (i ? 5 : 11) : i ? 3 : 5, f.holz, f.ast, f.rinde || 1, fein && !i && art !== 'strauch' ? 0.6 + 0.4 * ((saat * 0.618) % 1) : 0)); let V = 0; for (const w of W) V += (w[3] * w[3] * w[4]) ** (2 / 3); const alle = art === 'strauch' ? (fein ? 90 : 30) : fein ? 250 : 74, gr = Math.sqrt(V / alle) * (fein ? 2.5 : 2.9), kachel = KACHEL[art][saat % KACHEL[art].length], auf = { schirm: 0.3, wolke: 0.05, flamme: -0.12, weide: -0.1, strauch: 0.25 }[art];
  for (const [x, y, z, a, b] of W) {
    N.kern(x, y, z, a * (fein ? 0.62 : 0.78), b * (fein ? 0.62 : 0.78), f.tief, f.hell, fein, kachel); const n = Math.max(6, Math.round((alle * (a * a * b) ** (2 / 3)) / V)); for (let k = 0; k < n; k++) {
      const cy = 1 - (2 * (k + 0.5)) / n, s = Math.sqrt(Math.max(0, 1 - cy * cy)), w = k * 2.399963 + saat, d = [Math.cos(w) * s, cy, Math.sin(w) * s], q = 0.72 + 0.28 * r(), Y = y + d[1] * b * q;
      const licht = klemm(0.28 + 0.62 * (cy * 0.5 + 0.5) + 0.35 * ((Y / H) - 0.6) + (r() - 0.5) * 0.16, 0, 1), F = [0, 1, 2].map((i) => misch(f.tief[i], f.hell[i], licht)), T = f.tupf && r() < f.tupf.wie * 1.5 ? [0, 1, 2].map((i) => misch(F[i], f.tupf.f[i], 0.85)) : null;       // was blüht, trägt Dolden (Kachel 3)
      zweige(N, r, x + d[0] * a * q, Y, z + d[2] * a * q, d, auf, gr, fein ? 9 : a * (art === 'strauch' ? 1.45 : 1.9), 0.42 + 0.3 * f.breit, T || F, T ? 3 : kachel, fein);
    }
  }
  if (art === 'weide') { const n = fein ? 80 : 26, ziel = (v, e) => [Math.cos(v + e) * 0.25, -0.95, Math.sin(v + e) * 0.25]; for (let k = 0; k < n; k++) { const [x, y, z, a] = W[k % (W.length - 1)], v = k * 2.399963, q = a * (0.5 + 0.6 * r()), X = x + Math.cos(v) * q, Z = z + Math.sin(v) * q, lang = H * (0.22 + 0.26 * r()), m = fein ? 4 : 2, dreh = (r() - 0.5) * 1.5; for (let e = 0; e < m; e++) { const t = (e + 0.5) / m, F = [0, 1, 2].map((i) => misch(f.hell[i], f.tief[i], t * 0.6)), u = ziel(v, e), w = v + 1.5708 + dreh, ul = Math.hypot(...u); N.zweig(X + Math.cos(v) * (t - 0.5 / m) * 0.5, y - lang * (t - 0.5 / m), Z + Math.sin(v) * (t - 0.5 / m) * 0.5, [Math.cos(v), 0.25, Math.sin(v)], u.map((g) => g / ul), [Math.cos(w), 0, Math.sin(w)], (lang / m) * 1.7, gr * 0.42, F, F.map((g) => g * 1.12), 4, false, !fein); } } }
  return N.fertig();
}

/** Nummer des Laubs unter den Oberflächen der Bauhütte (FL.laub in bauhuette/werkzeug.js) */
export const LAUBSTOFF = 24;
/**
 * Belaubt ein fremdes Netz. Bäume, die eine erschaffene Welt aus Bauplänen streut (schoepfung/welten.js), haben Kronen aus glatten Kugeln; ihr Laub zeichnet sonst der Stoff der Bauhütte, den gestreute Arten
 * nicht tragen. Hier wachsen aus genau diesen Flächen Zweige, in ihrer Farbe; die Flächen selbst rücken nach innen und werden der dunkle Kern. Fern liegen die Tafeln auf der Kugel; keine ist größer als deren
 * Halbmesser (B: aus der Krümmung), sonst stünde sie am Umriss als Brett ab, und der Kern trägt das Bild mit.
 * @param {object} m Netz mit stoff: vier Zahlen je Ecke, die erste modulo 64 ist die Oberfläche @returns {object|null} Netz mit Angaben für den Blattstoff; null, wenn daran kein Laub ist
 */
export function belaube(m, fein, saat = 7) {
  const { position: p, normal: n, color: c, index: I, stoff } = m; if (!stoff) return null; const N = new Netz(), r = rng(saat), T = [], A = [], B = []; let F = 0, lo = 1e9, hi = -1e9, rad = 0; const ist = (v) => stoff[v * 4] % 64 === LAUBSTOFF, von3 = (f, v) => [f[v * 3], f[v * 3 + 1], f[v * 3 + 2]], P = (v) => von3(p, v), um = (a, b, d) => { let s = 0; for (const [x, y] of [[a, b], [b, d], [d, a]]) s += Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); return s; };
  for (let k = 0; k < I.length; k += 3) { if (!ist(I[k])) continue; const [a, b, d] = [P(I[k]), P(I[k + 1]), P(I[k + 2])], u = b.map((x, i) => x - a[i]), v = d.map((x, i) => x - a[i]); F += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; T.push(k); A.push(F); B.push(um(a, b, d) / Math.max(um(von3(n, I[k]), von3(n, I[k + 1]), von3(n, I[k + 2])), 1e-3)); for (const q of [a, b, d]) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); rad = Math.max(rad, Math.hypot(q[0], q[2])); } } if (!T.length || F <= 0) return null;
  const alle = fein ? 250 : 120, gr = Math.sqrt(F / alle) * (fein ? 0.86 : 0.95), schlank = hi - lo > rad * 3.2, kachel = schlank ? 2 : [0, 6, 1][saat % 3], neu = new Map(), ecke = (v) => { let e = neu.get(v); if (e === undefined) { const l = ist(v), t = l ? gr * (fein ? 0.7 : 0.3) : 0, h = l ? (fein ? 0.4 : 0.7) : 1, [x, y, z] = P(v), w = Math.atan2(z, x) * rad; neu.set(v, (e = N.ecke(x - n[v * 3] * t, y - n[v * 3 + 1] * t, z - n[v * 3 + 2] * t, n[v * 3], n[v * 3 + 1], n[v * 3 + 2], [0, 1, 2].map((i) => (c[v * 3 + i] / 255) * h), l ? zick(y / gr / 1.5) : 0, l ? zick(w / gr / 1.5) * 2 - 1 : 0, l ? kachel : -1, 0, true))); } return e; };
  for (const v of I) N.i.push(ecke(v));
  let k = 0; for (let j = 0; j < alle; j++) { const ziel = ((j + r()) / alle) * F; while (A[k] < ziel && k < T.length - 1) k++; let a = r(), b = r(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const V = [I[T[k]], I[T[k] + 1], I[T[k] + 2]], w = [1 - a - b, a, b], von = (f, i) => w[0] * f[V[0] * 3 + i] + w[1] * f[V[1] * 3 + i] + w[2] * f[V[2] * 3 + i], d = [0, 1, 2].map((i) => von(n, i)), dl = Math.hypot(...d) || 1, e = d.map((x) => x / dl), hell = (0.82 + 0.3 * e[1] + 0.24 * (r() - 0.5)) / 255; zweige(N, r, von(p, 0) - e[0] * gr * 0.12, von(p, 1) - e[1] * gr * 0.12, von(p, 2) - e[2] * gr * 0.12, e, schlank ? -0.12 : 0.05, gr, fein ? 9 : Math.min(rad * 0.8, B[k] * 1.1), 0.54, [0, 1, 2].map((i) => von(c, i) * hell), kachel, fein); }
  return N.fertig();
}

const merk = new Map();
/** Die fünf Bäume (hain 1…5) und zwei Sträucher (hain 6, 7) einer Welt, in der Gestalt von Arten für flora.js. seed: Startzahl, q: Farbklang */
export function haine(seed, q) {
  const key = `${seed}|${q.gras.toFixed(3)}|${q.bluete.toFixed(3)}|${q.ton2.toFixed(3)}`; if (merk.has(key)) return merk.get(key); const r = rng((seed ^ 0x5bd1) >>> 0), o = (L, C, h) => { const c = [0, 0, 0]; oklch(L, C, ((h % 1) + 1) % 1, c); return c; }, mische = ['schirm', 'wolke', 'flamme', 'weide'].sort(() => r() - 0.5);
  const holz = [o(0.36, 0.035, 0.13), o(0.5, 0.03, tonMisch(0.15, q.bluete, 0.4)), o(0.74, 0.02, q.bluete)], G = q.gras, laub = (L, h, C = 0.1) => ({ tief: o(L - 0.24, C * 0.8, h + 0.03), hell: o(L + 0.09, C * 1.08, h - 0.012) });
  // Die Welt gibt den Ton vor, die Natur sagt, was davon es an Bäumen gibt: Grün in vielen Spielarten, Herbstlaub von Gelb bis Rot, Blutbuche. Alles andere – Rosa, Flieder, Blau – ist kein Laub, sondern Blüte
  const natur = (h, art) => { h = ((h % 1) + 1) % 1; const nadel = art === 'flamme' || art === 'weide', [b, w] = naechste(nadel ? NADEL : LAUB, h); if (w < 0.085 || nadel) return { ...laub(b[2], b[0] + klemm(((h - b[0] + 1.5) % 1) - 0.5, -0.02, 0.02), b[1]) }; const ton = h > 0.9 || h < 0.03 ? 0.96 : h > 0.68 ? 0.855 : 0.8, weiss = r() < 0.25; return { ...laub(0.56, 0.335, 0.095), tupf: { wie: 0.52, f: weiss ? o(0.95, 0.018, ton) : o(0.84 - 0.06 * r(), 0.085 + 0.03 * r(), ton) } }; };
  const RINDE = { schirm: 3, wolke: 1, flamme: 3, weide: 4, strauch: 1 }, baum = (art, h, breit, tupf = null) => { const N = natur(h, art), birke = art === 'wolke' && r() < 0.34; return { art, f: { ...N, holz: birke ? holz[2] : holz[0], ast: birke ? holz[1] : holz[1], rinde: birke ? 2 : RINDE[art], breit, ...(tupf && !N.tupf && art !== 'flamme' ? { tupf } : {}) } }; };
  const P = [
    baum(mische[0], G + 0.02, 0.34), baum(mische[1], tonMisch(G, 0.25, 0.3), 0.4, { wie: 0.1, f: o(0.9, 0.05, tonMisch(q.ton2, 0.96, 0.5)) }),
    baum(mische[0] === 'schirm' ? 'wolke' : 'schirm', q.bluete, 0.46), baum(mische[2], q.ton2, 0.4), baum(mische[3], tonMisch(q.bluete, 0.28, 0.6), 0.42),
    { art: 'strauch', f: { ...laub(0.53, klemm(G + 0.01, 0.3, 0.39), 0.09), holz: holz[0], ast: holz[0], rinde: 1, breit: 0.4 } }, { art: 'strauch', f: { ...laub(0.58, klemm(tonMisch(G, q.ton2, 0.12), 0.29, 0.39), 0.085), holz: holz[0], ast: holz[1], rinde: 4, breit: 0.4, tupf: { wie: 0.16, f: o(0.86, 0.08, tonMisch(q.bluete, 0.96, 0.6)) } } },
  ];
  const L = P.map(({ art, f }, i) => { const g = geruest(art, rng((seed + i * 7919) >>> 0)); let voll = null, fern = null; const nah = () => (voll ||= kleide(g, f, true, seed % 1000 + i)), weit = () => (fern ||= kleide(g, f, false, seed % 1000 + i)); return { id: `hain${i}`, hain: i + 1, art: 'pflanze', dom: 'form', name: makeName((seed ^ (i * 2654435)) >>> 0, 2), quelltext: `${key}|${i}`, dichte: 1, wind: i < 5 ? 0.22 : 0.4, krone: art === 'weide' ? 0.55 : 1, glow: 0, stimmung: 0, geist: 0, gang: null, habitat: () => 0, get height() { return nah().height; }, get radius() { return nah().radius; }, get mesh() { return nah(); }, get lod() { return weit(); } }; });
  merk.clear(); merk.set(key, L); return L;
}

/**
 * Bäume in einem Feld. nimm(x, y, z, Größe, Drehung, Nummer 0…4, Rang)
 * @param {object} o { x0, z0, w: Kante, h, level, frei: (x, z, r) → darf, zu: (x, z, r) → Haus im Weg, r: Zufall }
 */
export function pflanze({ x0, z0, w, h, level, frei, zu, r }, nimm) {
  const d = 8.4, n = Math.floor(w / d); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.15 + 0.7 * r()) * (w / n), z = z0 + (j + 0.15 + 0.7 * r()) * (w / n), a = r(), b = r(), c = r(); const Y = h(x, z), y = Y - level; if (y < 4) continue; const g = rauschen(x * 0.0036 + 41.3, z * 0.0036 + 41.3); if (g < 0.4 && a > 0.012) continue; const s = Math.hypot(h(x + 2.5, z) - Y, h(x, z + 2.5) - Y) / 2.5, dicht = wald(x, z, y, s), allein = a < 0.0065 && s < 0.35 && y < lage.amp * 0.3; if (a > dicht * 0.8 && !allein) continue; if (!frei(x, z, 3) || zu(x, z, 2.5)) continue;
    const art = allein ? (b < 0.5 ? 2 : b < 0.8 ? 3 : 4) : c < 0.2 ? Math.floor(b * 4.99) : Math.min(4, Math.floor(rauschen(x * 0.0061 + 90, z * 0.0061 + 17) * 6.4 - 0.7) + 0) ; nimm(x, Y - 0.12 - 0.5 * s, z, (allein ? 1.05 + 0.4 * b : 0.62 + 0.62 * dicht * (0.5 + 0.5 * b)), c * TAU, klemm(art, 0, 4), b);
  }
}

/** Sträucher in einem Feld: am Waldrand dicht, in Mulden und an Hängen in Gruppen, auf der offenen Wiese selten. nimm(x, y, z, Größe, Drehung, 0 oder 1, Rang) */
export function gestruepp({ x0, z0, w, h, level, frei, zu, r }, nimm) {
  const d = 6.4, n = Math.floor(w / d); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + r()) * (w / n), z = z0 + (j + r()) * (w / n), a = r(), b = r(), c = r(), g = rauschen(x * 0.021 + 13, z * 0.021 + 5); if (a > 0.75 || g < 0.4) continue; const Y = h(x, z), y = Y - level; if (y < 3.2 || y > lage.amp * 0.5) continue;
    const s = Math.hypot(h(x + 2, z) - Y, h(x, z + 2) - Y) / 2, W = wald(x, z, y, s), rand = 4 * W * (1 - W), gruppe = glatt(0.52, 0.68, g); if (s > 1 || a > 0.10 * W + 0.55 * rand * glatt(0.42, 0.55, g) + gruppe * (0.10 + 0.42 * glatt(0.12, 0.5, s))) continue; if (!frei(x, z, 1.6) || zu(x, z, 1.4)) continue; nimm(x, Y - 0.08 - 0.3 * s, z, 0.55 + 0.75 * b * b + 0.2 * gruppe, c * TAU, rauschen(x * 0.013 + 70, z * 0.013 + 31) > 0.56 ? 1 : 0, b);
  }
}

// ───────────────────────────────────────────────────────────── Weg und Allee ──

/** So weit führt der Weg vom Rand eines Orts ins Land hinaus [m] */
export const WEG = 150;
/** Seitliche Lage des Wegs in v Metern Entfernung von der Mitte (in Koordinaten des Orts); Zwilling im Boden-Shader (orte.js) */
export const wegMitte = (v, R) => Math.sin((v - R * 1.1) * 0.024) * 9 * glatt(R * 1.1, R * 1.1 + 70, v);
/** Alleebäume eines Orts: nimm wie oben */
export function allee(o, h, level, nimm) {
  const R = o.R, r = rng((Math.abs(Math.round(o.x * 13 + o.z * 7)) + 5) >>> 0), art = Math.floor(r() * 4.99), E = o.E, b = (E?.wegbreite || 3) * 0.5 + 3.4; if (!E?.weg) return; for (let v = R * 1.42; v < R * 1.1 + WEG; v += 10.5) for (const s of [-1, 1]) { const u = wegMitte(v, R) + s * (b + 0.7 * r()), w = v + (r() - 0.5) * 1.6, x = o.x + u * o.c + w * o.s, z = o.z - u * o.s + w * o.c, Y = h(x, z), y = Y - level, g = r(); if (y < 1.6 || Math.hypot(h(x + 3, z) - Y, h(x, z + 3) - Y) > 2.4 || (lage.orte && lage.orte.wo(x, z)?.o !== o && lage.orte.wo(x, z)?.l < 1.3)) continue; nimm(x, Y - 0.15, z, 0.62 + 0.18 * g, g * TAU, art, 0.1); }
}
