# TERRA – Architektur

Ziel der Struktur: Avatare, Multiplayer und persönliche Welten sollen dazukommen können, ohne
dass etwas umgebaut werden muss. Deshalb gilt überall dieselbe Regel: **Jedes Modul kennt nur
seine Aufgabe; verdrahtet wird ausschließlich in `src/app.js`.**

## Schichten

```
app/
├─ index.html              Markup der Oberfläche (vollständig, ohne Skript lesbar)
├─ styles/                 base · orbit · hud · panels
├─ sw.js, sw-files.js      Service Worker (Offline-Start, Installierbarkeit)
├─ packs/                  mitgelieferte Welt-Pakete
├─ boot.js                 Startcode: Original oder Umbau, Weg zurück (docs/umbau.md)
├─ vendor/                 three.js, earcut, acorn
└─ src/
   ├─ main.js              Einstieg, Fehleranzeige, Service-Worker-Anmeldung
   ├─ app.js               Kompositionswurzel und Ablauf (Orbit → Abtauchen → Welt → Orbit)
   ├─ config.js            alle Datenquellen und Kennzahlen
   │
   ├─ core/                ohne Abhängigkeiten
   │   events.js           Ereignisbus
   │   store.js            lokaler Speicher (IndexedDB, Rückfall: Arbeitsspeicher)
   │   math.js, quality.js Helfer, Qualitätsstufen, Auflösungsregelung
   │
   ├─ geo/                 Erde als Mathematik
   │   mercator.js         Kachelrechnung
   │   frame.js            GeoFrame: lokales Metersystem um den Ankunftsort
   │   astro.js            Sonne, Mond, Sternzeit
   │   atlas.js            eingebaute Orte, Stimmungs-Suche
   │   geocode.js          Ortssuche (Atlas, dann Photon)
   │
   ├─ data/                Rohdaten → fertige Welt (läuft im Worker)
   │   mvt.js              Decoder für Vektor-Kacheln
   │   tile-io.js          Beschaffung: Paket → Cache → Netz
   │   tile-builder.js     Gelände, Bodentexturen, Gebäude, Bäume, Kollision, Namen
   │   tile-worker.js      Worker-Einstieg
   │   tile-service.js     Auftragsverteilung, Rückfall auf den Hauptthread
   │   palette.js, grid.js Farbwelt, Höhenabfrage
   │
   ├─ world/               der Ort, an dem man ist
   │   world.js            Fassade: Bezugssystem, Kacheln, Kollision, Namen, Umgebung
   │   tile-manager.js     Streaming in drei Ringen, GPU-Objekte
   │   collision.js        Höhen, Gebäude, Wasser (reine Zahlen)
   │   labels.js           Straßen, Viertel, Orte, Gipfel
   │   environment.js      Licht und Luft aus Zeit, Sonnenstand, Wetter
   │   weather.js          Open-Meteo
   │
   ├─ render/              alles, was zeichnet
   │   engine.js           Renderer, Kamera, Licht, Schatten, Umgebungslicht
   │   post.js             HDR-Nachbearbeitung: Bloom, Verdeckung, Lichtstrahlen, Filmkurve
   │   vorwaermen.js       übersetzt hinter dem Auftakt alle Schattierer, einen nach dem anderen
   │   atmosphere.js       gemeinsamer Dunst, Nässe, Schnee für alle Materialien
   │   materials.js        Boden, Fassaden, Dächer, Bäume, Straßenraum, Fernsicht
   │   sky.js, globe.js    Himmel (Streuung, echte Sterne, Wolken), Orbit
   │   trees.js            gemalte Baumkronen
   │   precipitation.js, postcard.js
   │
   ├─ life/                was sich in der Welt von selbst bewegt
   │   traffic.js          Verkehr auf den echten Straßen
   │
   ├─ cosmos/              der Weg nach draußen
   │   ephemeris.js        Planeten- und Mondpositionen, Koordinatensysteme
   │   cosmos.js           Sonnensystem, Sterne, Milchstraße, Galaxien, Universum
   │
   ├─ avatar/              Figuren
   │   model.js            der Wanderer (Aussehen = Daten)
   │   avatars.js          AvatarSystem: eigene und fremde Figuren
   │
   ├─ gameplay/            Regeln
   │   player.js           gehen, springen, gleiten
   │   camera-rig.js       Kamera
   │   journal.js, traces.js, lanterns.js   Tagebuch, Lichtspuren, Lichter
   │
   ├─ net/presence.js      PresenceHub und Transporte
   ├─ input/input.js       Touch, Maus, Tastatur
   ├─ audio/soundscape.js  Klanglandschaft: Summe, Hörer, Schritte nach Untergrund, Donner, Glockentöne
   ├─ audio/spatial.js     Klänge an Dingen der Welt: Wasser, Geschirr, Tram, Reifen (Fassung 6)
   ├─ audio/library.js     Klangbibliothek, nahtlose Schleifen (Fassung 7)
   ├─ audio/reverb.js      Hall nach Umgebung: Raumantworten, Abtastung der Häuser ringsum (Fassung 7)
   ├─ audio/helmet.js      Anzugklang im All: Gebläse, Atem, Düsen (Fassung 8)
   ├─ audio/ambience.js    Klang des Ortes: Wind, Regen, Vögel, Grillen, Glocken … mit Ort im Raum (Fassung 7)
   ├─ platform/host.js     Unterschiede zwischen PWA, Browser, nativer Hülle, Einbettung
   └─ ui/                  Oberfläche (liest Zustand, löst Aktionen der App aus)
       orbit-ui.js, hud.js, menu.js, labels-layer.js, feedback.js, i18n.js
```

Abhängigkeiten laufen nur nach unten: `ui` → `app` → `gameplay`/`avatar`/`world` → `render`/`data`
→ `geo`/`core`. `data/` und `geo/` importieren kein three.js und laufen im Worker.

## Fassung 3: Bibliothek, Erweiterungen, Flug, echte Daten

Fünf Bereiche sind dazugekommen. Jeder hat ein eigenes Dokument mit Dateien, Schnittstellen und
Prüfstand; hier steht nur, wie sie am Kern hängen.

| Bereich | Wo | Hängt am Kern über | Dokument |
|---|---|---|---|
| Bibliothek | `src/library/library.js`, `assets/library/<bereich>/manifest.json`, `tools/assets/` | `loadArea`, `loadTexture`, `loadBytes`, `credits` | `CONTRIBUTING.md`, `CREDITS.md` |
| Boden, Bäume, Luftbild | `render/materials/ground*.js`, `render/{trees,ground-detail}.js`, `data/build/{ground,trees}.js`, `features/imagery/` | Kachel-Auftrag (`classSize`, `imagery`, `grass`, `maxTrees`, `season`) und Kachel-Ergebnis (`treeData`, Klassenmaske) | `ground.md` |
| Stadt | `render/materials/{structures,streets,misc}.js`, `data/build/{structures,streets,signs,shops,styles}.js`, `life/` | Kachel-Auftrag `only: 'detail'` baut Details und Schilder je Viertelkachel nach | `city.md` |
| Nahbereich (Fassung 6) | `data/build/props.js` (Regeln, Worker), `world/props.js` (Instanzen, Plakate, Kontaktschatten), `render/posters.js`, `audio/spatial.js` | Kachel-Auftrag `props` → `result.props` (Standorte); `tile-manager` hält sie je Kachel (`rec.propData`), legt sie nah an und räumt sie bei Kachel-, Orts- und Stufenwechsel ab; `collision.setSolids/pushOut`; Orte (`SPOT`) für `life/pedestrians.js` und den Ton; Schalter `tier.props`. Beschreibung: [street.md](street.md) |
| Mensch, Jetpack, Raumanzug | `avatar/` | `createAvatar` (lädt nach), `createAvatarNow` (sofort, tauscht später), `createPedestrian` | `avatar.md` |
| Weltraum | `cosmos/{flight,ascent,astronaut,moons,orientation}.js`, `planet/` | Ereignis `player:ceiling` → `app.ascend()`; `app.setCosmosMode(mode)` (Karte oder Flug); `app.landFromCosmos(place)` | `space.md` |
| Echte Daten | `live/`, `cosmos/layers/`, `features/live/`, `ui/live-panel.js` | `cosmos.addLayer({ name, attach, update(ctx), labels })`, `cosmos.bodyFrame(key)` | `live.md` |

Seit Fassung 4 dazu: `core/guard.js` (Absturzschutz, Lastwächter; die Engine meldet `gfx:lost`), `ui/immersion.js`
(setzt `#hud.is-quiet`), `world/storm.js` (Ereignisse `storm:strike`, `storm:thunder`; Wetter zum Ausprobieren über
`env.setStagedWeather(kind)`), `life/pedestrians.js` (nutzt die Spuren des Verkehrs plus die Klasse `LANE_WALK` aus
`data/build/streets.js`) und die Erweiterung `features/companion/` (Kontext, Quellen, Karte).

**Erweiterungen** (`src/features.js`). `FEATURES` zählt die Ordner unter `src/features/` auf; jede
Erweiterung exportiert `install(app)` und darf Texte (`extendStrings`), Menüpunkte und Ebenen
beisteuern. Fehlt eine oder scheitert sie, läuft TERRA ohne sie weiter.

**Bibliothek.** Ein Eintrag ist `{ id, title, author, license, source, files: { slot: { path, bytes } } }`.
Texturen werden je Qualitätsstufe in passender Größe gewählt. Der Service Worker speichert
Bibliotheksdateien beim ersten Gebrauch oder alle auf einmal (Nachricht `cache-library`). In der
eingebetteten Vorschau sind Binärdateien als PNG verpackt (`wrap: 'png'` im Manifest), `loadBytes`
packt sie wieder aus.

**Maßstäbe.** Welt und Kosmos sind zwei Szenen mit einer nahtlosen Übergabe (seit Fassung 5): Die Welt
trägt die Erdkugel unter sich (`world/planet-below.js`), in 60 km Höhe zeigen beide Szenen dasselbe Bild und
blenden ineinander (`app._stepTransit`). Der Kosmos rechnet in Metern mit doppelter Genauigkeit um einen
wandernden Brennpunkt. Dieselbe Erde (`planet/earth.js`) dient dem Orbit-Globus und dem Kosmos.

## Fassung 14: der lernende Kern

`src/kern/` rechnet ohne DOM und ohne Netz und läuft genauso in Node. Er ist abschaltbar und hängt an keinem Spielstand.

```
Aufgabe ─ suche.js ─ Lösung ─ werkzeuge.js ─ neues Werkzeug ─ pruefung.js ─ bibliothek.js
             ↑            gemeinsame Teilstücke      frische Fälle, Grenzen      │
             └───────────────────────── nächste Aufgabe ─────────────────────────┘
```

- **Sprache und Suche.** `sprache.js` (32 Rechenschritte über Zahlen und Reihen), `suche.js` (vorwärts, rückwärts vom Ziel, geteilt), `genesis.js`
  (Lernen, Ordnen, Auslesen), `methode.js` (die eigene Art zu suchen umbauen), `gesetze.js` (Verbote aus Vergeblichem), `flicken.js` (ein Verfahren an
  eine neue Bedingung anpassen), `versuche.js` (verborgene Regeln durch Eingreifen), `fragen.js` (eigene Fragen), `geraete.js` (Prüfstand).
- **Bibliothek.** `bibliothek.js`: stabile Kennungen, Fassungen, Abstammung, Ausfuhr mit Prüfsumme. Im Browser ein eigenes Fach (`terra.kern`), neben
  den Spielständen. `features/genesis/lernkern.js` öffnet sie und nimmt beim ersten Mal `assets/library/kern.txt` auf. Im gewöhnlichen Spiel ruft
  ihn niemand.
- **Einsatzorte.** `einsatz.js · ORTE` zählt die Stellen auf, an denen eine gefundene Regel arbeiten darf, mit Merkmalen und bisherigem Verfahren.
  Gefragt wird mit `regel('bauhuette.reihenfolge')`; ohne Freigabe kommt `null`, und es gilt das bisherige Verfahren. `freigaben.js` schreibt nur
  `tools/kern/freigeben.mjs`, aus der Bibliothek. Eingehängt sind `bauhuette.js` (Reihenfolge, Nahstufe), `erfinder.js` (Hinstellen, Reihenfolge),
  `urteil.js` (Endrunde) und `gespraech_muster.js` (Vertipper). `bauhuette/aufwand.js` übersetzt Bauaufträge in Merkmale und merkt sich, wie lange
  dieses Gerät wirklich gebraucht hat.
- **Neue Regel freigeben.** `docs/kern/ANLEITUNG.md` und `tools/kern/entscheiden.mjs`: Anforderung festlegen, in der App messen, dann eintragen.
- **Abschalten.** `?kern=aus` oder nur einzelne an: `?kern=nur:erfinder.hinstellen`.

## Fassung 13: Schöpfung, Region, Erfinder

Die Schöpfung liegt unter `features/genesis/schoepfung/`. Sie benutzt Bauhütte, Atelier, Familienrat und Bibliothek; eine zweite Engine gibt es
nicht. Jeder Schritt lässt sich im Menü abstellen (`S.s.aus.bauer`: selbst weiterbauen).

```
Satz ─ verstand.js ─┬─ umgang.js    aufhören, landen, leiser, was ist das, an- und ausziehen
                    ├─ absicht.js   Orte, Kämpfe, Himmel, Handlungen des Spielers
                    └─ Leser        „ein roter Drache mit drei Köpfen, der einen Schatz bewacht“
        ↓ Gedanke (gedanke.js): ein kleiner Baum aus Rezept, Stoff, Farbe, Größe, Teilen, Getragenem
tun.js ─ Bauhütte (Dinge) · wesen.js (Lebendiges) · portal.js · welten.js · wetter.js · bauer.js (Orte)
        ↓
fuegen.js (Netz: nah, mittel, fern) mit Rezepten aus *_wissen.js, sachen_*.js, wesen_mehr.js, huene.js
```

- **Verstehen.** `worte.js` (Wortlisten), `rollen.js` (Schmied, Räuber, Rotkäppchen: wer man ist, sieht man an dem, was man trägt), `alltag.js`,
  `wortschatz.js` (11 000 Hauptwörter, `tools/woerter/README.md`). Neue Wendungen kommen als Zeile in `verstand.js · NAMEN2` oder `umgang.js`; danach
  `node tools/test/saetze.test.mjs --neu` und den Unterschied lesen.
- **Wünsche an den Erfinder.** `wunschlesen.js` kennt keine fertigen Sätze, sondern Begriffe und ihre Rolle: Was hinter „mit“, „aus“ oder „durch“
  steht, ist die Kraft, der Rest der Zweck. „Erfinde etwas, das mit Wind Wasser den Hügel hinauf bringt“ wird zu Kraft Wind, Zweck Wasser, dazu ein
  Teil, das hebt. „Erfinde ein Tier“ geht an `tun.js · neuartig`.
- **Gedanken** überstehen Speichern, Laden und den Weg in den Rechenfaden (`gedanke.js · pruefe`). Neue Felder: `tr` (getragen und gehalten,
  `tragen.js`), `v` (Aussehen eines Menschen), `k` (Kopf, Schwanz, Haut eines anderen; Anzahl der Köpfe, Muster, Stockwerke), `siedl` (Siedlung
  darauf), `erf` (Erfindung). Entwürfe ohne `v: 2` stammen aus 0.12.1 und werden genau wie damals gebaut (`tools/test/entwuerfe_0121.json`).
- **Erfinder.** `erfinder.js` verkettet Werkteile (`werkteile.js`) rückwärts vom Wunsch bis zu Regen, Wind oder Sonne, sucht eine Anordnung und
  prüft Gefälle, Wege und Lasten. Ein neues Werkteil vermehrt alle Ketten: Seit Wasserschnecke, Glimmkugel und Dampfkugel dazukamen, wird aus Wind
  auch Wasser und Licht und aus Sonne auch Bewegung. Kreise sind verboten (wer Wasser hebt, darf kein fallendes Wasser brauchen). `erfahrung.js` merkt sich je Wirkung die besten Bauideen; jede Suche fängt damit an und wandelt ab.
  `geist.js` führt Protokoll, ob etwas übernommen, angepasst oder zum ersten Mal verbunden wurde. `netz.js` ist das kleine Netz zur Vorauswahl: Es
  wählt nur mit, wenn es im Spiel eine Probe gegen die Suche ohne Netz gewonnen hat. Weil ein Versuch nur rund 25 Mikrosekunden kostet, gelingt ihm
  das selten; der Gewinn kommt aus Erfahrung und Abwandeln (`docs/messlatte.md`).
- **Bauer.** `bauer.js` baut in Schritten zwischen den Bildern weiter: Orte, Tore, Abstiege, Ausbau, Ringbahnen, Riesentiere. `vorhaben.js` kennt die
  Baupläne, `themen.js` macht aus demselben Plan jedes Mal einen anderen Ort; `noete.js` sind Bedürfnisse, aus denen Aufgaben entstehen.
  Gewählt wird von zwölf Entwürfen der, der sich am meisten von den letzten sechzehn unterscheidet.
- **Siedlungen.** `traeger.js` findet auf einem beliebigen Ding, was Boden sein kann, `siedeln.js` setzt Häuser, Stege, Zisternen darauf. Drei
  Völker mit Stoff, Farbe und Flickart (`bausteine.js · VOELKER`); `siedl.nachbar` lässt einen Nachbarort abfärben. `anbord.js` trägt den Spieler mit,
  wenn sich der Boden bewegt.
- **Region.** `region/` rechnet die Kalkküste aus dem Gelände: `aufnahme.js` (Rohstoffe, sichere Wege) → `plan.js` (Orte, Berufe, Handel) →
  `stuecke.js`. `lage.js` ist der Zustand der Karstquelle samt Folgen, `hoehle.js` und `unten/karst.js` die Höhle, `spuren.js` malt Wege, Äcker und
  Bachbetten in den Boden. Die Zeichen des Einsturzes (Wasserlinie im Brunnen, feuchte Stollenwände, bleiches Riff) stehen in der Welt, bevor
  jemand davon spricht: `lage.js · ZEICHEN`, `ahnt()`; wer zwei davon gesehen hat, bekommt im ersten Gespräch andere Sätze.
- **Prüfszene.** `pruefung/`: `?pruefung=kueste` mit `&t=`, `&licht=`, `&ansicht=`; im Spiel über Menü, GENESIS, „Kalkküste“. `messfahrt.js` misst auf dem
  Gerät selbst, einmal oder eine Viertelstunde lang.

**Fernstufen.** Drei Stufen aus demselben Plan: nah, mittel, fern (`S.fern`). Umgeschaltet wird nach Größe im Bild, hin und zurück mit
verschiedenen Schwellen. **Einen eigenen, schlankeren Schattierer für die Ferne gibt es nicht:** Verglichen (`docs/fernstoff.md`) halbiert er die Kosten
einer Burg unter 80 Bildpunkten, und man sieht den Wechsel nicht. Auf der ganzen Messfahrt wären das aber höchstens 0,3 % eines Bilds, zum Preis eines
weiteren Programms und zweier Stoffe, die gleich bleiben müssten. Gespart wird dort an Dreiecken und Zeichenbefehlen.

## Fassung 12: Orte, Spiel, Unterwelt, Bauhütte

Alles liegt unter `features/genesis/`, die Engine unter `evolve/`. Jeder Teil hat dieselben Anschlüsse: `betritt(place)`, `verlasse()`,
`frame(dt, L, nah)` (L: Lichtpunkte, nah: Dinge zum Berühren), `zustand()` und `lies(j)` für das Speichern.

- `auftakt/funke.js` – läuft als erstes Skript, ohne Module: Funke, Texte, Ton. `auftakt.js` übernimmt danach die Kamera, das Tor und die Landung.
  Gemalt wird der Funke in einem eigenen Faden (OffscreenCanvas, Safari ab 17), sonst hier; er bleibt ruhig, während die App lädt. Beide teilen
  sich aber die Grafikkarte. Darum zeichnet `engine.renderWorld` nichts Ganzes, solange `__auftakt.deckt` gilt, sondern ruft `render/vorwaermen.js`:
  ein Schattierer je Schritt, dazwischen Luft. Erst wenn das Licht den Schirm füllt (`hell` ab 0,55), kommen wieder ganze Bilder.
- `spiel.js` – das Spiel im Ganzen: Funken, Fähigkeiten, Orte wecken, Menü. `karte.js`, `raetsel.js`, `geschichten.js`, `gespraech.js`,
  `leben.js` (Bewohner als Simulation, aus der Geschichten entstehen).
- `bauhuette/` – `auftrag.js` versteht den Wunsch, `entwuerfe.js` und `werkzeug.js` machen aus Erbgut Steine (im Worker `werk.js`),
  `bauhuette.js` lässt sie bauen. Gespeichert wird nur das Erbgut, der Platz und wie weit es ist.
- `unten/` – die Unterwelt: `netz.js` (endloses Netz aus Formeln), `haus.js`/`hausbau.js`/`verfall.js` (Häuser und ihr Verfall), `licht.js`,
  `jaeger.js`, `regie.js` (wann etwas geschieht), `schreck.js`/`szenen.js`, `schloss.js`, `foerderkorb.js`, `tiefe.js` (zwischen oben und unten), `nacht.js`.
- `spiele/` – Rennen, Ringflug, Tauchen, Lore, Brettspiel und der Erfinder neuer Spiele. `musik/` – Komponist, Instrumente, Lieder, Baustelle.
- `avatar/wesen*.js`, `avatar/umschau.js` – die Krake und alle erfundenen Wesen aus einem Bauplan; die Tarnung liest den Boden.
- `evolve/` – neu: `architekt.js`, `orte.js`, `genres.js` (besondere Orte), `rat.js` (Familienrat), `dunkel.js` (die Familie der Tiefe), `atelier.js`
  (Wesen und Kleider), `wachstum.js` (wachsendes Gehirn), `spielwiese.js` (eigene Funktionen mit Schleifen).
- `bibliothek/` – alles, was je entstand, gepackt in IndexedDB, mit Sichern und Zurückholen.
- `stimme/` – Sprachausgabe auf dem Gerät (ONNX im Worker), Rückfall auf die Stimme des Geräts. Stimmen haben in `audio/soundscape.js` ihren eigenen
  Weg (`stimmen` → angleichen → Regler → Begrenzer); alles andere läuft über `leiser` und macht Platz, solange jemand in der Nähe spricht (`platz`).
  Der Regler (`ui/stimmregler.js`) steht in den Einstellungen und auf der Seite von GENESIS, gespeichert in `settings.stimme` (0 … 2).

### Meer, Licht und Leistung

- `features/genesis/meer/` – Grund, Riffe, Tiere, Bauwerke und Orte unter Wasser; `wasser.js` – die Oberfläche, nah durchsichtig. Alles dazu: `docs/meer.md`.
- `render/nass.js` (Nässe, Wellensaum, Schaum), `render/stroemung.js` (eine Strömung für alles unter Wasser), `render/leid.js` (krankes Riff, Süßwasserlinse): je ein
  Stück Rechnung, das jeder Stoff einbinden kann, der durch `patchMaterial` geht.
- `features/genesis/luft.js` – Tageslicht der eigenen Welten: `TAG` stellt Sonne und Himmel zueinander, `world/environment.js` nimmt es als `own.kraft`, `own.fuell`,
  `own.lokal`, `own.kontrast`. `features/genesis/laub.js` und `evolve/domains/blatt.js` – Blätter, Nadeln und Blüten aller Arten: `docs/laub.md`.
- `core/quality.js` · `ZUERST` – was nachgibt, bevor die Auflösung sinkt. `render/engine.js` wendet es an, wenn GENESIS schläft, sonst tut es `evolve/steer.js`.
- `render/schnitt.js` – Verdecktes nicht mitrechnen. Apples Grafikchips lassen verdeckte Flächen weg, aber nur bei Schattierern ohne `discard`; darum hat jeder Stoff aus
  `patchMaterial` zwei Fassungen, und unten gilt die ohne. Die andere entsteht im Steigflug, wo sich das Land zur Erdkugel hin auflöst. Für alle übrigen Grafikchips ordnet
  `vorneZuerst` die Netze von vorn nach hinten. **Wer einem Stoff ein `discard` gibt, nimmt ihm diesen Vorteil:** nur, wo es wirklich Löcher gibt. `?schnitt=1` nimmt überall wieder die Fassung mit `discard`.
- `render/vorwaermen.js` · `voraus` übersetzt Schattierer nebenher, `nachzug` das, wofür hinter dem Vorhang keine Zeit mehr war.
- Farben: `docs/farbkette.md`. Zum Prüfen: `?roh=1` zeigt das Licht ohne Farblook, Überstrahlen und Vignette.

## Fassung 10: Touren, GENESIS, Tauchen, Licht

- `render/atmos/` – Lufthülle als Rechenmodell (`model.js`, läuft auch in Node) und Himmelstabelle (`sky-lut.js`); `render/sky.js`,
  `render/atmosphere.js` und `world/environment.js` lesen daraus.
- `render/clouds/` – Wolken mit Volumen (Rauschen im Worker, Strahlen in einem Drittel der Bildbreite, zeitlich geglättet).
- `render/post.js` – zeitliche Hochskalierung, Spiegelung im Bildraum, Gewöhnung des Auges im Ganzen (`EYE`) und örtlich (`LOC`:
  18 × 32 Felder mittlerer Helligkeit); Stärke aus `world/environment.js` (`look.eyeMax`, `look.local`). `core/quality.js` (`inner`, `ssr`, `aoSamples`).
- `render/atmosphere.js` `uCanyon` – Licht besonnter Fassaden für Punkte, die wenig Himmel sehen (`tSkyVis` aus der Lichtkarte).
- `data/build/lightmap.js` → `world/lamps.js`, `render/materials/ground.js`, `structures.js` – Lichtkarte je Kachel und Laternenfeld, auch auf „Sparsam“.
- `features/journeys/` – Touren. `plan.js` Drehbücher, Ort und Licht · `pilot.js` der Flug · `sense.js` was unter der Route liegt ·
  `music.js` die Tourmusik mit aufgenommenen Instrumenten, `planets.js` ihre Himmelskörper, `music-synth.js`, `instruments.js`, `music-worker.js` der Ersatz, solange die Aufnahmen fehlen · `space.js` Regie im All · `index.js` Ablauf und Bedienung (`app.guide`).
- `features/genesis/` – die Welt von GENESIS in der App: `place.js` (derselbe Vertrag wie `World`: Boden, Kollision, Namen, Kacheln),
  `terrain.js` (Quadtree aus einer Formel), `flora.js` (jede Art als Netz, einfaches Netz und Bild), `sound.js`. `app.genesis`, `app.evolution`.
- `evolve/` – der Algorithmus selbst, ohne Bezug zur Oberfläche (`docs/evolution.md`); `features/evolve/` zeichnet seine Seite im Menü.
- `core/knobs.js` – alle Schrauben der Darstellung mit Grenzen; GENESIS dreht daran, ohne ihn gelten die Vorgaben.
- `world/dive.js` – Licht, Schwebeteilchen und Oberfläche von unten; Wasser-Shader in `render/atmosphere.js` (`terraWater`).
  `world/seabed.js` – Grund und Leben echter Gewässer. `gameplay/player.js`: `under`, `depth`, `wasser`, `tauche()`, Ereignisse `player:dive`, `player:platsch`.
- `features/motion/` – Neigen und Umsehen; übersetzt in dieselben Eingaben wie der Finger (`input.tilt`, `input._look`).
- Aktualisieren: `tools/make-shell.mjs` trägt die Kennung in `sw-files.js` und `sw.js` ein. Seitenaufrufe kommen aus der gespeicherten
  Hülle, damit Seite und Module immer aus derselben Fassung sind; `main.js` meldet eine fertig geladene neue Fassung am Globus.
- Neue Haken für Erweiterungen: `menu(body, { h, seg })` fügt einen Abschnitt in die Einstellungen ein, `app.ui.menu.page(id, titel, zeichnen)`
  einen eigenen Reiter.
- `tools/make-preview.mjs` – baut die Vorschau für die Claude-App (höchstens 512 Dateien; Kacheln, Fassaden und Stadtmaterial gebündelt,
  siehe `library/library.js` `loadFiles` und `data/tile-io.js`).

## Fassung 9: Nova – Figur nach Vorlage

- `avatar/figures.js` – `human-f4` (Nova) ist die Hauptfigur (`DEFAULT_LOOK.figure`, `lead: 2`); `look.shades` schaltet die Brille.
- `avatar/human.js` – freiwillige Material-Plätze `gear` und `glass` (durchscheinend, eigenes Deckkraft-Bild, kein Schatten),
  Rauheit/Metall-Bild je Platz (`extras.terra.orm`), Haar mit Normalenbild; `loadFigure(id, lite)` lädt `model-lite`.
- `avatar/index.js` – leichtes Modell auf der niedrigen Stufe und für fremde Figuren; `setLook` blendet `glass` ein und aus.
- `avatar/fit.js` – Gurte des Jetpacks nach `extras.terra.harness` (Nova: nur Schultergurte).
- `ui/menu.js` – Schalter „Sonnenbrille“ im Reiter „Wanderer“; `app.js` stellt gespeicherte Figuren einmalig auf Nova um (`lookRev` 9).
- `render/engine.js` – `level`: die Stufe, wie das Menü sie nennt (Telefon-„Hoch“ = `'high'`, auch wenn `tierId` `'medium'` bleibt);
  `app.js` und `core/guard.js` rechnen den Absturzschutz damit (eine Stufe je Vorfall, Deckel verfällt nach drei Tagen).
- `core/quality.js` – „Sparsam“ hat Passanten, Autos und Ausstattung; Sichtweiten der Ausstattung je Stufe erhöht.
- Werkzeuge: `tools/assets/scripts/avatar-mh/fig/` (Schneiden, Schalen, Malen, Haar, Zubehör); Prüfungen `tools/test/look-check.py`, `life-check.py`, `guard.test.mjs`.

## Fassung 8: feinere Figur, NASA-Karten, Küstenklang, Helm

- `avatar/figures.js` – `human-f3` (Lia), `CROWD_FIGURES` (Passanten: nur die leichten), `menuOrder()`.
- `avatar/human.js` – Lidschlag mit Weg und Ruhestellung aus dem Modell (`extras.terra.blink`).
- `avatar/fit.js` – Haar zählt bei Figuren mit `extras.terra.skin` nicht zum Rumpf (Jetpack liegt am Rücken an).
- `audio/helmet.js` – Anzugklang im Raumflug; `audio/ambience.js` – Betten `city`, `square`, `sea`, `gulls`, `frogs`.
- `data/build/ground.js` (`flattenOcean` liefert eine Meeresmaske) → `data/tile-builder.js` → `world/tile-manager.js`
  (`oceanDistance`) → `app.js` (`sea` im Zustand für den Ton).
- `cosmos/bodies.js` – Mars und Merkur mit 4096er-Karte und Relief.
- Werkzeuge: `tools/assets/scripts/avatar-mh/` (Figur bauen), `space-trek.py`, `sound-pack-8.py`; Prüfung `tools/test/klang8-check.py`.

## Fassung 7: Licht, Fassadenbilder, Wasser, Klang

**Grundsatz.** TERRA wird für jeden Ort der Erde gebaut; keine Regel hängt an einem Ort (siehe README, „Grundsatz“).
Zum Prüfen ohne Netz erzwingt `?style=<Region>` den Baustil einer anderen Weltregion: `forceStyle()` in
`data/build/styles.js`, im Hauptthread gesetzt von `app.js` und über das Feld `style` des Kachel-Auftrags auch im Worker.

| Bereich | Wo | Hängt am Kern über |
|---|---|---|
| Nahschatten | `render/engine.js` (`nearLight`, `_placeShadow`), `render/atmosphere.js` (`LIGHTS_NEAR`) | `renderWorld({ nearExtent, nearFocus })`; Schalter `tier.nearShadows` |
| Streulicht | `render/atmosphere.js` (`uAmbSat`, `uBounce`), `render/sky.js`, `world/environment.js` | gemeinsame Uniforms `atmo` |
| Fassadenbilder | `assets/library/facade`, `render/materials/facade-library.js`, `render/materials/structures.js`, `data/build/styles.js` (`FACADE`) | Uniforms `facadeTex`; Schalter `tier.facade` (Kantenlänge, 0 = gezeichnet) |
| Boden, Wasser | `data/build/ground.js` (Dichte der Bebauung), `render/materials/ground.js` (Kaikante, Grund, Regenringe, `tSpecOcc`) | Klassen-Maske der Kachel; `atmo.uRain` |
| Klang | `audio/{library,reverb,ambience}.js`, `audio/spatial.js`, `assets/library/sound` | `sound.update(dt, zustand)`; Einzelheiten in [klang.md](klang.md) |

**Nahschatten – wie es gebaut ist.** three.js kennt je Richtungslicht eine Schattenkarte. TERRA stellt deshalb ein
zweites Richtungslicht mit Stärke 0 in die Szene: Es leuchtet nicht, liefert aber eine zweite, enge Karte.
`patchMaterial()` ersetzt in allen Welt-Materialien den three-Baustein `lights_fragment_begin` durch eine Fassung,
die beim ersten Licht (der Sonne) beide Karten liest – innerhalb der engen gilt der dunklere Wert, zum Rand blendet sie
aus – und das zweite Licht ganz überspringt. Findet der Text-Ersatz den Baustein nicht (andere three-Fassung), bleibt
`NEAR_SHADOW_OK` falsch und alles läuft mit einer Karte. Aktualisiert wird im Wechsel: die enge Karte jedes zweite
Bild, die weite jedes vierte (`shadow.autoUpdate = false`, `shadow.needsUpdate` je Karte).

**Fassadenbilder – wie sie entstehen.** `tools/assets/scripts/facade-bake.py` setzt jede Kachel aus Materialfotos und
einem Höhenfeld der Bauform zusammen und schreibt zwei transparenzfreie Bilder: Farbe (im Glas: der Schatten des Rahmens)
und Normale mit Deckung im Blaukanal. Der Shader legt die Fensterkachel in die Öffnung, die er schon berechnet, den
Vorhang eine Handbreit dahinter (verschiebt sich mit dem Blickwinkel) und die Türkachel auf das Türblatt. Neue Bauarten:
eine Zeile in `ITEMS` des Skripts, eine in `FACADE_LAYER`, und in `FACADE` den Regionen zuordnen.

## Bild-Pipeline (Fassung 2)

```
Himmel → Sterne → Wolken → Fernsicht (eigene Projektion)      ┐ ein Durchlauf in ein
→ Tiefe löschen → Boden, Gebäude, Bäume, Verkehr, Avatare     ┘ HDR-Ziel mit MSAA
→ Bloom-Kette → Lichtstrahlen → Umgebungsverdeckung → Filmkurve, Farblook, Vignette, Korn
```

- `render/engine.js` hält Renderer, Schatten, das Umgebungslicht (der Himmel wird als Rundumbild
  aufgenommen und vorgefiltert, sobald er sich sichtbar ändert) und ruft `render/post.js`.
- `render/materials.js`: alle Welt-Materialien. Ab Stufe „medium“ `MeshStandardMaterial`
  (Rauheit, Metall, Himmelsspiegelung), auf „low“ dieselben Shaderteile auf Lambert.
  `patchMaterial()` in `render/atmosphere.js` hängt Dunst, Nässe, Schnee und eigene Shaderteile an.
- Flächentypen der Gebäude stehen im vierten Wert von `aWall` (Putz, Ziegel, Glas, Beton,
  Flachdach, Ziegeldach, Technik, Laterne …). Ein neuer Typ ist ein Zweig im Shader plus eine Zahl
  im Kachelbauer (`data/tile-builder.js`).
- Qualitätsstufen (`core/quality.js`) schalten: Nachbearbeitung, MSAA, Verdeckung, PBR,
  Himmelsspiegelung, Zahl der Autos und Laternen.

## Kosmos (Fassung 2)

`cosmos/cosmos.js` ist ein eigener „Realm“ neben Orbit und Welt, mit eigener Szene. Er kennt kein
festes Koordinatensystem: Jedes Bild wird um den Blickpunkt herum aufgebaut –
`(Position − Blickpunkt) / Kameraabstand`, in doppelter Genauigkeit gerechnet. So reicht derselbe
Code von 20 000 km bis 10²⁷ m. Ebenen blenden sich je nach Maßstab ein und aus:

| Ebene | Einheit | Quelle |
|---|---|---|
| Körper (Sonne, Planeten, Mond) + Bahnen | Meter / AE | `cosmos/ephemeris.js` |
| Sterne | Parsec | `assets/data/stars.json` (auch der Nachthimmel am Boden) |
| Milchstraße | Kiloparsec | erzeugt, galaktisches System |
| Nachbargalaxien, Haufen | Megaparsec | Tabelle in `cosmos.js` |
| Kosmisches Netz, Rand | Radius des Beobachtbaren | erzeugt |

Erweitern heißt: eine Ebene hinzufügen (Punkte oder Körper in ihrer eigenen Einheit, um die Sonne
herum) und in `update()` platzieren. Naheliegend: Monde der Planeten, Asteroiden und Kometen
(Bahnelemente der Minor Planet Center), Raumsonden, Exoplaneten-Systeme, der volle Gaia-Katalog als
nachladbare Kacheln, echte Galaxienkataloge (2MRS, SDSS) statt des erzeugten Netzes – und Landen auf
Mond und Mars mit denselben Kachel-Werkzeugen wie auf der Erde (Höhendaten dafür sind frei).

## Fotorealistische Städte später

Seit Fassung 3 tragen Häuser Materialfotos, aber nicht ihr eigenes Aussehen. Der nächste Schritt bleibt:

Die Welt-Schicht ist von den Daten getrennt: `TileManager` bekommt fertige Kachel-Ergebnisse. Eine
zweite Quelle, die Luftbild-3D-Kacheln (OGC 3D Tiles, glTF) statt OpenStreetMap liefert, ersetzt
Boden und Gebäude einer Kachel, während Himmel, Licht, Nachbearbeitung, Avatare, Verkehr und Kosmos
unverändert bleiben. Das braucht einen Schlüssel beim Anbieter und eine Netzverbindung.

## Koordinaten

Drei Systeme, mit einer klaren Regel, wo welches gilt:

| System | Wo | Warum |
|---|---|---|
| Geografisch (lat, lon, Höhe) | Speicher, Netzwerk, Avatare, Ereignisse | überall auf der Erde eindeutig |
| Lokal (x Ost, y Höhe, z Süd, Meter) | Rendering, Kollision, Bewegung | 32-Bit-genau um den Ankunftsort |
| Kachel-lokal (Meter ab Nordwest-Ecke) | Geometrie einer Kachel | Kacheln lassen sich verschieben, ohne neu zu rechnen |

`GeoFrame` (geo/frame.js) übersetzt. Entfernt man sich mehr als 150 km vom Ursprung, setzt
`World.reanchor()` ihn neu. Weil Avatare und alles Persönliche geografisch gespeichert sind,
merkt davon niemand etwas.

## Datenfluss einer Kachel

```
TileManager ── Auftrag ──▶ TileService ──▶ Worker
                                             │  tile-io:  Paket? → Cache? → Netz (und in den Cache)
                                             │  mvt:      Vektor-Kachel dekodieren
                                             │  builder:  Höhenraster · Bodentexturen · Gebäude · Bäume
                                             │            Kollisionsdaten · Namen
TileManager ◀── fertige Arrays (transferiert, ohne Kopie) ──┘
     │ höchstens eine Kachel pro Bild auf die GPU
     ├─▶ Collision   (Höhen, Gebäude, Wasser)
     ├─▶ LabelIndex  (Straßen, Orte, Gipfel)
     └─▶ Szene       (Boden-Mesh, Struktur-Mesh)
```

Drei Ringe um den Fokus: **volle** Detailkacheln (Zoom 14), **leichte** Kacheln nur mit Gebäuden
für die Silhouette, **Fernsicht** (Zoom 10) bis zum Horizont. Gezeichnet wird in zwei Durchgängen:
erst Himmel und Fernsicht, dann, nach Löschen des Tiefenpuffers, der Nahbereich.

Zwei Kniffe halten das auf Telefonen günstig:

- **Straßen, Wege und Wasser als Distanzfeld-Masken.** Der Worker malt sie mit mehreren additiven
  Strichen in eine kleine Textur; der Boden-Shader zieht daraus scharfe Kanten. Ein Draw-Call pro
  Kachel, keine Straßengeometrie, kein Flimmern am Gelände.
- **Fenster ohne Texturen.** Wände tragen Koordinaten in „Fensterzellen“; der Shader zeichnet
  Scheiben, Sprossen und nachts das Licht.

## Ereignisse (core/events.js)

| Ereignis | Daten | Wer sendet |
|---|---|---|
| `world:enter` | `{lat, lon}` | World |
| `world:reanchor` | `{lat, lon}` | World |
| `tile:ready` | `{key, lite?, far?, buildings, trees, sources}` | TileManager |
| `weather` | Wetterobjekt | Environment |
| `player:mode` | `'walk' \| 'air' \| 'glide'` | Player |
| `player:jump`, `player:land`, `player:step`, `player:ceiling` | | Player |
| `presence:join`, `presence:leave` | Peer-ID | PresenceHub |
| `journal:changed`, `lanterns:changed` | | Journal, Lanterns |
| `tour:musik` | `{ an, zeit }`: Neben der Tourmusik tritt der Fahrtwind zurück | JourneyMusic |

## Erweiterungspunkte

### Avatare und Multiplayer

Ein Avatar ist ein Zustand: `{ name, cloak, wing, lat, lon, alt, hdg, mode }`.
`AvatarSystem` zeichnet jeden Zustand, den der `PresenceHub` kennt. Der Hub spricht über
**Transporte** mit drei Methoden:

```js
class MeinTransport {
  start(hub) { /* verbinden; bei Empfang: hub.receive(peerId, zustand) oder hub.receive(peerId, null) */ }
  publish(zustand) { /* eigenen Zustand senden (8-mal pro Sekunde, null = nicht in der Welt) */ }
  stop() {}
}
app.presence.addTransport(new MeinTransport());
```

Eingebaut sind `BroadcastTransport` (zwei Tabs desselben Browsers sehen einander sofort; gut zum
Ausprobieren) und `RoomTransport` (alle, die eine eingebettete TERRA-Seite gleichzeitig offen
haben). Für echtes Online-Spiel fehlt nur ein Transport über WebSocket oder WebRTC. Räume ergeben
sich aus der Geografie: Der Server muss nur Zustände an Peers in derselben Gegend weiterreichen
(z. B. gleiche Zoom-10-Kachel). Fremde Zustände werden in `sanitizeState()` geprüft.

Weitere Figuren-Quellen (aufgezeichnete Wege, Bots) liefern einfach Zustände über
`hub.receive(id, zustand)`.

### Persönliche Welten

- **Lichter** (`gameplay/lanterns.js`) sind bereits ortsfeste, gespeicherte Objekte mit Text.
  Dasselbe Muster trägt Fotos, Markierungen oder gebaute Objekte.
- **Speicher** (`core/store.js`) hat vier Methoden (`get`, `set`, `del`, `keys`). Ein Sync-Adapter
  mit derselben Form macht aus lokalen Daten geteilte.
- **Welt-Pakete** (`app/packs/…/pack.json`) liefern Orte komplett mit; `tile-io.js` fragt sie
  zuerst. Dieselbe Stelle kann private Kacheln oder eigene Ebenen liefern.

### Neue Ebenen in der Welt

Eine neue Kartenebene (z. B. Schienen als Geometrie) entsteht in `tile-builder.js` und wird in
`tile-manager.js` zu einem Mesh. Materialien bekommen den gemeinsamen Dunst über
`patchMaterial()` aus `render/atmosphere.js`.

### Andere Datenquellen

`config.js` austauschen. Vektor-Kacheln müssen dem OpenMapTiles-Schema folgen, Höhen dem
Terrarium-Format. Für andere Formate ist `tile-io.js` die einzige Stelle.

## Test-Hilfen

`?q=low|medium|high` erzwingt eine Qualitätsstufe. `__terra.cosmos.goTo('saturn', 4.6e8)` springt im Kosmos.


- `?test` hält die Bildschleife an; `__terra.step(dt)` rechnet ein Bild.
- `?at=47.37,8.54&name=Zürich` startet direkt an einem Ort.
- `?q=low|medium|high` erzwingt eine Qualitätsstufe, `?lang=de|en` die Sprache.
- `?tilejson=…&terrain=…&weather=…&nopacks=1` biegt die Quellen um (z. B. auf einen Testserver).
- `__terra` in der Konsole ist die laufende App (`__terra.player`, `__terra.world`, …).
