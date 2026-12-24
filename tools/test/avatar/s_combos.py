# Kombinationen der Schnittstelle: Erdfigur mit Kosmos-Materialien, Raumanzug mit Welt-Materialien, fremde Figur (leicht), Ersatzfigur.
from avatar.stage_common import *
VIEW = (600, 760); MOBILE = False
URL = stage(suit='earth', scene='cosmos', q='medium', mode='jet', cam='b34', t=1.0, agl=0, thrust=0.7)
SWAP = lambda **kw: ('js', f"""(async () => {{ const S = __stage, m = await import('/app/src/avatar/index.js'); S.scene.remove(S.avatar.root); S.avatar.dispose();
  const a = m.createAvatarNow({json.dumps(kw)}); S.scene.add(a.root); S.avatar = a; await a.ready; window.__a = a; for (let i = 0; i < 40; i++) a.update(1 / 30, S.state); S.renderer.render(S.scene, S.camera); await new Promise((r) => setTimeout(r, 700)); a.update(0.03, S.state); S.renderer.render(S.scene, S.camera); return {{ loaded: a.loaded, figure: !!a.figure, mannequin: !!a.figure?.mannequin }}; }})()""")
STEPS = READY + [INFO, shot('combo-earth-in-cosmos'),
  SWAP(suit='earth', scene='world', quality='medium', remote=True, look={'figure': 'human-m2', 'cloak': '#4f9a7b'}), shot('combo-remote'),
  SWAP(suit='earth', scene='world', quality='medium', look={'figure': 'gibt-es-nicht'}), shot('combo-unknown-figure'),
  ('js', "(async () => { const lib = await import('/app/src/library/library.js'); const S = __stage; const mq = await import('/app/src/avatar/mannequin.js'); const pk = await import('/app/src/avatar/jetpack.js'); S.scene.remove(S.avatar.root); const g = new S.THREE.Group(); const f = mq.createMannequin({ scene: 'world', quality: 'medium' }); g.add(f.object); S.scene.add(g); for (let i = 0; i < 30; i++) f.animator.update(1 / 30, { mode: 'walk', speed: 1.4 }); S.renderer.render(S.scene, S.camera); return 'mannequin'; })()"), shot('combo-mannequin'),
]
