# Klang (Fassungen 7 und 8)

Hier geht es um den Klang der wirklichen Orte. Musik, Unterwelt, Zeichen und Spiele von GENESIS: [klang-musik.md](klang-musik.md). Woher alles stammt:
[klang-quellen.md](klang-quellen.md).

Ziel: Man soll einen Ort hören, bevor man hinsieht – und er soll anders klingen, wenn man sich dreht, um die Ecke geht,
wenn es Abend wird oder zu regnen beginnt. Alles hier gilt an jedem Ort der Erde nach denselben Regeln.

**Stand der Prüfung vorweg:** Geprüft ist die Rechnung (`tools/test/klang-check.py`), nicht der Höreindruck. Niemand hat
diesen Klang bisher gehört – weder aus einem Telefonlautsprecher noch über Kopfhörer. Die Aufnahmen wurden nach
Messwerten und Titel ausgesucht, nicht nach Gehör. Was schief klingt, ist deshalb wahrscheinlich schnell zu beheben, aber
eben erst nach dem ersten Hören.

## Aufbau

```
Quellen ──▶ Filter ──▶ Pegel ──▶ Richtung (HRTF) ──┬──▶ Summe ──▶ Begrenzer ──▶ Ausgang
                          │                         │
                          └──▶ Hallanteil ──▶ Faltung (Raumantwort des Ortes) ──┘
```

| Datei | Aufgabe |
|---|---|
| `audio/soundscape.js` | Summe, Begrenzer, Hörer an der Kamera, Schritte nach Untergrund, Donner; ruft alles Übrige |
| `audio/ortsmusik.js` | dann und wann ein ganzes Stück, leise, in der Tonart des Ortes; gespielt vom Orchester aus [klang-musik.md](klang-musik.md) |
| `audio/library.js` | Klangbibliothek laden und entpacken (bei Gebrauch); `LoopVoice` blendet Ende und Anfang einer Aufnahme ineinander |
| `audio/reverb.js` | sechs errechnete Raumantworten (frei, Straße, Gasse, Platz, Wald, Tal); `probeSurroundings` tastet die Umgebung ab |
| `audio/ambience.js` | Klangbetten (Wind, Regen, Stadtbrummen, Grillen) und Einzelklänge mit Ort im Raum (Vögel, Krähen, Hund, Hahn, Vieh, Glocken) |
| `audio/spatial.js` | Klänge an Dingen der Welt: Wasser am Ufer, Geschirr am Café, Tram mit Glocke, Reifen (seit Fassung 6; jetzt mit HRTF, Hall und Wasser aus einer Aufnahme) |
| `audio/jet.js` | Triebwerk des Jetpacks (erzeugt, unverändert) |

## Richtungshören

Jede Quelle mit Ort läuft durch einen `PannerNode` mit `panningModel = 'HRTF'`: Der Browser rechnet nach, wie Kopf und
Ohren den Schall aus dieser Richtung verändern. Mit Kopfhörern entsteht daraus vorn/hinten/oben; aus dem
Telefonlautsprecher bleibt links/rechts. Der Hörer sitzt an der Kamera und blickt wie sie (`placeListener`).
Die Lautstärke nach Entfernung regelt TERRA selbst, der eingebaute Abfall ist abgeschaltet.

## Hall des Ortes

`probeSurroundings` schickt ein paar Mal je Sekunde zwölf Strahlen auf Ohrhöhe gegen die Häuser der Karte (bis 54 m),
liest den Untergrund ringsum (Grün, Wald, Befestigtes) und das Relief in 600 m Entfernung:

| Befund | Raum | Hallanteil |
|---|---|---|
| Wände nah auf zwei gegenüberliegenden Seiten | Gasse (Flatterecho, dichte frühe Rückwürfe) | 0,42 |
| ringsum Häuser, wenig freier Weg | Straße | 0,30 |
| ringsum Häuser, viel freier Weg | Platz (später, langer Hall) | 0,27 |
| überwiegend Wald | Wald (kurz, dumpf) | 0,22 |
| Gelände ringsum deutlich höher | Tal (Echo vom Gegenhang nach 0,7 s) | 0,20 |
| sonst, und in der Luft | frei | 0,07 |

Die Raumantworten sind **errechnet** (abklingendes Rauschen mit frühen Rückwürfen), keine Messungen echter Räume.

## Wann was erklingt

| Klang | Bedingung (alles Schätzung aus Zeit, Wetter, Untergrund, Weltregion) |
|---|---|
| Wind | echter Wind des Ortes; stärker in freier Lage und in der Höhe, gedämpft zwischen Häusern |
| Regen | nach Niederschlag; unter Bäumen die Aufnahme „Regen im Wald“ |
| Stadtbrummen | dichte Bebauung; nachts leiser; erzeugt |
| Grillen | Nacht, warm (ab etwa 14 °C, ohne Temperaturangabe: Sommer), Grün, kein Regen |
| Vögel | Grün; Frühjahr und Sommer am meisten, im Winter wenige; Höhepunkt am Morgen; nicht bei Regen und Gewitter |
| Krähen | bei Tag, eher Herbst und Winter |
| Hund | wo gewohnt wird (nicht in der dichten Innenstadt), eher abends und nachts |
| Hahn | am Morgen, auf dem Land |
| Vieh | offenes Grünland ohne Häuser, bei Tag |
| Glocken | zur vollen und halben Stunde der Ortszeit zwischen 6 und 22 Uhr, wo Häuser stehen und Kirchenglocken zum Ortsbild gehören (Europa, Amerika, Ozeanien – grobe Schätzung nach Weltregion) |

Ob an einer Stelle wirklich ein Hahn kräht oder eine Kirche steht, weiß die Karte nicht. Die Glocke kommt je Ort immer aus
derselben Richtung, aber dort steht kein Kirchturm im Bild.

## Klangbibliothek

`app/assets/library/sound/` – 16 Einzelklänge (je 5 s) und 4 Klangbetten (28 bis 46 s), MP3, zusammen 2,8 MB.
Gepackt von `tools/assets/scripts/sound-pack.py` (`npm run assets:sound`, braucht die beiden Quell-Repos lokal).
Urheber und Lizenz jeder Datei: `manifest.json`, [CREDITS.md](CREDITS.md), Menü „Über TERRA“.

- Einzelklänge: Ausschnitte aus Aufnahmen von freesound.org, bezogen über die Sammlung ESC-50. Verwendet werden
  **nur** Ausschnitte, deren Ursprungsaufnahme dort als CC0 verzeichnet ist (das Skript bricht sonst ab). Die Sammlung
  als Ganzes steht unter CC BY-NC; die einzelnen CC0-Aufnahmen sind davon unabhängig gemeinfrei.
- Klangbetten: Wind (CC0); Regen, Regen im Wald, fließendes Wasser (CC BY – die Nennung steht in den Quellenangaben).

Fehlt die Bibliothek, bleibt alles wie in Fassung 6 erzeugt, die Einzelklänge entfallen.

## Fassung 8: Stadt, Platz, Meer, Frösche – und der Helm im All

Fünf weitere Klangbetten aus Aufnahmen (alle CC0, Joseph SARDIN, BigSoundBank; geschnitten von
`tools/assets/scripts/sound-pack-8.py`, das je Aufnahme den gleichmäßigsten Ausschnitt sucht):

| Bett | erklingt | Pegel hängt ab von |
| --- | --- | --- |
| `city` | in bebauter Umgebung, bis etwa 2 km Höhe | Bebauung, Tageszeit (nachts 40 %), Regen |
| `square` | am Boden in dichter Bebauung, 7 bis 23 Uhr | Bebauung, Regen und Gewitter (dann still) |
| `sea` | näher als etwa 500 m am Meer | Entfernung, Wind, Höhe |
| `gulls` | an der Küste am Tag | Entfernung, Regen |
| `frogs` | warme Nächte, Süßwasser in der Nähe, nicht an der Küste | Temperatur, Regen |

Woher die App weiß, wo Meer ist: Beim Kachelbau entsteht aus den Meeresflächen der Karte eine grobe Maske (32 × 32
Felder je Kachel); `tiles.oceanDistance(x, z)` sucht darin das nächste Feld. Seen und Flüsse zählen nicht.
Die Stimmen auf dem Platz sind eine Aufnahme aus Frankreich – leise gemischt ein Gemurmel, aber kein Ort der Welt
klingt überall gleich. Das erzeugte Stadtbrummen tritt zurück, sobald die Stadtaufnahme läuft.

**Im All** (`audio/helmet.js`): Schall braucht Luft, also ist nur der Anzug zu hören – Gebläse (schmales Rauschen und
ein Summton), der eigene Atem (Rauschen im Atemtakt, nach Schub schneller und lauter) und die Düsen als dumpfes Zischen.
Alles erzeugt; keine Funksprüche. Nur im Flug, nicht auf der Karte.

## Grenzen

- Kein Verkehrslärm als Aufnahme, keine Stimmen, keine Musik aus Lokalen, kein Meer (die Karte unterscheidet am Ufer
  nicht verlässlich See und Ozean), keine Tiere außerhalb der gemäßigten Breiten (keine Zikaden, Frösche, Papageien).
- Die Fünf-Sekunden-Ausschnitte wiederholen sich; Tonhöhe, Einsatz und Ort wechseln, die Aufnahme bleibt dieselbe.
- Schritte, Geschirr, Tram und Triebwerk sind weiter erzeugt.
- Auf iPhones schweigt WebAudio, solange der Stummschalter an der Seite an ist.
