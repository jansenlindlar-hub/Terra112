# Standbilder aller Prüfansichten bei Tageslicht – dient als Vorher/Nachher-Vergleich.
#   TAG=vorher Q=medium PORT=8771 python3 tools/test/t.py tools/test/ground/base.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from views import *
NAMES = os.environ.get('VIEWS', 'city-air,city-street,river,park,park-air,forest,forest-air,field,lake,lake-shore,high').split(',')
S = os.environ.get('SEASON')
URL = url()
STEPS = WAIT + (season(int(S)) if S else []) + [sun_at(float(os.environ.get('SUN', '40')), os.environ.get('EVENING') == '1', int(os.environ.get('DAYS', '182')))]
for n in NAMES: STEPS += frame(n)
STEPS += [INFO]
