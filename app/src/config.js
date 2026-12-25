// TERRA – zentrale Konfiguration.
// Alle externen Datenquellen stehen hier und nirgends sonst. Wer eigene
// Kachel-Server, Region-Pakete oder ein Multiplayer-Backend anschließt,
// ändert nur diese Datei (oder übergibt window.TERRA_CONFIG vor dem Start).

export const CONFIG = {
  version: '0.12.0',

  sources: {
    // Vektor-Kacheln im OpenMapTiles-Schema (Gebäude, Straßen, Wasser, Namen).
    vector: {
      tilejson: 'https://tiles.openfreemap.org/planet',
      // Wird benutzt, solange das TileJSON noch nie geladen werden konnte.
      fallbackTemplate: 'https://tiles.openfreemap.org/planet/20261220_080001_pt/{z}/{x}/{y}.pbf',
      maxZoom: 14,
    },
    // Höhenmodell als Terrarium-PNG: h = R*256 + G + B/256 - 32768.
    terrain: {
      template: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
      maxZoom: 15,
    },
    // Optional: Live-Wetter und Ortssuche. Beides lässt sich abschalten.
    weather: 'https://api.open-meteo.com/v1/forecast',
    geocode: 'https://photon.komoot.io/api/',
    // Echte Daten für Weltraumwetter, Satelliten, Erdbeben (src/live/, Erklärung und Lizenzen: docs/live.md).
    // Jede Adresse lässt sich einzeln abschalten (leer lassen); enabled: false schaltet alles ab – dann bleibt das Archiv.
    live: {
      enabled: true,
      // Vorsatz für Server, die den Browser nicht direkt antworten lassen (CORS): die Zieladresse wird URL-kodiert
      // angehängt, z. B. 'https://mein-proxy.example/?url='. proxyFor: nur diese Dienste (leer = alle) –
      // 'swpc', 'donki', 'usgs', 'celestrak', 'jpl'.
      proxy: '',
      proxyFor: [],
      swpc: 'https://services.swpc.noaa.gov',                       // NOAA: Kp, Sonnenwind, Röntgen, Regionen, OVATION, Warnungen
      donki: 'https://api.nasa.gov/DONKI',                          // NASA: vermessene CMEs, Flares mit Ort
      donkiKey: 'DEMO_KEY',                                         // 30 Abrufe/Stunde; eigener Schlüssel kostenlos bei api.nasa.gov
      usgs: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson',
      celestrak: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=csv',
      jpl: 'https://ssd-api.jpl.nasa.gov/cad.api',                  // nahe Asteroiden-Vorbeiflüge
      archive: 'assets/live/storm-2024-05.json',                    // mitgeliefertes Ereignis für offline und Vorschau
    },
    // Optional: Luftbild als Grundfarbe des Geländes (Erweiterung features/imagery, im Menü schaltbar).
    // Sentinel-2 cloudless 2016 von EOX, CC BY 4.0 – nur dieser Jahrgang; die neueren sind nicht frei nutzbar.
    imagery: {
      template: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
      maxZoom: 13,
      attribution: 'Sentinel-2 cloudless – https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)',
      license: 'CC BY 4.0',
    },
  },

  // Mitgelieferte Welt-Pakete: Orte, die ganz ohne Netz funktionieren.
  packs: ['packs/zurich/pack.json'],

  // Reisebegleiter beim Hosten: endpoint = eigener Dienst (POST { prompt, lang } → { text }); wikipedia = Artikel in der Nähe
  companion: { endpoint: '', wikipedia: true },
  world: {
    nearZoom: 14,        // Detailkacheln: Gebäude, Straßen, Bäume, Kollision
    nearTerrainZoom: 12, // Höhenkachel, aus der Detailkacheln ihr Relief nehmen
    farZoom: 10,         // Fernsicht: Relief + Landbedeckung bis zum Horizont
    reanchorDistance: 150000, // m – danach wird das lokale Bezugssystem neu gesetzt
  },

  cache: {
    name: 'terra-tiles-v1',
    maxEntries: 2600,
  },

  net: {
    presenceChannel: 'terra-presence-v1',
    sendHz: 8,
  },
};

/** Überschreibt Konfiguration aus window.TERRA_CONFIG und aus URL-Parametern (für Tests). */
export function applyConfigOverrides() {
  const ext = globalThis.TERRA_CONFIG;
  if (ext && typeof ext === 'object') deepMerge(CONFIG, ext);
  let q;
  try { q = new URLSearchParams(globalThis.location?.search || ''); } catch { return CONFIG; }
  if (q.get('vector')) { CONFIG.sources.vector.tilejson = null; CONFIG.sources.vector.fallbackTemplate = q.get('vector'); }
  if (q.get('tilejson')) CONFIG.sources.vector.tilejson = q.get('tilejson');
  if (q.get('terrain')) CONFIG.sources.terrain.template = q.get('terrain');
  if (q.get('weather')) CONFIG.sources.weather = q.get('weather');
  if (q.get('nopacks')) CONFIG.packs = [];
  return CONFIG;
}

function deepMerge(target, src) {
  for (const k of Object.keys(src)) {
    const v = src[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object') deepMerge(target[k], v);
    else target[k] = v;
  }
}
