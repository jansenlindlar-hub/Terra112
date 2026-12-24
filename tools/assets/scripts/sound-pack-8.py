#!/usr/bin/env python3
"""Klangbetten der Fassung 8: Stadt, Platz, Meer, Möwen, Frösche – Aufnahmen von Joseph SARDIN, BigSoundBank (CC0).

   python3 -I tools/assets/scripts/sound-pack-8.py <ordner-mit-mp3> [bibliothek]
Die Quelldateien heißen <nummer>.mp3 (https://bigsoundbank.com/UPLOAD/mp3/<nummer>.mp3). Je Aufnahme wird der
gleichmäßigste Ausschnitt gesucht (kleinste Pegelschwankung), gefiltert, im Pegel angeglichen und als MP3 abgelegt;
die Einträge kommen ins Manifest der Klangbibliothek (vorhandene bleiben). Gewählt nach Messwerten, nicht nach Gehör.
"""
import sys, os, json, subprocess, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'app', 'assets', 'library', 'sound')
SR = 44100
# (Kennung, Titel, Nummer, Seitenname, Dauer s, Hochpass Hz, Ziel-RMS dBFS)
BEDS = [
    ('city', 'Stadt bei Nacht, ferner Verkehr („Paris by Night“)', '0680', 'paris-by-night-s0680', 34, 60, -26),
    ('square', 'Belebter Platz, Stimmen und Schritte („Pedestrian Place“)', '0526', 'pedestrian-place-s0526', 34, 120, -27),
    ('sea', 'Kleine Wellen am Strand („Small Waves Facing the Ocean“)', '1046', 'small-waves-facing-the-ocean-s1046', 40, 70, -24),
    ('gulls', 'Möwen am Hafen („Gulls on the Harbor“)', '2573', 'gulls-on-the-harbor-s2573', 30, 500, -26),
    ('frogs', 'Frösche am Teich („Frogs #1“)', '0997', 'frogs-1-s0997', 28, 300, -27),
]
def steady(x, dur):
    """Beginn des Ausschnitts mit der kleinsten Pegelschwankung (0,5-s-Fenster)."""
    m = x.mean(1) if x.ndim > 1 else x
    w = SR // 2; n = len(m) // w
    r = 20 * np.log10(np.sqrt((m[:n * w].reshape(n, w) ** 2).mean(1)) + 1e-6)
    k = int(dur * 2); best, at = 1e9, 0
    for i in range(2, max(3, n - k - 2)):
        s = r[i:i + k].std() + 0.15 * abs(r[i:i + 4].mean() - r[i + k - 4:i + k].mean())      # Anfang und Ende ähnlich laut: saubere Schleife
        if s < best: best, at = s, i
    return at * w, round(float(best), 2)
mp = os.path.join(OUT, 'manifest.json'); man = json.load(open(mp, encoding='utf-8'))
for id_, title, num, page, dur, hp, rms_db in BEDS:
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp: name = tmp.name
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(SRC, num + '.mp3'), '-ar', str(SR), '-ac', '2', name], check=True)
    sr, raw = wavfile.read(name); os.unlink(name)
    x = raw.astype(np.float32) / 32768
    a, spread = steady(x, dur); x = x[a:a + dur * SR]
    x = sosfilt(butter(2, hp, 'highpass', fs=SR, output='sos'), x, axis=0).astype(np.float32)
    x *= 10 ** (rms_db / 20) / (np.sqrt(np.mean(x ** 2)) + 1e-9)
    peak = float(np.abs(x).max())
    if peak > 0.9: x *= 0.9 / peak
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp: name = tmp.name
    wavfile.write(name, SR, (x * 32767).astype(np.int16))
    path = os.path.join(OUT, f'{id_}.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', name, '-codec:a', 'libmp3lame', '-b:a', '112k', path], check=True); os.unlink(name)
    item = {'id': id_, 'kind': 'bed', 'title': title, 'license': 'CC0-1.0', 'author': 'Joseph SARDIN (BigSoundBank)', 'source': f'https://bigsoundbank.com/{page}.html',
            'note': f'Ausschnitt {dur} s ab {a / SR:.1f} s (der gleichmäßigste der Aufnahme, Pegelschwankung {spread} dB), Hochpass {hp} Hz, Pegel angeglichen. Die App blendet Ende und Anfang ineinander. Lizenz laut Seite der Aufnahme: CC0 (gemeinfrei). Nach Messwerten gewählt, nicht nach Gehör.',
            'files': {'audio': {'path': f'{id_}.mp3', 'bytes': os.path.getsize(path)}}, 'meta': {'group': 'bed', 'seconds': dur, 'loop': 1}}
    man['items'] = [i for i in man['items'] if i['id'] != id_] + [item]
    print(f'{id_:8s} {dur} s ab {a / SR:5.1f} s  Schwankung {spread} dB  Spitze {20 * np.log10(peak + 1e-9):.1f} dB  {os.path.getsize(path) // 1024} KB')
json.dump(man, open(mp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
