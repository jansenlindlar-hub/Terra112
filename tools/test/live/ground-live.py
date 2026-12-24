# Polarlicht am Boden aus (nachgestellten) Live-Daten: Tromsø, jetzt – das OVATION-Raster bestimmt, was am Himmel steht.
# Aufruf:  LIVE=mock Q=low python3 t.py live/ground-live.py     (im Dezember ist es dort auch nachmittags dunkel)
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('LIVE', 'mock')
from lib import *
URL = url('&at=69.6492,18.9553&name=Troms%C3%B8&rings=' + os.environ.get('RINGS', '0,0'))
SPAWN = "const a = __terra; a.autopilot.active = false; const g = a.world.ground(0, 0); a.player.spawn(0, 0, g + 160, %s, 'glide'); a.rig.pitch = %s; a.rig.zoom = 6; a.rig.snap(a.player);"
STATE = "(() => { const a = __terra, e = a.world.env, L = a.features.live; return { sky: L.ground.state, sunAlt: +e.state.sunAlt.toFixed(1), night: +e.state.night.toFixed(2), clouds: e.weather.clouds, mode: L.hub.mode, ovation: !!L.hub.live.ovation, ovLive: L.hub.live.ovation && L.hub.live.ovation.meta.live, stars: +a.engine.sky.uniforms.uStars.value.toFixed(2), aur: a.engine.sky.uniforms.uAurora.value.toArray().map((v) => +v.toFixed(2)), toast: document.getElementById('toast').hidden ? null : document.getElementById('toast').textContent }; })()"
STEPS = [
  ('waitfn', "window.__terra && (__terra.state === 'world' || (__terra.world && __terra.step(0.05), false))", 120000),
  ('waitfn', "__terra.world.tiles.counts.pending === 0 || (__terra.step(0.05), false)", 240000),
  ('waitfn', "__terra.features && __terra.features.live && __terra.features.live.ground", 60000),
  J("(async () => { " + SPAWN % ('0', '-0.18') + " await @STEP(20, 0.1); a.features.live.ground.update(); return " + STATE + "; })()"),
  ('waitfn', "__terra.features.live.hub.live.ovation || (__terra.step(0.05), false)", 40000),
  J("(async () => { const a = __terra; for (let i = 0; i < 8; i++) { a.features.live.ground.update(); await @STEP(3, 0.1); } return " + STATE + "; })()"),
  shot('ground-live-north'), INFO,
  J("(async () => { " + SPAWN % ('0', '-0.62') + " await @STEP(6, 0.1); })()"), shot('ground-live-up'),
  J("(async () => { " + SPAWN % ('3.1416', '-0.2') + " await @STEP(6, 0.1); return { bearing: a.rig.bearing }; })()"), shot('ground-live-south'),
  J("(async () => { " + SPAWN % ('1.5708', '-0.45') + " await @STEP(6, 0.1); })()"), shot('ground-live-east'),
]
