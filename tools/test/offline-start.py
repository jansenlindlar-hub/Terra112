#!/usr/bin/env python3
"""Offline-Start in Zürich: einmal mit Netz laden (der Service Worker speichert Hülle und benutzte Paket-Kacheln),
dann das Netz kappen, neu laden – die Welt muss stehen, mit Ausstattung. Aufruf: python3 offline-start.py <Port>"""
import sys, json, asyncio
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8766'
URL = f'http://localhost:{PORT}/?test&lang=de&at=47.3703,8.5446&name=Z%C3%BCrich&q=medium&rings=1,0'
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--autoplay-policy=no-user-gesture-required']
READY = "window.__terra && (__terra.state === 'world' || (__terra.world && __terra.step(0.05), false))"
LOADED = "(__terra.step(0.05), __terra.world.tiles.counts.pending === 0)"
STATE = """(async () => { const a = __terra, P = a.world.tiles.props; await Promise.race([P.ready, new Promise(r => setTimeout(r, 15000))]);
  a.autopilot.active = false; a.player.spawn(-66.5, -62, a.world.ground(-66.5, -62), 1.36, 'walk'); a.rig.zoom = 1.8; a.rig.pitch = 0.1; a.rig.snap(a.player);
  for (let i = 0; i < 40; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 25)); }
  const keys = await caches.keys(); const sizes = {}; for (const k of keys) sizes[k] = (await (await caches.open(k)).keys()).length;
  return { online: navigator.onLine, worker: !!navigator.serviceWorker.controller, zustand: a.state, kacheln: a.world.tiles.near.size, ausstattung: P.stats(), vorlagen: !!P.pools, fehlgeschlagen: !!P.failed, speicher: sizes }; })()"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    page = await ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    for label in ('1. Laden mit Netz', '2. Laden mit Netz (Service Worker aktiv, speichert die Kacheln)'):
      await page.goto(URL, wait_until='load', timeout=120000)
      await page.wait_for_function(READY, timeout=120000, polling=250); await page.wait_for_function(LOADED, timeout=300000, polling=250)
      await page.evaluate("navigator.serviceWorker.ready.then(() => true)")
      print(label, json.dumps(await page.evaluate(STATE), ensure_ascii=False)[:700], flush=True)
    await ctx.set_offline(True); errors.clear()
    await page.reload(wait_until='load', timeout=120000)
    await page.wait_for_function(READY, timeout=120000, polling=250); await page.wait_for_function(LOADED, timeout=300000, polling=250)
    print('3. OFFLINE neu geladen', json.dumps(await page.evaluate(STATE), ensure_ascii=False)[:700], flush=True)
    await page.screenshot(path='shots/offline-start.jpg', type='jpeg', quality=85)
    print('Seitenfehler offline:', errors[:5])
    await b.close()
asyncio.run(main())
