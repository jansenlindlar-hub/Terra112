# GENESIS I, der lernende Kern: Bericht

Stand 27. Dezember 2026. Alle Zahlen stammen aus Läufen auf einem gemieteten Rechner (zwei Kerne, 8 GB, keine Grafikkarte). Die Rohdaten liegen bei. **Auf deinem iPhone 13 ist nichts davon gemessen.**

## Die Antwort in Kürze

**Kann GENESIS etwas erfinden, das ihr hilft, die nächste Erfindung schneller und besser zu machen? Ja, aber nur, solange das Neue aus Bekanntem zusammengesetzt ist.**

| | Ergebnis |
|---|---|
| 2.600 neue Aufgaben | 47 % ohne Gelerntes, 60 % mit. Eine einfache Suche schafft 31 % |
| davon neue Verkettungen | 23 % → 52 % |
| davon ganz fremde Aufgabenarten | 48 % → 46 %. Hier hilft das Gelernte nicht |
| echter Neustart, nur die Datei | dasselbe Urteil bei 1.000 von 1.000 Aufgaben |
| ein Werkzeug entfernt | 90 statt 153 von 153 gelöst, 5,6-mal so viel Rechenarbeit |
| dieselbe Kopie 100 Aufgaben später | gleichauf. Sie hat sich einen anderen Weg gebaut |
| schneller lernen | in 5 von 5 Läufen steiler als vorher. Das alte Endergebnis dreimal mit 10, 11 und 46 % der Rechenarbeit, einmal knapp nicht |

## 1 Was vorher da war

Ein Wunsch, verfolgt durch TERRA 0.13: „Bau etwas, das aus Wind Licht macht.“ Daraus wird `leuchten, von: wind`. Der Erfinder würfelt 260 Entwürfe, 219 sind gültig, und stellt das beste hin: Windrad, Drehung, Glimmkugel, Leuchtfeuer. Gemerkt wird unter „leuchten“ eine Erfahrung (Wert 2,606).

Was dabei fehlte:

- Vier Speicher nebeneinander: Spielstand mit Plänen und Erfahrung, Evolutionswelt, Bibliothek, Umbau. Keiner fragte die anderen.
- Gesucht wurde nach Namen, nicht nach Wirkung. Was in einem Bereich gelang, war im nächsten unbekannt.
- Kein Bereich hielt fest, **was ihm gefehlt hatte**. Darum konnte aus einem Fehlschlag kein Werkzeug werden.
- GENESIS konnte Zahlen in ihren Regeln verstellen, aber keine neue Regel bilden.

`speicher.js` legt jetzt eine gemeinsame Suche über alle vier. Die Spielstände bleiben, wo und wie sie sind.

## 2 Von mir und von ihr

**Von mir:** 32 Rechenschritte über Zahlen und Reihen, fünf Suchzüge, das Verfahren, mit dem aus zwei Lösungen ein gemeinsames Stück wird, die Auslese, der Prüfer, der Prüfstand für Geräte, die Liste der Einsatzorte mit ihren Merkmalen und Grenzen.

**Erst im Lauf entstanden:** 50 Werkzeuge je Lernlauf mit Inhalt und Namen, die Rangfolge ihrer Suche, die Regeln an den Einsatzorten, Heber, Aufzug, Kran und Gatter samt Baugruppen, ihre Fragen und deren Bedingungen.

**Ohne Vorlage fand sie unter anderem:** den Mittelwert (`summe(◻) / laenge(◻)`), die Abstände zwischen Nachbarn, das Zählen über einer Schwelle, den größten Rückfall, „sichtbare Fläche · Fehler / Dauer“ als Reihenfolge für Bauaufträge und „Gewicht durch Dauer“ für Arbeitsschritte. Alle sind anderswo bekannt. Neu sind sie für GENESIS.

Die drei Hypothesen aus `idee.md` und was aus ihnen wurde:

| Hypothese | Ausgang |
|---|---|
| **Worte:** Wiederkehrende Stücke werden Werkzeuge | trägt. Fast der ganze Gewinn kommt daher |
| **Gewohnheit:** Das Wahrscheinliche zuerst | trägt anders als gedacht, siehe Abschnitt 4 |
| **Das Vergebliche** (meine eigene): Aus nutzlosen Versuchen werden Verbote | trägt nicht. 431 Verbote brachten an 1.000 frischen Aufgaben zwei richtige mehr und kosteten 13 % mehr Zeit. Sie bleiben drin, weil das Weglassen die vorher festgelegten 15 % verfehlt |

## 3 Eine Kette aus dem Lauf

Zwei Zahlenreihen, eine Antwort. Acht Beispiele, kein Hinweis, worum es geht:

    4 1 17 7   und   16 24 2 27      →  1
    11 30 22 29 10 22   und   6 25 12 8 14 17      →  3

Gesucht ist, wie oft der Unterschied der beiden von einem Schritt zum nächsten steigt. Solche Aufgaben mit zwei Reihen kamen beim Lernen nicht vor. Was GENESIS sich vorher gebaut hatte:

| nach Aufgabe | Werkzeug | tut |
|---:|---|---|
| 75 | Rikalo | Abstände zwischen Nachbarn |
| 100 | Boken | zählt, was über einer Schwelle liegt |
| 300 | Wudin = Boken mit Rikalo | zählt Abstände über einer Schwelle |
| 400 | Batuni = Wudin mit 0 | zählt, wie oft es aufwärts geht |

Ihre Antwort nach dem Neustart: `Batuni(a − b)`, 193.714 Schritte, richtig bei allen zwölf verborgenen Eingaben. Ohne Gelerntes reichen 4 Millionen nicht. Nimmt man eines der vier Werkzeuge weg, egal welches, reichen sie ebenfalls nicht. (Aufgabe `707557-32`; das Wegnehmen habe ich nach dem Lauf am eingefrorenen Stand nachgestellt.)

Der vorher festgelegte Sperrversuch sagt dasselbe über 20 solcher Paare. Er sagt aber auch: Nach 100 weiteren Lernaufgaben löst die gesperrte Kopie genauso viele fremde Aufgaben wie die freie, 2.740 von 4.800. Das eine Werkzeug ist ein Vorsprung, kein Schicksal.

## 4 Besser lernen lernen

GENESIS hat ihre Art zu suchen umgebaut: 243 Abwandlungen in zwei Läufen zu 14 Minuten. Gewählt wurde an Übungswelten, die dabei nicht vorkamen. In eine frische Kopie kam nur die Methode, ohne Werkzeuge und Erinnerungen; ein Programm prüft das.

An acht Aufgabenfamilien, die keine der beiden Fassungen kannte, lernt die neue Methode in allen fünf Läufen schneller. Der Vorsprung im Mittel über die ganze Lernkurve: 5,4 · 6,7 · 1,8 · 1,2 · 4,8 von 80 Aufgaben. Das Endergebnis der alten Methode erreicht sie in drei Läufen mit 10, 11 und 46 % der Rechenarbeit (nach 60, 60 und 100 Aufgaben statt nach 140, 140 und 100). In einem Lauf fehlt ihr am Ende eine Aufgabe (52 statt 53). In einem hatte die alte Methode gar nichts dazugelernt.

**Woher das kommt:** aus einer einzigen Regel, die sie erfunden hat: `(laufsumme(laufmax(Erfolg)) mod 1)`. Sie legt fest, in welcher Reihenfolge Schritte ausprobiert werden. Ohne die Regel bleibt vom Vorsprung nichts (−0,7 bis +0,2).

**Was sie tut:** Sie streut. Ohne Regel kommen erst alle Werkzeuge an die Reihe, dann die Rechenschritte in der Folge meiner Liste. Mit ihr stehen Nachbarn weit auseinander, und die Werkzeuge verteilen sich dazwischen.

**Hält das?** Ich habe nachgefragt, mit fünf neuen Startwerten und Kontrollen (`rangkontrolle.mjs`). Mittel über die Lernkurve, von 80 Aufgaben:

| Reihenfolge | richtig im Mittel | am Ende | Rechenarbeit, Mio. Schritte |
|---|---:|---:|---:|
| alte Methode | 42,1 | 46,0 | 1.147 bis 1.510 |
| neue Methode, ohne Rangfolge | 42,1 | 45,4 | 398 bis 495 |
| **neue Methode, Regel von GENESIS** | 42,8 | 47,2 | 387 bis 486 |
| neue Methode, je Aufgabe gemischt | 44,5 | 48,8 | 334 bis 481 |
| neue Methode, einmal gemischt | 44,1 | 48,2 | 338 bis 475 |
| neue Methode, Erfolgreiches zuerst | 44,9 | 50,2 | 342 bis 474 |

Zwei Dinge folgen daraus. **Was hält:** Die neue Methode braucht in allen zehn Läufen nur rund ein Drittel der Rechenarbeit und lernt dabei in acht mehr als die alte, in einem gleich viel, in einem weniger. GENESIS hat selbst herausgefunden, welcher Teil ihrer Pflege vergeblich war (das Nachholen gescheiterter Aufgaben) und welcher Suchzug. **Was nicht hält:** Der Vorsprung aus der Rangfolge schrumpft von 4,0 auf 0,7 Aufgaben, und Mischen kann es genauso.

«DRITTE»

## 5 Versuch A: eine verborgene Regel

Drei Schalter, eine Lampe, höchstens vier Griffe am Stück.

**Erste Reihe, der entscheidende Lauf:** 27 von 40 richtig, nach im Mittel 5 Versuchen statt 27 mit zufälligen Griffen. 13 falsch. Beim gekoppelten Fall fünfmal Gewissheit, wo „nicht zu entscheiden“ die Antwort gewesen wäre. Das war schlechter als alles, was ich beim Entwickeln gesehen hatte (14 von 14).

Die Ursache: Zwei Erklärungen, die bei jedem erlaubten Griff dasselbe sagen, galten ihr als dieselbe. Und sie prüfte neue Griff**folgen**, nicht neue **Stellungen**.

**Zweite Reihe, frische Fälle:** Sie rechnet jede Erklärung jetzt auch in Lagen aus, die sie nicht herstellen darf, und sucht zu jeder Erklärung eine Gegenerklärung, der ein Baustein der ersten verboten ist.

| | richtig | ehrlich offen | ratlos | falsch | Versuche |
|---|---:|---:|---:|---:|---:|
| 80 freie Mechanismen, erste Fassung | 32 | 2 | 24 | **22** | 5,5 |
| dieselben, neue Fassung | 37 | 4 | 35 | **4** | 7,7 |
| dieselben, neue Fassung mit zufälligen Griffen | 36 | 3 | 36 | 5 | 9,7 |
| 40 gekoppelte, erste Fassung | 10 | 3 | 1 | **26** | 5,7 |
| dieselben, neue Fassung | 9 | 27 | 4 | **0** | 7,4 |

Ein Beispiel. Schalter 1 und 2 bewegen sich immer zusammen; die Lampe geht an, wenn zuletzt der erste Griff kam und die Zahl der Griffe gerade ist. Die erste Fassung: „Es hängt an Schalter 1.“ Die neue: „An Schalter 1 oder an Schalter 2. Klären würde es nur eine Lage, in der 2 an ist und 1 aus.“

**Übertragung** bringt wenig. Dieselbe Regel hinter denselben Zeichen: 8,3 statt 9,7 Versuche. Dieselbe Struktur hinter anderen Zeichen: kein Gewinn (8,1 gegen 6,8). Vertraute Zeichen vor einer anderen Regel führen sie nicht in die Irre: gleich viele Versuche, gleiches Ergebnis. Das beruht auf je 15 Paaren.

Bei gut einem Drittel der gewürfelten Mechanismen findet sie keine Erklärung. Das sagt sie dann auch.

## 6 Versuch B: eine Bedingung ändert sich

Im entscheidenden Lauf stimmte das alte Verfahren in 0 von 237 geänderten Fällen noch. Nur die betroffene Stelle zu ersetzen genügte in 147, neu zu suchen in 168. Das Alte blieb für das Alte in allen 237 Fällen gültig.

Zweite Reihe, 16 neue Paare, 69 Fälle, in denen sie das alte Verfahren kannte:

| Weg | richtig | Mio. Schritte je Fall |
|---|---:|---:|
| nur flicken | 55 | 0,88 |
| neu suchen, mit allem Gelernten | 45 | 1,65 |
| erst flicken, dann suchen (**neu aktiv**) | **58** | **0,72** |

**Arbeitsschritte mit Vorgängern** (200 Werkstattpläne je Lauf, gewichtete Wartezeit): wie sie kommen 18,8, die beste bekannte einfache Regel 15,4, die Regel von GENESIS 15,4, bestmöglich 14,9. Sie hat die bekannte Regel wiedergefunden, nicht übertroffen.

## 7 Bibliothek, Gedächtnis, Werkstatt

- **Gleicher Platz:** Bibliothek 157 von 240, Aufzeichnung der Reihe nach 123. Auf ein Viertel gekürzt 150 gegen 121.
- **Elf Vorfälle** bestanden, darunter Stromausfall mitten in der Zeile, hart beendeter Prozess, veränderte Datei, Rücknahme nach Neustart, zehn Verweise auf dieselbe Quelle.
- **Wasserheber:** erfunden nach 2.053 Prüfungen, bricht unter Last an der Welle. Die Sperre hält einzeln bis 37 Nm und wird als eigene Baugruppe abgelegt.
- **Lastenaufzug:** 12 Prüfungen statt 2.635. Gesucht wurde „bleibt stehen, wenn niemand antreibt“, nicht „Wasser“. Angepasst: Welle 2 → 10, Seil 3 → 16, Sperre 1,5 → 4. Rücklauf 1,5 cm.
- **Fallgatter:** Übersetzung vom Kran, Sperre vom Wasserheber, 32 Prüfungen statt 2.635. Diese Verbindung hat sie selbst gefunden.
- **Lohnt sich das?** In Schritten gerechnet macht sich ein Lernlauf (21 Sekunden) ab 2.313 Aufgaben bezahlt, mit der alten Methode ab 3.813. An der Uhr macht er sich bei vollem Budget nie bezahlt: Sie löst dann mehr, rechnet aber auch länger. Mit halbem Budget löst sie mehr in weniger Zeit, dann ab etwa 2.700 Aufgaben. Die Suche nach der neuen Methode kostete einmalig 28 Minuten.

## 8 Der Schwarm

Gleiches Gesamtbudget, 720 Aufgaben. Eine einzige Suche: 436 richtig. Vier Strategien ohne Austausch: 391. Vier mit Austausch: 378. Zwölf Lösungen hatte keiner allein vollständig, aber der Aufwand für das Teilen überwiegt. **Das einfachere Verfahren gewinnt; der Schwarm bleibt ausgeschaltet.**

## 9 Was in TERRA davon arbeitet

Die Anforderungen standen vor der Messung fest; ein Programm hat sie angewendet.

| Bereich | vorher | nachher | gemessen | offen |
|---|---|---|---|---|
| **Grafik:** Welches Bauwerk zuerst? | das nächste | **neu:** sichtbare Fläche · Fehler / Dauer | Sichtbarer Fehler in den ersten vier Sekunden 55 % kleiner bei 60 Bildern je Sekunde, 51 % bei 30, 18 % bei sehr langsamem Zeichnen; besser in 29 von 30 Vergleichen; fertiges Bild und Speicher gleich | iPhone. Das vorderste Bauwerk bekommt seine feinen Details etwas später |
| **Grafik:** feinste Stufe nötig? | näher als 250 m | bisheriges Verfahren | Regel verworfen: Bildzeit ± 0,4 %, Lücken bis 7,2 % | – |
| **Erfinder:** Entwurf hinstellen? | jeden | **neu:** nur, wenn er den besten noch schlagen kann | 67,5 → 43,3 ms je Wunsch im Browser, gleicher Wert, in 0 von 120 Wünschen schlechter | – |
| **Erfinder:** Welcher Vorschlag zuerst? | wie gewürfelt | bisheriges Verfahren | Regel verworfen: 2 % kürzer, verlangt waren 5 | – |
| **Familienrat:** Entwurf bauen? | die vier besten | bisheriges Verfahren | bringt nichts | – |
| **Gespräch:** vertippt oder unbekannt? | feste Grenze nach Wortlänge | **neu:** (Tippfehler − Vorsprung) < 1 | Richtige Wörter verdreht 14,6 → 9,1 %, Vertipper erkannt 91,9 → 92,8 % (6.000 Wörter) | echte Spieler |

Die Regel im Gespräch hat dieselbe Gestalt wie die im Erfinder: Sie wurde dort gebildet und hierher übertragen. Schneller gefunden wurde sie dadurch in diesem Lauf nicht.

Beide Grafikregeln liefen bei der Messung zusammen. Weil eine durchfiel, habe ich die Ankunft, bei der das einen Unterschied macht (Anhöhe), mit der verbliebenen allein wiederholt: 65 und 64 % kleinerer Fehler, fertiges Bild gleich. Bildvergleich: `bildvergleich-dorf.jpg`, `bildvergleich-burgtor.jpg`.

**Bildzeit:** kein Unterschied (Verhältnis 0,996 bis 1,001 in fünf Szenen, gleich viele Dreiecke). Die Regel macht das Ankommen besser, nicht das Zeichnen.

**Engpass:** GENESIS schaltet Teile ab und misst, was sie kosten. Der größte Posten je Bild ist mit 40 % alles Übrige in der Szene (Gras, Tiere, Wasser), dann die Nachbearbeitung mit 18 % und die Bauwerke mit 14 %. An den beiden größten darf sie nichts ändern. Beim Ankommen geht fast alle Wartezeit in das Rechnen der Fernstufe.

**Ohne passende Aufgabe:** Kamera, Ton, Nachbearbeitung. Dort gibt es keine Entscheidung mit messbarem Richtig und Falsch, an der sie lernen könnte.

## 10 Was am stärksten dagegen spricht

1. **Fremdes bleibt fremd.** Bei acht Familien, deren Gedanke beim Lernen nie vorkam, ist sie mit allem Gelernten zwei Punkte schlechter als ohne. Jedes Werkzeug wird bei jeder Suche mitprobiert; passt keines, kostet es nur.
2. **Das eine Werkzeug ist ersetzbar.** Siehe Sperrversuch.
3. **Der Vorsprung beim Lernen hängt an einer einzigen Regel.** Siehe Abschnitt 4.
4. **Die Zielmarke des Laufs** (mehr richtig als jede Vergleichslösung in höchstens der halben Zeit) wurde verfehlt. Im Lauf sah es knapp aus: 133 statt 107 richtig in 52 % der Zeit, gemessen an einer Bibliothek. Über alle fünf und 1.000 frische Aufgaben sind es 549 statt 437 richtig in 76 % der Zeit. Mit vollem Budget braucht die gelernte Fassung sogar länger als die leere (1,5-mal), weil jedes Werkzeug mitgerechnet wird.
5. **Die Aufgaben habe ich geschrieben.** Fremd heißt fremd für GENESIS.

## 11 Offen

- Messung auf dem iPhone 13: Ankommen, Bildzeit, Wärme.
- Die Vertipper im Sprachtest sind gewürfelt, nicht von echten Spielern.
- Bei verborgenen Mechaniken findet sie in rund einem Drittel der verwickelteren Fälle keine Erklärung. Ihrer Sprache fehlt „genau eins von beiden“ für Ja-Nein-Aussagen.
- In TERRA lernt der Kern beim Spielen noch nicht weiter. Er bringt mit, was er hier gelernt hat.

## 12 Die nächste ungewöhnliche Idee

**Jede Erfindung bekommt einen Gegner.** In Versuch A hat genau das geholfen: Eine Erklärung ist erst etwas wert, wenn die beste Gegenerklärung gescheitert ist. Bisher merkt sich GENESIS zu jeder Aufgabe **eine** Lösung und baut daraus Werkzeuge. Hat sie Pech, baut sie auf einer Zufälligkeit auf.

**Der entscheidende Versuch:** zwei Kopien, gleiches Budget. Die eine lernt 400 Aufgaben mit je einer Lösung. Die andere lernt 200 und sucht zu jeder eine zweite, bei der das Lieblingswerkzeug verboten ist. Gemessen wird nur an den acht fremden Familien, wo das Gelernte bisher nichts bringt. Schlägt die zweite Kopie dort den leeren Stand um mindestens drei Punkte, trägt die Idee. Sonst nicht.

## 13 Zurückgehen

- Alle neuen Regeln in TERRA aus: `?kern=aus` an die Adresse hängen.
- Eine einzelne Regel zurücknehmen: `bib.zurueck('regel:…')`, danach `freigeben.mjs schreibe`.
- Der ganze Stand vor dieser Arbeit: Marke `vor-kern` im Quelltext, dieselbe Fassung wie online (0.13).
- `main` und die Internetfassung sind unverändert.
