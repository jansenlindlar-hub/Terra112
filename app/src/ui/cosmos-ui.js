// Bedienung des Kosmos.
//   Karte: die Maßstabsleiter (ein Tipp bringt einen von der Erde bis zum Rand des Sichtbaren),
//          Entfernung mit Lichtlaufzeit, Zeitraffer, Namen der Himmelskörper.
//   Flug:  die logarithmische Tempoleiste, Tempo in km/s und in c, Ziel mit Entfernung,
//          Lichtlaufzeit und Ankunft, "Flieg zu …", und über der Erde: "Hier landen".
// Dazu je Körper die Herkunft seines Bildes – Aufnahme oder Rekonstruktion.

import { AU, LY, C_LIGHT, KPC, MPC, R_UNIVERSE, R_EARTH, BODIES } from '../cosmos/cosmos.js';
import { SPEED_MIN, SPEED_MAX } from '../cosmos/flight.js';
import { t, getLanguage, extendStrings, formatCoords } from './i18n.js';
import { toast } from './feedback.js';
import { nearestAtlasPlace, placeName } from '../geo/atlas.js';
import { host } from '../platform/host.js';

extendStrings({
  de: {
    modeMap: 'Karte', modeFlight: 'Flug', viewMode: 'Ansicht', cruiseSpeed: 'Reisetempo', warpTop: 'Tempo',
    flyTo: 'Flieg zu …', flyStop: 'Anhalten', flyTarget: 'Ziel', flyArrive: 'Ankunft in', flyArrived: 'angekommen', lightShort: 'Licht',
    altitude: 'Höhe', speedLimited: 'gebremst – {name} ist nah',
    ftlNote: 'Schneller als das Licht: das geht nur in TERRA.',
    flightHint: 'Links ziehen: fliegen. Rechts ziehen: umsehen. Die Leiste rechts wählt das Tempo.',
    flightHintDesktop: 'W A S D: fliegen. Ziehen: umsehen. E und Q: Tempo. Mausrad: Abstand der Kamera.',
    unitKmS: 'km/s', unitMS: 'm/s', unitLyS: 'Lichtjahre je Sekunde', big6: 'Mio.', big9: 'Mrd.', big12: 'Bio.', big15: 'Brd.',
    unitSec: 's', unitMin: 'min', unitHour: 'h',
    originMosaic: 'Aufnahme', originReconstruction: 'Rekonstruktion', originData: 'Messdaten', originGenerated: 'Erzeugte Darstellung – keine Aufnahme geladen',
    skyCredit: 'Himmel: Foto-Mosaik ESO/S. Brunier (CC BY 4.0)',
    landOnly: 'In der Vorschau landbar: {name}', landThere: 'Dort landen',
    suitTitle: 'Raumanzug geschlossen', suitSub: 'Über 100 km: Hier beginnt der Weltraum.',
    ascentTitle: 'Aufstieg', orbitReached: 'Umlaufbahn erreicht', orbitSub: '{alt} über der Erde. Flieg, wohin du willst.',
    descending: 'Anflug auf',
  },
  en: {
    modeMap: 'Map', modeFlight: 'Flight', viewMode: 'View', cruiseSpeed: 'Cruise speed', warpTop: 'Speed',
    flyTo: 'Fly to …', flyStop: 'Stop', flyTarget: 'Target', flyArrive: 'Arriving in', flyArrived: 'arrived', lightShort: 'light',
    altitude: 'Altitude', speedLimited: 'braking – {name} is close',
    ftlNote: 'Faster than light: only in TERRA.',
    flightHint: 'Drag left: fly. Drag right: look around. The bar on the right sets the speed.',
    flightHintDesktop: 'W A S D: fly. Drag: look around. E and Q: speed. Wheel: camera distance.',
    unitKmS: 'km/s', unitMS: 'm/s', unitLyS: 'light-years per second', big6: 'million', big9: 'billion', big12: 'trillion', big15: 'quadrillion',
    unitSec: 's', unitMin: 'min', unitHour: 'h',
    originMosaic: 'Photograph', originReconstruction: 'Reconstruction', originData: 'Measured data', originGenerated: 'Generated view – no image loaded',
    skyCredit: 'Sky: photographic mosaic ESO/S. Brunier (CC BY 4.0)',
    landOnly: 'Landable in this preview: {name}', landThere: 'Land there',
    suitTitle: 'Space suit sealed', suitSub: 'Above 100 km: this is where space begins.',
    ascentTitle: 'Ascent', orbitReached: 'Orbit reached', orbitSub: '{alt} above Earth. Fly wherever you like.',
    descending: 'Approaching',
  },
});

const $ = (id) => document.getElementById(id);

// Stufen der Leiter: Schlüssel, Blickpunkt, Abstand der Kamera [m]
const RUNGS = [
  ['rungEarth', 'earth', R_EARTH * 5], ['rungMoon', 'earth', 1.25e9], ['rungInner', 'sun', 7e11], ['rungOuter', 'sun', 1.35e13],
  ['rungStars', 'sun', 6.5e17], ['rungGalaxy', 'galaxy', 1.7e21], ['rungGroup', 'galaxy', 6e22], ['rungClusters', 'sun', 2.2e24], ['rungUniverse', 'sun', R_UNIVERSE * 2.9],
];
const SPEEDS = [['speedNow', 1], ['speedHour', 3600], ['speedDay', 86400], ['speedMonth', 2592000], ['speedYear', 31557600]];
const DESTINATIONS = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'io', 'europa', 'ganymede', 'callisto', 'saturn', 'titan', 'uranus', 'neptune'];

function num(v, digits = 1) { return v.toLocaleString(getLanguage(), { maximumFractionDigits: v >= 100 ? 0 : digits }); }
/** Zahl mit zwei bis drei gültigen Stellen, große Werte in Worten (Mio., Mrd. …). */
function big(v) {
  if (v >= 1e15) return `${num(v / 1e15, 1)} ${t('big15')}`;
  if (v >= 1e12) return `${num(v / 1e12, 1)} ${t('big12')}`;
  if (v >= 1e9) return `${num(v / 1e9, 1)} ${t('big9')}`;
  if (v >= 1e6) return `${num(v / 1e6, 1)} ${t('big6')}`;
  if (v >= 10) return num(v, v >= 100 ? 0 : 1);
  if (v >= 0.01) return v.toLocaleString(getLanguage(), { maximumFractionDigits: 2 });
  return v > 0 ? v.toLocaleString(getLanguage(), { maximumSignificantDigits: 2 }) : '0';
}

export function formatCosmicDistance(m) {
  if (m < 1e9) return `${num(m / 1000, 0)} km`;
  if (m < 0.2 * AU) return `${num(m / 1e9, 1)} ${t('unitMioKm')}`;
  if (m < 0.05 * LY) return `${num(m / AU, 2)} ${t('unitAU')}`;
  if (m < 1e3 * LY) return `${num(m / LY, 1)} ${t('unitLY')}`;
  if (m < 1e6 * LY) return `${num(m / LY / 1e3, 1)} ${t('unitKLY')}`;
  if (m < 1e9 * LY) return `${num(m / LY / 1e6, 1)} ${t('unitMLY')}`;
  return `${num(m / LY / 1e9, 1)} ${t('unitGLY')}`;
}

function lightTime(m) {
  const s = m / C_LIGHT;
  if (s < 90) return `${num(s, 1)} s`;
  if (s < 5400) return `${num(s / 60, 1)} min`;
  if (s < 172800) return `${num(s / 3600, 1)} h`;
  if (s < 3.156e7 * 2) return `${num(s / 86400, 0)} ${t('unitDays')}`;
  return formatCosmicDistance(m).replace(t('unitLY'), t('unitYears')).replace(t('unitKLY'), t('unitKYears')).replace(t('unitMLY'), t('unitMYears')).replace(t('unitGLY'), t('unitGYears'));
}

/** Tempo in km/s (oder m/s) und als Vielfaches der Lichtgeschwindigkeit. */
export function formatSpeed(v) {
  const kms = v < 950 ? `${num(v, 0)} ${t('unitMS')}` : `${big(v / 1000)} ${t('unitKmS')}`;
  return { kms, c: `${big(v / C_LIGHT)} c`, ly: v > 0.05 * LY ? `${big(v / LY)} ${t('unitLyS')}` : '' };
}
function duration(s) {
  if (!(s >= 0) || s > 3.156e7 * 1e4) return '';
  if (s < 90) return `${Math.max(1, Math.round(s))} ${t('unitSec')}`;
  if (s < 5400) return `${num(s / 60, 0)} ${t('unitMin')}`;
  if (s < 172800) return `${num(s / 3600, 1)} ${t('unitHour')}`;
  if (s < 3.156e7 * 2) return `${num(s / 86400, 0)} ${t('unitDays')}`;
  return `${num(s / 3.156e7, 0)} ${t('unitYears')}`;
}

export class CosmosUI {
  constructor(app) {
    this.app = app;
    this.root = $('cosmos');
    this.labelRoot = $('cosmos-labels');
    this.pool = [];
    this._clock = 0;
    const ladder = $('ladder');
    RUNGS.forEach(([key, focus, dist], i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'rung';
      const span = document.createElement('span'); span.dataset.i18n = key; span.textContent = t(key); b.appendChild(span);
      b.setAttribute('aria-label', t(key)); b.dataset.rung = key;
      // im Hochformat weiter weg, damit die Stufe ins Bild passt
      b.addEventListener('click', () => { app.cosmos.goTo(focus, dist * this.portrait(), key); });
      ladder.appendChild(b);
      RUNGS[i].el = b;
    });
    const speeds = $('cosmos-speeds');
    SPEEDS.forEach(([key, value]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.dataset.i18n = key; b.textContent = t(key);
      b.addEventListener('click', () => { app.cosmos.timeScale = value; this._markSpeed(); });
      speeds.appendChild(b);
    });
    this.speedButtons = [...speeds.children];
    $('btn-cosmos-back').addEventListener('click', () => app.leaveCosmos());
    this.labelRoot.addEventListener('click', (e) => {
      const key = e.target.closest('[data-key]')?.dataset.key;
      if (!key || !BODIES[key]) return;
      const c = app.cosmos;
      if (c.mode === 'flight') { c.flyTo(key); this._closeList(); }
      else c.goTo(key, Math.max(BODIES[key].r * 5, c.distance > BODIES[key].r * 400 ? BODIES[key].r * 6 : c.distance));
    });

    // Karte ↔ Flug
    this.modeButtons = [...$('cosmos-mode').querySelectorAll('button')];
    for (const b of this.modeButtons) b.addEventListener('click', () => app.setCosmosMode(b.dataset.mode));

    // Tempoleiste: Finger oder Maus setzt das Reisetempo direkt (unten 1 m/s, oben das Höchste)
    const warp = this.warp = $('warp');
    let held = false;
    const setFrom = (e) => {
      const r = warp.querySelector('.warp-track').getBoundingClientRect();
      const k = Math.max(0, Math.min(1, (r.bottom - e.clientY) / r.height));
      app.cosmos.flight.speedLog = SPEED_MIN + k * (SPEED_MAX - SPEED_MIN);
      this._clock = 1;
    };
    warp.addEventListener('pointerdown', (e) => { held = true; warp.classList.add('is-active'); try { warp.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ } setFrom(e); e.preventDefault(); });
    warp.addEventListener('pointermove', (e) => { if (held) setFrom(e); });
    const end = () => { held = false; warp.classList.remove('is-active'); };
    warp.addEventListener('pointerup', end); warp.addEventListener('pointercancel', end);
    warp.tabIndex = 0;
    warp.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowUp' ? 0.25 : e.key === 'ArrowDown' ? -0.25 : 0;
      if (d) { const f = app.cosmos.flight; f.speedLog = Math.max(SPEED_MIN, Math.min(SPEED_MAX, f.speedLog + d)); e.preventDefault(); e.stopPropagation(); }
    });
    $('warp-c').style.bottom = `${((Math.log10(C_LIGHT) - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) * 100}%`;

    // Ziel wählen
    this.list = $('flyto-list');
    for (const key of DESTINATIONS) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.key = key; b.setAttribute('role', 'menuitem');
      const dot = document.createElement('i'); dot.style.background = BODIES[key].a;
      const name = document.createElement('span'); const dist = document.createElement('small');
      b.append(dot, name, dist);
      b.addEventListener('click', () => { app.cosmos.flyTo(key); this._closeList(); });
      this.list.appendChild(b);
    }
    $('btn-flyto').addEventListener('click', () => {
      const f = app.cosmos.flight;
      if (f.auto) { f.cancelAuto(); return; }
      this.list.hidden ? this._openList() : this._closeList();
    });
    $('btn-cosmos-land').addEventListener('click', () => { if (this._landPlace) app.landFromCosmos(this._landPlace); });
  }

  portrait() { const a = this.app.engine.width / this.app.engine.height; return Math.max(1, Math.min(2.3, 1.05 / a)); }

  retranslate() {
    for (const el of this.root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of this.root.querySelectorAll('[data-rung]')) el.setAttribute('aria-label', t(el.dataset.rung));
    for (const el of this.root.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
    this._landThere = null; this._srcSig = null;        // Knopf und Herkunftszeile beim nächsten Bild neu setzen
  }

  _markSpeed() { SPEEDS.forEach(([, v], i) => this.speedButtons[i].classList.toggle('is-on', v === this.app.cosmos.timeScale)); }

  _openList() {
    const c = this.app.cosmos, P = c.flight.pos([0, 0, 0]), lang = getLanguage();
    for (const b of this.list.children) {
      const key = b.dataset.key, p = c.pos[key];
      b.children[1].textContent = lang === 'en' ? BODIES[key].en : BODIES[key].de;
      b.children[2].textContent = formatCosmicDistance(Math.max(0, Math.hypot(p[0] - P[0], p[1] - P[1], p[2] - P[2]) - BODIES[key].r));
      b.classList.toggle('is-on', key === c.flight.target);
    }
    this.list.hidden = false;
  }
  _closeList() { this.list.hidden = true; }

  show(on) {
    this.root.hidden = !on;
    if (on) { this.retranslate(); this._markSpeed(); this._clock = 1; this.syncMode(); }
    else { for (const el of this.pool) el.hidden = true; this._lendStick(false); delete document.body.dataset.cosmos; }
  }

  /** Anzeige an die Betriebsart anpassen (nach jedem Wechsel). */
  syncMode() {
    const flight = this.app.cosmos.mode === 'flight';
    document.body.dataset.cosmos = flight ? 'flight' : 'map';
    for (const b of this.modeButtons) b.classList.toggle('is-on', (b.dataset.mode === 'flight') === flight);
    this.warp.hidden = !flight; $('flight-card').hidden = !flight;
    if (!flight) { this._closeList(); $('cosmos-land').hidden = true; }
    this._lendStick(flight);
    this._clock = 1;
  }

  /** Der Bewegungs-Stick gehört zur Welt-Anzeige; im Flug wird er hierher geliehen, damit man ihn sieht. */
  _lendStick(on) {
    const stick = this.app.input?.stickEl, home = $('hud');
    if (!stick || !home) return;
    const target = on ? this.root : home;
    if (stick.parentElement !== target) target.appendChild(stick);
  }

  /** Kurzer Zwischentitel im Flug (Anzugwechsel, Umlaufbahn erreicht). */
  banner(title, sub = '', ms = 3600) {
    const el = $('cosmos-banner');
    el.textContent = title;
    if (sub) { const s = document.createElement('small'); s.textContent = sub; el.appendChild(s); }
    el.classList.remove('is-leaving'); el.hidden = false;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => { el.classList.add('is-leaving'); this._bannerTimer = setTimeout(() => { el.hidden = true; }, 1250); }, ms);
  }

  frame(dt) {
    const c = this.app.cosmos, flight = c.mode === 'flight', fl = c.flight;
    // Namen
    const used = [];
    let n = 0;
    for (const l of c.labels) {
      if (n >= 16) break;
      if (used.some((u) => Math.abs(u.x - l.x) < 74 && Math.abs(u.y - l.y) < 22)) continue;
      used.push(l);
      let el = this.pool[n];
      if (!el) { el = document.createElement('div'); el.className = 'wl cosmic'; this.labelRoot.appendChild(el); this.pool.push(el); }
      if (el._name !== l.name) { el.textContent = l.name; el._name = l.name; }
      if (l.key) el.dataset.key = l.key; else delete el.dataset.key;
      el.classList.toggle('is-body', !!l.key);
      el.classList.toggle('is-target', flight && !!l.key && l.key === (fl.auto?.key || fl.target));
      el.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px) translate(-50%, -100%)`;
      el.hidden = false;
      n++;
    }
    for (let i = n; i < this.pool.length; i++) this.pool[i].hidden = true;

    if (flight) {
      // jedes Bild: Leiste (gewähltes Tempo = Knopf, tatsächliches = Füllung)
      const span = SPEED_MAX - SPEED_MIN, k = (fl.speedLog - SPEED_MIN) / span;
      $('warp-knob').style.bottom = `${(k * 100).toFixed(2)}%`;
      $('warp-fill').style.height = `${(Math.max(0, Math.min(1, (Math.log10(Math.max(fl.speed, 1)) - SPEED_MIN) / span)) * 100).toFixed(2)}%`;
    }

    // Anzeige: ein paar Mal pro Sekunde genügt
    this._clock += dt;
    if (this._clock < 0.2) return;
    this._clock = 0;
    const lang = getLanguage(), name = (key) => (lang === 'en' ? BODIES[key].en : BODIES[key].de);
    let bodyKey = null;
    const d = c.distanceFromEarth();
    if (flight) {
      const near = fl.home, nb = BODIES[near.key];           // bei wem man ist (nicht bloß die nächste Oberfläche)
      const close = near.alt < nb.r * 60;
      bodyKey = close ? near.key : null;
      const far = Math.hypot(...fl.pos([0, 0, 0]));
      const region = far < 2.4e11 ? 'rungInner' : far < 8e12 ? 'rungOuter' : far < 3e19 ? 'rungStars' : far < 1.2e21 ? 'rungGalaxy' : far < 4e22 ? 'rungGroup' : far < 6e24 ? 'rungClusters' : 'rungUniverse';
      $('cosmos-title').textContent = close ? name(near.key) : t(region);
      $('cosmos-sub').textContent = close && near.alt < nb.r * 20 ? `${t('altitude')} ${formatCosmicDistance(Math.max(near.alt, 0))}` : d > R_UNIVERSE * 0.98 ? t('edgeDistance') : `${formatCosmicDistance(d)} ${t('fromEarth')}`;
      const sp = formatSpeed(fl.speed), ftl = fl.speed > C_LIGHT * 1.0005;
      $('cosmos-light').textContent = `${sp.kms} · ${sp.c}${sp.ly ? `\n${sp.ly}` : ''}${ftl ? `\n${t('ftlNote')}` : ''}`;
      // Leiste: gewähltes Tempo in Worten; gestrichelt, wenn die Nähe eines Körpers bremst
      const set = formatSpeed(Math.pow(10, fl.speedLog));
      $('warp-read').textContent = fl.speedLog > Math.log10(C_LIGHT) - 0.3 ? set.c : set.kms;
      const limited = !fl.auto && Math.pow(10, fl.speedLog) > fl.limit * 1.02;
      this.warp.classList.toggle('is-limited', limited);
      this.warp.setAttribute('aria-valuetext', `${set.kms}, ${set.c}`);
      // Ziel
      const info = fl.targetInfo(), go = $('btn-flyto');
      if (info) {
        $('flight-target').textContent = `${t('flyTarget')}: ${name(info.key)}`;
        const eta = info.eta != null ? duration(info.eta) : '';
        $('flight-meta').textContent = [formatCosmicDistance(info.dist), `${t('lightShort')} ${lightTime(info.dist)}`, eta ? `${t('flyArrive')} ${eta}` : ''].filter(Boolean).join(' · ');
      } else { $('flight-target').textContent = t('flyTarget'); $('flight-meta').textContent = limited ? t('speedLimited', { name: name(fl.near.key) }) : '–'; }
      go.textContent = fl.auto ? t('flyStop') : t('flyTo'); go.classList.toggle('is-on', !!fl.auto);
      if (!this.list.hidden && fl.auto) this._closeList();
      this._landing(c, fl);
    } else {
      const D = c.distance, lg = Math.log(D / this.portrait());
      let best = 0;
      RUNGS.forEach(([, , dist], i) => { if (Math.abs(Math.log(dist) - lg) < Math.abs(Math.log(RUNGS[best][2]) - lg)) best = i; });
      RUNGS.forEach((r, i) => r.el.classList.toggle('is-on', i === best));
      // nah an einem Himmelskörper trägt die Ansicht seinen Namen
      const body = BODIES[c.focus];
      if (body && D < body.r * 90) bodyKey = c.focus;
      $('cosmos-title').textContent = bodyKey ? name(bodyKey) : t(RUNGS[best][0]);
      if (d > R_UNIVERSE * 0.98) {
        // weiter als bis hierher reicht kein Blick: der Rand des Beobachtbaren
        $('cosmos-sub').textContent = t('edgeDistance');
        $('cosmos-light').textContent = t('oldestLight');
      } else {
        $('cosmos-sub').textContent = `${formatCosmicDistance(d)} ${t('fromEarth')}`;
        // jenseits von rund einer Milliarde Lichtjahren dehnt sich der Raum merklich: Abstand und Lichtlaufzeit gehen auseinander
        $('cosmos-light').textContent = d > 1e9 * LY ? t('todayDistance') : `${t('lightTakes')} ${lightTime(d)}`;
      }
    }
    const date = new Date(c.time);
    $('cosmos-date').textContent = date.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }) + (c.timeScale < 86400 ? ' · ' + date.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) : '');

    // Herkunft des Bildes: Aufnahme oder Rekonstruktion – oder ehrlich: nur erzeugt
    const src = $('cosmos-source');
    let html = null;
    if (bodyKey) {
      const cr = c.credit(bodyKey), real = bodyKey === 'earth' ? c.earth.real : c.bodies[bodyKey]?.real;
      if (cr && real) html = [t(cr.origin === 'mosaic' ? 'originMosaic' : cr.origin === 'reconstruction' ? 'originReconstruction' : 'originData'), cr.text];
      else html = [t('originGenerated'), ''];
    } else if (c.sky.panorama.visible && c.sky.uniforms.uGain.value > 0.3) html = ['', t('skyCredit')];
    const sig = html ? html.join('|') : '';
    if (sig !== this._srcSig) {
      this._srcSig = sig; src.textContent = '';
      if (html) { if (html[0]) { const b = document.createElement('b'); b.textContent = html[0]; src.append(b, html[1] ? ' · ' : ''); } src.append(html[1]); }
      src.hidden = !html;
    }
  }

  /** Über der Erde: den Ort unter dem Raumfahrer zum Landen anbieten (in der Vorschau nur mitgelieferte Orte). */
  _landing(c, fl) {
    const card = $('cosmos-land');
    const show = fl.near.key === 'earth' && fl.near.alt < 2.6e6 && !fl.auto && !fl.script && !fl.locked;
    if (!show) { card.hidden = true; this._landPlace = null; return; }
    const p = c.earthPointBelow(fl.pos([0, 0, 0])), lang = getLanguage();
    let place = { lat: p.lat, lon: p.lon, name: null, detail: '' }, label, meta;
    const pack = this.app.service.packAt?.(p.lat, p.lon), firstPack = this.app.service.packs?.[0];
    if (host.embedded && !pack && firstPack) {
      place = { lat: firstPack.center[0], lon: firstPack.center[1], name: firstPack.name, detail: t('bundled') };
      label = firstPack.name; meta = t('landOnly', { name: firstPack.name });
    } else {
      const near = nearestAtlasPlace(p.lat, p.lon, 90000);
      if (pack) { place.name = pack.name; label = pack.name; }
      else if (near) { const nm = placeName(near.place, lang); label = near.distance < 12000 ? nm : `${t('near')} ${nm}`; if (near.distance < 12000) place.name = nm; place.detail = near.place.land; }
      else label = formatCoords(p.lat, p.lon);
      meta = [label === formatCoords(p.lat, p.lon) ? '' : formatCoords(p.lat, p.lon), `${t('altitude')} ${formatCosmicDistance(Math.max(p.alt, 0))}`].filter(Boolean).join(' · ');
    }
    $('cosmos-land-name').textContent = label; $('cosmos-land-meta').textContent = meta;
    // liegt der angebotene Ort nicht unter einem (Vorschau), heißt der Knopf auch nicht „Hier“
    const there = host.embedded && !pack && !!firstPack;
    if (there !== this._landThere) { this._landThere = there; $('btn-cosmos-land').textContent = t(there ? 'landThere' : 'land'); }
    this._landPlace = place; card.hidden = false;
  }

  /** Hinweis beim ersten Flug. */
  hintFlight() {
    const s = this.app.settings;
    if (s.hints?.flight) return;
    toast(t(matchMedia('(pointer: coarse)').matches ? 'flightHint' : 'flightHintDesktop'), 6000);
    s.hints = { ...(s.hints || {}), flight: 1 }; this.app.saveSettings();
  }
}
