"""Mal-Werkzeuge: Lagekarten im Texturraum (C-Rasterer), Rauschen im Raum, Randzugabe, Höhen → Normalen."""
import os, ctypes
import numpy as np, cv2
_lib = ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'raster.so'))
_lib.raster.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_float]

def rasterize(uv, attr, size, pad=1.5):
    """uv (T,3,2) in 0…1 mit Ursprung oben links, attr (T,3,C) → (Karte (H,W,C), Dreieck je Bildpunkt (H,W), −1 = leer)."""
    W = H = size; T, _, C = attr.shape
    u = np.ascontiguousarray(uv.reshape(T, 6) * size, np.float32); a = np.ascontiguousarray(attr, np.float32)
    out = np.zeros((H, W, C), np.float32); tri = np.zeros((H, W), np.int32); best = np.zeros((H, W), np.float32)
    _lib.raster(u.ctypes.data, a.ctypes.data, T, C, W, H, out.ctypes.data, tri.ctypes.data, best.ctypes.data, ctypes.c_float(pad))
    return out, tri

_LAT = {}
def noise3(p, scale, seed=0, octaves=2):
    """Weiches Rauschen im Raum, 0…1. p (N,3) in Metern, scale = Größe der Flecken."""
    out = np.zeros(len(p), np.float32); amp = 1.0; tot = 0.0
    for o in range(octaves):
        key = (seed, o)
        if key not in _LAT: _LAT[key] = np.random.default_rng(seed * 131 + o).random((64, 64, 64), dtype=np.float32)
        L = _LAT[key]; q = p / (scale / 2 ** o) + 17.3 * (o + 1)
        i = np.floor(q).astype(np.int64); f = (q - i).astype(np.float32); f = f * f * (3 - 2 * f)
        i0 = i & 63; i1 = (i + 1) & 63
        c = lambda a, b, c_: L[a[:, 0], b[:, 1], c_[:, 2]]
        x00 = c(i0, i0, i0) * (1 - f[:, 0]) + c(i1, i0, i0) * f[:, 0]; x10 = c(i0, i1, i0) * (1 - f[:, 0]) + c(i1, i1, i0) * f[:, 0]
        x01 = c(i0, i0, i1) * (1 - f[:, 0]) + c(i1, i0, i1) * f[:, 0]; x11 = c(i0, i1, i1) * (1 - f[:, 0]) + c(i1, i1, i1) * f[:, 0]
        v = (x00 * (1 - f[:, 1]) + x10 * f[:, 1]) * (1 - f[:, 2]) + (x01 * (1 - f[:, 1]) + x11 * f[:, 1]) * f[:, 2]
        out += v * amp; tot += amp; amp *= 0.5
    return out / tot

def pad_fill(img, valid):
    """Füllt ungültige Bildpunkte mit dem nächsten gültigen (Randzugabe gegen Säume beim Verkleinern)."""
    src = np.where(valid, 0, 1).astype(np.uint8)
    _, labels = cv2.distanceTransformWithLabels(src, cv2.DIST_L2, 3, labelType=cv2.DIST_LABEL_PIXEL)
    look = np.zeros(int(labels.max()) + 1, np.int64); flat = np.flatnonzero(valid.ravel()); look[labels.ravel()[flat]] = flat
    near = look[labels.ravel()]
    return img.reshape(-1, *img.shape[2:])[near].reshape(img.shape)

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def normal_from_height(h, strength):
    """Höhenkarte (Meter, beliebig skaliert) → Normalenkarte in der Art der App (Grün zeigt im Bild nach oben), B-G-R für OpenCV."""
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8
    nx = -gx * strength; ny = gy * strength; nz = np.ones_like(h)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.clip(np.dstack([nz / l, ny / l, nx / l]) * 127.5 + 127.5, 0, 255).astype(np.uint8)

def hexc(s): s = s.lstrip('#'); return np.array([int(s[4:6], 16), int(s[2:4], 16), int(s[0:2], 16)], np.float32)   # B-G-R

def save(path, im, q=90): cv2.imwrite(path, im, [cv2.IMWRITE_JPEG_QUALITY, q])
def load(path, alpha=False):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None: raise SystemExit('Bild fehlt: ' + str(path))
    if im.dtype != np.uint8: im = (im / 257).astype(np.uint8)
    if im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    a = im[:, :, 3] if im.shape[2] == 4 else np.full(im.shape[:2], 255, np.uint8)
    return (im[:, :, :3], a) if alpha else im[:, :, :3]
def fit(im, w, h): return cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA if im.shape[1] >= w else cv2.INTER_CUBIC)
