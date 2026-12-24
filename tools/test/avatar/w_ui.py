# Oberfläche: Menü „Wanderer" (Figur, Akzentfarbe), fremde Figur über Presence, Postkarte.
from avatar.world_common import *
Q = os.environ.get('Q', 'medium')
LANG = os.environ.get('LANG_', 'de')
URL = world(Q).replace('lang=de', f'lang={LANG}')
N = f'ui-{Q}-{LANG}'
PEER = """(() => { const a = __terra, p = a.player, h = p.heading, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
  const put = (id, name, cloak, fig, side, fwd, up, hdg, mode) => { const x = p.pos.x + rx * side + fx * fwd, z = p.pos.z + rz * side + fz * fwd; const g = a.world.toGeo(x, z, {});
    a.presence.receive(id, { name, cloak, wing: '#f1f5f3', fig, lat: g.lat, lon: g.lon, alt: a.world.ground(x, z) + up, hdg, mode }); const e = a.presence.peers.get(id); if (e) e.sticky = true; };
  put('test:1', 'Noor', '#3f7fbf', 'human-f1', 1.3, 0.4, 0, h + 0.5, 'walk');
  put('test:2', 'Ida', '#4f9a7b', 'human-m1', -1.5, -0.6, 2.6, h - 0.4, 'glide');
  return a.presence.peers.size; })()"""
STEPS = WAIT + AVATAR + [sun(30, False),
  place(60, 40, 0, 0.9, 'walk', 3.14, 0.1, 3.4), frames(6, 0.05),
  ('js', "(() => { __terra.ui.menu.open('wanderer'); })()"), ('wait', 900), shot(f'{N}-menu'),
  ('js', "(async () => { const b = [...document.querySelectorAll('.figures button')]; b[1]?.click(); const s = [...document.querySelectorAll('.swatches button')]; s[3]?.click(); await __terra.avatars.local.ready; __terra.ui.menu.close(); return { figures: b.length, look: __terra.avatars.look }; })()"),
  frames(10, 0.05), shot(f'{N}-switched'),
  ('js', PEER), ('waitfn', "[...__terra.avatars.remotes.values()].every((r) => r.avatar.loaded) || (__terra.step(0.03), false)", 60000), frames(20, 0.05), shot(f'{N}-peers'),
  ('js', "(() => { const r = __terra.engine.renderer.info; return { remotes: __terra.avatars.remotes.size, textures: r.memory.textures, geometries: r.memory.geometries }; })()"),
  ('js', "(() => { __terra.takePostcard(); })()"), ('wait', 1500), shot(f'{N}-postcard'),
  ('js', "(() => ({ postcardOpen: !document.getElementById('postcard').hidden, img: document.getElementById('postcard-img').naturalWidth }))()"),
]
