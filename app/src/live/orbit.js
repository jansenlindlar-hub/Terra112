// Satellitenbahnen rechnen: SGP4 (satellite.js, MIT) aus den Bahnelementen von CelesTrak.
// SGP4 liefert den Ort im TEME-System (äquatorial, Frühlingspunkt des Datums); mit der Sternzeit
// gedreht wird daraus ein erdfester Ort. Genauigkeit: rund 1 km am Tag der Elemente, danach wächst der
// Fehler – nach zwei Wochen sind es bei der ISS (Bahnanhebungen!) leicht Hunderte Kilometer.
// Darum zeigt TERRA einen Satelliten nur, solange seine Elemente höchstens MAX_AGE alt sind.

import { json2satrec, twoline2satrec, propagate, gstime } from '../../vendor/satellite.js';

export const MAX_AGE = 14 * 86400000;
const R_EARTH_KM = 6371;

/** Bahnelemente (aus celestrak.js) rechenfertig machen. Liefert null, wenn sie unbrauchbar sind. */
export function makeSatrec(el) {
  try {
    const rec = el.omm ? json2satrec(el.omm) : el.tle ? twoline2satrec(el.tle[0], el.tle[1]) : null;
    return rec && !rec.error ? rec : null;
  } catch { return null; }
}

/**
 * Ort zum Zeitpunkt ms. → out = [x, y, z] erdfest in Erdradien (x: 0° Länge am Äquator, y: 90° Ost, z: Nordpol), dazu Höhe.
 * frozenGmst: Sternzeit, mit der gedreht wird – für eine Bahnspur "im Raum" bleibt sie für alle Punkte gleich.
 * Rückgabe: { lat, lon, alt (km), r (Erdradien) } oder null bei Rechenfehler (z. B. Satellit verglüht).
 */
export function positionAt(rec, ms, out, frozenGmst = null) {
  const date = new Date(ms);
  let pv;
  try { pv = propagate(rec, date); } catch { return null; }
  const p = pv && pv.position;
  if (!p || !Number.isFinite(p.x)) return null;
  const g = frozenGmst === null ? gstime(date) : frozenGmst, c = Math.cos(g), s = Math.sin(g);
  const x = c * p.x + s * p.y, y = -s * p.x + c * p.y, z = p.z, r = Math.hypot(x, y, z);
  if (out) { out[0] = x / R_EARTH_KM; out[1] = y / R_EARTH_KM; out[2] = z / R_EARTH_KM; }
  return { lat: Math.asin(z / r) * 57.29577951308232, lon: Math.atan2(y, x) * 57.29577951308232, alt: r - R_EARTH_KM, r: r / R_EARTH_KM };
}

export const siderealAt = (ms) => gstime(new Date(ms));

/** Umlaufzeit in Millisekunden. */
export const periodOf = (rec) => ((2 * Math.PI) / rec.no) * 60000;
