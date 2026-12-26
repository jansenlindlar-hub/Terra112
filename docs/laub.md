# Laub, Nadeln und Blüten

Wie Pflanzen aus der Nähe und aus der Ferne aussehen. Es gilt für jede Art, die GENESIS erfindet, für die Haine und für Bäume, die eine erschaffene Welt streut.
Keine Bilddatei, keine Sonderfälle für einzelne Arten.

## Was ein Blatt ist und was ein Zweig

Das Erbgut sagt, wo ein Blatt sitzt, wohin es zeigt, wie lang, breit, spitz und gezähnt es ist. `evolve/domains/blatt.js` · `deute` macht daraus eine von drei Sorten:

| Sorte | Wann | Was der Bildpunkt rechnet (`features/genesis/laub.js`) |
|---|---|---|
| Blütenblatt | im Erbgut als Blüte gekennzeichnet | runder Umriss, am Grund satt und dunkler, Adern im Fächer, bei manchen Arten Tupfen, heller dünner Saum |
| Spreite | nicht länger als eine Hand (`handlang`: 0,43 m am Boden, 0,17 m am Baum) oder nur wenige davon | Mittelrippe, Seitenadern als Relief, Zähne, zwei Seiten: eine in der Sonne, durch die andere scheint sie |
| Zweig | länger als eine Hand und viele davon (ab 28, unter vier Meter Höhe ab 60) | Bild eines Zweigs mit vielen kleinen Blättern oder Nadeln; jedes Blatt darin mit eigener Helligkeit, Farbhauch und Neigung |

Jede Ecke trägt dafür vier Zahlen (`aBlatt`): Stelle längs, Stelle quer, Sorte und Kante, Spitze und Zufall. Ein Blatt ist ein einlagiger Streifen, der seinen Umriss
überall knapp umschließt (`huelle`). Das Urteil von GENESIS sieht davon nichts: Es bekommt weiter die einfachen Vielecke aus `form.js`, bitgleich zu vorher
(Prüfsumme in `tools/test/laub.test.mjs`).

## Das Bild der Zweige

`laubbild` malt es beim Betreten der Welt einmal auf der Grafikkarte: rund 9 000 kleine Rechtecke, 2048 × 1280 Punkte, mit Verkleinerungen 14 MB (einfache Stufe 3,5 MB; vorher
1,4 MB). Unten acht Zweige: oval, rund, Tanne, Blütendolden, schmal, Nadeltrieb, gelappt, Farn. Darüber acht ganze Äste mit denselben Blättern im halben Maß. Farbe bringt die
Pflanze mit; im Bild stehen Helligkeit, eine Zufallszahl je Blatt, wie dünn es ist und wo Luft ist. Die Kacheln sind auf dieselbe mittlere Helligkeit gebracht (`GLEICH`).

## Kronen

- **Nah** (`haine.js` · `zweige`): Zweige wachsen aus der Laubwolke heraus, jeder um seine Achse anders gedreht. Beleuchtet werden sie wie die Wolke, nicht wie die Fläche; so sieht man
  keine Tafeln.
- **Fern**: 74 statt 500 Tafeln, größer, wie Schindeln auf der Wolke. Darauf liegen die Äste, darum bleiben Blätter in jeder Entfernung gleich groß. Nah und fern haben gleich viel
  Laubfläche (0,84 bis 1,07, Test).
- **Noch weiter**: das aufgenommene Bild der Art, wie bisher.
- Wovor man steht – näher als das 1,15-fache der eigenen Größe und zweieinhalb Meter – wird immer genau gezeichnet, auch wenn die Dreiecke knapp sind und der Regler (`flora.fein`) die
  genauen Fassungen sonst heranrückt.
- Ab der mittleren Stufe prüft der Stoff die Deckung mit gestreuter Schwelle, die Zeit glättet; auf der einfachen Stufe und im Schatten ist die Schwelle fest und die Deckung wächst in der Ferne mit.

## Bäume aus Bauplänen

Bäume, die eine erschaffene Welt streut (`schoepfung/welten.js` · `streuArt`), haben Kronen aus glatten Kugeln: Ihr Laub zeichnet sonst der Stoff der Bauhütte, den gestreute Arten nicht
tragen. `haine.js` · `belaube` lässt aus genau diesen Flächen Zweige wachsen, in ihrer Farbe; schlanke Kronen bekommen Nadeln. Dafür muss das Netz seine Oberflächen mitbringen:

```js
// schoepfung/welten.js, streuArt · netz(r), in der Rückgabe
return { position: P, normal: N, color: C, index: I, lampe: null, stoff: r.s };
```

Fehlt `stoff`, bleibt alles, wie es war.

## Wiese

Blütenblätter der Wiesenblumen sind Trapeze aus zwei Dreiecken; rund schneidet sie der Bildpunkt (`rasen.js` · `BLUETE`), Seerosen und ihre Blätter ebenso. Farnwedel sind Streifen mit dem
Bild eines Wedels. Keine Sorte hat mehr Dreiecke als vorher.

**Maßstab.** Trägt ein Wildkraut an Land Blütenblätter, die viel länger sind als ein Unterarm (0,38 m), wird die ganze Pflanze kleiner gezeigt (`world.js` · `_mass`). In der Startwelt betrifft das
eine Art, Mono galel: 1,22 statt 2,47 m hoch, Blütenblätter 0,43 statt 0,88 m.

**Nichts verschwindet.** Wer Land oder Bauten ändert, leert die Felder des Bewuchses. Ein geleertes Feld bleibt stehen, bis es neu gesät ist (`flora.js` · `Felder`). Vorher stand man nach jedem Ding,
das GENESIS irgendwo setzte, sekundenlang auf kahlem Boden.

## Gemessen

Mittlere Stufe, 585 × 1266 Bildpunkte innen, SwiftShader. Vorher ist der Stand 06ea0f7.

| Ansicht | Zeichenbefehle | Dreiecke | Überdeckung der Pflanzennetze |
|---|---|---|---|
| Hang mit Hain | 106 → 105 | 331 527 → 312 593 | 1,43 → 1,57 |
| Im Wald | 124 → 126 | 555 257 → 547 029 | 1,77 → 1,89 |
| Über den Kronen | 123 → 126 | 426 233 → 431 065 | 3,69 → 4,28 |
| Zwischen den Kronen | 112 → 111 | 497 147 → 467 463 | 10,29 → 10,39 |
| Vor der Tanne | 120 → 120 | 434 772 → 398 560 | 9,10 → 10,48 |
| Vor dem Strauch | 128 → 126 | 597 831 → 580 502 | 8,36 → 10,11 |
| Mittel | 118,8 → 119,0 | 473 794 → 456 202 | 5,77 → 6,45 |
| Messfahrt an der Küste, Median mit Schatten | 116 → 114 | 445 034 → 436 538 | – |

Überdeckung heißt: So oft wird ein Bildpunkt im Mittel von Dreiecken der Pflanzennetze getroffen, wenn nichts etwas anderes verdeckt – eine obere Grenze. Sie ist um 1 bis 21 % gestiegen, weil Zweige jetzt
durcheinander wachsen, statt wie Schindeln zu liegen.

**Dreiecke je Art** (Mittel): GENESIS-Pflanzen nah 3 074 → 2 988, fern 315 → 302; Gebilde nah 4 244 → 4 218, fern 608 → 602; Haine unverändert.

**Farben** (Mittel über die Fläche der Pflanze, gleicher Platz, gleiches Licht): Helligkeit der 13 GENESIS-Arten 1,09-fach, der 7 Haingestalten 0,91-fach, danach die Zweige um 7 % angehoben.
Verhältnis Rot zu Grün im Mittel 4 % verschoben.

**Ruhe** (mittlere zweite Differenz der Helligkeit über neun Bilder, von 255; gleichmäßige Bewegung hebt sich darin auf): im Hain stehend 1,71 → 1,72, bei 3 cm je Bild 1,82 → 1,95; Hang 1,64 → 1,69 und
1,71 → 1,82; weite Sicht 1,63 → 1,62 und 1,63 → 1,61.

**Texturen je Schattierer**: Laub 10, Farn 10, Blumen 9, Schatten 1. Höchster Wert der Szene bleibt der Boden mit 14.

## Grenzen

- Wie lange ein Bild auf einem Telefon dauert, ist nicht gemessen. Stoffe mit Löchern kosten auf Apple-Grafik mehr als geschlossene, weil verdeckte Bildpunkte nicht vorab entfallen.
- Blüten mit sehr vielen, sehr breiten Blättern durchdringen einander; das gibt der Wuchs so vor.
- Körper aus einem Guss (`koerper.js`, darunter die meisten Pilze) sind nicht Teil davon; ihre Fernfassung hat 300 Dreiecke und bleibt ab 4,6 bis 36 m, je nach Größe, kantig.

Tests: `node --test tools/test/laub.test.mjs`.
