# Fahrzeuge aus der Nähe: je Typ ein fahrendes oder geparktes Fahrzeug suchen und mit der Kamera begleiten.
#   PORT=8772 Q=medium TAG=x SET=tag python3 tools/test/t.py tools/test/city/vehicles.py
from common import *
Q = os.environ.get('Q', 'medium'); TAG = os.environ.get('TAG', 'x'); SET = os.environ.get('SET', 'tag')
OUT = os.environ.get('SHOTS', 'tools/test/shots')
URL = BASE + '&q=' + Q + '&rings=' + os.environ.get('RINGS', '1,0')
SETUP = ('js', """(() => { const a = __terra; a._cityTest = true;
  const av = a.avatars.update.bind(a.avatars); a.avatars.update = (...x) => { av(...x); a.avatars.local.root.visible = false; };
  a.rig.update = (dt, p) => { const f = a._follow; if (!f) return; const c = f.car, yaw = f.yaw ?? Math.atan2(c.hx, c.hz), hx = Math.sin(yaw), hz = Math.cos(yaw);
    a.rig.distance = 8; a.engine.camera.position.set(c.x + hx * f.front + hz * f.side, c.y + f.h, c.z + hz * f.front - hx * f.side); a.engine.camera.lookAt(c.x, c.y + f.look, c.z); };
  for (const id of ['hud', 'labels', 'toast']) { const el = document.getElementById(id); if (el) el.style.opacity = '0'; }
})()""")
def follow(type_index, side, front, h, look=0.8, parked=False):
    return ('js', f"""(() => {{ const a = __terra, t = a.traffic; let best = null, bd = 1e9;
      const pool = {'t.parkedList' if parked else 't.cars.filter((c) => c.on && !c.lead)'};
      for (const c of pool) {{ if (c.type !== {type_index}) continue; const d = Math.hypot(c.x - a.player.pos.x, c.z - a.player.pos.z); if (d < bd) {{ bd = d; best = c; }} }}
      if (!best) return 'kein Fahrzeug vom Typ {type_index}';
      a._follow = {{ car: best, side: {side}, front: {front}, h: {h}, look: {look}, yaw: {'best.yaw' if parked else 'undefined'} }};
      a.player.spawn(best.x + 3, best.z + 3, a.world.ground(best.x, best.z) + 6, 0, 'glide');
      return {{ typ: {type_index}, abstand: Math.round(bd), v: +(best.v || 0).toFixed(1) }}; }})()""")
SIMSEC = int(os.environ.get('SIMSEC', '120'))
# Verkehrslogik ohne Bild: SIMSEC Sekunden Fahrt (Vorgabe zwei Minuten) in Zehntelsekunden. Gezählt wird, wie oft ein Wagen vor Rot hält,
# wie oft einer bei Rot über die Haltelinie fährt, und der kleinste Abstand zweier Wagen derselben Spur.
SIM = ('js', """(async () => { const a = __terra, t = a.traffic, { atmo } = await import('/src/render/atmosphere.js'), V = (await import('/src/life/vehicles.js')).VEHICLES;
  const st = { sekunden: @SEC@, wagen: 0, trams: 0, haltVorRot: 0, beiRotUeberDieLinie: 0, bremsSchritte: 0, kleinsterAbstand: 1e9, typen: {} };
  const waiting = new Set(), prev = new Map(); let id = 0;
  for (let i = 0; i < @SEC@ * 10; i++) { atmo.uTime.value += 0.1; t.update(0.1, a.player);
    for (const c of t.cars) { if (!c.on || c.lead || c.lane < 0) continue; const lane = t.lanes[c.lane], L = V[c.type].L; c._id ??= ++id;
      for (const s of lane.stops) { if (s.dir !== c.dir) continue; const d = (s.s - c.s) * c.dir - L / 2, ph = (atmo.uTime.value / 44 + s.phase) % 1, red = ph >= 0.5 && ph < 0.96, k = c._id + ':' + c.lane + ':' + s.s, pd = prev.get(k);
        if (red && d > -0.6 && d < 4 && c.v < 0.15 && !waiting.has(k)) { waiting.add(k); st.haltVorRot++; }
        if (!red) waiting.delete(k);
        if (pd !== undefined && pd >= 0 && d < 0 && red && c.v > 1.5) st.beiRotUeberDieLinie++;
        prev.set(k, d); }
      if (c.brake) st.bremsSchritte++;
      for (const o of t.cars) { if (o === c || !o.on || o.lead || o.lane !== c.lane || o.dir !== c.dir) continue; const gap = Math.abs(o.s - c.s) - (V[o.type].L + L) / 2; if (gap < st.kleinsterAbstand) st.kleinsterAbstand = gap; } } }
  for (const c of t.cars) { if (!c.on) continue; if (c.lead) continue; st.wagen++; if (c.tram) st.trams++; const n = V[c.type].id || c.type; st.typen[n] = (st.typen[n] || 0) + 1; }
  st.kleinsterAbstand = +st.kleinsterAbstand.toFixed(2); st.geparkt = t.parkedList.length; st.spuren = t.lanes.length; st.ampelHalte = t.lanes.reduce((n, l) => n + l.stops.length, 0);
  return st; })()""".replace('@SEC@', str(SIMSEC)))
def place(type_index):
    # ein Fahrzeug des Typs auf die nächstgelegene passende Spur setzen (Tram: Gleis), damit es sicher im Bild ist
    return ('js', f"""(() => {{ const a = __terra, t = a.traffic, p = a.player.pos, tram = {type_index} === 7; let best = -1, bd = 1e9;
      t.lanes.forEach((l, i) => {{ if (tram !== (l.cls === 6) || l.len < 80 || l.bridge) return; const m = Math.floor(l.pts.length / 4) * 2, d = Math.hypot(l.pts[m] - p.x, l.pts[m + 1] - p.z); if (d < bd) {{ bd = d; best = i; }} }});
      const c = t.cars.find((c) => !c.lead && c.tram === tram); if (best < 0 || !c) return 'keine Spur oder kein Wagen für Typ {type_index}';
      c.type = {type_index}; c.lane = best; c.dir = 1; c.s = t.lanes[best].len * 0.45; c.v = 3; c.speed = 6; c.grow = 1; c.on = true; c.seg = 0;
      return {{ gesetzt: {type_index}, spur: best, abstand: Math.round(bd) }}; }})()""")
SETTLE = ('waitfn', "__terra.world.tiles.counts.pending === 0 || (__terra.step(0.05), false)", 150000)   # auch nachgeforderte Stadt-Details abwarten
LIGHT = { 'tag': [sun(17, False)], 'abend': [sun(3, True)], 'nacht': [sun(-25)] }[SET]
STEPS = WAIT + LIGHT + [SETUP, view(-104, 8, 20, 5.9, 0.3, 6), run(3, 0.1), SETTLE, run(8, 0.25)] + ([] if os.environ.get('NOSIM') else [SIM]) + [run(6, 0.25)]
# Typen: 0 Kleinwagen · 1 Limousine · 2 Kombi · 3 SUV · 4 Transporter · 5 Lkw · 6 Bus · 7 Tram
SHOTLIST = [('limousine', 1, 3.4, 4.6, 1.5, 0.7, False), ('suv-heck', 3, -3.2, -5.2, 1.6, 0.8, False), ('kleinwagen-geparkt', 0, 3.0, 3.6, 1.4, 0.6, True), ('kombi-seite', 2, 5.5, 0, 1.3, 0.7, False),
            ('transporter', 4, 4.0, 5.5, 1.8, 1.0, False), ('lkw', 5, 5.5, 8, 2.4, 1.4, False), ('bus', 6, 5, 9, 2.4, 1.5, False), ('tram', 7, 5, 7.5, 2.4, 1.6, False), ('tram-seite', 7, 9, -6, 2.0, 1.6, False)]
only = [v for v in os.environ.get('ONLY', '').split(',') if v]
for name, ti, side, front, h, look, parked in SHOTLIST:
    if only and name not in only: continue
    STEPS += ([] if parked else [place(ti), run(4, 0.05)]) + [follow(ti, side, front, h, look, parked), run(2, 0.05), SETTLE, run(3, 0.05), ('shot', f'{OUT}/{TAG}-{Q}-{SET}-fz-{name}.jpg')]
