# TERRA 7 – Änderungsübersicht und Prüfbericht

Stand: 23. Dezember 2026. Grundlage: TERRA 6 (unverändert erhalten). Geprüft wurde im Simulator
(Headless-Chrome mit Software-WebGL, 390 × 844, Touch-Emulation, Zürich-Paket). **Kein Test auf einem echten Gerät,
der Ton wurde nie gehört.** Nichts wurde hochgeladen oder veröffentlicht.

## Kurz

Auf Augenhöhe sieht TERRA deutlich anders aus: Dinge werfen scharfe Schatten und stehen auf dem Boden, Schatten sind
nicht mehr blau, Fenster haben Rahmen, Vorhänge und Tiefe, Läden sind erleuchtet, dichte Stadt ist gepflastert, das Ufer
hat eine Kaikante. Der Ton hat Richtung, Hall und Aufnahmen echter Orte. Bei Nacht und im Regen ist der Unterschied
klein. Das Ziel „GTA 6“ ist nicht erreicht und auf diesem Weg nicht erreichbar: Häuser bleiben Quader mit Dach.

Bilder: [vergleich-1](bilder-7/vergleich-1.jpg), [vergleich-2](bilder-7/vergleich-2.jpg),
[Baustile](bilder-7/baustile-nordamerika-ostasien.jpg), [Fassadenbilder](bilder-7/fassadenbilder.jpg).

## Was geändert wurde

| Datei | Änderung |
| --- | --- |
| `app/src/render/engine.js` | zweites Richtungslicht ohne Leuchtkraft für die enge Schattenkarte; Schattenkameras gemeinsam; Karten im Wechsel aktualisiert |
| `app/src/render/atmosphere.js` | Lichtschleife mit zwei Schattenkarten (`LIGHTS_NEAR`); Streulicht entsättigt (`uAmbSat`); `uBounce`, `uRain`, `uNearSh` |
| `app/src/render/sky.js`, `app/src/world/environment.js` | Umgebungsbild: unter dem Horizont das Rückstrahllicht des Bodens statt dunklem Dunst |
| `app/src/core/quality.js` | `nearShadows`, `facade` je Stufe; Telefon-„Hoch“ mit Kontaktschatten; neuere iPhones starten auf „Hoch“ |
| `app/src/render/materials/facade-library.js` (neu) | lädt 20 Fassadenbilder in zwei Textur-Arrays |
| `app/src/render/materials/structures.js` | Fenster, Vorhänge, Türen aus der Bibliothek; Tageslicht im Raum; Läden erleuchtet; Spiegelung der Gegenseite; dunkle Wände nicht mehr schwarz |
| `app/src/render/materials/city-library.js` | Ladehelfer exportiert |
| `app/src/data/build/styles.js` | Fenster- und Türarten je Weltregion (`FACADE`); Prüfhilfe `forceStyle` |
| `app/src/data/build/structures.js` | Tore von Hallen als eigene Variante; Dachuntersicht heller |
| `app/src/data/build/ground.js` | Dichte der Bebauung → befestigter Boden |
| `app/src/render/materials/ground.js` | Kaikante, Kiesgrund im flachen Wasser, kräftigere Himmelsspiegelung auf Wasser, weniger auf trockenem Boden, Pfützen, Regenringe |
| `app/src/audio/library.js`, `reverb.js`, `ambience.js` (neu) | Klangbibliothek, Hall nach Umgebung, Klang des Ortes |
| `app/src/audio/soundscape.js`, `spatial.js` | Hörer an der Kamera, HRTF, Hallanteile, Wasser aus der Aufnahme, Pegelmesser |
| `app/src/app.js`, `world/tile-manager.js`, `data/tile-builder.js` | Nahschatten-Lage, Zustand für den Ton, `?style=` bis in den Worker |
| `app/src/ui/menu.js`, `app/src/config.js` | „Über TERRA“ zeigt Fassung 0.7.0, Stufe und Nahschatten |
| `app/assets/library/facade/` (neu) | 20 Einträge, 1,1 MB |
| `app/assets/library/sound/` (neu) | 20 Einträge, 2,8 MB |
| `tools/assets/scripts/facade-bake.py`, `sound-pack.py` (neu) | bauen die beiden Bereiche aus den Quellen |
| `tools/test/klang-check.py` (neu) | Tonprüfung |
| `tools/make-shell.mjs`, `app/sw-files.js` | Fassadenbilder gehören zum Offline-Start; Liste neu erzeugt |
| `README.md`, `docs/` | Grundsatz „jeder Ort der Erde“, Fassung 7, `klang.md`, dieser Bericht, Quellen |

## Vergleich an sechs Stellen

Telefon-Stufe „Hoch“, Pixelverhältnis 2, feste Uhr (21. Juni), gestelltes Wetter, fester Zufall – dieselben Ansichten
wie in Fassung 6.

| Ansicht | Befund |
| --- | --- |
| Kai am Abend | **deutlich:** Pflaster statt Kies, Kaikante, Schatten der Figur und der Häuser, Wasser spiegelt den Himmel |
| Café aus der Nähe | **deutlich:** Fenster mit Rahmen und Store, Laden mit Regalen und Licht statt schwarzer Löcher, Pflaster grau statt blau, helle Dachuntersicht |
| Gasse am Morgen | **deutlich:** Fensterläden und Jalousien, Schaufenster, neutrale Wandfarben; das Pflaster im Schatten bleibt kühl |
| Haltestelle im Regen | **gering:** Fenster mit Vorhang und dunklem Rahmen, weniger Blaustich. Der nasse Boden glänzt aus diesem steilen Blickwinkel weiterhin kaum |
| Wohnviertel bei Nacht | **fast keiner:** Fensterlicht mit Vorhängen aus der Nähe (Rauchtest-Bild), aus der Ferne wie bisher |
| 120 m über Dächern und See | **gering:** dichte Bebauung gepflastert statt grün gefleckt; Ufer mit Flachwasser |

Baustile über `?style=`: Nordamerika (Ziegel, Schiebefenster, Jalousien, Flachdächer) und Ostasien (Beton, Fliesen,
schmale Profile) an Gasse und Café gesehen. Zwölf weitere Stile sind nicht einzeln angesehen worden.

## Messwerte (Simulator, Telefon-Stufe „Hoch“, 390 × 844, Pixelverhältnis 1)

| Ort | Zeichenaufrufe 6 → 7 | Dreiecke je Bild 6 → 7 | Bildzeit 6 → 7 | Texturen 6 → 7 |
| --- | --- | --- | --- | --- |
| Limmatquai | 87 → 88 | 944 772 → 1 012 738 | 401 → 453 ms | 138 → 137 |
| Café Nägelihof | 83 → 86 | 1 010 935 → 1 069 647 | 512 → 576 ms | 138 → 137 |
| Gasse | 91 → 86 | 1 110 283 → 1 163 332 | 566 → 592 ms | 146 → 137 |

Die Dreiecke je Bild steigen um 5 bis 7 % (die enge Schattenkarte wird im Wechsel mit der weiten gezeichnet), die
Bildzeit um 5 bis 13 % – darin steckt auch die Umgebungsverdeckung, die auf dieser Stufe neu ist. Die Bildzeit stammt
von einem Rechner ohne Grafikkarte und sagt über ein Telefon nichts. Grafikspeicher zusätzlich (gerechnet, nicht
gemessen): Fassadenbilder 56 MB bei 512 Punkten (14 MB bei 256), enge Schattenkarte 16 MB bei 2048 Punkten.
**Das Ziel von 30 Bildern je Sekunde auf dem iPhone 13 ist nicht belegt.**

## Testergebnisse

| Prüfung | Ergebnis |
| --- | --- |
| Stufen „Sparsam“, „Ausgewogen“, Telefon-„Hoch“ | Tag und Nacht ohne Shader-Fehler; auf „Sparsam“ ohne Bibliotheken, Innenräume trotzdem heller |
| Rauchtest (`smoke.py`, Telefon-„Hoch“) | Tag, Nacht, Kosmos ohne Fehler |
| Offline-Start (`offline-start.py`, aus dem ausgepackten ZIP) | zweimal mit Netz geladen, Netz getrennt, neu geladen → Welt steht, 9 Kacheln, Ausstattung da, 0 Seitenfehler; Hülle 261 Dateien (vorher 175: dazu die Fassadenbilder und die neuen Module) |
| Ton der Fassung 6 (`sound-check.py`) | gleiche Werte wie vorher: Wasser rechts +0,46 → links −0,56; Geschirr voraus 0,03 → links −0,78; Tram 45 m → 4 m: Pegel 0,032 → 0,174, danach leiser; Glocke 1×; 16 Schrittklänge. Untergrund am Ufer jetzt „Pflaster“ statt „Gras“ (Folge der Regel für dichte Bebauung) |
| Klang des Ortes (`klang-check.py`) | 20 von 20 Aufnahmen geladen und entpackt; Raum: Gasse → Straße, Kai → Straße, Wald → Wald, 150 m hoch → frei |
| … Einzelklänge in 120 gerechneten Sekunden | Wald 5:30 Uhr: 45 Vögel · Wald, Sommernacht: keine, Grillen an · Gasse mittags: keine · Regen und Gewitter: keine · volle Stunde in der Gasse: 3 Glockenklänge |
| … Pegel am Ausgang (Effektivwert / Spitze) | Gasse mittags −31,7 / −17,9 dB · Regen −28,2 / −9,7 · Sommernacht im Wald −37,2 / −23,9 · Gewitter im Wald −24,3 / −7,4 · Flug mit 40 m/s −22,6 / −10,8; keine Übersteuerung |

## Was wie geprüft ist

- **Im Simulator gesehen:** alles in den Tabellen oben.
- **Nur im Code:** Schnee auf der Kaikante, Regenringe in Bewegung (Standbilder zeigen sie kaum), Übergang der engen
  Schattenkarte in die weite während der Bewegung, Wechsel der Hallräume beim Gehen, Glocken beim echten Lauf der Uhr,
  das Verhalten bei fehlender Klang- oder Fassadenbibliothek, die Erkennung neuerer iPhones.
- **Gar nicht:** echte Geräte; Ton aus Lautsprecher oder Kopfhörer; ob die nach Messwerten gewählten Aufnahmen passen;
  Safari auf iOS (WebP in `createImageBitmap`, MP3 in `decodeAudioData`, HRTF – alle laut Dokumentation der Browser
  vorhanden, hier nicht gelaufen); Orte außerhalb des Zürich-Pakets; Winter; Stufe „Hoch“ am Schreibtisch.

## Bekannte Schwächen

- Die Kaikante folgt der Uferlinie der Karte in rund 1 m Auflösung und wirkt aus der Nähe stellenweise breit und rund.
- Läden zeigen Regale, aber keine Auslage; alle Ladeninnenräume sind gleich gebaut.
- Fenster sind auf das Raster der Fassade gestreckt: sehr breite oder sehr schmale Öffnungen verzerren den Rahmen.
- Nasser Boden glänzt nur aus flachem Blickwinkel; Lichter spiegeln sich nicht in Pfützen.
- Nachts ändert sich wenig; Laternenlicht fällt wie bisher als gemalter Kegel auf den Boden.
- Die Glocke hat keinen Turm im Bild; Vögel sitzen an zufälligen Stellen, nicht in den Bäumen der Karte.

## Nicht umgesetzt – und warum

- **Fotos einzelner Fenster, Türen, Läden, Schilder in großer Zahl.** Diese Arbeitsumgebung erreicht nur GitHub und die
  Paketverzeichnisse. Die freien Fotoquellen (OpenGameArt, ambientCG, Poly Haven, Texturbibliothek des OSM-Wikis) sind
  gesperrt; über GitHub war nur das zu holen, was jetzt drin ist. Mit freigegebenen Adressen kann die Bibliothek um
  Hunderte echter Bauteilfotos wachsen – die Anbindung dafür steht (`FACADE_LAYER`, `facade-bake.py`).
- **Andere Orte als Prüfstück.** Die Kartenserver (`tiles.openfreemap.org`, Relief bei `s3.amazonaws.com`) sind von hier
  nicht erreichbar. Gesehen wurden andere Baustile, nicht andere Städte.
- **Modellierte Fassadenteile** (Erker, Balkone mit Geländer, Gesimse als Geometrie), **Spiegelungen der wirklichen
  Szene**, **Straßenbäume, Hydranten, Strommasten nach Weltregion**, **Verkehrslärm und Stimmen als Aufnahme** – nicht
  begonnen.
