// JPL Small-Body Database – nahe Vorbeiflüge von Asteroiden und Kometen (NASA/JPL, gemeinfrei).
//   https://ssd-api.jpl.nasa.gov/cad.api?dist-max=10LD&date-min=now&date-max=%2B60&sort=date&fullname=true&diameter=true
//   Doku: https://ssd-api.jpl.nasa.gov/doc/cad.html (Version 1.5). JPL bittet darum, nie mehrere Abrufe gleichzeitig zu stellen.
// Format: { signature:{source,version}, count:8,
//           fields:["des","orbit_id","jd","cd","dist","dist_min","dist_max","v_rel","v_inf","t_sigma_f","h","diameter","diameter_sigma","fullname"],
//           data:[["2026 YO1","3","2461398.280824941","2026-Dec-23 18:44","0.00640819304211868",…,null,null,"       (2026 YO1)"], …] }
//   Alle Zahlen kommen als Zeichenketten. jd/cd: Zeitpunkt in TDB (≈ UTC + 69 s). dist…: AE. v_rel: km/s. h: absolute Helligkeit.
//   diameter [km] nur, wenn gemessen – sonst null (dann lässt sich aus h nur eine Spanne schätzen).
// Browserzugriff (CORS): in der Doku nicht erwähnt → unbekannt.

import { num } from './time.js';

const AU_KM = 149597870.7, LD_KM = 384400;

/** → [{ des, name, t (ms), dist (AE), distLD, distMin, distMax, vRel, h, diameter (km|null), sizeRange: [min,max] m }] nach Zeit. */
export function parseCad(json) {
  if (!json || !Array.isArray(json.fields) || !Array.isArray(json.data)) return null;
  const col = {}; json.fields.forEach((f, i) => { col[f] = i; });
  const out = [];
  for (const r of json.data) {
    if (!Array.isArray(r)) continue;
    const jd = num(r[col.jd]), dist = num(r[col.dist]);
    if (jd === null || dist === null) continue;
    const h = num(r[col.h]), diameter = col.diameter !== undefined ? num(r[col.diameter]) : null;
    // Größe aus der absoluten Helligkeit: D = 1329 km / sqrt(Albedo) · 10^(−H/5); Albedo 0,25 … 0,05 (übliche Spanne)
    const size = (albedo) => (h === null ? null : Math.round((1329000 / Math.sqrt(albedo)) * 10 ** (-h / 5)));
    out.push({
      des: String(r[col.des] ?? '').trim(), name: String(r[col.fullname] ?? r[col.des] ?? '').trim().replace(/^\((.*)\)$/, '$1'),
      t: Math.round((jd - 2440587.5) * 86400000), dist, distLD: (dist * AU_KM) / LD_KM, distMin: num(r[col.dist_min]), distMax: num(r[col.dist_max]),
      vRel: num(r[col.v_rel]), h, diameter, sizeRange: h === null ? null : [size(0.25), size(0.05)],
    });
  }
  return out.sort((a, b) => a.t - b.t);
}
