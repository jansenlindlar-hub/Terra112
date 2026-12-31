// Bereich „form“: Pflanzengestalten. Das Erbgut ist ein Wuchsprogramm, kein Bauplan.
//
// Wie im Vegetationskegel einer echten Pflanze läuft an jedem Knoten jedes Triebs dasselbe Programm. Es erfährt nur, wo es
// ist (wie weit am Trieb, welche Ordnung, wo die Mutter ihn trug, wie hoch über dem Boden), und bestimmt, was dort
// geschieht: wie dick, wohin gebogen, ob ein Zweig, ein Blatt, eine Blüte entsteht und in welcher Farbe. Zweige rufen es
// wieder auf. So entstehen Selbstähnlichkeit, Spiralen, Schirme und Farne aus wenigen Zeilen – oder etwas, das es nirgends gibt.
//
// Vorgegeben (von Menschenhand) sind: Triebe als Röhren mit Rippen, Blätter und Blütenblätter als gefaltete Flächen,
// Blattstellung in festem Winkel, Schwerkraft am Boden, Verschattung im Inneren. Alles andere schreibt GENESIS.
// Warum kein Abstandsfeld mit Gitter: Bei höchstens 6000 Dreiecken verschwinden dünne Stiele und Blätter im Gitter.

import { makeSig, Machine } from '../lang.js';
import { rng } from '../../core/math.js';
import { oklch, len as LEN } from '../color.js';
import { ABSCHNITTE, DREIECKE, ZWEIG, deute, handlang, huelle, packe } from './blatt.js';

const u01 = (n) => ({ n, lo: 0, hi: 1 }), pm = (n) => ({ n, lo: -1, hi: 1 });

export const WUCHS = makeSig({
  name: 'form', mem: 2,                 // zwei Zellen: Kinder beginnen mit den Werten der Mutter (Botenstoffe)
  in: [
    u01('s'),                           // Ort entlang des Triebs: 0 Ansatz, 1 Spitze
    u01('g'),                           // Ordnung: 0 Stamm, 1/3 Ast, 2/3 Zweig, 1 Reis
    u01('u'),                           // wo die Mutter ihn trug
    { n: 'h', lo: 0, hi: 1.5 },         // Höhe über dem Boden, gemessen an der Wuchshöhe
    pm('r'),                            // Zufall je Trieb
    { n: 'n', lo: 0, hi: 24 },          // Zähler der Knoten
    u01('b'),                           // Bauteil: 0 Trieb, 0.5 Blatt, 1 Blüte
  ],
  out: [
    u01('lang'), u01('dick'), pm('neig'), pm('dreh'), pm('licht'), u01('zweig'), u01('wink'), u01('laub'), u01('breit'), pm('woelb'), u01('kante'), u01('bluet'),
    u01('ton'), u01('hell'), u01('satt'), u01('glut'),
    u01('hoch'), u01('stamm'), u01('stell'), u01('zack'), u01('spitz'), u01('kelch'),        // einmal je Pflanze, am Fuß gelesen
  ],
});
const o = Object.fromEntries(WUCHS.out.map((x, i) => [x.n, i]));

const MAX_AXES = 340, MAX_RINGS = 2800, MAX_LEAVES = 1100, KNOTS = [17, 9, 6, 4], ZW = [10, 6, 4, 0];
export const LIMITS = { tris: 6000, lod: 350 };

// Gemeinsame Zwischenspeicher: Es wächst immer nur eine Pflanze zur Zeit.
const ring = { p: new Float64Array(MAX_RINGS * 3), h: new Float64Array(MAX_RINGS * 3), s: new Float64Array(MAX_RINGS * 3), r: new Float64Array(MAX_RINGS), k: new Float64Array(MAX_RINGS), c: new Float64Array(MAX_RINGS * 3) };
const axis = { a: new Int32Array(MAX_AXES), n: new Int32Array(MAX_AXES), g: new Uint8Array(MAX_AXES), w: new Float64Array(MAX_AXES) };
const leaf = { p: new Float64Array(MAX_LEAVES * 3), d: new Float64Array(MAX_LEAVES * 3), n: new Float64Array(MAX_LEAVES * 3), l: new Float64Array(MAX_LEAVES), w: new Float64Array(MAX_LEAVES), b: new Float64Array(MAX_LEAVES), z: new Float64Array(MAX_LEAVES), c: new Float64Array(MAX_LEAVES * 3), t: new Float64Array(MAX_LEAVES * 3), kind: new Uint8Array(MAX_LEAVES) };
const todo = new Float64Array(MAX_AXES * 18);
const I = new Float64Array(7), O = new Float64Array(22), M = new Float64Array(2), vm = new Machine();

/** Dreht Vektor a (Stelle i) um die Achse x,y,z (Einheitslänge) um w. */
function turn(a, i, x, y, z, w) {
  const c = Math.cos(w), s = Math.sin(w), ax = a[i], ay = a[i + 1], az = a[i + 2], d = (x * ax + y * ay + z * az) * (1 - c);
  a[i] = ax * c + (y * az - z * ay) * s + x * d; a[i + 1] = ay * c + (z * ax - x * az) * s + y * d; a[i + 2] = az * c + (x * ay - y * ax) * s + z * d;
}

/**
 * Lässt ein Programm wachsen. Das Gerüst (Ringe, Blätter) liegt danach in den Zwischenspeichern; mesh() macht Netze daraus.
 * @param {object} prog kanonisches Programm
 * @param {number} seed Zufall der einzelnen Pflanze
 */
export function grow(prog, seed) {
  const rnd = rng(seed), F = new Float64Array(6);                                     // Richtung H, Seite S
  vm.load(prog);
  const call = (s, g, u, h, r, n, b) => { I[0] = s; I[1] = g; I[2] = u; I[3] = h < 1.5 ? (h > 0 ? h : 0) : 1.5; I[4] = r; I[5] = n; I[6] = b; vm.run(I, M, O); };
  M[0] = M[1] = 0;
  call(0, 0, 0, 0, 0, 0, 0);
  const H = Math.exp(-2.1 + 5.0 * O[o.hoch]), stems = 1 + Math.floor(6.9 * O[o.stamm] ** 2), div = Math.PI * (0.5 + 0.5 * O[o.stell]);
  const whole = { H, zack: 2 + Math.round(7 * O[o.zack]), spitz: O[o.spitz], petals: 4 + Math.round(12 * O[o.kelch]), glow: 0, calls: 1 };
  let nA = 0, nR = 0, nL = 0, head = 0, tail = 0, glow = 0, glowN = 0;
  const push = (px, py, pz, hx, hy, hz, L, g, u, rm, az) => { if (tail >= MAX_AXES) return; todo.set([px, py, pz, hx, hy, hz, L, g, u, rm, M[0], M[1], rnd() * 2 - 1, az], tail * 18); tail++; };
  for (let j = 0; j < stems; j++) {
    const a = j * 2.399963 + rnd() * 0.5, q = stems > 1 ? 0.25 + 0.35 * (j / stems) : 0, d = stems > 1 ? 0.05 * H * Math.sqrt(j / stems) : 0;
    push(Math.cos(a) * d, 0, Math.sin(a) * d, Math.cos(a) * q, 1, Math.sin(a) * q, H, 0, stems > 1 ? j / stems : 0, 1e9, a);
  }
  // Pigmente statt Bildschirmfarben: kein reines Schwarz, kein reines Weiß, nie ganz grau
  const col = (at, i, dl = 0) => { const L = 0.33 + 0.52 * O[o.hell] + dl; oklch(L, 0.03 + 0.17 * O[o.satt], O[o.ton], at, i); };
  while (head < tail) {
    const q = head * 18; head++;
    const g = todo[q + 7], N = KNOTS[g], gg = g / 3, u = todo[q + 8], rm = todo[q + 9], ra = todo[q + 12];
    if (nR + N + 1 > MAX_RINGS) break;
    let x = todo[q], y = todo[q + 1], z = todo[q + 2], az = todo[q + 13], acc = 0, lacc = 0;
    { const hx = todo[q + 3], hy = todo[q + 4], hz = todo[q + 5], l = LEN(hx, hy, hz) || 1; F[0] = hx / l; F[1] = hy / l; F[2] = hz / l; }
    // Seite: senkrecht auf der Richtung; für den Stamm nach dem Azimut, sonst waagrecht – dann bedeutet „neig“ auf/ab
    { let sx = -F[2], sz = F[0]; const l = LEN(sx, sz); if (l < 0.05 || g === 0) { sx = Math.cos(az); sz = Math.sin(az); const d = sx * F[0] + sz * F[2]; F[3] = sx - d * F[0]; F[4] = -d * F[1]; F[5] = sz - d * F[2]; const m = LEN(F[3], F[4], F[5]) || 1; F[3] /= m; F[4] /= m; F[5] /= m; } else { F[3] = sx / l; F[4] = 0; F[5] = sz / l; } }
    M[0] = todo[q + 10]; M[1] = todo[q + 11];
    call(0, gg, u, y / H, ra, 0, 0);
    const L = todo[q + 6] * (g === 0 ? 0.3 + 0.7 * O[o.lang] : 0.06 + 0.86 * O[o.lang]);
    if (L < H * 0.006) continue;
    M[0] = todo[q + 10]; M[1] = todo[q + 11];
    const ds = L / N, a0 = nR;
    let fat = 0;
    for (let k = 0; k <= N; k++) {
      const s = k / N;
      call(s, gg, u, y / H, ra, k, 0);
      whole.calls++;
      // Dicke: aus der Mutter heraus darf ein Trieb anschwellen, aber nicht dicker beginnen, als sie ist
      let rad = L * ((g === 0 ? 0.0085 : 0.0055) + 0.34 * O[o.dick] * O[o.dick]);                     // auch der dünnste Halm bleibt breit genug, um nicht zu flimmern
      const grow01 = s < 0.3 ? s / 0.3 : 1, lim = rm * 0.85 + L * 0.34 * grow01 * grow01;
      if (rad > lim) rad = lim;
      if (s > 0.8) { const c = (s - 0.8) / 0.2; rad *= Math.sqrt(Math.max(0, 1 - c * c)) * 0.97 + 0.03; }
      if (rad > H * 0.45) rad = H * 0.45;
      const i = nR * 3;
      ring.p[i] = x; ring.p[i + 1] = y; ring.p[i + 2] = z; ring.h[i] = F[0]; ring.h[i + 1] = F[1]; ring.h[i + 2] = F[2]; ring.s[i] = F[3]; ring.s[i + 1] = F[4]; ring.s[i + 2] = F[5];
      ring.r[nR] = rad; ring.k[nR] = O[o.kante] * 0.75; col(ring.c, i); nR++;
      if (rad > fat) fat = rad;
      glow += O[o.glut] * rad; glowN += rad;
      const neig = O[o.neig], dreh = O[o.dreh], licht = O[o.licht], zw = O[o.zweig], wink = O[o.wink], laub = O[o.laub], bluet = O[o.bluet], m0 = M[0], m1 = M[1];
      if (k > 0 || g === 0) {
        // Zweige
        if (g < 3 && k < N) {
          acc += zw * zw * ZW[g];
          let c = Math.floor(acc);
          if (c > 0) {
            acc -= c; if (c > 10) c = 10; az += div;
            for (let j = 0; j < c; j++) {
              const w = az + (j * 6.283185307) / c, th = wink * 2.3 + (rnd() - 0.5) * 0.16;
              radial(F, w); const cx = RV[0], cy = RV[1], cz = RV[2], ct = Math.cos(th), st = Math.sin(th);
              push(x + cx * rad * 0.6, y + cy * rad * 0.6, z + cz * rad * 0.6, F[0] * ct + cx * st, F[1] * ct + cy * st, F[2] * ct + cz * st, L, g + 1, s, rad, w);
            }
          }
        }
        // Blätter: ein zweiter Aufruf mit b = 0.5 bestimmt ihre Gestalt
        if (laub > 0.08 && nL < MAX_LEAVES - 12) {
          lacc += g === 0 ? 0.6 + 4 * laub : g === 1 ? 0.5 + 1.6 * laub : 0.5 + 1.2 * laub;
          const c = Math.min(8, Math.floor(lacc)); lacc -= c;
          if (c > 0) {
            call(s, gg, u, y / H, ra, k, 0.5); whole.calls++;
            const ll = L * (0.03 + (g === 0 ? 0.72 : 0.62) * O[o.laub] * O[o.laub]), th = O[o.wink] * 2.3;
            az += div;
            for (let j = 0; j < c; j++) addLeaf(x, y, z, F, az + (j * 6.283185307) / c, th + (rnd() - 0.5) * 0.25, rad, ll * (0.85 + 0.3 * rnd()), 0);
          }
        }
      }
      // Blüte an der Spitze
      if (k === N && bluet > 0.12 && nL < MAX_LEAVES - 20) {
        call(1, gg, u, y / H, ra, k, 1); whole.calls++;
        const c = whole.petals, ll = Math.min(H * 0.55, L * (0.1 + 0.55 * bluet * bluet)), th = 0.15 + O[o.wink] * 2.1;
        for (let j = 0; j < c; j++) addLeaf(x, y, z, F, az + (j * 6.283185307) / c, th + (j % 2) * 0.16, rad * 0.5, ll, 1);
        glow += O[o.glut] * ll; glowN += ll;
      }
      if (k === N) break;
      M[0] = m0; M[1] = m1;                                                            // Blatt und Blüte ändern die Zellen des Triebs nicht
      // Weiter: neigen, drehen, zum Licht oder zur Erde wenden
      const bend = (Math.sign(neig) * Math.abs(neig) ** 1.5 * 5.2) / N;
      if (bend) turn(F, 0, F[3], F[4], F[5], bend);
      if (dreh) turn(F, 3, F[0], F[1], F[2], dreh * 1.5);
      if (licht) { const ty = licht > 0 ? 1 : -1; let bx = -F[2] * ty, bz = F[0] * ty; const l = LEN(bx, bz); if (l > 1e-4) { bx /= l; bz /= l; const w = Math.abs(licht) * l * (3.2 / N); turn(F, 0, bx, 0, bz, w); turn(F, 3, bx, 0, bz, w); } }
      const ny = y + F[1] * ds, floor = rad * 0.8;
      if (ny < floor && F[1] < 0) { F[1] *= -0.15; const l = LEN(F[0], F[1], F[2]) || 1; F[0] /= l; F[1] /= l; F[2] /= l; }   // am Boden kriecht er weiter
      x += F[0] * ds; y = Math.max(y + F[1] * ds, g === 0 && k === 0 ? 0 : floor * 0.5); z += F[2] * ds;
    }
    axis.a[nA] = a0; axis.n[nA] = N + 1; axis.g[nA] = g; axis.w[nA] = fat * L; nA++;
  }
  whole.nA = nA; whole.nR = nR; whole.glow = glowN ? Math.min(1, glow / glowN) : 0;

  function addLeaf(x, y, z, F, w, th, rad, len, kind) {
    if (nL >= MAX_LEAVES || len < H * 0.004) return;
    radial(F, w);
    const cx = RV[0], cy = RV[1], cz = RV[2], ct = Math.cos(th), st = Math.sin(th), i = nL * 3;
    leaf.p[i] = x + cx * rad * 0.85; leaf.p[i + 1] = y + cy * rad * 0.85; leaf.p[i + 2] = z + cz * rad * 0.85;
    leaf.d[i] = F[0] * ct + cx * st; leaf.d[i + 1] = F[1] * ct + cy * st; leaf.d[i + 2] = F[2] * ct + cz * st;
    leaf.n[i] = F[0] * st - cx * ct; leaf.n[i + 1] = F[1] * st - cy * ct; leaf.n[i + 2] = F[2] * st - cz * ct;
    leaf.l[nL] = len; leaf.w[nL] = len * (0.05 + 0.6 * O[o.breit]); leaf.b[nL] = O[o.woelb]; leaf.z[nL] = O[o.kante]; leaf.kind[nL] = kind;
    col(leaf.c, i, -0.05); col(leaf.t, i, 0.1); nL++;
  }
  whole.nL = nL;
  measureBox(whole);
  return whole;
}

const RV = new Float64Array(3);
/** Richtung quer zum Trieb unter dem Winkel w */
function radial(F, w) {
  const c = Math.cos(w), s = Math.sin(w), bx = F[1] * F[5] - F[2] * F[4], by = F[2] * F[3] - F[0] * F[5], bz = F[0] * F[4] - F[1] * F[3];
  RV[0] = F[3] * c + bx * s; RV[1] = F[4] * c + by * s; RV[2] = F[5] * c + bz * s;
}

function measureBox(w) {
  let top = 0, rad = 0;
  for (let i = 0; i < w.nR; i++) { const x = ring.p[i * 3], y = ring.p[i * 3 + 1], z = ring.p[i * 3 + 2], r = ring.r[i]; top = Math.max(top, y + r); rad = Math.max(rad, LEN(x, z) + r); }
  for (let i = 0; i < w.nL; i++) { const l = leaf.l[i], x = leaf.p[i * 3] + leaf.d[i * 3] * l, y = leaf.p[i * 3 + 1] + leaf.d[i * 3 + 1] * l, z = leaf.p[i * 3 + 2] + leaf.d[i * 3 + 2] * l; top = Math.max(top, y); rad = Math.max(rad, LEN(x, z)); }
  w.height = top; w.radius = Math.max(rad, top * 0.02);
}

// ───────────────────────────────────────────────────────────────────────────────── Netze ──

const buf = { p: new Float32Array(60000 * 3), n: new Float32Array(60000 * 3), c: new Float32Array(60000 * 3), i: new Uint32Array(60000 * 3), b: new Uint8Array(60000 * 4) };

/**
 * Netz aus dem zuletzt gewachsenen Gerüst, höchstens `budget` Dreiecke. Reicht es nicht, wird erst gröber gezeichnet,
 * dann fallen die kleinsten Teile weg; übrige Blätter werden dafür größer, damit das Laub gleich dicht wirkt.
 * masse: Meter je Einheit, wenn das Netz gezeigt wird: Dann sind Blätter einlagige Streifen mit Angaben für den Stoff (blatt.js), und die Triebe sind runder. 0: das einfache Netz, nach dem
 * GENESIS urteilt
 */
export function mesh(w, budget = LIMITS.tris, share = false, masse = 0) {
  const H = Math.max(w.height, w.H * 0.2), plan = fit(w, budget, H, !!masse);
  let nv = 0, ni = 0;
  const { p: P, n: Nn, c: C, i: X, b: B } = buf, cy = w.height * 0.55, R = Math.max(w.radius, w.height * 0.25);
  // Verschattung: innen und am Fuß dunkler – ersetzt, was ein einfaches Licht nicht zeigt
  const shade = (x, y, z) => { const q = LEN(x, z) / R, d = Math.min(1, LEN(q, (y - cy) / (w.height * 0.6))), low = 1 - Math.min(1, Math.max(0, y) / (w.height * 0.12)); return (0.5 + 0.5 * d) * (1 - 0.55 * low * (1 - 0.8 * Math.min(1, q))); };
  // Was unter den Boden hinge, liegt auf und schaut nach oben (sonst schwarze Flecken)
  const vert = (x, y, z, nx, ny, nz, c, ci, k) => { const i = nv * 3, a = shade(x, y, z) * k; P[i] = x; P[i + 1] = y < 0 ? 0 : y; P[i + 2] = z; if (y < 0) { nx = 0; ny = 1; nz = 0; } const l = LEN(nx, ny, nz) || 1; Nn[i] = nx / l; Nn[i + 1] = ny / l; Nn[i + 2] = nz / l; C[i] = c[ci] * a; C[i + 1] = c[ci + 1] * a; C[i + 2] = c[ci + 2] * a; B[nv * 4] = B[nv * 4 + 1] = B[nv * 4 + 2] = B[nv * 4 + 3] = 0; return nv++; };
  let viele = 0; if (masse) { const g = handlang(w.height * masse) / masse; for (let q = 0; q < w.nL; q++) if (!leaf.kind[q] && leaf.l[q] > g) viele++; }
  for (let a = 0; a < w.nA; a++) {
    const sd = plan.sides[a];
    if (!sd) continue;
    const from = axis.a[a], n = axis.n[a], step = plan.step[a];
    let prev = -1, done = false;
    for (let at = 0; !done; at += step) {
      let k = at;
      if (k >= n - 1) { k = n - 1; done = true; }
      else if (step > 1 && k > 0) {
        // Gröber gezeichnet: aus jedem Abschnitt der dickste oder dünnste Ring, damit Bauch und Taille auch fern bleiben
        let hi = k, lo = k; const b1 = Math.min(n - 2, k + ((step - 1) >> 1)), R0 = ring.r[from + Math.max(0, k - step)], R1 = ring.r[from + Math.min(n - 1, k + step)];
        for (let j = Math.max(1, k - (step >> 1)); j <= b1; j++) { if (ring.r[from + j] > ring.r[from + hi]) hi = j; if (ring.r[from + j] < ring.r[from + lo]) lo = j; }
        if (ring.r[from + hi] > Math.max(R0, R1) * 1.04) k = hi; else if (ring.r[from + lo] < Math.min(R0, R1) * 0.96) k = lo;
      }
      const q = from + k, i = q * 3, r = ring.r[q], hx = ring.h[i], hy = ring.h[i + 1], hz = ring.h[i + 2], sx = ring.s[i], sy = ring.s[i + 1], sz = ring.s[i + 2];
      const bx = hy * sz - hz * sy, by = hz * sx - hx * sz, bz = hx * sy - hy * sx, amp = sd > 6 ? ring.k[q] : 0, first = nv;
      const qn = Math.min(from + n - 1, q + 1), qp = Math.max(from, q - 1), slope = (ring.r[qp] - ring.r[qn]) / (LEN(ring.p[qn * 3] - ring.p[qp * 3], ring.p[qn * 3 + 1] - ring.p[qp * 3 + 1], ring.p[qn * 3 + 2] - ring.p[qp * 3 + 2]) || 1);
      for (let j = 0; j < sd; j++) {
        const t = (j * 6.283185307) / sd, ct = Math.cos(t), st = Math.sin(t), m = w.zack, wave = amp ? Math.cos(m * t) : 0, rr = r * (1 - amp * 0.5 + amp * 0.5 * wave), dr = amp ? amp * 0.5 * m * Math.sin(m * t) : 0;
        const ox = sx * ct + bx * st, oy = sy * ct + by * st, oz = sz * ct + bz * st, tx = -sx * st + bx * ct, ty = -sy * st + by * ct, tz = -sz * st + bz * ct;
        vert(ring.p[i] + ox * rr, ring.p[i + 1] + oy * rr, ring.p[i + 2] + oz * rr, ox + tx * dr + hx * slope, oy + ty * dr + hy * slope, oz + tz * dr + hz * slope, ring.c, i, amp ? 0.72 + 0.28 * (0.5 + 0.5 * wave) : 1);
      }
      if (prev >= 0) for (let j = 0; j < sd; j++) { const j1 = (j + 1) % sd; X[ni++] = prev + j; X[ni++] = first + j; X[ni++] = prev + j1; X[ni++] = prev + j1; X[ni++] = first + j; X[ni++] = first + j1; }
      prev = first;
    }
  }
  const lw = plan.leafScale, sp = 0.6 + 0.9 * w.spitz;
  for (let q = 0; q < w.nL; q += 1) {
    if (plan.leafLevel[q] === 0) continue;
    const gz = masse && lw > 1 ? 1 + (lw - 1) * (1 - Math.min(1, Math.max(0, (leaf.l[q] / H - 0.1) / 0.15))) : lw;          // Ausgedünntes Laub wächst, damit es gleich dicht wirkt – Segel wachsen nicht mit
    const i = q * 3, len = leaf.l[q] * gz, W = leaf.w[q] * gz, rows = plan.leafLevel[q], px = leaf.p[i], py = leaf.p[i + 1], pz = leaf.p[i + 2];
    let dx = leaf.d[i], dy = leaf.d[i + 1], dz = leaf.d[i + 2], nx = leaf.n[i], ny = leaf.n[i + 1], nz = leaf.n[i + 2];
    const sx = dy * nz - dz * ny, sy = dz * nx - dx * nz, sz = dx * ny - dy * nx, curl = (leaf.b[q] * 2.0) / rows, sag = leaf.kind[q] ? 0 : 0.35 / rows;
    // Weiche Normalen: halb Blattfläche, halb nach außen – sonst flimmert Laub aus Einzelflächen
    const ox = px, oy = py - cy * 0.8, oz = pz, ol = LEN(ox, oy, oz) || 1, so = leaf.kind[q] ? 0.12 : 0.55;
    if (masse) { streifen(q, len, W, ABSCHNITTE[rows], px, py, pz, [dx, dy, dz], [nx, ny, nz], [sx, sy, sz], [ox / ol, oy / ol, oz / ol], so); continue; }
    for (let side = 1; side >= -1; side -= 2) {
      let x = px, y = py, z = pz, hx = dx, hy = dy, hz = dz, mx = nx, my = ny, mz = nz, a0 = -1, a1 = -1, a2 = -1;
      const N = (kx) => [mx * side + sx * kx * 0.35 + (ox / ol) * so, my * side + sy * kx * 0.35 + (oy / ol) * so + 0.1, mz * side + sz * kx * 0.35 + (oz / ol) * so];
      const nb = N(0), base = vert(x, y, z, nb[0], nb[1], nb[2], leaf.c, i, 0.8);
      if (rows === 1) {   // einfachste Form: eine flache Raute entlang der Sehne des gewölbten Blatts
        const th = leaf.b[q], k0 = Math.cos(th), k1 = Math.sin(th); let ex = dx * k0 + nx * k1, ey = dy * k0 + ny * k1 - (leaf.kind[q] ? 0 : 0.05), ez = dz * k0 + nz * k1; const el = LEN(ex, ey, ez) || 1, ch = (len * (th > 0.05 || th < -0.05 ? k1 / th : 1)) / el; ex *= ch; ey *= ch; ez *= ch;
        const nl = N(-1), nr = N(1), mxc = LC; for (let k = 0; k < 3; k++) mxc[k] = (leaf.c[i + k] + leaf.t[i + k]) * 0.5;
        const l = vert(px + ex * 0.45 - sx * W, py + ey * 0.45 - sy * W, pz + ez * 0.45 - sz * W, nl[0], nl[1], nl[2], mxc, 0, 0.95), r = vert(px + ex * 0.45 + sx * W, py + ey * 0.45 + sy * W, pz + ez * 0.45 + sz * W, nr[0], nr[1], nr[2], mxc, 0, 0.95);
        const tip = vert(px + ex, py + ey, pz + ez, nb[0], nb[1], nb[2], leaf.t, i, 1);
        tri(side, base, l, r); tri(side, l, tip, r);
        continue;
      }
      for (let k = 1; k <= rows; k++) {
        const t = k / rows, c = Math.cos(curl), s = Math.sin(curl), ax = hx * c + mx * s, ay = hy * c + my * s - sag * 0.5 * t, az = hz * c + mz * s, al = LEN(ax, ay, az) || 1, bx = mx * c - hx * s, by = my * c - hy * s, bz = mz * c - hz * s;
        hx = ax / al; hy = ay / al; hz = az / al; const dt = bx * hx + by * hy + bz * hz; mx = bx - dt * hx; my = by - dt * hy; mz = bz - dt * hz;
        x += (hx * len) / rows; y += (hy * len) / rows; z += (hz * len) / rows;
        const cl = LC; for (let e = 0; e < 3; e++) cl[e] = leaf.c[i + e] + (leaf.t[i + e] - leaf.c[i + e]) * t;
        if (k === rows) {
          const nt = N(0), tip = vert(x, y, z, nt[0], nt[1], nt[2], cl, 0, 1);
          if (a0 < 0) break;
          tri(side, a0, tip, a1); tri(side, a1, tip, a2);
        } else {
          const ww = W * Math.sin(Math.PI * t ** sp) * (1 - leaf.z[q] * 0.45 * (k % 2)), fold = ww * 0.32, nl = N(-1), nm = N(0), nr = N(1);
          const b0 = vert(x - sx * ww + mx * fold, y - sy * ww + my * fold, z - sz * ww + mz * fold, nl[0], nl[1], nl[2], cl, 0, 1);
          const b1 = vert(x, y, z, nm[0], nm[1], nm[2], cl, 0, 0.82), b2 = vert(x + sx * ww + mx * fold, y + sy * ww + my * fold, z + sz * ww + mz * fold, nr[0], nr[1], nr[2], cl, 0, 1);
          if (a0 < 0) { tri(side, base, b0, b1); tri(side, base, b1, b2); } else { tri(side, a0, b0, a1); tri(side, a1, b0, b1); tri(side, a1, b1, a2); tri(side, a2, b1, b2); }
          a0 = b0; a1 = b1; a2 = b2;
        }
      }
    }
  }
  /** Ein Blatt für die Anzeige: derselbe Schwung wie oben, einlagig und so breit, dass der runde Umriss hineinpasst. Die Normale gehört der Oberseite; Zweige schauen dazu nach außen, Einzelblätter dreht der Stoff (laub.js) */
  function streifen(q, len, W, rows, x, y, z, h, m, s, o, so) {
    const i = q * 3, zufall = (q * 0.61803399) % 1, spitz = Math.round(15 * w.spitz), D = deute({ bluete: leaf.kind[q], hoehe: w.height * masse, lang: len * masse, schmal: (2 * W) / Math.max(len, 1e-6), kante: leaf.z[q], spitz, zufall, viele, fern: budget < 1200 }), { art, rest } = D, U = huelle(art, spitz, rows), falte = rows > 2;
    const breit = art === ZWEIG ? Math.max(W * 1.18, len * 0.085) : W, aus = art === ZWEIG ? so : 0, th = leaf.b[q], platt = rows === 1, curl = platt ? th : (th * 2.0) / rows, sag = leaf.kind[q] ? 0 : platt ? 0.1 : 0.35 / rows, um = m[0] * o[0] + (m[1] + 0.001) * (o[1] + 0.35) + m[2] * o[2] < 0 && !leaf.kind[q] ? -1 : 1; let vor = -1;
    for (let k = 0; k <= rows; k++) {
      const t = k / rows; if (k) { const c = Math.cos(curl), e = Math.sin(curl), ax = h[0] * c + m[0] * e, ay = h[1] * c + m[1] * e - sag * 0.5 * t, az = h[2] * c + m[2] * e, al = LEN(ax, ay, az) || 1, bx = m[0] * c - h[0] * e, by = m[1] * c - h[1] * e, bz = m[2] * c - h[2] * e; h[0] = ax / al; h[1] = ay / al; h[2] = az / al; const d = bx * h[0] + by * h[1] + bz * h[2]; m[0] = bx - d * h[0]; m[1] = by - d * h[1]; m[2] = bz - d * h[2]; const l = platt && Math.abs(th) > 0.05 ? (len * Math.sin(th)) / th : len / rows; x += h[0] * l; y += h[1] * l; z += h[2] * l; }          // eine einzige Fläche liegt auf der Sehne des gewölbten Blatts
      const cl = LC; for (let e = 0; e < 3; e++) cl[e] = leaf.c[i + e] + (leaf.t[i + e] - leaf.c[i + e]) * t; const b = breit * U[k], f = falte ? b * 0.32 : 0, erst = nv, licht = 0.8 + 0.2 * Math.min(1, t * 3), we = art === ZWEIG || !falte ? 0 : breit * (leaf.kind[q] ? 0.16 : 0.08) * (0.45 + leaf.z[q]) * Math.min(1, t * 1.6), wf = 9 + 6 * zufall;          // der Saum wellt sich
      for (let e = -1; e <= 1; e += falte ? 1 : 2) { const a = Math.abs(e), ph = t * wf + 6.28 * zufall + e * 0.9, g = f * a + we * a * Math.sin(ph), k1 = (we * a * wf * Math.cos(ph)) / len, v = vert(x + s[0] * b * e + m[0] * g, y + s[1] * b * e + m[1] * g, z + s[2] * b * e + m[2] * g, (m[0] + s[0] * e * 0.35 - h[0] * k1) * um + o[0] * aus, (m[1] + s[1] * e * 0.35 - h[1] * k1) * um + (o[1] + 0.18) * aus, (m[2] + s[2] * e * 0.35 - h[2] * k1) * um + o[2] * aus, cl, 0, licht * (e || !falte ? 1 : 0.86)); packe(B, v, t, art === ZWEIG ? e : e * U[k], art, rest, spitz, zufall); }
      if (vor >= 0) for (let e = 0; e < (falte ? 2 : 1); e++) { tri(1, vor + e, erst + e, vor + e + 1); tri(1, vor + e + 1, erst + e, erst + e + 1); } vor = erst;
    }
  }
  function tri(side, a, b, c) { X[ni++] = a; if (side > 0) { X[ni++] = c; X[ni++] = b; } else { X[ni++] = b; X[ni++] = c; } }
  const res = { nv, tris: ni / 3, bluete: 0 }; for (let q = 0; q < w.nL; q++) if (leaf.kind[q] && leaf.l[q] > res.bluete) res.bluete = leaf.l[q];          // Länge des größten Blütenblatts
  if (share) { res.position = P.subarray(0, nv * 3); res.normal = Nn.subarray(0, nv * 3); res.color = C.subarray(0, nv * 3); res.index = X.subarray(0, ni); return res; }
  res.position = P.slice(0, nv * 3); res.normal = Nn.slice(0, nv * 3); res.index = X.slice(0, ni); res.color = new Uint8Array(nv * 3); if (masse) res.blatt = B.slice(0, nv * 4);
  for (let i = 0; i < nv * 3; i++) res.color[i] = Math.max(0, Math.min(255, Math.round(C[i] * 255)));
  return res;
}
const LC = new Float64Array(3);

/**
 * Verteilt die erlaubten Dreiecke. Holz und Laub haben getrennte Anteile, damit auch die Fernstufe eines Baums noch eine
 * Krone hat. Reicht es nicht: erst gröbere Röhren und Blätter, dann entfallen die kleinsten Triebe und jedes x-te Blatt.
 * zeig: für die Anzeige. Dort kostet ein Blatt weniger; was es spart, rundet dicke Triebe – Hüte von Pilzen, Stämme, Kelche
 */
function fit(w, budget, H, zeig = false) {
  const sides = new Uint8Array(w.nA), step = new Uint8Array(w.nA).fill(1), leafLevel = new Uint8Array(w.nL);
  const order = Array.from({ length: w.nA }, (_, i) => i).sort((a, b) => axis.w[b] - axis.w[a]), far = budget < 1200;
  const thick = new Float64Array(w.nA); let area = 0, wood = 0;
  for (let a = 0; a < w.nA; a++) { for (let j = 0; j < axis.n[a]; j++) thick[a] = Math.max(thick[a], ring.r[axis.a[a] + j]); wood += axis.w[a]; }
  for (let i = 0; i < w.nL; i++) area += leaf.l[i] * leaf.w[i];
  const shareL = w.nL ? Math.max(0.3, Math.min(0.72, area / (area + wood * 1.6 + 1e-9))) : 0, budA = budget * (1 - shareL);
  let t = 0;
  for (let pass = 0; pass < 14; pass++) {
    const q = 1 - pass * 0.055, keep = pass < 4 ? w.nA : Math.max(1, Math.ceil(w.nA * 0.6 ** (pass - 3)));
    t = 0; sides.fill(0);
    for (let k = 0; k < keep; k++) {
      const a = order[k];
      let sd = Math.max(3, Math.min(zeig && !far ? 26 : 14, Math.round((3 + (zeig && !far ? 34 : 20) * Math.sqrt(thick[a] / H)) * q * (far ? 0.62 : 1))));
      if (!far && pass < 5 && w.zack > 2 && ring.k[axis.a[a]] > 0.08 && thick[a] > H * 0.02) sd = Math.min(20, Math.max(sd, w.zack * 2));
      step[a] = far ? 4 : pass < 1 ? 1 : axis.g[a] > 1 || pass > 5 ? 3 : 2;
      sides[a] = sd; t += Math.ceil((axis.n[a] - 1) / step[a]) * sd * 2;
      if (pass === 13 && t > budA) { t -= Math.ceil((axis.n[a] - 1) / step[a]) * sd * 2; sides[a] = 0; if (k === 0) { sides[a] = 3; step[a] = 8; t += Math.ceil((axis.n[a] - 1) / 8) * 6; } break; }
    }
    if (t <= budA) break;
  }
  const budL = budget - t, cost = zeig ? DREIECKE : [0, 4, 8, 16, 24, 32];
  let leafScale = 1;
  if (w.nL) {
    // Große Blätter behalten nah genug Stufen für ihren Schwung – lieber stehen einige weniger da als viele Papierfetzen
    let c = 0;
    for (let cut = 0; cut < 5; cut++) {
      c = 0;
      for (let i = 0; i < w.nL; i++) { const l = leaf.l[i] / H, want = l > 0.22 ? 5 : l > 0.1 ? 4 : l > 0.045 ? 3 : l > 0.02 ? 2 : 1, low = far ? 1 : l > 0.22 ? 3 : l > 0.1 ? 2 : 1; leafLevel[i] = Math.max(low, want - cut); c += cost[leafLevel[i]]; }
      if (c <= budL) return { sides, step, leafLevel, leafScale };
    }
    // Nicht genug für alle: die größten zuerst – sie machen den Umriss –, dann eine gleichmäßige Auswahl der übrigen
    const lev = leafLevel.slice(), size = new Float64Array(w.nL); leafLevel.fill(0); let all = 0, got = 0, used = 0, sum = 0, kept = 0;
    for (let i = 0; i < w.nL; i++) all += size[i] = leaf.l[i] * leaf.w[i];
    const take = (i) => { const k = cost[lev[i]]; if (leafLevel[i] || used + k > budL) return; leafLevel[i] = lev[i]; used += k; got += size[i]; sum += leaf.l[i] / H; kept++; }, rank = Array.from({ length: w.nL }, (_, i) => i).sort((a, b) => size[b] - size[a]);
    for (const i of rank) { if (used > budL * 0.5) break; take(i); }
    const rest = rank.filter((i) => !leafLevel[i]).sort((a, b) => a - b), gap = Math.max(1, rest.length / Math.max(1, ((budL - used) * Math.max(1, kept)) / Math.max(4, used))); for (let q = gap / 2; q < rest.length; q += gap) take(rest[Math.floor(q)]);
    if (!kept) { leafLevel[rank[0]] = 1; kept = 1; got = size[rank[0]]; sum = leaf.l[rank[0]] / H; }
    // Übrige Blätter werden größer, damit das Laub gleich dicht wirkt – große aber kaum, sonst sprengen sie die Krone
    const m = sum / kept; leafScale = Math.min(m > 0.2 ? 1.15 : m > 0.1 ? 1.4 : m > 0.05 ? 2 : 3.5, Math.sqrt(all / (got || 1)));
  }
  return { sides, step, leafLevel, leafScale };
}

/** Teile des Gerüsts zählen (für das Urteil): Triebe je Ordnung, Blätter, Blütenblätter. */
export function parts(w) { let p = 0; for (let i = 0; i < w.nL; i++) p += leaf.kind[i]; return { axes: w.nA, leaves: w.nL - p, petals: p }; }
