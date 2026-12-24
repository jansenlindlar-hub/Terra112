# Avatar: Mensch, Jetpack, Raumanzug

Stand: Ausbau 3. Zuständig für `app/src/avatar/**`, `gameplay/player.js`, `gameplay/camera-rig.js`,
`audio/**`, `ui/hud.js`, `ui/menu.js` (Reiter „Wanderer“), `styles/pilot.css`,
`tools/assets/scripts/avatar-*`, `tools/assets/sources/avatar.json`, `app/assets/library/avatar/**`,
`tools/test/avatar/**`.

## Was es gibt

| | |
|---|---|
| **Menschen** | Die Hauptfigur Lia (Fassung 8): fein gebaut mit MakeHuman, 38 000 Dreiecke, auf demselben Skelett. Dazu vier leichte Figuren (zwei Frauen, zwei Männer) aus der Microsoft-Rocketbox-Bibliothek: 6 700–9 300 Dreiecke. Alle: Biped-Skelett mit 81 Knochen, Farbe/Normale/Rauheit als JPEG. |
| **Bewegung** | Aufgenommene Clips (Stehen, Umsehen, Schlendern, Gehen, schnelles Gehen, Traben, Laufen, Sprinten) – nach Tempo überblendet, der Takt folgt dem zurückgelegten Weg. Dazu erzeugte Haltungen für alles in der Luft. |
| **Jetpack** | Erzeugtes Gerät, an jede Figur angepasst: Carbonplatte, Tank, zwei Turbinen, Gurtzeug, das sich mit der Kleidung verformt. Flammen, Staub, Lichtschein, Klang. |
| **Raumanzug** | NASA-Modell des Shuttle-Außenbordanzugs (EMU) mit Manövriereinheit; Gold-Visier, Kaltgas-Stöße aus 24 Düsen. |
| **Flug** | Loslassen = schweben, Höhenleiste = steigen/sinken, Stick = fliegen, Stick am Anschlag = Nachbrenner; weiches Aufsetzen von selbst. |

## Die Schnittstelle (verbindlich)

```js
import { createAvatar } from './avatar/index.js';

const avatar = await createAvatar({ suit: 'earth' | 'space', scene: 'world' | 'cosmos', look, quality });
scene.add(avatar.root);          // +Y oben, +Z vorn, 1 Einheit = 1 m; Ursprung: Füße ('earth') / Körpermitte ('space')
avatar.update(dt, { mode, speed, vertical, thrust, turn, night });
avatar.setLook({ figure: 'human-m1', cloak: '#3f7fbf' });
avatar.dispose();
avatar.height;                   // 1,72–1,81 m je Figur; Raumanzug 2,0 m (mit Tornister)
```

`state`:

| Feld | Bedeutung |
|---|---|
| `mode` | `'idle' \| 'walk' \| 'run' \| 'air' \| 'jet' \| 'space'`. Am Boden entscheidet ohnehin das Tempo über die Gangart; `'glide'` (der Name des Flugzustands im `Player`) gilt als `'jet'`. |
| `speed` | m/s – am Boden und im Flug waagrecht |
| `vertical` | m/s, Steigen positiv |
| `thrust` | `0…1` oder `{x, y, z}` in Körperachsen (Richtung der Beschleunigung). Fehlt der Wert, schätzt die Erdfigur den Schub aus Steigen und Beschleunigung. Im Raumanzug zünden die Düsen, deren Strahl der Beschleunigung entgegen zeigt. |
| `turn` | rad/s, **positiv = Rechtskurve** (wie ein wachsender Kompasskurs) |
| `night` | `0…1` – Positionslichter, Brustlampe, Helmlampen, etwas Eigenlicht |
| `agl` *(optional)* | Höhe der Füße über dem Boden in m. Nur damit gibt es Staub, Lichtschein am Boden und die Landehaltung. |
| `landing` *(optional)* | `true`, solange gelandet werden soll |

Zusätze, die nichts brechen: `createAvatarNow(…)` liefert dieselbe Figur sofort (`.ready` meldet das
Laden), `remote: true` wählt leichtere Texturen, `jetpack: false` lässt das Gerät weg,
`lazy: true` lädt erst bei `start()`. Der Raumanzug kennt `setEnvironment(texture)` für das Visier.

`scene: 'world'` → alle Materialien tragen den Dunst der Welt (`patchMaterial`).
`scene: 'cosmos'` → gewöhnliche `MeshStandardMaterial`; das Visier spiegelt `scene.environment`.
Hat die Szene keine Umgebung, spiegelt es einen erzeugten Sternenraum mit Sonne (das ist dann
**kein** Abbild der wirklichen Umgebung – wer es echt will, setzt `scene.environment` oder
`setEnvironment`).

**Sofort da.** `createAvatarNow` stellt zuerst eine schlichte Ersatzfigur hin (ein Pilot aus
Grundkörpern, `mannequin.js`; derselbe Animator bewegt sie) und tauscht sie gegen den Menschen,
sobald Modell und Farbtexturen geladen sind. Fehlt die Bibliothek, bleibt die Ersatzfigur – auf
jeder Stufe. Im Raumanzug ist der Ersatz ein Astronaut aus Grundkörpern.

## Dateien

```
app/src/avatar/
  index.js       createAvatar – setzt Figur, Jetpack, Gurtzeug, Bodeneffekte zusammen
  figures.js     Figurenliste, Akzentfarben, Aussehen prüfen (normalizeLook)
  human.js       Modell laden, Materialien je Szene/Stufe, Instanzen (geteilte Geometrie), Lidschlag
  motion.js      Clips lesen und mischen; Rig; erzeugte Haltungen; Animator
  fit.js         Rumpf vermessen, Kapuze flachdrücken, Gurtzeug als Skinned-Mesh bauen
  jetpack.js     Geometrie des Geräts, Material, Flammen, Staub, Lichtschein, Leuchtpunkt
  spacesuit.js   Raumanzug: Materialien, Visier-Umgebung, Kaltgas-Düsen
  mannequin.js   Ersatzfigur
  avatars.js     AvatarSystem: eigene Figur + fremde (Presence)
  model.js       nur noch Brücke für alte Importe (DEFAULT_LOOK, CLOAK_COLORS)
app/src/audio/jet.js            Triebwerksklang
app/src/gameplay/player.js      Bewegung und Flug
app/src/gameplay/camera-rig.js  Kamera
tools/assets/scripts/avatar-lib.mjs     Helfer (TGA lesen, GLB schreiben, Originale holen)
tools/assets/scripts/avatar-build.mjs   Rocketbox: FBX/TGA → GLB/PNG, Bewegungs-GLB
tools/assets/scripts/avatar-suit.mjs    NASA-EMU → Rollen-GLB (22 500 / 9 800 Dreiecke)
tools/assets/scripts/avatar-thumbs.py   Vorschaubilder fürs Menü
tools/test/avatar/                      Figurenbühne, Modell-Betrachter, Szenarien
```

## Menschen: Herkunft und Weg in die Bibliothek

Quelle: [microsoft/Microsoft-Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT
(© 2020 Microsoft), fester Commit `0943055`. Es sind erfundene Figuren eines Studios, keine
Abbilder wirklicher Personen. Verwendet:

| Bibliothek | Rocketbox | im Menü |
|---|---|---|
| `human-f1` | `Adults/Female_Adult_04` – Lederjacke mit Kapuze, Cargohose, Stiefel | Mara |
| `human-f3` | MakeHuman (kein Rocketbox-Modell, siehe unten) – kurzes Top, Jeans-Shorts, Turnschuhe, langes Haar | Lia |
| `human-m1` | `Adults/Male_Adult_05` – Outdoor-Weste | Henrik |
| `human-f2` | `Adults/Female_Adult_07` – Jacke mit Gürtel, Jeans | Elif |
| `human-m2` | `Adults/Male_Adult_12` – Jeansjacke (Haar in der Kopftextur) | Samir |

Die Namen im Menü sind frei gewählt. Auf Logos geprüft wurden die Körpertexturen aller vier; eine
fünfte Figur (`Male_Adult_04`) blieb draußen, weil ihre Turnschuhe an eine Marke erinnern.

```bash
node tools/assets/scripts/avatar-build.mjs      # holt FBX + TGA (≈ 90 MB je Figur, einmal), schreibt in tools/assets/.cache/avatar-build/
PORT=8773 python3 tools/test/server.py 8773 "$PWD" &   # nur für die Vorschaubilder
PORT=8773 python3 tools/assets/scripts/avatar-thumbs.py
node tools/assets/fetch.mjs avatar              # JPEG in Zielgröße → app/assets/library/avatar/
```

`avatar-build.mjs` liest das FBX mit dem three.js-FBXLoader unter Node und schreibt ein eigenes GLB:
Meter, +Y oben, +Z vorn (die Blickrichtung wird an der Nase abgelesen), Sohlen auf y = 0, Punkte
verschweißt, Gewichte auf 8 Bit, **keine** eingebetteten Texturen. Geprüft: Mit dem GLTFLoader
geladen und in Ruhe geskinnt weicht kein Punkt mehr als 5 µm von der gebackenen Lage ab.

Texturen: TGA 2048² → JPEG 1024² (Körper/Kopf Farbe, Körper Normale), 512² (Kopf Normale, Rauheit),
dazu 512²-Farben (`…-s`) für fremde Figuren und Stufe „low“. Das Glanzbild der Originale wird zu
Rauheit umgerechnet (Wurzel-Kennlinie; das ist eine Näherung, keine Messung). Haar: Farbe über den
Rand aufgefüllt, Deckkraft als eigenes Bild. Normalen: Grün zeigt im Bild nach oben (aus dem
Vergleich mit den Helligkeitsverläufen der Farbtextur geschlossen, nicht dokumentiert) – mit
UV-Ursprung oben links heißt das `normalScale.y = −1`.

## Lia (human-f3): gebaut mit MakeHuman, auf dasselbe Skelett gesetzt (Fassung 8)

Die Rocketbox-Figuren sind leicht, aber grob (rund 9 000 Dreiecke, 1024er-Texturen). Lia ist feiner gebaut
(38 000 Dreiecke, Haut und Kleidung 2048 × 2048) und trotzdem eine Figur wie die anderen:

- **Herkunft.** Grundnetz, Formregler, Haut, Haar und Kleidung stammen aus MakeHuman und den Paketen der MakeHuman
  Community (CC0 und CC BY, je Teil im Manifest unter `meta.parts`). Zusammengesetzt mit MPFB2 in Blender, ohne
  Bildschirm. Die Figur ist erfunden und erwachsen.
- **Skelett.** `tools/assets/scripts/avatar-mh/rerig.py` hängt die Gewichte der 163 MakeHuman-Knochen auf die 81
  Biped-Knochen um (Wirbel, Glieder, Finger, Augen, Oberlider; alles Übrige im Gesicht an den Kopf). Die Gelenke rücken
  an die Stellen der neuen Figur; Namen, Reihenfolge und lokale Achsen bleiben die des Biped. Wo die Bind-Pose anders
  steht, gleicht eine Drehung je Knochen das aus: Arme und Beine über die kürzeste Drehung, Hände über die ganze Lage
  (Richtung zum Mittelfinger und Querachse), Füße nur um die Hochachse – die Sohle bleibt flach. Rumpf, Hals und Kopf
  bleiben unverändert, damit die Figur aufrecht steht, wenn das Biped aufrecht steht.
- **Material-Plätze.** `head` = die ganze Haut, `body` = Kleidung, Schuhe und Augen in einem Atlas (mit Rauheits- und
  Normalenkarte), `hair` = Haar und Wimpern mit eigenem Deckkraftbild. Die Brauen sind in die Haut gemalt – als
  ausgestanzte Flächen wirkten sie hart.
- **Verdeckte Haut.** Haut unter der Kleidung ist aus dem Netz entfernt, die Hauttextur enthält nur sichtbare Partien.
- **Angaben im Modell** (`extras.terra`): `skin: 'head'` (das Haar zählt dann nicht zum Rumpf, wenn das Jetpack
  angepasst wird – `fit.js`), `blink: [abwärts, nach vorn, Ruhestellung]` für den Weg des Oberlids (`human.js`).
- **Liste.** `figures.js`: `lead: true` stellt sie im Menü nach vorn, `crowd: false` hält sie aus den Passanten heraus.

Neu bauen oder eine Variante anlegen: `tools/assets/scripts/avatar-mh/README.md`.

## Nova (human-f4): nach Vorlage gebaut, Kleidung als Schalen (Fassung 9)

Nova ist die Hauptfigur seit Fassung 9 (`DEFAULT_LOOK.figure`, in `figures.js` mit `lead: 2`, nicht in der Menge). Der
Körper stammt aus MakeHuman (CC0-Teile), alles Übrige wird gerechnet – der Weg steht in
`tools/assets/scripts/avatar-mh/fig/README.md`.

**Wie die Kleidung entsteht.** Das einmal verfeinerte Körpernetz wird entlang der Nulllinien von Skalarfeldern geschnitten
(Saum = Feldwert 0; neue Punkte entstehen genau auf der Linie, Gewichte und UV werden mitinterpoliert). Jede Fläche gehört
danach zu einem Bereich (Haut, Top, Leggings, Gürtel, Knieschoner, Handschuh, Stulpe, Halsband, Kappe, Kopfhaar); jeder
Bereich wird entlang der Normalen um seine Stoffdicke nach außen gesetzt und bekommt an den Stufen einen Rand. Weil die
Schalen die Gewichte der Haut tragen, verformen sie sich in jeder Aufnahme wie der Körper.

**Wie die Texturen entstehen.** Ein kleiner C-Rasterer schreibt für jeden Bildpunkt der Textur die 3D-Lage, die Normale
und die Feldwerte. Gemalt wird in diesen Größen: Tarnmuster als geschwelltes 3D-Rauschen, Paspeln als Abstand zu Linien,
Tattoos mit cairo gezeichnet und über Gliedmaßen-Koordinaten gelegt, Gebrauchsspuren als Rauschen und als kleine Risse
(`rips_legs` in `nova.json`). Der Kopf wird zylindrisch neu abgewickelt (0,18 mm je Bildpunkt vorn).

**Material-Plätze.** `body` (Haut, Kleidung, Kappe), `head`, `hair` (Karten mit Deckkraft-Bild), `gear` (Stiefel, Augen,
Schnalle, Schmuck, Schirm) und neu `glass`: die Brille, ein durchscheinendes Material mit eigenem Deckkraft-Bild
(Fassung deckend, Gläser getönt), ohne Schatten, nach den übrigen Teilen gezeichnet. `human.js` behandelt `gear` und
`glass` als freiwillige Plätze; `extras.terra` im Modell nennt `orm` (Plätze mit Rauheit/Metall-Bild), `hairRough`,
`hairEnv`, `hairNormal`, `harness` (Gurte des Jetpacks: bei Nova ohne Bauch- und Brustgurt) und `blink`.

**Schalter.** `look.shades` (Menü „Aussehen“ → Sonnenbrille) blendet den Platz `glass` aus; Figuren ohne Brille ignorieren
ihn.

**Zwei Modelle.** `model.glb` (rund 128 000 Dreiecke, Texturen bis 2048²) und `model-lite.glb` (rund 42 000, ohne
Verfeinerung, weniger Haarkarten) mit den kleinen Texturen `*-s`. `index.js` nimmt das leichte Modell auf der niedrigen
Stufe und für fremde Figuren (`loadFigure(id, lite)`).

**Grenzen.** Starres Haar, gemalte Risse, Kappe folgt der Kopfform (kein eigener Schnitt), Gesicht ohne Mimik außer dem
Lidschlag. Die Figur ist erfunden und erwachsen und bildet keine echte Person ab.

## Bewegung

**Clips** (Rocketbox `Assets/Animations`, MIT; je Skelett Frau/Mann ein GLB mit neun Clips, 150–160 KB):
`idle_neutral_01`, `idle_breathe_01`, `idle_look_around_01`, `walk_stroll_01`, `walk_neutral_02`,
`walk_fast_01`, `run_slow_01`, `run_neutral_01`, `run_fast_01`. Das Skript tastet sie auf 15 bzw.
30 Bilder/s ab, rechnet den Vorwärtsweg heraus (Tempo und Schrittlänge stehen in `extras`) und dreht
jeden Gang-Zyklus so, dass Bild 0 der Auftritt des linken Fußes ist. `motion.js` liest das GLB
direkt (festes eigenes Format) und mischt zwei benachbarte Gangarten nach Tempo; die Phase läuft mit
`Tempo / Schrittlänge`.

Gemessen (`tools/test/avatar/s_slide.py`, Figur `human-f1`): Der aufgesetzte Fuß bewegt sich
gegenüber dem Boden mit 2–7 % des Tempos (0,01 m/s bei 0,5 m/s bis 0,2 m/s bei 7 m/s). Der Player
hält sich dafür an menschliche Geschwindigkeiten: Gehen bis 1,9 m/s, Laufen bis 5,6 m/s, Sprint
7 m/s (vorher 2,6 / 7,8 / 10,1 m/s).

**Erzeugt** (keine Aufnahmen, von Hand gesetzte Gelenkwinkel gegen eine Ruhestellung): Schweben,
Vorwärtsflug, Steigen, Sinken, Landeanflug, Fallen, Hocke beim Aufsetzen/Abstoß, Schwerelosigkeit;
dazu Atmen, Kopf in die Kurve, Beine, die der Beschleunigung nachhängen (gedämpfte Feder),
Lidschlag und kleine Blicksprünge über die Gesichtsknochen. Die Neigung des ganzen Körpers im Flug
(bis ~64° nach vorn, bis ~43° in die Kurve) liegt auf einer Gruppe um die Hüfte.

**Schräger Boden** (nur eigene Figur, nur auf Gelände): Das `AvatarSystem` fragt die Geländehöhe unter
beiden Füßen und die Steigung voraus ab; die Hüfte folgt dem tieferen Fuß, das andere Bein beugt
sich, die Füße legen sich an die Steigung. Das ist kein volles IK – der Fuß bleibt unter der Hüfte.

Nicht gemacht: Haare und Kleidung schwingen nicht nach; kein Drehen auf der Stelle mit Schritten.

## Passanten

```js
import { createPedestrian } from './avatar/index.js';
const p = createPedestrian({ quality, figure: 'human-f2' });   // ohne figure: reihum
scene.add(p.root); p.update(dt, { speed: 1.3, turn: 0, night });
```

Dieselben vier Menschen, so leicht wie möglich: Farbe 512, kein Jetpack, kein Schatten, kein
Gesicht – drei Zeichenaufrufe und rund 0,07 ms Bewegung je Figur und Bild (auf der Prüfmaschine).
Unsichtbar, bis das Modell geladen ist; ohne Bibliothek gibt es keine Passanten. Gebaut und auf der
Bühne aufgestellt, aber von keinem anderen Teil der App benutzt.

## Jetpack

Rein erzeugt (`jetpack.js`), keine Bibliothek. `fit.js` vermisst dafür jede Figur einmal: Strahlen
durch das Dreiecksnetz finden den Rücken, Schnitte durch Taille, Brust und Schulter die Umrisse.
Daraus entstehen die Lage der Rückenplatte, die Dicke des Lendenpolsters und das **Gurtzeug**: zwei
Schultergurte, Brustgurt, Hüftgurt mit Schnallen als eigenes Skinned-Mesh – jeder Gurtpunkt
übernimmt die Knochengewichte des nächsten Körperpunkts und verformt sich wie die Kleidung darunter.
Was hinter die Platte ragt (die Kapuze von `human-f1`), wird in einer Kopie der Geometrie
flachgedrückt.

Das Gerät hängt starr am oberen Rücken (`Bip01_Spine2`), ist **ein** Stück mit **einem** Material
(Rauheit, Metall, Lack, Carbon stehen je Punkt in `aSurf`) und kostet einen Zeichenaufruf plus einen
für alles Leuchtende.

Effekte: je Düse zwei Flammenkegel mit Rauschen im Shader (Länge und Helligkeit nach Schub,
Stoßrauten im Kern), glühendes Düseninneres, Lichthof; unter 6,5 m Höhe Staub (110–200 Teilchen je
nach Stufe); nachts Lichtschein unter den Flammen und der Kreis einer Brustlampe; aus der Ferne
ein Leuchtpunkt, damit die Figur hoch oben zu finden bleibt (am Tag ab 45 m Kameraabstand, nachts
schon ab 22 m – dann ist sie selbst dunkel). Positionslichter links rot, rechts grün.

Das Gerät ist eine Erfindung: Es gibt kein Jetpack, das so klein so lange fliegt. Maße, Schub und
Verbrauch sind nicht gerechnet.

**Klang** (`audio/jet.js`, WebAudio, ohne Aufnahmen): Grollen, Fauchen, zwei Turbinentöne und ein
Wummern, alle nach Schub; beim Zünden ein kurzer Stoß, beim Aufsetzen ein dumpfer Schlag. Hängt am
Hauptregler der Klanglandschaft und schweigt mit der Ton-Einstellung. **Nicht angehört** – die
Prüfumgebung hat keinen Ton. Stattdessen offline gerechnet und vermessen (`s_sound.py`,
`OfflineAudioContext`): ohne Schub still; Pegel (RMS) 0,023 / 0,043 / 0,065 / 0,085 bei Schub
0,15 / 0,45 / 0,75 / 1; Spitze höchstens 0,38 (übersteuert nicht); Nulldurchgänge je Sekunde
676 → 1804 (wird mit dem Schub heller). Das sagt, dass der Klang da ist und dem Schub folgt –
nicht, ob er gut klingt.

## Flug (`gameplay/player.js`, `camera-rig.js`)

Zustände und Ereignisse heißen wie bisher: `walk`, `air`, `glide` (= Flug mit Jetpack);
`player:mode`, `player:jump`, `player:land`, `player:step`, `player:ceiling` (bei `ORBIT_ALTITUDE`,
unverändert). Die Felder von `input.consume()` sind unverändert. Neu:

- `player.thrust` (0…1) und das Ereignis **`player:jet`** (Schub; nur bei spürbarer Änderung) –
  darauf hört die Klanglandschaft. `player.boost`: Nachbrenner (Stick am Anschlag bzw. Umschalt,
  +30 % Tempo).
- Tempo wie bisher mit der Höhe: 9 m/s am Boden, 15 m/s in 50 m, 105 m/s (377 km/h) in 800 m,
  höchstens 180 m/s.
- Sinken wird zum Boden hin von selbst langsamer (höchstens 1,1 m/s + 0,85 · Höhe): Man setzt mit
  rund 1 m/s auf, egal wie die Leiste steht. Der runde Knopf landet wie bisher von selbst.
- Im Schweben atmet die Höhe um ein paar Zentimeter.
- Ein Bild ohne Zeitschritt (`step(0)`) bewegt nichts mehr (vorher wurde das Tempo zu NaN).
- Schiebt die Kollision die Figur aus einer Wand (Gebäude lädt nach, Ankunft in einem Haus), zählt
  das nicht mehr als Tempo und Strecke – vorher lief die Figur danach eine halbe Sekunde auf der Stelle.

Kamera: Schräglage in der Kurve (bis 7°), die Figur zieht beim Beschleunigen bis ~16 % des
Kameraabstands voraus, der Blickwinkel weitet sich mit dem Tempo um bis zu 9° (Nachbrenner +2,5°).
**Abstand in der Höhe:** Bisher wuchs er ohne Grenze (`zoom · (1 + Höhe/42)`: in 800 m 150 m, die
Figur ein Punkt). Jetzt läuft er aus (`zoom · (1 + (Höhe/42) / (1 + Höhe/400))`: in 800 m 55 m, ganz
herangezoomt 19 m; bis zu den Dächern praktisch wie vorher) – `rig.range`. Der alte Wert bleibt als
`rig.distance` („Blickweite“) erhalten, weil `app.js` daraus Schattenbereich und Nahebene ableitet;
daran ändert sich also nichts.
**Ich-Perspektive:** am nächsten Zoom weiter hineinziehen → Blick aus Augenhöhe der Figur (sie selbst
wird dann nicht gezeichnet, wirft also auch keinen Schatten); hinauszoomen führt zurück.

## Raumanzug

Quelle: [nasa/NASA-3D-Resources](https://github.com/nasa/NASA-3D-Resources), „Extravehicular
Mobility Unit“, gemeinfrei, fester Commit `11ebb4e`. `avatar-suit.mjs` packt Draco aus, wirft
doppelte und unsichtbare Teile weg, **entfernt alle Texturen** (Flagge, Missionsabzeichen,
Beschriftung – die Flächen bleiben als blanker Stoff), fasst zu acht Rollen zusammen und vereinfacht
von 343 000 auf 22 522 (bzw. 9 797 für „low“) Dreiecke. Braucht `@gltf-transform/*`, `draco3dgltf`,
`meshoptimizer` (nur zum Bauen).

Das Modell ist **starr**: keine Gelenke. Zu sehen sind die Lage im Raum (träge, leicht pendelnd)
und die Düsen. Stoff bekommt eine Webstruktur aus Rauschen im Objektraum (das Modell hat keine
brauchbaren Texturkoordinaten), die Kennstreifen tragen die Akzentfarbe, die Helmlampen gehen mit
`night` an. Kaltgas ist im Vakuum fast unsichtbar – die Stöße sind zur Lesbarkeit heller als echt.

## Stufen

| | low | medium | high |
|---|---|---|---|
| Material | Lambert | PBR | PBR |
| Mensch | Farbe 512 | Farbe 1024, Normale, Rauheit | wie medium, Anisotropie 8 |
| Schatten der Figur | weicher Fleck | Schattenkarte | Schattenkarte |
| Haarkanten | hart (alphaTest) | Alpha-to-Coverage | Alpha-to-Coverage |
| Staub | – | 110 Teilchen | 200 Teilchen |
| Raumanzug | 9 797 Dreiecke, Visier mit einfacher Spiegelung | 22 522, Webstruktur | wie medium |
| fremde Figuren | wie eigene | Farbe 512, ohne Normale, ohne Staub | wie medium |

Gemessen in der Gasse am Rathaus Zürich (`rings=1,0`, Kamera hinter der Figur, ein Bild ohne
Nachbearbeitung, mit Schattendurchgang):

| | vorher (Kegelfigur) | nachher | davon Figur |
|---|---|---|---|
| medium | 59 Aufrufe, 1 153 624 Dreiecke | 55 Aufrufe, 1 184 302 Dreiecke | 16 Aufrufe, 30 956 (15 500 je Durchgang) |
| high | 65 / 1 369 876 | 61 / 1 398 874 | 16 / 30 956 |
| low | 40 / 431 452 | 40 / 447 652 | 11 / 16 464 |

Die Figur wurde dabei mit auslaufenden Triebwerken gemessen (Flammen und Lichthöfe: 4 Aufrufe,
1 124 Dreiecke). Steht sie mit abgeschaltetem Gerät, sind es auf `medium` und `high` 11 Aufrufe und
29 832 Dreiecke (beide Durchgänge zusammen), auf `low` 8 Aufrufe und 15 356 Dreiecke.

Bibliothek `avatar`: 7 Einträge, 5,3 MB (vier Figuren je ≈ 1,1 MB, Bewegungen 0,3 MB, Raumanzug 0,8 MB).

## Prüfen

```bash
PORT=8773 python3 tools/test/server.py 8773 "$PWD" &          # Projekt ausliefern (App unter /app/)
PORT=8773 python3 tools/test/t.py tools/test/avatar/s_human.py    # Bühne: Figur allein (Sekunden)
PORT=8773 python3 tools/test/t.py tools/test/avatar/s_poses.py    #   Haltungen im Flug
PORT=8773 python3 tools/test/t.py tools/test/avatar/s_pack.py     #   Jetpack, Gurte, Flammen
PORT=8773 python3 tools/test/t.py tools/test/avatar/s_space.py    #   Raumanzug
PORT=8773 python3 tools/test/t.py tools/test/avatar/s_slide.py    #   Fußhaftung (Zahlen)
PORT=8773 python3 tools/test/t.py tools/test/avatar/s_sound.py    #   Triebwerksklang (Pegel, Helligkeit)
Q=medium PORT=8773 python3 tools/test/t.py tools/test/avatar/w_tour.py   # Welt: alle Pflicht-Ansichten (Minuten)
```

`stage.html` zeigt eine Figur aus `createAvatar` allein (Parameter im Kopf der Datei), `view.html`
ein beliebiges GLB. Bilder landen in `$SHOTS`.

Der Rundgang sucht sich zuerst eine freie, gerade Strecke (`find_open()` in `world_common.py`) und
stellt die Figur dorthin. Wer sie mit `place(x, z, …)` an eine feste Stelle setzt, landet in der
Altstadt leicht in einer Wand: Die Kollision schiebt sie hinaus, und das Bild zeigt nicht, was es
zeigen soll. `go(cam, …)` lässt sie geradeaus laufen, während die Kamera von der Seite schaut.

`tools/test/avatar/wrapped.py` liefert die GLB-Dateien im Flug als PNG verpackt aus (wie die
eingebettete Vorschau) und prüft, dass Mensch und Raumanzug trotzdem laden.

**Nicht geprüft:** echte Telefone (Bildrate, Touch-Gefühl des Flugs), Safari, der Klang mit den
Ohren (nur vermessen), das Laden über ein echtes Netz, mehrere echte Mitspieler (nur zwei
nachgestellte über `presence.receive`).
