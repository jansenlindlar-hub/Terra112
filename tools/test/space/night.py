# Nachtseite aus der Nähe: Stadtlichter über Europa und dem Osten der USA aus 400 km und 1500 km, dazu die Dämmerung.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
pump = "for (let k = 0; k < N; k++) { a.step(0.1); await new Promise(r => setTimeout(r, 30)); }"
# Zeit so wählen, dass am Ort Nacht ist (Sonne tief unter dem Horizont), dann darüber schweben und hinunterschauen
def over(lat, lon, alt_km, tilt=0.0):
    return js(f"""(async () => {{ const a = __terra, c = a.cosmos, f = c.flight, m = await import('/src/geo/astro.js');
      let best = c.time, bd = 9; for (let k = 0; k < 48; k++) {{ const tm = Date.now() + k * 1800000, s = m.sunPosition(tm, {lat}, {lon}); if (s.altitude < bd) {{ bd = s.altitude; best = tm; }} }}
      c.time = best; a.step(0.01);
      f.anchor = 'earth'; f.setPos(c.aboveEarth({lat}, {lon}, {alt_km}e3)); f.vel = [0, 0, 0];
      const e = c.pos.earth, p = f.pos([0, 0, 0]), d = [e[0] - p[0], e[1] - p[1], e[2] - p[2]], l = Math.hypot(...d);
      f.dir = [d[0] / l, d[1] / l, d[2] / l + {tilt}]; const n = Math.hypot(...f.dir); f.dir = f.dir.map((x) => x / n);
      c.hideAvatar = true; const N = 6; {pump} return {{ sunAlt: +(bd * 180 / Math.PI).toFixed(1), alt: Math.round(f.near.alt / 1000) }}; }})()""")
STEPS = READY + [TEX,
  js("(async () => { const a = __terra; a.enterCosmos(); const N = 8; " + pump + " a.setCosmosMode('flight'); " + pump + " return a.cosmos.mode; })()"),
  over(49.5, 6.0, 1500), shot(f'night-{Q}-1-europe-1500'),
  over(50.5, 5.0, 400), shot(f'night-{Q}-2-benelux-400'),
  over(40.7, -74.0, 400, 0.5), shot(f'night-{Q}-3-newyork-400-schraeg'),
  over(35.6, 139.7, 150), shot(f'night-{Q}-4-tokio-150'),
]
