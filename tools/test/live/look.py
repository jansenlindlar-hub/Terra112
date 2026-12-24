# Schnelle Sichtprüfung einzelner Ebenen (Archiv).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
URL = url()
STEPS = READY + [
  archive('2024-05-10T08:00Z'), view('cme'), run(8, 0.3), shot('look-cme-above'),
  look(pitch=0.3), shot('look-cme-flank'),
  at('2024-05-10T20:30Z'), view('magnetosphere'), run(10, 0.3), shot('look-mag-storm'),
  at('2024-05-10T12:30Z'), run(10, 0.3), shot('look-mag-quiet'),
]
