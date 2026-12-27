// Fehlt Leistung, gibt zuerst Unscheinbares und Fernes nach, dann die Auflösung – beim Regler der App (core/quality.js) wie bei dem von GENESIS (evolve/steer.js).
//   node --test tools/test/entlastung.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.devicePixelRatio = 3;
const { ResolutionGovernor, TIERS, TOUCH_HIGH, ZUERST } = await import('../../app/src/core/quality.js'), { Steer } = await import('../../app/src/evolve/steer.js'), { Knobs } = await import('../../app/src/core/knobs.js');
const lauf = (g, ms, zeit) => { const V = []; for (let t = 0; t < zeit; t += ms) { const r0 = g.ratio, f0 = g.fern; if (g.sample(ms) !== null) V.push(f0 !== g.fern ? 'fern' : g.ratio < r0 ? 'gröber' : 'feiner'); } return V; };

test('App-Regler: erst dreimal Fernes, dann erst Auflösung; zurück umgekehrt, und am Ende ist alles wieder da', () => {
  for (const T of [TOUCH_HIGH, TIERS.medium, TIERS.high]) {
    const g = new ResolutionGovernor(T); g.setTier(T, true); const V = lauf(g, 30, 20000); assert.deepEqual(V.slice(0, 3), ['fern', 'fern', 'fern']); assert.ok(V.slice(3).length && V.slice(3).every((v) => v === 'gröber')); assert.equal(g.ratio, g.min); assert.equal(g.fern, 0);
    const Z = lauf(g, 16.7, 900000); assert.deepEqual(Z.slice(-3), ['fern', 'fern', 'fern']); assert.ok(Z.slice(0, -3).every((v) => v === 'feiner')); assert.equal(g.ratio, g.max); assert.equal(g.fern, 1);
  }
});
test('App-Regler: Eine kurze Schwäche kostet keine Schärfe', () => { const g = new ResolutionGovernor(TOUCH_HIGH); g.setTier(TOUCH_HIGH, true); lauf(g, 27, 1500); assert.equal(g.ratio, g.max); assert.ok(g.fern < 1); });

/** Die Schrauben, wie sie core/knobs.js auf einem iPhone 13 anbietet, ohne Browser */
function schrauben() {
  const clouds = { options: { steps: 30, light: 4, scale: 0.32 } }, engine = { level: 'high', tierId: 'medium', tier: TOUCH_HIGH, usePost: true, clouds, governor: new ResolutionGovernor(TOUCH_HIGH), post: { setScale() {}, m: { ssao: { defines: { AO_N: 8 } }, ssr: { defines: { SSR_N: 18 } } }, setAoSamples(n) { this.m.ssao.defines.AO_N = n; }, setSsrSteps(n) { this.m.ssr.defines.SSR_N = n; } } };
  engine.governor.setTier(TOUCH_HIGH, true); const zahl = (n) => ({ count: n, setCount(v) { this.count = v; } }); return new Knobs({ engine, traffic: zahl(64), people: zahl(10) });
}
test('GENESIS: Sinkt der Pegel, bleibt die Auflösung voll, bis alles aus ZUERST an seiner Schwelle ist', () => {
  const S = new Steer({ knobs: schrauben(), regler: null, lerner: null }), k = (id) => S.k.find((x) => x.id === id); assert.ok(k('inner') && k('flora') && k('shadow.every')); let gefallen = false;
  for (let l = 1; l >= 0; l -= 0.02) { S.plan(l, true); const I = k('inner').want; if (I < 0.999) { gefallen = true; for (const x of S.k) if (x.id in ZUERST) assert.ok(x.want <= ZUERST[x.id] + 1e-6, `${x.id} steht noch bei ${x.want.toFixed(2)}, die Auflösung schon bei ${I.toFixed(2)} (Pegel ${l.toFixed(2)})`); } }
  assert.ok(gefallen, 'die Auflösung gibt am Ende auch nach'); S.plan(1, true); for (const x of S.k) assert.ok(x.want > 0.999, x.id);
});
test('GENESIS: Der Pegel trifft die erlaubte Last, und kleinerer Pegel heißt nie mehr Last', () => {
  const S = new Steer({ knobs: schrauben(), regler: null, lerner: null }); let vor = Infinity; for (let l = 1; l > 0.02; l -= 0.01) { S.plan(l, true); const s = S.k.reduce((a, x) => a + x.a * x.want, 0); assert.ok(Math.abs(s - l * S.spanAll) < 0.004 * S.spanAll, `Pegel ${l.toFixed(2)}: ${s} statt ${l * S.spanAll}`); assert.ok(s <= vor + 1e-9); vor = s; }
});
test('Schrauben ohne Vorrang verhalten sich wie zuvor: alle geben gemeinsam nach', () => { const K = { list: () => ['a', 'b', 'c'].map((id) => ({ id, type: 'float', min: 0, max: 1, step: 0.01, value: 1, weight: 0.3, smooth: true, cost: 'gpu' })), set() {}, get: () => 1 }, S = new Steer({ knobs: K, regler: null, lerner: null }); S.plan(0.5, true); const [a, b, c] = S.k.map((x) => x.want); assert.ok(Math.abs(a - b) < 1e-6 && Math.abs(b - c) < 1e-6 && a < 0.7 && a > 0.3); });
test('GENESIS: Dauernd acht Bilder je Sekunde sind Überlast, ein einzelner Riese ist keine', async () => {
  const { programs } = await import('../evolve/bench.mjs'); const fahre = (zeit, laedt = false) => { const K = schrauben(), S = new Steer({ knobs: K, ...programs('vorfahr') }); S.jump(S.levelOf()); const l0 = S.level; let t = 0, i = 0; while (t < 25000) { const ms = zeit(S.levelOf(), i++); S.frame({ ms, visible: true, moving: true, calm: false, scene: 'country', loading: laedt }); t += ms; } return [l0, S.levelOf(), K.get('inner')]; };
  const [a0, a1, inner] = fahre((l) => 60 + 90 * l); assert.ok(a1 < a0 * 0.45, `überlastet: Pegel ${a0.toFixed(2)} → ${a1.toFixed(2)}`); assert.ok(inner < TOUCH_HIGH.inner, 'auch die Auflösung gibt nach');
  const [b0, b1] = fahre((l) => 320 + 60 * l); assert.ok(b1 < b0 * 0.45, `noch langsamer: Pegel ${b0.toFixed(2)} → ${b1.toFixed(2)}`);
  const [d0, d1] = fahre((l) => 120 + 160 * l, true); assert.ok(d1 < d0 * 0.6, `auch beim Laden: Pegel ${d0.toFixed(2)} → ${d1.toFixed(2)}`); const [e0, e1] = fahre((l) => 260 + 90 * l, true); assert.ok(e1 < e0 * 0.6, `beim Laden, unter vier Bildern: Pegel ${e0.toFixed(2)} → ${e1.toFixed(2)}`);
  const [c0, c1] = fahre((_, i) => (i % 50 === 49 ? 160 : 16.7)); assert.ok(c1 >= c0 - 0.02, `einzelne Riesen: Pegel ${c0.toFixed(2)} → ${c1.toFixed(2)}`);
});
test('GENESIS: Nach zähem Laden ist die volle Stufe bald wieder da, und eine Sekunde Stocken kostet nichts', async () => {
  const { programs } = await import('../evolve/bench.mjs'); for (const [dauer, ms, laedt, in_] of [[6000, 80, true, 30], [6000, 45, true, 40], [1000, 100, false, 6]]) {
    const S = new Steer({ knobs: schrauben(), ...programs('vorfahr') }); S.jump(S.levelOf()); let t = 0; const fahre = (m, z, x) => { for (const e = t + z; t < e; t += m) S.frame({ ms: m, visible: true, moving: t % 9000 < 6000, calm: t % 9000 >= 6000, scene: 'country', loading: x }); };
    fahre(16.7, 60000, false); const vor = S.levelOf(); fahre(ms, dauer, laedt); fahre(16.7, in_ * 1000, false); assert.ok(S.levelOf() > vor - 0.12, `${dauer / 1000} s zu ${ms} ms: Pegel ${vor.toFixed(2)}, ${in_} s danach ${S.levelOf().toFixed(2)}`);
  }
});
