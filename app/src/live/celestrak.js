// CelesTrak – Bahnelemente künstlicher Satelliten (Dr. T. S. Kelso; die Daten stammen von der
// US Space Force, 18th Space Defense Squadron, und sind frei verfügbar).
//   https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=csv
//   Doku: https://celestrak.org/NORAD/documentation/gp-data-formats.php, Regeln: https://celestrak.org/usage-policy.php
//
// Wichtig (Stand 22.12.2026, aus den Regeln):
//   • Jeden Datensatz höchstens einmal je Aktualisierung holen – GP-Daten ändern sich alle 2 Stunden.
//     Wiederholte Abrufe werden mit HTTP 403 beantwortet; nach 301/403/404 nicht erneut fragen
//     (50 solche Fehler in 2 Stunden → Sperre der Adresse), nach 500/503 mindestens 15 Minuten warten.
//     Darum: dauerhafter Zwischenspeicher, Mindestabstand 2 h, nach jedem Fehler 2 h Pause (siehe hub.js).
//   • Seit dem 11.07.2026 sind die fünfstelligen Katalognummern aufgebraucht; neue Objekte gibt es nicht mehr
//     im TLE-Format, FORMAT=tle kann 404 liefern. Empfohlen ist CSV (JSON ist dreimal so groß).
//   • Browserzugriff (CORS): in Doku und Regeln nicht erwähnt → unbekannt. Für gehostete Fassungen
//     notfalls CONFIG.sources.live.proxy setzen.
//
// Formate – alle drei werden gelesen:
//   CSV   Kopfzeile OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,
//         MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
//   JSON  [{ OBJECT_NAME:"ISS (ZARYA)", OBJECT_ID:"1998-067A", EPOCH:"2026-12-21T12:25:44.123456", MEAN_MOTION:15.49, … }]
//         (OMM-Schlüssel nach CCSDS 502.0-B; EPOCH in UTC ohne "Z", Winkel in Grad, MEAN_MOTION in Umläufen je Tag)
//   TLE   klassische zwei Zeilen (mit oder ohne Namenszeile) – nur noch für ältere Objekte

import { parseUTC, num } from './time.js';

const OMM_KEYS = ['MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT'];

function fromOmm(o) {
  const epoch = parseUTC(String(o.EPOCH || '').replace(/(\.\d{3})\d+/, '$1'));
  const id = num(o.NORAD_CAT_ID);
  if (!Number.isFinite(epoch) || id === null) return null;
  const omm = { OBJECT_NAME: String(o.OBJECT_NAME || '').trim(), OBJECT_ID: String(o.OBJECT_ID || '').trim(), EPOCH: String(o.EPOCH), NORAD_CAT_ID: id,
    EPHEMERIS_TYPE: num(o.EPHEMERIS_TYPE, 0), CLASSIFICATION_TYPE: o.CLASSIFICATION_TYPE || 'U', ELEMENT_SET_NO: num(o.ELEMENT_SET_NO, 999), REV_AT_EPOCH: num(o.REV_AT_EPOCH, 0) };
  for (const k of OMM_KEYS) { const v = num(o[k]); if (v === null && k !== 'MEAN_MOTION_DDOT' && k !== 'MEAN_MOTION_DOT' && k !== 'BSTAR') return null; omm[k] = v ?? 0; }
  if (!(omm.MEAN_MOTION > 0) || !(omm.ECCENTRICITY >= 0 && omm.ECCENTRICITY < 1)) return null;
  return { name: omm.OBJECT_NAME, id, intl: omm.OBJECT_ID, epoch, omm, tle: null };
}

/** Eine CSV-Zeile zerlegen (Anführungszeichen erlaubt – Satellitennamen dürfen Kommas enthalten). */
function csvLine(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out;
}

function tleEpoch(l1) {
  const yy = +l1.slice(18, 20), day = +l1.slice(20, 32);
  if (!Number.isFinite(yy) || !Number.isFinite(day)) return NaN;
  return Date.UTC(yy < 57 ? 2000 + yy : 1900 + yy, 0, 1) + (day - 1) * 86400000;
}

/**
 * Antwort von CelesTrak (Text oder schon gelesenes JSON) → [{ name, id, intl, epoch (ms), omm | null, tle: [z1, z2] | null }]
 */
export function parseElements(input) {
  const out = [];
  if (Array.isArray(input)) { for (const o of input) { const s = o && fromOmm(o); if (s) out.push(s); } return out; }
  const text = String(input || '').trim();
  if (!text) return out;
  if (text[0] === '[' || text[0] === '{') { try { const j = JSON.parse(text); return parseElements(Array.isArray(j) ? j : [j]); } catch { return out; } }
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+$/, '')).filter(Boolean);
  if (/OBJECT_NAME/.test(lines[0]) && lines[0].includes(',')) {
    const head = csvLine(lines[0]).map((h) => h.trim());
    for (const line of lines.slice(1)) { const cells = csvLine(line), o = {}; head.forEach((h, i) => { o[h] = cells[i]; }); const s = fromOmm(o); if (s) out.push(s); }
    return out;
  }
  for (let i = 0; i < lines.length - 1; i++) {
    if (!/^1 /.test(lines[i]) || !/^2 /.test(lines[i + 1])) continue;
    const l1 = lines[i], l2 = lines[i + 1], epoch = tleEpoch(l1), id = parseInt(l1.slice(2, 7), 10);
    if (!Number.isFinite(epoch) || !Number.isFinite(id)) continue;
    const name = i > 0 && !/^[12] /.test(lines[i - 1]) ? lines[i - 1].replace(/^0 /, '').trim() : `NORAD ${id}`;
    out.push({ name, id, intl: l1.slice(9, 17).trim(), epoch, omm: null, tle: [l1, l2] });
    i++;
  }
  return out;
}

/** Bemannte Stationen aus der Gruppe "stations": ISS und Tiangong – angedockte Schiffe und Module fliegen am selben Ort mit. */
export const STATIONS = { 25544: { de: 'ISS', en: 'ISS' }, 48274: { de: 'Tiangong', en: 'Tiangong' } };

export function pickStations(list) {
  const out = [];
  for (const s of list) if (STATIONS[s.id]) out.push({ ...s, label: STATIONS[s.id] });
  if (out.length) return out;
  // Rückfall, falls sich Nummern ändern: je Bahn (Neigung, Umlaufzahl, Knoten) das erste Objekt
  for (const s of list) {
    const o = s.omm; if (!o) continue;
    if (!out.some((x) => Math.abs(x.omm.INCLINATION - o.INCLINATION) < 0.05 && Math.abs(x.omm.MEAN_MOTION - o.MEAN_MOTION) < 0.01 && Math.abs(x.omm.RA_OF_ASC_NODE - o.RA_OF_ASC_NODE) < 0.5)) out.push({ ...s, label: { de: s.name, en: s.name } });
    if (out.length >= 3) break;
  }
  return out;
}
