// USGS Earthquake Hazards Program – Erdbeben der letzten Stunden als GeoJSON (gemeinfrei, US-Behörde).
//   https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/{significant|4.5|2.5|1.0|all}_{hour|day|week|month}.geojson
//   Die Dateien werden laut USGS jede Minute erneuert; öfter als das abzurufen bringt nichts.
// Format (USGS "GeoJSON Summary Format", api 2.x):
//   { type:"FeatureCollection", metadata:{ generated, url, title, status, api, count },
//     features:[{ type:"Feature", id:"us7000u7v7",
//       properties:{ mag:5, place:"111 km SW of Bandar Lampung, Indonesia", time:1797931813456 (ms UTC), updated, tz, url, detail,
//                    felt, cdi, mmi, alert:"green"|null, status, tsunami:0|1, sig, net, code, ids, sources, types, nst, dmin, rms, gap,
//                    magType:"mb", type:"earthquake", title },
//       geometry:{ type:"Point", coordinates:[Länge, Breite, Tiefe in km] } }, …], bbox:[…] }
// Browserzugriff (CORS): USGS bietet die Feeds ausdrücklich für Programme an (auch als JSONP mit eqfeed_callback);
// eine Drittquelle nennt "Access-Control-Allow-Origin: *". Selbst geprüft ist es nicht → docs/live.md.

import { num } from './time.js';

/** → { generated, title, quakes: [{ id, t, mag, lat, lon, depth, place, tsunami, alert, sig, url }] } – jüngste zuerst. */
export function parseQuakes(json) {
  if (!json || !Array.isArray(json.features)) return null;
  const quakes = [];
  for (const f of json.features) {
    const p = f?.properties, c = f?.geometry?.coordinates;
    if (!p || !Array.isArray(c)) continue;
    if (p.type && p.type !== 'earthquake') continue; // Sprengungen, Steinbrüche … sind keine Beben
    const mag = num(p.mag), t = num(p.time), lon = num(c[0]), lat = num(c[1]);
    if (mag === null || t === null || lat === null || lon === null || Math.abs(lat) > 90) continue;
    quakes.push({ id: f.id || p.code || `${t}`, t, mag, lat, lon: ((lon + 540) % 360) - 180, depth: num(c[2], 0), place: p.place || '', tsunami: p.tsunami === 1, alert: p.alert || null, sig: num(p.sig, 0), url: p.url || null });
  }
  quakes.sort((a, b) => b.t - a.t);
  return { generated: num(json.metadata?.generated), title: json.metadata?.title || '', quakes };
}
