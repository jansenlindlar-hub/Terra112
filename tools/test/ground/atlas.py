# Das Fernbild der Bäume ansehen (aus den 3D-Bäumen aufgenommen): oben die Draufsicht, unten die Seite.
#   TAG=x Q=medium SEASON=2 python3 tools/test/t.py tools/test/ground/atlas.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from views import *
VIEW = (1560, 560)
MOBILE = False
S = os.environ.get('SEASON')
URL = url()
SHOW = ('js', """(() => { const f = __terra.world.tiles.forest, r = __terra.engine.renderer, rt = f._rt; if (!rt) return 'kein Fernbild';
  const w = 1536, h = 512, px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px);
  let c = document.getElementById('atlas-debug'); if (!c) { c = document.createElement('canvas'); c.id = 'atlas-debug'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;width:1536px;height:512px;background:repeating-conic-gradient(#8a8f96 0% 25%, #a4a9b0 0% 50%) 0 0/32px 32px'; document.body.appendChild(c); }
  c.width = w; c.height = h; const ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  ctx.putImageData(img, 0, 0); return { w: rt.width, h: rt.height }; })()""")
STEPS = WAIT + (season(int(S)) if S else []) + look('forest') + TREES + [SHOW, ('wait', 300), shot('atlas')]
