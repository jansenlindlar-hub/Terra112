# Messung

Vergleich zweier Stände unter gleichen Bedingungen. Geschrieben von `tools/messen/messen.py bericht vorher-kueste nachher-kueste` aus den Zahlen in `tools/messen/werte/`.

| | vorher-kueste | nachher-kueste |
|---|---|---|
| Commit | `497138b` | `cc414bc` |
| Gemessen am | 2026-12-27 | 2026-12-27 |
| Stufe | medium | medium |

Fenster 390 × 844 bei zwei Bildpunkten je Punkt; gezeichnet werden innen 421 × 912 Punkte, daraus wird ein Bild von 585 × 1266. Der Auflösungsregler steht still.

**Grafik: SwiftShader, also Software auf 2 Prozessorkernen, die sich die Messung mit anderer Arbeit teilt.** Zeichenbefehle, Dreiecke, Programme, Texturen und Speicher gelten für jedes Gerät. Bildzeiten taugen nur zum Vergleich der beiden Spalten.

## Ziel, Schätzung, gemessen

| Was | Art |
|---|---|
| 30 stabile Bilder je Sekunde im Sparprofil (33,3 ms je Bild) | **Ziel** aus dem Auftrag, auf keinem Telefon geprüft |
| 60 Bilder je Sekunde im starken Profil (16,7 ms je Bild) | **Ziel** aus dem Auftrag, auf keinem Telefon geprüft |
| Grafikspeicher | **Schätzung**, gezählt an den WebGL-Aufrufen |
| Zeichenbefehle, Dreiecke, Programme, Texturen, hochgeladene Megabyte | **gemessen**, gilt für jedes Gerät |
| Rechenzeit im Hauptfaden und im Rechenfaden der Bauhütte | **gemessen** auf diesem Computer; ein Telefon ist anders schnell |
| Bildzeiten | **gemessen**, aber mit Software-Grafik: nur zum Vergleich der beiden Spalten |
| Zeit auf der Grafikkarte | **offen**, hier gibt es keine; gestoppt ist stattdessen, wie lange der Prozessor an den Bildpunkten rechnet |

## Bildzeit (Software-Grafik)

Millisekunden bis zum letzten Bildpunkt: Median / 95. / 99. Perzentil. Beide Stände liefen gleichzeitig in zwei Browsern und zeichneten abwechselnd je vier Bilder, damit Schwankungen des Rechners beide treffen. Unterschied: Median über die Runden, in Klammern die mittlere Hälfte der Runden.

| Ansicht | vorher-kueste | nachher-kueste | Unterschied |
|---|---|---|---|
| Wiese | 728 / 867 / 982 | 749 / 773 / 1060 | **+3 %** (+2 % bis +4 %) |
| Ufer | 622 / 634 / 650 | 671 / 683 / 686 | **+8 %** (+7 % bis +9 %) |
| Wald | 847 / 869 / 885 | 912 / 941 / 1005 | **+7 %** (+7 % bis +8 %) |
| Unter Wasser | 580 / 613 / 973 | 686 / 731 / 1206 | **+19 %** (+18 % bis +20 %) |
| Küste mittags | 563 / 584 / 599 | 638 / 667 / 689 | **+13 %** (+12 % bis +15 %) |
| Hafen | 613 / 640 / 669 | 829 / 866 / 915 | **+36 %** (+34 % bis +36 %) |
| Dorf | 617 / 646 / 724 | 756 / 774 / 778 | **+23 %** (+21 % bis +23 %) |
| Messfahrt | 603 / 804 / 863 | 758 / 984 / 1756 | **+19 %** (+14 % bis +33 %) |

### Arbeit im Hauptfaden

Was JavaScript und das Absetzen der Befehle brauchen, einzeln gemessen. Anteil am Bild; JS: Rechenzeit in Millisekunden, wenn alle Zeichenbefehle ins Leere gehen (Median / 95. Perzentil).

| Ansicht | Anteil | JS vorher | JS jetzt |
|---|---|---|---|
| Wiese | 1 → 1 % | 6.4 / 20.2 | 9.1 / 16.9 |
| Ufer | 1 → 1 % | 4.8 / 12.7 | 7.1 / 18.8 |
| Wald | 1 → 1 % | 4.2 / 11.5 | 5.2 / 7 |
| Unter Wasser | 1 → 1 % | 3.8 / 8.7 | 6 / 16.3 |
| Küste mittags | 1 → 1 % | 3.5 / 6.2 | 6.2 / 12.6 |
| Hafen | 1 → 1 % | 3 / 6.5 | 6.9 / 20.7 |
| Dorf | 1 → 1 % | 2.3 / 5.3 | 6.8 / 16.1 |
| Höhle | – → 0 % | – | 2.2 / 6.1 |
| Messfahrt | 2 → 2 % | – | – |

## Was gezeichnet wird

Je Bild, Schatten und Nachbearbeitung eingeschlossen; Median, in Klammern das 95. Perzentil.

| Ansicht | Zeichenbefehle vorher-kueste | nachher-kueste | Dreiecke vorher-kueste | nachher-kueste | Programme | Texturen |
|---|---|---|---|---|---|---|
| Wiese | 173 (178) | 170 (172) | 594k (613k) | 616k (618k) | 56 → 61 | 62 → 59 |
| Ufer | 166 (168) | 172 (173) | 360k (369k) | 409k (409k) | 62 → 65 | 62 → 60 |
| Wald | 181 (190) | 180 (182) | 674k (748k) | 686k (689k) | 60 → 63 | 61 → 59 |
| Unter Wasser | 181 (188) | 181 (183) | 428k (445k) | 443k (451k) | 65 → 67 | 61 → 59 |
| Küste mittags | 86 (92) | 139 (140) | 237k (241k) | 267k (267k) | 46 → 49 | 60 → 59 |
| Hafen | 107 (108) | 125 (126) | 250k (252k) | 550k (597k) | 55 → 60 | 61 → 60 |
| Dorf | 105 (114) | 122 (144) | 290k (339k) | 409k (417k) | 59 → 67 | 61 → 91 |
| Höhle | – | 53 (53) | – | 92k (92k) | – → 62 | – → 70 |
| Messfahrt | 103 (118) | 114 (144) | 286k (427k) | 433k (591k) | 59 → 63 | 60 → 59 |

## Speicher

Grafikspeicher ist geschätzt: gezählt an den WebGL-Aufrufen, Texturen mit Verkleinerungen, Puffer und Zwischenbilder. Was der Treiber zusätzlich hält, fehlt. JS-Speicher nach dem Aufräumen.

| Ansicht | Grafik vorher-kueste | nachher-kueste | JS vorher-kueste | nachher-kueste |
|---|---|---|---|---|
| Wiese | 245 MB | 209 MB | 134 MB | 154 MB |
| Ufer | 246 MB | 222 MB | 141 MB | 158 MB |
| Wald | 246 MB | 221 MB | 132 MB | 152 MB |
| Unter Wasser | 248 MB | 223 MB | 137 MB | 156 MB |
| Küste mittags | 232 MB | 213 MB | 123 MB | 158 MB |
| Hafen | 235 MB | 237 MB | 128 MB | 185 MB |
| Dorf | 236 MB | 244 MB | 136 MB | 175 MB |
| Höhle | – | 176 MB | – | 144 MB |
| Messfahrt | 251 MB | 238 MB | 140 MB | 178 MB |

## Laden (Software-Grafik)

Vom Aufruf der Adresse bis zur fertigen Kalkküste, dazu sechs Sekunden danach; Fenster 195 × 422, damit vor allem der Hauptfaden zählt.

| | vorher-kueste | nachher-kueste |
|---|---|---|
| Bis man in der Welt steht | 29.1 s | 29.2 s |
| Bis alle Bauwerke der Küste stehen | 51.0 s | 49.1 s |
| Bauwerke dort | 7 | 33 |
| Ruckler über 50 ms im Hauptfaden | 220 | 160 |
| deren Summe | 54.2 s | 52.5 s |
| der längste | 2895 ms | 3120 ms |
| Programme danach | 57 | 65 |

Zweiter Besuch im selben Browser, eine halbe Minute später:

| | vorher-kueste | nachher-kueste |
|---|---|---|
| Bis man in der Welt steht | 26.2 s | 26.5 s |
| Bis alle Bauwerke der Küste stehen | 43.5 s | 46.0 s |
| Ruckler über 50 ms im Hauptfaden | 218 | 189 |
| deren Summe | 46.2 s | 48.4 s |
| der längste | 1499 ms | 2848 ms |

## Woraus ein Bild der Fahrt besteht

Millisekunden je Bild, Median / 95. / 99. Perzentil. Erzeugen, Hochladen und Darstellen getrennt gestoppt.

| Teil | vorher-kueste | nachher-kueste |
|---|---|---|
| Welt: Spiel, Gelände, Bewuchs (Hauptfaden) | 8 / 17.3 / 23.9 | 7.6 / 19.2 / 36.2 |
| Hochladen auf die Grafikkarte | 0.1 / 0.4 / 3.1 | 0.1 / 0.4 / 3.2 |
| Schattierer übersetzen | 0 / 0 / 31.3 | 0 / 6 / 38.2 |
| Szene durchgehen, Befehle absetzen | 2.5 / 7.9 / 12.7 | 3.2 / 10 / 20 |
| Bildpunkte rechnen (hier der Prozessor) | 590.8 / 816.9 / 906.7 | 738.1 / 973.4 / 1041.5 |
| Hochgeladen, ganze Fahrt | 355 MB | 374 MB |
| Netze, die der Rechenfaden der Bauhütte baut: Anzahl, Median, längstes | 6, 634 ms, 808 ms | 24, 767 ms, 1534 ms |

## Mit arbeitender Regelung

Dieselbe Fahrt im gewöhnlichen Lauf, Fenster 195 × 422. **Das ist ein Versuch im Maßstab, keine Vorhersage:** Software-Grafik ist so langsam, dass die Regelung hier nur ihr letztes Mittel kennt. Darum bekommt sie ein Sechstel der Zeit gemeldet, als wäre die Grafik sechsmal so schnell, und die Zeiten hier sind ebenso geteilt. Sie strebt 16,7 ms an. Zuerst nimmt sie Fernes und Unscheinbares zurück, dann die Auflösung. Wo sie auf einem Telefon steht, zeigt erst die Messfahrt dort. Gemessen ist der neue Stand hier mit der danach nachgebesserten Regelung, Commit `b2112c6`; an der Darstellung ändert sie nichts.

| | vorher-kueste | nachher-kueste |
|---|---|---|
| Bildzeit, Median / 95. / 99. | 27.8 / 36.1 / 44.5 ms | 30.5 / 38.9 / 44.4 ms |
| … in der zweiten Hälfte | 27.8 / 38.9 / 47.2 ms | 33.3 / 38.9 / 47.2 ms |
| Pegel der Regelung, 1 = alles: Anfang, zweite Hälfte, Ende | 0.68, 0.5, 0.3 | 0.37, 0.28, 0.3 |
| Auflösung: Anfang, Median, Ende (Spanne 0.72 … 1) | 0.9, 0.9, 0.72 | 0.78, 0.72, 0.72 |
| Grafikstufe: Anfang, Ende | medium, medium | medium, medium |
| Hauptfaden je Bild, Median | 7.4 ms | 6.5 ms |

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
python3 tools/messen/messen.py messe vorher-kueste --teil anteile
python3 tools/messen/messen.py messe vorher-kueste --teil regler
python3 tools/messen/messen.py messe nachher-kueste --teil laden
python3 tools/messen/messen.py messe nachher-kueste --teil land
python3 tools/messen/messen.py messe nachher-kueste --teil kueste
python3 tools/messen/messen.py messe nachher-kueste --teil fahrt
python3 tools/messen/messen.py messe nachher-kueste --teil anteile
python3 tools/messen/messen.py messe nachher-kueste --teil regler
python3 tools/messen/messen.py paar vorher-kueste nachher-kueste
python3 tools/messen/messen.py bericht vorher-kueste nachher-kueste
```

Jeder Teil dauert unter fünf Minuten, der Vergleich im Wechsel rund eine Viertelstunde. `--stufe high` misst die hohe Stufe, `--bild <ordner>` legt zu jeder Ansicht ein Bild ab. Die Ansichten stehen in `tools/messen/ansichten.json`.
