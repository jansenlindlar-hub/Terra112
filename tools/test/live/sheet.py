#!/usr/bin/env python3
"""Kontaktbogen: mehrere Bilder nebeneinander (spart beim Ansehen).  python3 live/sheet.py aus.jpg bild1.jpg bild2.jpg … [--cols N] [--scale 0.6]"""
import sys
from PIL import Image
args = sys.argv[1:]
cols = int(args[args.index('--cols') + 1]) if '--cols' in args else 4
scale = float(args[args.index('--scale') + 1]) if '--scale' in args else 0.62
files = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or args[i - 1] not in ('--cols', '--scale'))]
out, files = files[0], files[1:]
imgs = [Image.open(f).convert('RGB') for f in files]
imgs = [im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS) for im in imgs]
w, h = max(i.width for i in imgs), max(i.height for i in imgs)
rows = (len(imgs) + cols - 1) // cols
sheet = Image.new('RGB', (min(cols, len(imgs)) * (w + 4) - 4, rows * (h + 4) - 4), (30, 30, 30))
for k, im in enumerate(imgs): sheet.paste(im, ((k % cols) * (w + 4), (k // cols) * (h + 4)))
sheet.save(out, quality=88)
print(out, sheet.size)
