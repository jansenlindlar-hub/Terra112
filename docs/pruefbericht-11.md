# Prüfbericht Fassung 11 – GENESIS: Gehirn, Familie, Schönheitssinn, Dörfer

Stand: 25. Dezember 2026. Geprüft wurde in Node 22 und ohne Bildschirm in Chrome mit Software-WebGL (SwiftShader), auf einem
Computer mit zwei Kernen. **Ein echtes Telefon stand nicht zur Verfügung.** Bildrate, Wärme, Akku und Speicher auf dem Gerät
sind darum offen. Bereiche in Klammern sind 95-%-Vertrauensbereiche.

## Findet GENESIS mehr?

Jede Zahl vergleicht zwei Fassungen mit denselben Startzahlen auf Aufgaben, die beim Üben und Auswählen nicht vorkamen.
„Gutes“ heißt: Werke, die der Schönheitssinn mindestens so hoch bewertet wie das beste Viertel beider Läufe zusammen.

| Vergleich | Ergebnis |
|---|---|
| Fassung 11 gegen Fassung 10, gleicher Aufwand, 90 frische Aufgaben | **144 %** (135–154) |
| Fassung 11 gegen die Urfassung von Hand, dieselben Aufgaben | 261 % (236–290); Fassung 10 schaffte 181 % |
| davon Klang, Körper, Mensch, Tiere, Gebäude, Pflanzen (gegen Fassung 10) | 194, 177, 176, 152, 133, 113 % |
| Mit Gehirn gegen ohne, gleich viele Messungen, frische Sammlungen | 118 bis 261 % je nach Bereich und Schule; im Test 178 %, 16 von 16 Läufen gewonnen |
| Mit Gehirn gegen ohne, **gleiche Rechenzeit**, reife Welt, je 6 Paare | Tiere 109 % (101–117), Land 117 (111–124), Klang 151 (145–158), Mensch 112 (107–116), Pflanzen 132 (118–147), Körper 117 (102–133), Gebäude 126 (118–135) |
| Familie gegen einen einzelnen GENESIS, gleich viele Messungen an denselben Sammlungen, 8 Bereiche mal 4 Startzahlen | **131 %** (114–150); nur beim Land weniger (67 %) |
| Dasselbe im ganzen Betrieb, gleiche Rechenzeit, zwei lange Läufe | uneinheitlich: einmal 127 %, einmal 84 % |

Der Unterschied zwischen „gleich viele Messungen“ und „gleiche Rechenzeit“ ist der Preis des Gehirns: Skizzen, Vorhersagen und
Lernen kosten 8 bis 24 % der Rechenzeit, und mehr Entwürfe wollen geschrieben sein.

**Wie gut sieht das Gehirn voraus?** Zusammenhang zwischen vorhergesagter und wirklicher Änderung der Messwerte (0 geraten,
1 genau), an 60 bis 140 Werken je Bereich aus einer Suche, die das Gehirn nicht kennt: Pflanzen 0,71, Körper 0,71, Tiere 0,83,
Menschen 0,79, Gebäude 0,54, Land 0,82, Klang 0,83. Die lineare Vorhersage aus Fassung 10 lag zwischen 0,17 und 0,50.

**Wie gut trifft der Schönheitssinn?** Übereinstimmung der Rangfolge mit den Noten von Werken, die er nicht gesehen hat
(`node tools/evolve/geschmack.mjs`):

| | Pflanzen | Tiere | Körper | Land | Boden | Gebäude | Menschen |
|---|---|---|---|---|---|---|---|
| schön | 0,83 | 0,88 | 0,63 | 0,83 | 0,75 | 0,76 | 0,66 |
| unheimlich | 0,83 | 0,86 | 0,85 | 0,61 | 0,82 | 0,88 | 0,88 |
| sinnlich | 0,74 | 0,86 | 0,64 | 0,61 | 0,67 | – | – |

Die Noten stammen von Claude, einem Sprachmodell, das Bilder der Werke angesehen hat. Ob Menschen dasselbe schön finden, ist
nicht geprüft; die Herzen in der App sind dafür da, es zu berichtigen. Klänge hat niemand gehört.

## Was nichts brachte

- **Im Kopf an den Zahlen drehen** („Nachdenken“): bei gleicher Rechenzeit kein Gewinn. Nicht eingebaut.
- **Ein Gehirn für den Boden**: 96 %. Nicht eingebaut.
- **Eine Belohnung für jedes neue Feld**: füllte die Sammlung mit Mittelmäßigem. Ersetzt durch „Wie viel Gutes kommt dazu?“.

## Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `evolve.test.mjs` | 35 von 35 |
| `geist.test.mjs` (neu: Gehirn, Familie, Schönheitssinn, Gebäude, Dörfer, Umstieg) | 14 von 14 |
| Kurze Sitzung: zwei Epochen rechnen, App weglegen, neu starten | 1551 Werke am Anfang, 2159 beim Weglegen, 2151 nach dem Neustart; auch das Gehirn hat behalten, was es lernte. Fassung 10 sicherte höchstens alle 150 Sekunden und beim Schließen nichts |
| Start, Rechnen im Worker, Sichern, Neustart ohne Netz, Welt betreten, Herz, Aus und An, aus dem ausgepackten ZIP (Chrome) | alles in Ordnung, keine Seitenfehler |
| `umbau.test.mjs`, `guard.test.mjs` | 16 von 16, 16 von 16 |
| `umbau-check.py`: Original, umgebaute Fassung, Rückweg, Störung, Datenschutz im Browser | alles in Ordnung |
| `tools/evolve/browser.py`: Land und Boden in GLSL und JavaScript | gleich (größter Unterschied 1,0 mm und 0,0000002) |
| Ankunft, Dörfer, Platz, Nacht, unheimliche Gegend, Menü bei 1100 × 620 und 390 × 844 | angesehen, keine Seiten- oder Shaderfehler |
| Last der Welt gegen Fassung 10, gemittelt über 24 Bilder | niedrige Stufe 98 statt 102 Zeichenaufrufe und 160 000 statt 230 000 Dreiecke; hohe Stufe 177 statt 190 und 617 000 statt 1 350 000 |
| Vektorkern gegen JavaScript | dasselbe Ergebnis (Unterschied unter 0,002 nach 400 Lernschritten), zwölfmal so schnell |
| Häuser betreten: Eine Figur geht von der Dorfmitte auf jedes Haus zu | in 889 von 988 kommt sie hinein; Wände halten auf |

## Umstieg von Fassung 10

Wer Fassung 10 benutzt hat, bekommt die neue Welt; die alte wird nicht weitergeführt, weil ihr Häuser, Menschen und Familie
fehlen. Erhalten bleiben Herzen und Ablehnungen (als Beispiele für den Schönheitssinn), Tagebuch, Lichter und Einstellungen. Was
GENESIS auf dem Gerät über das Suchen gelernt hatte, tritt als Gast im nächsten Zweikampf an.

## Nicht geprüft

- Echte Geräte: Bildrate, Speicher, Wärme, Akku. Die Welt zeichnet nicht mehr als in Fassung 10; der Faden, der rechnet, bekommt
  wie bisher 3 % eines Kerns.
- Safari und WebKit: In dieser Umgebung lief nur Chrome. Der Rechenkern nutzt Vektorbefehle, die Safari seit Version 16.4 kennt; ältere
  Geräte rechnen langsamer in JavaScript.
- Ob die Welt Menschen gefällt.
