# Bausteine für Szenarien in der Welt (Zürich-Paket), wenn der Testserver das Projekt ausliefert (App unter /app/).
import os, json
from common import WAIT, run, weather, INFO, RUN
from common import sun as _sun
def sun(alt, evening=True):
    k, js = _sun(alt, evening)
    return (k, js.replace("import('/src/geo/astro.js')", "import('/app/src/geo/astro.js')"))
PORT = os.environ.get('PORT', '8773')
HOST = f'http://localhost:{PORT}'
OUT = os.environ.get('SHOTS', '/home/claude/work/avatar/scratch/shots')
os.makedirs(OUT, exist_ok=True)
def world(q='medium', rings='0,0', extra=''):
    return f'{HOST}/app/?test&lang=de&at=47.3703,8.5446&name=Z%C3%BCrich&q={q}&rings={rings}{extra}'
AVATAR = [('waitfn', "__terra.avatars.local.loaded || (__terra.avatars.local.start(), __terra.step(0.03), false)", 120000)]
def place(x, z, agl, heading, mode='walk', cam=0.0, pitch=0.2, zoom=4.0, speed=0.0):
    """Figur hinstellen; cam = Winkel der Kamera gegen den Rücken (0 = von hinten, 3.14 = von vorn)."""
    return ('js', f"""(() => {{ const a = __terra; if (a.autopilot) a.autopilot.active = false; const g = a.world.ground({x}, {z});
      a.player.spawn({x}, {z}, g + {agl}, {heading}, '{mode}'); a.player.vel.x = Math.sin({heading}) * {speed}; a.player.vel.z = -Math.cos({heading}) * {speed};
      a.rig.pitch = {pitch}; a.rig.zoom = {zoom}; a.rig.snap(a.player); a.rig.bearing = {heading} + {cam}; a.rig._idle = -1e9; }})()""")
def find_open(x=60, z=40, length=34, reach=80):
    """Freie Stelle suchen und in __terra.__open merken: ein Punkt nahe (x, z) mit einer geraden Strecke von
    `length` Metern ohne Gebäude und Wasser – sonst steht die Figur in einer Wand, wird hinausgeschoben, und das
    Bild zeigt nicht, was es zeigen soll. Gibt { open, x, z, h } aus."""
    return ('js', f"""(() => {{ const a = __terra, c = a.world.collision, p = {{ x: 0, z: 0 }};
      const free = (x, z) => {{ p.x = x; p.z = z; const y = a.world.ground(x, z); return !c.resolve(p, 0.9, y, y + 1.8) && !c.isWater(x, z) && c.roofAt(x, z, y + 3) === -Infinity; }};
      let best = null;
      for (let r = 0; r <= {reach} && !best; r += 4) {{ const n = Math.max(1, Math.round(r * 1.2));
        for (let k = 0; k < n && !best; k++) {{ const t = k / n * Math.PI * 2, sx = {x} + Math.cos(t) * r, sz = {z} + Math.sin(t) * r;
          if (!free(sx, sz)) continue;
          for (let j = 0; j < 16 && !best; j++) {{ const h = j / 16 * Math.PI * 2, dx = Math.sin(h), dz = -Math.cos(h); let ok = true;
            for (let s = -3; s <= {length} && ok; s += 0.6) ok = free(sx + dx * s, sz + dz * s);
            for (let s = 0; s <= {length} && ok; s += 3) ok = free(sx + dx * s + dz * 2.5, sz + dz * s - dx * 2.5) && free(sx + dx * s - dz * 2.5, sz + dz * s + dx * 2.5);
            if (ok) best = {{ x: +sx.toFixed(1), z: +sz.toFixed(1), h: +h.toFixed(3) }}; }} }} }}
      a.__open = best || {{ x: {x}, z: {z}, h: 0.9 }}; return {{ open: !!best, ...a.__open }}; }})()""")
def place_open(agl=0, mode='walk', cam=0.0, pitch=0.2, zoom=4.0, along=0.0):
    """Wie place(), aber an der freien Stelle aus find_open(), Blick der Figur die freie Strecke entlang."""
    return ('js', f"""(() => {{ const a = __terra, o = a.__open; if (a.autopilot) a.autopilot.active = false;
      const x = o.x + Math.sin(o.h) * {along}, z = o.z - Math.cos(o.h) * {along};
      a.player.spawn(x, z, a.world.ground(x, z) + {agl}, o.h, '{mode}'); a.rig.pitch = {pitch}; a.rig.zoom = {zoom}; a.rig.snap(a.player); a.rig.bearing = o.h + {cam}; a.rig._idle = -1e9; }})()""")
def go(cam, amount=1.0, **more):
    """Geradeaus in Blickrichtung der Figur, obwohl die Kamera um `cam` gedreht steht (Eingaben beziehen sich auf
    die Kamera) – so bleibt die Ansicht von der Seite oder von vorn, während die Figur läuft."""
    import math
    return hold(moveX=round(-math.sin(cam) * amount, 4), moveY=round(math.cos(cam) * amount, 4), **more)
def hold(**inp):
    """Eingabe festhalten (moveX, moveY, lift, run) – wirkt in jedem folgenden Bild."""
    return ('js', f"""(() => {{ const a = __terra, v = {json.dumps(inp)}; if (!a.input._orig) a.input._orig = a.input.consume.bind(a.input);
      a.input.consume = () => Object.assign(a.input._orig(), v); a.input.mode = 'world'; }})()""")
def press_jump(): return ('js', "(() => { __terra.input.pressJump(); })()")
def frames(n=10, dt=0.05): return ('js', f"({RUN})({n}, {dt})")
def shot(name): return ('shot', f'{OUT}/{name}.jpg')
STATE = ('js', "(() => { const p = __terra.player, a = __terra.avatars.local; return { mode: p.mode, agl: +p.agl.toFixed(2), speed: +p.speed.toFixed(2), vy: +p.vel.y.toFixed(2), thrust: +(a.thrust || 0).toFixed(2), y: +p.pos.y.toFixed(2) }; })()")
