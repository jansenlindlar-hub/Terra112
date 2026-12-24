#!/usr/bin/env node
// Prüft die Logik des Polarlichts am Boden ohne Browser: Daten (nachgestellte Dienste, Archiv) → was der Himmel
// gesagt bekommt (sky.setAurora) und welche Meldung erscheint. Das Bild selbst prüfen die Szenarien ground*.py.
//
//   PORT=8775 python3 tools/test/server.py 8775 &
//   PORT=8775 node tools/test/live/ground.test.mjs

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const src = (p) => import(resolve(root, 'app/src', p));

// Das Nötigste vom Browser: ein Toast-Element und ein Platz fürs Kennzeichen
const toastEl = { hidden: true, style: {}, textContent: '', offsetWidth: 0 };
const fake = () => ({ hidden: false, dataset: {}, style: {}, children: [{}, {}, {}], addEventListener() {}, append() {}, setAttribute() {} });
globalThis.document = { getElementById: (id) => (id === 'toast' ? toastEl : fake()), querySelector: () => fake(), createElement: () => fake(), documentElement: {}, querySelectorAll: () => [], hidden: false, addEventListener() {} };

const [{ LiveHub }, i18n, { STRINGS }, { createGround }] = await Promise.all(['live/hub.js', 'ui/i18n.js', 'features/live/strings.js', 'features/live/ground.js'].map(src));
i18n.extendStrings(STRINGS);

const PORT = process.env.PORT || '8775', BASE = `http://localhost:${PORT}/mock/live`;
let failed = 0, passed = 0;
function ok(cond, name, detail = '') { if (cond) passed++; else { failed++; console.log(`  ✗ ${name} ${detail}`); } }
const HOUR = 3600000;

const config = { swpc: `${BASE}/swpc`, donki: `${BASE}/donki`, donkiKey: '', usgs: `${BASE}/usgs/4.5_day.geojson`, celestrak: `${BASE}/celestrak/gp.php?GROUP=stations&FORMAT=csv`, jpl: `${BASE}/jpl/cad.api` };
const hub = new LiveHub({ config, store: { get: async () => null, set: async () => {} }, online: true });
hub.setArchive(JSON.parse(readFileSync(resolve(root, 'app/assets/live/storm-2024-05.json'), 'utf8')));

const calls = [];
let clock = () => Date.now();
const env = { lat: 69.6492, lon: 18.9553, state: { night: 1 }, weather: { clouds: 0.2 }, now: () => clock(), timeOffset: 0, liveWeather: true, refreshWeather() {} };
const app = { state: 'world', engine: { tierId: 'medium', sky: { setAurora: (a) => calls.push(a), setAuroraQuality() {} } }, world: { env, active: true }, leaveCosmos() {}, travelTo: async () => {} };
const ground = createGround(app, { hub, archiveReady: Promise.resolve(hub.archive) });
const settle = (n = 8) => { for (let i = 0; i < n; i++) ground.update(); return calls[calls.length - 1]; };

// ── live: Tromsø, jetzt – das OVATION-Raster bestimmt den Himmel
hub.setScope({ ground: true }); hub.need('ovation');
for (let i = 0; i < 60 && !(hub.live.ovation && hub.live.kp); i++) await new Promise((r) => setTimeout(r, 100));
ok(!!hub.live.ovation && !!hub.live.kp, 'nachgestellte Dienste erreichbar (Kp, OVATION)');
let last = settle();
ok(last && last.strength > 0.8 && ground.state.model === 'OVATION' && ground.state.overhead >= 20 && hub.mode === 'live', 'Tromsø live: Polarlicht aus dem OVATION-Raster, über dem Ort', JSON.stringify(ground.state));
ok(/OVATION/.test(toastEl.textContent) && !toastEl.hidden, 'Meldung nennt die Quelle (OVATION)', toastEl.textContent);

// ── derselbe Augenblick in Zürich: zu weit weg → nichts am Himmel, keine neue Meldung
toastEl.textContent = '';
env.lat = 47.3703; env.lon = 8.5446;
last = settle(16);
ok(last === null && ground.state === null && toastEl.textContent === '', 'Zürich live (Oval weit im Norden): kein Polarlicht, keine Meldung', JSON.stringify(last));

// ── ruhige Nacht ohne OVATION (Vergangenheit): Kp-Modell, und es leuchtet schwächer
env.lat = 69.6492; env.lon = 18.9553;
let t = Math.floor(Date.now() / 86400000) * 86400000 - 2.5 * HOUR;       // 21:30 UT: magnetische Mitternacht in Tromsø
while (Date.now() - t < 17 * HOUR) t -= 24 * HOUR;                          // vor dem nachgestellten Sturm
clock = () => t;
last = settle();
const kp = hub.kpAt(t)?.kp;
ok(kp < 4 && ground.state && ground.state.model === 'Starkov' && last.strength > 0.05 && last.strength < 0.8, 'ruhige Nacht aus der Messreihe: Kp-Modell, gedämpft', JSON.stringify({ kp, state: ground.state }));

// ── Uhr weit voraus: keine Messwerte → kein Polarlicht
clock = () => Date.now() + 3 * 24 * HOUR;
last = settle();
ok(last === null && ground.state === null, 'drei Tage voraus: nichts (keine Messwerte, nichts Geschätztes)');

// ── Archiv-Nacht in Zürich: Uhr im Mai 2024 → Archiv, rekonstruiertes Oval, Meldung sagt "Archiv"
env.lat = 47.3703; env.lon = 8.5446; toastEl.textContent = '';
clock = () => Date.UTC(2024, 4, 10, 23, 26);
last = settle();
ok(hub.mode === 'archive' && last && last.strength > 0.8 && ground.state.model === 'Starkov+' && ground.state.red === 1 && Math.abs(((ground.state.toward + 180) % 360) - 180) < 30, 'Zürich, 10. Mai 2024 23:26 UT: Archiv, rotes Polarlicht im Norden', JSON.stringify(ground.state));
ok(/Archiv/.test(toastEl.textContent), 'Meldung sagt, dass es Archiv ist', toastEl.textContent);

// ── zurück zu jetzt: sofort aus, kein Nachleuchten, Betrieb wieder live
clock = () => Date.now(); toastEl.textContent = '';
ground.update();
ok(calls[calls.length - 1] === null && ground.state === null && hub.mode === 'live' && toastEl.textContent === '', 'zurück zu jetzt: Himmel sofort leer, wieder live, keine Meldung');

// ── nicht am Boden: der Himmel bekommt nichts
app.state = 'orbit'; ground.update();
ok(calls[calls.length - 1] === null, 'im Orbit: kein Polarlicht am (unsichtbaren) Himmel');

console.log(`\n${failed ? '✗' : '✓'} ${passed} bestanden, ${failed} fehlgeschlagen`);
process.exit(failed ? 1 : 0);
