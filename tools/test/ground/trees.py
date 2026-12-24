# Bäume aus der Nähe: je Art vor den nächsten Baum treten.  SPECIES=0,2,3 (0 Eiche, 1 Linde, 2 Birke, 3 Fichte, 4 Kiefer, 5 Strauch)
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from views import *
S = os.environ.get('SEASON')
START = os.environ.get('START', 'park')
URL = url()
STEPS = WAIT + (season(int(S)) if S else []) + look(START) + LIB + TREES + [TREE_STATS, sun_at(float(os.environ.get('SUN', '45')), os.environ.get('EVENING') == '1', int(os.environ.get('DAYS', '182')))]
for sp in os.environ.get('SPECIES', '0,2,3').split(','):
    STEPS += look(START) + near_tree(int(sp), float(os.environ.get('DIST', '13')), 0, float(os.environ.get('PITCH', '-0.12'))) + [run(6, 0.2), shot(f'tree-{sp}')]
STEPS += [COUNT]
