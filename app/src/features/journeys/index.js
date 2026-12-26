// Touren: loslassen und fliegen lassen.
//
// Diese Erweiterung führt Regie über alles, was TERRA schon kann: Sie lässt den Piloten (pilot.js) über echtes Land fliegen,
// steigt ohne Schnitt ins All, fährt dort ruhige Bahnen (space.js), kehrt an einem anderen Ort zurück – und die Musik
// (music.js) entsteht dabei aus der Landschaft. Der Kern weiß davon nur eins: app.guide darf Figur und Kamera führen.
//
// Eingreifen geht jederzeit: Ziehen schaut um, ein Tipp zeigt die Steuerung, Beenden gibt einem die Figur zurück, wo man ist.

import './strings.js';
import { t, getLanguage } from '../../ui/i18n.js';
import { toast } from '../../ui/feedback.js';
import { clamp, damp, hash2 } from '../../core/math.js';
import { placeName } from '../../geo/atlas.js';
import { host } from '../../platform/host.js';
import { formatCosmicDistance } from '../../ui/cosmos-ui.js';
import { BODIES } from '../../cosmos/bodies.js';
import { Sense } from './sense.js';
import { Pilot } from './pilot.js';
import { SpaceDirector } from './space.js';
import { JourneyMusic, loadBank } from './music.js';
import { TOURS, schedule, lightPlan, findPlace, findRain } from './plan.js';

const $ = (id) => document.getElementById(id);
const fill = (key, ...a) => a.reduce((s, x, i) => s.replace(`{${i}}`, x), t(key));
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const RAD = Math.PI / 180;

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v); }
  for (const c of kids) if (c) el.append(c);
  return el;
}
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = { x: '<path d="M6 6l12 12M18 6L6 18"/>', pause: '<path d="M8.5 6v12M15.5 6v12"/>', play: '<path d="M8 5.5l10 6.5-10 6.5z"/>', next: '<path d="M6 6l8 6-8 6zM18 6v12"/>', note: '<path d="M9 17.5V6l9-2v11.5"/><circle cx="6.8" cy="17.5" r="2.2"/><circle cx="15.8" cy="15.5" r="2.2"/>', mute: '<path d="M9 17.5V6l9-2v11.5"/><circle cx="6.8" cy="17.5" r="2.2"/><circle cx="15.8" cy="15.5" r="2.2"/><path d="M3 3l18 18"/>' };

export class Journeys {
  constructor(app) {
    this.app = app; this.active = false; this.phase = 'idle'; this.sense = new Sense(app.world); this.pilot = new Pilot(this.sense); this.space = new SpaceDirector(app.cosmos);
    this.music = null; this.user = { yaw: 0, pitch: 0, idle: 9 }; this.flow = 1; this.paused = false; this.used = new Set(); this.loadAt = null; this.climbRate = 0.105; this.ascentSeconds = 26; this.reentrySeconds = 17;
    this.pilot.lanes = () => app.traffic.lanes; this.opts = { minutes: 10, light: 'jetzt', music: true, breath: false, sleep: false, ...(app.settings.tours || {}) }; this.pick = 'gleiten';
    this._build();
  }

  // ───────────────────────────────────────────────────────── Oberfläche ──

  _build() {
    const root = (this.root = h('section', { id: 'tour', class: 'tour', hidden: true }));
    this.dark = h('div', { class: 'tour-dark' }); this.ring = h('div', { class: 'tour-ring', hidden: true, 'aria-hidden': 'true' }, h('i'));
    this.cap = h('div', { class: 'tour-cap', 'aria-live': 'polite' }, h('b'), h('span'));
    const btn = (id, icon, key, fn) => h('button', { id, class: 'round', type: 'button', 'aria-label': t(key), 'data-i18n-label': key, html: svg(ICON[icon]), onclick: fn });
    this.line = h('i'); this.now = h('div', { class: 'tour-now' });
    this.bar = h('div', { class: 'tour-bar' }, this.now, h('div', { class: 'tour-line' }, this.line), h('div', { class: 'tour-btns' }, btn('tour-pause', 'pause', 'tourPause', () => this.pause()), btn('tour-next', 'next', 'tourNext', () => this.next()), btn('tour-sound', 'note', 'tourSound', () => this.toggleMusic()), btn('tour-end', 'x', 'tourEnd', () => this.stop())));
    root.append(this.dark, this.ring, this.cap, this.bar); document.body.append(root);
    this.sheet = h('div', { id: 'tours', class: 'panel tours', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': t('tours') }); document.body.append(this.sheet);
    // Tippen (nicht Ziehen) zeigt die Steuerung
    let down = null; const touch = $('touch');
    touch.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    touch.addEventListener('pointerup', (e) => { if (this.active && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && performance.now() - down.t < 450) { if (this.asleep) this._wake(); else this._controls(!this.bar.classList.contains('is-on')); } down = null; });
    this.dark.addEventListener('click', () => { if (this.asleep) this._wake(); });
    // Zugänge: Kachel auf dem Startbild, Knopf in der Welt
    const gates = $('gates') || h('div', { class: 'gates', id: 'gates' }); if (!gates.isConnected) $('moods')?.previousElementSibling?.before(gates);
    const a = h('b'), b = h('span'); gates.prepend(h('button', { type: 'button', class: 'gate gate-tours', id: 'gate-tours', onclick: () => this.open() }, a, b));
    this.paint = () => { a.textContent = t('tours'); b.textContent = t('toursSub'); }; this.paint();
    const inWorld = h('button', { id: 'btn-tour', class: 'round', type: 'button', 'aria-label': t('tourFrom'), 'data-i18n-label': 'tourFrom', html: svg('<path d="M3 15.5c3.2-5.6 6.2-5.6 9 0s5.800 5.600 9 0"/><path d="M3 9.500c3.200-5.600 6.200-5.600 9 0s5.800 5.600 9 0"/>'), onclick: () => this.open() });
    document.querySelector('#hud .top-right')?.prepend(inWorld);
    const inSpace = inWorld.cloneNode(true); inSpace.id = 'btn-tour-space'; inSpace.addEventListener('click', () => this.open()); document.querySelector('#cosmos .top-right')?.prepend(inSpace);
  }

  /** Welche Touren gehen hier? In der Vorschau ohne Netz nicht alle; in der Welt von GENESIS nur, was dort Sinn hat. */
  _available(tour) {
    const own = !!this.app.world.own;
    if (tour.sea && this.app.state === 'world') return !!this._deep();       // nur, wo es wirklich tief genug ist
    if (own) return ['ufer', 'gleiten'].includes(tour.id);
    if (tour.sea) return true;
    return !(tour.net && (host.embedded || this.app.service.reachable === false));
  }

  /** Eine tiefe Stelle im Wasser nahe am jetzigen Ort: { x, y, z, heading } – oder null, wenn es keine gibt. */
  _deep() {
    const w = this.app.world, c = this.app.player.pos, R = w.own ? 5200 : 1700, depth = (x, z) => (w.collision.isWater(x, z) ? w.ground(x, z) - w.bed(x, z) : 0); let best = null;
    for (let r = 0; r <= R; r = r * 1.2 + 24) for (let k = 0, n = r ? 16 : 1; k < n; k++) {
      const a = ((k + (r * 0.37) % 1) / n) * 6.2832, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, d = depth(x, z); if (!(d > 5.5)) continue;
      const q = 1 - Math.abs(d - 13) / 18 - (r / R) * 0.9; if (!best || q > best.q) best = { q, x, z, d };
    }
    if (!best) return null; let heading = 0, far = -1;
    for (let k = 0; k < 16; k++) { const h = k * 0.3927; let m = 1e9; for (const l of [15, 40, 80, 140]) m = Math.min(m, depth(best.x + Math.sin(h) * l, best.z - Math.cos(h) * l)); if (m > far) { far = m; heading = h; } }
    return { x: best.x, y: w.ground(best.x, best.z) - Math.min(3.4, best.d * 0.42), z: best.z, heading };
  }

  open() {
    const app = this.app, S = this.sheet; if (this.active || !['orbit', 'world', 'cosmos'].includes(app.state)) return;
    this._mode = app.input.mode; app.input.setMode('none'); S.textContent = ''; S.hidden = false; S.setAttribute('aria-label', t('tours'));
    const o = this.opts, list = TOURS.filter((x) => this._available(x)); if (!list.some((x) => x.id === this.pick)) this.pick = list[0].id;
    const grid = h('div', { class: 'tour-grid', role: 'radiogroup', 'aria-label': t('tours') });
    for (const x of list) {
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(x.id === this.pick), class: `tour-card is-${x.realm}${x.id === this.pick ? ' is-on' : ''}`, 'data-tour': x.id }, h('i', { style: `background-image:url("${new URL(`../../../assets/tours/${x.id}.jpg`, import.meta.url).href}")` }), h('em', { text: t(`realm_${x.realm}`) }), h('b', { text: t(`tour_${x.id}`) }));
      b.addEventListener('click', () => { this.pick = x.id; for (const c of grid.children) { const on = c === b; c.classList.toggle('is-on', on); c.setAttribute('aria-checked', String(on)); } what(); }); grid.append(b);
    }
    const text = h('p', { class: 'tour-what' }), start = h('div', { class: 'tour-from' }), seg = (key, values, get, set) => { const row = h('div', { class: 'seg' }); for (const [v, label] of values) { const b = h('button', { type: 'button', text: label, class: get() === v ? 'is-on' : '' }); b.addEventListener('click', () => { set(v); for (const c of row.children) c.classList.toggle('is-on', c === b); }); row.append(b); } return h('div', { class: 'field' }, h('div', { class: 'label', text: t(key) }), row); };
    const light = seg('tourLight', ['jetzt', 'morgen', 'abend', 'nacht'].map((v) => [v, t(`light_${v}`)]), () => o.light, (v) => { o.light = v; });
    const sw = (id, key) => { const i = h('input', { type: 'checkbox', id: `tour-${id}` }); i.checked = !!o[id]; i.addEventListener('change', () => { o[id] = i.checked; }); return h('label', { class: 'switch', for: `tour-${id}` }, h('span', { text: t(key) }), i); };
    const what = () => {
      const x = TOURS.find((q) => q.id === this.pick), sel = app.ui.orbit.selection; text.textContent = t(`tour_${x.id}_s`); light.hidden = !!(x.space || x.id === 'abend' || x.id === 'regen' || app.world.own);
      const at = this._origin(x); start.textContent = x.space ? '' : at === 'here' ? t('tourPlaceHere') : at ? fill('tourPlaceAt', at.name || app.arrivalName || '') : t('tourPlaceAuto'); start.title = sel ? '' : t('tourPlacePick');
    };
    const body = h('div', { class: 'panel-body' }, grid, text, seg('tourLength', [5, 10, 20, 45, 0].map((v) => [v, v ? t('tourMinutes').replace('{n}', v) : t('tourEndless')]), () => o.minutes, (v) => { o.minutes = v; }), light, sw('music', 'tourMusic'), h('p', { class: 'muted', text: t('tourMusicInfo') }), sw('breath', 'tourBreath'), sw('sleep', 'tourSleep'));
    S.append(h('div', { class: 'panel-head' }, h('h2', { class: 'tour-title', text: t('tours') }), h('button', { class: 'round small', type: 'button', 'aria-label': t('close'), html: svg(ICON.x), onclick: () => this.close() })), body,
      h('div', { class: 'tour-go' }, start, h('button', { id: 'tour-start', class: 'cta', type: 'button', text: t('tourStart'), onclick: () => { this.close(true); this.start(this.pick); } })));
    what();
  }

  close(go = false) { this.sheet.hidden = true; if (!go) this.app.input.setMode(this._mode || 'orbit'); }

  /** Startort: hier, der gewählte Punkt auf dem Globus, der mitgelieferte Ort – oder null: die Tour sucht selbst. */
  _origin(tour) {
    const app = this.app; if (app.state === 'world') return 'here';
    if (host.embedded || app.service.reachable === false) { const p = app.service.packs[0]; return p ? { lat: p.center[0], lon: p.center[1], name: p.name } : null; }
    if (tour.place === 'evening' || tour.place === 'rain') return null;
    return app.state === 'orbit' && app.ui.orbit.selection ? app.ui.orbit.selection : null;
  }

  _controls(on) { this.bar.classList.toggle('is-on', on); clearTimeout(this._barT); if (on) this._barT = setTimeout(() => this.bar.classList.remove('is-on'), 5200); }
  caption(title, sub = '', secs = 7) { const [b, s] = this.cap.children; this.cap.classList.remove('is-on'); clearTimeout(this._capT); setTimeout(() => { b.textContent = title; s.textContent = sub; this.cap.classList.add('is-on'); }, 260); this._capT = setTimeout(() => this.cap.classList.remove('is-on'), secs * 1000); }
  _fade(to, secs) { this.dark.style.transition = `opacity ${secs}s ease`; this.dark.style.opacity = String(to); this.dark.style.pointerEvents = to > 0.9 ? 'auto' : 'none'; return new Promise((r) => setTimeout(r, secs * 1000)); }

  // ───────────────────────────────────────────────────────────── Ablauf ──

  async start(id, over = {}) {
    const app = this.app, tour = TOURS.find((x) => x.id === id); if (this.active || !tour) return false;
    const o = { ...this.opts, ...over }; app.settings.tours = { ...this.opts }; app.saveSettings(); this.o = o; this.tour = tour; this.endless = !o.minutes; const minutes = o.minutes || 30;
    this.active = true; this.asleep = false; this.ending = false; this.paused = false; this.flow = 1; this.t = 0; this.i = -1; this.act = null; this.user = { yaw: 0, pitch: 0, idle: 9 }; this.acts = schedule(tour, minutes); this.total = this.acts.reduce((n, a) => n + (a.secs || (a.in === 'rise' ? 60 : 75)), 0);
    const env = app.world.env; this.saved = { offset: env.timeOffset, staged: env.staged, live: env.liveWeather }; this.light = null; this.used.clear(); this.pilot.genes = { ...this.pilot.genes, ...(app.evolution?.taste?.genes?.('route') || {}) };
    this.root.hidden = false; document.body.dataset.tour = '1'; this.ring.hidden = !o.breath; this.ring.style.transition = this.ring.style.opacity = ''; this.bar.classList.remove('is-on'); this.cap.classList.remove('is-on'); this.dark.style.opacity = '0';
    app.features?.companion?.close?.(); app.sound.unlock(); app.sound.hush = true; this._startMusic(); this._awake(true);
    if (tour.space) {
      if (app.state === 'world') { this.acts.unshift({ in: 'rise' }); this.phase = 'run'; this._takeWorld(); }
      else { this.phase = 'run'; if (app.state === 'orbit') { await this._fade(1, 0.9); app.enterCosmos(); this.acts[0].cut = true; } app.ui.cosmos.show(false); app.input.setMode('tour'); this._advance(); this._fade(0, 2.2); }
      this._hint(); return true;
    }
    if (app.state === 'world') { this.place = this._geoHere(); this._setLight(this.place, minutes); this.phase = 'run'; this._takeWorld(); this._hint(); return true; }
    let place = this._origin(tour);
    if (tour.place === 'rain' && !place) { const r = await findRain(); if (!this.active) return false; if (r) { place = { lat: r.place.lat, lon: r.place.lon, name: placeName(r.place, getLanguage()), detail: r.place.land, note: 'capRain' }; } else { toast(t('tourNoRain'), 6500); this.fakeRain = true; } }
    if (!place) { const p = findPlace(tour.place, Date.now() + env.timeOffset, this.used, Math.random, tour.kinds, tour.only); this.used.add(p.id); place = { lat: p.lat, lon: p.lon, name: placeName(p, getLanguage()), detail: p.land, note: tour.place === 'evening' ? 'capSunset' : null }; }
    this.place = place; this._setLight(place, minutes); this.phase = 'wait'; app.travelTo(place); if (app.state === 'orbit' || app.state === 'cosmos') { this._end(true); return false; }
    return true;
  }

  _hint() { if (!this.app.settings.hints.tour) { this.app.settings.hints.tour = 1; this.app.saveSettings(); setTimeout(() => { if (this.active) this.caption('', t('tourHint'), 7); }, 9000); } }
  _geoHere() { const a = this.app, g = a.world.own ? { lat: 40, lon: 0 } : a.world.toGeo(a.player.pos.x, a.player.pos.z, {}); return { lat: g.lat, lon: g.lon, name: a.arrivalName || a.journal.current?.name || '' }; }

  /** Licht stellen, wenn gewünscht: Der Tag läuft dann während der Tour schneller, die Sonne wandert mit. */
  _setLight(place, minutes) {
    const env = this.app.world.env, own = this.app.world.own, kind = this.tour.id === 'abend' || this.tour.id === 'regen' ? 'jetzt' : this.o.light !== 'jetzt' ? this.o.light : this.tour.light || 'jetzt';
    this.light = own ? null : lightPlan(kind, place.lat, place.lon, Date.now(), minutes); if (this.light) env.timeOffset = this.light.from; env._clock = 99;
    if (this.tour.sky && !own) env.setStagedWeather(this.tour.sky); else if (this.fakeRain) { env.setStagedWeather('rain'); this.fakeRain = false; }
  }

  /** Von der App gerufen, sobald man an einem Ort angekommen ist. */
  arrived() {
    if (!this.active) return; const app = this.app; if (this.ending) { this._end(true); return; }
    app.ui.hud._hints.length = 0; app.ui.hud.show(false); this._quiet();
    if (this.phase === 'wait') { this.phase = 'run'; this._takeWorld(); } else if (this.act?.in === 'land') this._falling = true;
    const lt = app.world.env.localTime(), p = this.place || {}; this.caption(p.name || '', [p.detail, `${lt.text} ${t(lt.exact ? 'localTime' : 'solarTime')}`, this.light ? t('tourStaged') : p.note ? t(p.note) : ''].filter(Boolean).join('  ·  '), 9);
    this._hint();
  }
  _quiet() { const n = $('toast'); if (n) n.hidden = true; this.app.ui.labels.clear(); this.app.input.setMode('tour'); }

  _takeWorld() {
    const app = this.app, c = app.engine.camera, p = app.player; app.ui.hud.show(false); this._quiet(); this.sense.clear(); app.autopilot = null;
    const dip = this.tour.sea ? this._deep() : null;                 // Tauchgang: ein Schnitt mitten hinein statt eines Anflugs
    if (this.tour.sea && !dip) { this.acts = schedule(TOURS.find((x) => x.id === 'gleiten'), this.o.minutes || 30); toast(t('tourNoSea'), 7500); }
    this.pilot.begin(dip ? { ...dip, v: 1.2 } : { x: c.position.x, y: Math.max(c.position.y, p.pos.y + 1), z: c.position.z, heading: app.rig.bearing, v: Math.min(p.speed, 12) }); this.pilot.look.pitch = dip ? 0.04 : app.rig.pitch; this.pilot.under = false;
    this.pilot.leash = app.world.own ? 5200 : host.embedded || app.service.reachable === false ? 1500 : 7000; this.mixT = 0; app.rig.film(0, { x: c.position.x, y: c.position.y, z: c.position.z, yaw: app.rig.bearing, pitch: app.rig.pitch }, 0);
    if (dip) { this.dark.style.transition = 'none'; this.dark.style.opacity = '1'; this.mixT = 5.5; setTimeout(() => this._fade(0, 2.6), 900); if (!app.world.own) setTimeout(() => { if (this.active) this.caption('', t('capSeaLife'), 8); }, 14000); }
    app.sound.setPlace(app.world.env.lat ?? 0, app.world.env.lon ?? 0); this.music?.setPlace(hash2(Math.round((app.world.env.lat ?? 7) * 20), Math.round((app.world.env.lon ?? 3) * 20))); p.mode = 'glide'; p.landing = false; p.under = false; p._setThrust(0);
    this._advance();
  }

  _advance() {
    const app = this.app, a = this.acts[++this.i]; this.actT = 0; this._falling = false;
    if (!a) { if (this.endless && !this.ending) { this.i = -1; this.acts = schedule(this.tour, 30).filter((x) => x.mode !== 'rest'); this.acts[0].cut = false; return this._advance(); } this._finish(); return; }
    this.act = a; this.now.textContent = t(`act_${a.mode || a.scene || (a.in === 'land' ? 'fall' : a.in)}`); this.music?.gong(this.i ? 0.22 : 0.3);
    if (a.in === 'world') this._setMode(a.mode);
    else if (a.in === 'rise') app.cosmos.hideAvatar = true;            // die Kamera reist allein
    else if (a.in === 'space' && app.state === 'cosmos') { this.space.start(a.scene, a.secs, { cut: a.cut, fadeOut: a.fadeOut }); this._spaceCaption(a.scene); }
    else if (a.in === 'land') this._land(a.pick);
  }

  _setMode(mode) {
    const app = this.app, P = this.pilot; P.deck = null;
    if (mode === 'clouds') { const L = app.engine.volumeClouds ? app.engine.clouds.layer : null, sea = L?.sea > 0.5, abs = L ? L.top + (sea ? 70 : 190) : this.sense.at(P.x, P.z).g + 900; P.setMode('high', { abs, turn: 0.03, pitch: sea ? 0.13 : 0.16, climb: 6 }); P.deck = L ? L.top - 20 : null; } else P.setMode(mode);
    P.leash = app.world.own ? 5200 : host.embedded || app.service.reachable === false ? 1500 : mode === 'wide' || mode === 'clouds' ? 12000 : 6000;
  }

  /** Zurück zur Erde: an denselben Ort oder dorthin, wo jetzt die Sonne untergeht. */
  _land(pick) {
    const app = this.app; this.space.stop(); app.cosmos.hideAvatar = true; app.cosmos.time = app.world.env.now(); app.cosmos._ephemeris();
    if (pick !== 'same' && !host.embedded) { const p = findPlace(pick, Date.now() + this.saved.offset, this.used); this.used.add(p.id); this.place = { lat: p.lat, lon: p.lon, name: placeName(p, getLanguage()), detail: p.land, note: 'capSunset' }; }
    app.travelTo(this.place);
  }

  next() { if (!this.active || this.phase !== 'run' || ['rise', 'land'].includes(this.act?.in)) return; if (this.app.state === 'cosmos' && this.acts[this.i + 1]?.in === 'space') this.acts[this.i + 1].cut = true; this._controls(true); this._advance(); }
  pause() { this.paused = !this.paused; const b = $('tour-pause'); b.innerHTML = svg(this.paused ? ICON.play : ICON.pause); b.setAttribute('aria-label', t(this.paused ? 'tourGo' : 'tourPause')); this._controls(true); }

  /** Beenden, wann immer es geht – mitten im Aufstieg oder beim Laden wartet es, bis man irgendwo angekommen ist. */
  stop() { if (!this.active) return; this.ending = true; if (['world', 'cosmos'].includes(this.app.state) && !this.app._transit && !this.app._cosmosTravel && (this.app.state === 'world' || this.act?.in === 'space')) this._end(); else toast(t('act_' + (this.app.state === 'ascent' ? 'rise' : 'fall')), 2200); }

  async _finish() {
    this.phase = 'done'; this.music?.gong(0.32); this.app.evolution?.taste?.learn?.('route', { done: 1, skipped: false });
    if (this.o.sleep) { this.music?.stop(16); const s = this.app.sound; if (s.master) for (const g of [s.master, s.stimmen]) g.gain.setTargetAtTime(0.0001, s.ctx.currentTime, 6); this.asleep = true; this.ring.style.transition = 'opacity 14s ease'; this.ring.style.opacity = '0'; await this._fade(1, 18); if (this.asleep) { this._awake(false); this.paused = true; } return; }
    if (this.place?.name) this.caption(this.place.name, '', 5); await new Promise((r) => setTimeout(r, 4200)); if (this.active) this._end();
  }
  _wake() { this.asleep = false; const s = this.app.sound; if (s.master) { s.master.gain.setTargetAtTime(0.9, s.ctx.currentTime, 1); s.stimmen.gain.setTargetAtTime(1, s.ctx.currentTime, 1); } this._end(); }

  async _end(instant = false) {
    if (this._closing) return; this._closing = true; const app = this.app; this.music?.stop(5); if (!instant) await this._fade(1, 0.6);
    const env = app.world.env, st = app.state; this.active = false; this.phase = 'idle'; delete document.body.dataset.tour; this.bar.classList.remove('is-on'); this.cap.classList.remove('is-on'); this.ring.hidden = true;
    env.timeOffset = this.saved.offset; env._clock = 99; if (env.staged && env.staged !== this.saved.staged) env.setStagedWeather(this.saved.staged); this.light = null; this.loadAt = null; this._awake(false); app.sound.hush = !!app.world.own;
    if (st === 'world') {
      const P = this.pilot, g = app.world.ground(P.x, P.z), roof = app.world.collision.roofAt(P.x, P.z, Infinity), under = P.mode === 'dive' && P.y < g; app.rig.endFilm(); app.player.spawn(P.x, P.z, under ? P.y - 1.6 : Math.max(P.y - 1.6, Math.max(g, roof) + 1.2), P.look.yaw, 'glide'); app.player.under = under; app.player.firstPerson = false; app.rig.firstPerson = false;
      app.rig.pitch = clamp(P.look.pitch, 0.05, 0.5); app.rig.zoom = 7.5; app.rig.snap(app.player); app.autopilot = null; app.cosmos.hideAvatar = false; app.ui.hud.show(true); app.immersion.wake(3); app.input.setMode('world');
    } else if (st === 'cosmos') { this.space.stop(); app.cosmos.hideAvatar = false; app.cosmos.fade = 0; app.cosmos.time = env.now(); app.ui.cosmos.show(true); app.input.setMode(app.cosmos.mode === 'flight' ? 'world' : 'orbit'); app.ui.cosmos.syncMode(); }
    this._closing = false; await this._fade(0, instant ? 0.2 : 0.9); if (!this.active) this.root.hidden = true;
  }

  /** Bildschirm wach halten, solange die Tour läuft (und nach dem Einschlafen eben nicht mehr). */
  async _awake(on) {
    try { if (!on) { await this._lock?.release?.(); this._lock = null; return; } this._lock = await navigator.wakeLock?.request?.('screen'); if (!this._vis) { this._vis = true; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && this.active && !this.asleep) this._awake(true); }); } } catch { /* nicht verfügbar oder Stromsparmodus */ }
  }

  // ─────────────────────────────────────────────────────────────── Ton ──

  async _startMusic() {
    const s = this.app.sound; if (!this.o.music || !s.ctx || !s.enabled) { this.musicOn = false; this._sound(); return; }
    this.musicOn = true; this._sound(); if (!this.music) { const bank = await (this._bank || (this._bank = loadBank(s.ctx.sampleRate))); this.music = new JourneyMusic(s.ctx, s.master, Math.random, bank); const e = this.app.world.env; this.music.setPlace(hash2(Math.round((e.lat ?? 7) * 20), Math.round((e.lon ?? 3) * 20))); }
    if (this.active && this.musicOn) this.music.start(7);
  }
  toggleMusic() { this.musicOn = !this.musicOn; this.o.music = this.musicOn; if (this.musicOn) this._startMusic(); else this.music?.stop(2.5); this._sound(); this._controls(true); }
  _sound() { const b = $('tour-sound'); if (b) b.innerHTML = svg(this.musicOn ? ICON.note : ICON.mute); }

  /** Was die Musik in s Sekunden unter der Route findet. */
  _hear(s) {
    const P = this.pilot, o = P.ahead(s, this._ho || (this._ho = {})), side = clamp(P.agl * 0.5, 7, 140), sx = Math.sin(o.psi), cz = -Math.cos(o.psi), c = this.sense.at(o.x, o.z), l = this.sense.at(o.x + cz * side, o.z - sx * side), r = this.sense.at(o.x - cz * side, o.z + sx * side), dive = P.mode === 'dive', H = (p) => (dive ? p.bed : p.top);
    let b = c, pan = 0; if (H(l) > H(b) + 2) { b = l; pan = 0.6; } if (H(r) > H(b) + 2) { b = r; pan = -0.6; } if (b === c && c.water && (l.kind || r.kind)) pan = l.water ? 0.3 : -0.3;
    const y = H(b), m = (this._hm ??= y); this._hm += (y - m) * 0.08; this._hs = Math.max(4, (this._hs ?? 12) * 0.96 + Math.abs(y - m) * 0.04 * 2.2);
    return { rel: clamp(0.5 + (y - this._hm) / (this._hs * 3.2), 0, 1), kind: c.water && b === c ? 'water' : b.house ? 'house' : b.tree || b.kind === 'forest' ? 'forest' : y - this._hm > this._hs * 1.6 ? 'peak' : b.kind === 'hard' ? 'road' : 'meadow', pan };
  }

  // ─────────────────────────────────────────────────────────── Jedes Bild ──

  /** Zu Beginn jedes Bildes, in jedem Zustand der App. */
  tick(dt) {
    if (!this.active) return; const app = this.app, st = app.state, inSpace = st === 'cosmos' && !app._cosmosTravel; this.flow = damp(this.flow, this.paused ? 0 : 1, 1.6, dt); this.t += dt * this.flow;
    // Umsehen: Finger, Gerät – nach ein paar Sekunden Ruhe wandert der Blick zurück
    if (app.input.mode === 'tour') { const i = app.input.consume(), U = this.user, far = Math.abs(i.lookX) + Math.abs(i.lookY); if (far > 0.5) { U.yaw += i.lookX * 0.0044; U.pitch = clamp(U.pitch + i.lookY * 0.0036, -1.1, 1.1); U.idle = 0; } else U.idle += dt; if (U.idle > 4 && !app.features?.motion?.looking) { U.yaw = damp(U.yaw, 0, 0.5, dt); U.pitch = damp(U.pitch, 0, 0.5, dt); } }
    this.eye = this.user;
    if (this.light) app.world.env.timeOffset = this.light.from + (this.light.to - this.light.from) * clamp(this.t / Math.max(this.total, 60), 0, 1);
    const breath = this.o.breath ? this._breath() : null;
    if (this.music?.on) {
      const env = app.world.env.state, world = st === 'world' || st === 'ascent' || st === 'descent', key = inSpace ? this.space.voice : null;
      this.music.update(dt, { sunAlt: world ? env.sunAlt : 18, height: world ? this.pilot.agl : 1800, breath, space: inSpace ? key : null, sample: world && this.act?.in === 'world' ? (s) => this._hear(s) : null });
    }
    if (inSpace && this.phase === 'run') this._tickSpace(dt);
    const p = this.endless ? (this.actT || 0) / Math.max(1, this.act?.secs || 60) : this.t / Math.max(1, this.total); this.line.style.transform = `scaleX(${clamp(p, 0, 1).toFixed(4)})`;
    if (this.ending && st === 'cosmos' && inSpace && !app.cosmos.flight.script && this.phase === 'run' && this.act?.in !== 'space') this._end();
  }

  /** Atemring: vier Sekunden ein, sechs aus – ein Angebot, kein Taktgeber. */
  _breath() { const c = this.t % 10, k = c < 4 ? ease(c / 4) : 1 - ease((c - 4) / 6); this.ring.firstChild.style.transform = `scale(${(0.42 + 0.58 * k).toFixed(3)})`; this.ring.firstChild.style.opacity = (0.35 + 0.5 * k).toFixed(3); return k; }

  _tickSpace(dt) {
    const app = this.app; this.space.user.yaw = this.eye.yaw; this.space.user.pitch = this.eye.pitch;
    if (this.act?.in === 'rise') { if (!app.cosmos.flight.script) this._advance(); return; }
    if (this.act?.in !== 'space') return;
    this.actT += dt * this.flow; app.cosmos.timeScale = 1;
    if (this.act.scene === 'breath') { this.space.tick(dt * this.flow); this._scaleCaption(); }
    if (this.space.done) this._advance();
  }

  _spaceCaption(scene) {
    const c = this.app.cosmos, far = (k) => { const p = c.pos[k], e = c.pos.earth; return fill('capAway', formatCosmicDistance(Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) - BODIES[k].r)); }, wait = this.act.cut ? 3200 : 9000; this._rung = -1;
    const say = { orbit: () => [t('act_orbit'), t('capOrbit')], moon: () => [t('act_moon'), fill('capMoonDate', new Intl.DateTimeFormat(getLanguage(), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(this.space.date)))], jupiter: () => [t('act_jupiter'), far('jupiter')], saturn: () => [t('act_saturn'), far('saturn')], drift: () => [t('act_drift'), t('capMilky')] }[scene];
    if (say) { const act = this.act; setTimeout(() => { if (this.active && this.act === act) this.caption(...say(), 8); }, wait); }
    if (scene === 'saturn') { const act = this.act; setTimeout(() => { if (this.active && this.act === act) this.caption('', t('capRings'), 7); }, 32000); }
  }

  /** Beim großen Zoom: Stationen mit Namen und der Zeit, die das Licht von dort nach Hause braucht. */
  _scaleCaption() {
    const s = this.space.lightSeconds, D = s * 2.998e8, R = [[6e8, 'moon'], [1.1e12, 'sun'], [3e17, 'stars'], [1.1e21, 'galaxy'], [5e22, 'group'], [1.4e24, 'web'], [6e26, 'all']], out = this.space.t < this.space.secs * 0.5; let k = -1; R.forEach(([d], i) => { if (D >= d) k = i; });
    if (k <= (this._rung ?? -1) || !out) { if (!out && !this._home && this.space.t > this.space.secs * 0.93) { this._home = true; this.caption('', t('capHome'), 6); } return; } this._rung = k; this._home = false;
    const n = (x) => x.toLocaleString(getLanguage(), { maximumFractionDigits: x < 10 ? 1 : 0 }), y = s / 3.156e7, d = s < 90 ? fill('dur_s', n(s)) : s < 5400 ? fill('dur_min', n(s / 60)) : s < 172800 ? fill('dur_h', n(s / 3600)) : y < 2 ? fill('dur_d', n(s / 86400)) : y < 2000 ? fill('dur_y', n(y)) : y < 1e6 ? fill('dur_ky', n(y / 1e3)) : y < 1e9 ? fill('dur_my', n(y / 1e6)) : fill('dur_gy', n(y / 1e9));
    this.caption(t(`scale_${R[k][1]}`), R[k][1] === 'all' ? t('capEdge') : fill('capLight', d), 8);
  }

  /** Führt die Figur. @returns {boolean} true, solange die Tour das übernimmt */
  drive(dt) {
    const app = this.app, st = app.state, P = this.pilot; if (!this.active || this.phase === 'wait' || !(st === 'world' || st === 'ascent' || st === 'descent')) return false;
    const w = app.world, p = app.player, h0 = dt * this.flow, env = w.env.state, a = this.act;
    if (st === 'descent' && !this._fallFrom) { this._fallFrom = true; this.sense.clear(); P.begin({ x: p.pos.x, y: p.pos.y, z: p.pos.z, heading: p.heading }); P.look.pitch = 0.5; P.look.yaw = p.heading; this.mixT = 9; this._fallT = 0; this._setMode('wide'); this.music?.setPlace(hash2(Math.round(w.env.lat * 20), Math.round(w.env.lon * 20))); }
    P.sunBearing = env.sunBearing * RAD; P.sunAlt = env.sunAlt; this.mixT = (this.mixT || 0) + dt;
    if (a?.in === 'rise' || st === 'ascent') this._rise(h0); else if (a?.in === 'land') this._fall(h0); else {
      P.step(h0); this.actT += h0; if (P.fell) { P.fell = false; this.now.textContent = t(`act_${P.mode}`); }
      if (this.phase === 'run' && this.actT >= (a?.secs || 60)) this._advance(); this._places(dt);
    }
    // Die Figur reist unsichtbar mit: Land, Ton und Leben richten sich nach ihr
    const g = w.ground(P.x, P.z); p.pos.x = P.x; p.pos.y = P.y - 1.6; p.pos.z = P.z; p.ground = g; p.agl = Math.max(0, p.pos.y - g); p.speed = P.v * this.flow; p.vel.x = Math.sin(P.psi) * p.speed; p.vel.z = -Math.cos(P.psi) * p.speed; p.vel.y = P.vy || 0; p.heading = P.psi; p.mode = 'glide'; p.firstPerson = true; p.spawned = true; if (p.thrust) p._setThrust(0);
    const lead = Math.min(460, P.v * 9); this.loadAt = st === 'world' && lead > 60 ? { x: P.x + Math.sin(P.psi) * lead, z: P.z - Math.cos(P.psi) * lead } : null;
    return true;
  }

  _rise(h1) {
    const P = this.pilot, g = this.app.world.ground(P.x, P.z), a = Math.max(70, P.y - g); this.actT += h1; const k = ease(this.actT / 9); P.vy = a * this.climbRate * k; P.y += P.vy * h1; P.v = damp(P.v, 70, 0.25, h1); P.w = damp(P.w, clamp(Math.sin(1.5708 - P.psi) * 0.05, -0.03, 0.03), 0.4, h1); P.psi += P.w * h1;   // gen Osten, wie die Raumstation
    P.x += Math.sin(P.psi) * P.v * h1; P.z -= Math.cos(P.psi) * P.v * h1; P.gaze = damp(P.gaze, 0, 0.4, h1); const L = P.look, hi = ease((P.y - 1500) / 40000); L.yaw = P.psi + P.gaze; L.pitch = damp(L.pitch, 0.30 - 0.16 * hi, 0.3, h1); L.roll = damp(L.roll, -P.w * 1.2, 0.6, h1);
    if (P.y - g > 60000 && this.app.state === 'world') this.app.ascend();
  }

  _fall(h1) {
    const P = this.pilot, app = this.app, L = P.look; if (app._transit) { this._fallT = 0; return; }   // während beide Bilder ineinander blenden, steht die Kamera
    this._fallT += h1; const g = app.world.ground(P.x, P.z), goal = 240, a = P.y - g - goal, r = 0.125 * ease(this._fallT / 5); P.vy = -a * r; P.y += P.vy * h1; P.v = damp(P.v, clamp((P.y - g) * 0.05, 14, 42), 0.3, h1); P.w = damp(P.w, 0.012, 0.2, h1); P.psi += P.w * h1; P.x += Math.sin(P.psi) * P.v * h1; P.z -= Math.cos(P.psi) * P.v * h1;
    L.yaw = P.psi; L.pitch = damp(L.pitch, 0.27 + 0.2 * clamp(a / 9000, 0, 1), 0.35, h1); L.roll = damp(L.roll, 0, 0.5, h1); P.yTarget = P.y;
    if (a < 130) { this._fallFrom = false; this._advance(); }
  }

  /** Führt die Kamera (nach dem Rest der Welt, damit alles schon steht). */
  shoot(dt) {
    const P = this.pilot, L = P.look, a = Math.max(0, P.y - this.app.world.ground(P.x, P.z)), s = clamp(a * 0.004, 0.03, 0.7), T = this.t, dive = P.mode === 'dive';
    this.app.rig.film(dt, { x: P.x + Math.sin(T * 0.31) * s, y: P.y + Math.sin(T * 0.43 + 1) * s * 0.8, z: P.z + Math.cos(T * 0.27) * s, yaw: L.yaw + this.eye.yaw, pitch: clamp(L.pitch + this.eye.pitch, -1.45, 1.45), roll: L.roll + 0.006 * Math.sin(T * 0.23), fov: dive ? 2 : -4 }, Math.min(1, this.mixT / 5.5), dive ? 30 : clamp(12 + a * 1.35, 14, 1200));
  }

  shifted(dx, dz) { this.pilot.shift(dx, dz); }

  /** Leise sagen, wo man ist: Gewässer, Viertel, Gipfel – selten, und nie zweimal dasselbe. */
  _places(dt) {
    this._pl = (this._pl || 0) - dt; if (this._pl > 0) return; this._pl = 5; const w = this.app.world, P = this.pilot, said = this._said || (this._said = new Set()); if (this.t - (this._saidAt || 0) < 42 || w.own) { if (w.own) this._ownPlaces(said); return; }
    let name = null, sub = ''; const near = this.sense.at(P.x, P.z).water ? w.labels.nearby(P.x, P.z, { places: 6, placeRange: 900 }).find((n) => n.kind === 'water') : null; if (near) name = near.name;
    if (!name && P.agl > 150) { const pk = w.labels.nearby(P.x, P.z, { peaks: 3, peakRange: 9000 + P.agl * 12 }).find((n) => n.kind === 'peak' && Math.abs(Math.atan2(Math.sin(Math.atan2(n.x - P.x, -(n.z - P.z)) - P.look.yaw), Math.cos(Math.atan2(n.x - P.x, -(n.z - P.z)) - P.look.yaw))) < 0.4 && !said.has(n.name)); if (pk) { name = pk.name; sub = pk.ele ? `${Math.round(pk.ele)} m` : ''; } }
    if (!name || said.has(name)) { const q = w.labels.placeAt(P.x, P.z); if (q.local && !said.has(q.local)) { name = q.local; sub = q.town || ''; } }
    if (name && !said.has(name)) { said.add(name); this._saidAt = this.t; this.caption(name, sub, 6.5); }
  }
  _ownPlaces(said) { if (this.t - (this._saidAt || 0) < 24) return; const n = this.app.world.labels.nearby(this.pilot.x, this.pilot.z).find((q) => !said.has(q.name)); if (n) { said.add(n.name); this._saidAt = this.t; this.caption(n.name, '', 6); } }
}

export async function install(app) {
  const link = h('link', { rel: 'stylesheet', href: new URL('./journeys.css', import.meta.url).href }); document.head.append(link);
  const j = new Journeys(app); app.guide = j; return j;
}
