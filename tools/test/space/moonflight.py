# Flug zu den großen Monden: Zielliste (15 Einträge), Ankunft bei Io und Titan, Blick zurück auf den Planeten.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
TAG = os.environ.get('TAG', 'moonflight')
if os.environ.get('VIEW') == 'land': VIEW = (844, 390); TAG += '-land'
pump = "for (let k = 0; k < N; k++) { a.step(0.1); await new Promise(r => setTimeout(r, 30)); }"
def flyto(key):
    return js(f"(async () => {{ const a = __terra, c = a.cosmos; document.getElementById('btn-flyto').click(); a.step(0.05); document.querySelector('#flyto-list [data-key={key}]').click(); let n = 0; while (c.flight.auto && n++ < 400) {{ a.step(0.1); await new Promise(r => setTimeout(r, 15)); }} const N = 8; {pump} return {{ arrived: !c.flight.auto, near: c.flight.near.key, anchor: c.flight.anchor, alt: Math.round(c.flight.near.alt / 1000), labels: c.labels.map(l => l.name), real: c.bodies['{key}']?.real }}; }})()")
# zum Planeten des Mondes schauen
def lookat(key):
    return js(f"(async () => {{ const a = __terra, c = a.cosmos, f = c.flight, p = f.pos([0, 0, 0]), q = c.pos['{key}'], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d); f.dir = d.map((x) => x / l); const N = 8; {pump} return c.labels.map(l => l.name); }})()")
STEPS = READY + [TEX,
  js("(async () => { const a = __terra; a.enterCosmos(); const N = 8; " + pump + " a.setCosmosMode('flight'); " + pump + " document.getElementById('btn-flyto').click(); a.step(0.05); const l = document.getElementById('flyto-list'), r = l.getBoundingClientRect(); return { items: l.children.length, top: Math.round(r.top), bottom: Math.round(r.bottom), scrolls: l.scrollHeight > l.clientHeight + 1, h: innerHeight }; })()"),
  shot(f'{TAG}-{Q}-0-list'), js("(() => { document.getElementById('btn-flyto').click(); })()"),
  flyto('io'), shot(f'{TAG}-{Q}-1-io'), lookat('jupiter'), shot(f'{TAG}-{Q}-2-io-jupiter'),
  flyto('ganymede'), shot(f'{TAG}-{Q}-3-ganymede'),
  flyto('titan'), shot(f'{TAG}-{Q}-4-titan'), lookat('saturn'), shot(f'{TAG}-{Q}-5-titan-saturn'), INFO, BAD,
]
