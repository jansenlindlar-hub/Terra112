# Die Figur im Flug aus der Nähe: Rückansicht in Ruhe und unter Schub, zur Prüfung auch von vorn und von der Seite.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
TAG = os.environ.get('TAG', 'figure')
pump = "for (let k = 0; k < N; k++) { a.step(0.1); await new Promise(r => setTimeout(r, 30)); }"
def view(rot, thrust=0, n=8):
    return js(f"(async () => {{ const a = __terra, c = a.cosmos; c.flight.camDist = 3.4; c.avatar.root.rotation.y = {rot}; const N = {n}; for (let k = 0; k < N; k++) {{ a.input.move.y = {thrust}; a.step(0.1); await new Promise(r => setTimeout(r, 30)); }} a.input.move.y = 0; return {{ builtIn: c.avatar.builtIn, thrust: +c.flight.thrust.toFixed(2) }}; }})()")
STEPS = READY + [TEX,
  js("(async () => { const a = __terra; a.enterCosmos(); const N = 6; " + pump + " a.setCosmosMode('flight'); " + pump + " return a.cosmos.mode; })()"),
  view(0), shot(f'{TAG}-{Q}-back'),
  view(0, 1, 14), shot(f'{TAG}-{Q}-thrust'),
  view(2.4), shot(f'{TAG}-{Q}-front'),
  view(1.5), shot(f'{TAG}-{Q}-side'), BAD,
]
