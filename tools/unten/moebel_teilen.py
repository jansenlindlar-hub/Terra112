"""Zerlegt die drei Blätter mit den Möbelbildern der Unterwelt in Einzelbilder (app/assets/library/unten/moebel/c-00.webp …).

Die ganzen Blätter belegen ausgepackt 81 MB auf einmal, zu viel für ein Telefon, das gerade eine Höhle baut. vorrat.js lädt darum die Einzelbilder;
die Blätter bleiben als Ersatz. Nach packen.py aufrufen und in manifest.json bei „moebel“ meta.teile auf 1 setzen. Braucht Pillow mit WebP."""
import os
from PIL import Image
ORT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'app', 'assets', 'library', 'unten'); SPALTEN, LAGEN = 6, 32
os.makedirs(f'{ORT}/moebel', exist_ok=True); summe = 0
for q, guete in (('c', 90), ('f', 92), ('h', 90)):
    blatt = Image.open(f'{ORT}/moebel-{q}.webp'); blatt.load(); w = blatt.size[0] // SPALTEN
    for i in range(LAGEN):
        x, y = (i % SPALTEN) * w, (i // SPALTEN) * w; ziel = f'{ORT}/moebel/{q}-{i:02d}.webp'; blatt.crop((x, y, x + w, y + w)).save(ziel, 'WEBP', quality=guete, method=6); summe += os.path.getsize(ziel)
print(LAGEN * 3, 'Bilder,', round(summe / 1024), 'kB')
