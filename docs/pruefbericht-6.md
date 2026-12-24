# TERRA 6 – Änderungsübersicht und Prüfbericht

Stand: 23. Dezember 2026. Grundlage: TERRA 5 (unverändert erhalten). Geprüft wurde im Simulator
(Headless-Chrome mit Software-WebGL, 390 × 844, Touch-Emulation, Zürich-Paket). **Kein Test auf einem
echten Gerät.** Nichts wurde hochgeladen oder veröffentlicht.

## Kurz

Der Nahbereich ist nicht mehr leer: Vor Lokalen stehen Tische und Stühle, an Haltestellen hängt eine Plakatvitrine
über einer Bank, am Ufer stehen Bänke und Festmacher, ein Teil der Passanten wartet, liest oder schaut aufs Wasser,
und Wasser, Geschirr und Tram sind räumlich zu hören. Das Bild der Vorlage ist damit **nicht** erreicht: Fassaden,
Materialien, Licht und die Landschaft sind unverändert, am Limmatquai fehlen Kaimauer und Bäume, und an der
gewählten Stelle dort ändert sich wenig.

## Was geändert wurde

| Datei | Änderung |
| --- | --- |
| `app/src/data/build/props.js` (neu) | Regeln der Ausstattung im Worker; liefert nur Standorte |
| `app/src/world/props.js` (neu) | 15 Vorlagen als Instanzen um die Kamera, Plakatflächen, Kontaktschatten, Kollisionskreise |
| `app/src/render/posters.js` (neu) | zwölf Plakatmotive, deutsch und englisch (Zeichencode aus dem Begleitpaket übernommen) |
| `app/src/audio/spatial.js` (neu) | Wasser, Geschirr, Tram mit Glocke, Reifen – an Dingen der Welt |
| `app/assets/library/street/` (neu) | `umgebung/model.glb` aus dem Begleitpaket (820 KB), Bibliothekseintrag |
| `app/src/data/build/structures.js` | merkt je Haus die Lage der Tür und die Fensterordnung |
| `app/src/data/build/signs.js` | zwei Hilfsfunktionen exportiert |
| `app/src/data/tile-builder.js` | ruft die Regeln beim ersten Laden und bei der Nachforderung der Details |
| `app/src/world/tile-manager.js`, `world.js` | hält die Standorte je Kachel, legt sie nah an, räumt sie ab; Abfrage des Untergrunds |
| `app/src/world/collision.js` | feste Kleinkörper (`setSolids`, `pushOut`) |
| `app/src/core/quality.js` | eigener Schalter `props` je Stufe (0 / 1 / 1,1 am Telefon „Hoch“ / 1,25) |
| `app/src/life/pedestrians.js` | Stehende an Haltestelle, Plakatwand, Ufer; Ausweichen vor Möbeln |
| `app/src/audio/soundscape.js`, `app.js` | Begrenzer vor dem Ausgang, Schritte nach Untergrund und Nässe, Anbindung des räumlichen Tons |
| `tools/make-shell.mjs`, `app/sw-files.js` | Offline-Liste neu erzeugt; das Modell der Ausstattung gehört zur Hülle |
| `tools/test/` | `vergleich.py`, `props-check.py`, `props-stable.py`, `walk-check.py`, `sound-check.py`, `offline-start.py`, `perf.py`, `find.py` |
| `README.md`, `docs/street.md`, `docs/ARCHITECTURE.md`, `docs/CREDITS.md` | Beschreibung, Grenzen, Quellen |

Version 0.6.0. `TERRA6.zip` hat denselben Aufbau wie `TERRA5.zip` (753 statt 735 Dateien, 67 MB) und wurde nach dem
Auspacken in einem leeren Ordner gestartet und geprüft. Spielstände und Einstellungen: Format unverändert.

## Bestandsaufnahme: Umgebungen, Kameras, Übergänge

| Umgebung | Was jetzt nach Regeln entsteht | Aufnahme | Lücken |
| --- | --- | --- | --- |
| Café und Laden | Tisch, zwei verschieden gedrehte Stühle, Tasse, Zeitung, Menütafel, Kübel, Markise unter dem Schild; Geschirrklang | 03 | keine Auslage, keine farbigen Glasreflexe, Türgriffe und Eingänge unverändert; Stühle leer |
| Stadt und Haltestelle | Plakatvitrine (leuchtet nachts schwach), Bank, Wartende, Plakate an Wandpfeilern (nie an Häusern mit Fensterläden oder Schaufenstern), Zettel mit Klebestreifen, Gully, selten ein Fahrrad; Tram mit Glocke, Reifen | 04, 13 | kein Linienplan, keine Poller, kein Fahrradschloss, Dachrinnen und Bordsteine unverändert |
| Wohnviertel und Dorf | Kübel neben der Tür, Holzstapel an kleinen Häusern, selten ein Anschlag | 06, 11 | keine Briefkästen, Zäune, Tore; Fensterläden wie bisher; in den Aufnahmen kaum etwas zu sehen |
| Kai, Fluss, Seeufer | Bank mit Blick aufs Wasser, Festmacher an Fluss und See im bebauten Gebiet, Paar am Wasser, Schilf und Steine am freien Ufer; Wasserklang | 01, 05, 12 | keine Kaimauer, Brüstung, Treppe, Seile, Stege; nasse Wasserlinie und Spiegelbilder unverändert |
| Park, Feld, Wald, Berg | Holzstapel und Steine am Waldweg, selten ein Stein am Feldweg, Steingruppen auf Fels und Sand; Trittschall je Untergrund | 07, 08, 09 | keine Wurzeln, kein Totholz im Bestand, keine Felsspalten; Bewuchs und Relief unverändert |
| Dächer, Stadt aus der Höhe | nichts Neues (die Ausstattung endet bei 150 m); der Straßenklang verstummt mit der Höhe | 10 | Dachformen, Silhouetten, Fernlandschaft unverändert |

Kameras: Außenkamera (Zoom 1,2 bis 60) und Ich-Kamera, Gehen und Jetpack, Hoch- und Querformat – in den Aufnahmen
01, 03, 04 jeweils Außenkamera hoch, Außenkamera quer und Ich-Kamera hoch (Ich-Kamera quer fehlt), in 13 Außen- und
Ich-Kamera hoch, sonst Außenkamera hoch;
Aufnahme 10 im Flug.
Übergänge: Ausstattung erscheint weich über das äußere Fünftel ihrer Sichtweite (nur im Code geprüft, keine
Bildfolge); Kachelwechsel (geprüft: nichts doppelt, nichts außerhalb); Boden → Steigflug → All (unverändert,
`climb-check` bis 58 km ohne Fehler); Tag/Nacht und Regen (Aufnahmen 04, 06).

## Vergleichsansichten

40 Bilder vorher, 40 nachher, 40 beschriftete Paare (`vorher/`, `nachher/`, `paare/`, Angaben in `ansichten.json`).
Jede Stelle lässt sich wiederfinden: App mit `?at=Breite,Länge` öffnen (oder dorthin reisen), Uhrzeit unter
Menü → „Licht & Zeit“, Wetter dort wählen, Blick nach dem Kompass. Datum der Aufnahmen: 21. Juni (Sommerlaub).
Die Uhr der App zeigt ohne Netz eine Stunde weniger als die Sommerzeit (18:15 in der App = 19:15 MESZ).

| Nr. | Ort | Breite, Länge | Kurs hin / zurück | Uhr der App | Wetter | Zoom |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Limmatquai, erste Minute (Abendsonne) | 47.37087, 8.54290 | 165° / 345° | 18:15 | klar | 2,6 |
| 02 | Gasse am Morgen (Münstergasse) | 47.37065, 8.54541 | 153° / 333° | 06:30 | klar | 2,6 |
| 03 | Café aus der Nähe (Nägelihof) | 47.37086, 8.54372 | 78° / 258° | 09:30 | klar | 1,8 |
| 04 | Haltestelle Helmhaus im Regen | 47.36952, 8.54333 | 0° / 180° | 16:00 | Regen | 2,4 |
| 05 | Limmatufer im Gegenlicht | 47.37093, 8.54293 | 285° / 105° | 18:45 | klar | 2,6 |
| 06 | Wohnviertel bei Nacht (Zürichberg) | 47.37666, 8.56289 | 142° / 322° | 22:00 | klar | 2,6 |
| 07 | Landstraße im Reppischtal | 47.32903, 8.48934 | 176° / 356° | 13:00 | heiter | 3,0 |
| 08 | Waldweg am Uetliberg | 47.35252, 8.49650 | 47° / 227° | 10:00 | klar | 2,6 |
| 09 | Berg: Uetliberg-Kulm beim Aussichtsturm | 47.34904, 8.49231 | 299° / 119° | 15:00 | heiter | 3,0 |
| 10 | Über Dächern und See, 120 m hoch | 47.36976, 8.54380 | 165° / 345° | 17:30 | heiter | 6 |
| 11 | Erstmals gesehene Kachel (Zollikon) | 47.34055, 8.57451 | 255° / 75° | 14:00 | klar | 2,6 |
| 12 | Seeufer im Seefeld | 47.35448, 8.55196 | 152° / 332° | 11:30 | klar | 2,6 |
| 13 | Plakatwand in der Altstadt (bei der Freien Evangelischen Schule) | 47.36989, 8.54533 | 151° / 331° | 15:30 | klar | 1,8 |

Befund je Ort: **deutlich verändert** 03 (Tisch, Stuhl, Tasse), 13 (zwei Plakate im Rahmen, „Jazz“ und „Freibad“,
am Wandpfeiler zwischen den Fenstern), 04 (Leuchtkasten mit Plakat an der Haltestelle), 05 (Bank im Gegenlicht),
12 (Markise am Lokal). **Wenig verändert** 01 (Festmacher, Bank, Stehende am Wasser, ferne Markise – das nächste
Lokal liegt abseits der Straße), 06, 11. **Unverändert oder fast** 02 (in dieser Gasse verzeichnet die Karte kein
Lokal, und an Schaufenstern hängt nichts), 07, 08, 09 (einzelne Holzstapel), 10.
Aufnahme 09 zeigt eine Kuppe, keinen Hang: Das Relief im Zürich-Paket ist schematisch.

Abweichung vom Auftrag: Die Vorher-Bilder stammen aus dem unveränderten TERRA 5, die Standorte für Café und
Haltestelle habe ich aber erst festgelegt, als die Regeln schon liefen (vorher war nicht bekannt, wo die Karte
Lokale verzeichnet). Die Ansichten 01 und 02 habe ich einmal verlegt (weg von der Fahrbahn, in Richtung der Gasse).
Ansicht 04 habe ich zuletzt an den Bahnsteig mit dem Leuchtkasten verlegt und 13 ergänzt: Am ersten Standort
hing das Plakat über einem Fensterladen; seit die Regel das ausschließt, bleibt jene Wand leer. Die Stellen
für 04 und 13 sind also danach ausgesucht, wo etwas zu sehen ist – Ansicht 02 zeigt den Gegenfall.

## Testergebnisse

| Prüfung | Ergebnis |
| --- | --- |
| Verteilung stabil (`props-stable.py`) | Deutsch, Stufe „Ausgewogen“, morgens gegen Englisch, Stufe „Hoch“ am Telefon, nachts: in allen vier Kacheln identische Prüfwerte (ausgelieferter Stand) |
| Regelverstöße in 4 Kacheln, 3148 Gegenstände | 0 außerhalb der eigenen Kachel, 0 im Wasser, 0 auf Fahrbahn oder Gleis, 0 doppelt, 0 schwebend oder versunken; **1 steht laut Kollisionsabfrage in einem Haus** (Ursache nicht untersucht, vermutlich ein Haus der Nachbarkachel; wird beim Zeichnen ausgelassen, sein Kollisionskreis bleibt) |
| Bewegung (`walk-check.py`, ebenso) | Tisch hält die Figur auf (nächster Abstand 0,75 m); über den Gully geht sie hinweg |
| Ton (`sound-check.py`, gelaufen vor den letzten beiden Platzierungsregeln) | Wasser rechts +0,46 → nach halber Drehung links −0,56; Geschirr voraus 0,03 → nach Vierteldrehung links −0,78; Tram 45 m → 12 m: Pegel 0,029 → 0,103, danach leiser; Glocke 1×; 80 m über dem Ufer still; 16 Schrittklänge ohne Fehler; Untergrund: Gasse Pflaster, Fahrbahn Asphalt, Ufer Gras |
| Offline-Start in Zürich (`offline-start.py`, ebenso) | nach zwei Ladevorgängen mit Netz: Netz getrennt, neu geladen → Welt steht, 9 Kacheln, Ausstattung da, 0 Seitenfehler |
| Rauchtest „Sparsam“ und „Ausgewogen“ | ohne Fehler (Tag, Nacht, Kosmos; „Ausgewogen“ auf dem ausgelieferten Stand wiederholt); auf „Sparsam“ gibt es keine Ausstattung |
| Steigflug (`climb-check.py`) | bis 58 km ohne Fehler |
| ZIP ausgepackt und gestartet | läuft, gleiche Zahlen wie die Arbeitskopie |

## Messwerte (Simulator, Stufe „Ausgewogen“, 390 × 844, Pixelverhältnis 1)

| Ort | Zeichenaufrufe 5 → 6 | Dreiecke 5 → 6 | Bildzeit 5 → 6 | Ausstattung im Bild |
| --- | --- | --- | --- | --- |
| Limmatquai | 72 → 88 | 857 694 → 926 115 | 367 → 411 ms | 25 Gegenstände, 20 530 Dreiecke |
| Café Nägelihof | 68 → 80 | 993 087 → 984 038 | 456 → 465 ms | 24 Gegenstände, 21 632 Dreiecke |
| Gasse | 74 → 81 | 1 018 689 → 1 063 294 | 470 → 389 ms | 13 Gegenstände, 6 678 Dreiecke |
| Helmhaus | 73 → 85 | 1 025 315 → 1 008 554 | 453 → 477 ms | 22 Gegenstände, 15 324 Dreiecke |

Geometrien 106–109 → 123–131, Texturen 120–123 → 129–132, JavaScript-Speicher 181–182 → 183–185 MB.
Die Ausstattung selbst kostet 7 bis 16 Zeichenaufrufe und 7 000 bis 22 000 Dreiecke; die übrigen Unterschiede in den
Dreieckszahlen kommen vom Verkehr, der in jedem Lauf anders steht (Schwankung um ± 5 %). Die Bildzeit stammt von
einem Rechner ohne Grafikkarte (2–3 Bilder je Sekunde, vorher wie nachher) und sagt über ein Telefon nichts.
**Das Ziel von 30 Bildern je Sekunde ist nicht belegt.** Gerät, Wärme und Grafikspeicher wurden nicht gemessen.

## Was wie geprüft ist

- **Im Simulator gesehen:** alles in den Tabellen oben.
- **Nur im Code, nicht als Bild oder Lauf:** die Erkennung von Fensterläden für die Plakate (gesehen an einem Haus,
  nicht reihenweise nachgezählt), Bank an Haltestellen ohne Vitrine, Winter (eingerollte Markisen, weniger Tische, andere Plakate),
  weiches Ein- und Ausblenden in Bewegung, Sprachwechsel im laufenden Betrieb, Abräumen bei Ortswechsel,
  Plakate bei Nacht aus der Nähe, Stufe „Hoch“ am Schreibtisch.
- **Gar nicht:** echte Geräte, Ton aus einem Lautsprecher, ein zweiter Ort außerhalb Zürichs (die Prüfumgebung
  erreicht die Kartenserver nicht – die Regeln kennen keinen Ort, gesehen wurden sie aber nur im Zürich-Paket).

## Nicht umgesetzt

- Fassaden: Fensterlaibungen, Balkone, Beschläge, Schattenfugen – unverändert.
- Licht und Material: Blattlicht, warmer Rückschein, Nahüberlagerungen, Pfützen in Senken, stabile Spiegelungen,
  Bindung des Nahbereichs an den Hintergrund – unverändert. Neu sind nur weiche Kontaktschatten unter den Möbeln.
- Landschaft: Wolkenlücken und Schatten aus der Höhe wie bisher; kein genaues Gelände- und Wahrzeichen-Paket.
- Menschen: kein Sitzen, kein Tasseheben, kein Lesen auf der Bank – den Figuren fehlen die Bewegungen.
- Gegenstände ohne Vorlage im Paket: Auslagen, Briefkästen, Zäune, Poller, Linienpläne, Stege, Kaimauern.
- Straßenbäume am Kai: Die Kartendaten des Pakets enthalten keine.
