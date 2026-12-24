#!/usr/bin/env python3
"""Vorschaubilder der Figuren für das Menü: zeichnet jede Figur auf der Figurenbühne (Kopf und Schultern)
und legt das Bild als thumb.png in den Zwischenspeicher – fetch.mjs macht daraus thumb.jpg in der Bibliothek.

   PORT=8773 python3 tools/test/server.py 8773 "$PWD" &        (Testserver über dem Projekt)
   PORT=8773 python3 tools/assets/scripts/avatar-thumbs.py [figur …]
   node tools/assets/fetch.mjs avatar

Braucht Chrome und playwright (wie tools/test/t.py). Die Bilder sind Ansichten der Rocketbox-Modelle (MIT)."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
PORT = os.environ.get('PORT', '8773')
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox']
figures = sys.argv[1:] or [i['id'] for i in json.load(open(os.path.join(ROOT, 'tools/assets/sources/avatar.json')))['items'] if i['id'].startswith('human-')]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=ARGS)
        page = await (await b.new_context(viewport={'width': 512, 'height': 512}, device_scale_factor=1)).new_page()
        for fig in figures:
            url = f'http://localhost:{PORT}/tools/test/avatar/stage.html?fig={fig}&q=medium&mode=idle&cam=face&dist=0.86&t=0.6&hud=0&sky=0&floor=0&bg=223044&sun=34&az=28&fov=30&yoff=-0.2'
            await page.goto(url, wait_until='load')
            await page.wait_for_function('window.__stage && __stage.loaded', timeout=120000)
            out = os.path.join(ROOT, 'tools/assets/.cache/avatar-build', fig, 'thumb.png')
            os.makedirs(os.path.dirname(out), exist_ok=True)
            await page.screenshot(path=out, type='png')
            print('✓', fig, '→', os.path.relpath(out, ROOT))
        await b.close()
asyncio.run(main())
