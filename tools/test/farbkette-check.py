#!/usr/bin/env python3
"""Die Farbkette am fertigen Bild gemessen: Jede Farbe wird genau einmal linear gemacht und genau einmal für den Bildschirm umgerechnet.

Vor die Kamera der Oberwelt kommen Farbtafeln bekannter Werte, auf jedem Weg, den die App benutzt (docs/farbkette.md): Farbbild als sRGB-Textur, Stapel aus
sRGB-Bildern, Hexfarbe, lineare Eckenfarbe, das Bild der Arten (Wurzel gespeichert) und Steine, deren Schattierer selbst umrechnet (FARB_LIN). Eine graue Tafel eicht die
Belichtung; alle übrigen müssen danach auf dem Bildschirm genau das ergeben, was Filmkurve und sRGB-Kurve vorhersagen. Zweimal umgerechnet oder gar nicht, lägen
sie 30 bis 90 Stufen daneben. Eckenfarben stehen linear in 8 Bit, das sind im Dunkeln bis zu 4 Stufen.

Aufruf: PORT=8832 PFAD=/Terra112/ python3 tools/test/farbkette-check.py   (Chrome über Playwright, ohne Netz)"""
import io, json, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright
os.environ.setdefault('NO_PROXY', '127.0.0.1,localhost'); ADR = f"http://127.0.0.1:{os.environ.get('PORT', '8832')}{os.environ.get('PFAD', '/Terra112/')}"; B, H, D = 390, 700, 1
FARBEN = ['#777777', '#202020', '#404040', '#606060', '#a0a0a0', '#d0d0d0', '#8a3b2a', '#2f6b3a', '#2a4c9a', '#caa24a', '#7a3f8f', '#d8a8a0']; WEGE = ['Textur', 'Hexfarbe', 'Ecken', 'Stein', 'Wurzel', 'Stapel']
# lineare Umrechnung, Filmkurve (ACES nach Hill, wie in three.js und render/post.js) und sRGB-Kurve
lin = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
srgb = lambda v: v * 12.92 if v <= 0.0031308 else 1.055 * v ** 0.41666 - 0.055
def film(c, k):
    c = [k * x for x in c]; M = [(.59719, .35458, .04823), (.07600, .90834, .01566), (.02840, .13383, .83777)]; c = [sum(a * b for a, b in zip(m, c)) for m in M]; c = [(x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081) for x in c]
    N = [(1.60475, -.53108, -.07367), (-.10208, 1.10813, -.00605), (-.00327, -.07276, 1.07602)]; return [round(255 * srgb(min(1, max(0, sum(a * b for a, b in zip(n, c)))))) for n in N]
TAFELN = r"""async ([F, B, H]) => { const KURVE = /#define FARB_LIN\(c\).*/.exec(await (await fetch(new URL('src/features/genesis/unten/licht.js', document.baseURI))).text())[0], T = await import(new URL('vendor/three.min.js', document.baseURI)), a = __terra, S = a.engine.scene, G = new T.Group(), W = 6, g0 = new T.PlaneGeometry(1, 1), O = [];
  const bild = (px, sp) => { const t = new T.DataTexture(new Uint8Array(px), 1, 1); t.colorSpace = sp; t.needsUpdate = true; return t; }, hex = (f) => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16)), VS = 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', FS = (s) => `uniform sampler2D t; varying vec2 v; void main() { vec4 c = texture2D(t, v); gl_FragColor = vec4(${s}, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`;
  F.forEach((f, i) => { const c = hex(f), l = new T.Color(f); for (let w = 0; w < W; w++) { let g = g0, m; if (w === 0) m = new T.MeshBasicMaterial({ map: bild([...c, 255], T.SRGBColorSpace) }); else if (w === 1) m = new T.MeshBasicMaterial({ color: f }); else if (w === 2) { g = g0.clone(); g.setAttribute('color', new T.BufferAttribute(new Uint8Array([0, 1, 2, 3].flatMap(() => [l.r, l.g, l.b].map((x) => Math.round(255 * x)))), 3, true)); m = new T.MeshBasicMaterial({ vertexColors: true }); } else if (w === 5) { const t = new T.DataArrayTexture(new Uint8Array([0, 0, 0, 255, ...c, 255]), 1, 1, 2); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; m = new T.ShaderMaterial({ uniforms: { t: { value: t } }, vertexShader: VS, fragmentShader: FS('c.rgb').replace('uniform sampler2D t;', 'precision highp sampler2DArray; uniform sampler2DArray t;').replace('texture2D(t, v)', 'texture(t, vec3(v, 1.0))') }); } else m = new T.ShaderMaterial({ uniforms: { t: { value: w === 3 ? bild([...c, 255], T.NoColorSpace) : bild([...[l.r, l.g, l.b].map((x) => Math.round(255 * Math.sqrt(x))), 255], T.NoColorSpace) } }, vertexShader: VS, fragmentShader: w === 3 ? `${KURVE}\n${FS('FARB_LIN(c.rgb)')}` : FS('c.rgb * c.rgb') });
    m.depthTest = false; m.fog = false; const q = new T.Mesh(g, m); q.renderOrder = 999; q.frustumCulled = false; O.push([q, i, w]); G.add(q); } });
  S.add(G); const c = a.engine.camera, z = 1.2, h = 2 * z * Math.tan(c.fov * Math.PI / 360), b = h * c.aspect, dx = b / (W + 1), dy = h * 0.8 / F.length, P = []; for (const [q, i, w] of O) { q.position.set((w - (W - 1) / 2) * dx, (F.length / 2 - i - 0.5) * dy, -z); q.scale.set(dx * 0.9, dy * 0.8, 1); P.push([i, w, B / 2 + q.position.x / b * B, H / 2 - q.position.y / h * H]); }
  a.player.keys = {}; for (let k = 0; k < 40; k++) { c.updateMatrixWorld(); G.position.copy(c.position); G.quaternion.copy(c.quaternion); a.step(0.004); G.position.copy(c.position); G.quaternion.copy(c.quaternion); if (k % 4 === 3) await new Promise((r) => setTimeout(r, 0)); } return P; }"""
schlecht = 0
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox'])
    for q in sys.argv[1:] or ['medium', 'low']:
        c = b.new_context(viewport={'width': B, 'height': H}, device_scale_factor=D, locale='de-DE'); p = c.new_page(); err = []; p.on('pageerror', lambda e: err.append(str(e.stack or e)[:300])); c.add_init_script("try{localStorage.setItem('terra.auftakt','aus')}catch{}")
        p.goto(f'{ADR}?test&lang=de&q={q}&roh=1', wait_until='commit'); p.wait_for_function("window.__terra&&__terra.genesis&&__terra.genesis.spiel&&__terra.state==='orbit'", timeout=90000); p.evaluate('()=>{__terra.genesis.enter()}'); p.wait_for_function("__terra.state==='world'||(__terra.step(0.05),false)", timeout=200000, polling=60)
        p.evaluate("()=>{for(const e of document.querySelectorAll('body > *'))if(!e.querySelector('canvas')&&e.tagName!=='CANVAS')e.style.visibility='hidden'}"); P = p.evaluate(TAFELN, [FARBEN, B, H]); im = Image.open(io.BytesIO(p.screenshot())).convert('RGB'); M = {}
        for i, w, x, y in P: k = [im.getpixel((round(x + a), round(y + e))) for a in (-4, 0, 4) for e in (-3, 0, 3)]; M[i, w] = [sum(v[j] for v in k) / 9 for j in range(3)]
        # Belichtung aus der grauen Tafel
        soll = sum(M[0, 0]) / 3; lo, hi = 0.05, 20.0; grau = lin(0x77 / 255)
        for _ in range(40): m = (lo * hi) ** 0.5; lo, hi = (m, hi) if sum(film([grau] * 3, m)) / 3 < soll else (lo, m)
        print(f'{q}: Belichtung {lo:.3f}, Abweichung vom Sollwert in Stufen von 255 (größte über {len(FARBEN)} Farben und drei Kanäle)')
        for w, name in enumerate(WEGE):
            d = [max(abs(a - s) for a, s in zip(M[i, w], film([lin(int(f[j:j + 2], 16) / 255) for j in (1, 3, 5)], lo))) for i, f in enumerate(FARBEN)]; grenze = {'Stein': 4, 'Ecken': 5}.get(name, 3); ok = max(d) <= grenze; schlecht += not ok; print(f"  {name:9} {max(d):5.1f}  {'gut' if ok else 'FALSCH'}   {' '.join(f'{x:.0f}' for x in d)}")
        if err: schlecht += 1; print('  Fehler', err[:3])
        c.close()
    b.close()
sys.exit(1 if schlecht else 0)
