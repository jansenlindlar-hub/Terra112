# Orbit-Globus: Tag-, Nacht- und Dämmerungsseite; Hoch- oder Querformat (VIEW=land).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
TAG = os.environ.get('TAG', 'orbit')
if os.environ.get('VIEW') == 'land': VIEW = (1180, 760); MOBILE = False; TAG += '-land'
# Blick auf die Erde relativ zum Sonnenpunkt: dlon = 0 Tagseite, 180 Nachtseite, 90 Dämmerung
def face(dlon, lat=None, zoom=1.0): return js(f"(async () => {{ const m = await import('/src/geo/astro.js'); const a = __terra, s = m.subsolarPoint(a.world.env.now()); a.globe.setView({ 'null' if lat is None else lat } ?? s.lat * 0.6, s.lon + ({dlon})); a.globe.zoom = {zoom}; a.globe.idle = 0; a.ui.orbit.select(null); return {{ sun: s }}; }})()")
STEPS = READY + [TEX, run(14, 0.1),
  face(-25), run(3), shot(f'{TAG}-{Q}-day'), INFO,
  face(180), run(3), shot(f'{TAG}-{Q}-night'),
  face(88), run(3), shot(f'{TAG}-{Q}-dusk'),
  face(-100, zoom=0.5), run(3), shot(f'{TAG}-{Q}-dawn-near'),
  js("(() => { const a = __terra; a.globe.setView(47, 8); a.globe.zoom = 0.45; a.globe.idle = 0; })()"), run(3), shot(f'{TAG}-{Q}-europe'),
]
