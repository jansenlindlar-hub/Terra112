// LiveHub – der eine Ort, an dem TERRA weiß, was im Weltraum gerade los ist.
// Er holt die Daten der Dienste (swpc.js, donki.js, usgs.js, celestrak.js, jpl.js) im passenden Takt,
// hält daneben das Archiv-Ereignis bereit und beantwortet für die Ebenen und die Anzeige die Frage
// "wie war es zum Zeitpunkt t?" – für Live-Daten und Archiv in derselben Form.
//
// Zwei Bündel: hub.live und hub.archive. hub.active ist das gerade gezeigte. Jede Größe trägt ihre
// Herkunft { source, fetchedAt, live } und ihre Art: 'measured' (gemessen), 'model' (gerechnet),
// 'interpolated' (zwischen belegten Punkten ergänzt).
//
// Sparsamkeit: Geholt wird nur, was die aktuelle Ansicht braucht (setScope), nie im Hintergrund-Tab,
// nie in der eingebetteten Vorschau. Große Dateien (OVATION 0,9 MB, Wochenverlauf 1,4 MB) nur auf Anfrage.

import { Emitter } from '../core/events.js';
import { LiveNet } from './net.js';
import { parseUTC } from './time.js';
import { SWPC_PRODUCTS, parseLocation, classToFlux, fluxToClass, mergeWind, GRID_W, GRID_H } from './swpc.js';
import { parseCmes, parseFlr, donkiUrl } from './donki.js';
import { parseQuakes } from './usgs.js';
import { parseElements, pickStations } from './celestrak.js';
import { parseCad } from './jpl.js';
import {
  dynamicPressure, magnetopause, machNumber, bowShock, auroraGridFromKp, auroraAt, kpToG, cmeEarthImpact, dbm, dbmTravelTime,
  heeqToEcl, carringtonToEcl, stonyhurstToCarrington, R_21_5, R_SUN, DBM_GAMMA, DBM_WIND,
} from './models.js';
import { planetPosition } from '../cosmos/ephemeris.js';

const MIN = 60000, HOUR = 3600000, DAY = 86400000;

/** Wert einer Zeitreihe [{t, …}] zum Zeitpunkt t: linear zwischen den Nachbarn, höchstens `gap` ms von einem Messpunkt entfernt. */
export function sampleSeries(series, t, keys, gap, out = {}) {
  out.ok = false; out.t = null;
  const n = series ? series.length : 0;
  if (!n) return out;
  let lo = 0, hi = n - 1;
  if (t <= series[0].t) { hi = 0; } else if (t >= series[hi].t) { lo = hi; } else {
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (series[mid].t <= t) lo = mid; else hi = mid; }
  }
  const a = series[lo], b = series[hi];
  if (Math.min(Math.abs(t - a.t), Math.abs(t - b.t)) > gap) return out;
  const w = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
  for (const k of keys) {
    const x = a[k], y = b[k];
    out[k] = x === null || x === undefined ? (y ?? null) : y === null || y === undefined ? x : x + (y - x) * w;
  }
  out.ok = true; out.t = w < 0.5 ? a.t : b.t;
  return out;
}

/** Stufenweise Reihe (Kp): der Wert des Intervalls, in dem t liegt. */
function stepAt(series, t, step) {
  if (!series || !series.length) return null;
  let lo = 0, hi = series.length - 1;
  if (t < series[0].t || t >= series[hi].t + step) return null;
  while (hi - lo > 0) { const mid = (lo + hi + 1) >> 1; if (series[mid].t <= t) lo = mid; else hi = mid - 1; }
  return t < series[lo].t + step * 1.01 ? series[lo] : null;
}

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
/** Mittel von Winkeln in Grad. */
function meanAngle(a) { let x = 0, y = 0; for (const d of a) { x += Math.cos(d * Math.PI / 180); y += Math.sin(d * Math.PI / 180); } return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360; }

function emptyBundle(kind) {
  return { kind, id: kind, label: null, range: null, kp: null, kpNow: null, wind: null, xray: null, xrayNow: null, flares: null, regions: null, cmes: null,
    shocks: null, milestones: null, ovation: null, boundary: null, sightings: null, crossings: null, alerts: null, scales: null, quakes: null, sats: null, neos: null, chapters: null, doc: null };
}

export class LiveHub extends Emitter {
  /**
   * @param {object} o { config (CONFIG.sources.live), store, online, now }
   */
  constructor({ config = {}, store = null, online = true, now = () => Date.now(), fetchImpl = null } = {}) {
    super();
    this.config = config; this.now = now;
    this.online = online && config.enabled !== false;
    this.net = new LiveNet({ store, proxy: config.proxy, proxyFor: config.proxyFor, online: this.online, now, fetchImpl });
    this.live = emptyBundle('live');
    this.archive = null;
    this.mode = 'live';
    this.scope = { cosmos: false, ground: false, globe: false };
    this.needs = {};            // Name → Zeitpunkt der letzten Anfrage (große Dateien nur auf Wunsch)
    this.version = 0;           // zählt bei jeder Änderung der Daten hoch
    this._timer = null; this._busy = false;
    this._grid = { key: '', obj: null }; this._gridV = 0; this._gridBuf = null;
    this._w = {}; this._k = {};
    this._applied = new Set(); this._errors = {};
  }

  get active() { return this.mode === 'archive' && this.archive ? this.archive : this.live; }

  // ─────────────────────────────────────────────────────── Archiv ──

  /** Archiv-Ereignis laden (eine JSON-Datei, siehe tools/live/build-storm-archive.py). */
  async loadArchive(url) {
    if (this.archive) return this.archive;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      this.setArchive(await res.json());
    } catch (err) { console.info('[terra] Archiv-Ereignis nicht geladen:', err?.message || err); }
    return this.archive;
  }

  /** Archiv aus einem schon gelesenen Dokument übernehmen. */
  setArchive(doc) { this.archive = this._fromArchive(doc); this.version++; this.emit('data', 'archive'); return this.archive; }

  _fromArchive(doc) {
    const b = emptyBundle('archive');
    const src = (key) => doc.sources?.[key]?.name || key;
    const meta = (key, quality = 'measured') => ({ source: src(key), short: doc.sources?.[key]?.short || src(key), url: doc.sources?.[key]?.url || null, license: doc.sources?.[key]?.license || null, fetchedAt: parseUTC(`${doc.built}T00:00Z`) || 0, live: false, archive: true, quality });
    b.id = doc.id; b.label = doc.label; b.doc = doc;
    b.range = [parseUTC(doc.range[0]), parseUTC(doc.range[1])];
    b.start = parseUTC(doc.start) || b.range[0];
    b.chapters = (doc.chapters || []).map((c) => ({ ...c, t: parseUTC(c.t) }));
    if (doc.kp) { const t0 = parseUTC(doc.kp.start), step = doc.kp.step_h * HOUR; b.kp = { series: doc.kp.values.map((kp, i) => ({ t: t0 + i * step, kp })), step, meta: meta(doc.kp.source) }; }
    if (doc.wind) {
      const w = doc.wind, t0 = parseUTC(w.start), step = w.step_h * HOUR, series = [];
      // Stundenmittel: der Wert gilt für die Stunde ab dem Zeitpunkt – als Stützpunkt dient die Stundenmitte
      for (let i = 0; i < w.v_kms.length; i++) { if (w.v_kms[i] === null) continue; series.push({ t: t0 + (i + 0.5) * step, v: w.v_kms[i], n: w.n_cm3[i], bz: w.bz_gsm_nT[i], bt: w.bt_nT[i], p: w.p_nPa[i], temp: null }); }
      b.wind = { series, gap: 1.6 * step, cadence: step, meta: meta(w.source) };
    }
    if (doc.flares) {
      b.flares = { meta: meta(doc.flares.source), list: doc.flares.events.map((f) => {
        const peak = parseUTC(f.peak), begin = f.begin ? parseUTC(f.begin) : null, loc = parseLocation(f.loc);
        return this._flare({ begin, peak, end: null, cls: f.cls, flux: classToFlux(f.cls), lat: loc?.lat ?? null, lon: loc?.lon ?? null, region: f.region });
      }) };
    }
    if (doc.regions) {
      b.regions = { meta: meta(doc.regions[0]?.source || 'hayakawa'), list: doc.regions.map((r) => {
        const pts = r.positions.map((p) => ({ t: parseUTC(p.t), ...parseLocation(p.loc) }));
        return { num: r.num, lat: mean(pts.map((p) => p.lat)), lonCarr: meanAngle(pts.map((p) => stonyhurstToCarrington(p.lon, p.t))), area: r.area_max || 0, areaNote: r.area_max ? 'max' : null,
          spots: null, magClass: null, prob: null, derived: true };
      }) };
    }
    if (doc.cmes) {
      const cmes = parseCmes(doc.cmes.events.map((c) => ({ activityID: c.id, startTime: c.start, sourceLocation: c.loc, activeRegionNum: c.region,
        cmeAnalyses: c.analyses.map((a) => ({ isMostAccurate: true, time21_5: a.t21_5, latitude: a.lat, longitude: a.lon, halfAngle: a.half, speed: a.speed, type: a.type, featureCode: a.f })) })));
      for (const c of cmes) {
        const raw = doc.cmes.events.find((e) => e.id === c.id);
        if (raw?.enlil) c.enlil = { arrival: parseUTC(raw.enlil.arrival), completed: parseUTC(raw.enlil.completed), kp: raw.enlil.kp, rmin: raw.enlil.rmin_re, cmes: raw.enlil.cmes };
        c.measuredArrival = raw?.arrival_measured ? parseUTC(raw.arrival_measured) : null;
      }
      b.cmes = { list: cmes.map((c) => this._cme(c, null)), meta: meta(doc.cmes.source) };
    }
    if (doc.shocks) b.shocks = { list: doc.shocks.events.map((s) => ({ ...s, t: parseUTC(s.t) })), meta: meta(doc.shocks.source) };
    b.milestones = (doc.milestones || []).map((m) => ({ ...m, t: parseUTC(m.t) }));
    if (doc.magnetopause) b.crossings = { list: doc.magnetopause.crossings.map((c) => ({ ...c, t: parseUTC(c.t) })), meta: meta(doc.magnetopause.source) };
    if (doc.aurora) {
      const bd = doc.aurora.boundary;
      if (bd) b.boundary = { north: bd.north_deg, south: -Math.abs(bd.south_deg), rise: parseUTC(bd.timing.rise), peak: parseUTC(bd.timing.peak), end: parseUTC(bd.timing.end), meta: meta(doc.aurora.source), note: bd.note };
      b.sightings = { list: doc.aurora.sightings || [], meta: meta(doc.aurora.source) };
    }
    return b;
  }

  // ───────────────────────────────────────────────── Aufbereitung ──

  /** Flare mit Hüllkurve und festem Ort auf der Sonne (Carrington) versehen. */
  _flare(f) {
    const begin = f.begin ?? f.peak - 15 * MIN;
    // Abklingen: ist das Ende bekannt (GOES: Rückgang auf halbe Höhe), daraus; sonst so lang wie der Anstieg – eine Annahme für die Darstellung
    const decay = f.end ? Math.max(4 * MIN, (f.end - f.peak) / Math.LN2) : Math.max(8 * MIN, (f.peak - begin) * 1.2);
    return { ...f, begin, decay, lonCarr: f.lon !== null && f.lon !== undefined ? stonyhurstToCarrington(f.lon, f.peak) : null };
  }

  /** CME rechenfertig machen: Richtung im Raum, Bremsparameter, Ankunft an der Erde. */
  _cme(c, wind) {
    const a = c.front, w = wind || DBM_WIND;
    const dir = heeqToEcl(a.lat, a.lon, a.t21, [0, 0, 0]);
    const impact = cmeEarthImpact(a, w, DBM_GAMMA);
    const kin = { t21: a.t21, v0: a.speed, w, gamma: DBM_GAMMA, fit: 'model', start: c.start && c.start < a.t21 ? c.start : a.t21 - 3 * HOUR };
    let arrival = impact.arrival, arrivalKind = impact.hit ? 'model' : null, arrivalSpeed = impact.speed;
    if (c.measuredArrival && c.measuredArrival > a.t21) {
      // Archiv: die Ankunft ist gemessen. Den Bremsparameter so wählen, dass die Front genau dann an der Erde ist.
      // Geht das nicht auf (die Front müsste schneller gewesen sein als gemessen), bleibt es beim Modell –
      // dann war die Zuordnung dieser Stoßfront zu diesem CME wohl nicht die ganze Geschichte.
      // (dist: so weit muss die Frontmitte sein, damit die – an den Flanken zurückhängende – Front die Erde erreicht)
      const e = planetPosition('earth', c.measuredArrival, [0, 0, 0]), dist = Math.hypot(e[0], e[1], e[2]) * impact.reach, T = (c.measuredArrival - a.t21) / 1000;
      let lo = 1e-10, hi = 3e-6;
      if (dbm(R_21_5, a.speed, T, w, lo).r >= dist && dbm(R_21_5, a.speed, T, w, hi).r <= dist) {
        for (let i = 0; i < 50; i++) { const mid = Math.sqrt(lo * hi); if (dbm(R_21_5, a.speed, T, w, mid).r > dist) lo = mid; else hi = mid; }
        kin.gamma = Math.sqrt(lo * hi); kin.fit = 'measured';
        arrival = c.measuredArrival; arrivalKind = 'measured'; arrivalSpeed = dbm(R_21_5, a.speed, T, w, kin.gamma).v;
      }
    }
    const hit = arrivalKind === 'measured' ? 'direct' : impact.hit;
    return { ...c, dir, half: Math.min(a.half || 30, 80), kin, hit, angle: impact.angle, arrival: hit ? arrival : null, arrivalKind: hit ? arrivalKind : null, arrivalSpeed, modelArrival: impact.hit ? impact.arrival : null };
  }

  /** Abstand der CME-Front von der Sonnenmitte [m] zum Zeitpunkt t – null, bevor es ihn gibt. */
  cmeRadius(c, t) {
    const k = c.kin;
    if (t < k.start) return null;
    if (t < k.t21) return R_SUN * 1.5 + (R_21_5 - R_SUN * 1.5) * ((t - k.start) / (k.t21 - k.start)); // Koronografen-Bereich: gleichmäßig bis 21,5 Sonnenradien
    const s = (t - k.t21) / 1000;
    return dbm(R_21_5, k.v0, s, k.w, k.gamma).r;
  }
  cmeSpeed(c, t) { const k = c.kin; return t < k.t21 ? k.v0 : dbm(R_21_5, k.v0, (t - k.t21) / 1000, k.w, k.gamma).v; }

  // ─────────────────────────────────────────────────── Abfragen ──

  /** Zeitspanne, für die das aktive Bündel etwas weiß. */
  get range() {
    const b = this.active;
    if (b.kind === 'archive') return b.range;
    const now = this.now(), w = b.wind?.series, k = b.kp?.series;
    const t0 = Math.min(w?.length ? w[0].t : now, k?.length ? k[0].t : now, now - 6 * HOUR);
    return [t0, now];
  }

  /** Kp zum Zeitpunkt t. → { kp, g, t, source, live, quality } oder null */
  kpAt(t) {
    const b = this.active;
    if (b.kind === 'live' && b.kpNow?.series?.length) { // Minutenwerte für die letzten Stunden
      const s = b.kpNow.series, last = s[s.length - 1];
      if (t >= s[0].t && t <= last.t + 20 * MIN) { const r = sampleSeries(s, t, ['kp'], 20 * MIN, this._k); if (r.ok) return { kp: r.kp, g: kpToG(r.kp), t: r.t, source: b.kpNow.meta.source, short: b.kpNow.meta.short || b.kpNow.meta.source, live: b.kpNow.meta.live, quality: 'measured' }; }
    }
    if (!b.kp) return null;
    const e = stepAt(b.kp.series, t, b.kp.step);
    // das laufende 3-Stunden-Intervall hat noch keinen Wert: der letzte gilt noch bis zu 6 Stunden weiter
    const hold = !e && b.kind === 'live' && b.kp.series.length && t >= b.kp.series[b.kp.series.length - 1].t && t < b.kp.series[b.kp.series.length - 1].t + 6 * HOUR ? b.kp.series[b.kp.series.length - 1] : null;
    const x = e || hold;
    return x ? { kp: x.kp, g: kpToG(x.kp), t: x.t, source: b.kp.meta.source, short: b.kp.meta.short || b.kp.meta.source, live: !!b.kp.meta.live, quality: 'measured' } : null;
  }

  /**
   * Sonnenwind an der Erde zum Zeitpunkt t, mit allem, was daraus folgt.
   * → { v, n, bz, bt, temp, t, pdyn, r0, alpha, mach, rbs, source, live } oder null.
   * v…bt sind gemessen; pdyn, r0 (Magnetopause), rbs (Bugstoßwelle) sind daraus gerechnet (models.js).
   */
  windAt(t) {
    const b = this.active;
    if (!b.wind) return null;
    const r = sampleSeries(b.wind.series, t, ['v', 'n', 'bz', 'bt', 'temp', 'p'], b.wind.gap || 20 * MIN, this._w);
    if (!r.ok || r.v === null || r.v === undefined) return null;
    const out = { v: r.v, n: r.n ?? null, bz: r.bz ?? null, bt: r.bt ?? null, temp: r.temp ?? null, t: r.t, source: b.wind.meta.source, live: !!b.wind.meta.live };
    if (out.n !== null) {
      out.pdyn = r.p ?? dynamicPressure(out.n, out.v);   // das Archiv bringt den Staudruck samt Helium mit
      const mp = magnetopause(out.pdyn, out.bz ?? 0);
      out.r0 = mp.r0; out.alpha = mp.alpha;
      out.mach = machNumber(out.v, out.n, out.bt, out.temp);
      out.rbs = bowShock(mp.r0, out.mach).rbs;
    } else { out.pdyn = null; out.r0 = null; out.alpha = null; out.mach = null; out.rbs = null; }
    return out;
  }

  /** Röntgenklasse zum Zeitpunkt t. → { cls, flux, t, flare (laufender Flare oder null), source, live, quality } */
  xrayAt(t) {
    const b = this.active;
    let flux = null, when = null, quality = 'measured', source = null, live = false;
    if (b.xray?.series?.length) { const r = sampleSeries(b.xray.series, t, ['flux'], 10 * MIN, {}); if (r.ok) { flux = r.flux; when = r.t; source = b.xray.meta.source; live = !!b.xray.meta.live; } }
    if (flux === null && b.xrayNow && Math.abs(t - b.xrayNow.t) < 15 * MIN) { flux = b.xrayNow.flux; when = b.xrayNow.t; source = b.xrayNow.meta.source; live = !!b.xrayNow.meta.live; }
    const flare = this.flareAt(t);
    if (flux === null && flare) { flux = flare.flux * flare.level; when = flare.peak; quality = 'interpolated'; source = b.flares.meta.source; } // Archiv: nur die Maxima sind belegt
    if (flux === null) return null;
    return { cls: fluxToClass(flux), flux, t: when, flare, source, live, quality };
  }

  /** Der hellste gerade laufende Flare (mit level 0…1 nach seiner Hüllkurve) oder null. */
  flareAt(t) {
    const list = this.active.flares?.list;
    if (!list) return null;
    let best = null, score = 0;
    for (const f of list) {
      if (t < f.begin || t > f.peak + f.decay * 6) continue;
      const level = t <= f.peak ? ((t - f.begin) / Math.max(1, f.peak - f.begin)) ** 2 : Math.exp(-(t - f.peak) / f.decay);
      if ((f.flux || 1e-6) * level > score) { score = (f.flux || 1e-6) * level; best = { ...f, level }; }
    }
    return best;
  }

  /** Letzter Flare vor t (ab C-Klasse aufwärts bevorzugt der stärkste der letzten 24 h). */
  lastFlare(t) {
    const list = this.active.flares?.list;
    if (!list) return null;
    let last = null, strong = null;
    for (const f of list) { if (f.peak > t) break; last = f; if (t - f.peak < DAY && (!strong || (f.flux || 0) >= (strong.flux || 0))) strong = f; }
    return strong || last;
  }

  /** CMEs, deren Front zum Zeitpunkt t unterwegs ist (bis 2,5 AE). → [{ cme, r (m), v (km/s) }] */
  cmesAt(t, out = []) {
    out.length = 0;
    const list = this.active.cmes?.list;
    if (!list) return out;
    for (const c of list) { const r = this.cmeRadius(c, t); if (r !== null && r < 3.8e11) out.push({ cme: c, r, v: this.cmeSpeed(c, t) }); }
    return out;
  }

  /** Der nächste CME, der die Erde trifft (Ankunft nach t) – oder, falls keiner unterwegs ist, der zuletzt eingetroffene (bis 2 Tage zurück). */
  earthCme(t) {
    const list = this.active.cmes?.list;
    if (!list) return null;
    let next = null, last = null;
    for (const c of list) {
      if (!c.hit || !c.arrival || c.kin.start > t) continue;
      if (c.arrival >= t) { if (!next || c.arrival < next.arrival) next = c; }
      else if (t - c.arrival < 2 * DAY && (!last || c.arrival > last.arrival)) last = c;
    }
    return next || last;
  }

  /**
   * Polarlicht-Raster zum Zeitpunkt t: { grid, model, kp, obs, quality, source, version } oder null.
   * Live nahe "jetzt": das OVATION-Raster von NOAA (Modellrechnung aus gemessenem Sonnenwind).
   * Sonst: Kp-Modell nach Starkov; im Archiv zum Höhepunkt auf die belegte Ausdehnung erweitert.
   */
  auroraGrid(t) {
    const b = this.active;
    if (b.kind === 'live' && b.ovation && Math.abs(t - (b.ovation.forecast || b.ovation.obs || b.ovation.meta.fetchedAt)) < 50 * MIN) {
      if (this._grid.key !== 'ov' + b.ovation.meta.fetchedAt) this._grid = { key: 'ov' + b.ovation.meta.fetchedAt, obj: { grid: b.ovation.grid, model: 'OVATION', kp: null, obs: b.ovation.obs, forecast: b.ovation.forecast, quality: 'model', source: b.ovation.meta.source, live: b.ovation.meta.live, version: ++this._gridV } };
      return this._grid.obj;
    }
    const k = this.kpAt(t);
    if (!k) return null;
    let extend = null, w = 0;
    const bd = b.boundary;
    if (bd && t > bd.rise && t < bd.end) { w = t <= bd.peak ? (t - bd.rise) / (bd.peak - bd.rise) : 1 - (t - bd.peak) / (bd.end - bd.peak); extend = { north: bd.north, south: bd.south, w }; }
    const key = `${b.kind}|${Math.round(k.kp * 3)}|${Math.floor(t / (6 * MIN))}|${Math.round(w * 40)}`;
    if (this._grid.key !== key) {
      const g = auroraGridFromKp(k.kp, t, this._gridBuf || (this._gridBuf = new Uint8Array(GRID_W * GRID_H)), extend);
      this._grid = { key, obj: { grid: g.grid, model: g.model, kp: k.kp, obs: k.t, forecast: null, quality: extend ? 'interpolated' : 'model', source: k.source, live: k.live, extend: w, version: ++this._gridV } };
    }
    return this._grid.obj;
  }

  /** Polarlicht an einem Ort zum Zeitpunkt t. → Ergebnis von auroraAt() plus Herkunft – oder null ohne Daten. */
  auroraAtPlace(t, lat, lon) {
    const g = this.auroraGrid(t);
    if (!g) return null;
    return { ...auroraAt(g.grid, lat, lon), model: g.model, kp: g.kp, quality: g.quality, source: g.source, live: g.live, obs: g.obs };
  }

  /** Kurzlage für Anzeige und Statuszeile. */
  status(t) {
    const b = this.active, live = b.kind === 'live';
    const metas = ['kp', 'kpNow', 'wind', 'xrayNow', 'flares', 'cmes', 'ovation'].map((k) => b[k]?.meta).filter(Boolean);
    const anyLive = live && metas.some((m) => m.live);
    const newest = metas.reduce((m, x) => Math.max(m, x.fetchedAt || 0), 0);
    return { mode: this.mode, kind: b.kind, label: b.label, live: anyLive, hasData: metas.length > 0, fetchedAt: live ? newest : null, online: this.online, range: this.range, t };
  }

  /** Herkunft aller geladenen Datensätze – für die Quellenliste. */
  provenance() {
    const b = this.active, out = [];
    for (const k of ['kp', 'kpNow', 'wind', 'xray', 'xrayNow', 'flares', 'regions', 'cmes', 'ovation', 'alerts', 'scales', 'quakes', 'sats', 'neos', 'shocks', 'crossings', 'sightings']) {
      const m = b[k]?.meta; if (m) out.push({ key: k, source: m.source, short: m.short || m.source, url: m.url, license: m.license || null, fetchedAt: m.fetchedAt, live: !!m.live, error: m.error || null });
    }
    return out;
  }

  // ──────────────────────────────────────────────────── Betrieb ──

  setMode(mode) {
    if (mode === 'archive' && !this.archive) return false;
    if (mode === this.mode) return true;
    this.mode = mode; this._grid = { key: '', obj: null }; this.version++;
    this.emit('mode', mode); this.emit('data', 'mode');
    return true;
  }

  /** Was wird gerade gebraucht? { cosmos, ground, globe } – steuert, was geholt wird. */
  setScope(scope) {
    const before = JSON.stringify(this.scope);
    Object.assign(this.scope, scope);
    if (JSON.stringify(this.scope) !== before) this.refresh();
  }

  /** Große Datei anfordern ('ovation', 'xray', 'windWeek'); wird geholt, solange sie in den letzten 3 Minuten gebraucht wurde. */
  need(name) { const first = !this.needs[name] || this.now() - this.needs[name] > 3 * MIN; this.needs[name] = this.now(); if (first) this.refresh(); }
  _needed(name) { return this.needs[name] && this.now() - this.needs[name] < 3 * MIN; }

  start() {
    if (this._timer || !this.online) return;
    this._timer = setInterval(() => this.refresh(), 20000);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) this.refresh(); });
  }
  stop() { clearInterval(this._timer); this._timer = null; }

  _spec(name) {
    const p = SWPC_PRODUCTS[name];
    return { ...p, service: 'swpc', source: 'NOAA SWPC', url: `${String(this.config.swpc || '').replace(/\/$/, '')}/${p.path}` };
  }

  async _take(name, spec, apply) {
    const before = this.net.peek(name).meta?.fetchedAt || 0;
    const r = await this.net.get(name, spec);
    if (r.data !== null && r.meta && (r.meta.fetchedAt !== before || !this._applied.has(name))) {
      this._applied.add(name);
      try { apply(r.data, r.meta); this.version++; this.emit('data', name); } catch (err) { console.info('[terra] Live-Daten nicht übernommen:', name, err?.message || err); }
    }
    if (r.meta?.error) this._errors[name] = r.meta.error; else delete this._errors[name];
    return r;
  }

  /** Alles holen, was fällig ist. Mehrfach aufrufbar; läuft nie doppelt. */
  async refresh() {
    if (!this.online || (typeof document !== 'undefined' && document.hidden)) return;
    if (this._busy) { this._again = true; return; }             // läuft schon: danach noch einmal (z. B. neuer Bedarf)
    const s = this.scope;
    if (!s.cosmos && !s.ground && !s.globe) return;
    this._busy = true;
    const L = this.live, c = this.config, jobs = [];
    const swpc = (name, apply) => jobs.push(this._take(name, this._spec(name), apply));
    try {
      if (c.swpc && (s.cosmos || s.ground)) {
        swpc('kp1m', (d, meta) => { L.kpNow = { series: d, meta }; });
        swpc('kp', (d, meta) => { L.kp = { series: d, step: 3 * HOUR, meta }; });
        if (this._needed('ovation')) swpc('ovation', (d, meta) => { L.ovation = { ...d, meta }; });
      }
      if (c.swpc && s.cosmos) {
        jobs.push(this._wind());
        swpc('xrayNow', (d, meta) => { if (d.now) L.xrayNow = { ...d.now, meta }; });
        swpc('flares', (d, meta) => { L.goesFlares = { list: d.flares, meta }; this._mergeFlares(); });
        swpc('regions', (d, meta) => { L.regions = { list: d, meta }; this._mergeFlares(); });
        swpc('alerts', (d, meta) => { L.alerts = { list: d, meta }; });
        swpc('scales', (d, meta) => { L.scales = { ...d, meta }; });
        if (this._needed('xray')) swpc('xray', (d, meta) => { L.xray = { series: d, meta }; });
        if (this._needed('windWeek')) swpc('windWeek', (d, meta) => { L.windWeek = { series: d, meta }; this._mergeWind(); });
      }
      if (c.donki && s.cosmos) {
        const key = c.donkiKey || '', spec = (service, parse, extra = '') => ({ service: 'donki', source: 'NASA DONKI', url: donkiUrl(c.donki, service, { days: 8, now: this.now(), key, extra }), parse, fresh: 90 * MIN, stale: 6 * HOUR, retry: 30 * MIN, persist: true, timeout: 20000 });
        jobs.push(this._take('donkiCme', spec('CME', parseCmes), (d, meta) => { L.rawCmes = { list: d, meta }; this._buildCmes(); }));
        jobs.push(this._take('donkiFlr', spec('FLR', parseFlr), (d, meta) => { L.donkiFlares = { list: d, meta }; this._mergeFlares(); }));
      }
      if (c.usgs && (s.cosmos || s.globe)) jobs.push(this._take('usgs', { service: 'usgs', source: 'USGS', url: c.usgs, parse: parseQuakes, fresh: 5 * MIN, stale: 40 * MIN, retry: 5 * MIN, timeout: 15000 }, (d, meta) => { L.quakes = { list: d.quakes, generated: d.generated, title: d.title, meta }; }));
      // CelesTrak: höchstens alle 2 Stunden, nach Fehlern 2 Stunden Pause – auch über ein Neuladen hinweg (siehe celestrak.js)
      if (c.celestrak && s.cosmos) jobs.push(this._take('celestrak', { service: 'celestrak', source: 'CelesTrak', url: c.celestrak, as: 'text', parse: (text) => { const l = parseElements(text); return l.length ? l : null; },
        fresh: 125 * MIN, stale: 3 * DAY, retry: 2 * HOUR, persist: true, timeout: 15000 }, (d, meta) => { L.sats = { list: pickStations(d), all: d, meta }; }));
      if (c.jpl && s.cosmos && this._needed('neos')) jobs.push(this._take('jpl', { service: 'jpl', source: 'NASA/JPL SBDB', url: `${c.jpl}?dist-max=10LD&date-min=now&date-max=%2B30&sort=date&fullname=true&diameter=true`, parse: parseCad,
        fresh: 12 * HOUR, stale: 2 * DAY, retry: 30 * MIN, persist: true, timeout: 15000 }, (d, meta) => { L.neos = { list: d, meta }; }));
      await Promise.all(jobs);
    } finally { this._busy = false; }
    if (this._again) { this._again = false; return this.refresh(); }
  }

  /** Sonnenwind: zuerst die kleine Datei mit allem (Tempo, Dichte, Feld); fehlt sie, die Kurzmeldungen und – für die Dichte – die große Minutenreihe. */
  async _wind() {
    const L = this.live;
    const r = await this._take('wind', this._spec('wind'), (d, meta) => { L.windHour = { series: d, meta }; this._mergeWind(); });
    if (r.data && r.data.length && r.meta.live) return;
    const [a, b] = await Promise.all([this.net.get('windSpeed', this._spec('windSpeed')), this.net.get('windMag', this._spec('windMag'))]);
    const [p, m] = await Promise.all([this.net.get('rtswWind', this._spec('rtswWind')), this.net.get('rtswMag', this._spec('rtswMag'))]);
    const series = mergeWind([...(p.data || []), ...(a.data || [])], [...(m.data || []), ...(b.data || [])]);
    const meta = p.meta?.fetchedAt ? p.meta : a.meta;
    if (series.length && meta?.fetchedAt) { L.windHour = { series, meta }; this._mergeWind(); this.version++; this.emit('data', 'wind'); }
  }

  _mergeWind() {
    const L = this.live, week = L.windWeek?.series || [], hour = L.windHour?.series || [];
    const lastWeek = week.length ? week[week.length - 1].t : -Infinity;
    const series = week.length ? [...week, ...hour.filter((r) => r.t > lastWeek)] : hour;
    const meta = L.windHour?.meta || L.windWeek?.meta;
    if (series.length && meta) L.wind = { series, gap: 20 * MIN, cadence: MIN, meta };
    if (L.rawCmes && this._ambientWind() !== this._cmeWind) this._buildCmes();
  }

  /**
   * Umgebungswind fürs Bremsmodell der CMEs: der an der Erde gemessene Wind (Median der letzten Stunde), auf 25 km/s
   * gerundet und auf 300…600 km/s begrenzt – während eines Sturms misst die Sonde nicht den ungestörten Wind, und die
   * Schätzung soll nicht mit jedem Messwert springen. Ohne Messung: null (dann gilt der übliche Wert, DBM_WIND).
   */
  _ambientWind() {
    const s = this.live.wind?.series;
    if (!s || !s.length) return null;
    const t1 = s[s.length - 1].t, vals = [];
    for (let i = s.length - 1; i >= 0 && s[i].t > t1 - HOUR; i--) if (s[i].v > 0) vals.push(s[i].v);
    if (!vals.length) return null;
    vals.sort((a, b) => a - b);
    return Math.max(300, Math.min(600, Math.round(vals[vals.length >> 1] / 25) * 25));
  }

  /** GOES-Liste (Zeiten, Klassen) mit DONKI (Ort, Region) und der Regionsliste zu einer Flare-Liste mit Ort verbinden. */
  _mergeFlares() {
    const L = this.live, goes = L.goesFlares?.list || [], donki = L.donkiFlares?.list || [], regions = L.regions?.list || [];
    const out = [], used = new Set();
    for (const g of goes) {
      const d = donki.find((x) => Math.abs(x.peak - g.peak) < 12 * MIN);
      if (d) used.add(d);
      const f = { ...g, lat: d?.lat ?? null, lon: d?.lon ?? null, region: d?.region ?? null };
      out.push(this._flare(f));
    }
    for (const d of donki) if (!used.has(d)) out.push(this._flare(d));
    for (const f of out) { // ohne eigenen Ort: der Ort der Region
      if (f.lonCarr === null && f.region) { const r = regions.find((x) => x.num % 10000 === f.region % 10000); if (r && r.lonCarr !== null) { f.lat = r.lat; f.lonCarr = r.lonCarr; f.fromRegion = true; } }
    }
    out.sort((a, b) => a.peak - b.peak);
    const meta = L.goesFlares?.meta || L.donkiFlares?.meta;
    if (meta) L.flares = { list: out, meta };
  }

  _buildCmes() {
    const L = this.live;
    if (!L.rawCmes) return;
    const w = this._cmeWind = this._ambientWind();
    L.cmes = { list: L.rawCmes.list.map((c) => this._cme(c, w)), meta: L.rawCmes.meta, wind: w };
  }
}
