"""Setzt eine MakeHuman-Figur (raw.npz/raw.json aus mh_build.py) auf das TERRA-Skelett (Rocketbox-Biped).

Aufruf:  python3 -I rerig.py <rohdaten-ordner> <referenz.glb> <ausgabe-ordner> <figur-id>

Das Skelett behält Namen, Reihenfolge und lokale Achsen des Biped – alle Aufnahmen, Haltungen, Lidschlag und
die Jetpack-Vermessung laufen unverändert. Nur die Gelenke rücken an die Stellen der neuen Figur; wo die
Bind-Pose anders steht (Arme, Beine, Hände, Füße), gleicht eine Drehung je Knochen das aus.
"""
import sys, os, json, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from scipy.spatial import cKDTree
from glbio import read_glb, world_matrices, mat_to_quat

raw, ref, out, fid = sys.argv[1:5]
os.makedirs(out, exist_ok=True)
meta = json.load(open(os.path.join(raw, 'raw.json'))); D = np.load(os.path.join(raw, 'raw.npz')); cfg = meta['config']
MHB = meta['bones']
conv = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1).astype(np.float64)   # Blender (Z oben, Blick −Y) → TERRA (+Y oben, +Z vorn)
hip_raw = (conv(np.array(MHB['upperleg01.L']['head'])) + conv(np.array(MHB['upperleg01.R']['head']))) / 2
S = 0.927 / hip_raw[1]                                                                  # Hüfthöhe wie die Aufnahmen
head = lambda n: conv(np.array(MHB[n]['head'])) * S
tail = lambda n: conv(np.array(MHB[n]['tail'])) * S
unit = lambda v: v / (np.linalg.norm(v) + 1e-12)

# ───────────────────────────────────────────────────────── Referenzskelett ──
js, bin_ = read_glb(ref)
Wm, parent = world_matrices(js)
NB = 81
names = [js['nodes'][i]['name'] for i in range(NB)]
idx = {n: i for i, n in enumerate(names)}
assert js['skins'][0]['joints'] == list(range(NB))
Jrb = np.array([Wm[i][:3, 3] for i in range(NB)]); Rrb = np.array([Wm[i][:3, :3] for i in range(NB)])

# ───────────────────────────────────────────────────────── Gelenke der Figur ──
J = {}
hip = hip_raw * S; hip[0] = 0
J['Bip01'] = hip; J['Bip01_Pelvis'] = hip
J['Bip01_Spine'] = head('spine04'); J['Bip01_Spine1'] = head('spine02'); J['Bip01_Spine2'] = head('spine01')
J['Bip01_Neck'] = head('neck01'); J['Bip01_Head'] = head('neck03')
FTIP = {}
for s in 'LR':
    e = '.' + s
    J[f'Bip01_{s}_Thigh'] = head('upperleg01' + e); J[f'Bip01_{s}_Calf'] = head('lowerleg01' + e); J[f'Bip01_{s}_Foot'] = head('foot' + e)
    J[f'Bip01_{s}_Toe0'] = (head('toe1-1' + e) + head('toe3-1' + e) + head('toe5-1' + e)) / 3
    J[f'Bip01_{s}_Clavicle'] = head('clavicle' + e); J[f'Bip01_{s}_UpperArm'] = head('upperarm01' + e)
    J[f'Bip01_{s}_Forearm'] = head('lowerarm01' + e); J[f'Bip01_{s}_Hand'] = head('wrist' + e)
    for k in range(5):
        for j in range(3):
            J[f'Bip01_{s}_Finger{k}' + ('' if j == 0 else str(j))] = head(f'finger{k + 1}-{j + 1}{e}')
        FTIP[f'Bip01_{s}_Finger{k}2'] = tail(f'finger{k + 1}-3{e}')
    J[f'Bip01_{s}Eye'] = head('eye' + e); J[f'Bip01_{s}EyeBlinkTop'] = tail('orbicularis03' + e)
for n in names:                                   # übrige Gesichtsknochen: Lage wie im Biped, relativ zum Kopf
    if n not in J: J[n] = J['Bip01_Head'] + (Jrb[idx[n]] - Jrb[idx['Bip01_Head']])
Jn = np.array([J[n] for n in names])

# ───────────────────────────────────────────────────────── Ausgleichsdrehungen ──
def arc(a, b):
    a = unit(a); b = unit(b); v = np.cross(a, b); c = float(a @ b); s2 = float(v @ v)
    if s2 < 1e-12: return np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K * ((1 - c) / s2)
def frame(d, across):
    x = unit(d); z = unit(np.cross(x, across)); y = np.cross(z, x)
    return np.stack([x, y, z], 1)
def yaw(a, b):
    ang = np.arctan2(b[0], b[2]) - np.arctan2(a[0], a[2]); c, s_ = np.cos(ang), np.sin(ang)
    return np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]])
A = {n: np.eye(3) for n in names}
report = {}
for s in 'LR':
    b = lambda k: f'Bip01_{s}_{k}'
    for a_, c_ in (('UpperArm', 'Forearm'), ('Forearm', 'Hand'), ('Thigh', 'Calf'), ('Calf', 'Foot')):
        A[b(a_)] = arc(Jrb[idx[b(c_)]] - Jrb[idx[b(a_)]], J[b(c_)] - J[b(a_)])
    # Hand: ganze Lage (Richtung zum Mittelfinger + Querachse Zeige- → kleiner Finger), damit die Handflächen stimmen
    Frb = frame(Jrb[idx[b('Finger2')]] - Jrb[idx[b('Hand')]], Jrb[idx[b('Finger1')]] - Jrb[idx[b('Finger4')]])
    Fmh = frame(J[b('Finger2')] - J[b('Hand')], J[b('Finger1')] - J[b('Finger4')])
    A[b('Hand')] = Fmh @ Frb.T
    tw = A[b('Forearm')].T @ A[b('Hand')]
    report[f'Handdrehung {s}'] = round(float(np.degrees(np.arccos(np.clip((np.trace(tw) - 1) / 2, -1, 1)))), 1)
    for k in range(5):
        prev = A[b('Hand')]
        chain = [b(f'Finger{k}'), b(f'Finger{k}1'), b(f'Finger{k}2')]
        for i, n in enumerate(chain):
            drb = Jrb[idx[chain[i + 1]]] - Jrb[idx[n]] if i < 2 else Rrb[idx[n]][:, 0]
            dmh = J[chain[i + 1]] - J[n] if i < 2 else FTIP[n] - J[n]
            prev = arc(prev @ unit(drb), dmh) @ prev
            A[n] = prev
    # Füße: nur um die Hochachse – die Sohle bleibt flach
    A[b('Foot')] = yaw(Jrb[idx[b('Toe0')]] - Jrb[idx[b('Foot')]], J[b('Toe0')] - J[b('Foot')])
    A[b('Toe0')] = A[b('Foot')]
Rb = np.array([A[n] @ Rrb[idx[n]] for n in names])

# ───────────────────────────────────────────────────────── Gewichte umhängen ──
def rb_of(n):
    if n not in MHB: return None
    s = n[-1] if n[-2:] in ('.L', '.R') else ''
    b = n[:-2] if s else n
    if b in ('root', 'spine05', 'pelvis'): return 'Bip01_Pelvis'
    if b in ('spine04', 'spine03'): return 'Bip01_Spine'
    if b == 'spine02': return 'Bip01_Spine1'
    if b in ('spine01', 'breast'): return 'Bip01_Spine2'
    if b in ('neck01', 'neck02'): return 'Bip01_Neck'
    if b in ('clavicle', 'shoulder01'): return f'Bip01_{s}_Clavicle'
    if b.startswith('upperarm'): return f'Bip01_{s}_UpperArm'
    if b.startswith('lowerarm'): return f'Bip01_{s}_Forearm'
    if b == 'wrist' or b.startswith('metacarpal'): return f'Bip01_{s}_Hand'
    m = re.match(r'finger(\d)-(\d)$', b)
    if m: return f'Bip01_{s}_Finger{int(m[1]) - 1}' + ('' if m[2] == '1' else str(int(m[2]) - 1))
    if b.startswith('upperleg'): return f'Bip01_{s}_Thigh'
    if b.startswith('lowerleg'): return f'Bip01_{s}_Calf'
    if b == 'foot': return f'Bip01_{s}_Foot'
    if b.startswith('toe'): return f'Bip01_{s}_Toe0'
    if b == 'eye': return f'Bip01_{s}Eye'
    if b == 'orbicularis03': return f'Bip01_{s}EyeBlinkTop'
    return 'Bip01_Head'

P = {}
for p in meta['parts']:
    k = p['name']
    if p['kind'] == 'teeth': continue                         # der Mund bleibt zu – Zähne wären nie zu sehen
    co = conv(D[k + '/co']) * S; ln = conv(D[k + '/ln'])
    lv = D[k + '/lv']; uv = D[k + '/uv'].astype(np.float64); tl = D[k + '/tl']
    Wd = np.zeros((len(co), NB), np.float32)
    col = np.array([idx[rb_of(g)] if rb_of(g) else -1 for g in p['groups']])
    gc = col[D[k + '/gi']]; ok = gc >= 0
    np.add.at(Wd, (D[k + '/gv'][ok], gc[ok]), D[k + '/gw'][ok])
    empty = Wd.sum(1) < 1e-5
    Wd[empty, idx['Bip01_Head']] = 1
    P[k] = dict(kind=p['kind'], co=co, ln=ln, lv=lv, uv=uv, tl=tl, W=Wd, tex=p['tex'], empty=int(empty.sum()))

# ───────────────────────────────────────────────────────── Haut unter der Kleidung ──
skin = P['skin']
vn = np.zeros_like(skin['co']); np.add.at(vn, skin['lv'], skin['ln']); vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
tris = np.concatenate([p['co'][p['lv'][p['tl']]] for p in P.values() if p['kind'] == 'clothes'])
cent = tris.mean(1); rad = np.linalg.norm(tris - cent[:, None], axis=2).max(1)
tree = cKDTree(cent); R_Q = 0.05 + float(np.percentile(rad, 99))
v0 = tris[:, 0]; e1 = tris[:, 1] - v0; e2 = tris[:, 2] - v0
TMIN, TMAX = -0.009, 0.045
tcl = np.full(len(vn), np.inf)
cand = tree.query_ball_point(skin['co'], R_Q)
for i, c in enumerate(cand):
    if not c: continue
    c = np.asarray(c); o = skin['co'][i]; d = vn[i]
    h = np.cross(d, e2[c]); a = np.einsum('ij,ij->i', e1[c], h); okk = np.abs(a) > 1e-12
    f = np.where(okk, 1 / np.where(okk, a, 1), 0); sv = o - v0[c]
    u = f * np.einsum('ij,ij->i', sv, h); q = np.cross(sv, e1[c]); v = f * (q @ d); t = f * np.einsum('ij,ij->i', e2[c], q)
    hit = okk & (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1 + 1e-4) & (t >= TMIN) & (t <= TMAX)
    if hit.any(): tcl[i] = t[hit].min()
covered = np.isfinite(tcl)
tv = skin['lv'][skin['tl']]                                  # Dreiecke als Punkt-Indizes
removable = covered.copy()
for _ in range(2):                                          # zwei Ringe Rand unter dem Saum stehen lassen
    bad = ~removable[tv].all(1)
    edge = np.zeros(len(vn), bool); edge[tv[bad].ravel()] = True
    removable &= ~edge
keep = ~removable[tv].all(1)
push = np.clip(0.004 - tcl, 0, 0.012); push[~covered] = 0
skin['co'] = skin['co'] - vn * push[:, None]
skin['tl'] = skin['tl'][keep]
report['Haut'] = f"{len(tv)} Dreiecke, davon {int((~keep).sum())} unter Kleidung entfernt, {int((push > 0).sum())} Punkte eingerückt"

# ───────────────────────────────────────────────────────── Texturen ──
def load(path, alpha=False):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None: raise SystemExit('Bild fehlt: ' + str(path))
    if im.dtype != np.uint8: im = (im / 257).astype(np.uint8)
    if im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    a = im[:, :, 3] if im.shape[2] == 4 else np.full(im.shape[:2], 255, np.uint8)
    return (im[:, :, :3], a) if alpha else im[:, :, :3]
def save(name, im, q=90):
    cv2.imwrite(os.path.join(out, name), im, [cv2.IMWRITE_JPEG_QUALITY, q])
def fit(im, w, h): return cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA if im.shape[1] >= w else cv2.INTER_CUBIC)
def uvmask(p, size):
    m = np.zeros((size, size), np.uint8)
    pts = p['uv'][p['tl']] * [size, -size] + [0, size]
    cv2.fillPoly(m, list(np.round(pts).astype(np.int32)), 255)
    return m

# Haut: nur was zu sehen ist; der Rest wird zu einem ruhigen Hautton (verdeckte Körperpartien stehen nicht in der Datei)
sk = load(skin['tex']['diffuseTexture']); SZ = 2048; sk = fit(sk, SZ, SZ)
m = cv2.dilate(uvmask(skin, SZ), np.ones((9, 9), np.uint8), iterations=2)
tone = np.array(cv2.mean(sk, mask=m)[:3])
soft = cv2.GaussianBlur(m, (0, 0), 3).astype(np.float32)[:, :, None] / 255
sk = (sk * soft + tone * (1 - soft)).astype(np.uint8)
# Brauen in die Haut malen (weich überblendet statt hart ausgestanzt): Jeder Brauenpunkt sucht seine Stelle
# auf der Haut, die Brauentextur wird Dreieck für Dreieck in die Hauttextur übertragen.
ht = np.array(cfg.get('hair_tint', [104, 66, 42])[::-1], np.float32)          # mittlere Haarfarbe (sRGB, hier B-G-R)
for k in [k for k, p in P.items() if p['kind'] == 'eyebrows']:
    bp_ = P.pop(k)
    stv = skin['lv'][skin['tl']]; sco = skin['co'][stv]; suv = skin['uv'][skin['tl']]
    ctree = cKDTree(sco.mean(1))
    _, near = ctree.query(bp_['co'], k=14)
    vuv = np.zeros((len(bp_['co']), 2))
    for i, pt in enumerate(bp_['co']):
        best = 1e9
        for t in near[i]:
            a_, b_, c_ = sco[t]; n_ = np.cross(b_ - a_, c_ - a_); n2 = n_ @ n_
            if n2 < 1e-16: continue
            q_ = pt - n_ * ((pt - a_) @ n_) / n2
            w0 = np.cross(b_ - q_, c_ - q_) @ n_ / n2; w1 = np.cross(c_ - q_, a_ - q_) @ n_ / n2; w = np.clip([w0, w1, 1 - w0 - w1], 0, None); w /= w.sum()
            d_ = np.linalg.norm(w @ sco[t] - pt)
            if d_ < best: best = d_; vuv[i] = w @ suv[t]
    bim, ba = load(bp_['tex']['diffuseTexture'], True); bh, bw = ba.shape
    layer = np.zeros((SZ, SZ), np.float32)
    for tri in bp_['tl']:
        src = (bp_['uv'][tri] * [bw, -bh] + [0, bh]).astype(np.float32)
        dst = (vuv[bp_['lv'][tri]] * [SZ, -SZ] + [0, SZ]).astype(np.float32)
        x0, y0 = np.floor(dst.min(0)).astype(int) - 1; x1, y1 = np.ceil(dst.max(0)).astype(int) + 2
        if x1 - x0 > 400 or y1 - y0 > 400 or abs((src[1, 0] - src[0, 0]) * (src[2, 1] - src[0, 1]) - (src[1, 1] - src[0, 1]) * (src[2, 0] - src[0, 0])) < 1e-6: continue
        M = cv2.getAffineTransform(np.ascontiguousarray(src, np.float32), np.ascontiguousarray(dst - [x0, y0], np.float32))
        patch = cv2.warpAffine(ba, M, (int(x1 - x0), int(y1 - y0)), flags=cv2.INTER_LINEAR).astype(np.float32) / 255
        mk = np.zeros(patch.shape, np.uint8); cv2.fillConvexPoly(mk, np.round(dst - [x0, y0]).astype(np.int32), 1)
        mk = cv2.dilate(mk, np.ones((3, 3), np.uint8))
        reg = layer[y0:y1, x0:x1]; np.maximum(reg, patch * mk, out=reg)
    layer = np.clip(cv2.GaussianBlur(layer, (0, 0), 0.8) * cfg.get('brow_gain', 1.5), 0, cfg.get('brow_max', 0.9))[:, :, None]
    bc = np.clip(ht * cfg.get('brow_dark', 0.42), 0, 255)
    sk = (sk * (1 - layer) + bc * layer).astype(np.uint8)
    report['Brauen'] = f"in die Haut gemalt, {int((layer > 0.1).sum())} Bildpunkte"
save('head-color.jpg', sk, 91); save('head-color-s.jpg', fit(sk, 1024, 1024), 88)

# Kleidung + Augen in einem Atlas
AT = 2048
atlas = np.full((AT, AT, 3), 128, np.uint8); natlas = np.zeros((AT // 2, AT // 2, 3), np.uint8); natlas[:] = (255, 128, 128)
ratlas = np.full((512, 512), 225, np.uint8)
big = [(0, 0, 1024, 1024), (1024, 0, 1024, 1024), (0, 1024, 1024, 1024)]; small = [(1024, 1024, 512, 512), (1536, 1024, 512, 512), (1024, 1536, 512, 512), (1536, 1536, 512, 512)]
cl = sorted([k for k, p in P.items() if p['kind'] == 'clothes'], key=lambda k: -len(P[k]['tl']))
rects = {}
for k in [k for k, p in P.items() if p['kind'] == 'eyes']: rects[k] = small.pop(0)
for k in cl: rects[k] = big.pop(0) if big else small.pop(0)
tints = cfg.get('tint', {})
for k, (x, y, w, h) in rects.items():
    p = P[k]; t = p['tex']
    if 'diffuseTexture' in t:
        im, a = load(t['diffuseTexture'], True); im = fit(im, w, h); a = fit(a, w, h)
        mm = uvmask(p, w)
        base = np.array(cv2.mean(im, mask=cv2.bitwise_and(mm, (a > 128).astype(np.uint8) * 255))[:3])
        af = a.astype(np.float32)[:, :, None] / 255
        im = (im * af + base * (1 - af)).astype(np.uint8)
        report[f'Alpha {k}'] = f"{round(float((a[mm > 0] < 128).mean()) * 100, 1)} % der genutzten Fläche durchsichtig"
    else:
        c = [float(v) for v in t.get('diffuseColor', '0.6 0.6 0.6').split()]
        im = np.zeros((h, w, 3), np.uint8); im[:] = [int(c[2] * 255), int(c[1] * 255), int(c[0] * 255)]
    if k in tints:                                            # Farbe der Vorlage umfärben (Helligkeit bleibt)
        g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; tc = np.array(tints[k][::-1], np.float32)
        gain = tints.get(k + '/gain', 1.0)
        im = np.clip(g[:, :, None] * gain * tc, 0, 255).astype(np.uint8)
    atlas[y:y + h, x:x + w] = im
    if 'normalmapTexture' in t and os.path.exists(t['normalmapTexture']):
        natlas[y // 2:(y + h) // 2, x // 2:(x + w) // 2] = fit(load(t['normalmapTexture']), w // 2, h // 2)
    r = 0.08 if p['kind'] == 'eyes' else 0.6 if re.search('sneaker|shoe|boot|flat', k) else 0.9
    ratlas[y // 4:(y + h) // 4, x // 4:(x + w) // 4] = int(r * 255)
    if np.abs(p['uv'] - 0.5).max() > 0.5 + 1e-3: report[f'UV {k}'] = 'außerhalb 0…1 – wird umgebrochen'
    uu = np.mod(p['uv'][:, 0], 1.0); vv = np.mod(p['uv'][:, 1], 1.0)
    uu = np.where((uu == 0) & (p['uv'][:, 0] > 0.5), 1.0, uu); vv = np.where((vv == 0) & (p['uv'][:, 1] > 0.5), 1.0, vv)
    p['auv'] = np.stack([(x + uu * w) / AT, (y + (1 - vv) * h) / AT], 1)
save('body-color.jpg', atlas, 90); save('body-color-s.jpg', fit(atlas, 1024, 1024), 87)
save('body-normal.jpg', natlas, 90); cv2.imwrite(os.path.join(out, 'body-rough.jpg'), ratlas, [cv2.IMWRITE_JPEG_QUALITY, 90])

# Haare, Brauen, Wimpern: Farbe + eigenes Bild für die Deckkraft
HW, HH = 2048, 1024
hcol = np.zeros((HH, HW, 3), np.uint8); halpha = np.zeros((HH, HW), np.uint8)
hcol[:] = ht.astype(np.uint8)
hrect = {'hair': (0, 0, 1024, 1024), 'eyebrows': (1024, 0, 512, 512), 'eyelashes': (1536, 0, 512, 512)}
for k, p in P.items():
    if p['kind'] not in hrect: continue
    x, y, w, h = hrect[p['kind']]
    im, a = load(p['tex']['diffuseTexture'], True); im = fit(im, w, h); a = fit(a, w, h)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    if p['kind'] == 'hair':
        mean = float(g[a > 128].mean()) if (a > 128).any() else 128.0
        rel = np.clip(g / mean, 0.25, 2.2) ** cfg.get('hair_contrast', 0.8)                      # Strähnen der Vorlage, etwas kräftiger
        im = np.clip(rel[:, :, None] * ht, 0, 255).astype(np.uint8)
        report['Haar-Alpha'] = f"{round(float((a < 128).mean()) * 100, 1)} % durchsichtig"
    elif p['kind'] == 'eyebrows':
        im = np.zeros_like(im); im[:] = np.clip(ht * cfg.get('brow_dark', 0.5), 0, 255).astype(np.uint8); a = np.clip(a.astype(np.float32) * 1.0, 0, 255).astype(np.uint8)
    else:
        im = np.zeros_like(im); im[:] = (16, 18, 24); a = np.clip(a.astype(np.float32) * cfg.get('lash_gain', 1.15), 0, 255).astype(np.uint8)
    hcol[y:y + h, x:x + w] = im; halpha[y:y + h, x:x + w] = a
    p['auv'] = np.stack([(x + np.clip(p['uv'][:, 0], 0, 1) * w) / HW, (y + (1 - np.clip(p['uv'][:, 1], 0, 1)) * h) / HH], 1)
# Farbe unter durchsichtigen Stellen: Haarfarbe statt Schwarz (sonst dunkle Säume)
fill = cv2.blur(hcol, (9, 9)); op = (halpha > 24)[:, :, None]
hcol = np.where(op, hcol, np.where(cv2.blur((halpha > 24).astype(np.uint8) * 255, (9, 9))[:, :, None] > 8, fill, hcol))
save('hair-color.jpg', hcol, 90); save('hair-color-s.jpg', fit(hcol, HW // 2, HH // 2), 87)
cv2.imwrite(os.path.join(out, 'hair-alpha.jpg'), halpha, [cv2.IMWRITE_JPEG_QUALITY, 92]); cv2.imwrite(os.path.join(out, 'hair-alpha-s.jpg'), fit(halpha, HW // 2, HH // 2), [cv2.IMWRITE_JPEG_QUALITY, 90])
skin['auv'] = np.stack([skin['uv'][:, 0], 1 - skin['uv'][:, 1]], 1)

# ───────────────────────────────────────────────────────── Netze je Material ──
SLOT = {'skin': 'head', 'eyes': 'body', 'clothes': 'body', 'hair': 'hair', 'eyebrows': 'hair', 'eyelashes': 'hair'}
prims = {s: dict(pos=[], nrm=[], uv=[], ji=[], jw=[], idx=[], n=0) for s in ('body', 'head', 'hair')}
for k, p in P.items():
    tl = p['tl']; used = np.unique(tl)
    key = np.concatenate([p['lv'][used][:, None], np.round(p['auv'][used] * 16384), np.round(p['ln'][used] * 100)], 1).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    lmap = np.zeros(len(p['lv']), np.int64); lmap[used] = inv.ravel()
    lo = used[first]; vi = p['lv'][lo]
    W = p['W'][vi]; order = np.argsort(-W, axis=1)[:, :4]; w4 = np.take_along_axis(W, order, 1)
    w4 = w4 / w4.sum(1, keepdims=True); order = np.where(w4 > 0, order, 0)
    q = prims[SLOT[p['kind']]]
    q['pos'].append(p['co'][vi]); q['nrm'].append(p['ln'][lo] / (np.linalg.norm(p['ln'][lo], axis=1, keepdims=True) + 1e-12)); q['uv'].append(p['auv'][lo])
    q['ji'].append(order); q['jw'].append(w4); q['idx'].append(lmap[tl] + q['n']); q['n'] += len(lo)

# ───────────────────────────────────────────────────────── GLB schreiben ──
buf = bytearray(); views = []; accs = []
def acc(arr, ctype, atype, target=None, minmax=False):
    while len(buf) % 4: buf.append(0)
    b = arr.tobytes(); v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b)}
    if target: v['target'] = target
    views.append(v); buf.extend(b)
    a = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(arr), 'type': atype}
    if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
ibm = np.zeros((NB, 4, 4), np.float32)
for i in range(NB):
    M = np.eye(4); M[:3, :3] = Rb[i].T; M[:3, 3] = -Rb[i].T @ Jn[i]
    ibm[i] = M.T                                             # spaltenweise
nodes = []
for i, n in enumerate(names):
    pi = parent[i]
    if pi < 0: R = Rb[i]; t = Jn[i]
    else: R = Rb[pi].T @ Rb[i]; t = Rb[pi].T @ (Jn[i] - Jn[pi])
    nd = {'name': n, 'translation': [round(float(x), 6) for x in t], 'rotation': [round(float(x), 6) for x in mat_to_quat(R)]}
    if js['nodes'][i].get('children'): nd['children'] = js['nodes'][i]['children']
    nodes.append(nd)
nodes.append({'name': fid, 'mesh': 0, 'skin': 0})
a_ibm = acc(ibm, 5126, 'MAT4')
primitives = []; tri_total = 0; vert_total = 0; ymax = 0
for mi, s in enumerate(('body', 'head', 'hair')):
    q = prims[s]
    pos = np.concatenate(q['pos']).astype(np.float32); ymax = max(ymax, float(pos[:, 1].max())) if s != 'hair' else ymax
    ind = np.concatenate(q['idx']).reshape(-1)
    at = {'POSITION': acc(pos, 5126, 'VEC3', 34962, True), 'NORMAL': acc(np.concatenate(q['nrm']).astype(np.float32), 5126, 'VEC3', 34962),
          'TEXCOORD_0': acc(np.concatenate(q['uv']).astype(np.float32), 5126, 'VEC2', 34962),
          'JOINTS_0': acc(np.concatenate(q['ji']).astype(np.uint8), 5121, 'VEC4', 34962), 'WEIGHTS_0': acc(np.concatenate(q['jw']).astype(np.float32), 5126, 'VEC4', 34962)}
    primitives.append({'attributes': at, 'indices': acc(ind.astype(np.uint32 if len(pos) > 65535 else np.uint16), 5125 if len(pos) > 65535 else 5123, 'SCALAR', 34963), 'material': mi})
    tri_total += len(ind) // 3; vert_total += len(pos)
    report[f'Netz {s}'] = f"{len(pos)} Punkte, {len(ind) // 3} Dreiecke"
mats = [{'name': 'body', 'extras': {'slot': 'body'}, 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.85}},
        {'name': 'head', 'extras': {'slot': 'head'}, 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.55}},
        {'name': 'hair', 'extras': {'slot': 'hair'}, 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.6}, 'alphaMode': 'MASK', 'alphaCutoff': 0.4, 'doubleSided': True}]
terra = {'figure': fid, 'sex': 'f', 'source': 'MakeHuman Community (Grundnetz und Teile), gebaut mit MPFB2 in Blender; Skelett: Biped der TERRA-Figuren', 'units': 'm', 'up': '+Y', 'front': '+Z',
         'height': round(ymax, 4), 'triangles': tri_total, 'vertices': vert_total, 'bones': NB, 'skin': 'head', 'blink': cfg.get('blink', [0.0085, 0.0022, 0.2])}
g = {'asset': {'version': '2.0', 'generator': 'TERRA avatar-build (MakeHuman → Biped)'}, 'extras': {'terra': terra}, 'scene': 0, 'scenes': [{'nodes': [0, NB]}], 'nodes': nodes,
     'meshes': [{'name': fid, 'primitives': primitives}], 'materials': mats, 'skins': [{'joints': list(range(NB)), 'skeleton': 0, 'inverseBindMatrices': a_ibm}],
     'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
jb = json.dumps(g, separators=(',', ':')).encode(); jb += b' ' * (-len(jb) % 4)
while len(buf) % 4: buf.append(0)
import struct
with open(os.path.join(out, 'model.glb'), 'wb') as f:
    f.write(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(jb) + 8 + len(buf)) + struct.pack('<I', len(jb)) + b'JSON' + jb + struct.pack('<I', len(buf)) + b'BIN\x00' + bytes(buf))
report['Maßstab'] = round(S, 4); report['Höhe'] = terra['height']; report['ohne Gewichte'] = {k: p['empty'] for k, p in P.items() if p['empty']}
json.dump({'terra': terra, 'report': report, 'parts': {k: p['kind'] for k, p in P.items()}}, open(os.path.join(out, 'build.json'), 'w'), indent=1, ensure_ascii=False)
for k, v in report.items(): print(k, '·', v)
print('Dateien:', {f: os.path.getsize(os.path.join(out, f)) // 1024 for f in sorted(os.listdir(out))})
