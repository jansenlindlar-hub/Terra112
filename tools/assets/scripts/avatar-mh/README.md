# Figuren aus MakeHuman auf dem TERRA-Skelett

So entstand „Lia“ (human-f3). Alles läuft ohne Bildschirm; gebraucht werden Python mit `bpy` (Blender als Modul),
`numpy`, `scipy`, `opencv-python` und die Quellen von MPFB2 (github.com/makehumancommunity/mpfb2).

1. **Teile holen** – MakeHuman-Pakete von https://files.makehumancommunity.org/asset_packs/ (`makehuman_system_assets`,
   `skins01`, `hair02`/`hair03`, `shirts03`, `pants03`, `shoes02`) in den Datenordner von MPFB entpacken
   (`…/extensions/.user/user_default/mpfb/data`). Lizenz jedes Teils steht in seiner `.mhclo`/`.mhmat`-Datei –
   AGPL-Teile nicht verwenden.
2. **Figur bauen** – `MPFB_SRC=<mpfb2>/src/mpfb python3 -I mh_build.py lia.json <rohdaten> [--render]`
   erzeugt die Figur (Körperform, Gesicht, Haut, Haar, Kleidung, MakeHuman-Skelett) und schreibt Netze, Gewichte und
   Knochen nach `raw.npz`/`raw.json`. `--render` legt Vorschaubilder dazu.
3. **Auf das Biped setzen** – `python3 -I rerig.py <rohdaten> app/assets/library/avatar/human-f1/model.glb <ausgabe> human-f3`
   übernimmt Namen, Reihenfolge und lokale Achsen der 81 Biped-Knochen, rückt die Gelenke an die Stellen der neuen
   Figur und gleicht die andere Bind-Pose aus (Arme, Beine: kürzeste Drehung; Hände: ganze Lage; Füße: nur um die
   Hochachse, die Sohle bleibt flach; Rumpf, Hals, Kopf: unverändert). Dadurch passen alle Aufnahmen, Flughaltungen,
   der Lidschlag und die Jetpack-Vermessung ohne Änderung. Außerdem: Haut unter der Kleidung entfernen, Hauttextur auf
   das Sichtbare beschränken, Brauen in die Haut malen, Kleidung + Augen und Haar + Wimpern je in einen Atlas legen.
4. **Eintragen** – `python3 -I install.py <ausgabe> <projekt> human-f3 lia.info.json` kopiert die Dateien in die
   Bibliothek und schreibt den Manifest-Eintrag. Danach `figures.js` ergänzen und `node tools/assets/index.mjs`.

Die Figur ist erfunden und erwachsen; sie bildet keine echte Person ab. Neue Varianten: `lia.json` kopieren und
Haut, Haar, Kleidung, Formregler ändern (Namen wie in den MakeHuman-Paketen).


**Nova (human-f4)** entsteht anders: Der Körper kommt ebenfalls aus MakeHuman, aber Kleidung, Kappe, Haar, Texturen und
Zubehör werden gerechnet statt aus Paketen genommen – siehe `fig/README.md`.
