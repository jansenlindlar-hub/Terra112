# Der Umbau: GENESIS schreibt am Quelltext von TERRA

Der Quelltext der App ist Teil von GENESIS' Erbgut, sein eigener eingeschlossen. Es liest die Module, ändert sie, webt daraus
eine lauffähige Fassung und startet sie beim nächsten Mal wirklich. Das geschieht auf dem Gerät, ohne Bauschritt, ohne
Service Worker, ohne Netz – und ohne Sprachmodell: Es versteht nicht, was es liest. Es probiert, misst und behält.

Das Original liegt dabei unverändert daneben. Jede umgebaute Fassung ist eine Liste von Änderungen darauf.

## Was es ändert, und woran es merkt, ob es gut war

| | Woher der Vorschlag kommt | Wer entscheidet |
|---|---|---|
| **Eigener Quelltext** (Sprache, Mutation, Auswahl, Messung: 20 Module) | Regeln und zufällige Griffe dort, wo gerechnet wird | Schiedsrichter: dieselben Werke in weniger Zeit, oder mehr verschiedene gute Werke in gleicher Zeit |
| **Stadtbau** (Karte → Häuser, Straßen, Bäume: 19 Module) | dasselbe | Schiedsrichter: dieselbe Stadt in weniger Zeit |
| **Die übrige App** (gut 120 Module) | freie Griffe: Zahlen in Schattenprogrammen, Farben, benannte Werte, selten Abläufe | niemand kann hier „besser“ messen. Der Probelauf entscheidet, ob etwas stört, der Mensch, ob es gefällt |

Im Wechsel kommt eine Runde am eigenen Quelltext und eine an dem der App.

**Regeln** schreiben dasselbe anders (`Math.hypot(a, b)` → `Math.sqrt(a * a + b * b)`, `for…of` → Zählschleife, `push` →
Schreiben an den nächsten Platz …). Ob sich das lohnt, steht nirgends; es wird gemessen. **Griffe** verstellen Zahlen, lassen
Schritte weg, vertauschen, verdoppeln, legen Bedingungen fest. Die Griffe selbst (`griffe.js`) gehören zum Erbgut.

Wo gerechnet wird, findet es selbst heraus: Es baut in jede Funktion und Schleife einen Zähler ein und lässt eine Probe laufen.

## Dateien

| | |
|---|---|
| `app/boot.js` | Startcode: Original oder Umbau, Rückweg, Wache, Tresor, Bremse. Eine Datei, kein Import |
| `app/src/umbau/umbau.js` | Buchführung: Was läuft beim nächsten Start? Was ist bestanden, gelobt, abgelehnt? |
| `app/src/umbau/faden.js` | Arbeitsfaden: liest den Quelltext, macht Vorschläge, webt |
| `app/src/umbau/werkbank.js` | Eine Runde: vorschlagen, prüfen, messen, übernehmen |
| `app/src/umbau/griffe.js` | Regeln und Griffe (Erbgut) |
| `app/src/umbau/baum.js`, `gang.js` | Syntaxbaum und Zähler; der Weber |
| `app/src/umbau/tor.js` | Türsteher: Was darf geändert werden? |
| `app/src/umbau/pruefstand.js`, `sucher.js` | Schiedsrichter und das, was er laufen lässt |
| `app/src/umbau/arbeiter.js` | Vorraum für Worker, solange ein Umbau läuft. `boot.js` ruft ihn über eine blob-Adresse auf, sonst umgeht Safari für alles Nachgeladene den Service Worker |
| `app/src/umbau/vorfahren.js` | Was im Labor gefunden wurde, mit Belegen |

Ausgenommen von freien Änderungen sind 25 Module mit Tatsachen (Messwerte, Bahnen, Orte: `live/`, `geo/`, `cosmos/ephemeris.js` …):
Die App darf kaputtgehen, aber sie soll nichts Falsches als Messwert ausgeben.

**Der Weber** liefert nur geänderte Module neu aus und alle, die auf ihnen aufbauen – als `blob:`-Adressen, von unten nach
oben (TERRAs Module bilden keine Kreise). Alles andere bleibt die eigene Datei.

## Was fest bleibt

1. **Ein Tipp zurück.** Läuft ein Umbau, liegt links „Zum Original“ über allem, in einem eigenen, abgeschlossenen Baum.
   Startet die Fassung nicht, zeichnet sie nicht mehr oder scheitert sie in jedem Bild, startet die Seite von selbst im Original.
   Friert sie ein, genügt neu laden: Vor jedem Start wird „Versuch läuft“ vermerkt und erst nach einer Minute ohne Störung
   gelöscht. Wer die Seite vorher einfach verlässt, hat nichts kaputt gemacht; der Versuch geht beim nächsten Mal weiter.
2. **Nicht erreichbar.** Startcode, Rückweg, Aus, Zurücksetzen, Tresor, Türsteher und Schiedsrichter gehören nicht zum Erbgut.
   In allen anderen Modulen sind die Funktionen gesperrt, die ins Netz gehen, dauerhaft speichern, Fäden starten oder die
   Seite wechseln. Geänderter Text darf keinen Namen enthalten, der nicht schon in diesem Modul stand.
3. **Keine neuen Adressen, nicht mehr Last.** Solange ein Umbau läuft, erlaubt die Bremse nur die zwölf Server, die TERRA ohnehin
   fragt, und nur begrenzt oft, auch in den Workern. Gezählt am Original (Stufe „mittel“): acht Kartenabfragen in den ersten
   30 Sekunden nach der Ankunft, 23 auf dem nächsten Kilometer; der volle Ring um einen Ort braucht 34 Vektorkacheln. Erlaubt
   sind je Worker 40 auf einmal und danach 0,7 je Sekunde, zusammen also drei Ankünfte und dann eine Kachel alle halbe Sekunde.
4. **Persönliches bleibt.** Vor jedem umgebauten Start werden Einstellungen, Figur, Tagebuch, Lichter und Spuren in eine zweite
   Datenbank kopiert (die acht jüngsten Stände und je Tag einer, zwei Wochen lang; zurückholen im Menü). Während des Laufs prüft
   der Startcode jedes Ablegen: Ein Eintrag verschwindet nur, wenn jemand dafür getippt hat.
5. **Höchstens zwölf ungeprüfte Schritte.** Freie Änderungen, die niemand gelobt hat, leben höchstens zu zwölft. Kommt eine
   dazu, geht die älteste, und an ihrer Stelle steht wieder das Original.

## Rechenzeit

Tagsüber lebt der Faden nur die paar Sekunden, in denen er die nächste Fassung webt, und das erst, wenn nichts lädt und der Ort
eine Weile steht (am Globus 4, in der Welt 40 Sekunden). Verschwindet die Seite zweimal mitten im Weben, fehlt dem Gerät wohl der
Speicher; dann webt es nur noch im Nachtmodus, und die Bildqualität wird deswegen nicht gesenkt. Gesucht und gemessen wird im Nachtmodus.
Hängt eine Fassung, wird der Faden beendet; stirbt die Seite währenddessen, wird diese Fassung nicht noch einmal versucht.

## Wie gemessen wird

Alt und neu laufen in Scheiben von 10 bis 80 Millisekunden abwechselnd (alt, neu, neu, alt), das äußere Fünftel der
Messungen zählt auf beiden Seiten nicht mit. Zwei gleiche Fassungen gegeneinander ergeben so 0,1 bis 0,7 % Unterschied
(96 Vergleiche). Frisch geladener Code ist bis zur Hälfte langsamer und bekommt darum erst Anlauf. Wer gewinnt, wird frisch
geladen noch einmal gemessen; berichtet wird diese zweite Messung.

## Gemessen am 24. 12. 2026

Gut eine Stunde Labor (Node 22, ein Faden auf einem belasteten Zwei-Kern-Rechner), 142 geprüfte Änderungen:

| Ergebnis | |
|---|---|
| ohne Nutzen: nicht schneller, ohne Wirkung oder bei der Wiederholung nicht bestätigt | 111 |
| schlechter oder anders als vorher | 30 |
| geblieben | **1** |

**Was geblieben ist:** 39 Abstandsrechnungen im Stadtbau (Häuser, Straßen, Ausstattung, Schilder), `Math.hypot` → `Math.sqrt`. Die
Stadt ist dieselbe. Im Gesamtvergleich gegen das Original, beide frisch geladen:

| Motor | weniger Rechenzeit je Kachel | Sicherheit |
|---|---|---|
| V8 (Node 22, Chrome) | 9,6 % | t = 5,8 bei 280 Vergleichen |
| JavaScriptCore (WebKit 2.52, Safari) | 4,2 % | t = 3,0 bei 120 Vergleichen |

Man sieht das nicht; eine Kachel ist ein paar Hundertstelsekunden früher fertig. Auf einem iPhone ist es nicht gemessen.

**Am eigenen Quelltext ist nichts geblieben.** Eine Regel (Listen über den nächsten Platz statt über `push` füllen) sah zweimal
nach 2,9 % aus. Im Gesamtvergleich blieb davon nichts (−0,2 %, t = −0,5), also ist sie wieder draußen. Seine Suche
hat rund 700 mögliche Verstellungen von Mengen und Auflösungen (wie fein messen, wie viel sammeln); 93 sind geprüft, keine half.
Besser geworden ist GENESIS bisher im ersten Schritt, an seinen Programmen ([evolution.md](evolution.md)), nicht an seinem Quelltext.

**Freie Änderungen** kosten beim Weben Sekundenbruchteile: Beim ersten Mal liest und zerlegt der Faden 223 Module (gut eine Sekunde,
rund 100 MB Arbeitsspeicher, danach frei), später kommt alles aus dem Speicher. Ob eine freie Änderung schöner ist, misst niemand.

## Grenzen

- Es versteht den Quelltext nicht. Freie Änderungen sind Zufall mit Netz und Boden, keine Ideen. Neue Funktionen im Sinn eines
  Programmierers – ein neues Menü, ein neues Spielziel – entstehen so nicht.
- „Dieselbe Stadt“ heißt: dieselben Netze und Karten auf sieben Kacheln aus Zürich, bis auf ein Zehntelmillimeter. Bei anderen
  Orten kann sich eine Änderung anders verhalten.
- Eine freie Änderung kann still etwas verschlechtern, ohne dass ein Fehler entsteht (eine Suche findet weniger, ein Schalter
  tut nichts mehr). Das merkt nur der Mensch. Im Menü steht darum jede Änderung mit Vorher und Nachher.
- Friert eine Fassung den Bildschirm ein, kommt auch die Schaltfläche nicht mehr dran. Dann hilft nur: Seite schließen, neu öffnen.
- Geprüft ist es in Chrome und in WebKit 2.52, dem Motor hinter Safari, auf einem Linux-Rechner. Auf einem iPhone lief es noch
  nicht. Der Startcode probiert vor dem ersten Umbau aus, ob die Umgebung `blob:`-Module und Speicher zulässt, und bleibt sonst
  beim Original.
- Eigene Kartenserver aus `TERRA_CONFIG` kennt die Bremse nicht; mit ihnen läuft TERRA nur im Original vollständig.

## Prüfen und weiterrechnen

```sh
node --test tools/test/umbau.test.mjs              # Handgriffe, Türsteher, Weber, Schiedsrichter, Buchführung
python3 tools/test/umbau-check.py                  # Start, Rückweg, Störungen, Tresor und Bremse in Chrome
python3 tools/test/umbau-webkit.py --nacht 200     # dasselbe in WebKit, dazu der Arbeitsfaden bei Nacht
nice -n 15 node tools/evolve/umbau.mjs --minuten 30   # weitersuchen (Stand: tools/evolve/stand/umbau.json)
node tools/evolve/umbau.mjs --bilanz               # alles zusammen gegen das Original
node tools/evolve/umbau.mjs --vorfahren            # Gefundenes in die App legen, danach node tools/make-shell.mjs
```

`?original` startet immer das Original. Nach jeder Änderung an `app/src` schreibt `make-shell.mjs` (und die Vorschau
`make-preview.mjs`) eine neue Kennung in `index.html`; Gewebe aus einer älteren Fassung starten dann nicht mehr und werden neu gewebt.
