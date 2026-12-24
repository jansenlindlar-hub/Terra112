# Luftbild-Ebene gegen NACHGESTELLTE Kacheln prüfen (Testserver, /mock/img – künstliches Muster, kein echtes Luftbild):
# Weg Netz → Cache, Ausschnitt (nah) und Mosaik (fern), Lage (rotes Kreuz auf der Platzspitz-Wiese), Quellenangabe.
#   TAG=img Q=medium python3 tools/test/t.py tools/test/ground/imagery.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from views import *
URL = url(rings=os.environ.get('RINGS', '0,0'), extra='&imagery=' + HOST + '/mock/img/{z}/{y}/{x}.jpg')
STATE = ('js', """(() => { const a = __terra, f = a.features.imagery, t = a.world.tiles; let near = 0, far = 0; for (const r of t.near.values()) if (r.ground?.material.userData.uniforms.tImagery) near++; for (const r of t.far.values()) if (r.mesh?.material.userData.uniforms.tImagery) far++;
  const c = document.getElementById('credit-imagery'); return { available: f.available, enabled: f.enabled, nearWithImagery: near, farWithImagery: far, credit: c && !c.hidden ? c.textContent.slice(0, 60) : null, io: a.service.lastIo }; })()""")
STEPS = WAIT + season(2) + LIB + TREES + [sun_at(45, False, 182), STATE]
for n in os.environ.get('VIEWS', 'park-air,meadow,high').split(','): STEPS += frame(n)
# von oben auf das Kreuz: liegt es dort, wo es in der Welt hingehört (x −356, z −1137)?
STEPS += [view(-356, -1137, 420, 0.0, 1.35, 7)] + SETTLE + [run(4, 0.2), shot('cross'), STATE]
# ausschalten: Quellenangabe verschwindet, Kacheln kommen ohne Luftbild neu
STEPS += [('js', "__terra.features.imagery.setEnabled(false)")] + SETTLE + [run(4, 0.2), shot('off'), STATE]
