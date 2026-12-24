# Zeichenaufrufe und Dreiecke je Ansicht zählen (auch gegen ältere Stände: BASE=1 überspringt das Warten auf Bibliothek und Bäume).
#   Q=medium RINGS=1,1 VIEWS=city-air,park-air python3 tools/test/t.py tools/test/ground/count.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from views import *
BASE_RUN = os.environ.get('BASE') == '1'
URL = BASE + '&q=' + Q + ('&rings=' + os.environ['RINGS'] if os.environ.get('RINGS') else '')
STEPS = WAIT + ([] if BASE_RUN else LIB + TREES) + [sun_at(45, False, 182)]
for n in os.environ.get('VIEWS', 'city-air,park-air,forest-air').split(','):
    STEPS += look(n) + [run(4, 0.2), COUNT] + ([] if os.environ.get('NOSHOT') else [shot('count-' + n)])
