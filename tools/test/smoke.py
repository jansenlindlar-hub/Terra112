# Rauchtest: Welt laden (alle Stufen), Tag und Nacht, danach Kosmos. Ausgabe muss fehlerfrei sein.
from common import *
Q = os.environ.get('Q', 'medium')
URL = BASE + '&q=' + Q + '&rings=' + os.environ.get('RINGS', '1,0')
STEPS = WAIT + [ sun(12, False), view(60, 40, 45, 0.9, 0.22, 7), run(6, 0.2), ('shot', f'shots/smoke-{Q}-day.jpg'), INFO,
  sun(-25), view(118, -30, 0, 2.2, 0.08, 5, 'walk'), run(6, 0.2), ('shot', f'shots/smoke-{Q}-night.jpg'),
  ('js', "(async () => { await __terra.returnToOrbit(); for (let i = 0; i < 80 && __terra.state !== 'orbit'; i++) { __terra.step(0.1); await new Promise(r => setTimeout(r, 30)); } __terra.enterCosmos(); for (let i = 0; i < 10; i++) { __terra.step(0.1); await new Promise(r => setTimeout(r, 30)); } return { state: __terra.state, layers: __terra.cosmos.layers.length, features: Object.keys(__terra.features) }; })()"),
  ('shot', f'shots/smoke-{Q}-cosmos.jpg') ]
