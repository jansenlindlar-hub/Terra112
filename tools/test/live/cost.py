# Kosten der Ebenen: Zeichenaufrufe und Dreiecke derselben Ansichten ohne Daten ("vorher") und im Archiv ("nachher").
# Aufruf je Stufe:  Q=low|medium|high LIVE=off python3 t.py live/cost.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('LIVE', 'off')
from lib import *
URL = url()
def tag(name): return js(f"'{name}'")
VIEWS = [('cme', '2024-05-10T08:00Z'), ('magnetosphere', '2024-05-10T20:30Z'), ('aurora', '2024-05-11T01:30Z'), ('sun', '2024-05-08T05:09Z')]
STEPS = READY + [run(4, 0.2)]
for v, _ in VIEWS: STEPS += [view(v, 12, 0.3), tag('vorher ' + v), INFO]
STEPS += [archive('2024-05-10T08:00Z')]
for v, t in VIEWS: STEPS += [at(t), view(v, 12, 0.3), run(4, 0.2), tag('nachher ' + v), INFO]
