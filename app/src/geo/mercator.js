// Web-Mercator-Kachelmathematik. Reine Funktionen, auch im Worker nutzbar.

export const EARTH_RADIUS = 6378137;
export const EARTH_CIRCUMFERENCE = 2 * Math.PI * EARTH_RADIUS;
const RAD = Math.PI / 180;

/** Länge → normierte Mercator-Koordinate 0..1 (0 = 180° W). */
export const lonToMx = (lon) => (lon + 180) / 360;

/** Breite → normierte Mercator-Koordinate 0..1 (0 = Nordrand). */
export function latToMy(lat) {
  const s = Math.sin(Math.max(-85.0511, Math.min(85.0511, lat)) * RAD);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
}

export const mxToLon = (mx) => mx * 360 - 180;

export function myToLat(my) {
  const n = Math.PI - 2 * Math.PI * my;
  return Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))) / RAD;
}

export function tileAt(lat, lon, z) {
  const n = 2 ** z;
  return {
    z,
    x: Math.floor(lonToMx(lon) * n),
    y: Math.max(0, Math.min(n - 1, Math.floor(latToMy(lat) * n))),
  };
}

/** Kachelspalte auf den gültigen Bereich falten (Datumsgrenze). */
export const wrapX = (x, z) => { const n = 2 ** z; return ((x % n) + n) % n; };

export const tileKey = (z, x, y) => `${z}/${x}/${y}`;

/** Meter pro Kachelkante am gegebenen Breitengrad. */
export const tileMetersAt = (lat, z) => (EARTH_CIRCUMFERENCE * Math.cos(lat * RAD)) / 2 ** z;
