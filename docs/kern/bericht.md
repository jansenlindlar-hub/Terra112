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
| **Das Vergebliche** (meine eigene): Aus nutzlosen Versuchen werden Verbote | trägt nicht. Verbote sparen ein paar Schritte und kosten «C_ZEIT» Rechenzeit. «C_FOLGE» |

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

**Was sie tut:** «RANG_ERKLAERUNG»

«RANG_KONTROLLE»

## 5 Versuch A: eine verborgene Regel

Drei Schalter, eine Lampe, höchstens vier Griffe am Stück.

**Erste Reihe, der entscheidende Lauf:** 27 von 40 richtig, nach im Mittel 5 Versuchen statt 27 mit zufälligen Griffen. 13 falsch. Beim gekoppelten Fall fünfmal Gewissheit, wo „nicht zu entscheiden“ die Antwort gewesen wäre. Das war schlechter als alles, was ich beim Entwickeln gesehen hatte (14 von 14).

Die Ursache: Zwei Erklärungen, die bei jedem erlaubten Griff dasselbe sagen, galten ihr als dieselbe. Und sie prüfte neue Griff**folgen**, nicht neue **Stellungen**.

**Zweite Reihe, frische Fälle:** Sie rechnet jede Erklärung jetzt auch in Lagen aus, die sie nicht herstellen darf, und sucht zu jeder Erklärung eine Gegenerklärung, der ein Baustein der ersten verboten ist.

«A_TAFEL»

## 6 Versuch B: eine Bedingung ändert sich

Im entscheidenden Lauf stimmte das alte Verfahren in 0 von 237 geänderten Fällen noch. Nur die betroffene Stelle zu ersetzen genügte in 147, neu zu suchen in 168. Das Alte blieb für das Alte in allen 237 Fällen gültig.

«B_TAFEL»

**Arbeitsschritte mit Vorgängern** (200 Werkstattpläne je Lauf, gewichtete Wartezeit): wie sie kommen 18,8, die beste bekannte einfache Regel 15,4, die Regel von GENESIS 15,4, bestmöglich 14,9. Sie hat die bekannte Regel wiedergefunden, nicht übertroffen.

## 7 Bibliothek, Gedächtnis, Werkstatt

- **Gleicher Platz:** Bibliothek 157 von 240, Aufzeichnung der Reihe nach 123. Auf ein Viertel gekürzt 150 gegen 121.
- **Elf Vorfälle** bestanden, darunter Stromausfall mitten in der Zeile, hart beendeter Prozess, veränderte Datei, Rücknahme nach Neustart, zehn Verweise auf dieselbe Quelle.
- **Wasserheber:** erfunden nach 2.053 Prüfungen, bricht unter Last an der Welle. Die Sperre hält einzeln bis 37 Nm und wird als eigene Baugruppe abgelegt.
- **Lastenaufzug:** 12 Prüfungen statt 2.635. Gesucht wurde „bleibt stehen, wenn niemand antreibt“, nicht „Wasser“. Angepasst: Welle 2 → 10, Seil 3 → 16, Sperre 1,5 → 4. Rücklauf 1,5 cm.
- **Fallgatter:** Übersetzung vom Kran, Sperre vom Wasserheber, 32 Prüfungen statt 2.635. Diese Verbindung hat sie selbst gefunden.
- **Lohnt sich das?** Ein Lernlauf kostet rund 21 Sekunden und macht sich nach Rechenzeit ab etwa 1.270 Aufgaben bezahlt. Die Suche nach der neuen Methode kostete einmalig 28 Minuten; an der Uhr hat sie sich in diesem Lauf nicht bezahlt gemacht.

## 8 Der Schwarm

Gleiches Gesamtbudget, 720 Aufgaben. Eine einzige Suche: 436 richtig. Vier Strategien ohne Austausch: 391. Vier mit Austausch: 378. Zwölf Lösungen hatte keiner allein vollständig, aber der Aufwand für das Teilen überwiegt. **Das einfachere Verfahren gewinnt; der Schwarm bleibt ausgeschaltet.**

## 9 Was in TERRA davon arbeitet

Die Anforderungen standen vor der Messung fest; ein Programm hat sie angewendet.

«ORTE_TAFEL»

**Bildzeit:** kein Unterschied (Verhältnis 0,996 bis 1,001 in fünf Szenen, gleich viele Dreiecke). Die Regel macht das Ankommen besser, nicht das Zeichnen.

**Engpass:** GENESIS schaltet Teile ab und misst, was sie kosten. Der größte Posten je Bild ist mit 40 % alles Übrige in der Szene (Gras, Tiere, Wasser), dann die Nachbearbeitung mit 18 % und die Bauwerke mit 14 %. An den beiden größten darf sie nichts ändern. Beim Ankommen geht fast alle Wartezeit in das Rechnen der Fernstufe.

**Ohne passende Aufgabe:** Kamera, Ton, Nachbearbeitung. Dort gibt es keine Entscheidung mit messbarem Richtig und Falsch, an der sie lernen könnte.

## 10 Was am stärksten dagegen spricht

1. **Fremdes bleibt fremd.** Bei acht Familien, deren Gedanke beim Lernen nie vorkam, ist sie mit allem Gelernten zwei Punkte schlechter als ohne. Jedes Werkzeug wird bei jeder Suche mitprobiert; passt keines, kostet es nur.
2. **Das eine Werkzeug ist ersetzbar.** Siehe Sperrversuch.
3. **Der Vorsprung beim Lernen hängt an einer einzigen Regel.** Siehe Abschnitt 4.
4. **Die Zielmarke des Laufs** (mehr richtig als jede Vergleichslösung in höchstens der halben Zeit) wurde knapp verfehlt: 133 statt 107 richtig, aber in 52 % der Zeit. «ZIEL»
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
