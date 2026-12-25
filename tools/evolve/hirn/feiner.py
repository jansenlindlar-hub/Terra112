# Nachlernen, Schritt 2: ein mitgeliefertes Netz lernt an reifen Werken weiter, und zwar das, wofür es gebraucht wird: den Unterschied zwischen Kind und
# Mutter, und am meisten dort, wo er die Schönheitsnote ändert. Größe und Rechenzeit des Netzes bleiben gleich. Braucht nur numpy.
#   python3 tools/evolve/hirn/feiner.py <bereich> <schritte> <lernrate> <gewicht des unterschieds> <anteil alter daten> <aus.json> <ordner/,ordner/> [ordner mit alten daten aus skizzen.mjs]
# So entstanden Körper, Wesen, Bauwerk (8000 0.001 1 0.2) und Gebilde (8000 0.001 1 0); die letzten Startzahlen bleiben zum Prüfen zurück. Gelernt wurde an
# zwei Sätzen: 14 × 3000 Werke, die das alte Gehirn ausgewählt hat, und 7 × 3000, die das einmal nachgelernte selbst ausgewählt hat.
# Ergebnis vom 25.12. (vergleich.mjs, gleiche Prozessorzeit, 120 Paare, Startzahlen 1001–1030): Zuwachs an Gutem in diesen vier Bereichen ×1.022 [1.008–1.038],
# 73 gewonnen; Bauwerk ×1.045, Wesen ×1.028, Gebilde ×1.023, Körper ×0.994. Formen und Menschen brachten im Vorlauf nichts und blieben, wie sie waren.
import sys, json, base64, time, os, numpy as np
WURZEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../'); ALT = sys.argv[8] if len(sys.argv) > 8 else ''; dom, steps, lr0, LAM, PA = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5]); aus = sys.argv[6]; wd = 0.0003
s = open(WURZEL + 'app/src/evolve/hirn_start.js').read(); J = json.loads(s[s.index('export default ') + 15:].rstrip().rstrip(';'))[dom]; n, nf = J['n'], len(J['m']); S = [n, 128, 64, nf + 1]; m, sd = np.array(J['m'], np.float32), np.array(J['s'], np.float32)
def lies(t):
    b = np.frombuffer(base64.b64decode(t), np.uint8); p = 0; W = []
    for l in range(3):
        w = np.zeros((S[l + 1], S[l] + 1), np.float32)
        for j in range(S[l + 1]):
            z = 2.0 ** ((int(b[p]) - 160) / 8) / 127; v = b[p + 1:p + 2 + S[l]].astype(np.int8).astype(np.float32) / 127; w[j] = np.sign(v) * v * v * z * 127; p += S[l] + 2
        W.append(w)
    assert p == len(b); return W
def schreib(W):
    out = bytearray()
    for w in W:
        for r in w:
            top = max(1e-9, float(np.abs(r).max())); e = max(0, min(255, int(np.ceil(np.log2(top) * 8)) + 160)); z = 2.0 ** ((e - 160) / 8) / 127; v = r / z / 127; out.append(e); out += (np.round(np.sign(v) * np.sqrt(np.minimum(1, np.abs(v))) * 127).astype(np.int8)).tobytes()
    return base64.b64encode(bytes(out)).decode()
def fwd(W, x):
    H = [x]
    for i, w in enumerate(W):
        z = H[-1] @ w[:, :-1].T + w[:, -1]
        if i < 2: z = np.where(z > 0, z, 0.1 * z)
        H.append(z)
    return H
def lade(px, pf, pm, ps=None, hoechst=None):
    M = np.fromfile(pm, np.int32); N = len(M); F = np.fromfile(pf, np.float32).reshape(N, -1); X = np.memmap(px, np.float32, 'r', shape=(N, n)); assert F.shape[1] == nf, (F.shape, nf)
    if hoechst and N > hoechst: X, F, M = X[:hoechst], F[:hoechst], M[:hoechst]; N = hoechst
    X = np.array(X); ok = np.isfinite(F).all(1); Y = np.clip((np.where(ok[:, None], F, 0) - m) / sd, -4, 4).astype(np.float32); Y[~ok] = 0; return X, Y, ok, M, (np.fromfile(ps, np.int32)[:N] if ps else None)
DIRS = sys.argv[7].split(','); T = [lade(*[q + f'{dom}.{k}' for k in 'xfms']) for q in DIRS]; off = np.cumsum([0] + [len(t[3]) for t in T]); X, Y, ok = (np.concatenate([t[k] for t in T]) for k in range(3))
M = np.concatenate([np.where(t[3] >= 0, t[3] + o, -1) for t, o in zip(T, off)]); G = np.concatenate([t[4] + 1000 * k for k, t in enumerate(T)]); aus_d = np.concatenate([np.full(len(t[3]), k) for k, t in enumerate(T)]); probe = np.zeros(len(M), bool)
for k, t in enumerate(T): l = np.unique(t[4]); probe |= (aus_d == k) & np.isin(G - 1000 * k, l[-max(1, len(l) // 6):])
paar = (M >= 0) & ok[np.maximum(M, 0)]; T = None
ue = np.nonzero(paar & ~probe)[0]; pr = np.nonzero(paar & probe & ok)[0]
def guete(W):
    A = np.concatenate([fwd(W, X[pr[i:i + 4096]])[-1] for i in range(0, len(pr), 4096)])[:, :nf]; B = np.concatenate([fwd(W, X[M[pr[i:i + 4096]]])[-1] for i in range(0, len(pr), 4096)])[:, :nf]; a = A - B; b = Y[pr] - Y[M[pr]]; pq, pp, qq = float((a * b).mean()), float((a * a).mean()), float((b * b).mean()); t = min(1, max(0.15, pq / pp)); return pq / np.sqrt(pp * qq), float(((a * t - b) ** 2).mean()), [pq, pp, qq]
W = lies(J['w']); r0, e0, _ = guete(W); print(dom, 'Zeilen', len(X), 'Paare Übung', len(ue), 'Probe', len(pr), '| heute r', round(r0, 4), 'Fehler', round(e0, 4), flush=True)
if PA > 0:
    p = [f'{ALT}/{q}_{dom}.bin' for q in 'xfm']
    if all(os.path.exists(q) for q in p) and os.path.getsize(p[2]) // 4 * n * 4 == os.path.getsize(p[0]): XA, YA, oA, MA, _ = lade(*p, None, 120000); uA = np.nonzero((MA >= 0) & oA[np.maximum(MA, 0)])[0]
    else: PA = 0; print('  keine alten Daten')
MU = 1.5; JJ = np.concatenate([np.fromfile(q + f'{dom}.j', np.float32) for q in DIRS]).reshape(len(X), 3, nf) if MU > 0 else None
JA = None
rng = np.random.default_rng(3); M1 = [np.zeros_like(w) for w in W]; M2 = [np.zeros_like(w) for w in W]; B = 96; t0 = time.time(); best = (r0, None)
hub = lambda e: np.clip(e, -1.5, 1.5)
for st in range(1, steps + 1):
    lr = lr0 * (0.5 * (1 + np.cos(np.pi * st / steps)) * 0.97 + 0.03) * min(1, st / 100)
    nA = int(rng.random() < PA) * B; Q = (XA, YA, oA, MA, uA) if nA else (X, Y, ok, M, ue); i = Q[4][rng.integers(0, len(Q[4]), B)]; j = Q[3][i]; o = Q[2][i]
    x = np.concatenate([Q[0][i], Q[0][j]]); y = np.concatenate([Q[1][i], Q[1][j]]); ok2 = np.concatenate([o, np.ones(B, bool)]); H = fwd(W, x); a = H[-1]; e = np.zeros_like(a)
    e[:, :nf] = hub(a[:, :nf] - y) * ok2[:, None]; e[B:, :nf] *= 0.5; dd = hub((a[:B, :nf] - a[B:, :nf]) - (y[:B] - y[B:])) * o[:, None] * LAM
    if MU > 0 and not nA: q = (((a[:B, :nf] - a[B:, :nf]) - (y[:B] - y[B:])) * o[:, None]); jj = JJ[i]; v = np.einsum('bkf,bf->bk', jj, q); dd = dd + MU * np.einsum('bkf,bk->bf', jj, np.clip(v, -1.5, 1.5)).astype(np.float32)
    e[:B, :nf] += dd; e[B:, :nf] -= dd
    e[:B, nf] = 1 / (1 + np.exp(-a[:B, nf])) - o; d = e / B
    for k in (2, 1, 0):
        w = W[k]; g = np.concatenate([d.T @ H[k], d.sum(0)[:, None]], 1); d2 = d @ w[:, :-1]
        if k: d2 = d2 * np.where(H[k] > 0, 1, 0.1).astype(np.float32)
        M1[k] += 0.1 * (g - M1[k]); M2[k] += 0.001 * (g * g - M2[k]); w -= (lr * (M1[k] / (1 - 0.9 ** st) / (np.sqrt(M2[k] / (1 - 0.999 ** st)) + 1e-7) + wd * lr * w)).astype(np.float32); d = d2
    if st % max(1, steps // 5) == 0: r, f, q = guete(W); print('  ', st, 'r', round(r, 4), 'Fehler', round(f, 4), f'{time.time() - t0:.0f}s', flush=True)
t = schreib(W); r, f, q = guete(lies(t)); print(dom, 'heute r', round(r0, 4), '→ neu, auf ein Byte gerundet', round(r, 4), '· Restfehler', round(f / e0, 3), f'{time.time() - t0:.0f}s', flush=True)
if aus: J.update(w=t, q=[float(f'{v:.5g}') for v in q]); json.dump(J, open(aus, 'w'))
