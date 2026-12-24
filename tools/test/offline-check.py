# Einstellungen → "Für offline speichern": Der Service Worker holt die ganze Bibliothek und meldet den Fortschritt.
from common import *
URL = BASE + '&q=low&rings=0,0'
STEPS = WAIT + [
  ('js', "(async () => { const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(() => r(null), 20000))]); return { worker: !!reg?.active, scope: reg?.scope }; })()"),
  ('js', """(async () => {
    __terra.ui.menu.open('settings');
    const body = document.getElementById('menu-body');
    const button = [...body.querySelectorAll('button')].find(b => /offline/i.test(b.textContent));
    const status = button.parentElement.nextElementSibling;
    const seen = [];
    button.click();
    const t0 = performance.now();
    while (performance.now() - t0 < 240000) {
      await new Promise(r => setTimeout(r, 400));
      if (seen[seen.length - 1] !== status.textContent) seen.push(status.textContent);
      if (!button.disabled && seen.length > 1) break;
    }
    const names = (await caches.keys()).filter(k => k.startsWith('terra-library-'));
    const n = names.length ? (await (await caches.open(names[0])).keys()).length : 0;
    return { first: seen[0], steps: seen.length, last: seen[seen.length - 1], cache: names[0], files: n, seconds: Math.round((performance.now() - t0) / 1000) };
  })()"""),
]
