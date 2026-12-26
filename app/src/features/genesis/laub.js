// Laub: wie Blätter, Nadeln und Blüten aus der Nähe aussehen – für jede Pflanze der Oberwelt, ob Baum eines Hains oder Erfindung von GENESIS.
//
// Das Erbgut einer Pflanze sagt nur, wo ein Blatt sitzt, wie lang, wie breit und wie spitz es ist. Als Vieleck gezeichnet bleibt das ein Stück Pappe. Darum weiß
// jede Ecke zusätzlich, an welcher Stelle welches Blatts sie liegt (evolve/domains/blatt.js), und der Bildpunkt rechnet daraus den Rest: runden Umriss, Adern,
// Zähne, die Zeichnung einer Blüte, einen dünnen Rand, durch den die Sonne scheint. Was so groß ist, dass es kein einzelnes Blatt sein kann – ein halber Meter an einem
// Baum –, ist ein Zweig: Er trägt das Bild eines Zweigs mit vielen kleinen Blättern oder Nadeln.
//
// Diese Zweige malt die Grafikkarte beim Betreten der Welt einmal aus Formeln (keine Datei): acht Kacheln, jedes Blatt ein kleines Rechteck, die hinteren zuerst und
// dunkler. Farbe bringt die Pflanze mit; im Bild stehen nur Helligkeit, eine Zufallszahl je Blatt (Farbhauch und Neigung), wie dünn es ist und wo Luft ist.
//
// Was fern ist, besteht aus wenigen großen Tafeln. Für sie gibt es zu jedem Zweig einen ganzen Ast, mit denselben Blättern im halben Maß (Kachel 8 bis 15, halb so groß
// gemalt). So bleiben Blätter in jeder Entfernung gleich groß, und eine ferne Krone ist eine Masse, keine Handvoll Riesenblätter.
//
// Kacheln: 0 ovales Laub, 1 kleines rundes, 2 Tannenzweig, 3 Blüten zwischen Blättern, 4 langes schmales, 5 einzelner Nadeltrieb, 6 großes gelapptes, 7 Farnwedel.
// Kanäle: r Helligkeit, g Zufall je Blatt, b Durchlicht, a Deckung

import * as THREE from '../../../vendor/three.min.js';
import { rng } from '../../core/math.js';

/** Acht Zweige in zwei Reihen, darüber ein Streifen mit acht Ästen. Lage in Anteilen des Bilds: Zweig k bei (k % 4, k / 4) · ZWEIG_MASS, Ast k bei k · 0,125 und AST_AB */
export const KACHELN = [4, 2]; const ZWEIG_MASS = 'vec2(0.25, 0.4)', AST_AB = 0.8; const KACHEL = 512, TAU = 6.283185307, { sin, cos, min, max, PI, floor, abs, sqrt } = Math, misch = (a, b, t) => a + (b - a) * t;

// ─────────────────────────────────────────────────────────────── Das Bild ──

/** Alle Blätter aller Kacheln als Zahlen: x, y (in der Kachel), Richtung, Länge · Breite (Anteil der Länge), Gestalt, Helligkeit, Zufall · Kachel. Gestalt: 0 oval, 1 rund, 2 Nadel, 3 Blütenblatt, 4 Holz, 5 gelappt, 6 Fieder, 7 Blütenmitte */
export function blaetter() {
  const A = [], r = rng(7919); let K = 0; const S = []; /* je Kachel sammeln, dann nach Tiefe ordnen */ const leg = (tief, x, y, w, l, b, art, hell) => S.push([tief, x, y, w, l, b, art, hell * GLEICH[K], r(), K]), fertig = () => { S.sort((p, q) => p[0] - q[0]); for (const s of S) A.push(...s.slice(1)); S.length = 0; K++; };
  /** Holz entlang einer Achse P(t) → [x, y], nach vorn dünner */
  const holz = (P, n, dick, tief, hell) => { let v = P(0); for (let i = 1; i <= n; i++) { const p = P(i / n), dx = p[0] - v[0], dy = p[1] - v[1], d = Math.hypot(dx, dy); leg(tief, v[0], v[1], Math.atan2(dx, dy), d * 1.2, (dick * (1 - (0.7 * i) / n)) / d, 4, hell * (0.9 + 0.2 * r())); v = p; } };
  /** Ein Trieb, der sich biegt: Punkt und Richtung bei u, 0 … 1 */
  const bogen = (x, y, w, l, b) => (u) => { const a = w + b * u * 0.5; return [x + sin(a) * l * u, y + cos(a) * l * u, w + b * u]; };
  /**
   * Ein ganzer Zweig: Hauptachse, wechselständige Seitentriebe, daran Blätter – locker, mit Luft dazwischen; dahinter noch einmal dasselbe, dunkel und versetzt. Kein Blatt liegt wie das andere:
   * Manche sieht man von der Kante (kipp), manche drehen sich weg, und was über anderen liegt, ist heller. auf, lang: Winkel und Länge der Seitentriebe am Fuß und an der Spitze;
   * rau: wie ungleich lang sie sind, dolde: so viele Blüten sitzen an jedem Ende
   */
  const zweig = ({ seiten, von = 0.1, auf = [1.02, 0.5], lang = [0.4, 0.2], je, blatt, breit, art, winkel = 0.8, streu = 0.55, hinten = 0.6, kipp = 0.55, bis = 0.8, rau = 0, dolde = 0, dick = 1 }) => {
    for (const vorn of hinten ? [0, 1] : [1]) {
      const n0 = vorn ? seiten : Math.round(seiten * hinten), ph = r() * TAU, P = (t) => [0.5 + (vorn ? 0 : 0.03) + 0.022 * sin(t * 3.4 + ph) - 0.022 * sin(ph), 0.012 + bis * t], leger = 0.06 + bis;
      const an = (x, y, a, t, sk, seite) => { const l = blatt * sk * (0.72 + 0.5 * r()), w = a + seite * winkel + (r() - 0.5) * streu, ty = y + cos(w) * l, tx = x + sin(w) * l; if (ty > 0.985 || tx < 0.015 || tx > 0.985) return; const aussen = min(1, abs(x - 0.5) * 3 + t * 0.4), oben = r(); leg(vorn * 2 + 0.3 * t + 1.2 * oben, x, y, w, l, breit * (1 - kipp * r() * r()), art, (vorn ? 0.42 + 0.58 * oben : 0.17 + 0.17 * oben) * (0.74 + 0.26 * aussen)); };
      holz(P, 14, 0.012 * dick, vorn * 2 - 0.2, vorn ? 0.5 : 0.3); for (let i = 0; i < n0; i++) {
        const t = von + ((0.96 - von) * (i + 0.6 * r())) / n0, s = (i + (vorn ? 0 : 1)) % 2 ? 1 : -1, w = s * misch(auf[0], auf[1], t) * (0.85 + 0.3 * r()), hut = min(1, 0.55 + 1.6 * t), l = misch(lang[0], lang[1], t) * hut * (0.82 + 0.3 * r()) * (1 - rau * r()), n = max(2, Math.round((je * l) / lang[0])), [x, y] = P(t), T = bogen(x, y, w, l, -s * 0.55 * r());
        holz(T, 5, 0.0062 * dick, vorn * 2 - 0.1 + 0.3 * r(), vorn ? 0.52 : 0.3); for (let k = 0; k < n; k++) { const u = 0.22 + (0.74 * (k + 0.5 * r())) / n, [X, Y, a] = T(u); an(X, Y, a, t, 1.06 - 0.3 * u, 1); an(X, Y, a, t, 1.06 - 0.3 * u, -1); } const [X, Y, a] = T(1); an(X, Y, a, t, 1.05, 0); if (dolde && vorn && i % 5 !== 4) for (let j = 0; j < dolde; j++) { const b = r() * TAU, d = 0.036 * sqrt(r()), e = 0.024 + 0.01 * r(), U = X + cos(b) * d, V = Y + sin(b) * d, h = 0.72 + 0.28 * r(), v = r() * TAU; if (min(U, V, 1 - U, 1 - V) > 0.045) for (let k = 0; k < 5; k++) leg(5 + i * 0.1 + j * 0.01, U, V, v + (k / 5) * TAU, e, 0.9, 3, h * (0.9 + 0.2 * r())); }
      }
      const [X, Y] = P(1); for (const e of [-0.95, 0.9, -0.4, 0.45, 0]) an(X, Y - 0.02 * abs(e), 0, 1, 0.95, e);
    }
  };
  zweig({ seiten: 12, je: 4, blatt: 0.112, breit: 0.56, art: 0, lang: [0.45, 0.22] }); fertig();
  zweig({ seiten: 15, je: 6, blatt: 0.07, breit: 0.9, art: 1, winkel: 1.0, streu: 1.1, lang: [0.46, 0.22] }); fertig();
  zweig({ seiten: 25, je: 19, blatt: 0.066, breit: 0.125, art: 2, auf: [1.16, 0.62], lang: [0.45, 0.13], winkel: 0.72, streu: 0.25, von: 0.03, hinten: 0.8, kipp: 0.2, bis: 0.87 }); fertig();
  { // Blüten: Dolden aus fünfblättrigen Blüten mit heller Mitte sitzen an den Enden der Triebe, dazwischen Laub
    zweig({ seiten: 9, je: 3, blatt: 0.085, breit: 0.5, art: 0 }); for (const s of S) if (s[6] !== 4) s[7] *= 0.7; const Q = []; for (let k = 0; k < 15; k++) { const t = (k + 0.5) / 15, s = k % 2 ? 1 : -1, w = s * (1.05 - 0.6 * t), l = (0.17 + 0.2 * r()) * (1 - 0.45 * t), X = 0.5 + sin(w) * l, Y = 0.1 + 0.74 * t + cos(w) * l * 0.6; for (let j = 0, m = 3 + floor(4 * r()); j < m; j++) { const a = r() * TAU, d = 0.052 * sqrt(r()), e = 0.034 + 0.013 * r(); Q.push([X + cos(a) * d, min(0.94, Y + sin(a) * d), e, k + 0.1 * j]); } }
    Q.forEach(([x, y, e, tf]) => { const d = r() * TAU, tief = 5 + tf, h = 0.72 + 0.28 * r(), q = 0.6 + 0.4 * r(); for (let k = 0; k < 5; k++) leg(tief + k * 0.001, x, y, d + (k / 5) * TAU, e * (k % 2 ? 1 : q), 0.86, 3, h * (0.92 + 0.16 * r())); leg(tief + 0.006, x, y - e * 0.17, 0, e * 0.34, 1, 7, 0.78); }); fertig(); }
  zweig({ seiten: 10, je: 5, blatt: 0.155, breit: 0.15, art: 0, auf: [0.66, 0.3], lang: [0.46, 0.24], winkel: 0.42, streu: 0.45, kipp: 0.4 }); fertig();
  { // Nadeltrieb: eine Achse, rundum besetzt. Er wird auf schmale Flächen gelegt und dabei quer gestaucht, darum stehen die Nadeln hier weit ab
    for (const vorn of [0, 1]) { holz((t) => [0.5, 0.01 + 0.9 * t], 12, 0.036, vorn * 2 - 0.2, 0.5); for (let i = 0; i < 118; i++) { const t = (i + r()) / 118, s = i % 2 ? 1 : -1, l = 0.49 * misch(1, 0.42, t ** 2.2) * (0.75 + 0.3 * r()); leg(vorn * 2 + t, 0.5, 0.015 + 0.88 * t, s * misch(1.3, 0.7, t) + (r() - 0.5) * 0.34, l * (vorn ? 1 : 0.9), 0.04, 2, (vorn ? 0.66 : 0.34) + 0.34 * r()); } } fertig(); }
  zweig({ seiten: 9, je: 2, blatt: 0.18, breit: 0.92, art: 5, lang: [0.38, 0.2], winkel: 0.95, streu: 0.9, hinten: 0.6, kipp: 0.6 }); fertig();
  { // Farnwedel: Fiedern, die zur Spitze hin kürzer werden; jede ist selbst gefiedert (Gestalt 6)
    holz((t) => [0.5 + 0.012 * sin(t * 4), 0.005 + 0.95 * t], 16, 0.012, 3, 0.55); const n = 23; for (let i = 0; i < n; i++) { const t = (i + 0.6) / n, l = 0.47 * sin(PI * min(1, 0.17 + 0.8 * t) ** 0.8) ** 0.75; for (const s of [-1, 1]) leg(t + 0.002 * s + 0.05 * r(), 0.5 + 0.012 * sin(t * 4), 0.02 + 0.92 * t, s * misch(1.36, 0.82, t) + (r() - 0.5) * 0.12, max(0.03, l * (0.88 + 0.14 * r())), 0.17, 6, 0.6 + 0.4 * r()); } fertig(); }
  // ── Äste: dasselbe noch einmal für große, ferne Tafeln – mehr und ungleich lange Triebe, die Blätter halb so groß
  zweig({ seiten: 24, je: 8, blatt: 0.062, breit: 0.58, art: 0, auf: [1.3, 0.75], lang: [0.52, 0.36], rau: 0.45, streu: 0.8, hinten: 0.8 }); fertig(); zweig({ seiten: 26, je: 11, blatt: 0.041, breit: 0.95, art: 1, auf: [1.3, 0.75], lang: [0.52, 0.36], winkel: 1, streu: 1.2, rau: 0.45, hinten: 0.8 }); fertig();
  zweig({ seiten: 26, je: 26, blatt: 0.044, breit: 0.19, art: 2, auf: [1.3, 0.7], lang: [0.52, 0.28], winkel: 0.72, streu: 0.4, von: 0.04, hinten: 0.9, kipp: 0.2, bis: 0.86, rau: 0.5, dick: 1.2 }); fertig(); zweig({ seiten: 20, je: 6, blatt: 0.055, breit: 0.55, art: 0, auf: [1.3, 0.75], lang: [0.5, 0.36], rau: 0.45, dolde: 7 }); fertig();
  zweig({ seiten: 20, je: 9, blatt: 0.088, breit: 0.17, art: 0, auf: [0.62, 0.28], lang: [0.5, 0.34], winkel: 0.42, streu: 0.5, kipp: 0.4, rau: 0.5, hinten: 0.8 }); fertig();
  { for (const vorn of [0, 1]) { holz((t) => [0.5, 0.01 + 0.9 * t], 12, 0.036, vorn * 2 - 0.2, 0.5); for (let i = 0; i < 118; i++) { const t = (i + r()) / 118, l = 0.49 * misch(1, 0.42, t ** 2.2) * (0.75 + 0.3 * r()); leg(vorn * 2 + t, 0.5, 0.015 + 0.88 * t, (i % 2 ? 1 : -1) * misch(1.3, 0.7, t) + (r() - 0.5) * 0.34, l, 0.045, 2, (vorn ? 0.66 : 0.34) + 0.34 * r()); } } fertig(); }
  zweig({ seiten: 18, je: 4, blatt: 0.098, breit: 0.92, art: 5, auf: [1.3, 0.75], lang: [0.5, 0.34], winkel: 0.95, streu: 1, hinten: 0.8, kipp: 0.6, rau: 0.45 }); fertig(); zweig({ seiten: 18, je: 15, blatt: 0.062, breit: 0.3, art: 2, auf: [1.25, 0.65], lang: [0.52, 0.38], winkel: 1.1, streu: 0.3, hinten: 0.7, kipp: 0.3, rau: 0.45 }); fertig();
  return Float32Array.from(A);
}
/** Gleicht die Kacheln in der Helligkeit an: Mittel über alles, was deckt, 0,6 (gemessen, tools/test/laub-check.py) */
const GLEICH = [1.24, 1.24, 1.46, 0.96, 1.37, 0.9, 1.1, 0.88, 1.3, 1.3, 1.7, 1.05, 1.45, 0.92, 1.25, 1.35];
const REC = 9;
const MAL_VERTEX = /* glsl */ `attribute vec4 aO, aB; attribute float aK; varying vec2 vQ, vT; varying vec4 vB;
void main() { float c = cos(aO.z), s = sin(aO.z); vec2 d = vec2(s, c), q = vec2(c, -s); vQ = vec2(position.x * 1.1, position.y * 1.04 - 0.02); vT = aO.xy + d * (vQ.y * aO.w) + q * (vQ.x * 0.5 * aO.w * aB.x); vB = aB; vec2 K = vec2(mod(aK, ${KACHELN[0]}.0), floor(aK / ${KACHELN[0]}.0 + 0.01)); gl_Position = vec4((aK < 7.5 ? (K + vT) * ${ZWEIG_MASS} : vec2((aK - 8.0 + vT.x) * 0.125, ${AST_AB} + ${(1 - AST_AB).toFixed(2)} * vT.y)) * 2.0 - 1.0, 0.0, 1.0); }`;
const MALEN = /* glsl */ `varying vec2 vQ, vT; varying vec4 vB;          // vQ: quer −1 … 1, längs 0 … 1 · vB: Breite, Gestalt, Helligkeit, Zufall
void main() {
  if (min(min(vT.x, vT.y), min(1.0 - vT.x, 1.0 - vT.y)) < 0.005) discard; float x = abs(vQ.x), y = clamp(vQ.y, 0.0, 1.0), art = floor(vB.y + 0.5), s, hell = vB.z, duenn = 0.62, v = 0.0;
  if (art < 0.5) { s = pow(sin(3.14159 * pow(y, 0.72)), 0.82); v = y * 6.0 - x * 2.2; } else if (art < 1.5) { s = sqrt(max(sin(3.14159 * pow(y, 0.95)), 0.0)); v = y * 5.0 - x * 1.8; } else if (art < 2.5) { s = min(1.0, min(y * 9.0, (1.0 - y) * 5.0)); duenn = 0.3; } else if (art < 3.5) { s = sqrt(max(sin(3.14159 * pow(y, 1.5)), 0.0)) * (1.0 - 0.22 * smoothstep(0.86, 1.0, y) * smoothstep(0.35, 0.0, x)); duenn = 0.95; }
  else if (art < 4.5) { s = 1.0; duenn = 0.0; } else if (art < 5.5) { s = pow(sin(3.14159 * pow(y, 0.74)), 0.7) * (0.50 + 0.62 * abs(sin((1.0 - y) * 9.42))); v = y * 7.0 - x * 2.0; } else if (art < 6.5) { s = pow(1.0 - y, 0.75) * smoothstep(0.0, 0.06, y) * (0.42 + 0.58 * abs(cos(y * 26.0))); v = y * 8.28; } else { s = sqrt(max(1.0 - (2.0 * y - 1.0) * (2.0 * y - 1.0), 0.0)); duenn = 0.4; }
  float d = s - x, a = clamp(0.5 + d / max(fwidth(d), 1e-4), 0.0, 1.0) * step(vQ.y, 1.0) * step(0.0, vQ.y); if (a < 0.01) discard;
  // Am Ansatz dunkler, eine Hälfte heller als die andere, Mittelrippe und Adern; Holz rund
  if (art < 3.5 || (art > 4.5 && art < 6.5)) { hell *= mix(0.66, 1.06, smoothstep(0.0, 0.7, y)); hell *= vQ.x > 0.0 ? 1.07 : 0.92; if (v != 0.0) { float w = fwidth(v), f = abs(fract(v) - 0.5) * 2.0; hell *= 1.0 + 0.10 * smoothstep(0.62, 1.0, f) * (1.0 - smoothstep(0.25, 0.7, w)) + 0.16 * smoothstep(0.16, 0.0, x) * (1.0 - 0.6 * y); hell *= 1.0 - 0.14 * smoothstep(0.7, 1.0, x / max(s, 0.01)); } if (art > 2.5 && art < 3.5) hell *= mix(0.72, 1.04, smoothstep(0.1, 0.5, y)); }
  else if (art < 4.5) hell *= 1.15 - 0.55 * x; else hell = mix(0.95, 0.6, smoothstep(0.3, 1.0, x));
  gl_FragColor = vec4(clamp(hell, 0.0, 1.0), art < 4.5 && art > 3.5 ? 0.5 : art > 2.5 && art < 3.5 ? 0.9 + 0.1 * vB.w : art > 6.5 ? 0.0 : vB.w * 0.85, duenn, a);
}`;

/** Malt das Bild. @returns {THREE.WebGLRenderTarget} texture: 2048 mal 1280 Punkte mit Verkleinerungen (rund 14 MB, auf der einfachen Stufe 3,5) */
export function laubbild(r, fein = true) {
  const k = fein ? KACHEL : KACHEL / 2, T = new THREE.WebGLRenderTarget(KACHELN[0] * k, KACHELN[1] * k * 1.25, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), D = blaetter(), n = D.length / REC, g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(D, REC);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; g.setAttribute('aO', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aB', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.setAttribute('aK', new THREE.InterleavedBufferAttribute(b, 1, 8));
  const m = new THREE.ShaderMaterial({ vertexShader: MAL_VERTEX, fragmentShader: MALEN, transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false }), S = new THREE.Scene(), c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(g, m); q.frustumCulled = false; S.add(q);
  const war = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.needsUpdate, f = r.getClearColor(new THREE.Color()), fa = r.getClearAlpha(); r.shadowMap.needsUpdate = false; r.autoClear = false; r.setRenderTarget(T); r.setClearColor(new THREE.Color().setRGB(0.6, 0.45, 0.6, THREE.LinearSRGBColorSpace), 0); r.clear(true, false, false); r.render(S, c); r.setRenderTarget(war); r.setClearColor(f, fa); r.autoClear = auto; r.shadowMap.needsUpdate = sh; g.dispose(); m.dispose(); T.texture.anisotropy = 4; return T;
}

// ──────────────────────────────────────────────────────────── Im Schattierer ──

/** Im Vertex-Shader. aBlatt (evolve/domains/blatt.js): Stelle längs, quer · Art und Kante · Spitze und Zufall; Art 0 ist Holz */
export const LAUB_VERTEX = 'attribute vec4 aBlatt;\nvarying vec4 vBlatt;\n';
/** Die Richtung von der Mitte der Pflanze nach außen (Blickraum) */
export const LAUB_MAIN = 'vBlatt = aBlatt; vAus = (viewMatrix * vec4(mat3(instanceMatrix) * (position - vec3(0.0, 0.44 * uKind.x, 0.0)), 0.0)).xyz;\n';
/**
 * Normalen. Holz: wie immer die Seite, die man sieht. Zweige: von beiden Seiten nach außen und oben, sonst wäre jede zweite Tafel schwarz. Ein einzelnes Blatt hat zwei Seiten – die eine in der
 * Sonne, durch die andere scheint sie –, etwas nach außen gebogen, damit viele kleine zusammen nicht flimmern
 */
export const LAUB_NORMAL = 'if (vBlatt.z > 0.74) normal = normalize(vNormal); else if (vBlatt.z > 0.245) normal = normalize(normal + normalize(vAus) * (vBlatt.z > 0.495 ? 0.5 : 0.12));\n';
/** gwBlatt: Deckung eines Bildpunkts. a: Art (0 Holz, 1 Blüte, 2 Spreite, 3 Zweig), q: Stelle quer (Anteil der Breite dort) und längs, u: roh, la: Bild des Zweigs, z: Zufall. Der Umriss ist der Zwilling von umriss() in blatt.js */
const PARS = /* glsl */ `
uniform sampler2D tLaub; varying vec4 vBlatt;
float gwBlatt(out float a, out vec2 q, out vec4 la, out float z) {
  float c = floor(vBlatt.z * 255.0 + 0.5), e = floor(vBlatt.w * 255.0 + 0.5), t = clamp(vBlatt.x, 0.0, 1.0), u = (vBlatt.y - 0.5) * 2.5, sp = floor(e / 16.0); a = floor(c / 64.0); c -= a * 64.0; z = fract(e * 0.61803399 + c * 0.38196601); q = vec2(u, t); la = vec4(1.0); if (a < 0.5) return 1.0;
  if (a > 2.5) { float k = floor(c / 8.0); c -= k * 8.0; bool fern = c > 1.5; float m = mod(c, 2.0) > 0.5 ? 1.0 : -1.0; vec2 p = fern ? vec2((k + clamp(0.5 + 0.5 * u * m, 0.004, 0.996)) * 0.125, ${AST_AB} + ${(1 - AST_AB).toFixed(2)} * (0.004 + 0.992 * t)) : (vec2(mod(k, ${KACHELN[0]}.0), floor(k / ${KACHELN[0]}.0 + 0.01)) + vec2(clamp(0.5 + 0.496 * u * m, 0.004, 0.996), 0.004 + 0.99 * t)) * ${ZWEIG_MASS};
    // In der Ferne schrumpft ein Blatt unter einen Bildpunkt. Mit gestreuter Schwelle bleibt dann von selbst so viel Laub stehen, wie das Bild im Mittel zeigt; wo die Schwelle fest ist (einfache Stufe,
    // Schatten), wächst die Deckung mit, sonst würden Kronen durchsichtig
    vec2 w = fwidth(p) * vec2(textureSize(tLaub, 0)); la = texture2D(tLaub, p, LAUB_SCHARF); return min(1.0, la.a * (1.0 + LAUB_WUCHS * max(0.0, log2(max(w.x, w.y))))); }
  // Blütenblätter haben höchstens einen sanft gewellten Saum, Spreiten Zähne, die zur Spitze zeigen
  c /= 63.0; if (a < 1.5) t = min(1.0, t + 0.045 * c * (1.0 + cos(u * 6.0 + z * 6.3)) * smoothstep(0.5, 0.85, t));
  float s = max(sin(3.14159265 * pow(t, a < 1.5 ? 0.9 + 0.05 * sp : 0.6 + 0.06 * sp)), 0.0); s = a < 1.5 ? sqrt(s) * (0.5 + 0.5 * smoothstep(0.0, 0.55, t)) * (1.0 - 0.05 * c * (1.0 + sin(t * 15.0 + z * 6.3))) : max(pow(s, 0.8) * (1.0 - 0.30 * c * fract(t * 11.0)), t < 0.16 ? 0.045 : 0.0);
  float d = s - abs(u); q.x = u / max(s, 0.02); return clamp(0.5 + d / max(fwidth(d), 1e-4), 0.0, 1.0);
}
// Kein Blatt wirft mehr Licht zurück, als es bekommt: Was heller wäre, nähert sich sanft der Grenze und behält seinen Ton. Sonst brennen helle Zweige in der Sonne weiß aus
vec3 gwSatt(vec3 c) { float h = max(c.r, max(c.g, c.b)); return h > 0.5 ? c * ((0.92 - 0.42 * exp(1.19 - 2.38 * h)) / h) : c; }
`;
/** Lage eines Punkts q (0 … 1) in Zweig k, für andere Stoffe, die das Bild benutzen */
export const zweigOrt = (k, q) => `((vec2(${k % KACHELN[0]}.0, ${Math.floor(k / KACHELN[0])}.0) + clamp(${q}, 0.004, 0.996)) * ${ZWEIG_MASS})`;
/** streut: Der Stoff prüft die Deckung mit gestreuter Schwelle (render/atmosphere.js, ab der mittleren Stufe); das Bild darf dann auch schärfer sein, die Zeit glättet es */
export const laubPars = (streut) => `#define LAUB_SCHARF ${streut ? '-0.4' : '0.0'}\n#define LAUB_WUCHS ${streut ? '0.04' : '0.24'}\n${PARS}`;
/** Im Fragment-Shader, nach der Farbe der Pflanze */
export const LAUB_FARBE = /* glsl */ `
{ float a, z; vec2 q; vec4 la; diffuseColor.a = gwBlatt(a, q, la, z);
  if (a > 2.5) {          // ein Zweig: jedes Blatt darin hat eigene Helligkeit, einen Hauch eigener Farbe und eigene Neigung
    float w = la.g * 41.0, nah = 1.0 - smoothstep(4.0, 30.0, length(vTerraWPos - cameraPosition)); diffuseColor.rgb = gwSatt(diffuseColor.rgb * la.r * 2.05 * mix(vec3(1.08, 1.0, 0.84), vec3(0.94, 1.0, 1.10), la.g)); gwDuenn = 0.72 * la.b; tSkyVis *= 0.55 + 0.6 * la.r; tNormalW += vec3(cos(w), 0.2, sin(w)) * (0.55 * nah); gwSpec = mix(0.10, 0.34, nah); tRough = 0.6;
  } else if (a > 0.5) {   // ein einzelnes Blatt: Aus den Ableitungen folgt, wohin es zeigt und wie lang es ist; Adern stehen darin als Relief
    vec3 px = dFdx(vTerraWPos), py = dFdy(vTerraWPos); vec2 tx = dFdx(vBlatt.xy), ty = dFdy(vBlatt.xy); float det = tx.x * ty.y - tx.y * ty.x; vec3 L = (px * ty.y - py * tx.y) / (abs(det) < 1e-9 ? 1e-9 : det), Q = (py * tx.x - px * ty.x) / (abs(det) < 1e-9 ? 1e-9 : det); float lang = clamp(length(L), 0.02, 4.0), x = abs(q.x); L /= max(length(L), 1e-5); Q /= max(length(Q), 1e-5);
    if (a > 1.5) { // Spreite: Mittelrippe, Seitenadern, dazwischen wölbt sie sich
      float n = 5.0 + floor(5.0 * z) + 3.0 * smoothstep(0.3, 1.2, lang), v = q.y * n - x * 1.5, w = fwidth(v), fein = 1.0 - smoothstep(0.22, 0.6, w), f = fract(v), ader = smoothstep(0.80, 0.97, abs(f - 0.5) * 2.0) * fein, rippe = smoothstep(0.13, 0.03, x) * (1.0 - 0.7 * q.y); diffuseColor.rgb *= (0.92 + 0.10 * terraNoise(vBlatt.xy * vec2(9.0, 7.0) + z * 40.0)) * (1.0 + 0.34 * rippe + 0.17 * ader * (1.0 - 0.6 * x)) * (1.0 - 0.13 * smoothstep(0.72, 1.0, x)); tNormalW += (L * (f - 0.5) * 0.42 + Q * sign(q.x) * -0.22 * (1.0 - rippe)) * fein; gwDuenn = max(gwDuenn, 0.62) * (1.0 - 0.5 * ader); tRough = 0.5; gwSpec = 0.6;
    } else { // Blütenblatt: im Grund satt und dunkler, feine Adern laufen fächerförmig zum Rand, manche Arten tupfen; der Saum ist hell und fast durchsichtig. Kein Blütenblatt wirft alles Licht zurück, sonst bliebe von der Zeichnung nichts
      float n = 6.0 + floor(4.0 * z), v = q.x * n * (0.75 + 0.25 * q.y), l = abs(fract(v + 0.5) - 0.5) * 2.0, w = fwidth(v), fein = 1.0 - smoothstep(0.35, 0.9, w), grund = 1.0 - smoothstep(0.04, 0.50, q.y); vec3 c = diffuseColor.rgb, satt = c * c * 0.9 + c * 0.12; c *= 1.0 - 0.20 * max(c.r, max(c.g, c.b));
      c = mix(c, satt, 0.6 * grund + (0.34 * smoothstep(0.42, 0.0, l) * (1.0 - smoothstep(0.35, 0.95, q.y)) + 0.10 * terraNoise(vec2(v * 0.7, q.y * 3.0) + z * 30.0)) * fein); if (z > 0.62) { vec2 p = vec2(q.x * 3.0, q.y * 7.0) + z * 9.0, i = floor(p); c = mix(c, satt * 0.7, smoothstep(0.30, 0.16, length(fract(p) - 0.5 - 0.3 * (vec2(terraHash(i), terraHash(i + 4.0)) - 0.5))) * step(0.45, terraHash(i + 9.0)) * smoothstep(0.75, 0.3, q.y) * 0.8); }
      diffuseColor.rgb = c * (1.0 + 0.10 * smoothstep(0.6, 1.0, x)); tNormalW += Q * (l - 0.5) * 0.22 * fein; gwDuenn = 0.85 - 0.35 * grund; tRough = 0.62; gwSpec = 0.35; }
  } }
`;
/** Schatten mit denselben Umrissen: Tiefenstoff für alles, was Blätter trägt */
export function laubTiefe(tex) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = (sh) => { sh.uniforms.tLaub = { value: tex }; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${LAUB_VERTEX}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlatt = aBlatt;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${laubPars(false)}`).replace('#include <map_fragment>', '#include <map_fragment>\n{ float a, z; vec2 q; vec4 la; if (gwBlatt(a, q, la, z) < 0.42) discard; }'); }; m.customProgramCacheKey = () => 'gw-laub-tiefe'; return m;
}
