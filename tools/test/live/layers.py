# Alle Ebenen im Archiv Mai 2024, jede bei ihrem Maßstab.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
URL = url()
LABELS = js("(() => __terra.cosmos.labels.map(l => l.name))()")
STEPS = READY + [
  archive('2024-05-08T02:00Z'), view('cme'), run(8, 0.3), shot('lay-parker'), INFO, LABELS,
  at('2024-05-10T08:00Z'), run(8, 0.3), shot('lay-cme-above'), INFO, LABELS,
  look(pitch=0.3), shot('lay-cme-flank'),
  at('2024-05-10T15:30Z'), view('magnetosphere'), run(10, 0.3), shot('lay-mag-quiet'), INFO, LABELS,
  at('2024-05-10T20:30Z'), run(10, 0.3), shot('lay-mag-storm'), LABELS,
  js("(() => __terra.features.live.layers.magnetosphere.state)()"),
  at('2024-05-11T01:30Z'), view('aurora'), run(6, 0.3), shot('lay-aurora-peak'), INFO, LABELS,
  at('2024-05-09T01:30Z'), run(4, 0.3), shot('lay-aurora-quiet'),
]
