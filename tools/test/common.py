import os
PORT = os.environ.get('PORT', '8765')
HOST = f'http://localhost:{PORT}'
BASE = HOST + '/?test&lang=de&at=47.3703,8.5446&name=Z%C3%BCrich'
RUN = "async (n, dt) => { for (let i = 0; i < n; i++) { __terra.step(dt); await new Promise(r => setTimeout(r, 20)); } return __terra.state; }"
def run(n=6, dt=0.3): return ('js', f"({RUN})({n}, {dt})")
def view(x, z, agl, bearing, pitch, zoom, mode='glide'):
    return ('js', f"""(async () => {{ const a = __terra; a.autopilot.active = false; const g = a.world.ground({x}, {z});
      a.player.spawn({x}, {z}, g + {agl}, {bearing}, '{mode}'); a.rig.pitch = {pitch}; a.rig.zoom = {zoom}; a.rig.snap(a.player); a.rig.bearing = {bearing}; }})()""")
def sun(alt, evening=True):
    # Zeitverschiebung suchen, bei der die Sonne die gewünschte Höhe hat
    return ('js', f"""(async () => {{ const m = await import('/src/geo/astro.js'); const e = __terra.world.env; let best = 0, bd = 1e9;
      for (let k = 0; k < 288; k++) {{ const off = k * 300000; const a = m.sunPosition(Date.now() + off, e.lat, e.lon), b = m.sunPosition(Date.now() + off + 300000, e.lat, e.lon);
        const down = b.altitude < a.altitude; if (down !== {str(evening).lower()}) continue;
        const d = Math.abs(a.altitude * 180 / Math.PI - ({alt})); if (d < bd) {{ bd = d; best = off; }} }}
      e.timeOffset = best; e._clock = 99; return {{ off: best / 3600000, err: bd }}; }})()""")
def weather(**kw):
    import json
    return ('js', f"(() => {{ const e = __terra.world.env; e.liveWeather = false; e._weatherToken++; e.weather = Object.assign({{}}, e.weather, {json.dumps(kw)}); }})()")
WAIT = [
  ('waitfn', "window.__terra && (__terra.state === 'world' || (__terra.world && __terra.step(0.05), false))", 90000),
  ('waitfn', "__terra.world.tiles.counts.pending === 0 || (__terra.step(0.05), false)", 200000),
  ('js', f"({RUN})(25, 0.06)"),
]
INFO = ('js', "(() => { const r = __terra.engine.renderer.info; const s = __terra.world.env.state; return { tier: __terra.engine.tierId, post: __terra.engine.usePost, calls: r.render.calls, tris: r.render.triangles, sun: +s.sunAlt.toFixed(1), night: +s.night.toFixed(2), progs: r.programs.length }; })()")
