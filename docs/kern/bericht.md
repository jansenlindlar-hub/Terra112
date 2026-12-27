# GENESIS I, der lernende Kern: Bericht

Stand 27. Dezember 2026. Alle Zahlen stammen aus Läufen auf einem gemieteten Rechner (zwei Kerne, 8 GB, keine Grafikkarte). Die Rohdaten liegen im Paket GENESIS-Kern. **Auf einem iPhone 13 ist nichts davon gemessen.**

## Die Antwort in Kürze

**Kann GENESIS etwas erfinden, das ihr hilft, die nächste Erfindung schneller und besser zu machen? Ja, aber nur, solange das Neue aus Bekanntem zusammengesetzt ist.**

| | Ergebnis |
|---|---|
| 2.600 neue Aufgaben | 47 % ohne Gelerntes, gut 60 % mit. Eine einfache Suche schafft 31 %. An 4.000 weiteren später bestätigt (47 → 60 %) |
| davon neue Verkettungen | 23 % → 52 % |
| davon ganz fremde Aufgabenarten | 48 % → 46 %. Hier hilft das Gelernte nicht |
| echter Neustart, nur die Datei | dasselbe Urteil bei 1.000 von 1.000 Aufgaben |
| ein Werkzeug entfernt | 90 statt 153 von 153 gelöst, 5,6-mal so viel Rechenarbeit |
| dieselbe Kopie 100 Aufgaben später | gleichauf. Sie hat sich einen anderen Weg gebaut |
| besser lernen lernen | in 18 von 20 Läufen mehr gelernt als mit der alten Methode, mit einem Drittel der Rechenarbeit |

## 1 Was vorher da war

Ein Wunsch, verfolgt durch TERRA 0.13: „Bau etwas, das aus Wind Licht macht.“ Daraus wird `leuchten, von: wind`. Der Erfinder würfelt 260 Entwürfe, 219 sind gültig, und stellt das beste hin: Windrad, Drehung, Glimmkugel, Leuchtfeuer. Gemerkt wird unter „leuchten“ eine Erfahrung (Wert 2,606).

Was dabei fehlte:

- Vier Speicher nebeneinander: Spielstand mit Plänen und Erfahrung, Evolutionswelt, Bibliothek, Umbau. Keiner fragte die anderen.
- Gesucht wurde nach Namen, nicht nach Wirkung. Was in einem Bereich gelang, war im nächsten unbekannt.
- Kein Bereich hielt fest, **was ihm gefehlt hatte**. Darum konnte aus einem Fehlschlag kein Werkzeug werden.
- In Bauhütte, Erfinder und Gespräch lernte GENESIS nur Gewichte. Die Regeln dort waren fest.

Jetzt gibt es eine gemeinsame Suche nach Wirkung über den Erfinder, die Evolution und die neue Bibliothek (`speicher.js`). Für das Archiv liegt sie bereit, der Umbau fehlt noch. Die Spielstände bleiben, wo und wie sie sind.

## 2 Von mir und von ihr

**Von mir:** 32 Rechenschritte über Zahlen und Reihen, fünf Suchzüge, das Verfahren, mit dem aus zwei Lösungen ein gemeinsames Stück wird, die Auslese, der Prüfer, der Prüfstand für Geräte, die Liste der Einsatzorte mit ihren Merkmalen und Grenzen.

**Erst im Lauf entstanden:** 50 Werkzeuge je Lernlauf mit Inhalt und Namen, die Rangfolge ihrer Suche, die Regeln an den Einsatzorten, Heber, Aufzug, Kran und Gatter samt Baugruppen, ihre Fragen und deren Bedingungen.

**Ohne Vorlage fand sie unter anderem:** den Mittelwert (`summe(◻) / laenge(◻)`), die Abstände zwischen Nachbarn, das Zählen über einer Schwelle, den größten Rückfall, „sichtbare Fläche · Fehler / Dauer“ als Reihenfolge für Bauaufträge und „Gewicht durch Dauer“ für Arbeitsschritte. Alle sind anderswo bekannt. Neu sind sie für GENESIS.

Die drei Hypothesen aus `idee.md` und was aus ihnen wurde:

| Hypothese | Ausgang |
|---|---|
| **Worte:** Wiederkehrende Stücke werden Werkzeuge | trägt. Fast der ganze Gewinn kommt daher |
| **Gewohnheit:** Das Wahrscheinliche zuerst | trägt kaum. Streuen hilft, siehe Abschnitt 4 |
| **Das Vergebliche** (meine eigene): Aus nutzlosen Versuchen werden Verbote | trägt nicht. 431 Verbote brachten an 1.000 frischen Aufgaben zwei richtige mehr und kosteten 13 % mehr Zeit. Sie bleiben drin, weil das Weglassen die vorher festgelegten 15 % verfehlt |

## 3 Eine Kette aus dem Lauf

Zwei Zahlenreihen, eine Antwort. Acht Beispiele, kein Hinweis, worum es geht:

    4 1 17 7   und   16 24 2 27      →  1
    11 30 22 29 10 22   und   6 25 12 8 14 17      →  3

Gesucht ist, wie oft der Unterschied der beiden von einem Schritt zum nächsten steigt. Zwei Reihen erst zu verknüpfen und das Ergebnis dann auszuwerten, kam beim Lernen nicht vor. Was GENESIS sich vorher gebaut hatte:

| nach Aufgabe | Werkzeug | tut |
|---:|---|---|
| 75 | Rikalo | Abstände zwischen Nachbarn |
| 100 | Boken | zählt, was über einer Schwelle liegt |
| 300 | Wudin = Boken mit Rikalo | zählt Abstände über einer Schwelle |
| 400 | Batuni = Wudin mit 0 | zählt, wie oft es aufwärts geht |

Ihre Antwort nach dem Neustart: `Batuni(a − b)`, 193.714 Schritte, richtig bei allen zwölf verborgenen Eingaben. Ohne Gelerntes reichen 4 Millionen nicht. Nimmt man eines der vier Werkzeuge weg, egal welches, und damit alles, was darauf aufbaut, reichen sie ebenfalls nicht. (Aufgabe `707557-32`; das Wegnehmen habe ich nach dem Lauf am eingefrorenen Stand nachgestellt.)

Der vorher festgelegte Sperrversuch sagt dasselbe über 20 solcher Paare. Er sagt aber auch: Nach 100 weiteren Lernaufgaben löst die gesperrte Kopie genauso viele fremde Aufgaben wie die freie, 2.740 von 4.800. Das eine Werkzeug ist ein Vorsprung, kein Schicksal.

## 4 Besser lernen lernen

GENESIS hat ihre Art zu suchen umgebaut: 243 Abwandlungen in zwei Läufen zu 14 Minuten. Gewählt wurde an Übungswelten, die dabei nicht vorkamen. In eine frische Kopie kam nur die Methode, ohne Werkzeuge und Erinnerungen; ein Programm prüft das. Dann lernten alte und neue Methode acht Aufgabenfamilien, die keine von beiden kannte.

**Zwanzig unabhängige Lernläufe** (fünf im entscheidenden Lauf, fünfzehn danach mit neuen Startwerten):

| | alte Methode | neue Methode |
|---|---:|---:|
| richtig im Mittel über die Lernkurve, von 80 | 41,3 | 43,6 |
| am Ende | 46,0 | 47,8 |
| Rechenarbeit | 100 % | 32 % (29 bis 38) |

Besser in 18 von 20 Läufen, im Mittel 2,3 Aufgaben (95-%-Spanne 1,3 bis 3,4). Der entscheidende Lauf allein sah mit 4,0 zu gut aus.

**Woher das kommt.** Zwei Dinge hat sie selbst geändert:

1. Sie hat aufgehört, gescheiterte Aufgaben immer wieder nachzuholen, und einen Suchzug gestrichen. Daher das Drittel an Rechenarbeit.
2. Sie hat sich eine Rangfolge gebaut, in der sie Schritte ausprobiert: `(laufsumme(laufmax(Erfolg)) mod 1)`. Daher der Vorsprung bei den richtigen Antworten. Ohne sie ist die neue Methode nur billiger, nicht besser.

**Was die Rangfolge tut:** Sie streut. Ohne Regel kommen erst alle Werkzeuge an die Reihe, dann die Rechenschritte in der Folge meiner Liste. Mit ihr stehen Nachbarn weit auseinander, und die Werkzeuge verteilen sich dazwischen.

**Der Einwand.** Dann müsste bloßes Mischen dasselbe leisten. Tut es: 43,0 gegen 42,8 über 15 Läufe, ihre Regel ist in 9 davon besser. Sie hat gefunden, *dass* Streuen hilft. Eine Einsicht darüber hinaus steckt nicht darin.

**Noch einmal gesucht.** In der Nachfrage schnitt „Erfolgreiches zuerst“ am besten ab, die einfachste Regel überhaupt. Die konnte GENESIS nicht wählen: Mein Vorrat ließ Regeln aus nur einem Merkmal weg. Nach der Korrektur fand sie sie in der dritten Reihe von selbst (Versuch 35, Ertrag auf den Übungswelten 0,651 → 0,704) und baute weiter.

| Dieselben Bibliotheken, je 2.000 neue Aufgaben | richtig | Mio. Schritte | Lernkurve nicht schlechter |
|---|---:|---:|---:|
| Endfassung der dritten Reihe | 1.209 → 1.238 | 1,868 → 1,875 | in 0 von 5 Läufen |
| nur „Erfolgreiches zuerst“ (Nachtrag) | 1.205 → 1.230 | 1,881 → 1,825 | in 2 von 5 Läufen |

Verlangt waren vier von fünf. Beide bleiben draußen, die Methode der ersten Reihe gilt weiter. „Erfolgreiches zuerst“ hilft beim Benutzen des Gelernten ein wenig (+1,3 Punkte, Spanne 0,4 bis 2,2), beim Lernen nicht.

## 5 Versuch A: eine verborgene Regel

Drei Schalter, eine Lampe, höchstens vier Griffe am Stück.

**Erste Reihe, der entscheidende Lauf:** 27 von 40 richtig, nach im Mittel 5 Versuchen statt 27 mit zufälligen Griffen. 13 falsch. Beim gekoppelten Fall fünfmal Gewissheit, wo „nicht zu entscheiden“ die Antwort gewesen wäre. Das war schlechter als alles, was ich beim Entwickeln gesehen hatte (14 von 14).

Die Ursache: Zwei Erklärungen, die bei jedem erlaubten Griff dasselbe sagen, galten ihr als dieselbe. Und sie sah bei neuen Folgen von Griffen nach, nicht bei neuen Stellungen der Schalter.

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

**Arbeitsschritte mit Vorgängern** (200 Werkstattpläne je Lauf, gewichtete Wartezeit): wie sie kommen 18,8, die bekannte Regel „Gewicht durch Dauer“ 15,4, die Regeln von GENESIS 15,4, bestmöglich 14,9. Sie hat die bekannte Regel wiedergefunden, nicht übertroffen.

## 7 Bibliothek, Gedächtnis, Werkstatt

- **Gleicher Platz:** Bibliothek 157 von 240, Aufzeichnung der Reihe nach 123. Auf ein Viertel gekürzt 150 gegen 121.
- **Elf Vorfälle** bestanden, darunter Stromausfall mitten in der Zeile, hart beendeter Prozess, veränderte Datei, Rücknahme nach Neustart, zehn Verweise auf dieselbe Quelle.
- **Wasserheber:** erfunden nach 2.053 Prüfungen, bricht unter Last an der Welle. Die Sperre hält einzeln bis 37 Nm und wird als eigene Baugruppe abgelegt.
- **Lastenaufzug:** 12 Prüfungen statt 2.635. Gesucht wurde „bleibt stehen, wenn niemand antreibt“, nicht „Wasser“. Angepasst: Welle 2 → 10, Seil 3 → 16, Sperre 1,5 → 4. Rücklauf 1,5 cm.
- **Fallgatter:** Übersetzung vom Kran, Sperre vom Wasserheber, 32 Prüfungen statt 2.635. Diese Verbindung hat sie selbst gefunden.
- **Lohnt sich das?** In Schritten gerechnet macht sich ein Lernlauf (21 Sekunden) ab 2.313 Aufgaben bezahlt, mit der alten Methode ab 3.813. An der Uhr macht er sich bei vollem Budget nie bezahlt: Sie löst dann mehr, rechnet aber auch länger. Mit halbem Budget löst sie mehr in weniger Zeit, dann ab etwa 2.700 Aufgaben. Die Suche nach der neuen Methode kostete einmalig 28 Minuten.

## 8 Eigene Fragen

Bei der Suche fällt GENESIS auf, wenn zwei verschiedene Wege zufällig dasselbe ergeben. Zufall oder Gesetz? Daraus macht sie eine Frage, legt vorher fest, wie sicher sie sich ist, und prüft an 200 frischen Fällen. Stimmt es nur manchmal, fragt sie selbst weiter: Wann?

40 Fragen im Lauf: 20-mal galt es immer, 20-mal nur manchmal, und jedes Mal hatte sie „immer“ erwartet. 13-mal fand sie danach die Bedingung und prüfte auch die an frischen Fällen. Sieben Fragen sind offen; sie stehen mit Gegenbeispiel in der Bibliothek.

**Eine davon.** Bleibt der größte Rückfall einer Reihe gleich, wenn die erste Zahl fehlt? (In ihrer Sprache: `Rufan(a) = Rufan(laufsumme(Rikalo(a)))`; „größter Rückfall“ und „Abstände“ sind ihre eigenen Werkzeuge.) Erwartet: ja, mit 56 %. Ergebnis: in 150 von 200 Fällen. Gegenbeispiel 18, 5, 12, 9: Der größte Rückfall ist 13, ohne die 18 nur 3. Ihr nächster Versuch suchte die Bedingung, unter der es stimmt, und fand keine.

## 9 Der Schwarm

Gleiches Gesamtbudget, 720 Aufgaben, mit Gelerntem. Eine einzige Suche: 436 richtig. Vier Strategien ohne Austausch: 391. Vier mit Austausch: 378. Ohne Gelerntes liegen sie dicht beieinander (324, 335, 317). Zwölf Lösungen hatte keiner allein vollständig, aber der Aufwand für das Teilen überwiegt. **Das einfachere Verfahren gewinnt; der Schwarm bleibt ausgeschaltet.**

## 10 Was in TERRA davon arbeitet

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

**Bildzeit:** kein Unterschied (Verhältnis 0,996 bis 1,001 in fünf Szenen). Die Regel macht das Ankommen besser, nicht das Zeichnen. In einer der Szenen sparte die verworfene Nahstufen-Regel 63 % der Dreiecke und trotzdem keine Zeit. Auch darum bleibt sie draußen.

**Engpass:** GENESIS schaltet Teile ab und misst, was sie kosten. Der größte Posten je Bild ist mit 40 % alles Übrige in der Szene (Gras, Tiere, Wasser), dann die Nachbearbeitung mit 18 % und die Bauwerke mit 14 %. An den beiden größten darf sie nichts ändern. Beim Ankommen geht fast alle Wartezeit in das Rechnen der Fernstufe.

**Ohne passende Aufgabe:** Kamera, Ton, Nachbearbeitung. Dort gibt es keine Entscheidung mit messbarem Richtig und Falsch, an der sie lernen könnte.

## 11 Was am stärksten dagegen spricht

1. **Fremdes bleibt fremd.** Bei acht Familien, deren Gedanke beim Lernen nie vorkam, ist sie mit allem Gelernten zwei Punkte schlechter als ohne. Jedes Werkzeug wird bei jeder Suche mitprobiert; passt keines, kostet es nur.
2. **Das eine Werkzeug ist ersetzbar.** Siehe Sperrversuch.
3. **Ihre Regel für besseres Lernen ist so gut wie Mischen.** Siehe Abschnitt 4. Verstanden hat sie dabei nichts, was ein Würfel nicht auch könnte.
4. **Die Zielmarke des Laufs** (mehr richtig als jede Vergleichslösung in höchstens der halben Zeit) wurde verfehlt. Im Lauf sah es knapp aus: 133 statt 107 richtig in 52 % der Zeit, gemessen an einer Bibliothek. Über alle fünf und 1.000 frische Aufgaben sind es 549 statt 437 richtig in 76 % der Zeit. Mit vollem Budget braucht die gelernte Fassung sogar länger als die leere (1,5-mal), weil jedes Werkzeug mitgerechnet wird.
5. **Die Aufgaben habe ich geschrieben.** Fremd heißt fremd für GENESIS.

## 12 Offen

- Messung auf dem iPhone 13: Ankommen, Bildzeit, Wärme.
- Die Vertipper im Sprachtest sind gewürfelt, nicht von echten Spielern.
- Bei verborgenen Mechaniken findet sie in rund einem Drittel der verwickelteren Fälle keine Erklärung. Ihrer Sprache fehlt „genau eins von beiden“ für Ja-Nein-Aussagen.
- In TERRA lernt der Kern beim Spielen noch nicht weiter. Er bringt mit, was er hier gelernt hat.

## 13 Geprüft

- **Die App:** alle 355 bisherigen Prüfungen und 28 neue.
- **Im Browser, am Rechner:** Chrome und WebKit, der Motor von Safari. TERRA startet ohne Fehlermeldung, die drei Regeln arbeiten, Bauwerke kommen an. Der Lernkern öffnet sich in 0,5 Sekunden (Chrome) und 4,7 (WebKit) und löst das Beispiel aus Abschnitt 3 mit genau denselben 193.714 Schritten.
- **Das Paket:** in einem leeren Ordner ausgepackt, ohne Netz gestartet, zweimal dasselbe Ergebnis.

## 14 Die nächste ungewöhnliche Idee

**Jede Erfindung bekommt einen Gegner.** In Versuch A hat genau das geholfen: Eine Erklärung ist erst etwas wert, wenn die beste Gegenerklärung gescheitert ist. Bisher merkt sich GENESIS zu jeder Aufgabe **eine** Lösung und baut daraus Werkzeuge. Hat sie Pech, baut sie auf einer Zufälligkeit auf.

**Der entscheidende Versuch:** zwei Kopien, gleiches Budget. Die eine lernt 400 Aufgaben mit je einer Lösung. Die andere lernt 200 und sucht zu jeder eine zweite, bei der das Lieblingswerkzeug verboten ist. Gemessen wird nur an den acht fremden Familien, wo das Gelernte bisher nichts bringt. Schlägt die zweite Kopie dort den leeren Stand um mindestens drei Punkte, trägt die Idee. Sonst nicht.

## 15 Zurückgehen

- Alle neuen Regeln in TERRA aus: `?kern=aus` an die Adresse hängen.
- Eine einzelne Regel zurücknehmen: `bib.zurueck('regel:…')`, danach `freigeben.mjs schreibe`.
- Der ganze Stand vor dieser Arbeit: Fassung 0.13, im Repository der Stand `13c5328`.
- Im Spiel arbeiten die drei Regeln ab Fassung 0.14.
