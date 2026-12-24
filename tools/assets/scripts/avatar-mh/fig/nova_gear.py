"""Zubehör der Figur „Nova“ (Platz „gear“): Schnürstiefel (Form aus MakeHuman, Sohle verstärkt, Schnürung/Ösen/Riemen gemalt),
Gürtelschnalle mit Türkis, Anhänger am Halsband, goldene Creolen, Augen."""
import os, math
import numpy as np, cv2
import paint as pt
from paint import smooth, hexc
from mesh import merge
from skel import unit, NB

GA = 2048
BOOT = (0, 0, 1536, 1536); EYE = (1536, 0, 512, 512); SW_GOLD = (1560, 600, 128, 128); SW_TEAL = (1760, 600, 128, 128); SW_DARK = (1560, 800, 128, 128); VIS_TOP = (0, 1536, 1024, 512); VIS_BOT = (1024, 1536, 512, 512)
GOLD = hexc('#c9a25c'); TEAL = hexc('#17908c')

def tile_uv(rect, u, v):
    x, y, w, h = rect; return np.stack([(x + u * w) / GA, (y + v * h) / GA], -1)

def box(center, ax, ay, az, hx, hy, hz, bevel=0.25):
    """Abgerundeter Quader (Achsen ax, ay, az; halbe Maße) als Netz mit Normalen."""
    P = []; N = []; T = []
    for axis, sgn in ((0, 1), (0, -1), (1, 1), (1, -1), (2, 1), (2, -1)):
        A = [ax, ay, az]; H = [hx, hy, hz]; n = A[axis] * sgn; u = A[(axis + 1) % 3]; v = A[(axis + 2) % 3]; hu = H[(axis + 1) % 3]; hv = H[(axis + 2) % 3]
        if sgn < 0: u, v, hu, hv = v, u, hv, hu
        c = center + n * H[axis]; i0 = len(P)
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            P.append(c + u * a * hu + v * b * hv); N.append(unit(n + bevel * (u * a + v * b)))
        T += [[i0, i0 + 1, i0 + 2], [i0, i0 + 2, i0 + 3]]
    return np.array(P), np.array(N), np.array(T)

def ellipsoid(center, ax, ay, az, rx, ry, rz, nu=12, nv=8, taper=0.0):
    u, v = np.meshgrid(np.linspace(0, 2 * math.pi, nu, endpoint=False), np.linspace(0, math.pi, nv), indexing='ij')
    sx = np.sin(v) * np.cos(u); sy = np.cos(v); sz = np.sin(v) * np.sin(u)
    k = 1 - taper * (sy * 0.5 + 0.5)                                                   # oben schmaler: Tropfen
    P = center + (ax * (sx * rx * k)[..., None] + ay * (sy * ry)[..., None] + az * (sz * rz * k)[..., None])
    N = unit(ax * (sx / rx)[..., None] + ay * (sy / ry)[..., None] + az * (sz / rz)[..., None])
    i, j = np.meshgrid(np.arange(nu), np.arange(nv - 1), indexing='ij'); a = (i * nv + j).ravel(); b = (((i + 1) % nu) * nv + j).ravel()
    return P.reshape(-1, 3), N.reshape(-1, 3), np.concatenate([np.stack([a, b, a + 1], 1), np.stack([b, b + 1, a + 1], 1)])

def torus(center, n, up, R, r, na=20, nb=7):
    e1 = unit(up - n * (up @ n)); e2 = np.cross(n, e1)
    A, B = np.meshgrid(np.linspace(0, 2 * math.pi, na, endpoint=False), np.linspace(0, 2 * math.pi, nb, endpoint=False), indexing='ij')
    ring = e1 * np.cos(A)[..., None] + e2 * np.sin(A)[..., None]
    P = center + ring * (R + r * np.cos(B))[..., None] + n * (r * np.sin(B))[..., None]; N = unit(ring * np.cos(B)[..., None] + n * np.sin(B)[..., None])
    i, j = np.meshgrid(np.arange(na), np.arange(nb), indexing='ij'); a = (i * nb + j).ravel(); b = (((i + 1) % na) * nb + j).ravel(); c = (i * nb + (j + 1) % nb).ravel(); d = (((i + 1) % na) * nb + (j + 1) % nb).ravel()
    return P.reshape(-1, 3), N.reshape(-1, 3), np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)])

def part(P, N, T, rect, W):
    return dict(P=P, N=N, UV=np.tile(tile_uv(rect, 0.5, 0.5), (len(P), 1)), W=np.tile(W, (len(P), 1)).astype(np.float32), T=T)

def nearest_w(src, p):
    return src['W'][np.argmin(np.linalg.norm(src['P'] - p, axis=1))]

def _vnorm(P_, T_):
    """Punktnormalen aus den Dreiecken."""
    fn = np.cross(P_[T_[:, 1]] - P_[T_[:, 0]], P_[T_[:, 2]] - P_[T_[:, 0]]); N_ = np.zeros_like(P_)
    for k in range(3): np.add.at(N_, T_[:, k], fn)
    return N_ / np.maximum(np.linalg.norm(N_, axis=1, keepdims=True), 1e-12)

def build(ctx):
    sh, R, LM, J, sk, cfg, out, report = (ctx[k] for k in ('sh', 'R', 'LM', 'J', 'sk', 'cfg', 'out', 'report'))
    simple = ctx['simple']; parts = []
    col = np.zeros((GA, GA, 3), np.float32); col[:] = hexc('#1b1a1a'); hgt = np.zeros((GA, GA), np.float32)
    rough = np.full((GA, GA), 0.55, np.float32); metal = np.zeros((GA, GA), np.float32)
    def swatch(rect, c, r, m_):
        x, y, w, h = rect; col[y:y + h, x:x + w] = c; rough[y:y + h, x:x + w] = r; metal[y:y + h, x:x + w] = m_
    swatch(SW_GOLD, GOLD * 1.05, 0.28, 1.0); swatch(SW_TEAL, TEAL, 0.12, 0.0); swatch(SW_DARK, hexc('#161515'), 0.5, 0.0)

    # ── Stiefel
    bkey = [k for k in ctx['parts'] if 'boots' in k][0]
    b = simple(ctx['parts'][bkey]); P = b['P'].copy()
    for sg in (1, -1):
        on = P[:, 0] * sg > 0; q = P[on]; y0 = q[:, 1].min(); xc = np.median(q[q[:, 1] < y0 + 0.03][:, 0]); zc = q[q[:, 1] < y0 + 0.03][:, 2].mean()
        # Schaft kürzen (Vorlage: Stiefel bis zur halben Wade): was über der Schnittkante liegt, wird zu einem gepolsterten Rand gestaucht
        ycut = cfg.get('boot_top', 0.300); over = np.clip(q[:, 1] - ycut, 0, None); top_ = q[:, 1].max() - ycut
        lx = np.median(q[q[:, 1] > ycut][:, 0]); lz = np.median(q[q[:, 1] > ycut][:, 2]); f_ = over / max(top_, 1e-6)
        q[:, 1] = np.where(over > 0, ycut + 0.010 * np.sin(f_ * math.pi), q[:, 1])
        pull = np.where(over > 0, 0.10 + 0.5 * f_, 0.0)
        q[:, 0] = q[:, 0] + (lx - q[:, 0]) * pull * 0.55; q[:, 2] = q[:, 2] + (lz - q[:, 2]) * pull * 0.55
        low = 1 - smooth(y0 + 0.012, y0 + 0.04, q[:, 1])                               # Sohle: dicker und etwas breiter
        q[:, 1] -= 0.014 * low; q[:, 0] = xc + (q[:, 0] - xc) * (1 + 0.07 * low); q[:, 2] = zc + (q[:, 2] - zc) * (1 + 0.04 * low); P[on] = q
    b['P'] = P; b['UV'] = tile_uv(BOOT, np.clip(b['UV'][:, 0], 0, 1), 1 - np.clip(b['UV'][:, 1], 0, 1))
    A = np.concatenate([b['P'], b['N']], 1).astype(np.float32)
    amap, trimap = pt.rasterize(b['UV'][b['T']], A[b['T']], GA, pad=2.5)
    valid = trimap >= 0; V = amap[valid]; p = V[:, :3].astype(np.float64); n = V[:, 3:6]
    c = np.tile(hexc('#1c1b1b'), (len(p), 1)) * (0.88 + 0.3 * pt.noise3(p, 0.005, 71, 1))[:, None]
    r = np.full(len(p), 0.5, np.float32); mt = np.zeros(len(p), np.float32); h = np.zeros(len(p), np.float32)
    def put(w_, color, rr=None, mm=None, hh=None):
        w_ = np.nan_to_num(w_).astype(np.float32); c[:] = c * (1 - w_)[:, None] + np.asarray(color, np.float32) * w_[:, None]
        if rr is not None: r[:] = r * (1 - w_) + rr * w_
        if mm is not None: mt[:] = mt * (1 - w_) + mm * w_
        if hh is not None: h[:] = h * (1 - w_) + hh * w_
    for sg in (1, -1):
        on = p[:, 0] * sg > 0; q = p[on]; nq = n[on]
        y0 = q[:, 1].min(); ytop = q[:, 1].max(); xc = np.median(q[q[:, 1] > ytop - 0.06][:, 0]); zc = q[q[:, 1] > ytop - 0.06][:, 2].mean(); ztoe = q[:, 2].max()
        w = np.zeros(len(p), np.float32)
        def setw(v): w[:] = 0; w[on] = v; return w
        yy = q[:, 1] - y0
        # Sohle mit Profil, Rand darüber
        ang = np.arctan2(q[:, 0] - xc, q[:, 2] - zc)
        put(setw(1 - smooth(0.030, 0.034, yy)), hexc('#0d0d0d'), rr=0.92, hh=None)
        h[on] += (0.0016 * (np.sin(ang * 26) > 0.2) * (yy < 0.028) * (yy > 0.004)).astype(np.float32)
        put(setw((yy > 0.034) & (yy < 0.040)), hexc('#2c2a28'), rr=0.6, hh=0.0008)
        # Zehenkappe und Fersenkappe: Naht
        put(setw((np.abs(q[:, 2] - (ztoe - 0.062)) < 0.0018) & (yy > 0.04) & (yy < 0.11)), hexc('#3a3836'), hh=-0.0006)
        put(setw((np.abs(q[:, 2] - (zc - 0.035)) < 0.0018) & (yy > 0.04) & (yy < 0.16) & (q[:, 2] < zc)), hexc('#3a3836'), hh=-0.0006)
        # Schnürung: Zunge, gekreuzte Senkel, goldene Ösen
        frontf = smooth(0.25, 0.5, nq @ np.array([0, 0.45, 0.9])); s_ = q[:, 1] - 0.5 * (q[:, 2] - zc)
        lace_zone = frontf * (yy > 0.085) * (q[:, 1] < ytop - 0.054) * (q[:, 2] < ztoe - 0.065)
        u = (q[:, 0] - xc) / 0.022; f = (s_ / 0.024) % 1.0
        put(setw(lace_zone * (np.abs(u) < 1.0)), hexc('#242322'), rr=0.62, hh=-0.0008)
        cross = (np.abs(u - (2 * f - 1)) < 0.2) | (np.abs(u + (2 * f - 1)) < 0.2)
        put(setw(lace_zone * (np.abs(u) < 1.06) * cross), hexc('#3b3a39'), rr=0.8, hh=0.0012)
        eyelet = ((np.abs(u) - 1.2) / 0.2) ** 2 + ((np.minimum(f, 1 - f)) * 0.024 / 0.0042) ** 2 < 1
        put(setw(lace_zone * eyelet), GOLD, rr=0.3, mm=1.0, hh=0.0009)
        # Schaftrand gepolstert, Riemen mit goldener Schnalle außen
        put(setw(q[:, 1] > ytop - 0.016), hexc('#232221'), rr=0.6, hh=0.0012)
        strap = np.abs(q[:, 1] - (ytop - 0.040)) < 0.010
        put(setw(strap), hexc('#161515'), rr=0.45, hh=0.0013)
        outer = smooth(0.5, 0.8, nq[:, 0] * sg)
        bz = (q[:, 2] - zc) / 0.015; by = (q[:, 1] - (ytop - 0.040)) / 0.015
        put(setw(outer * (np.maximum(np.abs(bz), np.abs(by)) < 1.0) * (np.maximum(np.abs(bz), np.abs(by)) > 0.62)), GOLD, rr=0.3, mm=1.0, hh=0.002)
    for img, vals in ((col, c), (rough, r), (metal, mt), (hgt, h)):
        tmp = np.zeros((GA, GA) + vals.shape[1:], np.float32); tmp[valid] = vals; tmp = pt.pad_fill(tmp, valid)
        x, y, w_, h_ = BOOT; img[y:y + h_, x:x + w_] = tmp[y:y + h_, x:x + w_]
    area = 0.5 * np.linalg.norm(np.cross(b['P'][b['T'][:, 1]] - b['P'][b['T'][:, 0]], b['P'][b['T'][:, 2]] - b['P'][b['T'][:, 0]]), axis=1).sum()
    texel = math.sqrt(area / max(1, valid.sum())); parts.append(b)

    # ── Augen
    ep = ctx['parts'].get('eyes')
    if ep is not None:
        e = simple(ep); e['UV'] = tile_uv(EYE, np.clip(e['UV'][:, 0], 0, 1), 1 - np.clip(e['UV'][:, 1], 0, 1)); parts.append(e)
        x, y, w_, h_ = EYE; col[y:y + h_, x:x + w_] = pt.fit(pt.load(ep['tex']['diffuseTexture']), w_, h_); rough[y:y + h_, x:x + w_] = 0.1

    # ── Gürtelschnalle: goldener Rahmen, türkiser Stein
    belt = sh[R['BELT']]; i = np.argmax(belt['P'][:, 2] - 4 * np.abs(belt['P'][:, 0])); ctr = belt['P'][i].copy(); ctr[0] = 0
    ys = belt['P'][np.abs(belt['P'][:, 0]) < 0.02][:, 1]; ctr[1] = (ys.min() + ys.max()) / 2
    nz = unit(belt['N'][i] * [0, 1, 1]); ax = np.array([1.0, 0, 0]); ay = np.cross(nz, ax); Wb = belt['W'][i]
    Pp, Np, Tp = box(ctr + nz * 0.003, ax, ay, nz, 0.027, 0.0205, 0.004); parts.append(part(Pp, Np, Tp, SW_GOLD, Wb))
    Pp, Np, Tp = box(ctr + nz * 0.0075, ax, ay, nz, 0.017, 0.0125, 0.0022, bevel=0.6); parts.append(part(Pp, Np, Tp, SW_TEAL, Wb))
    # ── Anhänger am Halsband: Tropfen in Goldfassung
    ch = sh[R['CHOKER']]; i = np.argmax(ch['P'][:, 2] - 4 * np.abs(ch['P'][:, 0])); pc = ch['P'][i].copy(); pc[0] = 0; Wc = ch['W'][i]
    nz = unit(ch['N'][i] * [0, 1, 1]); ay = unit(np.array([0, 1.0, 0]) - nz * nz[1]); ax = np.cross(ay, nz)
    Pp, Np, Tp = ellipsoid(pc + nz * 0.0035 - ay * 0.013, ax, ay, nz, 0.0068, 0.0098, 0.0030, taper=0.45); parts.append(part(Pp, Np, Tp, SW_GOLD, Wc))
    Pp, Np, Tp = ellipsoid(pc + nz * 0.0052 - ay * 0.0135, ax, ay, nz, 0.0048, 0.0075, 0.0030, taper=0.45); parts.append(part(Pp, Np, Tp, SW_TEAL, Wc))
    Pp, Np, Tp = torus(pc + nz * 0.003 - ay * 0.002, ax, ay, 0.0028, 0.0007, 10, 5); parts.append(part(Pp, Np, Tp, SW_GOLD, Wc))
    # ── Creolen: goldene Ringe an den Ohrläppchen
    hs = ctx['head_skin']; Ph = hs['P']; hW = np.zeros(NB, np.float32); hW[sk.idx['Bip01_Head']] = 1; eye = LM['eye']; ears = {}
    for sg in (1, -1):
        cand = (Ph[:, 0] * sg > 0) & (Ph[:, 1] > eye[1] - 0.075) & (Ph[:, 1] < eye[1] + 0.02) & (Ph[:, 2] < eye[2] - 0.07) & (Ph[:, 2] > eye[2] - 0.16)
        q = Ph[cand]; far = q[np.abs(q[:, 0]) > np.abs(q[:, 0]).max() - 0.02]                # Ohrmuschel: die seitlich äußersten Punkte
        lobe = far[np.argmin(far[:, 1])]; ears[sg] = lobe
        Rr = 0.0125; nrm_ = unit(np.array([sg * 0.94, 0, 0.34]))
        Pp, Np, Tp = torus(lobe + [sg * 0.002, -Rr * 0.86, 0.002], nrm_, np.array([0, 1.0, 0]), Rr, 0.0011, 22, 6); parts.append(part(Pp, Np, Tp, SW_GOLD, hW))
    # ── Schirm der Kappe: gebogene Platte an der vorderen Kante, oben Tarnstoff mit Steppreihen, unten dunkel
    from nova_paint import camo
    m_ = ctx['m']; C_ = LM['headC']; ed = np.where(np.abs(m_.F['hb_lo']) < 1e-6)[0]; pe = m_.P[ed]
    ph_ = np.degrees(np.arctan2(pe[:, 0], pe[:, 2] - C_[2])); kk = np.abs(ph_) < 80; pe = pe[kk]; ph_ = np.abs(ph_[kk]); rh_ = np.hypot(pe[:, 0], pe[:, 2] - C_[2])
    bn = np.arange(0, 80, 6.0); bi = np.clip(np.digitize(ph_, bn) - 1, 0, len(bn) - 1); ok = [i for i in range(len(bn)) if (bi == i).any()]
    rb = np.array([rh_[bi == i].mean() for i in ok]); yb = np.array([pe[bi == i][:, 1].mean() for i in ok]); pc_ = bn[ok] + 3.0
    A0 = float(cfg.get('visor_half', 57.0)); L0 = float(cfg.get('visor_len', 0.080)); tl = math.radians(float(cfg.get('visor_tilt', 9.0))); fdir = np.array([0, -math.sin(tl), math.cos(tl)]); ndir = np.array([0, math.cos(tl), math.sin(tl)])
    def brim(a, r):
        f = a * A0; rr = np.interp(np.abs(f), pc_, rb) + 0.0042; y = np.interp(np.abs(f), pc_, yb) - 0.0015
        base = np.stack([rr * np.sin(np.radians(f)), y, C_[2] + rr * np.cos(np.radians(f))], -1)
        return base + fdir * (r * L0 * np.cos(a * math.pi / 2) ** 0.75)[..., None] + np.array([0, -1.0, 0]) * (0.007 * a * a * r)[..., None]
    na, nr = 29, 8; aa, rr_ = np.meshgrid(np.linspace(-1, 1, na), np.linspace(0, 1, nr), indexing='ij'); mid = brim(aa.ravel(), rr_.ravel())
    def vis_uv(rect): x, y, w, h = rect; return np.stack([(x + 4 + (w - 8) * (aa.ravel() + 1) / 2) / GA, (y + 4 + (h - 8) * rr_.ravel()) / GA], 1)
    i_, j_ = np.meshgrid(np.arange(na - 1), np.arange(nr - 1), indexing='ij'); q0 = (i_ * nr + j_).ravel(); q1 = q0 + nr; q2 = q0 + 1; q3 = q1 + 1
    Tt = np.concatenate([np.stack([q0, q2, q1], 1), np.stack([q1, q2, q3], 1)]); nv = len(mid); Wv = np.tile(hW, (nv, 1))
    e_ = np.arange(na - 1) * nr + nr - 1; Te = np.concatenate([np.stack([e_, e_ + nv, e_ + nr], 1), np.stack([e_ + nr, e_ + nv, e_ + nr + nv], 1)])     # Kante vorn: verbindet oben und unten
    Pt_, Pb_ = mid + ndir * 0.0017, mid - ndir * 0.0017
    top_ = dict(P=Pt_, N=_vnorm(Pt_, Tt), UV=vis_uv(VIS_TOP), W=Wv, T=Tt); bot_ = dict(P=Pb_, N=_vnorm(Pb_, Tt[:, [0, 2, 1]]), UV=vis_uv(VIS_BOT), W=Wv, T=Tt[:, [0, 2, 1]])
    if (top_['N'][:, 1].mean() < 0): top_['T'] = top_['T'][:, [0, 2, 1]]; top_['N'] = -top_['N']; bot_['T'] = bot_['T'][:, [0, 2, 1]]; bot_['N'] = -bot_['N']; Te = Te[:, [0, 2, 1]]
    rim_ = dict(P=np.concatenate([Pt_, Pb_]), N=np.tile(fdir, (2 * nv, 1)), UV=np.concatenate([vis_uv(VIS_BOT)] * 2), W=np.tile(hW, (2 * nv, 1)), T=Te)
    parts += [top_, bot_, rim_]
    for rect, gain in ((VIS_TOP, 1.0), (VIS_BOT, 0.42)):
        x, y, w, h = rect; ga, gr = np.meshgrid(np.linspace(-1, 1, w), np.linspace(0, 1, h)); pp = brim(ga.ravel(), gr.ravel()).astype(np.float32)
        c = camo(pp).reshape(h, w, 3) * gain; rows = np.zeros((h, w), np.float32)
        if gain == 1.0:
            for r0 in (0.16, 0.32, 0.48, 0.64, 0.80, 0.94): rows = np.maximum(rows, np.exp(-((gr - r0) / 0.006) ** 2).astype(np.float32))
            c = c * (1 - 0.38 * rows[..., None]); hgt[y:y + h, x:x + w] = -0.0003 * rows
        if cfg.get('worn', True):                                   # Schirm: ausgeblichen, vordere Kante abgestoßen und ausgefranst, ein kleiner Riss
            rw = np.random.default_rng(5); wn = cv2.resize(rw.random((h // 32, w // 32)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); sp_ = cv2.resize(rw.random((h // 3, w // 3)).astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)
            lm = (c @ np.array([0.11, 0.59, 0.30], np.float32))[..., None] * np.array([0.80, 0.88, 0.92], np.float32) + 26
            f_ = np.clip(0.34 * smooth(0.45, 0.75, wn) + 0.75 * smooth(0.90, 0.985, gr) * smooth(0.35, 0.6, sp_), 0, 0.85)[..., None]; c = c * (1 - f_) + (lm * 1.15 + 10) * f_
            if gain == 1.0:
                tear = (np.abs(ga - 0.38 - 0.25 * (1 - gr)) < 0.012 + 0.05 * np.clip(gr - 0.72, 0, 1)) & (gr > 0.72)
                c[tear] = hexc('#171613'); c[cv2.dilate(tear.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & ~tear & (sp_ > 0.4)] = hexc('#cfc6b2')
        col[y:y + h, x:x + w] = c; rough[y:y + h, x:x + w] = 0.9; metal[y:y + h, x:x + w] = 0
    if cfg.get('worn', True):                                       # Stiefel: Staub und abgestoßene Stellen
        x, y, w, h = BOOT; rw = np.random.default_rng(9); n1 = cv2.resize(rw.random((h // 48, w // 48)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); n2 = cv2.resize(rw.random((h // 6, w // 6)).astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)
        dust = (0.30 * smooth(0.5, 0.8, n1) + 0.22 * smooth(0.74, 0.86, n2))[..., None]
        col[y:y + h, x:x + w] = col[y:y + h, x:x + w] * (1 - dust) + hexc('#6b6252') * dust; rough[y:y + h, x:x + w] = np.minimum(1, rough[y:y + h, x:x + w] + 0.3 * dust[..., 0])
    ctx['ears'] = ears
    gear = merge(parts)
    pt.save(os.path.join(out, 'gear-color.jpg'), np.clip(col, 0, 255).astype(np.uint8), 90); pt.save(os.path.join(out, 'gear-color-s.jpg'), pt.fit(np.clip(col, 0, 255).astype(np.uint8), GA // 2, GA // 2), 88)
    pt.save(os.path.join(out, 'gear-normal.jpg'), pt.fit(pt.normal_from_height(cv2.GaussianBlur(hgt, (0, 0), 0.8), 1.0 / texel), GA // 2, GA // 2), 90)
    orm = np.dstack([metal, rough, np.ones((GA, GA), np.float32)]) * 255
    pt.save(os.path.join(out, 'gear-rough.jpg'), pt.fit(orm.astype(np.uint8), GA // 2, GA // 2), 90)
    report['Zubehör'] = f"Stiefel {len(b['T'])} Dreiecke ({texel * 1000:.2f} mm je Bildpunkt), Schnalle, Anhänger, Creolen; gesamt {len(gear['T'])}; Ohrläppchen bei {np.round(ears[1], 3).tolist()}"
    return gear


# ───────────────────────────────────────────────────────── Sonnenbrille (Platz „glass“) ──
def tube(path, r, sides=5, closed=False):
    """Dünnes Rohr entlang einer Punktfolge."""
    path = np.asarray(path, float); n = len(path)
    tg = unit((np.roll(path, -1, 0) - np.roll(path, 1, 0)) if closed else np.gradient(path, axis=0))
    ref = np.array([0, 0, 1.0]); e1 = unit(np.cross(tg, ref) + 1e-9 * np.array([1.0, 0, 0])); e2 = np.cross(tg, e1)
    a = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    ring = e1[:, None, :] * np.cos(a)[None, :, None] + e2[:, None, :] * np.sin(a)[None, :, None]
    P = (path[:, None, :] + ring * r).reshape(-1, 3); N = ring.reshape(-1, 3)
    m_ = n if closed else n - 1
    i, j = np.meshgrid(np.arange(m_), np.arange(sides), indexing='ij'); A = (i * sides + j).ravel(); B = (((i + 1) % n) * sides + j).ravel(); C_ = (i * sides + (j + 1) % sides).ravel(); D_ = (((i + 1) % n) * sides + (j + 1) % sides).ravel()
    return P, N, np.concatenate([np.stack([A, B, C_], 1), np.stack([B, D_, C_], 1)])

def glasses(ctx):
    """Pilotenbrille: schmale goldene Fassung, leicht getönte durchsichtige Gläser (oben dunkler) – die Augen bleiben zu sehen."""
    LM, sk, out, cfg = ctx['LM'], ctx['sk'], ctx['out'], ctx['cfg']
    from scipy.spatial import cKDTree
    hs = ctx['head_skin']['P']; eye = LM['eye']; tree = cKDTree(hs[:, :2])
    def face_z(x, y):
        idx_ = tree.query_ball_point([x, y], 0.006); zz = hs[idx_][:, 2] if idx_ else np.array([eye[2]])
        return float(zz.max())
    a, b = cfg.get('lens_size', [0.0268, 0.0215]); cy = eye[1] - 0.0030; parts = []; W = np.zeros(NB, np.float32); W[sk.idx['Bip01_Head']] = 1
    FR = lambda P_, N_, T_: dict(P=P_, N=N_, UV=np.tile([0.12, 0.5], (len(P_), 1)), W=np.tile(W, (len(P_), 1)), T=T_)
    t = np.linspace(0, 2 * math.pi, 40, endpoint=False); rims = {}
    # Pilotenform: oben fast gerade und außen leicht angehoben, außen schräg, unten rund zur Wange (u nach außen, v nach oben)
    from scipy.interpolate import splprep, splev
    cp = np.array(cfg.get('lens_shape', [[-0.86, 0.70], [0.0, 0.84], [0.90, 0.92], [1.0, 0.30], [0.70, -0.66], [0.02, -1.0], [-0.70, -0.70], [-0.98, 0.06]]), float); cp = np.vstack([cp, cp[:1]])
    tck, _ = splprep([cp[:, 0], cp[:, 1]], per=True, s=0); shape = np.array(splev(np.linspace(1, 0, 40, endpoint=False), tck))   # gegen den Uhrzeigersinn: Vorderseite zeigt nach vorn
    # Abstand vor dem Gesicht: so weit vorn, dass Fassung und Gläser weder Brauen noch Wimpern berühren
    zs = [face_z(sg * (0.0325 + a * math.cos(q)), cy + b * 0.9 * math.sin(q)) for sg in (1, -1) for q in t[::3]] + [face_z(0.0325, cy), face_z(0, cy + 0.004)]
    z0 = max(max(zs[:-1]) + 0.0025, eye[2] + 0.021, zs[-1] + 0.006)
    for sg in (1, -1):
        cx = sg * 0.0325
        ex, ey = shape[0] * a, shape[1] * b
        X = cx + sg * ex; Y = cy + ey
        Z = z0 - 0.16 * np.clip(np.abs(X) - 0.02, 0, None) + 0.12 * (Y - cy) - ((X - cx) ** 2 + (Y - cy) ** 2) / 0.22
        rim = np.stack([X, Y, Z], 1); rims[sg] = rim
        Pp, Np, Tp = tube(rim, 0.00085, 5, closed=True); parts.append(FR(Pp, Np, Tp))
        ctr = np.array([cx, cy, z0 - 0.16 * (abs(cx) - 0.02) + 0.0006]); Pl = np.vstack([ctr, rim]); n_ = len(rim)
        Tl = np.stack([np.zeros(n_, int), 1 + np.arange(n_), 1 + (np.arange(n_) + 1) % n_], 1)
        if sg < 0: Tl = Tl[:, [0, 2, 1]]
        uvl = np.vstack([[0.62, 0.5], np.stack([0.62 + 0.34 * (ex / a), 0.5 - 0.46 * (ey / b)], 1)])
        parts.append(dict(P=Pl, N=np.tile(unit(np.array([sg * 0.12, 0.1, 1.0])), (len(Pl), 1)), UV=uvl, W=np.tile(W, (len(Pl), 1)), T=Tl))
        # Bügel: vom oberen Außenrand gerade nach hinten zum Ohr, dort leicht abwärts
        hinge = rim[np.argmax(sg * X + 0.6 * Y)] + [sg * 0.001, 0, -0.001]; lobe = ctx['ears'][sg]
        side_pts = hs[hs[:, 0] * sg > 0.03]; tr2 = cKDTree(side_pts[:, 1:])
        def out_x(y, z, rad=0.005):
            ii = tr2.query_ball_point([y, z], rad); return sg * (np.abs(side_pts[ii][:, 0]).max() + 0.0012) if ii else hinge[0]
        ey_ = lobe[1] + 0.047; ez = lobe[2] - 0.004                                     # Ohransatz oben
        path = [hinge]
        for f in (0.35, 0.7, 1.0):
            y_ = hinge[1] + (ey_ - hinge[1]) * f; z_ = hinge[2] + (ez - hinge[2]) * f
            path.append(np.array([max(abs(out_x(y_, z_)), abs(hinge[0]) * (1 - f) + abs(lobe[0] - sg * 0.004) * f) * sg if f < 1 else (lobe[0] - sg * 0.002), y_, z_]))
        e = path[-1]; path += [e + [-sg * 0.001, -0.010, -0.011], e + [-sg * 0.003, -0.026, -0.015]]
        Pp, Np, Tp = tube(np.array(path), 0.00075, 4); parts.append(FR(Pp, Np, Tp))
    # Doppelsteg über der Nase
    for dy, bow in ((0.0155, 0.0), (0.004, 0.0035)):
        pl = rims[1][np.argmin(np.abs(rims[1][:, 1] - (cy + dy)) + 10 * np.clip(rims[1][:, 0] - 0.02, 0, None))]; pr = pl * [-1, 1, 1]
        mid = (pl + pr) / 2 + [0, bow * 0.4, bow]
        Pp, Np, Tp = tube(np.array([pl, (pl + mid) / 2 + [0, bow * 0.2, bow * 0.6], mid, (pr + mid) / 2 + [0, bow * 0.2, bow * 0.6], pr]), 0.0008, 5); parts.append(FR(Pp, Np, Tp))
    g = merge(parts)
    # kleine Texturen: links Gold (Fassung, deckend), rechts die Tönung (oben dunkler, unten fast klar)
    S_ = 256; col = np.zeros((S_, S_, 3), np.float32); al = np.zeros((S_, S_), np.float32); orm = np.zeros((S_, S_, 3), np.float32)
    col[:, :64] = GOLD * 1.05; al[:, :64] = 1.0; orm[:, :64] = (255, 0.3 * 255, 255)
    yy = np.linspace(0, 1, S_)[:, None]; tint = hexc(cfg.get('lens_tint', '#5a3220'))
    col[:, 64:] = tint; al[:, 64:] = np.repeat(np.interp(yy, [0, 0.35, 1], cfg.get('lens_alpha', [0.80, 0.54, 0.20])), S_ - 64, 1); orm[:, 64:] = (0, 0.06 * 255, 255)                     # B-G-R: Gläser nicht metallisch
    pt.save(os.path.join(out, 'glass-color.jpg'), col.astype(np.uint8), 92); cv2.imwrite(os.path.join(out, 'glass-alpha.jpg'), (al * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95]); pt.save(os.path.join(out, 'glass-rough.jpg'), orm.astype(np.uint8), 92)
    ctx['report']['Brille'] = f"{len(g['T'])} Dreiecke, Gläser {z0 - eye[2]:.3f} m vor der Augenmitte"
    return g
