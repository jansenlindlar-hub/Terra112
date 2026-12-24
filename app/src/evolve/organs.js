// Organe: Stellen in TERRA, deren Algorithmus GENESIS neu schreiben darf.
//
// Ein Organ ist eine Signatur mit Vertrag, dazu die Saat (der von Hand geschriebene Algorithmus, in unsere Sprache
// übersetzt) und eine messbare Leistung. Alles Weitere – Übernahme, Rücknahme, Stammbaum – steht in adopt.js.
// Neue Organe kommen mit registerOrgan() dazu; der Zuchtmeister (Breeder) unten braucht dafür nichts Neues zu lernen.

import { makeSig, parse, canon, check, cost, instructions, ranges, Machine, GUARD, compile } from './lang.js';
import { Genesis, Population, defaultCore } from './genesis.js';
import { MUTATOR, MUTATOR_SEED, breed } from './vary.js';
import { reform, strip } from './umform.js';
import { REGLER, REGLER_SEED, LERNER, LERNER_SEED, session, run, stat, learnLife } from './arena.js';
import { Duel, POOL, probe, makeTask } from './self.js';
import { rng } from '../core/math.js';

export const ORGANS = new Map();

/**
 * Meldet ein Organ an.
 * @param {object} o { name, sig, seed: Text, art: 'js'|'glsl', fn?: Name der GLSL-Funktion, max: höchste Schrittzahl,
 *   score(p, seed) → Zahl (mehr ist besser, gleiche seed = gleiche Aufgabe), traits?(p) → [a, b] in 0…1 (Verhalten für die Karte), extra?(p) → Grund|null }
 */
export function registerOrgan(o) {
  if (!/^[a-z]{3,20}$/.test(o.name) || !o.sig || typeof o.score !== 'function') throw new Error('Organ unvollständig');
  const seed = canon(parse(o.seed, o.sig)), organ = { art: 'js', max: 60, ...o, seedText: o.seed, seed };
  const bad = contract(organ, seed); if (bad) throw new Error(`Saat von ${o.name} verletzt den eigenen Vertrag: ${bad}`);
  ORGANS.set(o.name, organ);
  return organ;
}

const vm = new Machine();
/**
 * Der Vertrag, ohne das Programm laufen zu lassen: wohlgeformt, kurz genug, bei Shadern ohne Notbremsen. Endlichkeit und
 * Wertebereich folgen aus der Sprache selbst (lang.js) – hier wird es trotzdem nachgeprüft.
 * @returns {string|null} Grund der Ablehnung
 */
export function contract(o, p) {
  const c = check(p, null, o.max * 2); if (c) return c;
  if (!p.canon) return 'nicht in Normalform';
  if (instructions(p) > o.max) return 'zu viele Befehle';
  if (o.art === 'glsl') for (const g of ranges(p).g) if (g & (GUARD.limit | GUARD.wide)) return 'Zwischenwert ohne beweisbare Grenze';
  return o.extra ? o.extra(p) : null;
}

/** Zufallsprüfung: tausend Eingaben, auch Ränder und Unsinn. Ausgaben endlich, im Bereich, zweimal gleich; beide Übersetzer einig. */
export function fuzz(o, p, n = 1000, seed = 1) {
  const r = rng(seed), k = o.sig.in.reduce((s, x) => s + (x.t ? 3 : 1), 0), w = o.sig.out.reduce((s, x) => s + (x.t ? 3 : 1), 0), I = new Float64Array(k), A = new Float64Array(w), B = new Float64Array(w), M = Float64Array.from(o.sig.init), Q = M.slice(), f = compile(p), lim = [], out = [];
  for (const x of o.sig.in) for (let j = 0; j < (x.t ? 3 : 1); j++) lim.push([x.lo, x.hi]); for (const x of o.sig.out) for (let j = 0; j < (x.t ? 3 : 1); j++) out.push([x.lo, x.hi]);
  vm.load(p);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < k; j++) { const [a, b] = lim[j], u = r(); I[j] = u < 0.08 ? a : u < 0.16 ? b : u < 0.2 ? 0 : a + (b - a) * r() ** (b - a > 100 ? 6 : 1); if (I[j] < a) I[j] = a; if (I[j] > b) I[j] = b; }
    f(I, M, A); vm.run(I, Q, B);
    for (let j = 0; j < w; j++) { if (!(A[j] >= out[j][0] && A[j] <= out[j][1])) return 'Ausgang außerhalb des Bereichs'; if (Math.abs(A[j] - B[j]) > 1e-6 * Math.max(1, Math.abs(A[j]))) return 'Übersetzer uneins'; }
    for (let j = 0; j < M.length; j++) if (!(Math.abs(M[j]) <= 1000)) return 'Speicher außerhalb des Bereichs';
  }
  I.fill(NaN); f(I, M, A); for (let j = 0; j < w; j++) if (!Number.isFinite(A[j])) return 'NaN am Eingang schlägt durch';
  return null;
}

// ───────────────────────────────────────────────────────────────────────── Die Organe ──

const cache = new Map();
const sess = (seed, twin) => { const k = twin ? `${seed}:${twin.n}` : seed; let s = cache.get(k); if (!s) { cache.set(k, s = session(seed, twin)); if (cache.size > 160) cache.delete(cache.keys().next().value); } return s; };
let twin = null;
/** Der Zwilling: gemessene Eigenschaften des echten Geräts; Übungssitzungen ähneln ihm dann in sieben von zehn Fällen. */
export const setTwin = (t) => { twin = t; cache.clear(); };

registerOrgan({ name: 'regler', sig: REGLER, seed: REGLER_SEED, max: 48, score: (p, seed) => run(p, sess(seed, twin)), traits: () => [Math.min(1, Math.sqrt(stat.late * 8)), Math.min(1, stat.moves / 8)] });
registerOrgan({ name: 'lerner', sig: LERNER, seed: LERNER_SEED, max: 40, score: (p, seed) => learnLife(p, seed) });
registerOrgan({ name: 'mutator', sig: MUTATOR, seed: MUTATOR_SEED, max: 60, score: (p, seed) => probe({ mut: p, core: defaultCore() }, makeTask(seed), 400) * 100 });

/** GLSL-Kern: Dichte einer Wolke. Vorlage: GENE_CLOUD_SEED in render/clouds/shaders.js. Sie reicht bis 1,47; die Grenze liegt höher, damit umgeformte Fassungen keine Klammer brauchen. */
export const WOLKE = makeSig({ name: 'wolkenform', in: [{ n: 'body', lo: 0, hi: 1 }, { n: 'form', lo: 0, hi: 1 }, { n: 'fein', lo: 0, hi: 1 }, { n: 'h', lo: 0, hi: 1 }, { n: 'deck', lo: 0, hi: 1, u: true }], out: [{ n: 'dichte', lo: 0, hi: 3 }] });
export const WOLKE_SEED = `d = sat((form - (1 - body)) / mix(0.30, 0.62, deck))
e = sat((d - fein * 0.52 * (1 - d * 0.55)) * (1 + 0.40 * fein))
dichte = e * mix(0.42 + 1.05 * h, 1, deck)`;
/** GLSL-Kern: Filmkurve. Vorlage: aces() in render/post.js (Näherung nach Stephen Hill). */
export const TON = makeSig({ name: 'filmkurve', in: [{ n: 'hdr', t: 'v', lo: 0, hi: 2e5 }], out: [{ n: 'rgb', t: 'v', lo: 0, hi: 1 }] });
export const TON_SEED = `c = vec3(dot(hdr, vec3(0.59719, 0.35458, 0.04823)), dot(hdr, vec3(0.07600, 0.90834, 0.01566)), dot(hdr, vec3(0.02840, 0.13383, 0.83777)))
v = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081)
rgb = sat(vec3(dot(v, vec3(1.60475, -0.53108, -0.07367)), dot(v, vec3(-0.10208, 1.10813, -0.00605)), dot(v, vec3(-0.00327, -0.07276, 1.07602))))`;

const srgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055), g1 = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r());
/** Stichproben, wie sie im Bild vorkommen; Vergleichswert ist die Saat. Filmkurve: Fehler wird in Anzeigewerten (sRGB) gezählt, so wie das Auge ihn sieht. */
const SAMPLE = {
  wolkenform: (r) => [0.03 + 0.97 * r(), Math.min(1, Math.max(0, 0.5 + 0.17 * g1(r))), r() < 0.35 ? 0 : r(), r(), ((u) => (u < 0.5 ? 0 : u < 0.75 ? 1 : r()))(r())],
  filmkurve: (r) => { const L = 2 ** (-9 + 13.5 * r()), s = r() * r() * 1.0; return [0, 1, 2].map(() => Math.max(0, L * (1 + s * g1(r)))); },
};
const seen = { wolkenform: (x) => x, filmkurve: srgb };
const O3 = new Float64Array(3);
function points(name, sig, ref, seed, n) { const r = rng(seed), k = name === 'filmkurve' ? 3 : 5, w = name === 'filmkurve' ? 3 : 1, X = new Float64Array(n * k), Y = new Float64Array(n * w); vm.load(ref); const I = new Float64Array(k); for (let i = 0; i < n; i++) { const p = SAMPLE[name](r); for (let j = 0; j < k; j++) X[i * k + j] = I[j] = p[j]; vm.run(I, null, O3); for (let j = 0; j < w; j++) Y[i * w + j] = seen[name](O3[j]); } return { X, Y, n, k, w }; }
const pset = new Map();
/** Abweichung eines Kerns von seiner Vorlage. @returns {{ rms:number, max:number, bias:number }} max: 99,9-%-Wert */
export function kernelError(name, p, seed, n = 160) {
  const o = ORGANS.get(name), key = `${name}:${seed}:${n}`; let S = pset.get(key); if (!S) { pset.set(key, S = points(name, o.sig, o.seed, seed, n)); if (pset.size > 24) pset.delete(pset.keys().next().value); }
  vm.load(p); const I = new Float64Array(S.k), f = seen[name], E = n > 1000 ? new Float64Array(n * S.w) : null; let e = 0, b = 0, m = 0;
  for (let i = 0; i < n; i++) { for (let j = 0; j < S.k; j++) I[j] = S.X[i * S.k + j]; vm.run(I, null, O3); for (let j = 0; j < S.w; j++) { const d = f(O3[j]) - S.Y[i * S.w + j]; e += d * d; b += d; const a = Math.abs(d); if (a > m) m = a; if (E) E[i * S.w + j] = a; } }
  if (E) { E.sort(); m = E[Math.floor(E.length * 0.999)]; }
  return { rms: Math.sqrt(e / (n * S.w)), max: m, bias: b / (n * S.w) };
}
/** Erlaubte Abweichung (mittel, 99,9 %): unter der Sehschwelle. Filmkurve in sRGB-Stufen: 1/255 = 0,0039. */
export const KERNEL_TOL = { wolkenform: [0.006, 0.03], filmkurve: [0.0039, 0.0118] };
for (const [name, sig, seed, fn] of [['wolkenform', WOLKE, WOLKE_SEED, 'gWolkeForm'], ['filmkurve', TON, TON_SEED, 'gTon']]) {
  registerOrgan({ name, sig, seed, art: 'glsl', fn, max: 64,
    score(p, s) { const e = kernelError(name, p, s % 64, 160), [a, b] = KERNEL_TOL[name]; return -cost(p) - 25 * Math.max(0, Math.log2(Math.max(e.rms / a, (e.max / b) * 0.8))); } });
}

// ─────────────────────────────────────────────────────────────────────── Zuchtmeister ──

/** Entwickelt ein Organ: Sammlung nach Länge × Verhalten, Übungsaufgaben im Wechsel, Übernahme nur nach Zweikampf auf fremden Aufgaben. */
export class Breeder {
  constructor({ rnd, organ, mut, core = defaultCore(), ahnung = null, strategie = null, lib = null, batch = 16, champion = null }) {
    const kern = organ.art === 'glsl'; this.o = organ; this.rnd = rnd; this.kern = kern; this.g = new Genesis({ rnd, lib, mut, core }); this.follow({ mut, core, ahnung, strategie });
    this.n = batch; this.F = new Float64Array(5); this.exam = 0; this.champ = champion || organ.seed; this.rounds = 0; this.won = 0;
    this.kern = organ.art === 'glsl';
    this.area = { id: organ.name, sig: organ.sig, max: Math.min(150, organ.max * 2 + 20), measure: (p) => this.measure(p), cellOf: (f) => Math.min(9, Math.floor((f[1] / organ.max) * 10)) * 16 + Math.min(3, Math.floor(f[2] * 4)) * 4 + Math.min(3, Math.floor(f[3] * 4)) };
    this.pop = new Population(this.area, (f) => f[0]);
    this.seeds = this.draw(); this.start();
  }
  /** Sucht ab jetzt so, wie das Selbst sucht. Kerne sind so schnell gemessen, dass eine Ahnung mehr kostet als sie spart, und haben nur eine Eigenschaft – nichts zu paaren. */
  follow(S) { const k = this.kern; this.g.mut = S.mut; this.g.core = k ? { ...S.core, paar: 0, zug: 0, wahl: 1 } : S.core; this.g.setHunch(k ? null : S.ahnung); this.g.setPlan(k ? null : S.strategie); }
  draw() { return Array.from({ length: this.n }, () => (this.kern ? Math.floor(this.rnd() * 64) : POOL.ueben + Math.floor(this.rnd() * 9e6))); }
  start() { this.g.plant(this.pop, this.o.seed); if (this.champ.hash !== this.o.seed.hash) this.g.plant(this.pop, this.champ); }

  measure(p) {
    if (contract(this.o, p)) return null;
    if (this.kern) { const e = kernelError(this.o.name, p, 7, 260), [a, b] = KERNEL_TOL[this.o.name], c = cost(p); this.F[0] = -Math.log2(Math.max(e.rms / a / 0.95, (e.max / b) * 0.86, 1)) * 25 - c - 0.2 * Math.min(1, e.rms / a); this.F[1] = Math.min(this.o.max - 1, c); this.F[2] = Math.min(1, e.rms / a / 4); this.F[3] = Math.min(1, Math.max(0, 0.5 + (e.bias / a) * 0.5)); return this.F; }
    const ref = this.pop.best?.f[0] ?? -1e9; let s = 0, n = 0, a = 0, b = 0;
    for (const q of this.seeds) { s += this.o.score(p, q); const t = this.o.traits?.() || [0, 0]; a += t[0]; b += t[1]; n++; if ((n === 4 || n === 8) && s / n < ref - (n === 4 ? 14 : 7)) break; }
    this.F[0] = s / n - (n < this.seeds.length ? 6 : 0) - 0.03 * p.nodes.length; this.F[1] = instructions(p); this.F[2] = a / n; this.F[3] = b / n;
    return this.F;
  }

  /** Feinschliff der Zahlen eines guten Werks: kleine Schritte, die bleiben, wenn sie helfen (Schrittweite passt sich an). */
  polish(e, tries = 40) {
    let p = { sig: e.p.sig, nodes: e.p.nodes.map((q) => q.slice()), outs: e.p.outs.slice() }, best = e.note, s = 0.12, win = null; const ks = p.nodes.filter((q) => q[0] <= 1);
    if (!ks.length) return null;
    for (let k = 0; k < tries; k++) {
      const q = ks[Math.floor(this.rnd() * ks.length)], j = 1 + Math.floor(this.rnd() * (q.length - 1)), old = q[j]; q[j] = Number((old * (1 + g1(this.rnd) * s) + g1(this.rnd) * s * 0.02).toPrecision(5));
      const c = canon({ sig: p.sig, nodes: p.nodes, outs: p.outs }, this.g.lib), f = c && this.measure(c); this.g.evals++; this.pop.evals++;
      const v = f ? this.pop.note(f, 0) : -1e9;
      if (v > best + 1e-9) { best = v; s *= 1.5; win = { ...e, p: { sig: p.sig, nodes: p.nodes.map((x) => x.slice()), outs: p.outs.slice() }, h: c.hash, f: Float64Array.from(f), note: v, cell: this.pop.place(f), from: 'schliff' }; } else { q[j] = old; s *= 0.92; if (s < 0.002) s = 0.05; }
    }
    if (win) this.pop.offer(win);
    return win;
  }

  /**
   * Kürzen (nur Shader-Kerne): ein Werk einige Male umformen, ein Stück weglassen, die Zahlen nachstellen. Aussichtsreiches
   * bekommt mehr Feinschliff. Bezahlt wird nur, was bei erlaubter Abweichung wirklich weniger Befehle braucht.
   */
  shorten() {
    const { rnd, pop } = this, L = pop.list, e = rnd() < 0.6 ? pop.best : L[Math.floor(rnd() * L.length)]; if (!e) return;
    let p = canon(e.p, this.g.lib); const walk = rnd() < 0.3; if (walk) p = this.tighten(p); else for (let k = Math.floor(rnd() * 5); k > 0; k--) p = reform(rnd, p);
    if (rnd() < (walk ? 0.4 : 0.85)) p = strip(rnd, p); if (rnd() < 0.2) p = strip(rnd, p);
    if (p.hash === e.h) return;
    const f = this.measure(p); this.g.evals++; pop.evals++; if (!f) return;
    let kid = { ...e, p, h: p.hash, f: Float64Array.from(f), note: pop.note(f, 0), cell: this.pop.place(f), size: p.nodes.length, from: 'kuerzung', ma: e.id, gen: e.gen + 1 }; pop.offer(kid);
    for (const [tries, gap] of [[40, 45], [120, 14], [300, 4]]) { if (kid.note < pop.best.note - gap) return; kid = this.polish(kid, tries) || kid; }
  }

  /** Wechselt die Übungsaufgaben; nur die besten kommen mit und müssen sich neu bewähren. */
  refresh() { this.rounds++; if (this.kern) return; this.seeds = this.draw(); const L = this.pop.list.slice().sort((a, b) => b.note - a.note).slice(0, 14); this.pop.cells.clear(); this.pop.list = []; this.pop.best = null; this.pop.seen.clear(); this.start(); for (const e of L) this.g.plant(this.pop, e.p, { mut: e.mut, from: e.from }); }

  /** Irrweg mit Ziel: viele Umformungen hintereinander, ab und zu auch eine teurere (sonst kommt man nicht über den Berg). Am Ende gilt die billigste. */
  tighten(p, steps = 90) {
    let cur = p, best = p;
    for (let k = 0; k < steps; k++) { const q = reform(this.rnd, cur), d = cost(q) - cost(cur); if (q.nodes.length > 130) { cur = best; continue; } if (d <= 0 || this.rnd() < Math.exp(-d / 0.7)) cur = q; if (cost(cur) < cost(best) - 1e-9) best = cur; }
    return best;
  }

  *train(units, clock = () => performance.now()) {
    const end = clock() + units; let k = 0;
    while (clock() < end) {
      if (this.kern && k % 12 === 0) this.shorten();
      this.g.step(this.pop); k++;
      if (k % (this.kern ? 60 : 250) === 0) { const L = this.pop.list; this.polish(L[Math.floor(this.rnd() * L.length)], this.kern ? 50 : 14); if (this.pop.best) this.polish(this.pop.best, this.kern ? 50 : 14); }
      if (k % 1500 === 0) this.refresh();
      yield k;
    }
  }

  /** Zweikampf auf frischen Auswahl-Aufgaben. @returns {Duel} */
  versus(p, q = this.champ, max = 96) { const D = new Duel(max); while (D.verdict() === null) { const s = POOL.auswahl + 1e6 + this.exam++; D.add(this.o.score(p, s) - this.o.score(q, s)); } return D; }

  /** Lässt die besten Kandidaten gegen den Amtsinhaber antreten. @returns {object|null} Beleg des Siegers */
  promote(k = 5) {
    let won = null;
    for (const e of this.pop.list.slice().sort((a, b) => b.note - a.note).slice(0, this.kern ? 24 : k)) {
      const p = canon(e.p, this.g.lib); if (p.hash === this.champ.hash || fuzz(this.o, p, 400)) continue;
      if (this.kern) {
        // Billiger bei erlaubter Abweichung – oder gleich teuer und deutlich genauer. Geprüft an Stellen, die beim Üben nicht vorkamen.
        const c = cost(p), was = cost(this.champ); if (c > was + 0.01) break; const S = 5000 + this.exam++, e1 = kernelError(this.o.name, p, S, 20000), [a, b] = KERNEL_TOL[this.o.name];
        if (e1.rms <= a && e1.max <= b && (c < was - 0.01 || e1.rms < kernelError(this.o.name, this.champ, S, 20000).rms * 0.75)) { won = { p, rms: e1.rms, max: e1.max, von: was, auf: c }; this.champ = p; }
        continue; }
      const D = this.versus(p); if (D.verdict()) { this.champ = p; this.won++; won = { p, plus: D.mean, t: D.t, n: D.d.length }; }
    }
    return won;
  }
}
export { breed };
