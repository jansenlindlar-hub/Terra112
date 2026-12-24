# Ausstattung: bleibt die Verteilung gleich, wenn Sprache, Stufe oder Tageszeit wechseln? Liegt etwas doppelt an Kachelgrenzen,
# außerhalb der eigenen Kachel, im Haus, im Wasser oder auf der Fahrbahn? Ausgabe: je Kachel ein Prüfwert + Zählung der Verstöße.
from common import *
import os
Q = os.environ.get('Q', 'medium'); LANG = os.environ.get('LANG6', 'de'); HOUR = os.environ.get('HOUR', '9')
URL = BASE.replace('lang=de', 'lang=' + LANG) + f'&q={Q}&rings=1,0'
CHECK = """(async () => { const a = __terra, P = a.world.tiles.props; await P.ready; const e = a.world.env; e.timeOffset = Date.UTC(2026, 5, 21, %s, 0) - Date.now(); e._clock = 99;
  for (let i = 0; i < 20; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 25)); }
  const out = { lang: '%s', q: a.engine.tierId, props: a.engine.tier.props, hash: {}, verstoesse: { ausserhalb: 0, imHaus: 0, imWasser: 0, aufFahrbahn: 0, doppelt: 0, schwebt: 0 }, anzahl: 0 };
  const all = [], col = a.world.collision, fest = new Set([0, 3, 4, 7, 8, 9, 11, 12, 14]);   // Typen, die auf dem Boden stehen
  for (const rec of a.world.tiles.near.values()) { const d = rec.propData?.inst; if (!d) continue; let h = 0; const T = rec.box[2] - rec.box[0];
    for (let i = 0; i < d.length; i += 9) { for (let k = 0; k < 9; k++) h = (Math.imul(h, 31) + Math.round(d[i + k] * 50)) | 0;
      const x = rec.box[0] + d[i + 1], z = rec.box[1] + d[i + 3]; out.anzahl++;
      if (d[i + 1] < 0 || d[i + 3] < 0 || d[i + 1] >= T || d[i + 3] >= T) out.verstoesse.ausserhalb++;
      if (!fest.has(d[i])) continue;
      const g = col.ground(x, z);
      if (col.insideBuilding(x, z, g + 0.5)) out.verstoesse.imHaus++;
      if (col.isWater(x, z) && d[i] !== 13) out.verstoesse.imWasser++;
      if (Math.abs(d[i + 2] - g) > 0.25) out.verstoesse.schwebt++;
      all.push([d[i], x, z]); }
    const p = rec.propData.posters; for (let i = 0; i < p.length; i++) h = (Math.imul(h, 31) + Math.round(p[i] * 50)) | 0;
    out.hash[rec.key] = h; }
  for (const lane of a.traffic.lanes) { if (lane.cls > 6) continue; const q = lane.pts, half = lane.width / 2;
    for (const [t, x, z] of all) for (let k = 0; k < q.length - 2; k += 2) { if (Math.abs(q[k] - x) > 30 || Math.abs(q[k + 1] - z) > 30) continue;
      const ex = q[k + 2] - q[k], ez = q[k + 3] - q[k + 1], l2 = ex * ex + ez * ez || 1, tt = Math.min(1, Math.max(0, ((x - q[k]) * ex + (z - q[k + 1]) * ez) / l2));
      if (Math.hypot(x - q[k] - ex * tt, z - q[k + 1] - ez * tt) < half - 0.05) { out.verstoesse.aufFahrbahn++; break; } } }
  all.sort((p, q) => p[1] - q[1]);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length && all[j][1] - all[i][1] < 0.3; j++) if (all[i][0] === all[j][0] && Math.abs(all[i][2] - all[j][2]) < 0.3) out.verstoesse.doppelt++;
  return out; })()""" % (HOUR, LANG)
STEPS = WAIT + [('js', CHECK)]
