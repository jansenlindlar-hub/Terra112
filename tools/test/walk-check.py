# Aus der Bewegung: auf einen Cafétisch zugehen (die Figur wird aufgehalten und weicht aus), über einen Gully gehen
# (hält nicht auf), 60 m durch die Gasse gehen und um die Ecke – die Ausstattung füllt sich um die Kamera nach.
from common import *
URL = BASE + '&q=medium&rings=1,0'
T = """(async () => { const a = __terra, P = a.world.tiles.props; await P.ready; for (let i = 0; i < 10; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 20)); }
  const find = (type) => { let best = null; for (const t of P.tiles.values()) { const d = t.data.inst; for (let i = 0; i < d.length; i += 9) if (d[i] === type) { const x = t.ox + d[i + 1], z = t.oz + d[i + 3], dd = Math.hypot(x, z); if (!best || dd < best.d) best = { x, z, d: dd }; } } return best; };
  const walkTo = async (tx, tz, fromDist, secs) => { const g0 = a.world.ground(tx, tz); let sx = tx - fromDist, sz = tz, tries = 0;
      while (a.world.collision.insideBuilding(sx, sz, a.world.ground(sx, sz) + 1) && tries++ < 8) { const an = tries * 0.785; sx = tx - Math.cos(an) * fromDist; sz = tz - Math.sin(an) * fromDist; }
      const b = Math.atan2(tx - sx, -(tz - sz)); a.autopilot.active = false; a.player.spawn(sx, sz, a.world.ground(sx, sz), b, 'walk'); a.rig.snap(a.player);
      let min = 1e9; for (let i = 0; i < secs * 10; i++) { a.input.move.x = 0; a.input.move.y = 1; a.rig.bearing = b; a.step(0.1); min = Math.min(min, Math.hypot(a.player.pos.x - tx, a.player.pos.z - tz)); if (i % 10 === 0) await new Promise(r => setTimeout(r, 5)); }
      a.input.move.y = 0; return { start: +fromDist.toFixed(1), naechster_abstand: +min.toFixed(2), ende: +Math.hypot(a.player.pos.x - tx, a.player.pos.z - tz).toFixed(2) }; };
  const out = {}; const tisch = find(0), gully = find(10);
  out.tisch = tisch ? await walkTo(tisch.x, tisch.z, 3.5, 3) : 'kein Tisch';
  out.gully = gully ? await walkTo(gully.x, gully.z, 3.5, 3) : 'kein Gully';
  const seen = []; a.player.spawn(61, -39, a.world.ground(61, -39), 2.67, 'walk'); a.rig.snap(a.player);
  for (let i = 0; i < 100; i++) { a.input.move.x = 0; a.input.move.y = 1; if (i === 50) a.rig.bearing += 1.57; a.step(0.2); if (i % 12 === 11) { seen.push([Math.round(a.player.pos.x), Math.round(a.player.pos.z), P.stats().active, P.stats().draws]); await new Promise(r => setTimeout(r, 5)); } }
  a.input.move.y = 0; out.gang = seen; return out; })()"""
STEPS = WAIT + [('js', T)]
