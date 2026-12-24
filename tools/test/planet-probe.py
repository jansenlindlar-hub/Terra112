# Probe: Liegt die Erdkugel unter der Welt richtig herum? Blick aus großer Höhe senkrecht nach unten.
from common import *
URL = BASE + '&q=medium&rings=0,0'
def at(alt, pitch, bearing=0):
    return ('js', f"""(async () => {{ const a = __terra; a.ascend = async () => {{}}; a.autopilot.active = false;
      a.player.spawn(0, 0, {alt}, {bearing}, 'glide'); a.rig.pitch = {pitch}; a.rig.zoom = 7.5; a.rig.snap(a.player); a.rig.bearing = {bearing};
      for (let i = 0; i < 10; i++) {{ a.step(0.05); await new Promise(r => setTimeout(r, 30)); }} return Math.round(a.player.pos.y / 1000); }})()""")
STEPS = WAIT + [sun(16, False), run(3, 0.3), at(400000, 1.45), ('shot', 'shots/probe-400.jpg'), at(3000000, 1.45), ('shot', 'shots/probe-3000.jpg'), at(120000, 0.5, 3.14), ('shot', 'shots/probe-south.jpg')]
