# Landen aus dem All: frei im Netz, in der eingebetteten Vorschau nur an mitgelieferten Orten. Dazu die englischen Texte.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
pump = "for (let k = 0; k < N; k++) { a.step(0.1); await new Promise(r => setTimeout(r, 30)); }"
def over(lat, lon, alt_km=400):
    return js(f"(async () => {{ const a = __terra, c = a.cosmos, f = c.flight; f.anchor = 'earth'; f.setPos(c.aboveEarth({lat}, {lon}, {alt_km}e3)); f.vel = [0, 0, 0]; const N = 5; {pump} return {{ card: !document.getElementById('cosmos-land').hidden, name: document.getElementById('cosmos-land-name').textContent, meta: document.getElementById('cosmos-land-meta').textContent, button: document.getElementById('btn-cosmos-land').textContent, place: a.ui.cosmos._landPlace }}; }})()")
STEPS = READY + [TEX,
  js("(async () => { const a = __terra; a.enterCosmos(); const N = 8; " + pump + " a.setCosmosMode('flight'); " + pump + " return { packs: (a.service.packs || []).map(p => p.name) }; })()"),
  over(47.37, 8.54), over(-12.0, -140.0), over(48.86, 2.35), shot(f'embedded-{LANG}-1-open'),
  js("(async () => { (await import('/src/platform/host.js')).host.embedded = true; return 'eingebettet'; })()"),
  over(47.37, 8.54), over(-12.0, -140.0), shot(f'embedded-{LANG}-2-preview'),
  # der Knopf führt in der Vorschau zum mitgelieferten Ort
  js("(async () => { const a = __terra; document.getElementById('btn-cosmos-land').click(); let n = 0; while (a.state !== 'world' && n++ < 400) { a.step(0.08); await new Promise(r => setTimeout(r, 50)); } return { state: a.state, place: a._place && { name: a._place.name, lat: +a._place.lat.toFixed(3), lon: +a._place.lon.toFixed(3) } }; })()"),
  run(8, 0.1), shot(f'embedded-{LANG}-3-landed'), BAD,
]
