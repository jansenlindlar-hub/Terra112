# Bedienung im Flug über die echten Knöpfe: Umschalter, Tempoleiste (ziehen), "Flieg zu …"-Liste, Name antippen.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
TAG = os.environ.get('TAG', 'ui')
if os.environ.get('VIEW') == 'land': VIEW = (1180, 760); MOBILE = False; TAG += '-land'
pumpjs = "for (let k = 0; k < N; k++) { a.step(0.1); await new Promise(r => setTimeout(r, 30)); }"
STEPS = READY + [TEX,
  js("(async () => { const a = __terra; a.enterCosmos(); const N = 8; " + pumpjs + " document.querySelector('#cosmos-mode [data-mode=flight]').click(); " + pumpjs + " return { mode: a.cosmos.mode, input: a.input.mode, warpHidden: document.getElementById('warp').hidden, stickParent: a.input.stickEl?.parentElement?.id }; })()"),
  # Tempoleiste mit dem Finger: auf 70 % der Höhe ziehen
  js("""(async () => { const a = __terra, w = document.getElementById('warp'), tr = w.querySelector('.warp-track').getBoundingClientRect();
    const ev = (t, y) => w.dispatchEvent(new PointerEvent(t, { pointerId: 9, pointerType: 'touch', clientX: tr.left + tr.width / 2, clientY: y, bubbles: true, isPrimary: true }));
    ev('pointerdown', tr.bottom - tr.height * 0.3); ev('pointermove', tr.bottom - tr.height * 0.5); ev('pointermove', tr.bottom - tr.height * 0.7); ev('pointerup', tr.bottom - tr.height * 0.7);
    const N = 3; """ + pumpjs + """ return { speedLog: +a.cosmos.flight.speedLog.toFixed(2), read: document.getElementById('warp-read').textContent }; })()"""),
  shot(f'{TAG}-{Q}-1-bar'),
  js("(async () => { const a = __terra; document.getElementById('btn-flyto').click(); const N = 3; " + pumpjs + " return { listHidden: document.getElementById('flyto-list').hidden, items: [...document.querySelectorAll('#flyto-list button')].map(b => b.textContent) }; })()"),
  shot(f'{TAG}-{Q}-2-list'),
  js("(async () => { const a = __terra; document.querySelector('#flyto-list [data-key=jupiter]').click(); const N = 30; " + pumpjs + " return { auto: !!a.cosmos.flight.auto, target: a.cosmos.flight.target, meta: document.getElementById('flight-meta').textContent, btn: document.getElementById('btn-flyto').textContent }; })()"),
  shot(f'{TAG}-{Q}-3-enroute'),
  js("(async () => { const a = __terra; let n = 0; while (a.cosmos.flight.auto && n++ < 300) { a.step(0.1); await new Promise(r => setTimeout(r, 15)); } const N = 6; " + pumpjs + " return { arrived: !a.cosmos.flight.auto, near: a.cosmos.flight.near.key, home: a.cosmos.flight.home.key, title: document.getElementById('cosmos-title').textContent, labels: a.cosmos.labels.map(l => l.name) }; })()"),
  shot(f'{TAG}-{Q}-4-jupiter'),
  # zurück zur Karte: der Blick bleibt
  js("(async () => { const a = __terra; document.querySelector('#cosmos-mode [data-mode=map]').click(); const N = 6; " + pumpjs + " return { mode: a.cosmos.mode, focus: a.cosmos.focus, input: a.input.mode, stickParent: a.input.stickEl?.parentElement?.id, ladder: getComputedStyle(document.getElementById('ladder')).display }; })()"),
  shot(f'{TAG}-{Q}-5-map'),
  js("(async () => { const a = __terra; a.leaveCosmos(); const N = 4; " + pumpjs + " return { state: a.state, cosmosHidden: document.getElementById('cosmos').hidden, bodyAttr: document.body.dataset.cosmos || null }; })()"),
]
