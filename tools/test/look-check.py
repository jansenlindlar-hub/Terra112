# Menü „Wanderer“: Figur Nova ist gewählt, der Schalter „Sonnenbrille“ ist da und blendet die Brille aus und wieder ein.
from common import *
URL = BASE + '&q=low&rings=0,0'
STEPS = WAIT + [
  ('js', """(async () => { const a = __terra; a.ui.menu.open('wanderer'); await new Promise(r => setTimeout(r, 500));
    const c = document.getElementById('look-shades'); if (!c) return { found: false, body: document.getElementById('menu-body')?.textContent.slice(0, 120) };
    for (let i = 0; i < 100 && !a.avatars.local?.figure; i++) { a.step(0.05); await new Promise(r => setTimeout(r, 100)); }
    const g = () => a.avatars.local?.figure?.meshes?.glass?.visible; const v0 = g(); c.click(); await new Promise(r => setTimeout(r, 200)); const v1 = g(); const s1 = a.settings.look.shades;
    c.click(); await new Promise(r => setTimeout(r, 200)); return { found: true, figure: a.settings.look.figure, visible: [v0, v1, g()], saved: [s1, a.settings.look.shades], figures: [...document.querySelectorAll('.figures button')].length }; })()"""),
  ('shot', 'shots/menu-look.jpg') ]
