# Freier Flug: Wechsel Karte → Flug, Figur, Licht, Annäherung, hohes Tempo.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
TAG = os.environ.get('TAG', 'flight')
if os.environ.get('VIEW') == 'land': VIEW = (1180, 760); MOBILE = False; TAG += '-land'
ENTER = js("(async () => { const a = __terra; a.enterCosmos(); for (let i = 0; i < 6; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 20)); } a.setCosmosMode('flight'); for (let i = 0; i < 10; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 40)); } return { state: a.state, mode: a.cosmos.mode, avatar: !!a.cosmos.avatar, builtIn: a.cosmos.avatar?.builtIn }; })()")
def fly(n=10, dt=0.1, moveY=0, moveX=0, lift=0, lookX=0, lookY=0):
    return js(f"(async () => {{ const a = __terra, i = a.input; for (let k = 0; k < {n}; k++) {{ i.move.x = {moveX}; i.move.y = {moveY}; i.lift = {lift}; i._look.x += {lookX}; i._look.y += {lookY}; a.step({dt}); await new Promise(r => setTimeout(r, 25)); }} i.move.x = i.move.y = 0; i.lift = 0; const f = a.cosmos.flight; return {{ near: f.near.key, alt: Math.round(f.near.alt), speed: f.speed, speedLog: +f.speedLog.toFixed(2), limit: f.limit, anchor: f.anchor, warp: +f.warp.toFixed(2), shade: a.cosmos._shade }}; }})()")
def flyto(key, wait=22):
    return js(f"(async () => {{ const a = __terra; a.cosmos.flyTo('{key}'); let n = 0; while (a.cosmos.flight.auto && n++ < {wait * 10}) {{ a.step(0.1); await new Promise(r => setTimeout(r, 15)); }} for (let k = 0; k < 6; k++) {{ a.step(0.1); await new Promise(r => setTimeout(r, 30)); }} const f = a.cosmos.flight; return {{ arrived: !f.auto, frames: n, near: f.near.key, alt: f.near.alt / 1000, anchor: f.anchor }}; }})()")
STEPS = READY + [TEX, ENTER, shot(f'{TAG}-{Q}-start'), INFO,
  fly(12, 0.1, lookX=-18, lookY=6), shot(f'{TAG}-{Q}-look'),
  fly(20, 0.1, moveY=1), shot(f'{TAG}-{Q}-approach'),
  fly(40, 0.1, moveY=1), shot(f'{TAG}-{Q}-low'),
  flyto('moon'), shot(f'{TAG}-{Q}-moon'),
  flyto('saturn'), shot(f'{TAG}-{Q}-saturn'),
  # hohes Tempo: von Saturn weg mit vielfacher Lichtgeschwindigkeit
  js("(() => { const f = __terra.cosmos.flight, p = f.pos([0,0,0]), q = __terra.cosmos.pos.saturn; f.speedLog = 11.5; const d = [p[0]-q[0], p[1]-q[1], p[2]-q[2]], l = Math.hypot(...d); f.dir = [d[0]/l, d[1]/l, d[2]/l + 0.25]; const m = Math.hypot(...f.dir); f.dir = f.dir.map((x) => x / m); })()"), fly(30, 0.1, moveY=1), shot(f'{TAG}-{Q}-warp'), INFO,
  flyto('earth'), shot(f'{TAG}-{Q}-earth'), BAD,
]
