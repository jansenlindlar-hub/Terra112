#!/usr/bin/env python3
"""Packt die Oberflächen, Möbel und Statuen der Unterwelt für die App (assets/library/unten).

  packen.py <Quellen> <App-Ordner>

Quellen ist ein Ordner mit: osm/<Name>/ (OSM2World-default-style, textures/cc0textures), enviro/ (npm aframe-enviropacks, asset/),
fitout/ (npm fitout-assets, models/), scan/ (gkjohnson/3d-demo-data, models/threedscans), gltf/ (glTF-Sample-Assets, *.glb).
Alles wird nur als Daten gelesen. Braucht numpy, scipy, opencv, Pillow und das übersetzte Werkzeug verringern (verringern.c).

Ergebnis je Oberfläche drei Bilder: c (Farbe) · f (Normale x, y in Laufrichtung der Bildzeilen, Rauheit) · h (Höhe, Verdeckung)
und für die Möbel eine Punktdatei (moebel.bin) mit Verzeichnis (moebel.json) samt Bildlagen."""
import json, os, struct, subprocess, sys
import numpy as np, cv2
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import Glb, bytes_von
Q, APP = sys.argv[1], sys.argv[2]; Z = f'{APP}/assets/library/unten'; os.makedirs(Z, exist_ok=True); G = 1024
AC = ('CC0-1.0', 'Lennart Demes (ambientCG)', 'https://ambientcg.com/view?id=%s', 'Bezogen über github.com/tordanik/OSM2World-default-style (textures/cc0textures).')
AE = ('CC0-1.0', 'Lennart Demes (ambientCG)', 'https://ambientcg.com/view?id=%s', 'Bezogen über das npm-Paket aframe-enviropacks 0.10.0.')
PH = lambda wer: ('CC0-1.0', wer, 'https://polyhaven.com/a/%s', 'Bezogen über das npm-Paket aframe-enviropacks 0.10.0.')
def bild(p, grau=False):
    m = cv2.imread(p, cv2.IMREAD_GRAYSCALE if grau else cv2.IMREAD_COLOR); assert m is not None, p
    return m
def auf(m, g=G): return m if m.shape[0] == g and m.shape[1] == g else cv2.resize(m, (g, g), interpolation=cv2.INTER_AREA if m.shape[0] > g else cv2.INTER_CUBIC)
def web(n, m, q): cv2.imwrite(f'{Z}/{n}.webp', m, [cv2.IMWRITE_WEBP_QUALITY, q]); return {'path': f'{n}.webp', 'bytes': os.path.getsize(f'{Z}/{n}.webp'), 'width': m.shape[1], 'height': m.shape[0]}
def rauschen(g, f, seed, okt=5):
    r = np.random.default_rng(seed); s = np.zeros((g, g), np.float32); a = 1.0
    for k in range(okt):
        n = f * 2 ** k; b = r.random((n, n)).astype(np.float32); b = np.pad(b, 3, mode='wrap'); u = cv2.resize(b, None, fx=g / n, fy=g / n, interpolation=cv2.INTER_CUBIC); o = int(3 * g / n); s += a * u[o:o + g, o:o + g]; a *= 0.5
    s -= s.min(); return s / s.max()
def norm_aus(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(gx * gx + gy * gy + 1); return np.stack([-gx / l, -gy / l], -1)
items = []
def lage(id, titel, c, n=None, rau=None, h=None, ao=None, lic=AC, name='', gl=None, weite=2.0, satt=1.0, hell=1.0, ton=None, rk=(1.0, 0.0), nk=1.0, art='material'):
    """c: Farbe (BGR), n: Normalenbild (BGR) oder Feld (x, y), rau, h, ao: Graubilder 0…255"""
    c = auf(c).astype(np.float32) / 255; g = c.mean(-1, keepdims=True); c = np.clip((g + (c - g) * satt) * hell, 0, 1); c = c * np.array(ton[::-1], np.float32) if ton is not None else c
    if n is not None and n.ndim == 3 and n.shape[-1] == 3:
        m = auf(n).astype(np.float32) / 127.5 - 1; x, y = m[..., 2], m[..., 1]
        if gl is None:                                                 # Zeigt Grün nach oben (OpenGL) oder nach unten (DirectX)? Die Höhe verrät es
            q = auf(h if h is not None else cv2.cvtColor(n, cv2.COLOR_BGR2GRAY)).astype(np.float32); q = cv2.GaussianBlur(q, (0, 0), 2); gy = np.roll(q, -1, 0) - np.roll(q, 1, 0); k = np.corrcoef(gy.ravel(), cv2.GaussianBlur(y, (0, 0), 2).ravel())[0, 1]; gl = k > 0; print(f'   {id}: Grün {"OpenGL" if gl else "DirectX"} (Zusammenhang {k:.2f})')
        xy = np.stack([x, -y if gl else y], -1)
    else: xy = n
    xy = np.clip(xy * nk, -1, 1); r = np.full((G, G), 0.8, np.float32) if rau is None else auf(rau).astype(np.float32) / 255; r = np.clip(r * rk[0] + rk[1], 0.04, 1); H = auf(h).astype(np.float32) / 255 if h is not None else cv2.GaussianBlur(c.mean(-1), (0, 0), 1.5); lo, hi = np.percentile(H, [0.5, 99.5]); H = np.clip((H - lo) / max(1e-3, hi - lo), 0, 1)
    A = auf(ao).astype(np.float32) / 255 if ao is not None else np.ones((G, G), np.float32); tief = np.clip(0.5 + (H - cv2.GaussianBlur(H, (0, 0), 9, borderType=cv2.BORDER_WRAP if False else cv2.BORDER_REFLECT)) * 1.6, 0, 1); A = np.clip(A * (0.35 + 0.65 * np.clip(tief * 1.9, 0, 1)), 0, 1)
    f = np.stack([r, xy[..., 1] * 0.5 + 0.5, xy[..., 0] * 0.5 + 0.5], -1); e = np.stack([np.zeros_like(H), A, H], -1); B = lambda m: np.round(np.clip(m, 0, 1) * 255).astype(np.uint8)
    li, wer, q, note = lic; items.append({'id': id, 'kind': art, 'title': titel, 'license': li, 'author': wer, 'source': q % name if '%s' in q else q, 'files': {'c': web(f'{id}-c', B(c), 86), 'f': web(f'{id}-f', B(f), 90), 'h': web(f'{id}-h', cv2.resize(B(e), (512, 512), interpolation=cv2.INTER_AREA), 88)}, 'note': note, 'meta': {'lage': len([i for i in items if i['kind'] == 'material']), 'weite': weite}}); print(id, 'fertig')
O = lambda m, k: f'{Q}/osm/{m}/{m}_{k}.jpg'; E = lambda p: f'{Q}/enviro/{p}'
def osm(id, titel, m, **k):
    orm = O(m, 'ORM'); d = O(m, 'Displacement'); a = r = None
    if os.path.exists(orm): b = bild(orm); a, r = b[..., 2], b[..., 1]
    lage(id, titel, bild(O(m, 'Color')), bild(O(m, 'Normal')), r, bild(d, True) if os.path.exists(d) else None, a, name=m, **k)
osm('fels', 'Fels, dunkel und zerklüftet (Rock 034)', 'Rock034', satt=0.45, hell=1.5, weite=2.6, nk=1.25)
osm('fels2', 'Fels, brüchig (Rocks 008)', 'Rocks008', satt=0.5, hell=0.95, weite=2.2, nk=1.15)
lage('wurzel', 'Rinde, verwachsen (bark_brown_02)', bild(E('bark_brown_02_2k_jpg/bark_brown_02_diff_2k.jpg')), bild(E('bark_brown_02_2k_jpg/bark_brown_02_nor_2k.jpg')), bild(E('bark_brown_02_2k_jpg/bark_brown_02_rough_2k.jpg'), True), bild(E('bark_brown_02_2k_jpg/bark_brown_02_disp_2k.jpg'), True), bild(E('bark_brown_02_2k_jpg/bark_brown_02_ao_2k.jpg'), True), PH('Rob Tuytel (Poly Haven)'), 'bark_brown_02', satt=0.3, weite=2.0, nk=1.2)
lage('erde', 'Erde mit Steinchen (forrest_ground_03)', bild(E('forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k.jpg')), bild(E('forrest_ground_03_2k_jpg/forrest_ground_03_nor_2k.jpg')), bild(E('forrest_ground_03_2k_jpg/forrest_ground_03_rough_2k.jpg'), True), None, bild(E('forrest_ground_03_2k_jpg/forrest_ground_03_AO_2k.jpg'), True), PH('Rob Tuytel (Poly Haven)'), 'forrest_ground_03', satt=0.6, hell=0.72, weite=2.2, nk=1.5, gl=True)
osm('quader', 'Mauer aus großen Quadern (Bricks 008)', 'Bricks008', satt=0.6, hell=0.85, weite=2.6, nk=1.15)
osm('ziegel', 'Ziegelmauer (Bricks 029)', 'Bricks029', satt=0.62, hell=0.62, weite=1.7, nk=1.1)
osm('putz', 'Putz, alt (Plaster 002)', 'Plaster002', satt=0.8, hell=0.8, weite=2.4, nk=1.5)
P = 'WoodFloor041_2K-JPG/WoodFloor041_2K_'; lage('dielen', 'Alte Dielen (Wood Floor 041)', bild(E(P + 'Color.jpg')), bild(E(P + 'Normal.jpg')), bild(E(P + 'Roughness.jpg'), True), None, bild(E(P + 'AmbientOcclusion.jpg'), True), AE, 'WoodFloor041', satt=0.8, hell=0.86, weite=2.5, rk=(0.82, -0.06), gl=True, nk=1.2)
P = 'brown_planks_04_2k_jpg/brown_planks_04_'; lage('bretter', 'Verwitterte Bretter (brown_planks_04)', bild(E(P + 'diff_2k.jpg')), bild(E(P + 'nor_2k.jpg')), bild(E(P + 'rough_2k.jpg'), True), None, bild(E(P + 'ao_2k.jpg'), True), PH('Rob Tuytel (Poly Haven)'), 'brown_planks_04', satt=0.7, hell=0.62, weite=1.8, gl=True)
P = 'Wood027_2K-JPG/Wood027_2K_'; lage('holz', 'Dunkles Holz, poliert (Wood 027)', bild(E(P + 'Color.jpg')), bild(E(P + 'Normal.jpg')), bild(E(P + 'Roughness.jpg'), True), None, None, AE, 'Wood027', weite=1.4, hell=1.05, gl=True, nk=1.3)
osm('fliesen', 'Fliesen (Tiles 036)', 'Tiles036', hell=0.82, weite=1.5)
osm('marmor', 'Marmor (Marble 001)', 'Marble001', hell=0.72, weite=1.8)
P = 'Fabric026_2K-JPG/Fabric026_2K_'; c = bild(E(P + 'Color.jpg')); c = cv2.cvtColor(cv2.cvtColor(c, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR); lage('stoff', 'Schwerer Stoff (Fabric 026)', c, bild(E(P + 'Normal.jpg')), bild(E(P + 'Roughness.jpg'), True), None, None, AE, 'Fabric026', hell=1.7, weite=0.5, gl=True)
osm('eisen', 'Eisen, narbig (Metal 002)', 'Metal002', hell=0.7, satt=0.5, weite=1.6, nk=1.3)
# Rost: aus dem Eisen und Rauschen gemischt (eigene Rechnung)
r1 = rauschen(G, 5, 1, 7); r2 = rauschen(G, 24, 2, 5); ro = np.clip((r1 * 0.75 + r2 * 0.35 - 0.42) * 4.2, 0, 1)[..., None]; ei = auf(bild(O('Metal002', 'Color'))).astype(np.float32) / 255 * 0.42; ko = rauschen(G, 90, 3, 3)[..., None]; rc = np.array([0.07, 0.17, 0.36], np.float32) * (0.45 + 0.8 * ko) + np.array([0.0, 0.02, 0.06], np.float32) * r2[..., None]; C = ei * (1 - ro) + rc * ro; H = (0.4 + 0.35 * ro[..., 0] * ko[..., 0] + 0.2 * ro[..., 0]); lage('rost', 'Rost auf Eisen', C * 255, norm_aus(cv2.GaussianBlur(H, (0, 0), 0.8), 9.0), (0.36 + 0.5 * ro[..., 0]) * 255, H * 255, None, ('CC0-1.0', 'Lennart Demes (ambientCG) · Rost gerechnet', 'https://ambientcg.com/view?id=Metal002', 'Grundbild von ambientCG, Rostschicht von tools/unten/packen.py gerechnet.'), weite=1.5)
# Tapete: Damast aus gespiegelten Tintenklecksen in Spitzovalen. Wer lange hinsieht, findet Gesichter darin (eigene Rechnung)
g = 1024; y, x = np.mgrid[0:g, 0:g].astype(np.float32) / g; HI = 2048
def glatt(f, seed, okt=4): return cv2.resize(rauschen(512, f, seed, okt), (HI, HI), interpolation=cv2.INTER_CUBIC)
n1, n2, n3_, n4 = glatt(6, 23), glatt(11, 24), glatt(4, 25, 3), glatt(20, 26, 3)
def hol(m, u, v): a, b = np.abs(((u * 0.5) % 1) * 2 - 1), np.abs(((v * 0.5) % 1) * 2 - 1); return cv2.remap(m, (a * (HI - 1)).astype(np.float32), (b * (HI - 1)).astype(np.float32), cv2.INTER_LINEAR)
def oval(ox, oy):
    u = np.abs(((x * 2 + ox) % 1) - 0.5); v = ((y + oy) % 1) - 0.5; w = 0.25 - 0.25 * np.cos(np.pi * np.clip(1 - 2 * np.abs(v), 0, 1)); innen = np.clip((w - 0.03 - u) / 0.06, 0, 1); vv = v * 0.9; wu = u + 0.06 * (hol(n3_, u * 0.7 + 0.1, vv * 0.7 + 0.2) - 0.5); wv = vv + 0.07 * (hol(n3_, u * 0.7 + 0.6, vv * 0.7 + 0.7) - 0.5)
    q = hol(n1, wu * 1.1 + 0.31, wv * 0.9 + 0.13) * 0.7 + hol(n2, wu * 1.3 + 0.2, wv * 1.2 + 0.3) * 0.4 + 0.16 * np.exp(-(u / 0.045) ** 2) - 0.25 * (1 - innen); kle = np.clip((q - 0.575) / 0.016, 0, 1) * np.clip(innen * 3, 0, 1); adern = np.clip((0.013 - np.abs(hol(n2, wu * 1.5 + 0.4, wv * 1.5 + 0.5) - 0.5)) / 0.008, 0, 1) * np.clip((q - 0.46) / 0.05, 0, 1) * (1 - kle) * np.clip(innen * 3, 0, 1); loch = np.clip((hol(n4, wu * 1.4 + 0.1, wv * 1.4 + 0.4) - 0.62) / 0.025, 0, 1) * kle
    lin = np.clip(1 - np.abs(np.abs(u - w) / 1.15 - 0.007) / 0.0035, 0, 1); perl = np.clip((0.0085 - np.hypot(np.abs(u - w + 0.03) / 1.6, (((v * 34) + 0.5) % 1 - 0.5) / 34)) / 0.003, 0, 1) * (np.abs(v) < 0.46); return np.clip(np.maximum.reduce([kle * (1 - 0.85 * loch), adern * 0.85, lin, perl * 0.8]), 0, 1)
M = np.maximum(oval(0, 0), oval(0.5, 0.5)); M = cv2.GaussianBlur(M, (0, 0), 0.7); pap = rauschen(g, 40, 5, 4); fein_ = rauschen(g, 256, 6, 2); C = np.repeat((0.56 + 0.06 * (pap - 0.5) - 0.16 * M + 0.05 * (fein_ - 0.5))[..., None], 3, 2); H = 0.4 + 0.42 * M + 0.08 * fein_; lage('tapete', 'Tapete, geprägt', C * 255, norm_aus(cv2.GaussianBlur(H, (0, 0), 0.9), 4.0), (0.66 + 0.28 * M) * 255, H * 255, None, ('Eigen', 'TERRA', 'tools/unten/packen.py', 'Eigenes Muster, vollständig gerechnet.'), weite=0.78)

# ── Möbel ──
F = json.load(open(f'{Q}/fitout/library.json'))['assets']; F = {os.path.basename(a['files']['full']['path'])[:-3]: a for a in F.values()}
MB = 512; Lc, Lf, namen = [], [], []; V, I, D = [], [], {}
def bl(im, g=MB): return cv2.resize(np.asarray(im.convert('RGB'))[..., ::-1], (g, g), interpolation=cv2.INTER_AREA)
def lagen(gl, mt, name, hell=1.0, satt=1.0):
    m = gl.j['materials'][mt]; p = m.get('pbrMetallicRoughness', {}); c = bl(gl.bild(p['baseColorTexture']['index'])).astype(np.float32) / 255 if 'baseColorTexture' in p else np.ones((MB, MB, 3), np.float32) * np.array(p.get('baseColorFactor', [1, 1, 1, 1])[:3], np.float32) ** 0.4545; q = c.mean(-1, keepdims=True); c = np.clip((q + (c - q) * satt) * hell, 0, 1); n = bl(gl.bild(m['normalTexture']['index'])).astype(np.float32) / 255 if 'normalTexture' in m else np.ones((MB, MB, 3), np.float32) * 0.5; o = bl(gl.bild(p['metallicRoughnessTexture']['index'])).astype(np.float32) / 255 if 'metallicRoughnessTexture' in p else np.stack([np.zeros((MB, MB)), np.full((MB, MB), p.get('roughnessFactor', 0.6)), np.ones((MB, MB))], -1).astype(np.float32); r = o[..., 1] * p.get('roughnessFactor', 1); mt_ = o[..., 0] * p.get('metallicFactor', 1); ao = o[..., 2]; ao = ao if ao.std() > 0.02 else np.ones_like(ao); B = lambda z: np.round(np.clip(z, 0, 1) * 255).astype(np.uint8); Lc.append(np.concatenate([B(c), B(ao)[..., None]], -1)); Lf.append(np.stack([B(r), 255 - B(n[..., 1]), B(n[..., 2]), B(mt_)], -1)); namen.append(name); return len(Lc) - 1
def rein(name, P, N, U, L, T, masse=None):
    P = np.asarray(P, np.float64); lo, hi = P.min(0), P.max(0); s = np.maximum(1e-6, hi - lo); ul, uh = U.min(0), U.max(0); us = np.maximum(1e-6, uh - ul); nv = len(P); v = np.zeros(nv, np.dtype([('p', '<u2', 3), ('n', 'i1', 3), ('l', 'u1'), ('u', '<u2', 2), ('x', '<u2')])); v['p'] = np.round((P - lo) / s * 65535); v['n'] = np.round(np.clip(N, -1, 1) * 127); v['l'] = L; v['u'] = np.round((U - ul) / us * 65535); assert nv < 65536, name
    D[name] = {'v': sum(len(a) for a in V), 'nv': nv, 'i': sum(a.size for a in I), 'ni': int(T.size), 'lo': [round(float(q), 4) for q in lo], 's': [round(float(q), 4) for q in s], 'ul': [round(float(q), 5) for q in ul], 'us': [round(float(q), 5) for q in us]}; V.append(v); I.append(T.astype('<u2').reshape(-1)); print('  ', name, nv, 'Punkte', T.size // 3, 'Dreiecke', 'Maße', np.round(s, 2))
BILD, GLUT, GLAS = 254, 253, 252
def moebel(name, datei, was, titel, lite=True, weg=(), sonder={}, hell=1.0, satt=1.0, faktor=1.0, eigen=None, ziel=0, um=False):
    q = f'{Q}/fitout/models/{datei}{"-lite" if lite else ""}.js' if eigen is None else f'{Q}/gltf/{datei}.glb'; voll = Glb(bytes_von(f'{Q}/fitout/models/{datei}.js' if eigen is None else q)); g = Glb(bytes_von(q)); la = {}; Ps, Ns, Us, Ls, Ts, o = [], [], [], [], [], 0
    for P, N, U, T, mt in g.teile():
        mn = g.j['materials'][mt].get('name', ''); 
        if any(w in mn for w in weg): continue
        s = next((v for k, v in sonder.items() if k in mn), None)
        if s is None:
            if mt not in la: la[mt] = lagen(voll, mt, f'{name}/{mn}', hell, satt)
            s = la[mt]
        Ps.append(P * faktor); Ns.append(N); Us.append(U); Ls.append(np.full(len(P), s, np.uint8)); Ts.append(T + o); o += len(P)
    if ziel:
        neu = [[], [], [], [], []]; o2 = 0
        for P_, N_, U_, L_, T_ in zip(Ps, Ns, Us, Ls, [t - b for t, b in zip(Ts, np.cumsum([0] + [len(q) for q in Ps[:-1]]))]):
            z = max(60, int(ziel * len(T_) / sum(len(t) for t in Ts))); X = np.concatenate([P_, U_], 1).astype(np.float32); open('/tmp/_ein.bin', 'wb').write(struct.pack('<II', len(X), len(T_)) + X.tobytes() + T_.astype(np.uint32).tobytes()); subprocess.run([os.environ.get('VERRINGERN', '/tmp/verringern'), '/tmp/_ein.bin', '/tmp/_aus.bin', str(z), 'uv'], check=True, capture_output=True); b = open('/tmp/_aus.bin', 'rb').read(); m_, d_ = struct.unpack('<II', b[:8]); Y = np.frombuffer(b[8:8 + m_ * 20], np.float32).reshape(-1, 5); K_ = np.frombuffer(b[8 + m_ * 20:], np.uint32).reshape(-1, 3).astype(np.int64); j = cKDTree(X).query(Y)[1]; neu[0].append(Y[:, :3].astype(np.float64)); neu[1].append(N_[j]); neu[2].append(Y[:, 3:].astype(np.float64)); neu[3].append(L_[j]); neu[4].append(K_ + o2); o2 += m_
        Ps, Ns, Us, Ls, Ts = neu
    P = np.concatenate(Ps); m = P.mean(0); P[:, [0, 2]] -= (P.max(0) + P.min(0))[[0, 2]] / 2; P[:, 1] -= P[:, 1].min(); Ng = np.concatenate(Ns)
    if um: P[:, [0, 2]] *= -1; Ng = Ng * np.array([-1, 1, -1])           # Vorderseite zeigt nach +z
    rein(name, P, Ng, np.concatenate(Us), np.concatenate(Ls), np.concatenate(Ts))
    if eigen is None: a = F[datei]['licence'] if 'licence' in F[datei] else F[datei]['license']; items.append({'id': name, 'kind': 'model', 'title': titel, 'license': a['spdx'], 'author': ', '.join(a['authors']) + ' (Poly Haven)', 'source': a['source'], 'files': {}, 'note': 'Bezogen über das npm-Paket fitout-assets 1.2.0; Netz und Bilder verkleinert (tools/unten/packen.py).', 'meta': {}})
    else: items.append({'id': name, 'kind': 'model', 'title': titel, 'license': 'CC0-1.0', 'author': eigen, 'source': f'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/{datei}', 'files': {}, 'note': 'Netz und Bilder verkleinert (tools/unten/packen.py).', 'meta': {}})
moebel('sessel', 'chair.arm-classic', 'sitz', 'Sessel, geschnitzt', um=True, lite=False, hell=0.7, satt=0.8)
moebel('stuhl', 'chair.dining', 'sitz', 'Stuhl, dunkel', um=True)
moebel('schulstuhl', 'chair.shell-stacking', 'sitz', 'Schulstuhl', um=True, hell=0.7, satt=0.6)
moebel('ohrensessel', 'chair.lounge-midcentury', 'sitz', 'Lesesessel', um=True, hell=0.65, satt=0.7)
moebel('sofa', 'sofa.two-seat', 'sitz', 'Sofa, Leder und Schnitzwerk', um=True, lite=False)
moebel('sofa2', 'sofa.three-seat', 'sitz', 'Sofa mit Fransen', um=True, weg=('fringe',), hell=0.9)
moebel('truhenbank', 'bench.painted', 'sitz', 'Bemalte Bank', lite=False, hell=0.8)
moebel('hocker', 'stool.bar-metal', 'sitz', 'Hocker, rostig', um=True)
moebel('polster', 'ottoman.round', 'sitz', 'Polsterhocker')
moebel('tisch', 'table.cafe-round', 'tisch', 'Runder Tisch', lite=False)
moebel('werktisch', 'table.coffee-industrial', 'tisch', 'Werktisch, Stahl und Holz', ziel=5200)
moebel('marmortisch', 'table.coffee-round', 'tisch', 'Tisch mit Marmorplatte')
moebel('stehtisch', 'table.side-tall', 'tisch', 'Beistelltisch, hoch')
moebel('nachttisch', 'table.side-low', 'tisch', 'Nachttisch', hell=0.55, satt=0.8)
moebel('anrichte', 'cabinet.wood-modern', 'schrank', 'Anrichte', hell=0.9, ziel=6000)
moebel('regal', 'shelf.steel-frame', 'schrank', 'Regal, Stahl und Holz', hell=0.6, satt=0.7)
moebel('schubregal', 'shelf.steel-modern', 'schrank', 'Regal mit Schubladen')
moebel('vitrine', 'shelf.display-oak', 'schrank', 'Offenes Regal', lite=False, hell=0.5, satt=0.75)
moebel('vase', 'decor.vase-brass', 'klein', 'Messingvase', hell=0.7)
moebel('krug', 'decor.vase-ceramic', 'klein', 'Vase, Keramik', hell=0.52)
moebel('flasche', 'decor.vase-tall', 'klein', 'Vase, schlank', hell=0.5)
moebel('kuebel', 'planter.box-low', 'klein', 'Pflanzkasten, leer')
moebel('haengelampe', 'light.pendant-industrial', 'lampe', 'Fabriklampe', sonder={'glass': GLUT})
moebel('kugellampe', 'light.pendant-modern', 'lampe', 'Kugellampe', sonder={'globe': GLUT}, hell=0.8)
moebel('bild_quer', 'art.frame-landscape', 'bild', 'Bilderrahmen, quer', um=True, weg=('glass',), sonder={'artwork': BILD})
moebel('bild_hoch', 'art.frame-portrait', 'bild', 'Bilderrahmen, hoch', um=True, weg=('glass',), sonder={'artwork': BILD})
moebel('bild_oval', 'art.frame-small', 'bild', 'Bilderrahmen, oval', um=True, weg=('glass',), sonder={'artwork': BILD})
moebel('laterne', 'Lantern', 'lampe', 'Laterne am Mast', lite=False, faktor=0.12, eigen='Microsoft; Frank Galligan')
moebel('kamera', 'AntiqueCamera', 'klein', 'Alte Plattenkamera auf Stativ', ziel=7500, lite=False, faktor=0.24, eigen='UX3D, Maximilian Kamps')
moebel('korsett', 'Corset', 'klein', 'Schneiderbüste', ziel=9000, lite=False, faktor=13.0, eigen='UX3D')
# Statuen: Scans aus Museen, stark verringert, mit den Normalen des Originals
SC = 'All scans can be downloaded and used without copyright restrictions (threedscans.com). Bezogen über github.com/gkjohnson/3d-demo-data; verringert mit tools/unten/verringern.c.'
def statue(name, datei, titel, ziel, hoehe, dreh=None):
    g = Glb(bytes_von(f'{Q}/scan/{datei}.glb')); T = g.teile(); P = np.concatenate([t[0] for t in T]).astype(np.float64); J = []; o = 0
    for t in T: J.append(t[3] + o); o += len(t[0])
    J = np.concatenate(J).astype(np.uint32)
    if dreh is not None: P = P @ np.array(dreh, float).T
    P -= P.min(0); P /= P[:, 1].max() if hoehe > 0 else P.max(); P *= abs(hoehe); P[:, [0, 2]] -= P[:, [0, 2]].max(0) / 2; P = P.astype(np.float32); open('/tmp/_ein.bin', 'wb').write(struct.pack('<II', len(P), len(J)) + P.tobytes() + J.tobytes()); subprocess.run([os.environ.get('VERRINGERN', '/tmp/verringern'), '/tmp/_ein.bin', '/tmp/_aus.bin', str(ziel)], check=True, capture_output=True); b = open('/tmp/_aus.bin', 'rb').read(); m, d = struct.unpack('<II', b[:8]); R = np.frombuffer(b[8:8 + m * 12], np.float32).reshape(-1, 3); K = np.frombuffer(b[8 + m * 12:], np.uint32).reshape(-1, 3)
    n = np.cross(P[J[:, 1]] - P[J[:, 0]], P[J[:, 2]] - P[J[:, 0]]); N = np.zeros_like(P); [np.add.at(N, J[:, k], n) for k in range(3)]; N /= np.maximum(1e-12, np.linalg.norm(N, axis=1, keepdims=True)); w, idx = cKDTree(P).query(R, k=5); M = N[idx].mean(1); M /= np.maximum(1e-9, np.linalg.norm(M, axis=1, keepdims=True)); rein(name, R, M, R[:, :2] * 0, np.full(m, 255, np.uint8), K); items.append({'id': name, 'kind': 'model', 'title': titel, 'license': 'frei', 'author': 'Oliver Laric (Three D Scans)', 'source': 'https://threedscans.com/', 'files': {}, 'note': SC, 'meta': {}})
statue('totentanz', 'Le_Transi_De_Rene_De_Chalon', 'Ligier Richier: Le Transi de René de Chalon (um 1550), Abguss', 15000, 2.5)
statue('verhuellte', 'Hosmer', 'Statue aus der Sammlung „Hosmer“', 11000, 2.1, [[-1, 0, 0], [0, 0, 1], [0, 1, 0]])
statue('drache', 'Dragon_1', 'Drachenfigur', 8000, -1.5, [[1, 0, 0], [0, 0, 1], [0, -1, 0]])
statue('krabbe', 'Crab', 'Taschenkrebs', 6000, -1.6, [[1, 0, 0], [0, 0, 1], [0, -1, 0]])
statue('spinnenkrabbe', 'Elbow_Crab', 'Spinnenkrabbe', 9000, -2.4, [[1, 0, 0], [0, 0, 1], [0, -1, 0]])
v = np.concatenate(V); i = np.concatenate(I); open(f'{Z}/moebel.bin', 'wb').write(v.tobytes() + i.tobytes()); json.dump({'punkt': v.dtype.itemsize, 'punkte': len(v), 'zahlen': len(i), 'lagen': namen, 'modelle': D}, open(f'{Z}/moebel.json', 'w'), separators=(',', ':'))
# Alle Bildlagen in ein Blatt: 6 × n Felder zu 512
n = len(Lc); z = (n + 5) // 6; A = np.zeros((z * MB, 6 * MB, 3), np.uint8); B_ = A.copy(); C_ = A.copy()
for k in range(n):
    y0, x0 = (k // 6) * MB, (k % 6) * MB; A[y0:y0 + MB, x0:x0 + MB] = Lc[k][..., :3]; B_[y0:y0 + MB, x0:x0 + MB] = Lf[k][..., :3]; C_[y0:y0 + MB, x0:x0 + MB, 1] = Lc[k][..., 3]; C_[y0:y0 + MB, x0:x0 + MB, 2] = Lf[k][..., 3]
items.insert(16, {'id': 'moebel', 'kind': 'pack', 'title': 'Möbel und Statuen der Unterwelt (Paket)', 'license': 'CC0-1.0', 'author': 'siehe die einzelnen Einträge', 'source': 'tools/unten/packen.py', 'files': {'netz': {'path': 'moebel.bin', 'bytes': os.path.getsize(f'{Z}/moebel.bin')}, 'liste': {'path': 'moebel.json', 'bytes': os.path.getsize(f'{Z}/moebel.json')}, 'c': web('moebel-c', A, 84), 'f': web('moebel-f', B_, 88), 'h': web('moebel-h', cv2.resize(C_, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA), 86)}, 'note': '', 'meta': {'lagen': n, 'spalten': 6}})
json.dump({'area': 'unten', 'items': items}, open(f'{Z}/manifest.json', 'w'), ensure_ascii=False, indent=1); print('Lagen', n, 'Punkte', len(v), 'Dreiecke', len(i) // 3); os.system(f'du -sh {Z}')
