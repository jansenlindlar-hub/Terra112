# Die Welt aus großer Höhe: Erdkugel unter den Kacheln, Himmel wird schwarz, Horizont krümmt sich.
from common import *
import os
Q = os.environ.get('Q', 'medium')
ALTS = [int(x) for x in os.environ.get('ALTS', '2500,6000,14000,30000,58000').split(',')]
URL = BASE + f'&q={Q}&rings=1,1'
def at(alt, pitch):
    return ('js', f"""(async () => {{ const a = __terra; a.ascend = async () => {{}}; a.autopilot.active = false;
      a.player.spawn(0, 0, {alt}, 3.6, 'glide'); a.rig.pitch = {pitch}; a.rig.zoom = 7.5; a.rig.snap(a.player); a.rig.bearing = 3.6;
      for (let i = 0; i < 14; i++) {{ a.step(0.05); await new Promise(r => setTimeout(r, 30)); }}
      const e = a.planet.earth; return {{ alt: Math.round(a.player.pos.y), air: +a.world.env.state.air.toFixed(3), earth: e.group.visible, real: e.real, far: Math.round(a.engine.camera.far / 1000), stars: +a.engine.sky.uniforms.uStars.value.toFixed(2) }}; }})()""")
STEPS = WAIT + [sun(16, False), run(3, 0.3)]
for alt in ALTS:
    STEPS += [at(alt, 0.16), ('shot', f'shots/climb-{Q}-{alt}.jpg')]
STEPS += [INFO]
