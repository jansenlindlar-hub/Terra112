#!/usr/bin/env python3
"""Prüft die fertigen MP3 des Auftakts: Sitzt jeder Einsatz dort, wo das Bild schneidet? Laufen die Schleifen ohne Naht? Wie laut ist es?
   node tools/auftakt/auftakt.mjs <Schnitte> --schnitte && python3 tools/auftakt/pruefe.py <Schnitte> [Ordner mit auftakt-*.mp3 und zeiten.json]
   Ohne zweite Angabe: app/assets/library/auftakt. Endet mit 1, wenn etwas nicht passt.

Das Bild richtet sich nach zeiten.json: Steine, Durchflug und Landung in b, das Aufgehen und die Landung in kurz, Herz und Tropfen in a. Im vollen Orchester
geht ein einzelner Schlag für jedes Messgerät unter. Darum in zwei Schritten: Am Mitschnitt, der nur die Stimmen enthält, nach denen sich das Bild
richtet, wird gemessen, wann sie wirklich zu klingen beginnen. Dann wird derselbe Mitschnitt in der MP3 gesucht; wo er am besten passt, sitzt er.
Beides zusammen ist der Abstand zum Bild.
Braucht numpy, scipy und ffmpeg."""
import json, os, subprocess, sys
import numpy as np
from scipy.signal import correlate, lfilter
from fertig import dauer, lies, lufs
SR, ERLAUBT = 44100, 40                                                                      # Hz, Millisekunden

def mp3(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').reshape(-1, 2).astype(np.float64)
def steil(x, t, um):
    """Wie sehr der Pegel um t (s) herum binnen 12 ms zunimmt (dB), in Schritten von 1 ms"""
    n = SR // 1000; a = int((t - um) * SR); y = lfilter([1, -0.97], [1], np.concatenate([np.zeros(max(0, -a)), x[max(0, a):int((t + um + 0.05) * SR)]])); L = 10 * np.log10(np.convolve(y ** 2, np.ones(4 * n) / (4 * n), 'same')[::n] + 1e-10); return (L[12:] - L[:-12])[:int(2000 * um)]
def beginn(x, T, um=0.09):
    """Abstand (s) zwischen den Schlägen T und dem Augenblick, in dem etwas Neues beginnt, und wie steil es dort ansteigt (dB). Mehrere gleiche Schläge werden gemittelt: Ein Stein, der sich setzt, bröselt auch davor und danach"""
    S = np.mean([steil(x, t, um) for t in T], axis=0); i = int(S.argmax()); return (i + 6) / 1000 - um, S[i]
def wechsel(x, t, von, nach, um=0.2):
    """Abstand (s) zwischen t und dem Augenblick, in dem ein gebundener Ton den vorigen ablöst: Da wird nichts lauter, nur die Höhe ändert sich (von, nach: MIDI)"""
    n, a = 2048, int((t - um) * SR); w = np.hanning(n); k = np.arange(n); A = np.array([[sum(abs(np.dot(x[a + i:a + i + n] * w, np.exp(-2j * np.pi * h * 440 * 2 ** ((m - 69) / 12) * k / SR))) for h in (1, 2)) for m in (von, nach)] for i in range(0, int(2 * um * SR) - n, 44)]); i = int(np.argmax(A[:, 1] > A[:, 0])); return i * 44 / SR + n / 2 / SR - um, 20 * np.log10(A[-1, 1] / A[-1, 0])
def sitz(x, y, t, l=0.5, um=0.1):
    """Um wie viel später der Mitschnitt x in der fertigen Mischung y liegt (s), und wie gut er dort passt (0…1)"""
    a, n, u = max(0, int((t - 0.03) * SR)), int(l * SR), int(um * SR); s = lfilter([1, -0.97], [1], x[a:a + n]); v = min(a, u); m = lfilter([1, -0.97], [1], y[a - v:a + n + u]); c = correlate(m, s, 'valid'); e = np.sqrt(np.convolve(m ** 2, np.ones(n), 'valid') * (s ** 2).sum() + 1e-20); q = c / e; i = int(q.argmax()); return (i - v) / SR, q[i]

def main(schnitte, o):
    Z = json.load(open(f'{o}/zeiten.json')); X = {k: mp3(f'{o}/auftakt-{k}.mp3') for k in ('a', 'b', 'kurz')}; S = {k: lies(f'{schnitte}/{k}-schnitte.wav')[0].mean(1) for k in X}; A, B, K = Z['a'], Z['b'], Z['kurz']; gut = True
    G = [('a', 'Herzschlag', A['herz'][:7]), ('a', 'Tropfen', A['tropfen']), ('b', 'Aufgehen', [B['auf']]), ('b', 'Steine', [s[0] for s in B['steine']]), ('b', 'Durchflug', [B['durch']]), ('b', 'Landung', [B['landung']]), ('kurz', 'Aufgehen', [K['auf']]), ('kurz', 'Landung', [K['landung']], (74, 78))]
    for k, was, T, *ton in G:
        d, q = wechsel(S[k], T[0], *ton[0]) if ton else beginn(S[k], T); P = [sitz(S[k], X[k].mean(1), t) for t in T]; l = 1000 * max((p[0] for p in P), key=abs); d *= 1000; ok = abs(d) + abs(l) <= ERLAUBT and q > 6 and min(p[1] for p in P) > 0.03; gut &= ok
        print(f"{'  ' if ok else '! '}{k:5}{was:11}{len(T):3}×  Ton {d:+3.0f} ms neben dem Bild, in der MP3 um {l:+.1f} ms verschoben   ({'der neue Ton' if ton else 'der Anstieg'} hebt sich um {q:.0f} dB ab; Übereinstimmung mit der MP3 mindestens {min(p[1] for p in P):.2f})")
    for k, (von, bis) in (('a', A['schleife']), ('b', B['schleife'])):
        # Nach dem Sprung erwartet man das, was hinter dem Schleifenende steht. Es muss dasselbe sein wie hinter dem Anfang
        x = X[k]; a, b = int(von * SR), int(bis * SR); n = min(int(0.4 * SR), len(x) - b); r = float(np.corrcoef(x[a:a + n].ravel(), x[b:b + n].ravel())[0, 1]); ok = r > 0.98; gut &= ok; print(f"{'  ' if ok else '! '}{k:5}Schleife   {von}–{bis} s: hinter der Naht zu {100 * r:.2f} % dasselbe ({n / SR:.2f} s verglichen)")
    for k, x in X.items(): print(f"  {k:5}{lufs(x, SR):6.1f} LUFS, Spitze {20 * np.log10(np.abs(x).max()):.1f} dBFS, {dauer(f'{o}/auftakt-{k}.mp3'):.2f} s")
    return 0 if gut else 1
if __name__ == '__main__': sys.exit(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../app/assets/library/auftakt')))
