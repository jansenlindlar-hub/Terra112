# Menü: Einstellungen (Offline-Knopf, Luftbild-Schalter) und "Über TERRA" (Quellen der Bibliothek).
from common import *
URL = BASE + '&q=low&rings=0,0'
STEPS = WAIT + [
  ('js', "(async () => { __terra.ui.menu.open('settings'); await new Promise(r => setTimeout(r, 300)); const b = document.getElementById('menu-body'); b.scrollTop = b.scrollHeight; return { buttons: [...b.querySelectorAll('button')].map(x => x.textContent), switches: [...b.querySelectorAll('label.switch span')].map(x => x.textContent) }; })()"),
  ('shot', 'shots/menu-settings.jpg'),
  ('js', "(async () => { __terra.ui.menu.show('about'); await new Promise(r => setTimeout(r, 1200)); const b = document.getElementById('menu-body'); const li = [...b.querySelectorAll('.credits > li')]; const d = b.querySelector('details'); if (d) d.open = true; b.scrollTop = b.scrollHeight * 0.55; return { lines: li.length, details: b.querySelectorAll('details').length, heads: [...b.querySelectorAll('h3')].map(x => x.textContent) }; })()"),
  ('shot', 'shots/menu-about.jpg'),
]
