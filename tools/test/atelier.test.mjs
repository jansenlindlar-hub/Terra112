// Prüfungen für das Atelier (evolve/atelier.js): Ist das Urteil gelernt und nicht geraten? Bleibt, was jemand mag? Und lässt sich
// alles, was dabei herauskommt, auch wirklich tragen?
//
//   node --test tools/test/atelier.test.mjs            (etwa eine halbe Minute)

import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../../app/src/core/math.js';
import { pruefe, pruefeKleid } from '../../app/src/avatar/bauplan.js';
import { netz } from '../../app/src/avatar/wesen_netz.js';
import '../../app/src/avatar/wesen_kleid.js';
import { ARTEN, Atelier, JE_ART, JE_SORTE, SORTEN, eigen, kurz, sorte } from '../../app/src/evolve/atelier.js';
import { KLEID_AHNUNG, KLEID_MERKMALE, WESEN_AHNUNG, WESEN_MERKMALE, kleidMerkmale, tsh, wesenMerkmale } from '../../app/src/evolve/atelier_sinn.js';
import START from '../../app/src/evolve/atelier_start.js';
import { Rat } from '../../app/src/evolve/rat.js';
import { beispiele, gegenprobe, korrelation } from '../evolve/atelier.mjs';

const B = beispiele(), punkt = (w, f) => f.reduce((s, x, i) => s + x * w[i], 0), lauf = (g) => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
// Eine Uhr, die nach festen Schritten abläuft: So ist jeder Lauf derselbe, egal wie schnell der Rechner ist
const uhr = () => { let t = 0; return () => (t += 1); }, epochen = (A, n, je = 40) => { const u = uhr(), aus = []; for (let e = 1; e <= n; e++) aus.push(...lauf(A.schritt(e, je, u))); return aus; };

test('Die mitgelieferte Sammlung: genug, verschieden, gültig, mit Namen in beiden Sprachen', () => {
  const { figuren: F, kleider: K } = START; assert.ok(F.length >= 24, `${F.length} Wesen`); assert.ok(K.length >= 36, `${K.length} Kleider`); const ids = [...F, ...K].map((x) => x.id); assert.equal(new Set(ids).size, ids.length); for (const x of [...F, ...K]) { assert.match(x.id, /^gen-[a-z0-9-]{1,20}$/); assert.ok(x.name.de.length > 3 && x.name.en.length > 3, x.id); } for (const l of ['de', 'en']) assert.equal(new Set([...F, ...K].map((x) => x.name[l])).size, ids.length, `Name doppelt (${l})`);
  for (const x of F) { assert.deepEqual(kurz(pruefe(x.plan)), x.plan, x.id); assert.ok(x.kleider.length >= 1 && x.kleider.every((k) => K.some((q) => q.id === k)), x.id); } for (const x of K) assert.deepEqual(kurz(pruefeKleid(x.plan)), x.plan, x.id); assert.equal(new Set(F.map((x) => sorte(x.plan))).size, SORTEN.length, 'jede Sorte kommt vor'); assert.ok(new Set(K.map((x) => x.plan.art)).size >= 9);
  const G = F.map((x) => eigen(x.plan)); for (let i = 0; i < G.length; i++) for (let j = 0; j < i; j++) { const d = Math.sqrt(G[i].reduce((s, x, k) => s + (x - G[j][k]) ** 2, 0)); assert.ok(d > 0.35, `${F[i].id} und ${F[j].id} gleichen sich (${d.toFixed(2)})`); }
});

test('Jedes Wesen lässt sich bauen, jedes empfohlene Kleid sitzt: nur endliche Zahlen, höchstens 12 000 Dreiecke', () => {
  const kleid = new Map(START.kleider.map((x) => [x.id, x.plan])); let max = 0; for (const x of START.figuren) { const m = netz(x.plan, x.kleider.map((k) => kleid.get(k)), { fein: 6500 }); assert.ok(m.position.every(Number.isFinite), `${x.id}: Lage`); assert.ok(m.normal.every(Number.isFinite), `${x.id}: Normalen`); assert.ok(m.height > 0.2 && m.height < 6, `${x.id}: ${m.height} m`); max = Math.max(max, m.index.length / 3); } assert.ok(max < 12000, `${max} Dreiecke`);
});

test('Das Urteil ist gelernt: Es trifft Noten, die es nie gesehen hat', () => {
  assert.ok(B.wesen.length >= 200 && B.kleider.length >= 150); const X = B.wesen.map((x) => wesenMerkmale(pruefe(x.p))), y = B.wesen.map((x) => x.n), K = B.kleider.map((x) => kleidMerkmale(pruefeKleid(x.p))), z = B.kleider.map((x) => x.n); assert.ok(X.every((f) => f.length === WESEN_MERKMALE.length && f.every(Number.isFinite))); assert.ok(K.every((f) => f.length === KLEID_MERKMALE.length && f.every(Number.isFinite)));
  const w = gegenprobe(X, y, 12), k = gegenprobe(K, z, 12), misch = y.map((_, i) => y[(i * 197 + 31) % y.length]), zufall = gegenprobe(X, misch, 12); assert.ok(w.r > 0.75, `Wesen ${w.r.toFixed(3)}`); assert.ok(k.r > 0.83, `Kleider ${k.r.toFixed(3)}`); assert.ok(Math.abs(zufall.r) < 0.25, `Mit vertauschten Noten darf nichts zu lernen sein (${zufall.r.toFixed(2)})`);
  assert.ok(korrelation(X.map((f) => punkt(WESEN_AHNUNG, f)), y) > 0.8, 'Die mitgelieferten Gewichte gehören zu diesen Beispielen'); assert.ok(korrelation(K.map((f) => punkt(KLEID_AHNUNG, f)), z) > 0.85);
});

test('Es erfindet: Die Sammlung wächst, bleibt in ihren Grenzen, und alles darin ist gültig und benannt', () => {
  const A = new Atelier({ rnd: rng(7) }), vorher = new Set(A.alle('gestalt').concat(A.alle('kleid')).map((x) => x.id)), E = epochen(A, 40); assert.ok(E.length >= 8, `${E.length} Ereignisse`); assert.ok(E.some((x) => x.art === 'gestalt') && E.some((x) => x.art === 'kleid')); for (const x of E) { assert.ok(x.name.de && x.name.en && x.von); }
  for (const [k, P] of Object.entries(A.G)) { assert.ok(P.length <= JE_SORTE, `${k}: ${P.length}`); for (const x of P) { assert.equal(sorte(x.p), k); assert.deepEqual(pruefe(x.p), x.p); } } for (const [k, P] of Object.entries(A.K)) { assert.ok(P.length <= JE_ART); for (const x of P) assert.equal(x.p.art, k); } const S = A.fuerApp(), alle = [...S.figuren, ...S.kleider]; assert.ok(alle.some((x) => !vorher.has(x.id))); assert.equal(new Set(alle.map((x) => x.id)).size, alle.length); assert.equal(new Set(alle.map((x) => x.name.de)).size, alle.length, 'Kein Name doppelt'); assert.ok(S.neu.length > 0); assert.equal(JSON.stringify(S), JSON.stringify(JSON.parse(JSON.stringify(S))));
});

test('Kein Fach hält das Atelier auf: Gelingt in einem nichts, kommen die anderen dran', () => { const A = new Atelier({ rnd: rng(17) }), n = {}, D = A._dran.bind(A); A._dran = (...x) => { const k = D(...x); n[k] = (n[k] || 0) + 1; return k; }; epochen(A, 80, 5); const K = ARTEN.map((k) => n[k] || 0), G = SORTEN.map((k) => n[k] || 0); assert.ok(Math.max(...K) <= 14 && Math.max(...G) <= 14, JSON.stringify(n)); assert.ok(K.filter(Boolean).length >= 7 && G.filter(Boolean).length >= 6, JSON.stringify(n)); });

test('Gleiche Startzahl, gleiche Sammlung', () => { const [a, b] = [1, 2].map(() => { const A = new Atelier({ rnd: rng(3) }); epochen(A, 12, 25); return JSON.stringify(A.toJSON()); }); assert.equal(a, b); });

test('Was jemand mag oder trägt, bleibt für immer; was jemand ablehnt, geht', () => {
  const A = new Atelier({ rnd: rng(5) }), S = A.fuerApp(), lieb = S.figuren.at(-1).id, weg = S.figuren[3].id, getragen = S.kleider.at(-1).id; assert.ok(A.herz(lieb, 1)); assert.ok(A.herz(weg, -1)); assert.equal(A.reaktion([{ k: 'kleid', id: getragen, r: 1.2 }, { k: 'kleid', id: 'gen-gibt-es-nicht', r: 1 }, null, { id: getragen, r: 'x' }]), 1); assert.equal(A.finde(weg), null); const auch = S.kleider[2].id; assert.equal(A.reaktion([{ id: auch, h: 1 }]), 1); assert.equal(A.finde(auch)[0].herz, 1); epochen(A, 60, 25); assert.ok(A.finde(lieb), 'Das Geliebte ist noch da'); assert.ok(A.finde(getragen), 'Das Getragene ist noch da'); assert.equal(A.bewaehrt(lieb), 1); assert.equal(A.bewaehrt('weg'), -1); assert.equal(A.herz('gen-unsinn', 1), false);
});

test('Es lernt den Geschmack: Nach Herzen für Grünes steigt Grünes, und nur dort', () => {
  const A = new Atelier({ rnd: rng(9) }), gruen = (c) => { const [h, s] = tsh(c); return s > 0.3 && h > 0.22 && h < 0.45; }, L = B.wesen.map((x) => pruefe(x.p)), G = L.filter((p) => gruen(p.haut.grund)), R = L.filter((p) => !gruen(p.haut.grund)).slice(0, 80), mw = (P) => P.reduce((s, p) => s + A.L.gestalt.sieh(wesenMerkmale(p))[0], 0) / P.length; assert.ok(G.length >= 12, `${G.length} grüne Beispiele`); const g0 = mw(G), r0 = mw(R); for (const p of G.slice(0, 8)) A._lerne('gestalt', { f: wesenMerkmale(p) }, 3, 1.6); const g1 = mw(G.slice(8)) - mw(R), g2 = g0 - r0; assert.ok(g1 > g2 + 0.6, `Abstand ${g2.toFixed(2)} → ${g1.toFixed(2)}`);
});

test('Aufheben und Laden: gleich danach wie davor; Kaputtes schadet nicht', () => {
  const A = new Atelier({ rnd: rng(11) }); epochen(A, 14, 25); A.herz(A.fuerApp().figuren[0].id, 1); const j = JSON.parse(JSON.stringify(A.toJSON())), C = new Atelier({ rnd: rng(12) }); assert.ok(C.load(j)); const nach = (S) => [S.figuren, S.kleider].map((L) => L.slice().sort((a, b) => (a.id < b.id ? -1 : 1))); assert.deepEqual(nach(C.fuerApp()), nach(A.fuerApp())); for (const x of A.alle('gestalt')) assert.ok(Math.abs(C.wert('gestalt', C.finde(x.id)[0]) - A.wert('gestalt', x)) < 0.05); assert.ok(JSON.stringify(j).length < 260000, `${JSON.stringify(j).length} Zeichen`);
  for (const x of [null, 5, {}, { G: [], K: [] }, { G: 'x', K: [] }, { G: [{ id: '<b>', p: {} }], K: [null] }]) { const D = new Atelier({ rnd: rng(1) }); assert.equal(D.load(x), false); assert.equal(D.fuerApp().figuren.length, START.figuren.length); } const kaputt = JSON.parse(JSON.stringify(j)); kaputt.G[0].p.rumpf = { lang: 1e99, dick: -4 }; kaputt.G[1].n = { de: '<script>x</script>' }; kaputt.L.gestalt = { w: 'unsinn' }; const D = new Atelier({ rnd: rng(2) }); assert.ok(D.load(kaputt)); for (const x of D.alle('gestalt')) { assert.deepEqual(pruefe(x.p), x.p); assert.ok(!/[<>]/.test(x.n.de)); } assert.ok(D.fuerApp().figuren.every((x) => netz(x.plan, [], { fein: 1500 }).position.every(Number.isFinite)));
});

test('Der Rat hat das letzte Wort', () => {
  const geister = START.figuren.slice(0, 5).map((_, i) => ({ id: i, name: `G${i}`, farbe: i, neigung: i % 3 })), mit = (ja) => { const F = { list: geister, rat: { frage: (b) => ({ ...b, ja, stimmen: [] }), eintrag() {} } }, A = new Atelier({ rnd: rng(21), oben: F }), v = JSON.stringify(A.fuerApp().figuren.map((x) => x.id)); return [epochen(A, 20, 25), v === JSON.stringify(A.fuerApp().figuren.map((x) => x.id))]; }, [nein, gleich] = mit(false), [ja] = mit(true); assert.ok(nein.length && nein.every((x) => x.art === 'abgelehnt')); assert.ok(gleich, 'Abgelehntes kommt nicht hinein'); assert.ok(ja.every((x) => x.art !== 'abgelehnt')); assert.equal(typeof Rat, 'function');
});

test('Rechenzeit: Ein Entwurf kostet wenig, und die Arbeit gibt oft ab', () => {
  const A = new Atelier({ rnd: rng(31) }), t0 = performance.now(), n0 = A.gesehen; let laengste = 0, pausen = 0; for (let e = 1; e <= 6; e++) { const g = A.schritt(e, 200); let t = performance.now(), r = g.next(); while (!r.done) { const j = performance.now(); laengste = Math.max(laengste, j - t); pausen++; t = performance.now(); r = g.next(); } } const ms = performance.now() - t0, je = ms / (A.gesehen - n0); assert.ok(pausen > 20); assert.ok(je < 60, `${je.toFixed(1)} ms je Entwurf`); assert.ok(laengste < 400, `längste Scheibe ${laengste.toFixed(0)} ms`);
});
