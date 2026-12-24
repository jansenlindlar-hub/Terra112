# Nova (human-f4): Figur nach Vorlage, Kleidung als Schalen

Dieser Ordner baut „Nova“ – ohne Bildschirm, nur mit Python (`bpy`, `numpy`, `scipy`, `opencv-python`, `cairocffi`) und einem C-Compiler.
Die Figur ist erfunden und erwachsen; sie folgt einer Entwurfsvorlage (Kleidung, Farben, Tattoos, Frisur), bildet aber keine echte Person ab.

1. **Körper** – `MPFB_SRC=<mpfb2>/src/mpfb python3 -I ../mh_build.py nova.json <roh>` (leichtes Modell: `nova-lite.json`).
   MakeHuman liefert Grundnetz, Haut, Augen, Wimpern, Brauen und die Stiefelform (alles CC0); `subdiv: 1` verfeinert einmal.
2. **Rasterer** – `gcc -O3 -march=native -shared -fPIC raster.c -o raster.so` (malt Texturen über Positionskarten im UV-Raum).
3. **Figur** – `python3 -I nova.py <roh> app/assets/library/avatar/human-f1/model.glb <ausgabe> human-f4`
   (`SZ=1024` für das leichte Modell). Der Ablauf:
   - `skel.py` – Biped-Skelett der TERRA-Figuren übernehmen (81 Knochen), Gelenke an die neue Figur rücken, GLB schreiben.
   - `mesh.py` – Netz entlang der Nulllinien von Skalarfeldern schneiden (Säume liegen exakt, nicht an Kanten des Netzes),
     Flächen Bereichen zuordnen und je Bereich als Schale nach außen setzen (Stoffdicke, Kanten). Haut unter Kleidung entfällt.
   - `nova.py` – die Felder: Top, Leggings, Gürtel, Knieschoner, Handschuhe, Stulpen, Halsband, Kappe mit Öffnung, Haaransatz.
   - `nova_paint.py` – Texturen aus der 3D-Lage jedes Bildpunkts: Tarnmuster (Rauschen in drei Stufen), Paspeln, Nähte, Tattoos
     (mit cairo gezeichnet und um die Arme gelegt), Haut, Make-up, Gebrauchsspuren (ausgeblichen, abgerieben, Risse mit Fäden).
   - `nova_hair.py` – Haar unter der Kappe, Pferdeschwanz aus Haarkarten mit dichtem Kern, Nacken- und Ohrsträhnen, Wimpern.
   - `nova_gear.py` – Stiefel, Augen, Schnalle, Anhänger, Creolen, Schirm der Kappe; Sonnenbrille als eigener Platz `glass`.
4. **Eintragen** – `python3 -I ../install.py <ausgabe> <projekt> human-f4 nova.info.json`, danach `node tools/assets/index.mjs`
   und `node tools/make-shell.mjs`.

Stellschrauben stehen in `nova.json` (Körperform, `pack`, `worn`, `rips_legs`, `lens_tint`, `lens_alpha`, `visor_len` …).
Material-Plätze im Modell: `body`, `head`, `hair`, `gear`, `glass` – siehe docs/avatar.md.
