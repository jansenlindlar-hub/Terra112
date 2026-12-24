"""Texturen der Figur „Nova“: Körper mit Kleidung (Tarnmuster, schwarze Bahnen, Goldpaspeln, Tattoos) und Kopf (Haut,
Brauen, Lidstrich, Sommersprossen). Gemalt wird aus Karten, die je Bildpunkt die Lage am Körper nennen."""
import os, math
import numpy as np, cv2
import cairocffi as cairo
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import paint as pt
from paint import smooth, hexc
from mesh import merge

CH = ['lt', 'lc', 'ls', 'at', 'ac', 'as', 'side', 'armw', 'thc', 'ths', 'neck', 'hem', 'belt_top', 'belt_bot', 'knee', 'bracer', 'sleeve', 'cuff', 'hair', 'lips', 'lidup', 'lidlo', 'hdx', 'hdy', 'hdz', 'hb_lo', 'hb_hi']
GOLD = hexc('#c9a25c'); GOLD_HI = hexc('#e9cf8d'); LEATHER = hexc('#1c1b1b'); CREAM = hexc('#d9cfbb'); INK = hexc('#2b333c')
wrap = lambda a: (a + 180) % 360 - 180

def camo(p):
    n1 = pt.noise3(p, 0.052, 1); n2 = pt.noise3(p + 3.1, 0.040, 2); n3 = pt.noise3(p - 2.7, 0.034, 3)
    c = np.tile(hexc('#4f4c30'), (len(p), 1))
    for mask, color in ((smooth(0.515, 0.527, n1), hexc('#363f27')), (smooth(0.60, 0.61, n3), hexc('#806d49')), (smooth(0.57, 0.58, n2), hexc('#24231d'))):
        c = c * (1 - mask)[:, None] + color * mask[:, None]
    return c * (0.93 + 0.14 * pt.noise3(p, 0.0017, 7, 1))[:, None]

# ───────────────────────────────────────────────────────── Tattoos (gezeichnet) ──
def _ctx(w, h):
    s = cairo.ImageSurface(cairo.FORMAT_A8, w, h); c = cairo.Context(s); c.set_source_rgba(0, 0, 0, 1); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    return s, c
def _alpha(s, w, h): return np.frombuffer(s.get_data(), np.uint8).reshape(h, s.get_stride())[:, :w].copy()
def petal(c, r0, r1, half):
    c.move_to(r0, 0); c.curve_to(r0 + (r1 - r0) * 0.35, half, r0 + (r1 - r0) * 0.75, half * 0.9, r1, 0); c.curve_to(r0 + (r1 - r0) * 0.75, -half * 0.9, r0 + (r1 - r0) * 0.35, -half, r0, 0)
def mandala(c, cx, cy, R, n=12, lw=2.0, layers=3, fill_core=True):
    c.save(); c.translate(cx, cy); c.set_line_width(lw)
    for k in range(layers):
        r0 = R * (0.18 + 0.27 * k); r1 = R * (0.46 + 0.27 * k); nn = n if k < 2 else n * 2
        for i in range(nn):
            c.save(); c.rotate(2 * math.pi * (i + 0.5 * (k % 2)) / nn); petal(c, r0, min(r1, R), (r1 - r0) * (0.34 if k < 2 else 0.22)); c.stroke()
            if k == 1: c.move_to(r0 + (r1 - r0) * 0.25, 0); c.line_to(r0 + (r1 - r0) * 0.8, 0); c.stroke()
            c.restore()
        c.arc(0, 0, r0, 0, 2 * math.pi); c.stroke()
    c.set_line_width(lw * 0.8); c.arc(0, 0, R * 1.0, 0, 2 * math.pi); c.stroke()
    for i in range(n * 3): a = 2 * math.pi * i / (n * 3); c.arc(R * 1.07 * math.cos(a), R * 1.07 * math.sin(a), lw * 0.85, 0, 2 * math.pi); c.fill()
    for i in range(n):
        c.save(); c.rotate(2 * math.pi * i / n); petal(c, R * 0.04, R * 0.17, R * 0.045); c.fill() if fill_core else c.stroke(); c.restore()
    c.restore()
def compass(c, cx, cy, R, lw=2.0):
    c.save(); c.translate(cx, cy); c.set_line_width(lw)
    for r in (1.0, 0.86): c.arc(0, 0, R * r, 0, 2 * math.pi); c.stroke()
    for i in range(32): a = 2 * math.pi * i / 32; c.move_to(R * 0.86 * math.cos(a), R * 0.86 * math.sin(a)); c.line_to(R * (0.80 if i % 4 else 0.74) * math.cos(a), R * (0.80 if i % 4 else 0.74) * math.sin(a)); c.stroke()
    for i in range(8):
        c.save(); c.rotate(math.pi / 4 * i); L = R * (0.98 if i % 2 == 0 else 0.6); wd = R * (0.13 if i % 2 == 0 else 0.09)
        c.move_to(0, -L); c.line_to(wd, -wd); c.line_to(0, 0); c.close_path(); c.fill()
        c.move_to(0, -L); c.line_to(-wd, -wd); c.line_to(0, 0); c.close_path(); c.stroke(); c.restore()
    c.move_to(0, -R * 1.02); c.line_to(R * 0.07, -R * 1.2); c.line_to(-R * 0.07, -R * 1.2); c.close_path(); c.fill()
    c.restore()
def star(c, cx, cy, R, n=8, lw=1.8, inner=0.4):
    c.save(); c.translate(cx, cy); c.set_line_width(lw)
    for i in range(2 * n):
        a = math.pi * i / n - math.pi / 2; r = R if i % 2 == 0 else R * inner
        (c.move_to if i == 0 else c.line_to)(r * math.cos(a), r * math.sin(a))
    c.close_path(); c.stroke(); c.arc(0, 0, R * 0.16, 0, 2 * math.pi); c.fill()
    for i in range(n): a = 2 * math.pi * i / n - math.pi / 2; c.move_to(0, 0); c.line_to(R * math.cos(a), R * math.sin(a)); c.stroke()
    c.restore()
def dots(c, pts, r):
    for x, y in pts: c.arc(x, y, r, 0, 2 * math.pi); c.fill()
def sparkle(c, x, y, r):
    c.move_to(x, y - r); c.curve_to(x, y, x, y, x + r * 0.55, y); c.curve_to(x, y, x, y, x, y + r); c.curve_to(x, y, x, y, x - r * 0.55, y); c.curve_to(x, y, x, y, x, y - r); c.fill()

def arm_strip(side, W=560, H=1080):
    """Tattoo-Ärmel: Breite = einmal um den Arm (Mitte = Außenseite), Höhe = Schulter bis Handgelenk."""
    s, c = _ctx(W, H); lw = 2.1
    def both(fn, x, *a, **k):                      # auch um den Rand herum zeichnen
        for dx in (-W, 0, W): fn(c, x + dx, *a, **k)
    if side < 0:     # ihr rechter Arm: große Mandalas
        both(mandala, W * 0.50, H * 0.20, W * 0.30, n=12, lw=lw)
        both(mandala, W * 0.50, H * 0.685, W * 0.26, n=10, lw=lw)
        both(mandala, W * 0.02, H * 0.44, W * 0.20, n=8, lw=lw * 0.9, layers=2)
        both(mandala, W * 0.98, H * 0.90, W * 0.15, n=8, lw=lw * 0.9, layers=2)
        both(star, W * 0.50, H * 0.445, W * 0.085, n=8, lw=lw * 0.85)
    else:            # ihr linker Arm: Kompass, Stern, Mandala
        both(compass, W * 0.50, H * 0.205, W * 0.235, lw=lw)
        both(star, W * 0.50, H * 0.455, W * 0.13, n=8, lw=lw * 0.9)
        both(mandala, W * 0.50, H * 0.70, W * 0.25, n=12, lw=lw)
        both(mandala, W * 0.0, H * 0.33, W * 0.17, n=8, lw=lw * 0.9, layers=2)
        both(mandala, W * 0.02, H * 0.90, W * 0.14, n=8, lw=lw * 0.9, layers=2)
        c.set_line_width(lw * 0.8)
        for r in (0.30, 0.335): c.arc(W * 0.5, H * 0.205, W * r, 0.15 * math.pi, 0.85 * math.pi); c.stroke()
    # Punktketten und kleine Sterne als Füllung, Band am Handgelenk
    rng = np.random.default_rng(5 if side < 0 else 9)
    for k in range(3):
        x0 = W * (0.18 + 0.32 * k)
        dots(c, [(x0 + 14 * math.sin(i * 0.5 + k), H * (0.33 + 0.012 * i)) for i in range(9)], lw * 0.8)
    for _ in range(16): sparkle(c, rng.uniform(0, W), rng.uniform(H * 0.05, H * 0.93), rng.uniform(5, 10))
    c.set_line_width(lw)
    for i in range(14):
        c.save(); c.translate(W * (i + 0.5) / 14, H * 0.955); c.rotate(-math.pi / 2); petal(c, 0, H * 0.035, W / 14 * 0.42); c.stroke(); c.restore()
    c.move_to(0, H * 0.957); c.line_to(W, H * 0.957); c.stroke()
    return cv2.GaussianBlur(_alpha(s, W, H), (0, 0), 0.6)
def belly_art(W=420, H=520):
    """Sternbild mit Mondsichel (Bauch, ihre rechte Seite)."""
    s, c = _ctx(W, H); pts = [(0.30, 0.06), (0.52, 0.17), (0.40, 0.31), (0.62, 0.43), (0.48, 0.60), (0.70, 0.74), (0.58, 0.92)]
    P_ = [(x * W, y * H) for x, y in pts]
    c.set_line_width(1.6); c.set_dash([5, 6])
    for a, b in zip(P_[:-1], P_[1:]): c.move_to(*a); c.line_to(*b); c.stroke()
    c.set_dash([])
    for i, (x, y) in enumerate(P_): sparkle(c, x, y, 13 if i in (1, 4) else 9)
    dots(c, [(P_[2][0] - 40, P_[2][1] + 22), (P_[3][0] + 36, P_[3][1] - 30), (P_[5][0] - 44, P_[5][1] + 10), (P_[0][0] + 50, P_[0][1] + 16)], 2.6)
    # Mondsichel: Kreis minus versetzter Kreis
    m = np.zeros((H, W), np.uint8); cx, cy, r = int(W * 0.24), int(H * 0.50), 30
    cv2.circle(m, (cx, cy), r, 255, -1, cv2.LINE_AA); cv2.circle(m, (cx + 13, cy - 7), int(r * 0.86), 0, -1, cv2.LINE_AA)
    return cv2.GaussianBlur(np.maximum(_alpha(s, W, H), m), (0, 0), 0.6)
def sample(img, xs, ys):
    """Bild an gebrochenen Stellen ablesen (bilinear), außerhalb 0."""
    H, W = img.shape; inside = (xs >= 0) & (xs <= W - 1) & (ys >= 0) & (ys <= H - 1)
    x = np.clip(xs, 0, W - 1.001); y = np.clip(ys, 0, H - 1.001); x0 = x.astype(np.int64); y0 = y.astype(np.int64); fx = x - x0; fy = y - y0
    im = img.astype(np.float32)
    v = im[y0, x0] * (1 - fx) * (1 - fy) + im[y0, x0 + 1] * fx * (1 - fy) + im[y0 + 1, x0] * (1 - fx) * fy + im[y0 + 1, x0 + 1] * fx * fy
    return (v * inside / 255).astype(np.float32)

# ───────────────────────────────────────────────────────── Körper ──
def paint_body(ctx):
    m, sh, SZ, out, LM, cfg, R, yN = (ctx[k] for k in ('m', 'sh', 'SZ', 'out', 'LM', 'cfg', 'R', 'yN'))
    order = [R[k] for k in ('SKIN', 'LEGG', 'TOP', 'BELT', 'KNEE', 'GLOVE', 'BRACER', 'CHOKER', 'HBAND')]
    parts = [sh[r] for r in order if r in sh]; bm = merge(parts)
    breg = np.concatenate([np.full(len(sh[r]['T']), r) for r in order if r in sh])
    A = np.concatenate([bm['P'], bm['N'], np.stack([m.F[k][bm['src']] for k in CH], 1)], 1).astype(np.float32)
    buv = ctx['uvpx'](bm['UV'])
    amap, trimap = pt.rasterize(buv[bm['T']], A[bm['T']], SZ)
    valid = trimap >= 0; reg = breg[trimap[valid]]; V = amap[valid]
    p = V[:, :3].astype(np.float64); nrm = V[:, 3:6]; g = {k: V[:, 6 + i] for i, k in enumerate(CH)}
    x, y = p[:, 0], p[:, 1]
    lt = g['lt']; lphi = np.degrees(np.arctan2(g['ls'], g['lc'])); at = g['at']; aphi = np.degrees(np.arctan2(g['as'], g['ac'])); th = np.degrees(np.arctan2(g['ths'], g['thc']))
    area = 0.5 * np.linalg.norm(np.cross(bm['P'][bm['T'][:, 1]] - bm['P'][bm['T'][:, 0]], bm['P'][bm['T'][:, 2]] - bm['P'][bm['T'][:, 0]]), axis=1).sum()
    texel = math.sqrt(area / valid.sum())
    skin_img = pt.fit(pt.load(ctx['parts']['skin']['tex']['diffuseTexture']), SZ, SZ).astype(np.float32)
    tone = np.array(cfg.get('skin_gain', [0.80, 0.86, 0.95]), np.float32)
    ctx['skin_img'] = np.clip(skin_img * tone, 0, 255)
    col = ctx['skin_img'][valid].copy(); h = np.zeros(len(p), np.float32); rough = np.full(len(p), 0.56, np.float32); metal = np.zeros(len(p), np.float32)
    def put(mask, color, r=None, mt=None, hh=None, a=1.0):
        w_ = np.nan_to_num(mask.astype(np.float32) if mask.dtype == bool else mask) * a
        col[:] = col * (1 - w_)[:, None] + np.asarray(color, np.float32) * w_[:, None]
        if r is not None: rough[:] = rough * (1 - w_) + r * w_
        if mt is not None: metal[:] = metal * (1 - w_) + mt * w_
        if hh is not None: h[:] = h * (1 - w_) + hh * w_
    aa = texel * 0.9                                                # Kantenweichheit in Metern (etwa ein Bildpunkt)
    def line(d, half): return 1 - smooth(half - aa, half + aa, np.abs(d))
    def gold(maskw):                                               # Paspel: Gold, leicht gewölbt
        put(maskw, GOLD * (0.9 + 0.25 * pt.noise3(p, 0.004, 11, 1))[:, None], r=0.34, mt=1.0, hh=0.0011)
    leather = lambda q: LEATHER * (0.9 + 0.3 * pt.noise3(q, 0.006, 13, 1))[:, None]
    cam = camo(p)

    # ── Leggings
    L = (reg == R['LEGG'])
    rleg = np.interp(lt, [-0.4, 0, 1, 2], [0.11, 0.095, 0.060, 0.045])
    hwid = np.interp(lt, [-0.5, 0, 0.5, 0.9, 1.3, 1.75, 2.2], [14, 24, 19, 25, 16, 14, 20])
    gpan = (np.abs(wrap(lphi - 90)) - hwid) * math.pi / 180 * rleg                 # < 0: in der schwarzen Seitenbahn
    phid = -30 + 92 * np.clip((lt - 0.06) / 0.76, 0, 1) ** 1.25
    gd = (lphi - phid) * math.pi / 180 * rleg
    diag_on = (lt > 0.06) & (lt < 0.82) & (lphi > -75) & (lphi < 85)
    put(L, cam, r=0.88, hh=0.0)
    put(L * (1 - smooth(-aa, aa, gpan)), leather(p), r=0.5, hh=-0.0002)
    a_ = wrap(lphi - 90) / np.maximum(hwid, 1); v_ = lt + 0.075 * np.abs(a_)
    chev = L & (gpan < -0.004) & (((v_ > 1.30) & (v_ < 1.37)) | ((v_ > 1.405) & (v_ < 1.44)))
    put(chev, CREAM, r=0.6, hh=0.0004)
    gold(L * np.maximum(line(gpan, 0.0030), line(gd, 0.0027) * diag_on))
    # ── Knieschoner: schwarz, quer gerippt, goldener Rand
    K = reg == R['KNEE']
    put(K, leather(p) * 1.15, r=0.58, hh=(0.0014 * (0.5 + 0.5 * np.cos(2 * math.pi * (lt - 1.03) / 0.036))).astype(np.float32))
    gold(K * (g['knee'] < 0.075))
    # ── Gürtel
    B = reg == R['BELT']
    put(B, leather(p), r=0.45, hh=0.0)
    gold(B * np.maximum(line(g['belt_top'] + 0.0045, 0.0022), line(g['belt_bot'] - 0.0045, 0.0022)))
    # ── Top
    T = reg == R['TOP']
    put(T, cam, r=0.88, hh=0.0)
    band = g['hem'] < 0.048
    put(T & band, leather(p), r=0.5)
    wb = 0.020 + 0.014 * smooth(yN + 0.04, yN + 0.09, y)
    border = g['neck'] < wb
    put(T & border, leather(p), r=0.5)
    put(T & (g['sleeve'] < 0.018), leather(p), r=0.5)
    ath = np.abs(th); yb = yN - 0.070
    hmax = 0.088 * np.maximum(np.sin(np.pi * np.clip((ath - 40) / 56, 0, 1)), 0) ** 0.7
    gside = np.minimum(y - yb, (yb + hmax) - y)                                    # > 0: in der hellen Seitenfläche
    side_on = T & (ath > 40) & (ath < 96) & ~band & (g['sleeve'] > 0.03)
    put(side_on * smooth(-aa, aa, gside), CREAM * (0.94 + 0.1 * pt.noise3(p, 0.003, 5, 1))[:, None], r=0.62, hh=0.0003)
    gl_ = np.maximum.reduce([line(g['hem'] - 0.048, 0.0022), line(g['hem'] - 0.0045, 0.0022), line(g['neck'] - wb, 0.0022), line(g['sleeve'] - 0.018, 0.0020), line(gside, 0.0020) * side_on])
    gold(T * gl_)
    # Schnallen auf den Trägern (gemalt, mit Metallglanz)
    by = y - (yN + 0.105); bx = g['neck'] - wb * 0.5
    frame_ = (np.abs(by) < 0.012) & (np.abs(bx) < wb * 0.5 + 0.004) & ~((np.abs(by) < 0.0065) & (np.abs(bx) < wb * 0.5 - 0.003))
    put(T & frame_ & (p[:, 2] > LM['shz']), GOLD_HI * 0.9, r=0.28, mt=1.0, hh=0.0016)
    # ── Handschuhe, Stulpen, Halsband
    G = reg == R['GLOVE']; put(G, leather(p), r=0.52, hh=0.0)
    gold(G * line(g['cuff'] - 0.004, 0.0020))
    Bc = reg == R['BRACER']; put(Bc, CREAM * (0.95 + 0.08 * pt.noise3(p, 0.004, 4, 1))[:, None], r=0.5, hh=0.0)
    gold(Bc * (g['bracer'] < 0.11)); put(Bc & (g['bracer'] > 0.3) & (g['bracer'] < 0.36), CREAM * 0.72)
    Ck = reg == R['CHOKER']; put(Ck, LEATHER * 0.9, r=0.55)
    # ── Kappe: Tarnstoff, Saum an Kante und Öffnung, sechs Bahnen
    Hb = reg == R['HBAND']; put(Hb, cam, r=0.9, hh=0.0)
    hem_ = np.minimum(g['hb_lo'], g['hb_hi'])
    put(Hb & (hem_ < 1.5), cam * 0.72, hh=0.0005); put(Hb & (np.abs(hem_ - 1.9) < 0.22), cam * 0.5, hh=-0.0003)
    A_ = np.asarray(ctx['cap']['axis'], np.float32); dvv = np.stack([g['hdx'], g['hdy'], g['hdz']], 1); dvv = dvv / np.maximum(np.linalg.norm(dvv, axis=1, keepdims=True), 1e-6); ca = dvv @ A_
    ux = dvv - ca[:, None] * A_; zp = np.cross(np.array([1.0, 0, 0], np.float32), A_); phi = np.degrees(np.arctan2(ux[:, 0], ux @ zp)); th_ = np.degrees(np.arccos(np.clip(ca, -1, 1)))
    arc = np.radians(1) * np.sin(np.radians(th_)) * 0.098
    seam_d = np.abs(((phi + 30) % 60) - 30) * arc                                      # Abstand zur nächsten Bahnnaht (m)
    put(Hb & (seam_d < 0.0010) & (th_ > 3), cam * 0.42, hh=-0.0004); put(Hb & (np.abs(seam_d - 0.0030) < 0.0005) & (th_ > 5), cam * 0.6)
    put(Hb & (th_ < 4.4), cam * 0.6, hh=0.0025)                                        # Knopf oben
    eyel = (np.abs(((phi + 60) % 60) - 30) * arc) ** 2 + ((th_ - 30) * np.radians(1) * 0.098) ** 2
    put(Hb & (eyel < 0.0030 ** 2), hexc('#12110f'), hh=-0.0006); put(Hb & (eyel > 0.0030 ** 2) & (eyel < 0.0042 ** 2), cam * 0.5)
    # ── Gebrauchsspuren: ausgeblichen, abgerieben, staubig; ausgefranste Säume; ein paar Risse mit Fäden (Oberschenkel, Schienbein, Wade, Seite, Kappe)
    if cfg.get('worn', True):
        _u = lambda v_: np.asarray(v_, float) / max(np.linalg.norm(v_), 1e-9)
        Lg_ = reg == R['LEGG']; Tp_ = reg == R['TOP']
        soft = (Lg_ | Tp_ | Hb | (reg == R['GLOVE']) | (reg == R['KNEE']) | (reg == R['BELT']) | (reg == R['BRACER'])).astype(np.float32)
        lum = col @ np.array([0.11, 0.59, 0.30], np.float32)
        dusty = lum[:, None] * np.array([0.80, 0.88, 0.92], np.float32) + 26                      # ausgeblichen: entsättigt, etwas heller, warm
        fade = 0.30 * smooth(0.42, 0.70, pt.noise3(p, 0.11, 21)) + 0.22 * smooth(0.55, 0.72, pt.noise3(p, 0.028, 22)) + 0.22 * Hb * smooth(0.2, 0.9, nrm[:, 1])
        put(soft * np.clip(fade, 0, 0.6), dusty, r=0.95)
        scuff = smooth(0.66, 0.74, pt.noise3(p, 0.0075, 23)) * smooth(0.45, 0.62, pt.noise3(p, 0.05, 24))
        put(soft * scuff * 0.55, dusty * 1.25 + 14, r=1.0, hh=-0.0002)                             # abgeriebene Stellen
        low = Lg_ * smooth(0.52, 0.30, y) if False else Lg_ * (1 - smooth(0.30, 0.55, y))
        dirt = smooth(0.55, 0.75, pt.noise3(p, 0.06, 25)) * (0.35 + 0.65 * low)
        put(soft * dirt * 0.45, col * np.array([0.55, 0.60, 0.66], np.float32), r=1.0)              # Schmutz, unten an den Beinen mehr
        thread = CREAM * 0.96; skin_in = np.array([86, 128, 200], np.float32)
        put(Tp_ * (np.abs(g['hem']) < 0.0012 + 0.0065 * pt.noise3(p, 0.003, 80)) * smooth(0.42, 0.6, pt.noise3(p, 0.0016, 81)) * 0.75, thread, r=1.0)        # Saum franst aus
        put(Hb * (g['hb_lo'] < 0.5 + 2.4 * pt.noise3(p, 0.003, 82)) * smooth(0.45, 0.62, pt.noise3(p, 0.0016, 83)) * 0.7, thread * 0.9, r=1.0)
        def spot(mask_reg, y0, sgx, az):
            ringm = mask_reg & (np.abs(y - y0) < 0.006) & ((x * sgx > 0) if sgx else np.ones(len(x), bool))
            if ringm.sum() < 20: return None
            c_ = p[ringm].mean(0); dr = np.array([math.sin(math.radians(az)) * (sgx or 1), 0, math.cos(math.radians(az))])
            i_ = np.where(ringm)[0][np.argmax((p[ringm] - c_) @ dr)]; return p[i_], _u(nrm[i_] * np.array([1, 0.2, 1]))
        def rip(mask_reg, sp, a_, b_, tilt=0.0, seed=0, lining=None):
            if sp is None: return 0
            p0, n0 = sp; t_ = _u(np.cross([0, 1.0, 0], n0)); u_ = np.cross(n0, t_); d = p - p0; uu = d @ t_; vv = d @ u_; ww = d @ n0
            ct, st = math.cos(tilt), math.sin(tilt); uu, vv = uu * ct + vv * st, -uu * st + vv * ct
            near = (mask_reg & (np.abs(ww) < 0.035) & (np.abs(uu) < a_ * 2.2) & (np.abs(vv) < b_ * 3.2)).astype(np.float32)
            q = (uu / a_) ** 2 + (vv / b_) ** 2 + 1.1 * (pt.noise3(p, 0.006, 40 + seed) - 0.5)
            hole = near * (1 - smooth(0.85, 1.0, q)); ring = near * smooth(0.8, 1.0, q) * (1 - smooth(1.5, 2.2, q))
            inner = lining if lining is not None else skin_in * (0.76 + 0.24 * smooth(-b_ * 0.2, b_ * 0.9, -vv))[:, None]     # oben im Riss Schatten der Stoffkante
            put(hole, inner, r=0.6, hh=-0.0011)
            th_ = (np.sin(vv / 0.0032 * 2 * math.pi + 7 * pt.noise3(p, 0.012, 50 + seed)) > 0.15) & (pt.noise3(p, 0.0045, 60 + seed) > 0.42)
            put(hole * th_, thread * (0.85 + 0.3 * pt.noise3(p, 0.002, 61 + seed))[:, None], r=0.95, hh=-0.0003)
            put(ring * smooth(0.36, 0.6, pt.noise3(p, 0.0016, 70 + seed)) * 0.8, thread * 0.92, r=1.0, hh=0.0003)
            return 1
        n_r = 0
        for k_, (y0, sgx, az, a_, b_, tl_) in enumerate(cfg.get('rips_legs', [[0.745, 1, 30, 0.040, 0.012, -0.15], [0.675, 1, 18, 0.026, 0.008, 0.10], [0.705, -1, 62, 0.032, 0.010, 0.20], [0.385, -1, 8, 0.024, 0.008, -0.1], [0.40, 1, 158, 0.022, 0.007, 0.15]])):
            n_r += rip(Lg_, spot(Lg_, y0, sgx, az), a_, b_, tl_, k_)
        n_r += rip(Tp_, spot(Tp_, ctx['yN'] - 0.082, -1, 100), 0.020, 0.0065, 0.25, 11)
        C_ = ctx['LM']['headC']; dr = np.array([math.sin(math.radians(48)) * math.cos(math.radians(42)), math.sin(math.radians(42)), math.cos(math.radians(48)) * math.cos(math.radians(42))])
        ih = np.where(Hb)[0]
        if len(ih): i_ = ih[np.argmax((p[ih] - C_) @ dr)]; n_r += rip(Hb, (p[i_], _u(nrm[i_])), 0.017, 0.0055, 0.5, 12, lining=hexc('#191815'))
        ctx['report']['Gebrauchsspuren'] = f"{n_r} Risse, Säume ausgefranst, Stoff ausgeblichen und abgerieben"
    # ── Haut: Tattoos an beiden Armen und am Bauch, Sommersprossen an Schultern und Dekolleté
    Sk = reg == R['SKIN']
    ink = np.zeros(len(p), np.float32)
    for sg in (1.0, -1.0):
        strip = arm_strip(sg); Hs, Ws = strip.shape
        on = Sk & (g['side'] * sg > 0) & (at > -0.08) & (at < 1.99)
        a_s = sample(strip, ((aphi[on] * sg / 360 + 0.5) % 1.0) * Ws, np.clip(at[on], 0, 2) / 2 * Hs)
        ink[on] = np.maximum(ink[on], a_s * smooth(0.55, 0.9, g['armw'][on]) * smooth(-0.08, 0.04, at[on]))
    art = belly_art(); Ha, Wa = art.shape
    cx, cy0 = -0.072, LM['hipY'] + 0.108 + 0.012
    on = Sk & (g['armw'] < 0.2) & (nrm[:, 2] > 0.25) & (y < yN - 0.12)
    ink[on] = np.maximum(ink[on], sample(art, (x[on] - cx) / 0.115 * Wa + Wa / 2, (cy0 + 0.142 - y[on]) / 0.142 * Ha))
    put(ink * 0.78, INK)
    fzone = Sk * smooth(yN + 0.03, yN + 0.11, y) * (g['armw'] < 0.75) * (nrm[:, 1] > -0.2)
    put(speckles(valid, fzone, 520, (0.6, 1.3), (0.6, 1.3), 21) * 0.30, hexc('#8a5a3c'))
    # feines Stoffkorn als Höhe (Leder glatter)
    h += (pt.noise3(p, 0.0011, 31, 1) - 0.5) * np.where(rough > 0.8, 0.00016, 0.00005).astype(np.float32)

    def image(vals, fill=0):
        im = np.zeros((SZ, SZ) + vals.shape[1:], np.float32); im[valid] = vals
        return pt.pad_fill(im, valid)
    color = image(col); pt.save(os.path.join(out, 'body-color.jpg'), color.astype(np.uint8), 91); pt.save(os.path.join(out, 'body-color-s.jpg'), pt.fit(color.astype(np.uint8), SZ // 2, SZ // 2), 88)
    hm = cv2.GaussianBlur(image(h), (0, 0), 0.7)
    pt.save(os.path.join(out, 'body-normal.jpg'), pt.normal_from_height(hm, 1.0 / texel), 92)
    orm = np.dstack([image(metal), image(rough), np.ones((SZ, SZ), np.float32)]) * 255
    pt.save(os.path.join(out, 'body-rough.jpg'), pt.fit(orm.astype(np.uint8), SZ // 2, SZ // 2), 90)
    ctx['report']['Körpertextur'] = f"{SZ}², {valid.mean() * 100:.0f} % belegt, {texel * 1000:.2f} mm je Bildpunkt; Hautmittel {col[Sk].mean(0)[::-1].round(0).tolist()} (R, G, B)"
    return bm

# ───────────────────────────────────────────────────────── Kopf ──
def sample3(img, xs, ys):
    H, W = img.shape[:2]; x = np.clip(xs, 0, W - 1.001); y = np.clip(ys, 0, H - 1.001); x0 = x.astype(np.int64); y0 = y.astype(np.int64); fx = (x - x0)[:, None]; fy = (y - y0)[:, None]
    return img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy) + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy

def speckles(valid, weight, n, rx, ry, seed):
    """Einzelne kleine runde Flecken (Sommersprossen): n Stück, verteilt nach weight (je gültigem Bildpunkt); Halbachsen in Bildpunkten."""
    rng = np.random.default_rng(seed); w_ = np.nan_to_num(weight).astype(np.float64); tot = w_.sum()
    if tot <= 0: return np.zeros(len(weight), np.float32)
    pick = rng.choice(len(w_), size=n, p=w_ / tot); ys, xs = np.nonzero(valid)
    canvas = np.zeros(valid.shape, np.float32)
    for i in pick:
        cv2.ellipse(canvas, (int(xs[i]), int(ys[i])), (int(round(rng.uniform(*rx))), int(round(rng.uniform(*ry)))), rng.uniform(0, 180), 0, 360, float(rng.uniform(0.45, 1.0)), -1, cv2.LINE_AA)
    return cv2.GaussianBlur(canvas, (0, 0), 1.3)[valid]

def paint_head(ctx):
    m, sh, SZ, out, LM, cfg, R = (ctx[k] for k in ('m', 'sh', 'SZ', 'out', 'LM', 'cfg', 'R'))
    hd = ctx['head_skin']; T = hd['T']; n = len(hd['P']); uv = ctx['uvpx'](hd['UV'])
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]]); nc, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    tl = lab[T[:, 0]]; ta = 0.5 * np.linalg.norm(np.cross(hd['P'][T[:, 1]] - hd['P'][T[:, 0]], hd['P'][T[:, 2]] - hd['P'][T[:, 0]]), axis=1)
    areas = np.bincount(tl, ta, nc); main = int(areas.argmax())
    # Hauptinsel (Gesicht, Ohren, Hals): um die Kopfachse abgewickelt. Vorn (±100°) bekommt 82 % der Breite.
    Pc = hd['P']; C = LM['headC']
    def u_of(az): a_ = np.abs(az); return 0.5 + np.sign(az) * (0.41 * np.minimum(a_, 100) / 100 + 0.085 * np.maximum(a_ - 100, 0) / 80)
    tri_main = tl == main
    az = np.degrees(np.arctan2(Pc[:, 0], Pc[:, 2] - C[2]))
    ymin, ymax = Pc[lab == main][:, 1].min() - 0.002, Pc[lab == main][:, 1].max() + 0.002
    Tm = T[tri_main]; cx = Pc[Tm][:, :, 0].mean(1)
    azc = az[Tm].copy(); seam = (np.abs(Pc[Tm][:, :, 0]) < 1e-7) & (Pc[Tm][:, :, 2] < C[2])
    azc = np.where(seam, 180.0 * np.sign(cx)[:, None], azc)
    cu = u_of(azc); cv_ = 0.006 + 0.874 * (ymax - Pc[Tm][:, :, 1]) / (ymax - ymin)
    # übrige Inseln (Mundraum, Augenhöhlen): alte Lage, verkleinert in den Streifen unten
    others = [k for k in range(nc) if k != main and (tl == k).any()]
    To = T[~tri_main]; ou = np.zeros((len(To), 3)); ov = np.zeros((len(To), 3)); PAD = 6 / SZ
    if others:
        boxes = {k: (uv[lab == k].min(0), uv[lab == k].max(0) - uv[lab == k].min(0)) for k in others}
        for s2 in (1.6, 1.2, 0.9, 0.7, 0.5, 0.35, 0.25, 0.15, 0.08, 0.04, 0.02):
            xx, yy, rowh, ok, at_ = PAD, 0.89, 0.0, True, {}
            for k in sorted(others, key=lambda k: -boxes[k][1][1]):
                w_, h_ = boxes[k][1] * s2
                if xx + w_ + PAD > 0.995: xx = PAD; yy += rowh + 2 * PAD; rowh = 0.0
                if yy + h_ + PAD > 0.997: ok = False; break
                at_[k] = np.array([xx, yy]); xx += w_ + 2 * PAD; rowh = max(rowh, h_)
            if ok: break
        lo_t = lab[To[:, 0]]
        for k in others:
            sel = lo_t == k; q = (uv[To[sel]] - boxes[k][0]) * s2 + at_[k]; ou[sel] = q[:, :, 0]; ov[sel] = q[:, :, 1]
    # Ecken neu zusammenfassen (an der Naht hinten bekommt ein Punkt zwei Lagen)
    Tall = np.concatenate([Tm, To]); U = np.concatenate([cu, ou]).reshape(-1); Vv = np.concatenate([cv_, ov]).reshape(-1); vi = Tall.reshape(-1)
    key = np.stack([vi, np.round(U * 65536), np.round(Vv * 65536)], 1).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    src_v = vi[first]
    hd2 = dict(P=hd['P'][src_v], N=hd['N'][src_v], W=hd['W'][src_v], T=inv.reshape(-1, 3), UV2=np.stack([U[first], Vv[first]], 1), src=hd['src'][src_v], old=uv[src_v])
    T = hd2['T']; uv2 = hd2['UV2']
    A = np.concatenate([hd2['P'], hd2['N'], np.stack([m.F[k][hd2['src']] for k in CH], 1), hd2['old']], 1).astype(np.float32)
    amap, trimap = pt.rasterize(uv2[T], A[T], SZ)
    valid = trimap >= 0; V = amap[valid]; p = V[:, :3].astype(np.float64); nrm = V[:, 3:6]; g = {k: V[:, 6 + i] for i, k in enumerate(CH)}
    src_img = ctx['skin_img']; S0 = src_img.shape[0]
    col = sample3(src_img, V[:, -2] * S0 - 0.5, V[:, -1] * S0 - 0.5).astype(np.float32)
    def put(w_, color): w_ = np.nan_to_num(w_).astype(np.float32); col[:] = col * (1 - w_)[:, None] + np.asarray(color, np.float32) * w_[:, None]
    x, y, z = p[:, 0], p[:, 1], p[:, 2]; eye = LM['eye']; front = smooth(0.2, 0.6, nrm[:, 2])
    # feines Hautkorn (die alte Karte ist hier stark vergrößert und sonst zu glatt)
    col *= (0.975 + 0.05 * pt.noise3(p, 0.0006, 61, 2))[:, None]
    # Sommersprossen über Nase und Wangen
    zone = smooth(0.075, 0.035, np.abs(x)) * smooth(eye[1] - 0.075, eye[1] - 0.05, y) * smooth(eye[1] + 0.004, eye[1] - 0.012, y) * front
    put(speckles(valid, zone, int(cfg.get('freckles', 320)), (2.6, 5.2), (3.6, 7.4), 41) * 0.36, hexc('#8a5a3e'))
    blush = np.exp(-(((np.abs(x) - 0.047) / 0.022) ** 2 + ((y - (eye[1] - 0.040)) / 0.016) ** 2)) * front
    put(blush * 0.16, hexc('#b8604e'))
    # Lider: rauchig-braun, am Wimpernrand dunkel; unteres Lid nur ein Hauch
    put(smooth(0.25, 0.95, g['lidup']) * 0.62, hexc('#3a2a24')); put(smooth(0.8, 1.0, g['lidup']) * 0.7, hexc('#15110f'))
    put(smooth(0.75, 1.0, g['lidlo']) * 0.22, hexc('#2a1f1b'))
    # Lippen: etwas satter (nur wo die Hautkarte schon Lippenrot zeigt)
    rg = (col[:, 2] - col[:, 1]) / (col[:, 2] + col[:, 1] + 1); base_rg = np.median(rg[front > 0.9]); lipm = smooth(0.25, 0.6, g['lips']) * smooth(base_rg + 0.035, base_rg + 0.075, rg)
    put(lipm * 0.62, hexc('#a4504c'))
    # Haaransatz: Schatten und feine Härchen unter der Kante des Haars
    hl = smooth(-9, -0.5, g['hair']) * (0.55 + 0.45 * pt.noise3(p, 0.0018, 51, 1))
    put(np.maximum(hl * 0.8, smooth(-0.5, 1.5, g['hair'])), hexc('#141112'))
    ctx['head'] = dict(valid=valid, p=p, uv2=uv2, T=T, P=hd2['P'])
    img = np.zeros((SZ, SZ, 3), np.float32); img[valid] = col; img = pt.pad_fill(img, valid)
    img = bake_brows(ctx, img)
    pt.save(os.path.join(out, 'head-color.jpg'), img.astype(np.uint8), 92); pt.save(os.path.join(out, 'head-color-s.jpg'), pt.fit(img.astype(np.uint8), SZ // 2, SZ // 2), 88)
    arc_m = 0.085 * math.radians(100) / (0.41 * SZ)
    ctx['report']['Kopftextur'] = f"{SZ}², Gesicht um die Kopfachse abgewickelt: {arc_m * 1000:.2f} mm je Bildpunkt quer, {(ymax - ymin) / (0.874 * SZ) * 1000:.2f} mm hoch; {len(others)} Nebeninseln"
    return hd2

def bake_brows(ctx, img):
    """Brauen in die Kopftextur malen: jeder Punkt der Brauenfläche sucht seine Stelle auf der Haut."""
    bp = ctx['parts'].get('eyebrows'); hd = ctx['head']; SZ = img.shape[0]; cfg = ctx['cfg']
    if bp is None: return img
    sco = hd['P'][hd['T']]; suv = hd['uv2'][hd['T']]; tree = cKDTree(sco.mean(1)); _, near = tree.query(bp['co'], k=14)
    vuv = np.zeros((len(bp['co']), 2))
    for i, q in enumerate(bp['co']):
        best = 1e9
        for t in near[i]:
            a, b, c = sco[t]; n_ = np.cross(b - a, c - a); n2 = n_ @ n_
            if n2 < 1e-18: continue
            q_ = q - n_ * ((q - a) @ n_) / n2
            w0 = np.cross(b - q_, c - q_) @ n_ / n2; w1 = np.cross(c - q_, a - q_) @ n_ / n2; w = np.clip([w0, w1, 1 - w0 - w1], 0, None); w /= w.sum()
            d = np.linalg.norm(w @ sco[t] - q)
            if d < best: best = d; vuv[i] = w @ suv[t]
    _, ba = pt.load(bp['tex']['diffuseTexture'], True); bh, bw = ba.shape
    layer = np.zeros((SZ, SZ), np.float32)
    for tri in bp['tl']:
        src = (bp['uv'][tri] * [bw, -bh] + [0, bh]).astype(np.float32); dst = (vuv[bp['lv'][tri]] * SZ).astype(np.float32)
        x0, y0 = np.floor(dst.min(0)).astype(int) - 1; x1, y1 = np.ceil(dst.max(0)).astype(int) + 2
        if x1 - x0 > 700 or y1 - y0 > 700 or x0 < 0 or y0 < 0 or abs((src[1, 0] - src[0, 0]) * (src[2, 1] - src[0, 1]) - (src[1, 1] - src[0, 1]) * (src[2, 0] - src[0, 0])) < 1e-6: continue
        M = cv2.getAffineTransform(np.ascontiguousarray(src), np.ascontiguousarray(dst - [x0, y0], np.float32))
        patch = cv2.warpAffine(ba, M, (int(x1 - x0), int(y1 - y0)), flags=cv2.INTER_LINEAR).astype(np.float32) / 255
        mk = np.zeros(patch.shape, np.uint8); cv2.fillConvexPoly(mk, np.round(dst - [x0, y0]).astype(np.int32), 1); mk = cv2.dilate(mk, np.ones((3, 3), np.uint8))
        reg = layer[y0:y1, x0:x1]; np.maximum(reg, patch * mk, out=reg)
    k_ = int(cfg.get('brow_fat', 9)); layer = cv2.dilate(layer, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k_, max(3, k_ * 2 // 3))))
    grain = cv2.resize(np.random.default_rng(3).random((SZ // 3, SZ // 24), dtype=np.float32), (SZ, SZ), interpolation=cv2.INTER_LINEAR)
    layer = np.clip(cv2.GaussianBlur(layer, (0, 0), 3.0) * cfg.get('brow_gain', 1.55) * (0.72 + 0.4 * grain), 0, cfg.get('brow_max', 0.9))[:, :, None]
    return img * (1 - layer) + hexc(cfg.get('brow_color', '#241c18')) * layer
