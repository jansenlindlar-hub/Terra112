// Prüfungen für die Minispiele (features/genesis/spiele): Spielerfinder, Spielregeln, Worte, Strecken, Rennen, Gedächtnis.
//
//   node --test tools/test/spiele.test.mjs            (etwa eine Minute)

import test from 'node:test';
import assert from 'node:assert/strict';
import { Bahn, Raster, klemm, wuerfel } from '../../app/src/features/genesis/spiele/bahn.js';
import { ARTEN, abstand, aendere, arbeiten, erfinde, merkmale, mische, probe, pruefeSpiel, wuerfle } from '../../app/src/features/genesis/spiele/erfinder.js';
import { FORMEN, GEGNER, KINDER, LAEUFE, Partie, ZIELE, rand, steine } from '../../app/src/features/genesis/spiele/partie.js';
import { Roboter } from '../../app/src/features/genesis/spiele/roboter.js';
import { DINGE, spielhinweise, spielname, spielregel } from '../../app/src/features/genesis/spiele/spielwort.js';
import { Gedaechtnis } from '../../app/src/features/genesis/spiele/gedaechtnis.js';
import { ANZAHL, Rufer } from '../../app/src/features/genesis/spiele/rufe.js';
import { MITTE, Stand, dreh, rueck } from '../../app/src/features/genesis/spiele/brett.js';
import { Denker } from '../../app/src/features/genesis/spiele/denker.js';
import { GEHEIMNISSE, RICHTUNG, WORTE, geheimnis, satz } from '../../app/src/features/genesis/spiele/brettworte.js';
import { BILDER, spielfarben } from '../../app/src/features/genesis/spiele/bilder.js';
import { Form } from '../../app/src/features/genesis/spiele/form.js';
import { durchflug } from '../../app/src/features/genesis/spiele/flug.js';
import { FUNDE, FUNDNAMEN, FUNDTEXTE } from '../../app/src/features/genesis/spiele/funde.js';
import { Geist, Schreiber, entwirf as entwirfRinge, flieg, sucheRinge } from '../../app/src/features/genesis/spiele/ringbahn.js';
import { suchePlatz, tauche, verteile } from '../../app/src/features/genesis/spiele/tauchgrund.js';
import { probefahrt, suche } from '../../app/src/features/genesis/spiele/strecke.js';
import { arbeit } from '../../app/src/features/genesis/spiele/werk.js';
import { DS, Gleis, Lore, probefahrt as rolle } from '../../app/src/features/genesis/spiele/gleis.js';
import { Netz } from '../../app/src/features/genesis/unten/netz.js';

const aus = (it) => { let r; do r = it.next(); while (!r.done); return r.value; }, zahlen = (o) => Object.values(o).every((x) => (typeof x === 'object' && x ? zahlen(x) : typeof x !== 'number' || Number.isFinite(x)));

// ─────────────────────────────────────────────────────────────── Erbgut und Regeln ──

test('Jedes gewürfelte, veränderte oder gekreuzte Spiel lässt sich zu Ende spielen', () => {
  const r = wuerfel(11); let vor = wuerfle(r); const gesehen = { k: new Set(), z: new Set(), g: new Set(), f: new Set() }; for (let i = 0; i < 260; i++) {
    const G = i % 3 === 0 ? wuerfle(r) : i % 3 === 1 ? aendere(r, vor) : mische(r, vor, wuerfle(r)); vor = G; assert.deepEqual(pruefeSpiel(structuredClone(G)), G, 'pruefeSpiel lässt ein gültiges Spiel, wie es ist'); for (const d of G.dinge) { gesehen.k.add(d.k); assert.ok(ARTEN[d.k].bild.includes(d.bild)); assert.ok(LAEUFE.includes(d.lauf)); } gesehen.z.add(G.ziel.art); gesehen.g.add(G.gegner.art); gesehen.f.add(G.feld.form);
    const P = new Partie(G, i + 1, Array.from({ length: 4 }, (_, k) => new Roboter([0.9, 0.3, -1, 0.6][k], i * 7 + k))); let n = 0; while (P.ende === null && n++ < 4000) { P.schritt(1 / 20); P.meld.length = 0; } assert.notEqual(P.ende, null, `endet: ${JSON.stringify(G)}`); assert.ok(P.t <= G.dauer + 0.2); for (const a of P.A) { assert.ok(Number.isFinite(a.x + a.z + a.p), 'keine kaputten Zahlen'); assert.ok(Math.hypot(a.x, a.z) <= rand(G.feld, Math.atan2(a.x, a.z)) + 0.05, 'niemand verlässt das Feld'); assert.ok(a.p >= 0); } for (const d of P.D) assert.ok(Number.isFinite(d.x + d.z));
  }
  assert.equal(gesehen.k.size, KINDER.length); assert.equal(gesehen.z.size, ZIELE.length); assert.equal(gesehen.g.size, GEGNER.length); assert.equal(gesehen.f.size, FORMEN.length);
});

test('Aus der Startzahl folgt alles: gleiche Partie, gleiches Ergebnis', () => { const r = wuerfel(5); for (let i = 0; i < 12; i++) { const G = wuerfle(r); assert.deepEqual(probe(G, i + 3, 0.8), probe(G, i + 3, 0.8)); } });

test('Kaputtes oder fremdes Erbgut wird spielbar gemacht', () => {
  for (const x of [null, {}, { dinge: 'x' }, { dinge: [{ k: 'zaubern', n: 1e9 }], feld: { r: NaN, form: '<b>', h: -4 }, dauer: 'lang' }, { dinge: Array(40).fill({ k: 'meiden', n: 99, v: 99, lauf: 'fliegt', bild: 'x' }), gegner: { n: 77, art: 0, v: 9 }, ziel: { art: 'leben', n: -3 } }, { feld: { h: 1e6, saat: 1e99 } }]) { const G = pruefeSpiel(x); assert.ok(G.dinge.length >= 1 && G.dinge.length <= 3); assert.ok(G.dinge.some((d) => d.k !== 'meiden')); assert.ok(G.feld.r >= 8.5 && G.feld.r <= 17 && G.feld.h <= 7 && G.gegner.n <= 3 && G.dauer <= 115); assert.ok(zahlen(G)); assert.deepEqual(pruefeSpiel(G), G); assert.ok(probe(G, 1, 0.5).t > 0); }
});

test('Was zusammengehört: ohne Mitspieler kein Wettstreit, ohne Gefahr kein Verlust', () => {
  const r = wuerfel(77); for (let i = 0; i < 400; i++) { const G = wuerfle(r), gefahr = G.dinge.some((d) => d.k === 'meiden') || (G.gegner.n && G.gegner.art !== 'gleich'); if (!G.gegner.n) assert.ok(['quote', 'leben'].includes(G.ziel.art)); if (G.ziel.art === 'leben') assert.ok(gefahr); if (!gefahr) assert.equal(G.wertung.verlust, 0); }
});

test('Hindernisse liegen im Feld und lassen Wege frei', () => { for (const form of FORMEN) for (const muster of ['kranz', 'gitter', 'wall', 'streu']) for (let saat = 1; saat < 9; saat++) { const f = { form, r: 13, h: 6, hr: 1.4, muster, saat }, L = steine(f); L.forEach((s, i) => { assert.ok(Math.hypot(s[0], s[1]) + s[2] <= rand(f, Math.atan2(s[0], s[1])), `${form}/${muster}`); if (muster !== 'wall') for (let j = 0; j < i; j++) assert.ok(Math.hypot(s[0] - L[j][0], s[1] - L[j][1]) >= s[2] + L[j][2] + 1.6); }); } });

test('Wer springt, kommt über Dornen hinweg', () => {
  const G = pruefeSpiel({ feld: { form: 'kreis', r: 12, h: 0, hr: 1, muster: 'kranz', saat: 3 }, dinge: [{ k: 'sammeln', n: 4, lauf: 'ruht', v: 1, wert: 1, neu: 1, bild: 'stern' }, { k: 'meiden', n: 1, lauf: 'ruht', v: 1, wert: 1, neu: 1, bild: 'distel' }], gegner: { n: 0 }, ziel: { art: 'leben', n: 10 }, dauer: 60 }); for (const luft of [false, true]) { const P = new Partie(G, 4, [null]), d = P.D.find((q) => q.g.k === 'meiden'); Object.assign(P.A[0], { x: d.x, z: d.z + 0.1, luft }); P.schritt(0.05); assert.equal(P.A[0].leben, luft ? 3 : 2); }
});

// ───────────────────────────────────────────────────────────────────── Der Erfinder ──

test('Der Erfinder behält nur, was messbar gut ist – und jedes Mal etwas Neues', { timeout: 240000 }, () => {
  const gegen = [], alle = []; for (let i = 0; i < 7; i++) {
    const soll = KINDER.filter((k) => k !== 'meiden')[i], q = aus(erfinde({ seed: 400 + i, gegen, ahnen: alle, soll, versuche: 90, mind: 14, n: 20 })); assert.ok(q, `für „${soll}“ findet sich ein Spiel`); const m = q.mass; assert.ok(m.K >= 0.62, 'Können zählt'); assert.ok(m.K - m.Z >= 0.42, 'mehr als Glück'); assert.ok(m.A >= 0.1 && m.A <= 0.66, 'der Anfänger ist nicht chancenlos, aber auch kein Sieger'); assert.ok(m.dauer >= 40 && m.dauer <= 120, 'Dauer'); assert.ok(q.spiel.dinge.some((d) => d.k === soll)); for (const v of gegen) assert.ok(abstand(merkmale(q.spiel), v) >= 0.2, 'anders als alle bisherigen'); gegen.push(merkmale(q.spiel)); alle.push(q.spiel);
  }
  // Nachgemessen mit anderen Zufallszahlen bleibt der Unterschied
  let k = 0, z = 0, n = 0; for (const G of alle) for (let i = 0; i < 14; i++) { k += probe(G, 9000 + i, 0.95).sieg; z += probe(G, 9500 + i, -1).sieg; n++; } assert.ok(k / n > 0.6 && z / n < 0.25, `Könner ${(k / n).toFixed(2)}, Zufall ${(z / n).toFixed(2)}`);
});

test('Gleiche Startzahl, gleiches Spiel; eine neue Fassung bleibt verwandt', { timeout: 120000 }, () => {
  const o = { seed: 9, versuche: 40, mind: 8, n: 12 }, a = aus(erfinde(o)), b = aus(erfinde(o)); assert.deepEqual(a, b); const c = aus(arbeit({ art: 'erfinde', seed: 10, ahnen: [a.spiel], gegen: [merkmale(a.spiel)], nah: true, soll: a.spiel.dinge[0].k, versuche: 70, mind: 10, n: 12 }, arbeiten)); assert.ok(c?.spiel); assert.ok(c.spiel.dinge.some((d) => d.k === a.spiel.dinge[0].k)); const d = abstand(merkmale(a.spiel), merkmale(c.spiel)); assert.ok(d >= 0.16 && d < 0.75, `Abstand ${d}`);
});

test('Jedes Spiel hat einen Namen und eine Regel in einem Satz, auf Deutsch und Englisch', () => {
  const r = wuerfel(21), namen = new Set(); for (let i = 0; i < 500; i++) { const G = i % 2 ? wuerfle(r) : aendere(r, wuerfle(r)); for (const l of ['de', 'en']) { const n = spielname(G, l), s = spielregel(G, l), T = spielhinweise(G, l, 'Zumo'); assert.ok(n.length > 3 && n.length < 60, n); assert.equal(s.match(/\./g).length, 1, s); assert.ok(s.endsWith('.') && s.length < 230, s); assert.ok(/^[A-ZÄÖÜ]/.test(s)); for (const x of [n, s, ...T]) assert.ok(!/undefined|null|NaN|  |\{/.test(x), x); if (l === 'de') namen.add(n); } } assert.ok(namen.size > 140, `${namen.size} verschiedene Namen`); for (const k of Object.keys(ARTEN)) for (const b of ARTEN[k].bild) assert.equal(DINGE[b].length, 2, b);
});

// ───────────────────────────────────────────────────────────────── Strecken und Rennen ──

const huegel = (x, z) => 6 * Math.sin(x * 0.012) * Math.cos(z * 0.015) + 1.6 * Math.sin(x * 0.05 + 2) * Math.sin(z * 0.043) + 12, HAEUSER = Array.from({ length: 9 }, (_, i) => ({ x: Math.cos(i * 0.7) * 24, z: Math.sin(i * 0.7) * 24, r: 4.5 }));
test('Der Streckenbauer legt fahrbare Kurse um die Häuser, und ein Rennen geht über drei Runden', { timeout: 240000 }, () => {
  const G = new Raster(0, 0, 112, 2.6); for (const _ of G.fuelle(huegel)) void _; const B = aus(suche({ G, haeuser: HAEUSER, mitte: { x: 0, z: 0, y: huegel(0, 0) }, platz: 9, meer: 0, seed: 12, versuche: 60, gut: 6 })); assert.ok(B, 'eine Strecke'); assert.ok(B.lang > 180 && B.lang < 620, `Länge ${B.lang}`); assert.ok(zahlen(B.mass)); const p = {}; for (let s = 0; s < B.lang; s += 2) { B.punkt(s, 0, p); assert.ok(HAEUSER.every((h) => Math.hypot(h.x - p.x, h.z - p.z) > h.r), 'kein Haus im Weg'); } for (let i = 0; i < B.n; i++) assert.ok(Math.abs(B.y[(i + 1) % B.n] - B.y[i]) / B.ds < 0.42, 'keine Wand im Weg'); const C = Bahn.ausText(JSON.parse(JSON.stringify(B.alsText()))); assert.ok(Math.abs(C.lang - B.lang) < 0.5); const F = probefahrt(C, 3, 3); assert.ok(zahlen(F)); const R = F.R || F; assert.ok(R);
});

test('Zurufe: genug verschiedene, jeder höchstens einmal je Spiel', () => { assert.ok(ANZAHL >= 60); for (const l of ['de', 'en']) { const R = new Rufer(l), S = new Set(); for (const a of ['start', 'vor', 'nach', 'ramm', 'p_start', 'p_vor', 'p_sieg', 'p_verl', 'p_hab', 'p_dieb']) for (const st of ['mutig', 'vorsichtig', 'rachsuechtig', 'freundlich']) for (let i = 0; i < 6; i++) { const x = R.such(a, st, 0.3); if (!x) break; assert.ok(!S.has(x[0])); S.add(x[0]); R.nimm(x[0]); } assert.ok(S.size > 60); } });

// ───────────────────────────────────────────────────────────────── Ringflug und Tauchen ──

test('Ringbahnen: aus vielen Entwürfen eine, die auch Anfänger schaffen und die einem etwas bietet', () => {
  for (const [x, z, R] of [[0, 0, 70], [260, -180, 46], [-300, 90, 95]]) {
    const o = { seed: x + 7, x, z, R, h: huegel, meer: 0, hart: [[x, z, 14, huegel(x, z) + 30]] }, q = aus(sucheRinge({ ...o, versuche: 60 })); assert.ok(q, 'eine Bahn'); const B = q.B; assert.ok(B.ringe.length >= 12 && B.ringe.length <= 26); assert.ok(q.M.zeit > 30 && q.M.zeit < 90, `Zeit ${q.M.zeit}`); assert.ok(q.M.durch === 1, 'der Könner trifft jeden Ring'); assert.ok(q.M.durchA > 0.7, 'der Anfänger die meisten'); for (const r of B.ringe) { assert.ok(r.y > huegel(r.x, r.z) + 3.5, 'nicht im Boden'); assert.ok(Math.abs(Math.hypot(r.nx, r.ny, r.nz) - 1) < 1e-6); } const C = entwirfRinge({ ...o, seed: q.seed }); assert.deepEqual(C.ringe, B.ringe, 'aus der Startzahl folgt dieselbe Bahn'); assert.ok(flieg(B, 1, 3, huegel).zeit < flieg(B, 0.2, 3, huegel).zeit, 'Können ist schneller');
  }
});

test('Der eigene Flug wird so aufgeschrieben, dass er als Schatten mitfliegen kann', () => {
  const S = new Schreiber(10, 20, 30); for (let t = 0; t < 40; t += 1 / 60) S.nimm(1 / 60, 10 + 40 * Math.sin(t * 0.3), 20 + 5 * Math.sin(t), 30 - t * 6); const G = new Geist(JSON.parse(JSON.stringify(S.L)), 10, 20, 30); for (const t of [2, 11.3, 27.8]) { const p = G.bei(t); assert.ok(Math.hypot(p.x - (10 + 40 * Math.sin(t * 0.3)), p.y - (20 + 5 * Math.sin(t)), p.z - (30 - t * 6)) < 0.7); assert.ok(Number.isFinite(p.psi)); } assert.equal(G.bei(90), null); assert.equal(new Geist(null, 0, 0, 0).bei(1), null); const q = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: -1, r: 4 }; assert.equal(durchflug(q, 0.5, 0, 2, { x: 0.5, y: 0, z: -1 }), 'mitte'); assert.equal(durchflug(q, 3, 0, 2, { x: 3, y: 0, z: -1 }), 'durch'); assert.equal(durchflug(q, 7, 0, 2, { x: 7, y: 0, z: -1 }), 'vorbei'); assert.equal(durchflug(q, 0, 0, 9, { x: 0, y: 0, z: 8 }), null);
});

test('Tauchen: Die Dinge liegen im Tiefen, nicht zu dicht, und die Luft reicht', () => {
  const see = (x, z) => 9 * Math.sin(x * 0.019) * Math.cos(z * 0.017) - 5 + 1.2 * Math.sin(x * 0.07 + z * 0.05); let n = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const P = suchePlatz(i, j, 4, see, 0); if (!P) continue; n++; assert.ok(see(P.ufer.x, P.ufer.z) > 0, 'das Ufer ist trocken'); assert.ok(P.tief >= 5); const L = verteile(P, 6, i * 10 + j, see, 0); assert.ok(L.length >= 4); L.forEach((q, k) => { assert.ok(q.y < -2.5 && Math.abs(q.y - see(q.x, q.z)) < 1e-6); for (let m = 0; m < k; m++) assert.ok(Math.hypot(q.x - L[m].x, q.z - L[m].z) >= 8); }); const T = tauche(P, L, see, 0, 0.6); assert.equal(T.gefunden, L.length, 'ein Taucher findet alles'); assert.ok(T.zeit < 150); } assert.ok(n > 4, `${n} Tauchplätze`);
  assert.ok(FUNDNAMEN.length >= 12); for (const k of FUNDNAMEN) { const F = new Form(); FUNDE[k](F); const G = F.fertig(); assert.ok(F.dreiecke > 20 && F.dreiecke < 1600, `${k}: ${F.dreiecke}`); assert.ok(G.position.every(Number.isFinite) && G.normal.every(Number.isFinite), k); assert.equal(FUNDTEXTE[k].length, 2); }
  const M = new Gedaechtnis(), a = M.tauchgang({ ort: 't1', zeit: 60, gefunden: 2, von: 6, funde: ['krone', 'anker'], alle: false }); assert.deepEqual(a.neu, ['krone', 'anker']); assert.ok(!a.best && a.lohn === 1); const b = M.tauchgang({ ort: 't1', zeit: 50, gefunden: 6, von: 6, funde: ['krone', 'tasse'], alle: true }); assert.deepEqual(b.neu, ['tasse']); assert.ok(b.best); assert.equal(new Gedaechtnis().lies(JSON.parse(JSON.stringify(M.zustand()))).funde.krone, 2);
});

test('Jedes Ding der erfundenen Spiele hat eine Gestalt', () => { const f = spielfarben(0.4); for (const k of Object.keys(ARTEN)) for (const b of ARTEN[k].bild) { const F = new Form(); BILDER[b](F, f, f.gut, f.haut); const G = F.fertig(); assert.ok(F.dreiecke > 20 && F.dreiecke < 1500, `${b}: ${F.dreiecke}`); assert.ok(G.position.every(Number.isFinite) && G.farbe.every(Number.isFinite), b); } });

// ───────────────────────────────────────────────────────────────── Zwölf Lichter, das Brettspiel ──

const partie = (A, B, r, o = {}) => { const P = new Stand(), Z = []; while (!P.fertig) { const D = P.dran > 0 ? A : B, z = D.ziehe(P, { tiefe: 2, laune: P.n < 3 ? 0.8 : 0.02, r, ...o }); Z.push({ P: P.kopie(), feld: z.feld, atem: z.atem }); P.setze(z.feld, z.atem); } return { P, Z }; };

test('Brettregeln: neben das letzte Licht, einmal Atem, zwei fremde mehr lassen kippen, Gleichstand für den Zweiten', () => {
  const P = new Stand(); assert.deepEqual(P.frei().sort((a, b) => a - b), [6, 7, 8, 11, 13, 16, 17, 18]); assert.equal(P.darf(0), 'atem'); assert.equal(P.darf(MITTE), null); P.setze(0, true); assert.ok(!P.hat(1) && P.hat(-1)); assert.deepEqual(P.frei().sort((a, b) => a - b), [1, 5, 6]);
  const Q = new Stand(); Q.S[1] = -1; Q.S[5] = -1; Q.letzt = 6; Q.dran = 1; assert.deepEqual(Q.schau(0), [0], 'zwischen zwei Fremden kippt das neue Licht sofort'); assert.deepEqual(Q.setze(0), [0]); assert.equal(Q.S[0], -1); const E = new Stand(); E.S[7] = 1; assert.deepEqual([0, 2].map((i) => { const k = E.kopie(); k.dran = -1; return k.schau(i).length; }), [0, 0], 'ein einzelner Fremder reicht nicht');
  const r = wuerfel(9), D = new Denker(); let ersteGewinnt = 0; for (let i = 0; i < 60; i++) { const { P: F, Z } = partie(D, D, r, { tiefe: 1, laune: 0.6 }); assert.equal(Z.length, 24); assert.equal(F.zahl(1) + F.zahl(-1), 24); assert.ok(Math.abs(F.sieger) === 1); assert.ok(Z.filter((z) => z.atem).length <= 2); if (F.zahl(1) === 12) assert.equal(F.sieger, -1); ersteGewinnt += F.sieger > 0; } assert.ok(ersteGewinnt > 12 && ersteGewinnt < 48, `Anziehender ${ersteGewinnt} von 60`);
  for (let g = 0; g < 8; g++) for (let i = 0; i < 25; i++) assert.equal(rueck(dreh(i, g), g), i); { const A = new Stand(), B = new Stand(); A.setze(6); B.setze(18); A.setze(0); B.setze(24); assert.equal(A.spur(), B.spur(), 'gedreht ist dasselbe Brett'); }
});

test('Der Gegner lernt: Nach Übung schlägt er den, der er war', { timeout: 120000 }, () => {
  const neu = new Denker(), alt = new Denker(); for (const _ of neu.uebe(300, 3)) void _; assert.equal(neu.uebte, 300); let s = 0; const r = wuerfel(4), n = 120; for (let i = 0; i < n; i++) { const e = i % 2 ? partie(alt, neu, r) : partie(neu, alt, r); s += (i % 2 ? -1 : 1) === e.P.sieger ? 1 : 0; } assert.ok(s / n > 0.58, `geübt gewinnt ${s} von ${n}`); const j = JSON.parse(JSON.stringify(neu.zustand())), k = new Denker(j); assert.deepEqual(k.zustand(), j); assert.ok(new Denker({ W: ['x', 9e9], narben: { boese: 1 } }).W.every(Number.isFinite));
});

test('Derselbe Trick gelingt kein zweites Mal: Narben gelten auch auf dem gedrehten Brett', { timeout: 120000 }, () => {
  const D = new Denker(), r = wuerfel(12); let gefunden = 0; for (let i = 0; i < 24 && gefunden < 3; i++) { const stark = new Denker(); for (const _ of stark.uebe(20, i)) void _; const { P, Z } = partie(D, stark, r, { tiefe: 1 }); if (P.sieger > 0 || !D.narbe(Z, 1)) continue; gefunden++; const k = Object.keys(D.narben).at(-1), z = Z.find((q) => q.P.dran === 1 && q.P.spur() === k); assert.ok(z); for (let v = 0; v < 6; v++) { const q = D.ziehe(z.P, { tiefe: 1, laune: 1, r }); assert.ok(!(q.feld === z.feld && q.atem === z.atem), 'der falsche Zug kommt nicht wieder'); assert.ok(q.erkannt); } } assert.ok(gefunden > 0);
});

// ────────────────────────────────────────────────────────────────────── Gedächtnis ──

test('Am Brett wird zu jedem Anlass etwas gesagt, in beiden Sprachen, und kein Platzhalter bleibt stehen', () => {
  const k = Object.keys(WORTE.erster); assert.deepEqual(Object.keys(WORTE.geist).sort(), [...k].sort()); for (const wer of ['erster', 'geist']) for (const a of k) for (const l of ['de', 'en']) { assert.equal(WORTE[wer][a].de.length, WORTE[wer][a].en.length, `${wer}/${a}`); const war = {}; let vor = ''; for (let i = 0; i < 24; i++) { const ohne = i > 11, s = satz(wer, a, l, ohne ? {} : { u: 60, x: 'Mira' }, war); assert.ok(s.length > 1 && !/[{}]/.test(s), `${wer}/${a}: ${s}`); if (!ohne) assert.notEqual(s, vor, 'zweimal derselbe Satz'); vor = s; } }
  const V = { wo: RICHTUNG.de[3], k: 2, u: 60, arten: 41, ahn: 'Koral', n: 17 }, S = new Set(); let g = 0, x; for (let i = 0; i < GEHEIMNISSE.length; i++) { [x, g] = geheimnis(g, 'de', V); S.add(x); } assert.equal(S.size, GEHEIMNISSE.length, 'eines kam doppelt'); for (const y of S) assert.ok(!/[{}]/.test(y)); [x, g] = geheimnis(g, 'de', V); assert.ok(S.has(x) && g === 1, 'danach geht es von vorn los'); assert.equal(geheimnis(0, 'de', {})[0], '', 'ohne Zahlen schweigt er'); assert.equal(RICHTUNG.de.length, 8); assert.equal(RICHTUNG.en.length, 8);
});
test('Nach einer verlorenen Partie weiß er, wo es schiefging', { timeout: 120000 }, () => {
  let narben = 0, partien = 0; for (let s = 1; s < 9; s++) { const E = new Denker(), G = new Denker({ W: [0.45, 0.25, -0.25, 0.3, 0.1, 0.05, 0.1, 0.1, 0, 0, 0] }), P = new Stand(), Z = [], r = wuerfel(s); while (!P.fertig) { const er = P.dran === -1, z = er ? E.ziehe(P, { tiefe: 2, laune: 0.4, r }) : G.ziehe(P, { tiefe: 4, laune: 0.05, r }); Z.push({ P: P.alsText(), feld: z.feld, atem: z.atem }); P.setze(z.feld, z.atem); } if (P.sieger !== 1) continue; partien++; const it = arbeit({ art: 'uebe', d: E.zustand(), Z, sieger: 1, seite: -1, verlor: true, partien: 0, seed: 1 }); let q; do q = it.next(); while (!q.done); if (q.value.narbe) { narben++; assert.equal(Object.keys(q.value.d.narben).length, 1); } assert.equal(q.value.d.n, 1); } assert.ok(partien > 3, `nur ${partien} verloren`); assert.ok(narben >= partien - 1, `${narben} von ${partien}`);
});
test('Was am Brett gelernt wurde, bleibt: Üben im Rechenfaden, Speichern, Laden', () => {
  const M = new Gedaechtnis(), B = M.tisch('erster'), it = arbeit({ art: 'uebe', d: new Denker().zustand(), partien: 6, seed: 3 }); let r; do r = it.next(); while (!r.done); assert.equal(r.value.d.u, 6); const D = new Denker(r.value.d); assert.notDeepEqual(D.W, new Denker().W); B.d = D.zustand(); B.n = 4; B.s = 2; B.g = 1; assert.deepEqual(M.brettpartie({ wer: 'erster', sieg: 1 }), { ersterSieg: true, lohn: 2 }); assert.deepEqual(M.brettpartie({ wer: 'erster', sieg: 1 }), { ersterSieg: false, lohn: 0 });
  const N = new Gedaechtnis().lies(JSON.parse(JSON.stringify(M.zustand()))); assert.deepEqual(N.brett.erster, B); assert.deepEqual(new Denker(N.brett.erster.d).W, D.W); for (const kaputt of [{ v: 1, brett: 7 }, { v: 1, brett: { erster: { n: 'x', d: { W: [1, 'a'] } } } }]) { const K = new Gedaechtnis().lies(kaputt); new Denker(K.tisch('erster').d).ziehe(new Stand(), { tiefe: 1 }); }
});
test('Was die Gegner sich merken, übersteht Speichern und Laden, auch wenn jemand daran herumgeschrieben hat', () => {
  const M = new Gedaechtnis(), leute = (v) => [{ i: 3, z: [0.5, 0.5, 0.5, 0.9, 0.5], vorn: v, erwischt: 2, geklaut: 0 }, { i: 4, z: [0.5, 0.5, 0.9, 0.2, 0.5], vorn: false, erwischt: 0, geklaut: 1 }], namen = { 3: 'Zumo', 4: 'Lira' }; const a = M.partie({ ort: 'o1', art: 'punkte', sieg: 1, punkte: 12, zeit: 70, leben: 3, wer: 0, knapp: true, leute: leute(false), namen }); assert.ok(a.best && a.erste && a.ersterSieg && a.lohn === 2); const b = M.partie({ ort: 'o1', art: 'punkte', sieg: 0, punkte: 5, zeit: 70, leben: 3, wer: 1, knapp: false, leute: leute(true), namen }); assert.ok(!b.best && b.lohn === 0); assert.equal(M.wer(3).s, 1); assert.equal(M.wer(3).d, 1); assert.equal(M.kennt('o1').siege, 1);
  M.partie({ ort: 'o2', art: 'quote', sieg: 0, punkte: 9, zeit: 60, leben: 3, wer: -1, leute: [], namen: {} }); assert.equal(M.kennt('o2').best, 0, 'eine verpasste Vorgabe ist keine Bestzeit'); M.partie({ ort: 'o2', art: 'quote', sieg: 1, punkte: 9, zeit: 41, leben: 3, wer: 0, leute: [], namen: {} }); assert.equal(M.kennt('o2').best, 41); const [k, V] = M.spielgeschichte({ wer: 1, sieg: 0, knapp: true, leute: leute(true), namen }, b); assert.ok(k.startsWith('mgE_')); assert.ok(Object.values(V).every((x) => x !== undefined));
  M.ort('o1').spiel = { g: wuerfle(wuerfel(3)), m: { K: 0.8 }, n: 9, p: 40, nr: 1 }; const j = JSON.parse(JSON.stringify(M.zustand())), N = new Gedaechtnis().lies(j); assert.deepEqual(JSON.parse(JSON.stringify(N.zustand())), j); for (const kaputt of [null, 5, { v: 1, platz: 'x', leute: [1], koennen: 'a', geschick: 99, gesehen: 3 }, { v: 1, platz: { '<img>': { best: 1 }, o1: { best: 'x', geist: [1, 'b'], spiel: 4 } } }]) { const Q = new Gedaechtnis().lies(kaputt); assert.ok(Q.koennen >= 0 && Q.koennen <= 1.15 && Q.geschick <= 1); assert.ok(!Q.platz['<img>']); } assert.ok(klemm(2, 0, 1) === 1);
});

test('Alle Texte gibt es auf Deutsch und auf Englisch', async () => {
  globalThis.navigator ??= { language: 'de' }; const { readFileSync } = await import('node:fs'), q = readFileSync(new URL('../../app/src/features/genesis/spiele/texte.js', import.meta.url), 'utf8'), [de, en] = q.split(/\n  en: \{/), k = (s) => new Set([...s.matchAll(/\b(mg\w+): '/g)].map((m) => m[1])), A = k(de), B = k(en); assert.ok(A.size > 120); assert.deepEqual([...A].filter((x) => !B.has(x)), []); assert.deepEqual([...B].filter((x) => !A.has(x)), []); for (const f of ['index', 'rahmen', 'rennen', 'spielfeld', 'gedaechtnis', 'ringflug', 'tauchen']) for (const m of readFileSync(new URL(`../../app/src/features/genesis/spiele/${f}.js`, import.meta.url), 'utf8').matchAll(/(?:\bt|fuell|dazu)\('(mg\w+)'/g)) assert.ok(A.has(m[1]), `${f}: ${m[1]}`);
});
// ─────────────────────────────────────────────────────────────────────────── Lorenfahrt ──

const stollen = new Netz(20261224, 0), loren = (n, meiden) => { const L = []; for (let i = -5; i < 6 && L.length < n; i++) for (let j = -5; j < 6 && L.length < n; j++) { const k = stollen.knoten(i, j); if (k.haus || k.bau) continue; const G = new Gleis(stollen, k, i * 97 + j, { meiden }); if (G.beginne(7)) L.push([k, G, i * 97 + j]); } return L; };

test('Lorenfahrt: Das Gleis hängt zusammen, hat überall Platz und endet an einem wirklichen Ort', () => {
  const o = {}; for (const [, G] of loren(14)) {
    while (G.wahl) G.stelle(G.wahl.seite); assert.ok(G.fertig && G.zielK?.id, 'kein Ziel'); assert.ok(G.lang > 200, `zu kurz: ${G.lang}`);
    for (let i = 1; i < G.x.length; i++) { const l = Math.hypot(G.x[i] - G.x[i - 1], G.z[i] - G.z[i - 1]); assert.ok(l < DS * 1.5, `Lücke von ${l.toFixed(2)} m bei ${i}`); assert.ok(Math.abs(G.y[i] - G.y[i - 1]) < 0.5 * DS + 0.02, `Stufe bei ${i}`); if (i % 3 === 0) { stollen.feld(G.x[i], G.z[i], o); assert.ok(o.d > 0.6, `Fels im Weg bei ${i}: ${o.d.toFixed(2)}`); } }
  }
});
test('Lorenfahrt: Aus derselben Startzahl und denselben Weichen wird derselbe Weg', () => { const [k, , s] = loren(3)[2], bau = () => { const G = new Gleis(stollen, k, s); G.beginne(7); let n = 0; while (G.wahl) G.stelle(n++ % 2); return [G.x.length, G.x.at(-1), G.z.at(-1), G.balken.length, G.zielK.id].join(); }; assert.equal(bau(), bau()); });
test('Lorenfahrt: Wer gut fährt, kommt an; wer nichts tut, nicht', () => { const R = (k) => { const L = loren(22).map(([, G, s]) => rolle(G, k, s)); return L.filter((e) => e.ende === 'da').length / L.length; }; const gut = R(1), mittel = R(0.6), nichts = R(-1); assert.ok(gut > 0.8, `Könner ${gut}`); assert.ok(mittel < gut && mittel > 0.2, `Mittlere ${mittel}`); assert.ok(nichts < 0.1, `ohne Zutun ${nichts}`); });
test('Lorenfahrt: Was hinterherkommt, bleibt stehen, solange man es im Licht ansieht', () => {
  const [, G, s] = loren(1)[0], L = new Lore(G, s); for (let i = 0; i < 260; i++) L.schritt(1 / 30, { seite: 0 }); L.ab = 9; L.finster = 0; L.v = 6; const a = L.ab; L.schritt(1 / 30, { zurueck: true, seite: 0 }); assert.ok(L.ab > a, 'läuft weiter, obwohl man hinsieht'); L.ab = 9; L.v = 6; L.finster = 2; L.schritt(1 / 30, { zurueck: true, seite: 0 }); assert.ok(L.ab < 9, 'bleibt im Dunkeln stehen');
});
test('Lorenfahrt: Unter Balken muss man sich ducken', () => { const [, G, s] = loren(1)[0]; const fahr = (duck) => { const L = new Lore(G, s); let n = 0; while (L.nB < 1 && n++ < 4000 && !L.ende) { L.ab = 40; L.schritt(1 / 30, { duck, bremse: L.v > 5, seite: 0 }); } return L.getroffen; }; assert.equal(fahr(true), 0); assert.equal(fahr(false), 1); });

