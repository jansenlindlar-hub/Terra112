#!/usr/bin/env python3
"""Prüft die Auslieferung „nur Bilder, Text, JSON": Alle .glb der Avatar-Bibliothek werden – nur für diesen
Test, im Flug – als PNG verpackt ausgeliefert (manifest: wrap "png"), so wie es die eingebettete Vorschau tut.
Erwartet: Mensch und Raumanzug laden trotzdem (kein Rückfall auf die Ersatzfigur).

   PORT=8773 python3 tools/test/server.py 8773 "$PWD" &
   PORT=8773 python3 tools/test/avatar/wrapped.py"""
import asyncio, json, math, os, struct, sys, zlib
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
PORT = os.environ.get('PORT', '8773')
OUT = os.environ.get('SHOTS', '/home/claude/work/avatar/scratch/shots')
LIB = os.path.join(ROOT, 'app/assets/library/avatar')
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox']

def wrap_png(data: bytes) -> bytes:
    """Bytes → RGB-PNG: 4 Byte Länge (little endian) + Inhalt, mit Nullen aufgefüllt."""
    payload = struct.pack('<I', len(data)) + data
    w = max(1, math.ceil(math.sqrt(len(payload) / 3)))
    h = math.ceil(len(payload) / (w * 3))
    payload += b'\0' * (w * h * 3 - len(payload))
    raw = b''.join(b'\0' + payload[y * w * 3:(y + 1) * w * 3] for y in range(h))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b'')

async def main():
    manifest = json.load(open(os.path.join(LIB, 'manifest.json')))
    wrapped = 0
    for it in manifest['items']:
        for f in it['files'].values():
            if f['path'].endswith('.glb'): f['path'] += '.png'; f['wrap'] = 'png'; wrapped += 1
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=ARGS)
        page = await (await b.new_context(viewport={'width': 600, 'height': 760}, device_scale_factor=1)).new_page()
        logs = []
        page.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'[:300]))
        page.on('pageerror', lambda e: logs.append(f'[pageerror] {str(e)[:400]}'))
        served = []
        async def route(r):
            url = r.request.url
            if url.endswith('/avatar/manifest.json'): return await r.fulfill(status=200, content_type='application/json', body=json.dumps(manifest))
            if url.endswith('.glb.png'):
                rel = url.split('/assets/library/avatar/')[1][:-4]
                served.append(rel)
                return await r.fulfill(status=200, content_type='image/png', body=wrap_png(open(os.path.join(LIB, rel), 'rb').read()))
            if url.endswith('.glb'): return await r.fulfill(status=404, body='')          # unverpackt gibt es in diesem Test nicht
            await r.continue_()
        await page.route('**/assets/library/avatar/**', route)
        ok = True
        for name, q in (('earth', 'suit=earth&scene=world&fig=human-m1&mode=walk&speed=1.3&cam=34'), ('space', 'suit=space&scene=cosmos&mode=space&cam=34')):
            await page.goto(f'http://localhost:{PORT}/tools/test/avatar/stage.html?{q}&q=medium&t=1', wait_until='load')
            await page.wait_for_function('window.__stage && __stage.loaded', timeout=120000)
            info = await page.evaluate("(() => { const a = __stage.avatar; return { loaded: a.loaded, human: !!a.figure && !a.figure.mannequin, tris: __stage.info().tris }; })()")
            await page.screenshot(path=f'{OUT}/wrapped-{name}.jpg', type='jpeg', quality=82)
            good = info['human'] if name == 'earth' else info['tris'] > 15000
            ok = ok and good
            print(('✓' if good else '✗'), name, json.dumps(info))
        print(f'{wrapped} Dateien als PNG verpackt angeboten, davon geladen: {sorted(set(served))}')
        for l in logs[:8]: print('  ', l)
        await b.close()
        sys.exit(0 if ok else 1)
asyncio.run(main())
