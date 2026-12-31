// Sonne und Mond für jeden Ort und jeden Zeitpunkt.
// Formeln nach den gängigen Näherungen der Astronomie (wie in "Astronomy
// Answers" beschrieben); genau genug für Licht, Schatten und Mondphase.
// Richtungen im lokalen System: x = Osten, y = oben, z = Süden.

const RAD = Math.PI / 180;
const DAY_MS = 86400000;
const J1970 = 2440588;
const J2000 = 2451545;
const OBLIQUITY = RAD * 23.4397;

const toDays = (ms) => ms / DAY_MS - 0.5 + J1970 - J2000;

const rightAscension = (l, b) => Math.atan2(Math.sin(l) * Math.cos(OBLIQUITY) - Math.tan(b) * Math.sin(OBLIQUITY), Math.cos(l));
const declination = (l, b) => Math.asin(Math.sin(b) * Math.cos(OBLIQUITY) + Math.cos(b) * Math.sin(OBLIQUITY) * Math.sin(l));
const azimuthOf = (H, phi, dec) => Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
const altitudeOf = (H, phi, dec) => Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
const siderealTime = (d, lw) => RAD * (280.16 + 360.9856235 * d) - lw;

function sunCoords(d) {
  const M = RAD * (357.5291 + 0.98560028 * d);
  const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + RAD * 102.9372 + Math.PI;
  return { dec: declination(L, 0), ra: rightAscension(L, 0) };
}

function moonCoords(d) {
  const L = RAD * (218.316 + 13.176396 * d);
  const M = RAD * (134.963 + 13.064993 * d);
  const F = RAD * (93.272 + 13.22935 * d);
  const l = L + RAD * 6.289 * Math.sin(M);
  const b = RAD * 5.128 * Math.sin(F);
  return { ra: rightAscension(l, b), dec: declination(l, b), dist: 385001 - 20905 * Math.cos(M) };
}

/** Azimut (0 = Süden, positiv nach Westen) + Höhe → Richtungsvektor [x, y, z]. */
function toDir(az, alt, out) {
  const c = Math.cos(alt);
  out[0] = -Math.sin(az) * c;
  out[1] = Math.sin(alt);
  out[2] = Math.cos(az) * c;
  return out;
}

/** Sonnenstand: Höhe in Radiant, Kompasskurs in Grad, Richtungsvektor zur Sonne. */
export function sunPosition(ms, lat, lon) {
  const d = toDays(ms), lw = -lon * RAD, phi = lat * RAD;
  const c = sunCoords(d);
  const H = siderealTime(d, lw) - c.ra;
  const az = azimuthOf(H, phi, c.dec), alt = altitudeOf(H, phi, c.dec);
  return { altitude: alt, azimuth: az, bearing: ((az / RAD + 180) % 360 + 360) % 360, dir: toDir(az, alt, [0, 0, 0]) };
}

export function moonPosition(ms, lat, lon) {
  const d = toDays(ms), lw = -lon * RAD, phi = lat * RAD;
  const c = moonCoords(d);
  const H = siderealTime(d, lw) - c.ra;
  const az = azimuthOf(H, phi, c.dec), alt = altitudeOf(H, phi, c.dec);
  return { altitude: alt, azimuth: az, dir: toDir(az, alt, [0, 0, 0]) };
}

/** Beleuchteter Anteil des Mondes 0..1 und Phase 0..1 (0 = Neumond, 0.5 = Vollmond). */
export function moonIllumination(ms) {
  const d = toDays(ms), s = sunCoords(d), m = moonCoords(d);
  const sdist = 149598000;
  const phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
  const inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
  const angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
  return { fraction: (1 + Math.cos(inc)) / 2, phase: 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI };
}

/** Der Punkt der Erde, über dem die Sonne gerade im Zenit steht. */
export function subsolarPoint(ms) {
  const d = toDays(ms), c = sunCoords(d);
  let lon = ((c.ra - siderealTime(d, 0)) / RAD) % 360;
  if (lon > 180) lon -= 360;
  if (lon < -180) lon += 360;
  return { lat: c.dec / RAD, lon };
}

/** Drehwinkel des Sternhimmels (lokale Sternzeit) in Radiant. */
export function localSiderealAngle(ms, lon) {
  return siderealTime(toDays(ms), -lon * RAD) % (2 * Math.PI);
}

/** Sonnenhöhe in Grad – die Kurzform für Stimmungs-Suche und Anzeige. */
export const sunAltitudeDeg = (ms, lat, lon) => sunPosition(ms, lat, lon).altitude / RAD;

/** Zonenzeit aus dem Längengrad (volle Stunden), falls keine Zeitzone bekannt ist (Sekunden ab UTC). */
export const solarOffsetSeconds = (lon) => Math.round(lon / 15) * 3600;
