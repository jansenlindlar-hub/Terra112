# Prüfbericht Fassung 13

Stand: 26. Dezember 2026, Version 0.13.0. Geprüft wurde in Node 22, in Chrome mit Software-Grafik (SwiftShader) und in WebKitGTK 2.52, derselben
Browser-Engine wie in Safari, auf einem Computer mit zwei Kernen. **Ein echtes Telefon stand nicht zur Verfügung.** Bilder je Sekunde, Wärme, Akku und
die Speichergrenze von Safari sind offen. **Den Ton hat niemand gehört;** er ist gemessen, nicht angehört.

## Der Auftrag, Punkt für Punkt

| Schritt | Ergebnis | Womit es sich prüfen lässt |
|---|---|---|
| 1 Was der Spieler sieht | Aufgesetzt wirkten Teile aus drei Gründen: ein Stoff je Netz statt je Fläche, keine Übergänge, zu viel Grundlicht | `?pruefung=kueste&ansicht=grau`, `kenn`, `streif` |
| 2 Referenzszene | Kalkküste mit fester Saat, fester Fahrt, vier Lichtern, drei Diagnoseansichten; im Spiel im Menü unter GENESIS | `?pruefung=kueste&t=0.55&licht=regen` |
| 3 Material | Kennung je Dreieck vom Entwurf bis zur Fernstufe; Kalkstein, Holz, Eisen, Horn, Haut, Laub, Tuch mit eigenem Verhalten trocken und nass | `auftrag.test.mjs`: Material |
| 4 Form und Verankerung | Tiefe Torkammer mit Anschlag, hohle Schwelle, Fundamentsteine, Regenläufer, Wasserlinie am Steg, Kontaktschatten | Fahrt, Stelle 0,79 bis 1 |
| 5 Konstruktionsregeln | Träger, Verfahren, Bausteine, Werkteile; bewohnte Schildkröte, laufendes Haus, Pilzhaus und frei Erfundenes nutzen dieselben Verfahren | „Bau eine Schildkröte mit einer Stadt darauf“ |
| 6 Rechenleistung | Drei Stufen aus demselben Plan; Burgen fern im Mittel mit 1 413 statt 112 793 Dreiecken, 96,9 % gleiche Silhouette (Startzahlen, die beim Bauen nicht benutzt wurden) | `auftrag.test.mjs`: Fernstufe |
| 7 Urteil der Familie | Nur Sichtbares zählt: Startzahl 97 mit Schmuck 0,51 und 0,99 bekommt dieselbe Note; Farbvarianten sind dieselbe Idee; freiwillige A/B-Fragen | `auftrag.test.mjs`: Saat 97 |
| 8 Lebende Küste | Dorf, Hafenstadt mit Vierteln, Höhle, Siedlung im Meer, Berufe, Handel; Karstquelle mit zwei Lösungen und dauerhaften Folgen; GENESIS baut weiter | `auftrag.test.mjs`: Karstquelle, Nöte |
| 9 Ergebnis | Messung vor und nach den Änderungen, Bilder, Fahrt, Prüfungen; dazu frei Erfundenes ohne Sonderfall im Code | `docs/messung.md`, `docs/bilder-13/`, „Bau etwas, das aus Wind Licht macht“ |

## Verstehen, Neues, Lernen

Alle Zahlen stehen in `docs/messlatte.md` und lassen sich mit `node tools/messen/messlatte.mjs` nachrechnen. Die wichtigsten:

- 356 von 356 Wünschen mit festgelegter Erwartung werden richtig gelesen (zwei Erwartungen wurden angepasst, weil heute etwas Besseres entsteht:
  „Katzentempel“ ist ein ganzer Ort). Dazu gibt es 1 199 durchgesehene freie Sätze.
- Von 100 Sätzen, die vorher niemand benutzt hatte, waren beim ersten Lesen **83 richtig**, in der Probe davor 48 von 60. Geschrieben und beurteilt
  wurden sie in der Entwicklung, nicht von Spielern. Es bleibt also etwa jeder sechste ungewohnte Satz, bei dem etwas fehlt oder etwas anderes entsteht.
- Wünsche an den Erfinder („Erfinde etwas, das …“) sind schwerer: 26 von 40 und, nach einer Überarbeitung, 19 von 30 neuen Sätzen waren beim ersten
  Lesen richtig. Die Fehlschläge beider Proben sind behoben und stehen jetzt in den Tests; für den nächsten neuen Satz gilt etwa zwei von drei.
- Bei gleicher Rechenzeit sind die Entwürfe des Erfinders mit Erfahrung **rund 20 % besser bewertet** als beim Würfeln (95-%-Bereich 18 bis 21 %). Das
  kleine Netz zur Vorauswahl bringt nichts Messbares und bleibt deshalb aus, bis es im Spiel eine Probe besteht.
- 400 von selbst gebaute Orte: 93 % sind verschieden bestückt. Vor den Themen waren es 11 %.

„Besser bewertet“ heißt: nach den eigenen Noten von GENESIS (Silhouette, Bezug zur Umgebung, Spielwert, Neuheit, Kosten). Ob Menschen es schöner finden,
ist nicht geprüft. Eine allgemeine Intelligenz ist es nicht.

## Last

Die vollständige Messung steht in `docs/messung.md`: dieselben acht Ansichten und dieselbe Fahrt vor und nach den Änderungen, bei gleicher innerer
Auflösung. Zeichenbefehle, Dreiecke und Speicher gelten für jedes Gerät. Die Bildzeiten dort stammen vom Prozessor dieses Computers und taugen nur zum
Vergleich der beiden Stände. Weil der gemietete Rechner nicht immer gleich schnell ist (derselbe Stand brauchte eine Stunde später ein Viertel mehr), liefen beide
Stände für die Bildzeiten gleichzeitig und zeichneten abwechselnd je vier Bilder. Wie sich ein schlanker Schattierer für die Ferne schlägt, steht in `docs/fernstoff.md`.

**Mehr Welt kostet mehr Zeit.** An gleichen Stellen rechnet dieser Computer an einem Bild in der Natur 3 bis 8 % länger als vorher, an der Küste 13 %, unter
Wasser 19 %, im Dorf 23 %, am Hafen 36 % und auf der ganzen Fahrt 19 %. Dorf und Hafen gab es vorher nicht. Auf der Fahrt sind es im Median 433 000 statt
286 000 Dreiecke und 114 statt 103 Zeichenbefehle. Software-Grafik gewichtet Dreiecke viel stärker als ein Grafikchip, und auf dem iPhone fällt jetzt Verdecktes weg;
dort dürfte der Unterschied kleiner sein. **Das ist eine Schätzung, kein Messwert.**

* Laden: Bis man in der Welt steht, dauert es gleich lang (hier 29,1 und 29,2 s). Die Küste mit 33 statt 7 Bauwerken ist nach 49,1 statt 51,0 s fertig, mit 160 statt
  220 Rucklern über 50 ms im Hauptfaden; der längste dauert 3,1 statt 2,9 s.
* Speicher: Grafik 209 bis 244 MB statt 232 bis 251 MB (Schätzung aus den Aufrufen), Hauptspeicher 20 bis 57 MB mehr als vorher.
* Regelung im Maßstab eins zu sechs: Median 30,5 statt 27,8 ms bei niedrigerem Pegel. Mehr Inhalt heißt auch hier: Sie muss mehr zurücknehmen.

## Die Tests

`node --test tools/test/*.test.mjs`: **355 Prüfungen in 35 Dateien, alle bestanden.** Neu seit 0.12.1 sind `auftakt`, `auftrag`, `entlastung`, `erfinder`, `laub`, `meer`, `notstimme`, `orchester`, `ortsklang`, `rasen`, `reise`, `saetze`, `schilder`, `schoepfung`, `vorrat`, `wasser`, `wuensche`. Nach diesem Durchgang änderten sich nur noch der
Ankunftsort an der Kalkküste, Texte und Bilder; die Prüfungen zu Küste und Schöpfung liefen danach noch einmal.

## Im Browser durchgespielt

Gespielt hat ein Programm mit denselben Eingaben wie ein Mensch: Stick, Umsehen, Knopf, Antworten.

* Referenzküste: die ganze Fahrt bei Mittag, Abend, Regen und bedecktem Himmel, dazu drei Diagnoseansichten; ein Film der Fahrt.
* Karstquelle: von den Zeichen bis zu den Folgen in Dorf, Hafen und Meer; danach gespeichert, neu geladen, alles noch da. Beide Lösungen sind
  zusätzlich als Test abgesichert (`auftrag.test.mjs`).
* Von selbst Gebautes: Dörfer, Lager, Märkte und Festplätze mit Themen, je ein Rätsel, eine Aufgabe oder ein Spiel darin.
* Wünsche: Tiere, Fabelwesen, bekleidete Figuren und Berufe, Häuser mit Stockwerken und auf Stelzen, Orte, Welten, Wetter, Jahreszeiten, Wege,
  „mach es größer“, „mach das rückgängig“; dazu Kampf, Reiten, Fliegen, selbst ein Wesen sein.
* Wasser: ins Meer und in einen gewünschten See gegangen, geschwommen, getaucht, an anderer Stelle wieder heraus.
* Unterwelt: gewünschtes Portal, Eingang von oben gefunden, Höhle mit begehbaren Wasserläufen.
* Speichern und neu laden: Orte, Themen, Kleidung, Wasser, Wege und Gelerntes sind wieder da. Ein Spielstand aus der veröffentlichten Fassung
  0.12.1 wird übernommen.
* Safari-Engine (WebKit 2.52.6): dieselbe App mit zwölf Wünschen, darunter eine Erfindung, ein Schloss mit Garten, eine Schildkröte mit Stadt, eine Burg
  unter Wasser und ein See, in dem getaucht wurde. Keine Meldung in der Konsole. Es ist nicht die App auf dem Startbildschirm eines iPhones.
* Offline: einmal geöffnet, dann den Server abgeschaltet und neu geladen. Das Spiel startet aus dem Speicher des Geräts, die Welt entsteht, Wünsche
  werden verstanden und gebaut.

## Beim Prüfen gefunden und behoben

* **Wiese:** Lief man schnell, fehlte vor den Füßen für einige Bilder ein ganzes Feld Gras, weil der Vorrat der feinsten Halme voll war. In einer
  Probe mit 434 Aktualisierungen war er 260-mal voll. Aufgefallen ist es erst im Film der Fahrt. Jetzt wächst der Rest in der nächsten Sorte weiter
  (`rasen.test.mjs`).
* **Regelung:** Blieb ein Gerät dauerhaft unter elf Bildern je Sekunde, hielt die Regelung jedes Bild für einen Ausreißer und nahm nichts zurück. Das
  zeigte die Messung mit arbeitender Regelung. Jetzt gelten fünf sehr langsame Bilder hintereinander als Überlast (`entlastung.test.mjs`).
* **Verdecktes wurde mitgerechnet:** Zwei selten gebrauchte Zeilen im gemeinsamen Zeichenprogramm konnten Bildpunkte verwerfen. Auf Apples Grafikchips
  genügt das, damit verdeckte Flächen voll gerechnet werden (Apple, WWDC 2020, „Optimize Metal Performance for Apple silicon Macs“); so war es auch in der
  veröffentlichten Fassung. Jetzt kommen 9 von 16 undurchsichtigen Stoffen der Welt und 7 von 8 der Höhle ohne aus, darunter Land, Bauwerke und Wesen, und alles
  Undurchsichtige wird von vorn nach hinten gezeichnet. Das Bild ist Punkt für Punkt dasselbe (`render/schnitt.js`). **Was es auf dem iPhone bringt, ist nicht
  gemessen:** Hier gibt es keinen solchen Grafikchip.
* **Erfinder:** Vier frei formulierte Wünsche ergaben Bauwerke, die mit dem Wunsch nichts zu tun hatten. Jetzt liest er Zweck und Kraft aus dem Satz,
  und jedes Teil im Bauwerk arbeitet für den Zweck (`erfinder.test.mjs`).
* **Angesetzte Beine und Räder** benutzten dieselben Gelenke wie der lebendige Körper: Ein Hai mit Beinen fiel auseinander.
* **Eisen** rostete in Orange. Es ist jetzt dunkel und matt, der Rost braun.
* **Blätter und Blüten** hatten schwarze Spitzen: Wo alle Punkte einer Reihe zusammenfallen, gab es keine Richtung für das Licht. Palmen bestanden aus
  breiten Lappen; jetzt haben sie Wedel aus einzelnen Fiedern.
* **„Mach Feuer“** löschte das Lagerfeuer, und „eine Burg unter Wasser“ stand an Land.
* **Belohnungskarte, große Schrift und die Warnung vor der Unterwelt** konnten übereinander liegen. Jetzt wartet die Schrift, und die Karte tritt zurück.

## Bilder

In `docs/bilder-13/`, links jeweils vorher, rechts jetzt: `kueste`, `hafen`, `dorf`, `schale` (auf der Schildkröte) und `tor` gegen den Stand vor diesem Auftrag;
`wiese`, `ufer`, `wald` und `wasser` gegen die veröffentlichte Fassung 0.12.1. `erfindungen.jpg` zeigt vier frei formulierte Wünsche im laufenden Spiel.

## Nicht geprüft

* Ein echtes iPhone: Bilder je Sekunde, Wärme, Akku, Speichergrenze. Dafür gibt es im Spiel die Messfahrt (Menü, GENESIS, „Kalkküste“).
* Wie Ton, Stimmen und Musik klingen. Pegel, Übersteuerung und Schleifennähte sind gemessen, gehört hat es niemand.
* Ob die Orte Menschen gefallen. Beurteilt wurden sie nach Regeln, von der Familie von GENESIS und anhand von Bildern in der Entwicklung.
* Ein Spielstand, der über Wochen gewachsen ist.

## Bekannte Schwächen

* Von ungewohnten Sätzen wird etwa jeder sechste beim ersten Mal nicht ganz getroffen. Dann fehlt ein Teil, oder es entsteht etwas Ähnliches.
* Manches kennt der Baukasten nur ungefähr: Eine Wüste ist Sand mit Kakteen, fliegende Bücher und Schlittschuhe gibt es noch nicht.
* Menschen sind schlicht: Gesichter aus Formen, keine eingescannten.
