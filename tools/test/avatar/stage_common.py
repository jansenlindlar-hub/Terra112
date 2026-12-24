# Bausteine für Szenarien auf der Figurenbühne (tools/test/avatar/stage.html).
# Der Testserver muss das Projekt ausliefern:  PORT=8773 python3 tools/test/server.py 8773 "$PWD" &
import os, json
PORT = os.environ.get('PORT', '8773')
HOST = f'http://localhost:{PORT}'
OUT = os.environ.get('SHOTS', '/home/claude/work/avatar/scratch/shots')
os.makedirs(OUT, exist_ok=True)
def stage(**kw):
    q = '&'.join(f'{k}={v}' for k, v in kw.items())
    return f'{HOST}/tools/test/avatar/stage.html?{q}'
READY = [('waitfn', 'window.__stage && __stage.loaded', 120000)]
def setstate(**kw): return ('js', f'(() => {{ __stage.set({json.dumps(kw)}); }})()')
def run(seconds=1.0, dt=1/30): return ('js', f'(() => {{ __stage.run({seconds}, {dt}); }})()')
def view(cam, dist=0, y=None): return ('js', f'(() => {{ __stage.view({json.dumps(cam)}, {dist}, {json.dumps(y)}); }})()')
def shot(name): return ('shot', f'{OUT}/{name}.jpg')
INFO = ('js', '__stage.info()')
