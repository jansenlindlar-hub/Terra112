// Was auf einem Telefon den Speicher schont und nach einem Absturz weiterhilft: feste Sätze, einzelne Möbelbilder, die gemerkte Stelle unter der Erde, der frische Lernfaden.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const APP = new URL('../../app/', import.meta.url), da = (p) => fs.existsSync(new URL(p, APP)), lager = new Map();
globalThis.localStorage ??= { getItem: (k) => lager.get(k) ?? null, setItem: (k, v) => { lager.set(k, String(v)); }, removeItem: (k) => { lager.delete(k); } };
globalThis.document ??= { createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, addEventListener() {}, getContext: () => null }), head: { append() {} }, body: { append() {}, dataset: {} }, documentElement: { style: { setProperty() {} } }, addEventListener() {}, querySelector: () => null, getElementById: () => null };

test('Jeder feststehende Satz der Tiefe liegt gesprochen bereit', async () => {
  const { FEST, streu } = await import(new URL('src/stimme/fest.js', APP)), { Stimme } = await import(new URL('src/stimme/stimme.js', APP)), { sag } = await import(new URL('src/features/genesis/geschichten.js', APP)); await import(new URL('src/features/genesis/unten/worte.js', APP));
  const S = new Stimme({ scape: null, base: 'x:/' }), tief = (l, leise) => { const q = S.profil({ a: 77, g: 1, s: 0 }, l, { fluestern: leise, tief: leise ? 0 : 0.55 }); if (!leise) { q.hoehe = 0.72; q.tempo = 1.02; } return q; }, war = new Set();
  for (const f of FEST) assert.ok(da(`assets/library/stimme/fest/${f}.mp3`), f);
  for (const l of ['de', 'en']) { const alle = (k, q) => { for (let i = 0; i < 6; i++) { const f = streu(S._schluessel(sag(k, {}, l, i), q)); assert.ok(FEST.has(f), `${k} ${l} ${i}`); war.add(f); } }; for (const k of ['e_korb1', 'e_korb2', 'e_korb3', 'e_ohne', 'e_getan', 'e_verrat']) alle(k, tief(l, true)); for (const k of ['e_gruss', 'e_gefangen', 'e_geh', 'e_lauf', 'e_wahl', 'x_tor', 'x_siegel', 'x_rat']) alle(k, tief(l, false)); for (const n of [1, 3, 5, 7, 8, 9]) alle(`p${n}`, S.profil({ a: 3 + n * 7, g: n === 2 || n === 8 ? 0 : 1, s: -0.6 }, l, { laune: 'traurig' })); }
  assert.equal(war.size, FEST.size);
});

test('Jedes Möbelbild gibt es auch einzeln', () => {
  const m = JSON.parse(fs.readFileSync(new URL('assets/library/unten/manifest.json', APP))).items.find((i) => i.id === 'moebel'); assert.equal(m.meta.teile, 1); for (const q of 'cfh') for (let i = 0; i < m.meta.lagen; i++) assert.ok(da(`assets/library/unten/moebel/${q}-${String(i).padStart(2, '0')}.webp`), `${q} ${i}`);
});

test('Die Stelle unter der Erde: geprüft, vom Zettel vor dem Spielstand, Unsinn fliegt raus', async () => {
  const { pruefeOrt, liesOrt } = await import(new URL('src/features/genesis/unten/tiefe.js', APP)), o = { o: 'o2', tx: 67.6, tz: -2336.8, w: null, e: 1, x: 99.1, z: -2336.2, b: 1.48, s: [67.6, -2336.8], n: 1 };
  assert.deepEqual(pruefeOrt(o), o); for (const x of [null, 7, {}, { ...o, x: NaN }, { ...o, x: 1e9 }, { ...o, e: 3 }, { ...o, s: [1] }, { ...o, s: null }, { ...o, b: 'x' }]) assert.equal(pruefeOrt(x), undefined); assert.equal(pruefeOrt({ ...o, w: 'w12' }).w, 'w12'); assert.equal(pruefeOrt({ ...o, w: '../x' }).w, null); assert.equal(pruefeOrt({ ...o, n: 99 }).n, 9);
  localStorage.setItem('terra.tiefort', JSON.stringify({ ...o, x: 50 })); assert.equal(liesOrt(o).x, 50); localStorage.setItem('terra.tiefort', '{kaputt'); assert.equal(liesOrt(o).x, 99.1); localStorage.removeItem('terra.tiefort'); assert.equal(liesOrt(undefined), undefined);
});

test('Unter der Erde ruht der Lernfaden, danach macht er mit seinem Stand weiter; Reaktionen gehen nicht verloren', async () => {
  const { Evolution } = await import(new URL('src/evolve/index.js', APP)), mem = new Map(), store = { get: async (k, d) => (mem.has(k) ? structuredClone(mem.get(k)) : d), set: async (k, v) => { mem.set(k, structuredClone(v)); }, del: async (k) => mem.delete(k) }, post = [], faeden = [];
  const macher = () => { const w = { onmessage: null, postMessage(m) { post.push(m); if (m.t === 'stand') setTimeout(() => w.onmessage?.({ data: { t: 'stand', stand: { studio: 'S', regel: 'R', selbst: 'X', marke: 5 }, antwort: 1 } }), 5); }, terminate() { w.weg = true; } }; faeden.push(w); return w; };
  const E = new Evolution({ store, worker: macher }); await E.start({ level: 'low', device: 'probe' }); assert.equal(faeden.length, 1); assert.equal(E.set.share, 0.03);
  await E.tauche(true); assert.ok(faeden[0].weg); assert.equal(E.dreamer.started, false); assert.equal(E.reaktion([{ k: 'szene', id: 'a', r: 1 }]), true); E._run(); assert.equal(faeden.length, 1);
  post.length = 0; await E.tauche(false); assert.equal(faeden.length, 2); const los = post.find((m) => m.t === 'start'); assert.equal(los.stand.marke, 5); assert.equal(los.share, 0.03); assert.deepEqual(post.find((m) => m.t === 'reaktion').L, [{ k: 'szene', id: 'a', r: 1 }]);
  E.dreamer.stop(); E.umbau?.halt?.(true);
});

test('Ein dauerhaft hoher Lernanteil aus 0.17.1 wird zurückgenommen', async () => {
  const { Evolution } = await import(new URL('src/evolve/index.js', APP)), E = new Evolution({ store: null, worker: false }); E._restore({ set: { enabled: true, writing: true, share: 0.22 } }, Date.now()); assert.equal(E.set.share, 0.03); E._restore({ set: { enabled: true, writing: true, share: 0.05 } }, Date.now()); assert.equal(E.set.share, 0.05);
});
