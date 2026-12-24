# Erzeugte Haltungen: Schweben, Vorwärtsflug, Steigen, Sinken, Landeanflug, Fallen, Hocke – von der Seite und schräg vorn.
from avatar.stage_common import *
FIG = os.environ.get('FIG', 'human-f1')
Q = os.environ.get('Q', 'medium')
VIEW = (720, 900); MOBILE = False
URL = stage(fig=FIG, q=Q, mode='jet', agl=30, cam='side', t=2.0)
def both(name): return [view('side'), shot(f'{FIG}-pose-{name}-side'), view('34'), shot(f'{FIG}-pose-{name}-34')]
STEPS = READY + both('hover') + [
  setstate(mode='jet', speed=14, vertical=0), run(2.5)] + both('fwd14') + [
  setstate(mode='jet', speed=70, vertical=0), run(3.0)] + both('fwd70') + [
  setstate(mode='jet', speed=0, vertical=9), run(2.5)] + both('climb') + [
  setstate(mode='jet', speed=0, vertical=-7), run(2.5)] + both('sink') + [
  setstate(mode='jet', speed=0.5, vertical=-1.5, agl=1.2, landing=True), run(2.0)] + both('flare') + [
  setstate(mode='air', speed=2, vertical=-12, agl=20, landing=False), run(1.5)] + both('fall') + [
  setstate(mode='jet', speed=25, vertical=0, turn=0.5, agl=30), run(2.5), view('back'), shot(f'{FIG}-pose-turn-back'), view('front'), shot(f'{FIG}-pose-turn-front'),
]
