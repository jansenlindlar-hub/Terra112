// Prüfungen für die Spielwiese (evolve/spielwiese.js): eigene Funktionen mit Schleifen. Sie müssen enden, in ihren Grenzen bleiben,
// überall dasselbe bedeuten, und ohne Beleg darf keine bleiben.
//
//   node --test tools/test/spielwiese.test.mjs            (etwa zehn Sekunden)

import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../../app/src/core/math.js';
import { LIB, MAX_FLAT, Machine, OP, canon, check, fromJSON, makeSig, num, parse, ranges, size, toGLSL, toJS, toText, types } from '../../app/src/evolve/lang.js';
import { Library } from '../../app/src/evolve/library.js';
import { Genesis } from '../../app/src/evolve/genesis.js';
import { UMLAEUFE, Spielwiese, echt, lies, schleife } from '../../app/src/evolve/spielwiese.js';
import { MUTATOR, breed, seedMutator } from '../../app/src/evolve/vary.js';
import { Studio } from '../../app/src/evolve/studio.js';
import { Schoenheit } from '../../app/src/evolve/schoenheit.js';
import ANCESTORS from '../../app/src/evolve/ancestors.js';
import { OwnWorld } from '../../app/src/evolve/world.js';
import { NETZ, SCHLEIFE, netzErlaubt, umlaufErlaubt } from '../../app/src/umbau/grenzen.js';
import { locked } from '../../app/src/umbau/tor.js';

const SIG = makeSig({ name: 'probe', in: [{ n: 'x', lo: -2, hi: 2 }, { n: 'y', lo: 0, hi: 1 }], out: [{ n: 'r', lo: -50, hi: 50 }] }), { k: K, add: ADD, mul: MUL, sin: SIN, abs: ABS, sub: SUB, div: DIV } = OP;
const rechne = (p, ein) => { const m = new Machine(), O = new Float64Array(p.sig.out.length); m.load(canon(p, null)); m.run(ein, null, O); return Array.from(O); };
/** s ← |s| · a − 0,5 + i · 0,1, dreimal */
const FALTEN = { t: [0, 0], rt: 0, w: 3, nodes: [[ABS, 0], [MUL, 3, 1], [K, 0.5], [SUB, 4, 5], [K, 0.1], [MUL, 2, 7], [ADD, 6, 8]] }, falten = (s, a, w = 3) => { for (let i = 0; i < w; i++) s = Math.abs(s) * a - 0.5 + i * 0.1; return s; };
const ruf = (lib, d) => { const id = lib.leihe(d); assert.ok(id >= LIB, 'zulässig'); lib.behalte(id, 'Probe', 3); return { sig: SIG, nodes: [[id, 0, 1]], outs: [2] }; };

test('Eine Schleife bedeutet, was dasteht: ausgerollt, im Deuter, in JavaScript und nach dem Weg durch Text und JSON', () => {
  const lib = new Library(), p = ruf(lib, FALTEN), c = canon(p, lib); assert.ok(c); assert.ok(c.nodes.every((q) => q[0] < LIB), 'nach dem Ausrollen bleibt kein Aufruf übrig'); const js = toJS ? toJS(c) : null; for (const [x, y] of [[0.3, 0.9], [-1.7, 0.4], [2, 1], [0, 0]]) { const soll = falten(x, y); assert.ok(Math.abs(rechne(c, [x, y])[0] - soll) < 1e-5, `${x}, ${y}`); if (typeof js === 'function') { const O = [0]; const r = js([x, y], [], O); assert.ok(Math.abs((O[0] || r) - soll) < 1e-5); } }
  const text = toText(p, lib), q = parse(text, SIG, lib); assert.equal(canon(q, lib).hash, c.hash, text); const L2 = Library.fromJSON(JSON.parse(JSON.stringify(lib.toJSON()))); assert.equal(L2.size, 1); assert.equal(canon(p, L2).hash, c.hash); assert.equal([...L2.values()][0].w, 3); assert.match(lies([...lib.values()][0], lib), /^[a-z]+\(s, a\) = 3 × s ← /); assert.ok(toGLSL(c).length > 20);
});

test('Jede Schleife endet: Umläufe, Verschachtelung und Gesamtlänge sind begrenzt', () => {
  const lib = new Library(), d = (w, nodes, t = [0]) => ({ t, rt: 0, w, nodes }); for (const w of [1, 7, 99, -3, 2.5]) assert.equal(lib.leihe(d(w, [[SIN, 0]])), 0, `w ${w}`); assert.equal(lib.leihe({ t: [1, 0], rt: 0, w: 2, nodes: [[SIN, 1]] }), 0, 'Zustand und Ergebnis müssen dieselbe Art haben'); assert.equal(lib.leihe(d(2, [[SIN, 9]])), 0, 'Verweis ins Leere');
  const a = lib.leihe(d(6, [[SIN, 0], [ADD, 2, 1]])); lib.behalte(a); const b = lib.leihe(d(4, [[a, 0], [ADD, 2, 1]])); lib.behalte(b); assert.ok(b, '6 × 4 ist erlaubt'); assert.equal(lib.umlaeufe(b), 24); assert.equal(lib.leihe(d(2, [[b, 0], [SIN, 2]])), 0, '6 × 4 × 2 nicht mehr'); const n0 = lib.size;
  // Bösartig: Bausteine rufen Bausteine rufen Bausteine … Auch wenn sich alles zu einer Zahl vereinfacht, ist nach fester Zeit Schluss
  let v = lib.add({ nodes: [[MUL, 0, 0], [ADD, 1, 0]], t: [0], rt: 0 }); for (let i = 0; i < 22; i++) v = lib.add({ nodes: [[v, 0], [v, 1], [v, 2], [v, 3]], t: [0], rt: 0 }); const t0 = performance.now(); assert.equal(canon({ sig: SIG, nodes: [[K, 0], [v, 2]], outs: [3] }, lib), null); assert.equal(canon({ sig: SIG, nodes: [[v, 0]], outs: [2] }, lib), null); assert.ok(performance.now() - t0 < 400, `${(performance.now() - t0).toFixed(0)} ms`); assert.ok(lib.size > n0);
});

test('Die Grenzen selbst sind für GENESIS unerreichbar', () => { assert.ok(locked('src/umbau/grenzen.js'), 'der Türsteher sperrt den ganzen Ordner'); assert.ok(Object.isFrozen(SCHLEIFE) && Object.isFrozen(NETZ)); assert.throws(() => { 'use strict'; SCHLEIFE.umlaeufe = 99; }); assert.deepEqual([1, 2, 6, 7, 2.5, '3', NaN].map(umlaufErlaubt), [false, true, true, false, false, false, false]); assert.ok(netzErlaubt([128, 64], 323, 14)); assert.ok(!netzErlaubt([224, 224, 224], 323, 14) && !netzErlaubt([225], 10, 5) && !netzErlaubt([64, 64, 64, 64], 10, 5)); });

test('Gespeichertes wird geprüft: Aus einer beschädigten Bibliothek kommt keine unerlaubte Schleife', () => {
  const lib = new Library(); ruf(lib, FALTEN); const j = JSON.parse(JSON.stringify(lib.toJSON())); for (const w of [0, 1, 7, 1e9, '3', null, -2, 2.5]) { const x = JSON.parse(JSON.stringify(j)); x.defs[0].w = w; assert.equal(Library.fromJSON(x).size, 0, `w = ${w}`); } const x = JSON.parse(JSON.stringify(j)); x.defs[0].q[0] = [ABS, 99]; assert.equal(Library.fromJSON(x).size, 0); x.defs[0].g = ['x', 1e99]; x.defs[0].q[0] = [ABS, 0]; const L = Library.fromJSON(x); assert.equal(L.size, 1); assert.ok([...L.values()][0].gut <= [...L.values()][0].mal);
});

test('Aus gelungenen Programmen entstehen Schleifen: einmal umgelaufen sind sie das alte Programm', () => {
  const w = new OwnWorld(ANCESTORS.welt), r = rng(4), P = w.arten.filter((a) => a.p?.nodes?.length > 8).slice(0, 14); let da = 0, gleich = 0, echte = 0; for (const a of P) for (let i = 0; i < 40; i++) { const p = a.g || a.p, s = schleife(r, p, w.lib); if (!s) continue; da++; assert.ok(s.d.w >= 2 && s.d.w <= UMLAEUFE); const id = w.lib.leihe(s.d); if (!id) continue; const q = { sig: p.sig, nodes: p.nodes.map((x) => x.slice()), outs: p.outs.slice() }; q.nodes[s.i] = [id, ...s.args]; assert.equal(check(q, w.lib), null); assert.ok(types(q, w.lib)); if (echt(s.d, w.lib)) echte++; const zaehlt = s.d.nodes.some((x) => x[0] > 1 && x.slice(1).includes(s.d.t.length)), gemischt = s.d.nodes.at(-1)[0] === OP.mix && s.d.nodes.at(-1)[1] === 0; w.lib.get(id).w = 1; if (!zaehlt && !gemischt) { const c = canon(q, w.lib), alt = canon(p, w.lib); if (c && alt) { assert.equal(c.hash, alt.hash, lies(s.d, w.lib)); gleich++; } } w.lib.zurueck(id); } assert.ok(da > 200, `${da}`); assert.ok(gleich > 40, `${gleich}`); assert.ok(echte > 40, `${echte} von ${da} sind echt`);
});

test('Echt heißt: Ausgerollt wächst sie. Verkappte Zahlen und Leerläufe fallen durch', () => { const lib = new Library(), d = (w, nodes, t = [0]) => ({ t, rt: 0, w, nodes }); for (const [x, soll] of [[FALTEN, true], [d(4, [[SIN, 0]]), true], [d(2, [[K, 0.16], [MUL, 0, 2]]), false], [d(5, [[ABS, 0]]), false], [d(3, [[K, 1.5], [ADD, 0, 2]]), false], [d(3, [[SIN, 1], [ADD, 0, 3]], [0, 0]), false], [d(3, [[MUL, 1, 2], [SIN, 3], [ADD, 0, 4]], [0, 0]), true], [d(3, [[MUL, 0, 1]], [0, 0]), false], [d(3, [[SUB, 0, 1]], [0, 0]), false], [d(2, [[OP.mix, 0, 1, 2]], [0, 0, 0]), false], [d(3, [[MUL, 0, 0], [SUB, 3, 1]], [0, 0]), true], [d(3, [[DIV, 1, 0]], [0, 0]), true]]) assert.equal(echt(x, lib), soll, lies(x, lib)); });

test('Zehntausend Kinder: Alle sind wohlgeformt, bleiben in den Grenzen, und keine geliehene Funktion bleibt liegen', () => {
  const w = new OwnWorld(ANCESTORS.welt), r = rng(12), lib = w.lib, W = new Spielwiese({ rnd: r, lib }), P = w.arten.filter((a) => a.p?.nodes?.length > 5).slice(0, 20).map((a) => a.g || a.p), n0 = lib.size; W.anteil = () => 1; let n = 0, behalten = 0, rufe = 0; const V = new Machine(); for (let i = 0; i < 10000; i++) { const k = Math.floor(r() * P.length), x = W.kind(P[k], 120, 'probe'); if (!x) continue; n++; if (!x.leih) rufe++; assert.equal(check(x.p, lib), null); assert.ok(x.p.nodes.length <= 125); const c = canon(x.p, lib); if (c) { assert.ok(c.nodes.length <= MAX_FLAT); if (i % 10 === 0) { V.load(c); const O = new Float64Array(c.sig.out.length + c.sig.mem), ein = c.sig.in.map((s) => s.lo + (s.hi - s.lo) * r()); if (!c.sig.in.some((s) => s.t)) { V.run(ein, new Float64Array(c.sig.mem), O); assert.ok(O.every(Number.isFinite)); } ranges(c); } } if (c && r() < 0.02) { W.urteil(x, true, 0.1, 'probe', 'Schule'); behalten += x.leih ? 1 : 0; if (r() < 0.3) P[k] = x.p; } else if (r() < 0.5) W.urteil(x, false, 0, 'probe'); else W.verwirf(x); }
  assert.ok(n > 5000, `${n} Kinder`); assert.ok(rufe > 200, `${rufe} Anwendungen bewährter Funktionen`); assert.equal([...lib.values()].filter((d) => d.leih).length, 0); assert.equal(lib.size, n0 + behalten); assert.equal(lib.schleifen.length, behalten); assert.ok(lib.schleifen.every((d) => /^[a-z]{5,12}$/.test(d.name))); assert.equal(new Set([...lib.values()].map((d) => d.name)).size, lib.size);
});

test('Ohne Beleg bleibt nichts: Nur wer seine Mutter übertrifft, darf bleiben; lohnt es sich nicht, wird kaum noch gespielt', () => {
  const lib = new Library(), W = new Spielwiese({ rnd: rng(2), lib }); assert.equal(W.taugt({ note: 1 }, { note: 1 }), false); assert.equal(W.taugt({ note: 1.1 }, { note: 1 }), true); const a0 = W.anteil('form'); for (let i = 0; i < 600; i++) W.daneben(0.1, 'form'); for (let i = 0; i < 200; i++) W.urteil({ ruf: 0, leih: 0 }, false, 0, 'form'); assert.ok(W.anteil('form') <= 0.011, `${W.anteil('form')}`); assert.equal(W.anteil('klang'), a0, 'jeder Bereich zählt für sich'); for (let i = 0; i < 600; i++) W.daneben(0.05, 'klang'); for (let i = 0; i < 200; i++) W.urteil({ ruf: 0, leih: 0 }, true, 0.3, 'klang'); assert.ok(W.anteil('klang') > 0.2, 'und wo es sich lohnt, öfter');
});

test('In der Suche: gleicher Aufwand, die Sammlung bleibt heil, alles übersteht Speichern und Vergessen', () => {
  const lib = new Library(), S0 = ANCESTORS.selbst, g = new Genesis({ rnd: rng(77), lib, mut: canon(parse(S0.mut, MUTATOR)), core: S0.core }), S = new Studio({ genesis: g, amp: 620, sinn: new Schoenheit(), nur: ['form'] }); g.spielwiese.anteil = () => 0.4; S.sow(); const q = S.dom.form.schools[0], e0 = q.pop.evals; for (const _ of g.work(q.pop, 700, [q.pop])); assert.ok(Math.abs(q.pop.evals - e0 - 700) <= 1, 'jede Schleife kostet eine gewöhnliche Messung'); const mit = q.pop.list.filter((e) => e.p.nodes.some((n) => lib.get(n[0])?.w)); assert.ok(mit.length > 0, `${lib.schleifen.length} Schleifen`); for (const e of mit) assert.ok(canon(e.p, lib).nodes.length <= S.dom.form.area.max, 'ausgerollt nicht länger als ein gewöhnliches Programm'); assert.equal([...lib.values()].filter((d) => d.leih).length, 0);
  lib.forget(q.pop.list.map((e) => e.p), 1); for (const e of q.pop.list) { for (const n of e.p.nodes) if (n[0] >= LIB) assert.ok(lib.get(n[0]), 'Gebrauchtes wird nicht vergessen'); assert.equal(canon(e.p, lib).hash, e.h); } const L2 = Library.fromJSON(JSON.parse(JSON.stringify(lib.toJSON()))); for (const e of mit) { const p = fromJSON(JSON.parse(JSON.stringify([e.p.nodes, e.p.outs])), e.p.sig, L2, 200) || e.p; assert.equal(canon(p, L2).hash, e.h); } void size; void num; void breed; void seedMutator; void DIV;
});
