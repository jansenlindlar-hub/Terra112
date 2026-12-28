// Die Bauhütte: Versteht sie Sätze, baut sie alles, kommt man überall hinein, und übersteht ihr Stand das Speichern?

import { probiere } from '../../app/src/kern/einsatz.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { auftrag } from '../../app/src/features/genesis/bauhuette/auftrag.js';
import { HALB, aendere, baue, schaetze, wuerfle, zufall } from '../../app/src/features/genesis/bauhuette/entwuerfe.js';
import { FL, deck, massiv, schieb } from '../../app/src/features/genesis/bauhuette/werkzeug.js';

const g0 = (was, s = 97, mehr = {}) => ({ ...wuerfle({ was }, zufall(s)), ...mehr });

test('Sätze werden verstanden, deutsch und englisch', () => {
  const L = [['Bau mir eine Burg', 'bau', 'burg'], ['Bau mir eine burk', 'bau', 'burg'], ['build me a haunted castle', 'bau', 'burg'], ['Kannst du mir bitte einen Leuchtturm bauen?', 'bau', 'leuchtturm'], ['Genesis bau hier eine Brücke über den Fluss', 'bau', 'bruecke'], ['Ich hätte gern einen Garten', 'bau', 'garten'], ['a labyrinth please', 'bau', 'labyrinth'], ['Bau mir ein Raumschiff', 'erfinde'], ['wie weit seid ihr', 'stand'], ['schneller', 'schneller'], ['reiß die Burg ab', 'weg', 'burg'], ['das ist wunderschön', 'lob'], ['asdf qwer', 'unklar']];
  for (const [x, art, was] of L) { const A = auftrag(x, false); assert.equal(A.art, art, x); if (was) assert.equal(A.was, was, x); }
  const E = auftrag('baue eine große Burg mit acht Türmen aus Eis'); assert.equal(E.stoff, 'eis'); assert.equal(E.zahl.turm, 8); assert.ok(E.gross > 1);
  for (const [x, f] of [['höher', (A) => A.aendern.hoch > 1], ['mehr Türme', (A) => A.aendern.teil[0] === 'turm'], ['aus Gold', (A) => A.stoff === 'gold'], ['make it taller', (A) => A.aendern.hoch > 1], ['gruseliger', (A) => A.aendern.stimmung === 'grusel'], ['bau die mauer höher', (A) => A.aendern.hoch > 1]]) { const A = auftrag(x, true); assert.equal(A.art, 'aendern', x); assert.ok(f(A), x); }
});

test('Jedes Bauwerk entsteht, oben wie unten, ohne kaputte Punkte, und immer gleich', () => {
  for (const was of Object.keys(HALB)) for (const [s, o, m] of [[97, { tief: 1 }, {}], [388, { tief: 1, fein: 0.3 }, {}], [679, { tief: 0.8, dunkel: true }, { stimmung: 'grusel' }]]) {
    const g = g0(was, s, m), r = baue(g, o), n = r.p.length / 3; assert.ok(r.stuecke > 3, was); for (const v of r.p) if (!Number.isFinite(v)) assert.fail(`${was}: Punkt ist keine Zahl`); for (const L of [r.i, r.j]) for (const i of L) if (i >= n) assert.fail(`${was}: Dreieck ohne Punkt`);
    for (let k = 1; k <= 256; k++) assert.ok(r.zi[k] >= r.zi[k - 1] && r.zj[k] >= r.zj[k - 1]); assert.equal(r.zi[256], r.i.length, was); assert.equal(r.zj[256], r.j.length, was); const l = new Set(); for (let i = 0; i < r.s.length; i += 4) l.add(r.s[i] % 64); for (const x of l) assert.ok(Object.values(FL).includes(x), `${was}: Lage ${x}`);
    assert.ok((r.i.length + r.j.length) / 3 < (o.fein ? 40000 : 190000), `${was}: ${(r.i.length + r.j.length) / 3} Dreiecke`); const q = baue(g, o); assert.deepEqual(q.p.slice(0, 3000), r.p.slice(0, 3000));
  }
});

test('Umbauen: Was gleich bleibt, bleibt stehen', () => {
  const g = g0('burg'), alt = baue(g, { tief: 1 }), hoch = aendere(g, { aendern: { hoch: 1.3 } }), neu = baue(hoch, { tief: 1, alt: alt.h }); assert.ok(neu.hart > neu.stuecke * 0.4, `${neu.hart} von ${neu.stuecke}`); assert.ok(neu.neu < neu.stuecke); assert.ok(neu.zi[0] > 0, 'das Alte ist von Anfang an zu sehen');
  const t = aendere(g, { aendern: { teil: ['turm', 1] } }); assert.ok(t.tuerme > g.ecken); assert.equal(aendere(g, { stoff: 'eis' }).stoff, 'eis'); assert.ok(schaetze({ ...g, stoff: null }, { was: 'burg', stoff: 'eis' }) < schaetze({ ...g, stoff: 'eis' }, { was: 'burg', stoff: 'eis' }));
});

/** Läuft mit der Kollision der App durch ein Bauwerk */
function laufe(r, g = 0.35, rad = 0.42) {
  const F = r.fest, R = r.radius + 6, da = new Map(), Q = [], add = (i, j, y) => { const k = `${i},${j},${Math.round(y * 2.2)}`; if (da.has(k)) return; da.set(k, [i * g, j * g, y]); Q.push([i, j, y]); }; add(0, Math.round(R / g), 0); let top = 0, mitte = false;
  while (Q.length && da.size < 300000) { const [i, j, y] = Q.pop(); top = Math.max(top, y); if (Math.hypot(i, j) * g < 2.5) mitte = true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = (i + a) * g, z = (j + b) * g; if (Math.hypot(x, z) > R + 2) continue; const p = { x, z }; schieb(F, p, rad, y, y + 1.7); if (Math.hypot(p.x - x, p.z - z) > 0.2) continue; const d = deck(F, x, z, y + 0.62), h = d > -1e8 ? Math.max(-0.07, d) : -0.07; if (h < y - 3.2) continue; const c = { x, z }; schieb(F, c, rad, h, h + 1.7); if (Math.hypot(c.x - x, c.z - z) > 0.2) continue; add(i + a, j + b, h); } } return { top, mitte };
}
test('Man kommt hinein und auf die Türme', () => {
  for (const [was, m] of [['burg', 0.45], ['turm', 0.5], ['leuchtturm', 0.6], ['pyramide', 0.7], ['mauer', 0.4], ['treppe', 0.6], ['muehle', 0.35], ['kirche', 0.5]]) for (const s of [97, 194, 291]) { const r = baue(g0(was, s), { tief: 1 }), q = laufe(r); assert.ok(q.top > r.hoehe * m, `${was} ${s}: ${q.top.toFixed(1)} von ${r.hoehe.toFixed(1)} m`); assert.ok(q.mitte, `${was} ${s}: die Mitte ist zu`); }
  for (const was of ['palast', 'tempel', 'arena', 'labyrinth', 'tor', 'friedhof', 'garten', 'haus', 'kreis']) assert.ok(laufe(baue(g0(was), { tief: 1 })).mitte, `${was}: die Mitte ist zu`);
});
test('Solange gebaut wird, hält nur auf, was schon steht', () => { const r = baue(g0('turm'), { tief: 1 }), R = r.fest.find((f) => f.t === 'r'), p = { x: R.x + R.r - 0.2, z: R.z }; assert.equal(schieb(r.fest, { ...p }, 0.4, 0, 1.7, 0.01), false); assert.equal(schieb(r.fest, { ...p }, 0.4, 0, 1.7, 1), true); assert.equal(massiv(r.fest, R.x + R.r - 0.2, R.z, 1.2, 0.01), false); });

test('Der Stand übersteht Speichern, Laden und Unsinn', async () => {
  const { Bauhuette } = await import('../../app/src/features/genesis/bauhuette/bauhuette.js'), B = Object.create(Bauhuette.prototype); Object.assign(B, { R: new Map(), s: B._leer(), grund: { setze() {} } }); const g = g0('burg'); B.s.L.push({ i: 1, w: 'o', was: 'burg', x: 10.123, y: 4, z: -7, d: 0.4, g, f: 0.42, n: { de: 'Burg Test', en: 'Castle Test' }, von: 'Leta', vi: 3, H: [4, 9], R: 26, B: 12, stk: 9100, v: 1, e: 0, lob: 0 }); B.s.kann[4] = 2; const j = JSON.parse(JSON.stringify(B.zustand())); B.lies(j); assert.equal(B.s.L.length, 1); const b = B.s.L[0]; assert.equal(b.g.s, g.s); assert.equal(b.f, 0.42); assert.deepEqual(b.H, [4, 9]); assert.equal(B.s.kann[4], 2); const a = baue(g, { tief: 1 }), c = baue(b.g, { tief: 1 }); assert.ok(Math.abs(a.stuecke - c.stuecke) < a.stuecke * 0.02);
  // Was ohne den Spieler weiterging
  B.s.wall = Date.now() - 3600e3; B.spiel = { leben: null }; B.nachholen(); assert.equal(B.s.L[0].f, 1); for (const x of [null, 7, 'x', { L: 'nein' }, { L: [{ g: { was: 'nix' } }, null, { g: { was: 'burg', gross: 'x' }, x: NaN }] }, { kann: { a: 1, 5: 'z' } }]) B.lies(x); assert.ok(B.s.L.length <= 1);
});

test('Vorausbauen: Solange ein Netz noch hochgeladen wird, wird kein anderes bestellt, und zwei Häuser verdrängen einander nicht', async () => {
  const { Bauhuette } = await import('../../app/src/features/genesis/bauhuette/bauhuette.js'), { Voraus } = await import('../../app/src/features/genesis/bauhuette/voraus.js'), O = 'bauhuette.voraus'; probiere(O, { regel: ['minus', 1, ['durch', 'x2', 'x3']], merker: null }); try {
    // Fünf Häuser, drei Plätze. Der Rechenfaden braucht acht Bilder, das Hochladen danach noch drei. In dieser Zeit ist der Faden frei, der Platz aber nicht
    const Bs = [1, 2, 3, 4, 5].map((i) => ({ i, was: 'haus', x: 30 + i * 8, z: 60, R: 8 - i, f: 1 })), e = new Float64Array(16); e[10] = -1; const engine = { level: 'medium', camera: { matrixWorld: { elements: e }, fov: 60, aspect: 0.46 }, renderer: { domElement: { height: 900 } } }, lohn = { bild: 16, dauer: () => 200 }, V = new Voraus(), B = Object.create(Bauhuette.prototype), oben = []; let rechnungen = 0; Object.assign(B, { R: new Map(Bs.map((b) => [b.i, { fern: {} }])), jobs: new Map(), _weg(b, k) { this.R.get(b.i)[k] = null; }, _rechne(b) { rechnungen++; this.R.get(b.i).wnah = true; this.jobs.set(rechnungen, { b, noch: 8 }); } });
    for (let n = 0; n < 900; n++) { for (const [k, j] of [...B.jobs]) if (!--j.noch) { B.jobs.delete(k); oben.push({ b: j.b, noch: 3 }); } for (const l of oben.splice(0)) { if (--l.noch) { oben.push(l); continue; } const R = B.R.get(l.b.i); R.wnah = false; R.nah = {}; } V.wo({ x: n * 0.05, z: 0 }, n / 60); const da = Bs.map((b) => [Math.hypot(b.x - n * 0.05, b.z) - b.R, b]).sort((p, q) => p[0] - q[0]); V.beginne(n / 60, da, engine, lohn); for (const [d, b] of da) if (B.R.get(b.i).nah) V.behaelt(b, d); B._vorausbauen(V, da); assert.ok(V.entbehrlich.length <= 3); }
    assert.ok(rechnungen >= 3 && rechnungen <= 8, `${rechnungen} Berechnungen für drei Plätze`);
  } finally { probiere(O, null); }
});
