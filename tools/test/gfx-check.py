# Absturzschutz im echten Lauf (ohne Prüfmodus): Reise nach Zürich, Grafik-Kontext wegnehmen,
# erwartet wird ein sparsamer Neustart, der am selben Ort wieder ankommt.
from common import *
URL = HOST + '/?lang=de&rings=0,0'
STEPS = [
  ('waitfn', "window.__terra && __terra.state === 'orbit'", 90000),
  ('js', "(() => { __terra.travelTo({ lat: 47.3703, lon: 8.5446, name: 'Zürich' }); return __terra.engine.tierId; })()"),
  ('waitfn', "__terra.state === 'world' && __terra.player.spawned", 180000),
  ('js', "new Promise(r => setTimeout(() => r({ beat: JSON.parse(localStorage.getItem('terra.guard.v2')) }), 7000))"),
  ('js', "(() => { window.__before = true; const gl = __terra.engine.renderer.getContext(); gl.getExtension('WEBGL_lose_context').loseContext(); return 'Kontext weggenommen'; })()"),
  ('waitfn', "window.__terra && !window.__before && __terra.guard && __terra.state === 'world' && __terra.player.spawned", 240000),
  ('js', "(() => ({ resumedAt: __terra.guard.resume, cap: __terra.guard.cap, crashed: __terra.guard.crashed, tier: __terra.engine.tierId, place: __terra.snapshot().place, veil: document.getElementById('veil').className }))()"),
]
