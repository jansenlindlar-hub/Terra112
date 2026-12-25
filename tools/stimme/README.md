# Die Stimmen von GENESIS

Alles läuft auf dem Gerät. Aus Text wird Lautschrift (`laute.js`, `worte.js`), daraus rechnet ein kleines Sprachmodell Klang (`werk.js`, ein
eigener Faden), der Klang wird bearbeitet (`klang.js`), und `stimme.js` stellt ihn in den Raum.

| Datei | Aufgabe |
|---|---|
| `app/src/stimme/stimme.js` | wer wie spricht (Profil aus Alter, Geschlecht, Laune), Zwischenspeicher, Raumklang |
| `app/src/stimme/werk.js` | die Werkstatt: lädt Modelle, spricht, bearbeitet |
| `app/src/stimme/klang.js` | gleiche Lautheit (−18 LUFS; Flüstern −21, der Erste −16,5), Zischlaute, Flüstern, tiefe Stimme |
| `app/src/stimme/laute.js` | Text → Lautschrift; Leseregeln für Namen und unbekannte Wörter, Zahlen, englische Kurzformen |
| `app/src/stimme/worte.js` | das Wörterbuch, **automatisch erzeugt** |
| `app/src/stimme/stimmen.js` | Zeichenvorrat und Einstellungen der drei Modelle |
| `app/assets/library/stimme/` | Modelle, Laufzeit, `LIZENZEN.md` |

## Wörterbuch neu bauen (nach jeder größeren Textänderung)

    node tools/stimme/saetze.mjs > /tmp/saetze.json          # sammelt jeden Satz, den jemand sagen kann (mit --namen auch Beispielnamen)
    python3 tools/stimme/woerterbuch.py /tmp/saetze.json     # schreibt app/src/stimme/worte.js (im Hauptordner aufrufen)

`saetze.mjs` nimmt als erstes Argument auch einen anderen Ordner `app`. Es liest Geschichten, Gespräche, Unterwelt, Ortsnamen, Uhrzeiten und
jede Datei unter `features/genesis`, die auf `texte.js`, `worte.js`, `rufe.js`, `strings.js`, `funde.js` oder `anlaesse.js` endet. `woerterbuch.py` braucht einmalig
`pip install espeakng-loader phonemizer-fork`. eSpeak NG ist nur Werkzeug und wird nicht ausgeliefert. Was im Wörterbuch fehlt, wird
nach Regeln gelesen: hörbar schlechter, aber nie stumm.

## Prüfen

    node --test tools/test/stimme.test.mjs

prüft ohne Modell: Lautschrift aller Sätze passt in den Zeichenvorrat der Modelle, das Wörterbuch deckt die Texte ab, und die Bearbeitung hält
Lautheit, Spitzen, Dauer und Höhe ein. Ob man die Stimmen **versteht**, wurde mit einem Spracherkenner gemessen (Whisper base; je drei
Sätze, dreimal gesprochen, das Flüstern zweimal; Anteil falscher Wörter): Deutsch Mann 21 %, Frau 16 %, der Erste 14 %, Flüstern der Tiefe 30 %; Englisch Mann 4 %,
Frau 2 %, der Erste 4 %, Flüstern 7 %. Das ist eine kleine Probe, sie schwankt von Lauf zu Lauf um einige Punkte, und der kleine Erkenner hört
Deutsch überhaupt schlechter als Englisch (die unbearbeitete Männerstimme kommt auf 24 bis 28 %). Es ist ein Vergleichsmaß, kein Hörtest mit Menschen.

## Eine Stimme austauschen

1. Ein Modell im Format von Piper (VITS, ONNX) samt seiner `tokens.txt` nehmen; **zuerst die Modellkarte lesen** (Lizenz, wovon nachtrainiert).
2. `python3 tools/stimme/halb.py modell.onnx app/assets/library/stimme/<name>.onnx` halbiert die Dateigröße und druckt den Eintrag für
   `stimmen.js` (Abtastrate, Zeichen und ihre Nummern). Am Modell `de_f` geprüft: gleiche Datei, Byte für Byte.
3. Diesen Eintrag in `stimmen.js` übernehmen.
4. In `stimme.js` die Liste der Sprecher (`EN`) oder die Launen (`LAUNE`) anpassen, `LIZENZEN.md` ergänzen, Prüfung laufen lassen.

## Sprecherlisten

`EN` in `stimme.js` enthält 13 Frauen und 14 Männer aus 904 Stimmen. Ausgewählt wurden sie nach Messung, nicht nach Gehör: verständlich für den
Spracherkenner, wenig Rauschen, Grundton im üblichen Bereich, untereinander möglichst verschieden. `EN_TIEF` ist die Stimme des Ersten.
