// Vom Satz zum Bauwerk: Was jemand beschreibt, soll der Erfinder auch können, mit der Kraft, die genannt wurde.
//   node --test tools/test/erfinder.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { baue } from '../../app/src/features/genesis/bauhuette/entwuerfe.js';
import { zufall } from '../../app/src/features/genesis/bauhuette/werkzeug.js';
import { erfinde, erklaere, muessig, nenne, pruefePlan, setze, speist } from '../../app/src/features/genesis/schoepfung/erfinder.js';
import { pruefe } from '../../app/src/features/genesis/schoepfung/gedanke.js';
import { laeuft } from '../../app/src/features/genesis/schoepfung/triebwerk.js';
import { verstehe } from '../../app/src/features/genesis/schoepfung/verstand.js';
import { WT } from '../../app/src/features/genesis/schoepfung/werkteile.js';

const lies = (s) => verstehe(s, { letzt: false, frisch: true, gibt: () => false }).taten[0];
/** Satz, Wirkung, Kraft, Teil, das vorkommen muss */
const WUENSCHE = [
  ['Erfinde etwas, das mit Wind Wasser den Hügel hinauf bringt', 'trinkwasser', 'wind', 'wasserschnecke'], ['Bau etwas, das aus Wind Licht macht', 'leuchten', 'wind', 'glimmkugel'], ['Erfinde ein Musikinstrument, das der Regen spielt', 'klang', 'regen', null],
  ['Erfinde etwas, das Sonnenlicht in einen dunklen Keller lenkt', 'licht', 'sonne', null], ['Bau ein Gerät, das Musik aus Sonne macht', 'klang', 'sonne', null], ['Mach etwas, das den Nebel trinkt', 'trinkwasser', 'nebel', 'nebelnetz'],
  ['Erfinde eine Uhr, die mit Wasser läuft', 'schau', 'regen', 'wasserrad'], ['Invent something that lifts water with wind', 'trinkwasser', 'wind', 'wasserschnecke'], ['Erfinde etwas gegen den Durst', 'trinkwasser', null, null], ['Erfinde etwas, das mit Sonnenlicht Mehl mahlt', 'mehl', 'sonne', null],
];

test('Erfinder: Zweck und Kraft kommen aus dem Satz und stecken im fertigen Bauwerk', () => {
  for (const [satz, wirkung, kraft, teil] of WUENSCHE) {
    const a = lies(satz); assert.equal(a?.art, 'erfindung', `${satz}: ${JSON.stringify(a)}`); assert.ok(a.tut.includes(wirkung), `${satz}: soll ${wirkung}, liest ${a.tut}`); if (kraft) assert.deepEqual(a.von, [kraft], satz);
    for (let s = 0; s < 4; s++) { const r = erfinde({ tut: a.tut, von: a.von, form: a.form, mit: a.mit || [] }, {}, zufall(900 + s * 17), { versuche: 160 }); assert.ok(r, `${satz}: kein Entwurf`); const p = r.plan; assert.ok(p.n.some((t) => WT[t].gibt.includes(wirkung)), `${satz}: ${p.n} gibt kein ${wirkung}`); if (kraft) assert.ok(speist(p, kraft, a.tut), `${satz}: ${p.n} wird nicht von ${kraft} angetrieben`); assert.equal(muessig(p, a.tut), 0, `${satz}: ${p.n} hat ein Teil, das für niemanden arbeitet`); if (teil) assert.ok(p.n.includes(teil), `${satz}: ${p.n} ohne ${teil}`); assert.deepEqual(pruefePlan(JSON.parse(JSON.stringify(p))).n, p.n, 'übersteht das Speichern'); assert.ok(nenne(p).de.length > 3 && erklaere(p).length > 10); }
  }
});

test('Erfinder: Keine Kette läuft im Kreis, und jede hat Boden unter den Füßen', () => {
  let schnecken = 0, dampf = 0; for (let s = 0; s < 60; s++) {
    const r = erfinde({ tut: [['trinkwasser', 'nahrung', 'klang', 'leuchten', 'mehl', 'schau'][s % 6]], von: s % 2 ? ['wind'] : s % 3 ? ['sonne'] : [], form: null }, {}, zufall(s * 101 + 3), { versuche: 60 }); if (!r) continue; const p = r.plan, O = setze({ n: p.n, k: p.k }, p.form, zufall(p.saat), p.gr); assert.deepEqual(O.mangel, []);
    const vor = (i, weg = []) => { assert.ok(!weg.includes(i), `${p.n}: Kreis`); for (const [a, b] of p.k) if (b === i) vor(a, [...weg, i]); }; p.n.forEach((_, i) => vor(i));
    for (const e of O.E) if (WT[e.t].ort === 'grund') { schnecken++; assert.equal(e.y, 0, 'die Schnecke steht auf dem Boden'); const a = p.k.find((k) => k[1] === e.i && k[2] === 'drehung'); assert.ok(O.E[a[0]].y >= e.m.kopf + 0.49, 'der Antrieb sitzt über ihrem Kopf'); } if (p.n.includes('dampfkugel')) dampf++;
  }
  assert.ok(schnecken > 4 && dampf > 2, `${schnecken} Schnecken, ${dampf} Dampfkugeln`);
});

test('Erfinder: Die neuen Teile lassen sich bauen, nah und fern, und laufen nur mit ihrer Kraft', () => {
  for (const [tut, von, mit] of [['trinkwasser', 'wind', 'wasserschnecke'], ['leuchten', 'wind', 'glimmkugel'], ['klang', 'sonne', 'dampfkugel']]) {
    const p = erfinde({ tut: [tut], von: [von], form: null, mit: [mit] }, {}, zufall(77), { versuche: 160 }).plan, d = pruefe({ r: 'erfindung', erf: p }); let nah = 0; for (const fein of [1, 0.3]) { const g = baue({ was: 'plan', d, s: 5, gross: 1, hoch: 1 }, { tief: 1, vorn: 0, fein }); assert.ok(g.p.every(Number.isFinite), `${mit}: nur Zahlen`); const n = (g.i.length + g.j.length) / 3; assert.ok(n > 300 && n < 120000, `${mit}: ${n} Dreiecke`); if (fein === 1) nah = n; else assert.ok(n < nah, 'fern ist einfacher'); }
    const i = p.n.indexOf(mit), alles = { regen: 1, wind: 1, sonne: 1, nebel: 1, nacht: 0, gespeichert: 1 }; assert.ok(laeuft(p, alles, 1)[i] > 0.5, `${mit} läuft`); assert.ok(laeuft(p, { ...alles, [von]: 0, ...(von === 'sonne' ? { nacht: 1 } : {}) }, 1)[i] < 0.05, `${mit} steht ohne ${von}`);
  }
});

test('Erfinder: „Erfinde ein Tier“ ist keine Maschine', () => {
  for (const [s, was] of [['Erfinde ein neues Tier', 'tier'], ['Denk dir ein neues Wesen aus', 'tier'], ['Erfinde ein Monster', 'monster'], ['Erfinde ein leuchtendes Tier, das fliegt', 'tier'], ['Erfinde eine Pflanze', 'pflanze'], ['Erfinde ein Fahrzeug', 'fahrzeug'], ['Erfinde etwas, womit ich fliegen kann', 'flieger'], ['Erfinde ein Schwert', 'ding']]) { const a = lies(s); assert.equal(a?.art, 'neuartig', `${s}: ${JSON.stringify(a)}`); assert.equal(a.was, was, s); }
  assert.equal(lies('Erfinde ein Lied').art, 'ton'); assert.equal(lies('Erfinde eine Geschichte').art, 'geschichte');
});
