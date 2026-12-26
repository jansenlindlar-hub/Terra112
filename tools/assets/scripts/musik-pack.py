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
from scipy import ndimage, signal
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
    'app': ('app/assets/library/sound', '', 'der Windaufnahme dieser App (library/sound/wind.mp3)', 'felix.blume', 'CC0-1.0', 'https://freesound.org/people/felix.blume/sounds/139337/'),
}


# ───────────────────────────────────────────────────────────── Holen und Lesen ──

def hol(s, pfad):
    """Pfad einer Datei der Sammlung s; was fehlt, wird geladen. Was die App schon mitbringt, liegt neben der Ausgabe"""
    if s == 'app': return os.path.normpath(os.path.join(AUS, '../sound', pfad))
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


def solo(s, p, m, *, a=1.2, l=2.2, xf=0.45, such=0.3, tief=0.6, kanal=True, hoch=None, ende=None, genau=None):
    """Ein einzelner Spieler"""
    x = anfang(sieb(lies(s, p), max(30, tief * hz(m)), 'high'))
    if hoch: x = sieb(x, hoch, 'low', 1)
    if kanal: x = bester(x)
    q = genau if genau is not None else ton(x, m); d = (ende or len(x) / SR) - 0.5; x = ebnen(x, 0.5, d, 300, 6); y, A, B, rho = schleife(x, m, a, min(l, d - a - such), xf, such); return Ton(y, q, A, B, rho=rho)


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
    z = o[:n] / np.maximum(g[:n], 0.3); f = np.fft.rfftfreq(n, 1 / SR); e = np.sqrt(np.fft.irfft(np.fft.rfft(z ** 2) * np.exp(-(f / 1.6) ** 2), n).clip(1e-9)); return z * np.clip(np.median(e) / e, 0.4, 2.5) ** 0.85


def chorton(name, m, saat, *, a=1.1, l=4.2, an=0.35, weit=0.55):
    """Aus einer kurzen Choraufnahme ein langer Ton. Mitte und Seite sind zwei verschiedene Flächen: breit im Kopfhörer, und zusammengezählt
    (Telefon) bleibt genau die Mitte übrig, ohne Schwebung"""
    x, la, lb = klangbank(name); x = anfang(sieb(x, 0.6 * hz(m), 'high')); mono = x[:, 0]; q = ton(x, m); e = np.sqrt(sieb(mono ** 2, 3, 'low').clip(1e-9)); von = int(max(0.25, min(la, 0.6)) * SR); bis = int(min(len(mono) / SR - 0.05, lb) * SR); ruhig = mono[von:bis] * np.median(e[von:bis]) / e[von:bis]
    n = int(l * SR); A = int(a * SR); M, S = (wolke(ruhig, n, np.random.RandomState(saat * 2 + c))[(np.arange(A + n + int(RAND * SR)) - A) % n] for c in range(2))
    t = np.clip((np.arange(len(M)) / SR - an * 0.5) / an, 0, 1); w = 0.5 - 0.5 * np.cos(np.pi * t); vorn = np.zeros(len(M)); k = min(len(mono), len(M)); vorn[:k] = mono[:k]; M = np.sqrt(w) * M + np.sqrt(1 - w) * vorn; S = weit * w * S
    return Ton(fertig(np.stack([M + S, M - S], 1)), q, round(a * ZIEL) / ZIEL, round((a + l) * ZIEL) / ZIEL)


def celesta(name, m, sek):
    """Die Bank speichert Anschlag und eine kurze Schleife; der Ausklang wird hier gerechnet"""
    x, la, lb = klangbank(name); y = x[:, 0]; L = round((lb - la) * SR); b = min(round(lb * SR), len(y)); a = b - L; la = a / SR; n = int(sek * SR); z = np.concatenate([y[:a], np.tile(y[a:b], int(np.ceil((n - a) / max(1, b - a))) + 1)])[:n]; t = np.arange(n) / SR; z *= np.where(t < la, 1, np.exp(-(t - la) * 6.9 / (0.8 * sek))); return Ton(fertig(ausklang(z[:, None], sek, 0.5)), ton(z[:, None], m, 0.03, 0.8))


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


def FLUEGEL(t, v='vl2'): return f'{K}/Grand Piano, Steinway B/Sus/JHPiano_Sus_Close_{t}_{v}_rr1.wav'


def klavier():
    L = [('C2', 6.5), ('E2', 6.3), ('G#2', 6), ('C3', 5.8), ('E3', 5.6), ('G#3', 5.4), ('C4', 5), ('E4', 4.7), ('G#4', 4.4), ('C5', 4), ('E5', 3.6), ('G#5', 3.1), ('C6', 2.6), ('E6', 2.1), ('G#6', 1.6)]
    return [schlag('vcsl', FLUEGEL(t), s, note(t), kanal=False, tief=28, weich=s * 0.6) for t, s in L]


def harfe():
    L = [('D2', 'f1', 4.6), ('F2', 'f1', 4.6), ('A2', 'mf1', 4.6), ('C3', 'mf3', 4.4), ('E3', 'mf1', 4.2), ('G3', 'mf1', 4), ('B3', 'mf1', 3.8), ('D4', 'mf1', 3.6), ('F4', 'mf1', 3.4), ('A4', 'mf1', 3), ('C5', 'mf1', 2.8), ('E5', 'mf1', 2.5), ('G5', 'mf1', 2.2), ('B5', 'mf1', 1.9), ('D6', 'mf1', 1.6), ('F6', 'mf1', 1.4), ('A6', 'mf1', 1.2)]
    return [schlag('vcsl', f'Chordophones/Composite Chordophones/Concert Harp/KSHarp_{t}_{v}.wav', s, note(t), tief=max(30, 0.6 * hz(note(t))), weich=s * 0.6) for t, v, s in L]


def kurz(ordner, vorn, stufen, muster, sek, okt=1):
    """Kurze Striche und Gezupftes, je Ton zwei Aufnahmen"""
    return [schlag('vsco', f'Strings/{ordner}/{vorn}{t}_{v}.wav', sek * (1.25 if note(f"{t[:-1]}{int(t[-1]) + okt}") < 50 else 1), note(f'{t[:-1]}{int(t[-1]) + okt}'), tief=max(30, 0.55 * hz(note(f'{t[:-1]}{int(t[-1]) + okt}')))) for t in stufen.split() for v in muster.split()]


def bogen(L, *, sek=6.5):
    """Gestrichenes Metall und Glas: schwillt an, steht und klingt aus"""
    return [schlag(s, p, sek, m, ab=-30, vor=0.02, weich=sek * 0.5, tief=0.6 * hz(m)) for s, p, m in L]


# ────────────────────────────────────────────── Schauer: Haufen, Gleiten, Rückwärts ──

def gleiten(x, v):
    """Spielt x mit der Geschwindigkeit v (je Abtastwert der Ausgabe)"""
    q = np.concatenate([[0], np.cumsum(v)[:-1]]); q = q[q < len(x) - 3]; return np.stack([ndimage.map_coordinates(x[:, c], [q], order=3, mode='nearest') for c in range(x.shape[1])], 1)


def gemisch(sek, L):
    """Legt Lagen übereinander. L: [(Feld, Beginn s, Pegel dB, Seite)]"""
    n = int(sek * SR); o = np.zeros((n, 2))
    for x, t, pegel, pan in L:
        a = int(t * SR); e = min(n - a, len(x)); o[a:a + e] += seite(x[:e], pan) * db(pegel)
    return o


def roh(s, p, *, tief=40, von=0, sek=None, ruecken=False, soll=-20):
    """Eine Lage: gesäubert, auf gleiche Lautheit gebracht, wahlweise rückwärts"""
    x = anfang(sieb(lies(s, p)[int(von * SR):], tief, 'high'), 0.004, -34, 0.002)
    if sek: x = ausklang(x, min(sek, len(x) / SR), 0.3 * sek)
    if ruecken: x = x[::-1]
    return x * db(soll - lautheit(x))


def stimmen(quelle, ziele, r, sek, kurve, *, streu=0.03, weit=0.9):
    """Viele Streicher, jeder auf seinem eigenen Ton und Weg. quelle: Tonhöhe → Pfade; kurve(t, i): Halbtöne über die Zeit"""
    L, t = [], np.arange(int(sek * SR)) / SR
    for i, z in enumerate(ziele):
        k = min(quelle, key=lambda k: abs(k - z)); x = roh('vsco', quelle[k][-1], tief=0.6 * hz(k)); L.append((gleiten(x, 2 ** ((z - k + kurve(t, i)) / 12)), r.uniform(0, streu), -3, r.uniform(-weit, weit)))
    return L


def kurzstrich(ordner, vorn, stufen, okt, v='v2'):
    return {note(f'{t[:-1]}{int(t[-1]) + okt}'): [f'{ordner}/{vorn}{t}_{v}_{x}.wav' for x in (('rr1',) if vorn[0] == 'V' else ('RR1',))] for t in stufen.split()}


def stich():
    """Schläge und Anläufe für den Schrecken, aus vielen echten Spielern zusammengesetzt: Vierteltonhaufen, Glissandi, rückwärts gespieltes Klavier und Tamtam"""
    r = np.random.RandomState(66); VS = kurzstrich('Strings/Violin Section/Spic', 'VlnEns_Spic_', 'G2 B2 D3 F#3 A3 C4 E4 G4 B4 D5', 1); CS = kurzstrich('Strings/Cello Section/spic', 'spic_', 'C1 E1 G1 B1 D2 F2 A2 C3 E3 G3 B3 D4 F4', 1); BL = {note(f'{t[:-1]}{int(t[-1]) + 1}'): [f'Brass/Tenor Trombone/stac/tenortbn_stac_{t}_v4_rr1.wav'] for t in 'A#0 F1 A#1 F2 D3'.split()}; TU = {note(f'{t[:-1]}{int(t[-1]) + 1}'): [f'Brass/Tuba/stac/Tuba3_stac_{t}_v2_rr1_Sum.wav'] for t in 'A#0 D#1 A#1 D2'.split()}
    fest = lambda t, i: np.zeros_like(t); P = 'Percussion/'; B2 = 'Membranophones/Struck Membranophones/Bass Drum 2/bassdrum_hit_'
    def fertigen(o, sek, *, weich=0.4, vorn=None, soll=SOLL, auf=None):
        y = o[:int(sek * SR)].copy()
        if auf: y *= (np.clip(np.arange(len(y)) / SR / auf, 0, 1) ** 1.6)[:, None]
        n = int(weich * SR); y[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2)[:, None]; y = np.tanh(y / (1.1 * np.abs(y).max()) * 1.35); return Ton(fertig(y), 0, soll=soll)
    hoch = np.concatenate([np.arange(82, 90, 0.75) + r.uniform(-.2, .2, 11)]); mitte = np.arange(62, 71, 0.75) + r.uniform(-.2, .2, 12); tiefe = np.arange(36, 43, 0.8) + r.uniform(-.2, .2, 9); T = []
    # 1 Schrei: kurzer Strich aller Geigen, darunter ein Beben, das wegstirbt
    T.append(fertigen(gemisch(2.6, stimmen(VS, hoch, r, 0.7, fest, streu=0.012) + [(x * np.exp(-np.arange(len(x)) / SR / 0.55)[:, None], t, p - 2, s) for x, t, p, s in stimmen(VTREM, hoch, r, 2.4, lambda t, i: -0.5 * t * (0.4 + (i % 3) * 0.3), streu=0.02)] + [(roh('bass', f'arco/noises/arco_noise_high_short_{i}.wav'), 0.0, -4, (-1) ** i * 0.6) for i in (1, 2)]), 2.5, weich=1.2))
    # 2 Riss: sie rutschen in einer halben Sekunde nach oben
    T.append(fertigen(gemisch(2.4, stimmen(VTREM, hoch - 9, r, 2.2, lambda t, i: (6 + 2.5 * (i % 4)) * np.clip(t / (0.45 + 0.04 * (i % 5)), 0, 1) ** 1.7, streu=0.03) + stimmen(VS, hoch, r, 0.6, fest, streu=0.02)), 2.2, weich=1.0))
    # 3 Bratschenhaufen: rau, mittlere Lage
    T.append(fertigen(gemisch(3.0, stimmen(CS, mitte, r, 0.8, fest, streu=0.015) + [(x * np.exp(-np.arange(len(x)) / SR / 0.8)[:, None], t, p - 1, s) for x, t, p, s in stimmen({**CTREM, **VTREM}, mitte, r, 2.8, lambda t, i: 0.35 * np.sin(2 * np.pi * (3 + i % 4) * t) * np.clip(t, 0, 1), streu=0.03)]), 2.9, weich=1.3))
    # 4 Hieb: Bässe, Celli, Flügel im Keller, große Trommel
    T.append(fertigen(gemisch(5.2, stimmen(CS, tiefe, r, 1.0, fest, streu=0.012) + [(roh('vcsl', FLUEGEL(n, 'vl4'), tief=25, sek=5), 0.004 * i, -2, (-1) ** i * 0.4) for i, n in enumerate(('C1', 'D1', 'F#1'))] + [(roh('vcsl', B2 + 'ff.wav', tief=22, sek=4.5), 0, 5, 0), (roh('vsco', P + 'gongHit_f.wav', sek=5), 0, -5, 0.2)]), 5, weich=2.4))
    # 5 Blech: Posaunen und Tuba im Haufen, Pauke
    T.append(fertigen(gemisch(3.4, stimmen(BL, [38, 39.2, 44, 45.1, 50.4, 51.2], r, 1.2, fest, streu=0.012) + stimmen(TU, [34, 35.1], r, 1.2, fest) + [(roh('vsco', P + 'Timpani/Timpani1_Hit_v3_rr1_Sum.wav', sek=3), 0, 3, -0.2), (roh('vcsl', B2 + 'f.wav', tief=22, sek=3), 0, 3, 0.1), (roh('vcsl', f'{W}/Anvil/Anvil_Hit1_v3_rr1_Mid.wav', sek=2.4, tief=300), 0, -12, 0.5)]), 3.3, weich=1.6))
    # 6–8 Sog: rückwärts, bricht ab
    def sog(sek, noten, gong, trem):
        L = [(roh('vcsl', FLUEGEL(n, 'vl3'), tief=25, sek=sek * 0.98, ruecken=True), 0.02 * sek, 0, (-1) ** i * 0.5) for i, n in enumerate(noten)] + [(roh('vsco', P + gong, sek=sek * 0.98, ruecken=True), 0.02 * sek, -3, 0)] + [(x[:int(sek * SR)] * (np.linspace(0, 1, min(len(x), int(sek * SR))) ** 2.4)[:, None], 0, p + 1, s) for x, _, p, s in stimmen({**CTREM, **VTREM}, trem, r, sek, lambda t, i: 1.2 * (t / sek) ** 2 * (1 + i % 3))]
        y = gemisch(sek, L); n = int(0.03 * SR); y = y * np.linspace(0, 1, len(y))[:, None] ** 0.8; y[-n:] *= np.linspace(1, 0, n)[:, None]; return Ton(fertig(np.tanh(y / (1.05 * np.abs(y).max()) * 1.2)), 0)
    T += [sog(3.6, ('C1', 'F#1', 'C2'), 'gongHit_f.wav', np.arange(55, 62, 0.9)), sog(1.9, ('D2', 'E2', 'G#2'), 'susCymb1-hit_f_rr1.wav', np.arange(67, 75, 0.9)), sog(2.6, ('C4', 'F#4', 'D5'), 'susCymb1-hit_mp_rr1.wav', np.arange(79, 87, 0.8))]
    # 9, 10 Rutschen: ein ganzes Pult gleitet langsam auseinander, erst hinab, dann hinauf
    w = lambda sek: (lambda y: y * (np.clip(np.arange(len(y)) / SR / (0.35 * sek), 0, 1) ** 1.2 * np.clip((sek - np.arange(len(y)) / SR) / (0.35 * sek), 0, 1))[:, None])
    lang = lambda Q, z, sek, k: Ton(fertig(w(sek)(gemisch(sek, stimmen(Q, z, r, sek, k, streu=0.5)))), 0)
    T += [lang({**CELLI, **BRATSCHEN}, np.linspace(57, 62, 9), 7.4, lambda t, i: -(2 + 1.1 * i) * (t / 7.4) ** 1.3 + 0.12 * np.sin(2 * np.pi * (4.6 + 0.2 * i) * t)), lang(GEIGEN, np.linspace(70, 73, 9), 7.4, lambda t, i: (1 + 1.35 * i) * (t / 7.4) ** 1.5 + 0.12 * np.sin(2 * np.pi * (5 + 0.2 * i) * t))]
    # 11 Gewimmel: kurze hohe Striche und Zupfer, erst wenige, dann ein Schwarm
    q = np.sort(1 - r.rand(120) ** 1.9) * 6.4; PZ = {note(f'{t[:-1]}{int(t[-1]) + 1}'): [f'Strings/Violin Section/Pizz/VlnEns_Pizz_{t}_v2_rr1.wav'] for t in 'A3 C4 E4 G4 B4 D5'.split()}; L = []
    for i, t in enumerate(q):
        Q = PZ if i % 3 == 0 else VS; z = r.uniform(76, 93); k = min(Q, key=lambda k: abs(k - z)); x = umstimmen(roh('vsco', Q[k][-1], tief=300, sek=0.5), 2 ** ((z - k) / 12)); L.append((x, t, r.uniform(-14, -4) + 5 * t / 6.4, r.uniform(-1, 1)))
    T.append(Ton(fertig(w(7.4)(gemisch(7.4, L))), 0)); return T


STICH = 'schrei riss rau hieb blech sog sogkurz soghoch hinab hinauf gewimmel'.split()
M1, M2, RB = f'{W}/Suspended Cymbal 1/susCymb1_bow_', 'Percussion/susCymb1-bow-', 'Membranophones/Struck Membranophones/Bass Drum 2/bassdrum_rub'
AN = 'arco/noises/arco_noise_'
# Name → (Sammlung, Datei, von s, Sekunden, Beschneidung)
SCHAUER = {
    'metall1': ('vcsl', M1 + '7.wav', 0, 6.5, {'tief': 90}), 'metall2': ('vcsl', M1 + '13.wav', 0, 7, {'tief': 90}), 'metall3': ('vcsl', M1 + '17.wav', 0, 7, {'tief': 90}), 'metall4': ('vcsl', M1 + '20.wav', 0, 7.5, {'tief': 90}), 'metall5': ('vsco', M2 + '1.wav', 0, 11, {'tief': 90}), 'metall6': ('vsco', M2 + '4.wav', 0, 7.5, {'tief': 90}),
    'reibe1': ('vcsl', RB + '10.wav', 0, 5, {'hoch': 1800}), 'reibe2': ('vcsl', RB + '12.wav', 0, 4, {'hoch': 1800}), 'reibe3': ('vcsl', RB + '2.wav', 0, 6.5, {'hoch': 1800}), 'reibe4': ('vcsl', RB + '7.wav', 0, 4, {'hoch': 1800}),
    'gongkratz': ('vsco', 'Percussion/gongscrape_mf.wav', 0, 6, {'tief': 60}), 'gonglang': ('vsco', 'VSCO 1 Percussion/varMetal/Gong/gong_roll_long_f.wav', 0, 11, {'tief': 30}),
    'stoehn1': ('bass', AN + 'moan_1.wav', 0, 1.4, {}), 'stoehn2': ('bass', AN + 'moan_4.wav', 0, 1.8, {}), 'stoehn3': ('bass', AN + 'moan_long.wav', 0, 3.9, {}), 'stoehn4': ('bass', AN + 'moan_long_low_to_high.wav', 0, 10.8, {}),
    'wimmern1': ('bass', AN + 'extra_high_moaning_1.wav', 0, 4.6, {'tief': 120}), 'wimmern2': ('bass', AN + 'high_moaning_long.wav', 0, 10, {'tief': 120}),
    'kratz1': ('bass', AN + 'creak_1.wav', 0, 2.4, {}), 'kratz2': ('bass', AN + 'creak_3.wav', 0, 1.7, {}), 'kratz3': ('bass', AN + 'creak_long.wav', 0, 4.8, {}),
    'oberton1': ('cello', 'Samples/noises/c1_harmonics.wav', 0, 8, {'tief': 60}), 'oberton2': ('cello', 'Samples/noises/d2_harmonics.wav', 0, 8, {'tief': 60}),
    'klopf1': ('cello', 'Samples/noises/stuk01.wav', 0, 0.7, {}), 'klopf2': ('cello', 'Samples/noises/stuk02.wav', 0, 0.7, {}), 'klopf3': ('cello', 'Samples/noises/stuk05.wav', 0, 0.8, {}),
    'atem1': ('esc', 'audio/3-166125-A-23.wav', 0, 1.0, {'tief': 180}), 'atem2': ('esc', 'audio/3-166125-A-23.wav', 1.0, 1.4, {'tief': 180}), 'atem3': ('esc', 'audio/3-166125-B-23.wav', 0.7, 1.2, {'tief': 180}), 'atem4': ('esc', 'audio/3-166125-B-23.wav', 3.0, 1.2, {'tief': 180}), 'atem5': ('esc', 'audio/2-54961-A-23.wav', 0.5, 2.7, {'tief': 150}), 'atem6': ('esc', 'audio/5-238492-A-23.wav', 0, 2.7, {'tief': 150}), 'atem7': ('esc', 'audio/3-112557-B-23.wav', 0, 2.0, {'tief': 180}),
    'knarz1': ('esc', 'audio/1-51805-A-33.wav', 0.75, 1.5, {'tief': 120}), 'knarz2': ('esc', 'audio/1-51805-B-33.wav', 0.35, 1.8, {'tief': 120}), 'knarz3': ('esc', 'audio/1-51805-G-33.wav', 0, 2.6, {'tief': 120}), 'knarz4': ('esc', 'audio/3-103401-A-33.wav', 1.9, 1.4, {'tief': 100}), 'knarz5': ('esc', 'audio/3-103401-A-33.wav', 3.5, 0.9, {'tief': 100}), 'knarz6': ('esc', 'audio/4-107122-A-33.wav', 0, 4.6, {'tief': 120}), 'knarz7': ('esc', 'audio/3-94355-A-33.wav', 0.1, 2.8, {'tief': 120}),
}


# Schlagwerk: Name → (Sammlung, Datei, Sekunden, Beschneidung). Die Namen kennt auch das Erbgut der Stücke (musik/instrumente.js: TROMMELN)
F2, BD, SC = 'Membranophones/Struck Membranophones/Frame Drum', 'Membranophones/Struck Membranophones/Bass Drum 2', f'{W}/Suspended Cymbal'
TROMMELN = {
    'pauke': ('vsco', 'Percussion/Timpani/Timpani1_Hit_v3_rr1_Sum.wav', 2.6, {}), 'rahmen': ('vcsl', f'{F2}/HDrumL_Hit_v2_rr1_Sum.wav', 1.3, {}), 'rand': ('vcsl', f'{F2}/HDrumS_HitMuted_v2_rr1_Sum.wav', 0.4, {}),
    'bass': ('vsco', 'VSCO 1 Percussion/drums/bass/bdrum_muted_mf_1.wav', 0.9, {'hoch': 2400}), 'schnarre': ('vsco', 'Percussion/Snare2-HitSN_v3_rr1_Sum.wav', 0.55, {}), 'besen': ('vcsl', f'{W}/Shaker, Small/Mid_ShakerLowFaster_Down_rr1.wav', 0.35, {}),
    'becken': ('vcsl', f'{W}/Shaker, Small/Mid_ShakerHighFaster_Down_rr1.wav', 0.3, {}), 'offen': ('vcsl', f'{SC} 2/susCymb2_hit_stick_pp1.wav', 1.4, {}), 'rassel': ('vcsl', f'{W}/Shaker, Small/Mid_ShakerDouble_Up_rr1.wav', 0.3, {}),
    'klatsch': ('vcsl', f'{W}/Claps/Clap_rr2.wav', 0.5, {}), 'holz': ('vcsl', f'{W}/Woodblock/wood_click_mp.wav', 0.35, {}), 'dreieck': ('vcsl', f'{W}/Triangles/Legacy/3/triangle3_hit_p.wav', 2.4, {}), 'amboss': ('vcsl', f'{W}/Anvil/Anvil_Hit1_v1_rr1_Mid.wav', 1.4, {}),
    'tick': ('vcsl', f'{W}/Woodblock/wood_click_pp_rr1.wav', 0.2, {}), 'zahnrad': ('vsco', 'Percussion/Ratchet1-Slow_v1_rr1_Sum.wav', 0.7, {}), 'schellen': ('vcsl', f'{W}/Sleigh Bells/sleighbell2_hit_2.wav', 0.7, {}), 'herz': ('vcsl', f'{BD}/bassdrum_hit_pp1.wav', 0.6, {'hoch': 260}),
    'gran': ('vcsl', f'{BD}/bassdrum_hit_mf1.wav', 3.6, {}), 'granleise': ('vcsl', f'{BD}/bassdrum_hit_mp1.wav', 3.0, {}), 'wirbel': ('vcsl', f'{BD}/bassdrum_cresc_short.wav', 9.2, {'ab': -30}), 'schwell': ('vcsl', f'{SC} 2/susCymb2_cresc_4s.wav', 7.4, {'ab': -34}), 'schwelllang': ('vcsl', f'{SC} 1/susCymb1_cresc_7.5s.wav', 11.5, {'ab': -34}),
    'crash': ('vcsl', f'{SC} 2/susCymb2_hit_f1.wav', 5.0, {}), 'tamtam': ('vsco', 'Percussion/gongHit_mf.wav', 9.0, {}), 'tamtamlaut': ('vsco', 'Percussion/gongHit_f.wav', 8.0, {}), 'dum': ('vcsl', 'Membranophones/Struck Membranophones/Darbuka/Darbuka_1_hit_vl2_rr1.wav', 0.8, {}), 'tek': ('vcsl', 'Membranophones/Struck Membranophones/Darbuka/Darbuka_3_hit_vl2_rr1.wav', 0.4, {}),
    'tamburin': ('vcsl', f'{W}/Tambourine 1/Tamb1_Hit_v1_rr1_Mid.wav', 0.7, {}), 'windspiel': ('vcsl', f'{W}/Mark Trees/Legacy/windchimes_slowDesc1.wav', 7.0, {}), 'paukenwirbel': ('vsco', 'Percussion/Timpani/Rolls/Timpani1_Roll_v3_rr1_Sum.wav', 4.5, {}),
}

# Womit die drei Völker der Küste Musik machen: Rahmentrommeln der Kalkleute, ausgehöhlte Stämme und Rasseln der Stegleute
VOLKSSCHLAG = {
    'dumm1': ('vcsl', f'{F2}/HDrumL_Hit_v2_rr1_Sum.wav', 1.2, {'tief': 45}), 'dumm2': ('vcsl', f'{F2}/HDrumL_Hit_v2_rr2_Sum.wav', 1.2, {'tief': 45}), 'takk1': ('vcsl', f'{F2}/HDrumS_HitMuted_v2_rr1_Sum.wav', 0.35, {'tief': 90}), 'takk2': ('vcsl', f'{F2}/HDrumS_HitMuted_v2_rr2_Sum.wav', 0.35, {'tief': 90}), 'hand': ('vcsl', f'{F2}/HDrumL_Hand_rr1_Sum.wav', 0.9, {'tief': 45}),
    'stamm1': ('vcsl', f'{W}/Slit Drum/LogDrumLo_MedM_v1_rr1_Sum.wav', 0.8, {'tief': 60}), 'stamm2': ('vcsl', f'{W}/Slit Drum/LogDrumLo_MedM_v2_rr1_Sum.wav', 0.8, {'tief': 60}), 'stamm3': ('vcsl', f'{W}/Slit Drum/LogDrumHi_MedM_v1_rr1_Sum.wav', 0.7, {'tief': 80}), 'stamm4': ('vcsl', f'{W}/Slit Drum/LogDrumHi_MedM_v2_rr1_Sum.wav', 0.7, {'tief': 80}), 'reib1': ('vcsl', f'{W}/Cabasa/Cabasa1_Rub_v1_rr1_Mid.wav', 0.4, {'tief': 300}), 'reib2': ('vcsl', f'{W}/Cabasa/Cabasa1_Rub_v1_rr2_Mid.wav', 0.4, {'tief': 300}),
}
DT = lambda t: f"{K}/Dan Tranh/Normal/{t}_1.wav"
KB = lambda t: f'Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_{t}_vl3_rr2.wav'

# ─────────────────────────────────────── Klänge der Orte: Wasser, Werkstatt, Riff ──

ESC = lambda p: f'audio/{p}.wav'


def bett(p, von, bis, saat, *, sek=7.5, tief=60, hoch=None, tempo=1.0, hub=9, korn=0.6):
    """Aus ein paar Sekunden Aufnahme ein Geräusch ohne Anfang und Ende: gleichmäßig, im Kreis, ohne hörbare Wiederholung"""
    x = sieb(lies('esc', ESC(p))[int(von * SR):int(bis * SR)], tief, 'high')
    if hoch: x = sieb(x, hoch, 'low', 2)
    return im_kreis(ebnen(umstimmen(x, tempo), 0, (bis - von) / tempo, 450, hub)[:, 0], saat, sek, korn)


def im_kreis(x, saat, sek, korn):
    """Ein ebenes Geräusch (ein Kanal) ohne Anfang und Ende"""
    n, A = int(sek * SR), int(0.25 * SR); y = wolke(x, n, np.random.RandomState(saat), korn)[(np.arange(A + n + int(RAND * SR)) - A) % n]; return Ton(fertig(y[:, None]), 0, round(0.25 * ZIEL) / ZIEL, round((0.25 + sek) * ZIEL) / ZIEL)


def stueck(p, von, sek, *, tief=80, hoch=None, tempo=1.0, s='esc', auf=0.004, ab=0.35, wie_laut=-20):
    """Ein Ausschnitt für ein Ereignis: gesäubert, vorn und hinten weich (ab: Anteil des Ausklangs), auf gleicher Lautheit"""
    x = sieb(lies(s, ESC(p) if s == 'esc' else p)[int(von * SR):int((von + sek) * SR)], tief, 'high')
    if hoch: x = sieb(x, hoch, 'low', 1)
    x = umstimmen(x, tempo); n = max(2, int(auf * SR)); x[:n] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(n) / n))[:, None]; x = ausklang(x, len(x) / SR, ab * len(x) / SR); return x * db(wie_laut - lautheit(x))


def daempfen(x, t): return x * np.exp(-np.arange(len(x)) / SR / t)[:, None]


def ereignis(sek, L):
    """Mehrere Lagen [(Feld, Beginn s, Pegel dB)] zu einem Klang"""
    return Ton(fertig(gemisch(sek, [(x, t, g, 0) for x, t, g in L])[:, :1]), 0)


def meissel(i, hart, stein, tempo):
    """Ein Schlag auf den Meißel: kurzes Eisen, der Stein darunter, ein paar Splitter"""
    eisen = daempfen(umstimmen(roh('vcsl', f'{W}/Anvil/Anvil_Hit{hart}_v{1 + i % 2}_rr1_Mid.wav', tief=900, sek=0.7), tempo), 0.045); fels = daempfen(umstimmen(roh('vcsl', f'{W}/Claves/Claves{1 + i % 2}_Hit_v1_rr1_Mid.wav', tief=250, sek=0.3), 0.62 * tempo), 0.03); splitter = stueck('4-117627-A-25', stein, 0.22, tief=1500, ab=0.8)
    return ereignis(0.55, [(eisen, 0, -4), (fels, 0.001, 0), (splitter, 0.03, -13)])


def eimer(saat, tief):
    """Ein Holzeimer schlägt auf trockenem Fels auf, springt zweimal nach, der Henkel klappert, Kies rieselt"""
    r = np.random.RandomState(saat); H = [roh('vcsl', f'{W}/Slit Drum/LogDrumLo_MedM_v{v}_rr1_Sum.wav', tief=90, sek=0.6) for v in (2, 1)]; K = [roh('vcsl', f'{W}/Cajon/Cajon_hit{n}_mp_rr1.wav', tief=120, sek=0.5) for n in (1, 2)]; B = roh('vcsl', f'{W}/Brake Drum/BrakeDrum1_Hammer_v1_rr1_Mid.wav', tief=700, sek=0.5); L, t, g = [], 0.0, 0.0
    for i, d in enumerate((0.27, 0.15, 0.09, 0.3)):
        q = tief * r.uniform(0.94, 1.08); L += [(daempfen(umstimmen(H[min(1, i)], q), 0.07), t, g - 1), (daempfen(umstimmen(K[i % 2], 0.8 * q), 0.06), t + 0.002, g), (daempfen(umstimmen(B, r.uniform(0.8, 1.2)), 0.035), t + r.uniform(0.004, 0.03), g - 15)]; t += d * r.uniform(0.9, 1.1); g -= 6.5
    return ereignis(1.3, L + [(stueck('4-117627-A-25', 3.3, 0.5, tief=600, ab=0.7), 0.05, -17)])


# Wasser an Land: Betten im Kreis, dann Spritzer, Tropfen, Gurgeln
ORTWASSER = {
    'rinne1': lambda: bett('4-135439-A-18', 1.25, 4.95, 1, tief=140, tempo=0.96), 'rinne2': lambda: bett('4-182839-A-17', 0.1, 4.9, 2, tief=160, tempo=0.82), 'quell1': lambda: bett('4-141365-A-18', 0.6, 4.9, 3, tief=55, tempo=0.6, hoch=5200), 'quell2': lambda: bett('4-126046-A-18', 1.4, 4.9, 4, tief=60, tempo=0.74, hoch=7000), 'pfahl': lambda: bett('2-125966-A-11', 0.2, 4.8, 5, tief=110, hub=3, korn=1.1),
    **{f'platsch{i + 1}': (lambda q=q: Ton(fertig(stueck(q[0], q[1], q[2], tempo=q[3], tief=110)[:, :1]), 0)) for i, q in enumerate([('4-174797-A-15', 0.86, 1.05, 0.9), ('4-174797-A-15', 3.6, 1.2, 0.84), ('5-241846-A-15', 3.2, 0.62, 0.72), ('3-164593-A-15', 0.1, 0.66, 0.66), ('3-164594-A-15', 0.13, 0.5, 0.62), ('3-164595-A-15', 0.05, 0.6, 0.6)])},
    **{f'schwapp{i + 1}': (lambda q=q: Ton(fertig(stueck(q[0], q[1], q[2], tempo=q[3], tief=130, hoch=4200, auf=0.05)[:, :1]), 0)) for i, q in enumerate([('3-164592-A-15', 0.06, 0.42, 0.5), ('3-164593-A-15', 0.5, 0.3, 0.45), ('2-125966-A-11', 1.55, 0.7, 0.9), ('2-125966-A-11', 2.85, 0.8, 0.85)])},
    **{f'tropf{i + 1}': (lambda q=q: Ton(fertig(stueck(q[0], q[1], q[2], tief=q[3], ab=0.6, auf=0.002)[:, :1]), 0)) for i, q in enumerate([('3-166326-A-15', 0.225, 0.22, 500), ('3-166326-A-15', 1.365, 0.27, 500), ('3-166326-A-15', 1.775, 0.15, 600), ('3-166326-A-15', 2.825, 0.18, 600), ('4-212604-C-15', 1.505, 0.3, 420), ('4-212604-C-15', 3.465, 0.3, 420), ('4-212604-B-15', 1.005, 0.3, 420), ('2-139749-A-15', 0.625, 0.7, 320)])},
    **{f'gurgel{i + 1}': (lambda q=q: Ton(fertig(stueck(q[0], q[1], q[2], tempo=q[3], tief=110, auf=0.02)[:, :1]), 0)) for i, q in enumerate([('2-122763-A-29', 0.1, 0.42, 0.8), ('2-122763-A-29', 3.95, 0.4, 0.75), ('2-122763-B-29', 1.5, 0.5, 0.7), ('2-122763-B-29', 0.18, 0.35, 0.8)])},
    # Ein Strahl in einen Steintrog; ein sehr großes Tier, das trinkt, und die Zisterne auf seinem Rücken, die sich dabei füllt
    'strahl1': lambda: bett('1-51433-A-17', 0.02, 3.45, 6, tief=150, tempo=0.92), 'strahl2': lambda: bett('3-108451-A-17', 1.2, 3.95, 7, tief=220, tempo=0.88), 'zisterne1': lambda: bett('5-205589-A-17', 1.9, 4.95, 8, tief=130, tempo=0.42), 'zisterne2': lambda: bett('1-51436-A-17', 1.7, 4.95, 9, tief=150, tempo=0.38),
    **{f'schlurf{i + 1}': (lambda q=q: Ton(fertig(stueck(q[0], q[1], q[2], tempo=q[3], tief=120, auf=0.3, ab=0.3)[:, :1]), 0)) for i, q in enumerate([('4-188191-A-29', 2.02, 1.34, 0.42), ('4-188191-B-29', 0.02, 1.18, 0.4), ('4-188191-B-29', 3.06, 0.62, 0.36)])},
    **{f'schluck{i + 1}': (lambda q=q: Ton(fertig(stueck(q[0], q[1], q[2], tempo=q[3], tief=150, auf=0.012)[:, :1]), 0)) for i, q in enumerate([('1-87565-A-29', 1.375, 0.3, 0.42), ('5-243635-A-29', 1.365, 0.3, 0.42), ('1-56270-A-29', 0.99, 0.27, 0.45)])},
}
# Was Menschen an der Küste tun, und was ihr Holz dabei sagt
ORTWERK = {
    **{f'schlag{i + 1}': (lambda q=q: ereignis(0.5, [(stueck(q[0], q[1], 0.2, tief=70, tempo=q[2], ab=0.6), 0, 0), (daempfen(umstimmen(roh('vcsl', f'{W}/Cajon/Cajon_hit{q[3]}_mp_rr1.wav', tief=110, sek=0.5), 0.9 * q[2]), 0.05), 0.001, -5)])) for i, q in enumerate([('1-103999-A-30', 0.015, 1, 1), ('1-103999-A-30', 0.255, 0.97, 2), ('1-103999-A-30', 0.695, 1.04, 1), ('1-103995-A-30', 0.015, 0.88, 2), ('1-103995-A-30', 0.225, 0.9, 1), ('1-103995-A-30', 0.845, 0.86, 2)])},
    'saege1': lambda: Ton(fertig(stueck('4-251645-A-49', 0.05, 4.7, auf=0.12, ab=0.06, tief=140)[:, :1]), 0), 'saege2': lambda: Ton(fertig(stueck('4-251645-B-49', 0.12, 4.6, auf=0.12, ab=0.06, tief=140)[:, :1]), 0),
    **{f'tau{i + 1}': (lambda q=q: Ton(fertig(stueck(q[0], q[1], q[2], tempo=q[3], auf=0.03, ab=0.25, tief=120)[:, :1]), 0)) for i, q in enumerate([('2-91912-B-33', 0.36, 0.66, 0.8), ('2-91912-B-33', 2.33, 1.2, 0.82), ('5-191497-A-33', 0.07, 0.7, 0.62), ('5-191497-A-33', 1.68, 0.5, 0.7), ('5-191497-A-33', 3.02, 0.92, 0.6), ('2-91912-A-33', 3.4, 0.72, 0.85), ('3-103401-A-33', 1.97, 0.55, 0.6)])},
    **{f'poller{i + 1}': (lambda q=q: ereignis(0.8, [(daempfen(umstimmen(roh('vcsl', f'{W}/Slit Drum/LogDrumLo_MedM_v1_rr1_Sum.wav', tief=60, sek=0.7), q), 0.09), 0, 0), (stueck('2-91912-A-33', 2.9, 0.12, tief=150, tempo=0.8), 0.01, -9)])) for i, q in enumerate((0.52, 0.6))},
    **{f'meissel{i + 1}': (lambda q=q: meissel(*q)) for i, q in enumerate([(0, 1, 3.7, 1.0), (1, 2, 3.75, 1.06), (2, 3, 3.86, 0.95), (3, 1, 2.86, 1.12), (4, 2, 3.7, 0.9), (5, 3, 0.47, 1.03)])},
    'schutt1': lambda: ereignis(1.6, [(stueck('4-117627-A-25', 3.68, 0.9, tempo=0.74, tief=180, ab=0.7), 0, 0), (stueck('4-117627-A-25', 2.83, 0.45, tempo=0.7, tief=200), 0.24, -4), (stueck('3-94344-A-25', 3.35, 0.7, tempo=0.8, tief=300, ab=0.7), 0.1, -7)]), 'schutt2': lambda: ereignis(1.4, [(stueck('3-94344-A-25', 1.9, 0.9, tempo=0.7, tief=200, ab=0.7), 0, 0), (stueck('4-117627-A-25', 0.42, 0.3, tempo=0.6, tief=150), 0.06, -2)]),
    'eimer1': lambda: eimer(3, 0.72), 'eimer2': lambda: eimer(8, 0.66), 'winde1': lambda: ereignis(2.6, [(stueck(f'{W}/Ratchet/Ratchet1_Slow_rr1_Mid.wav', 0, 1.6, s='vcsl', tempo=0.7, tief=200, ab=0.15), 0, -3), (stueck('3-103401-A-33', 0.1, 0.55, tempo=0.5, auf=0.05), 0.35, -4), (stueck('5-191497-A-33', 1.68, 0.5, tempo=0.5, auf=0.05), 1.5, -5)]),
    'achse1': lambda: Ton(fertig(stueck('3-103401-A-33', 1.95, 0.6, tempo=0.42, auf=0.06, tief=70)[:, :1]), 0), 'achse2': lambda: Ton(fertig(stueck('3-103401-A-33', 3.6, 0.6, tempo=0.4, auf=0.06, tief=70)[:, :1]), 0), 'achse3': lambda: Ton(fertig(stueck('5-191497-A-33', 0.1, 0.65, tempo=0.36, auf=0.06, tief=70)[:, :1]), 0),
}
# Unter Wasser: Ein Riff knistert wie ein Feuer. Tausende Pistolenkrebse schnappen zu, und jedes Schnappen ist ein Knacks, so kurz wie der eines Holzscheits
ORTMEER = {
    'knister1': lambda: bett('3-145774-A-12', 0.05, 4.95, 6, tief=1700, tempo=1.0, korn=1.2, hub=2), 'knister2': lambda: bett('5-189212-A-12', 0.05, 4.95, 7, tief=2100, tempo=1.18, korn=1.2, hub=2), 'sog': lambda: bett('5-208810-B-11', 0.05, 4.95, 8, tief=45, hoch=620, tempo=0.55, korn=1.6, hub=4),
    **{f'blasen{i + 1}': (lambda q=q: Ton(fertig(stueck(q[0], q[1], q[2], tempo=q[3], tief=160, hoch=2600, auf=0.03)[:, :1]), 0)) for i, q in enumerate([('2-122763-A-29', 0.1, 0.42, 1.1), ('2-122763-B-29', 1.5, 0.5, 1.0), ('4-212604-B-15', 1.0, 0.95, 0.8), ('4-212604-B-15', 2.3, 0.6, 0.7)])},
}


def im_schacht(x, R, koerper):
    """Was ein tiefer Schacht von einem Geräusch übrig lässt: Der Stein antwortet nur in seinen eigenen Tönen. R: [(Hz, Güte, dB)…]; koerper: so viel bleibt vom Geräusch selbst (dB)"""
    eins = lambda y: y / np.sqrt((y ** 2).mean() + 1e-12); o = eins(sieb(x, 700, 'low')) * db(koerper)
    for f, q, g in R: b, a = signal.iirpeak(f, q, fs=SR); o = o + eins(signal.lfilter(b, a, signal.lfilter(b, a, x, axis=0), axis=0)) * db(g)
    return o * 0.1


def wind(von, bis, tempo): return umstimmen(sieb(lies('app', 'wind.mp3')[int(von * SR):int(bis * SR)], 50, 'high'), tempo)


def hauch(x, auf, ab):
    """Ein Windstoß als Ereignis: schwillt auf Sekunden an und verliert sich"""
    n = int(auf * SR); x = x.copy(); x[:n] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(n) / n))[:, None]; x = ausklang(x, len(x) / SR, ab); return Ton(fertig(x[:, :1]), 0)


# Was aus einem Schacht zur Unterwelt heraufkommt: ein dunkler Zug, darüber ein hohles Heulen (das hört man auch auf einem Telefon), Stöße, und selten ächzt etwas, ein Kontrabass, weit unter seiner Lage
TIEFE, HOHL = [(78, 5, 0), (117, 6, -1), (185, 8, -5), (294, 9, -9)], [(247, 9, -3), (370, 11, 0), (523, 12, -4), (784, 14, -11)]
ORTLUFT = {
    'zugluft1': lambda: im_kreis(ebnen(im_schacht(wind(9, 16.4, 0.5), TIEFE, -10), 0, 14.8, 700, 9)[:, 0], 21, 9, 1.6), 'zugluft2': lambda: im_kreis(ebnen(im_schacht(wind(23, 36, 0.55), HOHL, -22), 0, 23.6, 500, 9)[:, 0], 22, 10, 1.2),
    'hauch1': lambda: hauch(im_schacht(wind(17.2, 21.4, 0.5), TIEFE + HOHL, -10), 3, 3.4), 'hauch2': lambda: hauch(im_schacht(wind(22.6, 26.2, 0.46), TIEFE + HOHL, -10), 3, 3),
    'aechz1': lambda: hauch(im_schacht(umstimmen(sieb(lies('bass', AN + 'moan_long.wav'), 60, 'high'), 0.5), TIEFE, 0), 0.9, 3), 'aechz2': lambda: hauch(im_schacht(umstimmen(sieb(lies('bass', AN + 'moan_4.wav'), 60, 'high'), 0.42), TIEFE, 0), 0.6, 2),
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
    'geige': ('Geige solo, mit Vibrato', ['vsco'], 32000, 1, 4, lambda: [solo('vsco', f'Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_{t}_f.wav', note(t), l=2.6) for t in 'G3 C4 E4 G4 A4 C5 E5 G5 A5 C6 E6 G6'.split()], {}),
    'cello': ('Cello solo', ['cello'], 32000, 1, 4, lambda: [cello(t, m) for t, m in (('C1', 36), ('Eb1', 39), ('Gb1', 42), ('A1', 45), ('C2', 48), ('Eb2', 51), ('Gb2', 54), ('A2', 57), ('C3', 60), ('Eb3', 63), ('Gb3', 66), ('A3', 69), ('C4', 72))], {}),
    'floete': ('Querflöte', ['vsco'], 32000, 1, 4, lambda: [solo('vsco', FL(t, v), m, l=2.4) for t, v, m in (('C3', 'v1_1', 60), ('E3', 'v1_1', 64), ('A3', 'v1_1', 69), ('C4', 'v1_1', 72), ('E4', 'v1_1', 76), ('A4', 'v1_1', 81), ('C5', 'v1_1', 84), ('E5', 'v1_1', 88), ('A5', 'v1_1', 93))], {}),
    'oboe': ('Oboe', ['vsco'], 32000, 1, 4, lambda: [solo('vsco', f'Woodwinds/Oboe/Vib/Oboe_Vib_{t}_v3_Main.wav', m, l=2.2) for t, m in (('A#2', 58), ('D3', 62), ('F3', 65), ('A#3', 70), ('D4', 74), ('F4', 77), ('A#4', 82), ('D5', 86))], {}),
    'klarinette': ('Klarinette', ['vsco'], 32000, 1, 4, lambda: [solo('vsco', f'Woodwinds/Clarinet/susLong/DCClar_susLong_{t}_v2_rr1_sum.wav', m, l=2.6) for t, m in (('D2', 50), ('F2', 53), ('A#2', 58), ('D3', 62), ('F3', 65), ('A#3', 70), ('D4', 74), ('F4', 77), ('A#4', 82), ('D5', 86))], {}),
    'fagott': ('Fagott', ['vsco'], 24000, 1, 4, lambda: [solo('vsco', f'Woodwinds/Bassoon/vib/PSBassoon_{t}_1.wav', m, l=2.4) for t, m in (('G1_v2', 43), ('A1_v2', 45), ('C2_v2', 48), ('G2_v2', 55), ('A2_v2', 57), ('C3_v1', 60), ('E3_v2', 64), ('G3_v2', 67), ('C4_v2', 72))], {}),
    'horn': ('Hörner, zu zweit', ['vsco'], 24000, 1, 4, lambda: [zwei(HORN, m, m, a=1.1, l=2.6, xf=0.7, nah=-9) for m in (46, 50, 53, 57, 60, 64, 67, 70, 74, 77)], {}),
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
    'vibraphon': ('Vibraphon, weiche Schlägel', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', f'{W}/Vibraphone/Soft Mallets/Vibes_soft_{t}_v2_rr1_Main.wav', s, m, tief=90) for t, m, s in (('A2', 57, 4), ('C3', 60, 4), ('E3', 64, 4), ('G3', 67, 3.8), ('B3', 71, 3.4), ('D4', 74, 3.2), ('F4', 77, 3), ('A4', 81, 2.6), ('C5', 84, 2.2))], {}),
    'handglocken': ('Handglocken', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', f'{W}/Hand Chimes/sus_{t}_r01_main.wav', s, m, tief=150) for t, m, s in (('C3', 60, 4.4), ('E3', 64, 4.2), ('G#3', 68, 4), ('C4', 72, 3.4), ('E4', 76, 3), ('G#4', 80, 2.8), ('C5', 84, 2.4), ('E5', 88, 2), ('G#5', 92, 1.6))], {}),
    'roehren': ('Röhrenglocken', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', f'{W}/Tubular Bells 2/TB_hit_{t}_v2_{n}.wav', 6, m, tief=120, genau=m) for t, n, m in (('C4', 1, 60), ('E4', 1, 64), ('G4', 1, 67), ('B4', 1, 71), ('D5', 2, 74), ('F5', 2, 77))], {}),
    'marimba': ('Marimba, weiche Schlägel', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', f'{W}/Marimba/Marimba_hit_Outrigger_{t}_med_01.wav', s, m) for t, m, s in (('F1', 41, 2), ('C2', 48, 2), ('G2', 55, 1.7), ('B2', 59, 1.5), ('F3', 65, 1.2), ('C4', 72, 1), ('G4', 79, 0.8), ('B4', 83, 0.7), ('F5', 89, 0.6))], {}),
    'laute': ('Gezupfte Zither (Strumstick)', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', f'Chordophones/Composite Chordophones/Strumstick/Finger/Strumstick_Finger_{t}.wav', s, m, tief=80) for t, m, s in (('Str1_Main_D2_vl1_rr1', 50, 2.2), ('Str1_Main_G2_vl1_rr1', 55, 2.1), ('Str2_Main_B2_vl1_rr1', 59, 2), ('Str2_Main_D3_vl1_rr2', 62, 1.9), ('Str3_Main_F#3_vl1_rr1', 66, 1.7), ('Str3_Main_A3_vl1_rr1', 69, 1.6), ('Str3_Main_C#4_vl1_rr1', 73, 1.4), ('Str3_Main_E4_vl1_rr1', 76, 1.3), ('Str3_Main_G4_vl1_rr1', 79, 1.2))], {}),
    'zither': ('Wölbbrettzither (Đàn tranh), mit dem Finger gezupft', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', DT(t), s, m, tief=0.6 * hz(m)) for t, m, s in (('B1_mf', 47, 3.0), ('D#2_mf', 51, 2.9), ('F#2_mf', 54, 2.8), ('G#2_mf', 56, 2.7), ('b2_mf', 59, 2.6), ('D#3_mf', 63, 2.4), ('F#3_mf', 66, 2.2), ('B3_mf', 71, 2.0), ('D#4_mf', 75, 1.7), ('F#4_mf', 78, 1.5), ('B4_mf', 83, 1.2))], {}),
    'zunge': ('Zungenklavier (Kalimba aus Kenia)', ['vcsl'], 32000, 1, 5, lambda: [schlag('vcsl', KB(t), s, m, tief=0.55 * hz(m), genau=m) for t, m, s in (('B2_k8', 58.91, 2.0), ('C#3_k7', 61.2, 2.0), ('D#3_k6', 63.09, 1.9), ('F#3_k5', 66.16, 1.8), ('G#3_k4', 68.44, 1.7), ('B3_k3', 71.18, 1.6), ('C#4_k2', 73.2, 1.5), ('D#4_k13', 75.27, 1.4), ('F#4_k14', 78.35, 1.2), ('A4_k1', 80.64, 1.0))], {}),   # Die Nachbarzungen schwingen mit: Der Grundton ist aus dem Spektrum gelesen, nicht aus der Periode
    'psalter': ('Streichpsalter', ['vcsl'], 32000, 1, 5, lambda: [solo('vcsl', f'{K}/Psaltery, Bowed and Plucked/LongBow/BowedPsaltery_{t}_Main_LongBow_{v}.wav', m, a=1.7, l=1.3, xf=0.4, such=0.15, hoch=6500) for t, v, m in (('C4', 'rr1', 72), ('E4', 'rr2', 76), ('G#4', 'rr1', 80), ('C5', 'rr1', 84))] + [schlag('vcsl', f'{K}/Psaltery, Bowed and Plucked/Pluck/BowedPsaltery_A#3_Main_Pluck_rr1.wav', 2.4, 70)][:0], {}),
    'glas': ('Weingläser und gestrichenes Vibraphon', ['vcsl'], 32000, 1, 5, lambda: [solo('vcsl', VB(t), m, a=3.4, l=2.6, xf=0.8, such=0.1, ende=7.6) for t, m in (('A2', 57), ('E3', 64), ('G3', 67), ('D4', 74))] + [solo('vcsl', GL(t), m, a=2.0, l=3.4, xf=0.9, such=0.1, ende=9) for t, m in (('glass2_F#4_Slow_1', 78), ('glass3_A#4_Slow_1', 82.55), ('glass4_D5_Slow_2', 86))], {}),
    'pauken': ('Pauken', ['vsco'], 24000, 1, 5, lambda: [schlag('vsco', f'Percussion/Timpani/Timpani{i}_Hit_v3_rr1_Sum.wav', 3.0, m, genau=m) for i, m in ((1, 41.58), (2, 46.55), (3, 49.26), (4, 51.94), (5, 54.31))], {}),   # aus allen Teiltönen bestimmt (musik-pruef.py): Der tiefste allein täuscht bis zu einem Viertelton
    'wirbel': ('Pauken, Wirbel', ['vsco'], 24000, 1, 5, lambda: [solo('vsco', f'Percussion/Timpani/Rolls/Timpani{i}_Roll_v3_rr1_Sum.wav', m, a=1.0, l=2.6, xf=0.7, genau=m) for i, m in ((1, 41.96), (3, 49.21), (5, 55.1))], {}),
    'tropfen': ('Wassertropfen, einzeln', ['esc'], 32000, 1, 5, lambda: [schlag('esc', f'audio/{d}-15.wav', t, m, von=v, tief=f, genau=m) for d, v, t, m, f in (('3-156907-A', 1.36, 0.8, 68.05, 200), ('2-139749-A', 0.63, 0.8, 74.26, 300), ('4-188293-A', 1.32, 0.9, 82.74, 450), ('4-188293-B', 1.89, 0.9, 83.7, 450))], {'frei': 12, 'wer': 'Elfman-Rox, hybu, willstepp (freesound.org, über ESC-50)'}),
    'stich': ('Schläge, Anläufe und Glissandi aus vielen Streichern, Blech, Flügel und Tamtam', ['vsco', 'vcsl', 'bass'], 24000, 2, 5, stich, {'namen': STICH}),
    'schauer': ('Gestrichenes Metall, Reiben, Stöhnen, Knarren, Atem', ['vcsl', 'vsco', 'bass', 'cello', 'esc'], 32000, 1, 5, lambda: [schlag(s, p, t, von=v, **o) for s, p, v, t, o in SCHAUER.values()], {'namen': list(SCHAUER), 'wer': 'Versilian Studios LLC (Sam Gossner und Mitwirkende, VSCO 2 CE, VCSL); D. Smolken und Karoryfer Samples (Kontrabass, Cello); Atem und Knarren: Adam_N, cidchili, mariiao2, nickrave, kyles, stijnjobse, tec studios, Ryding (freesound.org, über ESC-50)'}),
    'ortwasser': ('Klänge der Orte: Kanal, Quelle, Tropfen, Mühlrad, Wellen an Pfählen, Laufbrunnen, ein trinkendes Tier', ['esc'], 32000, 1, 6, lambda: [f() for f in ORTWASSER.values()], {'namen': list(ORTWASSER), 'wer': 'mlsprovideos, LanDub, Oneirophile, mhtaylor67, Ryding, toiletrolltube, rafael45, Adam_N, l3ardoc, hybu, alienistcog, vibe_crc, Swoboman87, justingregoire, MentalSanityOff, SGAK, freakinbehemoth, Q.K. (freesound.org, über ESC-50)'}),
    'ortwerk': ('Klänge der Orte: Werft, Hafen, Steinbruch, trockener Brunnen, Mühlwelle', ['esc', 'vcsl'], 32000, 1, 6, lambda: [f() for f in ORTWERK.values()], {'namen': list(ORTWERK), 'wer': 'RutgerMuller, BitsyMcNics, Filipe Chagas, morosopher, stijnjobse, soundmary, Ryding (freesound.org, über ESC-50); Versilian Studios (Sam Gossner) und Mitwirkende (VCSL)'}),
    'ortmeer': ('Klänge unter Wasser: Riff, Tangfeld', ['esc'], 32000, 1, 6, lambda: [f() for f in ORTMEER.values()], {'namen': list(ORTMEER), 'wer': 'sagetyrtle, Vurca, monotraum, alienistcog, l3ardoc (freesound.org, über ESC-50)'}),
    'ortluft': ('Klänge der Orte: der Zug aus einem Schacht zur Unterwelt', ['app', 'bass'], 16000, 1, 5, lambda: [f() for f in ORTLUFT.values()], {'namen': list(ORTLUFT), 'wer': 'felix.blume (freesound.org); D. Smolken (Otto-Rubner-Kontrabass)'}),
    'volksschlag': ('Rahmentrommeln, Schlitztrommeln und Reibrasseln der Völker', ['vcsl'], 32000, 1, 5, lambda: [schlag(s, p, t, **o) for s, p, t, o in VOLKSSCHLAG.values()], {'namen': list(VOLKSSCHLAG)}),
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
    F = dict(zip(dazu['namen'], map(gipfel, T))) if dazu.get('namen') else [[round(t.m), teiltoene(t.x, t.m)] for t in [sorted(T, key=lambda t: t.m)[i] for i in sorted({len(T) // 6, len(T) // 2, len(T) - 1 - len(T) // 6})]]
    return E, F


KOPF = '''// Was an den Aufnahmen gemessen wurde – geschrieben von tools/assets/scripts/musik-pack.py, nicht von Hand ändern.
//
// FARBEN: je Instrument drei Lagen, [Tonhöhe, Stärke der ersten zwölf Teiltöne in dB]. Daraus rechnet instrumente.js einen Ersatz, solange
// eine Aufnahme noch nicht da ist – im selben Klangcharakter und auf derselben Lautheit.
// SCHLAEGE: je Schlag oder Geräusch [Dauer, Zeit bis zum lautesten Augenblick] in Sekunden. Der Satz braucht das, damit ein anschwellendes
// Becken genau auf die Eins trifft.
'''


def farben(neu=None, schlaege=None):
    """Liest oder schreibt die Tabellen. @returns (Teiltöne, Schläge)"""
    if neu is None:
        t = open(FARBEN).read() if os.path.exists(FARBEN) else ''
        F, S = ({m.group(1): json.loads(m.group(2)) for m in re.finditer(r'^  (\w+): (\[.*\]),$', q, re.M)} for q in ((t.split('export const SCHLAEGE') + [''])[:2])); return F, S
    os.makedirs(os.path.dirname(FARBEN), exist_ok=True); zeilen = lambda D: ''.join(f'  {k}: {json.dumps(D[k], separators=(",", ":"))},\n' for k in D); open(FARBEN, 'w').write(KOPF + 'export const FARBEN = {\n' + zeilen({k: neu[k] for k in BAU if k in neu}) + '};\nexport const SCHLAEGE = {\n' + zeilen(schlaege) + '};\n')


def gipfel(t):
    """[Dauer, Zeit bis zum lautesten Augenblick] eines Tons"""
    w = int(0.03 * ZIEL); n = len(t.x) // w; e = (t.x[:n * w] ** 2).mean(1).reshape(n, w).mean(1); return [round(len(t.x) / ZIEL, 2), round(float(np.argmax(e) * w / ZIEL), 2)]


if __name__ == '__main__':
    mani = os.path.join(AUS, 'manifest.json'); M = json.load(open(mani)) if os.path.exists(mani) else {'area': 'musik', 'items': []}; alt = {e['id']: e for e in M['items']}; F, G = farben()
    if NUR - set(BAU): raise SystemExit(f'unbekannt: {", ".join(sorted(NUR - set(BAU)))}')
    for k in BAU:
        if NUR and k not in NUR: continue
        alt[k], f = baue(k)
        if 'namen' in BAU[k][6]: G.update(f)
        else: F[k] = f
        M['items'] = [alt[k] for k in BAU if k in alt]; json.dump(M, open(mani, 'w'), ensure_ascii=False, separators=(',', ':')); farben(F, G)
    print(f"zusammen {sum(e['files']['audio']['bytes'] for e in M['items']) / 1048576:.2f} MB in {len(M['items'])} Dateien")
