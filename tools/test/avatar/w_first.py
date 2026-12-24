# Erster Blick in der Welt: Figur am Boden von hinten und vorn, Flug in 50 m.
from avatar.world_common import *
Q = os.environ.get('Q', 'medium')
URL = world(Q)
STEPS = WAIT + AVATAR + [sun(35, False),
  place(60, 40, 0, 0.9, 'walk', 0.0, 0.18, 3.6), frames(8, 0.05), shot(f'w-{Q}-stand-back'), INFO, STATE,
  place(60, 40, 0, 0.9, 'walk', 2.6, 0.12, 3.2), frames(6, 0.05), shot(f'w-{Q}-stand-front'),
  place(60, 40, 50, 0.9, 'glide', 0.5, 0.3, 4.0), hold(moveY=1.0), frames(40, 0.05), shot(f'w-{Q}-fly50'), STATE,
]
