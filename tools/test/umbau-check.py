#!/usr/bin/env python3
"""Der Umbau im echten Browser: Original starten, Fassung weben lassen, umgebaut starten, Rückweg, Störung, Datenschutz.

    python3 tools/test/umbau-check.py [Bilderordner]      eigener Server auf einem freien Port, endet mit
"""
import asyncio, functools, http.server, json, os, sys, threading
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.abspath(os.path.join(HERE, '..', '..', 'app')); OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/umbau-check'; os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get('PORT', '0'))
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--autoplay-policy=no-user-gesture-required']

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2'}
    def log_message(self, *a): pass

fehler = []
def pruefe(name, ok, was=''):
    print(('  ✓ ' if ok else '  ✗ ') + name + (f' – {was}' if was != '' else ''))
    if not ok: fehler.append(name)

async def main():
    global PORT
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=APP)); PORT = srv.server_address[1]; URL = f'http://127.0.0.1:{PORT}/index.html?q=low&umbau-dauer=6'; threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS); ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='de-DE'); page = await ctx.new_page(); logs = []
        # Kein echter Server wird gefragt: Alles Fremde beantwortet die Prüfung selbst
        fremd = []
        async def weiche(r):
            u = r.request.url
            if u.startswith(f'http://127.0.0.1:{PORT}') or u.startswith('blob:') or u.startswith('data:'): await r.continue_()
            else: fremd.append(u); await r.fulfill(status=503, body='')
        await ctx.route('**/*', weiche)
        page.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'[:300])); page.on('pageerror', lambda e: logs.append(f'[pageerror] {str(e)[:400]}'))
        ev = page.evaluate
        async def bis(f, ms=60000):
            try: await page.wait_for_function(f, timeout=ms, polling=250); return True
            except Exception: return False
        print('1. Erster Start'); await page.goto(URL, wait_until='load')
        pruefe('Original läuft', await bis("() => globalThis.__terra?.evolution?.started", 90000), await ev('__umbau.lauf.warum'))
        pruefe('Umgebung lässt umgebauten Code zu', (g := await ev('__umbau.geht()')) is None, g or '')
        await ev("async () => { const s = __terra.store; await s.set('journal', [{ id: 'a', lat: 47, lon: 8, name: 'Zürich', first: 1, last: 1, count: 1 }, { id: 'b', lat: 1, lon: 2, name: 'B', first: 1, last: 2, count: 1 }, { id: 'c', lat: 3, lon: 4, name: 'C', first: 1, last: 3, count: 1 }]); await s.set('lanterns', [{ id: 'l1', lat: 47, lon: 8, note: 'Hallo', at: 1 }]); }")
        await ev("() => { const u = __terra.evolution.umbau; u.teil = 0.8; u.start(); }")
        pruefe('Fassung für den nächsten Start gewebt', await bis("() => __terra.evolution.umbau.fertig", 120000), json.dumps(await ev("(() => { const u = __terra.evolution.umbau; return { fertig: u.fertig, grund: u.grund, module: u.alle, probe: (u.s.probe?.liste || []).map((c) => c.path + ' ' + c.wo + ': ' + c.was), chronik: u.s.chronik.slice(-3) }; })()"), ensure_ascii=False))
        # Dazu eine Änderung tief im Stadtbau: Dann müssen auch die Worker umgebaut starten
        await ev("async () => { const u = __terra.evolution.umbau, p = 'src/data/build/labels.js', t = await (await fetch(p)).text(); u.s.eigen.push({ id: 'probe-stadt', ziel: 'frei', path: p, wo: 'Anfang', was: 'Bemerkung', griff: 'zahl', lob: 1, alt: '', neu: '', teile: [{ p: 0, v: '', a: '', n: t.slice(0, 24), t: '/* umgebaut */ ' }] }); u.fertig = null; u._webe(); }"); pruefe('und noch einmal mit einer Änderung im Stadtbau', await bis("() => __terra.evolution.umbau.fertig", 60000), json.dumps(await ev("__terra.evolution.umbau.fertig")))
        pruefe('Quelltexte liegen im Speicher', await ev("__umbau.hole('quelle').then((q) => q && q.fassung === __umbau.fassung && Object.keys(q.texte).length > 200)"))
        print('2. Umgebaut starten'); await page.goto(URL, wait_until='load')
        await bis("() => __umbau.lauf.art !== 'start'", 20000); pruefe('umgebaute Fassung läuft', await ev('__umbau.lauf.art') == 'umbau', json.dumps(await ev('({ art: __umbau.lauf.art, warum: __umbau.lauf.warum, zahl: __umbau.lauf.zahl })'), ensure_ascii=False))
        pruefe('App startet', await bis("() => globalThis.__terra && __terra.state !== 'boot'", 90000), await ev("globalThis.__terra?.state")); await page.screenshot(path=f'{OUT}/umgebaut.png')
        pruefe('eine Weile ohne Störung', await bis('() => __umbau.lauf.ruhig', 90000), json.dumps(await ev('__umbau.lauf'), ensure_ascii=False)[:300])
        await bis("() => __terra.service?.mode !== 'none'", 30000); pruefe('Worker laufen umgebaut', await ev("__terra.service.mode") == 'worker', await ev("__terra.service.mode + ', ' + __terra.service.workers.length + ' Worker'"))
        await ev("() => __terra.evolution?.setShare?.(0.4)"); pruefe('GENESIS rechnet auch umgebaut weiter', await bis("() => __terra.evolution?.dreamer?.worker && __terra.evolution.dreamer.last > 0", 60000), await ev("JSON.stringify({ start: __terra.evolution?.started, worker: !!__terra.evolution?.dreamer?.worker, meldung: __terra.evolution?.dreamer?.last > 0 })")); await ev("() => __terra.evolution?.setShare?.(0.03)")
        await ev("() => { __terra.travelTo({ lat: 47.3703, lon: 8.5446, name: 'Zürich' }); }"); pruefe('Reise nach Zürich', await bis("() => __terra.state === 'world'", 150000), await ev("__terra.state")); await page.wait_for_timeout(2500); await page.screenshot(path=f'{OUT}/zuerich.png'); pruefe('immer noch umgebaut, ohne Störung', await ev("__umbau.lauf.art") == 'umbau', json.dumps(await ev('__umbau.lauf.fehler'), ensure_ascii=False)[:300])
        pruefe('Probe bestanden, die nächste Fassung ist aus dem Speicher gewebt', await bis("() => { const u = __terra.evolution.umbau; return u.fertig && u.s.eigen.length >= 4 && u.s.probe && u.s.probe.id === u.fertig.id && u.fertig.id !== __umbau.lauf.id; }", 60000), json.dumps(await ev("(() => { const u = __terra.evolution.umbau; return { fertig: u.fertig, eigen: u.s.eigen.length, faden: !!u.faden, chronik: u.s.chronik.map((c) => c.art) }; })()"), ensure_ascii=False))
        print('3. Persönliches'); await ev("async () => { await __terra.store.set('journal', []); await __terra.store.set('lanterns', null); await __terra.store.set('settings', 7); }")
        d = await ev("async () => ({ j: (await __terra.store.get('journal')).length, l: (await __terra.store.get('lanterns')).length, s: typeof await __terra.store.get('settings'), g: __umbau.lauf.gehuetet })"); pruefe('Tagebuch, Lichter und Einstellungen überstehen falsches Ablegen', d['j'] >= 3 and d['l'] == 1 and d['s'] == 'object', json.dumps(d))
        n = await ev("async () => { const r = []; for (const u of ['https://example.com/x', ...Array(12).fill('https://api.nasa.gov/x')]) { try { await fetch(u); r.push('ging'); } catch (e) { r.push(e.message); } } return r; }"); pruefe('fremde Adresse gesperrt', 'fremd' in n[0] and not any('example.com' in u for u in fremd), n[0]); pruefe('bekannter Server nur begrenzt oft', 1 <= n.count('ging') <= 8, f"{n.count('ging')} von 12 durchgelassen")
        k = await ev("__umbau.kopien()"); pruefe('Sicherung liegt im Tresor', len(k) >= 1, json.dumps(k))
        print('4. Zurück mit einem Tipp'); cdp = await ctx.new_cdp_session(page); wisch = lambda art, x, y: cdp.send('Input.dispatchTouchEvent', {'type': art, 'touchPoints': [] if art == 'touchEnd' else [{'x': x, 'y': y}]})
        await wisch('touchStart', 150, 600); [await wisch('touchMove', 150 - i * 15, 600 - i * 22) for i in range(1, 10)]; await wisch('touchEnd', 0, 0); await page.wait_for_timeout(900); pruefe('Darüberwischen startet nicht neu', await ev("__umbau.lauf.art === 'umbau' && !__umbau.merk().versuch && __umbau.merk().wahl !== 'original'"))
        await page.touchscreen.tap(16, 844 * 0.44 + 24); await page.wait_for_timeout(1500); await page.wait_for_load_state('load')
        pruefe('Original nach einem Tipp', await bis("() => globalThis.__umbau?.lauf.art === 'original'", 30000), await ev('__umbau.lauf.warum'))
        print('5. Eine Fassung, die hängen bleibt'); await bis("() => globalThis.__terra?.evolution?.started", 90000)
        await ev("async () => { const g = await __umbau.hole('gewebe'); g.id = 'haengt'; const m = g.stoff.find((x) => x.u === 'src/main.js') || g.stoff[g.stoff.length - 1]; m.t = 'for (;;) {}\\n' + m.t; await __umbau.annehmen(g); __umbau.waehle('umbau', false); }")
        page2 = await ctx.new_page(); await page.close(); page = page2; ev = page.evaluate
        try: await page.goto(URL, wait_until='commit', timeout=8000)
        except Exception: pass
        await asyncio.sleep(5); await page.close() if False else None
        cdp = None
        try: await asyncio.wait_for(page.close(run_before_unload=False), 5)
        except Exception: pass
        page = await ctx.new_page(); ev = page.evaluate; await page.goto(URL, wait_until='load', timeout=60000)
        pruefe('die Bildqualität leidet nicht unter dem Absturz', await bis("() => globalThis.__terra?.guard", 60000) and not await ev("__terra.guard.crashed"), await ev("JSON.stringify({ crashed: __terra.guard?.crashed, cap: __terra.guard?.cap })"))
        r = await ev('({ art: __umbau.lauf.art, warum: __umbau.lauf.warum, aus: __umbau.merk().aus, nie: __umbau.merk().nie })'); pruefe('nach dem Hängenbleiben startet das Original', r['art'] == 'original' and 'haengt' in r['nie'], json.dumps(r, ensure_ascii=False)); pruefe('und TERRA läuft', await bis("() => globalThis.__terra && __terra.state !== 'boot'", 90000))
        print('6. Eine Fassung, die in jedem Bild scheitert')
        await ev("async () => { const L = await fetch('src/main.js').then((r) => r.text()); await __umbau.annehmen({ id: 'kaputt', entry: 0, zahl: 1, stoff: [{ u: 'src/main.js', t: L.replaceAll(\"'./\", `'${__umbau.root}src/`).replaceAll('import.meta.url', JSON.stringify(__umbau.root + 'src/main.js')) + '\\nsetInterval(() => console.error(\"[terra] Fehler im Bild\", new Error(\"Probe\")), 30);' }] }); }")
        await page.goto(URL, wait_until='load'); pruefe('wird erkannt und zurückgenommen', await bis("() => globalThis.__umbau?.lauf.art === 'original' && __umbau.merk().aus?.id === 'kaputt'", 60000), await ev('__umbau.merk().aus?.grund'))
        seen = set(); print('Anfragen an fremde Server (alle abgefangen):', json.dumps({h: sum(1 for u in fremd if u.split('/')[2] == h) for h in sorted({u.split('/')[2] for u in fremd})})); print('Meldungen:'); [print('  ', l) for l in logs if not (l[:80] in seen or seen.add(l[:80])) and not any(x in l for x in ('GPU stall', 'ERR_TUNNEL', 'ERR_CONNECTION', 'openfreemap', 'open-meteo', 'swpc', 'nasa', 'celestrak', 'usgs'))][:14]
        await b.close()
    srv.shutdown(); print('\nalles in Ordnung' if not fehler else f'\n{len(fehler)} Fehler: ' + ', '.join(fehler)); sys.exit(1 if fehler else 0)
asyncio.run(main())
