# Zeichenaufrufe und Dreiecke typischer Ansichten (ganzes Bild, alle Durchläufe) – für den Vergleich vorher/nachher.
# Läuft auch gegen den Stand vor dem Umbau (nur Orbit und Karte; den Flug gab es dort nicht).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
pump = "for (let k = 0; k < N; k++) { a.step(0.3); await new Promise(r => setTimeout(r, 25)); }"
def rung(i): return js("(async () => { const a = __terra; document.querySelectorAll('#ladder .rung')[%d].click(); const N = 16; %s return 'Stufe %d'; })()" % (i, pump, i))
STEPS = READY + [TEX, run(10, 0.1), js("'Orbit'"), INFO,
  js("(async () => { const a = __terra; a.enterCosmos(); const N = 10; " + pump + " return 'Kosmos, Karte: Erde'; })()"), INFO,
  rung(3), INFO, rung(5), INFO, rung(8), INFO,
  js("(async () => { const a = __terra; if (!a.setCosmosMode) return 'kein Flug in diesem Stand'; document.querySelectorAll('#ladder .rung')[0].click(); let n = 0; while ((Math.abs(a.cosmos.logD - a.cosmos.logTarget) > 0.02 || Math.hypot(...a.cosmos.offset) > a.cosmos.distance * 0.02 || n < 4) && n++ < 300) { a.step(0.3); await new Promise(r => setTimeout(r, 25)); } a.setCosmosMode('flight'); const N = 14; " + pump + " return 'Flug an der Erde, ' + Math.round(a.cosmos.flight.near.alt / 1000) + ' km, Figur ' + (a.cosmos.avatar?.builtIn ? 'Ersatz' : 'Modul'); })()"), INFO,
]
