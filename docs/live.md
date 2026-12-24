# Echte Daten in TERRA: Weltraumwetter, Erdbeben, Raumstationen

Erweiterung `live` (Ausbau 3). Sie holt Messwerte öffentlicher Dienste, rechnet daraus mit veröffentlichten Formeln,
was man nicht messen kann, und zeigt beides im Kosmos und am Nachthimmel – immer mit der Angabe, **was gemessen,
was gerechnet und was nur zur Anschauung gezeichnet ist**. Ohne Netz zeigt sie ein mitgeliefertes, belegtes Ereignis
(Sonnensturm vom 10./11. Mai 2024) und nennt es Archiv.

Stand der Angaben zu den Diensten: nachgesehen am 22. Dezember 2026 in deren eigener Dokumentation. Von der
Entwicklungsmaschine aus war **keiner der Dienste erreichbar** – geprüft ist gegen nachgestellte Antworten im
Format der Dienste (siehe „Prüfen“).

## Was wo liegt

| Teil | Datei |
|---|---|
| Abruf (Zeitlimit, Zwischenspeicher, Wartezeiten, Herkunft) | `app/src/live/net.js` |
| Formate der Dienste, je ein Parser | `app/src/live/swpc.js`, `donki.js`, `usgs.js`, `celestrak.js`, `jpl.js` |
| Alles Gerechnete, jede Formel mit Quelle | `app/src/live/models.js` |
| Bahnrechnung der Stationen (SGP4) | `app/src/live/orbit.js`, `app/vendor/satellite.js` |
| Datenknoten: Takt, Live/Archiv, Abfragen „Wert zum Zeitpunkt t“ | `app/src/live/hub.js` |
| Archiv-Ereignis | `app/assets/live/storm-2024-05.json` (23 KB), gebaut von `tools/live/build-storm-archive.py` |
| Ebenen im Kosmos | `app/src/cosmos/layers/*.js` |
| Anzeige „Weltraumwetter“ | `app/src/ui/live-panel.js`, `app/styles/live.css` |
| Polarlicht am Boden | `app/src/render/sky.js` (`setAurora`), `app/src/features/live/ground.js` |
| Erdbeben auf dem Orbit-Globus | `app/src/features/live/globe.js` |
| Verdrahtung, Texte (de/en) | `app/src/features/live/index.js`, `strings.js` |
| Tests | `tools/test/live/` |

Mitgeliefert werden zusammen rund 45 KB (Archiv 23 KB, `satellite.js` 22 KB).

## Ehrlichkeit: vier Sorten von Angaben

| Kennzeichnung in der App | Bedeutung | Beispiele |
|---|---|---|
| **gemessen** | Messwert eines Dienstes, mit Quelle und Zeit | Kp, Sonnenwind (Tempo, Dichte, Bz), Röntgenklasse, Flares, Erdbeben |
| **Modell** | aus Messwerten nach veröffentlichter Formel gerechnet | Magnetopause, Bugstoßwelle, CME-Weg und -Ankunft, Polarlicht-Oval, Ort der ISS |
| **rekonstruiert / interpoliert** | Archiv: zwischen belegten Punkten von TERRA verbunden | Stundenmittel zwischen den Stunden, Aufweitung des Ovals im Mai 2024 |
| *(im Text der Quellenliste)* **schematisch** | nur zur Anschauung | Feldlinien der Magnetosphäre, Teilchen des Sonnenwinds (zeitgerafft), Flare-Blitz |

Regeln, die der Code einhält:

- „Live“ steht nur da, wenn mindestens ein Datensatz in dieser Sitzung frisch vom Dienst kam **und** die Uhr des
  Kosmos auf jetzt steht. Sonst: „Letzter Stand“ (aus dem Zwischenspeicher), „Verlauf“ (Uhr in der Vergangenheit),
  „Voraus · keine Messwerte“ (Uhr in der Zukunft), „Archiv · Mai 2024“ oder „Keine Live-Daten“.
- Fehlt ein Messwert, steht „keine Daten“. Es wird nichts geschätzt an seine Stelle gesetzt; die Ebene bleibt leer.
- Für die Zukunft gibt es keine Messwerte: Sonnenwind, Magnetosphäre und Polarlicht verschwinden, wenn die Uhr
  des Kosmos vorausläuft. CME-Ankünfte bleiben – sie sind ausdrücklich Schätzungen („≈ …, Modell, ± etwa 10 Stunden“).
- Jeder Datensatz trägt `{ source, url, fetchedAt, live, cached, error }` (`hub.provenance()`); die Karte zeigt
  die Quellen mit Abrufzeit.

## Dienste

Adressen stehen in `CONFIG.sources.live` (`app/src/config.js`). Geholt wird nur, was die aktuelle Ansicht braucht
(`hub.setScope`), nie im Hintergrund-Tab, große Dateien erst auf Wunsch (`hub.need`).

| Dienst | Produkt | Inhalt | frisch für | CORS |
|---|---|---|---|---|
| NOAA SWPC `services.swpc.noaa.gov` | `products/noaa-planetary-k-index.json` | Kp je 3 h, 7 Tage | 15 min | nicht dokumentiert |
| | `json/planetary_k_index_1m.json` | geschätzter Kp je Minute | 3 min | „ |
| | `products/geospace/propagated-solar-wind-1-hour.json` | Sonnenwind an der Erde (Tempo, Dichte, Temperatur, B) | 1 min | „ |
| | `products/geospace/propagated-solar-wind.json` (1,4 MB) | dasselbe für 7 Tage – nur für den Verlauf | 60 min | „ |
| | `products/summary/solar-wind-speed.json`, `…-mag-field.json`, `json/rtsw/rtsw_wind_1m.json`, `rtsw_mag_1m.json` | Rückfall, wenn die erste Datei fehlt | 1–10 min | „ |
| | `json/goes/primary/xray-flares-latest.json`, `xray-flares-7-day.json`, `xrays-6-hour.json` | Röntgenklasse jetzt, Flare-Liste, Messreihe | 2–10 min | „ |
| | `json/solar_regions.json` | aktive Regionen mit Ort, Fläche, Flare-Wahrscheinlichkeit | 3 h | „ |
| | `json/ovation_aurora_latest.json` (0,7 MB) | Polarlicht-Raster 360 × 181 (Modell OVATION Prime) – nur wenn die Erde im Blick ist oder es am Ort Nacht ist | 5 min | „ |
| | `products/alerts.json`, `products/noaa-scales.json` | Warnungen, Skalen R/S/G | 10 min | „ |
| NASA DONKI `api.nasa.gov/DONKI` | `CME` (mit Analysen und ENLIL-Läufen), `FLR` | vermessene CMEs (Tempo, Richtung, Öffnung), Flares mit Ort | 90 min | unbekannt (eine Fremdangabe sagt „nein“) |
| USGS `earthquake.usgs.gov` | `feed/v1.0/summary/4.5_day.geojson` | Erdbeben ab M 4,5, 24 h | 5 min | laut Dritten `Access-Control-Allow-Origin: *`; von uns nicht nachgemessen |
| CelesTrak `celestrak.org` | `NORAD/elements/gp.php?GROUP=stations&FORMAT=csv` | Bahnelemente (OMM) der Stationen | 125 min | unbekannt |
| NASA/JPL `ssd-api.jpl.nasa.gov` | `cad.api` (10 Mondabstände, 30 Tage) | nahe Asteroiden-Vorbeiflüge | 12 h | unbekannt |

**CORS:** Für keinen der Dienste ließ sich in dessen Dokumentation belegen, dass der Browser die Antwort lesen darf.
Wo das nicht geht, hilft der Vorsatz `CONFIG.sources.live.proxy` (die Zieladresse wird URL-kodiert angehängt),
mit `proxyFor` auf einzelne Dienste beschränkbar. Abrufe tragen bewusst keine eigenen Kopfzeilen (keine Voranfrage).
Scheitert ein Abruf, bleibt die Anzeige beim letzten Stand oder bei „keine Daten“.

**Regeln der Dienste, die der Code einhält**

- CelesTrak: höchstens ein Abruf je 2 Stunden; nach einem Fehler 2 Stunden Pause – auch über ein Neuladen hinweg
  (Wartezeit wird gespeichert). Format CSV, wie von CelesTrak empfohlen; JSON und TLE werden ebenfalls gelesen.
- NASA `api.nasa.gov`: mit `DEMO_KEY` 30 Abrufe je Stunde und 50 je Tag **je Netzadresse**. TERRA fragt zweimal je
  90 Minuten. Für eine gehostete App mit vielen Besuchern hinter gleicher Adresse: eigenen (kostenlosen) Schlüssel
  in `donkiKey` eintragen oder DONKI über den Proxy führen.
- SWPC hat 2026 Formate umgestellt (Kp als Objekte statt Tabellenzeilen; die alten Dateien
  `products/solar-wind/plasma-*.json` und `mag-*.json` sind entfallen). Die Parser lesen alte und neue Form; die
  Beschreibung der Felder steht im Kopf von `swpc.js`. Bei künftigen Umstellungen dort nachsehen.
- Nach Fehlern verdoppelt sich die Wartezeit bis höchstens 1 Stunde.

**Kein Netz** in der eingebetteten Vorschau (`host.embedded`), mit `?live=off`, und im Testmodus (`?test`) ohne
`?live=mock` oder `?live=on` – automatische Tests sollen die Dienste nicht belasten.

Dauerhaft gespeichert (über `app.store`, Schlüssel `live:*`): nur die langsamen Datensätze – Kp, Regionen, DONKI,
CelesTrak, JPL.

## Archiv-Ereignis: Sonnensturm 10./11. Mai 2024

Datei `app/assets/live/storm-2024-05.json`; jeder Block nennt seine Quelle, die Datei wird von
`tools/live/build-storm-archive.py` aus den abgeschriebenen Tabellen gebaut und dabei auf Stimmigkeit geprüft.

| Inhalt | Quelle | Lizenz |
|---|---|---|
| Sonnenwind an der Erde, Stundenmittel 8.–13. Mai (Tempo, Dichte, Bz, B, Staudruck) | NASA OMNIWeb (OMNI2) | gemeinfrei |
| Kp je 3 Stunden, endgültige Werte | GFZ Potsdam (Matzka et al. 2021) | CC BY 4.0 |
| 14 CMEs mit Vermessung, ENLIL-Vorhersage, Stoßfronten am L1 | NASA DONKI | gemeinfrei |
| 8 X-Flares, Fleckengruppen, Magnetopausen-Durchgänge (THEMIS), Grenze des Ovals, 10 Sichtungsorte | Hayakawa et al. 2025, ApJ 979, 49 | CC BY 4.0 |
| Dipol-Koeffizienten | IGRF-14 (IAGA) | frei verfügbar |

Von TERRA dazugerechnet und so gekennzeichnet: Werte zwischen den Stunden (linear), der zeitliche Verlauf der
Oval-Aufweitung (veröffentlicht ist nur die größte Ausdehnung, kein Zeitpunkt), der Weg der CME-Fronten zwischen
Start und gemessener Ankunft. **Nicht enthalten, weil hier nicht belegt:** Bahnelemente der ISS von damals,
Erdbeben jener Tage, das OVATION-Raster von damals, der Röntgenfluss als Messreihe (nur die Flare-Maxima),
das Wetter der Sturmnacht.

## Modelle

| Was | Formel / Quelle | Grenzen |
|---|---|---|
| Magnetopause | Shue et al. 1998 (JGR 103, 17691): r0 und Form aus Staudruck und Bz | angepasst für 0,5–8,5 nPa; im Mai 2024 (> 50 nPa) Extrapolation. Vergleich mit den vier belegten THEMIS-Durchgängen: Modell 7,6 statt 8,2–8,5 und 6,4–6,6 statt 5,0–5,4 Erdradien – 0,6 bis 1,3 daneben (Stundenmittel glätten die Druckspitzen; die Sonden standen nicht am Sonnenpunkt). Die Karte zeigt neben dem Modellwert den gemessenen Durchgang, wenn es einen gibt |
| Bugstoßwelle | Farris & Russell 1994 (JGR 99, 17681), Form ε = 0,81 | Machzahl aus Stundenmitteln |
| Parker-Spirale | Parker 1958; Sonnendrehung 25,38 Tage | das an der Erde gemessene Tempo gilt für die ganze Scheibe |
| CME-Weg, Ankunft | Drag-Based Model, Vršnak et al. 2013 (γ = 0,2·10⁻⁷ km⁻¹); Umgebungswind = gemessener Wind an der Erde (Median der letzten Stunde, auf 300–600 km/s begrenzt), sonst 450 km/s | typischer Fehler ± 10 Stunden; Kegel statt wahrer Form |
| Polarlicht-Oval ohne OVATION | Starkov 1994 (Koeffizienten nach Sigernes et al. 2011) aus Kp | Kp endet bei 9; im Archiv zum Höhepunkt auf die belegte Grenze erweitert |
| Geomagnetische Koordinaten | zentrierter Dipol, IGRF-14 (Pol 80,79° N, 72,76° W) | weicht von „korrigierten“ Koordinaten ab: über Mitteleuropa und Australien bis etwa 5° |
| Ort auf der Sonne | Carrington-Elemente (Meeus, Kap. 29) | geprüft: Region 13664 am 8. Mai 2024 und eine SWPC-Region vom Dezember 2026 auf < 1° |
| ISS, Tiangong | SGP4 (`satellite.js` 7.2.0) | Elemente älter als 14 Tage werden nicht mehr gezeigt |

## Ebenen im Kosmos

Jede Ebene hängt über `app.cosmos.addLayer` und blendet bei ihrem Maßstab ein (`lg` = log₁₀ des Kameraabstands in m).

| Ebene (`layer.name`) | sichtbar bei lg | zeigt | low / medium / high |
|---|---|---|---|
| Sonnenaktivität `sun-activity` | Sonne formatfüllend | Fleckengruppen am wahren Ort (Größe aus der Fläche), Flare als kurzer Blitz | gleich; „Sonnenfilter“ nur mit Nachbearbeitung |
| CMEs `cme` | 8,0 – 13,0 | Front als Schale mit gemessener Richtung und Öffnung; „→ Erde“ mit Ankunft | gleich (8 Fronten) |
| Sonnenwind `solar-wind` | 10,1 – 12,8 | Parker-Spirale, Feldlinie durch die Erde, Teilchen | Arme 6/10/14, Teilchen 700/1600/2800 |
| Magnetosphäre `magnetosphere` | 7,75 – 9,85 | Magnetopause, Bugstoßwelle, Feldlinien (schematisch), Umströmung, geostationäre Bahn | Meridiane 4/8/12, Teilchen 900/2200/3600, Flächen 16×28 / 26×44 / 34×56 |
| Polarlicht `aurora` | 6,9 – 8,85 | Oval aus OVATION oder Kp-Modell als leuchtende Schale; im Archiv belegte Sichtungen | Kugel 48×32 / 72×48 / 96×64, Strahlen auf low vereinfacht |
| Stationen `satellites` | 6,9 – 8,7 | ISS und Tiangong mit einer Bahnrunde | gleich |
| Erdbeben `quakes` | 6,9 – 8,8 | Pulse nach Stärke und Alter, die zwei stärksten benannt | gleich |

Die Ebenen an der Erde richten sich nach dem Abstand der Kamera **zur Erde** (`lgTo` in `layers/common.js`), nicht
nach dem Abstand zum Blickpunkt – vor der Sonne stehend werden sie nicht gezeichnet.

**Kosten** (Zeichenaufrufe / Dreiecke eines Bildes, Hochformat 390 × 844, Archiv; „vorher“ = dieselbe Ansicht ohne
Daten, gemessen mit `tools/test/live/cost.py`):

| Ansicht | low vorher → nachher | medium vorher → nachher | high vorher → nachher |
|---|---|---|---|
| Sonne bis Erdbahn (CMEs, Sonnenwind) | 11 / 0 → 24 / 8 964 | 21 / 10 → 34 / 17 934 | 21 / 10 → 34 / 17 934 |
| Magnetosphäre | 8 / 14 976 → 22 / 28 704 | 18 / 14 986 → 32 / 44 250 | 18 / 14 986 → 32 / 52 618 |
| Erde mit Polarlicht | 6 / 14 976 → 10 / 17 956 | 16 / 14 986 → 20 / 21 758 | 16 / 14 986 → 20 / 27 086 |
| Sonnenscheibe | 5 / 4 992 → 8 / 4 996 | 15 / 5 002 → 19 / 5 008 | 15 / 5 002 → 19 / 5 008 |
| Boden, Nachthimmel mit Polarlicht (Zürich) | kein zusätzlicher Aufruf | 43 / 324 000, unverändert | 43 / 464 000, unverändert |

Dazu kommen Punkte (Teilchen, siehe oben) und Linien (Feldlinien und Spiralarme: bis etwa 760 / 2 000 / 2 700).
Auf dem Orbit-Globus: ein Zeichenaufruf mehr (die Pulse).
Am Boden kostet das Polarlicht nur Rechenzeit im Himmels-Shader (6/10/16 Abtastschritte, nur im Bereich des Bandes
und nur, solange Polarlicht zu sehen ist). **Nicht belastbar gemessen:** im Software-Renderer der geteilten
Testmaschine schwankten die Zeiten je Bild mit und ohne Polarlicht stärker als ihr Unterschied (1–6 ms); auf
echten Telefonen ist es ungeprüft. Wird es dort zu teuer: `sky.setAuroraQuality(steps)`.

Der **Sonnenfilter** (`layers.sun.filter`, Vorgabe 0,17) dunkelt die Sonnenscheibe ab, sobald sie groß im Bild ist –
sonst überstrahlt die Sonne des Kosmos ihre Flecken. Wird die Sonne im Kosmos anders gezeichnet, hier nachstellen.

## Auf dem Orbit-Globus

Die Erdbeben des letzten Tages pulsen auch auf dem Globus der Startansicht (`features/live/globe.js`): dieselbe
Punktwolke wie im Kosmos, von außen in `app.globe.scene` gehängt – `render/globe.js` bleibt unberührt. Nur live, nur
solange der Schalter „Beben“ an ist (dann ein kleiner Abruf bei USGS alle 5 Minuten); beim ersten Mal erklärt ein
Hinweis die Pulse samt Quelle. Hat der Globus keine `scene` mehr, entfällt das Ganze stillschweigend.

## Anzeige „Weltraumwetter“

- **Kennzeichen** unter der Ortsangabe des Kosmos: Zustand (siehe oben) und Kp. Tippen öffnet die Karte.
- **Karte**: Kp, Sonnenwind, Magnetopause, Röntgen/letzter Flare, CME mit Ankunft, Polarlicht am zuletzt besuchten
  Ort (mit Grund, wenn es nicht zu sehen ist: „dort ist es gerade hell“), ISS, Erdbeben, nächster Vorbeiflug
  mit den vier folgenden als Liste.
  Jede Zeile nennt Quelle und Sorte; Tippen fliegt hin (`live.view(name)` → `cosmos.goTo`).
- **Zeitleiste**: im Archiv mit vier Kapiteln (Flares · CMEs unterwegs · Einschlag · Polarlichter), live als
  „Letzte 7 Tage“. Sie setzt `cosmos.time` und `cosmos.timeScale`; solange sie offen ist, ist die Tempoleiste
  des Kosmos ausgeblendet (`body.live-timeline-on #cosmos-speeds`).
- `live.view()` setzt `cosmos.yaw`/`cosmos.pitch` nur, wenn es diese Felder als Zahlen gibt.

## Am Boden

`sky.setAurora({ strength, distance, width, bearing, red })` zeichnet ein Leuchtband am Nachthimmel: Lage
(Entfernung polwärts, Breite) aus dem Raster, daraus perspektivisch die Höhe über dem Horizont; grün um 110 km,
rot darüber (stärker bei hohem Kp), violetter Saum unten. Gezeichnet wird nur, wenn das Band vom Ort aus über den
Horizont reicht. 6/10/16 Abtastschritte je Stufe, nur dort gerechnet,
wo das Band stehen kann; kein zusätzlicher Zeichenaufruf. Sichtbar nur, wenn auch die Sterne zu sehen sind:
Dämmerung und Bewölkung dämpfen es im selben Maß. Quelle live: OVATION, sonst Kp-Modell; die Meldung am Ort nennt sie.
Das Kp-Modell sagt nur, wo das Oval liegt – darum leuchtet es bei ruhigem Feld schwach (30 % bei Kp 0, voll ab Kp 5);
bei OVATION steckt die Stärke im Raster.

**Archiv-Nacht** (Knopf „Diese Nacht am Boden erleben“ im Archiv): versetzt die Uhr der Welt auf die Ortsmitternacht
der Sturmnacht; Sonne, Mond und Sterne stehen wie damals. Das Wetter jener Nacht ist nicht belegt – TERRA nimmt
klaren Himmel an. Im HUD steht durchgehend „Archiv · 11. Mai 2024“.

Verstellt jemand die Uhr der Welt im Live-Betrieb, gilt: innerhalb der Messreihe das Kp-Modell jener Zeit; bis
6 Stunden voraus der letzte Kp-Wert; danach kein Polarlicht.

## Prüfen

```
PORT=8775 python3 tools/test/server.py 8775 &
PORT=8775 node tools/test/live/services.test.mjs          # Parser, Modelle, Hub gegen den Mock, Archiv (80 Prüfungen)
PORT=8775 node tools/test/live/ground.test.mjs            # Polarlicht am Boden: Daten → Himmel und Meldung (10 Prüfungen)
cd tools/test
PORT=8775 python3 t.py live/layers.py                     # Ebenen im Archiv            (Q=low|medium|high)
PORT=8775 python3 t.py live/sun.py                        # Sonne, Flecken, Flare
PORT=8775 python3 t.py live/ui.py                         # Anzeige im Archiv           (WIDE=1, LANG_UI=en)
PORT=8775 python3 t.py live/live.py                       # nachgestellte Live-Daten    (LIVE=mock-old: alte Formate)
PORT=8775 python3 t.py live/globe.py                      # Erdbeben auf dem Orbit-Globus
PORT=8775 python3 t.py live/ground.py                     # Archiv-Nacht in Zürich (lädt die Welt, 2–5 min)
LIVE=off PORT=8775 python3 t.py live/cost.py              # Zeichenaufrufe vorher/nachher
```

`tools/test/live/mock.py` liefert die Antworten der Dienste im echten Format (Zeiten relativ zu jetzt; USGS und JPL
als echte Schnappschüsse vom 22. 12. 2026), dazu `old/` (alte SWPC-Formate), `fail/` (HTTP 503), `slow/` (Zeitlimit).

**Nicht geprüft:** jeder echte Server, CORS im Browser, der Proxy-Weg gegen einen echten Proxy, echte Telefone.

## Bekannte Grenzen

- Der Sonnenwind wird an einem Punkt gemessen; die Spirale zeigt ihn überall gleich. Die Teilchen sind stark
  zeitgerafft (rund 40 000-fach bei „Jetzt“).
- Die Feldlinien der Magnetosphäre sind schematisch (Dipol, gestauchte Tagseite, gestreckter Schweif) – gerechnet
  sind nur Magnetopause und Bugstoßwelle.
- Das Kp-Modell des Ovals kennt keine Substürme; bei OVATION ist das Raster selbst eine Modellrechnung von NOAA.
- Flares ohne gemeldeten Ort stehen am Ort ihrer Region; Flares ohne Region werden nicht verortet.
- Erdbeben und Stationen gibt es nur live.

## Worauf sich die Erweiterung verlässt

Aus dem Kosmos (gehört „space“): `cosmos.addLayer`, `cosmos.bodyFrame('earth' | 'sun')`, `cosmos.goTo(focus, distance)`,
`cosmos.time`, `cosmos.timeScale`, `cosmos.scene`, `cosmos.camera`, im Ebenen-Kontext `camera, D, lg, px, dt, time,
timeScale, pos`; nur wenn vorhanden: `cosmos.yaw`, `cosmos.pitch`. Aus der Oberfläche: die Elemente `#cosmos .place`
(dort hängt das Kennzeichen), `#cosmos` (Karte, Zeitleiste), `#cosmos-speeds`, `#hud .place`, `#toast`.
Vom Globus: `app.globe.scene`. Vom Himmel: die Uniform `uStars` (Dunkelheit und Bewölkung) und `terraNoise`.
Fehlt etwas davon, fällt der betreffende Teil aus, der Rest läuft weiter (jede Ebene startet für sich).

## Beim Veröffentlichen zu tun

- `npm run shell` (Dateiliste des Service Workers): sonst fehlen `assets/live/storm-2024-05.json`, `vendor/satellite.js`
  und die neuen Module im Offline-Vorrat – das Archiv ginge dann offline nicht auf.
- Quellen in „Über TERRA“ nennen: NOAA SWPC, NASA (DONKI, OMNIWeb, JPL), USGS, CelesTrak, GFZ Potsdam (CC BY 4.0),
  Hayakawa et al. 2025 (CC BY 4.0), `satellite.js` (MIT, `app/vendor/licenses/satellite.txt`). Die Karte selbst nennt
  die Quellen unter „Quellen“.
- Vor dem ersten echten Betrieb im Browser nachsehen, welche Dienste ohne Proxy antworten (Karte → „Quellen“ zeigt
  je Dienst „abgerufen …“ oder den Fehler), und `proxy`/`proxyFor` entsprechend setzen. Eigenen NASA-Schlüssel erwägen.

