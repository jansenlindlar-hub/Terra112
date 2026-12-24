# Leben je Stufe: Passanten, fahrende und geparkte Autos, Sichtweite der Ausstattung – und der Hinweis im Menü, wenn der Schutz deckelt.
from common import *
Q = os.environ.get('Q', 'low')
URL = BASE + '&q=' + Q + '&rings=1,0'
STEPS = WAIT + [
  ('js', """(async () => { const a = __terra; await a.world.tiles.props.ready; for (let i = 0; i < 70; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 15)); }
    const w = a.people.walkers; return { stufe: a.engine.level || a.engine.tierId, deckel: a.guard.cap, menschen: w.filter((x) => x.on).length, fahrend: a.traffic.cars.filter((c) => c.on).length,
      geparkt: a.traffic.parkedList.length, ausstattung: a.world.tiles.props.range }; })()"""),
  ('js', """(async () => { const a = __terra; const before = a.guard.cap; a.guard.cap = 'medium'; a.ui.menu.open('settings'); await new Promise(r => setTimeout(r, 400));
    const n = document.getElementById('quality-cap'); const text = n ? n.textContent : null; a.guard.cap = before; a.ui.menu.show('settings'); await new Promise(r => setTimeout(r, 300));
    return { hinweis: text, ohneDeckel: !document.getElementById('quality-cap') }; })()"""),
  ('shot', f'shots/life-{Q}.jpg') ]
