# TERRA 8 – Änderungsübersicht und Prüfbericht

Stand: Fassung 0.8.0. Geprüft in derselben Umgebung wie die Fassungen 6 und 7: Headless-Chrome mit Software-WebGL
(SwiftShader), 390 × 844, Touch-Emulation, Zürich-Paket. **Auf einem echten Gerät ist nichts gelaufen.**

## Was sich geändert hat

| Datei | Änderung |
| --- | --- |
| `app/assets/library/avatar/human-f3/` | Neue Hauptfigur Lia: Modell (1,5 MB), Haut 2048², Kleidung/Augen-Atlas 2048² mit Normalen und Rauheit, Haar-Atlas mit Deckkraft, Vorschaubild |
| `app/src/avatar/figures.js` | `human-f3`, neue Vorgabe, `CROWD_FIGURES`, `menuOrder()` |
| `app/src/avatar/human.js` | Lidschlag: Weg und Ruhestellung aus dem Modell; Menü-Reihenfolge |
| `app/src/avatar/fit.js` | Haar zählt bei den neuen Figuren nicht zum Rumpf (Jetpack liegt an) |
| `app/src/avatar/index.js` | Passanten nur aus den leichten Figuren |
| `app/src/app.js` | einmalige Umstellung der gespeicherten Vorgabe auf Lia; `?fig=`; Meeresnähe und Raumflug an den Ton |
| `app/assets/library/space/mars/`, `mercury/` | Karten 4096 × 2048 und 2048 × 1024 aus NASA-Trek-Kacheln, Relief aus Höhendaten |
| `app/src/cosmos/bodies.js` | Mars und Merkur mit `texSlots` und `normal` |
| `app/assets/library/sound/` | fünf Betten: `city`, `square`, `sea`, `gulls`, `frogs` (CC0, BigSoundBank) |
| `app/src/audio/ambience.js`, `helmet.js`, `soundscape.js` | neue Betten; Anzugklang im Raumflug |
| `app/src/data/build/ground.js`, `data/tile-builder.js`, `world/tile-manager.js` | Meeresmaske je Kachel, `oceanDistance()` |
| `tools/assets/scripts/avatar-mh/`, `space-trek.py`, `sound-pack-8.py` | Werkzeuge, mit denen das alles gebaut wurde |
| `tools/test/klang8-check.py` | Prüfung der neuen Klangrechnung |
| `README.md`, `docs/` | Fassung 8, dieser Bericht, Bilder unter `docs/bilder-8/` |

## Geprüft

| Was | Wie | Ergebnis |
| --- | --- | --- |
| Figur steht, geht, läuft, fliegt, schwebt | Figurenbühne, 12 Ansichten | Bewegungen wie bei den bisherigen Figuren; Füße am Boden; Jetpack und Gurte sitzen. Bilder: `figur-vorher-nachher.jpg`, `lia-bewegung.jpg`, `lia-nah.jpg`, `lia-gesicht.jpg` |
| Figur in der Welt | drei Szenen (Kai, Café, Flug), Telefon-Stufe „Hoch“ | Licht und Schatten greifen; `lia-welt.jpg` |
| Stufen „Sparsam“, „Ausgewogen“, „Hoch“ | Rauchtest: Tag, Nacht, Kosmos | keine Shader- oder Seitenfehler (einzige Meldung: der Wetterdienst lehnte Abrufe mit 429 ab) |
| Mars, Merkur | Kosmos-Ansicht vorher/nachher | Relief und feinere Karten sichtbar; Herkunftszeile zeigt „Aufnahme“; `mars-merkur-vorher-nachher.jpg` |
| Neue Aufnahmen | `klang8-check.py` | alle fünf laden (28 bis 40 s, Stereo) |
| Rechnung der Betten | sieben Lagen | Gasse mittags: Stadt 0,5 / Platz 0,3; nachts: Stadt 0,2 / Platz 0; Regen: Platz 0; Küste 30 m: Meer 0,71, Möwen 0,3; Küste 600 m: 0; warme Nacht am Teich: Frösche 0,2; 400 m Höhe: Stadt 0,21, Platz 0 |
| Entfernung zum Meer | gesetzte Maske | im Feld 0 m, 300 m daneben 264 m; in Zürich „kein Meer“ |
| Helm | Zustände durchgeschaltet | Welt: aus; Raumflug: an; Atemspitze 0,056 in Ruhe, 0,088 nach Schub; Düsen 0,22 bei vollem Schub; Karte: aus |
| Ausgangspegel | 9 s in echter Zeit | Stadt mittags −25 dB Effektivwert, −12,5 dB Spitze; Küste im Wind −20,7 dB, −4,8 dB Spitze (danach Meer um ein Sechstel leiser gestellt) |
| Bisherige Tonprüfung | `sound-check.py` | dieselben Werte wie in Fassung 7 |
| Aufwand der Figur | drei Orte, Lia gegen Mara | Dreiecke je Bild +13 000 bis +80 000; Bildzeit im Software-Renderer 466/608/572 ms gegen 417/549/546 ms (+5 bis +12 %) |
| Syntax, Offline-Start | `node --check` über `app/src`; Start aus dem entpackten Archiv ohne Netz | siehe unten |

## Nicht geprüft – und ehrlich offen

- **iPhone 13 und jedes andere echte Gerät.** Lia hat viermal so viele Dreiecke und viermal so große Texturen wie
  Mara. Ob das auf dem Telefon flüssig bleibt, weiß erst ein Versuch dort. Wenn nicht: im Menü eine der leichten
  Figuren wählen oder die Stufe senken.
- **Der Ton, gehört.** Alle Aufnahmen sind nach Messwerten gewählt und geschnitten, nicht nach Gehör. Ob der Platz
  natürlich klingt und die Schleifen unhörbar schließen, entscheidet der Kopfhörer.
- **Brandung an einer echten Küste.** Im Prüfpaket liegt kein Meer.
- **Das Gesicht aus der Nähe im Gegenlicht, bei Nacht, im Regen** – gesehen ist es bei Tag auf der Bühne.
- **Haar im Flug.** Es ist starr wie bei den bisherigen Figuren; liegt die Figur waagrecht in der Luft, fällt es nicht.
- **Fotofenster an Wohnhäusern** sind nicht dabei (keine Quelle mit klarer Lizenz gefunden); die Glasfassaden der
  Hochhäuser sind seit Fassung 6 Fotos.
- **4096er-Karten** von Mars und Merkur auf der Stufe „Hoch“ am Schreibtisch.
- **Zweite neue Figur.** Geplant war eine Auswahl; fertig geworden ist eine. Varianten sind mit
  `tools/assets/scripts/avatar-mh/` eine Sache einer geänderten Liste.
