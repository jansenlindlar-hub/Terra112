# Bausteine für die Szenarien der Live-Ebenen (Kosmos ohne Landung – schnell).
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from common import *

Q = os.environ.get('Q', 'medium')
MODE = os.environ.get('LIVE', 'archive')        # archive | mock | off
def url(extra=''): return HOST + f'/?test&lang={os.environ.get("LANG_UI", "de")}&q={Q}&live={MODE}' + extra
STEP = "async (n, dt) => { for (let i = 0; i < n; i++) { __terra.step(dt); await new Promise(r => setTimeout(r, 12)); } }"
READY = [
  ('waitfn', "window.__terra && __terra.state === 'orbit' && __terra.features && __terra.features.live && __terra.features.live.hub", 90000),
  ('js', "(async () => { __terra.settings.hints.cosmos = true; document.getElementById('toast').hidden = true; __terra.enterCosmos(); __terra.cosmos.timeScale = 1; })()"),
]
def archive(t):
    return ('js', f"(async () => {{ await __terra.features.live.setArchive(true, Date.parse('{t}')); __terra.cosmos.timeScale = 0; return __terra.features.live.hub.mode; }})()")
def at(t): return ('js', f"(() => {{ __terra.cosmos.time = Date.parse('{t}'); __terra.cosmos.timeScale = 0; }})()")
def view(name, n=16, dt=0.3):
    return ('js', f"(async () => {{ __terra.features.live.view('{name}'); await ({STEP})({n}, {dt}); }})()")
def fly(focus, dist, n=14, dt=0.3):
    return ('js', f"(async () => {{ __terra.cosmos.goTo('{focus}', {dist}); await ({STEP})({n}, {dt}); }})()")
def look(yaw=None, pitch=None, n=3):
    s = (f"__terra.cosmos.yaw = {yaw};" if yaw is not None else '') + (f"__terra.cosmos.pitch = {pitch};" if pitch is not None else '')
    return ('js', f"(async () => {{ {s} await ({STEP})({n}, 0.05); }})()")
def run(n=4, dt=0.12): return ('js', f"({STEP})({n}, {dt})")
def shot(name): return ('shot', f'shots/{name}-{Q}.jpg')
# Zeichenaufrufe und Dreiecke eines Bildes zählen (ohne Nachbearbeitung wäre es nur der letzte Durchlauf – darum selbst sammeln)
INFO = ('js', """(() => { const r = __terra.engine.renderer, i = r.info; i.autoReset = false; i.reset(); __terra.step(0.016);
  const o = { tier: __terra.engine.tierId, calls: i.render.calls, tris: i.render.triangles, points: i.render.points, lines: i.render.lines, progs: i.programs.length, lg: +Math.log10(__terra.cosmos.distance).toFixed(2) };
  i.autoReset = true; return o; })()""")
def js(code): return ('js', code)
def J(code):
    """JS ausführen; @STEP(n, dt) rechnet n Bilder."""
    return ('js', code.replace('@STEP', f'({STEP})'))
