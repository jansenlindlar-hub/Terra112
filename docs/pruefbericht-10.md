# Prüfbericht Fassung 10 – Touren, GENESIS, Tauchen, Licht

Stand: 24. Dezember 2026. Geprüft wurde ohne Bildschirm in Chrome mit Software-WebGL (SwiftShader), 390 Punkte breit,
Touch-Emulation, mit dem mitgelieferten Zürich-Paket, dazu in WebKitGTK 2.52: Das ist der Motor hinter Safari, aber mit
Software-Grafik unter Linux statt mit Apples Grafikchip. **Ein echtes iPhone stand nicht zur Verfügung, und Ton wurde nur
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
| WebKitGTK 2.52: Startbild, Zürich (niedrig und „Hoch“ wie auf dem Telefon), Welt von GENESIS über und unter Wasser, Tour „Über den Dächern“ mit echtem Tippen | keine Shader-, Skript- oder Seitenfehler; dieselbe Straße sieht in WebKit und Chrome gleich aus; die Tonausgabe läuft |
| Aktualisierung der installierten App, mit denselben Zwischenspeicher-Regeln wie GitHub Pages, in Chrome und WebKit | neue Fassung kommt vollständig an, der Hinweis „Eine neue Fassung ist da“ erscheint, Neustart und Start ohne Netz arbeiten. Auch der Weg von der zuerst veröffentlichten Fassung aus |
| Landung aus dem All (`descent-check.py`), alle neun Stationen von 250 km bis zum Anflug | vollständig. Dabei fiel ein heller Streifen am Horizont zwischen 9 und 60 km Höhe auf, der schon in Fassung 9 steckte; behoben |
| Helligkeit schattiger Straßen, sechs Lichtlagen im Vergleich | Fassung 10 war im Schatten viermal dunkler als Fassung 9; behoben durch Rückstrahlung der Fassaden und örtliche Anpassung des Auges |
| Vorschau für die Claude-App (`tools/make-preview.mjs`) mit nachgestellter Einbettung | Start, Landung, Touren, GENESIS und Nachtmodus arbeiten; keine einzige Anfrage an fremde Server |

## GENESIS

35 von 35 eigenen Prüfungen (`tools/test/evolve.test.mjs`). Die wichtigste Zahl habe ich unabhängig nachgerechnet, mit 100
eigenen Aufgaben, die das Labor nie benutzt hat: Bei gleichem Aufwand schafft die ausgelieferte Fassung **186 %** dessen,
was die erste Fassung schaffte (95-%-Bereich 172 bis 202). Eine frühere Fassung, die auf Übungsaufgaben 24 % besser war,
fiel an echten Pflanzen durch; seitdem entscheiden echte Werke. Schwächen, alle Messwerte und was von Hand stammt:
`docs/evolution.md`.

### Der Umbau

GENESIS ändert den Quelltext der App auf dem Gerät (`docs/umbau.md`). Geprüft in Chrome (`umbau-check.py`) und in WebKitGTK 2.52
(`umbau-webkit.py`): Original starten, Fassung weben, umgebaut starten mit Workern, Reise nach Zürich, ein Tipp zurück, eine
Fassung, die in jedem Bild scheitert; eine hängende Fassung und der Start ohne Netz nur in Chrome. Tagebuch, Lichter und
Einstellungen überstehen es, fremde Server bleiben gesperrt. Eine Aktualisierung der App, während ein Umbau läuft, startet das
neue Original und webt danach neu. 15 von 15 Prüfungen in `umbau.test.mjs`.

Von 142 geprüften Änderungen blieb eine: 39 Abstandsrechnungen im Stadtbau, 9,6 % weniger Rechenzeit in Node (280 Vergleiche), 4,2 % in
WebKit (120 Vergleiche), bei derselben Stadt. Am eigenen Quelltext von GENESIS hielt nichts der Nachprüfung stand. Freie
Änderungen an Aussehen und Verhalten sind Zufall; ob sie gefallen, entscheidet nur der Mensch.

## Nicht geprüft

- Echte Geräte: Bildrate, Speicher, Wärme, Akku, und ob Apples Grafiktreiber jeden Shader annimmt. WebKitGTK prüft den
  Motor von Safari, nicht den Grafikchip.
- Der Umbau auf einem iPhone: ob der Speicher zum Weben reicht (rund 100 MB für ein paar Sekunden) und was er dort bringt.
- Neigen und Umsehen: Nur die Rechnung ist geprüft, nicht das Gefühl in der Hand.
- Der Klang aus Lautsprecher oder Kopfhörer.
- „Dem Abend nach“ und die Suche nach echtem Regen: Beides braucht Netz, das die Prüfumgebung nicht hat.
- Echte Küsten: Das Zürich-Paket hat kein Meer. Geprüft ist das Tauchen im See und in der Welt von GENESIS.
