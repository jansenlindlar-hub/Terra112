# Mensch allein: Stand von vorn/hinten/Seite, Gesicht, Gehen, Laufen.
from avatar.stage_common import *
FIG = os.environ.get('FIG', 'human-f1')
Q = os.environ.get('Q', 'medium')
VIEW = (720, 900); MOBILE = False
URL = stage(fig=FIG, q=Q, mode='idle', cam='front', t=1.0)
STEPS = READY + [INFO, shot(f'{FIG}-{Q}-front'),
  view('back'), shot(f'{FIG}-{Q}-back'), view('side'), shot(f'{FIG}-{Q}-side'), view('34'), shot(f'{FIG}-{Q}-34'),
  view('face'), shot(f'{FIG}-{Q}-face'),
  setstate(mode='walk', speed=1.35), run(2.13), view('34'), shot(f'{FIG}-{Q}-walk-a'), run(0.3), view('side'), shot(f'{FIG}-{Q}-walk-b'),
  setstate(mode='run', speed=5.4), run(1.52), view('side'), shot(f'{FIG}-{Q}-run-a'), run(0.17), view('34'), shot(f'{FIG}-{Q}-run-b'),
]
