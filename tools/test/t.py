#!/usr/bin/env python3
"""Testhelfer: lädt TERRA in Headless-Chrome (Software-WebGL), führt ein JS-Szenario aus, macht Bilder."""
import sys, json, asyncio, time
from playwright.async_api import async_playwright
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--autoplay-policy=no-user-gesture-required']
async def run(url, steps, w=390, h=844, mobile=True, timeout=120000):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=float(__import__('os').environ.get('DPR','1')), has_touch=mobile, is_mobile=mobile)
        page = await ctx.new_page()
        logs = []
        page.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'[:600]))
        page.on('pageerror', lambda e: logs.append(f'[pageerror] {str(e)[:900]}'))
        page.on('requestfailed', lambda r: logs.append(f'[reqfail] {r.url[-90:]} {r.failure}'))
        await page.goto(url, wait_until='load', timeout=timeout)
        for s in steps:
            kind = s[0]
            if kind == 'js':
                try:
                    r = await page.evaluate(s[1])
                    if r is not None: print('  js →', json.dumps(r)[:1500])
                except Exception as e: print('  js error:', str(e)[:1200])
            elif kind == 'shot':
                await page.screenshot(path=s[1], type='jpeg', quality=82)
                print('  shot', s[1])
            elif kind == 'wait': await page.wait_for_timeout(s[1])
            elif kind == 'waitfn':
                try: await page.wait_for_function(s[1], timeout=s[2] if len(s) > 2 else 60000, polling=250)
                except Exception as e: print('  waitfn timeout:', s[1][:80])
        seen = set()
        for l in logs:
            k = l[:90]
            if k in seen or any(x in l for x in ('GPU stall', 'ERR_TUNNEL', 'openfreemap', 'open-meteo')): continue
            seen.add(k); print('  ', l[:500])
            if len(seen) > 14: break
        await b.close()
STEP = "async (n, dt) => { for (let i = 0; i < n; i++) { __terra.step(dt); await new Promise(r => setTimeout(r, 15)); } }"
if __name__ == '__main__':
    import importlib.util
    spec = importlib.util.spec_from_file_location('scn', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    asyncio.run(run(m.URL, m.STEPS, *getattr(m, 'VIEW', (390, 844)), mobile=getattr(m, 'MOBILE', True)))
