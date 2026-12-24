// NASA DONKI – "Space Weather Database Of Notifications, Knowledge, Information" des CCMC/M2M-Büros
// (NASA Goddard; gemeinfrei). Hier stehen die von Analysten vermessenen Sonnenausbrüche:
// Richtung, Öffnungswinkel und Tempo jedes koronalen Massenauswurfs (CME), dazu Flares mit Ort,
// Stoßfronten an der Erde und geomagnetische Stürme.
//
// Zugang (nachgeschlagen 22.12.2026):
//   https://api.nasa.gov/DONKI/<Dienst>?startDate=JJJJ-MM-TT&endDate=JJJJ-MM-TT&api_key=DEMO_KEY
//   DEMO_KEY: 30 Abrufe je Stunde und 50 je Tag pro Adresse; ein eigener, kostenloser Schlüssel von
//   api.nasa.gov erlaubt 1000 je Stunde (CONFIG.sources.live.donkiKey). api.nasa.gov läuft über
//   api.data.gov; ob der Browserzugriff (CORS) freigegeben ist, ist hier nicht belegt → docs/live.md.
//   Ohne Schlüssel: https://kauai.ccmc.gsfc.nasa.gov/DONKI/WS/get/<Dienst>?… (CORS unbekannt).
//
// Formate (an echten Antworten für Mai 2024 nachgesehen):
//   CMEAnalysis?mostAccurateOnly=true&speed=0&halfAngle=0&catalog=ALL
//     [{ time21_5:"2024-05-09T11:56Z", latitude:-6.0, longitude:19.0, halfAngle:45.0, speed:1330.0, type:"O",
//        isMostAccurate:true, associatedCMEID:"2024-05-09T09:24:00-CME-001", associatedCMEstartTime:"2024-05-09T09:24Z",
//        featureCode:"LE", dataLevel:"0", measurementTechnique:"SWPC_CAT", imageType, tilt, minorHalfWidth,
//        speedMeasuredAtHeight:21.2, note, catalog:"M2M_CATALOG", link, submissionTime, versionId }, …]
//     latitude/longitude: Richtung in HEEQ (Stonyhurst) – Länge 0 = zur Erde, positiv nach Westen; time21_5 = Durchgang bei 21,5 Sonnenradien;
//     featureCode LE = Vorderkante der Auswurfmasse, SH = Stoßfront. Je CME oft beide.
//   CME      [{ activityID, catalog, startTime, sourceLocation:"S20W25", activeRegionNum:13664, instruments:[{displayName}],
//               cmeAnalyses:[{ isMostAccurate, time21_5, latitude, longitude, halfAngle, speed, type, featureCode, levelOfData, …,
//                 enlilList:[{ modelCompletionTime, au, estimatedShockArrivalTime, estimatedDuration, rmin_re, kp_18, kp_90, kp_135, kp_180,
//                              isEarthGB, isEarthMinorImpact, impactList:[{location, arrivalTime, isGlancingBlow}], cmeIDs:[…] }] }],
//               linkedEvents:[{activityID}], note, link }, …]
//   FLR      [{ flrID, beginTime, peakTime, endTime, classType:"X5.8", sourceLocation:"S17W44", activeRegionNum, linkedEvents, … }]
//   GST      [{ gstID, startTime, allKpIndex:[{ observedTime, kpIndex, source:"NOAA" }], linkedEvents, link }]   (observedTime = Ende des 3-h-Intervalls)
//   IPS      [{ activityID, catalog, location:"Earth", eventTime, instruments:[{displayName}], linkedEvents, link }]

import { parseUTC, num } from './time.js';
import { parseLocation, classToFlux } from './swpc.js';

const list = (j) => (Array.isArray(j) ? j.filter((r) => r && typeof r === 'object') : []);

function analysis(a, id, start) {
  const t21 = parseUTC(a.time21_5), speed = num(a.speed), lat = num(a.latitude), lon = num(a.longitude);
  if (!Number.isFinite(t21) || !(speed > 0) || lat === null || lon === null) return null;
  return {
    id, start, t21, lat, lon, half: num(a.halfAngle, 30), speed, type: a.type || null, feature: a.featureCode || null,
    best: a.isMostAccurate !== false, level: num(a.dataLevel ?? a.levelOfData), height: num(a.speedMeasuredAtHeight), link: a.link || null,
  };
}

/** Beginn eines CME aus seiner Kennung "2024-05-09T09:24:00-CME-001". */
const startFromId = (id) => parseUTC(String(id || '').replace(/-CME-\d+$/, '').replace(/:00$/, ''));

/** WSA-ENLIL-Läufe eines CME: der jüngste Lauf mit Ankunft an der Erde. */
function bestEnlil(runs) {
  let best = null;
  for (const e of list(runs)) {
    const arrival = parseUTC(e.estimatedShockArrivalTime), done = parseUTC(e.modelCompletionTime);
    if (!Number.isFinite(arrival)) continue;
    if (!best || (Number.isFinite(done) && done > best.completed)) {
      best = { arrival, completed: Number.isFinite(done) ? done : 0, duration: num(e.estimatedDuration), rmin: num(e.rmin_re),
        kp: [num(e.kp_90), num(e.kp_135), num(e.kp_180)], glancing: !!e.isEarthGB, minor: !!e.isEarthMinorImpact, cmes: Array.isArray(e.cmeIDs) ? e.cmeIDs.length : 1 };
    }
  }
  return best;
}

/**
 * Antwort von CMEAnalysis oder CME → ein Eintrag je CME:
 * [{ id, start, region, source: {lat, lon} | null, front: Analyse, analyses: [...], enlil: {...} | null }]
 * "front" ist die Messung, mit der gezeichnet wird: die schnellste der als beste markierten (meist die Stoßfront).
 */
export function parseCmes(json) {
  const byId = new Map();
  const slot = (id, start) => { let c = byId.get(id); if (!c) byId.set(id, (c = { id, start, region: null, source: null, analyses: [], enlil: null, note: null })); return c; };
  for (const r of list(json)) {
    if (r.time21_5 !== undefined) { // CMEAnalysis
      const id = r.associatedCMEID || `cme-${r.time21_5}`;
      let start = parseUTC(r.associatedCMEstartTime); if (!Number.isFinite(start)) start = startFromId(id);
      const a = analysis(r, id, Number.isFinite(start) ? start : null);
      if (a) slot(id, a.start).analyses.push(a);
    } else if (r.activityID) { // CME
      let start = parseUTC(r.startTime); if (!Number.isFinite(start)) start = startFromId(r.activityID);
      const c = slot(r.activityID, Number.isFinite(start) ? start : null);
      c.region = num(r.activeRegionNum); c.source = parseLocation(r.sourceLocation);
      for (const raw of list(r.cmeAnalyses)) {
        const a = analysis(raw, r.activityID, c.start);
        if (a) c.analyses.push(a);
        const e = bestEnlil(raw.enlilList);
        if (e && (!c.enlil || e.completed > c.enlil.completed)) c.enlil = e;
      }
    }
  }
  const out = [];
  for (const c of byId.values()) {
    if (!c.analyses.length) continue;
    const pool = c.analyses.some((a) => a.best) ? c.analyses.filter((a) => a.best) : c.analyses;
    c.front = pool.reduce((m, a) => (a.speed > m.speed ? a : m));
    if (c.start === null) c.start = c.front.t21 - 4 * 3600000;
    out.push(c);
  }
  return out.sort((a, b) => a.front.t21 - b.front.t21);
}

/** Zwei CME-Listen (Analysen und Ereignisse mit ENLIL) zu einer verschmelzen. */
export function mergeCmes(a, b) {
  const map = new Map();
  for (const c of [...(a || []), ...(b || [])]) {
    const o = map.get(c.id);
    if (!o) { map.set(c.id, { ...c, analyses: [...c.analyses] }); continue; }
    o.region ??= c.region; o.source ??= c.source; o.enlil ??= c.enlil;
    for (const x of c.analyses) if (!o.analyses.some((y) => y.t21 === x.t21 && y.speed === x.speed)) o.analyses.push(x);
    if (c.front.speed > o.front.speed) o.front = c.front;
  }
  return [...map.values()].sort((x, y) => x.front.t21 - y.front.t21);
}

/** Flares mit Ort. → [{ id, begin, peak, end, cls, flux, lat, lon (West +), region, cmes: [...] }] */
export function parseFlr(json) {
  const out = [];
  for (const r of list(json)) {
    const peak = parseUTC(r.peakTime), cls = r.classType;
    if (!Number.isFinite(peak) || !cls) continue;
    const begin = parseUTC(r.beginTime), end = parseUTC(r.endTime), loc = parseLocation(r.sourceLocation);
    out.push({
      id: r.flrID || null, begin: Number.isFinite(begin) ? begin : peak - 600000, peak, end: Number.isFinite(end) ? end : null,
      cls: String(cls), flux: classToFlux(cls), lat: loc ? loc.lat : null, lon: loc ? loc.lon : null, region: num(r.activeRegionNum),
      cmes: list(r.linkedEvents).map((e) => e.activityID).filter((id) => /-CME-/.test(id || '')),
    });
  }
  return out.sort((a, b) => a.peak - b.peak);
}

/** Geomagnetische Stürme. → [{ id, start, kp: [{ t (Ende des Intervalls), kp, source }] }] */
export function parseGst(json) {
  return list(json).map((r) => ({
    id: r.gstID || null, start: parseUTC(r.startTime) || null,
    kp: list(r.allKpIndex).map((k) => ({ t: parseUTC(k.observedTime), kp: num(k.kpIndex), source: k.source || null })).filter((k) => Number.isFinite(k.t) && k.kp !== null),
  })).filter((g) => g.kp.length);
}

/** Stoßfronten im Sonnenwind. → [{ id, t, where }] */
export function parseIps(json) {
  return list(json).map((r) => ({ id: r.activityID || null, t: parseUTC(r.eventTime), where: r.location || null, by: list(r.instruments).map((i) => i.displayName) }))
    .filter((s) => Number.isFinite(s.t)).sort((a, b) => a.t - b.t);
}

/** Abrufadresse für einen DONKI-Dienst. Tage rückwärts ab jetzt. */
export function donkiUrl(base, service, { days = 7, now = Date.now(), key = '', extra = '' } = {}) {
  const d = (ms) => new Date(ms).toISOString().slice(0, 10);
  return `${base.replace(/\/$/, '')}/${service}?startDate=${d(now - days * 86400000)}&endDate=${d(now + 86400000)}${extra}${key ? `&api_key=${encodeURIComponent(key)}` : ''}`;
}
