# Stimmen: Herkunft und Lizenzen

## Die deutsche Stimme (Standard auf jedem Gerät)

| Datei | Herkunft | Lizenz | Trainiert mit |
|---|---|---|---|
| `de.onnx` | tiny-voca-de 0.2 von marselnenaj (github.com/marselnenaj/tiny-voca-de), deutsche Fassung von tiny-voca (Muhammed Nazeem, n4ze3m) | Apache 2.0, Text in `de-LIZENZ.txt`, Hinweise in `de-NOTICE.txt` | laut Hinweisdatei von null an: Thorsten-Voice (CC0), HUI-Audio-Corpus-German, Sprecherin Hokuspokus (CC0), erzeugte Sprache aus Qwen3-TTS (Apache 2.0) |

Unverändert übernommen. Jede Aufnahme trägt ein unhörbares Kennzeichen „von einer Maschine erzeugt“, das im Modell steckt. Es wird nicht entfernt. Der Klang wird beim Sprechen bearbeitet
(gleiche Lautheit, weichere Zischlaute, tiefe Stimme).

## Die natürliche Stimme (nur auf Wunsch, nur am Computer)

| Ordner | Herkunft | Lizenz |
|---|---|---|
| `natur/` | Supertonic 3 von Supertone; von sherpa-onnx auf ein Byte je Gewicht verkleinert, über das npm-Paket @3sln/donki-lle-voice-multi bezogen | Modell: Open RAIL-M, Text in `natur/LIZENZ.txt`; Beispielprogramm des Herstellers: MIT |

**Verändert:** weitere Gewichte auf ein Byte verkleinert, Zeichentabelle und Sprecher gekürzt (`tools/stimme/natur.py`). **Bedingung:** Die Verbote aus Anhang A der Lizenz müssen weitergegeben
werden, unter anderem: niemanden ohne Zustimmung nachahmen, keine falschen Tatsachen zum Schaden anderer verbreiten, nicht verschweigen, dass die Sprache von einer Maschine stammt. Der Hersteller hat
Entwicklung und Unterstützung beendet. Wer das nicht möchte, löscht den Ordner `natur/`; dann spricht die deutsche Stimme.

## Gelerntes Lesen

`lesen.bin` ist ein kleines eigenes Netz (Buchstaben → Laute), von uns trainiert. Gelernt hat es an Wörtern, die eSpeak NG (GPL 3) in Lautschrift übersetzt hat; das Programm selbst ist nicht enthalten.

## Stimmen bis 0.22 (wählbar als „Wie früher“) und Englisch

| Datei | Herkunft | Lizenz des Datensatzes | nachtrainiert von (laut Modellkarte) |
|---|---|---|---|
| `de_m.onnx` | Thorsten-Voice (emotional), Modell „de_DE-thorsten_emotional-medium“ des Projekts Piper; Datensatz: github.com/thorstenMueller/Thorsten-Voice | CC0 | deutsche Stimme „thorsten medium“ |
| `de_f.onnx` | Kerstin, Modell „de_DE-kerstin-low“ des Projekts Piper; Datensatz: github.com/rhasspy/dataset-voice-kerstin | CC0 | US-englische Stimme „Ryan low“ |
| `en.onnx` | LibriTTS-R (904 Sprecherinnen und Sprecher), Modell „en_US-libritts_r-medium“ des Projekts Piper; Datensatz: Koizumi et al., LibriTTS-R, openslr.org/141 | CC BY 4.0 | US-englische Stimme „lessac medium“ |
| `ort.wasm.min.mjs`, `ort-wasm-simd-threaded.*` | ONNX Runtime Web 1.31.1, Microsoft | MIT | – |

**Namensnennung (CC BY 4.0), so in der App zeigen:** „Englische Stimmen: LibriTTS-R, Koizumi et al. 2023, CC BY 4.0
(openslr.org/141), Modell des Projekts Piper; Gewichte in halber Genauigkeit abgelegt, Klang nachbearbeitet.“

**Verändert:** Die Gewichte sind in halber Genauigkeit abgelegt, das halbiert die Dateien. Der Klang wird beim Sprechen bearbeitet
(`src/stimme/klang.js`: gleiche Lautheit, weichere Zischlaute, Flüstern, tiefe Stimme).

**Wörterbuch:** Die Lautschrift in `src/stimme/worte.js` wurde mit eSpeak NG (GPL 3) erzeugt. Das Programm und seine Daten sind nicht
enthalten; ausgeliefert wird nur sein Ergebnis für unsere Wörter.

## Vor einem Verkauf klären

Das betrifft `de_m.onnx`, `de_f.onnx` und `en.onnx`, nicht die neue deutsche Stimme. Die Datensätze der drei Stimmen sind frei. Die Modelle wurden aber nicht bei null angefangen, sondern aus älteren Stimmen weitertrainiert.
Deren Aufnahmen („lessac“, „Ryan“) stammen nach unserem Wissen aus Sammlungen für Forschung oder nicht-kommerzielle Zwecke. Für
„thorsten medium“ steht die Herkunft nicht auf der Karte, die uns vorliegt; nach unserem Wissen geht auch sie auf „lessac“ zurück. Ob
von dort Rechte in die fertigen Gewichte hineinreichen, ist rechtlich nicht entschieden, und wir haben es nicht an den Originalseiten
nachgeprüft. Zum Ausprobieren und für eine kostenlose Fassung ist das üblich und wenig bedenklich. **Vor einem kommerziellen Verkauf
(App Store) sollte es jemand mit Fachkenntnis prüfen.**

Auswege ohne Umbau: `Stimme.art = 'geraet'` nimmt die Stimmen des Telefons (dann gelten nur Apples Bedingungen, und dieser Ordner kann
ganz wegfallen: 122 MB weniger). Oder andere Modelle im selben Format einsetzen, die von Anfang an mit freien Aufnahmen trainiert wurden
(`tools/stimme/README.md`, Abschnitt „Eine Stimme austauschen“).
