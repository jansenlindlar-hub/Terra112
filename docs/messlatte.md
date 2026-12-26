# Messlatte

Gemessen mit Node 22.24.0 auf 2 Kernen. Nachrechnen: `node tools/messen/messlatte.mjs`.

## Versteht es, was man sagt?

| Probe | Ergebnis |
|---|---|
| Wünsche mit festgelegter Erwartung (`tools/test/wuensche.txt`) | 355 von 356 |
| Durchgesehene freie Sätze (`tools/test/saetze.txt`), aus denen etwas wird | 1003 von 1003 |
| Probe 2: 60 Sätze, die vorher niemand benutzt hat, beim ersten Lesen (`tools/test/frisch.txt`) | 48 richtig, 80 % |
| Probe 3: 100 Sätze, die vorher niemand benutzt hat, beim ersten Lesen (`tools/test/frisch.txt`) | 83 richtig, 83 % |

Die Proben sind von Hand beurteilt, beim ersten Lesen und bevor irgendetwas verbessert wurde. Sie sagen am meisten.

## Fällt ihm immer wieder Neues ein?

| Was | Ergebnis |
|---|---|
| Bauteile, aus denen es kombiniert: Dinge, Wesen und Gebäude | 672 |
| Kleidung, Haare und Dinge für die Hand | 199 |
| Arten von Orten, Themen, in denen sie erscheinen | 71, 32 |
| Erfindungen aus 400 zufälligen Aufgaben | 388 gelungen, 358 davon verschieden aufgebaut (92 %) |
| Wie ähnlich ist jede ihrer ähnlichsten Vorgängerin? (0 fremd, 1 gleich) | im Mittel 0,53 |
| Orte aus 400 Startzahlen | 373 verschieden bestückt (93 %), 39 Arten und 32 Themen kamen vor |

Bei Erfindungen zählt der Aufbau: welche Teile, wie verbunden, worauf stehend; eine andere Farbe ist nichts Neues. Bei Orten zählt, was dort steht, nicht wo.

## Bringt das Lernen etwas?

500 Aufgaben, die beim Üben nicht vorkamen, je Verfahren dieselben und je Aufgabe 5 Millisekunden. Die mitgelieferte Erfahrung stammt aus 3903 gelösten Übungsaufgaben (`tools/evolve/erfahrung.mjs`).

| Verfahren | Mittlere Note des besten Entwurfs | Unterschied zum Würfeln (95-%-Bereich) | Gewonnen gegen Würfeln | Versuche je Aufgabe |
|---|---|---|---|---|
| nur würfeln | 1,674 | – | – | 226 |
| würfeln, das Netz wählt vor | 1,683 | +0,009 (0,001 bis 0,016), +0,5 % | 202 von 500 | 71 |
| gute Entwürfe abwandeln | 1,705 | +0,030 (0,021 bis 0,039), +1,8 % | 257 von 500 | 223 |
| abwandeln und mit Erfahrung anfangen | 1,997 | +0,323 (0,295 bis 0,351), +19,3 % | 368 von 500 | 203 |

Erfahrung gegen dieselbe Suche ohne Erfahrung: +0,293 (0,266 bis 0,321). Der ganze Bereich liegt über null: Das Lernen hilft. Das kleine Netz wählt im Spiel nur dann vor, wenn es dort eine solche Probe bestanden hat.

## Ist alles lösbar?

Ein unsichtbarer Testspieler spielt, bevor ein Mensch es tut.

| Was | Ergebnis |
|---|---|
| Lichtstrahl-Rätsel mit 3000 Startzahlen: ungelöst zu Beginn und lösbar | 3000 von 3000 |
| Karstquelle, Bedürfnisse, Wege, Burgen von innen, Höhle (`tools/test/auftrag.test.mjs`) | 21 von 21 Prüfungen bestanden |
| Geschichten vom ersten Zeichen bis zum veränderten Ort (`tools/test/abenteuer.test.mjs`) | 12 von 12 Prüfungen bestanden |
| erfundene Spiele, Rennen, Ringflug, Tauchen, Lore, Brett (`tools/test/spiele.test.mjs`) | 28 von 28 Prüfungen bestanden |
