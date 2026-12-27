# Versuchsdatei

Festgelegt vor dem entscheidenden Lauf. Die Zahlen, mit denen das Programm rechnet, stehen in `tools/kern/plan.mjs`; diese Datei erklärt sie. Danach wird nichts mehr geändert. Eine spätere Änderung am Kern beginnt eine neue Versuchsreihe mit neuen Abschlussfällen.

## Die Frage

Kann GENESIS etwas erfinden, das ihr hilft, die nächste Erfindung schneller und besser zu machen?

Drei Teilfragen, getrennt gemessen:

1. **Vorrat:** Löst sie mit dem Gelernten mehr fremde Aufgaben, und billiger?
2. **Kette:** Was geschieht mit der zweiten Entwicklung, wenn das erste Werkzeug fehlt?
3. **Verfahren:** Lernt eine frische Kopie schneller, wenn sie nur die neue Art zu suchen bekommt, ohne Werkzeuge und Erinnerungen?

## Aufgaben

Eine Aufgabe sind sechs oder acht Beispiele „Eingabe → gewünschtes Ergebnis“. Gesucht ist das Verfahren. Zwölf weitere Eingaben bleiben beim Prüfer. Familie, Name und Lösung stehen nie in der Aufgabe.

| Gruppe | Familien | Verfahren | wozu |
|---|---:|---:|---|
| Lernen (L1 bis L10) | 10 | 98 | daran darf gelernt werden |
| Entwicklung: 31 Verkettungen, N1, N2 | 3 | etwa 45 | Auslese der Werkzeuge, Wahl der Methode, meine eigene Entwicklung |
| Abschluss, geübte Art | 10 | 97 | dieselben Familien, frische Zahlen |
| Abschluss, Ketten | 8 | 103 | zwei Eingaben, erst verknüpft, dann ausgewertet; kommt beim Lernen nicht vor |
| Abschluss, fremd (M1 bis M8) | 8 | 59 | Gedanken, die beim Lernen nicht vorkommen |

Kein Abschlussverfahren tut dasselbe wie ein Lern- oder Entwicklungsverfahren; ein Programm vergleicht dafür die Ergebnisse auf gewürfelten Eingaben, nicht die Namen (`abschluss.mjs · doppelt`). Beim Entwickeln habe ich keine Abschlussaufgabe gelöst. Ihre Startwerte entstehen aus der Kennung des eingefrorenen Quelltexts, also erst mit dem Einfrieren.

Die Beispiele aus dem Auftrag (Schalter und Lampe, Wasserheber, Lastenaufzug) sind Entwicklungsfälle und werden nur als solche berichtet. Für Versuch A gibt es acht zurückgehaltene Regeln, für die geänderten Bedingungen sechzehn zurückgehaltene Paare.

## Budget, Grenzen, Abbruch

- **4.000.000 Schritte** je Aufgabe. Ein Schritt ist ein angefasster Wert, auch in Werkzeugen, beim Vergleichen und beim Austausch im Schwarm.
- Gescheitert, falsch oder zu spät zählt als Fehlschlag mit vollem Budget.
- Ausdrücke bis 200 Zeichen, Verschachtelung bis 60, Werkzeuge dürfen sich nicht selbst enthalten.
- Speicher: höchstens 3 GB je Prozess. Die Bibliothek darf höchstens so groß werden wie die Aufzeichnung, mit der sie verglichen wird.
- Lernlauf: 400 Aufgaben, fünf unabhängige Läufe. Umbau der Methode: zwei Läufe zu 14 Minuten.
- Der Lauf endet, wenn alle Teile fertig sind. Es wird nicht nachgelegt, wenn ein Ergebnis nicht gefällt.

## Woran Qualität erkennbar ist

Ein Verfahren ist richtig, wenn es **alle zwölf** verborgenen Eingaben trifft (Abweichung unter einem Zehntausendstel). Ein Teilerfolg zählt nicht.

**Zielmarke:** mehr richtige Abschlussaufgaben als jede Vergleichslösung in höchstens der halben Zeit. Dafür läuft die gelernte Fassung zusätzlich mit halbem Budget, und die Zeiten aller Fassungen werden in einem Prozess reihum an derselben Aufgabe gemessen.

## Fassungen im Vergleich

| Fassung | was sie hat |
|---|---|
| einfach | alle Ausdrücke der Größe nach, Gleichwertiges nur einmal. Die stärkste einfache Lösung, die ich kenne |
| leer, Urmethode | der neue Kern vor dem Lernen, Methode von Hand |
| leer, neue Methode | nur die selbst gebaute Art zu suchen |
| halb gelernt | nach 200 Aufgaben |
| gelernt, Urmethode | Werkzeuge ja, neue Methode nein |
| gelernt, neue Methode | beides |
| gelernt, halbes Budget | beides, 2.000.000 Schritte |
| Aufzeichnung | alte Lösungen der Reihe nach, auf gleichem Platz wie die Bibliothek |
| nach dem Neustart | neuer Prozess, bekommt nur die Datei |

Der bisherige GENESIS-Kern (Evolution) kennt keine Reihen. Er tritt an 72 Aufgaben mit zwei Zahlen an, je eine Sekunde.

## Die einzelnen Prüfungen

**Kette.** Aus jedem Lernlauf bis zu vier Paare (B steckt in C), vom Kern gebildet, vom Programm ausgewählt. Zwei Kopien starten vom gesicherten Stand unmittelbar vor C. In einer fehlt B samt Kopien, Nachfahren und den Lösungen, in denen es steckt. Gemessen wird sofort an 240 fremden Aufgaben und noch einmal nach 100 weiteren Lernaufgaben. Neu erfinden ist erlaubt und zählt zum Aufwand.

**Verfahren.** Nur die Methode wandert in eine frische Kopie. Alte und neue lernen die Familien M1 bis M8 (nach der Abschlussprüfung, mit Wegwerfkopien). Vorab festgelegte Leistung: das, was die alte Methode nach 160 Aufgaben erreicht. Gezählt wird, wie viele Aufgaben und Schritte die neue bis dorthin braucht. Ein Programm prüft, dass in der Methode kein Werkzeug und keine Lösung steckt (`methode.js · nurMethode`).

**Schwarm.** Eine Suche mit ganzem Budget, vier verschiedene ohne Austausch mit je einem Viertel, vier mit Austausch. Jeder ausgetauschte Fingerabdruck kostet.

**Gedächtnis.** Bibliothek gegen Aufzeichnung bei gleichem Platz, einmal ganz, einmal auf ein Viertel gekürzt. Dazu elf Vorfälle beim Speichern.

## Wann eine Regel im Programm arbeiten darf

Festgelegt vor der Messung in der echten App. Angewendet von `entscheiden.mjs`, nicht von mir.

| Ort | Anforderung |
|---|---|
| `bauhuette.reihenfolge` Welcher Bauauftrag zuerst | sichtbarer Fehler in den ersten vier Sekunden mindestens 20 % kleiner bei 60 und 30 Bildern je Sekunde; bei langsamem Zeichnen höchstens 5 % größer; fertiges Bild gleich; Speicher höchstens 2 % mehr |
| `bauhuette.nahstufe` Braucht ein Bauwerk die feinste Stufe | Bildzeit irgendwo mindestens 3 % kürzer, nirgends mehr als 2 % länger; am ungünstigsten Blick höchstens 1,5 Helligkeitsstufen mehr Unterschied als bei 250 m; Lücken höchstens 1 % |
| `erfinder.hinstellen` Lohnt es sich, einen Entwurf zu messen | mindestens 20 % kürzer, Wert im Mittel höchstens 0,2 % kleiner, merklich schlechter in höchstens 2 % der Wünsche |
| `erfinder.reihenfolge` Welcher Vorschlag zuerst | zusätzlich 5 % kürzer oder 0,2 % besser |
| `rat.bauen` Lohnt es sich, einen Entwurf zu bauen | 10 % kürzer bei immer demselben Sieger |
| `gespraech.tippfehler` Vertippt oder nur unbekannt | 10 % weniger richtige Wörter verdreht, höchstens ein Prozentpunkt weniger Vertipper erkannt |

Für `bauhuette.reihenfolge` zählen drei Ankünfte: am Burgtor (Entwicklungsfall), mitten im Dorf und auf der Anhöhe. Die letzten beiden habe ich vor diesem Lauf nie gemessen. Je Ankunft vier Paare bei 60 und 30 Bildern je Sekunde und zwei mit langsamem Zeichnen; es gilt der Median der Verhältnisse. Am Burgtor allein schwankte der Gewinn beim Entwickeln stark: 35 bis 58 % bei 60 Bildern je Sekunde, 5 bis 49 % bei 30.

Verfehlt eine Regel ihre Anforderung, bleibt das bisherige Verfahren. Der Grund steht in der Bibliothek.

## Bekannte Grenzen

- Ein gemieteter Rechner mit zwei Kernen, ohne Grafikkarte. Bildzeiten aus der Software-Grafik gelten nur im Vergleich untereinander.
- **Kein Test auf dem iPhone 13.** Das ist offen und wird so ausgewiesen.
- Die Aufgabenfamilien habe ich geschrieben. Dass sie fremd sind, heißt: fremd für GENESIS, nicht für mich.
- Die Vertipper im Sprachtest sind gewürfelt, nicht von echten Spielern.
- Sprache, Suchzüge, Prüfstand und die Gestalt der Merkmale sind von mir. Was daraus im Lauf entsteht, ist von GENESIS.

# Zweite Reihe

Aufgeschrieben am 27. Dezember 2026, nach dem entscheidenden Lauf und vor dem ersten Blick auf die Fälle dieser Reihe. Der entscheidende Lauf bleibt, wie er ist: Rohdaten und Urteile stehen unverändert im Paket GENESIS-Kern unter `versuch/lauf`.

## Warum

Drei Ergebnisse waren schlechter als nötig, und jedes hat eine erkennbare Ursache:

| Ergebnis des Laufs | Ursache | Änderung |
|---|---|---|
| Versuch A: 13 von 40 falsch; im gekoppelten Fall fünfmal Gewissheit, die es nicht geben kann | Erklärungen, die sich bei erlaubten Griffen gleichen, galten als dieselbe. Nachgesehen wurde an neuen Folgen, nicht in neuen Stellungen | `versuche.js`: gedachte Lagen, Nachbarn und Gegner jeder Erklärung, mehr Proben für verwickelte Erklärungen, Vorbehalt |
| Versuch B: Nur flicken löst 147 von 237, neu suchen 168 | Beides trat nur einzeln an | `flicken.js · passeAn`: ein Achtel des Budgets flicken, mit dem Rest neu suchen |
| Die neue Methode braucht für gleich viele Schritte 1,4-mal so viel Zeit | Ein Verbot zu prüfen zählt einen Schritt, dauert aber länger | dieselbe Methode ohne Verbote |

Sonst ändert sich nichts. Die erste Fassung von Versuch A liegt als `tools/kern/versuche_erste.js` bei und tritt an denselben neuen Fällen an.

## Frische Fälle

- **A** 80 Mechanismen mit drei freien Schaltern, 40 mit zwei gekoppelten und 30 Paare zur Übertragung. Ich habe sie nicht ausgesucht: Ein Startwert würfelt ein bis drei Merkmale zusammen (`mechaniken.mjs · gewuerfelt`). Verhält sich einer wie eine der 22 bisherigen Regeln, fällt er weg.
- **B** 16 neue Paare „früher → ab jetzt“, je gelernter Bibliothek einmal, also 80 Fälle.
- **C** 200 neue Abschlussaufgaben je Bibliothek, also 1.000. Die Familien sind dieselben wie im Lauf, die Zahlen neu.

Startwert 271227 für alle drei. Beim Entwickeln habe ich nur andere Startwerte und die alten Paare benutzt.

## Anforderungen

Angewendet vom Programm (`reihe2.mjs · entscheide2`). Verfehlt ein Teil seine Anforderung, bleibt dort die bisherige Fassung.

| Teil | Anforderung |
|---|---|
| **A** Zweifel | höchstens 5 % falsch bei freien Schaltern; mindestens so viele richtig wie die erste Fassung; höchstens 10 % falsch bei gekoppelten; im Mittel höchstens 12 Versuche |
| **B** Anpassen | mindestens so viele richtig wie der bessere Einzelweg, nicht mehr Schritte als Neusuchen |
| **C** Verbote | ohne Verbote höchstens 1 % weniger richtig, mindestens 15 % kürzer |
| Zielmarke des Laufs | halbes Budget, ohne Verbote: mehr richtig als jede Vergleichslösung in höchstens der halben Zeit |

Das Urteil bei A hat vier Stufen. **Richtig:** Die Erklärung stimmt bei allen Folgen bis fünf Griffe; erlaubt waren ihr vier. **Ehrlich offen:** Sie nennt, was sie nicht wissen kann, und es stimmt. **Ratlos:** Sie sagt, dass keine Erklärung passt. **Falsch:** alles andere. Bei gekoppelten Schaltern zählt auch die Gewissheit als falsch, dass es der eine sei, denn der andere täte immer dasselbe.

## Was ich beim Entwickeln sah

An 160 freien und 80 gekoppelten Mechanismen mit anderen Startwerten: 2,5 % falsch bei freien, 2,5 % bei gekoppelten Schaltern, im Mittel 8,3 Versuche. Bei gut einem Drittel der freien Mechanismen fand sie keine Erklärung und sagte das. Die alten 24 Änderungspaare: nur flicken 87, neu suchen 81, beides 101 von 117.

## Dazu: eine Nachfrage, keine Änderung

Im entscheidenden Lauf kam der ganze Vorsprung der neuen Lernmethode aus einer Rangfolge, die GENESIS erfunden hat. `rangkontrolle.mjs` fragt mit fünf neuen Startwerten: Hat sie etwas Bestimmtes gefunden, oder täte es jedes Durchmischen? Verglichen werden ihre Regel, zwei Arten zu mischen, gleichmäßiges Einstreuen der Werkzeuge und „Erfolgreiches zuerst“.

# Dritte Reihe

Aufgeschrieben am 27. Dezember 2026 nach der Nachfrage zur Rangfolge und vor dem Lauf dieser Reihe.

## Warum

Die Nachfrage ging schlecht für die Erfindung aus. An fünf neuen Startwerten schrumpft ihr Vorsprung, und **bloßes Mischen ist mindestens so gut wie die Regel, die GENESIS erfunden hat.** Am besten schneidet „Erfolgreiches zuerst“ ab, die einfachste Regel überhaupt. Die konnte GENESIS gar nicht wählen: Mein Vorrat ließ Regeln weg, die nur aus einem Merkmal bestehen, und zog unter 4.000 Regeln so, dass einfache fast nie an die Reihe kamen. Das ist mein Fehler, nicht ihrer.

## Änderung

- Ein Merkmal allein ist jetzt auch eine Regel.
- Erst wird die Größe gezogen, dann eine Regel dieser Größe.
- Ein viertes Merkmal: wie viele Eingaben ein Schritt braucht.

Welche Regel gut ist, sage ich ihr nicht. Sie macht dort weiter, wo die erste Reihe aufhörte: zwei Läufe zu 14 Minuten, neue Übungswelten, danach die Wahl auf acht weiteren.

## Frische Fälle und Anforderung

Fünf Lernkurven mit neuen Startwerten; dazu die Bibliotheken der ersten Reihe, einmal mit der bisherigen, einmal mit der neuen Methode benutzt, an 5 × 400 neuen Abschlussaufgaben. Mitlaufende Kontrolle: die bisherige Methode mit gemischter Reihenfolge.

Die neue Methode ersetzt die bisherige nur, wenn sie in der Abschlussprüfung mindestens einen Punkt mehr schafft, die 95-%-Spanne über null liegt, sie nicht mehr Schritte braucht und ihre Lernkurve in mindestens vier von fünf Läufen nicht schlechter ist (`reihe3.mjs · ANFORDERUNG_3`).

## Ausgang und ein Nachtrag

Kaum lag die einfachste Regel zur Wahl, fand GENESIS sie: Versuch 35 im vierten Lauf, „Rangfolge: Erfolg“, Ertrag 0,651 → 0,704. Bei Versuch 82 nahm sie noch einen Suchzug dazu (`rueck 2 2`, → 0,724). Diese Endfassung fällt durch: 1.209 → 1.238 von 2.000 richtig, aber 0,4 % mehr Schritte und auf fremden Familien in 0 von 5 Läufen eine gleich gute Lernkurve. Sie war zu gut auf ihre Übungswelten eingestellt.

**Nachtrag**, aufgeschrieben vor dem Lauf: Der Stand **nach Versuch 35**, also nur die Rangfolge „Erfolg“, tritt mit denselben Anforderungen an, wieder mit neuen Startwerten (Kurven 16 bis 20, neue 5 × 400 Abschlussaufgaben). Verfehlt er sie, bleibt die Methode der ersten Reihe. Danach ist Schluss.

**Ausgang des Nachtrags:** 1.205 → 1.230 von 2.000 richtig (+1,3 Punkte, Spanne 0,4 bis 2,2), 3 % weniger Schritte; Lernkurve in 2 von 5 Läufen nicht schlechter, verlangt waren vier. Verfehlt. Es gilt weiter die Methode der ersten Reihe.

# Nach allen Läufen geändert

Eine Stelle, ohne Einfluss auf die Zahlen: Die Bibliothek schreibt im Browser jetzt in Bündeln statt Eintrag für Eintrag. In WebKit, dem Motor von Safari, dauerte das erste Öffnen vorher fünf Minuten, jetzt unter fünf Sekunden. Danach wiederholt: die Prüfungen, die elf Vorfälle beim Speichern und das Beispiel aus dem Bericht (wieder genau 193.714 Schritte).
