# Prüfbericht Fassung 14

Stand: 27. Dezember 2026, Version 0.14.0. Geprüft wurde in Node 22, in Chrome mit Software-Grafik (SwiftShader) und in WebKitGTK 2.52, derselben
Browser-Engine wie in Safari, auf einem Computer mit zwei Kernen. **Ein echtes Telefon stand nicht zur Verfügung.** Bilder je Sekunde, Wärme und Akku auf
dem iPhone 13 sind offen.

## Was sich gegenüber 0.13 ändert

Neu sind der lernende Kern (`src/kern/`), seine Bibliothek (`assets/library/kern.txt`, 594 Einträge) und drei Regeln, die er gefunden hat. Spielwelt,
Bedienung und Spielstände sind dieselben. Im gewöhnlichen Spiel arbeiten nur die drei Regeln; der Kern selbst lernt beim Spielen nicht weiter.

| Stelle | vorher | jetzt | gemessen |
|---|---|---|---|
| Ankommen: Welches Bauwerk zuerst? | das nächste | sichtbare Fläche · Fehler / Dauer | sichtbarer Fehler in den ersten vier Sekunden 55 % kleiner bei 60 Bildern je Sekunde, 51 % bei 30, 18 % bei sehr langsamem Zeichnen; besser in 29 von 30 Vergleichen |
| Erfinder: Entwurf hinstellen und vermessen? | jeden | nur, wenn er den besten noch schlagen kann | 67,5 → 43,3 ms je Wunsch, gleicher Wert, in 0 von 120 Wünschen schlechter |
| Gespräch: vertippt oder nur unbekannt? | feste Grenze nach Wortlänge | (Tippfehler − Vorsprung) < 1 | richtige Wörter verdreht 14,6 → 9,1 %, Vertipper erkannt 91,9 → 92,8 % |

- **Die Bildzeit ändert sich nicht** (Verhältnis 0,996 bis 1,001 in fünf Szenen), der Speicher auf der Grafikkarte auch nicht.
- **Der Preis beim Ankommen:** Das vorderste Bauwerk bekommt seine feinen Details etwas später (`docs/kern/bildvergleich-burgtor.jpg`).
- Zwei weitere Regeln haben ihre Anforderung verfehlt und sind nicht aktiv. Gründe und alle Zahlen: `docs/kern/bericht.md`.
- `?kern=aus` an der Adresse stellt überall das Verhalten von 0.13 her.

## Die Tests

`node --test tools/test/*.test.mjs`: **383 Prüfungen in 36 Dateien, alle bestanden.** Neu ist `kern` mit 28.

## Im Browser

* **Wechsel von 0.13 auf 0.14** unter derselben Adresse, wie bei einem Update: In 0.13 ein Holzhaus gewünscht, dann die neue Fassung ausgeliefert. Die alte
  Fassung startet noch ein- bis zweimal, während die neue im Hintergrund geladen wird (zwei Durchläufe: beim zweiten und beim dritten Neuladen war 0.14 da).
  Das Haus steht noch da, die drei Regeln arbeiten, keine Fehlermeldung.
* **Neue Erfindung in 0.14:** „Bau etwas, das aus Wind Licht macht“ wird gebaut.
* **Ohne Netz:** Server abgeschaltet und neu geladen. 0.14 startet aus dem Speicher des Geräts, beide Bauwerke sind da.
* **Safari-Engine:** Start ohne Fehlermeldung, die Regeln arbeiten, sechs Bauwerke kommen an. Der Lernkern öffnet sich beim ersten Mal in 5 bis 10 Sekunden und
  löst eine Aufgabe mit genau derselben Zahl von Schritten wie in Node und Chrome.

## Nicht geprüft

* **iPhone 13:** Ankommen, Bildzeit, Wärme. Alle Zeiten oben stammen vom Prozessor eines Computers.
* Die Vertipper im Sprachtest sind gewürfelt, nicht von echten Spielern.
* Den Ton hat auch in dieser Fassung niemand gehört; geändert hat er sich nicht.
