"""Mars und Merkur aus NASA-Trek-Kacheln: Farbmosaik 4k/2k und Relief (Normalen aus Höhendaten).
Aufruf: python3 -I space_trek.py <kachel-ordner> <ausgabe-ordner>
Kacheln: https://trek.nasa.gov/tiles/{Körper}/EQ/{Ebene}/1.0.0/default/default028mm/3/{y}/{x}.{jpg|png} (16 × 8 Kacheln zu 256 px)."""
import sys, os, numpy as np, cv2
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
def mosaic(name, ext, gray=False):
    rows = []
    for y in range(8):
        row = []
        for x in range(16):
            im = cv2.imread(os.path.join(src, name, f'{y}_{x}.{ext}'), cv2.IMREAD_UNCHANGED)
            if im is None: raise SystemExit(f'Kachel fehlt: {name} {y}_{x}')
            if im.ndim == 3 and im.shape[2] in (2, 4): im = im[:, :, :im.shape[2] - 1]          # Deckkraft weg
            if im.ndim == 3 and im.shape[2] == 1: im = im[:, :, 0]
            if gray and im.ndim == 3: im = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
            if not gray and im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
            row.append(im)
        rows.append(np.hstack(row))
    return np.vstack(rows)
def normals(hm, radius, ex):
    H, W = hm.shape
    lat = (0.5 - (np.arange(H) + 0.5) / H) * np.pi
    dx = (2 * np.pi * radius / W) * np.maximum(0.08, np.cos(lat))[:, None]; dy = np.pi * radius / H
    gx = (np.roll(hm, -1, 1) - np.roll(hm, 1, 1)) / (2 * dx)
    up = np.vstack([hm[:1], hm[:-1]]); dn = np.vstack([hm[1:], hm[-1:]]); gy = (up - dn) / (2 * dy)
    n = np.dstack([-gx * ex, -gy * ex, np.ones_like(hm)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return np.round(127.5 + 127.5 * n).astype(np.uint8)[:, :, ::-1]                              # nach B-G-R fürs Schreiben
def save(name, im, q=88):
    cv2.imwrite(os.path.join(out, name), im, [cv2.IMWRITE_JPEG_QUALITY, q, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    print(name, im.shape[1], 'x', im.shape[0], os.path.getsize(os.path.join(out, name)) // 1024, 'KB')
def blur_wrap(hm, sigma):
    pad = int(sigma * 4) + 1
    return cv2.GaussianBlur(np.hstack([hm[:, -pad:], hm, hm[:, :pad]]), (0, 0), sigma)[:, pad:-pad]
def smooth_wrap(hm, sigma, step):
    """Glättet Höhen aus 8-Bit-Daten: in fast ebenem Gelände (Unterschied ≤ 2 Stufen) kräftig, damit keine
    Höhenlinien-Treppen entstehen; an Kratern, Vulkanen und Gräben nur wenig."""
    k = np.ones((9, 9), np.uint8); rng = (cv2.dilate(hm, k) - cv2.erode(hm, k)) / step
    w = blur_wrap(np.clip((rng - 2.0) / 4.0, 0, 1).astype(np.float32), 3.0)
    return blur_wrap(hm, 5.0) * (1 - w) + blur_wrap(hm, sigma) * w

# Mars: Einzelheiten aus dem Viking-Mosaik (MDIM 2.1), Farbstimmung der bisherigen Karte (deren Farben sind auf
# das Bild des Planeten abgestimmt; das Viking-Mosaik allein wirkt stumpf und trägt eine Wolke über Hellas).
v = mosaic('mars-color', 'jpg'); H, W = v.shape[:2]
old = cv2.imread(sys.argv[3]) if len(sys.argv) > 3 else None
if old is not None:
    lum = cv2.cvtColor(v, cv2.COLOR_BGR2GRAY).astype(np.float32) + 1
    low = blur_wrap(lum, 24.0)
    detail = np.clip(lum / low, 0.55, 1.6)
    base = cv2.resize(old, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    c = np.clip(base * detail[:, :, None], 0, 255).astype(np.uint8)
else: c = v
save('mars-color-4k.jpg', c, 88); save('mars-color-2k.jpg', cv2.resize(c, (2048, 1024), interpolation=cv2.INTER_AREA), 88)
d = mosaic('mars-dem', 'png', True).astype(np.float32) / 255 * 29400.0
n = normals(smooth_wrap(d, 1.3, 29400.0 / 255), 3.3895e6, float(os.environ.get('MARS_EX', 5)))
save('mars-normal-4k.jpg', n, 88); save('mars-normal-2k.jpg', cv2.resize(n, (2048, 1024), interpolation=cv2.INTER_AREA), 88)
# Merkur: Helligkeit MESSENGER MDIS (LOI-Mosaik), leicht warm getönt wie der Planet; Höhen USGS-DEM (8 Bit über rund 10 km)
g = mosaic('mercury-color', 'jpg', True).astype(np.float32)
rows = g.mean(1); ok = np.where(rows > 14)[0]; top, bot = ok[0] + 2, ok[-1] - 2                 # Datenlücken an den Polen
if top > 0: g[:top] = cv2.blur(g[top:top + 1], (31, 1))
if bot < len(g) - 1: g[bot + 1:] = cv2.blur(g[bot:bot + 1], (31, 1))
tint = np.array([0.90, 0.96, 1.0], np.float32)                                                  # B, G, R
c = np.clip(g[:, :, None] * tint, 0, 255).astype(np.uint8)
save('mercury-color-4k.jpg', c, 88); save('mercury-color-2k.jpg', cv2.resize(c, (2048, 1024), interpolation=cv2.INTER_AREA), 88)
d = mosaic('mercury-dem', 'png', True).astype(np.float32) / 255 * 10000.0
n = normals(smooth_wrap(d, 1.3, 10000.0 / 255), 2.4397e6, float(os.environ.get('MERC_EX', 5)))
save('mercury-normal-4k.jpg', n, 88); save('mercury-normal-2k.jpg', cv2.resize(n, (2048, 1024), interpolation=cv2.INTER_AREA), 88)
