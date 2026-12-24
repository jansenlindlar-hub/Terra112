#!/usr/bin/env node
// Prüft die Datendienste ohne Browser: Parser (alte und neue Formate, kaputte Eingaben), den Hub gegen die
// nachgestellten Routen des Testservers, das Verhalten bei Fehlern und das Archiv-Ereignis.
//
//   PORT=8775 python3 tools/test/server.py 8775 &
//   PORT=8775 node tools/test/live/services.test.mjs
//
// "Gegen Mock geprüft" heißt: Formate wie dokumentiert, Werte erfunden. Die echten Server sind hier nicht erreichbar.

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const src = (p) => import(resolve(root, 'app/src', p));
const [{ parseUTC }, swpc, donki, { parseQuakes }, cel, { parseCad }, orbit, { LiveHub, sampleSeries }, models, { LiveNet }] = await Promise.all(
  ['live/time.js', 'live/swpc.js', 'live/donki.js', 'live/usgs.js', 'live/celestrak.js', 'live/jpl.js', 'live/orbit.js', 'live/hub.js', 'live/models.js', 'live/net.js'].map(src));

const PORT = process.env.PORT || '8775', BASE = `http://localhost:${PORT}/mock/live`;
let failed = 0, passed = 0;
function ok(cond, name, detail = '') { if (cond) passed++; else { failed++; console.log(`  ✗ ${name} ${detail}`); } }
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const section = (s) => console.log(`\n── ${s}`);

// ───────────────────────────────────────────────────────── Zeit ──
section('Zeitangaben');
ok(parseUTC('2026-12-14T00:00:00') === Date.UTC(2026, 11, 14), 'ohne Z ist UTC');
ok(parseUTC('2026-12-22T02:50:00Z') === Date.UTC(2026, 11, 22, 2, 50), 'mit Z');
ok(parseUTC('2026-12-20 23:57:14.543') === Date.UTC(2026, 11, 20, 23, 57, 14, 543), 'Leerzeichen und Millisekunden');
ok(parseUTC('2024-05-08T09:30Z') === Date.UTC(2024, 4, 8, 9, 30), 'DONKI ohne Sekunden');
ok(parseUTC('2026-Dec-23 18:44') === Date.UTC(2026, 11, 23, 18, 44), 'JPL mit Monatsname');
ok(parseUTC('2026-12-22T08:50:08.482112') === Date.UTC(2026, 11, 22, 8, 50, 8, 482), 'Mikrosekunden');
ok(Number.isNaN(parseUTC('Unk')) && Number.isNaN(parseUTC(null)) && Number.isNaN(parseUTC('')), 'Unlesbares → NaN');

// ─────────────────────────────────────────────────────── Parser ──
section('Parser: Formate von heute und von früher, Lücken, Unsinn');
const kpNew = swpc.parseKp([{ time_tag: '2026-12-14T00:00:00', Kp: 2.67, a_running: 12, station_count: 8 }, { time_tag: '2026-12-14T03:00:00', Kp: 2.33, a_running: 9, station_count: 8 }]);
const kpOld = swpc.parseKp([['time_tag', 'Kp', 'a_running', 'station_count'], ['2026-12-14 00:00:00.000', '2.67', '12', '8'], ['2026-12-14 03:00:00.000', '2.33', '9', '8'], ['kaputt', 'x', '', ''], ['2026-12-14 06:00:00.000', '-1', '', '']]);
ok(kpNew.length === 2 && kpOld.length === 2 && kpNew[0].t === kpOld[0].t && kpOld[1].kp === 2.33, 'Kp: Objekte und Tabelle ergeben dasselbe', JSON.stringify(kpOld));
ok(swpc.parseKp(null).length === 0 && swpc.parseKp('x').length === 0 && swpc.parseKp([]).length === 0 && swpc.parseKp({}).length === 0, 'Kp: leere/kaputte Eingabe');
const w1 = swpc.parseWind([['time_tag', 'speed', 'density', 'temperature', 'bx', 'by', 'bz', 'bt', 'vx', 'vy', 'vz', 'propagated_time_tag'], ['2026-12-15T06:49:00Z', 441.6, 2.28, 135887.0, -2.66, 5.93, -4.03, 7.71, -440, 31.5, 20.6, '2026-12-15T07:33:20Z'], ['2026-12-15T06:50:00Z', null, null, null, null, null, null, null, null, null, null, null], ['2026-12-15T06:51:00Z', -9999.9, -999.9, null, 0, 0, -999.9, -999.9, 0, 0, 0, null]]);
ok(w1.length === 1 && w1[0].v === 441.6 && w1[0].n === 2.28 && w1[0].bz === -4.03 && w1[0].tp === Date.UTC(2026, 11, 15, 7, 33, 20), 'Wind (geospace): Werte, Lücken und Füllwerte', JSON.stringify(w1));
const w2 = swpc.parseWind([{ time_tag: '2026-12-22T05:20:00', active: false, source: 'ACE', proton_speed: 365.9, proton_temperature: 272971, proton_density: 7.45 }, { time_tag: '2026-12-22T05:20:00', active: true, source: 'SOLAR1', proton_speed: 316.3, proton_temperature: 28237, proton_density: 1.46 }, { time_tag: '2026-12-22T05:19:00', active: false, source: 'IMAP', proton_speed: 366, proton_density: 7.6 }]);
ok(w2.length === 2 && w2[1].v === 316.3 && w2[1].src === 'SOLAR1' && w2[0].t < w2[1].t, 'Wind (rtsw): aktive Sonde gewinnt, aufsteigend sortiert', JSON.stringify(w2));
const wOld = swpc.parseWind([['time_tag', 'density', 'speed', 'temperature'], ['2024-05-10 17:00:00.000', '29.1', '571.0', '250000']]);
ok(wOld.length === 1 && wOld[0].v === 571 && wOld[0].n === 29.1, 'Wind (alte plasma-Tabelle, Zahlen als Text)');
ok(swpc.parseWind([{ proton_speed: 321, time_tag: '2026-12-22T02:50:00Z' }])[0].v === 321 && swpc.parseWind({ WindSpeed: '377', TimeStamp: '2024-05-05 04:05:00.000' })[0].v === 377, 'Kurzmeldung Tempo: neu (Liste) und alt (Objekt)');
ok(swpc.parseWind([{ bt: 2, bz_gsm: 0, time_tag: '2026-12-22T02:50:00Z' }])[0].bz === 0 && swpc.parseWind({ Bt: '5', Bz: '-1', TimeStamp: '2024-05-05 04:05:00.000' })[0].bz === -1, 'Kurzmeldung Feld: neu und alt');
const merged = swpc.mergeWind(swpc.parseWind([{ time_tag: '2026-12-22T05:20:00', proton_speed: 400, proton_density: 5 }]), swpc.parseWind([{ time_tag: '2026-12-22T05:20:00', bt: 6, bz_gsm: -3 }, { time_tag: '2026-12-22T05:21:00', bt: 7, bz_gsm: 1 }]));
ok(merged.length === 2 && merged[0].v === 400 && merged[0].bz === -3 && merged[1].v === null && merged[1].bt === 7, 'Plasma und Feld zusammenführen', JSON.stringify(merged));
ok(swpc.fluxToClass(5.8e-4) === 'X5.8' && swpc.fluxToClass(2.74e-7) === 'B2.7' && swpc.fluxToClass(1.23e-3) === 'X12.3' && swpc.fluxToClass(5.2e-5) === 'M5.2' && swpc.fluxToClass(0) === null, 'Röntgenklasse aus Fluss');
ok(near(swpc.classToFlux('X5.8'), 5.8e-4, 1e-9) && near(swpc.classToFlux('m1.1'), 1.1e-5, 1e-10) && swpc.classToFlux('?') === null, 'Fluss aus Röntgenklasse');
const fl = swpc.parseFlares([{ time_tag: '2026-12-21T06:36:00Z', satellite: 18, current_class: 'B1.1', current_ratio: 0.02, begin_time: '2026-12-18T21:09:00Z', begin_class: 'B1.2', max_time: '2026-12-18T21:16:00Z', max_class: 'B2.7', max_xrlong: 2.74e-7, end_time: '2026-12-18T21:20:00Z', max_ratio_time: 'Unk', max_ratio: null, end_class: 'B1.7' }]);
ok(fl.now?.cls === 'B1.1' && fl.flares.length === 1 && fl.flares[0].cls === 'B2.7' && fl.flares[0].end === Date.UTC(2026, 11, 18, 21, 20), 'Flares: "latest" liefert Stand jetzt und letzten Flare');
ok(swpc.parseFlares([{ max_class: 'M1.0' }, { max_time: 'Unk', max_class: 'C1' }, null]).flares.length === 0, 'Flares ohne Zeit fallen weg');
ok(JSON.stringify(swpc.parseLocation('S17W34')) === '{"lat":-17,"lon":34}' && swpc.parseLocation('N30E90').lon === -90 && swpc.parseLocation('') === null && swpc.parseLocation('S17 W-limb') === null, 'Ortsangaben auf der Sonne');
const reg = swpc.parseRegions([{ observed_date: '2026-12-20', region: 4592, latitude: 17, longitude: -42, location: 'N17W42', carrington_longitude: 348, area: 10, number_spots: 1, mag_class: 'A', c_flare_probability: 5 }, { observed_date: '2026-12-19', region: 4592, latitude: 17, longitude: -29, location: 'N17W29', carrington_longitude: 348, area: 20 }, { observed_date: '2026-11-21', region: 4500, latitude: 5, longitude: 10, location: 'N05E10', carrington_longitude: 100, area: 300 }, { observed_date: '2026-12-20', region: 4593, latitude: -8, longitude: 30, carrington_longitude: 276, area: null }]);
ok(reg.length === 2 && reg[0].num === 4592 && reg[0].lon === 42 && reg[0].obs === Date.UTC(2026, 11, 21) && reg[1].lon === -30 && reg[1].area === 0, 'Regionen: jüngster Tag, West positiv, alte Regionen fallen weg', JSON.stringify(reg.map((r) => [r.num, r.lon, r.area])));
ok(swpc.parseOvation({ coordinates: [[0, 0, 1]] }) === null && swpc.parseOvation(null) === null, 'OVATION: zu kleine/kaputte Eingabe');
const al = swpc.parseAlerts([{ product_id: 'K04W', issue_datetime: '2026-12-20 23:57:14.543', message: 'Space Weather Message Code: WARK04\r\nSerial Number: 5468\r\nIssue Time: 2026 Dec 20 2357 UTC\r\n\r\nWARNING: Geomagnetic K-index of 4 expected\nValid From: x' }, { product_id: 'K04W', issue_datetime: '2026-12-20 23:56:10.083', message: 'Space Weather Message Code: WARK04\r\nSerial Number: 5467\r\n\r\nCANCEL WARNING: Geomagnetic K-index of 4 expected' }]);
ok(al.length === 2 && al[0].code === 'WARK04' && al[0].serial === '5468' && al[0].kind === 'WARNING' && al[0].headline === 'Geomagnetic K-index of 4 expected' && al[1].cancel === true, 'Warnungen', JSON.stringify(al[0]));
const sc = swpc.parseScales({ 0: { DateStamp: '2026-12-21', TimeStamp: '19:17:00', R: { Scale: '0', Text: 'none' }, S: { Scale: '0' }, G: { Scale: '2', Text: 'moderate' } }, 1: { DateStamp: '2026-12-21', TimeStamp: '19:17:00', R: { Scale: null, MinorProb: '1', MajorProb: '1' }, S: { Prob: '1' }, G: { Scale: '1' } }, '-1': { DateStamp: '2026-12-20', R: { Scale: '0' }, S: { Scale: '0' }, G: { Scale: '0' } } });
ok(sc.g === 2 && sc.r === 0 && sc.max24.g === 0 && sc.outlook[0].g === 1 && sc.outlook[0].rMinor === 1 && sc.t === Date.UTC(2026, 11, 21, 19, 17), 'Skalen R/S/G');
const cm = donki.parseCmes([{ time21_5: '2024-05-09T11:56Z', latitude: -6.0, longitude: 19.0, halfAngle: 45.0, speed: 1330.0, type: 'O', isMostAccurate: true, associatedCMEID: '2024-05-09T09:24:00-CME-001', featureCode: 'LE' }, { time21_5: '2024-05-09T11:21Z', latitude: -12.0, longitude: 14.0, halfAngle: 45.0, speed: 1561.0, type: 'O', isMostAccurate: true, associatedCMEID: '2024-05-09T09:24:00-CME-001', associatedCMEstartTime: '2024-05-09T09:24Z', featureCode: 'SH' }, { time21_5: null, speed: 5 }, { foo: 1 }]);
ok(cm.length === 1 && cm[0].analyses.length === 2 && cm[0].front.speed === 1561 && cm[0].start === Date.UTC(2024, 4, 9, 9, 24), 'CME-Analysen: je CME ein Eintrag, schnellste Messung als Front, Beginn aus der Kennung', JSON.stringify(cm[0]?.front));
ok(donki.donkiUrl('https://api.nasa.gov/DONKI/', 'CME', { days: 7, now: Date.UTC(2026, 11, 22, 13), key: 'DEMO_KEY' }) === 'https://api.nasa.gov/DONKI/CME?startDate=2026-12-15&endDate=2026-12-23&api_key=DEMO_KEY', 'DONKI-Adresse');
ok(parseQuakes({ features: [{ id: 'a', properties: { mag: 5, time: 1797931813456, place: 'x', type: 'earthquake', tsunami: 1 }, geometry: { coordinates: [190, -6, 30] } }, { id: 'b', properties: { mag: 2, time: 1, type: 'quarry blast' }, geometry: { coordinates: [0, 0, 0] } }, { properties: { mag: null }, geometry: null }] }).quakes.map((q) => [q.id, q.lon, q.tsunami]).join() === 'a,-170,true', 'Beben: Länge umbrechen, nur echte Beben');
ok(parseQuakes(null) === null && parseQuakes({}) === null && parseCad({}) === null && parseCad(null) === null, 'Beben/JPL: kaputte Eingabe');
const els = cel.parseElements('ISS (ZARYA)\n1 25544U 98067A   26231.14690894  .00010553  00000-0  19587-3 0  9992\n2 25544  51.6332 348.4866 0007662  61.8697 298.3065 15.49503867581510\n');
const pos = orbit.positionAt(orbit.makeSatrec(els[0]), els[0].epoch + 600000, [0, 0, 0]);
ok(els.length === 1 && els[0].id === 25544 && pos && pos.alt > 380 && pos.alt < 450 && Math.abs(pos.lat) < 51.7, 'TLE lesen und mit SGP4 rechnen (echte ISS-Elemente vom 19.08.2026)', JSON.stringify(pos));
ok(cel.parseElements('').length === 0 && cel.parseElements('No GP data found').length === 0 && cel.parseElements('[{"OBJECT_NAME":"X"}]').length === 0, 'Bahnelemente: leere/kaputte Antwort');

// ────────────────────────────────────────────────────── Modelle ──
section('Modelle gegen bekannte Werte');
ok(near(models.stonyhurstToCarrington(42, Date.UTC(2026, 11, 21)), 348, 1.0), 'Carrington-Länge: SWPC-Region 4592 (N17W42 am 20.12.2026 24 UT → 348°)', models.stonyhurstToCarrington(42, Date.UTC(2026, 11, 21)).toFixed(2));
ok(near(models.stonyhurstToCarrington(11, Date.UTC(2024, 4, 8, 5, 9)), 348, 1.5), 'Carrington-Länge: AR 13664 am 8.5.2024');
ok(near(models.magnetopause(2, 0).r0, 10.25, 0.1) && near(models.magnetopause(55.89, -26.9).r0, 4.86, 0.1), 'Magnetopause nach Shue: ruhig 10,3 Re; 10.5.2024 20 UT 4,9 Re (THEMIS maß 5,0–5,4)');
ok(near(models.toGeomagnetic(32.467, 78.567).mlat, 24.3, 0.15) && near(models.toGeomagnetic(-23.467, 18.017).mlat, -23.2, 0.15) && near(models.toGeomagnetic(41.017, 140.883).mlat, 33.2, 0.15), 'Geomagnetische Breite wie in Hayakawa et al. (Hanle, Tivoli, Hiranai)');
const o9 = models.starkovOval(9)(0), o0 = models.starkovOval(0)(0);
ok(near(90 - o9.equator, 59.7, 0.5) && near(90 - o9.diffuse, 53.0, 0.5) && near(90 - o0.equator, 69.9, 0.5), 'Starkov-Oval um Mitternacht: Kp 9 → 59,7°/53,0°, Kp 0 → 69,9°');
const tt = models.dbmTravelTime(models.R_21_5, 1130, 1.511e11, 450, 0.2e-7);
ok(near(tt / 3600, 47.1, 1.0), 'Drag-Based Model: 1130 km/s → rund 47 h bis 1,01 AE', (tt / 3600).toFixed(1));
ok(models.kpToG(9) === 5 && models.kpToG(8.67) === 4 && models.kpToG(5) === 1 && models.kpToG(4.33) === 0 && models.kpLabel(8.67) === '9−' && models.kpLabel(7.33) === '7+', 'G-Stufen und Kp-Schreibweise');
ok(JSON.stringify(sampleSeries([{ t: 0, v: 1 }, { t: 10, v: 3 }], 5, ['v'], 10)) === '{"ok":true,"t":10,"v":2}' && sampleSeries([{ t: 0, v: 1 }], 100, ['v'], 10).ok === false, 'Zeitreihe abtasten: dazwischen linear, außerhalb nichts');

// ──────────────────────────────────────────────── Hub gegen Mock ──
section(`Hub gegen die nachgestellten Dienste (${BASE})`);
const memory = new Map();
const store = { get: async (k, f) => (memory.has(k) ? structuredClone(memory.get(k)) : f), set: async (k, v) => { memory.set(k, structuredClone(v)); } };
const config = { enabled: true, swpc: `${BASE}/swpc`, donki: `${BASE}/donki`, donkiKey: '', usgs: `${BASE}/usgs/4.5_day.geojson`, celestrak: `${BASE}/celestrak/gp.php?GROUP=stations&FORMAT=csv`, jpl: `${BASE}/jpl/cad.api` };
let reachable = true;
try { await fetch(`${BASE}/swpc/products/noaa-scales.json`); } catch { reachable = false; }
if (!reachable) { console.log('  Testserver nicht erreichbar – dieser Abschnitt entfällt.'); failed++; } else {
  const hub = new LiveHub({ config, store, online: true });
  let events = 0; hub.on('data', () => events++);
  hub.setScope({ cosmos: true });
  hub.need('ovation'); hub.need('xray'); hub.need('neos'); hub.need('windWeek');
  for (let i = 0; i < 40 && (hub._busy || !hub.live.wind); i++) await new Promise((r) => setTimeout(r, 100));
  await hub.refresh();
  const L = hub.live, now = Date.now();
  ok(L.kp?.series.length === 60 && L.kpNow?.series.length > 300, 'Kp: 60 Dreistundenwerte, Minutenwerte', `${L.kp?.series.length}/${L.kpNow?.series.length}`);
  const k = hub.kpAt(now - 10 * 60000);
  ok(k && k.kp > 5 && k.live === true && k.source === 'NOAA SWPC', 'Kp jetzt (Sturm der Testlage), als live gekennzeichnet', JSON.stringify(k));
  const w = hub.windAt(now - 10 * 60000);
  ok(w && w.v > 550 && w.n > 5 && w.bz < 0 && w.pdyn > 3 && w.r0 < 9 && w.rbs > w.r0 && w.live, 'Sonnenwind jetzt samt Staudruck, Magnetopause, Bugstoßwelle', JSON.stringify(w));
  ok(hub.windAt(now - 3 * 86400000)?.v < 480 && hub.windAt(now - 10 * 86400000) === null && hub.windAt(now + 3600000) === null, 'Wind: Wochenverlauf vorhanden, außerhalb der Daten nichts');
  ok(L.wind.series.length > 9000 && L.wind.series.every((r, i, a) => i === 0 || r.t > a[i - 1].t), 'Wochen- und Stundenreihe lückenlos verschmolzen', String(L.wind.series.length));
  const x = hub.xrayAt(now - 3 * 60000);
  ok(x && /^[CM]/.test(x.cls) && x.live, 'Röntgenklasse jetzt', JSON.stringify(x && { cls: x.cls, q: x.quality }));
  ok(L.flares?.list.length === 6 && L.flares.list.filter((f) => f.lonCarr !== null).length >= 2 && L.flares.list.find((f) => f.cls === 'X1.3')?.region === 14601, 'Flares: GOES-Liste mit DONKI-Orten verbunden', JSON.stringify(L.flares?.list.map((f) => [f.cls, f.region, f.lonCarr && Math.round(f.lonCarr)])));
  ok(L.regions?.list.length === 5 && L.regions.list[0].num === 4601 && L.regions.list[0].area === 980 && near(L.regions.list[0].lonCarr, models.stonyhurstToCarrington(L.regions.list[0].lon, L.regions.list[0].obs), 1.5), 'Regionen: jüngster Bericht; Carrington-Länge passt zur Stonyhurst-Länge', JSON.stringify(L.regions?.list.map((r) => [r.num, r.lon, r.lonCarr])));
  ok(L.ovation?.grid.length === 65160 && L.ovation.max > 60 && L.ovation.obs > now - 3600000, 'OVATION-Raster 360 × 181');
  const here = hub.auroraAtPlace(now, 69.65, 18.96), zh = hub.auroraAtPlace(now, 47.37, 8.54);
  ok(here && here.model === 'OVATION' && here.best >= zh.best && zh.model === 'OVATION', 'Polarlicht am Ort aus dem OVATION-Raster (Tromsø ≥ Zürich)', JSON.stringify({ tromso: here?.best, zuerich: zh?.best }));
  ok(hub.auroraGrid(now - 2 * 86400000)?.model === 'Starkov', 'vor zwei Tagen: Kp-Modell statt OVATION');
  ok(L.alerts?.list.length === 6 && L.alerts.list[0].kind === 'ALERT' && L.scales?.g === 3, 'Warnungen und Skalen', JSON.stringify(L.alerts?.list[0]));
  const cmes = L.cmes?.list || [], hit = cmes.find((c) => c.hit === 'direct' && c.enlil);
  ok(cmes.length === 3 && hit && hit.front.speed === 1350 && hit.region === 14601 && hit.enlil.arrival < now && hit.arrivalKind === 'model' && cmes.some((c) => c.hit === null), 'CMEs: drei, einer mit ENLIL-Vorhersage trifft die Erde, einer geht vorbei', JSON.stringify(cmes.map((c) => [c.front.speed, c.hit, Math.round(c.angle)])));
  const cur = hub.cmesAt(now); const newest = cur.find((c) => c.cme.front.speed === 840);
  ok(cur.length >= 2 && newest && newest.r < 0.12 * 1.496e11, 'CME-Fronten unterwegs; der jüngste noch nahe der Sonne', JSON.stringify(cur.map((c) => (c.r / 1.496e11).toFixed(2))));
  ok(hub.earthCme(now)?.id === cmes.find((c) => c.front.speed === 840)?.id || hub.earthCme(now)?.hit, 'nächster/letzter CME für die Erde');
  // Umgebungswind fürs Bremsmodell: gemessen, aber begrenzt und gerundet – die Schätzung darf nicht mit jedem Messwert springen
  const amb = hub._ambientWind(), arr0 = cmes.find((c) => c.front.speed === 840)?.arrival;
  ok(amb >= 300 && amb <= 600 && amb % 25 === 0 && L.cmes.wind === amb && cmes.every((c) => c.kin.w === amb), 'CME-Modell: Umgebungswind aus der Messung, 300…600 km/s in 25er-Schritten', String(amb));
  hub._mergeWind();
  ok(L.cmes.list === cmes && cmes.find((c) => c.front.speed === 840)?.arrival === arr0, 'gleiche Messlage → gleiche Ankunftsschätzung (keine Neuberechnung)');
  ok(L.quakes?.list.length === 11 && L.quakes.list[0].mag === 5 && now - L.quakes.list[0].t < 15 * 60000 && L.quakes.list.find((q) => q.tsunami)?.place.includes('Atka'), 'Erdbeben (USGS-Schnappschuss)');
  ok(L.sats?.list.length === 2 && L.sats.list[0].label.de === 'ISS' && L.sats.list[1].label.de === 'Tiangong' && L.sats.all.length === 3, 'Stationen: ISS und Tiangong aus drei Objekten', JSON.stringify(L.sats?.list.map((s) => s.name)));
  const rec = orbit.makeSatrec(L.sats.list[0]), p = orbit.positionAt(rec, now, [0, 0, 0]);
  ok(p && p.alt > 380 && p.alt < 440, 'ISS-Ort jetzt aus den (nachgestellten) Elementen', JSON.stringify(p));
  ok(L.neos?.list.length === 8 && L.neos.list[0].des === '2026 YO1' && near(L.neos.list[0].distLD, 2.49, 0.02) && L.neos.list[0].t === Math.round((2461398.280824941 - 2440587.5) * 86400000) && L.neos.list[0].sizeRange[0] > 3 && L.neos.list[0].sizeRange[1] < 30, 'Vorbeiflüge (JPL-Schnappschuss): Abstand in Mondentfernungen, Größe aus H', JSON.stringify(L.neos?.list[0]));
  ok(hub.status(now).live && hub.provenance().every((q) => q.source && q.fetchedAt > now - 60000 && q.live) && hub.provenance().length >= 12, 'jeder Datensatz trägt Quelle, Abrufzeit, live', hub.provenance().map((q) => q.key).join());
  ok(events >= 12, 'Änderungen werden gemeldet', String(events));

  // Bedarf, der während eines laufenden Abrufs angemeldet wird, wird gleich danach bedient (nicht erst beim nächsten Takt)
  {
    const h3 = new LiveHub({ config, store: { get: async () => null, set: async () => {} }, online: true });
    h3.setScope({ cosmos: true });            // startet den ersten Abruf
    h3.need('neos');                          // kommt dazu, während er läuft
    for (let i = 0; i < 60 && (h3._busy || h3._again || !h3.live.neos); i++) await new Promise((r) => setTimeout(r, 100));
    ok(!!h3.live.neos && !!h3.live.kp, 'Bedarf während eines laufenden Abrufs wird nachgeholt');
  }

  // Sparsamkeit: sofort noch einmal – nichts darf erneut geholt werden
  const before = hub.net.stats.requests;
  await hub.refresh();
  ok(hub.net.stats.requests === before, 'zweiter Durchlauf holt nichts erneut (alles noch frisch)', `${hub.net.stats.requests - before} Abrufe`);
  ok([...memory.keys()].sort().join() === 'live:celestrak,live:donkiCme,live:donkiFlr,live:jpl,live:kp,live:regions', 'dauerhaft gemerkt: nur die langsamen Datensätze', [...memory.keys()].sort().join());

  // Neustart: CelesTrak darf nicht erneut gefragt werden (Regel: einmal je 2 Stunden)
  const hub2 = new LiveHub({ config, store, online: true });
  hub2.setScope({ cosmos: true });
  for (let i = 0; i < 40 && (hub2._busy || !hub2.live.sats); i++) await new Promise((r) => setTimeout(r, 100));
  ok(hub2.live.sats?.list.length === 2 && hub2.live.sats.meta.cached === true && hub2.live.cmes?.list.length === 3, 'nach Neuladen: Stationen und CMEs aus dem Gerätespeicher', JSON.stringify(hub2.live.sats?.meta));

  // Alte Formate (vor März 2026) über denselben Weg
  const hubOld = new LiveHub({ config: { enabled: true, swpc: `${BASE}/old/swpc` }, online: true });
  hubOld.setScope({ cosmos: true });
  for (let i = 0; i < 40 && (hubOld._busy || !hubOld.live.kp); i++) await new Promise((r) => setTimeout(r, 100));
  ok(hubOld.live.kp?.series.length === 60 && hubOld.kpAt(now - 4 * 3600000)?.kp > 4, 'altes Kp-Format (Tabelle mit Kopfzeile) wird genauso gelesen');

  // Fehler: Server antwortet 503 → keine Daten, ehrlich, und keine Wiederholung vor Ablauf der Wartezeit
  section('Fehlerfälle');
  const hubFail = new LiveHub({ config: { enabled: true, swpc: `${BASE}/fail/swpc`, donki: `${BASE}/fail/donki`, usgs: `${BASE}/fail/usgs`, celestrak: `${BASE}/fail/celestrak`, jpl: `${BASE}/fail/jpl` }, store: { get: async (k, f) => f, set: async () => {} }, online: true });
  hubFail.setScope({ cosmos: true });
  for (let i = 0; i < 40 && hubFail._busy; i++) await new Promise((r) => setTimeout(r, 100));
  await hubFail.refresh();
  const st = hubFail.status(now);
  ok(!st.live && !st.hasData && hubFail.kpAt(now) === null && hubFail.windAt(now) === null && hubFail.auroraGrid(now) === null && hubFail.cmesAt(now).length === 0, 'HTTP 503 überall: keine Daten, nichts als "live" ausgegeben');
  const r1 = hubFail.net.stats.requests; await hubFail.refresh(); await hubFail.refresh();
  ok(hubFail.net.stats.requests === r1 && Object.keys(hubFail._errors).length >= 8, 'nach Fehlern wird nicht sofort wieder gefragt', `${hubFail.net.stats.requests - r1} Abrufe, Fehler: ${Object.keys(hubFail._errors).join()}`);
  ok(hubFail.net._entry('celestrak').retryAt - now > 115 * 60000, 'CelesTrak: nach einem Fehler zwei Stunden Pause', `${Math.round((hubFail.net._entry('celestrak').retryAt - now) / 60000)} min`);

  // Zeitlimit: Server antwortet nicht
  const net = new LiveNet({ online: true });
  const t0 = Date.now(), slow = await net.get('slow', { service: 'swpc', source: 'x', url: `${BASE}/slow/swpc/products/noaa-scales.json`, timeout: 800 });
  ok(slow.data === null && slow.meta.error === 'timeout' && Date.now() - t0 < 2500, 'Zeitlimit greift', JSON.stringify(slow.meta));
  // Proxy-Vorsatz
  const px = new LiveNet({ proxy: 'https://proxy.example/?url=', proxyFor: ['celestrak'] });
  ok(px.address('celestrak', 'https://celestrak.org/a?b=c') === 'https://proxy.example/?url=https%3A%2F%2Fcelestrak.org%2Fa%3Fb%3Dc' && px.address('swpc', 'https://x/y') === 'https://x/y', 'Proxy-Vorsatz nur für die genannten Dienste');
  // Offline / Vorschau: kein einziger Abruf
  const off = new LiveHub({ config, online: false });
  off.setScope({ cosmos: true }); await off.refresh();
  ok(off.net.stats.requests === 0 && !off.status(now).live, 'ohne Netz (eingebettete Vorschau): kein Abruf');
}

// ─────────────────────────────────────────────────────── Archiv ──
section('Archiv-Ereignis Mai 2024');
{
  const doc = JSON.parse(readFileSync(resolve(root, 'app/assets/live/storm-2024-05.json'), 'utf8'));
  const hub = new LiveHub({ config: {}, online: false });
  hub.setArchive(doc);
  ok(hub.setMode('archive') && hub.status(0).live === false && hub.status(0).label.de === 'Archiv · Mai 2024', 'Archiv ist nie "live"');
  const T = (s) => parseUTC(s);
  ok(hub.kpAt(T('2024-05-11T01:00Z')).kp === 9 && hub.kpAt(T('2024-05-10T16:00Z')).kp === 7.667 && hub.kpAt(T('2024-05-20T00:00Z')) === null, 'Kp: 9 am 11.5. 0–3 UT; außerhalb nichts');
  const w = hub.windAt(T('2024-05-10T20:30Z'));
  ok(w.v === 702 && w.n === 48.1 && w.pdyn === 55.89 && near(w.r0, 4.86, 0.05) && !w.live, 'Wind 10.5. 20–21 UT: 702 km/s, 48,1 /cm³, 55,9 nPa → Magnetopause 4,9 Re');
  ok(hub.windAt(T('2024-05-09T18:30Z')) !== null && hub.windAt(T('2024-05-09T18:30Z')).v > 410 && hub.windAt(T('2024-05-09T18:30Z')).v < 430, 'Datenlücke 9.5. 18 UT wird aus den Nachbarstunden überbrückt (interpoliert)');
  ok(hub.flareAt(T('2024-05-11T01:23Z')).cls === 'X5.8' && near(hub.flareAt(T('2024-05-11T01:23Z')).level, 1, 0.01) && hub.flareAt(T('2024-05-10T12:00Z')) === null, 'Flare X5.8 zur belegten Zeit');
  const c = hub.active.cmes.list.find((x) => x.id.startsWith('2024-05-08T05:36'));
  ok(c.arrivalKind === 'measured' && near(hub.cmeRadius(c, c.measuredArrival) / 1.496e11, 1.01, 0.01) && hub.cmeRadius(c, T('2024-05-08T05:00Z')) === null, 'CME vom 8.5.: Front ist zur gemessenen Ankunft (10.5. 16:36 UT) an der Erde', (hub.cmeRadius(c, c.measuredArrival) / 1.496e11).toFixed(3));
  ok(hub.auroraAtPlace(T('2024-05-11T02:00Z'), 47.37, 8.54).overhead > 20 && hub.auroraAtPlace(T('2024-05-09T02:00Z'), 47.37, 8.54).best < 10 && hub.auroraGrid(T('2024-05-11T02:00Z')).quality === 'interpolated', 'Polarlicht über Zürich zum Höhepunkt (rekonstruiert), zwei Tage vorher nicht');
  ok(hub.active.sats === null && hub.active.quakes === null && hub.active.ovation === null, 'nicht Belegtes fehlt: keine ISS, keine Beben, kein OVATION im Archiv');
}

console.log(`\n${failed ? '✗' : '✓'} ${passed} bestanden, ${failed} fehlgeschlagen`);
process.exit(failed ? 1 : 0);
