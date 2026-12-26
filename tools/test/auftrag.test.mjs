// Die Abnahme des Auftrags „GENESIS“: Material bleibt erhalten, Spielstände bleiben, Geometrie ist wiederholbar, Wege sind begehbar, Folgen dauern an.
//   node --test tools/test/auftrag.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { baue, schaetze, wuerfle, zufall } from '../../app/src/features/genesis/bauhuette/entwuerfe.js';
import { aufbau, betrachte, noten, stimme, umriss } from '../../app/src/features/genesis/bauhuette/urteil.js';
import { FL, deck, schieb } from '../../app/src/features/genesis/bauhuette/werkzeug.js';
import { Geist } from '../../app/src/features/genesis/schoepfung/geist.js';
import { name, pruefe } from '../../app/src/features/genesis/schoepfung/gedanke.js';
import { REZEPTE } from '../../app/src/features/genesis/schoepfung/wissen.js';
import { gehweg } from '../../app/src/features/genesis/schoepfung/gehweg.js';
import { NAMEN, NOETE, gestillt as notGestillt, kannD } from '../../app/src/features/genesis/schoepfung/noete.js';
import { RAETSEL } from '../../app/src/features/genesis/raetsel.js';
import { AMP_KUESTE, LAND_KUESTE } from '../../app/src/features/genesis/region/land.js';
import { REGION } from '../../app/src/features/genesis/region/kueste.js';
import { plane, route } from '../../app/src/features/genesis/region/plan.js';
import { hoehlenplan } from '../../app/src/features/genesis/region/hoehlenplan.js';
import { Karstnetz } from '../../app/src/features/genesis/unten/karst.js';
import { TATEN, ZEICHEN, ahnt, folge, gestillt, neueLage, pruefeLage, wege, weiter } from '../../app/src/features/genesis/region/lage.js';
import { canon, compile, makeSig, parse } from '../../app/src/evolve/lang.js';

const abdruck = (r) => { let h = 2166136261; for (const A of [r.p, r.c, r.s]) for (let i = 0; i < A.length; i++) h = Math.imul(h ^ Math.round(A[i] * 64), 16777619); for (const A of [r.i, r.j]) for (let i = 0; i < A.length; i++) h = Math.imul(h ^ A[i], 16777619); return h >>> 0; };
const burg = (s, mehr = {}) => ({ ...wuerfle({ was: 'burg' }, zufall(s)), v: 2, ...mehr }), ding = (d, s = 7) => ({ was: 'plan', d, gross: 1, s });
/** Anteil der Fläche je Stoff, und ob ein Dreieck je mehr als einen hat */
function stoffe(r) {
  const F = new Map(); let ges = 0, gemischt = 0; for (const L of [r.i, r.j]) for (let i = 0; i < L.length; i += 3) { const K = [L[i], L[i + 1], L[i + 2]], l = K.map((k) => r.s[k * 4] % 64); if (l[0] !== l[1] || l[1] !== l[2]) gemischt++; const [a, b, c] = K.map((k) => [r.p[k * 3], r.p[k * 3 + 1], r.p[k * 3 + 2]]), u = b.map((v, n) => v - a[n]), w = c.map((v, n) => v - a[n]), f = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; F.set(l[0], (F.get(l[0]) || 0) + f); ges += f; } return { gemischt, F: new Map([...F].map(([k, v]) => [k, v / ges])) };
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────────── Material ──
test('Material: Jedes Dreieck hat genau einen Stoff, nah, mittel und fern', () => {
  const D = [burg(97), burg(5, { stoff: 'eis' }), ding({ r: 'schildkroete', gr: 15, siedl: { art: 'stadt', saat: 5 } }), ding({ b: 'haus', teil: ['beine'] }), ding({ r: 'pilzhaus' }), ding({ r: 'steg' }), ding({ r: 'drache' })]; for (const g of D) for (const fein of [1, 0.3, 0.1]) { const { gemischt, F } = stoffe(baue(g, { tief: 1, fein })); assert.equal(gemischt, 0, `${g.was} ${g.d?.r || ''} fein ${fein}: ${gemischt} Dreiecke mit zwei Stoffen`); for (const l of F.keys()) assert.ok(Object.values(FL).includes(l), `Lage ${l}`); }
});
test('Material: Was nah aus Stein, Holz oder Horn ist, ist es auch in der Ferne', () => {
  const art = (l) => ([FL.quader, FL.ziegel, FL.putz, FL.bruch, FL.kalk, FL.marmor, FL.fels, FL.fels2].includes(l) ? 'stein' : [FL.dielen, FL.bretter, FL.holz, FL.wurzel, FL.boot].includes(l) ? 'holz' : [FL.eisen, FL.rost, FL.metall].includes(l) ? 'eisen' : l);
  for (const g of [burg(97), burg(11), ding({ r: 'schildkroete', gr: 8 }), ding({ r: 'schiff' }), ding({ r: 'scheune' })]) { const sum = (r) => { const A = new Map(); for (const [l, v] of stoffe(r).F) A.set(art(l), (A.get(art(l)) || 0) + v); return A; }, nah = sum(baue(g, { tief: 1, fein: 1 })), fern = sum(baue(g, { tief: 1, fein: 0.3 })), top = [...nah].sort((a, b) => b[1] - a[1])[0]; assert.ok((fern.get(top[0]) || 0) > 0.25, `${g.was} ${g.d?.r || ''}: ${top[0]} nah ${top[1].toFixed(2)}, fern ${(fern.get(top[0]) || 0).toFixed(2)}`); }
});
test('Material übersteht Speichern, Laden und den Weg durch einen Arbeitsfaden', () => {
  for (const g of [burg(23), ding({ r: 'schildkroete', gr: 12, siedl: { art: 'dorf', saat: 3 } }), ding({ r: 'baumhaus' })]) { const a = baue(g, { tief: 1 }), b = baue(JSON.parse(JSON.stringify(g)), { tief: 1 }); assert.equal(abdruck(a), abdruck(b)); const { p, c, s, i, j } = a, d = structuredClone({ p, c, s, i, j }); assert.equal(abdruck(a), abdruck(d)); assert.deepEqual(stoffe(a), stoffe(d)); }
});

// ────────────────────────────────────────────────────────────────────────────────────────────────── Alte Stände ──
test('Bauten aus 0.12.1 stehen nach dem Laden noch genauso: jede Wand, jeder Boden, Höhe und Umfang', () => {
  const { L } = JSON.parse(readFileSync(new URL('./entwuerfe_0121.json', import.meta.url), 'utf8')), key = (f) => [f.t, ...['x', 'z', 'r', 'x0', 'z0', 'x1', 'z1', 'y', 'y0', 'y1', 'hx', 'hz', 'd', 'b'].map((k) => (f[k] === undefined ? '' : Math.round(f[k] * 50)))].join(','), h = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return (x >>> 0).toString(36); };
  assert.ok(L.length > 60); for (const q of L) { const r = baue(q.g, { tief: 1 }), w = `${q.g.was} ${q.g.s}`; assert.equal(r.fest.length, q.n, w); assert.equal(h(r.fest.map(key).sort().join('|')), q.fest, `${w}: Wände oder Böden verschoben`); assert.ok(Math.abs(r.hoehe - q.hoehe) < 0.02, `${w}: Höhe`); assert.ok(Math.abs(r.radius - q.radius) < 0.8, `${w}: Umfang`); }
});
test('Ein alter, leerer oder kaputter Stand der Region wird gültig, ein guter bleibt', () => {
  for (const j of [null, undefined, 7, 'x', [], { schuetz: 'ja', riff: 'NaN', kennt: 5, steine: [[1, 'x']] }]) { const Z = pruefeLage(j); assert.deepEqual(Object.keys(Z), Object.keys(neueLage())); assert.ok(Z.riff >= 0 && Z.riff <= 1); assert.equal(folge(Z).suess >= 0, true); }
  const Z = neueLage(); Z.kennt.brunnen = 1; Z.schuetz = 1; Z.riff = 0.63; Z.steine = [[1.5, -2]]; Z.wann.brunnen_voll = 12.5; assert.deepEqual(pruefeLage(JSON.parse(JSON.stringify(Z))), Z);
});

// ─────────────────────────────────────────────────────────────────────────────────────────────── Wiederholbarkeit ──
test('Gleicher Plan, gleiche Saat, gleiches Netz; die Grafikstufe verschiebt weder Tor noch Mauer', () => {
  for (const s of [101, 211, 307]) { const g = burg(s); assert.equal(abdruck(baue(g, { tief: 1 })), abdruck(baue(g, { tief: 1 }))); const a = baue(g, { tief: 1, fein: 1 }), b = baue(g, { tief: 1, fein: 0.3 }), W = (r) => r.fest.filter((f) => f.t === 'w' || f.t === 'r').map((f) => [f.t, ...['x', 'z', 'r', 'x0', 'z0', 'x1', 'z1'].map((k) => (f[k] === undefined ? '' : Math.round(f[k] * 20)))].join()).sort(); assert.deepEqual(W(b), W(a), `Burg ${s}`); }
  for (const r of ['schildkroete', 'steg', 'pilzhaus', 'riesenrad']) if (REZEPTE[r]) assert.equal(abdruck(baue(ding({ r }), { tief: 1 })), abdruck(baue(ding({ r }), { tief: 1 })), r);
});
test('Fernstufe aus dem Plan, auf nie benutzten Startzahlen: wenige Dreiecke, dieselbe Silhouette', () => {
  let I = 0, T = 0, N = 0, n = 0, schlecht = 1; for (const s of [2003, 2011, 2017, 2027, 2029, 2039, 2053, 2063]) { const g = burg(s), nah = baue(g, { tief: 1, vorn: 0, fein: 1 }), fern = baue(g, { tief: 1, vorn: 0, fein: 0.1 }), R = Math.max(nah.radius, nah.hoehe * 0.55) * 1.04; T += (fern.i.length + fern.j.length) / 3; N += (nah.i.length + nah.j.length) / 3; for (let a = 0; a < 8; a++) for (const e of [0.0873, 0.5236]) { const A = maske(nah, a * 0.7854, e, R, nah.hoehe / 2), B = maske(fern, a * 0.7854, e, R, nah.hoehe / 2); let q = 0, v = 0; for (let i = 0; i < A.length; i++) { if (A[i] && B[i]) q++; if (A[i] || B[i]) v++; } I += q / v; schlecht = Math.min(schlecht, q / v); n++; } }
  console.log(`  Fernstufe: im Mittel ${Math.round(T / 8)} statt ${Math.round(N / 8)} Dreiecke, Überlappung ${((100 * I) / n).toFixed(2)} %, schlechteste Ansicht ${(100 * schlecht).toFixed(1)} %`); assert.ok(T / 8 < 2600, `${T / 8} Dreiecke`); assert.ok(I / n > 0.965, `${I / n}`); assert.ok(schlecht > 0.9, `${schlecht}`);
});
/** Belegte Punkte eines Netzes in einer schrägen Parallelansicht, 128 × 128 wie in der Probe des Auftrags */
function maske(r, a, e, R, hm) { const k = umriss(r, a, e, R, hm, 128); return Array.isArray(k) || ArrayBuffer.isView(k) ? k : k.m || k.bild; }

// ─────────────────────────────────────────────────────────────────────────────────────────────────────── Urteil ──
test('Ein Wert, der nichts verändert, bringt keinen Punkt: Saat 97, Schmuck 0,51 gegen 0,99', () => {
  const g = wuerfle({ was: 'burg' }, zufall(97)), a = { ...g, schmuck: 0.51 }, b = { ...g, schmuck: 0.99 }, A = { was: 'burg' }; assert.equal(abdruck(baue(a, { tief: 1 })), abdruck(baue(b, { tief: 1 })), 'die Bauten sind gleich'); assert.equal(schaetze(a, A), schaetze(b, A), 'also auch die Vorauswahl');
  const Ma = betrachte(a), Mb = betrachte(b); assert.equal(Ma.ganz, Mb.ganz); assert.deepEqual(noten(Ma, A), noten(Mb, A)); for (const x of [{ id: 1, neigung: 0 }, { id: 9, neigung: 1 }, { id: 23, neigung: 2 }]) assert.equal(stimme(x, Ma, noten(Ma, A), { hoch: 0.4, gross: -0.2, schmuck: 1, turm: 0 }), stimme(x, Mb, noten(Mb, A), { hoch: 0.4, gross: -0.2, schmuck: 1, turm: 0 })); assert.notEqual(schaetze({ ...g, schmuck: 0.3 }, A), schaetze(b, A), 'wer wirklich etwas ändert, wird anders beurteilt');
  // Dasselbe über viele Bauten: Sehen zwei gleich aus, bekommen sie dieselbe Note
  let n = 0; for (const was of ['burg', 'turm', 'haus', 'kirche', 'palast']) for (const s of [3, 17, 44]) { const q = wuerfle({ was }, zufall(s)); for (const [k, v] of [['schmuck', 0.7], ['schmuck', 0.95], ['licht', q.licht]]) { const p = { ...q, schmuck: 0.6, [k]: v }, o = { ...q, schmuck: 0.6 }; if (betrachte(p).ganz === betrachte(o).ganz) { n++; assert.equal(schaetze(p, { was }), schaetze(o, { was }), `${was} ${s} ${k}`); } } } assert.ok(n > 20);
});
test('Reine Farbvarianten sind dieselbe Idee', () => { const g = burg(31), a = betrachte({ ...g, farbe: 'rot' }), b = betrachte({ ...g, farbe: 'blau' }); assert.equal(a.kern, b.kern); assert.notEqual(a.ganz, b.ganz); assert.deepEqual(aufbau(g, a), aufbau(g, b)); });

// ───────────────────────────────────────────────────────────────────────────── Frei erfunden, ohne Sonderfall ──
test('Was es noch nie gab: Erfindungen aus Aufgaben, mit denselben Verfahren gebaut, jede steht, trägt mehrere Stoffe und hat einen Namen', () => {
  const G = new Geist({}), W = [['leuchten'], ['klang', 'wasser'], ['waerme', 'tragen'], ['nahrung'], ['wasser', 'licht'], ['wohnen', 'wasser']], P = [], echt = Math.random; Math.random = zufall(26); G.saat = 20261226; for (const tut of W) G.gruebeln({ tut, von: [], form: null }, (p) => { if (p) G.gebaut(p); P.push(p); }); for (let i = 0; i < 4000 && G.L.length; i++) G.frame(); Math.random = echt; const gut = P.filter(Boolean); assert.ok(gut.length >= 4, `${gut.length} von ${W.length} Aufgaben gelöst`);
  const da = new Set(); for (const p of gut) { const d = pruefe({ r: 'erfindung', erf: p }); assert.ok(d, 'gültiger Gedanke'); const r = baue(ding(d), { tief: 1 }), S = stoffe(r); assert.equal(S.gemischt, 0); assert.ok(S.F.size >= 2, 'mehr als ein Stoff'); for (const v of r.p) if (!Number.isFinite(v)) assert.fail('Punkt ist keine Zahl'); let tief = 9; for (let i = 1; i < r.p.length; i += 3) tief = Math.min(tief, r.p[i]); assert.ok(tief < 0.25, `steht nicht: ${tief}`); assert.ok((r.i.length + r.j.length) / 3 < 125000, `${(r.i.length + r.j.length) / 3} Dreiecke, eine Burg hat 113 000`); { const f = baue(ding(d), { tief: 1, fein: 0.3 }); assert.ok((f.i.length + f.j.length) / 3 < 12000, 'fern zu schwer'); } assert.equal(abdruck(r), abdruck(baue(ding(JSON.parse(JSON.stringify(d))), { tief: 1 })), 'gespeichert und geladen dasselbe'); da.add(p.n.join('+')); assert.ok(name(d).de.length > 2 && name(d).en.length > 2); } assert.ok(da.size >= gut.length - 1, 'verschieden');
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────── Begehbar ──
/** Läuft mit der Kollision der App durch ein Bauwerk: höchste erreichte Stelle und ob man in die Mitte kommt */
function laufe(r, g = 0.35, rad = 0.42) {
  const F = r.fest, R = r.radius + 6, da = new Map(), Q = [], add = (i, j, y) => { const k = `${i},${j},${Math.round(y * 2.2)}`; if (da.has(k)) return; da.set(k, 1); Q.push([i, j, y]); }; add(0, Math.round(R / g), 0); let top = 0, mitte = false;
  while (Q.length && da.size < 300000) { const [i, j, y] = Q.pop(); top = Math.max(top, y); if (Math.hypot(i, j) * g < 2.5) mitte = true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = (i + a) * g, z = (j + b) * g; if (Math.hypot(x, z) > R + 2) continue; const p = { x, z }; schieb(F, p, rad, y, y + 1.7); if (Math.hypot(p.x - x, p.z - z) > 0.2) continue; const d = deck(F, x, z, y + 0.62), h = d > -1e8 ? Math.max(-0.07, d) : -0.07; if (h < y - 3.2) continue; const c = { x, z }; schieb(F, c, rad, h, h + 1.7); if (Math.hypot(c.x - x, c.z - z) > 0.2) continue; add(i + a, j + b, h); } } return { top, mitte };
}
test('Zwanzig Burgen mit frischen Startzahlen: durch das Tor in den Hof und hinauf auf die Türme', () => { for (let s = 3001; s < 3021; s++) { const r = baue(burg(s), { tief: 1 }), q = laufe(r); assert.ok(q.mitte, `Burg ${s}: der Hof ist zu`); assert.ok(q.top > r.hoehe * 0.4, `Burg ${s}: nur ${q.top.toFixed(1)} von ${r.hoehe.toFixed(1)} m`); } });

const GANZ = makeSig({ name: 'landschaft', in: [{ n: 'x', lo: -60, hi: 60 }, { n: 'z', lo: -60, hi: 60 }], out: [{ n: 'hoehe', lo: -1, hi: 1 }] }), land = compile(canon(parse(LAND_KUESTE, GANZ, null), null)), I = new Float64Array(2), O = new Float64Array(1), h = (x, z) => { I[0] = x * 0.001; I[1] = z * 0.001; land(I, null, O); return O[0] * AMP_KUESTE; };
const plan = plane({ ...REGION, h });
test('Die Küste entsteht aus dem Gelände, immer gleich: Dorf, Hafen mit Vierteln, Höhle, Siedlung im Meer, Berufe, Handel und stille Landschaften', () => {
  const q = plane({ ...REGION, h }), nackt = ({ A, netz, ...r }) => JSON.stringify([r, netz.K, netz.S.map((s) => s.P)]); assert.equal(nackt(q), nackt(plan)); for (const id of ['dorf', 'hafen', 'quelle', 'hoehle', 'meer', 'turm']) assert.ok(plan.O[id], id); assert.ok(plan.viertel.length >= 3); assert.equal(new Set(plan.viertel.map((v) => v.art)).size, plan.viertel.length); assert.ok(plan.leute.length > 6 && plan.handel.length > 5 && plan.stille.length > 0); assert.ok(new Set(plan.orte.map((o) => o.volk)).size >= 3, 'drei Völker'); assert.ok(plan.O.meer && h(plan.O.meer.x, plan.O.meer.z) < -4, 'die Siedlung im Meer liegt im Meer'); assert.ok(plan.bach.every((p, i, L) => !i || h(p[0], p[1]) <= h(L[i - 1][0], L[i - 1][1]) + 1.2), 'der Bach läuft bergab');
});
test('Jeder Ort an Land ist zu Fuß erreichbar: trocken, nirgends zu steil, ohne Sprung', () => {
  const { O } = plan, len = (P) => P.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0); for (const b of ['hafen', 'quelle', 'hoehle', 'muehle', 'bruch', 'saline', 'turm', 'weide', 'acker']) { if (!O[b]) continue; const R = route(plan.netz, O.dorf, O[b]); assert.ok(R && R.length > 2, `Dorf → ${b}`); assert.ok(len(R) < 3.2 * Math.hypot(O[b].x - O.dorf.x, O[b].z - O.dorf.z) + 120, `Dorf → ${b}: Umweg`); for (let i = 2; i < R.length - 1; i++) assert.ok(Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]) < 9, `Dorf → ${b}: Sprung`); }
  for (const s of plan.netz.S) for (const p of s.P) if (!p[3]) assert.ok(h(p[0], p[1]) > -0.35, `Weg ${s.i} unter Wasser bei ${p.map((v) => v.toFixed(0))}`);
});
test('Die Höhle führt vom Tor in der Klippe bis unter den Dorfbrunnen, an der Quelle vorbei', () => { const k = hoehlenplan(plan, h), N = new Karstnetz(k), W = N.weg(N.punkt('tor'), N.punkt('schacht')).map((x) => x[1].id); assert.equal(W.at(-1), 'schacht'); assert.ok(W.includes('einsturz')); assert.ok(N.weg(N.punkt('tor'), N.punkt('quellkammer')).length > 0); const S = N.punkt('schacht'); assert.ok(Math.hypot(S.x - plan.O.dorf.x, S.z - plan.O.dorf.z) < 3); });
test('Wege auf Zuruf gehen um Wasser und Steilhänge herum', () => { const G = { h: (x, z) => 4 + 0.04 * x + (Math.abs(z) < 40 && Math.abs(x) < 9 ? 12 : 0), tief: (x, z) => (Math.hypot(x + 40, z) < 16 ? 2 : 0) }, w = gehweg(G, { x: -80, z: 0 }, { x: 70, z: 0 }, { nahe: 5 }); assert.ok(w); for (const [x, z] of w.weg) { assert.ok(Math.hypot(x + 40, z) >= 14, 'durchs Wasser'); assert.ok(!(Math.abs(z) < 38 && Math.abs(x) < 7), 'über die Klippe'); } });

// ─────────────────────────────────────────────────────────────────────────────────────── Die Karstquelle: Folgen ──
const loese = (Z, erste, W = { kroete: true }) => { for (let i = 0; i < 9 && !gestillt(Z); i++) { const w = wege(Z, W), p = i ? w[0] : w.find((q) => q[0] === erste) || w[0]; assert.ok(p, 'es gibt immer einen Weg'); const T = TATEN[p[0]]; assert.ok(T.geht(Z, W)); T.tu(Z); } return Z; };
test('Karstquelle: Man kann das Problem sehen, bevor jemand davon spricht', () => { const Z = neueLage(); assert.equal(ahnt(Z), false); Z.kennt.brunnen = 1; Z.kennt.riff = 1; assert.equal(ahnt(Z), true); assert.ok(ZEICHEN.length >= 6); });
test('Karstquelle: zwei Lösungen, jede verändert einen Weg, eine Arbeit und das Riff, und es bleibt so – auch nach Speichern und Laden', () => {
  const vor = folge(neueLage(), false), A = loese(neueLage(), 'raeumen'), B = loese(neueLage(), 'bohle'); A.frei = 1; for (const [Z, was] of [[A, 'Kanal'], [B, 'Schildkröte']]) { const F = folge(Z, !!Z.frei); assert.ok(gestillt(Z), was); assert.notEqual(F.stollen, vor.stollen, `${was}: ein Weg ist anders`); assert.notEqual(F.dorf, vor.dorf, `${was}: jemand arbeitet anders`); assert.ok(F.riffZiel > vor.riffZiel + 0.3, `${was}: das Riff erholt sich`); const r0 = Z.riff; weiter(Z, 40, !!Z.frei); assert.ok(Z.riff > r0 + 0.3); const L = pruefeLage(JSON.parse(JSON.stringify(Z))); assert.deepEqual([L.schuetz, L.dienst, L.riff, L.brunnen], [Z.schuetz, Z.dienst, Z.riff, Z.brunnen]); weiter(Z, 400, !!Z.frei); assert.ok(Z.riff > 0.6, `${was}: auch viel später noch`); } assert.notEqual(folge(A, true).stollen, folge(B, false).stollen, 'die Lösungen sind verschieden');
});
test('Karstquelle: Ist das Problem behoben, gibt es keine Aufgabe mehr; ohne erreichbare Schildkröte wird ihr Weg nicht angeboten', () => { const Z = loese(neueLage(), 'raeumen'); Z.frei = 1; assert.deepEqual(wege(Z), []); assert.ok(wege(neueLage(), { kroete: false }).every((w) => w[0] === 'raeumen')); assert.equal(new Set(wege(neueLage()).map((w) => w[0])).size, 2); });
test('Karstquelle: unterbrochen und wiedergekommen geht es dort weiter, wo man war', () => { let Z = neueLage(); TATEN.bohle.tu(Z); TATEN.richten.tu(Z); Z = pruefeLage(JSON.parse(JSON.stringify(Z))); const w = wege(Z).find((q) => q[0] === 'fuellen'); assert.deepEqual(w, ['fuellen', 'bringen']); });

// ─────────────────────────────────────────────────────────────────────────────────────── Bedürfnisse und Rätsel ──
test('Nöte: Jede hat mindestens zwei Wege, und jede lässt sich mit etwas stillen, das GENESIS bauen kann', () => {
  for (const k of NAMEN) { const N = NOETE[k]; assert.ok(N.wege.length >= 2, k); if (!['gleich', 'mutter', 'ding'].includes(N.was)) { const D = Object.keys(REZEPTE).filter((r) => kannD({ r }, N.was)); assert.ok(D.length > 2, `${k}: ${D.length} Dinge`); if (N.ding) assert.ok(pruefe(N.ding), k); } }
  const U = (da) => ({ nass: () => false, neu: (was) => da === was, gleich: () => null, wesen: () => null, habeDing: () => false }); assert.equal(notGestillt({ t: 'durst' }, { x: 0, z: 0 }, U('')), null); assert.equal(notGestillt({ t: 'durst' }, { x: 0, z: 0 }, U('wasser')), 'bauen'); assert.equal(notGestillt({ t: 'dunkel', gab: 1 }, { x: 0, z: 0 }, U('')), 'bringen');
});
test('Strahlrätsel: dreihundert Startzahlen, jedes lösbar und keines schon gelöst', () => {
  for (let s = 0; s < 300; s++) { const r = new RAETSEL.strahl({ o: { id: `probe${s}`, x: 0, z: 0, R: 30, d: 0 }, O: { hoehe: () => 0, schiebe: () => false }, K: { ton() {}, akkord() {} }, stufe: s % 10, H: { x: 0, y: 0, z: 0, lx: 0, lz: 0 }, farbe: () => [1, 1, 1], toene: [220, 247, 262, 294, 330, 349, 392, 440] }), n = r.N.length, voll = () => { const W = r._weg(); return W.length === n && r.N[W.at(-1)].herz; }; assert.equal(voll(), false, `Startzahl ${s} ist schon gelöst`); for (const q of r.N) if (!q.herz) { const i = q.Z.indexOf(q.nach); assert.ok(i >= 0, `Startzahl ${s}: das Ziel fehlt`); if (!q.quelle) q.k = i; } assert.equal(voll(), true, `Startzahl ${s} ist unlösbar`); }
});
