// Prüft die Geräusche der Orte (features/genesis/musik/ortsklang.js): dass jede Quelle ihre Aufnahmen hat, läuft, solange sie gerufen wird,
// und danach nichts zurücklässt; dass höchstens sechs klingen und die nächsten gewinnen; dass Arbeit Pausen macht und Wasser nicht.
//
// Aufruf: node --test tools/test/ortsklang.test.mjs. Tonknoten und Bibliothek sind nachgebaut (tonknoten.mjs), gehört wird hier nichts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Aufnahmen } from '../../app/src/features/genesis/musik/aufnahmen.js';
import { ORTSKLANG, Ortsklang } from '../../app/src/features/genesis/musik/ortsklang.js';
import { Werkbank } from '../../app/src/features/genesis/musik/werkbank.js';
import { Kontext, Stiller, VERZEICHNIS, bibliothek, scape, warte } from './tonknoten.mjs';

globalThis.OfflineAudioContext = Stiller; console.info = () => {};
const NAMEN = ['kanal', 'quelle', 'sickern', 'muehlrad', 'werft', 'hafen', 'steinbruch', 'brunnen_leer', 'laufbrunnen', 'trinken', 'schacht', 'riff', 'tangfeld'];
/** Eine Welt mit Hörer im Ursprung. Die Uhr des Kontexts stellt die Prüfung selbst, und den Takt der Quellen gibt sie auch */
async function welt(t, o) { const c = new Kontext(48000, { mit: true }), s = { ...scape(c), kopf: [0, 1.7, 0] }; s.leiser = c.createGain(); s.leiser.connect(c.destination); const b = new Werkbank(c, { aufnahmen: new Aufnahmen(c, bibliothek(o)) }); b.raum = async () => c.createBuffer(2, 4800, 48000); const O = new Ortsklang(s, b); t.after(() => { O.ende(); b.ende(); }); return { c, s, b, O }; }
/** Lässt sek Sekunden vergehen; rufe() steht für ein Bild des Spiels */
async function lauf({ c, O }, sek, rufe = () => {}, schritt = 0.2) { for (let z = 0; z < sek - 1e-9; z += schritt) { rufe(); O._takt(); c.weiter(schritt); if (O._n = (O._n || 0) + 1, O._n % 5 === 0) await warte(0); } }
const holen = async (W, namen) => { await W.b.A.bereit(); for (const n of namen) { const E = ORTSKLANG[n]; for (const k of [...E.L, ...(E.bett || []).map((x) => x[0])]) { W.O.klang(k); await warte(0); } } for (let i = 0; i < 200 && W.b.A.offen; i++) await warte(2); await warte(5); };

test('Jede Quelle, die eine Welt braucht, ist da, und jede hat ihre Aufnahmen', () => {
  assert.deepEqual(Object.keys(ORTSKLANG).sort(), [...NAMEN].sort()); const da = new Map(VERZEICHNIS.items.flatMap((e) => (e.meta.namen || []).map((n, i) => [n, e.meta.toene[i]]))); for (const [n, E] of Object.entries(ORTSKLANG)) { for (const k of E.L) assert.ok(da.has(k), `${n}: ${k} fehlt in der Bibliothek`); for (const [k] of E.bett || []) { const T = da.get(k); assert.ok(T && T[6] > T[5] + 4, `${n}: ${k} hat keine Schleife`); } assert.ok(E.weit > E.nah * 4 && E.nah > 0 && E.hall >= 0 && E.hall <= 1, n); }
});

test('Eine Quelle läuft, solange sie gerufen wird, blendet dann aus und lässt nichts zurück', async (t) => {
  const W = await welt(t); await holen(W, NAMEN); W.s.unterWasser = false; const vor = W.c.haengend; for (const n of NAMEN) {
    W.s.unterWasser = !!ORTSKLANG[n].unten; const erst = W.c.schrieb.length; let klingt = false; await lauf(W, 12, () => { klingt = W.O.dauer(n, 3, 1, 0, 0.9); }); assert.equal(klingt, true, `${n} klingt nicht`); assert.ok(W.c.schrieb.length > erst, n); assert.ok(W.c.schrieb.slice(erst).every((q) => q.art === 'puffer'), `${n}: gerechnete Schwingungen`);
    if (ORTSKLANG[n].bett) assert.equal(W.c.schrieb.slice(erst).filter((q) => q.loop).length, ORTSKLANG[n].bett.length, `${n}: Das Bett wird mehr als einmal gestartet`); const L = W.O.Q[0].L; assert.ok(L.ein.gain.value > 0.5, `${n}: ${L.ein.gain.value}`); await lauf(W, 0.8); assert.equal(L.ein.gain.value, 0, `${n} blendet nicht aus`); await lauf(W, 9); assert.equal(W.O.Q.length, 0, n); assert.equal(W.O.R.size, 0, `${n}: Der Raum bleibt stehen`); assert.equal(W.O.uhr, null, `${n}: Der Takt läuft weiter`); assert.equal(W.c.Q.size, 0, `${n}: ${W.c.Q.size} Klänge laufen weiter`); assert.ok(W.c.haengend <= vor, `${n}: ${W.c.haengend} Knoten statt ${vor}`); }
});

test('Höchstens sechs zugleich, die nächsten gewinnen, und zwei gleich ferne streiten nicht', async (t) => {
  const W = await welt(t); await holen(W, ['kanal', 'werft', 'hafen']); const L = Array.from({ length: 11 }, (_, i) => [['werft', 'hafen'][i % 2], 6 + i * 6, 1, i % 3]), rufe = () => { for (const q of L) W.O.dauer(...q); }, an = () => W.O.Q.filter((q) => q.L && !q.L.geht).map((q) => q.x).sort((a, b) => a - b); let hoechst = 0; await lauf(W, 4, () => { rufe(); hoechst = Math.max(hoechst, W.O.Q.filter((q) => q.L).length); }); assert.deepEqual(an(), [6, 12, 18, 24, 30, 36]); W.s.kopf = [66, 1.7, 0]; await lauf(W, 6, () => { rufe(); hoechst = Math.max(hoechst, W.O.Q.filter((q) => q.L).length); }); assert.deepEqual(an(), [36, 42, 48, 54, 60, 66]); assert.equal(hoechst, 6);
  // Der Hörer pendelt genau zwischen zwei Quellen: Wer klingt, bleibt
  let wechsel = 0, war = ''; for (let i = 0; i < 40; i++) { W.s.kopf = [36 + (i % 2 ? 0.4 : -0.4), 1.7, 0]; await lauf(W, 0.2, rufe); const j = an().join(); if (war && j !== war && i > 12) wechsel++; war = j; } assert.equal(wechsel, 0);
  // Zwei Rufe an fast derselben Stelle meinen dieselbe Quelle, und eine wandernde bleibt eine
  const V = await welt(t); await holen(V, ['kanal']); let x = 0; await lauf(V, 4, () => { V.O.dauer('kanal', x, 0, 5, 1); V.O.dauer('kanal', x + 1, 0, 5, 1); x += 0.8; }); assert.equal(V.O.Q.length, 1); assert.ok(Math.abs(V.O.Q[0].x - x) < 2);
});

test('Unter Wasser, in der Tiefe, oben: Jede Quelle nimmt den Weg, den der Schall nähme', async (t) => {
  const W = await welt(t), { O, s, c } = W; await holen(W, ['riff', 'kanal', 'quelle']); await lauf(W, 2, () => O.dauer('riff', 2, -3, 0, 1)); assert.ok(!O.Q.some((q) => q.L), 'Das Riff ist an der Luft zu hören'); s.unterWasser = true; await lauf(W, 2, () => { O.dauer('riff', 2, -3, 0, 1); O.dauer('kanal', 2, 1, 0, 1); }); const riff = O.Q.find((q) => q.name === 'riff').L, kanal = O.Q.find((q) => q.name === 'kanal').L; assert.ok(riff.p.nach.has(s.leiser), 'Das Riff geht durch den Wasserfilter'); assert.ok(kanal.p.nach.has(s.master) && kanal.ein.gain.value < 0.5, 'Oben bleibt unter Wasser laut');
  s.unterWasser = false; await lauf(W, 4, () => O.dauer('quelle', 3, 0, 0, 1)); const alt = O.Q.find((q) => q.name === 'quelle').L; assert.equal(alt.Z.wo, 'oben'); assert.equal(O.R.size, 1); s.unten = { an: true, innen: c.createGain(), hall: { ein: c.createGain() } }; await lauf(W, 4, () => O.dauer('quelle', 3, 0, 0, 1)); const neu = O.Q.find((q) => q.name === 'quelle').L; assert.ok(neu !== alt && neu.p.nach.has(s.unten.innen) && neu.nass.nach.has(s.unten.hall.ein), 'In der Tiefe klingt es noch wie oben'); void c;
});

test('Arbeit macht Pausen, das Mühlrad folgt dem Wasser, Tropfen fallen unregelmäßig', async (t) => {
  const W = await welt(t); await holen(W, ['werft', 'steinbruch', 'muehlrad', 'sickern', 'brunnen_leer']); const spiele = async (n, sek, v) => { const ab = W.c.schrieb.length; await lauf(W, sek, () => W.O.dauer(n, 4, 1, 0, v)); const T = W.c.schrieb.slice(ab).filter((q) => !q.loop).map((q) => q.t0).sort((a, b) => a - b); await lauf(W, 9); return { n: T.length, d: T.slice(1).map((x, i) => x - T[i]) }; }, mitte = (L) => [...L].sort((a, b) => a - b)[L.length >> 1];
  for (const n of ['werft', 'steinbruch']) { const { n: z, d } = await spiele(n, 120, 1); assert.ok(z > 60 && z < 260, `${n}: ${z} Schläge in zwei Minuten`); assert.ok(d.filter((x) => x > 1).length >= 6, `${n}: keine Pausen`); assert.ok(d.every((x) => x > 0.2 || x < 0.01), `${n}: zwei Hände zugleich`); t.diagnostic(`${n}: ${z} Schläge in 120 s, ${d.filter((x) => x > 1).length} Pausen`); }
  const lang = await spiele('muehlrad', 30, 0.2), voll = await spiele('muehlrad', 30, 1); assert.ok(voll.n > 1.8 * lang.n, `${lang.n} → ${voll.n}`); const tr = await spiele('sickern', 60, 1), m = tr.d.reduce((a, b) => a + b, 0) / tr.d.length; assert.ok(tr.n > 25 && tr.n < 90 && Math.max(...tr.d) > 1.6 * mitte(tr.d) && m > 0.5, `${tr.n} Tropfen`); const br = await spiele('brunnen_leer', 90, 1); assert.ok(br.n >= 8 && br.n <= 18, `${br.n}`);
});

test('Das Tier zieht und schluckt im Wechsel, und die Zisterne füllt sich erst danach und klingt dabei immer höher', async (t) => {
  const W = await welt(t); await holen(W, ['trinken']); const ab = W.c.schrieb.length; await lauf(W, 14, () => W.O.dauer('trinken', 6, 2, 0, 1)); const S = W.c.schrieb.slice(ab), T = S.filter((q) => !q.loop).sort((a, b) => a.t0 - b.t0), B = S.filter((q) => q.loop).sort((a, b) => a.t0 - b.t0), lang = (q) => q.buffer.duration > 1.5; assert.ok(T.length >= 5 && T.length <= 8, `${T.length} Züge und Schlucke in 14 s`);
  T.forEach((q, i) => assert.equal(lang(q), i % 2 === 0, `Nummer ${i} ist an der falschen Stelle`)); for (let i = 1; i < T.length; i++) assert.ok(T[i].t0 - T[i - 1].t0 > (i % 2 ? 2.5 : 0.8), 'Es trinkt hastig'); assert.equal(B.length, 2); assert.ok(B[0].t0 - T[0].t0 > 1, 'Die Zisterne füllt sich, bevor es trinkt'); for (const q of B) assert.ok(q.playbackRate.value > 1.15, `Der Ton der Zisterne steigt nicht: ${q.playbackRate.value}`);
  // Spielt daneben ein Orchester, wird der Platz knapp. Wer klingt, behält seine Aufnahmen: Kein Zug und kein Schluck fällt aus
  await lauf(W, 9); const ab2 = W.c.schrieb.length; let k = 0; await lauf(W, 40, () => { W.O.dauer('trinken', 6, 2, 0, 1); for (let i = 0; i < 6; i++, k++) W.b.ton(['geigen', 'celli', 'chor', 'horn', 'bratschen', 'orgel', 'tremolo'][k % 7], 40 + (k * 5) % 41, k % 3).catch(() => {}); }); const Z = W.c.schrieb.slice(ab2).filter((q) => !q.loop).sort((a, b) => a.t0 - b.t0), luecke = Math.max(...Z.slice(1).map((q, i) => q.t0 - Z[i].t0)); assert.ok(k > 1000 && W.b.bytes < 46e6 && luecke < 3.6, `${luecke.toFixed(1)} s ohne Zug und Schluck, ${(W.b.bytes / 1e6).toFixed(0)} MB`);
});

test('Der Zug aus dem Schacht: zwei Winde schwanken in Stärke und Höhe, Stöße kommen in Abständen, es ächzt selten, und man hört ihn auf fünfzig Meter', async (t) => {
  const W = await welt(t); await holen(W, ['schacht']); const ab = W.c.schrieb.length; await lauf(W, 180, () => W.O.dauer('schacht', 50, 0, 0, 1)); const S = W.c.schrieb.slice(ab), B = S.filter((q) => q.loop), T = S.filter((q) => !q.loop).sort((a, b) => a.t0 - b.t0), L = W.O.Q[0].L; assert.equal(B.length, 2); assert.ok(L.ein.gain.value > 0.4 && L.ein.gain.value < 1, `in 50 m ${L.ein.gain.value}`);
  for (const q of B) { const H = q.playbackRate.plan.filter(([art]) => art === '~').map((x) => 12 * Math.log2(x[1])); assert.ok(H.length > 30 && Math.max(...H) - Math.min(...H) > 1.5 && H.every((x) => Math.abs(x) <= 1.4 + 1e-9), `${H.length} Schwankungen`); } const d = T.slice(1).map((q, i) => q.t0 - T[i].t0); assert.ok(T.length > 12 && T.length < 28 && d.every((x) => x > 5.5 && x < 15.5), `${T.length} Stöße in drei Minuten`);
  const G = (n) => W.b.klangDa('ortluft', n).b, tief = [G('aechz1'), G('aechz2')], n = T.filter((q) => tief.includes(q.buffer)); assert.ok(n.length >= 1 && n.length <= T.length / 3 + 1, `${n.length} von ${T.length} ächzen`); await lauf(W, 3, () => W.O.dauer('schacht', 71, 0, 0, 1)); assert.ok(!W.O.Q[0]?.L, 'in 71 m klingt es noch');
});

test('Ein Ruckler ist keine Stille: Steht das Spiel still, klingt es weiter, und danach holt niemand Schläge nach', async (t) => {
  const W = await welt(t); await holen(W, ['kanal', 'werft']); const rufe = () => { W.O.dauer('kanal', 3, 0, 0, 1); W.O.dauer('werft', 5, 1, 0, 1); }; await lauf(W, 6, rufe); const L = W.O.Q.map((q) => q.L); assert.equal(L.length, 2); for (const pause of [0.6, 1.2, 4]) { W.c.weiter(pause); const ab = W.c.schrieb.length; W.O._takt(); assert.ok(L.every((x) => !x.geht && x.ein.gain.value > 0.5), `${pause} s Stillstand, und es verstummt`); const Z = W.c.schrieb.slice(ab).filter((q) => !q.loop).map((q) => q.t0).sort((a, b) => a - b); assert.ok(Z.filter((x) => x < W.c.t + 0.25).length <= 3, `${Z.length} Schläge auf einmal`); await lauf(W, 1, rufe); assert.deepEqual(W.O.Q.map((q) => q.L), L); }
  await lauf(W, 1); assert.ok(L.every((x) => x.geht), 'Ohne Ruf läuft es weiter');
});

test('Unsinn, fehlende Dateien und ein angehaltener Kontext richten nichts an', async (t) => {
  const W = await welt(t); for (const a of [['nichts', 0, 0, 0, 1], ['kanal', NaN, 0, 0, 1], ['kanal', 0, 0, 0, 0], ['kanal', 0, 0, 0, NaN], ['kanal', 0, 0, 0, -1], [undefined]]) assert.equal(W.O.dauer(...a), false); assert.equal(W.O.Q.length, 0); W.c.state = 'suspended'; assert.equal(W.O.dauer('kanal', 0, 0, 0, 1), false); W.c.state = 'running'; const vor = W.c.haengend;
  const V = await welt(t, { fehlt: ['ortwasser', 'ortwerk', 'ortmeer'] }); await lauf(V, 6, () => { V.O.dauer('kanal', 1, 0, 0, 1); V.O.dauer('werft', 2, 0, 0, 1); }); assert.equal(V.c.schrieb.length, 0); await lauf(V, 6); assert.equal(V.O.Q.length, 0); const U = await welt(t, { ohne: true }); await lauf(U, 2, () => U.O.dauer('hafen', 1, 0, 0, 1)); assert.equal(U.c.schrieb.length, 0); assert.ok(W.c.haengend <= vor);
  // Mitten im Klingen ist Schluss
  await holen(W, ['hafen']); await lauf(W, 3, () => W.O.dauer('hafen', 1, 0, 0, 1)); W.O.ende(); assert.equal(W.O.dauer('hafen', 1, 0, 0, 1), false); W.c.weiter(1); assert.equal(W.c.Q.size, 0); assert.ok(W.c.haengend <= vor, `${W.c.haengend} Knoten bleiben`);
});
