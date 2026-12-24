# Gemeinsame Bausteine der Boden-Prüfungen: benannte Ansichten im Zürich-Paket, Jahreszeit, Sonne.
# Aufruf (aus dem Projektordner):  PORT=8771 python3 tools/test/t.py tools/test/ground/<szenario>.py
# Bilder landen in $SHOTS (Vorgabe: tools/test/shots).
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from common import *

SHOTS = os.environ.get('SHOTS', os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'shots'))
os.makedirs(SHOTS, exist_ok=True)
Q = os.environ.get('Q', 'medium')
TAG = os.environ.get('TAG', 'x')

def url(q=None, rings='0,0', extra=''):
    return BASE + '&q=' + (q or Q) + '&rings=' + os.environ.get('RINGS', rings) + extra

def shot(name):
    return ('shot', os.path.join(SHOTS, f'{TAG}-{Q}-{name}.jpg'))

# Warten, bis alle Kacheln um den neuen Standort da sind (nach einem weiten Sprung)
SETTLE = [
  ('js', f"({RUN})(3, 0.05)"),
  ('waitfn', "__terra.world.tiles.counts.pending === 0 && __terra.world.tiles.ready.length === 0 || (__terra.step(0.05), false)", 240000),
  ('js', f"({RUN})(22, 0.06)"),
]

# Warten, bis die Foto-Materialien des Bodens geladen und eingeblendet sind (oder feststeht, dass sie fehlen)
LIB = [
  ('js', "(async () => { window.__gl = (await import('/src/render/materials/ground-library.js')).groundLib; return __gl.state; })()"),
  ('waitfn', "(__terra.step(0.1), __terra.engine.tierId === 'low' || (__gl.state !== 'loading' && __gl.state !== 'idle' && (__gl.state !== 'ready' || __gl.uniforms.uGroundLib.value >= 1)))", 240000),
  ('js', "(() => ({ lib: __gl.state, sizes: __gl.sizes, fade: __gl.uniforms.uGroundLib.value }))()"),
]

# Warten, bis die 3D-Bäume gewachsen und ihre Fernbilder aufgenommen sind (oder feststeht, dass es bei den gemalten bleibt)
TREES = [
  ('waitfn', "(__terra.step(0.1), ['ready', 'missing'].includes(__terra.world.tiles.forest.state) || __terra.world.tiles.forest.tiles.size === 0)", 240000),
  ('js', "(() => { const f = __terra.world.tiles.forest; for (let i = 0; i < 4; i++) __terra.step(0.3); return { trees: f.state, legacy: f.legacy, near: f.stats.near, protos: f.protos.map((p) => [p.kind.id, p.barkGeo.index.count / 3, p.leafGeo.index.count / 3, +p.height.toFixed(1), +p.radius.toFixed(1)]) }; })()"),
]

# Zeichenaufrufe und Dreiecke eines Weltbildes (ohne die Nachbearbeitung, die sonst den Zähler überschreibt).
# Zwei Bilder hintereinander: Auf "medium" wird der Schatten nur jedes zweite Bild erneuert – gemeldet wird das teurere.
COUNT = ('js', """(() => { const a = __terra, r = a.engine.renderer, i = r.info; const auto = i.autoReset; i.autoReset = false; const post = a.engine.usePost; a.engine.usePost = false;
  const one = () => { i.reset(); a.step(0.016); return [i.render.calls, i.render.triangles]; };
  const f1 = one(), f2 = one(), m = f1[1] > f2[1] ? f1 : f2, l = f1[1] > f2[1] ? f2 : f1; a.engine.usePost = post; i.autoReset = auto; a.step(0.016);
  return { tier: a.engine.tierId, calls: m[0], tris: m[1], ohneSchattenbild: l, textures: i.memory.textures, geometries: i.memory.geometries, programs: i.programs.length }; })()""")

# Bibliothek "fehlt": Anfragen an assets/library scheitern lassen (muss vor WAIT stehen)
NOLIB = [('js', "(() => { const f = window.fetch; window.fetch = (u, o) => String(u?.url || u).includes('/assets/library/') ? Promise.resolve(new Response('', { status: 404 })) : f(u, o); })()")]

def season(s):
    """Jahreszeit erzwingen (0 Winter … 3 Herbst) und die Kacheln neu bauen."""
    return [('js', f"(() => {{ const t = __terra.world.tiles; t.seasonOverride = {s}; t.reset(); }})()")] + SETTLE

def sun_at(alt, evening=False, days=0):
    """Wie common.sun, aber an einem anderen Tag des Jahres (days ab heute) – für hohe Sommersonne."""
    return ('js', f"""(async () => {{ const m = await import('/src/geo/astro.js'); const e = __terra.world.env; let best = 0, bd = 1e9; const t0 = Date.now() + {days} * 86400000;
      for (let k = 0; k < 288; k++) {{ const off = k * 300000; const a = m.sunPosition(t0 + off, e.lat, e.lon), b = m.sunPosition(t0 + off + 300000, e.lat, e.lon);
        const down = b.altitude < a.altitude; if (down !== {str(evening).lower()}) continue;
        const d = Math.abs(a.altitude * 180 / Math.PI - ({alt})); if (d < bd) {{ bd = d; best = off; }} }}
      e.timeOffset = {days} * 86400000 + best; e._clock = 99; return {{ off: best / 3600000, err: +bd.toFixed(2) }}; }})()""")

# Ansichten: (x, z, Höhe über Grund, Kurs, Neigung, Zoom, Modus) – lokale Meter um 47.3703, 8.5446
VIEWS = {
  # Mittelkachel 8580/5737 (x −1448…208, z −1467…190): Altstadt, Limmat, Platzspitz-Park
  'city-air':    (-150, -260, 110, 0.6, 0.50, 7, 'glide'),
  'city-street': (118, -30, 0, 2.2, 0.08, 5, 'walk'),
  'river':       (-150, -560, 14, 5.6, 0.22, 6, 'glide'),
  'park':        (-356, -1137, 0, 0.4, 0.10, 5, 'walk'),
  'park-air':    (-330, -1060, 45, 5.9, 0.50, 7, 'glide'),
  # Kachel 8582/5737: Wald am Zürichberg, Acker, Wiese
  'forest':      (2700, -100, 0, 1.0, 0.06, 5, 'walk'),
  'forest-air':  (2560, -230, 80, 0.9, 0.45, 7, 'glide'),
  'field':       (3330, -1300, 35, 1.2, 0.35, 7, 'glide'),
  'meadow':      (3110, -480, 0, 0.5, 0.08, 5, 'walk'),
  # Kachel 8580/5738: Zürichsee
  'lake':        (-361, 720, 10, 3.0, 0.12, 6, 'glide'),
  'lake-shore':  (-200, 330, 28, 3.6, 0.32, 7, 'glide'),
  # Überblick für die Fernsicht
  'high':        (-300, -300, 900, 2.6, 0.42, 7, 'glide'),
}

def look(name):
    return [view(*VIEWS[name])] + SETTLE

# Licht und Wetter einschwingen lassen, ohne Bilder zu rechnen (das Zeichnen ist in Software teuer)
SETTLE_ENV = ('js', "(() => { const a = __terra; for (let i = 0; i < 80; i++) a.world.env.update(0.5, a.player.pos); a.engine.invalidateEnvironment(); })()")

def look_fast(name):
    """Wie look, aber knapp – für Ansichten, deren Kacheln schon geladen sind."""
    return [view(*VIEWS[name]),
            ('waitfn', "__terra.world.tiles.counts.pending === 0 && __terra.world.tiles.ready.length === 0 || (__terra.step(0.05), false)", 240000),
            ('js', f"({RUN})(7, 0.12)")]

def frame(name, n=6, dt=0.2):
    """Ansicht einnehmen, einschwingen, Bild."""
    return look(name) + [run(n, dt), shot(name)]


def near_tree(species=-1, dist=13, agl=0, pitch=0.0, zoom=5, mode='walk'):
    """Vor den nächsten Baum (einer Art, -1 = egal) stellen und ihn ansehen."""
    return [('js', f"""(() => {{ const a = __terra, f = a.world.tiles.forest, p = a.player.pos; let best = null, bd = 1e18;
      for (const t of f.tiles.values()) {{ const d = t.data; for (let i = 0; i < d.length; i += 8) {{ if ({species} >= 0 && d[i + 6] !== {species}) continue; const x = t.ox + d[i], z = t.oz + d[i + 2], q = (x - p.x) ** 2 + (z - p.z) ** 2; if (q < bd && q > 9) {{ bd = q; best = [x, z, d[i + 3], d[i + 4], d[i + 6]]; }} }} }}
      if (!best) return 'kein Baum'; a.autopilot.active = false; const x = best[0], z = best[1] + {dist}; const g = a.world.ground(x, z);
      a.player.spawn(x, z, g + {agl}, 0, '{mode}'); a.rig.pitch = {pitch}; a.rig.zoom = {zoom}; a.rig.snap(a.player); a.rig.bearing = 0;
      return {{ x: Math.round(best[0]), z: Math.round(best[1]), h: +best[2].toFixed(1), r: +best[3].toFixed(1), species: best[4] }}; }})()""")] + SETTLE

TREE_STATS = ('js', """(() => { const f = __terra.world.tiles.forest, out = {}; for (const t of f.tiles.values()) { const d = t.data, n = d.length / 8, by = [0, 0, 0, 0, 0, 0]; let h = 0; for (let i = 0; i < d.length; i += 8) { by[d[i + 6]]++; h += d[i + 3]; } out[t.key] = { n, by, meanH: +(h / n).toFixed(1) }; } return out; })()""")
