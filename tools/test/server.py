#!/usr/bin/env python3
"""Testserver: liefert die App aus und spielt die offenen Datenquellen nach
(TileJSON, Vektor-Kacheln aus der Zürich-MBTiles, Terrarium-Höhen, Wetter)."""
import http.server, socketserver, sqlite3, gzip, json, os, sys, threading
ROOT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'app')
MB = os.environ.get('TERRA_MBTILES', '/home/claude/data/zh/zurich_switzerland.mbtiles')
ROOT = os.path.abspath(ROOT)
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
         '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.pbf': 'application/x-protobuf', '.svg': 'image/svg+xml',
         '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
         '.hdr': 'application/octet-stream', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.ktx2': 'image/ktx2'}
local = threading.local()
def db():
    if not hasattr(local, 'db'): local.db = sqlite3.connect(MB)
    return local.db
def mock_imagery(z, x, y, size=256):
    import io, math
    import numpy as np
    from PIL import Image, ImageDraw
    n = 2 ** z
    # normierte Mercator-Koordinaten jedes Bildpunkts (0..1 über die ganze Erde)
    u = (x + (np.arange(size) + 0.5) / size) / n
    v = (y + (np.arange(size) + 0.5) / size) / n
    U, V = np.meshgrid(u, v)
    k = 2 ** 14                                           # Muster in Einheiten der Detailkacheln
    a = np.sin(U * k * 2.1) * np.cos(V * k * 1.7) + 0.5 * np.sin((U + V) * k * 6.3)
    b = np.sin(U * k * 0.37 + 1.3) * np.sin(V * k * 0.41)
    r = 0.42 + 0.16 * a + 0.10 * b; g = 0.47 + 0.12 * a - 0.10 * b; bl = 0.24 + 0.08 * a
    # Schachbrett im Raster der Detailkacheln (Zoom 14) und ein feineres: zeigt die Lage und ob nah und fern zusammenpassen
    check = ((np.floor(U * k) + np.floor(V * k)) % 2) * 0.10 - 0.05 + ((np.floor(U * k * 4) + np.floor(V * k * 4)) % 2) * 0.07
    img = np.clip(np.stack([r + check, g + check, bl + check], -1), 0, 1)
    # rotes Kreuz auf der Wiese des Platzspitz in Zürich (47.38051 N, 8.53988 E; lokal x −356, z −1137 im Zürich-Paket)
    mx = (8.53988 + 180) / 360; s = math.sin(math.radians(47.38051)); my = 0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)
    w = 15 / 40075016.686 / math.cos(math.radians(47.38051))    # 15 m halbe Balkenbreite, 110 m halbe Länge
    cross = ((np.abs(U - mx) < w) & (np.abs(V - my) < w * 7.3)) | ((np.abs(V - my) < w) & (np.abs(U - mx) < w * 7.3))
    img[cross] = (0.9, 0.08, 0.05)
    im = Image.fromarray((img * 255).astype('uint8'))
    ImageDraw.Draw(im).text((6, 4), f'{z}/{x}/{y}', fill=(255, 255, 255))
    out = io.BytesIO(); im.save(out, 'JPEG', quality=85)
    return out.getvalue()
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body=b'', ctype='text/plain', gz=False):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-store')
        if gz: self.send_header('Content-Encoding', 'gzip')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        path = self.path.split('?')[0]
        try:
            if path == '/mock/tilejson':
                return self.send(200, json.dumps({'tiles': [f'http://localhost:{PORT}/mock/v/{{z}}/{{x}}/{{y}}.pbf'], 'maxzoom': 14}).encode(), 'application/json')
            if path.startswith('/mock/v/'):
                z, x, y = path[8:-4].split('/')
                r = db().execute('select tile_data from tiles where zoom_level=? and tile_column=? and tile_row=?', (int(z), int(x), (1 << int(z)) - 1 - int(y))).fetchone()
                if not r: return self.send(204)
                return self.send(200, r[0], 'application/x-protobuf', gz=True)   # wie ein echter Server: gzip mit Content-Encoding
            if path.startswith('/mock/t/'):
                f = os.path.join(ROOT, 'packs/zurich/t', path[8:])
                if not os.path.exists(f): return self.send(404)
                return self.send(200, open(f, 'rb').read(), 'image/png')
            if path.startswith('/mock/live/'):   # nachgestellte Live-Daten (Weltraumwetter, Erdbeben, Satelliten) – siehe tools/test/live/mock.py
                sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))) if os.path.dirname(os.path.abspath(__file__)) not in sys.path else None
                from live import mock as live_mock
                code, body, ctype = live_mock.handle(self.path)
                return self.send(code, body, ctype)
            if path.startswith('/mock/img/'):
                # Nachgestellte Luftbild-Kacheln (XYZ, Reihenfolge z/y/x wie bei EOX): ein künstliches, in der Welt
                # verankertes Muster – so sieht man, ob Ausschnitt, Mosaik und Lage stimmen. Kein echtes Luftbild.
                z, y, x = (int(v) for v in path[10:].rsplit('.', 1)[0].split('/'))
                return self.send(200, mock_imagery(z, x, y), 'image/jpeg')
            if path == '/mock/weather':
                q = self.path
                kind = 61 if 'rain' in q else 71 if 'snow' in q else 2
                return self.send(200, json.dumps({'utc_offset_seconds': 3600, 'timezone': 'Europe/Zurich', 'current': {'temperature_2m': 4.2, 'weather_code': kind, 'cloud_cover': 90 if kind != 2 else 35, 'wind_speed_10m': 3.1, 'wind_direction_10m': 240, 'precipitation': 1.2 if kind != 2 else 0, 'is_day': 1}}).encode(), 'application/json')
            if path.endswith('/'): path += 'index.html'
            f = os.path.normpath(os.path.join(ROOT, path.lstrip('/')))
            if not f.startswith(ROOT) or not os.path.isfile(f): return self.send(404)
            return self.send(200, open(f, 'rb').read(), TYPES.get(os.path.splitext(f)[1], 'application/octet-stream'))
        except BrokenPipeError: pass
        except Exception as e:
            try: self.send(500, str(e).encode())
            except Exception: pass
class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True; allow_reuse_address = True
S(('127.0.0.1', PORT), H).serve_forever()
