// Prüfungen für die Abenteuer (features/genesis/abenteuer): Anlässe, Worte, Baukasten, Dichter, Dinge und ganze Geschichten vom ersten Zeichen bis zum Ende.
//
//   node --test tools/test/abenteuer.test.mjs            (etwa eine halbe Minute)

import test from 'node:test';
import assert from 'node:assert/strict';
import { ANLAESSE, AUSSAGEN } from '../../app/src/features/genesis/abenteuer/anlaesse.js';
import { ART, SCHRITTE, bau } from '../../app/src/features/genesis/abenteuer/schritte.js';
import { WANDERER, bewerte, erfinde, folge, pruefe, wandere } from '../../app/src/features/genesis/abenteuer/dichter.js';
import { DINGE, baue } from '../../app/src/features/genesis/abenteuer/dinge.js';
import { ERINNERUNG, dinge, setz } from '../../app/src/features/genesis/abenteuer/worte.js';
import { Form } from '../../app/src/features/genesis/spiele/form.js';
import { Leben } from '../../app/src/features/genesis/leben.js';
import { GENRES } from '../../app/src/evolve/genres.js';
import { t } from '../../app/src/ui/i18n.js';
import * as THREE from '../../app/vendor/three.min.js';

const aus = (it) => { let r; do r = it.next(); while (!r.done); return r.value; }, namen = Object.keys(ANLAESSE), genres = [...new Set(Object.values(ANLAESSE).map((a) => a.g))];
/** Gerechnetes Land mit Hindernissen, so wie ein Ort es dem Dichter zeigt */
function land(saat = 1, R = 58, X = 0, Z = 0) { const h = (x, z) => 12 + 5 * Math.sin(x * 0.021 + saat) + 4 * Math.cos(z * 0.027) + 1.5 * Math.sin(x * 0.08) * Math.cos(z * 0.09), H = []; for (let i = 0; i < 26; i++) { const a = i * 2.4 + saat, l = 10 + (i * 2.1) % R; H.push(X + Math.sin(a) * l, Z + Math.cos(a) * l, 1 + (i % 4) * 0.9, 99); } const stoss = (p, r) => { let hit = false; for (let i = 0; i < H.length; i += 4) { const dx = p.x - H[i], dz = p.z - H[i + 1], l = Math.hypot(dx, dz), m = H[i + 2] + r; if (l < m && l > 1e-4) { p.x += (dx / l) * (m - l); p.z += (dz / l) * (m - l); hit = true; } } return hit; }, schiebe = (x, z) => { const p = { x, z }; stoss(p, 0.5); return p; }, welt = (x, z) => { const p = schiebe(x, z); return { ...p, y: h(p.x, p.z) }; }; return { R, h, H, stoss, schiebe, welt, frei: (x, z) => welt(X + x, Z + z), mitte: { x: X, z: Z }, herz: welt(X, Z + 14) }; }
const leute = Array.from({ length: 5 }, (_, i) => ({ i: i + 1, k: 0, freunde: [((i + 1) % 5) + 1], gegner: [] })), sucht = (g, s, mehr = {}) => aus(erfinde({ genre: [g], leute, spiel: null, war: [], andere: [], ...mehr }, land(s), { saat: s }));

// ───────────────────────────────────────────────────────────── Anlässe und Worte ──

test('jedes Genre hat mindestens zwei Anlässe, und jeder ist in beiden Sprachen vollständig', () => {
  assert.deepEqual([...genres].sort(), Object.keys(GENRES).sort()); for (const g of genres) assert.ok(Object.values(ANLAESSE).filter((a) => a.g === g).length >= 2, g);
  const V = { a: { n: 'Mira', g: 0 }, b: { n: 'Toran', g: 1 }, x: { de: 'Der verzauberte Kreis', en: 'The Enchanted Circle' } }; for (const p of namen) {
    const A = ANLAESSE[p], W = { ...V, ...dinge(A) }, L = [A.t, A.an, ...A.m, ...['s1', 's2', 's3'].flatMap((s) => A[s].map((x) => x.slice(1))), A.w.slice(1), A.f, ...A.o.flatMap((o) => [o.label, o.folge, o.danach, o.chronik])]; assert.equal(A.o.length, 2, p); assert.equal(A.m.length, 2, p); assert.equal(A.d.length, 4, p);
    for (const x of L) { assert.equal(x.length, 2, `${p}: ${x}`); for (const [i, lang] of ['de', 'en'].entries()) { const s = setz(x, W, lang); assert.ok(s.length > 1 && !/[{}]|undefined|null/.test(s), `${p} ${lang}: ${s}`); assert.ok(s.length < 260, `${p} zu lang: ${s}`); assert.ok(!(x[i].includes('{b}') && !A.b), `${p}: {b} ohne zweite Person`); } assert.notEqual(x[0], x[1], `${p}: nicht übersetzt: ${x[0]}`); } for (const o of A.o) assert.ok(o.label.every((x) => x.length <= 40), `${p}: Knopf zu lang`);
  }
  for (const L of Object.values(AUSSAGEN)) for (const x of L) for (const lang of ['de', 'en']) assert.ok(!/[{}]|undefined/.test(setz(x, V, lang)), x[0]); assert.equal(ERINNERUNG.length, 5);
});

test('jeder Anlass benutzt nur Schritte, die es gibt, und verlangt Verschiedenes', () => {
  for (const p of namen) { const A = ANLAESSE[p]; for (const s of ['s1', 's2', 's3']) { assert.ok(A[s].length, `${p} ${s}`); for (const [arten] of A[s]) for (const k of arten) assert.ok(SCHRITTE[k] && ART[k], `${p}: ${k}`); } assert.ok(['himmel', 'stille', 'dunkel', 'beben', 'erscheinung'].includes(A.w[0]), p); } for (const k of Object.keys(SCHRITTE)) { assert.notEqual(t(`abT_${k}`), `abT_${k}`, `Hinweis zu ${k} fehlt`); assert.ok(namen.some((p) => ['s1', 's2', 's3'].some((s) => ANLAESSE[p][s].some(([a]) => a.includes(k)))), `${k} kommt nie vor`); }
});

test('Dinge: jedes ist ein heiles Netz mit genau den Teilen, die es ansagt', () => {
  const da = new Set(namen.flatMap((p) => ANLAESSE[p].o.flatMap((o) => o.wandel)).filter((w) => w.startsWith('ding:')).map((w) => w.slice(5))); for (const w of da) assert.ok(DINGE[w], w); for (const was of Object.keys(DINGE)) for (const s of [1, 77]) { const F = new Form(), D = baue(F, was, 3, s, 0.6, 0.1), G = F.fertig(), T = new Set(); for (let i = 0; i < G.teil.length; i += 2) T.add(G.teil[i]); assert.deepEqual([...T].sort(), D.T.map((_, i) => 3 + i), was); for (const L of [G.position, G.normal, G.farbe]) assert.ok(L.every(Number.isFinite), was); assert.ok(F.dreiecke < 5400, `${was}: ${F.dreiecke} Dreiecke`); assert.ok(D.h > 0.5 && D.r > 0.2 && D.licht.every((l) => l[0] < D.T.length), was); assert.notEqual(t(`ab_${was}`), `ab_${was}`, was); }
});

// ────────────────────────────────────────────────────────── Baukasten und Dichter ──

test('jede Schrittart ist zu schaffen: für Ruhige, Eilige und Verträumte, auf jedem Boden', () => {
  const extra = { folgen: { n: 4 }, tragen: { n: 2 }, begleiten: { n: 2, wen: 'a' }, echo: { n: 3 }, flamme: { n: 4 }, spur: { n: 5 }, tarnen: {}, wache: { dauer: 30, stunden: 7 }, stimmen: { leute: [2, 3, 4] }, spiel: { was: 'oort1' } }; for (const k of Object.keys(SCHRITTE)) for (const nacht of k === 'folgen' ? [0, 1] : [0]) for (let s = 1; s <= 8; s++) for (const wer of Object.keys(WANDERER)) { const e = aus(wandere({ S: [{ k, s: s * 977, ...extra[k], nacht }] }, land(s), wer, s)); assert.ok(e.ok, `${k} ${wer} Saat ${s}: ${e.grund}`); assert.ok(e.t < 300 && Number.isFinite(e.weg), k); }
});

test('Dichter: findet in jedem Genre etwas Gutes, immer dasselbe bei gleicher Saat', () => {
  for (const g of genres) for (const s of [1, 2, 3]) { const E = sucht(g, s), F = sucht(g, s); assert.ok(E.g, `${g} ${s}: ${JSON.stringify(E.gruende)}`); assert.deepEqual(E.g, F.g); assert.equal(ANLAESSE[E.g.p].g, g); assert.ok(E.note > 6, `${g}: ${E.note}`); assert.ok(E.mass.t > 45 && E.mass.t < 560); assert.ok(new Set(E.g.S.map((x) => ART[x.k])).size >= 2, folge(E.g)); assert.deepEqual(pruefe(JSON.parse(JSON.stringify(E.g))), E.g); }
});

test('Dichter: wiederholt sich nicht, solange es Neues gibt, und lässt Unlösbares liegen', () => {
  const war = []; for (let i = 0; i < 2; i++) { const E = sucht('horror', 5 + i, { war }); assert.ok(!war.includes(E.g.p), E.g.p); war.push(E.g.p); } assert.ok(sucht('horror', 9, { war }).g, 'nach allen Anlässen geht es weiter'); assert.equal(sucht('eden', 1, { leute: [] }).g, null); const stumm = { ok: false }; assert.equal(bewerte({ S: [] }, { ruhig: stumm, eilig: stumm, vertraeumt: stumm }), 0);
  const allein = sucht('eis', 3, { leute: [leute[0]] }); assert.ok(!allein.g || (!ANLAESSE[allein.g.p].b && allein.g.S.every((x) => x.k !== 'stimmen')), 'ohne andere Leute keine Geschichte, die welche braucht');
});

test('gespeicherte Geschichten: Müll wird nie zu einem Abenteuer', () => {
  const g = sucht('samt', 4).g; for (const j of [null, 1, {}, { ...g, p: 'constructor' }, { ...g, p: '__proto__' }, { ...g, S: 'x' }, { ...g, S: [{ k: 'toString', slot: 's1', f: 0 }] }, { ...g, S: [] }, { ...g, a: 'x' }, { ...g, S: g.S.map((s) => ({ ...s, f: 99 })) }]) assert.equal(pruefe(j), null); const q = pruefe({ ...g, w: 1e9, S: g.S.map((s) => ({ ...s, s: 'NaN', n: 1e9 })) }); assert.ok(q.w <= q.S.length && q.S.every((s) => Number.isFinite(s.s) && s.n <= 6));
});

// ───────────────────────────────────────────────────────── Ganze Geschichten ──

const mach = (tag) => { const K = [], e = { tagName: tag, children: K, style: {}, classList: { add() {}, remove() {}, toggle() {} }, append(...a) { K.push(...a); }, replaceChildren(...a) { K.length = 0; K.push(...a); }, addEventListener() {} }; return e; };
globalThis.document ??= { createElement: mach, head: mach('head'), body: mach('body'), documentElement: mach('html'), querySelectorAll: () => [], addEventListener() {} };
const { Abenteuer } = await import('../../app/src/features/genesis/abenteuer/index.js');

/** Eine kleine Welt mit echten Bewohnern (leben.js) und allem, was die Abenteuer vom Spiel brauchen */
function welt(g, saat = 5) {
  const B = land(saat, 58, 100, -40), o = { id: 'ort1', x: 100, z: -40, R: 58, c: Math.cos(0.7), s: Math.sin(0.7), name: { de: 'Der verzauberte Kreis', en: 'The Enchanted Circle' }, genre: { a: g, b: null }, da: true, slot: 0, hart: B.H, basis: 12, farbe: [0.6, 1] }, orte = { alle: [o], uniforms: { uOrtM: { value: [new THREE.Vector4(0, 0, 0, 0.4)] } }, hoehe: B.h, wo: (x, z) => { const l = Math.hypot(x - o.x, z - o.z) / o.R; return l < 2.1 ? { o, l, k: Math.max(0, Math.min(1, (2.05 - l) / 1.03)) } : null; }, schiebe: B.stoss, licht() {} };
  const place = { orte, snap: { seed: 77, land: { sea: 0 } }, uhr: 12, get dunkel() { const u = this.uhr; return u > 12 ? Math.min(1, Math.max(0, (u - 19.4) / 1.6)) : Math.min(1, Math.max(0, (5.6 - u) / 1.4)); }, himmel: { haze: 1, decke: 0.4, nebel: 0, fahl: 0, tint: [1, 1, 1] } }, app = { engine: { scene: new THREE.Scene() }, player: { pos: { x: 100, y: 12, z: 20 }, vel: { x: 0, y: 0, z: 0 }, speed: 0, mode: 'walk' }, rig: { bearing: 0, pitch: 0, _idle: 2, shake() {} }, avatars: { krake: { tarnung: 0 } } }, leben = new Leben({ seed: 9, stand: null, welt: { orte: [{ id: 'ort1', name: o.name, genre: g, k: 0, von: 'X' }], werke: ['Ding'], geister: [] } }); while (leben.an('ort1').length < 5) leben._person('ort1');
  const sauber = (x) => { assert.ok(x && !/[{}]|undefined|\bab_?[A-Z]/.test(x), `Text: ${x}`); return x; }, H = B.welt(100, -14), spiel = { app, leben, phase: 0, gaeste: [], _mk: [{ height: 1.8 }], s: { aus: {}, wach: {} }, lohn: [], funken: 0, texte: [], K: { ton: (...a) => assert.ok(a.slice(0, 3).every(Number.isFinite), `Ton ${a}`), stufe: (...a) => assert.ok(a.slice(0, 4).every(Number.isFinite), `Stufe ${a}`), akkord: (f, L) => assert.ok([f, ...L].every(Number.isFinite)) }, stimme: { an: true, sprich: async (x) => { sauber(x); return 0; }, profil: () => ({}), halt() {} }, _klang: () => ({}), _hall: () => 0.3, _herz: () => spiel.hz, hz: { ...H, lx: 0, lz: 26, da: true }, _farbe: () => (x) => [0.5 + 0.3 * x, 0.6, 0.8], erzaehle(x) { spiel.texte.push(sauber(x)); }, titelText(a, b) { spiel.texte.push(sauber(a), sauber(b)); }, karte(n, x, W) { [n, x, ...W.map((w) => w[0])].forEach(sauber); spiel.redet = { wer: null }; spiel.W = W; spiel.texte.push(x); }, _redeZu() { spiel.redet = null; spiel.W = null; }, _belohne(...a) { a.slice(1).forEach(sauber); spiel.lohn.push(a); }, funke(n) { spiel.funken += n; }, sichere() {}, platz: { laeuft: false, S: new Map(), merk: { platz: {} } } };
  const ab = new Abenteuer({ app, gen: {}, spiel }); ab.betritt(place); return { ab, place, app, spiel, o, leben, orte };
}
const leer = new Proxy({}, { get: (_, k) => (...a) => { for (const x of a.flat()) if (typeof x === 'number') assert.ok(Number.isFinite(x), `${String(k)}: ${a}`); } });
function bild(W, dt = 0.05) { const { place, spiel, o, ab, app } = W, P = app.player.pos, nah = []; spiel.gaeste = []; if (W.drum && ab.lauf?.q) for (const p of spiel.leben.an(o.id)) if (p._p && !p._bau) Object.assign(p._p, { x: P.x + 0.4, z: P.z + 0.3 }); place.uhr = (spiel.leben.t + spiel.phase + 48) % 24; for (const p of spiel.leben.an(o.id)) { if (p._bau) continue; if (p._o !== o.id || !p._p) { const a = p.i * 1.7, q = { x: o.x + Math.sin(a) * 25, z: o.z + Math.cos(a) * 25 }; p._o = o.id; p._p = { ...q, bx: q.x, bz: q.z, yaw: 0, w: 0 }; } if (Math.hypot(p._p.x - P.x, p._p.z - P.z) < 7) nah.push({ x: p._p.x, y: place.orte.hoehe(p._p.x, p._p.z) + 1, z: p._p.z, r: 3.4, was: 'spReden', tu() { throw new Error('gewöhnliches Gespräch statt der Geschichte'); } }); } ab.frame(dt, leer, nah); return nah; }
/** Jemand, der die Geschichte zu Ende spielt. halt(ab): vorher aufhören */
function spiele(W, wahl = 0, halt = null) {
  const { ab, place, app, spiel, o } = W, pl = app.player, P = pl.pos, dt = 0.05; let kt = 0, tipp = 0, still = 0, los = false; for (let t = 0; t < 900; t += dt) {
    tipp -= dt; const nah = bild(W, dt); if (halt?.(ab)) return t; let g = null, gd = 1e9, geh = null; for (const d of nah) { const l = Math.hypot(d.x - P.x, d.z - P.z, (d.y - P.y - 1) * 0.6); if (l < (d.r || 3) && l < gd) { gd = l; g = d; } } const tu = () => { if (tipp <= 0) { tipp = 0.12; g.tu(); } };
    if (spiel.W) { if ((kt += dt) > 0.6) { kt = 0; spiel.W[ab.lauf?.phase === 'wahl' ? wahl : 0][1](); } } else if (!ab.lauf) { if (los && spiel.lohn.length) return t; const a = ab.S[o.id]?.g && spiel.leben.person(ab.S[o.id].g.a); if (a?._p) { if (/^ab(Hoeren|Weiter)$/.test(g?.was)) { los = true; tu(); } else geh = { x: a._p.x, z: a._p.z, tempo: 4 }; } } else if (ab.lauf.phase === 'schritt' && ab.lauf.q) { const Q = ab.lauf.q.rat({ ...P, tempo: pl.speed, tarnung: app.avatars.krake.tarnung }, 0.03, 0.2); if (Q.tu) { if (g?.was.startsWith('ab')) tu(); } else if (Q.x !== undefined) geh = Q; } else if (ab.lauf.phase === 'wahl') { if (g?.was === 'abEntscheiden') tu(); else geh = { ...ab._boden(o).herz, tempo: 4 }; }
    let v = 0; if (geh) { const dx = geh.x - P.x, dz = geh.z - P.z, l = Math.hypot(dx, dz) || 1; v = Math.min(l / dt, geh.tempo); const q = { x: P.x + (dx / l) * v * dt, z: P.z + (dz / l) * v * dt }; place.orte.schiebe(q, 0.45); P.x = q.x; P.z = q.z; } P.y = place.orte.hoehe(P.x, P.z); pl.speed = v; still = v < 0.4 ? still + dt : 0; app.avatars.krake.tarnung = still > 1.5 ? 1 : 0; assert.ok([place.uhr, place.himmel.fahl, ...place.himmel.tint].every(Number.isFinite));
  } assert.fail(`nicht fertig: ${ab.lauf?.phase} ${JSON.stringify(ab.lauf?.g.S[ab.lauf.i] ?? ab.S[o.id])}`);
}
const nur = (W, p) => { W.ab.S.sonst = { n: 1, t: 0, i: 0, l: false, g: null, W: [], h: namen.filter((x) => x !== p).map((x) => ({ p: x, w: 0, a: 0, b: 0, t: 0, s: 1 })) }; return W; };

test('ganze Geschichten: vom leisen Zeichen bis zu einem Ort, der danach anders ist', () => {
  for (const [i, p] of ['horror_1', 'spielzeug_2', 'eis_2', 'kosmos_2', 'uhrwerk_2', 'fantasie_2'].entries()) for (const wahl of [0, 1]) { const W = nur(welt(ANLAESSE[p].g, 3 + i), p), n0 = W.leben.leute.length, c0 = W.leben.chronik.length; spiele(W, wahl); const S = W.ab.S.ort1, soll = ANLAESSE[p].o[wahl].wandel; assert.equal(S.h.at(-1).p, p); assert.equal(S.h.at(-1).w, wahl); assert.equal(W.spiel.funken, 1); assert.equal(W.spiel.lohn.length, 1); assert.ok(soll.filter((w) => w !== 'bewohner').every((w) => S.W.includes(w)), `${p}: ${S.W}`); assert.equal(W.leben.leute.length - n0, soll.includes('bewohner') ? 1 : 0); assert.ok(W.leben.chronik.length > c0 && W.leben.chronik.some((c) => c.k === `ab_${p}_${wahl}`)); assert.ok(W.leben.leute.every((x) => !x._bau), 'alle sind wieder frei'); assert.equal(W.ab.lauf, null); }
});

test('was die Geschichte anbietet, hat Vorrang, auch wenn alle Bewohner im Weg stehen', () => {
  for (const p of ['spielzeug_1', 'glut_2', 'eden_1']) { const W = nur(welt(ANLAESSE[p].g, 8), p); W.drum = true; spiele(W, 0); assert.equal(W.ab.S.ort1.h.at(-1).p, p); }
});

test('unterbrechen, speichern, wiederkommen: Es geht dort weiter, wo man war', () => {
  const W = nur(welt('horror', 4), 'horror_1'); spiele(W, 0, (ab) => ab.lauf?.i === 1 && ab.lauf.phase === 'schritt'); W.app.player.pos.x += 900; bild(W); assert.equal(W.ab.lauf, null); assert.ok(W.leben.leute.every((x) => !x._bau)); const j = JSON.parse(JSON.stringify(W.ab.zustand())); assert.equal(j.O.ort1.i, 1); const N = welt('horror', 4); N.ab.lies(j); assert.deepEqual(JSON.parse(JSON.stringify(N.ab.zustand())).O.ort1, j.O.ort1); N.leben.leute = W.leben.leute; for (const p of N.leben.leute) p._p = p._o = null; spiele(N, 1); assert.equal(N.ab.S.ort1.h.at(-1).p, 'horror_1'); assert.equal(N.ab.S.ort1.i, 0);
  const M = N.ab.zustand(); N.place.snap = { seed: 78, land: { sea: 0 } }; N.ab.betritt(N.place); assert.deepEqual(N.ab.zustand().O, {}, 'andere Welt, andere Geschichten'); for (const x of [null, 7, { v: 1, O: 5 }, { v: 1, saat: 78, O: { ort1: { W: ['ding:constructor', 'himmel:toString', 'licht', 9], h: [{ p: '__proto__' }], g: { v: 1 } }, 'böse id!': {} } }]) N.ab.lies(x); assert.deepEqual(N.ab.S.ort1.W, ['licht']); assert.equal(N.ab.S.ort1.g, null); assert.equal(Object.keys(N.ab.S).length, 1); assert.ok(M.O.ort1.W.length);
});

test('mitten in der Entscheidung davonfliegen: Die Karte schließt sich, und nichts ist verloren', () => {
  const W = nur(welt('samt', 5), 'samt_1'); spiele(W, 0, (ab) => ab.lauf?.phase === 'wahl' && W.spiel.W); const karte = W.spiel.W; W.app.player.pos.x += 2000; bild(W); assert.equal(W.ab.lauf, null); assert.equal(W.spiel.redet, null); karte[0][1](); assert.equal(W.spiel.lohn.length, 0, 'eine geschlossene Karte entscheidet nichts mehr'); assert.equal(W.ab.S.ort1.l, true); W.app.player.pos.x -= 2000; spiele(W, 1); assert.equal(W.ab.S.ort1.h.at(-1).w, 1);
});

test('während eines Minispiels schweigt alles, und nach dem Verlassen bleibt nichts liegen', () => {
  const W = nur(welt('glut', 6), 'glut_1'); spiele(W, 0, (ab) => ab.lauf?.q); W.spiel.platz.laeuft = true; const n = W.spiel.texte.length; for (let i = 0; i < 100; i++) assert.equal(bild(W).filter((d) => d.was.startsWith('ab')).length, 0); assert.equal(W.spiel.texte.length, n); W.ab.verlasse(); assert.equal(W.ab.lauf, null); assert.equal(W.app.engine.scene.children.length, 0); assert.ok(W.leben.leute.every((x) => !x._bau));
});
