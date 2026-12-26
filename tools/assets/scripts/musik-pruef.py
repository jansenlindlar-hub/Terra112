#!/usr/bin/env python3
"""Die gepackten Instrumente nachmessen (app/assets/library/musik): Klingt jeder Ton so laut, so hoch und so ruhig, wie das Manifest sagt?

Aufruf:  python3 tools/assets/scripts/musik-pruef.py [Kennung …] [-l]          -l: jeder Ton eine Zeile. Braucht ffmpeg, numpy, scipy

Jeder Ton wird einzeln ausgepackt, genau wie in der App, und dann gemessen:
  laut       lauteste 400 ms nach BS.1770, mit dem Ausgleich aus dem Manifest. Soll: −23 LUFS; tiefe Töne unter 48 sind mit Absicht leiser
  Stimmung   Abweichung der Grundschwingung von der Tonhöhe im Manifest, in Hundertsteln eines Halbtons; bei Pauken und Röhrenglocken die
             des gehörten Schlagtons, der sich erst aus der Reihe der Teiltöne ergibt
  Naht       Drei Runden der Schleife hintereinander: Wie weit ragt an der Naht heraus, was über dem sechsten Teilton liegt? (dB über
             dem 99. Hundertstel des übrigen Klangs). Unter 3 dB hört man keinen Knacks
  Woge       Wie stark schwankt die Lautheit innerhalb der Schleife (dB)? Tremolo, Chor und Glas dürfen das

Endet mit 1, wenn etwas aus dem Rahmen fällt. Sagt nichts darüber, ob ein Instrument schön klingt.
"""
import json, os, subprocess, sys, warnings
import numpy as np
from scipy import signal

warnings.filterwarnings('ignore')
B = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../app/assets/library/musik'))
LANG, NUR = '-l' in sys.argv, set(sys.argv[1:]) - {'-l'}
FREI = {'glas': 12, 'glockenspiel': 12, 'handglocken': 25, 'roehren': 25, 'chor': 12, 'choru': 12, 'tremolo': 12, 'wirbel': 35, 'pauken': 20, 'marimba': 15, 'celesta': 12, 'spiccato': 25, 'pizzicato': 25, 'psalter': 12, 'laute': 15, 'baesse': 12, 'tropfen': 40}   # erlaubte Verstimmung, wo der Ton schwebt oder nur kurz klingt; sonst 8

REIHEN = {'pauken': (1, 1.5, 1.98, 2.44), 'wirbel': (1, 1.5, 1.98, 2.44), 'roehren': (2, 2.97, 4.08, 5.33), 'tropfen': (1,)}          # Teiltöne im Verhältnis zum gehörten Schlagton

def gewichtet(x, sr):
    k = np.tan(np.pi * 1681.974450955533 / sr); vh = 10 ** (3.999843853973347 / 20); vb = vh ** 0.4996667741545416; q = 0.7071752369554196; a = 1 + k / q + k * k
    x = signal.lfilter([(vh + vb * k / q + k * k) / a, 2 * (k * k - vh) / a, (vh - vb * k / q + k * k) / a], [1, 2 * (k * k - 1) / a, (1 - k / q + k * k) / a], x, axis=0)
    k = np.tan(np.pi * 38.13547087602444 / sr); q = 0.5003270373238773; a = 1 + k / q + k * k; return signal.lfilter([1 / a, -2 / a, 1 / a], [1, 2 * (k * k - 1) / a, (1 - k / q + k * k) / a], x, axis=0)


def laut(x, sr):
    """Lauteste 400 ms (LUFS). Ein Kanal zählt wie zwei gleiche"""
    y = gewichtet(np.repeat(x, 2, 1) if x.shape[1] == 1 else x, sr) ** 2; h = int(sr * 0.1); n = len(y) // h
    if n < 1: return -0.691 + 10 * np.log10(y.sum() / (sr * 0.4) + 1e-12)
    s = np.concatenate([y[:n * h].reshape(n, h, -1).sum((1, 2)), np.zeros(4)]); return -0.691 + 10 * np.log10(np.convolve(s, np.ones(4), 'valid').max() / (4 * h) + 1e-12)


def grundton(x, sr, um):
    """Grundschwingung (Hz) nahe um: YIN, Mittel über den Ton; nan, wenn sich keine findet"""
    m = x.mean(1); lo, hi = um * 2 ** (-1.6 / 12), um * 2 ** (1.6 / 12); w = int(sr * max(0.04, 3.2 / lo)); t1, t0 = int(sr / lo) + 2, max(2, int(sr / hi)); f = []
    for i in range(0, len(m) - w - t1, int(sr * 0.02)):
        a = m[i:i + w + t1]; e = (a[:w] ** 2).sum()
        if e < 1e-9: continue
        n = 1 << int(np.ceil(np.log2(2 * w + t1))); r = np.fft.irfft(np.conj(np.fft.rfft(a[:w], n)) * np.fft.rfft(a, n), n)[:t1 + 1]; c = np.concatenate([[0], np.cumsum(a ** 2)]); d = e + c[w:w + t1 + 1] - c[:t1 + 1] - 2 * r; d[0] = 0; g = np.ones(t1 + 1); g[1:] = d[1:] * np.arange(1, t1 + 1) / np.maximum(np.cumsum(d[1:]), 1e-12)
        k = int(np.argmin(g[t0:t1])) + t0; b = d[k - 1] - 2 * d[k] + d[k + 1] if 1 < k < t1 else 0
        if g[k] < 0.5: f.append(sr / (k + (np.clip(0.5 * (d[k - 1] - d[k + 1]) / b, -1, 1) if b else 0)))
    return float(np.median(f)) if len(f) > 3 else float('nan')


def schlagton(x, sr, um, reihe):
    """Wo eine Pauke oder Röhrenglocke zu stehen scheint: Kein Teilton allein ist ihr Ton, erst ihre Reihe zusammen. Sucht die Lage, in der die Reihe am besten passt"""
    n = 1 << 18; s = np.abs(np.fft.rfft(x.mean(1) * np.hanning(len(x)), n)) ** 2; f = np.fft.rfftfreq(n, 1 / sr); l = 10 * np.log10(np.convolve(s, np.ones(9) / 9, 'same') + 1e-12); l -= l.max(); c = um * 2 ** (np.arange(-250, 251, 2) / 1200); z = np.zeros(len(c))
    for r, w in zip(reihe, (1, 1, 0.8, 0.5)):
        for q, g in ((r * 0.985, 0.5), (r, 1), (r * 1.015, 0.5)): z += w * g * np.maximum(0, 24 + np.interp(c * q, f, l))
    return float(c[np.argmax(z)])


def naht(x, sr, a, b, hz):
    """(dB, um die der Übergang herausragt, dB, um die die Schleife wogt)"""
    a, b = int(round(a * sr)), int(round(b * sr)); y = np.concatenate([x[:b], x[a:b], x[a:b]]).mean(1); h = signal.sosfiltfilt(signal.butter(4, min(0.84, 12 * hz / sr), 'high', output='sos'), y); w = max(1, int(0.003 * sr)); e = np.sqrt(np.convolve(h ** 2, np.ones(w) / w, 'same')); q = int(0.25 * sr); u = np.sqrt(np.convolve(y ** 2, np.ones(q) / q, 'valid'))[a:]
    return 20 * np.log10(max(e[b - w:b + w].max(), e[2 * b - a - w:2 * b - a + w].max()) / np.percentile(e[a:], 99) + 1e-9), 20 * np.log10(u.max() / u.min())


def main():
    schlecht = []; M = json.load(open(os.path.join(B, 'manifest.json')))
    for it in M['items']:
        k, me = it['id'], it['meta']
        if NUR and k not in NUR: continue
        D = open(os.path.join(B, it['files']['audio']['path']), 'rb').read(); Z = []
        for j, (m, o, n, dauer, ein, a, b, g) in enumerate(me['toene']):
            r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'mp3', '-i', 'pipe:0', '-f', 'f32le', '-ac', str(me['k']), '-ar', str(me['sr']), '-'], input=D[o:o + n], capture_output=True).stdout; x = np.frombuffer(r, '<f4').reshape(-1, me['k']).astype(float); sr = me['sr']; name = me['namen'][j] if me.get('namen') else f'{m:.2f}'
            if len(x) < dauer * sr - 2: schlecht.append(f'{k} {name}: nur {len(x) / sr:.3f} s statt {dauer}'); continue
            l = laut(x[:int(4.5 * sr)], sr) + g; ct = float('nan'); na = wo = 0.0; hz = 440 * 2 ** ((m - 69) / 12)
            if k in REIHEN: ct = 1200 * np.log2(schlagton(x[int((ein + (0.1 if len(REIHEN[k]) > 1 else 0)) * sr):int((ein + 2.4) * sr)], sr, hz, REIHEN[k]) / hz)
            elif m > 0: f = grundton(x[int((ein + 0.25) * sr):int((ein + 2.2) * sr)] if dauer > 1.2 else x[int((ein + 0.03) * sr):], sr, hz); ct = 1200 * np.log2(f / hz) if f == f else ct
            if b: na, wo = naht(x, sr, a, b, hz if m > 0 else 200)
            Z.append((l, ct, na, wo)); soll = -23 - (0.32 * max(0, 48 - m) if m > 0 else 0)
            if not (-6 if m == 0 else -1.6) < l - soll < 1.6: schlecht.append(f'{k} {name}: {l:.1f} LUFS statt {soll:.1f}')
            if ct == ct and abs(ct) > FREI.get(k, 8): schlecht.append(f'{k} {name}: {ct:+.0f} Hundertstel verstimmt')
            if na > 3: schlecht.append(f'{k} {name}: Naht {na:.1f} dB')
            if LANG: print(f'    {name:10} {l:6.1f} LUFS  {ct:+6.1f} ct  Naht {na:5.1f} dB  Woge {wo:4.1f} dB  Einsatz {ein:.3f} s')
        Z = np.array(Z); print(f'{k:13} {len(Z):3} Töne  laut {Z[:, 0].min():6.1f} … {Z[:, 0].max():6.1f} LUFS  Stimmung {np.nanmin(Z[:, 1]) if np.isfinite(Z[:, 1]).any() else 0:+5.1f} … {np.nanmax(Z[:, 1]) if np.isfinite(Z[:, 1]).any() else 0:+5.1f} ct  Naht höchstens {Z[:, 2].max():5.1f} dB  Woge {Z[:, 3].max():4.1f} dB')
    print('\n'.join(schlecht) if schlecht else 'Alles im Rahmen.'); return 1 if schlecht else 0


if __name__ == '__main__': sys.exit(main())
