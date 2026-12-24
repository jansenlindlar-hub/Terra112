# Stadt-Details auf Abruf: die Figur springt in Schritten quer durch die Stadt; nach jedem Schritt wird gewartet,
# bis der Worker fertig ist, und gezählt: geladene Kachelviertel, ihr Speicher, und ob in Sichtweite etwas fehlt.
#   PORT=8772 Q=medium python3 tools/test/t.py tools/test/city/details.py       STEP=120 Schrittweite · N=14 Schritte
from common import *
Q = os.environ.get('Q', 'medium'); STEP = float(os.environ.get('STEP', '120')); N = int(os.environ.get('N', '14'))
URL = BASE + '&q=' + Q + '&rings=' + os.environ.get('RINGS', '1,0')
SETTLE = ('waitfn', "__terra.world.tiles.counts.pending === 0 || (__terra.step(0.05), false)", 150000)
def jump(i):
    return ('js', f"""(() => {{ const a = __terra, x = -700 + {i} * {STEP}, z = -620 + {i} * {STEP} * 0.9; a.autopilot.active = false;
      a.player.spawn(x, z, a.world.ground(x, z) + 2, 0.8, 'glide'); a.rig.snap?.(a.player); }})()""")
REPORT = ('js', """(() => { const a = __terra, t = a.world.tiles, p = a.player.pos, range = { medium: 230, high: 340 }[a.engine.tierId] || 230;
  const out = { x: Math.round(p.x), z: Math.round(p.z), viertel: 0, sichtbar: 0, schilder: 0, fehltInSichtweite: 0, MB: 0, wartend: t.counts.pending };
  for (const rec of t.near.values()) { if (!rec.dq) continue; if (rec.signs) out.schilder++;
    for (const d of rec.details || []) { out.viertel++; if (d.mesh.visible) out.sichtbar++; let b = d.mesh.geometry.index.array.byteLength; for (const k in d.mesh.geometry.attributes) b += d.mesh.geometry.attributes[k].array.byteLength; out.MB += b / 1048576; }
    for (let q = 0; q < 4; q++) if (rec.dq[q] === 0 && t._quarterDist(rec, q, p.x, p.z) < range) out.fehltInSichtweite++; }
  out.MB = +out.MB.toFixed(1); return out; })()""")
# Wie lange braucht der Worker für das Nachliefern (nur Details) im Vergleich zum vollen Bau derselben Kachel?
TIMING = ('js', """(async () => { const t = __terra.world.tiles; let rec = null;
  for (const r of t.near.values()) if (r.job && r.dq && (!rec || (r.details ? r.details.length : 0) > (rec.details ? rec.details.length : 0))) rec = r;
  if (!rec) return 'keine Kachel mit Auftrag';
  const run = async (job) => { const t0 = performance.now(); const res = await t.service.request(job, -1).promise; for (const k of ['colorImage', 'maskImage']) res[k]?.close?.(); res.signs?.image?.close?.(); return [Math.round(performance.now() - t0), res]; };
  const [msDetail, d] = await run({ ...rec.job, only: 'detail', shipDetail: true }), [msFull] = await run({ ...rec.job, shipDetail: false });
  return { kachel: rec.key, nurDetailsMs: msDetail, vollerBauMs: msFull, viertel: d.detail.length, dreiecke: d.detail.reduce((s, m) => s + m.idx.length / 3, 0), schilder: d.signs ? d.signs.count : 0 }; })()""")
STEPS = WAIT + [sun(17, False), TIMING]
for i in range(N):
    STEPS += [jump(i), run(2, 0.05), SETTLE, run(2, 0.05), REPORT]
# hoch hinaus: aus großer Höhe werden keine Details gezeichnet
STEPS += [('js', "(() => { const a = __terra; a.player.spawn(0, 0, a.world.ground(0, 0) + 1500, 0, 'glide'); a.rig.snap?.(a.player); })()"), run(4, 0.1), SETTLE, run(2, 0.05), REPORT]
