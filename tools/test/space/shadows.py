# Schatten: ein Jupitermond wirft seinen Schattenpunkt auf den Planeten; ein Mond taucht in Jupiters Schatten.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
pump = "for (let k = 0; k < N; k++) { a.step(0.05); await new Promise(r => setTimeout(r, 30)); }"
# Zeitpunkt suchen, an dem der Mond von der Sonne aus genau vor (side = -1: hinter) dem Planeten steht
def align(moon, side=1):
    return js(f"""(async () => {{ const a = __terra, c = a.cosmos, M = await import('/src/cosmos/moons.js'), E = await import('/src/cosmos/ephemeris.js');
      const par = M.MOON_PARENT['{moon}']; let best = 0, bv = 1e9;
      for (let k = 0; k < 6000; k++) {{ const t = Date.now() + k * 120000, p = E.planetPosition(par, t), r = M.moonPosition('{moon}', t), l = Math.hypot(...p), al = -(r[0] * p[0] + r[1] * p[1] + r[2] * p[2]) / l;
        const rho = Math.hypot(r[0] + p[0] / l * al, r[1] + p[1] / l * al, r[2] + p[2] / l * al); if (al * {side} > 0 && rho < bv) {{ bv = rho; best = t; }} }}
      c.time = best; c.timeScale = 0; a.step(0.01); return {{ when: new Date(best).toISOString(), rho_km: Math.round(bv / 1000) }}; }})()""")
def view(key, radii, phase, up=10):
    return js(f"""(async () => {{ const a = __terra, c = a.cosmos, B = (await import('/src/cosmos/bodies.js')).BODIES; c.goTo('{key}', {radii} * B['{key}'].r); a.step(0.01);
      const p = c.pos['{key}'], s = c.pos.sun, d = [s[0] - p[0], s[1] - p[1], s[2] - p[2]]; c.yaw = Math.atan2(d[0], -d[1]) + {phase} * Math.PI / 180; c.pitch = {up} * Math.PI / 180; c._turn = null; c.logD = c.logTarget; c.offset = [0, 0, 0];
      const N = 14; {pump} return {{ real: c.bodies['{key}'].real, occ: c.bodies['{key}'].uniforms.uOcc.value.map(v => +v.w.toFixed(4)) }}; }})()""")
STEPS = READY + [TEX, js("(async () => { const a = __terra; a.enterCosmos(); const N = 8; " + pump + " return a.state; })()"),
  align('io'), view('jupiter', 3.4, 12), ('wait', 500), view('jupiter', 3.4, 12), shot(f'shadows-{Q}-1-io-on-jupiter'),
  align('ganymede'), view('jupiter', 3.4, -15), shot(f'shadows-{Q}-2-ganymede-on-jupiter'),
  align('europa', -1), view('europa', 5, 150, 4), ('wait', 400), view('europa', 5, 150, 4), shot(f'shadows-{Q}-3-europa-eclipsed'),
  js("(async () => { const a = __terra, c = a.cosmos; c.time += 3.2 * 3600000; const N = 6; " + pump + " return 'drei Stunden später'; })()"), view('europa', 5, 150, 4), shot(f'shadows-{Q}-4-europa-after'), BAD,
]
