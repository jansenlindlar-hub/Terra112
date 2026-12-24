// Ortssuche. Zuerst der eingebaute Atlas (offline), dann – nur auf ausdrückliches
// Absenden, nie beim Tippen – der offene Geocoder Photon (OpenStreetMap-Daten).

import { CONFIG } from '../config.js';
import { searchAtlas, placeName } from './atlas.js';

export async function searchPlaces(query, { lang = 'de', online = true, signal } = {}) {
  const local = searchAtlas(query).map((p) => ({
    name: placeName(p, lang), detail: p.land, lat: p.lat, lon: p.lon, id: p.id, source: 'atlas',
  }));
  if (!online || !CONFIG.sources.geocode || query.trim().length < 2) return local;

  try {
    const url = `${CONFIG.sources.geocode}?q=${encodeURIComponent(query.trim())}&limit=6&lang=${lang === 'de' ? 'de' : 'en'}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    signal?.addEventListener('abort', () => ctrl.abort());
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return local;
    const json = await res.json();
    const remote = (json.features || []).map((f) => {
      const p = f.properties || {};
      const [lon, lat] = f.geometry.coordinates;
      const detail = [p.city && p.city !== p.name ? p.city : null, p.state, p.country].filter(Boolean).join(', ');
      return { name: p.name || p.street || p.city || query, detail, lat, lon, source: 'photon' };
    });
    // Doppelte Treffer (Atlas und Geocoder liegen dicht beieinander) zusammenfassen.
    const out = [...local];
    for (const r of remote) {
      if (!out.some((o) => Math.abs(o.lat - r.lat) < 0.05 && Math.abs(o.lon - r.lon) < 0.05)) out.push(r);
    }
    return out.slice(0, 8);
  } catch {
    return local;
  }
}

/** Liest "47.37, 8.54" oder "47.37 8.54" direkt als Koordinate. */
export function parseCoordinates(text) {
  const m = text.trim().match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)$/);
  if (!m) return null;
  const lat = parseFloat(m[1].replace(',', '.')), lon = parseFloat(m[2].replace(',', '.'));
  if (Math.abs(lat) > 85 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}
