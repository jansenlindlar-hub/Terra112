# Messung

Vergleich zweier Stände unter gleichen Bedingungen. Geschrieben von `tools/messen/messen.py bericht vorher-kueste 3816ed3` aus den Zahlen in `tools/messen/werte/`.

| | vorher-kueste | 3816ed3 |
|---|---|---|
| Commit | `497138b` | `3816ed3` |
| Gemessen am | 2026-12-26 | 2026-12-26 |
| Stufe | medium | medium |

Fenster 390 × 844 bei zwei Bildpunkten je Punkt; gezeichnet werden innen 421 × 912 Punkte, daraus wird ein Bild von 585 × 1266. Der Auflösungsregler steht still.

**Grafik: SwiftShader, also Software auf 2 Prozessorkernen, die sich die Messung mit anderer Arbeit teilt.** Zeichenbefehle, Dreiecke, Programme, Texturen und Speicher gelten für jedes Gerät. Bildzeiten taugen nur zum Vergleich der beiden Spalten und streuen um rund zehn Prozent.

Gemessen am 26. Dezember 2026. „Jetzt“ ist Commit 3816ed3 im Zweig `bild`, mit dem Stand der Schöpfung und der Musik von diesem Tag. Der Endstand wird gemessen, wenn alles zusammengeführt ist.

- Auf dem Rechner liefen andere Arbeiten mit. Einzelne lange Bilder (99. Perzentil) kommen auch daher; Mediane sind auf etwa ein Fünftel genau.
- Die Messfahrt des Stands 06ea0f7 – alles bis auf das neue Laub – hat im Median 116 Zeichenbefehle und 445 034 Dreiecke (95 %: 606 695). Das Laub kostet also nichts zusätzlich; mehr als vorher sind Hafen, Dorf, Siedlung im Meer und Bewohner.
- Am Hafen schwankt die Zahl der Dreiecke zwischen 413 000 und 550 000, je nachdem, welches Bauwerk gerade in seiner nahen Fassung geladen ist.
- Die Höhle belegt am meisten Grafikspeicher. Zu den Texturen der Oberwelt, die liegen bleiben, kommt dort der Vorrat der Tiefe: 96 MB Stein (zwei Stapel zu 16 Lagen, 768 Punkte) und 85 MB Möbel (zwei Stapel zu 32 Lagen, 512 Punkte; `unten/vorrat.js`). Wo keine Möbel stehen, ließe sich der zweite Teil sparen.

## Bildzeit (Software-Grafik)

Millisekunden bis zum letzten Bildpunkt: Median / 95. / 99. Perzentil. Hauptfaden: Anteil am Median, den JavaScript und das Absetzen der Befehle brauchen. JS: Rechenzeit, wenn alle Zeichenbefehle ins Leere gehen (Median / 95. Perzentil).

| Ansicht | vorher-kueste | 3816ed3 | Median | Hauptfaden | JS vorher | JS jetzt |
|---|---|---|---|---|---|---|
| Wiese | 626 / 998 / 1278 | 536 / 1214 / 2139 | -15 % | 2 → 2 % | 9 / 25.5 | 11.7 / 28.1 |
| Ufer | 600 / 1050 / 1172 | 489 / 616 / 1935 | -18 % | 2 → 1 % | 11.5 / 29.9 | 4.8 / 11.2 |
| Wald | 1189 / 1723 / 1774 | 654 / 697 / 708 | -45 % | 1 → 1 % | 5.1 / 14.9 | 4 / 10.9 |
| Unter Wasser | 587 / 898 / 926 | 479 / 511 / 521 | -18 % | 2 → 1 % | 6.3 / 14.3 | 3.2 / 6.4 |
| Küste mittags | 527 / 728 / 868 | 500 / 766 / 960 | -5 % | 2 → 2 % | 6.3 / 12 | 4.9 / 13.8 |
| Hafen | 568 / 675 / 757 | 592 / 658 / 709 | +4 % | 1 → 1 % | 2.3 / 2.8 | 4.4 / 18.2 |
| Dorf | 507 / 705 / 709 | 529 / 688 / 2676 | +4 % | 1 → 1 % | 2.2 / 8.4 | 4.2 / 14.2 |
| Höhle | – | 477 / 502 / 536 | – | – → 0 % | – | 1.4 / 6.6 |
| Messfahrt | 589 / 714 / 845 | 588 / 897 / 1028 | +0 % | 2 → 2 % | – | – |

## Was gezeichnet wird

Je Bild, Schatten und Nachbearbeitung eingeschlossen; Median, in Klammern das 95. Perzentil.

| Ansicht | Zeichenbefehle vorher-kueste | 3816ed3 | Dreiecke vorher-kueste | 3816ed3 | Programme | Texturen |
|---|---|---|---|---|---|---|
| Wiese | 173 (178) | 169 (171) | 594k (613k) | 614k (615k) | 56 → 60 | 62 → 64 |
| Ufer | 166 (168) | 172 (172) | 361k (369k) | 414k (415k) | 62 → 64 | 62 → 65 |
| Wald | 181 (190) | 181 (181) | 674k (748k) | 687k (687k) | 60 → 62 | 61 → 64 |
| Unter Wasser | 181 (188) | 182 (183) | 428k (445k) | 448k (448k) | 65 → 66 | 61 → 64 |
| Küste mittags | 92 (92) | 139 (140) | 241k (241k) | 267k (267k) | 46 → 49 | 60 → 64 |
| Hafen | 107 (108) | 125 (126) | 250k (252k) | 550k (598k) | 55 → 59 | 61 → 65 |
| Dorf | 105 (114) | 122 (144) | 290k (339k) | 409k (417k) | 59 → 65 | 61 → 96 |
| Höhle | – | 53 (53) | – | 92k (92k) | – → 62 | – → 79 |
| Messfahrt | 103 (118) | 114 (144) | 288k (427k) | 437k (595k) | 59 → 60 | 60 → 64 |

## Speicher

Grafikspeicher ist geschätzt: gezählt an den WebGL-Aufrufen, Texturen mit Verkleinerungen, Puffer und Zwischenbilder. Was der Treiber zusätzlich hält, fehlt. JS-Speicher nach dem Aufräumen.

| Ansicht | Grafik vorher-kueste | 3816ed3 | JS vorher-kueste | 3816ed3 |
|---|---|---|---|---|
| Wiese | 285 MB | 301 MB | 137 MB | 152 MB |
| Ufer | 287 MB | 317 MB | 139 MB | 157 MB |
| Wald | 286 MB | 316 MB | 133 MB | 151 MB |
| Unter Wasser | 288 MB | 318 MB | 137 MB | 156 MB |
| Küste mittags | 272 MB | 309 MB | 123 MB | 156 MB |
| Hafen | 276 MB | 333 MB | 128 MB | 182 MB |
| Dorf | 277 MB | 347 MB | 138 MB | 172 MB |
| Höhle | – | 538 MB | – | 148 MB |
| Messfahrt | 291 MB | 334 MB | 141 MB | 176 MB |

## Laden (Software-Grafik)

Vom Aufruf der Adresse bis zur stehenden Kalkküste, dazu sechs Sekunden danach; Fenster 195 × 422, damit vor allem der Hauptfaden zählt.

| | vorher-kueste | 3816ed3 |
|---|---|---|
| Bis die Küste steht | 40.2 s | 47.9 s |
| Ruckler über 50 ms im Hauptfaden | 231 | 144 |
| deren Summe | 43.8 s | 50.6 s |
| der längste | 1708 ms | 2307 ms |
| Programme danach | 58 | 61 |

## Meldungen der Konsole

Keine.

## Was nur ein echtes Gerät zeigt – offen

| Offen | Warum hier nicht messbar | So lässt es sich messen |
|---|---|---|
| Bilder je Sekunde und Grafikzeit auf dem iPhone 13 | Hier rechnet der Prozessor jeden Bildpunkt | Menü → GENESIS → Kalkküste → „Messfahrt“, Text kopieren |
| Wärme und Drosselung | Kein Gehäuse, kein Akku | dort „Dauerlauf, 15 Minuten“ |
| Speichergrenze von Safari | Chrome beendet keine Seite wegen Grafikspeicher | Messfahrt, danach zehn Minuten spielen; lädt die Seite von selbst neu, war es zu viel |
| Übersetzen der Schattierer unter Metal | ANGLE übersetzt hier für SwiftShader | kalter Start in der Messfahrt, erste Zeile |
| Takt des Bildschirms, Ruckler durch das System | Hier gibt es keinen Bildtakt | Messfahrt: Bilder über 33 ms und über 50 ms |

Bis diese Werte vorliegen, ist jede Aussage über die Geschwindigkeit auf einem Telefon eine Schätzung.

## Wiederholen

```
python3 tools/messen/messen.py messe vorher-kueste --teil laden
python3 tools/messen/messen.py messe vorher-kueste --teil land
python3 tools/messen/messen.py messe vorher-kueste --teil kueste
python3 tools/messen/messen.py messe vorher-kueste --teil fahrt
python3 tools/messen/messen.py messe 3816ed3 --teil laden
python3 tools/messen/messen.py messe 3816ed3 --teil land
python3 tools/messen/messen.py messe 3816ed3 --teil kueste
python3 tools/messen/messen.py messe 3816ed3 --teil fahrt
python3 tools/messen/messen.py bericht vorher-kueste 3816ed3
```

Jeder Teil dauert unter fünf Minuten. `--stufe high` misst die hohe Stufe, `--bild <ordner>` legt zu jeder Ansicht ein Bild ab. Die Ansichten stehen in `tools/messen/ansichten.json`.
