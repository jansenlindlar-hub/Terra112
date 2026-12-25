// Verschlossene Zimmer der Unterwelt: Der Schlüssel muss immer erreichbar sein, ohne durch die verschlossene Tür zu gehen
import test from 'node:test'; import assert from 'node:assert/strict';
import { ERBE, plane, stelle } from '../../app/src/features/genesis/unten/haus.js';
import { plan, wandplatz, wege } from '../../app/src/features/genesis/unten/schloss.js';
import { FUNDE, SCHILD } from '../../app/src/features/genesis/unten/funde.js';
import { rng } from '../../app/src/core/math.js';

const haeuser = (n, saat = 5) => { const r = rng(saat); return Array.from({ length: n }, () => { const g = { s: Math.floor(r() * 2 ** 31) }; for (const [k, [a, b]] of Object.entries(ERBE)) g[k] = a + (b - a) * r(); return stelle(plane(g), 300 * r(), -200 * r(), Math.floor(r() * 4)); }); };

test('Der Schlüssel liegt immer dort, wo man ohne ihn hinkommt', () => {
  const H = haeuser(400); let zu = 0, tresor = 0, wand = 0; for (const h of H) { const P = plan(h); if (!P) continue; zu++; const a = h.tueren.find((t) => t.haupt).r[0], D = wege(h, a, P.raum); assert.ok(D[P.schluessel.raum] >= 0, 'Schlüsselzimmer erreichbar'); assert.notEqual(P.schluessel.raum, P.raum); const r = h.raeume[P.schluessel.raum]; assert.ok(P.schluessel.x > r.x0 - 0.01 && P.schluessel.x < r.x1 + 0.01 && P.schluessel.z > r.z0 - 0.01 && P.schluessel.z < r.z1 + 0.01, 'im Zimmer');
    const q = h.raeume[P.raum]; assert.ok(P.fund.x > q.x0 && P.fund.x < q.x1 && P.fund.z > q.z0 && P.fund.z < q.z1, 'Fund im Zimmer'); assert.ok(P.tueren.length >= 1 && P.tueren.every((i) => h.tueren[i].art === 'zu')); for (let i = 0; i < h.raeume.length; i++) if (i !== P.raum) assert.ok(D[i] >= 0, 'alles andere bleibt erreichbar');
    if (P.tresor) { tresor++; const w = wandplatz(h, P); if (w) { wand++; assert.ok(D[w.tresor.raum] >= 0); assert.ok(w.uhren.length || h.dinge.some((d) => d.g === 'uhr'), 'eine Uhr zeigt die Stunde'); for (const u of w.uhren) assert.ok(D[u.raum] >= 0 && u.raum !== P.raum); } } assert.ok(P.stunde >= 1 && P.stunde <= 11 && P.minute % 5 === 0 && P.minute < 60); }
  console.log(`# ${zu} von ${H.length} Häusern mit verschlossenem Zimmer, ${wand} mit Tresor (${tresor} vorgesehen)`); assert.ok(zu > H.length * 0.7 && wand > tresor * 0.7, `zu wenige: ${zu}, ${wand}`);
});
test('Dasselbe Erbgut gibt immer dasselbe Schloss', () => { for (const h of haeuser(20, 9)) { const h2 = stelle(plane(h.g), h.ox, h.oz, h.dreh || 0), a = plan(h), b = plan(h2); assert.equal(a?.raum, b?.raum); assert.equal(a?.stunde, b?.stunde); } });
test('Fundstücke sind zweisprachig und vollständig', () => { const K = new Set(); for (const f of [...FUNDE, SCHILD]) { assert.ok(!K.has(f.k)); K.add(f.k); for (const l of ['de', 'en']) { assert.equal(f[l].length, 2); assert.ok(f[l][0].length > 3 && f[l][1].length > 20); } } });
