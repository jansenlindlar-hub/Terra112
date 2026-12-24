# Standardansichten der Stadt (Zürich-Paket) für Vorher/Nachher-Vergleiche, mit freier Kamera.
# Die Figur ist ausgeblendet; gemessen wird am Ort des Blickziels.
#   PORT=8772 Q=medium TAG=x SET=tag python3 tools/test/t.py tools/test/city/views.py
# SET:  tag | abend | nacht | regen (auch mehrere, mit Komma)      ONLY=gasse,haupt  wählt einzelne Ansichten
# AT=lat,lon  anderer Ankunftsort (Vorgabe Zürich Mitte) · RINGS=1,0 · HUD=1 lässt die Oberfläche stehen
# Bilder landen in $SHOTS (Vorgabe tools/test/shots). Zahlen je Ansicht: Zeichenaufrufe und Dreiecke
# eines Weltbilds ohne Nachbearbeitung (kleinster/größter Wert zweier Bilder – mit und ohne Schattenpass).
import os, json
from common import *
Q = os.environ.get('Q', 'medium'); TAG = os.environ.get('TAG', 'x'); SET = os.environ.get('SET', 'tag')
OUT = os.environ.get('SHOTS', 'tools/test/shots')
AT = os.environ.get('AT', '47.3703,8.5446')
URL = HOST + '/?test&lang=de&at=' + AT + '&name=Test&q=' + Q + '&rings=' + os.environ.get('RINGS', '1,0')

# Zwei Arten von Ansichten:
#   ('frei',   Kamera x, z, Höhe über Grund,   Ziel x, z, Höhe über Grund)
#   ('strasse', x, z, Kompassrichtung°, Augenhöhe, Blickweite, Zielhöhe, Schwenk°)
#       – die Kamera rastet auf die nächste benannte Straße/Gasse bei (x, z) ein und schaut ihr entlang
#         (in die Richtung, die der Kompassrichtung am nächsten liegt), um "Schwenk" Grad zur Seite gedreht.
VIEWS = {
  'gasse':    ('strasse', -58, -200, 180, 1.7, 40, 5, 0),       # Altstadtgasse im Niederdorf
  'fassade':  ('strasse', -128, -90, 0, 1.8, 18, 6, 62),        # Fassaden am Limmatquai aus der Nähe
  'haupt':    ('strasse', -104, 8, 340, 2.4, 90, 4, 0),         # Limmatquai: Straße mit Tram und Verkehr
  'bruecke':  ('frei', -108, -15, 8,   -165, 40, 0),            # Münsterbrücke über die Limmat
  'platz':    ('strasse', 40, 350, 250, 2.6, 60, 4, 0),         # Bellevue: große Kreuzung, Tramknoten
  'ampel':    ('ampel', 40, 350, 16, 2.2),                      # Ampel und Zebrastreifen an einer großen Kreuzung
  'daecher':  ('frei', -20, -60, 70,   -70, -170, 5),           # Dachlandschaft der Altstadt von schräg oben
  'luft50':   ('frei', 40, -40, 50,    -70, -150, 8),           # Dächer der Altstadt aus 50 m
  'luft300':  ('frei', 150, 190, 300,  -90, -90, 0),            # Stadt aus 300 m
}
if os.environ.get('VIEWS'): VIEWS = json.loads(os.environ['VIEWS'])

SETUP = ('js', """(() => { const a = __terra; if (a._cityTest) return; a._cityTest = true;
  const av = a.avatars.update.bind(a.avatars); a.avatars.update = (...x) => { av(...x); a.avatars.local.root.visible = false; };
  const ru = a.rig.update.bind(a.rig);
  a.rig.update = (dt, p) => { const c = a._cityCam; if (!c) return ru(dt, p); a.rig.distance = 12; a.engine.camera.position.set(c[0], c[1], c[2]); a.engine.camera.lookAt(c[3], c[4], c[5]); };
  if (%s) for (const id of ['hud', 'labels', 'toast']) { const el = document.getElementById(id); if (el) el.style.opacity = '0'; }
})()""" % ('false' if os.environ.get('HUD') else 'true'))

def cam(kind, *v):
    if kind == 'frei':
        x, z, h, tx, tz, th = v
        return ('js', f"""(() => {{ const a = __terra, w = a.world; a.autopilot.active = false;
          const gy = w.ground({tx}, {tz}); a.player.spawn({tx}, {tz}, gy + Math.max(2, {th}), 0, 'glide');
          a._cityCam = [{x}, w.ground({x}, {z}) + {h}, {z}, {tx}, gy + {th}, {tz}]; }})()""")
    if kind == 'ampel':
        # Kamera vor die nächstgelegene Ampel-Haltelinie stellen (v = x, z, Abstand, Augenhöhe)
        x, z, back, h = v
        return ('js', f"""(() => {{ const a = __terra, w = a.world; a.autopilot.active = false; let best = 1e9, hit = null;
          for (const lane of a.traffic.lanes) for (const st of lane.stops) {{ const c = {{ seg: 0 }}; const p = a.traffic._lanePoint(lane, st.s, c);
            const d = Math.hypot(p.x - {x}, p.z - {z}); if (d < best) {{ best = d; hit = {{ x: p.x, z: p.z, ux: p.ux * st.dir, uz: p.uz * st.dir, phase: st.phase }}; }} }}
          if (!hit) return 'keine Ampel gefunden';
          const cx = hit.x - hit.ux * {back}, cz = hit.z - hit.uz * {back}, gy = w.ground(hit.x, hit.z);
          a.player.spawn(hit.x, hit.z, gy + 2, 0, 'glide');
          a._cityCam = [cx, w.ground(cx, cz) + {h}, cz, hit.x + hit.ux * 8, gy + 2.6, hit.z + hit.uz * 8];
          return {{ ampel: [Math.round(hit.x), Math.round(hit.z)], abstand: Math.round(best), phase: +hit.phase.toFixed(2), uhr: +((a.world.env && 0) || 0) }}; }})()""")
    x, z, bearing, h, ahead, th, pan = v
    return ('js', f"""(() => {{ const a = __terra, w = a.world; a.autopilot.active = false;
      let best = 1e9, bx = {x}, bz = {z}, dx = 0, dz = -1, name = null;
      for (const t of w.labels.near.values()) for (const s of t.streets) {{ const p = s.pts;
        for (let i = 0; i + 3 < p.length; i += 2) {{ const ax = t.ox + p[i], az = t.oz + p[i + 1], ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], l2 = ex * ex + ez * ez;
          let tt = l2 > 0 ? (({x} - ax) * ex + ({z} - az) * ez) / l2 : 0; tt = Math.max(0, Math.min(1, tt));
          const qx = ax + ex * tt, qz = az + ez * tt, d = Math.hypot({x} - qx, {z} - qz);
          if (d < best && l2 > 1) {{ best = d; bx = qx; bz = qz; const l = Math.sqrt(l2); dx = ex / l; dz = ez / l; name = s.name; }} }} }}
      const br = {bearing} * Math.PI / 180, wx = Math.sin(br), wz = -Math.cos(br);
      if (dx * wx + dz * wz < 0) {{ dx = -dx; dz = -dz; }}
      const pr = {pan} * Math.PI / 180, lx = dx * Math.cos(pr) - dz * Math.sin(pr), lz = dx * Math.sin(pr) + dz * Math.cos(pr);
      const tx = bx + lx * {ahead}, tz = bz + lz * {ahead}, gy = w.ground(bx, bz);
      a.player.spawn(bx + lx * 6, bz + lz * 6, gy + 2, 0, 'glide');
      a._cityCam = [bx, gy + {h}, bz, tx, gy + {th}, tz];
      return {{ strasse: name, abstand: +best.toFixed(1), x: +bx.toFixed(1), z: +bz.toFixed(1), richtung: Math.round((Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360) }}; }})()""")

# Zeichenaufrufe/Dreiecke eines Weltbilds ohne Nachbearbeitung
COUNT = ('js', """(() => { const a = __terra, r = a.engine.renderer, post = a.engine.usePost; a.engine.usePost = false; const s = [];
  for (let i = 0; i < 2; i++) { a.step(0.016); s.push([r.info.render.calls, r.info.render.triangles]); }
  a.engine.usePost = post; a.step(0.016);
  return { tier: a.engine.tierId, calls: [Math.min(s[0][0], s[1][0]), Math.max(s[0][0], s[1][0])], tris: [Math.min(s[0][1], s[1][1]), Math.max(s[0][1], s[1][1])], progs: r.info.programs.length, tex: r.info.memory.textures, geo: r.info.memory.geometries }; })()""")

SETTLE = ('waitfn', "__terra.world.tiles.counts.pending === 0 || (__terra.step(0.05), false)", 150000)   # auch nachgeforderte Stadt-Details abwarten
LIGHTS = { 'tag': [sun(17, False)], 'abend': [sun(3, True)], 'nacht': [sun(-25)],
           'regen': [sun(9, True), weather(kind='rain', rain=1, clouds=0.95, known=True)] }
SETS = SET.split(',')   # mehrere Lichtlagen in einem Lauf: SET=tag,nacht,regen (Regen zuletzt – das Wetter bleibt)
only = [v for v in os.environ.get('ONLY', '').split(',') if v]
STEPS = WAIT + LIGHTS[SETS[0]] + [SETUP, run(4, 0.5),
  ('js', """(async () => { let L; try { L = await import('/src/render/materials/city-library.js'); } catch { return { bibliothek: 'gibt es in diesem Stand nicht' }; }
    for (let i = 0; i < 400 && L.cityLibrary.state === 'loading'; i++) { __terra.step(0.05); await new Promise(r => setTimeout(r, 100)); }
    return { bibliothek: L.cityLibrary.state, stil: L.cityLibrary.style, schichten: L.cityLibrary.layers.length, kante: L.cityLibrary.size, fehler: L.cityLibrary.error }; })()"""),
  run(8, 0.3)]
for k, one in enumerate(SETS):
    if k: STEPS += LIGHTS[one] + [run(6, 0.4)]
    for name, v in VIEWS.items():
        if only and name not in only: continue
        STEPS += [cam(*v), run(2, 0.05), SETTLE, run(6, 0.25), ('shot', f'{OUT}/{TAG}-{Q}-{one}-{name}.jpg'), COUNT]

