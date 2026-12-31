// NOAA Space Weather Prediction Center – Datendienst https://services.swpc.noaa.gov (gemeinfrei, US-Behörde).
//
// Formate, nachgeschlagen am 22.12.2026 an den echten Dateien (über Web-Abruf; von der Entwicklungsumgebung
// aus war der Server nicht erreichbar – die Parser sind gegen nachgestellte Dateien im selben Format geprüft):
//
//   products/noaa-planetary-k-index.json      [{time_tag:"2026-12-14T00:00:00", Kp:2.67, a_running:12, station_count:8}, …]
//                                             3-Stunden-Werte, 7 Tage, aufsteigend; time_tag = Beginn des Intervalls.
//                                             Bis März 2026: Tabelle [["time_tag","Kp",…],["2024-…","2.67",…]] (NWS SCN 26-21).
//   json/planetary_k_index_1m.json            [{time_tag, kp_index:1, estimated_kp:1.33, kp:"1P"}, …]  Minutenwerte, 6 Stunden
//   products/geospace/propagated-solar-wind-1-hour.json   Tabelle mit Kopfzeile:
//                                             time_tag, speed, density, temperature, bx, by, bz, bt, vx, vy, vz, propagated_time_tag
//                                             Minutenwerte der letzten Stunde; propagated_time_tag = Ankunft an der Bugstoßwelle.
//   products/geospace/propagated-solar-wind.json          dasselbe für 7 Tage (1,4 MB – nur auf Wunsch)
//   products/summary/solar-wind-speed.json    [{proton_speed:321, time_tag:"2026-12-22T02:50:00Z"}]   (früher {WindSpeed:"377",TimeStamp:…})
//   products/summary/solar-wind-mag-field.json [{bt:2, bz_gsm:0, time_tag:…}]                         (früher {Bt:"5",Bz:"-1",TimeStamp:…})
//   json/rtsw/rtsw_wind_1m.json               [{time_tag, active:true, source:"SOLAR1", proton_speed, proton_density, proton_temperature, …}, …]
//   json/rtsw/rtsw_mag_1m.json                [{time_tag, active, source, bt, bx_gsm, by_gsm, bz_gsm, …}, …]  neueste zuerst, 24 h,
//                                             je Minute ein Eintrag pro Sonde (ACE, SOLAR1, IMAP) – 3 MB bzw. 1,7 MB, darum nur Rückfall.
//                                             Die alten products/solar-wind/plasma-*.json und mag-*.json sind seit April 2026 abgeschaltet.
//   json/goes/primary/xrays-6-hour.json       [{time_tag, satellite:18, flux, observed_flux, electron_correction, electron_contaminaton, energy:"0.1-0.8nm"}, …]
//                                             je Minute zwei Einträge (0.05-0.4nm und 0.1-0.8nm), aufsteigend
//   json/goes/primary/xray-flares-latest.json [{time_tag, satellite, current_class:"B1.1", current_ratio, current_int_xrlong,
//                                               begin_time, begin_class, max_time, max_class, max_xrlong, end_time, max_ratio_time, max_ratio, end_class}]
//   json/goes/primary/xray-flares-7-day.json  [{time_tag, begin_time, begin_class, max_time, max_class, max_xrlong, max_ratio, max_ratio_time,
//                                               current_int_xrlong, end_time, end_class, satellite}, …]  aufsteigend
//   json/solar_regions.json                   [{observed_date:"2026-12-20", region:4592, latitude:17, longitude:-42, location:"N17W42",
//                                               carrington_longitude:348, area:10, spot_class:"Axx", extent:1, number_spots:1, mag_class:"A",
//                                               c_xray_events, m_xray_events, x_xray_events, c_flare_probability, m_flare_probability,
//                                               x_flare_probability, proton_probability, first_date, …}, …]  30 Tage, neueste zuerst.
//                                             Achtung Vorzeichen: longitude ist nach WESTEN negativ (W42 → -42); maßgeblich ist "location".
//   json/ovation_aurora_latest.json           {"Observation Time":"…Z", "Forecast Time":"…Z", "Data Format":"[Longitude, Latitude, Aurora]",
//                                              coordinates:[[0,-90,1],[0,-89,0],…]}  360 × 181 Werte, Länge 0…359, Breite −90…90, Wert 0…100
//   products/alerts.json                      [{product_id:"K04W", issue_datetime:"2026-12-20 23:57:14.543", message:"Space Weather Message Code: WARK04\r\n…"}, …]
//   products/noaa-scales.json                 {"0":{DateStamp, TimeStamp, R:{Scale,Text,MinorProb,MajorProb}, S:{Scale,Text,Prob}, G:{Scale,Text}}, "-1":…, "1":…, "2":…, "3":…}
//
// Browserzugriff (CORS): nicht belegt. SWPC dokumentiert dazu nichts; dass die eigene Seite www.swpc.noaa.gov die Dateien
// per Skript von services.swpc.noaa.gov lädt, spricht dafür, ist aber kein Beleg für fremde Herkunft. Siehe docs/live.md.

import { parseUTC, num } from './time.js';

const MIN = 60000, HOUR = 3600000;

/** Tabelle mit Kopfzeile oder Liste von Objekten → Liste von Objekten. Beides kommt bei SWPC vor (und hat schon gewechselt). */
export function rows(json) {
  if (json && !Array.isArray(json) && typeof json === 'object') return [json];
  if (!Array.isArray(json) || !json.length) return [];
  if (Array.isArray(json[0])) {
    const head = json[0].map(String);
    return json.slice(1).filter(Array.isArray).map((r) => { const o = {}; head.forEach((k, i) => { o[k] = r[i]; }); return o; });
  }
  return json.filter((r) => r && typeof r === 'object');
}

/** Erster vorhandener Wert unter mehreren möglichen Schlüsseln (die Dienste haben Namen schon umbenannt). */
function pick(o, ...keys) {
  for (const k of keys) { const v = o[k]; if (v !== undefined && v !== null && v !== '') return v; }
  return null;
}

/** Messwert in einem plausiblen Bereich – Füllwerte (−999.9, 99999 …) fallen heraus. */
const within = (v, lo, hi) => { const n = num(v); return n !== null && n >= lo && n <= hi ? n : null; };

const byTime = (a, b) => a.t - b.t;
function sortUnique(list) {
  list.sort(byTime);
  const out = [];
  for (const r of list) { if (out.length && out[out.length - 1].t === r.t) out[out.length - 1] = r; else out.push(r); }
  return out;
}

// ───────────────────────────────────────────────────────────── Kp ──

/** 3-Stunden-Kp. → [{ t (Beginn des Intervalls), kp, stations }] aufsteigend. */
export function parseKp(json) {
  const out = [];
  for (const r of rows(json)) {
    const t = parseUTC(pick(r, 'time_tag')), kp = within(pick(r, 'Kp', 'kp_index', 'estimated_kp'), 0, 9);
    if (Number.isFinite(t) && kp !== null) out.push({ t, kp, stations: num(pick(r, 'station_count')) });
  }
  return sortUnique(out);
}

/** Minutenwerte des geschätzten Kp. → [{ t, kp }] */
export function parseKp1m(json) {
  const out = [];
  for (const r of rows(json)) {
    const t = parseUTC(pick(r, 'time_tag')), kp = within(pick(r, 'estimated_kp', 'kp_index', 'Kp'), 0, 9);
    if (Number.isFinite(t) && kp !== null) out.push({ t, kp });
  }
  return sortUnique(out);
}

// ───────────────────────────────────────────────────── Sonnenwind ──

/**
 * Sonnenwind-Zeitreihe aus jeder der SWPC-Formen (geospace, rtsw, alte plasma/mag-Tabellen).
 * → [{ t, v [km/s], n [1/cm³], temp [K], bz [nT, GSM], bt [nT], tp (Ankunft an der Erde, falls angegeben), src }]
 * Fehlende Größen sind null. Gibt es je Minute mehrere Sonden (rtsw), gewinnt die als "active" markierte.
 */
export function parseWind(json) {
  const best = new Map();
  for (const r of rows(json)) {
    const t = parseUTC(pick(r, 'time_tag', 'TimeStamp'));
    if (!Number.isFinite(t)) continue;
    const row = {
      t,
      v: within(pick(r, 'speed', 'proton_speed', 'WindSpeed'), 150, 3500),
      n: within(pick(r, 'density', 'proton_density'), 0, 500),
      temp: within(pick(r, 'temperature', 'proton_temperature'), 1e3, 2e7),
      bz: within(pick(r, 'bz', 'bz_gsm', 'Bz'), -500, 500),
      bt: within(pick(r, 'bt', 'Bt'), 0, 500),
      tp: parseUTC(pick(r, 'propagated_time_tag')),
      src: pick(r, 'source'),
    };
    if (!Number.isFinite(row.tp)) row.tp = null;
    if (row.v === null && row.n === null && row.bz === null && row.bt === null) continue;
    const active = r.active === undefined ? 1 : r.active === true || r.active === 'true' || r.active === 1 ? 2 : 0;
    const old = best.get(t);
    if (!old || active > old._a) { row._a = active; best.set(t, row); }
  }
  const out = [...best.values()].sort(byTime);
  for (const r of out) delete r._a;
  return out;
}

/** Plasma- und Magnetfeld-Reihe (getrennte Dateien) minutenweise zusammenführen. */
export function mergeWind(plasma, mag) {
  const map = new Map();
  const key = (t) => Math.round(t / MIN);
  for (const p of plasma || []) map.set(key(p.t), { ...p });
  for (const m of mag || []) {
    const k = key(m.t), o = map.get(k);
    if (o) { if (o.bz === null) o.bz = m.bz; if (o.bt === null) o.bt = m.bt; }
    else map.set(k, { t: m.t, v: null, n: null, temp: null, bz: m.bz, bt: m.bt, tp: null, src: m.src });
  }
  return [...map.values()].sort(byTime);
}

// ──────────────────────────────────────────────── Röntgen, Flares ──

/** Klasse aus dem Röntgenfluss (0,1–0,8 nm, W/m²): 5.8e-4 → "X5.8". */
export function fluxToClass(flux) {
  if (!(flux > 0)) return null;
  const e = Math.floor(Math.log10(flux));
  const letter = e >= -4 ? 'X' : e === -5 ? 'M' : e === -6 ? 'C' : e === -7 ? 'B' : 'A';
  const base = letter === 'X' ? 1e-4 : letter === 'A' ? 1e-8 : 10 ** e;
  const m = flux / base;
  return letter + (m >= 9.95 && letter !== 'X' ? '9.9' : m.toFixed(1));
}

/** "X5.8" → 5.8e-4 W/m². */
export function classToFlux(cls) {
  const m = /^\s*([ABCMX])\s*(\d+(?:\.\d+)?)/i.exec(cls || '');
  if (!m) return null;
  return +m[2] * { A: 1e-8, B: 1e-7, C: 1e-6, M: 1e-5, X: 1e-4 }[m[1].toUpperCase()];
}

/** GOES-Röntgenfluss, langer Kanal. → [{ t, flux }] */
export function parseXray(json) {
  const out = [];
  for (const r of rows(json)) {
    const energy = String(pick(r, 'energy') || '0.1-0.8nm');
    if (!energy.startsWith('0.1')) continue;
    const t = parseUTC(pick(r, 'time_tag')), flux = within(pick(r, 'flux', 'observed_flux'), 1e-10, 1);
    if (Number.isFinite(t) && flux !== null) out.push({ t, flux });
  }
  return sortUnique(out);
}

/**
 * Flare-Liste (7 Tage oder "latest"). → { flares: [{ begin, peak, end, cls, flux }], now: { t, cls } | null }
 * In den GOES-Listen steht kein Ort; den liefert DONKI oder die Regionsliste.
 */
export function parseFlares(json) {
  const flares = [];
  let now = null;
  for (const r of rows(json)) {
    const cur = pick(r, 'current_class');
    if (cur) { const t = parseUTC(pick(r, 'time_tag')); if (Number.isFinite(t) && (!now || t > now.t)) now = { t, cls: String(cur), flux: classToFlux(cur) }; }
    const begin = parseUTC(pick(r, 'begin_time')), peak = parseUTC(pick(r, 'max_time')), end = parseUTC(pick(r, 'end_time'));
    const cls = pick(r, 'max_class');
    if (!Number.isFinite(peak) || !cls) continue;
    const flux = within(pick(r, 'max_xrlong'), 1e-10, 1) ?? classToFlux(cls);
    flares.push({ begin: Number.isFinite(begin) ? begin : peak - 10 * MIN, peak, end: Number.isFinite(end) ? end : null, cls: String(cls), flux });
  }
  flares.sort((a, b) => a.peak - b.peak);
  return { flares, now };
}

// ─────────────────────────────────────────────── Aktive Regionen ──

/** "S17W34" → { lat: −17, lon: +34 } – Länge nach Westen positiv (in Drehrichtung der Sonne), wie bei Stonyhurst üblich. */
export function parseLocation(s) {
  const m = /^\s*([NS])\s*(\d{1,2})\s*([EW])\s*(\d{1,3})/i.exec(s || '');
  if (!m) return null;
  return { lat: (m[1].toUpperCase() === 'N' ? 1 : -1) * +m[2], lon: (m[3].toUpperCase() === 'W' ? 1 : -1) * +m[4] };
}

/**
 * Sonnenflecken-Regionen: jüngster Beobachtungstag je Region.
 * → [{ num, obs (ms), lat, lon (Stonyhurst, West +), lonCarr, area (Millionstel der Halbkugel), spots, spotClass, magClass,
 *      prob: { c, m, x, p } in %, events: { c, m, x }, first }]
 * Die Orte gelten laut SWPC-Regionsbericht für 24 Uhr UT des Beobachtungstags.
 */
export function parseRegions(json) {
  const latest = new Map();
  for (const r of rows(json)) {
    const numRaw = num(pick(r, 'region'));
    const day = parseUTC(pick(r, 'observed_date'));
    if (numRaw === null || !Number.isFinite(day)) continue;
    const loc = parseLocation(pick(r, 'location'));
    const lat = loc ? loc.lat : num(pick(r, 'latitude')), lonE = num(pick(r, 'longitude'));
    const lon = loc ? loc.lon : lonE === null ? null : -lonE;
    const lonCarr = num(pick(r, 'carrington_longitude'));
    if (lat === null || (lon === null && lonCarr === null)) continue;
    const old = latest.get(numRaw);
    if (old && old.obs >= day + 24 * HOUR) continue;
    latest.set(numRaw, {
      num: numRaw, obs: day + 24 * HOUR, lat, lon, lonCarr: lonCarr === null ? null : ((lonCarr % 360) + 360) % 360,
      area: num(pick(r, 'area'), 0), spots: num(pick(r, 'number_spots'), 0), extent: num(pick(r, 'extent'), 0),
      spotClass: pick(r, 'spot_class'), magClass: pick(r, 'mag_class'),
      prob: { c: num(pick(r, 'c_flare_probability')), m: num(pick(r, 'm_flare_probability')), x: num(pick(r, 'x_flare_probability')), p: num(pick(r, 'proton_probability')) },
      events: { c: num(pick(r, 'c_xray_events'), 0), m: num(pick(r, 'm_xray_events'), 0), x: num(pick(r, 'x_xray_events'), 0) },
      first: parseUTC(pick(r, 'first_date')) || null,
    });
  }
  const list = [...latest.values()];
  // nur der jüngste Bericht zählt: ältere Regionen sind inzwischen über den Rand gedreht oder zerfallen
  const newest = Math.max(0, ...list.map((r) => r.obs));
  return list.filter((r) => newest - r.obs < 36 * HOUR).sort((a, b) => b.area - a.area);
}

// ─────────────────────────────────────────────────────── OVATION ──

export const GRID_W = 360, GRID_H = 181;

/**
 * OVATION-Polarlichtraster. → { obs, forecast, grid: Uint8Array(360·181), max }
 * grid[lon * 181 + (lat + 90)] = Wahrscheinlichkeit sichtbaren Polarlichts in Prozent (0…100), lon = 0…359 nach Osten.
 */
export function parseOvation(json) {
  if (!json || typeof json !== 'object') return null;
  const coords = pick(json, 'coordinates');
  if (!Array.isArray(coords) || coords.length < 1000) return null;
  const grid = new Uint8Array(GRID_W * GRID_H);
  let max = 0, n = 0;
  for (const c of coords) {
    if (!Array.isArray(c) || c.length < 3) continue;
    const lon = ((Math.round(+c[0]) % 360) + 360) % 360, lat = Math.round(+c[1]), v = +c[2];
    if (!(lat >= -90 && lat <= 90) || !(v >= 0)) continue;
    const q = v > 100 ? 100 : v;
    grid[lon * GRID_H + lat + 90] = q;
    if (q > max) max = q;
    n++;
  }
  if (n < 1000) return null;
  return { obs: parseUTC(pick(json, 'Observation Time')) || null, forecast: parseUTC(pick(json, 'Forecast Time')) || null, grid, max, model: 'OVATION' };
}

// ───────────────────────────────────────────── Warnungen, Skalen ──

/** Warnmeldungen. → [{ id, issued, code, serial, kind, headline, cancel }] neueste zuerst (höchstens 20). */
export function parseAlerts(json) {
  const out = [];
  for (const r of rows(json)) {
    const issued = parseUTC(pick(r, 'issue_datetime')), msg = String(pick(r, 'message') || '');
    if (!Number.isFinite(issued) || !msg) continue;
    const lines = msg.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const code = /Message Code:\s*(\S+)/.exec(msg)?.[1] || null, serial = /Serial Number:\s*(\d+)/.exec(msg)?.[1] || null;
    const head = lines.find((l) => /^(CANCEL |EXTENDED |CONTINUED )?(WARNING|ALERT|WATCH|SUMMARY)\b/i.test(l)) || lines.find((l) => !/^(Space Weather Message|Serial Number|Issue Time)/i.test(l)) || '';
    const kind = /\b(WARNING|ALERT|WATCH|SUMMARY)\b/i.exec(head)?.[1].toUpperCase() || null;
    out.push({ id: String(pick(r, 'product_id') || ''), issued, code, serial, kind, headline: head.replace(/^[A-Z ]+:\s*/, '').slice(0, 140), cancel: /^CANCEL/i.test(head) });
  }
  return out.sort((a, b) => b.issued - a.issued).slice(0, 20);
}

/** NOAA-Skalen R/S/G. → { t, r, s, g, max24: { r, s, g }, outlook: [{ day, g, rMinor, rMajor, s }] } */
export function parseScales(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const lvl = (o, k) => num(o?.[k]?.Scale);
  const now = json['0'];
  if (!now) return null;
  const outlook = [];
  for (const k of ['1', '2', '3']) { const d = json[k]; if (d) outlook.push({ day: parseUTC(`${d.DateStamp}T00:00:00Z`) || null, g: lvl(d, 'G'), rMinor: num(d.R?.MinorProb), rMajor: num(d.R?.MajorProb), s: num(d.S?.Prob) }); }
  return {
    t: parseUTC(`${now.DateStamp}T${now.TimeStamp || '00:00:00'}Z`) || null,
    r: lvl(now, 'R'), s: lvl(now, 'S'), g: lvl(now, 'G'),
    max24: json['-1'] ? { r: lvl(json['-1'], 'R'), s: lvl(json['-1'], 'S'), g: lvl(json['-1'], 'G') } : null,
    outlook,
  };
}

// ────────────────────────────────────────────────── Produktliste ──

/** Pfade und Takt. fresh = so lange kein neuer Abruf, stale = danach nicht mehr "live". */
export const SWPC_PRODUCTS = {
  kp: { path: 'products/noaa-planetary-k-index.json', parse: parseKp, fresh: 15 * MIN, stale: 4 * HOUR, persist: true },
  kp1m: { path: 'json/planetary_k_index_1m.json', parse: parseKp1m, fresh: 3 * MIN, stale: 25 * MIN },
  wind: { path: 'products/geospace/propagated-solar-wind-1-hour.json', parse: parseWind, fresh: 1 * MIN, stale: 25 * MIN },
  windWeek: { path: 'products/geospace/propagated-solar-wind.json', parse: parseWind, fresh: 60 * MIN, stale: 3 * HOUR, timeout: 30000 },
  windSpeed: { path: 'products/summary/solar-wind-speed.json', parse: parseWind, fresh: 1 * MIN, stale: 25 * MIN },
  windMag: { path: 'products/summary/solar-wind-mag-field.json', parse: parseWind, fresh: 1 * MIN, stale: 25 * MIN },
  rtswWind: { path: 'json/rtsw/rtsw_wind_1m.json', parse: parseWind, fresh: 10 * MIN, stale: 30 * MIN, timeout: 30000 },
  rtswMag: { path: 'json/rtsw/rtsw_mag_1m.json', parse: parseWind, fresh: 10 * MIN, stale: 30 * MIN, timeout: 30000 },
  xrayNow: { path: 'json/goes/primary/xray-flares-latest.json', parse: parseFlares, fresh: 2 * MIN, stale: 20 * MIN },
  xray: { path: 'json/goes/primary/xrays-6-hour.json', parse: parseXray, fresh: 10 * MIN, stale: 30 * MIN, timeout: 15000 },
  flares: { path: 'json/goes/primary/xray-flares-7-day.json', parse: parseFlares, fresh: 10 * MIN, stale: 2 * HOUR },
  regions: { path: 'json/solar_regions.json', parse: parseRegions, fresh: 3 * HOUR, stale: 36 * HOUR, persist: true, timeout: 15000 },
  ovation: { path: 'json/ovation_aurora_latest.json', parse: parseOvation, fresh: 5 * MIN, stale: 40 * MIN, timeout: 20000 },
  alerts: { path: 'products/alerts.json', parse: parseAlerts, fresh: 10 * MIN, stale: 2 * HOUR },
  scales: { path: 'products/noaa-scales.json', parse: parseScales, fresh: 10 * MIN, stale: 2 * HOUR },
};
