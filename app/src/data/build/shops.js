// Läden und Lokale aus der POI-Ebene der Kartendaten (OpenStreetMap im OpenMapTiles-Schema).
// Gebraucht von den Gebäuden (Schaufenster im Erdgeschoss) und den Schildern (echte Namen).
// Reine Datenverarbeitung ohne three.js – läuft im Worker, notfalls im Hauptthread.

/** POI-Klassen (OpenMapTiles), die ein Ladenlokal mit Schild erwarten lassen. */
const SHOP_CLASSES = new Set(['shop', 'grocery', 'clothing_store', 'bakery', 'butcher', 'alcohol_shop', 'hairdresser', 'laundry', 'restaurant',
  'fast_food', 'cafe', 'bar', 'beer', 'ice_cream', 'pharmacy', 'bank', 'lodging', 'cinema', 'theatre', 'art_gallery', 'bicycle', 'car', 'music', 'library', 'museum']);

export const pickName = (p, lang) => p['name:' + lang] || p['name_' + lang] || p['name:latin'] || p.name || p.name_int || p.name_en || null;

/** Läden und Lokale der Kachel: [{ x, z, name, rank }] in Metern; ohne Unterirdisches. */
export function collectShops(layers, T, lang = 'de') {
  const poi = layers.poi, out = [];
  if (!poi) return out;
  const k = T / poi.extent;
  for (const f of poi.features) {
    if (f.type !== 1 || !SHOP_CLASSES.has(f.props.class)) continue;
    if ((+f.props.layer || 0) < 0 || (+f.props.level || 0) < 0 || f.props.indoor) continue;
    const x = f.geom[0] * k, z = f.geom[1] * k;
    if (x < 0 || z < 0 || x >= T || z >= T) continue;
    out.push({ x, z, name: pickName(f.props, lang), rank: f.props.rank ?? 99, cls: f.props.class });
  }
  return out;
}

