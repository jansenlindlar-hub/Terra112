# Räumlicher Ton und Trittschall – geprüft wird die Rechnung (Lage, Pegel, Dämpfung), nicht der Höreindruck:
# ein Headless-Browser hat keinen Lautsprecher.
from common import *
import os
Q = os.environ.get('Q', 'medium')
URL = BASE + f'&q={Q}&rings=1,0'
START = ('js', """(async () => { const a = __terra; a.sound.enabled = true; a.sound.start(); await a.sound.ctx.resume(); const e = a.world.env; e.timeOffset = Date.UTC(2026, 5, 21, 9, 30) - Date.now(); e._clock = 99; e.liveWeather = false; e._weatherToken++; e.setStagedWeather('clear');
  await a.world.tiles.props.ready; return { ctx: a.sound.ctx.state, spatial: !!a.sound.spatial, panner: !!a.sound.ctx.createStereoPanner }; })()""")
def at(x, z, bearing, label, steps=14):
    return ('js', f"""(async () => {{ const a = __terra, b = {bearing} * Math.PI / 180; a.autopilot.active = false; a.player.spawn({x}, {z}, a.world.ground({x}, {z}), b, 'walk'); a.rig.zoom = 2.2; a.rig.pitch = 0.05; a.rig.snap(a.player); a.rig.bearing = b;
      for (let i = 0; i < {steps}; i++) {{ a.rig.bearing = b; a.step(0.1); await new Promise(r => setTimeout(r, 25)); }}
      const sp = a.sound.spatial, v = {{}}; for (const [k, q] of Object.entries(sp.last)) if (q && (q.gain > 0 || k === 'ping')) v[k] = q;
      return {{ wo: '{label}', kurs: {bearing}, stimmen: v, ereignisse: sp.events, untergrund: a._surface() }}; }})()""")
# Tram: vor die nächste fahrende Tram stellen und zuhören, wie sie kommt und geht
TRAM = ('js', """(async () => { const a = __terra, out = []; let t = null;
  for (let i = 0; i < 60 && !t; i++) { a.step(0.25); t = a.traffic.cars.find(c => c.tram && !c.lead && c.on && Math.abs(c.v) > 2); await new Promise(r => setTimeout(r, 10)); }
  if (!t) return 'keine fahrende Tram gefunden';
  const sx = t.x + t.hx * t.dir * 45 + t.hz * 6, sz = t.z + t.hz * t.dir * 45 - t.hx * 6;
  a.player.spawn(sx, sz, a.world.ground(sx, sz), 0, 'walk'); a.rig.snap(a.player);
  for (let i = 0; i < 70; i++) { a.step(0.2); await new Promise(r => setTimeout(r, 12)); const q = a.sound.spatial.last.tram; if (i % 7 === 0) out.push(q ? [q.d, q.gain, q.pan, q.blocked ? 'verdeckt' : 'frei'] : null); }
  return { tram: out, glocke: a.sound.spatial.events.bell }; })()""")
STEPSOUND = ('js', """(async () => { const a = __terra, out = { klaenge: [] };
  for (const surf of ['stone', 'asphalt', 'gravel', 'grass', 'forest', 'earth', 'sand', 'rock']) for (const wet of [0, 0.8]) { a.sound.step(3, surf, wet); out.klaenge.push(a.sound.lastStep); await new Promise(r => setTimeout(r, 40)); }
  out.klaenge = out.klaenge.length; const t = a.world.tiles, f = (x, z) => { a.player.pos.x = x; a.player.pos.z = z; return t.surfaceAt(x, z) + ' → ' + a._surface(); };
  out.untergrund = { gasse: f(60, -40), limmatquai_fahrbahn: f(-121, -72), ufer: f(-128, -66), lindenhof: f(-330, -150) }; return out; })()""")
STEPS = WAIT + [START,
  at(-66.5, -62, 78, 'Café Rüdenplatz, Blick zum Café', 60), at(-66.5, -62, 168, 'Café: 90° nach rechts gedreht (Café jetzt links)', 30), at(-66.5, -62, 258, 'Café: 180° gedreht', 30),
  at(-128, -66, 165, 'Limmatquai am Wasser, Blick flussaufwärts (Wasser rechts)'), at(-128, -66, 345, 'Limmatquai: 180° gedreht (Wasser links)'),
  at(-60, -66, 165, 'eine Häuserzeile weiter (Wasser hinter Häusern)'),
  ('js', "(async () => { const a = __terra; a.autopilot.active = false; a.player.spawn(-128, -66, a.world.ground(-128, -66) + 80, 2.9, 'glide'); a.rig.snap(a.player); for (let i = 0; i < 12; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 25)); } const v = {}; for (const [k, q] of Object.entries(a.sound.spatial.last)) if (q) v[k] = q; return { wo: '80 m über dem Limmatquai', stimmen: v }; })()"),
  TRAM, STEPSOUND,
]
