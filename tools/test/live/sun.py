# Ebene Sonnenaktivität: Regionen am echten Ort, Flare-Blitz (Archiv Mai 2024).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
URL = url()
STEPS = READY + [
  archive('2024-05-09T06:00Z'), view('sun'), shot('sun-regions'), INFO,
  js("(() => { const L = __terra.features.live, c = __terra.cosmos; return { labels: c.labels.map(l => l.name), regions: L.hub.active.regions.list.map(r => [r.num, +r.lat.toFixed(1), +r.lonCarr.toFixed(1)]) }; })()"),
  at('2024-05-11T01:21Z'), run(3), shot('sun-flare-x58'),
  at('2024-05-11T01:45Z'), run(3), shot('sun-flare-decay'),
  view('cme', 14), at('2024-05-11T01:23Z'), run(3), shot('sun-flare-far'),
]
