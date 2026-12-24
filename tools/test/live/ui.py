# Anzeige "Weltraumwetter": Kennzeichen, Karte, Zeitleiste – im Archiv, Hochformat (WIDE=1: Querformat am Rechner).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
URL = url()
if os.environ.get('WIDE'): VIEW = (1180, 720); MOBILE = False
SUF = '-wide' if os.environ.get('WIDE') else ''
STEPS = READY + [
  run(6, 0.2), shot('ui-chip-offline' + SUF),
  J("(async () => { const p = __terra.features.live.panel; p.toggle(true); await @STEP(4, 0.2); })()"), shot('ui-card-offline' + SUF),
  J("(async () => { const p = __terra.features.live.panel; await p._archive(); p.toggle(false); await @STEP(20, 0.3); return { mode: p.hub.mode, t: new Date(__terra.cosmos.time).toISOString(), scale: __terra.cosmos.timeScale, timeline: !p.bar.hidden }; })()"),
  shot('ui-archive-start' + SUF),
  J("(async () => { const p = __terra.features.live.panel; __terra.cosmos.timeScale = 0; __terra.cosmos.time = Date.parse('2024-05-10T20:30Z'); p.toggle(true); await @STEP(5, 0.2); return Object.fromEntries(Object.entries(p.rows).map(([k, r]) => [k, r.v.textContent + ' | ' + r.n.textContent])); })()"),
  shot('ui-card-archive' + SUF),
  J("(async () => { const p = __terra.features.live.panel; p._sources = true; await @STEP(3, 0.2); p.card.scrollTop = 9999; })()"), shot('ui-card-sources' + SUF),
  J("(async () => { const p = __terra.features.live.panel; p.toggle(false); p._chapter(p.hub.archive.chapters[3]); __terra.cosmos.timeScale = 0; __terra.cosmos.time = Date.parse('2024-05-11T01:30Z'); await @STEP(16, 0.3); })()"), shot('ui-aurora' + SUF),
  J("(() => { const b = __terra.features.live.panel.bar.getBoundingClientRect(), c = __terra.features.live.panel.chip.getBoundingClientRect(); return { bar: [b.left, b.top, b.width, b.height].map(Math.round), chip: [c.left, c.top, c.width, c.height].map(Math.round), speedsHidden: getComputedStyle(document.getElementById('cosmos-speeds')).display }; })()"),
]
