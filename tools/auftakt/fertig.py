#!/usr/bin/env python3
"""Macht aus den gerechneten WAV die Dateien der App.
   python3 tools/auftakt/fertig.py musik <Ordner mit a.wav b.wav kurz.wav zeiten.json> <Ziel>
   python3 tools/auftakt/fertig.py stimme <Ordner mit de1.wav de1-raum.wav … dauer.json> <Ziel>
   python3 tools/auftakt/fertig.py listen <Ordner Musik> <Ordner Stimme> <Ziel> [Faktor beim Sprechen] [Faktor über dem Thema]      schreibt zeiten.json und manifest.json
Braucht numpy, scipy und ffmpeg (libmp3lame)."""
import json, os, struct, subprocess, sys
import numpy as np
from scipy.signal import lfilter, resample_poly
from math import cos, pi, sin, sqrt, tan
DECKE = 10 ** (-1.2 / 20)

def lies(p):
    b = open(p, 'rb').read(); f, ch, sr = struct.unpack('<HHI', b[20:28]); d = np.frombuffer(b[44:], np.float32 if f == 3 else np.int16).reshape(-1, ch).astype(np.float64); return (d if f == 3 else d / 32768), sr
def k_filter(x, sr):
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196; k = tan(pi * f0 / sr); V = 10 ** (G / 20); B = V ** 0.4996667741545416; n = 1 + k / Q + k * k; x = lfilter([(V + B * k / Q + k * k) / n, 2 * (k * k - V) / n, (V - B * k / Q + k * k) / n], [1, 2 * (k * k - 1) / n, (1 - k / Q + k * k) / n], x, axis=0)
    f0, Q = 38.13547087602444, 0.5003270373238773; k = tan(pi * f0 / sr); n = 1 + k / Q + k * k; return lfilter([1, -2, 1], [1, 2 * (k * k - 1) / n, (1 - k / Q + k * k) / n], x, axis=0)
def lufs(x, sr):
    y = k_filter(x, sr); h = int(sr * 0.1); P = np.array([(y[i:i + h] ** 2).mean(0).sum() for i in range(0, len(y) - h, h)]); M = np.convolve(P, np.ones(4) / 4, 'valid'); L = -0.691 + 10 * np.log10(M + 1e-12); a = M[L > -70]; g = -0.691 + 10 * np.log10(a.mean()) - 10; return -0.691 + 10 * np.log10(M[L > g].mean())
def regal(x, sr, f, dB, hoch=True):
    A = 10 ** (dB / 40); w = 2 * pi * f / sr; c = cos(w); al = sin(w) / 2 * sqrt(2); s = 2 * sqrt(A) * al; v = 1 if hoch else -1
    b = [A * ((A + 1) + v * (A - 1) * c + s), -2 * v * A * ((A - 1) + v * (A + 1) * c), A * ((A + 1) + v * (A - 1) * c - s)]; a = [(A + 1) - v * (A - 1) * c + s, 2 * v * ((A - 1) - v * (A + 1) * c), (A + 1) - v * (A - 1) * c - s]; return lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)
def begrenze(x, sr, decke=DECKE):
    """Begrenzer mit Vorausschau; misst die Spitzen zwischen den Abtastwerten mit"""
    o = np.abs(resample_poly(x, 4, 1, axis=0)).max(1); n = len(x); p = o[:n * 4].reshape(n, 4).max(1); g = np.minimum(1, decke / np.maximum(p, 1e-9)); v = int(0.004 * sr); z = np.concatenate([g, np.ones(v)]); from collections import deque
    q = deque(); m = np.empty(n)
    for i in range(n + v - 1, -1, -1):
        while q and z[q[-1]] >= z[i]: q.pop()
        q.append(i)
        while q[0] > i + v: q.popleft()
        if i < n: m[i] = z[q[0]]
    an, los = np.exp(-1 / (0.0012 * sr)), np.exp(-1 / (0.18 * sr)); y = np.empty(n); s = 1.0
    for i in range(n):
        s = m[i] + (s - m[i]) * (an if m[i] < s else los); y[i] = s
    return np.clip(x * y[:, None], -decke, decke), 20 * np.log10(y.min())
def mp3(x, sr, ziel, rate, titel):
    r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', str(x.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, '-ar', '44100', '-metadata', f'title={titel}', '-metadata', 'artist=TERRA', ziel], input=x.astype(np.float32).tobytes()); assert r.returncode == 0; return os.path.getsize(ziel)

def musik(ordner, ziel):
    os.makedirs(ziel, exist_ok=True); X = {k: lies(f'{ordner}/{k}.wav') for k in ('a', 'b', 'kurz')}; Y = {}
    for k, (x, sr) in X.items(): Y[k] = regal(regal(x, sr, 5200, 2.5), sr, 90, 1.0, hoch=False)          # ein wenig Glanz, ein wenig Boden – für alle gleich, damit nichts springt
    sr = X['b'][1]; g = 10 ** ((-16 - lufs(Y['b'], sr)) / 20)
    for k, y in Y.items(): z, r = begrenze(y * g, sr); s = mp3(z, sr, f'{ziel}/auftakt-{k}.mp3', '192k', {'a': 'Auftakt: Funke und Gedanke', 'b': 'Auftakt: Aufgehen, Tor, Landung', 'kurz': 'Auftakt, kurz'}[k]); print(f'{k}: {lufs(z, sr):.1f} LUFS, Begrenzer greift bis {r:.1f} dB, {s / 1e6:.2f} MB')
def stimme(ordner, ziel):
    os.makedirs(ziel, exist_ok=True); s = 0
    for k, q in json.load(open(f'{ordner}/dauer.json')).items():
        x, sr = lies(f'{ordner}/{k}-raum.wav'); s += mp3(x, sr, f'{ziel}/{k}.mp3', '112k', q['text']); x, sr = lies(f'{ordner}/{k}.wav'); s += mp3(x, sr, f'{ziel}/{k}-trocken.mp3', '96k', q['text'])
    print(f'Stimmen {s / 1e6:.2f} MB')
def dauer(p): return round(float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout), 3)
def listen(m, s, ziel, ducken='0.45', thema='0.3'):
    Z = json.load(open(f'{m}/zeiten.json')); V = json.load(open(f'{s}/dauer.json')); Z['ducken'] = float(ducken); Z['duckenThema'] = float(thema); Z['stimme'] = {k: q['dauerRaum'] for k, q in V.items()}; Z['stimmeTrocken'] = {k: q['dauer'] for k, q in V.items()}; json.dump(Z, open(f'{ziel}/zeiten.json', 'w'), ensure_ascii=False, indent=1)
    I = []; EIGEN = {'license': 'eigen; Instrumente CC0-1.0 und MIT', 'author': 'TERRA; Instrumente siehe Bereich „musik“', 'source': 'tools/auftakt/auftakt.mjs'}
    for k, t in (('auftakt-a', 'Funke und Gedanke, Schleife 9–17 s'), ('auftakt-b', 'Aufgehen, Thema, Tor, Landung'), ('auftakt-kurz', 'Kurzfassung für jedes weitere Öffnen')): p = f'{ziel}/{k}.mp3'; I.append({'id': k, 'kind': 'sound', 'title': t, **EIGEN, 'files': {'mp3': {'path': f'{k}.mp3', 'bytes': os.path.getsize(p)}}, 'note': 'Komponiert für diese App, gespielt von den aufgenommenen Instrumenten aus assets/library/musik; keine fremde Melodie.', 'meta': {'dauer': dauer(p)}})
    for k, q in V.items():
        de = k.startswith('de'); I.append({'id': k, 'kind': 'voice', 'title': q['text'], 'license': 'CC0-1.0' if de else 'CC-BY-4.0', 'author': 'Kerstin (Piper, de_DE-kerstin-low), bearbeitet' if de else 'LibriTTS-R, Koizumi et al. (Piper, en_US-libritts_r-medium), bearbeitet', 'source': 'https://github.com/rhasspy/dataset-voice-kerstin' if de else 'https://www.openslr.org/141/', 'files': {'raum': {'path': f'{k}.mp3', 'bytes': os.path.getsize(f'{ziel}/{k}.mp3')}, 'trocken': {'path': f'{k}-trocken.mp3', 'bytes': os.path.getsize(f'{ziel}/{k}-trocken.mp3')}}, 'note': 'Mit dem Sprachmodell der App gesprochen und nachbearbeitet (tools/auftakt/stimmen.mjs). Zur Herkunft des Modells: library/stimme/LIZENZEN.md.', 'meta': {'dauer': q['dauerRaum'], 'dauerTrocken': q['dauer'], 'sprache': k[:2]}})
    json.dump({'area': 'auftakt', 'items': I}, open(f'{ziel}/manifest.json', 'w'), ensure_ascii=False, indent=1); print(len(I), 'Einträge,', f"{sum(os.path.getsize(os.path.join(ziel, f)) for f in os.listdir(ziel)) / 1e6:.2f} MB")
if __name__ == '__main__': {'musik': musik, 'stimme': stimme, 'listen': listen}[sys.argv[1]](*sys.argv[2:])
