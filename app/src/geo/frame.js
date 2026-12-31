// GeoFrame – das lokale Bezugssystem der Welt.
//
// Die Erde ist zu groß für 32-Bit-Koordinaten. TERRA rechnet deshalb überall,
// wo es zählt (Speicher, Netzwerk, Avatare), in geografischen Koordinaten und
// projiziert nur fürs Rendern in ein lokales, metrisches System:
//   x = Osten, y = Höhe über Meer, z = Süden   (Einheit: Meter)
// Der Ursprung liegt am Ankunftsort. Wandert jemand sehr weit, wird neu
// verankert (World.reanchor). Avatare anderer Menschen brauchen so nie eine
// gemeinsame Szene – nur lat/lon/alt.

import { EARTH_CIRCUMFERENCE, lonToMx, latToMy, mxToLon, myToLat } from './mercator.js';

const RAD = Math.PI / 180;

export class GeoFrame {
  constructor(lat = 0, lon = 0) { this.set(lat, lon); }

  set(lat, lon) {
    this.lat0 = lat;
    this.lon0 = lon;
    this.mx0 = lonToMx(lon);
    this.my0 = latToMy(lat);
    // Meter pro normierter Mercator-Einheit am Ursprung.
    this.scale = EARTH_CIRCUMFERENCE * Math.cos(lat * RAD);
  }

  /** Geografisch → lokal (Meter). */
  toLocal(lat, lon, out = {}) {
    let dx = lonToMx(lon) - this.mx0;
    if (dx > 0.5) dx -= 1; else if (dx < -0.5) dx += 1;
    out.x = dx * this.scale;
    out.z = (latToMy(lat) - this.my0) * this.scale;
    return out;
  }

  /** Lokal (Meter) → geografisch. */
  toGeo(x, z, out = {}) {
    let mx = this.mx0 + x / this.scale;
    mx -= Math.floor(mx);
    out.lon = mxToLon(mx);
    out.lat = myToLat(this.my0 + z / this.scale);
    return out;
  }

  /** Kantenlänge einer Kachel der Zoomstufe z in lokalen Metern. */
  tileSize(z) { return this.scale / 2 ** z; }

  /** Lokale Position der Nordwest-Ecke einer Kachel. */
  tileOrigin(z, x, y, out = {}) {
    const n = 2 ** z;
    out.x = (x / n - this.mx0) * this.scale;
    out.z = (y / n - this.my0) * this.scale;
    return out;
  }

  /** Kachelindex (ungefaltet) an einer lokalen Position. */
  tileAtLocal(x, z, zoom, out = {}) {
    const n = 2 ** zoom;
    out.x = Math.floor((this.mx0 + x / this.scale) * n);
    out.y = Math.max(0, Math.min(n - 1, Math.floor((this.my0 + z / this.scale) * n)));
    return out;
  }
}
