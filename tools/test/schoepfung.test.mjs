// Was GENESIS auf Zuruf baut: Jedes Ding hört auf seinen Namen, steht in jeder Entfernung da, und jeder ganze Ort lässt sich wirklich bauen.
//   node --test tools/test/schoepfung.test.mjs            (etwa eine Minute)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { baue } from '../../app/src/features/genesis/bauhuette/entwuerfe.js';
import { Bachbett } from '../../app/src/features/genesis/region/bett.js';
import { ALLTAG } from '../../app/src/features/genesis/schoepfung/alltag.js';
import { hoehe } from '../../app/src/features/genesis/schoepfung/absicht.js';
import { HOEHEN } from '../../app/src/features/genesis/schoepfung/hoehen.js';
import { bachlauf } from '../../app/src/features/genesis/schoepfung/lage.js';
import { HALB } from '../../app/src/features/genesis/schoepfung/masse.js';
import { verstehe } from '../../app/src/features/genesis/schoepfung/verstand.js';
import { PLAENE, entwirfOrt, rundkurs } from '../../app/src/features/genesis/schoepfung/vorhaben.js';
import { REZEPTE } from '../../app/src/features/genesis/schoepfung/wissen.js';
import { lade, verwandt } from '../../app/src/features/genesis/schoepfung/wortschatz.js';

const WORT = new URL('../../app/assets/library/wortschatz.json', import.meta.url), J = JSON.parse(readFileSync(WORT, 'utf8')); lade(J);
const netz = (d, fein, s = 5) => baue({ was: 'plan', d, s, gross: 1, hoch: 1, v: 2 }, { fein }), dreiecke = (o) => (o.i.length + (o.j?.length || 0)) / 3, heil = (o) => o.p.every(Number.isFinite);

test('Jedes Ding hört auf seinen eigenen Namen, deutsch und englisch', () => {
  // Diese Namen meinen im Satz etwas anderes, und das ist richtig so: „Bau ein Portal“, „Bau eine Baustelle“, „ein Rätsel“
  const ANDERS = new Set(['puzzle', 'denkmal', 'baugeruest', 'schatzkarte', 'weg', 'bach', 'portal', 'lager', 'fels']), falsch = []; for (const [k, R] of Object.entries(REZEPTE)) if (!ANDERS.has(k)) for (const s of [`Baue ${{ pl: '', f: 'eine ', n: 'ein ' }[R.g] ?? 'einen '}${R.de}`, `build ${/^[aeiou]/i.test(R.en) ? 'an' : 'a'} ${R.en.toLowerCase()}`]) { const t = verstehe(s, { letzt: true, letztR: 'haus' }).taten[0]; if (t?.d?.r !== k && t?.d?.b !== k) falsch.push(`${s} → ${t?.d?.r || t?.d?.b || t?.art}`); }
  assert.ok(falsch.length <= 2, falsch.join('\n'));
});

test('Kein Ding verschwindet in der Ferne, keins hat kaputte Punkte, und wie hoch es ist, steht im Buch', () => {
  const weg = [], ohne = []; for (const r of Object.keys(REZEPTE).filter((x) => x !== 'viertel')) { for (const fein of [0.3, 0.1]) { const o = netz({ r }, fein); if (dreiecke(o) < 4 || !heil(o)) weg.push(`${r}@${fein}: ${dreiecke(o)}`); } if (!REZEPTE[r].gitter && !HOEHEN[r]) ohne.push(r); } assert.deepEqual(weg, []); assert.deepEqual(ohne, [], 'node tools/woerter/hoehen.mjs');
  for (const b of Object.keys(HALB)) if (b !== 'plan') { for (const fein of [1, 0.3, 0.1]) { const o = netz({ b }, fein); assert.ok(dreiecke(o) > 30 && heil(o), `${b}@${fein}: ${dreiecke(o)}`); } assert.ok(hoehe({ b }) > 0.5, b); }
});

test('Jeder ganze Ort lässt sich bauen: jedes Stück mit Form, gleiche Startzahl gibt denselben Ort', () => {
  const da = new Set(); for (const p of Object.keys(PLAENE)) for (const s of [13, 7730]) { const o = { plan: p, mit: s % 2 ? [{ r: 'drache', lebt: 1 }, { r: 'baum', lebt: 0 }] : [] }, e = entwirfOrt(s, structuredClone(o)); assert.deepEqual(entwirfOrt(s, structuredClone(o)), e, p); assert.ok(e.teile.length >= 1 && e.R > 5 && e.R < 46, `${p}: ${e.teile.length} Teile, Halbmesser ${e.R}`); for (const q of e.teile) { if (!q.d) continue; const k = JSON.stringify(q.d); if (da.has(k)) continue; da.add(k); const o2 = netz(q.d, 0.3); assert.ok(dreiecke(o2) > 0 && heil(o2), `${p}: ${k}`); } }
});

test('Der Rundkurs ist geschlossen, nirgends eng, und jedes Mal ein anderer', () => {
  const K = [1, 2, 3, 99, 4711].map(rundkurs); assert.notDeepEqual(K[0], K[1]); assert.deepEqual(rundkurs(7), rundkurs(7)); for (const P of K) { const n = P.length; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], u = Math.atan2(b[0] - a[0], b[1] - a[1]), v = Math.atan2(c[0] - b[0], c[1] - b[1]), w = Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))), l = Math.hypot(c[0] - b[0], c[1] - b[1]); assert.ok(l > 1.5 && l < 7, `Schritt ${l}`); assert.ok(l / Math.max(w, 1e-6) > 5, `Kurve mit ${(l / w).toFixed(1)} m Halbmesser`); assert.ok(Math.hypot(...b) > 9 && Math.hypot(...b) < 30); } }
});

test('Ein Bach auf Wunsch läuft bergab, schlängelt sich und endet am Wasser', () => {
  const h = (x, z) => 40 - 0.09 * z + 2 * Math.sin(x * 0.03) + Math.sin(z * 0.05), S = { place: { h, wasser: (x, z) => (h(x, z) < 2 ? { spiegel: 2, grund: h(x, z) } : null) }, app: { player: { pos: { x: 0, z: 260 } }, rig: { bearing: 0 } }, bauh: { grund: { frei: () => true } } }, B = bachlauf(S); assert.ok(B && B.P.length > 24, 'gefunden'); const P = B.P; let lang = 0; for (let i = 1; i < P.length; i++) lang += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const luft = Math.hypot(P.at(-1)[0] - P[0][0], P.at(-1)[1] - P[0][1]); assert.ok(lang / luft > 1.02 && lang / luft < 2.2, `Umweg ${(lang / luft).toFixed(2)}`);
  const F = new Bachbett(P, h, { frei: 0, meer: 2 }); for (let i = 1; i < F.L.length; i++) assert.ok(F.L[i].w <= F.L[i - 1].w + 1e-9, 'das Wasser steigt nirgends'); assert.ok(h(...P[0]) > h(...P.at(-1)) + 3);
});

test('Der Wortschatz führt nur zu Dingen, die es gibt, und nennt seine Herkunft', () => {
  let n = 0; for (const l of ['de', 'en']) for (const [k, w] of Object.entries(J[l])) { assert.ok(REZEPTE[k.split('/')[0]], k); n += w.split(' ').length; } assert.ok(n > 9000, `${n} Wörter`); assert.ok(readFileSync(WORT).length < 2e5); assert.ok(existsSync(new URL('../../app/assets/library/LIZENZ-wortschatz.txt', import.meta.url))); assert.match(J.quelle, /CC BY-SA 4\.0/); assert.ok(verwandt('nematode')?.r);
  for (const k of Object.keys(ALLTAG)) assert.ok(k.startsWith('b:') ? HALB[k.slice(2)] : REZEPTE[k.split('/')[0]], `alltag.js: ${k}`);
});
