# Brücke begehen: die Figur läuft (ohne Bild, nur Bewegungslogik) geradeaus über die Brücke, die dem Zielpunkt
# am nächsten liegt. Ausgegeben wird alle paar Meter: Höhe über Gelände, Höhe der Brückenplatte, Bewegungsart.
#   PORT=8772 Q=medium python3 tools/test/t.py tools/test/city/bridge.py        BR=x,z  Zielpunkt (Vorgabe Münsterbrücke)
from common import *
Q = os.environ.get('Q', 'medium'); BR = os.environ.get('BR', '-165,40'); OUT = os.environ.get('SHOTS', 'tools/test/shots'); TAG = os.environ.get('TAG', 'x')
URL = BASE + '&q=' + Q + '&rings=' + os.environ.get('RINGS', '0,0')
VIEW = (900, 620); MOBILE = False
WALK = ('js', """(() => { const a = __terra, w = a.world, col = w.collision, [tx, tz] = [%s];
  // nächstgelegenes Plattenstück (Linienbrücken: Zeilen aus 7 Zahlen; Flächen überspringen)
  let best = null, bd = 1e9;
  for (const t of col.tiles.values()) { const d = t.decks; if (!d) continue;
    for (let i = 0; i < d.length; i += 7) { if (d[i] !== d[i]) { i += d[i + 1] * 7; continue; }
      const mx = t.ox + (d[i] + d[i + 3]) / 2, mz = t.oz + (d[i + 1] + d[i + 4]) / 2, dd = Math.hypot(mx - tx, mz - tz);
      if (dd < bd) { bd = dd; best = { mx, mz, dx: d[i + 3] - d[i], dz: d[i + 4] - d[i + 1], y: (d[i + 2] + d[i + 5]) / 2, half: d[i + 6] }; } } }
  if (!best) return 'keine Brückenplatte geladen';
  const l = Math.hypot(best.dx, best.dz); best.dx /= l; best.dz /= l;
  // Anfang suchen: rückwärts gehen, bis keine Platte mehr da ist, dann noch 12 m aufs Ufer
  let s0 = 0; while (s0 > -150 && col.deckAt(best.mx + best.dx * (s0 - 2), best.mz + best.dz * (s0 - 2), 1e9) > -1e9) s0 -= 2;
  let s1 = 0; while (s1 < 150 && col.deckAt(best.mx + best.dx * (s1 + 2), best.mz + best.dz * (s1 + 2), 1e9) > -1e9) s1 += 2;
  const p = a.player, sx = best.mx + best.dx * (s0 - 12), sz = best.mz + best.dz * (s0 - 12);
  a.autopilot.active = false; p.spawn(sx, sz, w.ground(sx, sz), 0, 'walk');
  const bearing = Math.atan2(best.dx, -best.dz), rows = [], modes = new Set(); let maxGap = 0, maxAgl = 0, travelled = 0, lastLog = -99;
  const total = s1 - s0 + 24;
  for (let i = 0; i < 4000 && travelled < total; i++) {
    const ox = p.pos.x, oz = p.pos.z; p.update(0.05, { moveX: 0, moveY: 1, lift: 0, jump: false, run: true }, bearing);
    travelled += Math.hypot(p.pos.x - ox, p.pos.z - oz); modes.add(p.mode);
    const g = w.ground(p.pos.x, p.pos.z), dk = col.deckAt(p.pos.x, p.pos.z, 1e9), fl = Math.max(g, dk);
    maxGap = Math.max(maxGap, Math.abs(p.pos.y - fl)); maxAgl = Math.max(maxAgl, p.pos.y - g);
    if (travelled - lastLog >= 8) { lastLog = travelled; rows.push([Math.round(travelled), +(p.pos.y - g).toFixed(2), dk > -1e9 ? +(dk - g).toFixed(2) : null, p.mode, col.isWater(p.pos.x, p.pos.z) ? 'Wasser' : 'Land']); }
    if (i > 40 && travelled < 1) break; }
  a._bridge = best; a._bridgeSpan = [s0, s1];
  return { bruecke: { x: Math.round(best.mx), z: Math.round(best.mz), abstandZumZiel: Math.round(bd), laenge: s1 - s0, halbeBreite: best.half }, gelaufen: Math.round(travelled), von: total,
    bewegungsarten: [...modes], groessteAbweichungVomBoden: +maxGap.toFixed(2), groessteHoeheUeberGelaende: +maxAgl.toFixed(2), profil: rows }; })()""" % BR)
SHOT = ('js', """(() => { const a = __terra, w = a.world, b = a._bridge, [s0, s1] = a._bridgeSpan; if (!b) return;
  const av = a.avatars.update.bind(a.avatars); a.avatars.update = (...x) => { av(...x); a.avatars.local.root.visible = true; };
  const mx = b.mx + b.dx * (s0 + s1) / 2, mz = b.mz + b.dz * (s0 + s1) / 2, y = a.world.collision.deckAt(mx, mz, 1e9);
  a.player.spawn(mx, mz, y, 0, 'walk'); for (const id of ['hud', 'labels', 'toast']) { const el = document.getElementById(id); if (el) el.style.opacity = '0'; }
  const cx = mx - b.dx * 9 + b.dz * 2.5, cz = mz - b.dz * 9 - b.dx * 2.5;
  a.rig.update = () => { a.engine.camera.position.set(cx, y + 2.6, cz); a.engine.camera.lookAt(mx + b.dx * 6, y + 1.1, mz + b.dz * 6); };
  return { figurAufPlatte: +(a.player.pos.y - w.ground(mx, mz)).toFixed(2) }; })()""")
AFTER = ('js', "(() => { const p = __terra.player, w = __terra.world; return { nachSchritten: { art: p.mode, ueberGelaende: +(p.pos.y - w.ground(p.pos.x, p.pos.z)).toFixed(2), platte: +(w.collision.deckAt(p.pos.x, p.pos.z, 1e9) - w.ground(p.pos.x, p.pos.z)).toFixed(2) } }; })()")
SETTLE = ('waitfn', "__terra.world.tiles.counts.pending === 0 || (__terra.step(0.05), false)", 150000)   # auch nachgeforderte Stadt-Details abwarten
STEPS = WAIT + [sun(17, False), run(4, 0.3), WALK, SHOT, run(2, 0.05), SETTLE, run(8, 0.1), AFTER, ('shot', f'{OUT}/{TAG}-{Q}-bruecke-figur.jpg')]
