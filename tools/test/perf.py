# Messung im Simulator (Headless-Chrome mit Software-WebGL, kein Telefon): Zeichenaufrufe, Dreiecke, Bildzeit, Speicher.
# Zeichenaufrufe und Dreiecke gelten für jedes Gerät; die Bildzeit nur für diesen Rechner ohne Grafikkarte.
# (Nach jedem Bild wird ein Bildpunkt ausgelesen – das erzwingt, dass das Bild fertig gerechnet ist.)
from common import *
import os
Q = os.environ.get('Q', 'medium')
URL = BASE + f'&q={Q}&rings=1,0'
TIME = ('js', "(() => { const e = __terra.world.env; e.timeOffset = Date.UTC(2026, 5, 21, 9, 30) - Date.now(); e._clock = 99; e.liveWeather = false; e._weatherToken++; e.setStagedWeather('clear'); })()")
def measure(label, x, z, bearing):
    return ('js', f"""(async () => {{ const a = __terra, b = {bearing} * Math.PI / 180, r = a.engine.renderer; a.autopilot.active = false;
      a.player.spawn({x}, {z}, a.world.ground({x}, {z}), b, 'walk'); a.rig.zoom = 2.6; a.rig.pitch = 0.04; a.rig.snap(a.player); a.rig.bearing = b;
      for (let i = 0; i < 25; i++) {{ a.step(0.1); await new Promise(q => setTimeout(q, 20)); }}
      r.info.autoReset = false; let calls = 0, tris = 0, ms = 0; const n = 12;
      for (let i = 0; i < n; i++) {{ r.info.reset(); const t0 = performance.now(); a.step(0.033); const gl = r.getContext(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); ms += performance.now() - t0; calls += r.info.render.calls; tris += r.info.render.triangles; await new Promise(q => setTimeout(q, 5)); }}
      r.info.autoReset = true; const P = a.world.tiles.props;
      return {{ ort: '{label}', stufe: a.engine.tierId, aufloesung: r.domElement.width + '×' + r.domElement.height, zeichenaufrufe: Math.round(calls / n), dreiecke: Math.round(tris / n), bildzeit_ms: Math.round(ms / n),
        geometrien: r.info.memory.geometries, texturen: r.info.memory.textures, js_speicher_mb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, ausstattung: P ? P.stats() : null }}; }})()""")
STEPS = WAIT + [TIME, measure('Limmatquai', -128, -64, 165), measure('Café Rüdenplatz', -66.5, -62, 78), measure('Gasse', 61, -39, 153), measure('Haltestelle Helmhaus', -90, 36.5, 74)]
