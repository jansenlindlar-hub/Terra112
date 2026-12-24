// Anzeige "Weltraumwetter" im Kosmos.
//   • ein kleines Kennzeichen unter der Ortsangabe: Live oder Archiv, Kp – immer zu sehen, ein Tipp öffnet die Karte
//   • die Karte: Kp, Sonnenwind, Magnetopause, Röntgen/Flare, CME mit Ankunft, Polarlicht am zuletzt besuchten Ort,
//     ISS, Erdbeben. Jede Zeile nennt, ob ihr Wert gemessen oder gerechnet ist; ein Tipp fliegt hin.
//   • die Zeitleiste (Archiv, oder die letzten Tage der Live-Daten): Kp als Balken, Windtempo als Linie, Flares und
//     Stoßfronten als Marken; ziehen oder abspielen – sie stellt die Uhr des Kosmos (cosmos.time, cosmos.timeScale).
// Die Anzeige liest nur: alle Zahlen kommen aus live/hub.js. Sie baut ihr Markup selbst und hängt sich in #cosmos ein.

import { t, getLanguage } from './i18n.js';
import { kpLabel, kpToG } from '../live/models.js';
import { MAX_AGE } from '../live/orbit.js';
import { sunAltitudeDeg } from '../geo/astro.js';

const MIN = 60000, HOUR = 3600000, DAY = 86400000;

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children) if (c) el.append(c);
  return el;
}
const num = (v, digits = 0) => v.toLocaleString(getLanguage(), { maximumFractionDigits: digits, minimumFractionDigits: digits });
const signed = (v, digits = 0) => (v < 0 ? '−' : v > 0 ? '+' : '') + num(Math.abs(v), digits);

/** "10. Mai, 16:36 UT" */
export function utc(ms, withDate = true) {
  const d = new Date(ms), hm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UT`;
  return withDate ? `${d.toLocaleDateString(getLanguage(), { day: 'numeric', month: 'short', timeZone: 'UTC' })}, ${hm}` : hm;
}
function ago(ms) {
  const m = Math.max(0, ms) / MIN;
  return m < 90 ? t('liveAgoMin', { n: Math.max(1, Math.round(m)) }) : m < 48 * 60 ? t('liveAgoHours', { n: Math.round(m / 60) }) : t('liveAgoDays', { n: Math.round(m / 1440) });
}
function latLon(lat, lon) {
  const de = getLanguage() === 'de';
  return `${num(Math.abs(lat))}° ${lat >= 0 ? 'N' : 'S'}, ${num(Math.abs(lon))}° ${lon >= 0 ? (de ? 'O' : 'E') : 'W'}`;
}

const ROWS = ['kp', 'wind', 'mp', 'xray', 'cme', 'aurora', 'iss', 'quake', 'neo'];
const LAYER_KEYS = ['sun', 'cme', 'wind', 'magnetosphere', 'aurora', 'satellites', 'quakes'];
const RATES = [[600, 'liveRate10m'], [1800, 'liveRate30m'], [7200, 'liveRate2h']];

export class LivePanel {
  constructor(app, live) {
    this.app = app; this.live = live; this.hub = live.hub;
    this.open = false; this.timeline = false; this.rate = 1800; this.dragging = false;
    this._clock = 9; this._chartKey = ''; this._lastTime = 0; this._sources = false;
    this._build();
    this.hub.on('mode', () => { this._chartKey = ''; this._sync(); });
    this.hub.on('data', () => { this._chartKey = ''; this._clock = 9; });
  }

  // ───────────────────────────────────────────────────── Aufbau ──

  _build() {
    const cosmos = document.getElementById('cosmos');
    // Kennzeichen: unter die Ortsangabe des Kosmos, damit es mit ihr umbricht
    this.chip = h('button', { class: 'live-chip', type: 'button', 'aria-expanded': 'false', onclick: () => this.toggle() },
      h('i', { class: 'live-dot' }), this.chipText = h('span', { class: 'live-chip-text' }), this.chipKp = h('b', { class: 'live-chip-kp' }));
    (cosmos.querySelector('.place') || cosmos).append(this.chip);

    this.card = h('section', { class: 'live-card', hidden: true, role: 'dialog', 'aria-label': t('liveTitle') });
    this.head = h('header', { class: 'live-head' },
      h('div', {}, this.titleEl = h('h2', { class: 'live-title' }), this.stampEl = h('p', { class: 'live-stamp' })),
      h('button', { class: 'round small', type: 'button', 'aria-label': t('close'), onclick: () => this.toggle(false) }, this._icon('M6 6l12 12M18 6L6 18')));
    this.rows = {};
    const list = h('div', { class: 'live-rows' });
    for (const key of ROWS) {
      const row = h('button', { class: 'live-row', type: 'button', 'data-row': key, onclick: () => this._go(key) },
        h('span', { class: 'live-k' }), h('span', { class: 'live-v' }), h('span', { class: 'live-n' }));
      this.rows[key] = { el: row, k: row.children[0], v: row.children[1], n: row.children[2] };
      list.append(row);
    }
    this.layerBar = h('div', { class: 'live-layers', role: 'group' });
    for (const key of LAYER_KEYS) this.layerBar.append(h('button', { class: 'live-layer', type: 'button', 'data-layer': key, 'aria-pressed': 'true', onclick: (e) => this._toggleLayer(key, e.currentTarget) }));
    this.archiveBtn = h('button', { class: 'live-action', type: 'button', onclick: () => this._archive() });
    this.historyBtn = h('button', { class: 'live-action ghostly', type: 'button', onclick: () => this._history() });
    this.nightBtn = h('button', { class: 'live-action ghostly', type: 'button', onclick: () => { const p = this._place(); if (p) { this.toggle(false); this.live.ground?.setNight(true, p); } } });
    this.sourcesBtn = h('button', { class: 'live-sources-toggle', type: 'button', 'aria-expanded': 'false', onclick: () => { this._sources = !this._sources; this._clock = 9; } });
    this.sourcesEl = h('div', { class: 'live-sources', hidden: true });
    this.noteEl = h('p', { class: 'live-note' });
    this.card.append(this.head, this.noteEl, list, this.layerBar, h('div', { class: 'live-actions' }, this.archiveBtn, this.historyBtn, this.nightBtn), this.sourcesBtn, this.sourcesEl);

    // Zeitleiste
    this.bar = h('section', { class: 'live-timeline', hidden: true });
    this.chapters = h('div', { class: 'live-chapters' });
    this.playBtn = h('button', { class: 'live-play', type: 'button', onclick: () => this._play() });
    this.track = h('div', { class: 'live-track', role: 'slider', tabindex: '0', 'aria-label': t('liveTimeline') });
    this.canvas = h('canvas', { class: 'live-chart', 'aria-hidden': 'true' });
    this.knob = h('i', { class: 'live-knob' });
    this.track.append(this.canvas, this.knob);
    this.timeEl = h('div', { class: 'live-time' });
    this.rateBar = h('div', { class: 'live-rates', role: 'group' });
    for (const [value, key] of RATES) this.rateBar.append(h('button', { class: 'live-rate', type: 'button', 'data-rate': String(value), onclick: () => this._setRate(value) }));
    this.bar.append(this.chapters, h('div', { class: 'live-timeline-main' }, this.playBtn, h('div', { class: 'live-track-wrap' }, this.timeEl, this.track)), this.rateBar);
    cosmos.append(this.card, this.bar);

    const move = (e) => { if (!this.dragging) return; e.preventDefault(); this._scrub(e.clientX); };
    this.track.addEventListener('pointerdown', (e) => { this.dragging = true; this.track.setPointerCapture?.(e.pointerId); this._wasPlaying = this.app.cosmos.timeScale > 1; this.app.cosmos.timeScale = 0; this._scrub(e.clientX); });
    this.track.addEventListener('pointermove', move);
    const end = () => { if (!this.dragging) return; this.dragging = false; if (this._wasPlaying) this.app.cosmos.timeScale = this.rate; this._clock = 9; };
    this.track.addEventListener('pointerup', end); this.track.addEventListener('pointercancel', end);
    this.track.addEventListener('keydown', (e) => { const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (step) { e.preventDefault(); this._setTime(this.app.cosmos.time + step * HOUR); } });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.open) this.toggle(false); });
    this._sync();
  }

  _icon(path) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', path); s.append(p); return s; }

  // ─────────────────────────────────────────────────── Bedienung ──

  toggle(on = !this.open) {
    this.open = on; this.card.hidden = !on; this.chip.setAttribute('aria-expanded', String(on));
    document.body.classList.toggle('live-open', on);
    if (on) { this.hub.need('xray'); this.hub.need('neos'); this._clock = 9; }
  }

  async _archive() {
    const on = this.hub.mode !== 'archive';
    if (on) {
      if (!(await this.live.setArchive(true))) return;
      this.timeline = true; this.rate = 1800;
      const first = this.hub.archive.chapters?.find((c) => c.t >= this.hub.archive.start - HOUR) || this.hub.archive.chapters?.[0];
      if (first) this._chapter(first); else this.app.cosmos.timeScale = this.rate;
      if (innerWidth < 760) this.toggle(false);
    } else { await this.live.setArchive(false); this.timeline = false; }
    this._sync();
  }

  /** Verlauf der letzten Tage (Live): große Datei, darum erst auf Wunsch. */
  _history() {
    this.timeline = !this.timeline;
    if (this.timeline) { this.hub.need('windWeek'); this.rate = 7200; this.app.cosmos.timeScale = 0; this._setTime(this.hub.now() - 6 * HOUR); }
    else { this.app.cosmos.time = this.app.world.env.now(); this.app.cosmos.timeScale = 1; }
    this._sync();
  }

  _chapter(c) {
    const cosmos = this.app.cosmos;
    cosmos.time = c.t; this.rate = c.rate || this.rate; cosmos.timeScale = this.rate;
    this.live.view(c.view);
    this._sync();
  }

  _play() { const c = this.app.cosmos; const playing = c.timeScale > 1; if (!playing && this.hub.range && c.time >= this.hub.range[1] - MIN) c.time = this.hub.range[0]; c.timeScale = playing ? 0 : this.rate; this._sync(); }
  _setRate(v) { this.rate = v; if (this.app.cosmos.timeScale > 1) this.app.cosmos.timeScale = v; this._sync(); }
  _setTime(ms) { const r = this.hub.range; this.app.cosmos.time = r ? Math.max(r[0], Math.min(r[1], ms)) : ms; this._clock = 9; }
  _scrub(clientX) { const b = this.track.getBoundingClientRect(), r = this.hub.range; if (!r || b.width < 10) return; this._setTime(r[0] + ((clientX - b.left) / b.width) * (r[1] - r[0])); }

  _toggleLayer(key, el) {
    const layer = this.live.layers[key]; if (!layer) return;
    layer.enabled = !layer.enabled; el.setAttribute('aria-pressed', String(layer.enabled));
    const s = this.app.settings; s.live = { ...(s.live || {}), layers: { ...(s.live?.layers || {}), [key]: layer.enabled } }; this.app.saveSettings();
  }

  /** Zeile angetippt: hinfliegen. */
  _go(key) {
    this.live.view({ kp: 'aurora', aurora: 'aurora', wind: 'wind', mp: 'magnetosphere', xray: 'sun', cme: 'cme', iss: 'earth', quake: 'earth', neo: 'moon' }[key]);
    if (innerWidth < 760) this.toggle(false);
  }

  /** Statische Texte und Sichtbarkeit nach Zustand und Sprache. */
  _sync() {
    const hub = this.hub, archive = hub.mode === 'archive', lang = getLanguage();
    this.titleEl.textContent = t('liveTitle');
    this.archiveBtn.textContent = archive ? t('liveArchiveClose') : t('liveArchiveOpen');
    this.archiveBtn.hidden = !hub.archive;
    this.historyBtn.textContent = this.timeline && !archive ? t('liveHistoryClose') : t('liveHistoryOpen');
    this.historyBtn.hidden = archive || !hub.online;
    this.nightBtn.textContent = t('liveNightOpen'); this.nightBtn.hidden = !archive || !this.live.ground || !this._place();
    this.layerBar.querySelectorAll('[data-layer]').forEach((b) => { b.textContent = t('liveLayer_' + b.dataset.layer); b.setAttribute('aria-pressed', String(this.live.layers[b.dataset.layer]?.enabled !== false)); });
    this.rateBar.querySelectorAll('[data-rate]').forEach((b) => { const v = +b.dataset.rate; b.textContent = t(RATES.find((r) => r[0] === v)[1]); b.classList.toggle('is-on', v === this.rate); });
    const playing = this.app.cosmos.timeScale > 1;
    this.playBtn.textContent = ''; this.playBtn.append(this._icon(playing ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z')); this.playBtn.setAttribute('aria-label', t(playing ? 'livePause' : 'livePlay'));
    this.chapters.textContent = '';
    if (archive) for (const c of hub.archive.chapters || []) this.chapters.append(h('button', { class: 'live-chapter', type: 'button', text: c[lang] || c.de, onclick: () => this._chapter(c) }));
    const show = this.timeline && (archive || hub.online);
    this.bar.hidden = !show;
    document.body.classList.toggle('live-timeline-on', show);
    this._clock = 9;
  }

  // ────────────────────────────────────────────────── je Bild ──

  /** Vom Kosmos je Bild gerufen (als Ebene eingehängt). */
  frame(ctx) {
    const hub = this.hub, cosmos = this.app.cosmos, time = ctx.time, archive = hub.mode === 'archive';
    // Der Kosmos wurde verlassen und neu betreten (seine Uhr steht wieder auf jetzt): Archiv beenden
    if (archive && (time > hub.archive.range[1] + 30 * DAY || time < hub.archive.range[0] - 30 * DAY)) { this.live.setArchive(false).then(() => { this.timeline = false; this._sync(); }); return; }
    // Am Ende der Daten anhalten statt ins Leere zu laufen
    const range = hub.range;
    if (this.timeline && range && cosmos.timeScale > 1 && time >= range[1]) { cosmos.time = range[1]; cosmos.timeScale = archive ? 0 : 1; this._sync(); }
    if (this.timeline && !this.bar.hidden && range) {
      const f = Math.max(0, Math.min(1, (time - range[0]) / (range[1] - range[0])));
      this.knob.style.left = `${(f * 100).toFixed(2)}%`;
    }
    this._clock += ctx.dt;
    if (this._clock < 0.25) return;
    this._clock = 0;
    this._render(time);
    if (this.timeline && !this.bar.hidden) { this.timeEl.textContent = utc(time); this._chart(range); const playing = cosmos.timeScale > 1; if (playing !== this._playing) { this._playing = playing; this._sync(); } }
  }

  _render(time) {
    const hub = this.hub, st = hub.status(time), archive = st.kind === 'archive', lang = getLanguage();
    const k = hub.kpAt(time), w = hub.windAt(time);
    // ── Kennzeichen
    // "Live" heißt: gemessen und von jetzt. Zeigt die Uhr des Kosmos etwas anderes (Verlauf, Zeitraffer voraus), steht das da.
    const past = !archive && st.hasData && time < hub.now() - 20 * MIN, future = !archive && st.hasData && time > hub.now() + 20 * MIN;
    const state = archive ? 'archive' : future ? 'future' : past ? 'past' : st.live ? 'live' : st.hasData ? 'stale' : 'none';
    this.chip.dataset.state = state;
    this.chipText.textContent = archive ? (st.label?.[lang] || st.label?.de) : state === 'live' ? t('liveBadgeLive') : state === 'past' ? t('liveBadgePast') : state === 'future' ? t('liveBadgeFuture')
      : state === 'stale' ? t('liveBadgeStale') : hub.archive && !hub.online ? t('liveBadgeArchiveOffer') : t('liveBadgeNone');
    this.chipKp.textContent = k && !future ? `Kp ${kpLabel(k.kp)}` : '';
    this.chipKp.dataset.g = k && !future ? String(k.g) : '';
    if (!this.open) return;

    // ── Kopf
    const dataT = Math.max(k?.t || 0, w?.t || 0);
    this.stampEl.textContent = archive ? `${st.label?.[lang] || ''} · ${utc(time)}` : state === 'none' ? t(hub.online ? 'liveNoneOnline' : 'liveNoneOffline')
      : state === 'past' ? `${t('liveBadgePast')} · ${utc(time)}` : state === 'future' ? t('liveBadgeFuture')
      : `${t(state === 'live' ? 'liveBadgeLive' : 'liveBadgeStale')} · ${t('liveDataFrom', { when: dataT ? utc(dataT, false) : '–' })}`;
    this.noteEl.textContent = archive ? (hub.archive.doc.summary?.[lang] || '') : future ? t('liveFutureNote') : '';
    this.noteEl.hidden = !this.noteEl.textContent;
    const empty = state === 'none';
    this.card.classList.toggle('is-empty', empty);

    const set = (key, label, value, note = '', cls = '') => { const r = this.rows[key]; r.k.textContent = label; r.v.textContent = value ?? t('liveNoData'); r.n.textContent = note; r.el.classList.toggle('is-empty', value === null || value === undefined); r.el.dataset.tone = cls; };

    // ── Kp
    set('kp', t('liveKp'), k ? `${kpLabel(k.kp)} · ${t('liveG' + k.g)}` : null, k ? `${k.short} · ${t('liveMeasured')}` : '', k ? `g${k.g}` : '');
    // ── Sonnenwind
    set('wind', t('liveWind'), w ? `${num(w.v)} km/s${w.n !== null ? ` · ${num(w.n, w.n < 10 ? 1 : 0)}/cm³` : ''}${w.bz !== null ? ` · Bz ${signed(w.bz, Math.abs(w.bz) < 10 ? 1 : 0)} nT` : ''}` : null,
      w ? `${t(archive ? 'liveWindNoteArchive' : 'liveWindNoteLive')} · ${t('liveMeasured')}` : '', w && w.bz !== null && w.bz < -10 ? 'warn' : '');
    // ── Magnetopause
    const cross = archive ? hub.active.crossings?.list.filter((c) => Math.abs(c.t - time) < 45 * MIN).sort((a, b) => a.r_re - b.r_re)[0] : null;
    set('mp', t('liveMagnetopause'), w && w.r0 !== null ? `${num(w.r0, 1)} ${t('liveRe')}${w.r0 < 6.61 ? ` · ${t('liveInsideGeo')}` : ''}` : null,
      w && w.r0 !== null ? (cross ? t('liveMpMeasured', { craft: cross.craft, r: num(cross.r_re, 2), when: utc(cross.t, false) }) : `${t('liveMpNote', { p: num(w.pdyn, w.pdyn < 10 ? 1 : 0) })} · ${t('liveModel')}`) : '', w && w.r0 !== null && w.r0 < 6.61 ? 'warn' : '');
    // ── Röntgen / Flare
    const x = hub.xrayAt(time), lf = hub.lastFlare(time), running = x?.flare && x.flare.level > 0.15;
    const lastTxt = lf ? `${t('liveLastFlare')} ${lf.cls}, ${time - lf.peak < 36 * HOUR ? ago(time - lf.peak) : utc(lf.peak)}` : null;
    let xv = null, xn = '';
    if (x && x.quality === 'measured') { xv = `${x.cls}${running ? ` · ${t('liveFlareNow')}` : ''}`; xn = `${lastTxt ? lastTxt + (lf.region ? ` · AR ${lf.region}` : '') + ' · ' : ''}GOES · ${t('liveMeasured')}`; }
    else if (running) { xv = `${x.flare.cls} · ${t('liveFlareNow')}`; xn = t('liveXrayInterp'); }
    else if (lf) { xv = lastTxt; xn = `${lf.region ? `AR ${lf.region} · ` : ''}GOES · ${t('liveMeasured')}`; }
    set('xray', t('liveXray'), xv, xn, (x && x.flux >= 1e-4) || (running && x.flare.flux >= 1e-4) ? 'warn' : '');
    // ── CME
    const c = hub.earthCme(time), flying = hub.cmesAt(time, this._cmes || (this._cmes = []));
    let cv = null, cn = '';
    if (c) {
      const sp = `${num(Math.round(hub.cmeSpeed(c, time) / 10) * 10)} km/s`;
      if (c.arrival > time) { cv = `${sp} → ${t(c.arrivalKind === 'measured' ? 'liveArrivesMeasured' : 'liveArrivesModel', { when: utc(c.arrival) })}`; }
      else cv = t('liveCmeArrived', { when: c.arrivalKind === 'measured' ? utc(c.arrival) : `≈ ${utc(c.arrival)}` });
      cn = c.arrivalKind === 'measured' ? t('liveCmeNoteMeasured') : c.enlil?.arrival ? t('liveCmeNoteEnlil', { when: utc(c.enlil.arrival) }) : t('liveCmeNoteModel');
    } else if (hub.active.cmes) { cv = flying.length ? t('liveCmeNoneEarth', { n: flying.length }) : t('liveCmeNone'); cn = hub.active.cmes.meta.short || hub.active.cmes.meta.source; }
    set('cme', 'CME', cv, cn, c && c.arrival > time ? 'warn' : '');
    // ── Polarlicht am zuletzt besuchten Ort
    const place = this._place();
    let av = null, an = '';
    if (place) {
      const a = hub.auroraAtPlace(time, place.lat, place.lon);
      if (a) {
        const pct = a.model === 'OVATION' ? ` (${Math.round(a.overhead >= 10 ? a.overhead : a.best)} %)` : '';
        const dir = t(a.mlat >= 0 ? 'liveDirN' : 'liveDirS');
        const seen = a.overhead >= 20 || (a.best >= 12 && a.elev >= 3);
        av = a.overhead >= 20 ? t('liveAuroraOver', { place: place.name }) + pct : seen ? t('liveAuroraLow', { place: place.name, dir }) + pct : t('liveAuroraNo', { place: place.name });
        const day = sunAltitudeDeg(time, place.lat, place.lon) > -6;
        an = `${a.model === 'OVATION' ? t('liveModelOvation') : a.model === 'Starkov+' ? t('liveModelReconstructedLong') : t('liveModelKpLong')}${day && seen ? ` · ${t('liveDaylight')}` : ''}`;
      }
    } else an = t('liveNoPlace');
    set('aurora', t('liveAurora'), av, an, av && !/nicht|not/.test(av) ? 'ok' : '');
    // ── ISS
    const ss = this.live.layers.satellites?.status;
    let iv = null, inote = '';
    if (ss?.shown?.length) { const s = ss.shown[0]; iv = `${latLon(s.lat, s.lon)} · ${num(Math.round(s.alt))} km`; inote = `${t('liveIssNote', { when: utc(ss.epoch) })} · ${t('liveModel')}`; }
    else if (ss?.stale || (hub.active.sats && Math.abs(time - (hub.active.sats.list[0]?.epoch || 0)) > MAX_AGE)) inote = t('liveIssStale');
    else if (archive) inote = t('liveIssArchive');
    set('iss', 'ISS', iv, inote);
    // ── Erdbeben
    // Die Liste von USGS reicht 24 Stunden zurück und endet mit dem Abruf: außerhalb davon gibt es keine Aussage –
    // auch nicht "keines" (für die Zukunft weiß das niemand); die Zählung gilt nur für jetzt.
    const Q = hub.active.quakes, qIn = !!Q && time <= Q.meta.fetchedAt + 30 * MIN && time >= (Q.generated || Q.meta.fetchedAt) - 24 * HOUR, qNow = qIn && time > Q.meta.fetchedAt - HOUR;
    const qs = qIn ? Q.list.filter((q) => q.t <= time && time - q.t < 30 * HOUR) : [], top = qs.slice().sort((a, b) => b.mag - a.mag)[0];
    set('quake', t('liveQuakes'), top ? `M ${num(top.mag, 1)} ${top.place.replace(/^\d+ km [A-Z]+ of /, '')}, ${ago(time - top.t)}` : qNow ? t('liveQuakeNone') : null,
      qNow ? `${t('liveQuakeCount', { n: qs.length })} · USGS` : qIn && top ? 'USGS' : archive ? t('liveQuakeArchive') : '');
    // ── Vorbeiflüge
    // die Liste von JPL beginnt mit dem Abruf und reicht 30 Tage voraus (gerechnete Bahnen): nur in diesem Zeitraum gilt "der nächste"
    const N = hub.active.neos, neo = N && time > N.meta.fetchedAt - 2 * HOUR && time < N.meta.fetchedAt + 30 * DAY ? N.list.find((n) => n.t > time - HOUR) : null;
    // darunter die nächsten vier als Liste (gerechnete Bahnen – JPL nennt den Abstand der größten Annäherung)
    const more = neo ? N.list.filter((n) => n.t > neo.t).slice(0, 4).map((n) => `${n.name} · ${num(n.distLD, 1)} · ${utc(n.t)}`) : [];
    set('neo', t('liveNeo'), neo ? `${neo.name} · ${num(neo.distLD, 1)} ${t('liveLD')} · ${utc(neo.t)}` : null,
      neo ? `${neo.sizeRange ? t('liveNeoSize', { a: num(neo.sizeRange[0]), b: num(neo.sizeRange[1]) }) + ' · ' : ''}NASA/JPL · ${t('liveModel')}${more.length ? `\n${t('liveNeoMore')}\n${more.join('\n')}` : ''}` : archive ? t('liveQuakeArchive') : '');
    this.rows.neo.el.hidden = archive || (!hub.active.neos && !hub.online);

    // ── Quellen
    this.sourcesBtn.textContent = `${t('liveSources')} ${this._sources ? '▾' : '▸'}`; this.sourcesBtn.setAttribute('aria-expanded', String(this._sources));
    this.sourcesEl.hidden = !this._sources;
    if (this._sources) {
      this.sourcesEl.textContent = '';
      const seen = new Map();
      for (const p of hub.provenance()) { const o = seen.get(p.source) || { n: 0, t: 0, live: false, err: null, license: null }; o.n++; o.t = Math.max(o.t, p.fetchedAt || 0); o.live = o.live || p.live; o.err = o.err || p.error; o.license = o.license || p.license; seen.set(p.source, o); }
      // Archiv: mit Lizenz (CC BY verlangt die Nennung); live: mit Abrufzeit
      for (const [name, o] of seen) this.sourcesEl.append(h('p', { text: `${name} — ${archive ? `${t('liveSrcArchive')}${/^CC /.test(o.license || '') ? ` · ${o.license}` : ''}` : o.t ? `${t('liveSrcFetched', { when: utc(o.t, false) })}${o.live ? '' : ` (${t('liveBadgeStale')})`}` : t('liveSrcFailed')}` }));
      for (const [name, err] of Object.entries(hub._errors || {})) if (!archive) this.sourcesEl.append(h('p', { class: 'is-error', text: `${name}: ${t('liveSrcError')} (${err})` }));
      this.sourcesEl.append(h('p', { class: 'is-model', text: t('liveModelsNote') }));
    }
  }

  /** Zuletzt besuchter Ort (Tagebuch) – sonst der mitgelieferte. */
  _place() {
    const v = this.app.journal?.recent(1)[0];
    if (v && Number.isFinite(v.lat)) return { lat: v.lat, lon: v.lon, name: v.name || t('unknownPlace') };
    const pack = this.app.service?.packs?.[0];
    return pack ? { lat: pack.center[0], lon: pack.center[1], name: pack.name } : null;
  }

  /** Verlaufsbild hinter dem Regler: Kp-Balken, Windtempo, Marken für Flares und Stoßfronten. */
  _chart(range) {
    if (!range) return;
    const hub = this.hub, b = hub.active, rect = this.track.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.round(rect.width * dpr), H = Math.round(rect.height * dpr);
    const key = `${hub.version}|${W}|${H}|${range[0]}|${Math.round(range[1] / (10 * MIN))}`;
    if (W < 20 || key === this._chartKey) return;
    this._chartKey = key;
    const cv = this.canvas; cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), X = (ms) => ((ms - range[0]) / (range[1] - range[0])) * W;
    g.clearRect(0, 0, W, H);
    // Tagesgrenzen
    g.fillStyle = 'rgba(241,245,243,0.14)';
    for (let d = Math.ceil(range[0] / DAY) * DAY; d < range[1]; d += DAY) g.fillRect(Math.round(X(d)), 0, Math.max(1, dpr * 0.75), H);
    // Kp als Balken
    const colors = ['rgba(150,205,180,0.5)', '#e6d27a', '#f0b765', '#f59556', '#ee6a4d', '#e0443f'];
    if (b.kp) for (const k of b.kp.series) {
      if (k.t + b.kp.step < range[0] || k.t > range[1]) continue;
      const x0 = X(k.t) + dpr * 0.5, x1 = X(k.t + b.kp.step) - dpr * 0.5, hh = Math.max(dpr, (k.kp / 9) * H * 0.86);
      g.fillStyle = colors[kpToG(k.kp)]; g.fillRect(x0, H - hh, Math.max(1, x1 - x0), hh);
    }
    // Windtempo als Linie (250 … 1100 km/s)
    if (b.wind?.series.length) {
      const s = b.wind.series, stepN = Math.max(1, Math.floor(s.length / (W / dpr)));
      g.beginPath(); let pen = false, last = -1e18;
      for (let i = 0; i < s.length; i += stepN) {
        const p = s[i]; if (p.t < range[0] || p.t > range[1] || p.v === null) continue;
        const x = X(p.t), y = H - Math.max(0, Math.min(1, (p.v - 250) / 850)) * H * 0.92 - dpr;
        if (!pen || p.t - last > 3 * HOUR) g.moveTo(x, y); else g.lineTo(x, y);
        pen = true; last = p.t;
      }
      g.strokeStyle = 'rgba(241,245,243,0.92)'; g.lineWidth = 1.25 * dpr; g.lineJoin = 'round'; g.stroke();
    }
    // Stoßfronten (Archiv) und Ankünfte
    g.fillStyle = 'rgba(120,200,255,0.95)';
    for (const s of b.shocks?.list || []) if (/L1|Earth/i.test(s.where || '') && s.t > range[0] && s.t < range[1]) g.fillRect(Math.round(X(s.t)) - dpr * 0.5, 0, dpr * 1.5, H);
    // Flares ab M-Klasse: Dreieck oben
    for (const f of b.flares?.list || []) {
      if (f.peak < range[0] || f.peak > range[1] || (f.flux || 0) < 1e-5) continue;
      const x = X(f.peak), sz = ((f.flux >= 1e-4 ? 5 : 3.2) + Math.min(3, Math.log10(f.flux / 1e-5))) * dpr;
      g.fillStyle = f.flux >= 1e-4 ? '#ffd27a' : 'rgba(255,210,122,0.6)'; g.beginPath(); g.moveTo(x - sz * 0.6, 0); g.lineTo(x + sz * 0.6, 0); g.lineTo(x, sz); g.closePath(); g.fill();
    }
  }
}
