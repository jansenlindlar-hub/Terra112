# Weltraum: Orbit-Globus, Kosmos und Flug

Dieser Teil von TERRA zeigt die Erde aus dem All, das Sonnensystem und alles dahinter – und lässt
einen mit dem Raumfahrer hindurchfliegen. Er besteht aus drei Schichten:

| Schicht | Dateien | Aufgabe |
|---|---|---|
| Bilder | `app/assets/library/space/**`, `tools/assets/sources/space.json`, `tools/assets/scripts/space-*.mjs` | echte Aufnahmen und Karten, mit Herkunft |
| Körper | `app/src/planet/{shared,earth,body,sky}.js` | Erde, übrige Körper, Himmelspanorama – wie sie beleuchtet aussehen |
| Raum | `app/src/cosmos/{cosmos,bodies,orientation,moons,flight,ascent,astronaut}.js`, `app/src/render/globe.js`, `app/src/ui/{cosmos-ui,orbit-ui}.js`, `app/styles/{space,orbit}.css` | wo alles steht, Karte und Flug, Aufstieg und Landung |

## Was echt ist – und was nicht

Jeder Eintrag der Bibliothek trägt `meta.origin`; die App zeigt es beim Körper an („Aufnahme“,
„Messdaten“, „Rekonstruktion“ oder „Erzeugte Darstellung – keine Aufnahme geladen“).

| Körper | Bild | Art | Urheber · Lizenz |
|---|---|---|---|
| Erde, Tag | Blue Marble Next Generation, Juli 2004 (MODIS), 4096 und 2048 | echtes, wolkenfreies Mosaik | NASA Earth Observatory (R. Stöckli) · gemeinfrei |
| Erde, Relief und Wasser | Normalen aus dem NASA-Höhenbild (16-fach überhöht), Wassermaske | aus Messdaten gerechnet | NASA; Solar System Scope · CC BY 4.0 |
| Erde, Lichter/Wolken/Schnee | Stadtlichter (Black Marble), eine Wolkenaufnahme, Winterschnee aus dem Januar-Mosaik | aus Aufnahmen zusammengeführt | Solar System Scope; NASA · CC BY 4.0 |
| Mond | LRO-Farbmosaik (LROC), Normalen aus Laser-Höhen (LOLA, 1,5-fach) | echtes Mosaik | NASA SVS, CGI Moon Kit · gemeinfrei |
| Io, Europa, Ganymed, Kallisto | Mosaike aus Voyager- und Galileo-Aufnahmen, 2048 | echte Mosaike (bei Europa und Kallisto Datenlücken gefüllt) | USGS Astrogeology; NASA/JPL · gemeinfrei |
| Titan | Cassini-Karte bei 938 nm, orange getönt und gedämpft | Messdaten, fürs Auge umgesetzt | NASA/JPL-Caltech/SSI · gemeinfrei, Nennung erbeten |
| Merkur, Venus, Mars, Jupiter, Saturn (+ Ring), Uranus, Neptun, Sonne | 2k-Karten | Rekonstruktionen auf Datenbasis, künstlerisch ergänzt | Solar System Scope · CC BY 4.0 |
| Milchstraße | Panorama eso0932a, 4096 und 2048 | echtes Foto-Mosaik | ESO/S. Brunier · CC BY 4.0 |

Stand: 18 Einträge, 19,5 MB. Alle Originale kommen über GitHub-Spiegel (im Auftrag war nur GitHub
erreichbar); Quelle, Spiegel und Bearbeitung stehen je Eintrag in `sources/space.json` (`source`, `note`).

**Nicht echt, und so benannt:**

- Die Wolken sind eine echte Aufnahme, aber nicht das Wetter von heute; sie ziehen langsam um die Erde.
- Das Tagbild ist der Juli 2004; der Winterschnee der Nordhalbkugel wird nach Jahreszeit eingeblendet.
- Aus der Nähe (ein Bildpunkt der Karten ist 10–20 km groß) ergänzt ein **erzeugtes Feinmuster** die
  Wolkenränder und das Land, und die Stadtlichter zerfallen in erzeugte Lichtpunkte. Das ist Körnung, keine Messung.
- Lufthülle, Dämmerungsfarben, Wolkenschatten und Sonnenglanz sind gerechnet (Rayleigh-Streuung mit Luftmasse).
  Die Skalenhöhe ist etwas gestreckt, damit der Saum auf dem Telefon lesbar bleibt.
- Planetenkarten von Solar System Scope: nach Sondendaten, Lücken und Wolkenbänder künstlerisch ergänzt
  (Jupiters Wolken sind „von damals“). Bewegung der Sonnenoberfläche und Korona sind erzeugt.
- Titan sähe fürs Auge fast strukturlos orange aus; die Infrarotkarte scheint nur schwach durch.
- Das ESO-Panorama enthält Venus und Jupiter aus den Aufnahmenächten 2008/09 als helle Punkte.
- Der Aufstieg ist zeitgerafft (rund 9 s bis in 420 km Höhe). Schneller als das Licht geht nur in TERRA –
  die App sagt es, sobald man es tut.
- Stufe `low` lädt keine Bibliothek: alle Körper sind dann erzeugt (gleiche Beleuchtung, gleiche Lage).

## Lage im Raum

- **Körperfest** gilt überall: y = Nordpol, z = 0° Länge am Äquator, x = 90° Ost. Karten liegen als
  Plattkarte mit 0° Länge in der Bildmitte (u = Länge/360 + 0,5; v = 0,5 − Breite/180), geladen mit `flipY = false`.
- **Achsen und Drehung** nach dem Rotationsmodell der IAU (`cosmos/orientation.js`: Pol α0/δ0, Nullmeridian W).
  Daraus folgen Achsneigung, Jahreszeiten, Ringöffnung und Tageslänge. Die großen Monde drehen gebunden.
- **Bahnen der großen Monde** (`cosmos/moons.js`): Jupitermonde nach Meeus (mittlere Längen plus die vier
  größten Störungen), Titan nach den mittleren Bahnelementen des JPL.
- **Himmel**: Das Panorama ist galaktisch, aber um 3,75° verdreht. Die Lage wurde nicht angenommen, sondern
  an den 80 hellsten Katalogsternen eingepasst (`tools/assets/scripts/space-skycheck.mjs`, Median 0,14°);
  die Matrix steht in `meta.frame`. Katalogsterne bleiben Punkte im Raum (Parallaxe).

Prüfungen ohne Browser:

```
node tools/test/space/orientation.mjs   # Ringkantenstellung, Tagundnachtgleichen, Sonnenachse, Libration
node tools/test/space/moons.mjs         # Meeus-Beispiel, „Jupiter ohne Monde“ 2009, Titans Schatten 2025
```

Ergebnis der Mondprüfung: Meeus' Beispiel 44.a auf 0,03 Jupiterradien; die mondlose Zeit am 3.9.2009 im
Modell 04:46–06:30 UT (beobachtet 04:43–06:29); Titans Schatten zur Mitte von fünf Durchgängen 2025
jeweils 0,05 Saturnradien neben der Scheibenmitte (rund zehn Minuten Bahnbewegung).

## Die Erde (`planet/earth.js`)

Eine Klasse für Orbit-Globus und Kosmos: `new Earth({ engine, landTexture })` → `group` (Kugel mit Radius 1
und Lufthülle), `uniforms`, `load()`, `update(dt, timeMs)`, `retier()`. Wer sie nutzt, setzt
`group.position/quaternion/scale` und `uniforms.uSun` (körperfest). Die Aufnahmen werden einmal für alle
Instanzen geladen; bis dahin gilt die erzeugte Erde aus der Küstenmaske, dann blendet `uReal` über.
`uniforms.uGrid` (0…1) schaltet das Gradnetz zu – im Orbit über `globe.grid`, Vorgabe aus.

## Übrige Körper (`planet/body.js`, `cosmos/bodies.js`)

`BODIES` trägt Maße, Art des Lichts (`rock`, `cloud`, `gas`, `ice`, `star`), Farben der erzeugten
Darstellung und den Bibliothekseintrag. Aufnahmen werden erst geholt, wenn der Körper als Scheibe im Bild
steht, und nach 45 s Unsichtbarkeit aus dem Grafikspeicher gelöst. Saturns Ring: Profil mit Transparenz,
Schatten des Planeten auf dem Ring und des Rings auf dem Planeten, vordere und hintere Hälfte getrennt gezeichnet.
Die Körper werden von fern nach nah gemalt (der Tiefenpuffer trägt über diese Entfernungen nicht), schreiben
ihre Tiefe aber – was danach kommt, wird verdeckt.

**Schatten zwischen Körpern**: Die Monde werfen ihren Schattenpunkt auf Jupiter und Saturn, und der Planet
verfinstert seine Monde – gerechnet aus den wahren Orten (Kernschatten mit Halbschatten-Saum nach der
Winkelgröße der Sonne). Die Zeiten stimmen so gut wie die Bahnen, siehe oben.

### Mars und Merkur aus NASA-Daten (Fassung 8)

`tools/assets/scripts/space-trek.py` setzt Karten aus den Kacheln von NASA Solar System Treks zusammen (Stufe 3:
16 × 8 Kacheln = 4096 × 2048) und rechnet aus den Höhendaten Normalen, wie es `space-build.mjs` für den Mond tut:

| Körper | Farbe | Relief |
| --- | --- | --- |
| Mars | Viking-Mosaik MDIM 2.1 (feines Hell-Dunkel) in der Farbstimmung der bisherigen Karte | MOLA-Höhen, 5-fach überhöht |
| Merkur | MESSENGER-MDIS-Grundkarte, leicht getönt, Pol-Lücken gefüllt | USGS-Höhenmodell, 5-fach überhöht |

Die Höhen liegen dort nur in 8 Bit vor (Mars: rund 115 m je Stufe). In fast ebenem Gelände wird deshalb kräftig
geglättet, sonst zeichneten sich Höhenlinien ab; an Vulkanen, Gräben und Kratern bleibt das Relief scharf.
`cosmos/bodies.js` nennt je Körper die Plätze (`texSlots`, `normal`); die Stufe „Hoch“ lädt 4096er, sonst 2048er.

## Karte und Flug (`cosmos/cosmos.js`, `cosmos/flight.js`)

Zwei Arten, denselben Raum zu sehen; umgeschaltet mit `app.setCosmosMode('map' | 'flight')`.

- **Karte**: Blickpunkt und Abstand, Leiter von der Erde bis zum beobachtbaren Universum (wie zuvor).
- **Flug**: der Raumfahrer von hinten. Eingabe ist die der Welt (`input.consume()`: Stick, Umsehen, Tasten);
  der Stick der Welt wird dafür in den Kosmos geliehen. Die Leiste rechts wählt das Reisetempo
  logarithmisch von 1 m/s bis 10^24,5 m/s. In der Nähe eines Körpers bremst der Flug von selbst
  (`v ≤ 0,9 · Höhe über der Oberfläche`), man kann also nicht einschlagen. Der Flug kennt zweierlei Nähe:
  `flight.near` ist die nächste Oberfläche (Maßstab der Szene, Bremse), `flight.home` der Körper, bei dem man ist –
  der im Bild größte (Name im Kopf, Licht, „oben“); neben Jupiter kann Io die nähere Oberfläche sein. „Flieg zu …“ beschleunigt,
  reist und bremst an einem Punkt auf der Tagseite. Anzeige: Tempo in km/s und in c, Abstand und Lichtlaufzeit
  zum Ziel, Ankunft.
- **Reise-Optik**: Aberration des Sternhimmels, Sternstreifen, weiterer Blickwinkel, mehr Leuchten –
  gesättigt, damit einem nicht übel wird. Körper bleiben, wo sie sind.
- **Blendung**: Füllt ein sonnenbeschienener Körper das Bild, treten die Sterne zurück; am Tag in der
  Lufthülle der Erde verschwinden sie ganz.
- **Licht für Modelle**: Sonne als Richtungslicht (erlischt im Schatten eines Körpers), der nächste Körper als
  farbige Fläche (Halbkugel-Licht) und schwacher Aufheller, Sternenlicht, dazu `scene.environment` aus einem
  kleinen Rundumbild (nur Stufen mit `ibl`).

Zahlenraum: Meter, Ekliptik J2000, heliozentrisch, doppelt genau; die Szene ist `(p − Blickpunkt)/D` mit den
Achsen `(x, z, −y)`. Im Flug liegt der Blickpunkt eine Einheit vor der Kamera und `D` ist der Abstand zur
nächsten Oberfläche – so bleibt die Szene rund um die Kamera genau.

## Aufstieg und Rückkehr (`cosmos/ascent.js`, `app.js`)

- Seit Fassung 5 ohne Schnitt: Die Welt trägt die Erdkugel unter sich (`world/planet-below.js`), der Steigflug
  führt in der Welt bis 60 km (`HANDOVER_ALTITUDE`, `gameplay/player.js`). Dort ruft `player:ceiling` `app.ascend()`:
  `startAscent(c, { from: { alt, pitch, camDist, rate } })` übernimmt Höhe, Blick und Steigrate, `app._stepTransit`
  zeichnet 1,8 s lang erst die Welt und darüber halb durchsichtig den Kosmos (`engine.renderScene(…, { alpha })`).
  Bei 100 km schließt der Raumanzug (`cosmos.setSuit('space')`), bei 420 km beginnt der freie Flug.
- Über der Erde (unter 2600 km) bietet eine Karte den Ort darunter zum Landen an: `app.landFromCosmos(place)` →
  `app.travelTo` → `startReentry` (Schwenk, Sinken bis 60 km, Glühen; hält die Haltung bis `release()`), die Welt lädt
  währenddessen (`app._warmWorld`), dann dieselbe Überblendung rückwärts, Sturz (`autopilot.dive`) und Anflug. In der eingebetteten Vorschau (`host.embedded`) nur mitgelieferte Orte.

## Schnittstellen für andere Bereiche

**Ebenen** (`cosmos.addLayer`, unverändert): `{ name, attach?(cosmos), update?(ctx), labels?(l), dispose?() }`.
`ctx` wie bisher (`scene, camera, dt, time, timeScale, D, lg, focus, px, pxPerRad, width, height, origin,
toScene, place, fade, pos`), neu dazu `mode` (`'map' | 'flight'`) und `cameraPos` (Meter, Ekliptik).
`cosmos.bodyFrame(key)` → `{ position, quaternion, radius, visible }`, jetzt auch für die fünf Monde.
`pos` enthält zusätzlich `io, europa, ganymede, callisto, titan`. Geprüft mit einer Probe-Ebene
(`tools/test/space/layer.py`) auf der Karte und im Flug.

**Figur** (`cosmos/astronaut.js`): erwartet `createAvatar({ suit: 'earth' | 'space', scene: 'cosmos', look, quality })`
aus `app/src/avatar/index.js` mit `{ root, update(dt, state), setLook?, dispose?, height? }`; lokal +Y oben,
+Z vorn, 1 Einheit = 1 m, Füße auf der Null. `state`: `{ scene: 'cosmos', suit, mode: 'space', speed (m/s),
thrust (0…1), warp (0…1), forward, strafe, turn (rad/s), agl (m), night (0/1) }`. Fehlt das Modul, tritt die
eingebaute Ersatzfigur an (11 Zeichenaufrufe).

**Globus** (`render/globe.js`): Bedienung und Schnittstelle wie zuvor (`pick`, `setMarkers`, `dive`, `onLeave`,
`lat/lon/zoom`, `sheetInset/sideInset` …); neu `earth`, `sky`, `grid`, `setStars(cat)`. Die Shader-Exporte
`EARTH_VERT/EARTH_FRAG` gibt es nicht mehr.

## Stufen

| | `low` | `medium` (Telefon) | `high` |
|---|---|---|---|
| Bibliothek | keine (alles erzeugt) | 2k-Fassungen von Erde, Mond, Milchstraße | 4k-Fassungen |
| Erdkugel | 128 × 64 | 128 × 64 | 192 × 96 |
| Galaxien-Teilchen | 45 000 / 60 000 | 45 000 / 60 000 | 90 000 / 110 000 |
| Nachbearbeitung, Umgebungslicht | nein | ja | ja |

Ein Wechsel der Stufe im Menü wirkt sofort für das Laden (von `low` kommend werden die Aufnahmen
nachgeholt); Bildgröße und Netzfeinheit wechseln beim nächsten Start.

Zeichenaufrufe / Dreiecke eines ganzen Bildes (mit Nachbearbeitung), gemessen mit `tools/test/space/perf.py`:

| Ansicht | vorher | `low` | `medium` | `high` |
|---|---|---|---|---|
| Orbit-Globus | 14 / 32 300 (low 4) | 4 / 25 600 | 15 / 29 700 | 15 / 50 200 |
| Kosmos, Karte an der Erde | 16 / 15 000 (low 6) | 8 / 36 000 | 18 / 40 100 | 18 / 83 000 |
| Kosmos, äußeres Sonnensystem | 21 / 10 (low 11) | 11 / 0 | 21 / 4 100 | 21 / 4 100 |
| Flug an der Erde (Ersatzfigur) | – | 19 / 41 000 | 29 / 45 100 | 29 / 88 000 |

## Prüfen

Server und Werkzeug wie im Projekt (`tools/test/server.py`, `tools/test/t.py`), Szenarien unter `tools/test/space/`:

```
PORT=8774 python3 tools/test/t.py tools/test/space/orbit.py        # Globus: Tag, Nacht, Dämmerung (VIEW=land, Q=low|medium|high)
PORT=8774 python3 tools/test/t.py tools/test/space/bodies.py       # Nahansicht jedes Körpers, Mondsysteme (ONLY=io,titan,systems)
PORT=8774 python3 tools/test/t.py tools/test/space/dive.py         # Globus: Ort treffen (pick), abtauchen, zurück in den Orbit
PORT=8774 python3 tools/test/t.py tools/test/space/ladder.py       # jede Stufe der Leiter, Gesten erreichen die Fläche
PORT=8774 python3 tools/test/t.py tools/test/space/flight.py       # Flug: Annäherung, Mond, Saturn, hohes Tempo, Erde
PORT=8774 python3 tools/test/t.py tools/test/space/ui.py           # echte Knöpfe: Umschalter, Tempoleiste, Zielliste
PORT=8774 python3 tools/test/t.py tools/test/space/moonflight.py   # Flug zu Io, Ganymed, Titan
PORT=8774 python3 tools/test/t.py tools/test/space/shadows.py      # Mondschatten auf Jupiter, verfinsterter Mond
PORT=8774 python3 tools/test/t.py tools/test/space/ascent.py       # Aufstieg aus Zürich, Rückkehr (SUN=17 für Tageslicht)
PORT=8774 python3 tools/test/t.py tools/test/space/embedded.py     # Landen: frei und in der Vorschau (LANG_=en)
PORT=8774 python3 tools/test/t.py tools/test/space/night.py        # Stadtlichter aus der Nähe
PORT=8774 python3 tools/test/t.py tools/test/space/tiers.py        # Stufenwechsel zur Laufzeit
PORT=8774 python3 tools/test/t.py tools/test/space/layer.py        # Schnittstelle der Ebenen
PORT=8774 python3 tools/test/t.py tools/test/space/figure.py       # Ersatzfigur aus der Nähe
PORT=8774 python3 tools/test/t.py tools/test/space/perf.py         # Zeichenaufrufe und Dreiecke
```

## Bibliothek neu bauen

```
node tools/assets/scripts/space-build.mjs     # abgeleitete Bilder (Erd-Hilfsbilder, Mondnormalen, Mondkarten)
node tools/assets/fetch.mjs space             # lädt, prüft Lizenzen, schreibt app/assets/library/space/
node tools/assets/scripts/space-skycheck.mjs  # Lage des Panoramas gegen den Sternkatalog (gibt meta.frame aus)
```

## Offen

- Schärfere Erde aus der Nähe über Online-Kacheln (NASA GIBS) und ein 8192er Tagbild für `high`.
- Finsternisse von Erde und Mond: Die schlichte Mondbahn (`ephemeris.js`, drei Glieder) ist auf ein bis zwei Grad
  genau – der Schatten stünde zur falschen Zeit am falschen Ort. Dafür bräuchte es eine genauere Mondtheorie.
- Landen auf Mond und Mars; Modell der Raumstation (die Position liefert der Bereich „live“).
- Gradnetz-Schalter in der Oberfläche (`globe.grid` gibt es, einen Knopf nicht).
