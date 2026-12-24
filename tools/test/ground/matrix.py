# Abnahme: Stadt, Park/Wald, See/Fluss – je Tag, Abend, Nacht, Regen. Eine Stufe je Lauf.
#   Q=medium TAG=m python3 tools/test/t.py tools/test/ground/matrix.py        (WHEN=day,rain und VIEWS=… schränken ein)
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from views import *
NAMES = os.environ.get('VIEWS', 'city-street,city-air,park,park-air,forest,lake-shore,river').split(',')
WHEN = os.environ.get('WHEN', 'day,evening,night,rain').split(',')
URL = url(rings=os.environ.get('RINGS', '0,0'))
DRY = weather(rain=0, snow=0, clouds=0.2, fog=0, snowDepth=0, kind='clear', known=True)
COND = {
  'day': [DRY, sun_at(45, False, 182), SETTLE_ENV],
  'evening': [DRY, sun_at(4, True, 182), SETTLE_ENV],
  'night': [DRY, sun_at(-25, True, 182), SETTLE_ENV],
  'rain': [weather(rain=0.8, snow=0, clouds=0.95, fog=0.1, snowDepth=0, kind='rain', known=True), sun_at(22, False, 182), SETTLE_ENV],
  'snow': [weather(rain=0, snow=0.7, clouds=0.9, fog=0.1, snowDepth=0.12, kind='snow', known=True), sun_at(15, False, 0), SETTLE_ENV],
}
STEPS = WAIT + season(int(os.environ.get('SEASON', '2'))) + LIB + TREES
for k, w in enumerate(WHEN):
    STEPS += COND[w]
    # beim ersten Durchgang laden die Kacheln der Ansichten; danach genügt kurzes Einschwingen
    for n in NAMES: STEPS += (look(n) if k == 0 else look_fast(n)) + [run(3, 0.2), ('shot', os.path.join(SHOTS, f'{TAG}-{Q}-{w}-{n}.jpg'))]
STEPS += [COUNT]
