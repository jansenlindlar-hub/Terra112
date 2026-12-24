#!/usr/bin/env python3
"""Klang des Ortes (Fassung 7): prüft die RECHNUNG, nicht den Höreindruck.

Aufruf:  python3 tools/test/klang-check.py <Port>
  1. Klangbibliothek: alle Aufnahmen lassen sich laden und entpacken (Dauer, Kanäle)
  2. Hall: welche Umgebung die Abtastung an vier Orten erkennt (Gasse, Kai, Wald, 150 m über der Stadt)
  3. Klangbetten: Pegel von Wind, Regen, Stadtbrummen, Grillen in sechs Lagen
  4. Einzelklänge: wie viele Vögel, Krähen, Hunde in 120 gerechneten Sekunden fallen – morgens im Wald, mittags in der
     Gasse, im Regen (dort keine); Glocken zur vollen Stunde
  5. Pegel am Ausgang (nach dem Begrenzer) in vier Lagen: nichts übersteuert
"""
import sys, json, asyncio, datetime
from playwright.async_api import async_playwright
PORT = sys.argv[1]
BASE = f'http://localhost:{PORT}/?test&lang=de&at=47.3703,8.5446&name=Z%C3%BCrich&q=medium&rings=0,0'
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--autoplay-policy=no-user-gesture-required']
LOADED = "(__terra.step(0.05), __terra.world.tiles.counts.pending === 0)"
GO = """async (p) => { const a = __terra; a.autopilot.active = false; const g = a.world.ground(p.x, p.z);
  a.player.spawn(p.x, p.z, g + (p.agl || 0), 0, p.agl ? 'glide' : 'walk'); a.rig.snap(a.player); for (let i = 0; i < 4; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 30)); } }"""
# Zustand, wie ihn app.js an den Ton gibt – hier von Hand gesetzt, damit ohne Zeichnen viele Sekunden gerechnet werden können
STATE = """(o) => { const a = __terra, p = a.player, c = a.engine.camera.position;
  return Object.assign({ active: true, speed: 0, agl: p.agl, night: 0, rain: 0, storm: 0, wet: 0, x: c.x, y: c.y, z: c.z, bearing: a.rig.bearing, pitch: 0,
    hour: 12, temp: 18, wind: 3, lat: 47.37, lon: 8.54, now: Date.UTC(2026, 5, 21, 10) }, o); }"""
# Ereignisse zählen: viele gerechnete Sekunden ohne Ton (dry), damit die Stimmenzahl nicht begrenzt
COUNT = f"""async (o, seconds) => {{ const a = __terra, s = ({STATE})(o), snd = a.sound, amb = snd.ambience; amb.dry = true;
  const before = Object.assign({{}}, amb.events);
  for (let t = 0; t < seconds; t += 0.25) snd.update(0.25, s);
  amb.dry = false;
  const ev = {{}}; for (const k in before) ev[k] = amb.events[k] - before[k];
  return {{ raum: snd.env && snd.env.kind, hall: snd.env && +snd.env.wet.toFixed(2), umgebung: snd.env && {{ blocked: +snd.env.blocked.toFixed(2), gruen: +snd.env.green.toFixed(2), wald: +snd.env.forest.toFixed(2) }}, betten: amb.last, ereignisse: ev }}; }}"""
# Pegel: einige Sekunden in echter Zeit laufen lassen und am Ausgang messen (Mittel des Effektivwerts, höchste Spitze)
LEVEL = f"""async (o, seconds) => {{ const a = __terra, s = ({STATE})(o), snd = a.sound; let sum = 0, n = 0, peak = -140;
  for (let t = 0; t < seconds; t += 0.1) {{ snd.update(0.1, s); await new Promise(r => setTimeout(r, 100)); if (t > seconds * 0.5) {{ const m = snd.meter(); sum += Math.pow(10, m.rms / 10); n++; peak = Math.max(peak, m.peak); }} }}
  return {{ rms: +(10 * Math.log10(sum / n)).toFixed(1), spitze: peak }}; }}"""

async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True)
    page = await ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    async def gate(route):
      u = route.request.url
      if u.startswith(f'http://localhost:{PORT}/') or u.startswith('data:') or u.startswith('blob:'): await route.continue_()
      else: await route.abort()
    await ctx.route('**/*', gate)
    await page.goto(BASE, wait_until='load', timeout=120000)
    await page.wait_for_function("window.__terra && (__terra.state === 'world' || (__terra.world && __terra.step(0.05), false))", timeout=180000, polling=250)
    await page.wait_for_function(LOADED, timeout=300000, polling=250)
    start = await page.evaluate("""async () => { const s = __terra.sound; s.start(); await s.ctx.resume(); await new Promise(r => setTimeout(r, 400)); await s.lib.init();
      const out = {}; for (const id of [...s.lib.items.keys()]) { const b = await s.lib.load(id); out[id] = b ? [+(b.duration).toFixed(2), b.numberOfChannels] : null; }
      return { zustand: s.ctx.state, rate: s.ctx.sampleRate, bibliothek: s.lib.state, hall: s.reverb.ok, aufnahmen: out, hrtf: typeof s.ctx.createPanner === 'function' }; }""")
    print('1 Bibliothek:', json.dumps(start, ensure_ascii=False))
    orte = [('Gasse (Münstergasse)', dict(x=61, z=-39)), ('Kai (Limmatquai)', dict(x=-128, z=-64)), ('Wald (Uetliberg)', dict(x=-3626, z=1979)), ('150 m über der Altstadt', dict(x=-60, z=60, agl=150))]
    lagen = {
      'Gasse (Münstergasse)': [('mittags', dict(hour=12)), ('Regen', dict(hour=16, rain=0.8, wet=1, wind=7)), ('volle Stunde', dict(hour=10.01))],
      'Kai (Limmatquai)': [('abends, Wind 9 m/s', dict(hour=19, wind=9))],
      'Wald (Uetliberg)': [('Morgen 5:30', dict(hour=5.5, night=0.15)), ('Sommernacht 23 Uhr', dict(hour=23, night=1, temp=20)), ('Gewitter', dict(hour=15, rain=1, storm=1, wet=1, wind=14))],
      '150 m über der Altstadt': [('Flug 40 m/s', dict(speed=40, hour=14))],
    }
    for name, pos in orte:
      await page.evaluate(f'({GO})({json.dumps(pos)})')
      try: await page.wait_for_function(LOADED, timeout=240000, polling=250)
      except Exception: print('  Kacheln nicht fertig:', name)
      await page.evaluate(f'({GO})({json.dumps(pos)})')
      for lage, o in lagen[name]:
        if lage == 'volle Stunde': await page.evaluate(f'({COUNT})({json.dumps(dict(o, hour=9.9))}, 2)')
        r = await page.evaluate(f'({COUNT})({json.dumps(o)}, 120)')
        r['pegel'] = await page.evaluate(f'({LEVEL})({json.dumps(o)}, 5)')
        print(f'{name} · {lage}:', json.dumps(r, ensure_ascii=False))
    for e in dict.fromkeys(errors): print('FEHLER', e)
    await b.close()
asyncio.run(main())
