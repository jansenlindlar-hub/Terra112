# Vorlernen, Schritt 3: ein Netz lernt aus allen Skizzen (Adam, robuster Fehler). Braucht nur numpy.
#   python3 tools/evolve/hirn/lernen.py <bereich> <Durchgänge> <Ordner>   → n_<bereich>.bin (Gewichte), n_<bereich>.json (Maß, Güte auf den letzten 6 %, die es nicht gesehen hat)
import sys, numpy as np, json, time
dom, E, dir = sys.argv[1], float(sys.argv[2]), sys.argv[3]; H = [int(x) for x in (sys.argv[4] if len(sys.argv) > 4 else '128-64').split('-')]
ma = np.fromfile(f'{dir}/m_{dom}.bin', np.int32); N = len(ma); F = np.fromfile(f'{dir}/f_{dom}.bin', np.float32).reshape(N, -1); X = np.fromfile(f'{dir}/x_{dom}.bin', np.float32).reshape(N, -1); nf = F.shape[1]
ok = ~np.isnan(F[:, 0]); m = np.nanmean(F, 0); s = np.nanstd(F, 0); s = np.where(s < 1e-5, 1, s); Y = np.clip((F - m) / s, -4, 4); Y[~ok] = 0; Y = np.concatenate([Y, ok[:, None]], 1).astype(np.float32)
nt = max(min(3000, N // 5), int(N * 0.06)); te0 = N - nt; te = np.arange(te0, N); S = [X.shape[1]] + H + [nf + 1]; rng = np.random.default_rng(1)
W = [np.concatenate([rng.normal(0, np.sqrt(1.6 / S[i]), (S[i + 1], S[i])) * (1 if i < len(S) - 2 else 0), np.zeros((S[i + 1], 1))], 1).astype(np.float32) for i in range(len(S) - 1)]; M1 = [np.zeros_like(w) for w in W]; M2 = [np.zeros_like(w) for w in W]; B = 32
def fwd(x):
    Hs = [x]
    for i, w in enumerate(W):
        z = Hs[-1] @ w[:, :-1].T + w[:, -1]
        if i < len(W) - 1: z = np.where(z > 0, z, 0.1 * z)
        Hs.append(z)
    return Hs
def test():
    O = np.concatenate([fwd(X[te[i:i + 4096]])[-1] for i in range(0, nt, 4096)]); i = np.nonzero(ok[te] & (ma[te] >= te0))[0]; j = ma[te][i] - te0; k = ok[te][j]; i, j = i[k], j[k]; a = O[i, :nf] - O[j, :nf]; b = Y[te][i, :nf] - Y[te][j, :nf]; return float(np.corrcoef(a.ravel(), b.ravel())[0, 1]), float((a * b).mean()), float((a * a).mean()), float((b * b).mean())
steps = int(E * te0 // B); t0 = time.time(); t = 0
for st in range(steps):
    t += 1; lr = 0.003 * (0.5 * (1 + np.cos(np.pi * st / steps)) * 0.97 + 0.03); b = rng.integers(0, te0, B); Hs = fwd(X[b]); e = Hs[-1] - Y[b]; e[:, :nf] = np.clip(e[:, :nf], -1.5, 1.5) * ok[b][:, None]; e[:, nf] = 1 / (1 + np.exp(-Hs[-1][:, nf])) - Y[b][:, nf]; d = e / B
    for i in range(len(W) - 1, -1, -1):
        w = W[i]; g = np.concatenate([d.T @ Hs[i], d.sum(0)[:, None]], 1); d2 = d @ w[:, :-1]
        if i: d2 = d2 * np.where(Hs[i] > 0, 1, 0.1)
        M1[i] += 0.1 * (g - M1[i]); M2[i] += 0.001 * (g * g - M2[i]); w -= lr * (M1[i] / (1 - 0.9 ** t) / (np.sqrt(M2[i] / (1 - 0.999 ** t)) + 1e-7) + 0.0003 * w); d = d2
r, pq, pp, qq = test(); np.concatenate([w.ravel() for w in W]).astype(np.float32).tofile(f'{dir}/n_{dom}.bin'); json.dump(dict(S=S, m=[float(x) for x in m], s=[float(x) for x in s], r=r, q=[pq, pp, qq], n=int(te0)), open(f'{dir}/n_{dom}.json', 'w')); print(dom, 'Übung', te0, 'x', E, '→ r', round(r, 3), f'{time.time() - t0:.0f}s', flush=True)
