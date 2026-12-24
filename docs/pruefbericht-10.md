# Prüfbericht Fassung 10 – Touren, GENESIS, Tauchen, Licht

Stand: 24. Dezember 2026. Geprüft wurde ohne Bildschirm in Chrome mit Software-WebGL (SwiftShader), 390 Punkte breit,
Touch-Emulation, mit dem mitgelieferten Zürich-Paket. **Ein echtes iPhone stand nicht zur Verfügung, und Ton wurde nur
gerechnet, nicht gehört.** Bildraten, Wärme und Akku auf dem Gerät sind darum offen.

## Was geprüft wurde – und wie

| Prüfung | Ergebnis |
|---|---|
| Rauchtest `smoke.py` auf niedrig, mittel, hoch: Tag, Nacht, Kosmos | keine Shader- oder Seitenfehler; einzige Meldung ist HTTP 429 des Wetterdienstes |
| Stufe im laufenden Spiel wechseln (mittel → niedrig → hoch → mittel), in Zürich und in der Welt von GENESIS | ohne Fehler; Bild nach jedem Wechsel vollständig |
| Aufstieg in fünf Höhen bis 58 km (`climb-check.py`) | Erdkugel, Himmel und Sterne an jeder Höhe richtig |
| Tour „Der große Atemzug“ vollständig | Dächer, Aufstieg, Umlaufbahn, Rand des Sichtbaren, zurück nach Zürich; Anzeige und Steuerung danach wieder da |
| Touren „Über den Dächern“, „Spaziergang“, „Über dem Nebelmeer“, „Regen hören“, „Tauchgang“ in Zürich | Pilot fliegt und geht ohne Zusammenstoß; Atemring, Einschlafen und Aufwachen arbeiten – `bilder-10/nebelmeer.jpg`, `regen-und-schlaf.jpg` |
| Raumszenen (Umlaufbahn, Mond, Jupiter, Saturn, Drift) | einzeln angesehen |
| Musik der Touren, offline gerechnet (Tag, Nacht, Höhe, All) | Spitzen −2,9 bis −4,9 dB, mittlere Lautstärke −16 bis −18 dB |
| Tauchen im Zürichsee: mit der Leiste hinein, zum Grund, heraus, wieder hinein | 9 m tief, Übergänge ohne Sprung – `bilder-10/tauchen.jpg` |
| Nachtstadt, auch auf der niedrigen Stufe | Laternen, Schaufenster und Straßenlicht da – `bilder-10/nacht.jpg` |
| Welt von GENESIS auf allen Stufen, bei Tag, Abend und Nacht | begehbar, ohne Shaderfehler – `bilder-10/genesis.jpg`. Mittlere Stufe: rund 140 Zeichenaufrufe und 730 000 Dreiecke, 3 ms Rechenzeit je Bild auf dem Prüfrechner |
| Auflösungsregelung, Simulation | hält 60 Hz, erholt sich nach kurzer Überlast; im Stromsparmodus (30 Bilder je Sekunde) bleibt die volle Auflösung |
| Grafikspeicher bei iPhone-13-Bildschirm (390 × 844, dreifach, „Hoch“), gezählt an den Aufrufen der Grafikschnittstelle | Zürich 592 MB, Welt von GENESIS 484 MB, Kosmos 497 MB. Vor der letzten Sparrunde waren es 680, 572 und 585 MB. Ob das auf dem Gerät reicht, ist nicht geprüft |
| Texturplätze je Shader | höchstens 15; ein iPhone erlaubt 16 |
| Absturzschutz `guard.test.mjs` | 16 von 16 |
| Offline-Start aus der gepackten Fassung (`offline-start.py`) | Welt steht ohne Netz: 9 Kacheln, 2518 Ausstattungsstücke, keine Seitenfehler; Hülle 341 Dateien |
| Vorschau für die Claude-App (`tools/make-preview.mjs`) mit nachgestellter Einbettung | Start, Landung, Touren, GENESIS und Nachtmodus arbeiten; keine einzige Anfrage an fremde Server |

## GENESIS

35 von 35 eigenen Prüfungen (`tools/test/evolve.test.mjs`). Die wichtigste Zahl habe ich unabhängig nachgerechnet, mit 100
eigenen Aufgaben, die das Labor nie benutzt hat: Bei gleichem Aufwand schafft die ausgelieferte Fassung **186 %** dessen,
was die erste Fassung schaffte (95-%-Bereich 172 bis 202). Eine frühere Fassung, die auf Übungsaufgaben 24 % besser war,
fiel an echten Pflanzen durch; seitdem entscheiden echte Werke. Schwächen, alle Messwerte und was von Hand stammt:
`docs/evolution.md`.

## Nicht geprüft

- Echte Geräte: Bildrate, Speicher, Wärme, Akku, und ob Safari jeden Shader annimmt.
- Neigen und Umsehen: Nur die Rechnung ist geprüft, nicht das Gefühl in der Hand.
- Der Klang aus Lautsprecher oder Kopfhörer.
- „Dem Abend nach“ und die Suche nach echtem Regen: Beides braucht Netz, das die Prüfumgebung nicht hat.
- Echte Küsten: Das Zürich-Paket hat kein Meer. Geprüft ist das Tauchen im See und in der Welt von GENESIS.
