# Schilder mit echten Namen aus der Nähe: Textbild einer Kachel und einzelne Laden-/Straßenschilder.
#   PORT=8772 Q=medium TAG=x SET=tag python3 tools/test/t.py tools/test/city/signs.py
# N=6 Anzahl Schilder je Art · AT=lat,lon anderer Ort
from common import *
Q = os.environ.get('Q', 'medium'); TAG = os.environ.get('TAG', 'x'); SET = os.environ.get('SET', 'tag')
OUT = os.environ.get('SHOTS', 'tools/test/shots'); N = int(os.environ.get('N', '4'))
AT = os.environ.get('AT', '47.3703,8.5446')
URL = HOST + '/?test&lang=de&at=' + AT + '&name=Test&q=' + Q + '&rings=' + os.environ.get('RINGS', '0,0')
VIEW = (900, 620); MOBILE = False
SETUP = ('js', """(() => { const a = __terra; a._cityTest = true;
  const av = a.avatars.update.bind(a.avatars); a.avatars.update = (...x) => { av(...x); a.avatars.local.root.visible = false; };
  const ru = a.rig.update.bind(a.rig);
  a.rig.update = (dt, p) => { const c = a._cityCam; if (!c) return ru(dt, p); a.rig.distance = 12; a.engine.camera.position.set(c[0], c[1], c[2]); a.engine.camera.lookAt(c[3], c[4], c[5]); };
  for (const id of ['hud', 'labels', 'toast']) { const el = document.getElementById(id); if (el) el.style.opacity = '0'; }
  // alle Schilder einsammeln: Mitte, Normale, Breite; Straßenschilder haben Vorder- und Rückseite (zwei Flächen am selben Ort)
  const list = [];
  for (const rec of a.world.tiles.near.values()) { const m = rec.signs; if (!m) continue; const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, g = m.geometry.attributes.aGlow;
    for (let q = 0; q + 3 < p.count; q += 4) { const cx = (p.getX(q) + p.getX(q + 2)) / 2 + m.position.x, cy = (p.getY(q) + p.getY(q + 2)) / 2, cz = (p.getZ(q) + p.getZ(q + 2)) / 2 + m.position.z;
      list.push({ x: cx, y: cy, z: cz, nx: n.getX(q), nz: n.getZ(q), w: Math.hypot(p.getX(q + 1) - p.getX(q), p.getZ(q + 1) - p.getZ(q)), h: p.getY(q + 2) - p.getY(q), glow: g.getX(q) }); } }
  a._signs = list;
  const street = list.filter((s) => s.glow === 0).length / 2, shop = list.filter((s) => s.glow > 0).length;
  return { kacheln: a.world.tiles.near.size, strassenschilder: street, ladenschilder: shop }; })()""")
ATLAS = ('js', """(() => { const a = __terra; let best = null;
  for (const rec of a.world.tiles.near.values()) if (rec.signs && (!best || rec.signs.geometry.attributes.position.count > best.geometry.attributes.position.count)) best = rec.signs;
  if (!best) return 'kein Schildernetz';
  const img = best.material.map.image, c = document.createElement('canvas'); c.id = 'atlasdump'; c.width = img.width; c.height = img.height;
  c.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;width:' + Math.min(900, img.width) + 'px;background:#f0f';
  try { c.getContext('2d').drawImage(img, 0, 0); } catch (e) { return 'Bild nicht lesbar: ' + e; }
  document.body.appendChild(c); return { atlas: [img.width, img.height], flaechen: best.geometry.attributes.position.count / 4 }; })()""")
ATLAS_OFF = ('js', "document.getElementById('atlasdump')?.remove()")
def look(kind, i, dist):
    # Schild Nummer i der Art (Laden: glow > 0, Straße: glow 0), nach Abstand zur Mitte sortiert
    return ('js', f"""(() => {{ const a = __terra, w = a.world; const l = a._signs.filter((s) => {'s.glow > 0' if kind == 'laden' else 's.glow === 0'}).sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z));
      const s = l[{i} * {2 if kind == 'strasse' else 1}]; if (!s) return 'kein Schild {i}';
      a.autopilot.active = false; a.player.spawn(s.x + s.nx * 3, s.z + s.nz * 3, s.y + 1, 0, 'glide');
      const side = 0.25, cx = s.x + s.nx * {dist} + s.nz * {dist} * side, cz = s.z + s.nz * {dist} - s.nx * {dist} * side;
      a._cityCam = [cx, Math.max(w.ground(cx, cz) + 1.6, s.y - 0.9), cz, s.x, s.y - 0.5, s.z];
      return {{ art: '{kind}', x: Math.round(s.x), z: Math.round(s.z), breite: +s.w.toFixed(2), hoehe: +s.h.toFixed(2), leuchtet: s.glow }}; }})()""")
SETTLE = ('waitfn', "__terra.world.tiles.counts.pending === 0 || (__terra.step(0.05), false)", 150000)   # auch nachgeforderte Stadt-Details abwarten
LIGHT = { 'tag': [sun(17, False)], 'abend': [sun(3, True)], 'nacht': [sun(-25)] }[SET]
STEPS = WAIT + LIGHT + [run(6, 0.3), SETTLE, run(2, 0.1), SETUP, ATLAS, ('shot', f'{OUT}/{TAG}-{Q}-schilder-atlas.jpg'), ATLAS_OFF]
for i in range(N):
    STEPS += [look('laden', i, 7), run(2, 0.05), SETTLE, run(4, 0.2), ('shot', f'{OUT}/{TAG}-{Q}-{SET}-laden{i}.jpg')]
for i in range(max(1, N // 2)):
    STEPS += [look('strasse', i, 4.5), run(2, 0.05), SETTLE, run(4, 0.2), ('shot', f'{OUT}/{TAG}-{Q}-{SET}-strasse{i}.jpg')]
