# Boden, Landschaft, Bäume, Wasser, Luftbild

Dieser Teil von TERRA macht aus Kartendaten Gelände, das wie fotografiert aussieht: Der Boden
trägt Foto-Materialien, Bäume stehen als 3D-Modelle da, das Wasser hat Wellen und Tiefe, und die
Fernsicht zeigt dieselbe Landschaft bis zum Horizont. Hier steht, was es gibt, was daran echt ist
und was erzeugt, woher die Fotos kommen und wie man prüft.

## Was echt ist – und was nicht

| Echt (Daten, Fotos) | Erzeugt oder geschätzt |
|---|---|
| Wo Straße, Weg, Wasser, Wald, Wiese, Park, Acker, Fels, Sand, Bebauung liegen (OpenStreetMap) | Welcher Belag genau: Straßen sind immer Asphalt, Plätze in der Stadt Kopfsteinpflaster, Gehwege Verbundpflaster |
| Die Oberflächen selbst: 14 fotografierte Materialien (ambientCG) | Ihre Zuordnung zur Landbedeckung, die Übergänge, der Bewuchs unkartierter Flächen (Wiese) |
| Rinde (Fotos), Laub (Zweigbilder) | Die Baumgestalten (wachsen aus Kennzahlen), jeder einzelne Baumstandort, die Art je Standort |
| Das Luftbild, wenn eingeschaltet (Sentinel-2, 2016/17) | Schläge, Frucht und Saatreihen auf Ackerland; ferne Siedlungen (Parzellen, Dächer, Gärten, Straßen, Schatten, Lichter bei Nacht) |
| Relief (Höhenmodell), Schneegrenze als Faustregel aus der Breite | Wellen (Normalenkarte, kein Foto), Wassertiefe (aus dem Abstand zum Ufer), Grasbüschel, kahles Geäst im Winter |

## Die Bibliothek `assets/library/ground` (18 MB)

Quellenliste mit Urheber, Lizenz und Herkunft: `tools/assets/sources/ground.json`. Gebaut wird in
zwei Schritten (der erste holt die Originale, prüft und packt, was `fetch.mjs` nicht kann):

```bash
node tools/assets/scripts/ground-pack.mjs
node tools/assets/fetch.mjs ground
```

| Einträge | Was | Urheber | Lizenz | bezogen über |
|---|---|---|---|---|
| asphalt, asphalt-worn, pavers, cobble, concrete, gravel, ballast, meadow, forest, soil, sand, rock, snow | Bodenmaterialien: Farbe, Normale, gepackt Verdeckung/Rauheit/Höhe, 1024 px | ambientCG (Lennart Demes) | CC0 1.0 | github.com/tordanik/OSM2World-default-style |
| lawn | Rasen (Grass 001) | ambientCG | CC0 1.0 | github.com/pmndrs/market-assets |
| bark-oak, bark-willow | Rinde | Poly Haven | CC0 1.0 | npm @dgreenheck/ez-tree 1.1.0 |
| bark-birch, bark-pine | Rinde | TextureCan | CC0 1.0 | npm @dgreenheck/ez-tree 1.1.0 |
| leaf-oak, leaf-ash, leaf-aspen, leaf-pine | Zweigbilder mit Transparenz | Daniel Greenheck (EZ-Tree) | MIT | npm @dgreenheck/ez-tree 1.1.0 |
| water-normal | Wellen-Normalen (erzeugt, kein Foto) | Babylon.js | CC BY 4.0 | github.com/BabylonJS/Assets |

Anmerkungen zur Herkunft, damit nichts geschönt ist:

- ambientCG, Poly Haven und TextureCan sind von hier nicht erreichbar; die Dateien stammen aus den
  genannten GitHub-Repos bzw. dem npm-Paket, die sie mit Quellenangabe weitergeben. Die Lizenz ist
  die des Originals. Die einzelnen Urheber der beiden Poly-Haven-Rinden konnte ich nicht nachschlagen;
  genannt ist darum „Poly Haven“.
- Die Zweigbilder liegen im EZ-Tree-Projekt ohne eigene Herkunftsangabe; dessen `textures/LICENSE.md`
  stellt sie ausdrücklich unter die Projektlizenz (MIT). Der Lizenztext gehört in die Quellenangaben.
- Die Normalenkarten sind auf die OpenGL-Konvention geprüft (am Höhenbild; „lawn“ kam in
  DirectX-Konvention und wurde gedreht). `arh.jpg` ist eigens gepackt: R Verdeckung, G Rauheit, B Höhe.
- Nicht verwendet, weil die Lizenz unklar ist: die Wasser- und Grastexturen aus den three.js-Beispielen,
  Asphalt aus Stunt Rally (Herkunft VDrift), die Rinden im EZ-Tree-Repo (liegen dort in Git LFS).

`meta` je Material (in `ground.json`): `layer` = Lage im Texturstapel, `scale` = Kantenlänge einer
Kachel in Metern, `gain` = Farbkorrektur zur Laufzeit (die Fotos selbst bleiben unverändert),
`structured` = gebautes Muster (Pflaster), das nicht vergrößert überlagert wird.

## Boden

**Zwei Masken je Kachel** (Worker, `data/build/ground.js`):

- `tMask` wie bisher: Straßen (R), Wasser (G), Wege und Plätze (B) als Distanzfelder – daraus zieht der
  Shader scharfe Kanten. Neu im Wasserkanal: landseitig ein Verlauf über rund 12 m (Uferzone),
  wasserseitig über rund 24 m (Tiefe); 0,5 bleibt die Uferlinie.
- `tClass` (neu, 512 px, RGBA): R Rasen, G Wiese, B Wald als weich gefilterte Anteile; im Alpha-Kanal
  die Art des Untergrunds darunter (natürlich, Acker, Sand, Fels, Eis, Schotter, Hof/Gewerbe,
  befestigt), ungefiltert gelesen. Unkartierter Boden gilt als Wiese, Wohngebiete als Gärten mit einem
  befestigten Streifen um jedes Gebäude.

**Shader** (`render/materials/ground.js`): Die Foto-Materialien liegen in zwei Texturstapeln
(`sampler2DArray`: Farbe + Höhe, Normale + Rauheit + Verdeckung) – zwei Abfragen je Material, zwei
Textur-Einheiten für alle 14. Gekachelt wird im Weltraster in zwei Maßstäben: die feine Kachel für die
Nähe, eine gut fünfmal größere, um 37° gedrehte moduliert sie und trägt die Struktur in die Ferne;
dahinter mitteln die Mipmaps zur Durchschnittsfarbe. Bewuchs wird gegen eine Rauschschwelle
entschieden (Flecken statt Schleier), an Materialgrenzen setzt sich durch, was höher steht (Steine vor
Fugen). Steile Hänge werden Fels, über der Schneegrenze liegt Schnee. Nässe steht dort, wo das
Material tief liegt (Fugen, Senken); Schnee füllt zuerst die Tiefen.

**Laden**: `render/materials/ground-library.js` holt die Bibliothek erst, wenn die erste Bodenkachel
da ist – nie beim Start –, packt sie in einem Worker und blendet sie in gut einer Sekunde ein. Bis
dahin, ohne Bibliothek und auf der Stufe `low` zeichnet derselbe Shader den Boden prozedural wie bisher.

| Stufe | Bodenstapel | Speicher (mit Mipmaps) |
|---|---|---|
| low | keine Bibliothek, prozedural | – |
| medium | Farbe 768 px, Relief 512 px, 14 Lagen | rund 64 MB |
| high | Farbe und Relief 1024 px | rund 157 MB |

## Bäume

`render/trees.js`. Sechs Gestalten – Eiche, Linde, Birke, Fichte, Kiefer, Strauch – wachsen beim
ersten Wald aus Kennzahlen (Stamm und Äste als verjüngte Schläuche, Laub als Zweigbilder; im Winter
tragen Laubbäume erzeugtes Geäst statt Laub). Wo sie stehen, legt der Worker fest
(`data/build/trees.js`): dicht im Wald, locker im Park, vereinzelt in Gärten; die Art folgt Breite,
Höhe und Landbedeckung (Nadelwald im Norden und im Gebirge, Kiefern am Mittelmeer, über der
Baumgrenze nichts).

- **Nah**: je Art zwei instanzierte Meshes (Rinde, Laub), mit Wind und Schatten. Obergrenze 56 Bäume
  auf `medium`, 220 auf `high`; im dichten Wald rückt der Übergang entsprechend näher.
- **Fern**: von jeder Art wird einmal ein Bild von der Seite und von oben aufgenommen – aus genau
  diesen 3D-Bäumen. Je Kachel zeichnet ein instanzierter Aufruf alle Bäume als Bildflächen
  (zur Kamera gedreht, plus Krone von oben). Höchstens 5200 Bäume je Kachel auf `medium`, 9000 auf `high`.
- **Übergang**: Punktraster über 12 m, jeder Baum an einer etwas anderen Entfernung; wo die Bildfläche
  einen Bildpunkt freigibt, zeichnet ihn der 3D-Baum.
- **Rückfall** (`low`, fehlende Bibliothek): die gemalten Kronen von früher, über denselben Weg.

Aus der Ferne zeigt der Waldboden statt Laubstreu das Kronendach; so liest sich der Wald auch dort
geschlossen, wo die Baumzahl gedeckelt ist.

## Wasser

Wellen aus einer Normalenkarte in drei gegeneinander laufenden Lagen (der Wind macht sie höher),
zum Ufer hin flacher. Die Farbe folgt der Tiefe – am Ufer heller und grüner –, am Rand läuft ein
heller Saum aus. Gespiegelt wird weiterhin der echte Himmel des Ortes (keine Gebäude, keine Bäume).
Im Grünen liegt am Wasser Kies statt Wiese. Die Tiefe ist aus dem Uferabstand geschätzt, nicht gemessen.

## Fernsicht

`render/materials/far.js`. Dieselbe Klassen-Maske wie nah (aus der Zoom-10-Kachel) und die
Durchschnittsfarben derselben Materialien – nah und fern passen deshalb zusammen. Dazu Schummerung aus
dem vollen Höhenraster (Neigung und Krümmung als Textur, feiner als das Netz), Kronendach über Wald,
Schläge auf Ackerland (dieselbe Funktion wie nah, in der Welt verankert), Fels an Steilhängen, Schnee
über der Schneegrenze, Wasser mit Himmelsspiegelung.

**Siedlungen** sind in der Fernsicht erzeugt, nicht abgebildet: Wohn- und Gewerbeflächen der Karte
bekommen Parzellen in Blöcken, je Viertel anders ausgerichtet – ein Dach je Parzelle (Ziegel, Blech,
Kies; im Gewerbe große Hallen), Garten oder Hof, Straßen um die Blöcke, bei Sonne ein Schlagschatten,
nachts ein Licht an der Hauswand. Kein einzelnes Haus stimmt; die echten Gebäude stehen nur im
Nahbereich. Sobald eine Parzelle kleiner als zwei Bildpunkte wird, verläuft das Muster zu seiner
Durchschnittsfarbe (und die Lichter zu einem Schimmer) – so flimmert nichts.

Das Raster der Fernsicht ist grob (rund 50 m je Punkt). Straßen und Gleise erscheinen deshalb nur als
Schneise im Wald, nicht als eigene Fläche; freies Land ist durchgehend bewachsen gemalt.

## Luftbild-Ebene (`features/imagery`, optional)

Quelle: „Sentinel-2 cloudless 2016“ von EOX IT Services, **CC BY 4.0**; Adresse in
`config.js → sources.imagery`. Nur dieser Jahrgang – die Mosaike ab 2018 stehen unter CC BY-NC-SA und
sind tabu. Verlangte Quellenangabe (steht im Bild, solange die Ebene aktiv ist):

> Sentinel-2 cloudless – https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)

Die Bilder (rund 10 m je Bildpunkt) färben die Landschaft und die Fernsicht; Straßen, Wege, Wasser
bleiben scharf aus den Kartendaten, in der Stadt behält Gebautes seine Farbe, und aus der Nähe
gewinnen die Materialien an Eigenfarbe. Geladen wird dreistufig über `TileIO` (Paket → Cache → Netz);
ein Paket kann Luftbilder mitbringen (`"imagery": { "path": …, "ranges": … }` in `pack.json`).
Schalter: Menü → Einstellungen; **Voreinstellung aus**; in der eingebetteten Vorschau nicht wählbar.

**Nicht gegen den echten Server geprüft** (von hier nicht erreichbar). Geprüft ist der Weg gegen
nachgestellte Kacheln des Testservers (`/mock/img/{z}/{y}/{x}.jpg`, ein künstliches Muster): Abruf,
Ausschnitt (nah, Zoom 13 → 14), Mosaik (fern), Lage in der Welt, Quellenangabe, Ein- und Ausschalten.
Offen: ob der Server Zoom 13 für diesen Jahrgang ausliefert und die nötigen CORS-Kopfzeilen setzt,
und wie die echten Farben unter TERRAs Licht wirken (`* 0.9` in den Shadern ist geraten).

## Bodendetails (nur `high`)

`render/ground-detail.js`: Grasbüschel als Teppich um die Figur (ein instanzierter Aufruf, rund
10 800 Büschel), nur auf vollen Rasen- und Wiesenflächen. Die Halme sind erzeugt; ihre Farbe folgt
dem Bodenfoto.

## Prüfen

Szenarien unter `tools/test/ground/` (Aufruf wie in `docs/CONTRIBUTING.md`, Bilder nach `$SHOTS`):

| Szenario | Zweck |
|---|---|
| `check.py` | beliebige Ansichten: `VIEWS=park,lake-shore SEASON=2 SUN=45 WX=rain Q=medium` |
| `matrix.py` | Abnahme: Stadt, Park, Wald, See × Tag, Abend, Nacht, Regen |
| `trees.py` | je Art vor den nächsten Baum treten |
| `atlas.py` | das aufgenommene Fernbild der Bäume ansehen |
| `imagery.py` | Luftbild-Ebene gegen die nachgestellten Kacheln |
| `count.py` | Zeichenaufrufe und Dreiecke je Ansicht |
| `lod.py` | Übergang 3D-Baum ↔ Fernbild aus der Nähe (Teleobjektiv), Wind an und aus |
| `flow.py` | Abläufe: Luftbild aus dem Cache nach Neuladen, Qualitätsstufe im Lauf wechseln, Orbit und zurück |
| `base.py` | Standbilder aller Ansichten bei Tageslicht (Vorher/Nachher); den Rückfall ohne Bibliothek zeigt `NOLIB=1` in `check.py` |

`views.py` hält die benannten Ansichten im Zürich-Paket (Altstadt, Limmat, Platzspitz, Wald am
Adlisberg, Acker, Zürichsee) und Helfer: Jahreszeit erzwingen (`world.tiles.seasonOverride`),
Sonnenstand an einem anderen Tag des Jahres, Warten auf Bibliothek und Bäume.

## Bekannte Grenzen

- Die Schneegrenze und alles Alpine (Fels an Steilhängen, Schnee auf Gipfeln) sind gebaut, aber im
  Zürich-Paket nicht zu sehen: Dessen Relief ist schematisch und bleibt unter 900 m.
- Bildraten sind nur in Software gemessen worden; echte Telefone fehlen.
- Der Boden-Shader ist deutlich aufwendiger als vorher. Je Bildpunkt wird meist ein Material gelesen
  (vier Abfragen), an Grenzen zwei bis drei.
- Einzelbäume, Alleen und Hecken stehen nicht in den Kartendaten dieses Schemas; Straßenbäume fehlen.
- Im Wasser spiegeln sich weder Häuser noch Bäume.
- Das Fernbild eines Baums zeigt eine feste Seitenansicht. Helligkeit und Farbe passen zum 3D-Baum,
  die Umrisse nicht genau; im Übergang (12 m) ist das aus der Nähe zu sehen, wenn man darauf achtet.
- Die feine Kachelung rechnet mit 32-Bit-Weltkoordinaten. Weiter als etwa 50 km vom Landepunkt kann sie
  unruhig werden; die Welt wird erst nach 150 km neu verankert.
- Steine, Schilf und Feinrelief (Kür) gibt es nicht.

## Aufwand

Gemessen auf `medium` mit den voreingestellten Ringen, Winter (kahle Bäume sind am teuersten), ein
Bild samt Schattenbild; in Klammern ohne Schattenbild. „Vorher“ ist der Stand vor diesem Ausbau.

| Ansicht | vorher | nachher |
|---|---|---|
| Altstadt aus der Luft | 61 Aufrufe, 1,11 Mio. Dreiecke (46 / 0,69) | 67 Aufrufe, 1,13 Mio. (50 / 0,70) |
| Park aus der Luft | 55 Aufrufe, 1,04 Mio. (41 / 0,60) | 71 Aufrufe, 1,15 Mio. (51 / 0,67) |
| Wald aus der Luft | 55 Aufrufe, 0,51 Mio. (43 / 0,38) | 68 Aufrufe, 0,69 Mio. (51 / 0,50) |

Texturen im Speicher: vorher 42–52, nachher 80–95 (davon zwei Stapel mit je 14 Lagen).
