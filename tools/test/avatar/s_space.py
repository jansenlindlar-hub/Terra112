# Raumanzug im Kosmos-Licht: von allen Seiten, Visier nah, Kaltgas-Stöße nach Schubrichtung.
from avatar.stage_common import *
Q = os.environ.get('Q', 'medium')
VIEW = (720, 900); MOBILE = False
URL = stage(suit='space', scene='cosmos', q=Q, mode='space', cam='34', t=1.0, sun=38, az=40)
T = f'space-{Q}'
STEPS = READY + [INFO, shot(f'{T}-34'), view('front'), shot(f'{T}-front'), view('side'), shot(f'{T}-side'), view('back'), shot(f'{T}-back'), view('b34'), shot(f'{T}-b34'),
  view('34', 1.5, 0.72), shot(f'{T}-helmet'), view('front', 2.2, 0.25), shot(f'{T}-chest'),
  setstate(thrust=1.0, speed=5), run(0.5), view('b34', 6), shot(f'{T}-thrust-fwd'),
  setstate(thrust={'x': 0, 'y': 1, 'z': 0}), run(0.5), view('34', 6), shot(f'{T}-thrust-up'),
  setstate(thrust={'x': 1, 'y': 0, 'z': -0.6}, turn=0.8), run(0.5), view('34', 6), shot(f'{T}-thrust-side'),
]
