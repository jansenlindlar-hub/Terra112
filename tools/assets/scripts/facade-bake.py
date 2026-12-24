#!/usr/bin/env python3
"""Fassadenbilder backen: Fenster, Vorhänge und Türen aus fotografierten Materialien.

Aufruf:  python3 tools/assets/scripts/facade-bake.py <Ordner des Spiegels OSM2World-default-style> [Ausgabeordner]

Was hier entsteht, ist KEIN Foto eines bestimmten Fensters. Jede Kachel wird aus Fotos echter Oberflächen
zusammengesetzt (lackiertes Holz, Naturholz, Metall, Wellblech, Gewebe, Naturstein – alles CC0 bzw. gemeinfrei, siehe
QUELLEN unten) und bekommt ihr Relief aus der Bauform: Blendrahmen, Flügel, Sprossen, Füllungen. Zwei Bilder sind echte
Aufnahmen ganzer Bauteile (eine Haustür, ein Garagentor) aus der Texturbibliothek des OpenStreetMap-Wikis.

Je Eintrag zwei Bilder (512 und 256 Punkte), beide ohne Transparenz – so überstehen sie jeden Ladeweg im Browser:
  color  RGB = Farbe (bei einfärbbaren Teilen hell und neutral, der Shader färbt);
         in den Glasflächen steht statt der Farbe der Schattenwurf des Rahmens auf die Scheibe (Grauwert)
  nm     R, G = Normale (OpenGL: Grün nach oben), B = Deckung (1 = Rahmen, Stoff, Türblatt · 0 = Glas bzw. frei)

Die Regeln, wo welches Bild sitzt, stehen in app/src/data/build/styles.js (FACADE) – nach Weltregion, nie nach Ort.
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image

SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../app/assets/library/facade')
S = 512
rng = np.random.default_rng(7)

QUELLEN = {
    'wood': ('textures/cc0textures/Wood026/Wood026_Color.jpg', 'ambientCG Wood026', 'CC0-1.0', 'Lennart Demes (ambientCG)', 'https://ambientcg.com/view?id=Wood026'),
    'fabric': ('textures/cc0textures/Fabric032/Fabric032_Color.jpg', 'ambientCG Fabric032', 'CC0-1.0', 'Lennart Demes (ambientCG)', 'https://ambientcg.com/view?id=Fabric032'),
    'metal': ('textures/cc0textures/Metal002/Metal002_Color.jpg', 'ambientCG Metal002', 'CC0-1.0', 'Lennart Demes (ambientCG)', 'https://ambientcg.com/view?id=Metal002'),
    'steel': ('textures/cc0textures/CorrugatedSteel005/CorrugatedSteel005_Color.jpg', 'ambientCG CorrugatedSteel005', 'CC0-1.0', 'Lennart Demes (ambientCG)', 'https://ambientcg.com/view?id=CorrugatedSteel005'),
    'stone': ('textures/cc0textures/Marble001/Marble001_Color.jpg', 'ambientCG Marble001', 'CC0-1.0', 'Lennart Demes (ambientCG)', 'https://ambientcg.com/view?id=Marble001'),
    'door': ('textures/DE19F1FreisingDoor00005_small.png', 'OSM-Wiki-Texturbibliothek, DE19F1FreisingDoor00005', 'PD', 'Mitwirkende der Texturbibliothek des OpenStreetMap-Wikis', 'https://wiki.openstreetmap.org/wiki/Texture_Library'),
    'garage': ('textures/DE20F1GarageDoor00001.jpg', 'OSM-Wiki-Texturbibliothek, DE20F1GarageDoor00001', 'PD', 'Mitwirkende der Texturbibliothek des OpenStreetMap-Wikis', 'https://wiki.openstreetmap.org/wiki/Texture_Library'),
}


def photo(key, size=1024):
    im = Image.open(os.path.join(SRC, QUELLEN[key][0])).convert('RGB')
    if key not in ('door', 'garage'): im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im).astype(np.float32) / 255.0


WOOD, FABRIC, METAL, STEEL, STONE = (photo(k) for k in ('wood', 'fabric', 'metal', 'steel', 'stone'))
lum = lambda a: a @ np.array([0.2126, 0.7152, 0.0722], np.float32)


def crop(img, scale=1.0, vertical=False, seed=0):
    """Ausschnitt in Kachelgröße; scale > 1 zeigt mehr vom Foto (feinere Struktur); vertical dreht die Maserung."""
    r = np.random.default_rng(seed)
    n = int(S * scale)
    y0, x0 = r.integers(0, img.shape[0] - n + 1), r.integers(0, img.shape[1] - n + 1)
    c = img[y0:y0 + n, x0:x0 + n]
    if vertical: c = np.rot90(c).copy()
    return cv2.resize(c, (S, S), interpolation=cv2.INTER_AREA)


def painted(seed, vertical):
    """Lackiertes Holz, hell und neutral (der Shader färbt): die Maserung des Fotos scheint als feines Relief durch."""
    w = lum(crop(WOOD, 1.6, vertical, seed))
    g = 0.86 + (w - w.mean()) * 0.42
    return np.repeat(np.clip(g, 0, 1)[..., None], 3, 2)


def rect(a, x0, y0, x1, y1, v=1.0):
    a[max(0, round(y0 * S)):min(S, round(y1 * S)), max(0, round(x0 * S)):min(S, round(x1 * S))] = v


def blur(a, px): return cv2.GaussianBlur(a, (0, 0), px)


def normal_from(height, strength):
    h = blur(height.astype(np.float32), 1.1)
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) * strength
    gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) * strength     # Zeilen wachsen nach unten
    nx, ny = -gx, gy                                             # Grün zeigt nach oben
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + 1.0)
    return np.clip(nx * inv * 0.5 + 0.5, 0, 1), np.clip(ny * inv * 0.5 + 0.5, 0, 1)


def grime(seed, amount=0.1):
    r = np.random.default_rng(seed)
    n = cv2.resize(r.random((9, 9)).astype(np.float32), (S, S), interpolation=cv2.INTER_CUBIC)
    n2 = cv2.resize(r.random((40, 40)).astype(np.float32), (S, S), interpolation=cv2.INTER_CUBIC)
    return 1.0 - amount * np.clip(n * 0.7 + n2 * 0.3, 0, 1)


def finish(color, solid, height, rough=None, bump=2.2, shade_glass=True, cav=0.55):
    """Aus Farbe, Deckung, Relief und Rauheit die beiden Bilder machen."""
    solid = np.clip(solid, 0, 1).astype(np.float32)
    # Selbstschatten: in Kehlen dunkler, auf Kanten heller (aus dem Relief)
    cavity = np.clip(blur(height, 5) - height, -1, 1)
    col = color * (1.0 - cav * np.clip(cavity, 0, 1))[..., None] * (1.0 + 0.25 * np.clip(-cavity, 0, 1))[..., None]
    if shade_glass:
        # Schatten des Rahmens auf der zurückgesetzten Scheibe: am Rand dunkel, von oben stärker
        sh = blur(solid, 7)
        top = blur(np.roll(solid, 9, axis=0), 9)
        shade = np.clip(1.0 - 0.6 * sh - 0.35 * top, 0.25, 1.0)
        col = col * solid[..., None] + np.repeat(shade[..., None], 3, 2) * (1 - solid[..., None])
    nx, ny = normal_from(height, bump)
    nm = np.dstack([nx, ny, solid])
    return (np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8), (nm * 255 + 0.5).astype(np.uint8)


# ───────────────────────────────────────── Fenster ─────────────────────────────────────────
def window(seed, wings=2, bars_h=(), bars_v=(), sash=False, slide=False, frame=0.046, wing=0.05, thin=False, asym=0.5, base=0.0, transom=0.0):
    """Fenster im Blendrahmen: Flügel, Mittelpfosten, Sprossen. Maße als Anteil der Öffnung."""
    hv, hh = np.zeros((S, S), np.float32), np.zeros((S, S), np.float32)     # Relief stehender und liegender Hölzer
    f, w = (frame * 0.55, wing * 0.5) if thin else (frame, wing)
    rect(hv, 0, 0, f, 1); rect(hv, 1 - f, 0, 1, 1); rect(hh, 0, 0, 1, f * 0.9); rect(hh, 0, 1 - f * 1.15, 1, 1)
    top = f * 0.9
    if transom > 0:                                                         # Kämpfer mit Oberlicht
        rect(hh, 0, transom - w * 0.5, 1, transom + w * 0.5, 0.95); top = transom + w * 0.5
    bottom = 1 - f * 1.15
    if base > 0: rect(hh, 0, 1 - base, 1, 1, 1.0); bottom = 1 - base
    if sash:
        # Schiebefenster: oberer und unterer Flügel, der untere steht vor
        mid = top + (bottom - top) * 0.5
        for (y0, y1, lift) in ((top, mid + w * 0.5, 0.62), (mid - w * 0.5, bottom, 0.82)):
            rect(hv, f, y0, f + w, y1, lift); rect(hv, 1 - f - w, y0, 1 - f, y1, lift)
            rect(hh, f, y0, 1 - f, y0 + w, lift); rect(hh, f, y1 - w, 1 - f, y1, lift)
        for b in bars_v: rect(hv, b - 0.008, top + w, b + 0.008, bottom - w, 0.5)
    else:
        edges = [f] + ([f + (1 - 2 * f) * asym] if wings == 2 else []) + [1 - f]
        for i in range(len(edges) - 1):
            x0, x1 = edges[i], edges[i + 1]
            lift = 0.8 if not slide else (0.8 if i == 0 else 0.62)
            if slide and i == 1: x0 -= w * 0.9                              # Schiebeflügel überlappen in der Mitte
            rect(hv, x0, top, x0 + w, bottom, lift); rect(hv, x1 - w, top, x1, bottom, lift)
            rect(hh, x0, top, x1, top + w, lift); rect(hh, x0, bottom - w * 1.15, x1, bottom, lift)
            for b in bars_h:
                y = top + (bottom - top) * b
                rect(hh, x0 + w, y - 0.0075, x1 - w, y + 0.0075, 0.52)
            for b in bars_v:
                x = x0 + (x1 - x0) * b
                rect(hv, x - 0.0075, top + w, x + 0.0075, bottom - w, 0.52)
    height = np.maximum(hv, hh)
    solid = (height > 0.01).astype(np.float32)
    col = np.where((hv >= hh)[..., None], painted(seed, True), painted(seed + 1, False))
    # Wetterseite: unten sammelt sich Schmutz, in den Ecken läuft Wasser ab
    yy = np.linspace(0, 1, S, dtype=np.float32)[:, None]
    col = col * (grime(seed, 0.09) * (1.0 - 0.1 * np.clip((yy - 0.82) / 0.18, 0, 1)))[..., None]
    rough = np.where(solid > 0, 0.5 + 0.12 * (1 - grime(seed + 5, 1.0)), 0.06)
    return finish(col, blur(solid, 0.7), height, rough)


def shopfront(seed):
    """Schaufenster: schmale Metallprofile, Steinsockel, Kämpfer – einfärbbar bis auf den Sockel."""
    h = np.zeros((S, S), np.float32)
    f = 0.02
    rect(h, 0, 0, f, 1); rect(h, 1 - f, 0, 1, 1); rect(h, 0, 0, 1, f * 1.2)
    rect(h, 0, 0.2 - 0.011, 1, 0.2 + 0.011, 0.8)                          # Kämpfer
    rect(h, 0.5 - 0.009, 0.2, 0.5 + 0.009, 0.86, 0.7)                     # Pfosten
    sock = np.zeros((S, S), np.float32); rect(sock, 0, 0.86, 1, 1)
    height = np.maximum(h, sock)
    solid = (height > 0.01).astype(np.float32)
    metal = np.repeat((0.84 + (lum(crop(METAL, 1.2, False, seed)) - 0.6) * 0.3)[..., None], 3, 2)
    stone = crop(STONE, 0.8, False, seed + 2) * np.array([0.78, 0.76, 0.72], np.float32)
    joints = np.ones((S, S), np.float32)
    for x in (0.25, 0.5, 0.75): rect(joints, x - 0.004, 0.86, x + 0.004, 1, 0.6)
    col = np.where(sock[..., None] > 0, stone * joints[..., None], metal) * grime(seed, 0.08)[..., None]
    rough = np.where(sock > 0, 0.72, np.where(solid > 0, 0.42, 0.05))
    return finish(col, blur(solid, 0.7), height * 0.9 + sock * 0.1, rough, bump=1.8)


# ───────────────────────────────────────── Vorhänge ────────────────────────────────────────
def folds(seed, n, depth=1.0):
    r = np.random.default_rng(seed)
    x = np.linspace(0, 1, S, dtype=np.float32)
    f = np.zeros(S, np.float32)
    for k in range(4):
        f += np.sin(x * np.pi * 2 * n * (0.6 + 0.5 * k) + r.random() * 6.28) * (0.5 ** k)
    return (f / 1.6 * depth)[None, :].repeat(S, 0)


def curtain(seed, kind):
    cloth = crop(FABRIC, 2.0, False, seed)
    cloth = 0.9 + (cloth - cloth.mean()) * 1.6                             # Gewebestruktur behalten, Helligkeit normieren
    yy = np.linspace(0, 1, S, dtype=np.float32)[:, None].repeat(S, 1)
    xx = np.linspace(0, 1, S, dtype=np.float32)[None, :].repeat(S, 0)
    alpha = np.zeros((S, S), np.float32)
    height = np.zeros((S, S), np.float32)
    shade = np.ones((S, S), np.float32)
    if kind == 'net':
        f = folds(seed, 9, 1.0) * (0.35 + 0.65 * yy)                       # unten fällt der Stoff freier
        height = f * 0.5 + 0.5; shade = 0.84 + 0.2 * f
        alpha[:] = 0.74 + 0.16 * np.abs(f)                                  # in den Falten liegt der Stoff doppelt
        alpha[yy > 0.965] = 0.0
        shade[(yy > 0.94) & (yy <= 0.965)] *= 0.86                          # Saum
    elif kind == 'drapes':
        f = folds(seed, 22, 1.0)
        tie = 0.62                                                          # auf dieser Höhe sind die Schals gerafft
        width = 0.3 - 0.13 * np.exp(-((yy - tie) / 0.16) ** 2)
        side = (xx < width) | (xx > 1 - width)
        alpha[side] = 1.0
        height = np.where(side, f * 0.5 + 0.5, 0.0); shade = 0.72 + 0.34 * f
        band = side & (np.abs(yy - tie) < 0.012)
        shade[band] *= 0.6
        val = yy < 0.085                                                    # Schabracke oben
        alpha[val] = 1.0; shade[val] = 0.82 + 0.1 * folds(seed + 3, 30)[val]
    elif kind == 'roller':
        drop = 0.56
        alpha[yy < drop] = 1.0
        shade[:] = 0.93 + 0.03 * folds(seed, 3)
        bar = (yy >= drop - 0.022) & (yy < drop)
        shade[bar] = 0.62
        height[yy < drop] = 0.5; height[bar] = 0.9
    else:  # venetian
        period = 0.043
        ph = (yy % period) / period
        slat = ph < 0.74
        alpha[:] = np.where(slat, 1.0, 0.22)
        shade[:] = np.where(slat, 0.6 + 0.42 * (1 - ph / 0.74), 0.35)
        height[:] = np.where(slat, 0.3 + 0.7 * (1 - ph / 0.74), 0.0)
        cord = (np.abs(xx - 0.22) < 0.004) | (np.abs(xx - 0.78) < 0.004)
        shade[cord] *= 0.7
        cloth = cloth * 0 + 0.94
    col = np.clip(cloth * shade[..., None], 0, 1)
    rough = np.full((S, S), 0.85 if kind != 'venetian' else 0.45, np.float32)
    return finish(col, alpha, height, rough, bump=1.4, shade_glass=False)


# ───────────────────────────────────────── Türen ───────────────────────────────────────────
def panel(h, x0, y0, x1, y1, inset=0.022):
    """Füllung: vertieftes Feld mit schräger Kehle."""
    rect(h, x0, y0, x1, y1, 0.55)
    rect(h, x0 + inset, y0 + inset * 0.6, x1 - inset, y1 - inset * 0.6, 0.72)


def hardware(col, rough, height, x, y, long=False):
    """Drücker mit Schild (hell, glatt)."""
    m = np.zeros((S, S), np.float32)
    rect(m, x - 0.022, y - 0.055, x + 0.022, y + 0.055)
    if long: rect(m, x - 0.012, y - 0.26, x + 0.012, y + 0.26)
    else: rect(m, x - 0.075, y - 0.012, x + 0.02, y + 0.012)
    k = m > 0
    col[k] = np.array([0.74, 0.72, 0.66], np.float32) * 1.0
    rough[k] = 0.3; height[k] = 1.0
    return k


def door(seed, kind):
    h = np.full((S, S), 0.8, np.float32)
    glass = np.zeros((S, S), np.float32)
    natural = kind in ('wood-double',)
    base = crop(WOOD, 1.1, True, seed) * np.array([0.92, 0.9, 0.9], np.float32) if natural else painted(seed, True)
    col = base.copy()
    rough = np.full((S, S), 0.48 if not natural else 0.4, np.float32)
    keep = None
    if kind == 'panel':
        for (x0, x1) in ((0.13, 0.47), (0.53, 0.87)):
            panel(h, x0, 0.07, x1, 0.5); panel(h, x0, 0.57, x1, 0.9)
        rect(h, 0.3, 0.515, 0.7, 0.553, 0.5)                                # Briefschlitz
        slot = np.zeros((S, S), bool); slot[round(0.522 * S):round(0.546 * S), round(0.32 * S):round(0.68 * S)] = True
        col[slot] = np.array([0.7, 0.68, 0.6], np.float32); rough[slot] = 0.3
        keep = hardware(col, rough, h, 0.9, 0.52)
    elif kind == 'glazed':
        for (x0, x1) in ((0.13, 0.47), (0.53, 0.87)):
            rect(glass, x0, 0.08, x1, 0.47); rect(h, x0 - 0.014, 0.066, x1 + 0.014, 0.484, 0.95)
            rect(h, x0, 0.08, x1, 0.47, 0.0)
            rect(h, x0, 0.27 - 0.008, x1, 0.27 + 0.008, 0.6); rect(glass, x0, 0.27 - 0.008, x1, 0.27 + 0.008, 0.0)
            panel(h, x0, 0.56, x1, 0.9)
        keep = hardware(col, rough, h, 0.9, 0.52)
    elif kind == 'modern':
        h[:] = 0.8
        rect(glass, 0.66, 0.1, 0.76, 0.9); rect(h, 0.645, 0.085, 0.775, 0.915, 0.95); rect(h, 0.66, 0.1, 0.76, 0.9, 0.0)
        for y in (0.3, 0.5, 0.7): rect(h, 0.06, y - 0.004, 0.62, y + 0.004, 0.68)   # waagrechte Nuten
        keep = hardware(col, rough, h, 0.2, 0.5, long=True)
    elif kind == 'shop':
        metal = np.repeat((0.84 + (lum(crop(METAL, 1.2, False, seed)) - 0.6) * 0.3)[..., None], 3, 2)
        col = metal.copy(); rough[:] = 0.4
        rect(glass, 0.1, 0.06, 0.9, 0.84); h[:] = 0.9; rect(h, 0.1, 0.06, 0.9, 0.84, 0.0)
        rect(h, 0.1, 0.45, 0.9, 0.475, 1.0); rect(glass, 0.1, 0.45, 0.9, 0.475, 0.0)   # Griffstange
        bar = np.zeros((S, S), bool); bar[round(0.45 * S):round(0.475 * S), round(0.1 * S):round(0.9 * S)] = True
        col[bar] = np.array([0.8, 0.8, 0.8], np.float32); rough[bar] = 0.25; keep = bar
    elif kind == 'roller':
        st = crop(STEEL, 1.0, False, seed)
        yy = np.linspace(0, 1, S, dtype=np.float32)[:, None].repeat(S, 1)
        ph = (yy % 0.04) / 0.04
        prof = np.sin(ph * np.pi) ** 0.6
        h = 0.3 + 0.6 * prof
        col = np.repeat((0.8 + (lum(st) - lum(st).mean()) * 0.8)[..., None], 3, 2) * (0.82 + 0.18 * prof)[..., None]
        rect(h, 0, 0.955, 1, 1, 1.0); rough[:] = 0.42
    elif kind == 'wood-double':
        for (x0, x1) in ((0.07, 0.47), (0.53, 0.93)):
            panel(h, x0 + 0.03, 0.2, x1 - 0.03, 0.55, 0.028); panel(h, x0 + 0.03, 0.62, x1 - 0.03, 0.92, 0.028)
        rect(h, 0.492, 0.16, 0.508, 1, 0.3)                                 # Stoßfuge
        rect(glass, 0.09, 0.03, 0.91, 0.13); rect(h, 0.07, 0.015, 0.93, 0.145, 0.95); rect(h, 0.09, 0.03, 0.91, 0.13, 0.0)
        for x in (0.3, 0.5, 0.7): rect(h, x - 0.008, 0.03, x + 0.008, 0.13, 0.7); rect(glass, x - 0.008, 0.03, x + 0.008, 0.13, 0.0)
        keep = hardware(col, rough, h, 0.455, 0.55)
    yy = np.linspace(0, 1, S, dtype=np.float32)[:, None]
    wear = grime(seed, 0.1) * (1.0 - 0.14 * np.clip((yy - 0.84) / 0.16, 0, 1))    # unten abgestoßen und schmutzig
    if keep is None: col = col * wear[..., None]
    else: col = np.where(keep[..., None], col, col * wear[..., None])
    solid = 1.0 - glass
    rough = np.where(glass > 0, 0.06, rough)
    return finish(col, blur(solid, 0.7), h, rough, bump=2.4, cav=1.5)


def photo_door(key, sharpen=True):
    """Aufnahme eines ganzen Bauteils: auf Kachelgröße gebracht; Relief aus der Helligkeit GESCHÄTZT."""
    im = photo(key)
    im = cv2.resize(im, (S, S), interpolation=cv2.INTER_CUBIC if im.shape[0] < S else cv2.INTER_AREA)
    if sharpen: im = np.clip(im + (im - blur(im, 2.0)) * 0.6, 0, 1)
    l = lum(im)
    height = np.clip(0.5 + (blur(l, 1.2) - blur(l, 9)) * 2.2, 0, 1)
    rough = np.clip(0.62 - (l - l.mean()) * 0.3, 0.3, 0.9)
    return finish(im, np.ones((S, S), np.float32), height, rough, bump=1.5, shade_glass=False)


# Reihenfolge = Schicht im Textur-Array. tint: 1 = hell und neutral gebacken, der Shader färbt.
ITEMS = [
    ('win-casement', 'window', 1, 'Fenster, zwei Flügel mit Quersprosse', lambda: window(11, bars_h=(0.34,)), ['wood']),
    ('win-georgian', 'window', 1, 'Fenster, zwei Flügel mit Sprossenteilung', lambda: window(12, bars_h=(0.34, 0.67)), ['wood']),
    ('win-sash', 'window', 1, 'Schiebefenster (oben/unten)', lambda: window(13, sash=True, bars_v=(0.5,)), ['wood']),
    ('win-fixed', 'window', 1, 'Fenster, ein Flügel, schmales Profil', lambda: window(14, wings=1, thin=True), ['wood']),
    ('win-slide', 'window', 1, 'Schiebefenster, zwei Flügel, schmales Profil', lambda: window(15, slide=True, thin=True), ['wood']),
    ('win-tilt', 'window', 1, 'Fenster, breiter und schmaler Flügel', lambda: window(16, asym=0.64), ['wood']),
    ('win-french', 'window', 1, 'Fenstertür, zwei Flügel mit Sprossen und Brüstungsfeld', lambda: window(17, bars_h=(0.26, 0.52), base=0.17), ['wood']),
    ('win-shop', 'window', 1, 'Schaufenster mit Metallprofilen und Steinsockel', lambda: shopfront(18), ['metal', 'stone']),
    ('cur-net', 'curtain', 1, 'Store (dünner Vorhang über die ganze Breite)', lambda: curtain(21, 'net'), ['fabric']),
    ('cur-drapes', 'curtain', 1, 'Seitenschals mit Schabracke', lambda: curtain(22, 'drapes'), ['fabric']),
    ('cur-roller', 'curtain', 1, 'Rollo, halb herabgelassen', lambda: curtain(23, 'roller'), ['fabric']),
    ('cur-venetian', 'curtain', 1, 'Jalousie', lambda: curtain(24, 'venetian'), []),
    ('door-panel', 'door', 1, 'Haustür mit vier Füllungen', lambda: door(31, 'panel'), ['wood']),
    ('door-glazed', 'door', 1, 'Haustür mit Glasfeldern', lambda: door(32, 'glazed'), ['wood']),
    ('door-modern', 'door', 1, 'Haustür, glatt mit Lichtband und Stoßgriff', lambda: door(33, 'modern'), ['wood']),
    ('door-photo', 'door', 0, 'Haustür, Eiche mit Briefklappe (Aufnahme)', lambda: photo_door('door'), ['door']),
    ('door-garage', 'door', 0, 'Garagentor, Sicken (Aufnahme)', lambda: photo_door('garage', False), ['garage']),
    ('door-roller', 'door', 1, 'Rolltor aus Stahllamellen', lambda: door(36, 'roller'), ['steel']),
    ('door-shop', 'door', 1, 'Ladentür, Glas im Metallrahmen', lambda: door(37, 'shop'), ['metal']),
    ('door-double', 'door', 0, 'Zweiflüglige Holztür mit Oberlicht', lambda: door(38, 'wood-double'), ['wood']),
]


def main():
    os.makedirs(OUT, exist_ok=True)
    items = []
    for layer, (id_, kind, tint, title, make, srcs) in enumerate(ITEMS):
        c, nr = make()
        d = os.path.join(OUT, id_); os.makedirs(d, exist_ok=True)
        files = {}
        for size, suffix in ((512, ''), (256, '-256')):
            ci = Image.fromarray(c, 'RGB'); ni = Image.fromarray(nr, 'RGB')
            if size != S: ci, ni = ci.resize((size, size), Image.LANCZOS), ni.resize((size, size), Image.LANCZOS)
            cp, np_ = os.path.join(d, f'color{suffix}.webp'), os.path.join(d, f'nm{suffix}.webp')
            ci.save(cp, 'WEBP', quality=92, method=6)
            ni.save(np_, 'WEBP', quality=93, method=6)
            for slot, path in (('color' + ('256' if suffix else ''), cp), ('nm' + ('256' if suffix else ''), np_)):
                files[slot] = {'path': f'{id_}/{os.path.basename(path)}', 'bytes': os.path.getsize(path), 'width': size, 'height': size}
        used = [QUELLEN[s] for s in srcs]
        own = not used or kind != 'door' or tint
        items.append({
            'id': id_, 'kind': kind, 'title': title,
            'license': ' + '.join(sorted({u[2] for u in used})) if used else 'CC0-1.0',
            'author': '; '.join(dict.fromkeys(u[3] for u in used)) if used else 'TERRA-Projekt (erzeugt)',
            'source': used[0][4] if used else 'tools/assets/scripts/facade-bake.py',
            'note': ('Aus Materialfotos zusammengesetzt und mit dem Relief der Bauform gebacken (tools/assets/scripts/facade-bake.py) – kein Foto eines bestimmten Bauteils. ' if own else 'Aufnahme eines ganzen Bauteils; Relief und Rauheit aus der Helligkeit GESCHÄTZT. ')
                    + ('Materialfotos: ' + ', '.join(u[1] for u in used) + '. Bezogen über den Spiegel github.com/tordanik/OSM2World-default-style (CC0-1.0, COPYING.txt).' if used else 'Vollständig erzeugt.'),
            'files': files, 'meta': {'layer': layer, 'tint': tint},
        })
        print(f'{layer:2d} {id_:14s} {sum(f["bytes"] for f in files.values()) // 1024:5d} KB')
    json.dump({'area': 'facade', 'items': items}, open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # Übersicht zum Ansehen (nicht Teil der App)
    if len(sys.argv) > 3:
        sheet = Image.new('RGB', (5 * 260, 4 * 260), (200, 60, 200))
        for i, it in enumerate(items):
            im = np.asarray(Image.open(os.path.join(OUT, it['files']['color256']['path'])).convert('RGB')).astype(np.float32)
            k = np.asarray(Image.open(os.path.join(OUT, it['files']['nm256']['path'])).convert('RGB')).astype(np.float32)[..., 2:3] / 255
            view = im * k + im / 255 * np.array([70, 110, 160], np.float32) * (1 - k)      # Glas: Himmelsblau mal Rahmenschatten
            sheet.paste(Image.fromarray(view.astype(np.uint8)), ((i % 5) * 260, (i // 5) * 260))
        sheet.save(sys.argv[3], quality=88)


main()
