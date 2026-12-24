"""Haar der Figur „Nova“: anliegende Kappe am Kopf (zurückgekämmt), hoher Pferdeschwanz aus Haarkarten mit dichtem Kern,
Strähnen am Gesicht, Wimpern. Der Pferdeschwanz fällt über das Jetpack und hängt mit dem Rücken mit (Gewichte an Kopf → Rücken)."""
import os, math
import numpy as np, cv2
import cairocffi as cairo
import paint as pt
from paint import smooth, hexc
from mesh import merge
from skel import unit, NB

AW, AH = 2048, 2048                 # Haar-Atlas: oben Karten (8 Spalten), unten links Kappe, unten Mitte Wimpern
NCOL = 8; CARD_W = AW // NCOL; CARD_H = 1024
CAP = (0, 1024, 1024, 1024); LASH = (1024, 1024, 512, 512); SOLID = (1600, 1100, 300, 800)

def _strands(w, h, seed, n, len_lo, solid_to, lw=(1.6, 3.4), wave=5.0):
    """Deckkraft einer Haarkarte: oben dicht, nach unten lösen sich einzelne Haare; Kanten laufen weich aus."""
    s = cairo.ImageSurface(cairo.FORMAT_A8, w, h); c = cairo.Context(s); c.set_source_rgba(0, 0, 0, 1); c.set_line_cap(cairo.LINE_CAP_ROUND)
    rng = np.random.default_rng(seed)
    for _ in range(n):
        x0 = rng.uniform(0.10, 0.90) * w; L = rng.uniform(len_lo, 1.0) * h; a = rng.uniform(0, wave); f = rng.uniform(0.6, 1.6); ph = rng.uniform(0, 6.28); dr = rng.uniform(-0.05, 0.05) * w
        c.set_line_width(rng.uniform(*lw)); c.move_to(x0, 0)
        for i in range(1, 25):
            y = L * i / 24; c.line_to(x0 + dr * (y / h) + a * math.sin(f * 6.28 * y / h + ph) * (y / h), y)
        c.stroke()
    al = np.frombuffer(s.get_data(), np.uint8).reshape(h, s.get_stride())[:, :w].astype(np.float32) / 255
    yy = (np.arange(h) / h)[:, None]; xx = (np.arange(w) / w)[None, :]
    solid = (1 - smooth(solid_to * 0.4, solid_to, yy)) * smooth(0.02, 0.14, xx) * smooth(0.98, 0.86, xx) if solid_to > 0 else 0.0
    return np.clip(np.maximum(al, solid), 0, 1)
def _streaks(w, h, seed, base, hi):
    """Farbe: feine Längsstreifen (einzelne Haare), wenige hellere Strähnen."""
    rng = np.random.default_rng(seed)
    fine = cv2.resize(rng.random((1, max(2, w // 2)), dtype=np.float32), (w, 1), interpolation=cv2.INTER_LINEAR)
    wide = cv2.resize(rng.random((1, max(2, w // 22)), dtype=np.float32), (w, 1), interpolation=cv2.INTER_CUBIC)
    along = cv2.resize(rng.random((max(2, h // 90), max(2, w // 30)), dtype=np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    v = np.clip(0.25 * fine + 0.55 * wide ** 2 + 0.2 * along, 0, 1) ** 1.6
    _streaks.last = v
    return base[None, None, :] * (1 - v[:, :, None]) + hi[None, None, :] * v[:, :, None]

def atlas(ctx):
    cfg = ctx['cfg']; base = hexc(cfg.get('hair_base', '#0f0d0e')); hi = hexc(cfg.get('hair_hi', '#4b403b'))
    col = np.zeros((AH, AW, 3), np.float32); col[:] = base; al = np.zeros((AH, AW), np.float32); hgt = np.zeros((AH, AW), np.float32)
    for k in range(NCOL):
        x = k * CARD_W
        col[0:CARD_H, x:x + CARD_W] = _streaks(CARD_W, CARD_H, 100 + k, base, hi); hgt[0:CARD_H, x:x + CARD_W] = _streaks.last
        al[0:CARD_H, x:x + CARD_W] = _strands(CARD_W, CARD_H, 200 + k, n=84 if k < 6 else 26, len_lo=0.7 if k < 6 else 0.4, solid_to=0.72 if k < 6 else 0.2, lw=(2.2, 4.6) if k < 6 else (1.4, 2.8))
    x, y, w, h = CAP
    col[y:y + h, x:x + w] = _streaks(w, h, 300, base, hi); hgt[y:y + h, x:x + w] = _streaks.last
    wisps = _strands(w, 150, 301, n=260, len_lo=0.25, solid_to=0.0, lw=(1.2, 2.4), wave=2.0)[::-1]      # Härchen wachsen aus der Kante heraus
    cap_a = np.ones((h, w), np.float32); cap_a[:150] = np.maximum(wisps, smooth(60, 140, np.arange(150))[:, None]); al[y:y + h, x:x + w] = cap_a
    x, y, w, h = SOLID; col[y:y + h, x:x + w] = _streaks(w, h, 400, base * 0.8, hi * 0.6); hgt[y:y + h, x:x + w] = _streaks.last; al[y:y + h, x:x + w] = 1
    lp = ctx['parts'].get('eyelashes')
    if lp is not None:
        x, y, w, h = LASH; _, la = pt.load(lp['tex']['diffuseTexture'], True)
        col[y:y + h, x:x + w] = (14, 14, 16); al[y:y + h, x:x + w] = np.clip(pt.fit(la, w, h).astype(np.float32) / 255 * 1.0, 0, 1)
    out = ctx['out']
    pt.save(os.path.join(out, 'hair-color.jpg'), col.astype(np.uint8), 90); pt.save(os.path.join(out, 'hair-color-s.jpg'), pt.fit(col.astype(np.uint8), AW // 2, AH // 2), 88)
    a8 = (np.nan_to_num(al) * 255).astype(np.uint8)
    pt.save(os.path.join(out, 'hair-normal.jpg'), pt.fit(pt.normal_from_height(cv2.GaussianBlur(hgt, (0, 0), 0.8), 3.2), AW // 2, AH // 2), 90)
    cv2.imwrite(os.path.join(out, 'hair-alpha.jpg'), a8, [cv2.IMWRITE_JPEG_QUALITY, 92]); cv2.imwrite(os.path.join(out, 'hair-alpha-s.jpg'), pt.fit(a8, AW // 2, AH // 2), [cv2.IMWRITE_JPEG_QUALITY, 90])

def rect_uv(rect, u, v):
    x, y, w, h = rect
    return np.stack([(x + u * w) / AW, (y + v * h) / AH], -1)

def catmull(P, n):
    """Glatte Kurve durch die Punkte P (k,3), n Stützstellen."""
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for t in np.linspace(0, len(P) - 1, n):
        i = min(int(t), len(P) - 2); u = t - i; p0, p1, p2, p3 = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    return np.array(out)

def build(ctx, cap):
    """cap: Schale des Kopfhaars {P, N, W, T, src}. Rückgabe: ein Teil {P, N, UV (Ursprung oben links), W, T} für den Platz „hair“."""
    m, LM, cfg, sk, J = ctx['m'], ctx['LM'], ctx['cfg'], ctx['sk'], ctx['J']; idx = sk.idx
    C = LM['headC']; dc = ctx['crown_dir']; e1 = ctx['crown_e1']; e2 = np.cross(dc, e1)
    # ── Kappe: Abwicklung um den Wirbel (psi) und vom Haaransatz zum Wirbel (v)
    P = cap['P']; T = cap['T']; d = unit(P - C)
    psi = np.arctan2(d @ e2, d @ e1); rho = np.arccos(np.clip(d @ dc, -1, 1))
    edge = np.abs(m.F['hair'][cap['src']]) < 1e-6
    bins = np.linspace(-math.pi, math.pi, 73); bi = np.clip(np.digitize(psi[edge], bins) - 1, 0, 71); rmax = np.zeros(72)
    np.maximum.at(rmax, bi, rho[edge]); rmax[rmax == 0] = np.median(rmax[rmax > 0])
    rmax = np.convolve(np.r_[rmax[-2:], rmax, rmax[:2]], np.ones(5) / 5, 'valid')
    ctr = (bins[:-1] + bins[1:]) / 2; rh = np.interp(psi, np.r_[ctr[-1] - 2 * math.pi, ctr, ctr[0] + 2 * math.pi], np.r_[rmax[-1], rmax, rmax[0]])
    v = np.clip(1 - rho / rh, 0, 1) ** 0.85
    Pt = P[T]; cx = Pt[:, :, 0].mean(1); behind = ((Pt.mean(1) - C) @ e1) < 0
    psc = psi[T].copy(); seam = (np.abs(Pt[:, :, 0]) < 1e-7) & behind[:, None]
    psc = np.where(seam, math.pi * np.sign(cx)[:, None], psc)
    uvc = rect_uv(CAP, psc / (2 * math.pi) + 0.5, 0.01 + 0.97 * v[T])
    vi = T.reshape(-1); key = np.concatenate([vi[:, None], np.round(uvc.reshape(-1, 2) * 65536)], 1).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    sv = vi[first]; parts = [dict(P=P[sv], N=cap['N'][sv], UV=uvc.reshape(-1, 2)[first], W=cap['W'][sv], T=inv.reshape(-1, 3))]

    # ── Pferdeschwanz: Mittellinie vom Wirbel hoch, nach hinten, über das Jetpack und dahinter hinab
    base = P[np.argmax(d @ dc)] + dc * 0.004
    pk = cfg.get('pack', {'top': 1.44, 'back': -0.25})
    ctrl = np.array([base - dc * 0.020, base + dc * 0.014, base + dc * 0.042 + [0, 0.010, 0], [0, base[1] - 0.022, base[2] - 0.088], [0, pk['top'] + 0.082, pk['back'] - 0.022],
                     [0, pk['top'] - 0.05, pk['back'] - 0.062], [0, pk['top'] - 0.23, pk['back'] - 0.066], [0, pk['top'] - 0.41, pk['back'] - 0.056], [0, pk['top'] - 0.55, pk['back'] - 0.03]])
    NS = 26; cl = catmull(ctrl, NS); tan = unit(np.gradient(cl, axis=0)); s = np.linspace(0, 1, NS)
    side = unit(np.cross(tan, np.array([1.0, 0, 0])))                         # quer zur Kurve in der Mittelebene; dreht stetig mit (kein Umklappen am Scheitel)
    wide = np.tile(np.array([1.0, 0, 0]), (NS, 1))
    rad_w = np.interp(s, [0, 0.07, 0.16, 0.30, 0.5, 0.8, 1], [0.014, 0.020, 0.034, 0.066, 0.104, 0.098, 0.05])        # halbe Breite des Bündels
    rad_d = np.interp(s, [0, 0.07, 0.16, 0.30, 0.5, 0.8, 1], [0.014, 0.019, 0.030, 0.040, 0.050, 0.046, 0.026])       # halbe Tiefe
    hw = idx['Bip01_Head']; sw = idx['Bip01_Spine2']; nw = idx['Bip01_Neck']
    def weights(p):
        t = smooth(pk['top'] + 0.03, pk['top'] + 0.16, p[:, 1]); W = np.zeros((len(p), NB), np.float32)
        W[:, hw] = t; W[:, sw] = (1 - t); return W
    rng = np.random.default_rng(7)
    def card(theta, rfrac, width, length, col_, wave_a, wave_f, ph, twist):
        k = int(NS * length); k = max(k, 6); ss = s[:k]
        rf = np.interp(ss, [0, 0.30, 0.6], [1.0, 1.0, 0.0]) + rfrac * np.interp(ss, [0, 0.30, 0.6], [0.0, 0.0, 1.0])   # am Ansatz liegen alle Strähnen außen auf der Hülle
        off = wide[:k] * (np.cos(theta) * rad_w[:k] * rf)[:, None] + side[:k] * (np.sin(theta) * rad_d[:k] * rf)[:, None]
        wob = wide[:k] * (wave_a * np.sin(wave_f * ss * 6.28 + ph) * smooth(0.12, 0.4, ss))[:, None] + side[:k] * (0.5 * wave_a * np.cos(wave_f * ss * 6.28 + ph * 1.3) * smooth(0.12, 0.4, ss))[:, None]
        c = cl[:k] + off + wob
        outward = unit(off + side[:k] * 0.004); across = unit(np.cross(tan[:k], outward)); ang = twist * ss
        ac = across * np.cos(ang)[:, None] + outward * np.sin(ang)[:, None]
        wdt = width * np.interp(ss, [0, 0.10, 0.28, 0.55, 1], [0.15, 0.2, 0.4, 1.0, 0.8])
        L = c - ac * wdt[:, None] / 2; Rr = c + ac * wdt[:, None] / 2
        Pn = np.concatenate([L, Rr]); Nn = np.concatenate([outward, outward])
        u0 = col_ * CARD_W; uv = np.concatenate([np.stack([(u0 + 6) / AW * np.ones(k), ss / length * (CARD_H - 4) / AH], 1), np.stack([(u0 + CARD_W - 6) / AW * np.ones(k), ss / length * (CARD_H - 4) / AH], 1)])
        i = np.arange(k - 1); Tn = np.concatenate([np.stack([i, i + k, i + 1], 1), np.stack([i + 1, i + k, i + k + 1], 1)])
        return dict(P=Pn, N=Nn, UV=uv, W=weights(Pn), T=Tn)
    for _ in range(int(cfg.get('hair_cards', 150))):
        parts.append(card(rng.uniform(0, 6.283), rng.uniform(0.5, 1.0) ** 0.5, rng.uniform(0.034, 0.060), rng.uniform(0.66, 1.0) ** 0.7, rng.integers(0, 6), rng.uniform(0.012, 0.032), rng.uniform(1.8, 3.0), rng.uniform(0, 6.28), rng.uniform(-0.45, 0.45)))
    for _ in range(10):    # lose Strähnen außen, dünner
        parts.append(card(rng.uniform(0, 6.283), rng.uniform(0.95, 1.1), rng.uniform(0.018, 0.03), rng.uniform(0.6, 0.95), rng.integers(6, 8), rng.uniform(0.012, 0.03), rng.uniform(1.4, 2.4), rng.uniform(0, 6.28), rng.uniform(-0.6, 0.6)))
    # dichter Kern (undurchsichtig), damit man nicht hindurchsieht
    M = 16; th = np.linspace(0, 2 * math.pi, M, endpoint=False)
    kf = np.interp(s, [0, 0.12, 0.36, 0.6, 1], [0.95, 0.95, 0.92, 0.66, 0.6])
    ring = cl[:, None, :] + wide[:, None, :] * (np.cos(th)[None, :, None] * (rad_w * kf)[:, None, None]) + side[:, None, :] * (np.sin(th)[None, :, None] * (rad_d * kf)[:, None, None])
    nr = unit(ring - cl[:, None, :]); Pk = ring.reshape(-1, 3); x, y, w, h = SOLID
    uvk = np.stack([np.tile((x + 10 + (w - 20) * np.arange(M) / M) / AW, NS), np.repeat((y + 10 + (h - 20) * s) / AH, M)], 1)
    i, j = np.meshgrid(np.arange(NS - 1), np.arange(M), indexing='ij'); a = (i * M + j).ravel(); b = (i * M + (j + 1) % M).ravel(); c_ = a + M; d_ = b + M
    parts.append(dict(P=Pk, N=nr.reshape(-1, 3), UV=uvk, W=weights(Pk), T=np.concatenate([np.stack([a, c_, b], 1), np.stack([b, c_, d_], 1)])))
    # ── Nacken und Ohren: feine Strähnen über den Haaransatz hinaus (sonst wirkt der Nacken rasiert), je Seite zwei Strähnen vor dem Ohr
    from scipy.spatial import cKDTree
    skinP = m.P; tree = cKDTree(skinP); Wh = np.zeros(NB, np.float32); Wh[hw] = 1
    def onskin(q, lift):
        _, ii = tree.query(q); s_ = skinP[ii]; o = unit(np.array([s_[0] - C[0], 0.25 * (s_[1] - C[1]), s_[2] - C[2]])); return s_ + o * lift
    def ribbon(pts, across, width, col_, taper=(0.55, 1.0, 0.4)):
        c = catmull(np.array(pts), 9); k = len(c); ss = np.linspace(0, 1, k); tg = unit(np.gradient(c, axis=0))
        ac = unit(across[None, :] - (tg @ across)[:, None] * tg); wd = width * np.interp(ss, [0, 0.45, 1], taper)
        if ((np.cross(ac, tg) * unit(c - C)).sum(1).mean() < 0): ac = -ac                # Vorderseite (Umlaufsinn) zeigt vom Kopf weg
        L = c - ac * wd[:, None] / 2; Rr = c + ac * wd[:, None] / 2; nn = unit(np.cross(ac, tg))
        u0 = col_ * CARD_W; uv = np.concatenate([np.stack([(u0 + 6) / AW * np.ones(k), ss * (CARD_H - 4) / AH], 1), np.stack([(u0 + CARD_W - 6) / AW * np.ones(k), ss * (CARD_H - 4) / AH], 1)])
        i = np.arange(k - 1); Tn = np.concatenate([np.stack([i, i + k, i + 1], 1), np.stack([i + 1, i + k, i + k + 1], 1)])
        return dict(P=np.concatenate([L, Rr]), N=np.concatenate([nn, nn]), UV=uv, W=np.tile(Wh, (2 * k, 1)), T=Tn)
    up = np.array([0, 1.0, 0]); hl = P[edge]; dh = unit(hl - C); azs = np.degrees(np.arctan2(dh[:, 0], dh[:, 2])); sel = np.abs(azs) > 108; hl = hl[sel][np.argsort(azs[sel])]
    n_f = 0
    if len(hl) > 8:
        for h in hl[np.linspace(0, len(hl) - 1, int(cfg.get('nape_cards', 24 if int(cfg.get('hair_cards', 150)) < 100 else 50))).astype(int)]:
            o = unit(np.array([h[0] - C[0], 0, h[2] - C[2]])); ext = rng.uniform(0.012, 0.034)
            pts = [onskin(h + up * 0.020, 0.0085), onskin(h + up * 0.006, 0.0060), onskin(h - up * 0.45 * ext, 0.0042), onskin(h - up * ext, 0.0030)]
            parts.append(ribbon(pts, np.cross(up, o), rng.uniform(0.016, 0.026), int(rng.integers(0, 8)))); n_f += 1
    hd = np.where(np.linalg.norm(skinP - C, axis=1) < 0.125)[0]; dH = unit(skinP[hd] - C)
    for sg in (1.0, -1.0):
        for az_, el_, ln, wd_ in cfg.get('ear_strands', ((57, 17, 0.090, 0.012), (64, 15, 0.105, 0.011), (72, 13, 0.070, 0.010))):
            dr = np.array([sg * math.sin(math.radians(az_)) * math.cos(math.radians(el_)), math.sin(math.radians(el_)), math.cos(math.radians(az_)) * math.cos(math.radians(el_))])
            wv = rng.uniform(0.003, 0.006); ph0 = rng.uniform(0, 6.28)
            s0 = skinP[hd[np.argmax(dH @ dr)]]; o = unit(np.array([s0[0] - C[0], 0, s0[2] - C[2]])); fw = np.array([0, 0, 1.0])
            pts = [s0 + o * 0.005 + up * 0.014, s0 + o * 0.0075] + [s0 - up * ln * f + fw * (dz + wv * math.sin(3.0 * f + ph0)) + o * lf for f, dz, lf in ((0.35, 0.004, 0.0095), (0.7, 0.003, 0.0100), (1.0, -0.003, 0.0085))]
            for acr in (np.cross(up, o), unit(o + 0.35 * np.cross(up, o))):
                parts.append(ribbon(pts, acr, wd_, int(rng.integers(0, 6)), taper=(0.8, 1.0, 0.35)))
    ctx['report']['Nacken'] = f"{n_f} Strähnen über den Haaransatz, 3 Strähnen je Ohr"
    # Haargummi am Ansatz
    tb = cl[2]; tt = tan[2]; q1 = unit(np.cross(tt, [1.0, 0, 0])); q2 = np.cross(tt, q1); MA, MB = 14, 6
    A_, B_ = np.meshgrid(np.linspace(0, 2 * math.pi, MA, endpoint=False), np.linspace(0, 2 * math.pi, MB, endpoint=False), indexing='ij')
    rr = 0.024 + 0.0065 * np.cos(B_); Pg = tb + (q1 * np.cos(A_)[..., None] + q2 * np.sin(A_)[..., None]) * rr[..., None] + tt * (0.0065 * np.sin(B_))[..., None]
    Ng = unit(Pg - (tb + (q1 * np.cos(A_)[..., None] + q2 * np.sin(A_)[..., None]) * 0.024))
    ii, jj = np.meshgrid(np.arange(MA), np.arange(MB), indexing='ij'); a = (ii * MB + jj).ravel(); b = (((ii + 1) % MA) * MB + jj).ravel(); c_ = (ii * MB + (jj + 1) % MB).ravel(); d_ = (((ii + 1) % MA) * MB + (jj + 1) % MB).ravel()
    Wg = np.zeros((MA * MB, NB), np.float32); Wg[:, hw] = 1
    parts.append(dict(P=Pg.reshape(-1, 3), N=Ng.reshape(-1, 3), UV=np.tile(rect_uv(SOLID, 0.5, 0.02), (MA * MB, 1)), W=Wg, T=np.concatenate([np.stack([a, b, c_], 1), np.stack([b, d_, c_], 1)])))
    # ── Locken am Gesicht: je Seite eine gewellte Strähne vom Haaransatz an der Schläfe vor dem Ohr hinab bis zum Schlüsselbein,
    #    gebaut aus vier schmalen Karten um eine gemeinsame Mittellinie (damit sie Körper hat), dazu ein dünnes Härchen
    for sg in (1, -1):
        for k, (az, drop, wd, nc) in enumerate(()):
            a_ = math.radians(az * sg); el = math.radians(np.interp(az, ctx['hairline'][0], ctx['hairline'][1]) + 2.5)
            dirv = np.array([math.sin(a_) * math.cos(el), math.sin(el), math.cos(a_) * math.cos(el)])
            st = P[np.argmax(d @ dirv)] + dirv * 0.004
            rel = np.array([[0, 0, 0], [0.006, -0.17, 0.008], [0.012, -0.38, 0.008], [0.008, -0.60, 0.002], [0.013, -0.81, -0.002], [0.009, -1.0, 0.002]]) * [sg, drop, 1]
            n_ = 18; cc = catmull(st + rel, n_); tg = unit(np.gradient(cc, axis=0)); outw = unit((cc - C) * [1, 0.2, 1]); ss = np.linspace(0, 1, n_)
            for j in range(nc):
                th_ = 2 * math.pi * j / max(nc, 1) + 0.6 * k; ac = unit(np.cross(tg, outw)); o_ = (ac * math.cos(th_) + outw * math.sin(th_)) * (0.0025 if nc > 1 else 0)
                acj = unit(ac * math.cos(th_ * 0.5) + outw * 0.35 * math.sin(th_)); wdt = wd * np.interp(ss, [0, 0.2, 0.8, 1], [0.55, 1, 0.9, 0.5])
                ctr_ = cc + o_ + outw * 0.0015 * j
                Pn = np.concatenate([ctr_ - acj * wdt[:, None] / 2, ctr_ + acj * wdt[:, None] / 2]); Nn = np.tile(outw, (2, 1))
                col_ = (j + 2 * k) % 6 if nc > 1 else 6; vv = ((0.52 if nc > 1 else 0.15) + (0.47 if nc > 1 else 0.8) * ss) * CARD_H / AH
                uv = np.concatenate([np.stack([(col_ * CARD_W + 70) / AW * np.ones(n_), vv], 1), np.stack([(col_ * CARD_W + CARD_W - 70) / AW * np.ones(n_), vv], 1)])
                i = np.arange(n_ - 1); Tn = np.concatenate([np.stack([i, i + n_, i + 1], 1), np.stack([i + 1, i + n_, i + n_ + 1], 1)])
                Wn = np.zeros((2 * n_, NB), np.float32); Wn[:, hw] = 1
                parts.append(dict(P=Pn, N=Nn, UV=uv, W=Wn, T=Tn))
    # ── Wimpern
    lp = ctx['parts'].get('eyelashes')
    if lp is not None:
        q = ctx['simple'](lp); q['UV'] = rect_uv(LASH, np.clip(q['UV'][:, 0], 0, 1), 1 - np.clip(q['UV'][:, 1], 0, 1)); parts.append(q)
    hair = merge(parts)
    ctx['report']['Haar'] = f"Kappe {len(cap['T'])} Dreiecke, Pferdeschwanz {int(cfg.get('hair_cards', 150)) + 10} Karten + Kern, gesamt {len(hair['T'])} Dreiecke; Wirbel bei {np.round(base, 3).tolist()}"
    return hair
