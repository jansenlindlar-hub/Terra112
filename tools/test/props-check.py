# Ausstattung des Nahbereichs: Was steht um den Startpunkt, und wo? Dazu Bilder auf Augenhöhe vor dem nächsten Café.
from common import *
import os
Q = os.environ.get('Q', 'medium')
URL = BASE + f'&q={Q}&rings=1,0'
PROBE = """(async () => { const a = __terra, P = a.world.tiles.props; await P.ready; for (let i = 0; i < 12; i++) { a.step(0.05); await new Promise(r => setTimeout(r, 30)); }
  const out = { stats: P.stats(), failed: !!P.failed, tiles: [] };
  const names = ['bistro','kaffee','zeitung','stuhl','menu','plakatrahmen','markise','topf','bank','festmacher','gully','stadtrad','steingruppe','schilf','holzstapel'];
  for (const rec of a.world.tiles.near.values()) { if (!rec.propData) { out.tiles.push([rec.key, rec.propState, rec.propOn || false]); continue; }
    const by = {}; const d = rec.propData.inst; for (let i = 0; i < d.length; i += 9) by[names[d[i]]] = (by[names[d[i]]] || 0) + 1;
    out.tiles.push([rec.key, rec.propState, rec.propOn || false, by, 'Plakate ' + rec.propData.posters.length / 7, 'Körper ' + rec.propData.solids.length / 4, 'Orte ' + rec.propData.spots.length / 5]); }
  const kinds = { cafe: 1, water: 2, poster: 3, stop: 4, bench: 5 };
  out.spots = {}; for (const [k, id] of Object.entries(kinds)) out.spots[k] = P.spotsNear(id, 0, 0, 420).slice(0, 8).map(s => [Math.round(s.x), Math.round(s.z), +(s.yaw * 57.3).toFixed(0)]);
  return out; })()"""
# vor das nächste Café (Art 1) bzw. den nächsten Ort der Art k treten: dist Meter vor der Wand, Blick zur Wand, seitlich versetzt
def before(kind, nth, dist, side=0.0, zoom=3.0, pitch=0.05, mode='walk', turn=0.0):
    return ('js', f"""(async () => {{ const a = __terra, P = a.world.tiles.props, s = P.spotsNear({kind}, a.player.pos.x, a.player.pos.z, 500)[{nth}]; if (!s) return 'kein Ort';
      const k = {kind} === 3 ? -1 : 1, nx = Math.sin(s.yaw) * k, nz = Math.cos(s.yaw) * k, x = s.x + nx * {dist} - nz * {side}, z = s.z + nz * {dist} + nx * {side}, b = Math.atan2(-nx, nz) + {turn};
      a.autopilot.active = false; a.player.spawn(x, z, a.world.ground(x, z), b, '{mode}'); a.rig.pitch = {pitch}; a.rig.zoom = {zoom}; a.rig.snap(a.player); a.rig.bearing = b;
      for (let i = 0; i < 10; i++) {{ a.step(0.1); await new Promise(r => setTimeout(r, 30)); }}
      const g = a.world.frame.toGeo(x, z); return {{ x: Math.round(x), z: Math.round(z), lat: +g.lat.toFixed(5), lon: +g.lon.toFixed(5), bearing: Math.round(b * 57.3), props: P.stats() }}; }})()""")
TIME = ('js', "(() => { const e = __terra.world.env; e.timeOffset = Date.UTC(2026, 5, 21, 9, 30) - Date.now(); e._clock = 99; e.liveWeather = false; e._weatherToken++; e.setStagedWeather('clear'); })()")
STEPS = WAIT + [TIME, ('js', PROBE),
  before(1, 0, 5.5, 1.5), run(4, 0.2), ('shot', f'shots/props-{Q}-cafe-a.jpg'), INFO,
  before(1, 0, 2.6, -0.8, 1.6, 0.22), run(3, 0.2), ('shot', f'shots/props-{Q}-cafe-nah.jpg'),
  before(1, 1, 9, 3, 4.0, 0.02, 'walk', 0.5), run(3, 0.2), ('shot', f'shots/props-{Q}-cafe-b.jpg'),
  before(3, 0, 3.2, 0.3, 1.6, 0.05), run(3, 0.2), ('shot', f'shots/props-{Q}-plakat.jpg'),
]
