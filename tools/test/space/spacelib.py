# Gemeinsame Bausteine für die Prüfungen von Orbit und Kosmos (Agent „space“).
# Aufruf vom Projektordner:  PORT=8774 python3 tools/test/t.py tools/test/space/<szenario>.py
# Ein Szenario beginnt mit:  import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from spacelib import *
import os
PORT = os.environ.get('PORT', '8774')
HOST = f'http://localhost:{PORT}'
Q = os.environ.get('Q', 'medium')
LANG = os.environ.get('LANG_', 'de')
ORBIT = f'{HOST}/?test&lang={LANG}&q={Q}'
SHOTS = 'tools/test/shots'
RUN = "async (n, dt) => { for (let i = 0; i < n; i++) { __terra.step(dt); await new Promise(r => setTimeout(r, 20)); } return __terra.state; }"
def run(n=6, dt=0.1): return ('js', f"({RUN})({n}, {dt})")
def shot(name): return ('shot', f'{SHOTS}/{name}.jpg')
READY = [('waitfn', "window.__terra && __terra.state === 'orbit'", 90000), run(4, 0.05)]
# Bibliothek fertig geladen? (ab dem Texturumbau: __terra.globe.earth.ready)
TEX = ('waitfn', "(() => { const e = __terra.globe.earth; __terra.step(0.05); return !e || e.ready !== false; })()", 120000)
def js(code): return ('js', code)
# Zeichenaufrufe und Dreiecke eines ganzen Bildes (alle Durchläufe; die Nachbearbeitung zählt mit ihren ~12 Aufrufen mit)
INFO = ('js', "(() => { const a = __terra, i = a.engine.renderer.info; i.autoReset = false; i.reset(); a.step(0.016); const o = { state: a.state, tier: a.engine.tierId, calls: i.render.calls, tris: i.render.triangles, points: i.render.points, lines: i.render.lines, tex: i.memory.textures, geo: i.memory.geometries, progs: i.programs.length }; i.autoReset = true; return o; })()")
# Fehlgeschlagene Abrufe mit Adresse (die Konsole nennt bei 404 keine) – für die Prüfung „Konsole sauber“
BAD = ('js', "performance.getEntriesByType('resource').filter(e => e.responseStatus >= 400).map(e => e.responseStatus + ' ' + e.name.replace(location.origin, ''))")
