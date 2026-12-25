// Aufgaben, an denen sich die Art zu suchen übt und messen lassen muss.
//
// Drei Sorten, von billig nach echt:
//   FORMELN  kleine Programme, die eine verborgene Fläche treffen und dabei verschieden sein sollen
//   SCHATTEN Programme mit genau den Ein- und Ausgängen der wirklichen Schaffensbereiche, vom selben Keim aus. Nur das
//            teure Bauen und Zeichnen ist durch ein zufälliges Maß ersetzt.
//   ECHTE    wirkliche Pflanzen, Tiere, Körper und Klänge: gewachsen, gezeichnet oder gespielt, von einer Schule beurteilt
// Formeln und Schatten dienen der Vorauswahl. Über eine neue Fassung des Selbst und über das berichtete Können entscheiden
// nur echte Werke. Der Grund ist eine Erfahrung vom 24. 12. 2026: Auf Formeln allein geübt, wurde die Suche dort um die
// Hälfte besser – und beim Schaffen wirklicher Pflanzen um ein Drittel schlechter (docs/evolution.md).

import { makeSig, canon, parse, Machine } from './lang.js';
import { spontaneous } from './vary.js';
import { Genesis, Population, MEDIUM } from './genesis.js';
import { WUCHS } from './domains/form.js';
import { KOERPER, KOERPER_GERM } from './domains/koerper.js';
import { WESEN, WESEN_GERM } from './domains/wesen.js';
import { LAND, LAND_GERM } from './domains/land.js';
import { FORM_GERM } from './world.js';
import { areas, School } from './studio.js';
import { Commons, Usual, grade, seedTastes } from './judge.js';
import { BEISPIELE } from './schoenheit_daten.js';
import { Schoenheit } from './schoenheit.js';
import { HIRNE } from './gehirn.js';
import { Library } from './library.js';
import { rng } from '../core/math.js';

/** Eine Geburt samt Ahnung kostet so viel wie ein Zehntel einer Messung (gemessen bei Pflanzen: rund 0,15 zu 1,3 ms) */
export const BIRTH = 0.1;
const TASK = makeSig({ name: 'aufgabe', in: [{ n: 'x', lo: -1, hi: 1 }, { n: 'y', lo: -1, hi: 1 }], out: [{ n: 'z', lo: -50, hi: 50 }] });
const GERMS = ['z = 0.5 * x', 'z = 0.3', 'z = x * y', 'z = sin(x) + 0.2 * y'];
const P = 36, GRID = 9, vm = new Machine(), I = new Float64Array(2), O = new Float64Array(1), Z = new Float64Array(P);

// Eigenschaften einer Fläche z(x, y) an 36 Stellen – je Aufgabe spannen zwei davon die Karte auf
const TRAIT = [
  (z, q) => { let s = 0; for (let i = 0; i < P; i++) s += z[i]; return s / P; },
  (z, q) => { let s = 0, m = 0; for (let i = 0; i < P; i++) m += z[i]; m /= P; for (let i = 0; i < P; i++) s += Math.abs(z[i] - m); return Math.log(0.01 + s / P); },
  (z, q) => { let a = 0, b = 0; for (let i = 0; i < P; i++) { a += z[i] * q[i * 2]; b += Math.abs(z[i]); } return a / (b + 0.05); },
  (z, q) => { let a = 0, b = 0; for (let i = 0; i < P; i++) { a += z[i] * q[i * 2 + 1]; b += Math.abs(z[i]); } return a / (b + 0.05); },
  (z, q) => { let a = 0, b = 0; for (let i = 0; i < P; i++) { a += z[i] * q[i * 2] * q[i * 2 + 1]; b += Math.abs(z[i]); } return a / (b + 0.05); },
  (z, q) => { let a = 0, b = 0; for (let i = 1; i < P; i++) { const d = Math.hypot(q[i * 2] - q[i * 2 - 2], q[i * 2 + 1] - q[i * 2 - 1]) + 0.1; a += Math.abs(z[i] - z[i - 1]) / d; b += Math.abs(z[i]); } return Math.log(0.05 + a / (b + 0.05)); },
  (z, q) => { let a = 0, b = 0; for (let i = 0; i < P; i++) { const r = q[i * 2] ** 2 + q[i * 2 + 1] ** 2; a += z[i] * (r - 0.66); b += Math.abs(z[i]); } return a / (b + 0.05); },
];

/**
 * Eine Aufgabe: eine Karte füllen. Zwei zufällige Eigenschaften spannen sie auf, eine verborgene Formel gibt den Wert.
 * Gesucht sind also viele verschiedene Lösungen, jede so gut wie möglich – dasselbe, was die Werkstatt beim Schaffen tut.
 */
function formula(seed) {
  const rnd = rng(seed), pts = Float64Array.from({ length: P * 4 }, () => rnd() * 2 - 1), a = Math.floor(rnd() * TRAIT.length), b = (a + 1 + Math.floor(rnd() * (TRAIT.length - 1))) % TRAIT.length;
  const T = { seed, pts, a, b, germ: GERMS[Math.floor(rnd() * GERMS.length)] }, va = [], vb = [];
  let t = null;
  for (let k = 0; k < 3000 && (va.length < 40 || !t); k++) {
    const p = canon(spontaneous(rnd, TASK, 9 + Math.floor(rnd() * 18)));
    if (!p || p.nodes.length < 5) continue;
    vm.load(p); let m = 0, s = 0, big = false; const z = new Float64Array(P * 2);
    for (let i = 0; i < P * 2; i++) { I[0] = pts[i * 2]; I[1] = pts[i * 2 + 1]; vm.run(I, null, O); z[i] = O[0]; m += z[i]; if (Math.abs(z[i]) > 20) big = true; }
    m /= P * 2; for (const v of z) s += (v - m) ** 2; s = Math.sqrt(s / (P * 2));
    if (big || s < 0.1) continue;
    va.push(TRAIT[a](z, pts)); vb.push(TRAIT[b](z, pts)); if (!t && va.length > 8) { t = z; T.sd = s; T.teacher = p; }
  }
  if (!t) return formula(seed + 7919);
  // Rand der Karte: was zufällige Programme von selbst erreichen, etwas geweitet
  const edge = (v) => { v.sort((x, y) => x - y); const l = v[Math.floor(v.length * 0.08)], h = v[Math.floor(v.length * 0.92)], d = Math.max(0.05, h - l) * 0.25; return [l - d, h + d]; };
  T.t = t; T.ra = edge(va); T.rb = edge(vb);
  return T;
}

/** Wie viel der Streuung der verborgenen Formel erklärt das Programm? half 0: Übungsstellen, 1: Prüfstellen. −0,5 … 1 */
function score(p, T, half) {
  vm.load(p); let e = 0;
  for (let k = 0; k < P; k++) { const i = half * P + k; I[0] = T.pts[i * 2]; I[1] = T.pts[i * 2 + 1]; vm.run(I, null, O); Z[k] = O[0]; const d = O[0] - T.t[i]; e += d * d; }
  return Math.max(-0.5, 1 - e / P / (T.sd * T.sd));
}
const cell = (v, r) => Math.max(0, Math.min(GRID - 1, Math.floor(((v - r[0]) / (r[1] - r[0])) * GRID)));


// ── Werke ──
const WORKS = [[WUCHS, FORM_GERM, 120, 3], [WESEN, WESEN_GERM, 90, 2], [KOERPER, KOERPER_GERM, 90, 1], [LAND, LAND_GERM, 50, 1]], M = 9, SIDE = 9, NF = 5;
const wide = (s) => s.reduce((a, x) => a + (x.t ? 3 : 1), 0);
let R2 = new Float64Array(64), M2 = new Float64Array(8);

/** Eine Werkaufgabe: Aus den Antworten auf neun Lagen werden fünf zufällig gemischte Messwerte – wie Umriss, Dichte oder Farbe von vielen Ausgängen zugleich abhängen. */
function work(seed) {
  const r = rng(seed ^ 0x3c3c), all = WORKS.reduce((s, w) => s + w[3], 0); let x = r() * all, D = WORKS[0]; for (const w of WORKS) { if (x < w[3]) { D = w; break; } x -= w[3]; }
  const sig = D[0], w = wide(sig.out), T = { seed, werk: true, sig, germ: D[1], max: D[2], w, lo: [], sp: [], X: [], W: [] };
  for (const o of sig.out) for (let k = o.t ? 3 : 1; k > 0; k--) { T.lo.push(o.lo); T.sp.push(o.hi - o.lo); }
  // Neun Lagen: laufend von einem Ende zum anderen (wie Knoten an einem Trieb), dazu Streuung
  for (let i = 0; i < M; i++) { const v = new Float64Array(wide(sig.in)); let j = 0; for (const o of sig.in) for (let k = o.t ? 3 : 1; k > 0; k--) { const a = Math.max(-30, o.lo), b = Math.min(30, o.hi); v[j] = a + (b - a) * (j < 2 ? (i * (j ? 4 : 1) % M) / (M - 1) : r()); j++; } T.X.push(v); }
  const few = 4 / w; for (let f = 0; f < NF; f++) { const q = { m: [], s: [], c: [] }; for (let j = 0; j < w; j++) { q.m.push(r() < few ? r() * 2 - 1 : 0); q.s.push(r() < few ? r() * 3 - 1 : 0); q.c.push(r() < few * 0.6 ? [Math.floor(r() * w), r() * 3 - 1.5] : null); } q.m[Math.floor(r() * w)] += 0.8; T.W.push(q); }
  // Maßstab: was zufällige Programme erreichen
  const F = new Float64Array(NF), S = Array.from({ length: NF }, () => []);
  for (let k = 0; k < 90 && S[0].length < 36; k++) { const p = canon(spontaneous(r, sig, 20 + Math.floor(r() * 50))); if (!p) continue; shadow(p, T, F); for (let f = 0; f < NF; f++) S[f].push(F[f]); }
  T.edge = S.map((v) => { v.sort((a, b) => a - b); const l = v[Math.floor(v.length * 0.06)], h = v[Math.floor(v.length * 0.94)], d = Math.max(0.03, h - l) * 0.3; return [l - d, h + d]; });
  T.u = Array.from({ length: NF }, (_, f) => (f < 2 ? 0 : r() * 2 - 1)); T.bad = T.edge[4][0] + (T.edge[4][1] - T.edge[4][0]) * (0.18 + 0.14 * r());
  shadow(canon(parse(T.germ, sig)), T, F); T.flip = F[4] < T.bad;                       // unbrauchbare Werke gibt es auch hier; der Keim ist brauchbar
  return T;
}
/** Das Schattenmaß: Mittel, Streuung und Zusammenspiel der Ausgänge */
function shadow(p, T, F) {
  const w = T.w; if (R2.length < M * w) R2 = new Float64Array(M * w); vm.load(p); M2.fill(0); for (let k = 0; k < T.sig.mem; k++) M2[k] = T.sig.init[k];
  const O2 = OUT[w] ||= new Float64Array(w), a = MEAN[w] ||= new Float64Array(w), d = SPREAD[w] ||= new Float64Array(w); a.fill(0); d.fill(0);
  for (let i = 0; i < M; i++) { vm.run(T.X[i], M2, O2); for (let j = 0; j < w; j++) { const y = (O2[j] - T.lo[j]) / T.sp[j]; R2[i * w + j] = y; a[j] += y / M; } }
  for (let i = 0; i < M; i++) for (let j = 0; j < w; j++) d[j] += Math.abs(R2[i * w + j] - a[j]) / M;
  for (let f = 0; f < NF; f++) { const q = T.W[f]; let s = 0; for (let j = 0; j < w; j++) { if (q.m[j]) s += q.m[j] * a[j]; if (q.s[j]) s += q.s[j] * d[j]; if (q.c[j]) s += q.c[j][1] * a[j] * a[q.c[j][0]]; } F[f] = s; }
}
const OUT = {}, MEAN = {}, SPREAD = {};

// ── Echte Werke ──
let REAL = null, SINN = null;
// Bereich, Häufigkeit, Aufwand (Klänge sind teuer zu messen), Kosten einer Geburt samt Vorausdenken in Messungen dieses Bereichs
const MIX = [['form', 3, 1, 0.15], ['wesen', 2, 1.4, 0.3], ['koerper', 1, 1, 0.13], ['klang', 1, 0.4, 0.03], ['bauwerk', 1, 1, 0.17], ['mensch', 1, 1.2, 0.25]];
/** Eine Schule beginnt mit leerer Sammlung und einem Keim: Was kommt bei festem Aufwand zusammen? Land und Boden fehlen, sie hängen am jeweiligen Gelände. */
export function realTask(seed) {
  REAL ||= areas({ amp: 620 }); SINN ||= new Schoenheit(); const r = rng(seed ^ 0x7171), all = MIX.reduce((s, m) => s + m[1], 0); let x = r() * all, m = MIX[0]; for (const q of MIX) { if (x < q[1]) { m = q; break; } x -= q[1]; }
  const area = REAL[m[0]], S = area.seeds ||= seedTastes(area.sight, area.tastes), taste = S[Math.floor(r() * S.length)].taste, z = r(); return { seed, echt: m[0], area, germ: area.germ, taste, art: z < 0.6 ? 0 : z < 0.8 ? 1 : 2, much: m[2], birth: m[3] };
}
/**
 * Fester Maßstab für echte Werke, für jede Suche derselbe: Der Raum der Messwerte ist in feste kleine Felder geteilt, jedes
 * zählt sein bestes Werk. Mittelmäßiges zählt wenig, wirklich Gutes viel – so wird belohnt, wer viel Verschiedenes und Gutes findet.
 */
function ernte(T, list) {
  const { area, taste, art } = T, D = area.fest ||= (() => { const B = BEISPIELE[area.id], n = B.m.length, u = new Usual(n), rows = Array.from({ length: B.x.length / n }, (_, i) => Float64Array.from({ length: n }, (_, j) => B.m[j] + (B.s[j] * B.x[i * n + j]) / 100)); u.fit(rows); return { u, rows, w: new Map(), mid: FEIN.map((k) => { const v = rows.map((r) => r[k]).sort((a, b) => a - b); return v[v.length >> 1]; }) }; })();
  let w = D.w.get(taste.hash); if (!w) { const v = D.rows.map((r) => grade(taste, D.u, r, 1)), m = v.reduce((a, x) => a + x, 0) / v.length; D.w.set(taste.hash, w = Math.max(0.03, Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / v.length))); }
  const best = new Map(); for (const { f } of list) { let c = area.cellOf(f); FEIN.forEach((k, i) => { c = c * 2 + (f[k] > D.mid[i] ? 1 : 0); }); const n = 0.3 * (grade(taste, D.u, f, 1) / w) + 0.16 * (SINN.note(area.id, f, art) - 5), q = 0.15 + 1.35 / (1 + Math.exp(-(n - 0.35) / 0.14)); if (!(best.get(c) >= q)) best.set(c, q); }
  let s = 0; for (const q of best.values()) s += q; return s;
}
const FEIN = [0, 2, 6, 8, 9];

/** Vorauswahl-Aufgabe zu einer Startzahl: jede dritte ist eine Formel, die anderen sind Schatten. */
export const makeTask = (seed) => (seed % 3 === 0 ? formula(seed) : work(seed));

/**
 * Eine frische Suche auf einer Aufgabe, mit festem Aufwand (Messungen und Geburten).
 * @returns {number} Lernertrag: gefüllte Karte mal Güte (bei Formeln an Prüfstellen, die beim Üben nicht vorkamen, bei echten Werken nach dem Urteil der Schule),
 * gemittelt nach einem Viertel, der Hälfte und dem ganzen Aufwand – belohnt also, wer schnell und weit kommt.
 */
export function probe(v, T, evals = 400, lib = null) {
  const rnd = rng(T.seed ^ 0x5a5a), core = T.echt ? v.core : { ...v.core, erbmut: 0 }, g = new Genesis({ rnd, lib: T.echt ? new Library() : lib, mut: v.mut, ahnung: v.ahnung || null, strategie: v.strategie || null, core, medium: MEDIUM }); let area, cells;
  if (T.echt) return echt(v, T, Math.round(evals * 0.75 * T.much), g);
  if (T.werk) {
    const F = new Float64Array(NF + 1), bin = (f, k) => { const [a, b] = T.edge[k]; return Math.max(0, Math.min(SIDE - 1, Math.floor(((f[k] - a) / (b - a)) * SIDE))); }; cells = SIDE * SIDE;
    area = { id: 'werk', sig: T.sig, max: T.max, measure(p) { shadow(p, T, F); if ((F[4] < T.bad) !== T.flip) return null; let s = 0; for (let k = 2; k < NF; k++) { const [a, b] = T.edge[k]; s += T.u[k] * Math.max(-0.2, Math.min(1.2, (F[k] - a) / (b - a))); } F[NF] = 1 / (1 + Math.exp(-3 * s)); return F; }, cellOf: (f) => bin(f, 0) * SIDE + bin(f, 1) };
  } else { const F = new Float64Array(4); cells = GRID * GRID; area = { id: 'aufgabe', sig: TASK, max: 48, measure(p) { F[0] = score(p, T, 0); F[1] = TRAIT[T.a](Z, T.pts); F[2] = TRAIT[T.b](Z, T.pts); F[3] = p.nodes.length; return F; }, cellOf: (f) => cell(f[1], T.ra) * GRID + cell(f[2], T.rb) }; }
  const pop = new Population(area, T.werk ? (f) => f[NF] : (f) => f[0] - 0.001 * f[3]); g.plant(pop, parse(T.germ, area.sig));
  let k = 0, sum = 0;
  for (const stop of [evals >> 2, evals >> 1, evals]) { while (g.evals + g.births * BIRTH < stop && k < evals * 6) { g.step(pop); k++; } let q = 0; for (const e of pop.list) q += T.werk ? 0.5 + e.note : 0.5 + Math.max(-0.5, score(canon(e.p, lib), T, 1)); sum += q / (cells * 1.5); }
  return sum / 3;
}
/** Dasselbe an echten Werken: eine Schule mit Geschmack und Stimmung, wie in der Werkstatt, samt dem Gehirn des Bereichs (es sieht zu, lernt hier aber nicht) */
function echt(v, T, evals, g) {
  const { area } = T, com = new Commons(area.sight.length), S = new School(area, com, 'Probe', T.taste, 0, T.art, SINN, HIRNE.get(area.id) || null), pop = S.pop; pop.lernt = false; g.plant(pop, parse(T.germ, area.sig)); let k = 0, sum = 0, last = 0;
  for (const stop of [evals >> 2, evals >> 1, evals]) { while (g.evals + g.births * T.birth < stop && k < evals * 6) { g.step(pop); k++; if (pop.evals - last >= 60) { last = pop.evals; S.regrade(); if (pop.eng) pop.refine(com.usual.s); } } sum += ernte(T, pop.list) / 60; }
  return sum / 3;
}
