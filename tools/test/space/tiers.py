# Stufe zur Laufzeit wechseln (wie im Menü): von "low" auf "medium" lädt die Aufnahmen nach, zurück bleibt alles heil.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = f'{HOST}/?test&lang={LANG}&q=low'
pump = "for (let k = 0; k < N; k++) { a.step(0.1); await new Promise(r => setTimeout(r, 40)); }"
STATE = "({ tier: a.engine.tierId, globeReal: a.globe.earth.real, globeSky: !!a.globe.sky.uniforms.tSky.value, cosmosReal: a.cosmos.earth.real, post: a.engine.usePost })"
STEPS = READY + [run(6, 0.1),
  js("(() => { const a = __terra; return " + STATE + "; })()"), shot(f'tiers-1-low'),
  js("(async () => { const a = __terra; a.setQuality('medium'); let n = 0; while (!a.globe.earth.real && n++ < 300) { a.step(0.1); await new Promise(r => setTimeout(r, 60)); } const N = 14; " + pump + " return " + STATE + "; })()"), shot(f'tiers-2-medium'),
  js("(async () => { const a = __terra; a.enterCosmos(); const N = 10; " + pump + " a.setCosmosMode('flight'); " + pump + " a.setQuality('low'); " + pump + " const r = " + STATE + "; r.env = !!a.cosmos.scene.environment; return r; })()"), shot(f'tiers-3-flight-low'),
  js("(async () => { const a = __terra; a.setQuality('high'); const N = 16; " + pump + " const r = " + STATE + "; r.env = !!a.cosmos.scene.environment; return r; })()"), shot(f'tiers-4-flight-high'), BAD,
  # Einstellung nicht im Speicher des Testprofils hinterlassen
  js("(() => { __terra.setQuality('auto'); })()"),
]
