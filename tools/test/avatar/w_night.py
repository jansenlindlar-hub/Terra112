# Nacht: Gehen mit Brustlampe, Schweben über der Straße, Flug in 800 m (weit: Leuchtpunkt; herangezoomt), Dämmerung nah.
from avatar.world_common import *
Q = os.environ.get('Q', 'medium')
URL = world(Q)
N = f'wnight-{Q}'
STEPS = WAIT + AVATAR + [sun(-18, True), find_open(),
  place_open(0, 'walk', 0.5, 0.16, 3.2), go(0.5, 0.5), frames(40, 0.05), shot(f'{N}-walk-back'), STATE,
  place_open(0, 'walk', 2.7, 0.1, 3.0), hold(), frames(30, 0.05), shot(f'{N}-stand-front'),
  place_open(2.5, 'glide', 0.6, 0.2, 3.0), hold(), frames(30, 0.05), shot(f'{N}-hover'), STATE,
  place_open(800, 'glide', 0.0, 0.5, 7.5), hold(moveY=1.0), frames(60, 0.1), shot(f'{N}-fly800'), STATE, INFO,
  ('js', "(() => { __terra.rig.zoom = 2.6; __terra.rig.pitch = 0.3; })()"), frames(36, 0.05), shot(f'{N}-fly800-close'),
  sun(4, True), place_open(0, 'walk', 0.4, 0.14, 2.8), hold(), frames(8, 0.05), hold(lift=0.6), frames(14, 0.05), shot(f'{N}-dusk-takeoff'), STATE,
]
