# Schräger Boden: sucht in der geladenen Kachel einen freien Hang und stellt die Figur quer und längs dazu.
from avatar.world_common import *
Q = os.environ.get('Q', 'medium')
URL = world(Q, os.environ.get('RINGS', '1,0'))
FIND = """(() => { const a = __terra, w = a.world; let best = null;
  for (let x = -2400; x <= 2400; x += 30) for (let z = -2400; z <= 2400; z += 30) {
    if (!w.groundKnown(x, z)) continue; const g = w.ground(x, z);
    if (w.collision.insideBuilding(x, z, g + 1) || w.collision.isWater(x, z) || w.collision.roofAt(x, z, g + 50) > g) continue;
    const gx = (w.ground(x + 2, z) - w.ground(x - 2, z)) / 4, gz = (w.ground(x, z + 2) - w.ground(x, z - 2)) / 4, m = Math.hypot(gx, gz);
    let free = true; for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) if (w.collision.insideBuilding(x + dx, z + dz, g + 1)) free = false;
    if (free && m > 0.08 && m < 0.32 && (!best || m > best.m)) best = { x, z, m: +m.toFixed(3), gx, gz };
  }
  window.__slope = best; return best; })()"""
def at(mode_heading, cam, name):
    return [('js', f"""(() => {{ const s = window.__slope, a = __terra; if (!s) return 'kein Hang'; const up = Math.atan2(s.gx, -s.gz); const h = up + {mode_heading};
      if (a.autopilot) a.autopilot.active = false; a.player.spawn(s.x, s.z, a.world.ground(s.x, s.z), h, 'walk'); a.rig.pitch = 0.1; a.rig.zoom = 2.7; a.rig.snap(a.player); a.rig.bearing = h + {cam}; a.rig._idle = -1e9; return {{ heading: +h.toFixed(2) }}; }})()"""),
      frames(14, 0.05), shot(name), ('js', "(() => { const s = __terra.avatars._state; return { feet: s.feet.map((v) => +v.toFixed(3)), slope: +s.slope.toFixed(3) }; })()")]
STEPS = WAIT + AVATAR + [sun(40, False), ('js', FIND)] + at(1.57, 3.14, f'slope-{Q}-across-front') + at(1.57, 0.0, f'slope-{Q}-across-back') + at(0.0, 1.57, f'slope-{Q}-up-side') + at(3.14, 1.57, f'slope-{Q}-down-side')
