#!/usr/bin/env python3
"""Klang, Fassung 8: prüft die RECHNUNG der neuen Betten (Stadt, Platz, Meer, Möwen, Frösche) und den Helmklang im All –
nicht den Höreindruck.   Aufruf:  python3 tools/test/klang8-check.py <Port>
  1. die fünf neuen Aufnahmen lassen sich laden und entpacken
  2. Pegel der Betten in sechs Lagen (Gasse mittags/nachts, Küste 30 m und 600 m, warme Nacht am Teich, 400 m Höhe)
  3. Entfernung zum Meer am Prüfort (Zürich: kein Meer → unendlich) und an einer gesetzten Maske
  4. Helm: aus in der Welt, an im Raumflug; Atem und Düsen reagieren auf Schub
  5. Pegel am Ausgang mit allen neuen Betten zugleich: nichts übersteuert
"""
import sys, json, asyncio
from playwright.async_api import async_playwright
PORT = sys.argv[1]
BASE = f'http://localhost:{PORT}/?test&lang=de&at=47.3703,8.5446&name=Z%C3%BCrich&q=medium&rings=0,0'
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--autoplay-policy=no-user-gesture-required']
LOADED = "(__terra.step(0.05), __terra.world.tiles.counts.pending === 0)"
GO = """async (p) => { const a = __terra; a.autopilot.active = false; const g = a.world.ground(p.x, p.z);
  a.player.spawn(p.x, p.z, g + (p.agl || 0), 0, p.agl ? 'glide' : 'walk'); a.rig.snap(a.player); for (let i = 0; i < 4; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 30)); } }"""
STATE = """(o) => { const a = __terra, p = a.player, c = a.engine.camera.position;
  return Object.assign({ active: true, speed: 0, agl: p.agl, night: 0, rain: 0, storm: 0, wet: 0, x: c.x, y: c.y, z: c.z, bearing: a.rig.bearing, pitch: 0,
    hour: 12, temp: 18, wind: 3, lat: 47.37, lon: 8.54, now: Date.UTC(2026, 5, 21, 10) }, o); }"""
BEDS = f"""async (o, fresh) => {{ const a = __terra, s = ({STATE})(o), snd = a.sound; const sp = snd.spatial; const keep = sp._w0;
  for (let t = 0; t < 4; t += 0.25) {{ if (fresh !== undefined) sp._w0 = fresh ? {{ x: s.x + 5, y: s.y, z: s.z }} : null; snd.update(0.25, s); }}
  sp._w0 = keep; return Object.assign({{ raum: snd.env && snd.env.kind, urban: snd.ambience.last.urban }}, snd.ambience.last8); }}"""
LEVEL = f"""async (o, seconds) => {{ const a = __terra, s = ({STATE})(o), snd = a.sound; let sum = 0, n = 0, peak = -140;
  for (let t = 0; t < seconds; t += 0.1) {{ snd.spatial._w0 = null; snd.update(0.1, s); await new Promise(r => setTimeout(r, 100)); if (t > seconds * 0.5) {{ const m = snd.meter(); sum += Math.pow(10, m.rms / 10); n++; peak = Math.max(peak, m.peak); }} }}
  return {{ rms: +(10 * Math.log10(sum / n)).toFixed(1), spitze: peak, betten: snd.ambience.last8 }}; }}"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True)
    page = await ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    async def gate(route):
      u = route.request.url
      if u.startswith(f'http://localhost:{PORT}/') or u.startswith('data:') or u.startswith('blob:'): await route.continue_()
      else: await route.abort()
    await ctx.route('**/*', gate)
    await page.goto(BASE, wait_until='load', timeout=120000)
    await page.wait_for_function("window.__terra && (__terra.state === 'world' || (__terra.world && __terra.step(0.05), false))", timeout=180000, polling=250)
    await page.wait_for_function(LOADED, timeout=300000, polling=250)
    print('1. Aufnahmen:', json.dumps(await page.evaluate("""async () => { const s = __terra.sound; s.start(); await s.ctx.resume(); await new Promise(r => setTimeout(r, 400)); await s.lib.init();
      const o = {}; for (const id of ['city', 'square', 'sea', 'gulls', 'frogs']) { const b = await s.lib.load(id); o[id] = b ? b.duration.toFixed(1) + ' s, ' + b.numberOfChannels + ' Kanäle' : 'FEHLT'; } return { zustand: s.ctx.state, ...o }; }"""), ensure_ascii=False))
    await page.evaluate(GO, {'x': 61, 'z': -39})
    print('2. Betten')
    for name, o, fresh in [('Gasse, 12 Uhr', {}, None), ('Gasse, 2 Uhr nachts', {'night': 1, 'hour': 2}, None), ('Gasse, Regen', {'rain': 0.8}, None),
                           ('Küste 30 m, Tag, Wind 8', {'sea': 30, 'wind': 8}, None), ('Küste 600 m', {'sea': 600}, None), ('warme Nacht am Teich', {'night': 1, 'hour': 23, 'temp': 21}, True)]:
      print('  ', name.ljust(26), json.dumps(await page.evaluate(BEDS, [o, fresh] if False else o) if fresh is None else await page.evaluate(f"async (a) => ({BEDS})(a[0], a[1])", [o, fresh]), ensure_ascii=False))
    await page.evaluate(GO, {'x': 61, 'z': -39, 'agl': 400})
    print('  ', '400 m über der Stadt'.ljust(26), json.dumps(await page.evaluate(BEDS, {}), ensure_ascii=False))
    print('3. Meer:', json.dumps(await page.evaluate("""() => { const t = __terra.world.tiles, c = __terra.engine.camera.position; const d0 = t.oceanDistance(c.x, c.z);
      const rec = [...t.near.values()].find((r) => r.gT); const m = new Uint8Array(1024); m[0] = 1; const keep = rec.ocean; rec.ocean = m;
      const d1 = t.oceanDistance(rec.gx + rec.gT / 64, rec.gz + rec.gT / 64), d2 = t.oceanDistance(rec.gx + rec.gT / 64 + 300, rec.gz + rec.gT / 64); rec.ocean = keep;
      return { amPruefort: d0 === Infinity ? 'kein Meer' : Math.round(d0), inDerMaske: Math.round(d1), dreihundertMeterDaneben: Math.round(d2), feld: +(rec.gT / 32).toFixed(1) }; }"""), ensure_ascii=False))
    await page.evaluate(GO, {'x': 61, 'z': -39})
    print('4. Helm:', json.dumps(await page.evaluate("""async () => { const s = __terra.sound, h = s.helmet, o = {};
      s.update(0.1, { active: true, speed: 0, agl: 0, night: 0, rain: 0 }); o.welt = h.last.on;
      let bMax = 0; for (let t = 0; t < 6; t += 0.1) { s.update(0.1, { active: false, speed: 0, agl: 0, night: 0, rain: 0, space: { thrust: 0 } }); bMax = Math.max(bMax, h.last.breath); }
      o.raumflug = h.last.on; o.atemSpitzeRuhe = bMax;
      bMax = 0; for (let t = 0; t < 12; t += 0.1) { s.update(0.1, { active: false, speed: 0, agl: 0, night: 0, rain: 0, space: { thrust: 1 } }); bMax = Math.max(bMax, h.last.breath); }
      o.atemSpitzeSchub = bMax; o.duesen = h.last.thrust;
      s.update(0.1, { active: false, speed: 0, agl: 0, night: 0, rain: 0 }); o.karte = h.last.on; return o; }"""), ensure_ascii=False))
    print('5. Pegel')
    for name, o in [('Stadt mittags (Stadt + Platz)', {}), ('Küste im Wind (Meer + Möwen + Stadt)', {'sea': 20, 'wind': 10})]:
      print('  ', name.ljust(38), json.dumps(await page.evaluate(f"async (a) => ({LEVEL})(a, 9)", o), ensure_ascii=False))
    print('Seitenfehler:', errors or 'keine')
    await b.close()
asyncio.run(main())
