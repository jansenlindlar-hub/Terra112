// Erweiterung "live": echte Daten in TERRA – Weltraumwetter (NOAA, NASA), Erdbeben (USGS), Raumstationen (CelesTrak).
// Hier wird nur verdrahtet: der Datenknoten (live/hub.js), die Ebenen im Kosmos (cosmos/layers/*), die Anzeige
// (ui/live-panel.js) und das Polarlicht am Boden (render/sky.js). Was echt ist und was Modell, steht in docs/live.md.
//
// Test-Hilfen (URL):  ?live=mock     Dienste des Testservers statt der echten (tools/test/live/mock.py)
//                     ?live=off      kein Netz (wie in der eingebetteten Vorschau)
//                     ?live=archive  gleich im Archiv-Ereignis starten
//                     ?live=on       echte Dienste auch im Testmodus (?test) – sonst bleibt ein Testlauf ohne Netz,
//                                    damit automatische Tests die Dienste nicht belasten (CelesTrak und NASA zählen Abrufe)

import { CONFIG } from '../../config.js';
import { host } from '../../platform/host.js';
import { t, getLanguage, extendStrings } from '../../ui/i18n.js';
import { LiveHub } from '../../live/hub.js';
import { planetPosition } from '../../cosmos/ephemeris.js';
import { createSunLayer } from '../../cosmos/layers/sun.js';
import { createCmeLayer } from '../../cosmos/layers/cme.js';
import { createWindLayer } from '../../cosmos/layers/wind.js';
import { createMagnetosphereLayer } from '../../cosmos/layers/magnetosphere.js';
import { createAuroraLayer } from '../../cosmos/layers/aurora.js';
import { createSatelliteLayer } from '../../cosmos/layers/satellites.js';
import { createQuakeLayer } from '../../cosmos/layers/quakes.js';
import { LivePanel } from '../../ui/live-panel.js';
import { createGround } from './ground.js';
import { createGlobeQuakes } from './globe.js';
import { STRINGS } from './strings.js';

// Ansichten: Blickpunkt, Radius dessen, was ins Bild passen soll [m], Blickrichtung
const VIEWS = {
  sun: { focus: 'sun', fit: 8.6e8, from: 'earth-side' },
  cme: { focus: 'sun', fit: 1.75e11, from: 'above' },
  wind: { focus: 'sun', fit: 1.9e11, from: 'above' },
  magnetosphere: { focus: 'earth', fit: 1.25e8, from: 'flank' },
  aurora: { focus: 'earth', fit: 9.2e6, from: 'night-side' },
  earth: { focus: 'earth', fit: 9.2e6, from: null },
  moon: { focus: 'earth', fit: 4.6e8, from: 'flank' },
};

export async function install(app) {
  extendStrings(STRINGS);
  const params = new URLSearchParams(location.search), flag = params.get('live');
  const config = { ...(CONFIG.sources.live || {}) };
  if (flag === 'mock' || flag === 'mock-old') {
    const base = `${location.origin}/mock/live${flag === 'mock-old' ? '/old' : ''}`;
    Object.assign(config, { swpc: `${base}/swpc`, donki: `${location.origin}/mock/live/donki`, donkiKey: '', usgs: `${location.origin}/mock/live/usgs/4.5_day.geojson`,
      celestrak: `${location.origin}/mock/live/celestrak/gp.php?GROUP=stations&FORMAT=csv`, jpl: `${location.origin}/mock/live/jpl/cad.api`, proxy: '' });
  }
  const mock = flag === 'mock' || flag === 'mock-old';
  const online = !host.embedded && flag !== 'off' && flag !== 'archive' && config.enabled !== false && (!app.testMode || mock || flag === 'on');
  const hub = new LiveHub({ config, store: app.store, online });
  const cosmos = app.cosmos, engine = app.engine;

  const live = {
    hub, config, layers: {},

    /** Zeitpunkt, den der Kosmos gerade zeigt. */
    get time() { return cosmos.time; },

    /**
     * Zu einer Ansicht fliegen (cosmos.goTo). Der Abstand ergibt sich aus dem, was ins Bild passen soll – im Hochformat
     * des Telefons also weiter weg. Wenn der Kosmos es zulässt, wird auch die Blickrichtung gesetzt:
     *   sun            die Sonnenscheibe von der Erde her (dort stehen die Regionen, die uns betreffen)
     *   cme, wind      Sonne bis Erdbahn, von Norden auf die Ekliptik
     *   magnetosphere  Erde mit Bugstoßwelle und Schweifansatz, quer zur Linie Sonne–Erde
     *   aurora         die Nachtseite der Erde, schräg von Norden
     *   earth          die Erde, Blickrichtung bleibt
     *   moon           Erde bis Mondbahn (nahe Vorbeiflüge)
     */
    view(name) {
      if (app.state !== 'cosmos') return;
      const V = VIEWS[name]; if (!V) return;
      const aspect = engine.width / engine.height, vfov = ((cosmos.camera?.fov || (aspect >= 1 ? 46 : 60)) * Math.PI) / 180;
      const half = Math.min(vfov / 2, Math.atan(Math.tan(vfov / 2) * aspect));
      cosmos.goTo(V.focus, (V.fit / Math.sin(half)) * 1.12);
      if (!V.from || typeof cosmos.yaw !== 'number' || typeof cosmos.pitch !== 'number') return;
      // Erde von der Sonne aus, zum Zeitpunkt der Kosmos-Uhr (Ekliptik); z zeigt nach Norden
      const e = planetPosition('earth', cosmos.time, [0, 0, 0]), l = Math.hypot(e[0], e[1]), ex = e[0] / l, ey = e[1] / l;
      let d;
      if (V.from === 'earth-side') d = [ex, ey, 0.12];
      else if (V.from === 'night-side') d = [ex * 0.8 + ey * 0.45, ey * 0.8 - ex * 0.45, 0.5];
      else if (V.from === 'flank') d = [-ey * 0.9 + ex * 0.15, ex * 0.9 + ey * 0.15, 0.38];
      else d = [ex * 0.2, ey * 0.2, 1];
      const n = Math.hypot(d[0], d[1], d[2]);
      // Ekliptik (x, y, z) → Szene (x, z, −y); die Kamera steht in dieser Richtung vom Blickpunkt
      cosmos.yaw = Math.atan2(d[0] / n, -d[1] / n); cosmos.pitch = Math.max(-1.45, Math.min(1.45, Math.asin(d[2] / n)));
    },

    /** Archiv-Ereignis ein- oder ausschalten. Stellt die Uhr des Kosmos auf das Ereignis bzw. zurück auf jetzt. */
    async setArchive(on, at = null) {
      if (on) {
        const a = hub.archive || (await hub.loadArchive(new URL(`../../../${config.archive || 'assets/live/storm-2024-05.json'}`, import.meta.url)));
        if (!a) return false;
        hub.setMode('archive');
        cosmos.time = at ?? a.start; cosmos.timeScale = 1;
      } else if (hub.mode !== 'live') {
        hub.setMode('live');
        cosmos.time = app.world.env.now(); cosmos.timeScale = 1;
      }
      return true;
    },
  };

  const ctx = { hub, engine, t, getLanguage, live };
  // Jede Ebene für sich: scheitert eine (z. B. an einem Shader auf einem exotischen Gerät), laufen die anderen weiter
  const make = { sun: createSunLayer, cme: createCmeLayer, wind: createWindLayer, magnetosphere: createMagnetosphereLayer, aurora: createAuroraLayer, satellites: createSatelliteLayer, quakes: createQuakeLayer };
  for (const [name, create] of Object.entries(make)) {
    try { live.layers[name] = cosmos.addLayer(create(ctx)); } catch (err) { console.info('[terra] Ebene nicht geladen:', name, err?.message || err); }
  }

  // Gespeicherte Auswahl der Ebenen
  for (const [name, on] of Object.entries(app.settings.live?.layers || {})) if (live.layers[name] && on === false) live.layers[name].enabled = false;

  // Anzeige; sie wird je Bild vom Kosmos mitgerufen – wie eine Ebene, nur ohne Geometrie
  try {
    live.panel = new LivePanel(app, live);
    cosmos.addLayer({ name: 'live-ui', update: (c) => live.panel.frame(c) });
  } catch (err) { console.info('[terra] Weltraumwetter-Anzeige nicht geladen:', err?.message || err); }

  // Polarlicht am Boden
  try { live.ground = createGround(app, live); } catch (err) { console.info('[terra] Polarlicht am Boden nicht geladen:', err?.message || err); }

  // Erdbeben auch auf dem Orbit-Globus
  try { live.globe = createGlobeQuakes(app, live); } catch (err) { console.info('[terra] Erdbeben auf dem Globus nicht geladen:', err?.message || err); }

  // Das Archiv ist klein und liegt bei: gleich laden (blockiert nichts), damit es offline und in der Vorschau bereitsteht
  const archiveReady = live.archiveReady = hub.loadArchive(new URL(`../../../${config.archive || 'assets/live/storm-2024-05.json'}`, import.meta.url));
  if (flag === 'archive') archiveReady.then(() => live.panel?._sync());

  // Was gebraucht wird, hängt vom Zustand der App ab – einmal je Sekunde nachsehen (es gibt dafür kein Ereignis)
  hub.start();
  setInterval(() => {
    const night = app.state === 'world' ? app.world.env.state.night : 0;
    hub.setScope({ cosmos: app.state === 'cosmos', ground: app.state === 'world' && night > 0.25, globe: !!live.globe?.wanted });
    live.ground?.update(); live.globe?.update();
  }, 1000);

  return live;
}
