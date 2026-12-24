# Polarlicht am Boden: Archiv-Nacht in Zürich (11. Mai 2024), danach zurück zu heute.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
URL = url('&rings=' + os.environ.get('RINGS', '0,0'))
W = [('waitfn', "window.__terra && (__terra.state === 'world' || (__terra.world && __terra.step(0.05), false))", 120000),
     ('waitfn', "__terra.world.tiles.counts.pending === 0 || (__terra.step(0.05), false)", 240000)]
STEPS = [
  ('waitfn', "window.__terra && __terra.state === 'orbit' && __terra.features && __terra.features.live && __terra.features.live.hub.archive", 90000),
  # nicht auf die Reise warten: im Testmodus läuft die Bildschleife nicht von selbst (die Warteschritte unten rechnen die Bilder)
  # Meldungen mitschreiben (sie verschwinden nach Sekunden wieder)
  js("(() => { window.__toasts = []; const el = document.getElementById('toast'); new MutationObserver(() => { if (!el.hidden && el.textContent && window.__toasts[window.__toasts.length - 1] !== el.textContent) window.__toasts.push(el.textContent); }).observe(el, { childList: true, attributes: true, characterData: true, subtree: true }); })()"),
  J("(() => { const L = __terra.features.live; L.ground.setNight(true, { lat: 47.3703, lon: 8.5446, name: 'Zürich' }); return 'unterwegs'; })()"),
  ('wait', 300),
  J("(() => ({ night: new Date(__terra.features.live.ground.night.t).toISOString(), state: __terra.state }))()"),
] + W + [
  J("(async () => { const a = __terra; a.autopilot.active = false; const g = a.world.ground(0, 0); a.player.spawn(0, 0, g + 160, 0, 'glide'); a.rig.pitch = -0.18; a.rig.zoom = 6; a.rig.snap(a.player); a.rig.bearing = 0; await @STEP(30, 0.1); a.features.live.ground.update(); a.features.live.ground.update(); a.features.live.ground.update(); a.features.live.ground.update(); a.features.live.ground.update(); a.features.live.ground.update(); await @STEP(10, 0.1); const e = a.world.env; return { sky: a.features.live.ground.state, sunAlt: +e.state.sunAlt.toFixed(1), night: e.state.night, time: new Date(e.now()).toISOString(), mode: a.features.live.hub.mode, clouds: e.weather.clouds, stars: a.engine.sky.uniforms.uStars.value, aur: a.engine.sky.uniforms.uAurora.value.toArray(), toast: document.getElementById('toast').hidden ? null : document.getElementById('toast').textContent }; })()"),
  shot('ground-zurich-north'), INFO,
  # Rechenzeit je Bild mit und ohne Polarlicht (Software-Renderer: nur das Verhältnis sagt etwas)
  J("(async () => { const a = __terra, gl = a.engine.renderer.getContext(), sky = a.engine.sky, u = sky.uniforms.uAurora.value; const time = (n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) { a.step(0.016); gl.finish(); } return +((performance.now() - t0) / n).toFixed(1); }; time(2); const on = time(5); const keep = u.x; sky.setAurora = () => {}; u.x = 0; const off = time(5); delete sky.setAurora; u.x = keep; const on2 = time(5); return { msOn: on, msOff: off, msOn2: on2 }; })()"),
  J("(async () => { const a = __terra; a.rig.pitch = -0.62; a.rig.snap(a.player); a.rig.bearing = 0; await @STEP(6, 0.1); })()"), shot('ground-zurich-up'),
  J("(async () => { const a = __terra; const g = a.world.ground(0, 0); a.player.spawn(0, 0, g + 160, 3.1416, 'glide'); a.rig.pitch = -0.2; a.rig.snap(a.player); await @STEP(6, 0.1); return { bearing: a.rig.bearing }; })()"), shot('ground-zurich-south'),
  J("(async () => { const a = __terra; const g = a.world.ground(40, 30); a.player.spawn(40, 30, g, 0, 'walk'); a.rig.pitch = -0.12; a.rig.zoom = 4; a.rig.snap(a.player); a.rig.bearing = 0; await @STEP(10, 0.1); })()"), shot('ground-zurich-street'),
  J("(async () => { const a = __terra; await a.features.live.ground.setNight(false); a.features.live.ground.update(); await @STEP(8, 0.2); a.features.live.ground.update(); return { off: a.world.env.timeOffset, mode: a.features.live.hub.mode, aur: a.engine.sky.uniforms.uAurora.value.x, sky: a.features.live.ground.state }; })()"),
  shot('ground-zurich-back'),
  js("(() => window.__toasts)()"),
]
