# Abläufe: Luftbild aus dem Cache nach einem Neuladen, Wechsel der Qualitätsstufe im Betrieb, Welt verlassen und wieder betreten.
#   TAG=flow Q=medium python3 tools/test/t.py tools/test/ground/flow.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from views import *
URL = url(extra='&imagery=' + HOST + '/mock/img/{z}/{y}/{x}.jpg')
IO = ('js', "(() => { const a = __terra, t = a.world.tiles; let img = 0; for (const r of t.near.values()) if (r.ground?.material.userData.uniforms.tImagery) img++; return { tier: a.engine.tierId, io: a.service.lastIo, nearWithImagery: img, lib: window.__gl?.state, forest: t.forest.state, legacy: t.forest.legacy, detail: !!t.detail }; })()")
QUALITY = lambda q: [('js', f"(() => {{ __terra.setQuality('{q}'); }})()")] + SETTLE + LIB + TREES + [view(*VIEWS['park-air'])] + SETTLE + [run(4, 0.2), IO, shot('quality-' + q)]
STEPS = WAIT + season(2) + LIB + TREES + [sun_at(45, False, 182), IO]
# neu laden: die Luftbilder müssen jetzt aus dem Cache des Geräts kommen
STEPS += [('js', "setTimeout(() => location.reload(), 50)"), ('wait', 2500)] + WAIT + season(2) + LIB + TREES + [sun_at(45, False, 182), IO]
STEPS += QUALITY('low') + QUALITY('high') + QUALITY('medium')
# hinaus in den Orbit und zurück an denselben Ort
STEPS += [('js', "(async () => { await __terra.returnToOrbit(); for (let i = 0; i < 80 && __terra.state !== 'orbit'; i++) { __terra.step(0.1); await new Promise(r => setTimeout(r, 30)); } __terra.travelTo({ lat: 47.3703, lon: 8.5446, name: 'Zürich' }); return __terra.state; })()"), ('wait', 1500)]
STEPS += WAIT + season(2) + LIB + TREES + [sun_at(45, False, 182)] + look('park-air') + [run(4, 0.2), IO, shot('again'), COUNT]
