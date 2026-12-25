# Prüfbericht Fassung 12

Stand: 25. Dezember 2026. Geprüft wurde in Node 22 und ohne Bildschirm in Chrome mit Software-WebGL (SwiftShader), auf einem
Computer mit zwei Kernen. **Ein echtes Telefon stand nicht zur Verfügung.** Bildrate, Wärme, Akku und Speicher auf dem iPhone sind
offen. **Niemand hat den Ton gehört;** er ist gemessen, nicht angehört.

## Der Algorithmus

| Was | Ergebnis |
|---|---|
| **Neuer Suchkern gegen den alten, gleiche Prozessorzeit**, 36 Paare mit frischen Startzahlen, 6 Bereiche | **1,094-mal so viel Zuwachs** (95-%-Bereich 1,056 bis 1,133), 30 von 36 Paaren gewonnen |
| Dasselbe für Land und Klang, 24 Paare | 1,113 (1,015 bis 1,220) |
| Nachgelernte Startnetze für Körper, Wesen, Bauwerke und Gebilde, 120 Paare | weitere 1,022 (1,008 bis 1,038), 73 von 120 Paaren gewonnen |
| Je Bereich | Gebäude 1,24, Tiere 1,11, Pflanzen und Körper 1,08, selbst erfundene Arten 1,07, Menschen 1,01 |
| Beste Einzelwerke | unverändert (1,00); es entstehen mehr gute und rund 20 % mehr verschiedene |
| Sammlungen, die bei null anfangen | gleichauf (0,98, Bereich 0,95 bis 1,02) |
| Wachsendes Gehirn gegen gleich bleibendes, von null gelernt | 13 % weniger Fehler |
| Dasselbe, vom mitgelieferten Stand aus | 4 % weniger Fehler |
| Bessere Sammlungen durch das Wachsen | nicht nachweisbar (Faktor 1,014) |
| Bessere Sammlungen durch eigene Funktionen mit Schleifen | nicht nachweisbar (Faktor 0,995) |

„Zuwachs“ heißt: wie viel neues Gutes nach dem eigenen Schönheitssinn von GENESIS dazukommt. Ob Menschen es schöner finden, ist
nicht geprüft. Die Schleifen und das Wachsen geben GENESIS neue Möglichkeiten und genauere Vorhersagen, aber bisher keine messbar
besseren Werke. Eine allgemeine Intelligenz ist es nicht. Nachmessen: `node tools/evolve/klug.mjs 1-8 900`.

## Die Gespräche

Drei Blindproben mit Sätzen, die beim Bauen nicht benutzt wurden; gezählt ist, wie oft Absicht und Antwort passen. Sätze und
Bewertung stammen aus der Entwicklung, nicht von echten Nutzern.

| Probe (Sätze je Sprache) | deutsch, vorher und nachher | englisch, vorher und nachher |
|---|---|---|
| übliche Sätze (292) | 27,7 → 88,0 % | 25,3 → 88,4 % |
| ungewohnt gesagt (180) | 17,8 → 69,4 % | 22,8 → 68,3 % |
| dritte Probe (125) | 20,0 → 77,6 % | 22,4 → 68,8 % |

## Last

Gemessen bei 390 × 844 ohne echte Grafikkarte; Zeiten auf einem Telefon sagt das nicht voraus.

| Was | Wert |
|---|---|
| Ankunftsort zu Fuß, mittlere Stufe | 159 Zeichenbefehle, 581.000 Dreiecke |
| Sparsame Stufe, aus 9 m Höhe | 102 Zeichenbefehle, 230.000 Dreiecke |
| Grafikspeicher, mittlere Stufe, dreifache Punktdichte | oben rund 250 MB, unten rund 410 MB (geschätzt aus den angelegten Bildern) |
| Texturen je Schattierer | höchstens 12, das iPhone erlaubt 16 |

## Die Tests

213 von 213 Tests bestehen (Node 22, `node --test tools/test/*.test.mjs`), zuletzt mit genau diesem Stand gelaufen.

## Im Browser durchgespielt

* Auftakt lang und kurz, bis zur Landung.
* Bauhütte: 22 Bauwerke oben, Burg und Kapelle unten, durch das Tor und auf den Wehrgang gehen, Karte und Reise zum Bauwerk.
* Unterwelt: Abstieg mit beiden Warnungen, Häuser, verschlossenes Zimmer mit Schlüssel, Tresor mit Zifferblatt, Fundstück.
* Spiele: Ringflug, Tauchen, ein von GENESIS erfundenes Spiel, Kartrennen, Lorenfahrt, Brettspiel oben und unten.
* Abenteuer: drei Geschichten vom Zeichen bis zur Belohnung.
* Speichern, Seite neu laden, weiterspielen: Bauten, Funken, Orte und der Stand der Unterwelt sind wieder da.
* Ohne Netz: einmal geladen, Server abgeschaltet, neu geöffnet; Oberwelt, Unterwelt und Stimmen gehen.
* Dauerlauf: alle 18 Orte und lange in der Unterwelt mit eingeschaltetem Schrecken, ohne Fehlermeldung.
* Das Innere: Gehirn, Archiv, Familienrat, kleine Welt.
* Gespräche über das Eingabefeld, deutsch und englisch; Name, Beruf und Vorliebe sind nach dem Neuladen noch da.
* Alle 18 Eingänge der Orte bei Nacht angesehen, einige davon auch bei Tag.
* Förderkorb: die lange erste Fahrt mit Halt im Dunkeln und die Fahrt nach oben.
* Aktualisierung von TERRA 11 im selben Browser: läuft ohne Fehler. Beim ersten Öffnen erscheint noch die alte Fassung aus dem
  Speicher, nach einmaligem Neuladen die neue. Ein lange gewachsener Stand aus TERRA 11 wurde nur in Node übernommen, nicht im Browser.
* In allen Läufen, deutsch und englisch, mittlere und sparsame Stufe: keine Fehlermeldung, kein defekter Schattierer.

## Nicht geprüft

* Ein echtes iPhone, die niedrigste Grafikstufe über längere Zeit, Akku und Wärme.
* Wie sich Ton, Stimmen und Musik wirklich anhören. Ein kleiner Spracherkenner verstand auf Deutsch 14 bis 21 % der Wörter falsch,
  auf Englisch 2 bis 4 %, bei einer kleinen Probe.
* Ob die Unterwelt Menschen wirklich so erschreckt, wie sie soll.
* Das Wegwischen der App auf einem Telefon; geprüft ist nur das Neuladen der Seite.
* Lorenfahrt und Brettspiel mit Musik von Anfang bis Ende; gespielt hat ein Programm, kein Mensch.

## Vor einem Verkauf im App Store

* Die Stimmenmodelle stammen von älteren Modellen ab, deren Aufnahmen teils nur für Forschung gedacht waren. Das muss rechtlich
  geklärt werden. Ausweg ist die Stimme des Geräts (`Stimme.art = 'geraet'`).
* Altersfreigabe ab 18 wegen der Unterwelt, dazu der Hinweis auf Lichtblitze.
