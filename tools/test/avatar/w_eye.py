# Ich-Perspektive: am Anschlag weiter hineinzoomen → Blick aus den Augen; hinauszoomen → zurück.
from avatar.world_common import *
Q = os.environ.get('Q', 'medium')
URL = world(Q)
ZOOM = lambda f, n: ('js', f"(() => {{ for (let i = 0; i < {n}; i++) __terra.rig.dolly({f}); return {{ fp: __terra.rig.firstPerson, zoom: +__terra.rig.zoom.toFixed(2) }}; }})()")
STEPS = WAIT + AVATAR + [sun(36, False), find_open(),
  place_open(0, 'walk', 0.0, 0.12, 2.6), frames(30, 0.05), shot(f'eye-{Q}-third'),
  ZOOM(0.8, 4), hold(moveY=0.5), frames(30, 0.05), shot(f'eye-{Q}-first'), ('js', "(() => ({ eye: +__terra.rig.eye.toFixed(2), visible: __terra.avatars.local.root.visible }))()"),
  hold(moveY=0.0, lift=1.0), frames(30, 0.05), hold(lift=0.0, moveY=1.0), frames(30, 0.05), shot(f'eye-{Q}-first-fly'),
  ZOOM(1.2, 3), frames(20, 0.05), shot(f'eye-{Q}-back'), ('js', "(() => ({ eye: +__terra.rig.eye.toFixed(2), fp: __terra.rig.firstPerson, visible: __terra.avatars.local.root.visible }))()"),
]
