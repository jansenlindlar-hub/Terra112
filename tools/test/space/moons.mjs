#!/usr/bin/env node
// Prüft die Bahnen der großen Monde (app/src/cosmos/moons.js) an Unabhängigem:
//   – Rechenbeispiel 44.a in J. Meeus, "Astronomical Algorithms" (16.12.1992, 0h UT)
//   – 3.9.2009: Jupiter war von der Erde aus rund zwei Stunden lang ohne sichtbare Monde (alle vor oder hinter der Scheibe)
//   – 24.2.2009, 12:12 UT: Hubble-Aufnahme mit Titan vor Saturns Nordrand
//   – der Nullmeridian der IAU zeigt bei allen fünf im Mittel zum Planeten (gebundene Rotation)
//   node tools/test/space/moons.mjs       → "ok"/"FEHLER" je Zeile, Rückgabewert ≠ 0 bei Fehlern
import { planetPosition } from '../../../app/src/cosmos/ephemeris.js';
import { bodyAxes, subPoint } from '../../../app/src/cosmos/orientation.js';
import { moonPosition, MOON_PARENT, MOON_PERIOD } from '../../../app/src/cosmos/moons.js';

const OBL = 23.4392911 * Math.PI / 180, C = 299792458;
const toEq = (e) => [e[0], Math.cos(OBL) * e[1] - Math.sin(OBL) * e[2], Math.sin(OBL) * e[1] + Math.cos(OBL) * e[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
const t = (iso) => Date.parse(iso);
const RADIUS = { jupiter: 7.1492e7, saturn: 6.0268e7 };

/** Scheinbarer Ort von der Erde aus, in Äquatorradien des Planeten: X nach Westen, Y nach Norden (entlang der Achse), front: vor dem Planeten. */
function seenFromEarth(key, ms) {
  const parent = MOON_PARENT[key], earth = planetPosition('earth', ms);
  let tau = 0, pl;
  for (let k = 0; k < 3; k++) { pl = planetPosition(parent, ms - tau * 1000); tau = Math.hypot(...sub(pl, earth)) / C; }   // Lichtlaufzeit
  const r = toEq(moonPosition(key, ms - tau * 1000)), d = norm(toEq(sub(pl, earth)));
  const pole = bodyAxes(parent, ms).pole, N = norm(sub(pole, d.map((x) => x * dot(pole, d)))), E = cross(N, d);
  return { X: -dot(r, E) / RADIUS[parent], Y: dot(r, N) / RADIUS[parent], front: dot(r, d) < 0 };
}

let bad = 0;
function check(what, value, want, tol, unit = '') {
  const ok = Math.abs(value - want) <= tol;
  if (!ok) bad++;
  console.log(`${ok ? 'ok    ' : 'FEHLER'}  ${what.padEnd(62)} ${value.toFixed(2).padStart(8)}${unit}   (erwartet ${want}${unit} ± ${tol})`);
}

console.log('Jupitermonde – Meeus, Beispiel 44.a (16.12.1992, 0h UT), Abstand von der Scheibenmitte in Jupiterradien:');
const ex = t('1992-12-16T00:00:00Z');
[['io', -3.44], ['europa', 7.44], ['ganymede', 1.24], ['callisto', 7.08]].forEach(([k, x]) => check(`${k}: X`, seenFromEarth(k, ex).X, x, 0.12));
[['io', 0.21], ['europa', 0.28], ['ganymede', 0.59], ['callisto', 1.03]].forEach(([k, y]) => check(`${k}: Y`, seenFromEarth(k, ex).Y, y, 0.25));

/** Verfinstert? (im Schattenzylinder des Planeten, von der Sonne aus hinter ihm) */
function eclipsed(key, ms) {
  const parent = MOON_PARENT[key], earth = planetPosition('earth', ms);
  let tau = 0, pl;
  for (let k = 0; k < 3; k++) { pl = planetPosition(parent, ms - tau * 1000); tau = Math.hypot(...sub(pl, earth)) / C; }
  const r = moonPosition(key, ms - tau * 1000), s = norm(pl.map((x) => -x)), along = dot(r, s);
  return along < 0 && Math.hypot(...sub(r, s.map((x) => x * along))) < RADIUS[parent];
}
/** Wo Titans Schatten auf Saturn von der Erde aus erscheint (X nach Westen, in Saturnradien); null, wenn er den Planeten verfehlt. */
function shadowFromEarth(ms) {
  const earth = planetPosition('earth', ms);
  let tau = 0, pl;
  for (let k = 0; k < 3; k++) { pl = planetPosition('saturn', ms - tau * 1000); tau = Math.hypot(...sub(pl, earth)) / C; }
  const r = moonPosition('titan', ms - tau * 1000), away = norm(pl);                     // Richtung weg von der Sonne
  // Strahl r + k·away trifft die Kugel |x| = R (Abplattung vernachlässigt)
  const b = dot(r, away), c = dot(r, r) - RADIUS.saturn ** 2, disc = b * b - c;
  if (disc < 0 || b > 0) return null;
  const k = -b - Math.sqrt(disc), hit = [r[0] + away[0] * k, r[1] + away[1] * k, r[2] + away[2] * k];
  const d = norm(toEq(sub(pl, earth))), pole = bodyAxes('saturn', ms).pole, N = norm(sub(pole, d.map((x) => x * dot(pole, d)))), E = cross(N, d), h = toEq(hit);
  return { X: -dot(h, E) / RADIUS.saturn, Y: dot(h, N) / RADIUS.saturn };
}

console.log('3.9.2009 – "Jupiter ohne Monde" (04:43 bis 06:29 UT): alle vier vor oder hinter der Scheibe oder im Schatten:');
const hidden = (k, ms) => { const s = seenFromEarth(k, ms); return Math.abs(s.X) < 1 || eclipsed(k, ms); };
for (const hm of ['04:55', '05:36', '06:15']) {
  const ms = t(`2009-09-03T${hm}:00Z`), n = ['io', 'europa', 'ganymede', 'callisto'].filter((k) => hidden(k, ms)).length;
  check(`${hm} UT: verborgene Monde`, n, 4, 0);
}
for (const hm of ['04:20', '06:55']) {
  const ms = t(`2009-09-03T${hm}:00Z`), n = ['io', 'europa', 'ganymede', 'callisto'].filter((k) => hidden(k, ms)).length;
  check(`${hm} UT: mindestens einer ist zu sehen (verborgen höchstens 3)`, Math.min(n, 3), 3 - (n < 3 ? 3 - n : 0), 0);
}
{ // wann beginnt und endet die mondlose Zeit im Modell?
  let a = null, b = null;
  for (let m = 0; m < 300; m++) { const ms = t('2009-09-03T03:30:00Z') + m * 60000, all = ['io', 'europa', 'ganymede', 'callisto'].every((k) => hidden(k, ms)); if (all && a === null) a = m; if (all) b = m; }
  const hm = (m) => `${String(Math.floor((210 + m) / 60)).padStart(2, '0')}:${String((210 + m) % 60).padStart(2, '0')}`;
  console.log(`        im Modell mondlos von ${a === null ? '–' : hm(a)} bis ${b === null ? '–' : hm(b)} UT (beobachtet 04:43 bis 06:29)`);
  check('Beginn der mondlosen Zeit, Abweichung in Minuten', a === null ? 999 : 210 + a - (4 * 60 + 43), 0, 12, ' min');
  check('Ende der mondlosen Zeit, Abweichung in Minuten', b === null ? 999 : 210 + b - (6 * 60 + 29), 0, 12, ' min');
}

console.log('Titan – Hubble-Aufnahme vom 24.2.2009, 12:12 UT: vor Saturn, nahe dem Nordrand:');
const ti = seenFromEarth('titan', t('2009-02-24T12:12:00Z'));
check('titan: X (auf der Scheibe)', ti.X, 0, 0.65); check('titan: Y', ti.Y, 0.8, 0.25);
check('titan: steht vor dem Planeten (1 = ja)', ti.front ? 1 : 0, 1, 0);
console.log('Titan – Durchgang am 8.2.2025 (12:48 bis 16:28 UT), Mitte 14:38 UT:');
check('titan: X zur Mitte des Durchgangs', seenFromEarth('titan', t('2025-02-08T14:38:00Z')).X, 0, 0.2);
console.log('Titans Schatten auf Saturn 2025 – Mitte des Durchgangs nach Sky & Telescope (X des Schattens = 0):');
for (const [day, hm] of [['2025-07-18', '09:44'], ['2025-08-03', '08:52'], ['2025-08-19', '08:01'], ['2025-09-04', '07:09'], ['2025-09-20', '06:20']]) {
  const sh = shadowFromEarth(t(`${day}T${hm}:00Z`));
  check(`${day} ${hm} UT: X des Schattens`, sh ? sh.X : 99, 0, 0.2);
}

console.log('Gebundene Rotation – Länge des Punktes, über dem der Planet im Zenit steht (IAU-Nullmeridian), Mittel über einen Umlauf:');
for (const k of Object.keys(MOON_PARENT)) {
  let sum = 0, max = 0;
  for (let i = 0; i < 48; i++) {
    const ms = t('2026-01-01T00:00:00Z') + (i / 48) * MOON_PERIOD[k] * 86400000 * 7.3;
    const lon = subPoint(k, ms, toEq(moonPosition(k, ms).map((x) => -x))).lon;
    sum += lon; max = Math.max(max, Math.abs(lon));
  }
  check(`${k}: mittlere Länge des Planetenpunktes (größte ${max.toFixed(1)}°)`, sum / 48, 0, 3, '°');
}
console.log(bad ? `\n${bad} Abweichung(en)` : '\nalles im Rahmen');
process.exit(bad ? 1 : 0);
