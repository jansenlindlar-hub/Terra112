// Die Karte der Umgebung: Höhen ringsum als Zahlenfeld, laufend nachgeführt – und was Licht und Luft daraus lesen.
//
// Das Land ist eine Formel, und eine Formel weiß nichts von ihren Nachbarn. Berge, die am Abend lange Schatten werfen, Senken,
// in denen Nebel steht, flaches Wasser vor einer Insel: All das braucht den Blick auf das Ganze. Zwei Felder genügen dafür:
//   fern  128 × 128 zu 48 m (gut 6 km): daraus Bergschatten und Mulden, als kleines Bild für alle Stoffe der Oberwelt
//   nah   192 × 192 zu 6 m (gut 1,1 km): die wirkliche Tiefe unter dem Wasser, mit Inseln, Teichen und Bauplätzen, und was am Grund wächst
//
// Beide wandern mit: Eine Zelle liegt immer am selben Platz im Feld (Rest beim Teilen), neu gerechnet werden nur die Reihen,
// die dazukommen. Im Gehen sind das ein paar hundert Höhen in der Sekunde.

import * as THREE from '../../../vendor/three.min.js';
import { leben } from './meer/grund.js';
import { anteil, lichtung } from './meer/lichtung.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rest = (a, n) => ((a % n) + n) % n;
const F = new Float32Array(1), U = new Uint32Array(F.buffer);
/** Zahl → halbe Genauigkeit (16 Bit) */
const halb = (v) => { F[0] = v; const x = U[0], s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | (e << 10) | ((x >>> 13) & 1023); };

const FERN = 128, FZ = 48, NAH = 192, NZ = 6;
/** Für alle Stoffe der Oberwelt dieselben Bilder. uKarte: 1 / Breite, Mitte x, z, Stärke (0: keine Karte, z. B. auf der Erde) */
export const karteU = { tKarte: { value: null }, uKarte: { value: new THREE.Vector4(1 / (FERN * FZ), 0, 0, 0) }, tTiefe: { value: null }, uTiefe: { value: new THREE.Vector4(1 / (NAH * NZ), 0, 0, 0) } };
/** GLSL dazu. gKarte: x Sonne (0 im Schatten eines Bergs … 1 frei), y Mulde 0…1, z Kuppe 0…1 · gGrund: x Höhe des Grunds in Metern, y Riff, z Wiese, w Sandrinne (je 0…1); gDa: wie sehr das Feld hier gilt */
export const KARTE_GLSL = /* glsl */ `
uniform sampler2D tKarte; uniform vec4 uKarte;
vec3 gKarte(vec2 p) {
  if (uKarte.w < 0.01) return vec3(1.0, 0.0, 0.0);
  vec2 d = abs(p - uKarte.yz) * uKarte.x, t = p * uKarte.x * ${FERN}.0 + 0.5, i = floor(t), f = t - i; f = f * f * (3.0 - 2.0 * f);
  float k = (1.0 - smoothstep(0.39, 0.47, max(d.x, d.y))) * uKarte.w;
  return mix(vec3(1.0, 0.0, 0.0), textureLod(tKarte, (i + f - 0.5) * ${(1 / FERN).toFixed(8)}, 0.0).rgb, k);
}
`;
export const TIEFE_GLSL = /* glsl */ `
uniform sampler2D tTiefe; uniform vec4 uTiefe;
float gDa(vec2 p) { vec2 d = abs(p - uTiefe.yz) * uTiefe.x; return (1.0 - smoothstep(0.41, 0.47, max(d.x, d.y))) * uTiefe.w; }
vec4 gGrund(vec2 p) { return textureLod(tTiefe, p * uTiefe.x, 0.0); }
`;

/** Ein mitwanderndes Feld von Höhen. merke(Platz im Feld, x, z, Höhe): was sich daraus noch ergibt */
class Feld {
  constructor(n, z, merke = null) { this.n = n; this.z = z; this.merke = merke; this.H = new Float32Array(n * n); this.i = this.j = null; this.offen = []; }
  /** @returns {boolean} kam etwas dazu? */
  folge(x, z) {
    const { n } = this, i = Math.round(x / this.z), j = Math.round(z / this.z); if (this.i === i && this.j === j) return false; const di = this.i === null ? n : i - this.i, dj = this.j === null ? n : j - this.j; this.i = i; this.j = j;
    if (Math.abs(di) >= n || Math.abs(dj) >= n) { this.offen = []; for (let k = 0; k < n; k++) this.offen.push([0, rest(i + (k & 1 ? -1 : 1) * ((k + 1) >> 1), n)]); return true; }        // von der Mitte nach außen
    const o = i - n / 2, q = j - n / 2; for (let k = 0; k < Math.abs(di); k++) this._auf(0, rest(di > 0 ? o + n - 1 - k : o + k, n)); for (let k = 0; k < Math.abs(dj); k++) this._auf(1, rest(dj > 0 ? q + n - 1 - k : q + k, n)); return true;
  }
  _auf(a, k) { if (!this.offen.some((x) => x[0] === a && x[1] === k)) this.offen.push([a, k]); }
  /** Welt-Zelle, die gerade in Spalte k (Mitte m) liegt */
  welt(k, m) { const o = m - this.n / 2; return o + rest(k - o, this.n); }
  /** Rechnet offene Reihen nach. @returns {boolean} ist alles da? */
  rechne(h, ms) {
    const { n, z, H, merke } = this, end = performance.now() + ms, zelle = (i, j, x, y) => { const e = j * n + i, q = (H[e] = h(x, y)); merke?.(e, x, y, q); };
    while (this.offen.length) { const [a, k] = this.offen.shift(); if (a === 0) { const x = (this.welt(k, this.i) + 0.5) * z; for (let j = 0; j < n; j++) zelle(k, j, x, (this.welt(j, this.j) + 0.5) * z); } else { const y = (this.welt(k, this.j) + 0.5) * z; for (let i = 0; i < n; i++) zelle(i, k, (this.welt(i, this.i) + 0.5) * z, y); } if (performance.now() > end) break; }
    return !this.offen.length;
  }
  neu() { this.i = this.j = null; this.offen = []; }
}

export class Karte {
  /** @param {function} h (x, z) → Höhe mit allem, was darauf liegt */
  constructor(h) {
    this.D = new Uint8Array(FERN * FERN * 4); const T = new Uint16Array(NAH * NAH * 4), L = {};
    this.h = h; this.fern = new Feld(FERN, FZ); this.nah = new Feld(NAH, NZ, (e, x, z, y) => { e *= 4; T[e] = halb(y); if (y < -0.7) { leben(x, z, -y, 0, L); const q = anteil(x, z); T[e + 1] = halb(L.riff * q); T[e + 2] = halb(Math.max(L.gras, L.tang) * q); T[e + 3] = halb(L.rinne); } else T[e + 1] = T[e + 2] = T[e + 3] = 0; });
    const t = (this.bild = new THREE.DataTexture(this.D, FERN, FERN, THREE.RGBAFormat)); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false;
    const q = (this.tief = new THREE.DataTexture(T, NAH, NAH, THREE.RGBAFormat, THREE.HalfFloatType)); q.minFilter = q.magFilter = THREE.LinearFilter; q.wrapS = q.wrapT = THREE.RepeatWrapping; q.generateMipmaps = false;
    karteU.tKarte.value = t; karteU.tTiefe.value = q; karteU.uKarte.value.w = karteU.uTiefe.value.w = 0; this.L = [0, 1, 0]; this.zeile = -1; this.warte = 0; this.reif = false;
  }
  /** Hier hat sich der Boden geändert. Selten genug, dass alles neu gerechnet werden darf; das alte Bild bleibt stehen, bis das neue da ist */
  neu() { this.fern.neu(); this.nah.neu(); }

  /** @param {object} cam Ort der Kamera, licht: Richtung zur Sonne (oder zum Mond) oder null, solange es keine gibt, ms: Rechenzeit in diesem Bild */
  update(cam, licht, ms = 0.7) {
    const { fern, nah } = this; if (lichtung.nr !== this._li) { if (this._li !== undefined || lichtung.nr) nah.neu(); this._li = lichtung.nr; } if (nah.folge(cam.x, cam.z) || nah.offen.length) { if (nah.rechne(this.h, ms)) this._tiefe(); }
    if (fern.folge(cam.x, cam.z)) this.zeile = -1; if (fern.offen.length) { if (!fern.rechne(this.h, ms)) return; this.zeile = 0; } if (!licht) return;
    const L = this.L, neu = Math.abs(licht.x - L[0]) + Math.abs(licht.y - L[1]) + Math.abs(licht.z - L[2]) > 0.012; if (this.zeile < 0 || (neu && this.zeile >= FERN)) { if (fern.offen.length) return; this.zeile = 0; }
    if (this.zeile === 0) this.L = [licht.x, licht.y, licht.z]; if (this.zeile < FERN) { const end = performance.now() + ms; do this._licht(this.zeile++); while (this.zeile < FERN && performance.now() < end); if (this.zeile >= FERN) { this.bild.needsUpdate = true; karteU.uKarte.value.set(1 / (FERN * FZ), fern.i * FZ, fern.j * FZ, 1); } }
  }
  _tiefe() { this.tief.needsUpdate = true; karteU.uTiefe.value.set(1 / (NAH * NZ), this.nah.i * NZ, this.nah.j * NZ, 1); }

  /** Eine Zeile des Bilds: Wer steht dem Licht im Weg, wo ist es tiefer als ringsum? */
  _licht(j) {
    const { H, n } = this.fern, [lx, ly, lz] = this.L, w = Math.sqrt(lx * lx + lz * lz) || 1e-3, ux = lx / w, uz = lz / w, auf = Math.max(ly, 0.02) / w, i0 = this.fern.i - n / 2, j0 = this.fern.j - n / 2, jj = rest(j - j0, n), D = this.D;
    for (let i = 0; i < n; i++) {
      const y = H[j * n + i], auge = Math.max(y, 0), ii = rest(i - i0, n); let frei = 1,          // ins Meer fällt das Licht durch die Oberfläche, nicht erst am Grund
         um = 0, uz2 = 0;
      for (let k = 0, d = 0.9; k < 11 && frei > 0; k++, d *= 1.42) {
        const a = ii + ux * d, b = jj + uz * d; if (a < 0 || b < 0 || a > n - 2 || b > n - 2) break; const a0 = Math.floor(a), b0 = Math.floor(b), fa = a - a0, fb = b - b0, p = rest(a0 + i0, n), q = rest(b0 + j0, n) * n, p1 = rest(a0 + 1 + i0, n), q1 = rest(b0 + 1 + j0, n) * n;
        const h = (H[q + p] * (1 - fa) + H[q + p1] * fa) * (1 - fb) + (H[q1 + p] * (1 - fa) + H[q1 + p1] * fa) * fb, s = d * FZ, luft = (auge + 4 + s * auf - Math.max(h, 0)) / (6 + s * 0.055); if (luft < frei) frei = luft;                 // je weiter der Berg, desto weicher sein Schatten
      }
      for (let k = 0; k < 12; k++) { const r = k < 6 ? 3 : 7, a = k * 1.0472 + (k < 6 ? 0 : 0.52), p = klemm(Math.round(ii + Math.cos(a) * r), 0, n - 1), q = klemm(Math.round(jj + Math.sin(a) * r), 0, n - 1); um += Math.max(-6, H[rest(q + j0, n) * n + rest(p + i0, n)]); uz2++; }
      const m = um / uz2 - Math.max(-6, y), e = (j * n + i) * 4; D[e] = Math.round(255 * glatt(-0.35, 0.95, frei)); D[e + 1] = Math.round(255 * klemm(m / 46, 0, 1)); D[e + 2] = Math.round(255 * klemm(-m / 46, 0, 1)); D[e + 3] = 255;
    }
  }
  /** Steht dieser Punkt im Schatten eines Bergs? 0…1 (für Figuren und Lichter auf dem Prozessor) */
  sonne(x, z) { const n = FERN, i = rest(Math.floor(x / FZ), n), j = rest(Math.floor(z / FZ), n); return this.D[(j * n + i) * 4] / 255; }
  /** Tiefste Stelle ringsum (Radius r in Metern), nie unter dem Meeresspiegel: die Sohle, auf der Nebel liegt */
  sohle(x, z, r = 420) { const n = FERN, i = Math.floor(x / FZ), j = Math.floor(z / FZ), k = Math.ceil(r / FZ); let lo = 1e9; for (let b = -k; b <= k; b += 2) for (let a = -k; a <= k; a += 2) { const h = this.fern.H[rest(j + b, n) * n + rest(i + a, n)]; if (h < lo) lo = h; } return Math.max(0, lo); }
  dispose() { this.bild.dispose(); this.tief.dispose(); if (karteU.tKarte.value !== this.bild) return; karteU.uKarte.value.w = karteU.uTiefe.value.w = 0; karteU.tKarte.value = karteU.tTiefe.value = null; }
}
