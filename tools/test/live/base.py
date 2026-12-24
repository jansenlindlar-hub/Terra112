# Ausgangslage: Kosmos ohne Ebenen – Erde, Sonne, inneres System. Liefert Dreiecke/Zeichenaufrufe als Vergleichswert.
from common import *
Q = os.environ.get('Q', 'medium')
URL = HOST + '/?test&lang=de&q=' + Q
STEP = "async (n, dt) => { for (let i = 0; i < n; i++) { __terra.step(dt); await new Promise(r => setTimeout(r, 15)); } }"
INFO_C = ('js', "(() => { const r = __terra.engine.renderer.info; return { tier: __terra.engine.tierId, calls: r.render.calls, tris: r.render.triangles, points: r.render.points, lines: r.render.lines, progs: r.programs.length, layers: __terra.cosmos.layers.length }; })()")
def go(focus, dist, n=14): return ('js', f"(async () => {{ __terra.cosmos.goTo('{focus}', {dist}); await ({STEP})({n}, 0.25); }})()")
STEPS = [
  ('waitfn', "window.__terra && __terra.state === 'orbit'", 90000),
  ('js', "(async () => { __terra.enterCosmos(); })()"),
  go('earth', 6e7), ('shot', f'shots/base-{Q}-earth.jpg'), INFO_C,
  go('sun', 3e9), ('shot', f'shots/base-{Q}-sun.jpg'), INFO_C,
  go('sun', 4e11), ('shot', f'shots/base-{Q}-inner.jpg'), INFO_C,
]
