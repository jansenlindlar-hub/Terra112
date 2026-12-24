#!/usr/bin/env python3
"""GENESIS im echten Browser prüfen (Headless-Chrome mit Software-WebGL): Laufen die Module und der Worker, übersetzen die
Shader, rechnen sie dasselbe wie JavaScript, wie lange dauert ein Kern, wie sieht die Oberfläche aus?

    python3 tools/evolve/browser.py [Ausgabeordner] [welt,shader,betrieb,oberfläche]     eigener Server auf Port 8790, endet mit

SwiftShader ist kein Telefon: Zeiten zeigen nur, ob eine Fassung billiger ist als die andere, nicht wie schnell sie dort ist.
"""
import asyncio, functools, http.server, json, os, sys, threading
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.abspath(os.path.join(HERE, '..', '..', 'app')); OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(HERE, 'ausgabe')
PORT = int(os.environ.get('PORT', '8790')); os.makedirs(OUT, exist_ok=True)
PAGE = b'<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles/base.css"><link rel="stylesheet" href="/styles/hud.css"><link rel="stylesheet" href="/styles/panels.css"></head><body style="background:#0d1520;overflow:auto;height:auto;position:static"><div id="menu" class="panel" style="position:static;max-height:none;transform:none;overflow:visible;height:auto"><div class="panel-body" id="hier" style="overflow:visible;max-height:none"></div></div><div id="toast" hidden></div></body></html>'


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json'}
    def do_GET(self):
        if self.path.startswith('/__genesis__'):
            self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.end_headers(); self.wfile.write(PAGE); return
        super().do_GET()
    def log_message(self, *a): pass


WORLD = """async () => {
  const t0 = performance.now(), { Evolution } = await import('/src/evolve/index.js'), t1 = performance.now(); const evo = window.evo = new Evolution({}); const w = evo.world.snapshot(), t2 = performance.now(); let tris = 0; for (const a of w.arten) { a.lod; tris += a.tris; } const t3 = performance.now();
  return { laden: +(t1 - t0).toFixed(0), snapshot: +(t2 - t1).toFixed(1), netze: +(t3 - t2).toFixed(0), arten: w.arten.length, meer: w.arten.filter((a) => a.reich === 'meer').length, dreiecke: tris, epoche: w.epoch };
}"""

GLSL = """async () => {
  const w = evo.world.snapshot(), L = await import('/src/evolve/lang.js'), { ORGANS } = await import('/src/evolve/organs.js'), N = 128;
  const gl = Object.assign(document.createElement('canvas'), { width: N, height: N }).getContext('webgl2'); if (!gl || !gl.getExtension('EXT_color_buffer_float')) return { fehler: 'kein WebGL2 mit Fließkommaziel' };
  const V = '#version 300 es\\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }', sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) + s); return o; };
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, N, N); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.viewport(0, 0, N, N);
  const program = (fn, main) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, V)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es\\nprecision highp float; precision highp int; out vec4 o;\\nfloat r1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }\\n${fn}\\nvoid main(){ vec2 g = floor(gl_FragCoord.xy); float i = g.y * ${N}.0 + g.x; ${main} }`)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
  const run = (p) => { gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3); const a = new Float32Array(N * N * 4); gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, a); return a; }, out = {};
  const each = (f) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) f(y * N + x, x, y); }, stat = (v) => { v.sort((a, b) => a - b); return { mitte: v[v.length >> 1], p99: v[Math.floor(v.length * 0.99)], max: v[v.length - 1] }; };
  { const a = run(program(w.land.glsl, 'o = vec4(gLand((g - 64.0) * 61.0 + 7.0));')), d = []; each((i, x, y) => d.push(Math.abs(a[i * 4] - w.land.js((x - 64) * 61 + 7, (y - 64) * 61 + 7)))); out.gLand = stat(d); }
  { const { frameGround, earthColor } = await import('/src/evolve/domains/land.js'), f = L.compile(frameGround(evo.world.boden.p)), O = [0, 0, 0], C = [0, 0, 0], a = run(program(w.boden.glsl, 'vec3 n = normalize(vec3(g.x / 64.0 - 1.0, 1.2, g.y / 64.0 - 1.0)); o = vec4(gBoden(vec3(g.x * 3.1, g.x * 2.0 - 60.0, g.y * 2.7), n, g.x * 2.0 - 60.0, g.y / 127.0), 1.0);')), d = []; each((i, x, y) => { const q = [x / 64 - 1, 1.2, y / 64 - 1], h = x * 2 - 60; f([x * 0.031, y * 0.027, h / 900, 1 - 1.2 / Math.hypot(...q), y / 127], [], O); earthColor(O[0], O[1], O[2], C); for (let c = 0; c < 3; c++) d.push(Math.abs(a[i * 4 + c] - C[c])); }); out.gBoden = stat(d); }
  const time = (p) => { const v = []; for (let k = 0; k < 9; k++) { const t = performance.now(); gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); v.push(performance.now() - t); } return v.sort((a, b) => a - b)[4]; };
  for (const [name, call, args] of [['wolkenform', 'gWolkeForm', 'float'], ['filmkurve', 'gTon', 'vec3']]) {
    const O = ORGANS.get(name), alt = L.toGLSL(O.seed, O.fn, 'saat'), neu = evo.organSource(name);
    const eins = args === 'float' ? `o = vec4(${call}(r1(i), r1(i + 0.3), r1(i + 0.7), r1(i + 0.11), r1(i + 0.17)));` : `o = vec4(${call}(vec3(r1(i), r1(i + 0.3), r1(i + 0.7)) * 6.0), 1.0);`;
    const A = run(program(alt, eins)), B = run(program(neu, eins)); let e = 0, m = 0; for (let i = 0; i < A.length; i++) { const d = Math.abs(A[i] - B[i]); e += d * d; m = Math.max(m, d); }
    // Viele Aufrufe hintereinander, jeder hängt am vorigen – sonst rechnet der Übersetzer sie weg
    const viel = args === 'float' ? `float a = r1(i), b = r1(i + 0.3), c = r1(i + 0.7), d = r1(i + 0.11), e = r1(i + 0.17); for (int k = 0; k < 3000; k++) a = fract(${call}(a, b, c, d, e) + 0.37); o = vec4(a);` : `vec3 s = vec3(r1(i), r1(i + 0.3), r1(i + 0.7)); for (int k = 0; k < 800; k++) s = ${call}(s * 3.0 + 0.01); o = vec4(s, 1.0);`, leer = viel.replace(`${call}(`, 'leer('), fn = args === 'float' ? 'float leer(float a, float b, float c, float d, float e) { return a * b; }' : 'vec3 leer(vec3 a) { return a * 0.3; }';
    const pa = program(alt, viel), pb = program(neu, viel), p0 = program(fn, leer), t0 = time(p0), a = [], b = []; for (let k = 0; k < 5; k++) { a.push(time(pa) - t0); b.push(time(pb) - t0); } const med = (v) => v.sort((x, y) => x - y)[v.length >> 1];
    out[name] = { abweichung: { rms: Math.sqrt(e / A.length), max: m }, saat_ms: +med(a).toFixed(2), neu_ms: +med(b).toFixed(2), leer_ms: +t0.toFixed(2), gen: evo.adopt.node(name).gen };
  }
  return out;
}"""

RUN = """async () => {
  const K = new Map(), S = { get: async (k, d = null) => (K.has(k) ? K.get(k) : d), set: async (k, v) => { K.set(k, v); }, del: async (k) => { K.delete(k); } };
  const list = [['res', 0.75, 2, 1.5, 1], ['clouds.steps', 8, 40, 20, 0.7], ['cars', 0, 200, 80, 0.4], ['trees', 100, 2000, 900, 0.6]].map(([id, min, max, def, weight]) => ({ id, kind: 'render', type: id === 'res' ? 'float' : 'int', min, max, def, value: def, weight, smooth: true, cost: 'gpu' }));
  const { Evolution } = await import('/src/evolve/index.js'); const evo = window.evo2 = new Evolution({ knobs: { list: () => list, get: (id) => list.find((k) => k.id === id).value, set: (id, v) => { list.find((k) => k.id === id).value = v; } }, store: S });
  const seen = []; evo.on('epoche', (g) => seen.push([Math.round(performance.now()), g.epoche])); const r = await evo.start({ level: 'high', device: {}, crashed: false }); const via = evo.dreamer.worker ? 'Worker' : 'Hauptfaden'; evo.setShare(0.5); const t0 = performance.now(), e0 = evo.world.epoch;
  let n = 0, ms = 0, worst = 0; while (seen.length < 3 && performance.now() - t0 < 60000) { const a = performance.now(); evo.frame({ ms: 16.7, dt: 0.0167, scene: 'city', night: 0, speed: 0, moving: false, loading: false, visible: true, cut: false, calm: true }); const d = performance.now() - a; ms += d; n++; worst = Math.max(worst, d); await new Promise((q) => setTimeout(q, 4)); }
  evo.setShare(0.03); return { ok: r.ok, via, epochen: evo.world.epoch - e0, sekunden: Math.round((performance.now() - t0) / 1000), je_bild_us: +((ms / n) * 1000).toFixed(1), selbsttest_ms: +evo.test.ms.toFixed(1), speicher: [...K.keys()], fehler: evo.events.map((x) => x.text) };
}"""

UI = """async () => { const f = await import('/src/features/evolve/index.js'); const i = await import('/src/ui/i18n.js'); await f.install({ evo: evo2 }); f.renderEvolution(document.getElementById('hier'), evo2); await new Promise((r) => setTimeout(r, 600)); return document.getElementById('hier').innerText.slice(0, 600); }"""
NIGHT = """async () => { const f = await import('/src/features/evolve/index.js'); await f.openNight(evo2); await new Promise((r) => setTimeout(r, 1500)); return !!document.querySelector('.evo-night'); }"""


NUR = sys.argv[2].split(',') if len(sys.argv) > 2 else None


async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Handler, directory=APP)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox'])
            page = await (await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)).new_page(); bad = []
            page.on('console', lambda m: bad.append(f'[{m.type}] {m.text}'[:300]) if m.type in ('error', 'warning') else None); page.on('pageerror', lambda e: bad.append(f'[pageerror] {e}'[:400]))
            await page.goto(f'http://localhost:{PORT}/__genesis__')
            for name, js in (('welt', WORLD), ('shader', GLSL), ('betrieb', RUN), ('oberfläche', UI)):
                if NUR and name not in NUR: continue
                try: print(name, json.dumps(await page.evaluate(js), ensure_ascii=False))
                except Exception as e: print(name, 'FEHLER', str(e)[:900])
            if NUR: await b.close(); return
            await page.screenshot(path=os.path.join(OUT, 'menue.png'), full_page=True)
            try: print('nacht', await page.evaluate(NIGHT)); await page.screenshot(path=os.path.join(OUT, 'nacht.png'))
            except Exception as e: print('nacht FEHLER', str(e)[:500])
            for x in dict.fromkeys(bad): print('  ', x)
            await b.close()
    finally: srv.shutdown()


asyncio.run(main())
