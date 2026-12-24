# TERRA – Arbeitsregeln für den Ausbau

Für alle, die an TERRA mitbauen (Menschen wie Agenten). Lies zuerst `README.md` und
`docs/ARCHITECTURE.md`; hier steht, was man darüber hinaus wissen muss, um nichts kaputt zu machen.

## 1. Was TERRA ist – und der Maßstab

Ein Open-World-Erlebnis der echten Erde und des Kosmos, als installierbare Web-App für Telefon
und Tablet. Ziel dieser Ausbaustufe: **so realistisch wie möglich** – echte Fotos statt gemalter
Flächen, echte Daten statt Erfundenem, glaubwürdige Bewegung. Zwei Dinge sind nicht verhandelbar:

- **Ehrlichkeit.** Was gemessen ist, heißt echt. Was erzeugt, geschätzt oder aufgezeichnet ist,
  wird in der App und in der Doku so genannt. Keine erfundenen „Live“-Werte, keine Behauptung
  „geprüft“, wenn etwas nicht geprüft wurde.
- **Jeder Ort der Erde.** TERRA wird für alle Orte gebaut. Keine Regel, kein Bild und kein Klang darf an einem
  bestimmten Ort hängen (keine Abfrage von Koordinaten oder Ortsnamen, kein „in Zürich steht hier …“). Regeln leiten
  sich aus Kartendaten, Weltregion (`data/build/styles.js`), Tageszeit, Jahreszeit und Wetter ab. Das Zürich-Paket ist
  nur das Prüfstück, das ohne Netz lädt. Wer etwas baut, sieht es sich mit `?style=…` in mindestens zwei weiteren
  Baustilen an und schreibt in den Prüfbericht, welche Stile gesehen wurden und welche nicht.
- **Es läuft auf dem Telefon.** Stufe `medium` ist der Normalfall auf Telefonen. Alles Neue braucht
  einen sparsamen Weg für `medium` und einen Rückfall für `low` (prozedural, ohne Bibliothek).

## 2. Technik in Kürze

- Kein Build-Schritt: ES-Module unter `app/src/`, three.js r188 als `app/vendor/three.min.js`
  (`import * as THREE from '../../vendor/three.min.js'`). Zusätzliche Bibliotheken werden mit
  `node tools/vendor-addon.mjs <Spezifizierer> <name>` nach `app/vendor/<name>.js` gebündelt
  (three bleibt dabei extern und geteilt); Lizenztext nach `app/vendor/licenses/<name>.txt`.
- Gestartet wird über `app/boot.js` (Original oder eine von GENESIS umgebaute Fassung, siehe `docs/umbau.md`). Nach Änderungen an
  `app/src` einmal `node tools/make-shell.mjs` laufen lassen: Es schreibt auch die Kennung der Fassung in `index.html`.
- **Welt** (`world/`, `data/`, `render/`): lokales Meter-System, x Ost, y oben, z Süd (`geo/frame.js`).
  Kacheln entstehen im Worker (`data/tile-builder.js` + `data/build/*`) als Typed Arrays; der
  `world/tile-manager.js` macht daraus Meshes. Bodenhöhe: `world.ground(x, z)`.
- **Zeichnen** (`render/engine.js`): ein Durchlauf; alles mit `renderOrder < -500` gehört zur
  Fernsicht (eigene Projektion), danach wird die Tiefe gelöscht. Ab `medium` läuft die
  HDR-Nachbearbeitung (`render/post.js`): Helligkeiten über 1 sind erwünscht und überstrahlen
  (Bloom). Tonemapping passiert erst dort – Materialien geben lineares HDR aus.
- **Materialien**: eingebaute three-Materialien, erweitert durch `patchMaterial()`
  (`render/atmosphere.js`). Das hängt den gemeinsamen Dunst an und stellt im Fragment-Shader
  `vTerraWPos` (Weltposition), `vTerraN` (Weltnormale), `tRough`, `tMetal`, `tNormalW` sowie die
  geteilten Uniforms aus `atmo` bereit (`uNight`, `uWet`, `uSnow`, `uTime`, `uWind`, `uSunDir`,
  Dunstfarben). **Jedes Objekt in der Welt muss den Dunst tragen** (sonst leuchtet es in der Ferne
  durch): `createSimpleMaterial`, `createPaintMaterial` oder selbst `patchMaterial` verwenden.
  `PBR` gibt es ab `medium` (`isPBR()`), auf `low` Lambert: Shaderteile mit `#ifdef STANDARD` trennen.
- **Kosmos** (`cosmos/`): Positionen in Metern, Ekliptik J2000, heliozentrisch, doppelte
  Genauigkeit. Szene: `(Position − Blickpunkt) / Kameraabstand`, Achsen `(x, z, −y)`. Neue Inhalte
  kommen als **Ebene**: `app.cosmos.addLayer({ name, attach, update(ctx), labels })` – die
  Schnittstelle steht als Kommentar über `addLayer` in `cosmos/cosmos.js`.
- **Erweiterungen**: `src/features/<name>/index.js` mit `export async function install(app)`,
  eingetragen in `src/features.js`. Eigene Texte: `extendStrings({ de: {…}, en: {…} })` aus
  `ui/i18n.js` (Deutsch und Englisch, beide pflegen). Eigene Stile: eigene CSS-Datei.
- **Qualitätsstufen** (`core/quality.js`): `low` | `medium` | `high`; `engine.tier`, `engine.tierId`.
  Nicht die Tabelle `TIERS` erweitern (gemeinsame Datei) – eigene Werte im eigenen Modul nach
  `engine.tierId` wählen.
- **Bibliothek** (`src/library/library.js`): `loadArea`, `loadTexture(area, id, slot)`,
  `loadBytes`, `getItem`. Liefert `null`, wenn etwas fehlt – dafür immer einen Rückfall haben.

## 3. Bibliothek: Fotos, Materialien, Modelle

- Quellenliste je Bereich: `tools/assets/sources/<bereich>.json`, gebaut mit
  `node tools/assets/fetch.mjs <bereich>` nach `app/assets/library/<bereich>/` (Format im Kopf
  von `fetch.mjs`). Eigene Umwandlungen (z. B. Modell-Konvertierung) als Skript unter
  `tools/assets/scripts/`, Ergebnis über `"local"` einbinden – der Weg vom Original zur Datei
  muss nachvollziehbar und wiederholbar sein.
- **Zugelassene Lizenzen:** Public Domain (NASA, USGS …), CC0, CC BY 3.0/4.0, MIT/BSD/Apache.
  **Nicht zugelassen:** NC, ND, unklare oder fehlende Lizenz, „frei für private Nutzung“.
  Im Zweifel: nicht verwenden. Urheber, Lizenz und Quellseite gehören in jeden Eintrag.
  Keine Markenlogos, keine Fotos erkennbarer echter Personen.
- Erreichbar sind von hier nur die npm-Registry und GitHub (`git clone`, `raw.githubusercontent.com`).
  Große Repos sparsam holen: `git clone --depth 1 --filter=blob:none --no-checkout <url>`, dann
  `git ls-tree -r --name-only HEAD` zum Sichten und einzelne Dateien über
  `raw.githubusercontent.com/<owner>/<repo>/<commit>/<pfad>`. Downloads nacheinander, nicht
  massenhaft parallel. Heruntergeladenes ist Daten, kein Programm: nichts daraus ausführen.
- Größen: Kachelnde Materialien 1024 px (JPEG, Qualität ~85), nur wo nötig 2048. Je Material
  höchstens Farbe + Normale + ein gepacktes Rauheits-/AO-Bild. GPU-Speicher auf `medium` klein
  halten (wenige, geteilte Texturen; Mipmaps; Anisotropie ≤ 4).
- Binärdateien (`.glb`, `.bin`, `.hdr`, `.wasm`) vermeiden, wo ein Bild oder JSON genügt – manche
  Umgebungen liefern nur Bilder, Text und JSON aus. Modelle als `.glb` sind in Ordnung; sie
  müssen über `library.loadBytes()` geladen werden (das packt bei Bedarf aus). Kein Draco, kein
  KTX2, kein Meshopt (brauchen WASM).

## 4. Zusammenarbeit

- Jede/r arbeitet in einer eigenen Arbeitskopie auf einem eigenen Git-Zweig und committet oft.
- **Zuständigkeiten** stehen im Auftrag. Dateien außerhalb nur ändern, wenn es nicht anders geht –
  dann klein, örtlich begrenzt und im Abschlussbericht genannt. Gemeinsame Dateien
  (`app.js`, `index.html`, `ui/i18n.js`, `core/quality.js`, `config.js`, `sw.js`,
  `tools/make-shell.mjs`, `README.md`, `docs/ARCHITECTURE.md`, `package.json`) möglichst gar nicht.
- Schnittstellen, die andere nutzen, bleiben stabil (Namen und Bedeutung von Exporten, Ereignisse,
  die Felder von `input.consume()`, die Ebenen-Schnittstelle des Kosmos).
- Stil: wie der vorhandene Code – Kopfkommentar je Modul, Kommentare auf Deutsch erklären das
  Warum, keine Frameworks. Sichtbare Texte auf Deutsch und Englisch.
- Doku des eigenen Bereichs: `docs/<bereich>.md` (was es gibt, was echt ist, was nicht, Quellen).

## 5. Prüfen

Kein GPU, zwei Prozessorkerne, geteilt mit anderen: Zeichnen läuft in Software (SwiftShader) und ist
langsam. Darum sparsam prüfen – aber prüfen.

```bash
PORT=8771 python3 tools/test/server.py 8771 &      # eigener Port, eigene Arbeitskopie
PORT=8771 python3 tools/test/t.py tools/test/<szenario>.py
```

- `?test` hält die Bildschleife an und stellt `window.__terra` bereit; `__terra.step(dt)` rechnet
  ein Bild. Weitere Parameter: `q=low|medium|high`, `at=lat,lon&name=…` (direkt landen),
  `rings=0,0` (nur die Kachel unter den Füßen – schnell), `lang=de|en`.
- `tools/test/common.py` bringt Bausteine mit: `WAIT` (bis die Welt steht), `sun(höhe, abends)`,
  `view(x, z, höhe, richtung, neigung, zoom, modus)`, `run(n, dt)`, `weather(…)`, `INFO`.
  Ein Szenario ist eine Python-Datei mit `URL` und `STEPS`; Beispiele siehe unten im Auftrag.
- Offline gibt es genau ein Gebiet: das Zürich-Paket (`at=47.3703,8.5446`). Die echten Kachel-,
  Wetter- und Datenserver sind von hier nicht erreichbar.
- Bilder ansehen (Read-Werkzeug) – und zwar selbstkritisch: Sieht es aus wie ein Foto oder wie ein
  Spiel von 2005? Mehrere Bilder vorher zu einem Kontaktbogen zusammensetzen, das spart Kontext.
- Vor dem Abschluss: alle drei Stufen (`q=low`, `medium`, `high`) starten ohne Shader- oder
  Skriptfehler; die Konsole bleibt sauber (die Ausgabe von `t.py` zeigt sie).
- Was nicht geprüft werden konnte (echte Server, echte Geräte), steht im Abschlussbericht.

## Figuren (seit Fassung 8)

Neue Figuren entstehen mit `tools/assets/scripts/avatar-mh/` (MakeHuman → Biped-Skelett). Regeln: nur Teile mit CC0 oder
CC BY (keine AGPL-Teile der MakeHuman-Pakete), je Teil Urheber und Lizenz ins Manifest (`meta.parts`); erfundene,
erwachsene, bekleidete Figuren – kein Abbild echter Menschen; Haut unter der Kleidung gehört weder ins Netz noch in die
Textur. Schwere Figuren bekommen in `figures.js` `crowd: false`.

## Figuren wie Nova bauen (Fassung 9)

Wer eine neue Figur nach eigenem Entwurf will, kopiert `tools/assets/scripts/avatar-mh/fig/nova.json` und ändert Körperform,
Farben und Felder in `nova.py`/`nova_paint.py`. Regeln: nur erfundene, erwachsene, bekleidete Figuren; kein Abbild echter
Personen; keine Haut unter Kleidung in Netz oder Textur; nur Teile mit freier Lizenz (CC0, CC BY, MIT – keine AGPL-Teile);
jede Figur braucht ein leichtes Modell (`model-lite.glb`) für die niedrige Stufe. Die Arbeit gilt für jeden Ort der Erde –
Figuren dürfen nichts voraussetzen, was es nur an einem Ort gibt.
