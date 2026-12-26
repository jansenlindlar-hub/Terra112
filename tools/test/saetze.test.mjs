// Bleibt verstanden, was einmal verstanden wurde? Vergleicht das lesbare Ergebnis jedes Satzes mit saetze.txt.
//   node --test tools/test/saetze.test.mjs          node tools/test/saetze.test.mjs --neu   schreibt die Erwartung neu
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { lesbar } from '../woerter/lesbar.mjs';

const D = new URL('./saetze.txt', import.meta.url), roh = readFileSync(D, 'utf8'), Z = roh.split('\n').filter((z) => z && !z.startsWith('#')).map((z) => { const i = z.indexOf(' → '); return [z.slice(0, i), z.slice(i + 3)]; });
if (process.argv.includes('--neu')) { const K = roh.split('\n').filter((z) => z.startsWith('#')); writeFileSync(D, `${[...K, ...Z.map(([s]) => `${s} → ${lesbar(s)}`)].join('\n')}\n`); console.log(Z.length, 'Sätze neu geschrieben'); } else {
  test('Jeder Satz der Proben ergibt noch dasselbe', () => { const anders = Z.map(([s, soll]) => [s, soll, lesbar(s)]).filter((x) => x[1] !== x[2]); assert.ok(Z.length > 500); assert.equal(anders.length, 0, anders.slice(0, 12).map(([s, a, b]) => `${s}\n   vorher ${a}\n   jetzt  ${b}`).join('\n')); });
  test('Was nicht verstanden wird, richtet nichts an: Kein Satz löscht etwas, der nicht danach klingt', () => { for (const [s, soll] of Z) if (/^weg\b/.test(soll)) assert.match(s, /weg|lösch|entfern|reiß|kaputt|zerstör|spreng|räum|feuer aus/i, s); });
}
