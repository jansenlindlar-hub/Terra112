# Die Farbkette

Gerechnet wird überall mit linearem Licht. Eine Farbe wird genau einmal linear gemacht, wenn sie aus einem Bild oder einer Hexzahl kommt, und genau einmal für
den Bildschirm umgerechnet, ganz am Ende. Normalen, Rauheit, Höhen und Masken sind keine Farben und werden nie umgerechnet.

Ob das stimmt, misst `tools/test/farbkette-check.py` am fertigen Bild: Tafeln bekannter Farbe vor der Kamera, auf jedem Weg, den die App benutzt.

## Was hineinkommt

| Quelle | Gespeichert als | Wird linear durch | Gemessene Abweichung (von 255) |
|---|---|---|---|
| Farb- und Leuchtbilder der Bibliothek, Schilder, Plakate (`library.js`, `props.js`, `tile-manager.js`, `jetpack.js`, `lanterns.js`) | sRGB, `colorSpace = SRGBColorSpace` | die Grafikkarte beim Abruf | 1 |
| Stapel der Boden-, Stadt- und Fassadenbilder (`ground-library.js`, `city-library.js`, `facade-library.js`) | sRGB, ebenso | die Grafikkarte beim Abruf | 1 |
| Bäume der Erde (`trees.js`), auch ihr aufgenommenes Fernbild | sRGB | die Grafikkarte, beim Schreiben und beim Lesen | 1 |
| Hexfarben (`new THREE.Color('#…')`, `environment.js`) | sRGB | three.js beim Anlegen | 1 |
| Farben von GENESIS (`evolve/color.js` · `oklch`), Farbklang (`uKl`), alle Farben im Meer | linear, Gleitkomma | – | – |
| Eckenfarben der Arten, Riffe, Bauten | linear, 8 Bit | – | 2 bis 4: 8 Bit sind im Dunkeln grob |
| Bild der Arten für die Ferne (`flora.js`), Boden der besonderen Orte (`orte.js`) | Wurzel, 8 Bit | der Schattierer: Quadrat | 2 |
| Zweigbild (`laub.js`), Karten der Umgebung (`relief.js`), Meeresgrund | Daten | – | – |
| Oberflächen der Bauhütte und der Unterwelt (`bauhuette/stoffe.js`, `unten/vorrat.js`), Bilder an den Wänden unten | sRGB, ohne Vermerk | der Schattierer: Quadrat statt sRGB-Kurve | bis 15 zu hell in den Mitteltönen, siehe unten |
| Normalen, Rauheit, Verdeckung, Höhen, Masken, Lichtkarten, Wellen | Daten, `NoColorSpace` | – | – |

## Was hinausgeht

| | Zwischenbild | Filmkurve | sRGB-Kurve |
|---|---|---|---|
| Stufen `medium`, `high` | linear, 16 Bit je Kanal; Gedächtnis, Spiegelung, Licht und Auge rechnen darauf | `post.js` · `gTon`, einmal | `post.js` · Schlussbild, einmal |
| Stufe `low` | keines | `tonemapping_fragment`, einmal je Stoff | `colorspace_fragment`, einmal je Stoff |

Eigene Schattierer enden mit beiden Bausteinen von three.js. In ein Zwischenbild gezeichnet, tun diese nichts; auf den Bildschirm gezeichnet, rechnen sie um.
Sättigung, Kontrast und Tönung des Farblooks wirken danach im Anzeigeraum. `?roh=1` schaltet sie ab, dazu Überstrahlen, örtliche Anpassung, Vignette und Korn:
So sieht man das Licht, wie es gerechnet ist. Filmkurve und Belichtung bleiben.

## Näherungen

- **Quadrat statt sRGB-Kurve.** `c * c` liegt in den Mitteltönen bis zu 9,5 Stufen über der sRGB-Kurve, nach der Filmkurve gemessen bis zu 15. Dunkle und mittlere
  Steine werden dadurch heller und flacher als ihre Vorlage. Wer es genau will, nimmt `c * (c * (c * 0.305306 + 0.682171) + 0.012523)`: zwei Rechenschritte mehr,
  in den Mitteltönen unter einer Stufe daneben.
- **Farben für CSS** aus linearen Werten (`karte.js`): `v ** 0.4545`. Im fast Schwarzen bis zu 9 Stufen daneben, darüber unter 2; die Karte benutzt nur helle Töne.

## Für neue Stoffe

Farbbild: `colorSpace = SRGBColorSpace` setzen und nichts selbst umrechnen. Eigenes Farbbild in 8 Bit: die Wurzel speichern, im Schattierer quadrieren; linear
gespeichert reichen 8 Bit im Dunkeln nicht. Alles, was keine Farbe ist: `NoColorSpace`, das ist die Vorgabe von three.js.
