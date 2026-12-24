# Orbit-Globus mit nachgestellten Live-Daten: Erdbeben-Pulse (USGS) – von außen in die Szene des Globus gehängt.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('LIVE', 'mock')
from lib import *
URL = url()
HUB = "__terra.features.live.hub"
STEPS = [
  ('waitfn', "window.__terra && __terra.state === 'orbit' && __terra.features && __terra.features.live && __terra.features.live.globe", 90000),
  ('waitfn', f"{HUB}.live.quakes || (__terra.step(0.05), false)", 40000),
  ('wait', 1500),
  J("(async () => { const a = __terra, G = a.features.live.globe; a.globe.setView(25, 75); a.globe.idle = 0; await @STEP(8, 0.1); return { shown: G.shown.length, visible: G.points.visible, scope: a.features.live.hub.scope, requests: a.features.live.hub.net.stats, toast: document.getElementById('toast').hidden ? null : document.getElementById('toast').textContent, hint: a.settings.hints.liveQuakes }; })()"),
  shot('globe-quakes-asia'), INFO if False else js("(() => { const r = __terra.engine.renderer, i = r.info; i.autoReset = false; i.reset(); __terra.step(0.016); const o = { calls: i.render.calls, tris: i.render.triangles, points: i.render.points }; i.autoReset = true; return o; })()"),
  J("(async () => { const a = __terra; a.globe.setView(45, -170); a.globe.idle = 0; await @STEP(8, 0.1); })()"), shot('globe-quakes-pacific'),
  # Ebene "Beben" aus → Pulse weg, USGS wird nicht mehr gefragt
  J("(async () => { const a = __terra, L = a.features.live; L.layers.quakes.enabled = false; await new Promise(r => setTimeout(r, 1300)); await @STEP(3, 0.1); const o = { visible: L.globe.points.visible, scope: L.hub.scope.globe }; L.layers.quakes.enabled = true; return o; })()"),
]
