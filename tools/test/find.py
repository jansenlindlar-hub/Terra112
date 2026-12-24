# Orte für die Vergleichsansichten suchen: je Gegend die nächsten Spuren (Straße/Weg) mit Richtung, dazu was dort steht.
from common import *
URL = BASE + '&q=medium&rings=1,0'
def probe(name, lat, lon):
    return [('js', f"""(async () => {{ const a = __terra, p = a.world.frame.toLocal({lat}, {lon}); a.autopilot.active = false; a.player.spawn(p.x, p.z, a.world.ground(p.x, p.z) + 30, 0, 'glide'); a.rig.snap(a.player); a.step(0.05); }})()"""),
      ('waitfn', "(__terra.step(0.05), __terra.world.tiles.counts.pending === 0)", 200000),
      ('js', f"""(async () => {{ const a = __terra, P = a.world.tiles.props, p = a.world.frame.toLocal({lat}, {lon}); for (let i = 0; i < 25; i++) {{ a.step(0.1); await new Promise(r => setTimeout(r, 30)); }}
        const best = {{}};
        for (const rec of a.world.tiles.near.values()) {{ const R = rec.roads; if (!R) continue; const ix = R.idx, pts = R.pts;
          for (let i = 0; i < ix.length; i += 5) {{ const cls = ix[i + 2], w = ix[i + 4] / 10; for (let k = 0; k < ix[i + 1] - 1; k++) {{ const q = (ix[i] + k) * 2, x = R.ox + pts[q], z = R.oz + pts[q + 1], d = Math.hypot(x - p.x, z - p.z);
            const key = cls === 7 ? 'weg' : cls === 6 ? 'tram' : 'strasse' + cls; if (!best[key] || d < best[key][0]) best[key] = [Math.round(d), Math.round(x), Math.round(z), Math.round(Math.atan2(pts[q + 2] - pts[q], -(pts[q + 3] - pts[q + 1])) * 57.3), w]; }} }} }}
        const g = (x, z) => a.world.ground(x, z); const out = {{ name: '{name}', at: [Math.round(p.x), Math.round(p.z)], h: Math.round(g(p.x, p.z)), slope: [Math.round(g(p.x + 30, p.z) - g(p.x - 30, p.z)), Math.round(g(p.x, p.z + 30) - g(p.x, p.z - 30))], lanes: best }};
        const names = ['bistro','kaffee','zeitung','stuhl','menu','plakatrahmen','markise','topf','bank','festmacher','gully','stadtrad','steingruppe','schilf','holzstapel']; const near = {{}};
        for (const t of P.tiles.values()) {{ const d = t.data.inst; for (let i = 0; i < d.length; i += 9) {{ const dd = Math.hypot(t.ox + d[i + 1] - p.x, t.oz + d[i + 3] - p.z); if (dd < 150) {{ const n = names[d[i]]; if (!near[n] || dd < near[n][0]) near[n] = [Math.round(dd), Math.round(t.ox + d[i + 1]), Math.round(t.oz + d[i + 3])]; }} }} }}
        out.props = near; out.stats = P.stats(); return out; }})()""")]
import os
PLACES = [('wohnviertel', 47.3765, 8.5625), ('landstrasse', 47.3290, 8.4885), ('wald', 47.3525, 8.4965), ('hang', 47.3493, 8.4925), ('zollikon', 47.3405, 8.5745), ('seeufer', 47.3545, 8.5520)]
STEPS = WAIT + [s for pl in PLACES for s in probe(*pl)]
