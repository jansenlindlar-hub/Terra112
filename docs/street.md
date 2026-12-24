# Nahbereich: Ausstattung, Plakate, Menschen mit Tätigkeit, räumlicher Ton

Fassung 6 kümmert sich um das, was man auf Augenhöhe sieht und hört: Tische vor dem Café, Plakate an der Wand,
die Bank am Wasser, die Tram, die näher kommt. Dieses Dokument beschreibt, wie das gebaut ist – und wo es aufhört.

## Ein System für alle Orte

Es gibt keine Sonderfälle für Zürich, für eine Kamera oder für Testkoordinaten. Jede Gruppe hängt an einem
Karteneintrag und hat einen Anker, eine Richtung, einen Platzbedarf und geduldete Nachbarn:

| Anlass in den Kartendaten | Was entsteht | Wo genau |
| --- | --- | --- |
| Lokal (Café, Restaurant, Bar, Bäckerei …) | Bistrotisch mit zwei verschieden gedrehten Stühlen, Tasse, Zeitung, Menütafel, Kübel; je nach Breite der Front ein bis drei Tische | an der Fassade, an der auch das Ladenschild hängt; der Durchgang davor bleibt frei |
| Laden | Markise (unter dem Schild, nie zwei dicht beieinander), selten Kübel, sehr selten ein Fahrrad (beim Veloladen immer; nie zwei innerhalb von 60 m) | an der Ladenfront |
| Haltestelle (Tram, Bus) | Plakatvitrine (leuchtet schwach), Bank mit dem Rücken zur Wand, ein Warteplatz | an der nächsten Wand mit freier Fläche; der Warteplatz am Rand, nie auf der Fahrbahn |
| Hauswand in dichter Stadt | Kulturplakate im Eisenrahmen (zwei, wo der Platz reicht, sonst eines), daneben ab und zu ein kleiner Zettel mit Klebestreifen | nur am Wandpfeiler zwischen zwei Fensterachsen oder an fensterlosen Wänden; nie an Ladenzeilen, Fensterbändern, Glasfassaden, Häusern mit Fensterläden, Türen |
| Haustür im Wohnviertel | Kübel neben der Tür; in lockerer Bebauung an kleinen Häusern ein Holzstapel an der Wand | neben der Tür, die Tür selbst bleibt frei |
| Ufer mit Weg oder Straße | Bank mit Blick aufs Wasser; an Fluss, See und Hafen im bebauten Gebiet Festmacher | Bank 2,2 m vom Rand, davor frei; Festmacher 0,6 m vom Rand |
| freies Ufer | Schilf in Gruppen, Steine an der Wasserlinie | nicht in der Nähe von Häusern, keine Stadtmöbel |
| Fels und Sand (Landbedeckung) | Steingruppen in abgestufter Größe: viele kleine, wenige große | verstreut |
| Weg durch Wald und Feld | im Wald Holzstapel und Steine am Wegrand, im Feld selten ein Stein | unregelmäßiger Abstand, nicht am Haus |
| Fahrbahn mit Häusern am Rand | Gully am Bordstein | etwa alle 34 m, bündig in der Fahrbahn |

Frei bleiben immer: Fahrbahnen und Gleise in voller Breite, die Mitte jedes Fußwegs, Türen, Wasser, das Innere
von Häusern und alles, was schon steht. Geprüft wird das ganze Objekt samt Rand, nicht nur sein Mittelpunkt.
Fehlt der Anlass oder der Platz, bleibt die Stelle leer.

**Stabil.** Jede Variante (ob, wo, welche Farbe, welches Motiv, wie gedreht) folgt aus Kachel, Lage im
Halbmeter-Raster, Karteneintrag und Objekttyp. Sprache, Kamera, Grafikstufe, Tageszeit und Wetter würfeln nichts neu
(geprüft: `tools/test/props-stable.py`). Ein Objekt gehört der Kachel, in der sein Anker liegt – an Kachelgrenzen
entsteht nichts doppelt.

**Jahreszeit und Wetter.** Im Winter bleiben die meisten Markisen eingerollt und die meisten Tische weg, das
Freibad- und das Seekino-Plakat weichen anderen Motiven, die Pflanzen stehen still. Bei Regen verschwinden Tasse
und Zeitung vom Tisch, und niemand bleibt draußen stehen.

## Wie es gebaut ist

```
data/build/props.js   Worker: Regeln → kompakte Standorte je Kachel
                      (Instanzen 9 Zahlen, Plakate 7, Kollisionskreise 4, Orte für Klang und Menschen 5)
data/tile-builder.js  ruft buildProps beim ersten Laden (wenn die Kachel schon nah ist) und bei der
                      Nachforderung der Details (job.only === 'detail')
world/tile-manager.js behält die Standorte je Kachel (rec.propData), legt sie unter 200 m an, gibt sie ab 340 m
                      wieder frei – und bei Kachel-, Orts- und Stufenwechsel sowie beim Abbruch
world/props.js        Hauptthread: 15 Vorlagen aus assets/library/street/umgebung (ein Material, Vertexfarben),
                      EIN InstancedMesh je Vorlage für die ganze Welt, gefüllt mit dem, was um die Kamera liegt;
                      Plakatflächen als ein Netz je Kachel; Kontaktschatten; Kollisionskreise
render/posters.js     zwölf Motive auf einer Zeichenfläche, ein gemeinsames Bild je Sprache
world/collision.js    setSolids / pushOut: große feste Dinge halten die Figur auf, Kleinteile nicht
```

**Sichtweiten** (Grundstufe auf Telefonen, `tier.props = 1`): Kleinteile (Tasse, Zeitung, Gully) bis 14 m, Gruppen
(Tisch, Stuhl, Tafel, Kübel, Fahrrad, Festmacher, Steine, Schilf, Holz) bis 48 m, große Formen (Markise, Bank,
Plakatrahmen) bis 150 m. Jede Instanz schrumpft im äußeren Fünftel ihrer Sichtweite weich auf nichts; neu gefüllt
wird, wenn sich die Kamera 3 m bewegt hat. `tier.props` ist ein eigener Schalter (`core/quality.js`): 0 auf der
einfachen Stufe, 1 auf „Ausgewogen“, 1,1 auf „Hoch“ am Telefon, 1,25 am Schreibtisch.

**Kosten.** Höchstens 15 Zeichenaufrufe für alle Gegenstände zusammen, einer für die Kontaktschatten, ein bis
zwei je naher Kachel für die Plakate. Die Zahl gleichzeitig gezeichneter Instanzen ist je Vorlage gedeckelt
(z. B. 40 Tische, 80 Stühle, 10 Fahrräder); zu viele → die nächsten gewinnen. Keine neue Datei und keine neue
Tonquelle je Haus.

## Plakate

Die Motive sind fiktive Kulturplakate (Jazz am Fluss, Seekino, Markt, Bühne, Bergluft, Velo, Freibad …), auf
Deutsch und Englisch, ohne echte Werbung und ohne Fahrplanangaben. Bedruckte Fläche 70 × 105 cm, 2 mm vor dem
Rahmen; Unterkante des Rahmens 92 cm über dem Boden. Nie zwei gleiche nebeneinander. Papier ist je Plakat
unterschiedlich ausgeblichen und fleckig, hier und da löst sich eine untere Ecke; Zettel ohne Rahmen tragen
Klebestreifen. Der Leuchtkasten an der Haltestelle leuchtet nachts schwach, Papier bleibt matt.

## Menschen mit Tätigkeit

Rund ein Drittel der Passanten bleibt stehen: an der Haltestelle (wartet), vor der Plakatwand (liest), zu zweit am
Ufer (schaut aufs Wasser). Die Orte kommen aus der Ausstattung. Wer geht, weicht Tischen, Bänken und Kübeln aus.
Stehende erscheinen nicht vor den Augen (Abstand beim Aufstellen über 20 m) und gehen nach 25–75 s wieder.

**Grenze:** Sitzen, eine Tasse heben, Zeitung lesen gibt es nicht. Die Figuren haben neun Bewegungen (stehen,
gehen, laufen); für alles andere fehlen Bewegungsdaten. Die Stühle am Café bleiben deshalb leer.

## Räumlicher Ton

`audio/spatial.js` erweitert die erzeugte Klanglandschaft um Klänge, die an Dingen der Welt hängen:

| Klang | Quelle | Verhalten |
| --- | --- | --- |
| Wasser | die zwei nächsten Uferstellen | langsamer Wellengang, im Regen leiser |
| Geschirr | Tische eines Cafés im Umkreis von 34 m | einzelne Klänge mit Pausen von 1,4–6 s; nicht nachts spät, nicht bei Regen |
| Tram | die nächste Tram aus dem Verkehr | Rollen und Singen der Räder wachsen mit dem Tempo; die Glocke schlägt nur, wenn diese Tram fahrend näher kommt, und dann frühestens nach 28 s wieder |
| Reifen | das nächste fahrende Auto | auf nasser Fahrbahn heller |
| Schritte | Untergrund unter der Figur | Pflaster, Asphalt, Kies, Gras, Waldboden, Erde, Sand, Fels; nass mit Platschen oder Schmatzen |

Gehört wird am Ort der Kamera in ihrer Blickrichtung: Lautstärke nach Abstand (auch in der Höhe – von oben dünnt
der Straßenklang aus), Stereo-Lage nach der Richtung, dumpfer und leiser, wenn ein Haus dazwischen steht. Vier
Dauerstimmen, dazu kurze Einzelklänge; ein Begrenzer vor dem Ausgang fängt Spitzen ab. Stummschalten, Freigabe
durch eine Geste und die Pause im Hintergrund gelten unverändert für alles.

## Was fehlt

- Auslagen vor Läden, Briefkästen, Zäune, Tore, Poller, Abfallbehälter, Linienpläne, Brüstungen, Steintreppen,
  Stege: dafür gibt es keine Vorlagen im Paket.
- Wurzeln, Totholz im Bestand, Felsspalten: nur Holzstapel und Steine am Weg.
- Das Zürcher Ufer hat keine Kaimauer (das Gelände fällt flach ins Wasser); Festmacher und Bänke stehen deshalb
  auf dem flachen Rand.
- Sitzende Menschen (siehe oben).
- Der Höreindruck ist nicht geprüft – nur die Rechnung dahinter (Lage, Pegel, Dämpfung).
