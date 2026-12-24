#!/usr/bin/env python3
"""Klangbibliothek packen: Aufnahmen echter Orte für app/assets/library/sound.

Aufruf:  python3 tools/assets/scripts/sound-pack.py <ESC-50-Ordner> <ambientsounds-Ordner> [Ausgabeordner]

Quellen (beide über GitHub bezogen):
  github.com/karolpiczak/ESC-50   5-Sekunden-Ausschnitte aus Aufnahmen von freesound.org. Die Sammlung als Ganzes steht
                                  unter CC BY-NC; ihre Datei LICENSE nennt aber zu jedem Ausschnitt Urheber und Lizenz
                                  der Ursprungsaufnahme. Hier werden AUSSCHLIESSLICH Ausschnitte verwendet, deren
                                  Ursprungsaufnahme dort mit CC0 verzeichnet ist (das Skript prüft das beim Packen).
  github.com/Muges/ambientsounds  nahtlose Schleifen; je Datei CC0 oder CC BY (siehe dortige readme.md)

Bearbeitung: Hochpass gegen Rumpeln, Pegel angeglichen, kurze Blenden, MP3 (läuft in jedem Browser, auch Safari auf iOS).
Schleifen werden nicht hart geschnitten – die App blendet Ende und Anfang ineinander (audio/library.js).

WICHTIG: Die Auswahl wurde nach Messwerten getroffen (Pegel, Klangfarbe, Stille, Übersteuerung) und nach dem Titel der
Ursprungsaufnahme – NICHT nach Gehör. Wer eine Aufnahme unpassend findet, tauscht hier die Zeile und packt neu.
"""
import json, os, re, subprocess, sys, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

ESC, AMB = sys.argv[1], sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../app/assets/library/sound')
SR = 44100

# Einzelklänge: (Kennung, Gruppe, Titel, ESC-Datei, Hochpass Hz, Zielpegel dBFS Spitze)
SHOTS = [
    ('bird-thrush', 'birds', 'Singdrossel', '2-122616-A-14.wav', 1100, -4),
    ('bird-garden', 'birds', 'Gartenvögel', '4-187769-B-14.wav', 1000, -5),
    ('bird-song', 'birds', 'Vogelgesang, mehrere Stimmen', '4-223127-A-14.wav', 1100, -6),
    ('bird-chirps', 'birds', 'Zwitschern', '3-181132-A-14.wav', 1200, -7),
    ('crow-1', 'crows', 'Krähen', '1-56233-A-9.wav', 500, -5),
    ('crow-2', 'crows', 'Krähe', '4-138344-A-9.wav', 500, -5),
    ('cricket-evening', 'crickets', 'Grillen am Abend', '4-195707-A-13.wav', 1800, -8),
    ('cricket-field', 'crickets', 'Grillen', '3-129678-A-13.wav', 1500, -8),
    ('bell-peal', 'bells', 'Kirchenglocken, Geläut', '4-125825-B-46.wav', 150, -4),
    ('bell-tower', 'bells', 'Kirchenglocken', '5-188716-A-46.wav', 120, -4),
    ('bell-deep', 'bells', 'Kirchenglocke, tief', '3-87936-A-46.wav', 90, -4),
    ('dog-night', 'dogs', 'Hund bellt in der Ferne (mit Widerhall)', '2-122104-B-0.wav', 220, -5),
    ('dog-yard', 'dogs', 'Hund bellt draußen', '4-184575-A-0.wav', 220, -5),
    ('rooster', 'rooster', 'Hahn und Hühner', '2-81270-A-1.wav', 300, -5),
    ('sheep', 'pasture', 'Schafherde', '2-182508-B-8.wav', 200, -6),
    ('cows', 'pasture', 'Kühe auf der Weide', '2-117795-B-3.wav', 120, -6),
]
# Klangbetten: (Kennung, Titel, Datei, Beginn s, Dauer s, Stereo, Hochpass, Ziel-RMS dBFS, Urheber, Lizenz, Quelle)
BEDS = [
    ('wind', 'Wind', 'wind.ogg', 6, 46, True, 60, -24, 'felix.blume', 'CC0-1.0', 'https://freesound.org/people/felix.blume/sounds/139337/'),
    ('rain', 'Starker Regen', 'heavy-rain.ogg', 3, 30, True, 120, -24, 'D W', 'CC BY', 'https://freesound.org/people/D%20W/sounds/136971/'),
    ('rain-forest', 'Regen im Wald', 'forest-rain.ogg', 8, 38, True, 120, -24, 'Corsica_S', 'CC BY', 'https://freesound.org/people/Corsica_S/sounds/169031/'),
    ('stream', 'Fließendes Wasser', 'stream.ogg', 5, 28, False, 180, -24, 'mystiscool', 'CC BY', 'https://freesound.org/people/mystiscool/sounds/7138/'),
]


def esc_licenses():
    text = open(os.path.join(ESC, 'LICENSE'), encoding='utf-8', errors='replace').read()
    out = {}
    for m in re.finditer(r'- \[(\d-\d+-[A-Z])\.ogg\]:\s+clip derived from (.*?) \((http://www\.freesound\.org/[^)]*)\) by (.*?) \[([^\]]+)\]', text):
        out[m.group(1)] = dict(title=m.group(2), url=m.group(3).replace('http://www.', 'https://'), author=m.group(4), license=m.group(5))
    return out


def highpass(x, hz):
    return sosfilt(butter(2, hz / (SR / 2), 'highpass', output='sos'), x, axis=0)


def fade(x, t_in, t_out):
    n1, n2 = int(SR * t_in), int(SR * t_out)
    env = np.ones(len(x), np.float32)
    env[:n1] = np.linspace(0, 1, n1) ** 2
    env[-n2:] = np.linspace(1, 0, n2) ** 2
    return x * (env if x.ndim == 1 else env[:, None])


def encode(x, path, kbps):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp: name = tmp.name
    wavfile.write(name, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', name, '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', path], check=True)
    os.unlink(name)


def main():
    os.makedirs(OUT, exist_ok=True)
    lic = esc_licenses()
    items = []
    for id_, group, title, fn, hp, peak_db in SHOTS:
        info = lic['-'.join(fn.split('-')[:3])]
        if info['license'] != 'CC0': raise SystemExit(f'{fn}: Ursprungsaufnahme ist nicht CC0 ({info["license"]}) – nicht verwendbar')
        sr, raw = wavfile.read(os.path.join(ESC, 'audio', fn))
        assert sr == SR and raw.ndim == 1
        x = highpass(raw.astype(np.float32) / 32768, hp)
        nz = np.flatnonzero(np.abs(x) > 2e-4)
        x = fade(x[nz[0]:nz[-1] + 1], 0.02, 0.25)
        x = x * (10 ** (peak_db / 20) / (np.max(np.abs(x)) + 1e-9))
        path = os.path.join(OUT, f'{id_}.mp3'); encode(x, path, 96)
        items.append({
            'id': id_, 'kind': 'shot', 'title': f'{title} („{info["title"]}“)', 'license': 'CC0-1.0', 'author': info['author'], 'source': info['url'],
            'note': f'Ausschnitt von 5 s aus der Sammlung github.com/karolpiczak/ESC-50 (Datei {fn}); die Ursprungsaufnahme ist dort als CC0 verzeichnet. Hochpass {hp} Hz, Pegel angeglichen. Nach Messwerten gewählt, nicht nach Gehör.',
            'files': {'audio': {'path': f'{id_}.mp3', 'bytes': os.path.getsize(path)}},
            'meta': {'group': group, 'seconds': round(len(x) / SR, 2)},
        })
        print(f'{id_:16s} {len(x) / SR:5.2f} s  {os.path.getsize(path) // 1024:4d} KB  {info["author"]}')
    for id_, title, fn, start, dur, stereo, hp, rms_db, author, license_, source in BEDS:
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp: name = tmp.name
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(start), '-t', str(dur), '-i', os.path.join(AMB, fn), '-ar', str(SR), '-ac', '2' if stereo else '1', name], check=True)
        sr, raw = wavfile.read(name); os.unlink(name)
        x = highpass(raw.astype(np.float32) / 32768, hp)
        x = x * (10 ** (rms_db / 20) / (np.sqrt(np.mean(x ** 2)) + 1e-9))
        peak = np.max(np.abs(x))
        if peak > 0.9: x *= 0.9 / peak
        path = os.path.join(OUT, f'{id_}.mp3'); encode(x, path, 112 if stereo else 80)
        items.append({
            'id': id_, 'kind': 'bed', 'title': title, 'license': license_, 'author': author, 'source': source,
            'note': f'Bezogen über github.com/Muges/ambientsounds (Datei {fn}; Lizenz laut dortiger readme.md, die Fassung der Lizenz steht auf der freesound-Seite); Ausschnitt {dur} s, Hochpass {hp} Hz, Pegel angeglichen. Die App blendet Ende und Anfang ineinander.',
            'files': {'audio': {'path': f'{id_}.mp3', 'bytes': os.path.getsize(path)}},
            'meta': {'group': 'bed', 'seconds': dur, 'loop': 1},
        })
        print(f'{id_:16s} {dur:5.1f} s  {os.path.getsize(path) // 1024:4d} KB  {author} ({license_})')
    json.dump({'area': 'sound', 'items': items}, open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('gesamt', sum(i['files']['audio']['bytes'] for i in items) // 1024, 'KB,', len(items), 'Einträge')


main()
