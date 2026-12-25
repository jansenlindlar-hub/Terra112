// Prüfungen für das Innere (features/genesis/innen): Zeigt es wirklich das echte Gehirn, den echten Willen, die echten Werke –
// und bleibt alles, was man dort tut, ohne Folgen für das Original?
//
//   node --test tools/test/innen.test.mjs            (einige Sekunden)

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ANCESTORS from '../../app/src/evolve/ancestors.js';
import HIRN from '../../app/src/evolve/hirn_start.js';
import { Gehirn } from '../../app/src/evolve/gehirn.js';
import { areas } from '../../app/src/evolve/studio.js';
import { BEISPIELE } from '../../app/src/evolve/schoenheit_daten.js';
import { Machine, OP, OPS, canon, num, parse } from '../../app/src/evolve/lang.js';
import { WILLE, willeSeed } from '../../app/src/evolve/rat.js';
import { OwnWorld } from '../../app/src/evolve/world.js';
import { BEREICHE, Kopf, baumWerte, werkeDerWelt, willensbaum } from '../../app/src/features/genesis/innen/denken.js';
import { Hirnhain, LICHTUNG } from '../../app/src/features/genesis/innen/hirn.js';
import { RAUM } from '../../app/src/features/genesis/innen/index.js';
import { klangKoerper, landTisch, misch } from '../../app/src/features/genesis/innen/archiv.js';
import { umbruch } from '../../app/src/features/genesis/innen/licht.js';
import { render } from '../../app/src/evolve/domains/klang.js';
import { setLanguage, t } from '../../app/src/ui/i18n.js';

globalThis.document ||= { documentElement: {}, querySelectorAll: () => [] }; // die Sprachumschaltung schreibt in die Seite

const welt = new OwnWorld(ANCESTORS.welt), werke = werkeDerWelt(welt), leer = new Set(), innen = new URL('../../app/src/features/genesis/innen/', import.meta.url);

test('In jedem Bereich rechnet die Kopie genau wie das echte Netz', () => {
  for (const id of BEREICHE) {
    const k = new Kopf(id, null, welt.amp); assert.ok(werke[id].length, `${id}: keine Werke`); for (const w of werke[id].slice(0, 4)) { const x = k.skizze(w), a = k.rechne(x, leer), o = k.h.netz.vor(x), f = k.h.netz.k.f; for (let j = 0; j < a[a.length - 1].length; j++) assert.ok(Math.abs(a[a.length - 1][j] - f[o + j]) < 1e-5, `${id}/${w.name}: Ausgang ${j}`); }
  }
});

test('Stumm schalten verändert nur die Rechnung, nie ein Gewicht – und schon gar nicht das mitgelieferte Gehirn', () => {
  const vorher = JSON.stringify(HIRN.wesen), k = new Kopf('wesen'), w = werke.wesen[0], g0 = Float32Array.from(k.h.netz.k.f.subarray(k.h.netz.w, k.h.netz.w + k.h.netz.n)), e0 = k.erwarte(w, leer), l = k.S.length - 2, laut = Array.from(k.a[l], (v, i) => [Math.abs(v), i]).sort((a, b) => b[0] - a[0])[0][1], e1 = k.erwarte(w, new Set([`${l}:${laut}`]));
  assert.ok(e0.some((v, j) => Math.abs(v - e1[j]) > 1e-4), 'Der lauteste Knoten muss etwas ändern'); assert.deepEqual(k.erwarte(w, leer), e0, 'Danach ist alles wie vorher'); assert.deepEqual(Float32Array.from(k.h.netz.k.f.subarray(k.h.netz.w, k.h.netz.w + k.h.netz.n)), g0); assert.equal(JSON.stringify(HIRN.wesen), vorher);
});

test('Gespeicherte Gehirne dieses Geräts gelten vor den mitgelieferten; Unbrauchbares fällt zurück', () => {
  const A = areas({ amp: 620 }).form, h = new Gehirn(A, BEISPIELE.form); h.load(HIRN.form); for (let i = 0; i < 24; i++) h.lerne(werke.form[i % werke.form.length].p, Float64Array.from({ length: 13 }, (_, j) => BEISPIELE.form.m[j] + 0.5), null); const eigen = new Kopf('form', { form: h.toJSON() }), fremd = new Kopf('form', { form: { n: 3, w: 'xx' } }), grund = new Kopf('form'); assert.ok(eigen.eigen); assert.ok(!fremd.eigen); assert.equal(fremd.wissen, grund.wissen); assert.equal(eigen.wissen, grund.wissen + 24); assert.notDeepEqual(eigen.erwarte(werke.form[0], leer), grund.erwarte(werke.form[0], leer));
});

test('Die Fasern sind die stärksten Verbindungen, und kein Knoten bleibt ohne', () => {
  const k = new Kopf('bauwerk'); for (let l = 0; l < k.S.length - 1; l++) { const L = k.staerkste(l, 900), je = new Set(L.map((x) => x.j)), top = Math.abs(L[0].w); assert.ok(L.length <= 900); assert.equal(je.size, k.S[l + 1], `Schicht ${l}: jeder Knoten wird beliefert`); let max = 0; for (let i = 0; i < k.S[l]; i++) for (let j = 0; j < k.S[l + 1]; j++) max = Math.max(max, Math.abs(k.gewicht(l, i, j))); assert.equal(top, max); for (const x of L.slice(0, 40)) assert.equal(x.w, k.gewicht(l, x.i, x.j)); }
});

test('Ein Knoten zeigt die Werke, die ihn wirklich am stärksten erregen', () => { const k = new Kopf('mensch'); k.werke = werke.mensch; const L = k.erregt(1, 5, 3), alle = k.werke.map((w) => k.rechne(k.skizze(w), leer)[1][5]).sort((a, b) => b - a); assert.deepEqual(L.map((x) => x[0]), alle.slice(0, 3)); });

test('Das Rätsel ist echt: Ohne den gesuchten Knoten sinkt der Fehler mehr als ohne jeden anderen', () => {
  let da = 0; for (const id of BEREICHE) { const k = new Kopf(id, null, welt.amp); k.werke = werke[id]; const x = k.irrtum(); if (!x) continue; da++; const l = k.S.length - 2; assert.ok(x.nachher < x.vorher * 0.94, `${id}: ${x.vorher} → ${x.nachher}`); for (let j = 0; j < k.S[l]; j += 7) if (j !== x.j) assert.ok(k.fehler(x.w, new Set([`${l}:${j}`])) >= x.nachher - 1e-9); assert.ok(!k.irrtum(new Set(k.werke.map((w) => w.name))), 'Gelöste kommen nicht wieder'); } assert.ok(da >= 6, `nur ${da} Bereiche haben ein Rätsel`);
});

test('Der Wille als Baum rechnet dasselbe wie das Programm', () => {
  const m = new Machine(), O = new Float64Array(1), P = [...ANCESTORS.welt.familie.list.map((g) => canon(parse(g.wille, WILLE))), ...Array.from({ length: 20 }, (_, i) => willeSeed(i))]; for (const p of P) { const T = willensbaum(p, OPS); assert.ok(T.knoten.length > 5 && T.knoten.length <= 100); T.knoten.forEach((q, i) => { for (const c of q.kinder) { assert.ok(c > i); assert.equal(T.knoten[c].von, i); } }); for (let r = 0; r < 5; r++) { const ein = Object.fromEntries(WILLE.in.map((x, i) => [x.n, Math.sin(i * 3.7 + r * 1.9)])); m.load(p); m.run(WILLE.in.map((x) => ein[x.n]), null, O); assert.ok(Math.abs(Math.max(-1, Math.min(1, baumWerte(T, ein, OP, num)[0])) - O[0]) < 1e-9); } }
});

test('Der Weg durch das Gehirn bleibt frei, und die Räume liegen getrennt', () => {
  for (const S of [[323, 128, 64, 14], [85, 160, 96, 48, 16]]) { const h = { k: { S } }; for (let l = 0; l < S.length - 1; l++) for (let i = 0; i < S[l]; i++) { const [x, y, z] = Hirnhain.prototype.ort.call(h, l, i, S[l]); assert.ok(Math.abs(x) > 1.9 || y > 2.6, `Knoten ${l}/${i} im Weg: ${x.toFixed(1)}, ${y.toFixed(1)}`); assert.ok(y > 0.5 && y < 16 && z < -6 && z > LICHTUNG.z + 11, `Knoten ${l}/${i} außerhalb`); } } const R = Object.values(RAUM); for (const a of [RAUM.familie, RAUM.mikro, RAUM.archiv]) assert.ok(Math.hypot(a.x - LICHTUNG.x, a.z - LICHTUNG.z) > 25); assert.ok(R.length === 4);
});

test('Regale: Stoff und Rechnung meinen dasselbe Buch', () => {
  // misch() steht zweimal da, einmal hier, einmal als Shader. Verglichen wird mit einer dritten Fassung in ganzen Zahlen
  const b32 = (x) => BigInt.asUintN(32, x), m = (r, s, c, b) => { let h = b32(BigInt(r + 64) * 374761393n + BigInt(s) * 668265263n + BigInt(c) * 2246822519n + BigInt(b) * 3266489917n); h = b32((h ^ (h >> 13n)) * 1274126177n); h = b32((h ^ (h >> 16n)) * 2654435761n); return Number(h ^ (h >> 15n)); }; for (let i = 0; i < 400; i++) { const v = [i % 8, i % 2, 1900 + i * 37, i % 9]; assert.equal(misch(...v), m(...v)); } const src = readFileSync(new URL('archiv.js', innen), 'utf8'); for (const z of ['374761393u', '668265263u', '2246822519u', '3266489917u', '1274126177u', '2654435761u', 'h >> 13', 'h >> 16', 'h >> 15']) assert.ok(src.includes(z), z); const n = 1556, da = new Set(); for (let c = 0; c < 40000; c++) da.add(misch(3, 1, 2000 + c, c % 9) % n); assert.ok(da.size > n * 0.98, 'Jedes Werk steht irgendwo');
});

test('Aus Land und Klang werden Körper zum Ansehen', () => { const l = landTisch(welt.land.p, welt.amp), k = klangKoerper(render(welt.klang.patches[0].p, 11025, 1, 220)); for (const m of [l, k]) { assert.ok(m.position.length > 300 && m.position.length === m.normal.length && m.color.length === m.position.length); assert.ok([...m.position, ...m.normal].every(Number.isFinite)); assert.ok(Math.max(...m.index) < m.position.length / 3); } });

test('Umbruch: keine Zeile zu lang, nichts geht verloren', () => { const s = 't1 = clamp(r, r, 1.37)\nt2 = smoothstep(clamp(s, exp((g + smoothstep(-0.245, -0.352, 0.406)) * s), 0.472), 1.34)'; const Z = umbruch(s, 36); assert.ok(Z.every((z) => z.length <= 36)); assert.equal(Z.join(' ').replace(/\s+/g, ''), s.replace(/\s+/g, '')); });

test('Texte: Deutsch und Englisch vollständig, jeder benutzte Schlüssel ist da', () => {
  const src = readFileSync(new URL('worte.js', innen), 'utf8'), teil = (l) => new Set([...src.slice(src.indexOf(`  ${l}: {`), l === 'de' ? src.indexOf('  en: {') : undefined).matchAll(/(?:^|[\s,{])([a-z]+[A-Za-z_0-9]*): ['"]/g)].map((m) => m[1])), de = teil('de'), en = teil('en'); assert.ok(de.size > 150); assert.deepEqual([...de].filter((k) => !en.has(k)), []); assert.deepEqual([...en].filter((k) => !de.has(k)), []);
  for (const f of ['index', 'hirn', 'familie', 'archiv', 'mikro']) for (const m of readFileSync(new URL(`${f}.js`, innen), 'utf8').matchAll(/(?:\bt|fuell)\('(in[A-Z][A-Za-z_0-9]*|m_[a-z]+)'/g)) assert.ok(de.has(m[1]), `${f}: ${m[1]} fehlt`); for (const m of readFileSync(new URL('hirn.js', innen), 'utf8').matchAll(/was: '([A-Za-z]+)'/g)) assert.ok(de.has(m[1]) || m[1].startsWith('sp'), m[1]);
  const A = areas({ amp: 620 }); for (const l of ['de', 'en']) { setLanguage(l); for (const w of ['breit', 'tief', 'schlank', 'schub', 'ueben', 'ruhen']) assert.notEqual(t(`inW_${w}`), `inW_${w}`); for (const id of BEREICHE) { assert.notEqual(t(`inB_${id}`), `inB_${id}`); for (const s of [...A[id].sight, 'gelingt']) assert.notEqual(t(`m_${s}`), `m_${s}`, `${l}: ${s}`); } } setLanguage('de');
});
