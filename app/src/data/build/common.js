// Gemeinsame Tabellen und Helfer der Kachel-Bausteine.
// Reine Datenverarbeitung ohne three.js – läuft im Worker, notfalls im Hauptthread.

// Straßenbreiten in Metern nach OpenMapTiles-Klasse.
export const ROAD_WIDTH = { motorway: 16, trunk: 13, primary: 11, secondary: 9.5, tertiary: 8, minor: 6.5, service: 4, raceway: 8, busway: 6, bus_guideway: 5 };
export const PATH_WIDTH = { track: 3.2, path: 2.4 };
export const ZONE_LANDUSE = new Set(['residential', 'commercial', 'industrial', 'retail', 'railway', 'school', 'university', 'college', 'hospital', 'military', 'suburb', 'neighbourhood', 'quarter']);
export const LANDCOVER_ORDER = ['farmland', 'sand', 'rock', 'ice', 'wetland', 'grass', 'wood'];

export const inTunnel = (p) => p.brunnel === 'tunnel';
export const onBridge = (p) => p.brunnel === 'bridge';
/**
 * "Verläuft nicht ebenerdig – nicht auf den Boden malen": Tunnel und, seit Brücken als Bauwerk
 * entstehen (build/streets.js: Fahrbahnplatte, Geländer, Pfeiler), auch Brücken. Der Name ist
 * geblieben, weil Boden, Bäume und Fernsicht mit dieser Frage ihre Straßen filtern.
 */
export const isTunnel = (p) => p.brunnel === 'tunnel' || p.brunnel === 'bridge';

/** Linksverkehr? Grobe Regionen – genug, damit London, Tokio und Sydney stimmen. */
export function drivesLeft(lat, lon) {
  return (lat > 49.9 && lat < 61 && lon > -11 && lon < 1.8)
    || (lat > 24 && lat < 46 && lon > 123 && lon < 146)
    || (lat > -48 && lat < -10 && lon > 112)
    || (lat > 5 && lat < 36 && lon > 61 && lon < 93)
    || (lat > -11 && lat < 20 && lon > 95 && lon < 106) || (lat > -11 && lat < 7 && lon > 95 && lon < 141)
    || (lat > -35 && lat < -8 && lon > 12 && lon < 41) || (lat > -8 && lat < 5 && lon > 29.5 && lon < 42)
    || (lat > 22.1 && lat < 22.6 && lon > 113.8 && lon < 114.5);
}

// ── Brücken: Höhe der Fahrbahn über dem Gelände. Eine Funktion für Bauwerk, Markierungen und Verkehr.
/** Lichte Höhe (m) einer Brücke nach Klasse und OSM-Ebene. */
export function bridgeClearance(cls, layer = 1) {
  const base = cls === 'motorway' || cls === 'trunk' ? 5 : cls === 'path' || cls === 'track' ? 1.9 : cls === 'rail' || cls === 'transit' ? 3.4 : 2.8;
  return base + Math.max(0, (layer || 1) - 1) * 2.5;
}
/** Anstieg vom Widerlager: 0 am Brückenende, 1 nach rampLen Metern (weich). */
export function bridgeRamp(dEnd, clearance) {
  const R = Math.min(30, Math.max(10, clearance * 7));
  const t = dEnd >= R ? 1 : dEnd <= 0 ? 0 : dEnd / R;
  return t * t * (3 - 2 * t);
}
