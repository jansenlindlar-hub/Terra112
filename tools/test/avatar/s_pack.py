# Jetpack an der Figur: Sitz von allen Seiten, Gurte, Flammen im Schwebeflug, Staub am Boden.
from avatar.stage_common import *
FIG = os.environ.get('FIG', 'human-f1')
Q = os.environ.get('Q', 'medium')
VIEW = (720, 900); MOBILE = False
URL = stage(fig=FIG, q=Q, mode='idle', cam='back', t=1.0, dist=3.4)
T = f'{FIG}-{Q}-pack'
STEPS = READY + [INFO, shot(f'{T}-back'), view('b34', 3.2), shot(f'{T}-b34'), view('side', 3.2), shot(f'{T}-side'), view('34', 3.2), shot(f'{T}-34'), view('front', 3.2), shot(f'{T}-front'),
  view('b34', 1.7, 1.25), shot(f'{T}-close'),
  setstate(mode='jet', speed=0, vertical=0, agl=1.4), run(1.6), view('b34', 4.2), shot(f'{T}-hover-b34'), view('side', 4.2), shot(f'{T}-hover-side'),
  view('b34', 1.6, 0.9), shot(f'{T}-flame-close'),
  setstate(mode='jet', speed=0, vertical=6, agl=3), run(0.8), view('34', 6.0, 0.2), shot(f'{T}-climb-34'),
]
