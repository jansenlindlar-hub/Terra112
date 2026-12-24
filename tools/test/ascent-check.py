# Nahtloser Aufstieg: aus 3 km mit gehaltener Leiste bis in die Umlaufbahn – Bildfolge ohne Schleier.
from common import *
import os
Q = os.environ.get('Q', 'medium')
URL = BASE + f'&q={Q}&rings=1,1'
# steigen lassen, bis eine Höhe erreicht ist (die Leiste "halten" = lift 1 über den Prüfzugang)
def climb_to(alt, label):
    return [('js', f"""(async () => {{ const a = __terra; let n = 0;
      while (n++ < 900) {{ if (a.state === 'world' && a.player.pos.y < {alt}) {{ a.input.lift = 1; a.input._testLift = 1; }}
        a.step(0.05); if (n % 3 === 0) await new Promise(r => setTimeout(r, 4));
        const h = a.state === 'cosmos' || a._transit ? a.cosmos.flight.near.alt : a.player.pos.y;
        if (h >= {alt}) break; }}
      return {{ state: a.state, transit: !!a._transit, worldAlt: Math.round(a.player.pos.y), cosmosAlt: Math.round(a.cosmos.flight.near?.alt || 0), n, veil: document.getElementById('veil').classList.contains('is-on') }}; }})()"""),
      ('shot', f'shots/ascent-{Q}-{label}.jpg')]
STEPS = WAIT + [sun(16, False), run(3, 0.3),
  ('js', "(async () => { const a = __terra; a.autopilot.active = false; a.player.spawn(0, 0, 3000, 3.6, 'glide'); a.rig.pitch = 0.14; a.rig.zoom = 7.5; a.rig.snap(a.player); a.rig.bearing = 3.6; a.step(0.05); return a.player.mode; })()"),
]
for alt, label in [(8000, '1-8km'), (20000, '2-20km'), (45000, '3-45km'), (61500, '4-blend-a'), (66000, '5-blend-b'), (75000, '6-75km'), (105000, '7-105km'), (300000, '8-300km')]:
    STEPS += climb_to(alt, label)
STEPS += [('js', "(async () => { const a = __terra; for (let i = 0; i < 120; i++) { a.step(0.05); } return { state: a.state, script: !!a.cosmos.flight.script, alt: Math.round(a.cosmos.flight.near.alt / 1000), suit: a.cosmos._avatarSuit, hud: !document.getElementById('hud').hidden }; })()"), ('shot', f'shots/ascent-{Q}-9-orbit.jpg')]
