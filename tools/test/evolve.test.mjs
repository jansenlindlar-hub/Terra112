// Prüfungen für GENESIS (app/src/evolve). Jede Zahl in docs/evolution.md stammt von hier oder aus tools/evolve/bench.mjs.
//
//   node --test tools/test/evolve.test.mjs            schnell (unter einer Minute)
//   GRUENDLICH=1 node --test tools/test/evolve.test.mjs   mehr Sitzungen und Aufgaben (einige Minuten)
//
// Gerechnet wird im Simulator; an einem echten Telefon ist nichts davon geprüft. Die Startzahlen der Prüfaufgaben
// (POOL.pruefung, bench.mjs EXAM) kommen in keiner Übung und keiner Auswahl vor.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { rng } from '../../app/src/core/math.js';
import * as L from '../../app/src/evolve/lang.js';
import { breed, pair, pull, seedMutator, spontaneous, MUTATOR } from '../../app/src/evolve/vary.js';
import { Library } from '../../app/src/evolve/library.js';
import { ORGANS, contract, fuzz, kernelError, KERNEL_TOL } from '../../app/src/evolve/organs.js';
import { run, session, learnLife } from '../../app/src/evolve/arena.js';
import { POOL, probe, realTask, Duel, Self } from '../../app/src/evolve/self.js';
import { AHNUNG, print, differ } from '../../app/src/evolve/ahnung.js';
import { STRATEGIE, strategyOf } from '../../app/src/evolve/strategie.js';
import { defaultCore } from '../../app/src/evolve/genesis.js';
import { Adoption } from '../../app/src/evolve/adopt.js';
import { Immune } from '../../app/src/evolve/immune.js';
import { Slot, seal, unseal } from '../../app/src/evolve/memory.js';
import { TourTaste, GENES } from '../../app/src/evolve/taste.js';
import { OwnWorld } from '../../app/src/evolve/world.js';
import { Evolution as Base } from '../../app/src/evolve/index.js';
import { selftest } from '../../app/src/evolve/selftest.js';
import { discern, Commons, seedTastes, FORM_SIGHT, FORM_TASTES, tasteSig } from '../../app/src/evolve/judge.js';
import { fft } from '../../app/src/evolve/domains/klang.js';
import ANCESTORS from '../../app/src/evolve/ancestors.js';
import { DEVICES, makeKnobs, simulate, points } from '../evolve/sim.mjs';
import { many, mean, half, genesisCtl, programs, RIVALS, EXAM } from '../evolve/bench.mjs';

// Jede Instanz wird nach ihrer Prüfung beendet – sonst hielten ihre Zeitgeber den Prozess offen
const alive = new Set(); class Evolution extends Base { constructor(o) { super(o); alive.add(this); } } test.afterEach(() => { for (const e of alive) e.dreamer.stop(); alive.clear(); });
const BIG = !!process.env.GRUENDLICH, say = (t, m) => t.diagnostic(m);
class MemStore { constructor() { this.m = new Map(); } async get(k, d = null) { return this.m.has(k) ? structuredClone(this.m.get(k)) : d; } async set(k, v) { this.m.set(k, structuredClone(v)); } async del(k) { this.m.delete(k); } }
const make = (o = {}) => new Evolution({ knobs: makeKnobs(), store: new MemStore(), worker: false, random: rng(5), ...o });
const paired = (a, b) => { const d = a.map((x, i) => x - b[i]); return [mean(d), half(d)]; };

// ───────────────────────────────────────────────────────────────────────────── Sprache ──

test('Sprache: Deuter, JavaScript, Text und JSON sind sich über Zufallsprogramme einig; Ausgaben bleiben in bewiesenen Grenzen', (t) => {
  const r = rng(11), S = L.makeSig({ name: 'z', in: [{ n: 'a' }, { n: 'b', lo: -5, hi: 9 }, { n: 'p', t: 'v', lo: -3, hi: 3 }], out: [{ n: 'o', lo: -1e12, hi: 1e12 }, { n: 'w', t: 'v', lo: -1e12, hi: 1e12 }], mem: 2 }); let n = 0;
  for (let k = 0; k < 1500; k++) {
    const P = spontaneous(r, S, 8 + Math.floor(r() * 40)), C = L.canon(P); if (!C) continue; n++;
    assert.equal(L.check(P), null); assert.equal(L.canon(L.parse(L.toText(C), S)).hash, C.hash); assert.equal(L.canon(L.fromJSON(JSON.parse(JSON.stringify(L.toJSON(P))), S)).hash, C.hash);
    const f = L.compile(C), g = L.compile(C, { interpret: true }), A = [0, 0, 0, 0], B = [0, 0, 0, 0], M = [0, 0], Q = [0, 0], R = L.ranges(C);
    for (let i = 0; i < 12; i++) { const I = [r() * 2 - 1, r() * 14 - 5, r() * 6 - 3, r() * 6 - 3, r() * 6 - 3]; f(I, M, A); g(I, Q, B); for (let j = 0; j < 4; j++) { assert.ok(Number.isFinite(A[j]) && Math.abs(A[j] - B[j]) <= 1e-9 * Math.max(1, Math.abs(A[j])), L.toText(C)); const o = C.outs[j ? 1 : 0]; assert.ok(A[j] >= R.lo[o] - 1e-6 * Math.abs(R.lo[o]) - 1e-9 && A[j] <= R.hi[o] + 1e-6 * Math.abs(R.hi[o]) + 1e-9); } }
  }
  say(t, `${n} Programme verglichen`);
});

test('Sprache: bösartiger Text wird abgelehnt, nichts davon erreicht erzeugten Code', () => {
  const S = L.makeSig({ name: 'z', in: [{ n: 'a' }], out: [{ n: 'o' }] });
  for (const s of ['o = constructor(1)', 'o = a.constructor', 'o = __proto__', 'o = globalThis', 'o = eval(1)', 'o = a; while(1){}', 'o = "x"', 'o = `x`', 'o = 1e999', `o = ${'('.repeat(9000)}a`, `o = ${'-'.repeat(9000)}a`, 'o = toString(a)', 'a = 3', 'm0 = a\no = a', 'o = o', 'o = a[0]', 'o = a => a', 'o = fetch(1)', '', 'x'.repeat(30000)]) assert.throws(() => L.parse(s, S), undefined, s.slice(0, 30));
  for (const j of [{ n: [[11, 5, 6]], o: [1] }, { n: [[11, 1, 1]], o: [1] }, { n: [['add', 0, 0]], o: [1] }, { n: [[0, null]], o: [1] }, { n: [[0, 1]], o: [99] }, { n: [[999, 0]], o: [1] }, { n: 'x', o: [] }, null, 7, { n: Array(5000).fill([0, 1]), o: [1] }, { n: [[11, -1, 0]], o: [1] }, { n: [[11, 0.5, 0]], o: [1] }]) { const p = L.fromJSON(j, S); assert.ok(p === null || L.check(p) === null, 'abgelehnt oder wohlgeformt'); }
  const p = L.canon(L.parse('o = a / (a - a) + log(0 - 5) + exp(900) * exp(900)', S)), O = [0]; L.compile(p)([NaN], [], O); assert.ok(O[0] >= 0 && O[0] <= 1);
});

test('Vererbung: 20 000 Kinder in langer Ahnenreihe, jedes wohlgeformt', () => {
  const r = rng(5), S = L.makeSig({ name: 't', in: [{ n: 's' }, { n: 'p', t: 'v' }], out: [{ n: 'a', lo: -9, hi: 9 }, { n: 'c', t: 'v', lo: -9, hi: 9 }], mem: 1 }), mut = seedMutator(); let p = spontaneous(r, S);
  for (let i = 0; i < 20000; i++) { p = breed(r, p, mut, { mate: i % 5 ? p : spontaneous(r, S), max: 80 }); if (i % 7 === 0) assert.equal(L.check(p, null, 80), null); }
});

test('Paarung und Züge: immer wohlgeformt; ohne Anteil und ohne Mischung kommen alle Eigenschaften von genau einem Elternteil', () => {
  const r = rng(15), S = L.makeSig({ name: 't', in: [{ n: 's', lo: 0, hi: 1 }, { n: 'p', t: 'v' }], out: [{ n: 'a' }, { n: 'b', lo: -1, hi: 1 }, { n: 'c', t: 'v' }], mem: 1 });
  for (let i = 0; i < 3000; i++) { const a = spontaneous(r, S, 24), b = spontaneous(r, S, 24), k = pair(r, a, b, { anteil: r(), misch: r(), max: 90 }), z = pull(r, k, { weit: 2 * r(), max: 90 }); assert.equal(L.check(k, null, 90), null); assert.equal(L.check(z, null, 90), null); }
  const a = L.canon(L.parse('a = 0.1\nb = 0.2\nc = p\nm0 = s', S)), b = L.canon(L.parse('a = 0.9\nb = -0.7\nc = p * 2\nm0 = 0.5', S)); for (let i = 0; i < 200; i++) { const t = L.toText(L.canon(pair(r, a, b, { anteil: 0.5, misch: 0 }))); for (const line of t.split('\n')) assert.ok(`${L.toText(a)}\n${L.toText(b)}`.includes(line), line); }
  assert.ok(differ(print(a), print(b)) > 0.1 && differ(print(a), print(a)) === 0); assert.equal(strategyOf(defaultCore()).sig, STRATEGIE); assert.ok(AHNUNG.in.length >= 7);
});

test('Bibliothek: findet versteckte Bausteine wieder, verkürzt die Beschreibung, bewahrt die Bedeutung', (t) => {
  const r = rng(5), S = L.makeSig({ name: 't', in: [{ n: 's' }, { n: 'g' }, { n: 'u' }], out: [{ n: 'a', lo: -9, hi: 9 }, { n: 'b', lo: -9, hi: 9 }] }), q = () => Number((r() * 4 + 0.1).toFixed(2)), hump = (x) => `exp(-(${x} - ${q()}) * (${x} - ${q()}) * ${q()})`, tri = (x) => `(1 - abs(fract(${x} * ${q()}) * 2 - 1)) * ${q()}`;
  const P = Array.from({ length: 40 }, (_, i) => { const x = 'sgu'[i % 3], y = 'gus'[i % 3]; return L.parse(`a = ${hump(x)} * ${q()} + ${tri(y)}\nb = ${tri(x)} - ${hump(y)}`, S); }), before = P.map((p) => L.canon(p).hash), lib = new Library(), R = lib.learn(r, P, { rounds: 6 });
  assert.ok(lib.size >= 2 && R.after < R.before * 0.75, `${R.before} → ${R.after}`); assert.ok(R.progs.every((p, i) => L.canon(p, lib).hash === before[i]));
  const back = Library.fromJSON(JSON.parse(JSON.stringify(lib))); assert.ok(R.progs.every((p, i) => L.canon(p, back).hash === before[i]));
  assert.equal(Library.fromJSON({ defs: [{ i: 70, n: 'kreis', q: [[70, 0]], t: [0], r: 0 }, { i: 64, n: 'eval', q: [[2, 9]], t: [0], r: 0 }] }).size, 0, 'Kreise und Ungültiges entfallen');
  say(t, `${lib.size} Bausteine bis Stufe ${lib.maxDepth}, ${R.before.toFixed(0)} → ${R.after.toFixed(0)} Bit`);
});

// ─────────────────────────────────────────────────────────────── Beweise a bis c ──

test('a) Regelung im Gerätesimulator: klar besser als der heutige Regler und die feste Vorgabe; eine eigene Fassung wird nur ausgeliefert, wenn sie die Handfassung schlägt', (t) => {
  const n = BIG ? 40 : 7, P = {}; for (const [name, dev] of Object.entries(DEVICES)) for (const r of ['fest (Vorgabe)', 'heutiger Regler', 'GENESIS, Saat', 'GENESIS']) { const m = many(dev, RIVALS[r], n, 6); (P[r] ||= []).push(...m.pts); if (r === 'GENESIS') { say(t, `${name}: Qualität ${(mean(m.q) * 100).toFixed(0)} %, im Takt ${(mean(m.t) * 100).toFixed(1)} %, ${mean(m.changes).toFixed(1)} Stellschritte/min`); assert.equal(m.outside, 0, 'nie außerhalb der Grenzen'); } }
  for (const r of Object.keys(P)) say(t, `${r}: ${mean(P[r]).toFixed(1)} ± ${half(P[r]).toFixed(1)} Punkte`);
  const [g, gh] = paired(P.GENESIS, P['heutiger Regler']), [s, sh] = paired(P.GENESIS, P['GENESIS, Saat']); say(t, `gegen heutigen Regler ${g.toFixed(1)} ± ${gh.toFixed(1)}, gegen Handfassung ${s.toFixed(1)} ± ${sh.toFixed(1)}${programs().regler.hash === ORGANS.get('regler').seed.hash ? ' (ausgeliefert ist die Handfassung)' : ''}`); assert.ok(g - gh > 0 && s + sh >= 0);
});

test('b) Der weiterentwickelte Sucher findet schneller als der ursprüngliche (nie gesehene Aufgaben)', (t) => {
  const s = new Self({ rnd: rng(1) }); assert.ok(s.load(ANCESTORS.selbst)); const neu = s.version, alt = { mut: seedMutator(), core: defaultCore() }, n = BIG ? 300 : 48, D = [], by = {}; for (let i = 0; i < n; i++) { const T = realTask(POOL.pruefung + 2e6 + i), d = Math.log(0.002 + probe(neu, T, 400)) - Math.log(0.002 + probe(alt, T, 400)); D.push(d); (by[T.echt] ||= []).push(d); }
  const pct = (v) => `${(Math.exp(mean(v)) * 100).toFixed(0)} % (${(Math.exp(mean(v) - half(v)) * 100).toFixed(0)}–${(Math.exp(mean(v) + half(v)) * 100).toFixed(0)})`; say(t, `Ertrag echter Werke bei gleichem Aufwand gegen die Urfassung: ${pct(D)}, ${n} Aufgaben; ${Object.entries(by).map(([k, v]) => `${k} ${pct(v)}`).join(', ')}`); assert.ok(mean(D) - half(D) > 0);
});

test('c) Mindestens ein Shader-Kern ist bei gleicher Wirkung billiger', (t) => {
  const a = new Adoption({ immune: new Immune() }); a.load(ANCESTORS.organe); let better = 0;
  for (const name of ['wolkenform', 'filmkurve']) { const p = a.node(name).p, s = ORGANS.get(name).seed, e = kernelError(name, p, 987654, 40000), [x, y] = KERNEL_TOL[name]; say(t, `${name}: Kosten ${L.cost(s).toFixed(2)} → ${L.cost(p).toFixed(2)} (geschätzt), Abweichung ${e.rms.toFixed(5)} mittel, ${e.max.toFixed(5)} bei 99,9 %`); assert.ok(e.rms <= x && e.max <= y * 1.05); if (L.cost(p) < L.cost(s) * 0.97) better++; assert.match(a.source(name), name === 'filmkurve' ? /^\/\/.*\nvec3 gTon\(vec3 hdr\) \{/ : /^\/\/.*\nfloat gWolkeForm\(float body, float form, float fein, float h, float deck\) \{/); }
  assert.ok(better >= 1);
});

test('Lerner: die ausgelieferte Fassung ist auf nie gesehenen Geräten nicht schlechter als die Handfassung', (t) => {
  const { lerner } = programs(), s = ORGANS.get('lerner').seed, n = BIG ? 1200 : 250, A = [], B = []; for (let i = 0; i < n; i++) { A.push(learnLife(s, POOL.pruefung + 9e5 + i)); B.push(learnLife(lerner, POOL.pruefung + 9e5 + i)); }
  const [d, h] = paired(B, A); say(t, `Vorhersage ${mean(A).toFixed(1)} → ${mean(B).toFixed(1)} Punkte, Unterschied ${d.toFixed(2)} ± ${h.toFixed(2)}`); assert.ok(d + h >= 0);
});

// ──────────────────────────────────────────────────────────────── d) Nichts erreicht das Bild ──

test('d) Vertrag und Zufallsprüfung lassen nur Harmloses durch; alle mitgelieferten Fassungen bestehen', () => {
  for (const [name, o] of ORGANS) { assert.equal(contract(o, o.seed), null, name); assert.equal(fuzz(o, o.seed, 3000), null, name); }
  const a = new Adoption({ immune: new Immune() }); a.load(ANCESTORS.organe); for (const [name, o] of ORGANS) assert.equal(fuzz(o, a.node(name).p, 3000, 9), null, name);
  assert.equal(a.propose('regler', 'stell = 1 / (pegel - pegel) * exp(99) * exp(99)').ok, true, 'wild, aber begrenzt – die Sprache macht es harmlos'); assert.equal(a.propose('regler', 'stell = foo(1)').ok, false); assert.equal(a.propose('gibtsnicht', 'x = 1').ok, false); assert.equal(a.propose('regler', `stell = ${'sin('.repeat(55)}pegel${')'.repeat(55)}`).ok, false, 'zu lang');
});

test('d) Kanarienlauf: Ein Regler, der alles aufdreht, wird nach Sekunden zurückgenommen und kommt in Quarantäne', (t) => {
  const im = new Immune(), a = new Adoption({ immune: im }), log = []; a.emit = (x, d) => log.push([x, d.name, d.canary, !!d.rollback]); a.propose('regler', 'stell = 1', { trusted: true }); a.work(5); const h = a.trial.node.hash; assert.equal(a.current('regler').hash, h); assert.equal(a.log.at(-1).what, 'Wechselspiel');
  let s = 0; while (a.trial && s < 60) { a.tick({ dt: 0.25, late: 0.6, counts: 1, quality: 1, cut: false, usual: { late: 0.01, quality: 0.6 } }); s += 0.25; }
  assert.equal(a.trial, null); assert.ok(s < 5); assert.equal(a.node('regler').gen, 0); assert.ok(im.banned(h, Date.now())); assert.equal(a.propose('regler', 'stell = 1').why, 'in Quarantäne'); say(t, `zurück nach ${s} s`);
});

test('d) Wechselspiel im echten Betrieb: besser wird übernommen, gleich gut und schlechter nicht', () => {
  const play = (plus) => { const r = rng(9), a = new Adoption({ immune: new Immune() }); let own = null; a.emit = (x, d) => { if (d.program) own = d.program.hash; }; a.propose('regler', 'stell = 0.02', { trusted: true }); a.work(5); const h = a.trial.node.hash; let s = 0; while (a.trial && s < 9000) { a.tick({ dt: 0.25, late: 0.01, counts: 1, quality: 0.6 + (own === h ? plus : 0) + 0.12 * Math.sin(s / 37) + 0.04 * (r() - 0.5), cut: false, usual: { late: 0.01, quality: 0.6 } }); s += 0.25; } return [a.node('regler').gen, s]; };
  assert.equal(play(0.12)[0], 1); assert.equal(play(-0.08)[0], 0); assert.equal(play(0)[0], 0); assert.ok(play(0)[1] < 1300);
});

test('d) Gemessene Übernahme: ein schlechter Regler scheitert am Zweikampf, bevor er je läuft', () => {
  const a = new Adoption({ immune: new Immune() }); a.propose('regler', 'stell = 0.05'); let k = 0; while (a.queue.length && k++ < 4000) a.work(20); assert.equal(a.trial, null); assert.equal(a.node('regler').gen, 0); assert.match(a.log.at(-1).what, /nicht besser/);
});

test('d) Shader wechseln nur an Schnitten; ein Übersetzungsfehler führt sofort zurück', () => {
  const a = new Adoption({ immune: new Immune() }), ev = []; a.emit = (x, d) => ev.push(d); a.propose('wolkenform', 'd = sat((form + body - 1) * (3.33 - 1.72 * deck))\ndichte = d * mix(0.42 + 1.05 * h, 1, deck)', { trusted: true }); a.work(5);
  const m = (cut) => a.tick({ dt: 0.25, late: 0, counts: 1, quality: 1, cut, usual: { late: 0.01, quality: 0.6 } }); m(false); assert.equal(ev.length, 0); m(true); assert.equal(ev.length, 1); assert.match(ev[0].source, /gWolkeForm/); assert.ok(a.rollback('wolkenform', 'Übersetzungsfehler')); assert.ok(ev.at(-1).rollback); assert.equal(a.node('wolkenform').gen, 0);
});

test('d) Zufällig beschädigter und böswilliger Speicher: Start gelingt, alle Stellwerte bleiben in den Grenzen', async (t) => {
  const r = rng(77), good = make(); await good.start({ level: 'high' }); await good.small.save(good._state()); await good._saveWorld(); const base = [...good.store.m]; let healed = 0; const N = BIG ? 160 : 40;
  const junk = () => [null, NaN, 1e308, -1, 'x', '', [], {}, { length: 1e9 }, [[]], true, '<img onerror=1>', { toString: 'x' }, -0, 'o = eval(1)'][Math.floor(r() * 15)];
  const wreck = (x, p) => { if (!x || typeof x !== 'object') return r() < p ? junk() : x; if (Array.isArray(x)) return r() < p ? junk() : x.slice(0, 60).map((y) => wreck(y, p)); return r() < p ? junk() : Object.fromEntries(Object.entries(x).map(([k, v]) => [r() < p * 0.5 ? '__proto__x' : k, wreck(v, p)])); };
  for (let i = 0; i < N; i++) {
    const store = new MemStore(); for (const [k, v] of base) { let s = v; if (typeof s === 'string') { if (i % 3 === 0) { const a = Math.floor(r() * s.length); s = s.slice(0, a) + String.fromCharCode(33 + Math.floor(r() * 90)) + s.slice(a + 1 + Math.floor(r() * 40)); } else if (i % 3 === 1) s = seal(wreck(unseal(s).data, 0.04), 9); else s = r() < 0.5 ? s.slice(0, r() * s.length) : junk(); } store.m.set(k, s); }
    const knobs = makeKnobs(), e = new Evolution({ knobs, store, worker: false, random: r }); await e.start({ level: 'high', crashed: r() < 0.5 }); assert.ok(e.started && !e.asleep, e.why);
    simulate({ dev: DEVICES['iPhone 13'], seed: i, minutes: 0.4, knobs, ctl: { frame: (f) => e.frame(f), get every() { return e.every; } } }); assert.equal(knobs.outside, 0); assert.ok(knobs.K.every((k) => k.value >= k.min && k.value <= k.max)); assert.equal(e.faults, 0);
    const w = e.world.snapshot(); assert.ok(Number.isFinite(w.land.js(12, 34)) && w.arten.every((a) => Number.isFinite(a.dichte))); JSON.stringify(e.report()); healed += e.small.damaged + e.big.damaged > 0 ? 1 : 0; e.dreamer.stop();
  }
  good.dreamer.stop(); assert.equal({}.polluted, undefined); say(t, `${N} verdorbene Speicher, ${healed}-mal Beschädigung erkannt, kein Fehler`);
});

test('d) Schrauben, die werfen, lügen, verschwinden oder NaN liefern, halten nichts auf', async () => {
  const k = makeKnobs(), bad = { list: () => k.list().map((x, i) => (i === 3 ? { ...x, min: 5, max: 1 } : i === 4 ? { ...x, weight: NaN } : i === 5 ? null : x)), get: (id) => (id === 'cars' ? NaN : k.get(id)), set(id, v) { if (id === 'people') throw new Error('kaputt'); k.set(id, v); } };
  const e = new Evolution({ knobs: bad, worker: false }); await e.start({}); simulate({ dev: DEVICES['Schwaches Android'], seed: 4, minutes: 2, knobs: k, ctl: { frame: (f) => e.frame(f) } }); assert.equal(e.faults, 0); assert.equal(k.outside, 0);
  for (const f of [{}, { ms: NaN }, { ms: -5 }, { ms: 1e9 }, { ms: 16.7, scene: 'mars' }, { ms: 16.7, scene: { a: 1 }, night: 'x' }, { ms: '16' }]) e.frame(f); assert.equal(e.faults, 0); e.dreamer.stop();
});

test('d) Selbsttest: unter zehn Millisekunden (nach dem Aufwärmen); fällt er durch, schläft GENESIS und die Welt bleibt da', async (t) => {
  const p = programs().regler; selftest(p); const ms = Array.from({ length: 9 }, () => selftest(p).ms).sort((a, b) => a - b)[4]; say(t, `Mittel ${ms.toFixed(1)} ms`); assert.ok(ms < 10); assert.equal(selftest(null).ok, false);
  const e = make(); e.adopt.current = () => null; const r = await e.start({}); assert.equal(r.ok, false); assert.equal(e.steers, false); assert.ok(e.world.snapshot().arten.length > 5); e.frame({ ms: 16.7 }); assert.equal(e.report().asleep, true);
});

// ───────────────────────────────────────────────────────────────── Steuerung im Alltag ──

test('Erholung: nach erzwungener Drosselung zurück, ohne zu pendeln', (t) => {
  const back = [], turns = [], V = [], H = []; for (let i = 0; i < (BIG ? 24 : 6); i++) {
    const knobs = makeKnobs(), c = genesisCtl(knobs, programs()), dev = { ...DEVICES['iPhone 13'], hot: 9 }, q = []; simulate({ dev, seed: EXAM + 900 + i, minutes: 12, knobs, scenes: ['country'], ctl: { frame(f) { c.frame(f); q.push([(q.length ? q.at(-1)[0] : 0) + Math.min(f.ms, 100) / 1000, c.s.level]); }, get every() { return c.every; } }, force: (s) => (s > 180 && s < 390 ? 1.5 : 1) });
    const at = (a, b) => { const v = q.filter((x) => x[0] >= a && x[0] < b).map((x) => x[1]); return mean(v.length ? v : [0]); }, vor = at(120, 180), hot = at(250, 390); let s = 390; while (s < 700 && at(s, s + 10) < vor * 0.9) s += 5; back.push(s - 390); V.push(vor); H.push(hot);
    let dir = 0, n = 0, ref = at(60, 70); for (let x = 70; x < 700; x += 10) { const v = at(x, x + 10); if (Math.abs(v - ref) > 0.08) { const d = Math.sign(v - ref); if (d !== dir) n++; dir = d; ref = v; } } turns.push(n / 10.5);
  }
  back.sort((a, b) => a - b); say(t, `Stufe vorher ${mean(V).toFixed(2)}, gedrosselt ${mean(H).toFixed(2)}; 90 % der alten Stufe nach ${back[back.length >> 1]} s (Mitte), spätestens ${back.at(-1)} s; ${mean(turns).toFixed(2)} Richtungswechsel je Minute`); assert.ok(mean(H) < mean(V) && back[back.length >> 1] < 200 && mean(turns) < 1.5);
});

test('Zweiter Start: weiß mehr als der erste', (t) => {
  const A = [], B = []; for (const name of Object.keys(DEVICES)) for (let i = 0; i < (BIG ? 30 : 8); i++) { const dev = DEVICES[name], k1 = makeKnobs(), c1 = genesisCtl(k1, programs()); simulate({ dev, seed: EXAM + 2000 + i, minutes: 8, knobs: k1, ctl: c1 }); const mem = JSON.parse(JSON.stringify(c1.s.toJSON())); for (const [m, L2] of [[null, A], [mem, B]]) { const k = makeKnobs(); L2.push(points(simulate({ dev, seed: EXAM + 3000 + i, minutes: 1.5, knobs: k, ctl: genesisCtl(k, programs(), m) }))); } }
  const [d, h] = paired(B, A); say(t, `erste 90 Sekunden: ${mean(A).toFixed(1)} Punkte ohne, ${mean(B).toFixed(1)} mit Gedächtnis, Unterschied ${d.toFixed(1)} ± ${h.toFixed(1)}`); assert.ok(d > 0);
});

test('Stromsparmodus mitten in der Sitzung, Dauerladen, harte Auflösung, wenige Schrauben', (t) => {
  const run2 = (o) => many(o.dev, (k) => genesisCtl(k, programs()), BIG ? 12 : 4, 6, o), gov = (o) => many(o.dev, RIVALS['heutiger Regler'], BIG ? 12 : 4, 6, o), ip = DEVICES['iPhone 13'];
  for (const [name, o] of [['Stromsparen an und aus', { dev: ip, sim: { toggles: [{ t: 120, T: 1000 / 30, gpu: 1.35 }, { t: 240, T: 1000 / 60, gpu: 1 }] } }], ['Dauerladen auf schwachem Gerät', { dev: DEVICES['Schwaches Android'], sim: { alwaysLoading: true } }], ['Auflösung nur an Schnitten', { dev: ip, knobs: { resHard: true } }], ['nur vier Schrauben', { dev: ip, knobs: { only: ['res', 'clouds.steps', 'cars', 'ssao'] } }]]) { const a = run2(o), b = gov(o); say(t, `${name}: GENESIS ${mean(a.pts).toFixed(0)}, heutiger Regler ${mean(b.pts).toFixed(0)} Punkte (Takt ${(mean(a.t) * 100).toFixed(1)} / ${(mean(b.t) * 100).toFixed(1)} %)`); assert.equal(a.outside, 0); }
});

test('Geänderte Schrauben und Uhrensprünge', async () => {
  const store = new MemStore(), k1 = makeKnobs(), a = new Evolution({ knobs: k1, store, worker: false }); await a.start({ level: 'high' }); simulate({ dev: DEVICES['iPhone 13'], seed: 1, minutes: 3, knobs: k1, ctl: { frame: (f) => a.frame(f), get every() { return a.every; } } }); await a.small.save(a._state()); a.dreamer.stop();
  const k2 = makeKnobs({ only: ['res', 'cars', 'ssao', 'trees'] }); k2.K.push({ id: 'neu.schein', kind: 'render', type: 'float', min: 2, max: 7, def: 3, value: 3, weight: 0.4, smooth: true, cost: 'gpu' }); k2.K[0].max = 2.5; const list = k2.list; k2.get = (id) => k2.K.find((x) => x.id === id)?.value; k2.set = (id, v) => { const x = k2.K.find((y) => y.id === id); if (v < x.min - 1e-9 || v > x.max + 1e-9) k2.outside++; x.value = v; }; void list;
  for (const jump of [0, -5e11, 9e12]) { const b = new Evolution({ knobs: k2, store, worker: false, wall: () => Date.now() + jump }); await b.start({ level: 'high', crashed: jump < 0 }); for (let i = 0; i < 3000; i++) b.frame({ ms: 16 + (i % 2), scene: 'city', calm: true, visible: true, cut: i % 700 < 20 }); assert.equal(b.faults, 0); assert.equal(k2.outside, 0); assert.ok(b.immune.caps.every((c) => c.until <= Date.now() + jump + 61 * 864e5)); b.dreamer.stop(); }
});

test('Immunsystem: nach einem Absturz bleibt die verdächtige Schraube unter ihrem Deckel, bis die Frist abläuft', async () => {
  const store = new MemStore(), k = makeKnobs(); await store.set('evolve.risiko', { id: 'msaa', from: 0.5, to: 1, t: Date.now() - 20e3 }); const e = new Evolution({ knobs: k, store, worker: false }); await e.start({ level: 'high', crashed: true }); assert.equal(e.immune.caps[0].id, 'msaa');
  simulate({ dev: DEVICES['Starker Rechner'], seed: 3, minutes: 5, knobs: k, ctl: { frame: (f) => e.frame(f) } }); assert.ok(k.get('msaa') <= 2); assert.equal(e.immune.limits(Date.now() + 15 * 864e5).size, 0); e.dreamer.stop();
});

test('Kosten je Bild: im Mittel weit unter 0,05 ms', async (t) => {
  const e = make(); await e.start({ level: 'high' }); const f = { ms: 16.7, dt: 0.0167, scene: 'city', night: 0, speed: 2, moving: true, loading: false, visible: true, cut: false, calm: true }; for (let i = 0; i < 40000; i++) { f.ms = i % 37 ? 16.7 : 33.3; e.frame(f); }
  const T = new Float64Array(30000); for (let i = 0; i < T.length; i++) { f.ms = i % 41 ? 16.7 : 33.3; f.cut = i % 5000 < 30; const a = performance.now(); e.frame(f); T[i] = performance.now() - a; } const m = mean(Array.from(T)); T.sort(); say(t, `Mittel ${(m * 1000).toFixed(2)} µs, 99 %: ${(T[29700] * 1000).toFixed(1)} µs, 99,9 %: ${(T[29970] * 1000).toFixed(1)} µs`); assert.ok(m < 0.02 && T[29700] < 0.05); e.dreamer.stop();
});

test('Gedächtnis: zwei Stände, abgebrochenes Schreiben, Größe', async (t) => {
  const s = new MemStore(), a = new Slot(s, 'x', 5000); await a.save({ n: 1 }); await a.save({ n: 2 }); await a.save({ n: 3 }); assert.equal((await new Slot(s, 'x', 5000).load()).n, 3); s.m.set('evolve.x.a', s.m.get('evolve.x.a').slice(0, 20)); assert.equal((await new Slot(s, 'x', 5000).load()).n, 2, 'der andere Stand gilt'); assert.equal(await a.save({ big: 'x'.repeat(9000) }), false);
  const e = make(); await e.start({}); await e.small.save(e._state()); await e._saveWorld(); for (const k of e.store.m.keys()) assert.match(k, /^evolve\./); say(t, `Steuerung ${(e.small.bytes / 1024).toFixed(1)} KB, Welt ${(e.big.bytes / 1024).toFixed(0)} KB je Stand`); assert.ok(e.small.bytes * 2 < 60000); e.dreamer.stop();
});

test('Fester Rand: kein Netz, keine Verbreitung, keine weiteren Fäden aus den Programmen heraus', () => {
  const dir = new URL('../../app/src/evolve/', import.meta.url), files = [...readdirSync(dir).filter((f) => f.endsWith('.js')), ...readdirSync(new URL('domains/', dir)).map((f) => `domains/${f}`)]; assert.ok(files.length > 25);
  for (const f of files) {
    if (f === 'ancestors.js') continue; const code = readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$|\s\/\/ .*$/gm, ''), rest = f === 'worker.js' ? code.replace(/for \(const k of \['fetch'[\s\S]*?\n\}\n/, '') : code;
    // Einzige Ausnahme: Die Bibliothek (von Hand geschrieben, für den Umbau gesperrt) legt fertige Werke im Speicher der App ab. Ein Netz hat auch sie nicht
    assert.doesNotMatch(f === 'bibliothek.js' ? rest.replace(/\bindexedDB\b/g, '') : rest, /\bfetch\b|XMLHttpRequest|WebSocket|WebTransport|EventSource|RTCPeer|sendBeacon|BroadcastChannel|SharedWorker|serviceWorker|importScripts|\bimport\(['"`]|https?:\/\/|document\.|window\.|localStorage|indexedDB|\bcaches\b/, f);
    if (f !== 'lang.js') assert.doesNotMatch(rest, /new Function|\beval\(/, f); if (f !== 'index.js') assert.doesNotMatch(rest, /new Worker\(/, f);
  }
});

test('Aus heißt aus: Der Faden ist sofort beendet, die Vorlagen von Hand gelten wieder – ohne Rückfrage', async () => {
  const live = new Set(); class Fake { constructor() { live.add(this); this.in = []; } postMessage(m) { this.in.push(m); } terminate() { live.delete(this); } }
  const k = makeKnobs(), e = new Evolution({ knobs: k, store: new MemStore(), worker: () => new Fake() }), ev = []; e.on('organ', (d) => ev.push(d)); await e.start({ level: 'high' }); assert.equal(live.size, 1); const own = e.organSource('wolkenform');
  await e.dream({ share: 0.8 }); assert.ok(e.dreaming); e.dreamer.on({ t: 'runde', nr: 7, art: 'selbst' }); assert.deepEqual(e.report().runde, { nr: 7, art: 'selbst' });
  e.setEnabled(false); assert.equal(live.size, 0, 'kein Faden übrig, auch keine Helfer'); assert.equal(e.dreaming, false); assert.equal(e.steers, false); assert.match(e.organSource('wolkenform'), /Vorlage von Hand/); assert.ok(ev.some((d) => d.name === 'wolkenform' && d.rollback && /Vorlage von Hand/.test(d.source))); assert.equal(await e.dream(), false); assert.equal(live.size, 0);
  e._news({ t: 'welt', welt: { epoch: 9999 } }); assert.notEqual(e.world.epoch, 9999, 'verspätete Nachrichten gelten nicht mehr');
  e.setEnabled(true); assert.equal(live.size, 1); assert.equal(e.organSource('wolkenform'), own); e.setWriting(false); assert.equal(live.size, 0); assert.equal(e.steers, true, 'die Regelung läuft weiter'); await e.reset(); assert.equal(live.size, 0); e.dreamer.stop();
  const off = new Evolution({ knobs: makeKnobs(), store: e.store, worker: () => new Fake() }); await e.small.save({ ...e._state(), set: { enabled: false, writing: true, share: 0.03 } }); await off.start({}); assert.equal(live.size, 0, 'ausgeschaltet gestartet: gar kein Faden');
});

test('Runden: immer abwechselnd eine am Selbst, eine an den Werken; das Selbst bekommt nie weniger als rund ein Fünftel', async (t) => {
  const { Engine } = await import('../../app/src/evolve/engine.js'), out = [], e = new Engine({ seed: 8, stand: { welt: ANCESTORS.welt, studio: ANCESTORS.studio, selbst: ANCESTORS.selbst }, organs: {}, out: (m) => out.push(m) }), use = { selbst: 0, werk: 0 }, g = e.run(1200); let nr = e.world.epoch * 2;
  // Rechenzeit des Prozesses, nicht die Wanduhr: Läuft nebenher etwas anderes, verschiebt sich sonst der Anteil
  const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; }; while (out.filter((m) => m.t === 'welt').length < 4) { const a = cpu(); g.next(); if (e.round) use[e.round.art] += cpu() - a; }
  for (const r of out.filter((m) => m.t === 'runde').slice(0, 8)) { nr++; assert.equal(r.nr, nr); assert.equal(r.art, nr % 2 ? 'selbst' : 'werk'); } say(t, `Rechenzeit: ${((use.selbst / (use.selbst + use.werk)) * 100).toFixed(0)} % am Selbst`); assert.ok(use.selbst / (use.selbst + use.werk) > 0.16);
});

test('Können: die laufende Prüfung sieht nur frische Aufgaben, beginnt für jede neue Fassung von vorn und benennt Stillstand', () => {
  const s = new Self({ rnd: rng(1), evals: 60 }); for (const _ of s.examine(14)) void _; const k = s.koennen; assert.equal(k.n, 14); assert.ok(k.von <= k.wert && k.wert <= k.bis); assert.equal(s.probed, 14); assert.equal(s.exam, 0); s._crown({ ...s.version }, { mean: 0.1, t: 3, d: [1] }); assert.equal(s.koennen, null); assert.equal(s.probed, 14, 'keine Aufgabe zweimal');
  const j = JSON.parse(JSON.stringify(s)), u = new Self({ rnd: rng(2) }); assert.ok(u.load(j)); assert.equal(u.probed, 14); assert.equal(u.mut.hash, s.mut.hash); assert.equal(u.load({ mut: 'x = eval(1)' }), false); u.invite({ mut: L.toText(seedMutator()), core: { wahl: 99 } }); assert.equal(u.guests[0]?.core.wahl, 16); u.invite({ mut: 'process.exit()' }); assert.equal(u.guests.length, 1);
});

test('Ausschalter, Zurücksetzen, Sichern und Laden gehören dem Menschen', async () => {
  const k = makeKnobs(), e = new Evolution({ knobs: k, store: new MemStore(), worker: false, random: rng(3) }); await e.start({ level: 'high' }); simulate({ dev: DEVICES['Starker Rechner'], seed: 2, minutes: 4, knobs: k, ctl: { frame: (f) => e.frame(f) } }); assert.ok(e.steers && e.steer.changes > 3); const file = e.export();
  e.setEnabled(false); assert.equal(e.steers, false); assert.ok(k.K.every((x) => Math.abs(x.value - x.def) < 1e-6 || x.type === 'int'), 'zurück zur Vorgabe'); const n = e.steer.changes; e.frame({ ms: 40, scene: 'city' }); assert.equal(e.steer.changes, n); assert.equal(e.dreamer.started, false); assert.equal(await e.dream(), false);
  assert.equal(e.import(file).ok, true); assert.equal(e.import(file.replace('regler', 'reglex')).ok, false); assert.equal(e.import('Unsinn').ok, false); assert.equal(e.enabled, false, 'eine Datei darf nicht einschalten'); await e.reset(); assert.equal(e.world.epoch, ANCESTORS.welt.epoch); assert.equal(e.adopt.tree.regler.length, 1 + (ANCESTORS.organe?.tree?.regler?.length || 0)); e.dreamer.stop();
});

// ───────────────────────────────────────────────────────────────── Eigene Welt und Schulen ──

test('Welt: snapshot() hält den Vertrag der Schnittstelle ein', (t) => {
  const w = new Evolution({}).world.snapshot(); assert.ok(w.arten.length >= 12); let tris = 0;
  for (const a of w.arten) {
    for (const [m, max] of [[a.mesh, a.dom === 'gebilde' ? 6100 : 6000], [a.lod, a.dom === 'bauwerk' ? 1000 : a.dom === 'gebilde' ? 1200 : 350]]) { const n = m.position.length / 3; assert.ok(m.position instanceof Float32Array && m.normal instanceof Float32Array && m.color instanceof Uint8Array && m.index instanceof Uint32Array); assert.equal(m.normal.length, n * 3); assert.equal(m.color.length, n * 3); assert.ok(m.index.length / 3 <= max && m.index.length > 0); assert.ok(m.index.every((i) => i < n)); assert.ok(m.position.every(Number.isFinite) && m.normal.every(Number.isFinite)); let lo = 1e9; for (let i = 1; i < m.position.length; i += 3) lo = Math.min(lo, m.position[i]); assert.ok(lo > -1e-3, a.name); }
    tris += a.tris; assert.ok(['pflanze', 'stein', 'bau', 'wesen', 'gebilde'].includes(a.art) && a.height > 0 && a.radius > 0 && a.wind >= 0 && a.wind <= 1 && a.glow >= 0 && a.glow <= 1 && a.dichte > 0); if (a.art === 'wesen') assert.ok(a.gang.speed > 0 && a.gang.hop <= 1 && a.gang.turn <= 1);
    for (let i = 0; i < 60; i++) { const h = (i / 59) * 1800 - 900, v = a.habitat(h, i % 3, (i % 7) / 6, (i % 11) / 10); assert.ok(v >= 0 && v <= 1); if (a.reich === 'meer' ? h > 0 : h < 0) assert.equal(v, 0); }
  }
  for (let i = 0; i < 4000; i++) { const x = (i * 97.3) % 40000 - 20000, z = (i * 61.7) % 40000 - 20000, h = w.land.js(x, z); assert.ok(Math.abs(h) <= 900 && Math.abs(w.land.js(x + 0.01, z) - h) < 2, 'stetig'); }
  assert.match(w.land.glsl, /float gLand\(vec2 p\)/); assert.match(w.boden.glsl, /vec3 gBoden\(vec3 p, vec3 n, float h, float feucht\)/); assert.ok(!/texture|sampler/.test(w.land.glsl + w.boden.glsl)); assert.ok(w.klang.patches.length >= 4 && w.klang.skala.every((x) => x >= 0 && x < 12) && w.tagebuch.length > 0 && w.tagebuch.every((x) => x.de && x.en));
  say(t, `${w.name}, Epoche ${w.epoch}: ${w.arten.length} Arten (${w.arten.filter((a) => a.reich === 'meer').length} im Meer), ${tris} Dreiecke`);
});

test('Klang: Gehörschutz – Spitze höchstens −3 dBFS, kein Gleichanteil, kaum Kraft über 8 kHz', () => {
  for (const p of new Evolution({}).world.snapshot().klang.patches) for (const f of [110, 440]) { const s = p.render(44100, 1.2, f); assert.ok(s instanceof Float32Array); let pk = 0, dc = 0; for (const x of s) { pk = Math.max(pk, Math.abs(x)); dc += x; } assert.ok(pk <= 0.7080 && Math.abs(dc / s.length) < 0.02, p.id); const re = Float64Array.from(s.subarray(12000, 28384)), im = new Float64Array(16384); for (let i = 0; i < 16384; i++) re[i] *= 0.5 - 0.5 * Math.cos((6.283185 * i) / 16384); fft(re, im); let all = 1e-12, hi = 0; for (let b = 1; b < 8192; b++) { const e = re[b] ** 2 + im[b] ** 2; all += e; if (b * 44100 / 16384 > 8000) hi += e; } assert.ok(hi / all < 0.06, `${p.id} ${hi / all}`); }
});

test('Schulen: Wer alles oder nichts lobt, unterscheidet nicht und verliert seine Rechenzeit', () => {
  const r = rng(2), C = new Commons(13); for (let i = 0; i < 120; i++) C.offer(Float64Array.from({ length: 13 }, () => r() * 2)); const S = tasteSig(FORM_SIGHT), g = (s) => discern(L.canon(L.parse(s, S)), C); assert.equal(g('note = 9'), 0); assert.equal(g('note = 0'), 0); assert.ok(g('note = sat(rand - 90)') < 0.05); for (const s of seedTastes(FORM_SIGHT, FORM_TASTES)) assert.ok(discern(s.taste, C) > 0.7, s.name);
});

test('Welt wächst weiter: Epochen auf dem Hauptfaden, Ereignisse, Zuneigung', async (t) => {
  const { Engine } = await import('../../app/src/evolve/engine.js'), out = [], e = new Engine({ seed: 4, stand: { welt: ANCESTORS.welt, studio: ANCESTORS.studio, selbst: ANCESTORS.selbst, regel: ANCESTORS.regel }, organs: {}, out: (m) => out.push(m) }), g = e.run(700), e0 = e.world.epoch, t0 = performance.now(); let longest = 0; while (out.filter((m) => m.t === 'welt').length < 3 && performance.now() - t0 < 25000) { const a = performance.now(); g.next(); longest = Math.max(longest, performance.now() - a); }
  const n = out.filter((m) => m.t === 'welt'); assert.ok(n.length >= 3 && e.world.epoch >= e0 + 3); const w = new OwnWorld(n.at(-1).welt); assert.equal(w.arten.length, e.world.arten.length); assert.ok(e.world.like(e.world.arten[0].id, 1)); assert.equal(e.world.like('gibtsnicht', 1), false); say(t, `${n.length} Epochen, Tagebuch: „${e.world.tagebuch.at(-1).de}“`);
});

test('Geschmack der Touren: bleibt in den Grenzen, lernt eine Vorliebe, driftet bei Zufall nicht davon', (t) => {
  const r = rng(9), gain = [], drift = []; for (let p = 0; p < (BIG ? 200 : 60); p++) {
    const want = { tempo: 0.8 + 0.1 * r(), height: 1.05 + 0.25 * r() }, T = new TourTaste(r), like = (g) => -Math.abs(g.tempo - want.tempo) * 5 - Math.abs(g.height - want.height) * 3; let a = 0, b = 0;
    for (let i = 0; i < 60; i++) { const g = T.genes('küste'); for (const [k, [, lo, hi]] of Object.entries(GENES)) assert.ok(g[k] >= lo - 1e-9 && g[k] <= hi + 1e-9); if (i < 12) a += like(g) / 12; if (i >= 48) b += like(g) / 12; T.learn('küste', { done: 1, rating: like(g) > -1.15 + r() * 0.3 ? 1 : -1 }); } gain.push(b - a);
    const Z = new TourTaste(r); for (let i = 0; i < 60; i++) { Z.genes('wald'); Z.learn('wald', { done: r(), rating: Math.floor(r() * 3) - 1 }); } drift.push(Math.max(...Z.kinds.get('wald').m.map(Math.abs)));
  }
  assert.ok(mean(gain) - half(gain) > 0); say(t, `Zufriedenheit +${mean(gain).toFixed(2)} ± ${half(gain).toFixed(2)} (gedachte Personen, 60 Touren); Drift bei Zufallsurteilen höchstens ${Math.max(...drift).toFixed(2)} von 1`); assert.ok(mean(drift) < 0.45);
  const X = new TourTaste(); assert.equal(X.learn('nie', { rating: 1 }), false); X.genes('a'); assert.equal(X.learn('a', { done: 0.02, skipped: true }), false, 'sofort zu: kein Urteil'); X.load({ a: { m: [9, 'x', NaN], v: [-1] }, __proto__: 5 }); const g = X.genes('a'); assert.ok(g.tempo <= 1.2 && g.tempo >= 0.72);
});

test('Zweikampf: höchstens wenige Fehlalarme, wenn beide gleich gut sind', (t) => {
  const r = rng(31), g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r()); let f = 0, hit = 0; const N = 4000; for (let k = 0; k < N; k++) { const D = new Duel(200); while (D.verdict() === null) D.add(g()); if (D.verdict()) f++; const E = new Duel(200); while (E.verdict() === null) E.add(g() + 0.35); if (E.verdict()) hit++; }
  say(t, `Fehlalarm ${((f / N) * 100).toFixed(2)} %, echter Vorsprung (0,35 Streuungen) erkannt in ${((hit / N) * 100).toFixed(0)} %`); assert.ok(f / N < 0.02 && hit / N > 0.6);
});
