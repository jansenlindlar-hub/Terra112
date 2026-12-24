"""Netz-Werkzeuge: Eckpunkt-Netz, Schneiden entlang der Null-Linie eines Feldes, Schalen mit Kanten."""
import numpy as np

class Mesh:
    """P Lage, UV, W Gewichte (dicht), VID gemeinsame Punktnummer über UV-Nähte hinweg, T Dreiecke, F Felder je Punkt."""
    def __init__(self, P, UV, W, VID, T):
        self.P, self.UV, self.W, self.VID, self.T = P, UV, W, VID, T
        self.F = {}

    @staticmethod
    def from_part(co, lv, uv, tl, W):
        used = np.unique(tl)
        key = np.concatenate([lv[used][:, None], np.round(uv[used] * 65536)], 1).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        lmap = np.zeros(len(lv), np.int64); lmap[used] = inv.ravel()
        lo = used[first]; vi = lv[lo]
        return Mesh(co[vi].astype(np.float64), uv[lo].astype(np.float64), W[vi].astype(np.float32), vi.astype(np.int64), lmap[tl])

    def slice(self, name, tri_mask=None):
        """Teilt alle Dreiecke, durch die die Null-Linie des Feldes läuft. Neue Punkte liegen genau auf der Linie."""
        f = self.F[name]; f = np.where(np.abs(f) < 1e-9, 1e-9, f); self.F[name] = f
        T = self.T; s = f[T] > 0
        cross = s.any(1) & ~s.all(1)
        if tri_mask is not None: cross &= tri_mask
        if not cross.any(): return np.arange(len(T))
        Tc = T[cross]; sc = s[cross]; r = np.arange(len(Tc))
        lone = np.where(sc.sum(1) == 1, sc.argmax(1), (~sc).argmax(1))
        a = Tc[r, lone]; b = Tc[r, (lone + 1) % 3]; c = Tc[r, (lone + 2) % 3]
        e = np.concatenate([np.stack([a, b], 1), np.stack([a, c], 1)])
        lo = e.min(1); hi = e.max(1); n0 = len(self.P)
        uk, inv = np.unique(lo.astype(np.int64) * (n0 + 1) + hi, return_inverse=True)
        ulo = uk // (n0 + 1); uhi = uk % (n0 + 1)
        # Reihenfolge nach gemeinsamer Punktnummer, damit beide Seiten einer UV-Naht denselben Schnittpunkt rechnen
        sw = self.VID[ulo] > self.VID[uhi]; ulo, uhi = np.where(sw, uhi, ulo), np.where(sw, ulo, uhi)
        t = f[ulo] / (f[ulo] - f[uhi])
        lerp = lambda X: X[ulo] + (X[uhi] - X[ulo]) * t.reshape((-1,) + (1,) * (X.ndim - 1))
        self.P = np.concatenate([self.P, lerp(self.P)]); self.UV = np.concatenate([self.UV, lerp(self.UV)])
        self.W = np.concatenate([self.W, lerp(self.W).astype(np.float32)])
        for k in self.F: self.F[k] = np.concatenate([self.F[k], lerp(self.F[k])])
        self.F[name][n0:] = 0.0
        vmax = int(self.VID.max()) + 1
        vk, vinv = np.unique(np.minimum(self.VID[ulo], self.VID[uhi]) * vmax + np.maximum(self.VID[ulo], self.VID[uhi]), return_inverse=True)
        self.VID = np.concatenate([self.VID, vmax + vinv])
        nab = n0 + inv[:len(a)]; nac = n0 + inv[len(a):]
        newT = np.concatenate([np.stack([a, nab, nac], 1), np.stack([nab, b, c], 1), np.stack([nab, c, nac], 1)])
        keep = np.where(~cross)[0]; src = np.where(cross)[0]
        self.T = np.concatenate([T[keep], newT])
        return np.concatenate([keep, src, src, src])            # Herkunft je neuem Dreieck (für Angaben je Dreieck)

    def tri_mean(self, name): return self.F[name][self.T].mean(1)

    def normals(self):
        """Geglättete Normalen, über UV-Nähte hinweg gleich (nach gemeinsamer Punktnummer)."""
        P, T = self.P, self.T
        fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        acc = np.zeros((int(self.VID.max()) + 1, 3))
        for k in range(3): np.add.at(acc, self.VID[T[:, k]], fn)
        acc /= np.linalg.norm(acc, axis=1, keepdims=True) + 1e-20
        return acc[self.VID]

def shells(mesh, R, N0, offset_of, min_step=0.0003):
    """Je Region eine Fläche im Abstand offset_of(region, punkte) über dem Körper; wo zwei Regionen verschieden hoch
    liegen, schließt eine Kante (Rand) die Stufe. Rückgabe: {region: {P, N, UV, W, T}} – Ränder gehören zur höheren Region."""
    out = {}
    for r in np.unique(R):
        Tr = mesh.T[R == r]; used, inv = np.unique(Tr, return_inverse=True)
        d = offset_of(r, used)
        out[int(r)] = dict(P=mesh.P[used] + N0[used] * d[:, None], N=N0[used].copy(), UV=mesh.UV[used].copy(), W=mesh.W[used].copy(), T=inv.reshape(-1, 3), src=used.copy())
    T = mesh.T; V = mesh.VID[T]; m = len(T)
    a = V.reshape(-1); b = V[:, [1, 2, 0]].reshape(-1)
    key = np.minimum(a, b) * (int(mesh.VID.max()) + 1) + np.maximum(a, b)
    order = np.argsort(key, kind='stable'); ks = key[order]
    same = ks[:-1] == ks[1:]
    i1 = order[:-1][same]; i2 = order[1:][same]                 # zwei Halbkanten derselben Kante
    t1, k1 = i1 // 3, i1 % 3; t2, k2 = i2 // 3, i2 % 3
    diff = R[t1] != R[t2]; t1, k1, t2, k2 = t1[diff], k1[diff], t2[diff], k2[diff]
    rims = {}
    for (ta, ka, tb) in ((t1, k1, t2), (t2, k2, t1)):
        a1 = T[ta, ka]; a2 = T[ta, (ka + 1) % 3]
        for rA in np.unique(R[ta]):
            for rB in np.unique(R[tb][R[ta] == rA]):
                sel = (R[ta] == rA) & (R[tb] == rB)
                p1, p2 = a1[sel], a2[sel]
                dA1, dA2 = offset_of(rA, p1), offset_of(rA, p2); dB1, dB2 = offset_of(rB, p1), offset_of(rB, p2)
                hi = (dA1 + dA2) - (dB1 + dB2) > 2 * min_step
                if not hi.any(): continue
                p1, p2, dA1, dA2, dB1, dB2 = p1[hi], p2[hi], dA1[hi], dA2[hi], dB1[hi], dB2[hi]
                top1 = mesh.P[p1] + N0[p1] * dA1[:, None]; top2 = mesh.P[p2] + N0[p2] * dA2[:, None]
                bot1 = mesh.P[p1] + N0[p1] * dB1[:, None]; bot2 = mesh.P[p2] + N0[p2] * dB2[:, None]
                o = np.cross(mesh.P[p2] - mesh.P[p1], N0[p1] + N0[p2]); o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-20
                rims.setdefault(int(rA), []).append((p1, p2, top1, top2, bot1, bot2, o))
    for rA, lst in rims.items():
        p1 = np.concatenate([x[0] for x in lst]); p2 = np.concatenate([x[1] for x in lst])
        top1, top2, bot1, bot2, o = (np.concatenate([x[i] for x in lst]) for i in range(2, 7))
        # Normalen entlang der Kante glätten
        acc = np.zeros((int(mesh.VID.max()) + 1, 3)); np.add.at(acc, mesh.VID[p1], o); np.add.at(acc, mesh.VID[p2], o)
        acc /= np.linalg.norm(acc, axis=1, keepdims=True) + 1e-20
        n1 = acc[mesh.VID[p1]]; n2 = acc[mesh.VID[p2]]
        q = out[rA]; n0 = len(q['P']); k = len(p1)
        q['P'] = np.concatenate([q['P'], top1, top2, bot1, bot2]); q['N'] = np.concatenate([q['N'], n1, n2, n1, n2])
        q['UV'] = np.concatenate([q['UV'], mesh.UV[p1], mesh.UV[p2], mesh.UV[p1], mesh.UV[p2]])
        q['W'] = np.concatenate([q['W'], mesh.W[p1], mesh.W[p2], mesh.W[p1], mesh.W[p2]])
        q['src'] = np.concatenate([q['src'], p1, p2, p1, p2])
        i = np.arange(k); T1, T2, B1, B2 = n0 + i, n0 + k + i, n0 + 2 * k + i, n0 + 3 * k + i
        q['T'] = np.concatenate([q['T'], np.stack([T1, B1, B2], 1), np.stack([T1, B2, T2], 1)])
        q['rim'] = q.get('rim', 0) + 2 * k
    return out

def merge(parts):
    """Mehrere Teile {P, N, UV, W, T} zu einem."""
    P = np.concatenate([p['P'] for p in parts]); N = np.concatenate([p['N'] for p in parts]); UV = np.concatenate([p['UV'] for p in parts]); W = np.concatenate([p['W'] for p in parts])
    off = np.cumsum([0] + [len(p['P']) for p in parts[:-1]])
    T = np.concatenate([p['T'] + o for p, o in zip(parts, off)])
    res = dict(P=P, N=N, UV=UV, W=W, T=T)
    if all('src' in p for p in parts): res['src'] = np.concatenate([p['src'] for p in parts])
    return res
