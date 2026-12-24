# Flug in der Welt: Abheben mit der Leiste, Schweben dicht über dem Boden (Staub), Vorwärtsflug in 50 m, Landen.
from avatar.world_common import *
Q = os.environ.get('Q', 'medium')
TAG = os.environ.get('TAG', '')
URL = world(Q)
N = f'w{TAG}-{Q}'
STEPS = WAIT + AVATAR + [sun(int(os.environ.get('SUN', '35')), os.environ.get('EVENING', '0') == '1'), find_open(),
  place_open(0, 'walk', 0.7, 0.14, 3.0), frames(30, 0.05), hold(lift=1.0), frames(10, 0.033), shot(f'{N}-takeoff'), STATE,
  hold(lift=0.0), frames(30, 0.033), shot(f'{N}-hover-low'), STATE,
  place_open(50, 'glide', 0.6, 0.26, 2.7), hold(moveY=1.0, lift=0.0), frames(50, 0.05), shot(f'{N}-fly50'), STATE, INFO,
  hold(moveY=1.0, moveX=0.8, lift=0.0), frames(14, 0.05), shot(f'{N}-turn'), STATE,
  hold(moveY=0.0, moveX=0.0, lift=-1.0), frames(40, 0.05), shot(f'{N}-descend'), STATE,
  hold(lift=0.0), press_jump(), frames(60, 0.05), shot(f'{N}-landed'), STATE,
]
