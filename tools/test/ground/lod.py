# Übergang nah ↔ fern an einem einzelnen Baum: dieselbe Blickachse, die Kamera knapp vor, in und hinter der
# Wechselentfernung (Teleobjektiv). Die drei Bilder sollen einander gleichen. Dazu: bewegt der Wind das Laub?
#   TAG=lod Q=medium SEASON=2 python3 tools/test/t.py tools/test/ground/lod.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from views import *
URL = url()
PICK = ('js', """(async () => { const a = __terra, f = a.world.tiles.forest; window.__lod = (await import('/src/render/materials/trees.js')).treeLod.uTreeLod.value;
  let best = null, bd = 1e18; for (const t of f.tiles.values()) { const d = t.data; for (let i = 0; i < d.length; i += 8) { if (d[i + 6] > 1) continue; const x = t.ox + d[i], z = t.oz + d[i + 2], q = (x + 330) ** 2 + (z + 1060) ** 2; if (q < bd) { bd = q; best = { x, y: d[i + 1], z, h: d[i + 3], seed: d[i + 7], species: d[i + 6] }; } } }
  window.__tree = best; a.autopilot.active = false; a.player.spawn(best.x, best.z + 600, a.world.ground(best.x, best.z + 600) + 2, 0, 'walk'); for (let i = 0; i < 6; i++) a.step(0.1); return best; })()""")
def shoot(off, name, fov=11):
    return [('js', f"""(() => {{ const a = __terra, t = __tree, env = a.world.env, cam = a.engine.camera, f = a.world.tiles.forest;
      const place = (d) => {{ cam.position.set(t.x, t.y + 34, t.z - d); cam.lookAt(t.x, t.y + t.h * 0.5, t.z); cam.fov = {fov}; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); }};   // von Norden, leicht erhöht: freie Sicht über den Fluss
      // erst die Wechselentfernung an dieser Stelle bestimmen, dann die Kamera daran ausrichten
      place(120); for (let i = 0; i < 6; i++) {{ f._last.x = 1e9; f.update(1, cam); }}
      const di = __lod.x * (0.85 + 0.3 * t.seed); place(di + ({off})); for (let i = 0; i < 3; i++) {{ f._last.x = 1e9; f.update(1, cam); }}
      const draw = () => a.engine.renderWorld({{ focus: cam.position, lightDir: env.state.lightDir, shadowExtent: 260, shadowStrength: env.state.shadowStrength, agl: 2, look: env.state.look, sunDir: env.state.sunDir, rays: 0, dt: 0.016, time: 1 }});
      draw(); draw();
      return {{ lod: +__lod.x.toFixed(1), wechsel: +di.toFixed(1), kamera: +(di + ({off})).toFixed(1), near3d: f.stats.near }}; }})()"""), shot(name)]
WIND = ('js', """(async () => { const a = __terra, t = __tree, env = a.world.env, cam = a.engine.camera, f = a.world.tiles.forest, gl = a.engine.renderer.getContext();
  const atmo = (await import('/src/render/atmosphere.js')).atmo;
  cam.position.set(t.x, t.y + 14, t.z - 26); cam.lookAt(t.x, t.y + t.h * 0.55, t.z); cam.fov = 40; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  for (let i = 0; i < 3; i++) { f._last.x = 1e9; f.update(1, cam); }
  const post = a.engine.usePost; a.engine.usePost = false;     // ohne Filmkorn vergleichen
  const grab = () => { a.engine.renderWorld({ focus: cam.position, lightDir: env.state.lightDir, shadowExtent: 260, shadowStrength: 0, agl: 2, look: env.state.look, sunDir: env.state.sunDir, rays: 0, dt: 0.016, time: 1 });
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
  const diff = (p, q) => { let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 40) n++; return +(n / (p.length / 4) * 100).toFixed(2); };
  const wind = atmo.uWind.value; atmo.uWind.value = 1.5;
  const a0 = grab(), a1 = grab(); atmo.uTime.value += 1.1; const b = grab();
  atmo.uWind.value = 0; const c0 = grab(); atmo.uTime.value += 1.1; const c1 = grab();
  atmo.uWind.value = wind; a.engine.usePost = post;
  return { 'Bild zweimal gleich gerechnet, % geändert': diff(a0, a1), 'mit Wind nach 1,1 s, % geändert': diff(a1, b), 'ohne Wind nach 1,1 s, % geändert': diff(c0, c1) }; })()""")
STEPS = WAIT + season(int(os.environ.get('SEASON', '2'))) + look('park-air') + LIB + TREES + [sun_at(45, False, 182), PICK] + SETTLE
STEPS += shoot(-9, 'lod-1-nah') + shoot(0, 'lod-2-mitte') + shoot(9, 'lod-3-fern') + [WIND]
