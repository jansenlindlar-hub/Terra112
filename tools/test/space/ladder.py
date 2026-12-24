# Karte: jede Stufe der Maßstabsleiter (über die echten Knöpfe), dazu: Gesten erreichen die Fläche.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
TAG = os.environ.get('TAG', 'ladder')
if os.environ.get('VIEW') == 'land': VIEW = (1180, 760); MOBILE = False; TAG += '-land'
ENTER = js("(async () => { const a = __terra; a.enterCosmos(); for (let i = 0; i < 8; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 20)); } return a.state; })()")
def rung(i, n=16): return js(f"(async () => {{ const a = __terra; document.querySelectorAll('#ladder .rung')[{i}].click(); for (let k = 0; k < {n}; k++) {{ a.step(0.4); await new Promise(r => setTimeout(r, 25)); }} return {{ title: document.getElementById('cosmos-title').textContent, sub: document.getElementById('cosmos-sub').textContent, lg: +Math.log10(a.cosmos.distance).toFixed(2) }}; }})()")
# Was liegt unter dem Finger? In freien Bereichen muss es die Eingabefläche sein (#touch), sonst kommen Gesten nicht an.
HIT = js("(() => { const pts = [[0.5, 0.45], [0.2, 0.6], [0.7, 0.3], [0.5, 0.2]]; return pts.map(([x, y]) => { const e = document.elementFromPoint(innerWidth * x, innerHeight * y); return e ? (e.id || e.className || e.tagName) : null; }); })()")
# echte Geste: mit dem Finger ziehen dreht die Karte
DRAG = js("""(async () => { const a = __terra, el = document.elementFromPoint(innerWidth * 0.5, innerHeight * 0.45), y0 = a.cosmos.yaw;
  const ev = (t, x, y) => el.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true }));
  ev('pointerdown', 200, 380); for (let i = 1; i <= 8; i++) ev('pointermove', 200 + i * 12, 380); ev('pointerup', 296, 380);
  a.step(0.05); return { target: el.id, yawChanged: +(a.cosmos.yaw - y0).toFixed(3) }; })()""")
STEPS = READY + [TEX, ENTER, HIT, DRAG]
NAMES = ['earth', 'moon', 'inner', 'outer', 'stars', 'galaxy', 'group', 'clusters', 'universe']
for i, nm in enumerate(NAMES): STEPS += [rung(i), shot(f'{TAG}-{Q}-{i}-{nm}')]
STEPS += [INFO]
