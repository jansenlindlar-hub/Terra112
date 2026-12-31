// Die Spurenkarte: Wege, Bachbetten, festgetretene Plätze und Äcker, die im Boden liegen statt darauf.
//
// Ein Weg aus Dreiecken sieht aus wie ein Teppich, kostet je Stück einen Zeichenbefehl und flimmert in der Ferne. Hier ist er eine Eigenschaft des
// Bodens: Ein Bild über der Gegend speichert an jeder Stelle, wie weit es bis zum Rand des nächsten Wegs ist. Weil Abstände sich zwischen zwei Bildpunkten
// gerade fortsetzen, bleibt der Rand auch bei 1,4 m je Punkt scharf. Der Bodenstoff (boden.js) malt daraus Erde, Kies und Furchen, der Rasen lässt
// dieselben Stellen frei, Bäume halten Abstand. Kosten: ein Bildabruf je Bodenpunkt, kein einziges Dreieck.
//
//   Rot   Weg       0,5 am Rand, darüber innen, darunter außen; ein Punkt Unterschied sind BAND Meter
//   Grün  Bachbett  ebenso
//   Blau  Platz     0…1, wie fest der Boden getreten ist
//   Alpha Acker     0,5 am Rand
//
// Wie nass das Bachbett ist (uSpurN.x), ändert sich im Spiel, ohne dass die Karte neu gebaut wird.

import * as THREE from '../../../vendor/three.min.js';
import { lage } from './stoff.js';

const BAND = 12, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const LEER = new THREE.DataTexture(new Uint8Array(4), 1, 1); LEER.needsUpdate = true;
/** uSpurW: linke obere Ecke, 1/Breite, 1/Tiefe (0 = keine Karte) · uSpurN: Wasser im Bach, Feuchte der Äcker, Richtung der Furchen */
export const spurU = { tSpur: { value: LEER }, uSpurW: { value: new THREE.Vector4() }, uSpurN: { value: new THREE.Vector4(1, 1, 0.8, 0.6) } };

export class Spuren {
  constructor({ x0, z0, x1, z1, m = 1.4 }) { this.x0 = x0; this.z0 = z0; this.m = m; this.w = Math.min(2048, Math.ceil((x1 - x0) / m)); this.t = Math.min(2048, Math.ceil((z1 - z0) / m)); this.D = new Uint8Array(this.w * this.t * 4); }
  /** Trägt entlang der Linie P [[x, z]…] einen Streifen ein. breit: Zahl oder (i) → Breite, k: Kanal */
  _band(P, breit, k) {
    const { x0, z0, m, w, t, D } = this, B = typeof breit === 'function' ? breit : () => breit; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], ha = B(i) / 2, hb = B(i + 1) / 2, r = Math.max(ha, hb) + BAND / 2, ux = b[0] - a[0], uz = b[1] - a[1], l2 = ux * ux + uz * uz || 1e-9;
      const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - r - x0) / m)), i1 = Math.min(w - 1, Math.ceil((Math.max(a[0], b[0]) + r - x0) / m)), j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - r - z0) / m)), j1 = Math.min(t - 1, Math.ceil((Math.max(a[1], b[1]) + r - z0) / m));
      for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const x = x0 + (q + 0.5) * m, z = z0 + (j + 0.5) * m, s = klemm(((x - a[0]) * ux + (z - a[1]) * uz) / l2, 0, 1), d = Math.hypot(x - a[0] - ux * s, z - a[1] - uz * s) - (ha + (hb - ha) * s), v = Math.round(255 * klemm(0.5 - d / BAND, 0, 1)), o = (j * w + q) * 4 + k; if (v > D[o]) D[o] = v; } }
  }
  weg(P, breit = 1.6) { this._band(P, breit, 0); }
  bett(P, breit = 1.4) { this._band(P, breit, 1); }
  /** Ein Platz, auf dem viele gehen: innen fest, nach außen weich */
  platz(x, z, r, v = 1) { this._kreis(x, z, r * 1.25, (d) => v * (1 - glatt(r * 0.55, r * 1.2, d)), 2); }
  /** Ein Acker: ein gedrehtes Rechteck mit halben Kanten hx, hz */
  acker(x, z, hx, hz, dreh = 0) { const c = Math.cos(dreh), s = Math.sin(dreh); this._kreis(x, z, Math.hypot(hx, hz) + BAND / 2, (d, dx, dz) => { const a = Math.abs(dx * c - dz * s) - hx, b = Math.abs(dx * s + dz * c) - hz; return klemm(0.5 - Math.max(a, b) / BAND, 0, 1); }, 3); }
  _kreis(x, z, r, f, k) { const { x0, z0, m, w, t, D } = this; for (let j = Math.max(0, Math.floor((z - r - z0) / m)); j <= Math.min(t - 1, Math.ceil((z + r - z0) / m)); j++) for (let i = Math.max(0, Math.floor((x - r - x0) / m)); i <= Math.min(w - 1, Math.ceil((x + r - x0) / m)); i++) { const dx = x0 + (i + 0.5) * m - x, dz = z0 + (j + 0.5) * m - z, d = Math.hypot(dx, dz); if (d > r) continue; const v = Math.round(255 * f(d, dx, dz)), o = (j * w + i) * 4 + k; if (v > D[o]) D[o] = v; } }
  /** Wert 0…1 eines Kanals, zwischen den Bildpunkten gemittelt wie auf der Grafikkarte */
  wert(x, z, k) { const { w, t, D } = this, u = (x - this.x0) / this.m - 0.5, v = (z - this.z0) / this.m - 0.5; if (u < 0 || v < 0 || u >= w - 1 || v >= t - 1) return 0; const i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, o = (j * w + i) * 4 + k; return ((D[o] * (1 - p) + D[o + 4] * p) * (1 - q) + (D[o + w * 4] * (1 - p) + D[o + w * 4 + 4] * p) * q) / 255; }
  /** Wie weit es bis zum Rand von Weg oder Bachbett ist (Meter, innen negativ); ab 6 m einfach „weit“ */
  abstand(x, z) { return (0.5 - Math.max(this.wert(x, z, 0), this.wert(x, z, 1))) * BAND; }
  /** 0 bewachsen … 1 nackt: für Halme und Blüten */
  kahl(x, z) { const a = this.wert(x, z, 0), b = this.wert(x, z, 1), c = this.wert(x, z, 2), d = this.wert(x, z, 3); return Math.max(glatt(0.44, 0.52, a), glatt(0.44, 0.52, b), 0.96 * glatt(0.12, 0.7, c), glatt(0.47, 0.51, d)); }
  /** Darf hier etwas Großes stehen? r: Halbmesser */
  frei(x, z, r = 0) { return this.abstand(x, z) > Math.min(5.2, 0.5 + r) && this.wert(x, z, 2) < 0.12 && (0.5 - this.wert(x, z, 3)) * BAND > Math.min(5, r); }
  /** Ab jetzt gilt diese Karte für Boden, Rasen und Bewuchs */
  setze() { const T = (this.T ||= new THREE.DataTexture(this.D, this.w, this.t, THREE.RGBAFormat)); T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.wrapS = T.wrapT = THREE.ClampToEdgeWrapping; T.needsUpdate = true; spurU.tSpur.value = T; spurU.uSpurW.value.set(this.x0, this.z0, 1 / (this.w * this.m), 1 / (this.t * this.m)); lage.spur = this; return this; }
  dispose() { if (lage.spur === this) { lage.spur = null; spurU.tSpur.value = LEER; spurU.uSpurW.value.set(0, 0, 0, 0); } this.T?.dispose(); this.T = null; }
}

/** Für gwMaske in boden.js: setzt gwWeg, gwBett, gwPlatz, gwAcker und nimmt Fels, Blüten und Wiese dort weg */
export const SPUR_PARS = /* glsl */ `
uniform sampler2D tSpur; uniform vec4 uSpurW, uSpurN; float gwWeg = 0.0, gwBett = 0.0, gwPlatz = 0.0, gwAcker = 0.0, gwSaum = 0.0; vec2 gwSpX, gwSpY;      // gwSpX, gwSpY: Ableitungen von p, vor dem ersten Zweig bestimmt
void gwSpuren(vec2 p) {
  if (uSpurW.z <= 0.0) return; vec2 u = (p - uSpurW.xy) * uSpurW.zw; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return;
  vec4 s = textureGrad(tSpur, u, gwSpX * uSpurW.zw, gwSpY * uSpurW.zw); if (s.r + s.g + s.b + s.a < 0.01) return; float n = (gwC3 - 0.5) * 0.05 + (terraNoise(p * 0.9 + 3.0) - 0.5) * 0.045;
  gwWeg = smoothstep(0.45, 0.535, s.r + n); gwBett = smoothstep(0.455, 0.52, s.g + n * 0.8); gwPlatz = smoothstep(0.1, 0.75, s.b + n * 3.0); gwAcker = smoothstep(0.485, 0.505, s.a + n * 0.2); gwSaum = smoothstep(0.02, 0.42, s.g) * (1.0 - gwBett);
  float k = max(max(gwWeg, gwPlatz), max(gwBett, gwAcker)); gwFels *= 1.0 - k; gwBluet *= 1.0 - k; gwErde = max(gwErde, k * (1.0 - gwSand));
}
`;
/** Farbe auf dem Boden, nach Erde, Fels und Sand; gwC ist die Farbe, gp die Stelle, gwPx die Größe eines Bildpunkts in Metern */
export const SPUR_FARBE = /* glsl */ `
if (gwWeg + gwBett + gwPlatz + gwAcker + gwSaum > 0.004) {
  float nah = 1.0 - smoothstep(0.03, 0.22, gwPx), kies = terraNoise(gp * 7.3) * 0.6 + terraNoise(gp * 17.0) * 0.4; vec3 staub = mix(uKl[8], uKl[5], 0.42);
  gwC = mix(gwC, gwC * mix(vec3(1.13, 1.02, 0.66), vec3(0.74, 0.96, 0.62), uSpurN.x), 0.62 * gwSaum * (1.0 - gwSand));                                           // Am Bach: trocken wird das Gras fahl, mit Wasser satt
  gwC = mix(gwC, staub * (0.82 + 0.34 * gwC3) * mix(1.0, 0.72 + 0.56 * kies, nah), max(gwWeg, 0.85 * gwPlatz) * mix(0.92, 0.45, gwSand));
  if (gwBett > 0.004) { vec2 q = gp * 3.1 + 1.4 * vec2(terraNoise(gp * 1.3), terraNoise(gp * 1.3 + 7.0)), i = floor(q), f = q - i - 0.5; float h = terraHash(i), st = smoothstep(0.46, 0.3, length(f - (vec2(terraHash(i + 3.7), h) - 0.5) * 0.3) * (0.8 + 0.5 * h)); vec3 b = mix(uKl[8] * 0.8, mix(uKl[5], uKl[6], h) * (0.8 + 0.4 * h), mix(0.45, st, nah)); float riss = smoothstep(0.05, 0.0, abs(terraNoise(gp * 2.3 + 11.0) - 0.5)) * nah * (1.0 - st) * (1.0 - uSpurN.x); b *= (1.0 - 0.5 * riss) * mix(1.12, 0.5, uSpurN.x); if (uSpurN.x > 0.02) b *= mix(1.0, terraLichtnetz(gp, 0.5, length(vTerraWPos - cameraPosition)), uSpurN.x * smoothstep(0.55, 0.95, gwBett)); gwC = mix(gwC, b, gwBett); tRough = mix(tRough, mix(0.95, 0.42, uSpurN.x), gwBett); }
  if (gwAcker > 0.004) { float r = dot(gp, uSpurN.zw) * 7.4 + 0.5 * gwC3, w = 0.5 + 0.5 * sin(r), g = smoothstep(0.55, 0.95, w), a = 1.0 - smoothstep(0.1, 0.42, gwPx); vec3 e = uKl[8] * mix(1.0, 0.72, uSpurN.y) * (0.8 + 0.4 * kies * nah), h = mix(vec3(0.34, 0.27, 0.11), mix(uKl[0], vec3(0.16, 0.27, 0.05), 0.5), uSpurN.y); gwC = mix(gwC, mix(mix(e, h, 0.45), mix(e * (0.6 + 0.5 * w), h * (0.75 + 0.5 * kies), g), a), gwAcker); }
}
`;
/** Zwilling für den Prozessor: was maske() in boden.js daraus macht */
export function spurMaske(S, x, z, out) { const a = S.kahl(x, z); if (a < 0.01) return out; out.fels *= 1 - a; out.bluet *= 1 - a; out.erde = Math.max(out.erde, a * (1 - out.sand)); return out; }
