// Namensschilder in der Welt: Was sich überdeckt, wird ausgedünnt (ui/labels-layer.js · ausduennen).
//   node --test tools/test/schilder.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../../app/src/core/math.js';
import { ausduennen } from '../../app/src/ui/labels-layer.js';

const schild = (x, y, b, { rang = 2, tiefe = 20, zu = 0 } = {}) => ({ l: x - b / 2, r: x + b / 2, o: y - 24, u: y, rang, tiefe, zu }), quer = (a, b) => a.l < b.r && a.r > b.l && a.o < b.u && a.u > b.o;

test('Von zwei Schildern übereinander bleibt das wichtigere, bei gleichem Rang das nähere; getrennte bleiben beide', () => {
  const nah = schild(100, 100, 80, { tiefe: 10 }), fern = schild(120, 108, 80, { tiefe: 30 }), frei = schild(300, 100, 80), mensch = schild(310, 104, 60, { rang: 0, tiefe: 90 }); ausduennen([fern, frei, nah, mensch]);
  assert.deepEqual([nah.frei, fern.frei, mensch.frei, frei.frei], [true, false, true, false]);
});
test('Wo Ortsname und Knöpfe stehen, steht kein Schild', () => { const a = schild(40, 40, 60), b = schild(200, 200, 60); ausduennen([a, b], [{ l: 0, r: 150, o: 0, u: 60 }]); assert.deepEqual([a.frei, b.frei], [false, true]); });
test('Zwei fast gleich ferne Schilder wechseln sich nicht im Takt der Schritte ab', () => { const a = schild(100, 100, 80), b = schild(110, 100, 80); let wechsel = 0, vorher = null; for (let i = 0; i < 60; i++) { a.tiefe = 20 + 0.8 * Math.sin(i); b.tiefe = 20 - 0.8 * Math.sin(i); ausduennen([a, b]); a.zu = a.frei ? 1 : 0; b.zu = b.frei ? 1 : 0; assert.ok(a.frei !== b.frei); if (vorher !== null && vorher !== a.frei) wechsel++; vorher = a.frei; } assert.equal(wechsel, 0); });
test('Tausend zufällige Lagen: Was steht, überdeckt sich nie, und was fehlt, hätte etwas Wichtigeres verdeckt', () => { const r = rng(3); for (let k = 0; k < 1000; k++) { const S = Array.from({ length: 12 }, () => schild(390 * r(), 844 * r(), 40 + 90 * r(), { rang: Math.floor(6 * r()), tiefe: 5 + 60 * r() })); ausduennen(S); for (const a of S) for (const b of S) if (a !== b && a.frei && b.frei) assert.ok(!quer(a, b)); for (const a of S) if (!a.frei) assert.ok(S.some((b) => b.frei && b !== a && quer(a, b) && (b.rang < a.rang || (b.rang === a.rang && b.tiefe <= a.tiefe)))); } });
