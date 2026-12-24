#!/usr/bin/env python3
"""Vergleichsansichten: feste Orte, Blickrichtungen, Uhrzeiten, Wetter und Zoom – für Vorher und Nachher.

Aufruf:  python3 vergleich.py <Port> <Ausgabeordner> [Szenen-Kennung …]
Die Uhr des Browsers steht fest auf dem 21. Juni 2026 (Sommerlaub, gleicher Sonnenstand in jedem Lauf), das Wetter ist
gestellt, der Zufall hat einen festen Startwert. Jede Aufnahme steht mit Ort (Breite/Länge), Kurs, Ortszeit, Wetter,
Zoom und Kamera in <Ausgabeordner>/ansichten.json – damit lässt sich die Stelle in der App wiederfinden.
Stufe: q=medium mit Touch-Emulation = die Grundstufe auf Telefonen. Bildgröße 390×844 (hoch) und 844×390 (quer), Pixelverhältnis 1,5.
"""
import sys, os, json, asyncio, datetime
from playwright.async_api import async_playwright

PORT, OUT = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3:])
BASE = f'http://localhost:{PORT}/?test&lang=de&at=47.3703,8.5446&name=Z%C3%BCrich&q=medium&rings=1,0'
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--autoplay-policy=no-user-gesture-required']
HOCH, QUER = (390, 844), (844, 390)

# Ort: lokale Meter um den Ursprung 47,3703 N / 8,5446 O (x Osten, z Süden). Kurs in Grad (0 = Norden, 90 = Osten).
# Zeit: Ortszeit Zürich (Sommerzeit, UTC+2). a/b = Blickrichtung und Gegenrichtung.
SZENEN = [
  dict(id='01-limmatquai', titel='Limmatquai, erste Minute (Abendsonne)', x=-128, z=-64, kurs=165, zeit='19:15', wetter='clear', zoom=2.6, neigung=0.04, extra=['quer', 'ich']),
  dict(id='02-gasse-morgen', titel='Gasse am Morgen (Münstergasse)', x=61, z=-39, kurs=153, zeit='07:30', wetter='clear', zoom=2.6, neigung=0.04),
  dict(id='03-cafe-nah', titel='Café aus der Nähe (Nägelihof, Altstadt)', x=-66.5, z=-62, kurs=78, zeit='10:30', wetter='clear', zoom=1.8, neigung=0.1, extra=['quer', 'ich']),
  dict(id='04-haltestelle-regen', titel='Haltestelle Helmhaus im Regen', x=-96, z=87, kurs=0, zeit='17:00', wetter='rain', zoom=2.4, neigung=0.05, extra=['quer', 'ich']),
  dict(id='05-ufer-gegenlicht', titel='Limmatufer im Gegenlicht', x=-126, z=-70, kurs=285, zeit='19:45', wetter='clear', zoom=2.6, neigung=0.03),
  dict(id='06-wohnviertel-nacht', titel='Wohnviertel bei Nacht (Zürichberg)', x=1379, z=-708, kurs=142, zeit='23:00', wetter='clear', zoom=2.6, neigung=0.04),
  dict(id='07-landstrasse', titel='Landstraße im Reppischtal (bei Stallikon)', x=-4166, z=4592, kurs=176, zeit='14:00', wetter='partly', zoom=3.0, neigung=0.04),
  dict(id='08-waldweg', titel='Waldweg am Uetliberg', x=-3626, z=1979, kurs=47, zeit='11:00', wetter='clear', zoom=2.6, neigung=0.04),
  dict(id='09-berghang', titel='Berg: Uetliberg-Kulm beim Aussichtsturm (Relief im Paket schematisch)', x=-3942, z=2366, kurs=299, zeit='16:00', wetter='partly', zoom=3.0, neigung=0.06),
  dict(id='10-daecher-see', titel='Blick über Dächer und See (120 m über der Altstadt)', x=-60, z=60, kurs=165, zeit='18:30', wetter='partly', zoom=6, neigung=0.3, agl=120, modus='glide'),
  dict(id='11-neue-kachel', titel='Erstmals gesehene Kachel (Zollikon am See)', x=2255, z=3311, kurs=255, zeit='15:00', wetter='clear', zoom=2.6, neigung=0.04),
  dict(id='13-plakatwand', titel='Plakatwand in der Altstadt (bei der Freien Evangelischen Schule)', x=54.9, z=45.1, kurs=151, zeit='16:30', wetter='clear', zoom=1.8, neigung=0.08, extra=['ich']),
  dict(id='12-seeufer', titel='Seeufer im Seefeld (bei der Blatterwiese)', x=555, z=1761, kurs=152, zeit='12:30', wetter='clear', zoom=2.6, neigung=0.04),
]

SETUP = """async (s) => { const a = __terra, e = a.world.env; a.autopilot.active = false;
  const g = a.world.ground(s.x, s.z); a.player.spawn(s.x, s.z, g + (s.agl || 0), s.kurs * Math.PI / 180, s.modus || 'walk'); a.rig.firstPerson = false; a.rig.snap(a.player); a.step(0.05);
  const [h, m] = s.zeit.split(':').map(Number); e.timeOffset = Date.UTC(2026, 5, 21, h - 2, m) - Date.now(); e._clock = 99;
  e.liveWeather = false; e._weatherToken++; e.setStagedWeather(s.wetter); }"""
LOADED = "(__terra.step(0.05), __terra.world.tiles.counts.pending === 0)"
RUN = "async (n, dt) => { for (let i = 0; i < n; i++) { __terra.step(dt); await new Promise(r => setTimeout(r, 15)); } }"
POSE = """async (p) => { const a = __terra, b = p.kurs * Math.PI / 180; const g = a.world.ground(p.x, p.z);
  a.player.spawn(p.x, p.z, g + (p.agl || 0), b, p.modus || 'walk'); a.rig.pitch = p.neigung; a.rig.zoom = p.zoom; a.rig.firstPerson = !!p.ich; a.rig.snap(a.player); a.rig.bearing = b;
  for (let i = 0; i < 7; i++) { a.step(0.1); await new Promise(r => setTimeout(r, 15)); }
  const geo = a.world.frame.toGeo(a.player.pos.x, a.player.pos.z), st = e => +e.toFixed(1);
  return { lat: +geo.lat.toFixed(5), lon: +geo.lon.toFixed(5), x: st(a.player.pos.x), z: st(a.player.pos.z), ortszeit: a.world.env.localTime().text, sonne: st(a.world.env.state.sunAlt), stufe: a.engine.tierId }; }"""
RANDOM = "(() => { let s = 20260621; Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; }; })()"


async def main():
  os.makedirs(OUT, exist_ok=True)
  meta_path = os.path.join(OUT, 'ansichten.json')
  meta = json.load(open(meta_path, encoding='utf-8')) if os.path.exists(meta_path) else {}
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    ctx = await b.new_context(viewport={'width': HOCH[0], 'height': HOCH[1]}, device_scale_factor=1.5, has_touch=True, is_mobile=True)
    page = await ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    page.on('console', lambda m: m.type == 'error' and not any(k in m.text for k in ('ERR_TUNNEL', 'openfreemap', 'open-meteo', 'Failed to load resource')) and errors.append(m.text[:300]))
    await page.clock.set_fixed_time(datetime.datetime(2026, 6, 21, 10, 0, 0, tzinfo=datetime.timezone.utc))
    await page.add_init_script(RANDOM)
    await page.goto(BASE, wait_until='load', timeout=120000)
    await page.wait_for_function("window.__terra && (__terra.state === 'world' || (__terra.world && __terra.step(0.05), false))", timeout=120000, polling=250)
    await page.wait_for_function(LOADED, timeout=300000, polling=250)
    await page.evaluate("document.getElementById('hud').style.visibility = 'hidden'")   # freie Sicht für den Vergleich
    for s in SZENEN:
      if ONLY and s['id'] not in ONLY and s['id'][:2] not in ONLY: continue
      shots = [('a', False, HOCH), ('b', False, HOCH)]
      if 'quer' in s.get('extra', []): shots += [('a-quer', False, QUER), ('b-quer', False, QUER)]
      if 'ich' in s.get('extra', []): shots += [('a-ich', True, HOCH), ('b-ich', True, HOCH)]
      if all(os.path.exists(os.path.join(OUT, f"{s['id']}-{k}.jpg")) for k, _, _ in shots): continue
      await page.set_viewport_size({'width': HOCH[0], 'height': HOCH[1]})
      await page.evaluate(f'({SETUP})({json.dumps(s)})')
      try: await page.wait_for_function(LOADED, timeout=300000, polling=250)
      except Exception: print('  Kacheln nicht fertig:', s['id'])
      await page.evaluate(f'({RUN})(30, 0.5)')        # Wachsen der Häuser, Nässe, Belichtung einschwingen lassen
      await page.wait_for_function(LOADED, timeout=120000, polling=250)   # nachgeforderte Details
      await page.evaluate(f'({RUN})(8, 0.2)')
      for key, ich, size in shots:
        await page.set_viewport_size({'width': size[0], 'height': size[1]})
        pose = dict(s, kurs=(s['kurs'] + (180 if key.startswith('b') else 0)) % 360, ich=ich)
        info = await page.evaluate(f'({POSE})({json.dumps(pose)})')
        name = f"{s['id']}-{key}.jpg"
        await page.screenshot(path=os.path.join(OUT, name), type='jpeg', quality=90)
        meta[name] = dict(ort=s['titel'], breite=info['lat'], laenge=info['lon'], lokal_x=info['x'], lokal_z=info['z'], kurs_grad=pose['kurs'], ortszeit=info['ortszeit'], datum='21.06.2026',
                          sonnenhoehe_grad=info['sonne'], wetter=s['wetter'], zoom=s['zoom'], neigung=s['neigung'], hoehe_ueber_grund_m=s.get('agl', 0),
                          kamera='Ich-Kamera' if ich else 'Außenkamera', format='quer 844×390' if size == QUER else 'hoch 390×844', stufe=info['stufe'])
        print('  Bild', name, info, flush=True)
        json.dump(meta, open(meta_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    for e in dict.fromkeys(errors): print('  FEHLER', e)
    await b.close()

asyncio.run(main())
