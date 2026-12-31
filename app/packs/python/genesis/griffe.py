# Läuft im Käfig. GENESIS sucht zu Beispielen (Eingaben, Ergebnis) eine Kette aus Bibliotheksfunktionen. Sie kennt von jeder Funktion nur, was sie beim Ausprobieren gesehen hat: was hineinpasst, was herauskommt und was es kostet.
# Reihenfolge der Versuche: wahrscheinlich nach eigener Erfahrung und billig zuerst (Beschreibungslänge in Bit plus Logarithmus der Kosten). Bezahlt wird jeder Aufruf und jedes Laden einer Bibliothek.
import heapq, json, math, os, struct, sys, time
sys.path.insert(0, '/genesis')
import arten; from arten import np, art, ruf, kopie, spur, hole, Zeit
HAKEN = None  # im Browser: Funktion, die das Lebenszeichen an die Seite gibt
try: os.fstat(8); PULS = sys.platform != 'emscripten'
except OSError: PULS = False
def puls(n, i):
    """Lebenszeichen: Zähler und Name der Funktion, die gleich läuft. Bleibt der Zähler stehen, hängt genau diese Funktion, und der Aufseher draußen beendet den Lauf"""
    if HAKEN: HAKEN(i)
    if PULS: os.pwrite(8, struct.pack('<Q', n) + i.encode()[:180].ljust(180), 0)


FEST = [(1, 3), (2, 3), (0, 3), (3, 5), (10, 5), (0.5, 5), (12, 6), (60, 6), (100, 6), (1000, 7)]


def ziel_profil(Y):
    """Wie sehen die gewünschten Ergebnisse aus? Dieselben Fragen wie an die Muster einer Funktion"""
    if not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in Y): return [0, 0, 0]
    return [1 if all(float(v).is_integer() for v in Y) else -1, 1 if all(0 <= v <= 1 for v in Y) else -1, 1 if any(v < 0 for v in Y) else -1]


MERK = ['liefert das Ziel', 'ganze Zahlen passen', 'Bereich 0 bis 1 passt', 'Vorzeichen passt', 'andere Bibliotheken bieten es auch', 'Ladezeit', 'Laufzeit', 'nimmt alle Eingaben', 'geht bei allen Mustern', 'ist Eigenschaft', 'liefert einen Gegenstand', 'langer Name', 'Handauswahl', 'liefert Zahl oder Folge', 'mehrere Eingaben', 'überschaubare Bibliothek']
def merkmale(F, U, ziel, zp, n_ein, geladen, hand):
    """Allgemeine Eigenschaften jeder Funktion, keine Namen: Damit überträgt sich Gelerntes auf Bibliotheken, die noch nie benutzt wurden"""
    M = np.empty((len(U), len(MERK))); jm = {}
    for i in U: jm[F[i]['modul']] = jm.get(F[i]['modul'], 0) + 1
    for j, i in enumerate(U):
        f = F[i]; p = f.get('pr') or [0, 0, 0, 1]; num = f['aus'] in ('zahl', 'wahr')
        M[j] = (f['aus'] in ziel, p[0] * zp[0] if num else 0, p[1] * zp[1] if num else 0, p[2] * zp[2] if num else 0, math.log2(1 + f.get('fremd', 0)), 0 if f['modul'] in geladen else math.log2(1 + f['lade'] / 20) / 4, math.log2(1 + f['ms'] / 0.05) / 4, len(f['ein']) == n_ein, p[3], bool(f.get('eig')), ':' in f['aus'], math.log2(len(f['name'])) / 4, math.log2(1 + hand.get(f['modul'], 0)) / 4, f['aus'] in ('zahl', 'folge', 'wahr'), len(f['ein']) > 1, -math.log2(jm[f['modul']]) / 4)
    return M


class Suche:
    def __init__(s, F, X, Y, tol, erf, budget, opt, sitzung=None):
        s.F, s.X, s.Y, s.tol, s.erf, s.budget, s.opt, s.uhr, s.geladen, s.rufe, s.W, s.gesehen, s.halde, s.nr = F, X, Y, tol, erf, budget, opt, 0.0, sitzung if sitzung is not None else set(), 0, [], {}, [], 0
        s.auch, s.traf = {}, {}; s.schon = set(s.geladen); s.nf = opt['finden']; s.typ = {}; s.listen = {}; s.G = {f['id']: f for f in F}
        s.lade = {f['modul']: f['lade'] for f in F}
        for i, f in enumerate(F):
            for q in range(len(f['ein'])): s.typ.setdefault(f['ein'][q], []).append((i, q))
        s.y = Y[:s.nf]; s.yt = 'zahl' if all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in Y) else 'wahr' if all(isinstance(v, bool) for v in Y) else 'text' if all(isinstance(v, str) for v in Y) else 'folge'
        s.rang = np.argsort(np.argsort(np.asarray(s.y, float))) if s.yt in ('zahl', 'wahr') else None; s.beste = None

    # Preis einer Funktion in Bit, je nachdem worauf sie angewandt wird. Ohne Erfahrung: alle gleich
    def liste(s, t, vor):
        if s.erf.get('gewichte'): return s.gelernt(t, vor)
        k = (t, vor if (vor in s.erf['paare']) else None); L = s.listen.get(k)
        if L is not None: return L
        U = s.typ.get(t, []); n = max(1, len(U)); e = s.erf; Nt = e['typ'].get(t, 0); P = e['paare'].get(k[1], {}) if k[1] else {}; Np = sum(P.values()); at = Nt / (Nt + 6) * 0.8; ap = Np / (Np + 3) * 0.6; mt = e.get('mt', {}).get(t) or {}; mg = e['modul']; Nt2, Ng = sum(mt.values()), sum(mg.values()); L = []; jm = {}; ziel = {'zahl': ('zahl', 'wahr'), 'wahr': ('wahr', 'zahl'), 'text': ('text',), 'folge': ('folge',)}[s.yt]
        for i, q in U: jm[s.F[i]['modul']] = jm.get(s.F[i]['modul'], 0) + 1
        fest = e.get('fest'); Nf = sum(fest.get(m, 0) for m in jm) if fest else 0  # feste Auswahl von Hand: neun Zehntel des Vertrauens gehen an bekannte Bibliotheken
        for i, q in U:
            f = s.F[i]; g = 1 / n; g = 0.1 * g + 0.9 * fest.get(f['modul'], 0) / Nf / jm[f['modul']] if Nf else g; am = Ng / (Ng + 12) * 0.4; g = (1 - am) * g + am * (mg.get(f['modul'], 0) / max(1, Ng)) / jm[f['modul']]; am = Nt2 / (Nt2 + 5) * 0.5; g = (1 - am) * g + am * (mt.get(f['modul'], 0) / max(1, Nt2)) / jm[f['modul']]; p = (1 - at) * g + at * (e['fkt'].get(f['id'], 0) / max(1, Nt)); p = (1 - ap) * p + ap * (P.get(f['id'], 0) / max(1, Np)) if Np else p
            b = -math.log2(max(p, 1e-9)) + s.opt['kosten'] * math.log2(1 + f['ms'] / 0.05) + s.opt['laden'] * math.log2(1 + (0 if f['modul'] in s.geladen else f['lade']) / 20) - (1.5 if f['aus'] in ziel else 0); L.append((b, i, q))
        L.sort(); s.listen[k] = L; return L

    def gelernt(s, t, vor):
        """Gelernte Auswahl: Gewichte auf allgemeinen Eigenschaften, einmal für den letzten Schritt und einmal für Zwischenschritte, dazu mit kleinem Anteil, was sich schon bewährt hat"""
        e = s.erf; k = (t, vor if (vor in e['paare']) else None, vor is None); L = s.listen.get(k)
        if L is not None: return L
        U = s.typ.get(t, [])
        if not U: s.listen[k] = []; return []
        ziel = {'zahl': ('zahl', 'wahr'), 'wahr': ('wahr', 'zahl'), 'text': ('text',), 'folge': ('folge',)}[s.yt]; M = merkmale(s.F, [i for i, _ in U], ziel, ziel_profil(s.y), len(s.X[0]) if vor is None else 1, s.geladen, e.get('hand', {})); P = np.zeros(len(U))
        for g, a in ((e['gewichte']['ende'], 0.6), (e['gewichte']['mitte'], 0.4)): z = M @ np.asarray(g); z = np.exp(z - z.max()); P += a * z / z.sum()
        Nt = e['typ'].get(t, 0); Q = e['paare'].get(vor, {}) if vor else {}; Np = sum(Q.values()); at = 0.35 * Nt / (Nt + 6); ap = 0.35 * Np / (Np + 3); G = np.asarray([e['fkt'].get(s.F[i]['id'], 0) for i, _ in U], float); H = np.asarray([Q.get(s.F[i]['id'], 0) for i, _ in U], float)
        P = 0.92 * P + 0.08 / len(U); P = (1 - at) * P + at * G / G.sum() if G.sum() else P; P = (1 - ap) * P + ap * H / H.sum() if H.sum() else P; B = -np.log2(P)
        L = sorted((float(b) + math.log2(1 + s.F[i]['ms'] / 0.05) + math.log2(1 + (0 if s.F[i]['modul'] in s.geladen else s.F[i]['lade']) / 20), i, q) for b, (i, q) in zip(B, U)); s.listen[k] = L; return L

    def lege(s, p, x): s.nr += 1; heapq.heappush(s.halde, (p, s.nr, x))

    def wert(s, prog, V, bits, vor, x=False):
        """Neuen Wert aufnehmen, wenn er wirklich neu ist"""
        t = art(V[0])
        if t is None or any(art(v) != t for v in V[1:]): return None
        a = (t, tuple(spur(v) for v in V))
        try:
            if a in s.gesehen:  # Gleiche Werte auf wenigen Beispielen heißen nicht gleiche Funktion: Der Ersatz wird gemerkt und kommt dran, wenn der erste an der Gegenprobe scheitert
                k = s.gesehen[a]; E = s.auch.setdefault(k, [])
                if len(E) < 4: E.append(prog)
                if k in s.traf and not s.beste and s.fertig(prog, s.traf[k]): s.beste = {'prog': prog, 'lies': s.traf[k], 'bits': round(bits, 2), 'ersatz': True}
                return None
        except TypeError: return None
        if not x and t in ('zahl', 'wahr', 'text') and len(set(a[1])) == 1: return None  # überall dasselbe: sagt nichts
        i = len(s.W); s.gesehen[a] = i; bonus = 0
        if s.rang is not None and t in ('zahl', 'wahr') and not x:
            r = np.argsort(np.argsort(np.asarray([float(v) for v in V]))); c = np.corrcoef(r, s.rang)[0, 1] if r.std() > 0 and s.rang.std() > 0 else 0; bonus = s.opt['spur'] * max(0, abs(c) - 0.6) / 0.4 if math.isfinite(c) else 0
        s.W.append((t, V, bits, prog, vor)); L = s.liste(t, vor)
        if L: s.lege(bits - bonus + L[0][0], ('w', i, 0, bits - bonus, L))
        return i

    def fuehre(s, f, A):
        """Eine Funktion auf alle Beispiele anwenden. @returns Werte oder None"""
        if f.get('kette'):
            for m in f['braucht']:
                if m not in s.geladen: s.uhr += s.lade.get(m, 50); s.geladen.add(m)
            V = []
            for z in zip(*A):
                y = laufe(s.G, f['kette'], [kopie(v) for v in z], s)
                if y is None or art(y) is None: return None
                V.append(y)
            return V
        if f['modul'] not in s.geladen:
            s.uhr += f['lade']; s.geladen.add(f['modul'])
            try: hole(f['modul'], '__name__')
            except BaseException: return None
        try: g = None if f.get('eig') else hole(f['modul'], f['name'])
        except BaseException: return None
        V = []; puls(s.rufe + 1, f['id'])
        for z in zip(*A):
            s.uhr += f["ms"] + 0.1; s.rufe += 1
            try:
                if f.get('eig'): y = getattr(z[0], f['eig'].rstrip('()')); y = ruf(y, []) if f['eig'].endswith('()') else y
                else: y = ruf(g, [kopie(v) for v in z], f.get('kw'))
                if f['w']: y = y[int(f['w'][1:-1])]
            except (Zeit, Exception): return None
            except BaseException: return None
            if art(y) is None: return None
            V.append(y)
        return V

    def passt(s, V):
        """Ablesung: gleich, mal Faktor, Faktor und Versatz, Schwelle"""
        t = art(V[0]); y = s.y
        if s.yt == 'zahl' and t in ('zahl', 'wahr'):
            v = np.asarray([float(a) for a in V]); w = np.asarray(y, float); tol = np.maximum(s.tol['abs'], s.tol['rel'] * np.abs(w))
            if np.all(np.abs(v - w) <= tol): return ('gleich',)
            if np.all(np.abs(v) > 1e-12):
                k = float(np.median(w / v))
                if k and np.all(np.abs(k * v - w) <= tol): return ('mal', k)
            if len(set(np.round(v, 9))) >= 3:
                try: a, b = np.polyfit(v / np.max(np.abs(v)), w, 1); a = a / np.max(np.abs(v))
                except Exception: return None
                if np.isfinite(a) and abs(a) > 1e-12 and np.all(np.abs(a * v + b - w) <= tol): return ('gerade', float(a), float(b))
            return None
        if s.yt == 'wahr':
            if t == 'wahr': return ('gleich',) if [bool(a) for a in V] == y else ('nicht',) if [not a for a in V] == y else None
            if t == 'zahl':
                v = [float(a) for a in V]; j = [a for a, b in zip(v, y) if b]; n = [a for a, b in zip(v, y) if not b]
                if j and n:
                    if min(j) > max(n): return ('über', (min(j) + max(n)) / 2)
                    if max(j) < min(n): return ('unter', (max(j) + min(n)) / 2)
            return None
        if s.yt == 'text' and t == 'text': return ('gleich',) if list(V) == y else None
        if s.yt == 'folge' and t in ('folge', 'klang'):
            try: return ('gleich',) if all(len(a) == len(b) and np.allclose(np.asarray(list(a), float), np.asarray(b, float), rtol=1e-6, atol=1e-6) for a, b in zip(V, y)) else None
            except Exception: return None
        return None

    def fertig(s, prog, L):
        """Eigene Gegenprobe an den übrigen Beispielen"""
        for x, y in zip(s.X[s.nf:], s.Y[s.nf:]):
            z = laufe(s.G, prog, x, s)
            if z is None or not trifft(ablesen(L, z), y, s.tol): return False
        return True

    def suche(s):
        for i in range(len(s.X[0])): s.wert(('x', i), [x[i] for x in s.X[:s.nf]], 1.0, None, True)
        for c, b in FEST: s.W.append(('zahl', [c] * s.nf, b, ('k', c), None))
        falsch = 0; t0 = time.time()
        for i in range(len(s.X[0])):
            L = s.passt(s.W[i][1]) if i < len(s.W) else None
            if L and s.fertig(s.W[i][3], L): return {'prog': s.W[i][3], 'lies': L, 'bits': 1}
        while s.halde and s.uhr < s.budget and time.time() - t0 < s.opt['sekunden']:
            p, _, x = heapq.heappop(s.halde)
            if x[0] == 'w':
                _, i, k, grund, L = x
                if k + 1 < len(L): s.lege(grund + L[k + 1][0], ('w', i, k + 1, grund, L))
                b, fi, q = L[k]; f = s.F[fi]; m = len(f['ein'])
                if m == 1: s.tue(fi, (i,), p)
                else: s.partner(fi, q, i, p)
            else: s.tue(x[1], x[2], p)
            if s.beste: return s.beste
        return None

    def partner(s, fi, q, i, p):
        """Mehrere Eingaben: Partner aus Eingaben, festen Zahlen und den günstigsten bisherigen Werten"""
        f = s.F[fi]; C = []
        for r, t in enumerate(f['ein']):
            if r == q: C.append([(0, i)]); continue
            K = sorted((w[2], j) for j, w in enumerate(s.W[:400]) if w[0] == t and (j <= i or w[3][0] == 'k')); C.append(K[:6 if len(f['ein']) == 2 else 4])
        if any(not c for c in C): return
        from itertools import product
        for z in product(*C):
            if len(z) > 1 and all(s.W[j][3][0] == 'k' for _, j in z): continue
            s.lege(p + sum(b for b, _ in z), ('p', fi, tuple(j for _, j in z)))

    def tue(s, fi, A, p):
        f = s.F[fi]; k = (fi, A)
        if k in s.gesehen: return
        s.gesehen[k] = -1; V = s.fuehre(f, [s.W[j][1] for j in A])
        if V is None: return
        prog = (f['id'], tuple(s.W[j][3] for j in A)); i = s.wert(prog, V, p, f['id'])
        if i is None: return
        L = s.passt(V)
        if L:
            s.funde = getattr(s, 'funde', 0) + 1
            if s.fertig(prog, L): s.beste = {'prog': prog, 'lies': L, 'bits': round(p, 2)}; return
            s.traf[i] = L; n = 0
            for r, j in enumerate(A):
                for e in s.auch.get(j, []):
                    q = (f['id'], tuple(e if z == r else s.W[y][3] for z, y in enumerate(A))); n += 1
                    if n < 7 and s.fertig(q, L): s.beste = {'prog': q, 'lies': L, 'bits': round(p, 2), 'ersatz': True}; return


def ablesen(L, v):
    if L[0] == 'gleich': return v
    if L[0] == 'mal': return L[1] * float(v)
    if L[0] == 'gerade': return L[1] * float(v) + L[2]
    if L[0] == 'nicht': return not v
    return float(v) > L[1] if L[0] == 'über' else float(v) < L[1]


def trifft(a, y, tol):
    try:
        if isinstance(y, bool): return bool(a) == y
        if isinstance(y, (int, float)): return abs(float(a) - y) <= max(tol['abs'], tol['rel'] * abs(y)) + 1e-12
        if isinstance(y, str): return a == y
        return len(a) == len(y) and np.allclose(np.asarray(list(a), float), np.asarray(y, float), rtol=1e-6, atol=1e-6)
    except Exception: return False


ZAHL = [0]
def laufe(F, prog, x, s=None, merk=None):
    """Ein Programm auf einer Eingabe ausführen"""
    if prog[0] == 'x': return x[prog[1]]
    if prog[0] == 'k': return prog[1]
    A = [laufe(F, a, x, s) for a in prog[1]]
    if any(a is None for a in A): return None
    f = F[prog[0]] if isinstance(F, dict) else next(g for g in F if g['id'] == prog[0])
    if f.get('kette'): return laufe(F, f['kette'], [kopie(a) for a in A], s)
    if s is not None: s.uhr += f["ms"] + 0.1; s.rufe += 1
    ZAHL[0] += 1; puls(ZAHL[0] + 10**9, f['id'])
    try:
        if f.get('eig'): y = getattr(A[0], f['eig'].rstrip('()')); y = ruf(y, [], None, 2) if f['eig'].endswith('()') else y
        else: y = ruf(hole(f['modul'], f['name']), [kopie(a) for a in A], f.get('kw'), 2)
        return y[int(f['w'][1:-1])] if f['w'] else y
    except (Zeit, Exception): return None
    except BaseException: return None


def liste(p): return [p[0], [liste(a) for a in p[1]]] if isinstance(p[1], tuple) else list(p)
def tupel(p): return (p[0], tuple(tupel(a) for a in p[1])) if isinstance(p[1], list) else tuple(p)


class Dienst:
    """Beantwortet Anfragen: eine Kette suchen, ein Programm ausführen, eine Funktion als Lehrerin befragen. Die richtigen Antworten zu Schlussbeispielen kommen hier nie an"""
    def __init__(s, F, erf=None):
        s.sitzung = set(); s.F = F; s.E = {'paare': {}, 'typ': {}, 'fkt': {}, 'modul': {}, **(erf or {})}
        for f in F:
            if f.get('kette'): f['kette'] = tupel(f['kette'])

    def antworte(s, z):
        if z.get('erf'): s.E = z['erf']; return None
        if z.get('neueF'):  # selbst gebaute Funktionen kommen dazu
            for f in z['neueF']: f['kette'] = tupel(f['kette'])
            s.F = [f for f in s.F if f['id'] not in {g['id'] for g in z['neueF']}] + z['neueF']; return None
        F = s.F; X = [[arten.ein(o) for o in x] for x in z['X']]; t = time.time()
        if 'frage' in z:  # eine Funktion als Lehrerin: nur Eingaben hinein, ihre Ergebnisse heraus
            G = {f['id']: f for f in F}; f = G[z['frage']]; A = []
            for x in X: y = laufe(G, (f['id'], tuple(('x', i) for i in range(len(f['ein'])))), x); A.append(arten.aus(y) if y is not None else None)
            return {'A': A, 's': round(time.time() - t, 3)}
        if 'prog' in z:  # nur ausführen
            G = {f['id']: f for f in F}; p = tupel(z['prog']); aus = []
            for x in X:
                v = laufe(G, p, x)
                try: aus.append(arten.aus(ablesen(z['lies'], v)) if v is not None else None)
                except Exception: aus.append(None)
            return {'A': aus, 's': round(time.time() - t, 3)}
        sp = set(z.get('sperre', [])); G = [f for f in F if f['modul'] not in sp and f['id'] not in sp] if sp else F
        q = Suche(G, X, z['Y'], z['tol'], s.E, z['budget'], {'finden': 6, 'kosten': 1.0, 'laden': 1.0, 'spur': 6.0, 'sekunden': 60, **z.get('opt', {})}, s.sitzung); r = q.suche()
        return {'r': {**r, 'prog': liste(r['prog'])} if r else None, 'uhr': round(q.uhr, 1), 'rufe': q.rufe, 'werte': len(q.W), 'geladen': sorted(q.geladen - q.schon), 'sitzung': len(q.geladen), 'taeuschung': getattr(q, 'funde', 0), 's': round(time.time() - t, 2)}


if __name__ == '__main__':
    aus_kanal = os.fdopen(os.dup(1), 'w'); os.dup2(os.open('/dev/null', os.O_WRONLY), 1)  # Bibliotheken dürfen reden, aber nicht in unser Protokoll
    a = json.loads(sys.stdin.readline()); D = Dienst(a['F'], a.get('erf'))
    for z in sys.stdin:
        r = D.antworte(json.loads(z))
        if r is not None: aus_kanal.write(json.dumps(r) + '\n'); aus_kanal.flush()
