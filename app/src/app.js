// TerraApp – die Kompositionswurzel. Hier (und nur hier) werden die Module
// miteinander verdrahtet, und hier lebt der Ablauf:
//   Orbit  →  Abtauchen  →  Laden  →  Welt  →  zurück in den Orbit
// Jedes Modul darunter kennt nur seine eigene Aufgabe.

import * as THREE from '../vendor/three.min.js';
import { zeit } from './core/zeitkonto.js';
import { CONFIG, applyConfigOverrides } from './config.js';
import { bus } from './core/events.js';
import { Store } from './core/store.js';
import { CrashGuard, LoadWatch } from './core/guard.js';
import { Mitlauf } from './core/geraetebericht.js';
import { sunAltitudeDeg, sunPosition } from './geo/astro.js';
import { TileService } from './data/tile-service.js';
import { Engine } from './render/engine.js';
import { setMaterialQuality } from './render/materials.js';
import { forceStyle } from './data/build/styles.js';
import { Traffic } from './life/traffic.js';
import { Pedestrians } from './life/pedestrians.js';
import { installFeatures } from './features.js';
import { Cosmos } from './cosmos/cosmos.js';
import { startAscent, startReentry } from './cosmos/ascent.js';
import { CosmosUI } from './ui/cosmos-ui.js';
import { Globe } from './render/globe.js';
import { Precipitation } from './render/precipitation.js';
import { composePostcard } from './render/postcard.js';
import { World } from './world/world.js';
import { PlanetBelow } from './world/planet-below.js';
import { Dive } from './world/dive.js';
import { Knobs } from './core/knobs.js';
import { atmo } from './render/atmosphere.js';
import { farRing } from './render/materials/far.js';
import { Player, CLIMB_RATE, ORBIT_ALTITUDE, HANDOVER_ALTITUDE } from './gameplay/player.js';
import { CameraRig } from './gameplay/camera-rig.js';
import { Journal } from './gameplay/journal.js';
import { Traces } from './gameplay/traces.js';
import { Lanterns } from './gameplay/lanterns.js';
import { AvatarSystem } from './avatar/avatars.js';
import { DEFAULT_LOOK } from './avatar/model.js';
import { PresenceHub, BroadcastTransport, RoomTransport } from './net/presence.js';
import { Input } from './input/input.js';
import { Soundscape } from './audio/soundscape.js';
import { host } from './platform/host.js';
import { t, setLanguage, detectLanguage, getLanguage, formatCoords } from './ui/i18n.js';
import { toast, veil } from './ui/feedback.js';
import { LabelLayer } from './ui/labels-layer.js';
import { OrbitUI } from './ui/orbit-ui.js';
import { Hud } from './ui/hud.js';
import { Immersion } from './ui/immersion.js';
import { Menu } from './ui/menu.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Schleierfarbe passend zum Himmel am Zielort. */
function skyHexFor(altDeg) {
  if (altDeg < -10) return '#16233f';
  if (altDeg < -3) return '#3f558f';
  if (altDeg < 4) return '#c69a8c';
  if (altDeg < 10) return '#b7c3cf';
  return '#8db9de';
}

export class TerraApp {
  constructor() {
    this.state = 'boot';
    this.settings = null;
    this.autopilot = null;
    this.arrivalName = null;
    this._focus = new THREE.Vector3();
    this._last = 0;
    this._distMark = { walk: 0, glide: 0 };
    this._saveClock = 0;
    this._noDataWarned = false;
  }

  async start() {
    applyConfigOverrides();
    const params = new URLSearchParams(location.search);
    this.testMode = params.has('test');

    this.store = await Store.open();
    this.settings = { quality: 'auto', sound: true, liveWeather: true, lang: detectLanguage(), look: { ...DEFAULT_LOOK }, hints: {}, ...(await this.store.get('settings', {})) };
    if (params.get('lang')) this.settings.lang = params.get('lang');
    // Fassung 8 bringt eine neue Hauptfigur. Wer noch die alte Vorgabe gespeichert hat, bekommt sie einmal
    // vorgeschlagen (umgestellt); die Wahl im Menü bleibt danach unangetastet.
    // Fassung 9 ebenso: Wer bei einer früheren Vorgabe (Mara, Lia) geblieben ist, bekommt einmal die neue Hauptfigur.
    if ((this.settings.lookRev || 0) < 9) { if (['human-f1', 'human-f3'].includes(this.settings.look?.figure)) this.settings.look = { ...this.settings.look, figure: DEFAULT_LOOK.figure }; this.settings.lookRev = 9; }
    if (params.get('fig')) this.settings.look = { ...this.settings.look, figure: params.get('fig') };
    // Prüfhilfe: ?style=na|ea|med|… zeigt den Baustil einer anderen Weltregion am selben Ort (alle Regionen: data/build/styles.js)
    if (params.get('style')) forceStyle(params.get('style'));
    setLanguage(this.settings.lang);
    $('veil-meta').textContent = t('tagline');

    this.engine = new Engine($('view'));
    // Absturzschutz: Ist die letzte Sitzung mitten im Bild abgebrochen, geht es am selben Ort weiter und TERRA spart, was man nicht sieht (core/guard.js).
    // Die gewählte Stufe bleibt: Ein schlechteres Bild hat noch keinen Absturz verhindert
    this.guard = new CrashGuard(!this.testMode && !params.get('q'), CONFIG.version); this.mitlauf = new Mitlauf();
    this.engine.setQuality(params.get('q') || this.settings.quality, this.guard.vorsicht > 1);
    this.loadWatch = new LoadWatch();
    this.guard.run(this.engine.level);
    // Wann die Seite zuletzt in den Vordergrund kam – für _gfxLost()
    this._shownAt = 0;
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this._shownAt = performance.now(); });
    setMaterialQuality(this.engine.tier.pbr);
    // Test-Hilfe: ?rings=0,0 lädt nur die Kachel unter den Füßen (schnelle Prüfungen)
    if (params.get('rings')) { const [full, lite] = params.get('rings').split(',').map(Number); this.engine.tier = { ...this.engine.tier, fullRing: full || 0, liteRing: lite || 0 }; }

    this.service = new TileService();
    await this.service.init({ store: this.store, online: !host.embedded });

    this.world = new World({ engine: this.engine, service: this.service, lang: getLanguage() });
    this.world.env.liveWeather = this.settings.liveWeather && !host.embedded;
    this.player = new Player(this.world);
    this.traffic = new Traffic({ scene: this.engine.scene, world: this.world, engine: this.engine });
    this.people = new Pedestrians({ scene: this.engine.scene, world: this.world, traffic: this.traffic, engine: this.engine });
    this.rig = new CameraRig(this.engine.camera, this.world);

    bus.on('gestalt', (g) => { this.rig.hoehe = g.hoehe; this.rig.wesen = !!g.wesen; });
    this.presence = new PresenceHub({ id: Math.random().toString(36).slice(2, 12) });
    this.presence.addTransport(new BroadcastTransport());
    if (host.embedded) this.presence.addTransport(new RoomTransport(() => host.capability('room')));
    this.avatars = new AvatarSystem({ scene: this.engine.scene, world: this.world, presence: this.presence });
    this.avatars.setLook(this.settings.look);

    this.journal = await new Journal(this.store).load();
    this.traces = await new Traces({ scene: this.engine.scene, world: this.world, store: this.store, engine: this.engine }).load();
    this.lanterns = await new Lanterns({ scene: this.engine.scene, world: this.world, store: this.store }).load();
    this.precip = new Precipitation(this.engine.scene);

    this.globe = new Globe(this.engine);
    await this.globe.loadLand(new URL('../assets/data/land-50m.json', import.meta.url));
    this.cosmos = new Cosmos({ engine: this.engine, globe: this.globe, lang: getLanguage() });
    this.globe.onLeave = () => this.enterCosmos();
    // Der Sternkatalog dient doppelt: als Nachthimmel am Boden und als Sterne im Raum
    this.engine.sky.loadStars(new URL('../assets/data/stars.json', import.meta.url)).then((cat) => { this.cosmos.setStars(cat); this.globe.setStars(cat); });
    this.globe.setMarkers(this.journal.visits, this.lanterns.items);
    const lastVisit = this.journal.recent(1)[0];
    this.globe.setView(lastVisit ? lastVisit.lat : 28, lastVisit ? lastVisit.lon : -new Date().getTimezoneOffset() / 4);

    this.sound = new Soundscape(); bus.emit('gestalt', { wesen: !!this.avatars.krake, hoehe: this.avatars.hoehe });       // der Klang fragt, wer da unterwegs ist
    this.sound.enabled = this.settings.sound; this.sound.stimmLaut(this.settings.stimme ?? 1); this.sound.gesamt(this.settings.laut ?? 1);

    this.input = new Input({ surface: $('touch'), stick: $('stick'), rail: $('rail') });
    this.input.onFirstGesture = () => this.sound.start();
    for (const type of ['pointerup', 'click', 'keydown']) addEventListener(type, () => this.sound.unlock(), { passive: true });
    this.input.orbit.drag = (dx, dy) => (this.state === 'cosmos' ? this.cosmos.drag(dx, dy) : this.globe.drag(dx, dy));
    this.input.orbit.zoom = (f) => (this.state === 'cosmos' ? this._cosmosZoom(f) : this.globe.dolly(f));
    this.input.orbit.tap = (x, y) => { if (this.state === 'cosmos') return; const p = this.globe.pick(x, y); this.ui.orbit.select(p ? { lat: p.lat, lon: p.lon } : null); };

    this.ui = { labels: new LabelLayer($('labels'), this.engine) };
    this.ui.menu = new Menu(this);
    this.ui.hud = new Hud(this);
    this.ui.orbit = new OrbitUI(this);
    this.ui.cosmos = new CosmosUI(this);
    $('btn-cosmos').addEventListener('click', () => this.enterCosmos());

    bus.on('player:ceiling', () => this.ascend());
    bus.on('gfx:lost', () => this._gfxLost());
    // Die Erdkugel unter der Welt: Sie macht den Horizont rund und den Aufstieg ins All nahtlos.
    this.planet = new PlanetBelow({ engine: this.engine, scene: this.engine.scene, landTexture: this.globe.landTexture });
    const anchorPlanet = () => this.planet.anchor(this.world.frame.lat0, this.world.frame.lon0);
    bus.on('world:enter', anchorPlanet); bus.on('world:reanchor', anchorPlanet);
    this.immersion = new Immersion(this);
    bus.on('player:land', () => host.vibrate(10));
    // Donner kommt mit der Laufzeit des Schalls an; ein naher Einschlag rüttelt an der Kamera.
    bus.on('storm:thunder', (th) => {
      this.sound.thunder(th);
      if (th.distance < 1400) { this.rig.shake(1 - th.distance / 1400); host.vibrate(40); }
    });
    bus.on('player:step', (speed) => this.sound.step(speed, this._surface(), atmo.uWet.value));
    this.sound.bind(this.world, this.traffic);
    // Tauchen: Licht, Blasen und Ton unter der Oberfläche (world/dive.js)
    this.diving = new Dive({ engine: this.engine, scene: this.engine.scene });
    bus.on('player:dive', (down) => { this.diving.splash(); this.sound.splash(down); host.vibrate(12); });
    bus.on('journal:changed', () => this.globe.setMarkers(this.journal.visits, this.lanterns.items));
    bus.on('lanterns:changed', () => this.globe.setMarkers(this.journal.visits, this.lanterns.items));
    this.service.onlineChecked?.then(() => { if (this.state === 'orbit') this.ui.orbit.renderNotice(); });

    this._wirePostcard();
    host.hot.snapshot(() => this.snapshot());

    this.knobs = new Knobs(this);
    // Erweiterungen zuletzt: sie finden eine vollständig verdrahtete App vor (siehe features.js)
    await installFeatures(this);

    this.enterOrbit();
    this._last = performance.now();
    if (!this.testMode) requestAnimationFrame((now) => this._tick(now));
    else this.step(0.016);

    // Nach einem Neuladen der Einbettung dort weitermachen, wo man war.
    const resume = (await host.hot.restore())?.place || this.guard.resume || (params.get('at') ? (() => { const [lat, lon] = params.get('at').split(',').map(Number); return { lat, lon, name: params.get('name') }; })() : null);
    $('veil').classList.remove('is-boot');
    if (this.guard.crashed) setTimeout(() => toast(t('guardSafer'), 6500), 2600);
    if (resume && Number.isFinite(resume.lat) && Number.isFinite(resume.lon)) this.travelTo(resume);
    else {
      // Ohne Netz zeigt die Auswahl gleich auf den mitgelieferten Ort.
      const pack = this.service.packs[0];
      if (host.embedded && pack) this.ui.orbit.select({ lat: pack.center[0], lon: pack.center[1], name: pack.name, detail: t('bundled') }, true);
      await veil.hide();
      if (!this.journal.visits.length && !host.embedded) toast(t('hintGlobe'), 5200);
    }
  }

  // ───────────────────────────────────────────────────────── Zustände ──

  enterOrbit() {
    this.state = 'orbit';
    document.body.dataset.state = 'orbit';
    this.ui.hud.show(false);
    this.ui.orbit.show(true);
    this.input.setMode('orbit');
    document.documentElement.style.setProperty('--sky', '#6f9fd0');
  }

  /** Hinaus: vom Globus stufenlos in den Kosmos (als Karte; der Flug ist einen Tipp entfernt). */
  enterCosmos() {
    if (this.state !== 'orbit') return;
    this.state = 'cosmos';
    document.body.dataset.state = 'cosmos';
    this.cosmos.lang = getLanguage();
    this.cosmos.avatarLook = this.settings.look;
    this.cosmos.enterFromGlobe(this.world.env.now());
    this.ui.orbit.show(false);
    this.ui.cosmos.show(true);
    this.input.setMode('orbit');
    document.documentElement.style.setProperty('--sky', '#05070d');
    // ein noch stehender Hinweis vom Globus („tippe auf einen Ort“) passt hier nicht mehr
    const note = document.getElementById('toast'); if (note) note.hidden = true;
    if (!this.settings.hints.cosmos) { toast(t('cosmosHint'), 4200); this.settings.hints.cosmos = true; this.saveSettings(); }
  }

  /** Im Kosmos zwischen Karte (Übersicht) und Flug (mit dem Raumfahrer) wechseln. */
  setCosmosMode(mode) {
    if (this.state !== 'cosmos' || this.cosmos.flight.script) return;
    this.cosmos.setMode(mode);
    const flight = this.cosmos.mode === 'flight';
    this.input.setMode(flight ? 'world' : 'orbit');
    this.ui.cosmos.syncMode();
    if (flight) this.ui.cosmos.hintFlight();
  }

  /** Zurück zum Globus – mit dem Blick, den man im Kosmos zuletzt auf die Erde hatte. */
  leaveCosmos() {
    if (this.state !== 'cosmos' || this.cosmos.flight.script) return;
    const v = this.cosmos.earthView();
    this.cosmos.setMode('map');
    this.globe.lat = Math.max(-85, Math.min(85, v.lat)); this.globe.lon = v.lon; this.globe.zoom = 1.2;
    this.ui.cosmos.show(false);
    this.enterOrbit();
  }

  _cosmosZoom(f) {
    const c = this.cosmos;
    if (c.mode !== 'map') return;
    // an der Erde angekommen und weiter hineingezogen: zurück zum Globus
    if (f < 1 && c.focus === 'earth' && c.logTarget <= Math.log(c.minDistance()) + 0.03) {
      this._pullIn = (this._pullIn || 0) + (1 - f);
      if (this._pullIn > 0.22) { this._pullIn = 0; this.leaveCosmos(); return; }
    } else this._pullIn = 0;
    c.dolly(f);
  }

  /** Reise an einen Ort: { lat, lon, name?, detail? } */
  async travelTo(place) {
    if (this.state === 'travel' || this.state === 'loading') return;
    // Ohne Netz (eingebettete Vorschau) gibt es nur, was mitgeliefert ist.
    if (host.embedded && !this.service.packAt(place.lat, place.lon)) {
      toast(t('previewOnly'), 6000);
      const pack = this.service.packs[0];
      if (pack && this.state === 'orbit') this.ui.orbit.select({ lat: pack.center[0], lon: pack.center[1], name: pack.name, detail: t('bundled') }, true);
      return;
    }
    place = { ...place, lat: Math.max(-84, Math.min(84, place.lat)) }; // Mercator endet vor den Polen
    const from = this.state;
    this.state = 'travel';
    this.input.setMode('none');
    this.ui.menu.root.hidden = true;
    this.arrivalName = place.name || null;
    this._place = place;
    const coords = formatCoords(place.lat, place.lon);
    const card = { kicker: t('arriving'), name: place.name || coords, meta: place.name ? coords : '' };
    document.documentElement.style.setProperty('--sky', skyHexFor(sunAltitudeDeg(this.world.env.now(), place.lat, place.lon)));

    if (from === 'orbit') {
      this.ui.orbit.pickEl.hidden = true;
      this.globe.select(place.lat, place.lon);
      const dive = this.globe.dive(place.lat, place.lon, 1.7);
      await sleep(850);
      veil.show(card);
      await dive;
      await sleep(300);
      this.ui.orbit.show(false);
      this.engine.post.ruhe(false); this.globe.ruhe();      // hinter dem Schleier ist die Kugel fort: Ihre Bilder machen Platz, bevor eine Stadt geladen wird
    } else if (from === 'cosmos') {
      // Wiedereintritt ohne Schnitt: Der Kosmos sinkt bis in 60 km Höhe über den Ort, währenddessen lädt die Welt im
      // Hintergrund (siehe step → _warmWorld). Dann blenden beide Bilder ineinander, und die Figur fällt in der Welt weiter.
      const c = this.cosmos, ui = this.ui.cosmos, w = this.world;
      this._cosmosTravel = true;
      if (c.mode !== 'flight') c.setMode('flight');
      ui.syncMode();
      if (!this.guide?.active) ui.banner(card.kicker, card.name, 4600);
      c.fadeColor.set('#ff8b3d');                       // das Glühen der Luft beim Eintritt
      this.player.spawned = false;
      w.enter(place.lat, place.lon);
      // Blick mit der Sonne im Rücken: der Ort liegt im Licht vor einem.
      const heading = ((sunPosition(w.env.now(), place.lat, place.lon).bearing + 180 + 28) * Math.PI) / 180;
      const zoom = 7.5, lift = 3400, range = zoom * (1 + (lift / 42) / (1 + lift / 400));   // Abstand der Welt-Kamera in dieser Höhe
      const re = startReentry(c, { lat: place.lat, lon: place.lon, heading, toAlt: HANDOVER_ALTITUDE, pitch: -0.5, camDist: this.guide?.active ? 0 : range, seconds: this.guide?.active ? this.guide.reentrySeconds : 7.5 });
      await re.arrived;
      // Steht das Land schon? Sonst über dem Ort schweben, bis es da ist (höchstens zwölf Sekunden).
      const since = performance.now();
      while (performance.now() - since < 12000 && !(w.groundKnown(0, 0) && (w.tiles.progress > 0.1 || performance.now() - since > 4000))) await sleep(80);
      this.player.spawn(0, 0, HANDOVER_ALTITUDE, heading, 'glide');
      this.rig.pitch = 0.5; this.rig.zoom = zoom;
      this.rig.snap(this.player);
      this.autopilot = { active: true, dive: true };
      this.state = 'descent';
      this._cosmosTravel = false;
      this._transit = {
        t: 0, seconds: 1.8, up: false,
        done: () => {
          re.release();
          c.setMode('map'); c.fade = 0;
          ui.show(false);
          this.globe.setView(place.lat, place.lon); this.globe.zoom = 1;
          this._arrive({ seamless: true });
        },
      };
      return;
    } else {
      await veil.show(card);
      this.ui.hud.show(false);
      this.world.leave(); this.engine.post.ruhe(false);      // die Zwischenbilder des Globus gehen, bevor eine Stadt geladen wird
    }
    this.player.spawned = false;
    this.world.enter(place.lat, place.lon);
    this._loadingSince = performance.now();
    this.state = 'loading';
  }

  /** @param {object} o { seamless?: true } – beim Wiedereintritt fällt die Figur schon; dann wird nichts neu gesetzt */
  _arrive(o = {}) {
    const place = this._place, w = this.world;
    if (w.own) {
      const s = w.own.start, look = w.own.viewFrom ? w.own.viewFrom(s.x, s.z, 26, w.env.state.sunBearing) : ((w.env.state.sunBearing + 180 + 35) * Math.PI) / 180;
      this.player.spawn(s.x, s.z, w.ground(s.x, s.z) + 26, look, 'glide');
      this.rig.pitch = 0.2; this.rig.zoom = 6; this.rig.snap(this.player); this.autopilot = { active: true };
    } else if (!o.seamless) {
      const ground = w.ground(0, 0);
      // Blick mit der Sonne im Rücken: der Ort liegt im Licht vor einem.
      const bearing = ((w.env.state.sunBearing + 180 + 28) * Math.PI) / 180;
      this.player.spawn(0, 0, ground + 230, bearing, 'glide');
      this.rig.pitch = 0.42; this.rig.zoom = 7.5;
      this.rig.snap(this.player);
      this.autopilot = { active: true };
    }
    this._distMark = { walk: this.player.distance.walk, glide: this.player.distance.glide };
    this.state = 'world';
    document.body.dataset.state = 'world';
    this.input.setMode('world');
    this.ui.hud.show(true);

    const time = w.env.localTime();
    const coords = formatCoords(place.lat, place.lon);
    if (w.own) { this.journal.current = null; this.ui.hud.title(place.name, place.detail || ''); } else this.ui.hud.title(place.name || coords, `${place.name ? coords + '\n' : ''}${time.text} ${t(time.exact ? 'localTime' : 'solarTime')}`);
    if (!w.own) this.journal.arrive({ lat: place.lat, lon: place.lon, name: place.name, detail: place.detail });
    this.sound.setPlace(place.lat, place.lon);
    veil.hide();
    const touch = matchMedia('(pointer: coarse)').matches;
    if (!globalThis.__auftakt?.aktiv) this.ui.hud.queueHint(touch ? 'hintMove' : 'hintMoveDesktop', 3500);
    this.ui.hud.queueHint('hintRail', globalThis.__auftakt?.aktiv ? 90000 : 13000);
    this._noDataWarned = false;
    this.guide?.arrived();
  }

  /**
   * Aufstieg: An der Flughöhen-Grenze geht es weiter nach oben – durch die Dunstschicht in den
   * Kosmos, über demselben Ort, in die Umlaufbahn. Danach fliegt man frei.
   */
  /**
   * Übergabe an den Kosmos in 60 km Höhe – ohne Schnitt und ohne Schleier. Die Welt zeigt in dieser Höhe nur noch
   * die Erdkugel (world/planet-below.js); der Kosmos zeichnet dieselbe Kugel aus derselben Kamera, und beide
   * Bilder blenden für knapp zwei Sekunden ineinander, während die Figur weitersteigt.
   */
  ascend() {
    if (this.state !== 'world' || this._transit) return;
    if (this.world.own) { this.returnToOrbit(); return; }   // aus einer eigenen Welt führt der Weg nach oben zurück zur Erde
    const p = this.player, rig = this.rig, g = this.world.toGeo(p.pos.x, p.pos.z, {}), now = this.world.env.now();
    this._flushDistance();
    this.state = 'ascent';                     // die Welt läuft weiter, die Figur steigt von selbst
    this.input.setMode('none');
    this.features?.companion?.close?.();
    const c = this.cosmos, ui = this.ui.cosmos;
    this.globe.setView(g.lat, g.lon); this.globe.zoom = 1; this.ui.orbit.select(null);
    c.lang = getLanguage(); c.avatarLook = this.settings.look;
    c.enterFromGlobe(now);
    c.fadeColor.set('#eaf2ff');
    startAscent(c, {
      lat: g.lat, lon: g.lon, heading: rig.bearing,
      from: { alt: p.pos.y, pitch: -rig.pitch, camDist: rig.range, rate: this.guide?.active ? this.guide.climbRate : CLIMB_RATE, seconds: this.guide?.active ? this.guide.ascentSeconds : 0 },
      onSuit: () => { c.setSuit('space'); if (this.guide?.active) return; ui.banner(t('suitTitle'), t('suitSub'), 3200); host.vibrate?.(18); },
      onOrbit: (alt) => { if (this.guide?.active) return; this.input.setMode('world'); ui.banner(t('orbitReached'), t('orbitSub', { alt: `${Math.round(alt / 1000)} km` }), 4200); setTimeout(() => { if (this.state === 'cosmos') ui.hintFlight(); }, 5600); },
    });
    c._fov = this.engine.camera.fov;           // gleicher Blickwinkel; der Kosmos weitet ihn danach von selbst
    this._transit = {
      t: 0, seconds: 1.8, up: true,
      done: () => {
        this.ui.hud.show(false);
        this.world.leave();
        this.player.spawned = false;
        this.avatars.local.root.visible = false;
        this.state = 'cosmos';
        document.body.dataset.state = 'cosmos';
        ui.show(!this.guide?.active);
        this.ui.orbit.show(false);
        document.documentElement.style.setProperty('--sky', '#05070d');
      },
    };
  }

  /** Ein Bild der Übergabe: erst die Welt, darüber halb durchsichtig der Kosmos (aufwärts) – abwärts umgekehrt. */
  _stepTransit(dt) {
    const tr = this._transit;
    tr.t += dt;
    const k = Math.min(1, tr.t / tr.seconds), mix = k * k * (3 - 2 * k), alpha = tr.up ? mix : 1 - mix;
    this._stepWorld(dt);
    this.cosmos.update(dt, this.engine.width, this.engine.height, null);
    // Ohne Nachbearbeitung (einfache Stufe) lässt sich nicht blenden: dort wechselt das Bild in der Mitte – es zeigt
    // auf beiden Seiten dieselbe Kugel aus derselben Kamera.
    if (this.engine.usePost) { if (alpha > 0.004) this.cosmos.render({ time: this._time, alpha: Math.min(1, alpha) }); }
    else if (alpha > 0.5) this.cosmos.render({ time: this._time });
    if (k >= 1) { this._transit = null; tr.done(); }
  }

  /** Aus dem Kosmos an einem Ort landen (in der eingebetteten Vorschau nur an mitgelieferten Orten). */
  landFromCosmos(place) {
    if (this.state !== 'cosmos' || this.cosmos.flight.script) return;
    this.travelTo(place);
  }

  /**
   * Unten am Boden verdeckt das Land die Erdkugel. Nach ein paar Sekunden geben ihre Aufnahmen und die der Milchstraße darum den Grafikspeicher her, in einer Stadt wird er gebraucht.
   * Steigt man wieder, kommen sie zurück: eine je Bild, und ehe die Kugel bei 1.200 Metern zu sehen ist (world/planet-below.js)
   */
  _kugel(dt, h) {
    const P = this.engine.renderer.properties, da = (t) => !!P.get(t).__webglTexture;
    if (h < 600) { this._tief = (this._tief || 0) + dt; if (this._tief > 4) { this._tief = 0; if ((this._tiefMal || 0) < 2 && this.globe.bilder.some(da)) { this._tiefMal = (this._tiefMal || 0) + 1; this.globe.ruhe(); } } return; }
    this._tief = 0; if (h < 800) return; this._tiefMal = 0; const t = this.globe.bilder.find((x) => !da(x)); if (t) this.engine.renderer.initTexture(t);
  }

  async returnToOrbit() {
    if (this.state !== 'world') return;
    this.state = 'travel';
    this.input.setMode('none');
    const g = this.world.own ? { lat: this.globe.lat, lon: this.globe.lon } : this.world.toGeo(this.player.pos.x, this.player.pos.z, {});
    if (!this.world.own) this._flushDistance();
    await veil.show({});
    // Erst die Welt freigeben, dann die Bilder des Globus holen: Beides zugleich im Grafikspeicher wäre zu viel für ein Telefon
    this.ui.hud.show(false);
    this.world.leave(); this.engine.post.ruhe(true);
    await this.globe.waerme();
    this.player.spawned = false;
    this.avatars.local.root.visible = false;
    this.globe.setView(g.lat, g.lon);
    this.globe.zoom = 1;
    this.ui.orbit.select(null);
    this.enterOrbit();
    await veil.hide();
  }

  // ──────────────────────────────────────────────────── Absturzschutz ──

  /** Wo bin ich gerade? Für das Lebenszeichen und den Wiedereinstieg. */
  _guardPlace() {
    if (this.state !== 'world' || !this.player.spawned) return null;
    return this.snapshot().place || null;
  }

  _guardTick(ms) {
    const g = this.engine.governor;
    // Dauerlast: Die Auflösung ist schon am unteren Ende und es ruckelt weiter. Solange Kacheln entstehen (Ankunft,
    // Umbau nach einem Stufenwechsel), zählt das Ruckeln nicht – sonst zöge ein Wechsel gleich den nächsten nach.
    const loading = this.state === 'world' && (this.service?.backlog || 0) > 0;
    if (this.loadWatch.sample(ms, g.ratio <= g.min + 0.01 && !loading) && this.state === 'world') this._relieve();
    this._beatClock = (this._beatClock || 0) + ms;
    if (this._beatClock < 5000) return;
    this._beatClock = 0;
    const busy = this.state === 'world' && (this.service?.backlog || 0) > 4;
    const b = this.engine.buch?.stand();
    this.guard.beat({ tier: this.engine.hoechste ? 'max' : this.engine.level, stress: this.loadWatch.stressed || busy, place: this._guardPlace(), eigen: !!this.world?.own, wo: this._wo(), tun: this._tun(), mb: b?.ges ?? null, spitze: b?.spitze ?? null, ms: Math.round(this.loadWatch.avg) });
  }
  /** Ort und Tätigkeit in Worten, für die Liste der Abbrüche */
  _wo() { if (this.state === 'orbit') return 'Globus'; if (this.state === 'cosmos') return 'Kosmos'; const g = this.genesis, o = this.world?.own; if (!o) return this.state === 'world' ? 'auf der Erde' : this.state; try { const S = g?.spiel; return [g?.snap?.name || 'Welt von GENESIS', S?.tiefe?.unten ? 'Unterwelt' : '', S?.place?.welt ? `in ${S.place.welt.name?.de || S.place.welt.n?.de || S.place.welt.name || 'einer eigenen Welt'}` : ''].filter(Boolean).join(' · ').slice(0, 60); } catch { return 'Welt von GENESIS'; } }
  _tun() { const d = document.body.dataset, l = document.querySelector('.labor[role=dialog]')?.getAttribute('aria-label'); return l ? `Labor: ${l}` : d.film ? 'Film' : d.mg ? 'Minispiel' : d.tour ? 'Tour' : d.auftakt ? 'Vorspann' : d.menue ? 'Menü' : this.state === 'travel' || this.state === 'loading' ? 'lädt' : (this.service?.backlog || 0) > 4 ? 'lädt nach' : ''; }

  /** Das Gerät kommt auch mit dem gröbsten Bild dieser Stufe nicht hinterher. Die Stufe bleibt trotzdem, wie sie gewählt ist; einmal je Sitzung steht da, was hilft */
  _relieve() {
    if (this.engine.level === 'low' || this._relieved) return;
    this._relieved = true; if (!this.engine.hoechste) return;
    toast(t('guardHint'), 6000);
  }

  /** Der Grafik-Kontext ist weg (meist Speichermangel): neu laden und am selben Ort weitermachen. */
  _gfxLost() {
    if (this._reloading) return;
    this._reloading = true;
    // Nimmt das System den Kontext weg, während die Seite im Hintergrund liegt oder gerade erst zurückkommt (iOS tut das
    // beim Wechsel der App und beim Sperren des Geräts), sagt das nichts über die Last: neu laden, die Stufe bleibt.
    const away = document.visibilityState !== 'visible' || (this._shownAt > 0 && performance.now() - this._shownAt < 4000);
    if (!away) this.guard.grafik();
    this.guard.leaving(this._guardPlace(), !!this.world?.own);
    veil.show({ kicker: t('guardKicker'), name: 'TERRA', meta: away ? '' : t('guardReload') });
    setTimeout(() => { try { location.reload(); } catch { /* dann bleibt der Schleier stehen */ } }, 1400);
  }

  // ─────────────────────────────────────────────────────────── Bilder ──

  _tick(now) {
    // Nachtmodus von GENESIS oder der Rückblick: Die Welt ist verdeckt, also gehört die Rechenzeit dem, was davor liegt
    if (this.evolution?.dreaming || this.ruht) { this._last = now; setTimeout(() => requestAnimationFrame((n) => this._tick(n)), 250); return; }
    // Kann das Gerät 60 Bilder nicht halten, zeichnet es lieber gleichmäßig jedes zweite (evolve/steer.js entscheidet)
    const every = this.evolution?.every || 1;
    if (every > 1 && (this._beat = (this._beat || 0) + 1) % every) { requestAnimationFrame((n) => this._tick(n)); return; }
    const dt = Math.min(0.1, (now - this._last) / 1000);
    const ms = now - this._last;
    const A = globalThis.__auftakt, zu = !!A?.deckt && A.hell < 0.55;   // Der Auftakt füllt den Schirm: Die Welt dahinter wird nur vorgewärmt, ihre Bildzeiten sagen nichts über das Gerät
    if (!zu) this.engine.tick(ms);
    this._last = now;
    this._guardTick(zu ? Math.min(16, ms) : ms);
    this.genesis?.report(ms);
    const t0 = performance.now(); this.mitlauf.bild(ms, this.faden || 0); try { this.step(dt); } catch (err) { console.error('[terra] Fehler im Bild', err); } this.faden = performance.now() - t0;          // so lange hatte der Hauptfaden mit diesem Bild zu tun
    if (!zu) zeit.bild(ms, performance.now() - t0 - zeit.heute);   // was dieses Bild übrig lässt, kommt aufs Sparkonto (core/zeitkonto.js)
    requestAnimationFrame((n) => this._tick(n));
  }

  /** Ein Bild rechnen und zeichnen. In Tests direkt aufrufbar. */
  step(dt) {
    this.guide?.tick(dt);                      // eine Tour führt Regie (features/journeys): Figur, Kamera, Ablauf
    this.genesis?.frame(dt);                   // die Welt von GENESIS wächst weiter (features/genesis)
    if (this._transit) { this._stepTransit(dt); return; }
    if (this.state === 'cosmos' || this._cosmosTravel) {
      if (this._cosmosTravel && this.world.active) this._warmWorld(dt);
      // im Flug steuert dieselbe Eingabe wie in der Welt (Stick, Umsehen, Leiste/Tasten)
      const inp = this.cosmos.mode === 'flight' && this.input.mode === 'world' ? this.input.consume() : null;
      this.cosmos.update(dt, this.engine.width, this.engine.height, inp);
      this.cosmos.render({ time: this._time = (this._time || 0) + dt });
      this.ui.cosmos.frame(dt);
      this.presence.update(dt, null);
      // Im Flug durchs All hört man den Anzug (Gebläse, Atem, Düsen) – sonst nichts
      const th = this.cosmos.flight?.thrust, thrust = typeof th === 'number' ? th : th ? Math.min(1, Math.hypot(th.x || 0, th.y || 0, th.z || 0)) : 0;
      this.sound.update(dt, { active: false, speed: 0, agl: 0, night: 0, rain: 0, space: this.cosmos.mode === 'flight' && !this.guide?.active ? { thrust } : null });
      return;
    }
    if (this.state === 'orbit' || (this.state === 'travel' && !this.world.active)) {
      this.globe.update(dt, this.world.env.now());
      if (!globalThis.__auftakt?.deckt) this.globe.render();
      if (this.state === 'orbit') this.ui.orbit.frame();
      this.presence.update(dt, null);
      this.sound.update(dt, { active: false, speed: 0, agl: 0, night: 0, rain: 0 });
      return;
    }
    if (this.state === 'loading') { this._stepLoading(dt); return; }
    if (this.world.active) this._stepWorld(dt);
  }

  /**
   * Während des Wiedereintritts lädt die Welt im Hintergrund. Ab und zu wird sie gezeichnet, ohne dass man sie sieht
   * (der Kosmos zeichnet gleich darüber) – so stehen Shader und Texturen bereit, wenn sie übernimmt.
   */
  _warmWorld(dt) {
    const w = this.world, cam = this.engine.camera;
    this._focus.set(0, w.ground(0, 0), 0);
    w.update(dt, { x: 0, z: 0, ground: this._focus.y });
    this._warm = (this._warm || 0) + 1;
    if (this._warm % 6) return;
    cam.position.set(0, this._focus.y + 420, 260);
    cam.lookAt(this._focus);
    this.engine.renderWorld({ focus: this._focus, lightDir: w.env.state.lightDir, shadowStrength: 0, agl: 400, look: w.env.state.look, dt });
  }

  _stepLoading(dt) {
    const w = this.world, cam = this.engine.camera;
    this._focus.set(0, w.ground(0, 0), 0);
    w.update(dt, { x: 0, z: 0, ground: this._focus.y, hurry: true });
    // Hinter dem Schleier schon zeichnen: wärmt Shader und Texturen vor.
    cam.position.set(0, this._focus.y + 420, 260);
    cam.lookAt(this._focus);
    this.engine.renderWorld({ focus: this._focus, lightDir: w.env.state.lightDir, shadowStrength: 0, agl: 400, look: w.env.state.look, dt });
    const waited = performance.now() - this._loadingSince;
    const known = w.groundKnown(0, 0);
    if (w.own ? (w.own.ready && waited > 900) || waited > 20000 : (known && (w.tiles.progress > 0.1 || waited > 4000) && waited > 900) || waited > 10000) this._arrive();
  }

  _stepWorld(dt) {
    const w = this.world, p = this.player, env = w.env;
    env.altitude = p.spawned ? p.pos.y : 0;
    let inp = this.input.mode === 'world' ? this.input.consume() : { moveX: 0, moveY: 0, lift: 0, jump: false, run: false, lookX: 0, lookY: 0, zoom: 1 }; if (this.infinity?.fahrt.laeuft) inp = this.infinity.fahrt.lenke(inp, dt);       // Probefahrt (infinity/fahrt/): dieselben Eingaben, nur von allein

    if (this.state === 'ascent') inp.lift = 1;   // Übergabe an den Kosmos: die Figur steigt von selbst weiter
    if (!this._climbHinted && this.state === 'world' && p.spawned && p.agl > ORBIT_ALTITUDE + 300 && inp.lift > 0.1) {
      this._climbHinted = true;
      toast(t('hintClimb'), 5200);
    }

    // Geführt (Touren): Ort und Blick bestimmt die Regie, alles andere – Land, Licht, Wetter, Leben – läuft wie immer
    const led = !!this.guide?.drive(dt, inp);
    // Anflug: sanft sinken und treiben, bis man selbst übernimmt
    if (!led && this.autopilot?.active) {
      const touched = Math.hypot(inp.moveX, inp.moveY) > 0.12 || Math.abs(inp.lift) > 0.05 || inp.jump;
      if (touched || p.mode !== 'glide') { this.autopilot.active = false; p.dive = false; }
      else {
        // nach dem Wiedereintritt: erst der Sturz aus der Höhe, dann der sanfte Anflug
        // (während der Übergabe schwebt die Figur – Welt und Kosmos zeigen dann dasselbe Bild)
        p.dive = !!this.autopilot.dive && p.agl > 180;
        inp.lift = this._transit ? 0 : p.dive ? -1 : p.agl > 85 ? -Math.min(1, 7.5 / (4 + p.agl * 0.25)) : 0;
        inp.moveY = p.agl > 85 ? 0.3 : 0.16;
        // Eingaben beziehen sich auf die Kamera; beim Anflug soll es in Blickrichtung der Figur gehen.
        this.rig._idle = Math.max(this.rig._idle, inp.lookX || inp.lookY ? 0 : 2);
      }
    }

    this.infinity?.frame(dt, led);               // Größe, Dinge mit Gewicht, Augenlicht (infinity/)
    const klein = !led && this.infinity?.klein; let nahKlein;       // in einer kleineren Welt: dieselben Eingaben, eigener Rahmen (infinity/fischerin.js)
    if (klein) klein.steuere(dt, inp); else if (!led) {
      this.rig.look(inp.lookX, inp.lookY);
      if (inp.zoom !== 1) this.rig.dolly(inp.zoom);
      p.update(dt, inp, this.autopilot?.active ? p.heading : this.rig.bearing);
    }

    // Sehr weit gewandert: Bezugssystem nachziehen
    if (Math.hypot(p.pos.x, p.pos.z) > CONFIG.world.reanchorDistance) {
      w.reanchor(p.pos.x, p.pos.z);
      if (led) this.guide.shifted(p.pos.x, p.pos.z);
      p.pos.x = 0; p.pos.z = 0;
      this.rig.snap(p);
      if (!led) toast(t('reanchor'), 1800);
    }

    // Eine geführte Fahrt weiß, wohin sie will: Geladen wird ein Stück voraus.
    const at = (led && this.guide?.loadAt) || p.pos;          // Der Blick eines Bewohners kann genau in diesem Bild zu Ende gehen
    w.update(dt, { x: at.x, z: at.z, ground: p.ground });
    if (klein) klein.figur(dt, env.state.night); else this.avatars.update(dt, p, env.state.night);
    this.presence.update(dt, w.own ? null : this.avatars.localState(p));
    if (!w.own) { this.traces.update(dt, p); this.lanterns.update(dt, p.pos, env.state.night); }
    this.traffic.update(dt, p);
    this.people.update(dt, p, env.state);
    if (led && this.guide?.shoot) this.guide.shoot(dt); /* endet die Fahrt mitten im Bild, übernimmt sofort die eigene Kamera */ else if (klein) nahKlein = klein.kamera(dt); else this.rig.update(dt, p);
    this.immersion.update(dt, p, this.input);

    const cam = this.engine.camera;
    const pxScale = this.engine.renderHeight / (2 * Math.tan((cam.fov * Math.PI) / 360));
    // Regen treibt mit dem Wind; im Gewitter fällt er dichter und schneller
    const wb = ((env.weather.windDir ?? 250) + 180) * Math.PI / 180, ws = (env.weather.wind ?? 2) * 0.5;
    this._wind = this._wind || { x: 0, z: 0 };
    this._wind.x = Math.sin(wb) * ws; this._wind.z = -Math.cos(wb) * ws;
    this.precip.update(dt, cam, env._smooth.rain * (1 + (env.state.storm || 0) * 0.3), env._smooth.snow, pxScale, this._wind,
      1 - env.state.night * 0.62 + (env.state.flash || 0) * 0.9); // nachts kaum zu sehen – bis ein Blitz die Tropfen trifft

    this._focus.set(p.pos.x, p.pos.y, p.pos.z);
    if (w.own) this.planet.earth.group.visible = false; else { this.planet.update(dt, env, cam.position.y); this._kugel(dt, cam.position.y); }
    // Mit der Höhe zieht sich das Kachel-Land auf einen Fleck zusammen und verschwindet: Darunter liegt die Erdkugel.
    {
      const h = cam.position.y, k = Math.min(1, Math.max(0, (h - 4000) / 8000)); this.engine.schnitt.hoehe(h); const gone = Math.min(1, Math.max(0, (h - 16000) / 26000));
      const outer = (40000 - 12000 * k) * (1 - gone) ** 2, c = farRing.uRingCenter.value;
      if (k <= 0) atmo.uPatch.value.set(0, 0, 0, 0);
      else if (gone >= 1) atmo.uPatch.value.set(c.x, c.z, -1, 1e-4);
      else atmo.uPatch.value.set(c.x, c.z, outer * 0.45, Math.max(outer, 1));
    }
    this.diving.update(dt, { cam, level: p.erd ? NaN : w.waterLevel(cam.position.x, cam.position.z), player: p, env, px: pxScale });      // unter der Erde liegt man tiefer als das Meer, aber im Trockenen
    this.diving.fresh = !w.own && !Number.isFinite(w.collision.seaDepth?.(cam.position.x, cam.position.z));      // See oder Fluss: grüner und trüber als das Meer
    const under = this.diving.on ? this.diving.color : null;
    if (!w.own) w.seabed.update(dt, p, cam, !!under);
    // Nahschatten: enge Schattenkarte um das, was vor der Kamera liegt – nur in Bodennähe und aus der Nähe
    let nearExtent = 0;
    if (p.agl < 260 && this.rig.distance < 110) {
      nearExtent = Math.min(96, Math.max(26, this.rig.distance * 2.4 + 18));
      const fx = p.pos.x - cam.position.x, fz = p.pos.z - cam.position.z, fl = Math.hypot(fx, fz) || 1;
      (this._nearFocus || (this._nearFocus = this._focus.clone())).set(p.pos.x + (fx / fl) * nearExtent * 0.5, p.pos.y, p.pos.z + (fz / fl) * nearExtent * 0.5);
    }
    this.infinity?.bild(dt);                     // Augenlicht: Figur und Kamera stehen jetzt (infinity/augenlicht.js)
    this.engine.renderWorld({
      focus: this._focus, lightDir: env.state.lightDir, nearExtent, nearFocus: this._nearFocus,
      shadowExtent: Math.min(1500, Math.max(190, this.rig.distance * 2.3 + 150)),
      shadowStrength: env.state.shadowStrength, agl: p.agl + this.rig.distance * 0.3,
      look: env.state.look, sunDir: env.state.sunDir, rays: under ? 0 : env.state.rays, under, dt, time: this._time = (this._time || 0) + dt,
      // aus der Höhe bis zum Horizont der Erdkugel zeichnen; durch die Wolkendecke für einen Moment nur Weiß
      // (bis hinter den Horizont: die Lufthülle der Kugel endet erst rund 1000 km dahinter)
      far: Math.max(4e5, PlanetBelow.reach(cam.position.y)),
      near: led ? undefined : klein ? nahKlein : this.rig.nahebene,          // dicht an Wänden rückt die nahe Ebene heran (infinity/blick.js)
      fade: env.state.cloudPass * 0.92, fadeColor: this.engine.sky.uniforms.uCloudLit.value,
      mover: p.firstPerson || klein ? null : { x: p.pos.x, y: p.pos.y + this.avatars.hoehe * 0.543, z: p.pos.z, r: this.avatars.weite },   // die eigene Figur wandert mit der Kamera
    });

    if (this._postcardRequest) { const done = this._postcardRequest; this._postcardRequest = null; done(); }

    if (!led) this.ui.hud.update(dt);
    // räumlicher Ton: gehört wird am Ort der Kamera, in ihrer Blickrichtung
    // Entfernung zum Meer (für Brandung und Möwen), zweimal je Sekunde
    this._seaT = (this._seaT || 0) - dt;
    if (this._seaT <= 0) { this._seaT = 0.5; this._sea = this.world.tiles.oceanDistance(cam.position.x, cam.position.z); }
    this.sound.update(dt, { active: true, own: !!w.own, under: !!under, sea: this._sea, speed: p.speed, agl: p.agl, night: env.state.night, rain: env._smooth.rain, storm: env.state.storm || 0, wet: atmo.uWet.value,
      x: cam.position.x, y: cam.position.y, z: cam.position.z, bearing: this.rig.bearing, pitch: this.rig.pitch,
      // Klang des Ortes: Ortszeit, Temperatur und Wind des echten Wetters, Lage auf der Erde (für Jahreszeit und Weltregion)
      hour: env.localTime().h + env.localTime().m / 60, temp: env.weather.temperature, wind: env.weather.wind, lat: env.lat, lon: env.lon, now: env.now() });

    this._saveClock += dt;
    if (this._saveClock > 5) { this._saveClock = 0; if (!w.own) { this._flushDistance(); this._checkData(); } }
  }

  _flushDistance() {
    const d = this.player.distance, m = this._distMark;
    this.journal.addDistance(d.walk - m.walk, d.glide - m.glide);
    m.walk = d.walk; m.glide = d.glide;
  }

  _checkData() {
    // Kommen gar keine Daten an (kein Netz, Ort nie besucht), sagt TERRA das einmal.
    const st = this.service.stats;
    if (!this._noDataWarned && st.failed > 3 && this.world.tiles.failed > 2) {
      this._noDataWarned = true;
      toast(t(host.embedded ? 'offlinePreview' : 'noData'), 7000);
    }
  }

  // ──────────────────────────────────────────────────────── Aktionen ──

  saveSettings() { this.store.set('settings', this.settings); }

  /** Untergrund unter der Figur, für den Trittschall: Pflaster, Asphalt (auf der Fahrbahn), Kies (Weg im Grünen), Gras, Wald … */
  _surface() {
    const p = this.player.pos, kind = this.world.tiles.surfaceAt(p.x, p.z);
    if (kind === 'path') return 'gravel';
    if (kind && kind !== 'hard') return kind;
    // befestigt: auf einer Fahrbahn Asphalt, sonst Pflaster (Gehweg, Platz, Gasse)
    for (const lane of this.traffic.lanes) {
      if (lane.cls >= 6) continue;
      const q = lane.pts, half = lane.width / 2;
      for (let k = 0; k < q.length - 2; k += 2) {
        if (Math.abs(q[k] - p.x) > 40 || Math.abs(q[k + 1] - p.z) > 40) continue;
        const ex = q[k + 2] - q[k], ez = q[k + 3] - q[k + 1], l2 = ex * ex + ez * ez || 1;
        const t = Math.min(1, Math.max(0, ((p.x - q[k]) * ex + (p.z - q[k + 1]) * ez) / l2));
        if (Math.hypot(p.x - q[k] - ex * t, p.z - q[k + 1] - ez * t) < half) return 'asphalt';
      }
    }
    return 'stone';
  }

  setQuality(id) {
    this.settings.quality = id;
    this.saveSettings();
    this._applyQuality(id);
  }

  /** Stellt eine Stufe ein, ohne die gespeicherte Wahl zu ändern. */
  _applyQuality(id) {
    this._relieved = false; this.engine.setQuality(id);
    setMaterialQuality(this.engine.tier.pbr);
    this.engine.shadowEvery = this.engine.treeReach = this.engine.floraReach = undefined;     // Schrauben gehören zur Stufe
    this.traffic.setCount(this.engine.tier.cars || 0);
    this.people.setCount(this.engine.tier.people || 0);
    if (this.world.active) { this.world.tiles.reset(); this.traces.rebuild(); this.lanterns.sync(); }
    bus.emit('quality', this.engine.level);
  }

  setLanguage(lang) {
    this.settings.lang = lang;
    this.saveSettings();
    setLanguage(lang);
    this.world.tiles.lang = lang; bus.emit('lang', lang);
    this.ui.orbit.renderRecent(); this.ui.orbit.renderNotice();
    this.ui.hud._modeChanged(this.player.mode);
  }

  setLook(look) {
    this.avatars.setLook(look);
    this.settings.look = { ...this.avatars.look };
    this.saveSettings();
  }

  /** Zustand für das Neuladen einer eingebetteten Seite. */
  snapshot() {
    if (this.state !== 'world' || this.world.own) return {};
    const g = this.world.toGeo(this.player.pos.x, this.player.pos.z, {});
    return { place: { lat: +g.lat.toFixed(5), lon: +g.lon.toFixed(5), name: this.journal.current?.name || null } };
  }

  _wirePostcard() {
    const panel = $('postcard'), img = $('postcard-img');
    let blob = null, url = null;
    const close = () => { panel.hidden = true; if (url) URL.revokeObjectURL(url); url = null; blob = null; this.input.setMode(this.state === 'world' ? 'world' : 'orbit'); };
    $('postcard-close').addEventListener('click', close);
    $('postcard-save').addEventListener('click', async () => {
      if (!blob) return;
      const r = await host.saveFile(blob, this._postcardName);
      toast(r === 'saved' ? t('postcardSaved') : t('postcardHold'));
    });
    $('postcard-share').addEventListener('click', async () => { if (blob) await host.shareImage(blob, this._postcardName, this._postcardTitle); });
    this._showPostcard = (b) => {
      blob = b; url = URL.createObjectURL(b);
      img.src = url;
      $('postcard-share').hidden = !host.canShareFiles;
      panel.hidden = false;
      this.input.setMode('none');
    };
  }

  /** Postkarte vom aktuellen Blick. */
  takePostcard() {
    if (this.state !== 'world' || this._postcardRequest) return;
    host.vibrate(12);
    this._postcardRequest = async () => {
      // Sofort kopieren: der WebGL-Puffer ist nur direkt nach dem Zeichnen gültig.
      const src = this.engine.renderer.domElement;
      const copy = document.createElement('canvas');
      copy.width = src.width; copy.height = src.height;
      copy.getContext('2d').drawImage(src, 0, 0);
      const p = this.player, env = this.world.env;
      const g = this.world.toGeo(p.pos.x, p.pos.z, {});
      const place = this.world.labels.placeAt(p.pos.x, p.pos.z);
      const title = this.journal.current?.name || place.town || place.local || this.arrivalName || formatCoords(g.lat, g.lon);
      const time = env.localTime();
      const date = new Intl.DateTimeFormat(getLanguage(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(env.now() + env.state.utcOffset * 1000));
      const wx = env.weather.known ? `${Math.round(env.weather.temperature)}° ${t('wx_' + env.weather.kind)}` : '';
      this._postcardTitle = title;
      this._postcardName = `TERRA ${title.replace(/[^\p{L}\p{N} _.-]/gu, '').trim() || 'Postkarte'}.jpg`;
      try {
        const blob = await composePostcard(copy, { title, coords: formatCoords(g.lat, g.lon), line: [date, time.text, wx].filter(Boolean).join(', ') });
        this._showPostcard(blob);
      } catch (err) { console.warn('[terra] Postkarte fehlgeschlagen', err); }
    };
    if (this.testMode) this.step(0.016);
  }
}
