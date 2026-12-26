#!/usr/bin/env python3
"""Das Orchester packen: Einzeltöne freier Sammlungen für app/assets/library/musik.

Aufruf:  python3 tools/assets/scripts/musik-pack.py <Quellenordner> [Kennung …]
         Ohne Kennungen wird alles gebaut, sonst nur die genannten Instrumente (die übrigen bleiben im Manifest stehen).

Was im Quellenordner fehlt, holt das Skript einzeln von GitHub (raw.githubusercontent.com). Verwendet werden nur Sammlungen unter
CC0, MIT oder – je Aufnahme geprüft – CC0-Aufnahmen aus ESC-50; Urheber und Lizenz stehen unten bei jeder Sammlung und im Manifest.

Wie aus Aufnahmen Instrumente werden:
  Sektionen      Zu jedem Ton werden mehrere Aufnahmen übereinandergelegt (leise und laut gespielt, dazu die Nachbartöne, umgestimmt).
                 So sitzen drei- bis viermal so viele Spieler im Raum, und keine zwei zittern im selben Takt.
  Gehaltenes     hat eine Schleife. Ihr Ende wird dort gesucht, wo die Schwingung dem Anfang am ähnlichsten ist, dann wird lang
                 übergeblendet. Hinter dem Ende läuft die Wiederholung noch 70 ms weiter: Verschiebt ein Dekodierer die Datei um seinen
                 Vorlauf, verschieben sich beide Enden, und die Naht bleibt trotzdem unhörbar.
  Chor           Aus zwei Sekunden Aufnahme wird eine lange, sich nie gleich wiederholende Fläche: kurze Stücke, einander angepasst und
                 überlappt, links andere als rechts.
  Angeschlagenes wird vorn auf den Einsatz geschnitten und hinten weich ausgeblendet.

Ablage: je Instrument eine MP3-Datei, in der die Töne hintereinanderliegen; jeder ist für sich ein vollständiger Datenstrom. Das Manifest
nennt zu jedem Ton Anfang und Länge in Bytes. Die App holt die Datei einmal und entpackt nur die Töne, die ein Stück braucht.

Je Ton steht im Manifest: [Tonhöhe (60 = c1, gemessen, mit Bruchteil), Anfang, Bytes, Dauer (s), Einsatz (s), Schleife von, bis (s; 0: keine),
Ausgleich (dB) auf −23 LUFS]. Ausgewählt wurde nach Messwerten und Titel, nicht nach Gehör.
"""
import csv, json, os, re, struct, subprocess, sys, tempfile, urllib.parse, warnings
import numpy as np
from scipy import signal
from scipy.fft import next_fast_len
from scipy.io import wavfile

warnings.filterwarnings('ignore')
SR, SOLL, RAND = 44100, -23.0, 0.07
ZIEL = SR                                                                                    # Abtastrate der Datei, an der gerade gebaut wird (baue)
HIER = os.path.dirname(os.path.abspath(__file__))
AUS = os.path.normpath(os.path.join(HIER, '../../../app/assets/library/musik'))
FARBEN = os.path.normpath(os.path.join(HIER, '../../../app/src/features/genesis/musik/farben.js'))
QUELLE = sys.argv[1] if len(sys.argv) > 1 else '.'
NUR = set(sys.argv[2:])
NAMEN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

SAMMLUNG = {
    'vsco': ('sgossner/VSCO-2-CE', 'master', 'VSCO 2 Community Edition', 'Versilian Studios (Sam Gossner), Ivy Audio (Simon Dalzell)', 'CC0-1.0', 'https://github.com/sgossner/VSCO-2-CE'),
    'vcsl': ('sgossner/VCSL', 'master', 'Versilian Community Sample Library', 'Versilian Studios (Sam Gossner) und Mitwirkende', 'CC0-1.0', 'https://github.com/sgossner/VCSL'),
    'cello': ('sfzinstruments/karoryfer-bigcat.cello', 'master', 'Karoryfer x bigcat cello', 'Karoryfer Lecolds, bigcat instruments; Cello: Kamila Borowiak', 'CC0-1.0', 'https://github.com/sfzinstruments/karoryfer-bigcat.cello'),
    'schauer': ('sfzinstruments/karoryfer.scarypiano', 'master', 'Scarypiano', 'Karoryfer Samples, aus gemeinfreien Klavieraufnahmen der University of Iowa', 'CC0-1.0', 'https://github.com/sfzinstruments/karoryfer.scarypiano'),
    'bass': ('sfzinstruments/dsmolken.double-bass', 'master', 'Otto-Rubner-Kontrabass', 'D. Smolken', 'CC0-1.0', 'https://github.com/sfzinstruments/dsmolken.double-bass'),
    'fluid': ('musescore/MuseScore', '3.x', 'FluidR3', 'Frank Wen; einkanalige Fassung: Michael Cowgill', 'MIT', 'https://github.com/musescore/MuseScore/tree/3.x/share/sound'),
    'esc': ('karolpiczak/ESC-50', 'master', 'ESC-50, nur Ausschnitte aus CC0-Aufnahmen', 'siehe Anmerkung', 'CC0-1.0', 'https://github.com/karolpiczak/ESC-50'),
}


# ───────────────────────────────────────────────────────────── Holen und Lesen ──

def hol(s, pfad):
    """Pfad einer Datei der Sammlung s; was fehlt, wird geladen"""
    z = os.path.join(QUELLE, s, pfad)
    if not os.path.exists(z):
        rep, zweig = SAMMLUNG[s][:2]
        os.makedirs(os.path.dirname(z), exist_ok=True)
        url = f'https://raw.githubusercontent.com/{rep}/{zweig}/{urllib.parse.quote(pfad)}'
        r = subprocess.run(['curl', '-sS', '-f', '-m', '300', '-o', z + '.teil', url], capture_output=True, text=True)
        if r.returncode: raise SystemExit(f'nicht zu holen: {url}\n{r.stderr}')
        os.replace(z + '.teil', z)
    return z


GELESEN = {}


def lies(s, pfad):
    """Aufnahme als Feld (n, 2) bei 44,1 kHz"""
    k = (s, pfad)
    if k in GELESEN: return GELESEN[k]
    p = hol(s, pfad)
    try:
        r, x = wavfile.read(p)
        x = np.asarray(x, np.float64) / {np.dtype('int16'): 32768., np.dtype('int32'): 2147483648.}.get(np.asarray(x).dtype, 1.)
        if x.ndim == 1: x = np.repeat(x[:, None], 2, 1)
        x = x[:, :2]
        if r != SR: x = signal.resample_poly(x, 147, 160, axis=0) if r == 48000 else umstimmen(x, r / SR)
    except ValueError:
        o = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(o, '<f4').reshape(-1, 2).astype(np.float64)
    if len(GELESEN) > 60: GELESEN.clear()
    GELESEN[k] = x
    return x


def klangbank(name):
    """Eine Aufnahme aus der FluidR3-Bank (SF3: jeder Ton ein Ogg-Strom). @returns (Feld bei 44,1 kHz, Schleife von, bis in Sekunden)"""
    p = hol('fluid', 'share/sound/FluidR3Mono_GM.sf3')
    b = open(p, 'rb').read(); D = {}
    def stuecke(o, e):
        while o < e:
            n = struct.unpack('<I', b[o + 4:o + 8])[0]
            yield b[o:o + 4], o + 8, n
            o += 8 + n + (n & 1)
    for i, o, n in stuecke(12, len(b)):
        if i == b'LIST':
            for j, q, m in stuecke(o + 4, o + n): D[j.decode()] = (q, m)
    q, m = D['shdr']
    for i in range(m // 46):
        t = struct.unpack('<20sIIIIIBbHH', b[q + i * 46:q + i * 46 + 46])
        if t[0].split(b'\0')[0].decode('latin1') == name:
            a = D['smpl'][0]
            with tempfile.NamedTemporaryFile(suffix='.ogg') as f:
                f.write(b[a + t[1]:a + t[2]]); f.flush()
                o = subprocess.run(['ffmpeg', '-v', 'error', '-i', f.name, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
            x = np.frombuffer(o, '<f4').astype(np.float64)
            return np.repeat(x[:, None], 2, 1), t[3] / t[5], t[4] / t[5]
    raise SystemExit(f'nicht in der Bank: {name}')


# ───────────────────────────────────────────────────────────────────── Rechnen ──

hz = lambda m: 440 * 2 ** ((m - 69) / 12)
midi = lambda f: 69 + 12 * np.log2(f / 440)
db = lambda x: 10 ** (x / 20)


def sieb(x, f, art, o=2): return signal.sosfiltfilt(signal.butter(o, np.asarray(f) / (SR / 2), art, output='sos'), x, axis=0)


def umstimmen(x, r):
    """r > 1: höher und kürzer. Bandbegrenzt, über die Fouriertransformation"""
    if abs(r - 1) < 1e-7: return x
    y = np.pad(x, ((0, int(0.05 * SR)), (0, 0))); n = next_fast_len(len(y)); y = np.pad(y, ((0, n - len(y)), (0, 0)))
    m = int(round(n / r)); X = np.fft.rfft(y, axis=0); Y = np.zeros((m // 2 + 1, y.shape[1]), complex); q = min(len(X), len(Y)); Y[:q] = X[:q]
    return np.fft.irfft(Y, m, axis=0) * (m / n)


def gewichtet(x, sr):
    """Bewertung nach BS.1770"""
    K = np.tan(np.pi * 1681.974450955533 / sr); Vh = 10 ** (3.999843853973347 / 20); Vb = Vh ** 0.4996667741545416; Q = 0.7071752369554196; a = 1 + K / Q + K * K
    x = signal.lfilter([(Vh + Vb * K / Q + K * K) / a, 2 * (K * K - Vh) / a, (Vh - Vb * K / Q + K * K) / a], [1, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a], x, axis=0)
    K = np.tan(np.pi * 38.13547087602444 / sr); Q = 0.5003270373238773; a = 1 + K / Q + K * K
    return signal.lfilter([1 / a, -2 / a, 1 / a], [1, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a], x, axis=0)


def lautheit(x, wahl='max', sr=SR):
    """Lautheit in Blöcken von 400 ms: der lauteste ('max') oder der mittlere ('mitte') Block. Ein Kanal zählt wie zwei gleiche"""
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    y = gewichtet(np.pad(x, ((0, int(0.4 * sr)), (0, 0))), sr) ** 2; h = int(sr * 0.05); n = len(y) // h
    s = np.convolve(y[:n * h].reshape(n, h, -1).sum((1, 2)), np.ones(8), 'valid') / (8 * h)
    return -0.691 + 10 * np.log10((s.max() if wahl == 'max' else np.median(s)) + 1e-12)


def einsatz(x, ab=-34, sr=SR):
    """Wann ein Ton beginnt (s): Stärke in Schritten von 2 ms, ab dB unter der größten"""
    w = int(sr * 0.002); n = len(x) // w; e = np.sqrt((x[:n * w] ** 2).mean(1).reshape(n, w).mean(1)); return np.argmax(e > e.max() * db(ab)) * w / sr


def anfang(x, vor=0.012, ab=-38, weich=0.006):
    """Schneidet auf den Einsatz"""
    y = x[max(0, int((einsatz(x, ab) - vor) * SR)):].copy(); n = int(weich * SR); y[:n] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(n) / n))[:, None]; return y


def ton(x, m, a=0.25, b=3.0):
    """Gemessene Tonhöhe nahe der erwarteten m (YIN), als Zahl wie m"""
    y = x[int(a * SR):int(min(b, len(x) / SR) * SR)].mean(1); f0 = hz(m); lo, hi = SR / (f0 * 2 ** (1.4 / 12)), SR / (f0 * 2 ** (-1.4 / 12)); t1 = int(hi) + 2; W = int(max(0.05 * SR, 3.5 * hi)); F = []
    if len(y) < W + t1 + 10: y = x.mean(1)
    if len(y) < W + t1 + 10: return m
    for i in range(0, len(y) - W - t1, max(1, (len(y) - W - t1) // 60)):
        s = y[i:i + W + t1]; e = (s[:W] ** 2).sum()
        if e < 1e-10: continue
        n = next_fast_len(2 * W + t1); r = np.fft.irfft(np.conj(np.fft.rfft(s[:W], n)) * np.fft.rfft(s, n), n)[:t1 + 1]; c = np.concatenate([[0], np.cumsum(s ** 2)]); d = e + c[W:W + t1 + 1] - c[:t1 + 1] - 2 * r
        k = int(np.argmin(d[int(lo):t1])) + int(lo)
        if not int(lo) < k < t1 - 1 or d[k] > 0.5 * e: continue
        q = d[k - 1] - 2 * d[k] + d[k + 1]; F.append(SR / (k + (0.5 * (d[k - 1] - d[k + 1]) / q if q else 0)))
    return float(midi(np.median(F))) if len(F) > 3 else float(m)


def ebnen(x, a, b, ms=350, hub=5.0):
    """Gleicht langsame Schwankungen der Stärke zwischen a und b (s) aus, höchstens hub dB; das Zittern der Spieler bleibt"""
    e = np.sqrt(signal.sosfiltfilt(signal.butter(2, 1000 / ms / 2 / (SR / 2), 'low', output='sos'), (x ** 2).mean(1)).clip(1e-14)); i, j = int(a * SR), min(len(x), int(b * SR)); g = np.ones(len(x)); g[i:j] = (np.median(e[i:j]) / e[i:j]).clip(db(-hub), db(hub)); g[j:] = g[j - 1]; k = max(0, i - int(0.5 * SR)); g[k:i] = 1 + (g[i] - 1) * np.linspace(0, 1, i - k)
    return x * g[:, None]


def fertig(x):
    """Bringt ein Feld auf die Abtastrate, in der es ausgeliefert wird (ZIEL)"""
    return x if ZIEL == SR else signal.resample_poly(x, *{32000: (320, 441), 24000: (80, 147), 16000: (160, 441)}[ZIEL], axis=0)


def schleife(x, m, a, l, xf, such):
    """Schließt den Kreis: Ende l (± such) Sekunden hinter dem Anfang a, wo sich beide Stellen über xf Sekunden am ähnlichsten sind.
    Gerechnet wird in der Abtastrate der fertigen Datei, damit beide Enden genau auf einem Abtastwert liegen. @returns (Feld, a, b, Ähnlichkeit)"""
    x = fertig(x); f = min(0.45 * ZIEL, max(900, min(12 * hz(m), 5000))); q = signal.sosfiltfilt(signal.butter(2, f / (ZIEL / 2), 'low', output='sos'), x.mean(1)); X, A, L, s = int(xf * ZIEL), int(a * ZIEL), int(l * ZIEL), int(such * ZIEL); s = min(s, len(x) - A - L - 1, L - X - 1); vorn, z = q[A - X:A], q[A + L - s - X:A + L + s]
    summe = np.cumsum(np.concatenate([[0], z ** 2])); r = signal.fftconvolve(z, vorn[::-1], 'valid') / np.sqrt(np.maximum(summe[X:] - summe[:-X], 1e-15) * (vorn ** 2).sum() + 1e-15); k = int(np.argmax(r)); rho = float(np.clip(r[k], 0, 1)); B = A + L - s + k; t = (np.arange(X) + 0.5) / X; w = 0.5 - 0.5 * np.cos(np.pi * t); n = np.sqrt(w * w + (1 - w) ** 2 + 2 * rho * w * (1 - w))
    y = x[:B].copy(); y[B - X:B] = (x[B - X:B] * (1 - w)[:, None] + x[A - X:A] * w[:, None]) / n[:, None]; return np.concatenate([y, y[A:A + int(RAND * ZIEL)]]), A / ZIEL, B / ZIEL, rho


def seite(x, p):
    """Rückt eine Aufnahme nach links (−1) oder rechts (1), ohne den anderen Kanal ganz zu verlieren"""
    return x * np.array([1 - 0.55 * max(0, p), 1 + 0.55 * min(0, p)])


def bester(x):
    """Ein Kanal: der kräftigere (zwei Mikrofone zusammenzuzählen, löschte Teiltöne aus)"""
    e = (x[:int(3 * SR)] ** 2).sum(0); return x[:, [int(np.argmax(e))]]


def ausklang(x, s, weich=None):
    """Schneidet auf s Sekunden und blendet weich aus"""
    y = x[:int(s * SR)].copy(); n = min(len(y), int((weich or s * 0.45) * SR)); y[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2)[:, None]; return y


# ────────────────────────────────────────────────────────────── Instrumente bauen ──

def note(s):
    q = re.match(r'([A-G]#?)(-?\d)$', s); return 12 * (int(q.group(2)) + 1) + NAMEN.index(q.group(1))


class Ton:
    """Ein fertiger Ton in der Abtastrate der Datei: Feld, Tonhöhe, Schleife (s), Einsatz (s)"""
    def __init__(self, x, m, a=0, b=0, rho=None, soll=SOLL): self.x, self.m, self.a, self.b, self.rho, self.soll, self.ein = x, m, a, b, rho, soll, einsatz(x, -26, ZIEL)


def sektion(D, m, saat, *, a=1.35, l=3.1, xf=1.0, tief=60, nachbarn=2, sek=8.6, nah=-4.5):
    """Viele Spieler auf einem Ton. D: Tonhöhe → [Pfade in VSCO, der leise zuerst]"""
    r = np.random.RandomState(saat); K = sorted(D, key=lambda k: (abs(k - m), k)); E = [(m, p, 0 if j else -1, 0.35 if j else -0.35) for j, p in enumerate(D[m])] if m in D else []
    for k in [k for k in K if k != m][:nachbarn]: E.append((k, D[k][-1], nah if m in D else 0, -0.6 if k < m else 0.6))
    n = int(sek * SR); o = np.zeros((n, 2))
    for j, (k, p, pegel, pan) in enumerate(E):
        x = anfang(sieb(lies('vsco', p), max(28, min(tief, 0.7 * hz(k))), 'high')); x = umstimmen(x, 2 ** ((m + (r.uniform(-5, 5) / 100 if j else 0) - ton(x, k)) / 12)); g = db(-24 - lautheit(x[int(0.6 * SR):int(3.6 * SR)], 'mitte') + pegel); v = int((r.uniform(0.002, 0.034) if j else 0) * SR); e = min(n - v, len(x)); o[v:v + e] += seite(x[:e], pan) * g
    ende = min(sek, min((len(lies('vsco', p)) / SR for _, p, _, _ in E[:2]), default=sek)) - 0.4; o = ebnen(o, 0.8, ende); y, A, B, rho = schleife(o, m, a, min(l, ende - a - 0.1), xf, 0.12); return Ton(y, m, A, B, rho=rho)


def solo(s, p, m, *, a=1.2, l=2.2, xf=0.45, such=0.3, tief=0.6, kanal=True, hoch=None, ende=None):
    """Ein einzelner Spieler"""
    x = anfang(sieb(lies(s, p), max(30, tief * hz(m)), 'high'))
    if hoch: x = sieb(x, hoch, 'low', 1)
    if kanal: x = bester(x)
    q = ton(x, m); d = (ende or len(x) / SR) - 0.5; x = ebnen(x, 0.5, d, 300, 6); y, A, B, rho = schleife(x, m, a, min(l, d - a - such), xf, such); return Ton(y, q, A, B, rho=rho)


def schlag(s, p, sek, m=0, *, kanal=True, tief=None, hoch=None, ab=-38, weich=None, vor=0.004, soll=SOLL, von=0, genau=None):
    """Etwas Angeschlagenes oder Gezupftes"""
    x = lies(s, p)[int(von * SR):]
    if tief: x = sieb(x, tief, 'high')
    if hoch: x = sieb(x, hoch, 'low', 1)
    x = anfang(x, vor, ab, 0.002)
    if kanal: x = bester(x)
    return Ton(fertig(ausklang(x, min(sek, len(x) / SR), weich)), genau if genau is not None else ton(x, m, 0.06, 1.6) if m else 0, soll=soll)


def wolke(x, n, r, korn=0.55):
    """Füllt n Abtastwerte im Kreis mit überlappenden Stücken aus x, jedes so verschoben, dass es zum vorigen passt. Ein Kanal"""
    K = int(min(korn, 0.42 * len(x) / SR) * SR); H = K // 2; Z = int(np.ceil(n / H)); H = n / Z; w = np.sin(np.pi * (np.arange(K) + 0.5) / K) ** 2; o = np.zeros(n + K); g = np.zeros(n + K); s = int(0.012 * SR); letzt = -1
    for i in range(Z):
        p0 = int(round(i * H)); best = None
        for j in range(12):
            q = r.randint(s, len(x) - K - s)
            if letzt >= 0 and abs(q - letzt) < 0.12 * SR and (best or j < 11): continue
            if i == 0: best = (0, q); break
            alt = o[p0:p0 + K // 2] / np.maximum(g[p0:p0 + K // 2], 0.2); z = x[q - s:q + K // 2 + s]; c = signal.fftconvolve(z, alt[::-1], 'valid'); k = int(np.argmax(c)); v = c[k] / np.sqrt((alt ** 2).sum() * (z ** 2).mean() * len(alt) + 1e-12)
            if best is None or v > best[0]: best = (v, q - s + k)
        q = best[1]; letzt = q; o[p0:p0 + K] += x[q:q + K] * w; g[p0:p0 + K] += w
    for F in (o, g): F[:K] += F[n:n + K]
    return o[:n] / np.maximum(g[:n], 0.3)


def chorton(name, m, saat, *, a=1.1, l=4.2, an=0.35):
    """Aus einer kurzen Choraufnahme ein langer Ton, links und rechts verschieden"""
    x, la, lb = klangbank(name); x = anfang(sieb(x, 0.6 * hz(m), 'high')); mono = x[:, 0]; q = ton(x, m); e = np.sqrt(sieb(mono ** 2, 3, 'low').clip(1e-9)); von = int(max(0.25, min(la, 0.6)) * SR); bis = int(min(len(mono) / SR - 0.05, lb) * SR); ruhig = mono[von:bis] * np.median(e[von:bis]) / e[von:bis]
    n = int(l * SR); A = int(a * SR); K = []
    for c in range(2):
        z = wolke(ruhig, n, np.random.RandomState(saat * 2 + c)); lang = z[(np.arange(A + n + int(RAND * SR)) - A) % n]; t = np.clip((np.arange(len(lang)) / SR - an * 0.5) / an, 0, 1); w = 0.5 - 0.5 * np.cos(np.pi * t); vorn = np.zeros(len(lang)); k = min(len(mono), len(lang)); vorn[:k] = mono[:k]; K.append(np.sqrt(w) * lang + np.sqrt(1 - w) * vorn)
    return Ton(np.stack(K, 1), q, a, a + l)


def celesta(name, m, sek):
    """Die Bank speichert Anschlag und eine kurze Schleife; der Ausklang wird hier gerechnet"""
    x, la, lb = klangbank(name); y = x[:, 0]; a, b = int(la * SR), int(lb * SR); n = int(sek * SR); z = np.concatenate([y[:a], np.tile(y[a:b], int(np.ceil((n - a) / max(1, b - a))) + 1)])[:n]; t = np.arange(n) / SR; z *= np.where(t < la, 1, np.exp(-(t - la) * 6.9 / (0.8 * sek))); return Ton(fertig(ausklang(z[:, None], sek, 0.5)), ton(z[:, None], m, 0.03, 0.8))


def vsco_sektion(ordner, vorn, stufen, okt, leise='v1', laut='v2', nach=''):
    return {note(f'{t[:-1]}{int(t[-1]) + okt}'): [f'{ordner}/{vorn}{t}_{v}{nach}.wav' for v in (leise, laut)] for t in stufen.split()}


GEIGEN = vsco_sektion('Strings/Violin Section/susVib', 'VlnEns_susVib_', 'G2 A2 B2 D3 F#3 A3 C4 E4 G4 B4 D5', 1)
BRATSCHEN = vsco_sektion('Strings/Viola Section/susvib', 'ViolaEns_susvib_', 'C2 D2 E2 G2 B2 D3 F3 A3 C4 E4 G4 B4 D5', 1, nach='_1')
CELLI = vsco_sektion('Strings/Cello Section/susvib', 'susvib_', 'C1 E1 G1 B1 D2 F2 A2 C3 E3 G3 B3 D4 F4', 1, 'v1', 'v3', '_1')
BAESSE = {note(f'{t[:-1]}{int(t[-1]) + 1}'): [f'Strings/Solo Contrabass/{art}_{t}_v3_rr1.wav' for art in ('SusNV/BKCtbss_SusNV', 'SusVib/BKCtbss_SusVib')] for t in 'F#0 G0 A#0 C1 D1 E1 F#1 G#1 A1 C#2'.split()}
VTREM = {note(f'{t[:-1]}{int(t[-1]) + 1}'): [f'Strings/Violin Section/Trem/VlnEns_Trem_{t}_{v}.wav' for v in ('v1', 'v2')] for t in 'G2 A2 B2 D3 A3 C4 E4 G4 B4 D5'.split()}
CTREM = {note(f'{t[:-1]}{int(t[-1]) + 1}'): [f'Strings/Cello Section/trem/trem_{t}_{v}_1.wav' for v in ('v1', 'v2')] for t in 'E1 G1 D2 F2 A2 C3 E3 G3 B3'.split()}
HORN = {note(f'{t[:-1]}{int(t[-1]) + 1}'): [f'Brass/F Horn/sus/MOHorn_sus_{t}_{v}_1.wav' for v in w.split(',')] for t, w in [q.split(':') for q in 'A#1:v3 D2:v2,v3 F2:v2,v3 A2:v2,v3 C3:v2,v3 D4:v1 F4:v1'.split()]}
BLECH = {note(f'{t[:-1]}{int(t[-1]) + 1}'): [p for p in P.split(',')] for t, P in [
    ('F0', 'Brass/Tuba/sus/Tuba3_sus_F0_v1_rr1_Mid.wav'), ('A#0', 'Brass/Tuba/sus/Tuba3_sus_A#0_v2_rr1_Mid.wav,Brass/Tenor Trombone/sus/tenortbn_sus_A#0_v2_1.wav'), ('D#1', 'Brass/Tuba/sus/Tuba3_sus_D#1_v2_rr1_Mid.wav,Brass/Tenor Trombone/sus/tenortbn_sus_D#1_v2_1.wav'),
    ('F1', 'Brass/Tuba/sus/Tuba3_sus_F1_v2_rr1_Mid.wav,Brass/Tenor Trombone/sus/tenortbn_sus_F1_v2_1.wav'), ('A#1', 'Brass/Tuba/sus/Tuba3_sus_A#1_v2_rr1_Mid.wav,Brass/Tenor Trombone/sus/tenortbn_sus_A#1_v2_1.wav'), ('D2', 'Brass/Tuba/sus/Tuba3_sus_D2_v2_rr1_Mid.wav,Brass/Tenor Trombone/sus/tenortbn_sus_D2_v2_1.wav'),
    ('F2', 'Brass/Tenor Trombone/sus/tenortbn_sus_F2_v1_1.wav,Brass/Tenor Trombone/sus/tenortbn_sus_F2_v2_1.wav'), ('C3', 'Brass/Tenor Trombone/sus/tenortbn_sus_C3_v1_1.wav,Brass/Tenor Trombone/sus/tenortbn_sus_C3_v2_1.wav'), ('F3', 'Brass/Tenor Trombone/sus/tenortbn_sus_F3_v1_1.wav,Brass/Tenor Trombone/sus/tenortbn_sus_F3_v2_1.wav')]}

W = 'Idiophones/Struck Idiophones'
K = 'Chordophones/Zithers'


def cello(t, m):
    """Die Aufnahmen haben kein Vibrato. Es wird hier dazugerechnet: setzt nach einer halben Sekunde ein, atmet in Tempo und Weite, ein wenig Stärke geht mit"""
    x = np.stack([bester(lies('cello', f'Samples/sus/{t}_{v}_{s}.wav'))[:, 0] for v, s in (('mf', 'g'),)][:1], 1); x = anfang(sieb(x, 0.6 * hz(m), 'high')); q = ton(x, m); n = len(x); r = np.random.RandomState(m); z = np.arange(n) / SR; lang = sieb(r.randn(n), 0.8, 'low'); lang /= np.abs(lang).max(); ph = 2 * np.pi * np.cumsum(5.3 + 0.35 * lang) / SR; an = np.clip((z - 0.35) / 0.7, 0, 1) ** 1.5; tiefe = 17 * an * (1 + 0.25 * np.roll(lang, n // 3)); v = np.cumsum(2 ** (tiefe * np.sin(ph) / 1200)) - 1
    y = np.interp(np.clip(v, 0, n - 1), np.arange(n), x[:, 0])[:, None] * (1 + 0.08 * an * np.sin(ph + 0.8))[:, None]; d = n / SR - 0.4; y = ebnen(y, 0.5, d, 300, 6); y, A, B, rho = schleife(y, m, 1.2, min(2.6, d - 1.5), 0.45, 0.25); return Ton(y, q, A, B, rho=rho)


def klavier():
    L = [('C2', 6.5), ('E2', 6.3), ('G#2', 6), ('C3', 5.8), ('E3', 5.6), ('G#3', 5.4), ('C4', 5), ('E4', 4.7), ('G#4', 4.4), ('C5', 4), ('E5', 3.6), ('G#5', 3.1), ('C6', 2.6), ('E6', 2.1), ('G#6', 1.6)]
    return [schlag('vcsl', f'{K}/Grand Piano, Steinway B/Sus/JHPiano_Sus_Close_{t}_vl2_rr1.wav', s, note(t), kanal=False, tief=28, weich=s * 0.6) for t, s in L]


def harfe():
    L = [('D2', 'f1', 4.6), ('F2', 'f1', 4.6), ('A2', 'mf1', 4.6), ('C3', 'mf3', 4.4), ('E3', 'mf1', 4.2), ('G3', 'mf1', 4), ('B3', 'mf1', 3.8), ('D4', 'mf1', 3.6), ('F4', 'mf1', 3.4), ('A4', 'mf1', 3), ('C5', 'mf1', 2.8), ('E5', 'mf1', 2.5), ('G5', 'mf1', 2.2), ('B5', 'mf1', 1.9), ('D6', 'mf1', 1.6), ('F6', 'mf1', 1.4), ('A6', 'mf1', 1.2)]
    return [schlag('vcsl', f'Chordophones/Composite Chordophones/Concert Harp/KSHarp_{t}_{v}.wav', s, note(t), tief=max(30, 0.6 * hz(note(t))), weich=s * 0.6) for t, v, s in L]


def kurz(ordner, vorn, stufen, muster, sek, okt=1):
    """Kurze Striche und Gezupftes, je Ton zwei Aufnahmen"""
    return [schlag('vsco', f'Strings/{ordner}/{vorn}{t}_{v}.wav', sek * (1.25 if note(f"{t[:-1]}{int(t[-1]) + okt}") < 50 else 1), note(f'{t[:-1]}{int(t[-1]) + okt}'), tief=max(30, 0.55 * hz(note(f'{t[:-1]}{int(t[-1]) + okt}')))) for t in stufen.split() for v in muster.split()]


def bogen(L, *, sek=6.5):
    """Gestrichenes Metall und Glas: schwillt an, steht und klingt aus"""
    return [schlag(s, p, sek, m, ab=-30, vor=0.02, weich=sek * 0.5, tief=0.6 * hz(m)) for s, p, m in L]


# Schlagwerk: Name → (Sammlung, Datei, Sekunden, Beschneidung). Die Namen kennt auch das Erbgut der Stücke (musik/instrumente.js: TROMMELN)
F2, BD, SC = 'Membranophones/Struck Membranophones/Frame Drum', 'Membranophones/Struck Membranophones/Bass Drum 2', f'{W}/Suspended Cymbal'
TROMMELN = {
    'pauke': ('vsco', 'Percussion/Timpani/Timpani1_Hit_v3_rr1_Sum.wav', 2.6, {}), 'rahmen': ('vcsl', f'{F2}/HDrumL_Hit_v2_rr1_Sum.wav', 1.3, {}), 'rand': ('vcsl', f'{F2}/HDrumS_HitMuted_v2_rr1_Sum.wav', 0.4, {}),
    'bass': ('vsco', 'VSCO 1 Percussion/drums/bass/bdrum_muted_mf_1.wav', 0.9, {'hoch': 2400}), 'schnarre': ('vsco', 'Percussion/Snare2-HitSN_v3_rr1_Sum.wav', 0.55, {}), 'besen': ('vcsl', f'{W}/Shaker, Small/Mid_ShakerLowFaster_Down_rr1.wav', 0.35, {}),
    'becken': ('vcsl', f'{W}/Shaker, Small/Mid_ShakerHighFaster_Down_rr1.wav', 0.3, {}), 'offen': ('vcsl', f'{SC} 2/susCymb2_hit_stick_pp1.wav', 1.4, {}), 'rassel': ('vcsl', f'{W}/Shaker, Small/Mid_ShakerDouble_Up_rr1.wav', 0.3, {}),
    'klatsch': ('vcsl', f'{W}/Claps/Clap_rr2.wav', 0.5, {}), 'holz': ('vcsl', f'{W}/Woodblock/wood_click_mp.wav', 0.35, {}), 'dreieck': ('vcsl', f'{W}/Triangles/triangle3_hit_p.wav', 2.4, {}), 'amboss': ('vcsl', f'{W}/Anvil/Anvil_Hit1_v1_rr1_Mid.wav', 1.4, {}),
    'tick': ('vcsl', f'{W}/Woodblock/wood_click_pp_rr1.wav', 0.2, {}), 'zahnrad': ('vsco', 'Percussion/Ratchet1-Slow_v1_rr1_Sum.wav', 0.7, {}), 'schellen': ('vcsl', f'{W}/Sleigh Bells/sleighbell2_hit_2.wav', 0.7, {}), 'herz': ('vcsl', f'{BD}/bassdrum_hit_pp1.wav', 0.6, {'hoch': 260}),
    'gran': ('vcsl', f'{BD}/bassdrum_hit_mf1.wav', 3.6, {}), 'granleise': ('vcsl', f'{BD}/bassdrum_hit_mp1.wav', 3.0, {}), 'wirbel': ('vcsl', f'{BD}/bassdrum_cresc_short.wav', 9.2, {'ab': -30}), 'schwell': ('vcsl', f'{SC} 2/susCymb2_cresc_4s.wav', 7.4, {'ab': -34}), 'schwelllang': ('vcsl', f'{SC} 1/susCymb1_cresc_7.5s.wav', 11.5, {'ab': -34}),
    'crash': ('vcsl', f'{SC} 2/susCymb2_hit_f1.wav', 5.0, {}), 'tamtam': ('vsco', 'Percussion/gongHit_mf.wav', 9.0, {}), 'tamtamlaut': ('vsco', 'Percussion/gongHit_f.wav', 8.0, {}), 'dum': ('vcsl', 'Membranophones/Struck Membranophones/Darbuka/Darbuka_1_hit_vl2_rr1.wav', 0.8, {}), 'tek': ('vcsl', 'Membranophones/Struck Membranophones/Darbuka/Darbuka_3_hit_vl2_rr1.wav', 0.4, {}),
    'tamburin': ('vcsl', f'{W}/Tambourine 1/Tamb1_Hit_v1_rr1_Mid.wav', 0.7, {}), 'windspiel': ('vcsl', f'{W}/Mark Trees/Legacy/windchimes_slowDesc1.wav', 7.0, {}), 'paukenwirbel': ('vsco', 'Percussion/Timpani/Rolls/Timpani1_Roll_v3_rr1_Sum.wav', 4.5, {}),
}

FL = lambda t, v='v1_1': f'Woodwinds/Flute/susvib/LDFlute_susvib_{t}_{v}.wav'
BL = lambda n, t: f'Aerophones/Edge-blown Aerophones/Baroque {n} Recorder/SusVib/{n[:3] if n != "Bass" else n}Recorder_SusVib_{t}_rr1_Main.wav'
OR = lambda t: f"Aerophones/Edge-blown Aerophones/Pipe Organ/Quiet/NT5_Man3Quiet_{t}_rr1.wav"
VB = lambda t: f'{W}/Vibraphone/Bowed/Vibes_bowed_{t}_rr1_Main.wav'
GL = lambda t: f'Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow/{t}_Main.wav'


def zwei(L, m, saat, **o):
    """Zwei Spieler desselben Instruments; die Fassung mit den kräftigeren Höhen etwas leiser"""
    return sektion(L, m, saat, nachbarn=1, **o)


# Kennung: (Titel, Sammlungen, Abtastrate der Datei, Kanäle, Güte (LAME, kleiner ist besser), Bau, Eigenschaften für die App)
BAU = {
    'geigen': ('Geigen, Sektion, gehalten', ['vsco'], 32000, 2, 5, lambda: [sektion(GEIGEN, m, m) for m in (55, 59, 62, 66, 69, 72, 76, 79, 83, 86, 90)], {}),
    'bratschen': ('Bratschen, Sektion, gehalten', ['vsco'], 24000, 2, 5, lambda: [sektion(BRATSCHEN, m, m) for m in (48, 52, 55, 59, 62, 65, 69, 72, 76)], {}),
    'celli': ('Celli, Sektion, gehalten', ['vsco'], 24000, 2, 5, lambda: [sektion(CELLI, m, m) for m in (36, 40, 43, 47, 50, 53, 57, 60, 64, 67, 71)], {}),
    'baesse': ('Kontrabässe, mehrfach besetzt, gehalten', ['vsco'], 16000, 2, 5, lambda: [sektion(BAESSE, m, m, tief=30, nah=-3) for m in (28, 31, 34, 38, 42, 45, 49)], {}),
    'tremolo': ('Streicher, Tremolo', ['vsco'], 24000, 2, 5, lambda: [sektion(CTREM, m, m, a=0.9, l=2.4, xf=0.7, nachbarn=1) for m in (40, 45, 50, 53, 57, 60)] + [sektion(VTREM, m, m, a=0.9, l=2.4, xf=0.7, nachbarn=1) for m in (64, 69, 72, 76, 79, 83, 86)], {}),
    'spiccato': ('Streicher, kurze Striche', ['vsco'], 32000, 1, 5, lambda: kurz('Cello Section/spic', 'spic_', 'C1 E1 G1 B1 D2 F2 A2 C3', 'v1_RR1 v1_RR2', 0.62) + kurz('Violin Section/Spic', 'VlnEns_Spic_', 'D3 F#3 A3 C4 E4 G4 B4', 'v1_rr1 v1_rr2', 0.55), {}),
    'pizzicato': ('Streicher, gezupft', ['vsco'], 32000, 1, 5, lambda: kurz('Solo Contrabass/Pizz', 'BKCtbss_Pizz_', 'E0 G0 A#0 D1', 'v1_rr1', 1.7) + kurz('Cello Section/pizzT', 'pizzT_', 'E1 G1 B1 D2 F2 A2 C3 E3', 'v1_RR1', 1.35) + kurz('Violin Section/Pizz', 'VlnEns_Pizz_', 'A3 C4 E4 G4 B4 D5', 'v1_rr1', 0.9), {}),
    'geige': ('Geige, eine Spielerin, mit Vibrato', ['vsco'], 32000, 1, 4, lambda: [solo('vsco', f'Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_{t}_f.wav', note(t), l=2.6) for t in 'G3 C4 E4 G4 A4 C5 E5 G5 A5 C6 E6 G6'.split()], {}),
    'cello': ('Cello, eine Spielerin', ['cello'], 32000, 1, 4, lambda: [cello(t, m) for t, m in (('C1', 36), ('Eb1', 39), ('Gb1', 42), ('A1', 45), ('C2', 48), ('Eb2', 51), ('Gb2', 54), ('A2', 57), ('C3', 60), ('Eb3', 63), ('Gb3', 66), ('A3', 69), ('C4', 72))], {}),
    'floete': ('Querflöte', ['vsco'], 32000, 1, 4, lambda: [solo('vsco', FL(t, v), m, l=2.4) for t, v, m in (('C3', 'v1_1', 60), ('E3', 'v1_1', 64), ('A3', 'v1_1', 69), ('C4', 'v1_1', 72), ('E4', 'v1_1', 76), ('A4', 'v1_1', 81), ('C5', 'v1_1', 84), ('E5', 'v1_1', 88), ('A5', 'v1_1', 93))], {}),
    'oboe': ('Oboe', ['vsco'], 32000, 1, 4, lambda: [solo('vsco', f'Woodwinds/Oboe/Vib/Oboe_Vib_{t}_v3_Main.wav', m, l=2.2) for t, m in (('A#2', 58), ('D3', 62), ('F3', 65), ('A#3', 70), ('D4', 74), ('F4', 77), ('A#4', 82), ('D5', 86))], {}),
    'klarinette': ('Klarinette', ['vsco'], 32000, 1, 4, lambda: [solo('vsco', f'Woodwinds/Clarinet/susLong/DCClar_susLong_{t}_v2_rr1_sum.wav', m, l=2.6) for t, m in (('D2', 50), ('F2', 53), ('A#2', 58), ('D3', 62), ('F3', 65), ('A#3', 70), ('D4', 74), ('F4', 77), ('A#4', 82), ('D5', 86))], {}),
    'fagott': ('Fagott', ['vsco'], 24000, 1, 4, lambda: [solo('vsco', f'Woodwinds/Bassoon/vib/PSBassoon_{t}_1.wav', m, l=2.4) for t, m in (('G1_v2', 43), ('A1_v2', 45), ('C2_v2', 48), ('G2_v2', 55), ('A2_v2', 57), ('C3_v1', 60), ('E3_v2', 64), ('G3_v2', 67), ('C4_v2', 72))], {}),
    'horn': ('Hörner, zu zweit', ['vsco'], 24000, 1, 4, lambda: [zwei(HORN, m, m, a=1.1, l=2.6, xf=0.7) for m in (46, 50, 53, 57, 60, 64, 67, 70, 74, 77)], {}),
    'blech': ('Tiefes Blech: Posaunen und Tuba', ['vsco'], 24000, 1, 5, lambda: [zwei(BLECH, m, m, a=1.0, l=2.4, xf=0.7) for m in (29, 34, 39, 41, 46, 50, 53, 57, 60, 65)], {}),
    'trompete': ('Trompete', ['vsco'], 32000, 1, 5, lambda: [solo('vsco', f'Brass/Trumpet/susvib/Sum_SHTrumpet_susvib_{t}_v1_rr1.wav', m, l=1.8, a=1.0) for t, m in (('A2', 57), ('C3', 60), ('F3', 65), ('A#3', 70), ('D4', 74), ('F4', 77), ('A4', 81))], {}),
    'blockfloete': ('Blockflöten', ['vcsl'], 32000, 1, 5, lambda: [solo('vcsl', BL('Bass', t), m, l=1.9, a=1.0) for t, m in (('G2', 55), ('B2', 59))] + [solo('vcsl', BL('Tenor', t), m, l=1.9, a=1.0) for t, m in (('E3', 64), ('G3', 67), ('B3', 71), ('D4', 74), ('F#4', 78), ('A4', 81), ('B4', 83))], {}),
    'orgel': ('Orgel, leises Register', ['vcsl'], 24000, 1, 5, lambda: [solo('vcsl', OR(t), m, l=2.6, a=1.0, tief=0.4) for t, m in (('C2', 48), ('F#2', 54), ('A2', 57), ('C3', 60), ('D#3', 63), ('F#3', 66), ('A3', 69), ('C4', 72), ('F#4', 78), ('C5', 84))], {}),
    'chor': ('Chor, a', ['fluid'], 24000, 2, 5, lambda: [chorton(f'Ahh Choir {t}(L)', m, m, l=3.6) for t, m in (('F#3', 42), ('C4', 48), ('F#4', 54), ('C5', 60), ('F#5', 66), ('C6', 72), ('F#6', 78))], {}),
    'choru': ('Chor, u', ['fluid'], 24000, 2, 5, lambda: [chorton(f'Ohh Voices {t}(L)', m, m, a=0.9, l=3.4) for t, m in (('C 4', 48), ('F# 4', 54), ('C 5', 60), ('F# 5', 66), ('C 6', 72), ('F# 6', 78))], {}),
    'klavier': ('Flügel (Steinway B), leise angeschlagen', ['vcsl'], 24000, 2, 5, klavier, {}),
    'harfe': ('Konzertharfe', ['vcsl'], 32000, 1, 4, harfe, {}),
    'celesta': ('Celesta', ['fluid'], 32000, 1, 5, lambda: [celesta(f'Celesta {t}(L)', m, s) for t, m, s in (('F# 3', 54, 3), ('C 4', 60, 3), ('F# 4', 66, 2.8), ('C 5', 72, 2.6), ('F# 5', 78, 2.3), ('C 6', 84, 2), ('F# 6', 90, 1.6), ('C 7', 96, 1.2))], {}),
    'glockenspiel': ('Glockenspiel', ['vcsl'], 44100, 1, 5, lambda: [schlag('vcsl', f'{W}/Glockenspiel/glock_medium_{t}_01.wav', s, m, tief=300) for t, m, s in (('G4', 79, 3), ('C5', 84, 2.8), ('G5', 91, 2.4), ('C6', 96, 2), ('G6', 103, 1.4))], {}),
    'vibraphon': ('Vibraphon, weiche Schlägel', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', f'{W}/Vibraphone/Soft Mallets/Vibes_soft_{t}_v2_rr1_Main.wav', s, m, tief=90) for t, m, s in (('F2', 53, 4), ('A2', 57, 4), ('C3', 60, 4), ('E3', 64, 4), ('G3', 67, 3.8), ('B3', 71, 3.4), ('D4', 74, 3.2), ('F4', 77, 3), ('A4', 81, 2.6), ('C5', 84, 2.2))], {}),
    'handglocken': ('Handglocken', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', f'{W}/Hand Chimes/sus_{t}_r01_main.wav', s, m, tief=150) for t, m, s in (('C3', 60, 4.4), ('E3', 64, 4.2), ('G#3', 68, 4), ('C4', 72, 3.4), ('E4', 76, 3), ('G#4', 80, 2.8), ('C5', 84, 2.4), ('E5', 88, 2), ('G#5', 92, 1.6))], {}),
    'roehren': ('Röhrenglocken', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', f'{W}/Tubular Bells 2/TB_hit_{t}_v2_{n}.wav', 6, m, tief=120, genau=m) for t, n, m in (('C4', 1, 60), ('E4', 1, 64), ('G4', 1, 67), ('B4', 1, 71), ('D5', 2, 74), ('F5', 2, 77))], {}),
    'marimba': ('Marimba, weiche Schlägel', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', f'{W}/Marimba/Marimba_hit_Outrigger_{t}_med_01.wav', s, m) for t, m, s in (('F1', 41, 2), ('C2', 48, 2), ('G2', 55, 1.7), ('B2', 59, 1.5), ('F3', 65, 1.2), ('C4', 72, 1), ('G4', 79, 0.8), ('B4', 83, 0.7), ('F5', 89, 0.6))], {}),
    'laute': ('Gezupfte Zither (Strumstick)', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', f'Chordophones/Composite Chordophones/Strumstick/Finger/Strumstick_Finger_{t}.wav', s, m, tief=80) for t, m, s in (('Str1_Main_D2_vl1_rr1', 50, 2.2), ('Str1_Main_G2_vl1_rr1', 55, 2.1), ('Str2_Main_B2_vl1_rr1', 59, 2), ('Str2_Main_D3_vl1_rr2', 62, 1.9), ('Str3_Main_F#3_vl1_rr1', 66, 1.7), ('Str3_Main_A3_vl1_rr1', 69, 1.6), ('Str3_Main_C#4_vl1_rr1', 73, 1.4), ('Str3_Main_E4_vl1_rr1', 76, 1.3), ('Str3_Main_G4_vl1_rr1', 79, 1.2))], {}),
    'psalter': ('Streichpsalter', ['vcsl'], 32000, 1, 5, lambda: [solo('vcsl', f'{K}/Psaltery, Bowed and Plucked/LongBow/BowedPsaltery_{t}_Main_LongBow_{v}.wav', m, a=1.7, l=1.3, xf=0.4, such=0.15, hoch=6500) for t, v, m in (('C4', 'rr1', 72), ('E4', 'rr2', 76), ('G#4', 'rr1', 80), ('C5', 'rr1', 84))] + [schlag('vcsl', f'{K}/Psaltery, Bowed and Plucked/Pluck/BowedPsaltery_A#3_Main_Pluck_rr1.wav', 2.4, 70)][:0], {}),
    'glas': ('Weingläser und gestrichenes Vibraphon', ['vcsl'], 32000, 1, 5, lambda: [solo('vcsl', VB(t), m, a=3.4, l=2.6, xf=0.8, such=0.1, ende=7.6) for t, m in (('A2', 57), ('E3', 64), ('G3', 67), ('D4', 74))] + [solo('vcsl', GL(t), m, a=2.0, l=3.4, xf=0.9, such=0.1, ende=9) for t, m in (('glass2_F#4_Slow_1', 78), ('glass3_A#4_Slow_1', 82.55), ('glass4_D5_Slow_2', 86))], {}),
    'trommel': ('Schlagwerk', ['vcsl', 'vsco'], 32000, 1, 5, lambda: [schlag(s, p, t, **o) for s, p, t, o in TROMMELN.values()], {'namen': list(TROMMELN)}),
}


# ───────────────────────────────────────────────────────────────────── Schreiben ──

def mp3(x, q):
    """Ein Ton als vollständiger MP3-Strom"""
    with tempfile.TemporaryDirectory() as d:
        wavfile.write(f'{d}/a.wav', ZIEL, x.astype(np.float32)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/a.wav', '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'libmp3lame', '-q:a', str(q), '-joint_stereo', '1', '-id3v2_version', '0', '-write_id3v1', '0', f'{d}/a.mp3'], check=True)
        return open(f'{d}/a.mp3', 'rb').read()


def teiltoene(x, m, k=12):
    """Stärke der Teiltöne (dB) aus einem Ton: daraus rechnet die App ihren Ersatz, solange eine Aufnahme fehlt (instrumente.js)"""
    y = x.mean(1)[int(0.12 * ZIEL):int(1.8 * ZIEL)]; n = 1 << 17; S = np.abs(np.fft.rfft(y * np.hanning(len(y)), n)); o = []
    for i in range(1, k + 1):
        z = hz(m) * i * n / ZIEL; w = max(4, z * 0.03); o.append(np.sqrt((S[int(z - w):int(z + w) + 1] ** 2).sum()) if z + w < len(S) * 0.8 else 0)
    o = np.array(o); return [max(-60, round(float(20 * np.log10(v / (o.max() + 1e-12) + 1e-4)))) for v in o]


def baue(k):
    global ZIEL
    titel, sammlungen, sr, kanaele, q, bau, dazu = BAU[k]; ZIEL = sr; T, daten, toene = bau(), b'', []
    for t in sorted(T, key=lambda t: t.m) if not dazu.get('namen') else T:
        x = t.x if t.x.shape[1] == kanaele else t.x.mean(1, keepdims=True) if kanaele == 1 else np.repeat(t.x, 2, 1); l = lautheit(x[:int(4.5 * sr)], sr=sr); s = 0.7 / np.abs(x).max(); b = mp3(x * s, q); g = t.soll - (l + 20 * np.log10(s)) - (0.32 * max(0, 48 - t.m) if t.m else 0)
        toene.append([round(t.m, 3), len(daten), len(b), round(len(x) / sr, 4), round(float(t.ein), 4), round(t.a, 6), round(t.b, 6), round(float(g), 1)]); daten += b
    os.makedirs(AUS, exist_ok=True); open(os.path.join(AUS, f'{k}.mp3'), 'wb').write(daten); S = [SAMMLUNG[s] for s in sammlungen]; sek = sum(t[3] for t in toene); rho = [t.rho for t in T if t.rho is not None]
    print(f'{k:12} {len(T):3} Töne {sek:6.1f} s  {len(daten) / 1024:7.0f} KB  {8 * len(daten) / sek / 1000:4.0f} kbit/s  entpackt {sek * sr * 4 * kanaele / 1e6:5.1f} MB' + (f'  Naht {min(rho):.2f}…{max(rho):.2f}' if rho else ''), flush=True)
    E = {'id': k, 'kind': 'instrument', 'title': titel, 'license': S[0][4], 'author': '; '.join(s[3] for s in S), 'source': S[0][5], 'note': f"Aus: {', '.join(s[2] for s in S)}. Geschnitten, umgestimmt, eingepegelt, Schleifen gerechnet mit tools/assets/scripts/musik-pack.py. Nach Messwerten gewählt, nicht nach Gehör.", 'files': {'audio': {'path': f'{k}.mp3', 'bytes': len(daten)}}, 'meta': {'sr': sr, 'k': kanaele, 'toene': toene, **{a: b for a, b in dazu.items() if a not in ('wer', 'quelle', 'note')}}}
    if dazu.get('wer'): E['author'] = dazu['wer']
    if dazu.get('note'): E['note'] += ' ' + dazu['note']
    F = None if dazu.get('namen') else [[round(t.m), teiltoene(t.x, t.m)] for t in [sorted(T, key=lambda t: t.m)[i] for i in sorted({len(T) // 6, len(T) // 2, len(T) - 1 - len(T) // 6})]]
    return E, F


if __name__ == '__main__':
    mani = os.path.join(AUS, 'manifest.json'); M = json.load(open(mani)) if os.path.exists(mani) else {'area': 'musik', 'items': []}; alt = {e['id']: e for e in M['items']}; ff = os.path.join(AUS, '.farben.json'); FA = json.load(open(ff)) if os.path.exists(ff) else {}
    for k in BAU:
        if NUR and k not in NUR: continue
        alt[k], f = baue(k)
        if f: FA[k] = f
    M['items'] = [alt[k] for k in BAU if k in alt]; json.dump(M, open(mani, 'w'), ensure_ascii=False, separators=(',', ':')); json.dump(FA, open(ff, 'w'))
    print(f"zusammen {sum(e['files']['audio']['bytes'] for e in M['items']) / 1048576:.2f} MB in {len(M['items'])} Dateien")
