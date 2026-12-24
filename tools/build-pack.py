#!/usr/bin/env python3
"""Baut ein TERRA-Welt-Paket: reale Vektor-Kacheln (OpenMapTiles-Schema) aus einer
MBTiles-Datei plus Höhenkacheln im Terrarium-Format.

  python3 tools/build-pack.py <mbtiles> <ausgabeordner> [--dem dem.json] [--id zurich]

Das Höhenmodell kommt aus einer JSON-Datei mit einem oder mehreren regelmäßigen
Gittern ({"grids":[{"lat0","lon0","lat1","lon1","rows","cols","values":[…]}]}),
feinere Gitter zuerst. Ohne --dem wird eine flache Ebene geschrieben.
"""
import sys, os, json, gzip, math, sqlite3, argparse
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('mbtiles'); ap.add_argument('out')
ap.add_argument('--dem'); ap.add_argument('--id', default='zurich')
ap.add_argument('--name', default='Zürich'); ap.add_argument('--flat', type=float, default=408.0)
ap.add_argument('--center', default='47.3700,8.5430'); ap.add_argument('--ring', type=int, default=3)
ap.add_argument('--wrap', choices=['none', 'png'], default='none', help='Vektor-Kacheln als PNG verpacken (für Hosts, die nur Bildformate ausliefern)')
a = ap.parse_args()

lat_c, lon_c = map(float, a.center.split(','))
def tile_of(lat, lon, z):
    n = 2 ** z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y
def tile_bounds(z, x, y):
    n = 2 ** z
    lon0, lon1 = x / n * 360 - 180, (x + 1) / n * 360 - 180
    lat = lambda yy: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * yy / n))))
    return lat(y), lon0, lat(y + 1), lon1   # Nord, West, Süd, Ost

db = sqlite3.connect(a.mbtiles)
def get(z, x, y):
    r = db.execute('select tile_data from tiles where zoom_level=? and tile_column=? and tile_row=?', (z, x, (1 << z) - 1 - y)).fetchone()
    if not r: return None
    d = r[0]
    return gzip.decompress(d) if d[:2] == b'\x1f\x8b' else d

grids = []
if a.dem:
    for g in json.load(open(a.dem))['grids']:
        g['arr'] = np.array(g['values'], dtype=np.float64).reshape(g['rows'], g['cols'])  # Zeile 0 = Norden
        grids.append(g)

def sample(lat, lon):
    """Bikubisch geglättete Höhe aus dem feinsten Gitter, das den Punkt enthält."""
    for g in grids:
        if g['lat1'] <= lat <= g['lat0'] and g['lon0'] <= lon <= g['lon1']:
            fy = (g['lat0'] - lat) / (g['lat0'] - g['lat1']) * (g['rows'] - 1)
            fx = (lon - g['lon0']) / (g['lon1'] - g['lon0']) * (g['cols'] - 1)
            arr = g['arr']
            y0, x0 = int(math.floor(fy)), int(math.floor(fx))
            ty, tx = fy - y0, fx - x0
            def w(t):  # Catmull-Rom
                return (-0.5*t**3 + t**2 - 0.5*t, 1.5*t**3 - 2.5*t**2 + 1, -1.5*t**3 + 2*t**2 + 0.5*t, 0.5*t**3 - 0.5*t**2)
            wy, wx = w(ty), w(tx)
            v = 0.0
            for j in range(4):
                yy = min(g['rows'] - 1, max(0, y0 - 1 + j))
                for i in range(4):
                    xx = min(g['cols'] - 1, max(0, x0 - 1 + i))
                    v += arr[yy, xx] * wy[j] * wx[i]
            return v
    return a.flat

def terrarium(z, x, y, size=256):
    n = 2 ** z
    img = np.zeros((size, size, 3), dtype=np.uint8)
    for j in range(size):
        lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + (j + 0.5) / size) / n))))
        for i in range(size):
            lon = (x + (i + 0.5) / size) / n * 360 - 180
            v = sample(lat, lon) + 32768.0
            img[j, i] = (int(v // 256), int(v % 256), int((v - math.floor(v)) * 256))
    return Image.fromarray(img, 'RGB')

os.makedirs(a.out, exist_ok=True)
manifest = {'id': a.id, 'name': a.name, 'center': [lat_c, lon_c],
            'attribution': '© OpenStreetMap contributors, © OpenMapTiles',
            'vector': {'path': 'v/{z}/{x}/{y}.pbf', 'ranges': {}}, 'terrain': {'path': 't/{z}/{x}/{y}.png', 'ranges': {}}}
total = 0
# Detailkacheln z14 rund ums Zentrum, Fernsicht z10 (3x3)
cx, cy = tile_of(lat_c, lon_c, 14)
fx, fy = tile_of(lat_c, lon_c, 10)
for z, (x0, y0, x1, y1) in {14: (cx - a.ring, cy - a.ring, cx + a.ring, cy + a.ring), 10: (fx - 1, fy - 1, fx + 1, fy + 1)}.items():
    have = []
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            d = get(z, x, y)
            if d is None: continue
            p = os.path.join(a.out, 'v', str(z), str(x)); os.makedirs(p, exist_ok=True)
            if a.wrap == 'png':
                payload = len(d).to_bytes(4, 'little') + d
                w = 512; h = -(-len(payload) // (3 * w))
                payload += b'\0' * (3 * w * h - len(payload))
                f = os.path.join(p, f'{y}.png'); Image.frombytes('RGB', (w, h), payload).save(f, compress_level=9); total += os.path.getsize(f)
            else:
                open(os.path.join(p, f'{y}.pbf'), 'wb').write(d); total += len(d)
            have.append((x, y))
    xs, ys = [h[0] for h in have], [h[1] for h in have]
    manifest['vector']['ranges'][str(z)] = [min(xs), min(ys), max(xs), max(ys)]
    print('vector z', z, len(have), 'tiles')
# Höhenkacheln: z12 unter den Detailkacheln, z10 für die Fernsicht
tx0, ty0, tx1, ty1 = (cx - a.ring) >> 2, (cy - a.ring) >> 2, (cx + a.ring) >> 2, (cy + a.ring) >> 2
for z, (x0, y0, x1, y1) in {12: (tx0, ty0, tx1, ty1), 10: (fx - 1, fy - 1, fx + 1, fy + 1)}.items():
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            p = os.path.join(a.out, 't', str(z), str(x)); os.makedirs(p, exist_ok=True)
            f = os.path.join(p, f'{y}.png'); terrarium(z, x, y).save(f); total += os.path.getsize(f)
    manifest['terrain']['ranges'][str(z)] = [x0, y0, x1, y1]
    print('terrain z', z, (x1 - x0 + 1) * (y1 - y0 + 1), 'tiles')
manifest['dem'] = 'schematisch' if a.dem else 'flach'
manifest['note'] = 'Vektordaten: OpenStreetMap im OpenMapTiles-Schema (Beispieldatensatz Zürich). Relief: schematisch aus den Gipfelhöhen in OpenStreetMap interpoliert, kein vermessenes Höhenmodell.' if a.dem else 'Vektordaten: OpenStreetMap im OpenMapTiles-Schema. Relief: flach.'
if a.wrap == 'png':
    manifest['vector']['path'] = 'v/{z}/{x}/{y}.png'; manifest['vector']['wrap'] = 'png'
json.dump(manifest, open(os.path.join(a.out, 'pack.json'), 'w'), ensure_ascii=False, indent=1)
print('pack', a.out, round(total / 1e6, 2), 'MB')
