# Gewitter: aufgelockerte Wolken mit Schatten, dann Gewitter bei Tag und Nacht mit Erdblitz.
from common import *
import os
Q = os.environ.get('Q', 'medium')
URL = BASE + f'&q={Q}&rings=1,1'
STAGE = "(async () => { const a = __terra, e = a.world.env; e.setStagedWeather('%s'); for (let i = 0; i < 60; i++) { a.step(0.25); await new Promise(r => setTimeout(r, 12)); } return { kind: e.weather.kind, clouds: +e._smooth.clouds.toFixed(2), storm: +(e.state.storm || 0).toFixed(2), shadow: +(await import('/src/render/atmosphere.js')).atmo.uCloudField.value.w.toFixed(2), hud: document.getElementById('weather').textContent }; })()"
STRIKE = "(async () => { const a = __terra, e = a.world.env, s = e.storm; s._next = 99; s.strike(a.engine.camera.position, e.groundAt, { ground: true, bearing: a.rig.bearing + %s, distance: %s }); a.step(0.012); return { flash: +s.flash.toFixed(2), visible: s.mesh.visible, verts: s.mesh.geometry.attributes.position.count, pending: s._thunder.length }; })()"
STEPS = WAIT + [
  sun(38, False), run(4, 0.3),
  view(40, 120, 90, 0.4, 0.28, 9), ('js', STAGE % 'partly'), ('shot', f'shots/storm-{Q}-partly.jpg'),
  ('js', STAGE % 'storm'), ('shot', f'shots/storm-{Q}-day-dark.jpg'), ('js', STRIKE % ('0.15', '1500')), ('shot', f'shots/storm-{Q}-day.jpg'),
  sun(-14, True), run(6, 0.3), view(40, 120, 60, 0.4, 0.12, 9), run(3, 0.2), ('shot', f'shots/storm-{Q}-night-dark.jpg'),
  ('js', STRIKE % ('0.2', '1200')), ('shot', f'shots/storm-{Q}-night-flash.jpg'),
  ('js', "(async () => { const a = __terra; let n = 0; const off = (await import('/src/core/events.js')).bus.on('storm:thunder', () => n++); for (let i = 0; i < 40; i++) { a.step(0.25); } off(); return { thunderArrived: n, strikes: a.world.env.storm.count }; })()"),
  INFO,
]
