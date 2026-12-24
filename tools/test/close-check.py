# Nahaufnahme der Figur (Porträt-Abstand) von vorn und von schräg hinten, dazu die zurückgetretene Anzeige.
from common import *
import os
Q = os.environ.get('Q', 'medium')
URL = BASE + f'&q={Q}&rings=1,0'
FRONT = "(async () => { const a = __terra; a.player.heading = a.rig.bearing + Math.PI * %s; for (let i = 0; i < 14; i++) { a.step(0.05); await new Promise(r => setTimeout(r, 20)); } return { zoom: a.rig.zoom, close: +a.rig.close.toFixed(2), fov: +a.engine.camera.fov.toFixed(1), range: +a.rig.range.toFixed(2) }; })()"
STEPS = WAIT + [
  view(60, -40, 0, 0.6, 0.06, 1.2, 'walk'), ('js', FRONT % '0.92'), ('shot', f'shots/close-{Q}-front.jpg'),
  view(60, -40, 0, 0.6, 0.16, 1.2, 'walk'), ('js', FRONT % '0.2'), ('shot', f'shots/close-{Q}-back.jpg'),
  view(60, -40, 0, 0.6, 0.2, 3.0, 'walk'), ('js', FRONT % '0.8'), ('shot', f'shots/close-{Q}-mid.jpg'),
  ('js', "(async () => { const a = __terra; a.immersion.update(4, { speed: 3, mode: 'walk' }, { move: { x: 0, y: 1 } }); const q1 = a.immersion.quiet; a.immersion.update(2, { speed: 0, mode: 'walk' }, { move: { x: 0, y: 0 } }); return { quietAfterMoving: q1, quietAfterStanding: a.immersion.quiet, cls: document.getElementById('hud').className }; })()"),
]
