# Beliebige Ansichten prüfen:  VIEWS=city-street,park TAG=a Q=medium SEASON=2 SUN=40 python3 tools/test/t.py tools/test/ground/check.py
# WX=rain|snow schaltet Wetter dazu, SUN<0 ergibt Nacht, DAYS verschiebt das Datum (182 = Hochsommer).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from views import *
NAMES = os.environ.get('VIEWS', 'city-street,park-air').split(',')
S = os.environ.get('SEASON')
WX = os.environ.get('WX', '')
URL = url()
STEPS = (NOLIB if os.environ.get('NOLIB') else []) + WAIT + (season(int(S)) if S else []) + LIB + TREES + [sun_at(float(os.environ.get('SUN', '40')), os.environ.get('EVENING') == '1', int(os.environ.get('DAYS', '182')))]
if WX == 'rain': STEPS += [weather(rain=0.8, clouds=0.95, kind='rain', known=True), run(40, 0.5)]
if WX == 'snow': STEPS += [weather(snow=0.7, clouds=0.9, snowDepth=0.12, kind='snow', known=True), run(40, 0.5)]
for n in NAMES: STEPS += frame(n) + [('js', "(() => { const f = __terra.world.tiles.forest; return { near3d: f.stats.near }; })()")]
STEPS += [COUNT]
