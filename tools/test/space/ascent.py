# Aufstieg aus Zürich bis in die Umlaufbahn, freier Flug, Rückkehr (Abtauchen) nach Zürich.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = f'{HOST}/?test&lang={LANG}&at=47.3703,8.5446&name=Z%C3%BCrich&q={Q}&rings=' + os.environ.get('RINGS', '0,0')
TAG = os.environ.get('TAG', 'ascent')
WORLD = [
  ('waitfn', "window.__terra && (__terra.state === 'world' || (__terra.world && __terra.step(0.05), false))", 120000),
  ('waitfn', "__terra.world.tiles.counts.pending === 0 || (__terra.step(0.05), false)", 300000),
  run(10, 0.06),
]
# n Bilder rechnen, dabei echte Zeit vergehen lassen (Schleier und Titel laufen über Zeitgeber)
def pump(n, dt=0.1, ms=60): return js(f"(async () => {{ const a = __terra; for (let i = 0; i < {n}; i++) {{ a.step({dt}); await new Promise(r => setTimeout(r, {ms})); }} const f = a.cosmos.flight; return {{ state: a.state, mode: a.cosmos.mode, alt: Math.round(f.near.alt / 1000), speed: Math.round(f.speed), script: !!f.script, suit: a.cosmos._avatarSuit, input: a.input.mode, fade: +a.cosmos.fade.toFixed(2) }}; }})()")
# SUN=<Höhe>: Tageszeit so verschieben, dass die Sonne am Ort so hoch steht (vormittags); ohne: jetzt
SUNSET = [('js', """(async () => { const m = await import('/src/geo/astro.js'); const e = __terra.world.env; let best = 0, bd = 1e9;
  for (let k = 0; k < 288; k++) { const off = k * 300000; const a = m.sunPosition(Date.now() + off, e.lat, e.lon), b = m.sunPosition(Date.now() + off + 300000, e.lat, e.lon);
    if (b.altitude < a.altitude) continue; const d = Math.abs(a.altitude * 180 / Math.PI - (%s)); if (d < bd) { bd = d; best = off; } }
  e.timeOffset = best; e._clock = 99; return { off: best / 3600000, err: bd }; })()""" % os.environ['SUN']), run(4, 0.1)] if os.environ.get('SUN') else []
STEPS = WORLD + SUNSET + [
  # knapp unter die Flughöhen-Grenze setzen und steigen: die Grenze löst den Aufstieg aus
  js("(() => { const a = __terra; a.autopilot.active = false; const g = a.world.ground(0, 0); a.player.spawn(0, 0, g + 3150, 0.6, 'glide'); a.rig.snap(a.player); a.input.lift = 1; })()"),
  js("(async () => { const a = __terra; let n = 0; while (a.state === 'world' && n++ < 60) { a.step(0.1); await new Promise(r => setTimeout(r, 30)); } return { state: a.state, frames: n, agl: Math.round(a.player.agl) }; })()"),
  shot(f'{TAG}-{Q}-0-ceiling'),
  js("(async () => { const a = __terra; a.input.lift = 0; let n = 0; while (a.state !== 'cosmos' && n++ < 80) { a.step(0.05); await new Promise(r => setTimeout(r, 40)); } return { state: a.state, frames: n }; })()"),
  pump(4, 0.1, 120), shot(f'{TAG}-{Q}-1-haze'),
  pump(12), shot(f'{TAG}-{Q}-2-climb'),
  pump(20), shot(f'{TAG}-{Q}-3-karman'),
  pump(12), shot(f'{TAG}-{Q}-4-suit'),
  pump(30), shot(f'{TAG}-{Q}-5-insertion'),
  pump(25), shot(f'{TAG}-{Q}-6-orbit'), INFO,
  # frei fliegen: ein Stück voraus, dann nach unten schauen
  js("(async () => { const a = __terra, i = a.input; for (let k = 0; k < 20; k++) { i.move.y = 1; i._look.y += 6; a.step(0.1); await new Promise(r => setTimeout(r, 40)); } i.move.y = 0; return { alt: Math.round(a.cosmos.flight.near.alt / 1000), land: document.getElementById('cosmos-land-name').textContent, hidden: document.getElementById('cosmos-land').hidden }; })()"),
  pump(4), shot(f'{TAG}-{Q}-7-free'),
  # zurück: landen (in der Welt wartet wieder Zürich)
  js("(async () => { const a = __terra; a.landFromCosmos({ lat: 47.3703, lon: 8.5446, name: 'Zürich' }); for (let k = 0; k < 16; k++) { a.step(0.08); await new Promise(r => setTimeout(r, 50)); } return { state: a.state, travel: !!a._cosmosTravel, alt: Math.round(a.cosmos.flight.near.alt / 1000) }; })()"),
  shot(f'{TAG}-{Q}-8-descent'),
  js("(async () => { const a = __terra; let n = 0; while (a.state !== 'world' && n++ < 400) { a.step(0.08); await new Promise(r => setTimeout(r, 50)); } return { state: a.state, frames: n }; })()"),
  run(10, 0.1), shot(f'{TAG}-{Q}-9-landed'), BAD,
]
