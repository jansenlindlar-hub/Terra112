#!/usr/bin/env python3
"""Der Umbau in WebKit, dem Motor hinter Safari: weben, umgebaut starten, Rückweg, Störung, und der Arbeitsfaden bei Nacht.

    python3 tools/test/umbau-webkit.py [Bilderordner] [--nacht Sekunden]

Braucht WebKitWebDriver, MiniBrowser (webkit2gtk-4.1) und Xvfb. Eigener Server auf einem freien Port. Nach außen geht nichts:
WebKit bekommt einen Vermittler genannt, den es nicht gibt.
"""
import base64, functools, http.server, json, os, subprocess, sys, threading, time, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.abspath(os.path.join(HERE, '..', '..', 'app')); A = [a for a in sys.argv[1:] if not a.startswith('--')]
NACHT = int(sys.argv[sys.argv.index('--nacht') + 1]) if '--nacht' in sys.argv else 0; OUT = A[0] if A and not A[0].isdigit() else '/tmp/umbau-webkit'; os.makedirs(OUT, exist_ok=True)
INJ = b"<script>window.__errs=[];addEventListener('error',e=>__errs.push('error '+(e.message||'')),true);addEventListener('unhandledrejection',e=>__errs.push('rejection '+(e.reason&&e.reason.message||e.reason)));for(const k of ['error','warn','info']){const o=console[k];console[k]=(...a)=>{__errs.push(k+' '+a.map(x=>x&&x.message||String(x)).join(' ').slice(0,300));o.apply(console,a)}}</script>"

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2'}
    def do_GET(self):
        if self.path.split('?')[0] in ('/', '/index.html'):
            b = open(os.path.join(APP, 'index.html'), 'rb').read().replace(b'<head>', b'<head>' + INJ, 1); self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
        super().do_GET()
    def log_message(self, *a): pass

class WK:
    def __init__(s, port, display):
        env = {k: v for k, v in os.environ.items() if k.lower() not in ('http_proxy', 'https_proxy', 'all_proxy')}
        env.update(DISPLAY=display, LIBGL_ALWAYS_SOFTWARE='1', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS='1', WEBKIT_DISABLE_DMABUF_RENDERER='1', GALLIUM_DRIVER='llvmpipe', LANG='C.UTF-8', LANGUAGE='de', XDG_RUNTIME_DIR='/tmp/wkrun', http_proxy='http://127.0.0.1:9', https_proxy='http://127.0.0.1:9', no_proxy='127.0.0.1,localhost', NO_PROXY='127.0.0.1,localhost'); os.makedirs('/tmp/wkrun', mode=0o700, exist_ok=True)
        s.x = subprocess.Popen(['Xvfb', display, '-screen', '0', '1300x1100x24', '-nolisten', 'tcp'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        s.d = subprocess.Popen(['WebKitWebDriver', f'--port={port}'], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); s.base = f'http://127.0.0.1:{port}'; time.sleep(1.5); s.op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        r = s.call('POST', '/session', {'capabilities': {'alwaysMatch': {'webkitgtk:browserOptions': {'binary': '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', 'args': ['--automation', '--enable-webgl=true']}}}}); s.b = f"/session/{r['sessionId']}"; s.caps = r.get('capabilities', {})
        s.call('POST', s.b + '/timeouts', {'script': 300000, 'pageLoad': 300000}); s.call('POST', s.b + '/window/rect', {'width': 390, 'height': 904, 'x': 0, 'y': 0})
    def call(s, m, p, body=None, t=320):
        q = urllib.request.Request(s.base + p, method=m, data=None if body is None else json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
        try: return json.loads(s.op.open(q, timeout=t).read())['value']
        except urllib.error.HTTPError as e: raise RuntimeError(e.read().decode()[:400])
    def go(s, u, t=320): return s.call('POST', s.b + '/url', {'url': u}, t)
    def js(s, c, t=320): return s.call('POST', s.b + '/execute/sync', {'script': f'return ({c})', 'args': []}, t)
    def ajs(s, c): return s.call('POST', s.b + '/execute/async', {'script': f"const done=arguments[arguments.length-1]; Promise.resolve().then(async()=>({c})).then(done,(e)=>done('FEHLER '+(e&&e.stack||e)));", 'args': []})
    def shot(s, f): open(f, 'wb').write(base64.b64decode(s.call('GET', s.b + '/screenshot')))
    def bis(s, c, sek=90):
        t = time.time() + sek
        while time.time() < t:
            try:
                if s.js(f'!!({c})'): return True
            except Exception: pass
            time.sleep(0.4)
        return False
    def tipp(s, x, y): s.call('POST', s.b + '/actions', {'actions': [{'type': 'pointer', 'id': 'finger', 'parameters': {'pointerType': 'mouse'}, 'actions': [{'type': 'pointerMove', 'duration': 0, 'x': x, 'y': y}, {'type': 'pointerDown', 'button': 0}, {'type': 'pause', 'duration': 60}, {'type': 'pointerUp', 'button': 0}]}]})
    def close(s):
        for f in (lambda: s.call('DELETE', s.b, t=8), s.d.terminate, s.x.terminate):
            try: f()
            except Exception: pass

fehler = []
def pruefe(name, ok, was=''):
    print(('  ✓ ' if ok else '  ✗ ') + name + (f' – {was}' if was != '' else ''), flush=True)
    if not ok: fehler.append(name)

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=APP)); P = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = f'http://127.0.0.1:{P}/index.html?q=low&umbau-dauer=6'; w = WK(4471, ':98')
try:
    print('WebKit', w.caps.get('browserVersion', '?')); print('1. Erster Start'); w.go(URL); pruefe('Original läuft', w.bis('globalThis.__terra && __terra.evolution && __terra.evolution.started', 150), w.js('__umbau.lauf.warum')); g = w.ajs('await __umbau.geht()'); pruefe('Umgebung lässt umgebauten Code zu', g is None, g or '')
    w.ajs("await __terra.store.set('journal', [{ id: 'a', lat: 47, lon: 8, name: 'Zürich', first: 1, last: 1, count: 1 }])"); w.js("(() => { const u = __terra.evolution.umbau; u.teil = 0.8; u.start(); return 1; })()"); pruefe('Fassung für den nächsten Start gewebt', w.bis('__terra.evolution.umbau.fertig', 150), json.dumps(w.js("(() => { const u = __terra.evolution.umbau; return { fertig: u.fertig, grund: u.grund, probe: (u.s.probe ? u.s.probe.liste : []).map((c) => c.path + ' ' + c.was), chronik: u.s.chronik.slice(-3) }; })()"), ensure_ascii=False))
    print('2. Umgebaut starten'); w.go(URL); w.bis("__umbau.lauf.art !== 'start'", 30); pruefe('umgebaute Fassung läuft', w.js('__umbau.lauf.art') == 'umbau', json.dumps(w.js('({ art: __umbau.lauf.art, warum: __umbau.lauf.warum, zahl: __umbau.lauf.zahl })'), ensure_ascii=False)); pruefe('App startet', w.bis("globalThis.__terra && __terra.state !== 'boot'", 150), w.js('globalThis.__terra && __terra.state')); w.shot(f'{OUT}/umgebaut.png')
    pruefe('eine Weile ohne Störung', w.bis('__umbau.lauf.ruhig', 150), json.dumps(w.js('({ sekunden: __umbau.lauf.sekunden, bilder: __umbau.lauf.bilder, fehler: __umbau.lauf.fehler })'), ensure_ascii=False)); w.bis("__terra.service && __terra.service.mode !== 'none'", 40); pruefe('Worker laufen umgebaut', w.js('__terra.service.mode') == 'worker', w.js("__terra.service.mode + ', ' + __terra.service.workers.length"))
    w.js("(() => { __terra.evolution.setShare(0.4); return 1; })()"); pruefe('GENESIS rechnet auch umgebaut weiter', w.bis('__terra.evolution.dreamer.worker && __terra.evolution.dreamer.last > 0', 90)); w.js("(() => { __terra.evolution.setShare(0.03); return 1; })()"); w.js("(() => { __terra.travelTo({ lat: 47.3703, lon: 8.5446, name: 'Zürich' }); return 1; })()"); pruefe('Reise nach Zürich', w.bis("__terra.state === 'world'", 240), w.js('__terra.state')); time.sleep(4); w.shot(f'{OUT}/zuerich.png'); pruefe('immer noch umgebaut, ohne Störung', w.js("__umbau.lauf.art") == 'umbau', json.dumps(w.js('__umbau.lauf.fehler'), ensure_ascii=False)[:300])
    pruefe('Probe bestanden, die nächste Fassung ist aus dem Speicher gewebt', w.bis('(() => { const u = __terra.evolution.umbau; return u.fertig && u.s.eigen.length >= 3 && u.s.probe && u.s.probe.id === u.fertig.id && u.fertig.id !== __umbau.lauf.id; })()', 200), json.dumps(w.js('(() => { const u = __terra.evolution.umbau; return { fertig: u.fertig, eigen: u.s.eigen.length, faden: !!u.faden }; })()')))
    w.js("(() => { __terra.ui.menu.open('genesis'); return 1; })()"); time.sleep(1.5); w.js("(() => { const h = [...document.querySelectorAll('.evo h3')].find((x) => /Umbau|Rebuilding/.test(x.textContent)); if (h) h.scrollIntoView(); return 1; })()"); time.sleep(0.8); w.shot(f'{OUT}/menue.png'); w.js("(() => { const h = [...document.querySelectorAll('.evo h3')].find((x) => /Gemessen besser|Measured better/.test(x.textContent)); if (h) { h.scrollIntoView(); const d = h.nextElementSibling; if (d) d.open = true; } return 1; })()"); time.sleep(0.8); w.shot(f'{OUT}/menue2.png')
    print('3. Persönliches'); d = w.ajs("(await (async () => { const s = __terra.store; await s.set('journal', []); await s.set('settings', 7); let n = ''; try { await fetch('https://example.com/x'); } catch (e) { n = e.message; } return { orte: (await s.get('journal')).length, einst: typeof (await s.get('settings')), netz: n, kopien: (await __umbau.kopien()).length }; })())"); pruefe('Tagebuch und Einstellungen überstehen falsches Ablegen', d['orte'] >= 1 and d['einst'] == 'object', json.dumps(d, ensure_ascii=False)); pruefe('fremde Adresse gesperrt', 'fremd' in d['netz']); pruefe('Sicherung liegt im Tresor', d['kopien'] >= 1)
    print('4. Zurück mit einem Tipp'); h = w.js('innerHeight'); w.tipp(14, int(h * 0.44 + 24)); time.sleep(2); pruefe('Original nach einem Tipp', w.bis("globalThis.__umbau && __umbau.lauf.art === 'original'", 60), w.js('__umbau.lauf.warum'))
    print('5. Eine Fassung, die in jedem Bild scheitert'); w.bis('globalThis.__terra && __terra.evolution && __terra.evolution.started', 150)
    w.ajs("(await (async () => { const L = await fetch('src/main.js').then((r) => r.text()); await __umbau.annehmen({ id: 'kaputt', entry: 0, zahl: 1, stoff: [{ u: 'src/main.js', t: L.replaceAll(\"'./\", `'${__umbau.root}src/`).replaceAll('import.meta.url', JSON.stringify(__umbau.root + 'src/main.js')) + '\\nsetInterval(() => console.error(\"[terra] Fehler im Bild\", new Error(\"Probe\")), 30);' }] }); __umbau.waehle('umbau', false); })())"); w.go(URL); pruefe('wird erkannt und zurückgenommen', w.bis("globalThis.__umbau && __umbau.lauf.art === 'original' && __umbau.merk().aus && __umbau.merk().aus.id === 'kaputt'", 90), w.js('__umbau.merk().aus && __umbau.merk().aus.grund'))
    if NACHT:
        print('6. Der Arbeitsfaden bei Nacht'); w.go(f'http://127.0.0.1:{P}/index.html?test&umbau&q=low'); w.bis("globalThis.__umbau && __umbau.lauf.art !== 'start'", 30)
        print('  ', w.ajs("(await (async () => { const { Umbau } = await import('./src/umbau/umbau.js'), u = globalThis.u = new Umbau({}); u.nacht = true; u.teil = 0.95; const L = globalThis.L = [], p = u._post.bind(u); u._post = (m) => { L.push([Math.round(performance.now() / 1000), m.t, m.ziel || '', String(m.was || m.grund || m.text || (m.b && JSON.stringify(m.b)) || '').slice(0, 200), m.path || '', m.gewinn === undefined ? '' : (100 * m.gewinn).toFixed(1) + ' %']); p(m); }; await u.start(); return 'gestartet'; })())")); t = time.time()
        while time.time() - t < NACHT:
            time.sleep(15); [print('  ', *x, flush=True) for x in w.js('L.splice(0)')]
        r = w.js("(() => { const r = u.report(); return { versucht: r.versucht, stufen: r.stufen, bilanz: r.bilanz.geraet, chronik: r.chronik.slice(-4), grund: r.grund }; })()"); print('  ', json.dumps(r, ensure_ascii=False)); pruefe('die Werkbank arbeitet', bool(r['bilanz'] or r['stufen']))
    e = w.js("[...new Set(window.__errs || [])]"); print('Meldungen:'); [print('  ', x[:260]) for x in e[:12]]
finally: w.close(); srv.shutdown()
print('\nalles in Ordnung' if not fehler else f'\n{len(fehler)} Fehler: ' + ', '.join(fehler)); sys.exit(1 if fehler else 0)
