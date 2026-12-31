# Gemeinsames Handwerk im Käfig und in der Kammer der App: Arten von Werten, Vergleich, begrenzter Aufruf, Umwandlung von und nach JSON
import contextlib, importlib, io, math, signal, sys, time, types, warnings
if '/pybib' not in sys.path: sys.path.append('/pybib')
warnings.filterwarnings('ignore')
import numpy as np


class Zeit(BaseException): pass


def alarm(*_): raise Zeit()


# Im Browser gibt es keinen Wecker; dort beendet die Seite eine Kammer, die kein Lebenszeichen mehr gibt
WECKER = hasattr(signal, 'setitimer') and sys.platform != 'emscripten'
if WECKER: signal.signal(signal.SIGALRM, alarm)


def wurzel(x):
    """Gegenstände einer Familie gelten als eine Art: Name der ältesten Klasse derselben Bibliothek"""
    p = type(x).__module__.split('.')[0]; n = type(x).__name__
    for c in type(x).__mro__:
        if c.__module__.split('.')[0] == p: n = c.__name__
    return f'{p}:{n}'


def art(x, tief=0):
    if isinstance(x, (bool, np.bool_)): return 'wahr'
    if isinstance(x, int): return 'zahl' if -10**15 < x < 10**15 else None
    if isinstance(x, (float, np.integer, np.floating)): return 'zahl' if abs(float(x)) < 1e15 and math.isfinite(float(x)) else None
    if isinstance(x, (complex, np.complexfloating)): return None
    if isinstance(x, str): return 'text' if 0 < len(x) < 4000 else None
    if isinstance(x, np.ndarray):
        if x.dtype.kind == 'c' and x.ndim == 1 and x.size > 1: return 'wellen'
        if x.dtype.kind not in 'biuf' or x.size == 0 or x.size > 4_000_000: return None
        if x.ndim == 0: return 'zahl'
        if x.ndim == 1: return 'folge' if x.size < 400 else 'klang'
        if x.ndim == 2: return 'bild' if x.dtype == np.uint8 or x.dtype == bool else 'matrix'
        return None
    n = type(x).__module__.split('.')[0]
    if n == 'networkx' and 'raph' in type(x).__name__: return 'graph'
    if isinstance(x, (list, tuple, set, frozenset, dict)) and len(x):
        if tief: return 'folge' if not isinstance(x, dict) and all(isinstance(y, (int, float, np.integer, np.floating, bool)) for y in list(x)[:50]) else None
        if isinstance(x, dict): return 'verzeichnis' if {art(y, 1) for y in list(x.values())[:50]} <= {'zahl', 'wahr'} else None
        a = {art(y, 1) for y in list(x)[:50]}
        if a <= {'zahl', 'wahr'}: return 'folge'
        if a == {'text'}: return 'texte'
        if a == {'folge'} and len({len(y) for y in list(x)[:50]}) == 1: return 'matrix'
        return None
    if n in ('builtins', 'numpy', 'collections') or isinstance(x, (type, types.ModuleType, BaseException)): return None
    return wurzel(x)


def ruf(f, args, kw=None, s=0.4):
    if not WECKER: return f(**dict(zip(kw, args))) if kw else f(*args)
    signal.setitimer(signal.ITIMER_REAL, s)
    try: return f(**dict(zip(kw, args))) if kw else f(*args)
    finally: signal.setitimer(signal.ITIMER_REAL, 0)


def kopie(x): return x.copy() if isinstance(x, np.ndarray) else list(x) if isinstance(x, list) else x


def spur(x):
    """Kurzer Abdruck eines Werts, um Gleiches zu erkennen"""
    if isinstance(x, (bool, np.bool_)): return bool(x)
    if isinstance(x, (int, float, np.integer, np.floating)): return float(f'{float(x):.9g}')
    if isinstance(x, str): return x
    if isinstance(x, dict): x = [float(v) for v in x.values()]
    if isinstance(x, (set, frozenset)): x = sorted(x)
    try: a = np.asarray(x)
    except Exception: return id(x)
    if a.dtype.kind in 'biuf': return (a.shape, hash(np.round(a.astype(float), 9).tobytes()))
    if a.dtype.kind == 'c': return (a.shape, hash(np.round(a, 9).tobytes()))
    if a.dtype.kind in 'US': return (a.shape, hash(a.tobytes()))
    return id(x)


def ein(o):
    """Aus JSON"""
    t, v = o['t'], o['v']
    if t in ('klang',): return np.asarray(v, float)
    if t == 'folge': return [x for x in v]
    if t == 'matrix': return np.asarray(v, float)
    if t == 'bild': return np.asarray(v, np.uint8)
    if t == 'graph': import networkx as nx; g = nx.Graph(); g.add_nodes_from(range(v['n'])); g.add_edges_from([tuple(e) for e in v['e']]); return g
    return v


def aus(x):
    if isinstance(x, (np.bool_, bool)): return bool(x)
    if isinstance(x, (np.integer, int)): return int(x)
    if isinstance(x, (np.floating, float)): return float(x) if math.isfinite(float(x)) else None
    if isinstance(x, np.ndarray): return x.tolist() if x.size < 2000 else None
    if isinstance(x, (list, tuple)): return [aus(y) for y in x][:2000]
    if isinstance(x, str): return x
    return None


_M = {}
def hole(modul, name):
    m = _M.get(modul)
    if m is None:
        a, _, b = modul.partition(':'); m = importlib.import_module(a); 
        for c in b.split('.') if b else []: m = getattr(m, c)
        _M[modul] = m
    return getattr(m, name)
