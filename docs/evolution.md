# GENESIS – der Teil von TERRA, der sich selbst weiterschreibt

GENESIS schreibt kleine Programme, misst, was sie taugen, behält die guten und schreibt sie weiter. Daraus entstehen eine
eigene Welt (Land, Boden, Licht, Pflanzen, Tiere, Steine, Bauten, Klänge), die Regelung der Bildqualität, ein
Rechenkern der Wolken, einer der Filmkurve – und die Art, wie GENESIS sucht.

**Auftrag:** immer fähiger werden – vor allem anderen. GENESIS arbeitet darum in Runden, immer im Wechsel: eine an sich
selbst, eine an seiner Welt oder der App. Was es dafür innerhalb der App braucht, darf es nehmen: nachts mehrere
Prozessorkerne, so viele Bausteine und so lange Programme, wie seine Sprache trägt.

**Fester Rand, den kein Programm verschieben kann:** Es rechnet nur auf diesem Gerät und in dieser Seite. Es hat keinen
Zugang zum Netz, startet selbst keine Fäden und verbreitet sich nicht; fremde Dienste (Karten, Wetter, Raumfahrtdaten)
merken nichts von ihm. „Aus“ beendet alle Fäden sofort und setzt Schrauben und Shader auf die Fassungen von Hand,
„Alles vergessen“ führt zu den mitgelieferten Vorfahren zurück. Beides entscheidet der Mensch; kein Programm wird gefragt.
Geprüft in `tools/test/evolve.test.mjs` („Fester Rand“, „Aus heißt aus“).

**Was es nicht ist:** Es versteht nichts und will nichts. Es erfindet innerhalb seiner Sprache; beliebige Funktionen der App
schreibt es nicht. Kein Sprachmodell ist beteiligt, kein Netz, kein Server. Alles ist Rechnen, Messen, Auswählen.

**Alle Leistungszahlen unten stammen aus Simulationen auf einem Computer. Auf einem echten Telefon ist nichts davon
gemessen.** Woher jede Zahl kommt, steht jeweils dabei; nachrechnen lässt sich alles mit den Befehlen am Ende.

Seit dem zweiten Schritt gehört auch der Quelltext der App zum Erbgut, der eigene eingeschlossen. Wie das geht, was dabei fest bleibt
und was es bisher gebracht hat, steht in [umbau.md](umbau.md).

## Aufbau

```
                 ┌────────────────────────── Direktor (director.js) ──────────────────────────┐
                 │ Runde für Runde im Wechsel: das Selbst (mindestens die Hälfte) – die Werke  │
                 ▼                                   ▼                                         ▼
   Das Selbst (self.js)                 Werkstatt (studio.js, judge.js)            Bibliothek (library.js)
   Mutator, Ahnung, Kernparameter       sechs Bereiche, je mehrere Schulen         gemeinsame Teilstücke
   im Zweikampf an echten Werken,       (Geschmacksprogramme) mit eigener          werden benannte Bausteine
   die beide nicht kennen               Sammlung
                 │                                   │
                 ▼                                   ▼
   Organe (organs.js, arena.js) ──▶ Übernahme (adopt.js) ──▶ laufende App      Eigene Welt (world.js) ──▶ snapshot()
   Regler, Lerner, Shader-Kerne     Vertrag · Zufall · Messung · Kanarienlauf
```

Gerechnet wird im Worker (`worker.js`), dort ohne Zugriff auf Seite, Netz und Speicher. `index.js` ist die Fassade.

## Die Sprache (`lang.js`)

Ein Programm ist eine Kette von Rechenschritten ohne Schleifen und ohne Sprünge, mit 24 Befehlen auf Zahlen und
Raumvektoren. Jeder Schritt liefert eine endliche Zahl; Teilen durch null und Überlauf sind festgelegt. Eine
Bereichsrechnung beweist, wo diese Vorsicht unnötig ist. Endlosschleifen lassen sich nicht aufschreiben. Drei Übersetzer
(Deuter, JavaScript, GLSL) haben dieselbe Bedeutung; aus Programmtext gelangt kein Name in erzeugten Code.

## Das Selbst (`vary.js`, `strategie.js`, `ahnung.js`, `genesis.js`, `self.js`, `aufgaben.js`)

Eine Fassung des Selbst besteht aus vier Teilen, und alle vier schreibt GENESIS um:

* Der **Mutator** ist ein Programm, das für jede Änderung an einem Kind gefragt wird, wo und wie kräftig sie geschieht.
* Die **Strategie** ist ein Programm, das vor jeder Geburt entscheidet, womit gesucht wird: Eltern Eigenschaft für
  Eigenschaft kreuzen, unmittelbar an Eigenschaften ziehen oder den Mutator arbeiten lassen. Sie sieht, wie voll die
  Sammlung ist und welcher Weg zuletzt Erfolg hatte.
* Die **Ahnung** ist ein Programm, das aus mehreren Kindern eines auswählt, bevor teuer gemessen wird. Eine lineare
  Vorhersage, die während der Suche mitlernt, steht ihr zur Verfügung.
* Die **Kernparameter** sind ein paar Zahlen, etwa wie viele Kinder auf eine Messung kommen.

Ob eine neue Fassung besser ist, entscheidet ihr **Ertrag an echten Werken**: Beide Fassungen beginnen mit leerer Sammlung
und demselben Keim, bekommen denselben Aufwand und eine Schule, die beide nicht kennen. Wer füllt die Karte weiter und
besser? Die neue Fassung muss über mindestens 24 frische Aufgaben deutlich vorn liegen (t > 3).

Das **Können** ist derselbe Vergleich gegen die Urfassung von Hand, auf Aufgaben aus einem eigenen Vorrat, auf den keine
Entscheidung schaut. Es kann auch sinken oder stehen bleiben, und dann steht das so im Menü und im Tagebuch.

**Eine Selbsttäuschung und was daraus folgte.** Zuerst übte das Selbst an kleinen Formeln. Dort wurde es um 47 % besser
(± 8, 240 unbekannte Aufgaben). Die Gegenprobe an echten Pflanzen zeigte das Gegenteil: 241 Werke statt 363 bei
gleicher Rechenzeit. Seitdem entscheiden nur noch echte Werke.

## Bibliothek (`library.js`)

Kommt ein Teilstück in vielen gelungenen Programmen vor und lässt es sich kürzer schreiben, wenn man ihm einen Namen gibt,
wird es ein **Baustein** – mit Parametern dort, wo sich die Fundstellen unterscheiden. Bausteine enthalten Bausteine; die
Zahl der Ebenen heißt Stufe. Was niemand mehr braucht, wird vergessen.

## Schaffen und Urteilen (`domains/`, `studio.js`, `judge.js`)

Je Bereich gibt es eine Signatur (was hinein- und herausgeht) und eine feste Maschine, die daraus ein Werk macht. Ein
Pflanzenprogramm etwa wird an jedem Knoten jedes Triebs gefragt: wie lang, wie dick, wohin geneigt, Zweig oder Blatt,
welche Farbe. Es sieht dabei nur Ordnung, Lage und Zufall – was daraus wird, steht in keinem Bauplan.

Das **Auge** misst (Umriss, Symmetrie, Durchblick, Farbe, Rhythmus …), es bewertet nicht. Die **Schulen** urteilen: Jede ist
selbst ein Programm über diesen Messwerten und hat ihre eigene Sammlung. Es gibt keine von Hand gesetzte Schönheitsgrenze
und keinen Filter für Seltsames. Eine Schule ist gut, wenn durch sie Neues entsteht; eine, die alles lobt, unterscheidet
nicht, wählt nichts aus und verliert ihre Rechenzeit. Schulen lösen einander ab, eine Gründerschule je Bereich bleibt aber
immer bestehen. Ohne diese Regel liefen im Lauf der Epochen alle Schulen für Landschaften gemeinsam ins Belanglose davon.
Abgelehnt wird nur, was einen technischen Vertrag bricht:

| Vertrag | Grenze |
|---|---|
| Dreiecke je Art | 6000 nah, 350 fern; breit genug, um nicht zu flimmern |
| Land | 60 Befehle, Höhe ≤ 900 m, stetig, auf zwei Metern nirgends steiler als 75°; für die Welt: Land und Meer |
| Boden | 48 Befehle, keine Texturen |
| Klang | Spitze ≤ −3 dBFS, Tiefpass bei 6,5 kHz für jede Tonhöhe, kein Gleichanteil |
| Shader-Kerne | höchstens 64 Befehle, alle Zwischenwerte beweisbar begrenzt |
| Regler | darf nur im Rahmen der festen Hülle stellen (nach oben nur in ruhigen Augenblicken, in kleinen Schritten) |

## Direktor, Epochen, Tagebuch (`director.js`, `diary.js`)

Eine Epoche sind zwei Runden. **Runde am Selbst:** Bibliothek lernen, neue Fassungen von Mutator, Ahnung und Kernparametern
prüfen. **Runde an den Werken:** Lücken der Welt messen (leere Lebensräume, fehlende Größen, fehlende Rollen im Klang),
Rechenzeit verteilen, schaffen, ein Organ der App weiterentwickeln, Schulen prüfen, die Welt an einigen Stellen ändern,
aufschreiben. Auch die Regel, nach der verteilt wird, tritt gegen Abwandlungen ihrer selbst an. Findet eine Schule lange kein neues Feld mehr, teilt
sie ihre Karte an dem Merkmal, in dem sich ihre Werke am stärksten unterscheiden; so geht der Platz für Neues nicht aus.
Fünf Lebensräume liegen an
Land, drei im Meer (Flachwasser, Riff, Tiefe). Im Nachtmodus üben bis zu drei weitere Fäden an neuen Fassungen des
Selbst; ihre Vorschläge kommen als Gäste in den nächsten Zweikampf.

## Organe im laufenden Bild (`organs.js`, `arena.js`, `steer.js`, `adopt.js`)

Der **Regler** sieht nur, was ein Browser sieht: Anteil verspäteter Bilder, Ruhe, bisherige Grenzen je Szene. Er stellt
einen Pegel; die Leiter (`steer.js`) übersetzt ihn in alle Schrauben, nach dem, was der **Lerner** über ihre Kosten
herausgefunden hat. Weil der Bildtakt jede Messung nach unten abschneidet („rechtzeitig“ heißt nur „höchstens so lang wie
ein Takt“), ist das Problem dem der Stauregelung im Netz verwandt.

Eine neue Fassung muss fünf Stufen nehmen: Vertrag, tausend Zufallseingaben, Zweikampf gegen den Amtsinhaber, Bewährung im
echten Betrieb, Übernahme in den Stammbaum. Shader-Kerne laufen dafür 75 Sekunden auf Probe. Regler und Lerner spielen im
Wechsel gegen den Amtsinhaber, je 40 Sekunden, sechs- bis sechzehnmal, und müssen deutlich gewinnen (t > 2,2): Der
Übungsplatz allein sagt zu wenig (siehe unten). Ruckelt es, gilt sofort wieder der Vorgänger, und die Fassung kommt in
Quarantäne. Shader wechseln nur an Schnitten; meldet die App einen Übersetzungsfehler, geht es ebenso zurück. Am Anfang jeder Reihe steht unverlierbar die Handfassung.

## Gedächtnis und Schutz (`memory.js`, `immune.js`, `selftest.js`)

Zwei Stände je Bereich mit Prüfsumme; geschrieben wird immer der ältere. Beim Lesen wird jedes Programm neu geprüft,
Ungültiges entfällt einzeln. Nach einem Absturz kommen die zuletzt gesteigerten Schrauben unter einen Deckel, zuletzt
eingesetzte Programme in Quarantäne – beides mit Ablaufdatum. Vor dem Start läuft ein Selbsttest; fällt er durch, schläft
GENESIS, der alte Regler übernimmt und die Welt bleibt sichtbar. Alle Schlüssel beginnen mit `evolve.`

## Gemessen am 24. 12. 2026

Alles auf einem Computer (zwei Kerne), rund zwei Stunden Rechenzeit. Bereiche sind 95-%-Vertrauensbereiche. Jede Aufgabe und
jede Sitzung hier kam beim Üben und Auswählen nicht vor.

### Wird GENESIS besser im Suchen?

Ertrag an echten Werken bei gleichem Aufwand, Urfassung von Hand = 100 % (120 Aufgaben):

| Fassung | alle | Pflanzen | Tiere | Körper | Klänge |
|---|---|---|---|---|---|
| Stand 13:15 Uhr | 147 % (139–155) | 170 % | 169 % | 140 % | 98 % |
| ausgeliefert | **186 % (172–201)** | 233 % (220–246) | 241 % (222–261) | 183 % (165–203) | 89 % (83–96) |

Gegen den Stand von 13:15 Uhr: +26 % (21–32). Auf 48 weiteren Aufgaben im Test: 194 % (175–214). Nach **Prozessorzeit** statt
Aufwand gerechnet ist der Vorsprung kleiner: rund 500 statt 375 Pflanzen (+33 %) und 228 statt 194 Tiere (+17 %) in je sechs
Sekunden, je vier Läufe.

Bei Klängen hat es nichts gewonnen, eher verloren. Der größte Teil des Sprungs kam mit zwei neuen Handgriffen
(Kreuzen nach Eigenschaften, Ziehen an Eigenschaften), die ich vorgegeben habe; wie oft und wie kräftig sie eingesetzt
werden, hat GENESIS eingestellt. Meine aufwendige Vorhersage hat es verworfen: Seine Ahnung lautet jetzt `gut = weite` –
miss das Kind, das am stärksten von der Mutter abweicht.

Danach fanden zehn Turniere noch zwei kleine Verbesserungen (+5,7 % und +4,3 %). Der Ertrag je Aufwand steigt also weiter,
aber in kleineren Schritten.

### Regelung der Bildqualität (Gerätesimulator, 210 Sitzungen je sechs Minuten, sieben Geräte)

| | Punkte |
|---|---|
| GENESIS | **69,9 ± 3,4** |
| heutiger Regler (`core/quality.js`) | 45,2 ± 5,8 |
| feste Vorgabe | 28,3 ± 9,3 |

Punkte: Bildqualität in Prozent, abzüglich einer hohen Strafe für unruhige Bilder. In allen sieben Geräten waren über 98 %
der ruhigen Bilder im Takt. **Misserfolg:** Ausgeliefert ist die Handfassung des Reglers. GENESIS schrieb zwar Fassungen,
die auf dem vereinfachten Übungsplatz bis zu fünf Punkte besser waren; im ausführlichen Simulator waren sie es nicht
(67,5 gegen 67,8). Dasselbe gilt für die Lernregel (67,0 gegen 69,9). Beide bleiben Bewerber. **Schwäche:** Bei hartem
Bildtakt ohne Pufferung ist der heutige Regler besser (60 gegen 44 Punkte), weil GENESIS dort mehr Qualität aufgibt als nötig.

Ein zweiter Start weiß kaum mehr als der erste: +1,6 ± 3,1 Punkte in den ersten 90 Sekunden. Deutlich hilft das
Gedächtnis nur Geräten mit Reserve (starker Rechner +11, Tablet +9). Nach erzwungener Drosselung ist die alte Stufe
spätestens nach 45 Sekunden wieder da; dabei wechselt die Richtung 0,8-mal je Minute.

### Shader-Kerne

| | geschätzte Rechenschritte | Abweichung vom Vorbild | gemessen im Software-Chrome |
|---|---|---|---|
| Wolkenform | 12,50 → **9,25** (−26 %) | 0,00004 im Mittel, also dasselbe Bild | 23 und 39 % schneller (zwei Läufe) |
| Filmkurve | 45,75 → 43,75 (−4 %) | 0,0036 im Mittel (eine Helligkeitsstufe) | 9 und 15 % schneller |

Der Software-Chrome ist keine Telefon-Grafikeinheit. Land und Boden rechnen in GLSL und JavaScript gleich (größter
Unterschied 0,8 mm und 0,0000003).

### Schutz

40 verdorbene Speicher, werfende Schrauben, unsinnige Bilddaten, bösartiger Programmtext: kein Fehler nach außen, nie ein
Stellwert außerhalb der Grenzen. Ein Regler, der alles aufdreht, ist nach drei Sekunden wieder weg. Kosten je Bild im
Mittel rund 1 µs, 99 % unter 3 µs (Node); im Browser 10 µs. Selbsttest 2 ms, beim ersten Mal im Browser 6 ms.

### Wächst die Welt weiter? (Lusome, 393 Epochen)

| Epochen | Bausteine | Stufe | Arten | Schritte je Art | Funde je 1000 Versuche | grundsätzlich Neues |
|---|---|---|---|---|---|---|
| 1–10 | 7 | 1 | 9 | 16 | 297 | 1433 |
| 26–50 | 46 | 2 | 42 | 19 | 40 | 2235 |
| 101–143 | 72 | 3 | 64 | 25 | 24 | 2334 |
| 201–257 | 159 | 3 | 64 | 31 | 23 | 2347 |
| 301–393 | 255 | 4 | 64 | 42 | 98 | 2355 |

**Es flacht ab, und zwar hier:** Grundsätzlich Neues (Werke, die in den Messwerten weit von allem Bekannten liegen) kam zu
95 % in den ersten 50 Epochen. Seit Epoche 257 wird die Karte einer Schule feiner, sobald sie voll ist; dadurch stiegen die
Funde je 1000 Versuche von 23 auf rund 100, aber das sind feinere Unterschiede, keine neuen Welten. Weiter wachsen die
Bibliothek und die Länge der Programme. Die Zahl der Arten ist bei 64 begrenzt, damit ein Telefon sie zeichnen kann.

## Was von selbst entstand – und was nicht

**Vorgegeben von Hand:** die Sprache; die Maschinen, die aus einem Programm eine Pflanze, ein Tier, einen Klang machen; die
Messwerte des Auges; je Bereich ein schlichter Keim und einige Gründerschulen; die Handgriffe der Vererbung; alle Verträge.
Dass es Stängel, Blätter, Beine und Glocken geben kann, steckt in diesen Maschinen.

**Von selbst entstanden:** jede einzelne Gestalt, Landschaft, Farbe und Stimme; alle Bausteine und ihre Verschachtelung; die
späteren Schulen; der Mutator, die Strategie, die Ahnung; der kürzere Wolkenkern. Das Startland habe ich aus achtzehn
Vorschlägen ausgesucht, sonst hat niemand etwas ausgewählt.

Zwei Programme im Klartext. Die Ahnung, mit der GENESIS seine Suche verbessert hat: `gut = weite`. Und der Wolkenkern:

```
t1 = (form - (1 - body)) / ((deck + 0.9375) * 0.31939)
t2 = sat((fein * 0.40101 + 0.99803) * (t1 - (0.52044 - t1 * 0.28437) * fein)) * (deck + (0.42011 - deck * 0.42011) + (1.0498 - deck * 1.0498) * h)
dichte = t2
```

## Grenzen

* Es erfindet innerhalb seiner Sprache, keine beliebigen Programmfunktionen. „Immer fähiger“ heißt hier: Es findet bei
  gleichem Aufwand mehr und bessere Werke. Ein Schritt zu allgemeiner Intelligenz ist das nicht.
* Nichts ist auf einem echten Gerät gemessen: weder Bildrate noch Wärme, Akku, Speicher oder Wake Lock.
* Auf dem Telefon rechnet es tagsüber mit 3 % eines Kerns. Eine Epoche dauert dann Minuten, eine bessere Fassung seiner
  selbst eher Tage als Stunden. Im Nachtmodus geht es um ein Vielfaches schneller.
* Safari verrät den Ladezustand nicht; ob das Telefon im Nachtmodus am Strom hängt, muss der Mensch selbst sehen.

## Nachrechnen und weiterrechnen

```
node --test tools/test/evolve.test.mjs                    alle Prüfungen (rund 80 Sekunden)
GRUENDLICH=1 node --test tools/test/evolve.test.mjs       mit mehr Aufgaben und Sitzungen
node tools/evolve/bench.mjs 30 6                          Regler-Vergleich
python3 tools/evolve/browser.py                           Shader, Worker und Oberfläche im Chrome
node tools/evolve/bogen.mjs alle                          Kontaktbogen aller Arten
node tools/evolve/lab.mjs selbst|welt|organe --minuten 8  weiterrechnen, schreibt neue Vorfahren
```
