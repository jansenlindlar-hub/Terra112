# Nahtloser Wiedereintritt: aus der Umlaufbahn über Zürich zurück – Glühen, Übergabe in 60 km, Sturz, Anflug.
from common import *
import os
Q = os.environ.get('Q', 'medium')
URL = BASE + f'&q={Q}&rings=1,1'
UP = """(async () => { const a = __terra; a.autopilot.active = false; a.player.spawn(0, 0, 30000, 3.6, 'glide'); a.rig.pitch = 0.14; a.rig.snap(a.player); a.rig.bearing = 3.6;
  let n = 0; while (n++ < 1500 && !(a.state === 'cosmos' && !a.cosmos.flight.script)) { if (a.state === 'world') a.input.lift = 1; a.step(0.05); if (n % 4 === 0) await new Promise(r => setTimeout(r, 3)); }
  a.input.lift = 0; return { state: a.state, alt: Math.round(a.cosmos.flight.near.alt / 1000), n }; })()"""
# weiter, bis eine Bedingung gilt; die Welt-/Kosmos-Höhe wird gemeldet
def until(cond, label, limit=1200):
    return [('js', f"""(async () => {{ const a = __terra; let n = 0;
      const H = () => (a.state === 'world' || a.state === 'descent') && a.player.spawned ? a.player.pos.y : a.cosmos.flight.near.alt;
      while (n++ < {limit}) {{ a.step(0.05); await new Promise(r => setTimeout(r, 6)); const h = H(); if ({cond}) break; }}
      return {{ state: a.state, transit: !!a._transit, alt: Math.round(H()), fade: +a.cosmos.fade.toFixed(2), agl: Math.round(a.player.agl || 0), tiles: +a.world.tiles.progress.toFixed(2), veil: document.getElementById('veil').classList.contains('is-on'), n }}; }})()"""),
      ('shot', f'shots/descent-{Q}-{label}.jpg')]
STEPS = WAIT + [sun(16, False), run(3, 0.3), ('js', UP),
  ('js', "(() => { const a = __terra; a.landFromCosmos({ lat: 47.3703, lon: 8.5446, name: 'Zürich' }); return a.state; })()")]
for cond, label in [("h < 250000", '1-250km'), ("h < 100000", '2-100km'), ("h < 80000", '3-80km'), ("a._transit && a._transit.t > 0.5", '4-blend-a'), ("a._transit && a._transit.t > 1.3", '5-blend-b'),
                    ("a.state === 'world' && h < 30000", '6-30km'), ("a.state === 'world' && h < 6000", '7-6km'), ("a.state === 'world' && a.player.agl < 1200", '8-1km'), ("a.state === 'world' && a.player.agl < 120", '9-anflug')]:
    STEPS += until(cond, label)
STEPS += [INFO]
