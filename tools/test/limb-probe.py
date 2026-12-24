from common import *
URL = BASE + '&q=medium&rings=0,0'
SET = """(async () => { const a = __terra; a.ascend = async () => {}; a.autopilot.active = false;
  a.player.spawn(0, 0, 43000, 3.6, 'glide'); a.rig.pitch = 0.14; a.rig.zoom = 7.5; a.rig.snap(a.player); a.rig.bearing = 3.6;
  for (let i = 0; i < 8; i++) { a.step(0.05); await new Promise(r => setTimeout(r, 30)); }
  %s
  for (let i = 0; i < 3; i++) { a.step(0.05); await new Promise(r => setTimeout(r, 30)); } return 1; })()"""
STEPS = WAIT + [sun(16, False), run(3, 0.3),
  ('js', SET % "const u = a.planet.update.bind(a.planet); a.planet.update = (dt, env, alt) => { u(dt, env, alt); a.planet.earth.uniforms.uWorldHaze.value.set(1, 0, 1, 1); };"), ('shot', 'shots/limb-magenta.jpg'),
  ('js', SET % "const u2 = a.planet.update; a.planet.update = (dt, env, alt) => { u2(dt, env, alt); a.planet.earth.uniforms.uWorldHaze.value.set(0, 0, 0, 0); a.planet.earth.shell.visible = false; };"), ('shot', 'shots/limb-noshell.jpg'),
  ('js', SET % "a.engine.sky.dome.visible = false;"), ('shot', 'shots/limb-nodome.jpg'),
]
