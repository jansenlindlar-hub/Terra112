# Das Meer von GENESIS

Wie das Wasser aussieht, was darin lebt, wie man hineinkommt und was andere Teile der App davon benutzen können. Alles entsteht aus Formeln und aus den
Arten, die GENESIS erfunden hat; gespeichert wird nichts, geladen auch nicht.

## Hinein und hinaus

Überall, an jeder Stelle eines Ufers. `gameplay/player.js` kennt vier Lagen: an Land, watend, schwimmend, tauchend. Aus dem Waten wird Schwimmen, wenn das
Wasser die Brust erreicht; auch an Kaimauern und Klippen kommt man heraus, weil die Figur dort hinaufgezogen wird, statt anzustoßen. Der große Knopf heißt am und
auf dem Wasser „Tauchen“, darunter „Auftauchen“; wohin man taucht, folgt dem Blick.

| | |
|---|---|
| `place.wasser(x, z)` | `{ spiegel, grund, art, id? }` oder `null`; art: `meer`, `see`, `teich`, `becken`, `brunnen` |
| `place.gewaesser` | Liste `{ x, z, r, spiegel?, tief?, art?, id? }`: Teiche und Seen auf Wunsch, setzen oder anhängen |
| `player.tauche(weit)`, `player.auftauchen()`, `player.tauchbar`, `player.tauchgrund(weit)` | auf Zuruf hinein und heraus; gibt es hier Wasser, in das man tauchen kann? |
| Ereignisse `player:platsch` (0 … 1), `player:dive`, `player:mode` | Wucht des Eintauchens, unter Wasser ja oder nein, Lage |

`tools/test/wasser.test.mjs` schickt einen Probeschwimmer an Hunderte zufälliger Stellen, `tools/test/wasser-erde.py` dasselbe im Zürich-Paket.

## Der Grund

`meer/grund.js` formt aus der Tiefe, die das Land dort hätte, einen Schelf mit Riffen, Rinnen und Dünen und dahinter einen Abbruch. Über Wasser und an der
Uferlinie bleibt jede Höhe, wie sie ist. Gelände, Kollision, Bewuchs, Worker und Tests fragen dieselben Funktionen; `leben()` sagt, was wo wächst. In der Nähe liegt
beides als Karte bereit (`relief.js` · `tTiefe`, 192 × 192 Felder zu 6 m), weiter weg rechnet die Grafikkarte selbst (`SCHELF_GLSL`, `BEWUCHS_GLSL`),
ebenso in den rund drei Sekunden, die die Karte nach einem Sprung an einen anderen Ort braucht. Zwillinge auf beiden Seiten vergleicht `tools/test/meer.test.mjs`.
Hält das Wesen am Grund still, nimmt seine Haut dieselben Farben an (`avatar/umschau.js`). Ist das Wasser kaum tiefer, als es
selbst hoch ist, legt es sich hin, statt durch den Spiegel zu ragen (`avatar/wesen_bewegung.js` · `flach`, aus `state.tauch`, der wahren Tiefe seiner Füße).

## Das Wasser

Von oben ist es bis 128 m durchsichtig: `wasser.js` zeichnet dort nur Glanz, Wellen und Schaum, und jeder Stoff unter dem Spiegel rechnet sich selbst die Farbe aus,
in der man ihn durch das Wasser sieht (`atmosphere.js` · `SEE_GLSL`, `uSee`). Dahinter malt die Fläche den Grund mit denselben Formeln, um die Tiefe versetzt,
damit nichts springt. Von unten gilt `terraWater`: Licht verliert mit der Tiefe erst Rot, dann Grün; dazu Streulicht, Lichtbahnen, das Lichtnetz auf flachen,
besonnten Flächen (an Wänden nur ein Sechstel davon) und der helle Kreis des Himmels in der Oberfläche (`world/dive.js`). Was selbst leuchtet, behält sein Licht.

Nasser Sand, Gischt und Schaum am Ufer kommen aus `render/nass.js`; `nassWelle()` ist die Welle, der Sand, Spülsaum und nasse Mauern gemeinsam folgen.

## Die Strömung

Eine für alles (`render/stroemung.js`): eine Dünung, die oben kräftig ist und in der Tiefe nachlässt, und ein Zug, der sich über Minuten dreht.

- Prozessor: `stroemung(x, z, t)` → `[vx, vz]` in m/s, auch `place.meer.stroemung(x, z)`; `duenung(x, y, z, out)` → Versatz in m.
- Schattierer: `STROM_GLSL` mit `terraStroemung(p)` und `terraDuenung(p)`.

## Was dort lebt

`meer/index.js` setzt in Feldern von 16 m Riffstöcke, Gärten aus Korallen, Schwämmen und Anemonen, Tang, Seegras und Leuchtgärten; jede Sorte ist ein
Zeichenbefehl, nah genau, dann grob, dann nur noch ein bunter Stein. Die Netze baut ein eigener Faden (`werk.js`) aus der Startzahl der Welt, ihrem Farbklang und den
Meeresarten von GENESIS; ohne Worker baut der Hauptfaden je Bild eines. `tiere.js` lässt bis zu sieben Schwärme ziehen, deren Fische einzeln ausweichen, dazu
Rochen, Schildkröten, Wale, Quallen und die Riesen, die GENESIS für die Tiefe erfunden hat.

`orte.js` sucht Riffe, Tangwälder, Felsbögen, Grotten, Wracks, versunkene Hallen, Leuchtgründe und Walgründe: `place.meer.orte` als Liste
`{ id, art, name, namen: { de, en }, x, z, tiefe, y, seed, dreh }`, rings um die Ankunft dicht, weiter draußen mit dem Reichtum der Welt mehr. Kennungen bleiben gleich,
solange das Land dasselbe ist. `place.meer.ziel(ort)` ist die Stelle, an der dort etwas zu finden sein könnte; sie ist immer erreichbar.

## Von außen stellbar

| | |
|---|---|
| `place.meer.leid` | `[{ x, z, r, krank: 0…1, truebe: 0…1 }]`, höchstens vier. `krank` bleicht Korallen vom Rand her und überzieht sie mit Algen, Schwärme werden klein; `truebe` legt eine Süßwasserlinse unter die Oberfläche, grünlich an der Quelle, mit Schlieren an der Grenze (`render/leid.js`). `krank(x, z)` von dort sagt den Zustand einer Stelle |
| `place.meer.frei` | `[{ x, z, r }]`: Bauplätze und Wege am Grund. Dort wächst nichts, und kein Ort des Meeres steht darin (`meer/lichtung.js`) |

Beides wirkt, sobald man es setzt oder etwas darin ändert.

## Was es kostet

Gemessen mit 390 × 844 Punkten auf „Ausgewogen“, Chrome mit Software-Grafik; Bildraten sagen dort nichts, Zeichenbefehle und Dreiecke schon.

| | |
|---|---|
| Netze aller Sorten | 41 700 Dreiecke, 1 MB, im eigenen Faden gebaut |
| Prozessor je Bild | 0,15 bis 0,3 ms, davon das meiste für die Fische |
| Suche der Orte | rund 190 ms im Ganzen, in Portionen unter 1 ms nach dem Betreten |
| Grafikspeicher zusätzlich | Karte des Grunds 0,3 statt 0,07 MB, Zweigbild 1,4 MB |
| Wenn Leistung fehlt | nehmen zuerst Sicht und Zahl in der Ferne ab (`engine.weitblick`), nicht das, was vor einem liegt |
