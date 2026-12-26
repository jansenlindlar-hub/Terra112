# Ein schlanker Schattierer für die Ferne: verglichen

Aus `tools/messen/fernstoff.py`, Stand 286ce11, Stufe medium. Verglichen wird der Stoff, der für alle Bauwerke gilt, mit einem schlanken, der weder
Gewebe noch Rauschen, Fugen, Kanten, Moos und Fackeln kennt. Eingestellt an sechs Burgen, geprüft an sechs anderen. Gerechnet mit SwiftShader auf dem Prozessor:
**Das Verhältnis ist ein Anhalt, die Millisekunden sagen nichts über ein Telefon.**

## Kosten einer Burg unter 80 Bildpunkten Breite

| | gemessen, Mittel aus 6 Burgen |
|---|---:|
| Stoff wie überall | 2,92 ms |
| schlanker Stoff | 1,54 ms |
| gespart je Burg | 1,38 ms (47 %) |
| ganzes Bild des Spiels | 433 ms |
| Anteil der Burg am ganzen Bild | 0,68 % |
| Ersparnis am ganzen Bild | 0,32 % je Burg |
| gezeichnete Bildpunkte je Burg | 1335 |

## Unterschied im fertigen Bild

Abweichung je Bildpunkt in Stufen von 255, im Kasten um die Burg. „Allein durch die Zeit“ heißt: zweimal derselbe Stoff, ein paar Bilder später; Wolken und
Wasser haben sich inzwischen bewegt. So viel Unterschied gibt es also auch ohne jede Änderung.

| Breite in Bildpunkten | schlank, Mittel | allein durch die Zeit, Mittel | schlank, 95 % | allein durch die Zeit, 95 % |
|---:|---:|---:|---:|---:|
| 78 | 2,47 | 2,65 | 6,2 | 6,8 |
| 48 | 2,34 | 2,35 | 5,3 | 5,5 |
| 28 | 2,23 | 2,24 | 5,2 | 5,2 |

## Wie viel davon auf der Messfahrt vorkommt

| Stelle der Fahrt | Bauwerke in der Fernstufe im Bild | Bildpunkte zusammen |
|---:|---:|---:|
| 8 % | 16 | 1053 |
| 20 % | 12 | 984 |
| 32 % | 1 | 63 |
| 45 % | 1 | 86 |
| 55 % | 1 | 84 |
| 66 % | 5 | 475 |
| 79 % | 3 | 593 |
| 87 % | 3 | 658 |
| 94 % | 4 | 707 |

Gezeichnet werden innen 421 × 912 = 383952 Bildpunkte. Im ungünstigsten Fall füllen die fernen Bauwerke 1053 davon, das sind 0,3 %.

## Urteil

**Kein eigener Schattierer für die Ferne.** Bei 78 Bildpunkten Breite weicht der schlanke Stoff im Mittel um 2,5 Stufen ab, derselbe Stoff ein paar Bilder später um 2,7: Zu sehen ist der Wechsel nicht. Er halbiert ungefähr die Kosten einer Burg, aber auf der ganzen Fahrt wären das höchstens
**0,3 % eines Bilds**, weil alle fernen Bauwerke zusammen so wenig Fläche haben. Dafür käme ein weiteres Programm hinzu, das beim ersten Auftauchen
übersetzt werden muss, und zwei Stoffe, die bei jeder Änderung gleich gehalten werden müssten. In der Ferne spart TERRA deshalb an Dreiecken und Zeichenbefehlen.

Das gilt für die Küste, wie sie ist. Stünden dort hunderte Bauwerke, wäre neu zu messen.
