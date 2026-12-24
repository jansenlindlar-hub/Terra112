# Passanten: acht leichte Figuren aus createPedestrian gehen in verschiedenem Tempo; dazu Zeichenaufrufe und Kosten.
from avatar.stage_common import *
VIEW = (1000, 640); MOBILE = False
URL = stage(fig='human-f1', q='medium', mode='idle', cam='34', t=0.3, dist=9, fov=30)
MAKE = """(async () => { const S = __stage, m = await import('/app/src/avatar/index.js'); S.avatar.root.visible = false; window.__ped = [];
  for (let i = 0; i < 8; i++) { const p = m.createPedestrian({ quality: 'medium' }); p.root.position.set((i % 4) * 1.3 - 2, 0, i < 4 ? 0.8 : -1.2); p.root.rotation.y = i < 4 ? 0.4 : -2.6; S.scene.add(p.root); __ped.push(p); }
  await Promise.all(__ped.map((p) => p.ready)); await new Promise((r) => setTimeout(r, 800));
  const t0 = performance.now(); for (let k = 0; k < 90; k++) __ped.forEach((p, i) => p.update(1 / 30, { speed: [0, 0.8, 1.3, 1.6, 2.6, 4.5, 1.2, 0][i] })); const ms = (performance.now() - t0) / 90;
  S.renderer.render(S.scene, S.camera); const r = S.renderer.info.render;
  return { figuren: __ped.map((p) => p.look.figure), sichtbar: __ped.filter((p) => p.root.visible).length, msProBildAlle: +ms.toFixed(3), calls: r.calls, tris: r.triangles }; })()"""
STEPS = READY + [('js', MAKE), shot('crowd')]
