#!/usr/bin/env node
// Prüft Achslage und Drehung der Körper (app/src/cosmos/orientation.js) an bekannten Ereignissen.
//   node tools/test/space/orientation.mjs       → Ausgabe "ok"/"FEHLER" je Zeile, Rückgabewert ≠ 0 bei Fehlern
import { planetPosition, moonOffset } from '../../../app/src/cosmos/ephemeris.js';
import { subPoint, rotationHours } from '../../../app/src/cosmos/orientation.js';

const OBL = 23.4392911 * Math.PI / 180;
const toEq = (e) => [e[0], Math.cos(OBL) * e[1] - Math.sin(OBL) * e[2], Math.sin(OBL) * e[1] + Math.cos(OBL) * e[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const t = (iso) => Date.parse(iso);
const pos = (name, ms) => (name === 'sun' ? [0, 0, 0] : name === 'moon' ? (() => { const e = planetPosition('earth', ms), m = moonOffset(ms); return [e[0] + m[0], e[1] + m[1], e[2] + m[2]]; })() : planetPosition(name, ms));
/** Breite/Länge des Punktes auf `body`, über dem `from` im Zenit steht. */
const seenFrom = (body, from, ms) => subPoint(body, ms, toEq(sub(pos(from, ms), pos(body, ms))));

let bad = 0;
function check(what, value, want, tol) {
  const ok = Math.abs(value - want) <= tol;
  if (!ok) bad++;
  console.log(`${ok ? 'ok    ' : 'FEHLER'}  ${what.padEnd(58)} ${value.toFixed(2).padStart(8)}°   (erwartet ${want}° ± ${tol}°)`);
}

console.log('Saturn – Öffnung der Ringe von der Erde aus (Breite des Erdpunktes):');
check('2025-03-23, Erde kreuzt die Ringebene', seenFrom('saturn', 'earth', t('2025-03-23T12:00Z')).lat, 0, 0.5);
check('2009-09-04, Erde kreuzt die Ringebene', seenFrom('saturn', 'earth', t('2009-09-04T12:00Z')).lat, 0, 0.5);
check('2017-10-16, Nordseite am weitesten geöffnet', seenFrom('saturn', 'earth', t('2017-10-16T12:00Z')).lat, 26.98, 0.6);
check('2003-04-08, Südseite am weitesten geöffnet', seenFrom('saturn', 'earth', t('2003-04-08T12:00Z')).lat, -27.0, 0.6);
console.log('Mars – Jahreszeiten (Breite des Sonnenpunktes):');
check('2022-12-26, Frühlingsanfang im Norden (Ls 0°)', seenFrom('mars', 'sun', t('2022-12-26T12:00Z')).lat, 0, 0.6);
check('2024-11-12, Frühlingsanfang im Norden (Ls 0°)', seenFrom('mars', 'sun', t('2024-11-12T12:00Z')).lat, 0, 0.6);
check('2023-07-12, Sommersonnenwende im Norden (Ls 90°)', seenFrom('mars', 'sun', t('2023-07-12T12:00Z')).lat, 25.19, 0.6);
check('2022-07-21, Sommersonnenwende im Süden (Ls 270°)', seenFrom('mars', 'sun', t('2022-07-21T12:00Z')).lat, -25.19, 0.6);
console.log('Uranus – liegt auf der Seite (Breite des Sonnenpunktes, IAU-Nordpol):');
check('2007-12-07, Tagundnachtgleiche', seenFrom('uranus', 'sun', t('2007-12-07T12:00Z')).lat, 0, 0.8);
check('1986-01-24, Vorbeiflug von Voyager 2 (Südpol in der Sonne)', seenFrom('uranus', 'sun', t('1986-01-24T12:00Z')).lat, -82.0, 1.5);
console.log('Sonne – Neigung der Achse gegen die Erdbahn (heliografische Breite der Erde, B0):');
check('7. Juni 2024', seenFrom('sun', 'earth', t('2024-06-07T00:00Z')).lat, 0, 0.3);
check('9. September 2024', seenFrom('sun', 'earth', t('2024-09-09T00:00Z')).lat, 7.25, 0.15);
check('6. März 2025', seenFrom('sun', 'earth', t('2025-03-06T00:00Z')).lat, -7.25, 0.15);
console.log('Neptun – Südsommer (Breite des Sonnenpunktes):');
check('2005-07-01, nahe der Sonnenwende', seenFrom('neptune', 'sun', t('2005-07-01T00:00Z')).lat, -28.0, 1.5);
console.log('Jupiter, Merkur, Venus – fast aufrecht:');
let mj = 0, mm = 0, mv = 0;
for (let k = 0; k < 400; k++) { const ms = t('2020-01-01T00:00Z') + k * 11 * 86400000; mj = Math.max(mj, Math.abs(seenFrom('jupiter', 'sun', ms).lat)); mm = Math.max(mm, Math.abs(seenFrom('mercury', 'sun', ms).lat)); mv = Math.max(mv, Math.abs(seenFrom('venus', 'sun', ms).lat)); }
check('Jupiter: größte Breite des Sonnenpunktes in 12 Jahren', mj, 3.12, 0.3);
check('Merkur: größte Breite des Sonnenpunktes', mm, 0.03, 0.1);
check('Venus: größte Breite des Sonnenpunktes (Achse 177,4°)', mv, 2.64, 0.3);
console.log('Mond – gebundene Rotation: die Erde steht über der Mitte der Vorderseite, bis auf die Libration:');
let sl = 0, sb = 0, ml = 0, mb = 0, n = 0;
for (let ms = t('2025-01-01T00:00Z'); ms < t('2027-01-01T00:00Z'); ms += 6 * 3600000) { const p = seenFrom('moon', 'earth', ms); sl += p.lon; sb += p.lat; ml = Math.max(ml, Math.abs(p.lon)); mb = Math.max(mb, Math.abs(p.lat)); n++; }
check('mittlere Länge des Erdpunktes über 2 Jahre', sl / n, 0, 0.5);
check('mittlere Breite des Erdpunktes', sb / n, 0, 0.5);
check('größte Libration in Länge', ml, 7.9, 1.2);
check('größte Libration in Breite', mb, 6.7, 1.0);
console.log('Rotationsdauer (siderisch):');
for (const [k, want] of [['sun', 609.12], ['mercury', 1407.51], ['venus', -5832.44], ['mars', 24.6229], ['jupiter', 9.925], ['saturn', 10.656], ['uranus', -17.24], ['neptune', 16.11], ['moon', 655.72]]) {
  const h = rotationHours(k), ok = Math.abs(h - want) < Math.abs(want) * 0.001 + 0.002; if (!ok) bad++;
  console.log(`${ok ? 'ok    ' : 'FEHLER'}  ${k.padEnd(10)} ${h.toFixed(3).padStart(10)} h   (erwartet ${want} h)`);
}
console.log(bad ? `\n${bad} Abweichung(en)` : '\nalles im Rahmen');
process.exit(bad ? 1 : 0);
