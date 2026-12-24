# Stadt (Bereich „city“)

Gebäude, Dächer, Straßenraum, Fahrzeuge und Schilder der Nahwelt. Dieses Dokument sagt, was es gibt,
was davon **echt** (gemessen, aus Kartendaten) und was **geschätzt oder erzeugt** ist, woher die Fotos
stammen, was die Stufen unterscheidet und wie man es prüft.

Zuständige Dateien: `app/src/data/build/{structures,streets,styles,signs,shops,common}.js`,
`app/src/render/materials/{structures,streets,misc,city-library}.js`, `app/src/life/{traffic,vehicles}.js`,
`app/src/data/palette.js` (Gebäudefarben), `app/assets/library/city/`, `tools/assets/sources/city.json`,
`tools/assets/scripts/city-pack.mjs`, `tools/test/city/`.

## 1. Echt oder geschätzt?

| Was man sieht | Herkunft |
|---|---|
| Grundriss jedes Hauses, Innenhöfe | **echt** – OpenStreetMap (Ebene `building`) |
| Gebäudehöhe | **echt**, wo OpenStreetMap eine kennt (`render_height`); sonst **geschätzt** aus Fläche und Lage |
| Wandmaterial, Wandfarbe, Dachform, Dachdeckung, Fensterraster, Fensterläden, Balkone, Gauben, Schornsteine, Türen | **geschätzt** – aus dem Baustil der Weltgegend (Abschnitt 4) und einem festen Zufallswert je Haus. Kein Haus sieht so aus wie sein echtes Vorbild; es sieht aus wie ein *typisches* Haus der Gegend auf dem echten Grundriss |
| Oberflächen (Putz, Ziegel, Beton, Dachziegel …) | **echte Fotos** realer Materialien (Abschnitt 2) – aber nicht des jeweiligen Hauses |
| Innenräume hinter den Fenstern, Regale in Schaufenstern, beleuchtete Fenster bei Nacht | **erzeugt** (Shader) |
| Lage und Name von Läden, Lokalen, Museen … | **echt** – OpenStreetMap (Ebene `poi`). Wo ein Eintrag liegt, bekommt das Haus ein Schaufenster-Erdgeschoss und ein Schild mit dem **echten Namen** |
| Aussehen der Ladenschilder (Farbe, Schrift), Wahl der Hauswand | **erzeugt** – bewusst keine Firmenlogos, keine Markenfarben |
| Straßennamen auf den Straßenschildern | **echt** (Ebene `transportation_name`); Schildfarbe nach Weltgegend **geschätzt**, Standort an den Enden der benannten Abschnitte **erzeugt** |
| Brücken: Verlauf, Breite nach Straßenklasse | **echt** (`brunnel=bridge`); Höhe über Grund, Rampen, Geländer, Pfeiler **geschätzt** |
| Tramgleise | **echt** (Verlauf); Fahrleitung und Masten **erzeugt** entlang der Gleise |
| Ampeln, Zebrastreifen, Haltelinien | **geschätzt** – die Kartendaten (OpenMapTiles-Schema) enthalten keine Ampeln. Sie stehen dort, wo sich mindestens drei größere Straßen treffen; die Schaltung (44 s Umlauf) ist erfunden |
| Poller, Abfalleimer, Briefkästen, Trinkbrunnen, Veloständer, Sammelstellen, Wartehallen an Haltestellen | Standort **echt** (Ebene `poi`), Form **erzeugt** |
| Fahrzeuge | **erzeugt** – typische Formen, keinem Modell nachgebaut, keine Marken. Sie fahren auf den echten Straßen, der Verkehr selbst ist simuliert (keine Live-Daten). Lackierung von Bus und Tram nach Weltgegend **geschätzt** |

## 2. Bibliothek „city“ – Foto-Materialien

19 Materialien, **14,4 MB** (davon 11,3 MB in 1024 px und 3,1 MB dieselben in 512 px für die Stufe
`medium`). Je Material zwei Bilder: `color.jpg` (Farbe, normiert) und `nr.jpg` (Normale x/y + Rauheit),
dazu `color-512.jpg`/`nr-512.jpg`. Alle Einträge mit Urheber, Lizenz und Quelle in
`app/assets/library/city/manifest.json` (erzeugt aus `tools/assets/sources/city.json`).

**Quelle für alle:** der öffentliche Spiegel `github.com/tordanik/OSM2World-default-style`
(Lizenzdatei `COPYING.txt`: CC0 1.0; README nennt die Herkunft der Texturen), festgehalten auf die
Stände `856826fb…` und `a7f03daa…`. Zwei Herkünfte darin:

- **ambientCG** (Lennart Demes), **CC0 1.0** – vollständige PBR-Sätze (Farbe, Normale, Verdeckung/Rauheit/Metall):
  `plaster-smooth` (Plaster002), `brick-red` (Bricks029), `concrete` (Concrete034), `stone-ashlar` (Bricks008),
  `wood-siding` (WoodSiding008), `metal-corrugated` (CorrugatedSteel005), `tiles-white` (Tiles036),
  `glass-curtain` (Facade005), `roof-pantile` (RoofingTiles010), `roof-slate` (RoofingTiles003),
  `roof-gravel` (Gravel004), `roof-bitumen` (Gravel020), `roof-metal` (Metal002), `roof-solar` (SolarPanel001).
- **Texturbibliothek des OpenStreetMap-Wikis**, von ihren Urhebern **gemeinfrei** gestellt (Public Domain) –
  nur Farbfotos: `plaster-rough`, `brick-dark`, `concrete-board`, `wood-boards`, `roof-beaver`.
  Bei diesen fünf sind **Normale und Rauheit aus der Helligkeit geschätzt**, nicht gemessen
  (im Eintrag unter `pack.bump`/`pack.rough` sichtbar).

Nicht aufgenommen: Modelle und Texturen aus `StrandedKitty/streets-gl` (Herkunft nicht belegt,
teils aus dem Steam-Workshop), die Fahrzeugmodelle des OSM2World-Stils (Herkunft nicht dokumentiert),
alles mit NC/ND oder ohne Lizenzangabe. `roof-solar` liegt in der Bibliothek, wird aber derzeit von
keinem Baustil geladen (Solarfelder zeichnet der Shader selbst).

**Aufbereitung** (`node tools/assets/scripts/city-pack.mjs && node tools/assets/fetch.mjs city`,
braucht `sharp`): Jedes Farbfoto wird kanalweise auf einen festen linearen Mittelwert normiert
(0,4; bei kontrastreichen Fotos weniger, siehe `pack.target` / `meta.gain`), die Verdeckung zu 60 %
eingerechnet. Im Shader gilt *Albedo = Foto × Verstärkung × Gebäudefarbe* – so lässt sich jedes
Material tönen, und mit dem Mittelwert des Fotos als Gebäudefarbe erscheint es in seinen echten Farben.
Diese Mittelwerte stehen als Vorgabefarben in `data/palette.js` (`COLORS`).

**Laden:** erst beim Landen (wenn das erste Gebäudematerial entsteht), nie blockierend. Geladen werden
nur die höchstens 12 Materialien des Baustils der Gegend, als zwei Textur-Arrays (Farbe; Normale +
Rauheit), Schicht für Schicht; bis dahin – und auf `low` immer – zeichnet derselbe Shader prozedural
und blendet dann über. Übertragen werden auf `medium` rund 1,3–2,2 MB (512 px), auf `high` 5–8 MB (1024 px).

## 3. Fassaden- und Dach-Shader (`render/materials/structures.js`)

Ein Material für alles Gebaute. Jede Ecke trägt Farbe, einen festen Zufallswert des Hauses und
`aWall = (u, v, Höhe, Code)`; der Code nennt die Flächenart (Putz, Ziegel, Glas, Dachziegel, Tür,
Geländer, Ampellicht …), die Foto-Schicht und die Variante (Fensteranordnung: Lochfassade, Bänder,
Glasfassade, fensterlos; +Ladenzeile).

- **Wände:** Foto mit Relief (Normale) und Rauheit, je Haus versetzt und mit einer zweiten, weichen
  Abtastung gegen sichtbare Wiederholung. Fenster prozedural: Proportionen je Haus, Laibung mit Tiefe,
  Rahmen und Sprossen, Fensterbank, Sturz (Ziegel/Stein), Faschen, Fensterläden, bodentiefe Fenster mit
  Gitter – die Anteile kommen aus dem Baustil. Der **Innenraum-Trick** blieb: hinter jeder Scheibe ein
  Raum mit Rückwand, Decke, Boden, Möbeln, Vorhang oder Jalousie; Schaufenster zeigen Regale und
  Deckenlicht. **Nachtlicht** blieb: ein Teil der Fenster leuchtet, Läden länger.
- **Spiegelung:** Scheiben spiegeln den Himmel nur, soweit er über der Straße offen liegt (flach
  gespiegelte Blickstrahlen treffen in der Stadt das Haus gegenüber) – eine Schätzung, die grell
  leuchtende Fenster in engen Gassen verhindert.
- **Dächer:** Ziegel, Biberschwanz, Schiefer, Stehfalzblech, Kies, Bitumen als Foto; Firstziegel,
  Dachrand, Solarfelder, Dachaufbauten prozedural.
- **Wetter:** Nässe senkt die Rauheit, Schnee bleibt auf allem liegen, was nach oben zeigt.

## 4. Baustile nach Weltgegend (`data/build/styles.js`) – eine Schätzung

Aus Breite und Länge des Ankunftsorts wird eine von 14 Gegenden bestimmt (grobe Rechtecke, keine
Ländergrenzen). Jede hat gewichtete Tabellen für Wand- und Dachmaterial je Gebäudeklasse (Haus, Block,
Halle, Hochhaus) samt Farblisten, den Anteil geneigter Dächer, Dachneigung, Traufüberstand und die
Häufigkeit von Fensterläden, Faschen, Balkonen, Schornsteinen, Gauben, Wassertanks, Klimageräten, Solar.

| Kürzel | Gegend | Wände (häufigste zuerst) | Dächer | geneigt: Haus / Block |
|---|---|---|---|---|
| `ce` | Mitteleuropa | Putz, Naturstein, Klinker, Beton | Biberschwanz, Pfanne, Schiefer, Blech | 97 % / 88 % |
| `fr` | Frankreich, Benelux-Süd | Naturstein, Putz, Ziegel | Zinkblech, Schiefer, Pfanne (oft Mansarde) | 97 % / 82 % |
| `uk` | Britische Inseln, Nordseeküste | Ziegel rot und dunkel, Stein, Rauputz | Schiefer, Pfanne | 97 % / 70 % |
| `med` | Mittelmeer | heller Putz, Stein | Pfanne, flach | 80 % / 45 % |
| `nordic` | Skandinavien | Putz, Ziegel, Holz farbig | Pfanne, Blech, Schiefer | 98 % / 60 % |
| `ee` | Osteuropa, Nordasien | Beton, Platte, Putz, Ziegel | Blech, Pfanne, Bitumen | 95 % / 30 % |
| `na` | Nordamerika | Ziegel, Beton, Stein, Holz | Bitumenschindel, Blech | 97 % / 12 % |
| `latam` | Lateinamerika | farbiger Putz, Beton, Ziegel | Pfanne, Blech, flach | 42 % / 8 % |
| `mena` | Nordafrika, Naher Osten | heller Putz, Stein, Beton | flach | 6 % / 2 % |
| `ssa` | Afrika südlich der Sahara | Beton, Rauputz, Ziegel | Blech, flach | 82 % / 20 % |
| `sa` | Südasien | Putz, Beton, Fliesen | flach | 12 % / 2 % |
| `ea` | Ostasien | Fliesen, Beton, Putz | Pfanne, Blech, flach | 80 % / 6 % |
| `sea` | Südostasien | Putz, Beton, Fliesen | Pfanne, Blech | 75 % / 12 % |
| `oce` | Australien, Neuseeland | Ziegel, Beton, Putz, Holz | Blech, Pfanne | 96 % / 20 % |

Die Tabellen sind nach Augenschein und Allgemeinwissen zusammengestellt, nicht aus einer Erhebung.
**Im Bild geprüft ist nur Mitteleuropa** (das Testpaket enthält nur Zürich). Für die übrigen 13 Gegenden
ist geprüft, dass der Generator durchläuft und ihre Foto-Schichten laden – nicht, wie es aussieht.

## 5. Bauteile (`data/build/structures.js`)

- **Dächer** entstehen aus dem größten gültigen Versatz des Grundrisses nach innen: freie Seiten steigen
  zum First, Seiten an einem Nachbarhaus (Brandwand, per Nachbarschaftstest erkannt) bleiben senkrecht
  und werden zum Giebel – so laufen die Firste geschlossener Zeilen parallel zur Straße. Freistehende
  Rechtecke bekommen ein Satteldach, sehr breite Häuser steile Ränder mit Flachdach, in `fr` oft
  Mansarden; Innenhöfe werden mitversetzt. Flachdächer haben eine Attika.
- **Bauteile:** Traufe mit Untersicht, Gesimse, Schornsteine, Gauben, Balkone mit Geländer, Türen und
  Tore mit Vordach, Dachaufbauten, Solarfelder, je nach Gegend Wassertanks und Klimageräte, Antennen.
- **Hauptnetz und Detailnetze:** Wände und Dachflächen liegen im Hauptnetz der Kachel. Alles Kleine
  liegt in vier **Detailnetzen** je Kachel (Viertel) mit demselben Material, ohne Schattenwurf, und wird
  nur nahe der Kamera gezeichnet (`medium` 230 m, `high` 340 m; Höhe über Grund zählt mit).
  Weil sie viel Speicher kosten (dichteste Kachel in Zürich: 165 000 Dreiecke ≈ 12 MB), behält die Welt
  nur die Viertel in Reichweite: Der Worker liefert sie beim ersten Bau mit, wenn man schon nahe ist,
  sonst **auf Abruf** (`job.only = 'detail'` baut die Kachel ohne Boden und Bäume noch einmal – auf der
  Prüfmaschine 0,7–1,4 s im Worker, etwa so lang wie ein voller Kachelbau), und gibt
  sie wieder frei, wenn man sich entfernt hat (`world/tile-manager.js`: `DETAIL_FETCH`, `DETAIL_DROP`).

## 6. Straßenraum (`data/build/streets.js`, `signs.js`)

- **Brücken** sind Bauwerke: Platte mit Rampenprofil, Fahrbahn und Gehwegen (oder Gleisbett), Geländer,
  Pfeiler; Flächenbrücken als Platte. Sie sind **begehbar** (`Collision.deckAt`), der Verkehr fährt auf
  Plattenhöhe. Boden, Bäume und Fernsicht malen an Brücken keine Straße mehr (`isTunnel` in `common.js`
  gilt jetzt auch für Brücken – wer Straßen „am Boden“ sucht, bekommt sie so nicht mehr).
- **Tram:** Schienen als blanker Stahl, Fahrdraht mit Abspannung, Masten.
- **Kreuzungen:** Ampelmasten mit Auslegern, drei Lichter mit laufender Schaltung, Zebrastreifen, Haltelinien.
- **Stadtmöbel** aus den Kartendaten, **Laternen** wie bisher (mit Lichtkegeln bei Nacht).
- **Schilder mit echten Namen:** Je Kachel zeichnet der Worker ein Textbild (1024×512, auf `high`
  1024×1024; bis 70 bzw. 140 Tafeln): Straßenschilder (höchstens 21 bzw. 24, als Fähnchen am Mast, Farbe nach
  Gegend) und Ladenschilder im Schriftband über dem Schaufenster. Eigenes kleines Netz, sichtbar bis 130 m.

## 7. Fahrzeuge und Verkehr (`life/vehicles.js`, `life/traffic.js`)

Acht Typen – Kleinwagen, Limousine, Kombi, SUV, Transporter, Lkw, Bus, Tram – als geformte Karosserien
aus Querschnitten (Haube, Gürtellinie, Heck, Radkästen), Kabine mit Scheiben und Säulen, Räder mit
Felgen (drehen sich), Scheinwerfer, Rückleuchten mit Bremslicht, Kennzeichen, Spiegel; Bus und Tram mit
Fensterband und nachts beleuchtetem Fahrgastraum. Zwei Detailstufen je Typ (nah 800–1900, fern 90–220
Dreiecke), gezeichnet als Instanzen. Verkehr: Abstand zum Vordermann, Halt vor Rot, Vortritt für die Tram,
Bremsen für die Figur auf der Fahrbahn; Trams als drei Wagenteile auf den Gleisen; geparkte Wagen am Rand
ruhiger Straßen. Querverkehr an Kreuzungen ohne Ampel beachten die Wagen nicht.

## 8. Stufen

| | `low` | `medium` (Telefon) | `high` |
|---|---|---|---|
| Oberflächen | prozedural, keine Bibliothek | Fotos 512 px, 12 Schichten | Fotos 1024 px |
| Detailnetze (Bauteile, Stadtmöbel) | keine (Dächer schließen bündig ab) | bis 230 m | bis 340 m |
| Schilder mit Namen | keine | Textbild 1024×512 | 1024×1024 |
| Fahrzeuge | keine | 40 fahrend + 2 Trams, 80 geparkt | 90 + 4 Trams, 180 geparkt |
| Laternen je Kachel | keine | bis 200 | bis 320 |

Dachformen, Brückenplatten und Fahrbahnmarkierungen gibt es auf allen Stufen. Mit den Detailnetzen
entfallen auf `low` auch Tramschienen und Fahrleitung, Ampeln samt Zebrastreifen, Geländer und Stadtmöbel.
Schatten, Umgebungsverdeckung und Kantenglättung regelt `core/quality.js` (unverändert).

## 9. Leistung (gemessen)

Zürich, Stufe `medium`, neun Kacheln (`rings=1,0`), Tag; Software-Renderer, darum nur Zählwerte.
Zeichenaufrufe und Dreiecke eines Weltbilds ohne Nachbearbeitung, jeweils ohne / mit Schattenpass.
„Vorher“ ist der Stand vor diesem Ausbau (Commit `1480dff`), mit denselben Kameras.

| Ansicht | vorher: Aufrufe · Dreiecke | jetzt: Aufrufe · Dreiecke |
|---|---|---|
| Altstadtgasse (Marktgasse) | 32–39 · 669 000 / 1 196 000 | 40–46 · 721 000 / 1 223 000 |
| Fassaden am Limmatquai | 31–39 · 584 000 / 1 169 000 | 41–49 · 648 000 / 1 242 000 |
| Hauptstraße mit Tram | 41–49 · 884 000 / 1 468 000 | 53–62 · 1 001 000 / 1 600 000 |
| Münsterbrücke | 28–36 · 497 000 / 1 081 000 | 41–50 · 598 000 / 1 197 000 |
| Bellevue (große Kreuzung) | 47–54 · 1 036 000 / 1 561 000 | 59–67 · 1 221 000 / 1 755 000 |
| Dachlandschaft schräg | 34–41 · 712 000 / 1 270 000 | 43–49 · 803 000 / 1 336 000 |
| aus 50 m | 35–42 · 757 000 / 1 315 000 | 45–51 · 850 000 / 1 382 000 |
| aus 300 m | 39–46 · 827 000 / 1 385 000 | 47–53 · 857 000 / 1 389 000 |

Also 8–13 Zeichenaufrufe und 4–20 % Dreiecke mehr. Woher: Fahrzeuge 10–11 Aufrufe und rund 34 000
Dreiecke (vorher Quader), sichtbare Detailnetze rund 70 000, Brücken/Ampeln/Gleise im Hauptnetz.
Die Hauptnetze blieben gleich groß (neun Kacheln: 807 000 statt 793 000 Dreiecke; in der mittleren
Kachel brauchen die Gebäude trotz Dachformen 101 000 statt 112 000, dazu kommen 14 000 für Brücken und Masten). Speicher der Geometrie an der dichtesten Stelle:
Hauptnetze 61 MB (vorher rund 60, aus der Dreieckszahl hochgerechnet), Detailnetze 12–19 MB (ohne Abruf
wären es 86), Schilderbilder 3–11 MB.
`high` (1024er Fotos, mehr Verkehr, 340 m): 54–79 Aufrufe, 1,43–1,92 Mio. Dreiecke mit Schattenpass.
`low`: 30–38 Aufrufe, 539 000–761 000 Dreiecke.

## 10. Prüfen (`tools/test/city/`)

Server: `PORT=8772 python3 tools/test/server.py 8772 &`, dann `PORT=8772 python3 tools/test/t.py tools/test/city/<x>.py`.

| Werkzeug | Zweck |
|---|---|
| `views.py` | Standardansichten (Gasse, Fassade, Hauptstraße, Brücke, Platz, Ampel, Dächer, 50 m, 300 m); `Q`, `SET=tag,abend,nacht,regen`, `ONLY`, `AT`; zählt Aufrufe und Dreiecke |
| `compile.py` | übersetzt alle Stadt-Shader und jede Fahrzeuggeometrie, lädt die Bibliothek (schnell); `REGIONS=1` lädt die Schichten jeder Weltgegend |
| `regions.mjs` | baut die Zürich-Kachel mit dem Baustil jeder der 14 Gegenden (`node`, ohne Bild): bricht nichts ab, sind alle Schichten gültig, welche Materialien kommen vor |
| `signs.py` | Textbild einer Kachel und Schilder aus der Nähe |
| `vehicles.py` | Verkehrslogik (`SIMSEC` Sekunden, Vorgabe 120: Halte vor Rot, Rotfahrten, kleinster Abstand) und jeder Fahrzeugtyp aus der Nähe |
| `bridge.py` | die Figur läuft über die nächste Brücke; Höhenprofil und Bewegungsart |
| `details.py` | Detailnetze auf Abruf beim Queren der Stadt: geladene Viertel, Speicher, Fehlendes in Sichtweite; Rechenzeit eines Abrufs |
| `budget.py` | Dreiecke und Speicher je Art über alle geladenen Kacheln |
| `count.mjs` | Dreiecke je Kachel ohne Browser (`node`), wahlweise gegen einen zweiten Stand |
| `map.mjs`, `sheet.mjs` | Lageplan in lokalen Metern; Kontaktbogen aus Einzelbildern |

## 11. Bekannte Grenzen

- Höhen, die OpenStreetMap nicht kennt, sind geschätzt; Reihenhäuser können darum ungleich hoch geraten.
- Häuser am Kachelrand behalten ein Flachdach (ihr Grundriss ist dort abgeschnitten).
- Fenster, Türen und Ladenfronten sind gezeichnet, nicht fotografiert – eine frei lizenzierte, belegte
  Quelle für Fensterfotos in ausreichender Zahl war über die erreichbaren Wege nicht zu finden.
- Keine Fußgänger, keine Verkehrszeichen mit Piktogrammen, kein Querverkehr-Vorrang.
- Ampeln sind erschlossen, nicht kartiert (siehe oben); an echten Kreisverkehren stehen keine.
- Die Fotos kacheln: aus großer Nähe an sehr langen Wänden bleibt ein Muster erkennbar.
