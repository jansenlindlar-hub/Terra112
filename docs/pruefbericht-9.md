# Prüfbericht Fassung 9 – Nova

Stand: 23. Dezember 2026. Geprüft wurde ohne Bildschirm in Chrome mit Software-WebGL (SwiftShader). **Ein echtes
iPhone stand nicht zur Verfügung** – Bildraten auf dem Gerät sind nicht gemessen, Ton wurde nicht gehört.

## Was gebaut wurde

| | feines Modell | leichtes Modell |
|---|---|---|
| Dreiecke (nur Figur) | 127 895 | 41 517 |
| Punkte | 82 525 | 30 642 |
| Texturen | bis 2048² (Körper, Kopf, Haar, Zubehör), Brille 256² | 1024² (`*-s`) |
| Einsatz | eigene Figur, mittlere und hohe Stufe | niedrige Stufe, fremde Figuren |

Bibliothek `avatar/human-f4`: 21 Dateien, rund 10 MB. Größe 1,725 m. Bau in rund 35 Sekunden (beide Modelle).

## Was geprüft wurde – und wie

| Prüfung | Ergebnis |
|---|---|
| Figurenbühne (`tools/test/avatar/stage.html`): Stand, Gesicht mit und ohne Brille, Seite, Nacken, Gehen, Laufen, Jetpack, Schweben, Nahaufnahmen | alle Aufnahmen ohne Seitenfehler; Kleidung verformt sich mit, Füße stehen auf dem Boden, Zopf liegt über dem Jetpack, Brille bleibt am Kopf – siehe `bilder-9/` |
| Niedrige Stufe (leichtes Modell) | lädt und zeichnet, Kappe, Zopf und Kleidung vorhanden – `bilder-9/welt-und-niedrige-stufe.jpg` |
| In der Welt (zwei Szenen, hohe Stufe, ohne Netz) | Figur steht richtig in Licht und Schatten der Szene |
| Rauchtest `smoke.py` auf niedrig, mittel, hoch: Tag, Nacht, Kosmos | keine Shader- oder Seitenfehler; einzige Meldung ist HTTP 429 des Wetterdienstes (wie in Fassung 8) |
| Menü `menu-check.py` (Einstellungen, Über TERRA) | 51 Quellenzeilen, unverändert lauffähig |
| Menü `look-check.py` (neu): Reiter „Wanderer“ | Nova ist gewählt, 6 Figuren zur Wahl, Schalter „Sonnenbrille“ blendet aus und wieder ein (sichtbar: ja → nein → ja) und wird gespeichert |
| Syntax aller 140 Module (`node --check`) | fehlerfrei |
| Rauchtest und `gfx-check.py` noch einmal nach Einbau von Schutz-Korrektur und neuen Budgets | niedrig, mittel, hoch ohne Fehler |
| Offline-Start aus dem ausgepackten `TERRA9.zip` (`offline-start.py`) | Welt steht ohne Netz: 9 Kacheln, 2518 Ausstattungsstücke, keine Seitenfehler; Hülle 262 Dateien, neue Speichernamen |

## Kosten

Messung in der Welt (mittlere Stufe, 390×844, drei Orte), Nova gegen Lia aus Fassung 8:

| Ort | Dreiecke je Bild Lia → Nova | Bildzeit Lia → Nova (Software-Renderer) |
|---|---|---|
| Quai | 1 032 571 → 1 238 680 | 477 → 590 ms |
| Café | 1 117 148 → 1 279 119 | 606 → 767 ms |
| Gasse | 1 240 615 → 1 372 981 | 668 → 732 ms |

Also 130 000 bis 210 000 Dreiecke mehr je Bild (die Figur wird auch für den Schatten gezeichnet) und im
Software-Renderer 10 bis 27 % mehr Bildzeit. Die Zeiten sind ungenau – während der Messung liefen andere Prüfungen
auf derselben Maschine – und sagen nichts Verlässliches über ein Telefon mit Grafikchip. Dazu 12 Texturen mehr.

## „Plötzlich keine Menschen, Autos und Details“ – Befund und Korrektur

Untersucht von einem eigenen Agenten, nachgestellt in Chrome mit Touch, Dichte 3 und iPhone-Kennung, an drei Orten
(Zürich, New York, Tokio). **Für das echte iPhone bleibt die Ursache eine begründete Vermutung.**

- Seit Fassung 7 wählt die Automatik auf neueren iPhones Telefon-„Hoch“ (geschätzt 539 statt 364 MB Grafikspeicher).
- Der Absturzschutz rechnete auf Telefonen mit der falschen Stufe: ein einziger Vorfall führte von „Hoch“ direkt auf
  „Sparsam“. Dort gab es 0 Passanten, 0 Autos, 0 Ausstattung – auch nach Neustart, der Deckel verfiel nie.
- Fassung 8, Zähler Passanten / fahrend / geparkt / Ausstattung: Start 9 / 56 / 39 / 1549 (Zürich), 9 / 59 / 118 / 720
  (New York), 9 / 60 / 100 / 1510 (Tokio) – nach einem Vorfall überall 0 / 0 / 0 / 0.

Korrektur (`render/engine.js`, `app.js`, `core/guard.js`): eine Stufe je Vorfall, Ruckeln während des Kachelladens zählt
nicht, verlorener Grafikspeicher im Hintergrund (App-Wechsel) senkt die Stufe nicht, Deckel verfällt nach drei Tagen,
alte Deckel aus Fassung 8 gelten nicht mehr. Nach einem Vorfall jetzt „Ausgewogen“ mit 6 / 40 / 80 / 2146 (Zürich),
6 / 38 / 80 / 720 (New York), 6 / 38 / 80 / 1510 (Tokio). Dazu `tools/test/guard.test.mjs`: 16 Prüfungen, alle bestanden.

Ergänzt im Hauptauftrag: Hinweis in den Einstellungen, solange ein Deckel gilt; „Sparsam“ hat Leben
(`life-check.py`: 3 Passanten, 10 fahrende und 24 geparkte Autos, Ausstattung mit Faktor 0,6 – vorher alles 0).

Ohne Befund blieben: Figuren der Menge, iOS-Syntax, Dateiliste der Hülle, Meeresmaske. Nicht geprüft: echtes iPhone
und Safari; welcher Auslöser dort griff.

## Mehr Details an jedem Ort

Nur Größen, die keinen zusätzlichen Speicher brauchen (`core/quality.js`), gültig für jeden Ort der Erde:

| Stufe | Ausstattung (Faktor Sichtweite) | Bäume | Passanten | Autos |
|---|---|---|---|---|
| Sparsam | 0 → 0,6 | 1200 | 0 → 3 | 0 → 12 |
| Ausgewogen | 1 → 1,2 | 2600 → 2900 | 6 → 7 | 40 → 44 |
| Telefon-„Hoch“ | 1,1 → 1,4 | 3200 → 3600 | 9 → 10 | 60 → 64 |
| Hoch | 1,25 → 1,7 | 3600 → 4400 | 12 → 16 | 90 → 110 |

Bewusst klein gehalten: Auf Telefonen ist der Speicher der Engpass, und genau dort griff der Schutz. Mehr Texturdetail
braucht zuerst komprimierte Texturen – das ist der sinnvolle nächste Schritt, kein Regler.

## Was nicht stimmt oder offen ist

- **Nicht auf dem iPhone gemessen.** Wenn es ruckelt: Stufe im Menü senken – die niedrige Stufe nimmt das leichte Modell.
- **Kein Abbild der Vorlage.** Aufbau, Farben, Paspeln, Tattoos und Zubehör folgen dem Entwurf; die gemalte Weichheit
  eines Bildes erreicht ein Echtzeit-Modell nicht. Das Gesicht ist ein ähnlicher Typ, keine Kopie.
- **Abweichungen vom Entwurf auf Wunsch:** Tarn-Kappe statt offenem Haar, Zopf durch die Öffnung der Kappe,
  Sonnenbrille, Gebrauchsspuren.
- **Haar starr**, keine Haarphysik; Strähnen sind Karten und wirken aus der Nähe kantig.
- **Risse gemalt**, nicht ausgeschnitten; Kappe folgt der Kopfform.
- **Jetpack unverändert** (Farben passen nicht zum Tarnmuster) – möglicher nächster Schritt.
