# Rundgang durch alle Pflicht-Ansichten in der Welt (Stufe über Q): Stehen von vorn/hinten/Seite, Gehen, Laufen,
# Abheben, Flug in 50 m und 800 m (weit und herangezoomt), Landen. SUN/EVENING wählen die Tageszeit. Ausgabe muss fehlerfrei sein.
from avatar.world_common import *
Q = os.environ.get('Q', 'medium')
FIG = os.environ.get('FIG', '')
URL = world(Q, os.environ.get('RINGS', '0,0'))
N = f"tour-{Q}{'-' + FIG if FIG else ''}{os.environ.get('TAG', '')}"
LOOK = [('js', f"(async () => {{ __terra.setLook({{ figure: '{FIG}' }}); await __terra.avatars.local.ready; }})()")] if FIG else []
MEASURE = ('js', """(() => { const a = __terra, e = a.engine, r = e.renderer; const post = e.usePost, tm = r.toneMapping; e.usePost = false; r.toneMapping = 4;
  const one = () => { e._shadowDirty = true; a.step(0); const i = r.info.render; return { calls: i.calls, tris: i.triangles }; };
  const all = one(); a.avatars.local.root.visible = false; const vis = a.player.spawned; a.player.spawned = false; const none = one(); a.player.spawned = vis; a.avatars.local.root.visible = true;
  e.usePost = post; r.toneMapping = tm; a.step(0);
  return { tier: e.tierId, frame: all, withoutAvatar: none, avatar: { calls: all.calls - none.calls, tris: all.tris - none.tris }, programs: r.info.programs.length, textures: r.info.memory.textures, geometries: r.info.memory.geometries }; })()""")
RIG = ('js', "(() => { const r = __terra.rig, c = __terra.engine.camera; return { zoom: r.zoom, abstand: +r.range.toFixed(1), blickweite: +r.distance.toFixed(1), near: +c.near.toFixed(2), fov: +c.fov.toFixed(1) }; })()")
STEPS = WAIT + AVATAR + LOOK + [sun(int(os.environ.get('SUN', '38')), os.environ.get('EVENING', '0') == '1'), find_open(),
  place_open(0, 'walk', 3.14, 0.08, 2.7), frames(44, 0.05), shot(f'{N}-stand-front'), STATE,   # 2 s: Triebwerke aus, Staub verzogen
  place_open(0, 'walk', 0.0, 0.1, 2.7), frames(8, 0.05), shot(f'{N}-stand-back'), MEASURE,
  place_open(0, 'walk', 1.57, 0.06, 2.7), frames(8, 0.05), shot(f'{N}-stand-side'),
  place_open(0, 'walk', 2.45, 0.1, 3.2), go(2.45, 0.5), frames(40, 0.04), shot(f'{N}-walk'), STATE,
  place_open(0, 'walk', 1.57, 0.08, 3.4), go(1.57, 1.0), frames(50, 0.04), shot(f'{N}-run'), STATE,
  place_open(0, 'walk', 2.6, 0.1, 3.2), hold(), frames(8, 0.05), hold(lift=1.0), frames(12, 0.04), shot(f'{N}-takeoff'), STATE,
  place_open(50, 'glide', 0.5, 0.25, 2.8), go(0.5, 1.0), frames(50, 0.05), shot(f'{N}-fly50'), STATE,
  place_open(800, 'glide', 0.0, 0.42, 7.5), hold(moveY=1.0), frames(50, 0.1), shot(f'{N}-fly800'), STATE, RIG,
  ('js', "(() => { __terra.rig.zoom = 2.6; __terra.rig.pitch = 0.3; })()"), frames(36, 0.05), shot(f'{N}-fly800-close'), RIG,
  place_open(14, 'glide', 0.7, 0.3, 3.0, 6), hold(), press_jump(), frames(22, 0.05), shot(f'{N}-landing'), STATE, frames(60, 0.05), shot(f'{N}-landed'), STATE,
]
