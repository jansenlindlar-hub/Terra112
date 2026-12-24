# Ausgangsbild vor dem Umbau: Orbit-Globus und einige Kosmos-Ansichten.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
TAG = os.environ.get('TAG', 'base')
def cosmos(key, dist, n=14): return js(f"(async () => {{ const a = __terra; if (a.state !== 'cosmos') a.enterCosmos(); a.cosmos.goTo('{key}', {dist}); for (let i = 0; i < {n}; i++) {{ a.step(0.4); await new Promise(r => setTimeout(r, 20)); }} }})()")
STEPS = READY + [
  js("(() => { __terra.globe.setView(30, 10); __terra.globe.idle = 0; })()"), run(3), shot(f'{TAG}-{Q}-orbit'), INFO,
  cosmos('earth', 3.2e7), shot(f'{TAG}-{Q}-earth'), INFO,
  cosmos('moon', 9e6), shot(f'{TAG}-{Q}-moon'),
  cosmos('mars', 1.6e7), shot(f'{TAG}-{Q}-mars'),
  cosmos('jupiter', 3.6e8), shot(f'{TAG}-{Q}-jupiter'),
  cosmos('saturn', 4.6e8), shot(f'{TAG}-{Q}-saturn'),
  cosmos('sun', 4.5e9), shot(f'{TAG}-{Q}-sun'),
  cosmos('sun', 7e11), shot(f'{TAG}-{Q}-inner'),
  cosmos('sun', 6.5e17), shot(f'{TAG}-{Q}-stars'),
]
