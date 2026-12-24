# Nahansicht jedes Körpers auf der Karte (Blick auf die Tagseite, schräg zur Sonne) und die Stufen der Leiter.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
TAG = os.environ.get('TAG', 'body')
ONLY = os.environ.get('ONLY', '')
ENTER = js("(async () => { const a = __terra; a.enterCosmos(); for (let i = 0; i < 6; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 20)); } return a.state; })()")
# Kamera so stellen, dass die Sonne schräg hinter ihr steht (phase = Winkel Sonne–Körper–Kamera in Grad)
def look(key, radii, phase=38, up=12, n=10):
    return js(f"""(async () => {{ const a = __terra, c = a.cosmos; c.goTo('{key}', c.constructor ? {radii} * (await import('/src/cosmos/bodies.js')).BODIES['{key}'].r : 1);
      a.step(0.01); const p = c.pos['{key}'], s = c.pos.sun; let d = [s[0]-p[0], s[1]-p[1], s[2]-p[2]]; if ('{key}' === 'sun') d = [1, 0.3, 0];
      const yaw = Math.atan2(d[0], -d[1]) + {phase} * Math.PI / 180; c.yaw = yaw; c.pitch = {up} * Math.PI / 180; c._turn = null;
      c.logD = c.logTarget; c.offset = [0, 0, 0];
      for (let i = 0; i < {n}; i++) {{ a.step(0.25); await new Promise(r => setTimeout(r, 40)); }}
      const b = c.bodies['{key}']; return {{ key: '{key}', real: b ? b.real : c.earth.real }}; }})()""")
BODYLIST = [('earth', 3.4), ('moon', 3.6), ('mercury', 3.6), ('venus', 3.6), ('mars', 3.6), ('jupiter', 3.9), ('saturn', 6.6), ('uranus', 3.8), ('neptune', 3.8), ('sun', 4.6),
            ('io', 3.6), ('europa', 3.6), ('ganymede', 3.6), ('callisto', 3.6), ('titan', 3.6)]
STEPS = READY + [TEX, ENTER]
for key, r in BODYLIST:
    if ONLY and key not in ONLY.split(','): continue
    STEPS += [look(key, r, n=4), ('wait', 600), look(key, r), shot(f'{TAG}-{Q}-{key}')]
# die Mondsysteme im Ganzen: Jupiter mit seinen vier großen Monden, Saturn mit Titan (Bahnen und Namen)
if not ONLY or 'systems' in ONLY.split(','):
    STEPS += [look('jupiter', 46, phase=20, up=24), js("__terra.cosmos.labels.map(l => l.name)"), shot(f'{TAG}-{Q}-system-jupiter'),
              look('saturn', 40, phase=20, up=24), js("__terra.cosmos.labels.map(l => l.name)"), shot(f'{TAG}-{Q}-system-saturn')]
STEPS += [INFO, BAD]
