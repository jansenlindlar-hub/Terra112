# Passanten: entstehen auf Gehwegen, gehen, werden gezeichnet. Bild: die Figur neben dem nächsten Passanten.
from common import *
import os
Q = os.environ.get('Q', 'medium')
URL = BASE + f'&q={Q}&rings=1,0'
FIND = """(async () => { const a = __terra; for (let i = 0; i < 80; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 15)); }
  const on = a.people.walkers.filter(w => w.on && w.figure.root.visible);
  if (!on.length) return { count: a.people.count, on: a.people.walkers.filter(w => w.on).length, visible: 0, lanes: a.traffic.lanes.length };
  const p = a.player.pos; on.sort((u, v) => Math.hypot(u.x - p.x, u.z - p.z) - Math.hypot(v.x - p.x, v.z - p.z));
  const w = on[%s], b = Math.atan2(w.x - (w.x - 5), -(w.z - (w.z + 5)));
  a.autopilot.active = false; a.player.spawn(w.x - 4.5, w.z + 4.5, a.world.ground(w.x - 4.5, w.z + 4.5), Math.PI / 4, 'walk');
  a.rig.pitch = 0.12; a.rig.zoom = 4.2; a.rig.snap(a.player); a.rig.bearing = Math.PI / 4;
  for (let i = 0; i < 8; i++) { a.step(0.03); await new Promise(r => setTimeout(r, 20)); }
  return { count: a.people.count, visible: on.length, speeds: on.map(x => +x.speed.toFixed(2)), nearest: Math.round(Math.hypot(w.x - a.player.pos.x, w.z - a.player.pos.z)), inside: a.world.collision.insideBuilding(w.x, w.z, a.world.ground(w.x, w.z) + 1), calls: a.engine.renderer.info.render.calls }; })()"""
STEPS = WAIT + [
  sun(14, False), run(3, 0.3), view(60, -40, 0, 0.6, 0.1, 5, 'walk'),
  ('js', FIND % '0'), ('shot', f'shots/people-{Q}-a.jpg'),
  ('js', FIND % '1'), ('shot', f'shots/people-{Q}-b.jpg'),
  ('js', "(async () => { const a = __terra, e = a.world.env; e.setStagedWeather('storm'); for (let i = 0; i < 50; i++) { a.step(0.2); } return { storm: +e.state.storm.toFixed(2), speeds: a.people.walkers.filter(w => w.on).map(x => +x.speed.toFixed(1)) }; })()"),
  INFO,
]
