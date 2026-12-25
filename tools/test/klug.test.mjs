// Der Suchkern mit Warteliste (evolve/genesis.js): bleibt in seinen Grenzen, und bringt bei gleichem Aufwand mehr.
//   node --test tools/test/klug.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { lauf, zuwachs } from '../evolve/klug.mjs';
import { rng } from '../../app/src/core/math.js';
import { LIB } from '../../app/src/evolve/lang.js';
import { Genesis } from '../../app/src/evolve/genesis.js';
import { Library } from '../../app/src/evolve/library.js';
import { Self } from '../../app/src/evolve/self.js';
import { Schoenheit } from '../../app/src/evolve/schoenheit.js';
import { Studio } from '../../app/src/evolve/studio.js';
import HIRN from '../../app/src/evolve/hirn_start.js';

const AN = (g) => { g.klug = true; }, AUS = (g) => { g.klug = false; };

test('Warteliste: höchstens 24 je Sammlung, niemand mit geliehener Funktion, keiner wird zweimal gebaut, gleiche Startzahl gibt gleiches Ergebnis', () => {
  const a = lauf('form', 5, 260, AN), b = lauf('form', 5, 260, AN); assert.deepEqual(a.nachher, b.nachher); let warten = 0; for (const p of a.P) { assert.ok((p.warten?.length || 0) <= 24); warten += p.warten?.length || 0; for (const x of p.warten || []) { assert.ok(!x.sw); assert.ok(Number.isFinite(x.v)); } assert.equal(new Set(p.list.map((e) => e.h)).size, p.list.length); } assert.ok(warten > 20);
  const c = lauf('form', 5, 260, AUS); assert.ok(c.P.every((p) => !p.warten), 'ausgeschaltet gibt es keine Warteliste'); const je = (x) => x.G.reduce((s, g) => s + g.births, 0) / x.G.reduce((s, g) => s + g.evals, 0); assert.ok(je(a) < je(c) * 0.65, `${je(a)} Geburten je Messung statt ${je(c)}`); assert.ok(a.messungen > c.messungen);
});

test('Wer wartet, dessen Bausteine können inzwischen vergessen sein: Dann verfällt er, statt etwas Kaputtes zu bauen', () => {
  const a = lauf('koerper', 3, 120, AN), g = a.G[0], p = a.P.find((q) => q.warten?.length > 3), x = p.warten[p.warten.length - 1]; assert.ok(g._heil(x.kid)); assert.equal(g._heil({ nodes: [[LIB + 777777, 0]] }), false); x.kid = { ...x.kid, nodes: [...x.kid.nodes, [LIB + 777777, 0]] }; x.v = 99; x.wann = p.evals; const n = g._best(p, a.P, 1); assert.ok(n && n !== x); assert.ok(!p.warten.includes(x));
});

test('Eine junge Sammlung klettert noch: Dort sucht der Kern genau wie zuvor, erst danach in die Breite', () => {
  const vonNull = (klug) => { const rnd = rng(7), lib = new Library(), g = new Genesis({ rnd, lib, ...new Self({ rnd, lib }).version }), S = new Studio({ genesis: g, amp: 620, sinn: new Schoenheit(), hirn: HIRN }); g.klug = klug; S.sow(); const { pop } = S.dom.koerper.schools[0]; assert.ok(pop.hirn.reif); for (const _ of g.work(pop, 150, [pop])); return { g, pop }; }, a = vonNull(true), b = vonNull(false);
  assert.ok(a.pop.list.length > 20); assert.deepEqual(a.pop.list.map((e) => e.h), b.pop.list.map((e) => e.h)); assert.ok(!a.pop.warten); a.pop.evals = b.pop.evals = 1e5; for (const x of [a, b]) for (const _ of x.g.work(x.pop, 20, [x.pop])); assert.ok(a.pop.warten.length > 0 && !b.pop.warten);
});

test('Bei gleichem Aufwand kommt mehr Gutes heraus als mit dem Kern ohne Warteliste', (t) => {
  const L = []; for (const [id, saat] of [['form', 11], ['form', 12], ['koerper', 13], ['wesen', 14], ['wesen', 15], ['bauwerk', 16], ['mensch', 17], ['gebilde', 18]]) L.push(Math.log(zuwachs(lauf(id, saat, 420, AUS), lauf(id, saat, 420, AN)))); const m = Math.exp(L.reduce((a, b) => a + b, 0) / L.length); t.diagnostic(`Zuwachs an Gutem ×${m.toFixed(3)}, ${L.filter((x) => x > 0).length} von ${L.length} Paaren gewonnen`); assert.ok(m > 1.02, String(m));
});
