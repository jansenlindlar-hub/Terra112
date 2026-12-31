// Was der Begleiter über den Augenblick weiß: Ort, Blick, Zeit, Wetter und die benannten Dinge ringsum.
// Alles stammt aus dem, was TERRA ohnehin geladen hat (OpenStreetMap-Namen, Sonnenstand, Wetter) –
// es wird nichts erfunden und nichts vom echten Standort der Person verwendet.

import { BODIES } from '../../cosmos/bodies.js';

const POINTS = { de: ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'], en: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] };
export const compass = (bearing, lang = 'de') => (POINTS[lang] || POINTS.en)[((Math.round(bearing / (Math.PI / 4)) % 8) + 8) % 8];

/** Kontext am Boden und in der Luft. */
function worldContext(app, lang) {
  const p = app.player, w = app.world, env = w.env, st = env.state;
  const g = w.toGeo(p.pos.x, p.pos.z, {});
  const here = w.labels.placeAt(p.pos.x, p.pos.z);
  const high = p.agl > 150;
  const found = w.labels.nearby(p.pos.x, p.pos.z, high
    ? { pois: 4, poiRange: 600, places: 8, placeRange: 6000, peaks: 4, peakRange: 45000, towns: 4, townRange: 40000 }
    : { pois: 9, poiRange: 350, places: 6, placeRange: 2500, peaks: 2, peakRange: 30000, towns: 2, townRange: 40000 });
  const seen = new Set();
  const nearby = [];
  for (const n of found.sort((a, b) => a.d - b.d)) {
    if (!n.name || seen.has(n.name)) continue;
    seen.add(n.name);
    nearby.push({ name: n.name, kind: n.cls || n.kind, meters: Math.round(n.d / 10) * 10, direction: compass(Math.atan2(n.x - p.pos.x, -(n.z - p.pos.z)), lang) });
  }
  const wx = env.weather;
  return {
    scene: 'earth',
    place: app.journal.current?.name || here.town || null,
    town: here.town || null, district: here.local || null,
    street: p.agl < 40 ? w.labels.streetAt(p.pos.x, p.pos.z, 30) : null,
    lat: +g.lat.toFixed(4), lon: +g.lon.toFixed(4),
    heightAboveGround: Math.round(p.agl), moving: p.mode === 'walk' ? 'on foot' : 'flying',
    lookingTowards: compass(app.rig.bearing, lang),
    localTime: env.localTime().text, sunAltitudeDeg: Math.round(st.sunAlt),
    weather: { kind: wx.kind, temperatureC: typeof wx.temperature === 'number' ? Math.round(wx.temperature) : null, measured: !!wx.known && !wx.staged },
    nearby: nearby.slice(0, 14),
  };
}

/** Kontext im Kosmos und über dem Globus. */
function spaceContext(app, lang) {
  if (app.state === 'cosmos') {
    const c = app.cosmos;
    return { scene: 'space', focus: c.focus, focusName: BODIES[c.focus]?.[lang] || BODIES[c.focus]?.de || c.focus, mode: c.mode };
  }
  return { scene: 'orbit', lat: +(app.globe.lat ?? 0).toFixed(1), lon: +(app.globe.lon ?? 0).toFixed(1) };
}

export function buildContext(app, lang) {
  return app.state === 'world' && app.player.spawned ? worldContext(app, lang) : spaceContext(app, lang);
}
