// HUD in der Welt: Ort, Ortszeit, Sonnenstand, Wetter, Straßenname,
// Höhenleiste, Handlungen. Liest nur – alle Wirkung geht über die App.
//
// Der große Knopf trägt den Namen dessen, was er hier tut (gameplay/player.js): springen, landen – und überall, wo Wasser unter oder vor
// einem liegt, tauchen. Damit man das findet, ohne es gesagt zu bekommen, tritt er dann auch aus der ruhigen Anzeige hervor.

import { t, formatCoords, extendStrings, getLanguage } from './i18n.js';
import { toast, setSkyTint } from './feedback.js';
import { atmo } from '../render/atmosphere.js';
import { ORBIT_ALTITUDE } from '../gameplay/player.js';
import { bus } from '../core/events.js';

const $ = (id) => document.getElementById(id);

// Geflogen wird mit dem Jetpack: die Texte dazu (überschreiben die aus der Zeit des Segels)
extendStrings({
  de: {
    openWing: 'Jetpack', landNow: 'Landen', keepFlying: 'Weiter\u00adfliegen', surface: 'Auf\u00adtauchen', dive: 'Tauchen', liftOff: 'Abheben',
    hintRail: 'Die Höhenleiste rechts nach oben schieben: Das Jetpack hebt ab.',
    hintOrbit: 'Ganz oben auf der Leiste wartet der Orbit.',
    hintDive: 'Hier ist Wasser: „Tauchen“ bringt dich hinab. Du kannst auch einfach hineinlaufen.',
    hintUnder: 'Unter Wasser schwimmst du dorthin, wohin du schaust. „Auftauchen“ bringt dich hinauf, ans Ufer gehst du zu Fuß.',
    hintFly: 'Loslassen heißt schweben. Stick: fliegen. Am Anschlag zündet der Nachbrenner.',
    hintMoveDesktop: 'W A S D: gehen. Ziehen: umsehen. Leertaste: springen, in der Luft das Jetpack zünden. E und Q: steigen und sinken.',
    statsGlide: 'im Flug', speedUnit: 'km/h',
    hintEye: 'Ganz heranzoomen und weiterziehen: Du siehst mit den Augen deiner Figur.',
  },
  en: {
    openWing: 'Jetpack', landNow: 'Land', keepFlying: 'Keep flying', surface: 'Surface', dive: 'Dive', liftOff: 'Lift off',
    hintRail: 'Slide the altitude rail on the right upward: the jetpack lifts off.',
    hintOrbit: 'The top of the rail leads back to orbit.',
    hintDive: 'There is water here: “Dive” takes you down. You can also just walk in.',
    hintUnder: 'Under water you swim where you look. “Surface” takes you up, and you walk out at any shore.',
    hintFly: 'Let go to hover. Stick to fly. Push it all the way for the afterburner.',
    hintMoveDesktop: 'W A S D to walk. Drag to look. Space to jump, and to fire the jetpack in mid-air. E and Q to rise and sink.',
    statsGlide: 'in flight', speedUnit: 'km/h',
    hintEye: 'Zoom all the way in and keep going: you see through your character\u2019s eyes.',
  },
});

export class Hud {
  constructor(app) {
    this.app = app;
    this.root = $('hud');
    this._slow = 0; this._labelClock = 0;
    this._street = null; this._streetShown = 0;
    this._hints = [];
    this._hintTimer = 0;
    this._worldLabels = [];
    // Tempo-Anzeige unter der Höhe (entsteht hier, das Markup bleibt unberührt)
    this.speedEl = document.createElement('span');
    this.speedEl.id = 'spd-read'; this.speedEl.className = 'spd-read';
    $('rail').append(this.speedEl);

    $('btn-jump').addEventListener('pointerdown', (e) => { e.preventDefault(); app.input.pressJump(); app.input._gesture(); });
    $('btn-orbit').addEventListener('click', () => app.returnToOrbit());
    $('btn-menu').addEventListener('click', () => app.ui.menu.open());
    $('credit').addEventListener('click', () => app.ui.menu.open('about'));
    $('btn-photo').addEventListener('click', () => app.takePostcard());

    // Licht setzen
    const sheet = $('lantern-sheet');
    $('btn-lantern').addEventListener('click', () => { sheet.hidden = false; app.input.setMode('none'); setTimeout(() => $('lantern-note').focus(), 60); });
    const close = () => { sheet.hidden = true; $('lantern-note').value = ''; $('lantern-note').blur(); app.input.setMode('world'); };
    $('lantern-cancel').addEventListener('click', close);
    sheet.addEventListener('submit', (e) => {
      e.preventDefault();
      app.lanterns.place(app.player, $('lantern-note').value.trim());
      close();
      toast(t('lanternPlaced'));
    });

    const stil = document.createElement('style'); stil.textContent = '#hud .jump.is-tauch { opacity: 1; border-color: #7fe3e6; color: #d9fbfb; background: color-mix(in srgb, #0b7f95 58%, rgba(8, 30, 44, 0.62)); box-shadow: 0 0 0 5px rgba(127, 227, 230, 0.12); }'; document.head.append(stil);
    bus.on('player:mode', (mode) => this._modeChanged(mode));
    bus.on('player:dive', (down) => { if (down) this._gleich('hintUnder', 2200); });
    bus.on('player:platsch', () => { if (!app.player.under) app.sound.splash(true); });
    bus.on('weather', () => { this._slow = 1; });
  }

  show(on) {
    this.root.hidden = !on;
    if (!on) { $('title-card').hidden = true; this.root.classList.remove('has-title'); this.app.ui.labels.clear(); }
  }

  /** Titelkarte bei der Ankunft. */
  title(name, meta) {
    const card = $('title-card');
    $('title-name').textContent = name;
    $('title-meta').textContent = meta;
    card.classList.remove('is-leaving');
    card.hidden = false;
    this.root.classList.add('has-title');
    clearTimeout(this._titleTimer);
    this._titleTimer = setTimeout(() => {
      card.classList.add('is-leaving');
      this.root.classList.remove('has-title');
      this._titleTimer = setTimeout(() => { card.hidden = true; }, 1700);
    }, 5200);
  }

  /** Hinweise der Reihe nach, jeder nur beim ersten Mal. */
  queueHint(key, delay = 0) {
    if (document.body.dataset.auftakt) return;      // während des Auftakts wird nichts erklärt
    if (this.app.settings.hints?.[key] || this._hints.some((h) => h.key === key)) return;
    this._hints.push({ key, at: performance.now() + delay });
  }

  /** Ein Hinweis, der jetzt passt und nicht warten soll, bis die anderen an der Reihe waren */
  _gleich(key, delay = 0) { const n = this._hints.length; this.queueHint(key, delay); if (this._hints.length > n) this._hints.unshift(this._hints.pop()); }

  _showHint(key) {
    const el = $('hint');
    this.app.settings.hints = { ...(this.app.settings.hints || {}), [key]: 1 };
    this.app.saveSettings();
    this._hintUntil = performance.now() + 6500;
    // Auf dem Telefon im Hochformat läge der Hinweis über „Landen“ und der Kamera: dort steht er oben
    if (matchMedia('(pointer: coarse) and (orientation: portrait)').matches) { toast(t(key), 6500); return; }
    el.textContent = t(key);
    el.hidden = false;
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { el.hidden = true; }, 6500);
  }

  _modeChanged(mode) {
    this._mode = null;
    if (mode === 'glide') { this.queueHint('hintFly', 2500); this.queueHint('hintOrbit', 16000); }
    if (mode === 'walk') this.queueHint('hintEye', 24000);
  }

  update(dt) {
    const app = this.app, player = app.player, env = app.world.env;
    this._slow -= dt; this._labelClock -= dt;

    // ── jedes Bild: Höhenmarke
    const frac = Math.min(1, Math.log10(1 + player.agl) / Math.log10(1 + ORBIT_ALTITUDE));
    $('alt-mark').style.bottom = `${(frac * 100).toFixed(1)}%`;
    $('btn-jump').classList.toggle('is-landing', player.landing);
    const label = player.under ? 'surface' : player.tauchbar ? 'dive' : player.mode === 'walk' ? 'jump' : player.mode === 'swim' ? 'liftOff' : player.mode === 'air' ? 'openWing' : player.landing ? 'keepFlying' : 'landNow';
    if (this._mode !== label) { this._mode = label; $('jump-label').textContent = t(label); $('btn-jump').classList.toggle('is-tauch', label === 'dive'); if (label === 'dive') this._gleich('hintDive', 500); }
    this.root.classList.toggle('is-boost', !!player.boost);

    const B = document.body.dataset; if (!B.klein && !B.gespuer && this._hints.length && performance.now() > this._hints[0].at && performance.now() > (this._hintUntil || 0)) this._showHint(this._hints.shift().key);

    // ── einige Male pro Sekunde: Texte
    if (this._slow <= 0) {
      this._slow = 0.25;
      const agl = player.agl;
      $('alt-read').textContent = player.under ? `−${Math.round(player.depth)} m` : agl < 1000 ? `${Math.round(agl)} m` : `${(agl / 1000).toFixed(1).replace('.', getLanguage() === 'de' ? ',' : '.')} km`;
      const kmh = Math.hypot(player.speed, player.mode === 'walk' ? 0 : player.vel.y) * 3.6;
      this.speedEl.textContent = kmh >= 1.5 ? `${Math.round(kmh)} ${t('speedUnit')}` : '';
      const time = env.localTime();
      $('local-time').textContent = time.text;
      const w = env.weather;
      $('weather').textContent = w.staged ? `${t('wx_' + w.kind)} · ${t('staged')}` : w.known ? `${Math.round(w.temperature)}°  ${t('wx_' + w.kind)}` : '';

      // Sonnenuhr: Position auf dem Tagesbogen nach Ortszeit, Höhe nach Sonnenstand
      const dayFrac = (time.h + time.m / 60) / 24;
      const ang = Math.PI * (1 - Math.min(1, Math.max(0, (dayFrac - 0.25) / 0.5)));
      const up = env.state.sunAlt > -0.8;
      const dot = $('sun-dot');
      if (up) { dot.setAttribute('cx', (22 + Math.cos(ang) * 18).toFixed(1)); dot.setAttribute('cy', (18 - Math.sin(ang) * 16 * Math.min(1, 0.25 + env.state.sunAlt / 50)).toFixed(1)); }
      else { dot.setAttribute('cx', dayFrac < 0.5 ? '6' : '38'); dot.setAttribute('cy', '22.5'); }
      dot.classList.toggle('is-down', !up);

      setSkyTint(atmo.uFogColor.value);

      // Wo bin ich? Viertel, Ort, Straße aus den Kartendaten
      const place = app.world.labels.placeAt(player.pos.x, player.pos.z);
      const visit = app.journal.current;
      const eigen = app.world.own?.infinityName ? place.town : null, primary = eigen || (visit?.named ? visit.name : null) || (place.town || place.local || app.arrivalName || null);
      if (!eigen && (place.town || place.local)) app.journal.nameCurrent(place.town || place.local, place.town && place.local ? place.local : '');
      const geo = app.world.toGeo(player.pos.x, player.pos.z, {});
      $('place-name').textContent = primary || formatCoords(geo.lat, geo.lon);
      const sub = place.local && place.local !== primary ? place.local : place.town && place.town !== primary ? place.town : '';
      $('place-sub').textContent = sub;

      const street = !player.under && (player.mode === 'walk' || agl < 25) ? app.world.labels.streetAt(player.pos.x, player.pos.z) : null;
      const el = $('street');
      if (street !== this._street) {
        this._street = street;
        if (street) { el.textContent = street; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
        else el.hidden = true;
      }

      const peers = app.avatars.remotes.size;
      $('peers').hidden = peers === 0;
      if (peers) $('peers').textContent = t('peersHere', { n: peers });
    }

    // ── zweimal pro Sekunde: welche Beschriftungen schweben
    if (this._labelClock <= 0) {
      this._labelClock = 0.5;
      const agl = player.agl, x = player.pos.x, z = player.pos.z;
      const max = app.engine.tier.labels;
      // Unter Wasser stehen keine Orte und Berge im Blick, dafür die Namen der Wesen am Grund
      const near = player.under && !app.world.own ? (app.world.seabed.flora?.nearby(x, z, 45, 2) || []).map((b) => ({ kind: 'poi', name: b.k.a.name, x: b.x, y: b.y + 0.3, z: b.z })) : app.world.labels.nearby(x, z, {
        pois: agl < 120 ? max : 0, poiRange: 170,
        places: agl > 60 ? 4 : 2, placeRange: 1500 + agl * 6,
        towns: agl > 250 ? 5 : 0, townRange: 45000,
        peaks: 4, peakRange: 12000 + agl * 20,
      });
      const col = app.world.collision, list = [];
      for (const n of near) {
        const ground = app.world.ground(n.x, n.z);
        let y, range;
        if (n.y !== undefined) { y = n.y; range = 90; }
        else if (n.kind === 'poi') { const roof = col.roofAt(n.x, n.z, Infinity); y = Math.max(ground, roof) + 3.5; range = 190; }
        else if (n.kind === 'peak') { y = Math.max(ground, n.ele || 0) + 30; range = 60000; }
        else if (n.kind === 'town') { y = ground + 260; range = 60000; }
        else { y = ground + 70 + agl * 0.1; range = 5000 + agl * 8; }
        list.push({ key: n.kind + ':' + n.name, cls: n.kind, text: n.name, sub: n.kind === 'peak' && n.ele ? `${Math.round(n.ele)} m` : null, x: n.x, y, z: n.z, range });
      }
      for (const l of app.lanterns.labelsNear(x, z)) if (l.note) list.push({ key: 'l:' + l.id, cls: 'note', text: l.note, x: l.x, y: l.y, z: l.z, range: 80 });
      for (const r of app.avatars.remoteLabels()) list.push({ key: 'p:' + r.id, cls: 'peer', text: r.name, x: r.x, y: r.y, z: r.z, range: 400 });
      this._worldLabels = list;
      app.ui.labels.set(list); app.ui.labels.meide('#hud .place-name, #hud .place-sub, #hud .top-right, #rail');
    }
    // Bewegliche Ziele (andere Wanderer) folgen jedes Bild
    for (const r of app.avatars.remoteLabels()) {
      const item = this._worldLabels.find((l) => l.key === 'p:' + r.id);
      if (item) { item.x = r.x; item.y = r.y; item.z = r.z; }
    }
    app.ui.labels.place(app.engine.camera);
  }
}
