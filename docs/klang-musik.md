# Das Orchester von GENESIS

Musik, Zeichen und die Klänge der Spiele kommen aus aufgenommenen Instrumenten. Erfunden wird die Musik weiterhin auf dem Gerät: Ein
Komponist schreibt Partituren, ein eigenes Ohr wählt aus, die Bühne spielt sie Ton für Ton.

**Stand der Prüfung vorweg:** Alles hier ist gemessen, nichts davon hat jemand gehört, der es geschrieben hat. Aufnahmen, Mischung und
Pegel wurden nach Zahlen und Bildern gewählt. Ob ein Stück gefällt, kann nur ein Mensch sagen; dafür gibt es das Herz im Spiel.

## Der Weg eines Tons

```
Erbgut ─▶ Satz ─▶ Partitur ─▶ Bühne ─▶ Kapelle ─▶ Ausgang der App
(erbgut)  (satz)   Noten       (spiele)  (kapelle)
   ▲                             ▲
Komponist ◀─ Ohr             Werkbank ◀─ Aufnahmen ◀─ assets/library/musik
(komponist)  (ohr)           (werkbank)  (aufnahmen)
```

| Datei in `features/genesis/musik/` | Aufgabe |
|---|---|
| `aufnahmen.js` | holt je Instrument eine Datei, packt einzelne Töne aus, gleicht den Vorlauf des Dekodierers aus |
| `werkbank.js`, `faden.js` | gibt Töne, Räume, Geräusche und Partituren heraus; rechnet nebenher in einem eigenen Faden; hält den Speicher in Grenzen |
| `instrumente.js`, `farben.js` | Tafel des Orchesters (Umfang, Sitz, Tiefe im Raum) und ein Ersatz, solange eine Aufnahme fehlt. `farben.js` schreibt der Packer |
| `stile.js`, `erbgut.js` | 23 Klangsprachen; Würfeln, Verändern, Kreuzen, Prüfen; hebt Stücke der ersten Fassung |
| `satz.js` | macht aus einem Erbgut eine Partitur: Form, Harmonie, Melodie, Stimmführung, Besetzung |
| `ohr.js`, `komponist.js` | urteilt, wählt, merkt sich, was gefällt |
| `spiele.js`, `kapelle.js` | Bühne: Regler, Dämpfer, Bindungen, Hall; ein Stück nach dem anderen, weich überblendet |
| `gesten.js` | die Zeichen (`fund`, `geschafft`, `neu`, `portal`, `gefahr`; an der Küste `wasser_kommt`, `rad_dreht`, `stein_faellt`, `entdeckt`) und das Geläut zum Richtfest |
| `unruhe.js` | die Musik der Unterwelt |
| `glocke.js` | Töne und Akkorde für Rätsel, Funde, Geschichten |
| `ortsklang.js` | Geräusche mit einem Ort: Kanal, Quelle, Mühlrad, Werft, Hafen, Steinbruch, Riff … |
| `volk.js` | die Musikfarben der drei Völker der Küste |

Dazu `features/genesis/sound.js` (wann was spielt), `unten/ton.js` (die Unterwelt), `spiele/klang.js` (Spiele) und `audio/ortsmusik.js` (echte Orte).

## Die Bibliothek

`assets/library/musik/`: 43 Dateien, 507 Töne und Klänge, 11,8 MB. Quellen und Lizenzen stehen in [klang-quellen.md](klang-quellen.md) und neben den Dateien in
`LIZENZEN.md`. Jede Datei enthält die Töne eines Instruments hintereinander, jeder ein vollständiger MP3-Strom in 16 bis 44 kHz. Im Manifest steht
je Ton: `[Tonhöhe, Anfang, Bytes, Dauer, Einsatz, Schleife von, bis, Ausgleich auf −23 LUFS]`.

- Bauen: `python3 tools/assets/scripts/musik-pack.py <Quellenordner> [Kennung …]`, danach `node tools/assets/index.mjs`
- Nachmessen: `python3 tools/assets/scripts/musik-pruef.py [Kennung …] [-l]`: Lautheit, Stimmung, Naht der Schleifen

Zuletzt gemessen: gehaltene Instrumente höchstens 5 Hundertstel verstimmt, Lautheit ±0,4 LU (Töne unter c mit Absicht leiser), an keiner Naht ragt etwas
mehr als 1,8 dB heraus.

**Dekodierer** sind sich nicht einig, ob sie den Vorlauf einer MP3 abschneiden: Chrome tut es, WebKit (GTK) lässt genau 1105 Abtastwerte stehen.
Darum wird nach dem Auspacken gemessen, wo der Ton einsetzt, und die Schleife verschiebt sich mit.

**Fehlt eine Aufnahme** (kein Netz beim ersten Start, Datei weg, Dekodierer lehnt ab), rechnet `instrumente.js` einen Ersatz mit denselben gemessenen
Teiltönen und derselben Lautheit. Nach 30 Sekunden wird es wieder versucht, der nächste Ton ist dann echt. Musik wartet höchstens 6,5 Sekunden auf Aufnahmen.

## Wie ein Stück entsteht

- **Harmonie** aus Formeln mit Kadenzen; liegende Stimmen gehen beim Wechsel den kürzesten Weg.
- **Melodie** aus einem Motiv, das wiederkehrt, höher rückt, sich umkehrt; Spitzenton und Atem je Phrase. Gebundene Töne beginnen mitten im Klang der
  Aufnahme und rutschen ein wenig aus dem vorigen herüber.
- **Besetzung** je Formteil: Vorspiel, Steigerung, Höhepunkt, Nachspiel. Zehn bis fünfzehn Stimmen, höchstens 24 Töne zugleich.
- **Das Ohr** verlangt Handwerk: Trägt immer etwas? Steht kein Ton nackt? Passt die Reibung zur Klangsprache? Was es nicht kann: Es hält ein ordentliches,
  langweiliges Stück für besser als ein geniales, das Regeln bricht.
- **Unheimliche Orte** haben drei Grundrisse mit Löchern der Stille; Liegendes ist dort näher als die Melodie.

Dieselben Regeln auf die Sammlung vor und nach dem Umbau angewandt (nur Noten, ohne Gewichte):

| | vorher (93 Stücke) | jetzt (102 Stücke, ohne die der Küste) |
|---|---|---|
| Zeit, in der mindestens zwei gehaltene Töne liegen | 57 % | 100 % |
| Töne, die allein einsetzen | 1,2 %, bis 5 % je Stück | 0 % |
| Töne zugleich im Mittel | 5,9 | 10,1 |
| Stimmen je Stück | 5,5 | 12,9 |

Mitgeliefert sind 115 Stücke (`musik_start.js`, 219 KB). Neu züchten: `node tools/test/musik.test.mjs --sammlung [Sekunden je Klangsprache] [Stücke] [Klangsprache …]`.

**Alte Spielstände:** Stücke der ersten Fassung (`v: 1`) werden beim Laden gehoben: Motiv, Harmonie, Form, Tonart und Name bleiben, besetzt wird neu.
Klangprogramme aus `evolve` für Stimme, Wesen und Grundton werden nicht mehr gespielt, nur noch das Wasser am Ufer.

## Wann was spielt

| Lage | Musik |
|---|---|
| an einem wachen Ort | seine zwei, drei eigenen Stücke in der Tonart der Welt, dazwischen 22 bis 55 s Stille |
| an einem schlafenden Ort | dieselben Stücke, nur was liegt: Streicher, Bass, zweite Stimme |
| unterwegs | leiser, nach Tageszeit, Höhe und Meer; dazwischen rund 20 bis 65 s Stille |
| an echten Orten der Erde | selten und leise ein Stück in der Tonart des Ortes (`audio/ortsmusik.js`) |
| in einem Spiel | ohne Pause; Stimmen kommen dazu, in der letzten Runde schneller und zwei Halbtöne höher, umgeschaltet beim nächsten Akkord |
| unter der Erde | `unruhe.js`; in sicheren Zimmern ein Lied |

In 40 gerechneten Minuten klang an einem Ort 72 % der Zeit Musik (vorher 47 %), unterwegs 70 % (vorher 27 %), ein Stück im Mittel 103 s (vorher 88 s).

## Die Küste

**Ein Thema.** Sechs Stücke (Klangsprache `kueste`) spielen dieselbe Melodie, jedes in anderer Besetzung und Form. Sie steht in `stile.js` (`THEMEN`), und aus
ihren ersten Takten sind die Zeichen `wasser_kommt` und `entdeckt` gebaut. In der Nähe des Meeres kommen sie überall vor; `heimat('kueste')` macht sie zur
Musik einer ganzen Gegend.

**Drei Völker.** `wunsch({ volk })` legt über die laufende Musik dann und wann eine Weise von drei bis neun Sekunden, danach ist mindestens elf Sekunden Pause.
Sie beginnt mit einem Akkord des Stücks, hält sich an dessen Schlag und an seine Tonart.

| Volk | Instrumente | Gang |
|---|---|---|
| `kalk` | Zither (Đàn tranh), Rahmentrommeln | hinkender Siebener, Bordun aus Grundton und Quinte |
| `steg` | Zungen (Kalimba), Schlitztrommeln, Marimba, Rasseln | zwei Hände, die ineinandergreifen |
| `meer` | gestrichenes Glas, Kontrabässe, ferne Kehlen | jeder Ton gleitet von unten herein |

**Geräusche mit einem Ort.** `dauer(name, …)` wird in jedem Bild gerufen, solange die Quelle da ist. Gleichmäßiges läuft als Schleife; Hammer, Säge, Tropfen und
Schaufeln sind einzelne Aufnahmen, die nach Regeln fallen, mit Pausen, wie Menschen sie machen. Höchstens sechs Quellen klingen, die nächsten gewinnen.
`trinken` hat einen Verlauf: Das Tier zieht drei Sekunden lang und schluckt, nach zwei Sekunden beginnt das Wasser in der Zisterne zu steigen, und ihr Ton
klettert dreizehn Sekunden lang um knapp zehn Halbtöne. Wer den Ruf unterbricht, fängt von vorn an.
Gemessen am Ausgang der App (LUFS, 30 s):

| | 3 m | 12 m | 40 m | trägt bis |
|---|---|---|---|---|
| `kanal` | −27 | −38 | −64 | 45 m |
| `quelle` | −25 | −31 | −38 | 80 m |
| `sickern` | −29 | −37 | still | 38 m |
| `muehlrad` | −26 | −33 | −43 | 95 m |
| `werft` | −30 | −29 | −43 | 140 m |
| `hafen` | −30 | −37 | −47 | 85 m |
| `steinbruch` | −27 | −33 | −43 | 170 m |
| `brunnen_leer` | −25 | −32 | −62 | 45 m |
| `laufbrunnen` | −29 | −41 | still | 42 m |
| `trinken` | −23 | −24 | −30 | 120 m |
| `riff` (nur unter Wasser) | −32 | −37 | −53 | 55 m |
| `tangfeld` (nur unter Wasser) | −32 | −37 | −63 | 45 m |

## Der Auftakt

`assets/library/auftakt/`: drei fertige MP3, von Hand gesetzt (`tools/auftakt/auftakt.mjs`) und von denselben Aufnahmen gespielt wie alles andere. Gerechnet
sind dort nur Luft, Meer und die Steine des Tores. Das Bild richtet sich nach `zeiten.json` und folgt der Uhr des Tons.

```
node tools/auftakt/auftakt.mjs <Ordner>                    a, b, kurz als WAV (40 s Rechenzeit)
python3 tools/auftakt/fertig.py musik <Ordner> <Ziel>      Pegel, Begrenzer, MP3
node tools/auftakt/auftakt.mjs <Ordner> --schnitte && python3 tools/auftakt/pruefe.py <Ordner> [Ziel]
```

| gemessen an den MP3 | Ton neben dem Bild |
|---|---|
| Herzschlag, Tropfen | +10 ms, +4 ms |
| Aufgehen, Steine (23, gemittelt), Durchflug, Landung | +1, +2, +9, +3 ms |
| Kurzfassung: Aufgehen, Landung | +5, +31 ms (die Landung ist ein gebundener Ton, der den vorigen ablöst) |

Das Bild selbst liegt höchstens 1,2 ms neben der Uhr des Tons (`tools/test/auftakt.test.mjs`). Dazu kommt, was das Gerät zwischen Uhr und Lautsprecher
braucht; das wird nicht ausgeglichen. Lautheit: Funke −25,5, Flug −16,3, Kurzfassung −19,3 LUFS, je Abschnitt höchstens 0,7 LU neben der früheren Fassung.

## Die Unterwelt

Elf Schichten echter Klänge ohne Anfang, Ende und Schleife: zwei Kontrabassgruppen, die gegeneinander schweben, gestrichenes Metall, rückwärts
anschwellendes Klavier, ferner Chor, Glas und Geigen einen Halbton auseinander, Trauben aus vielen Saiten, Puls, Jagd. Wie viel davon klingt, folgt
stufenlos der Angst (`regie.js`) und der Jagd (`jaeger.js`). Manchmal läuft alles auf etwas zu und bricht ab, ohne dass etwas kommt.

Vor dem Schreck fällt alles weg, auch das Herz schlägt leiser. Der Schlag ist ein Haufen aus Streichern, Blech und Trommel. Erschrecken soll der Gegensatz:

| gemessen am Ausgang (LUFS) | Musik allein |
|---|---|
| Ruhe | −31 (mit Luft und Tropfen −26) |
| Ahnung | −27 |
| Angst | −22 |
| große Angst | −18 |
| Jagd | −16 (mit Herzschlag −15) |
| Stille vor dem Schlag (alles zusammen, dBFS, in der App) | −46 bis −48 |
| Schlag (lauteste 400 ms, alles zusammen) | −10 bis −11, Spitze unter −2 dBFS |

## Von außen

```js
const S = app.genesis.sound;
await S.wunsch({ stimmung, dauer })   // ruhig | froh | traurig | episch | geheimnisvoll | grusel | still; dauer in Sekunden, ohne Angabe ein Stück
                                      // → { id, name: { de, en }, genre, dauer } oder null (Stille, unbekannt, von einem neueren Wunsch überholt)
await S.zeichen(art, { v, neben })    // fund | geschafft | neu | portal | gefahr | wasser_kommt | rad_dreht | stein_faellt | entdeckt → Dauer in Sekunden, 0: ging nicht.
                                      // neben: wie laut die Musik daneben bleibt; bei wasser_kommt hört sie auf
await S.bereite(art)                  // rechnet ein Zeichen im Voraus. Die der Küste liegen von selbst bereit, sobald dort das erste dauer() klingt
await S.wunsch({ volk, dauer })       // kalk | steg | meer; noch einmal gerufen verlängert es nur; volk: null beendet es
S.heimat(genre)                       // Klangsprache der Gegend, etwa 'kueste'; null: keine. Gilt, bis eine andere Welt kommt
S.dauer(name, { x, y, z, v })         // in jedem Bild → klingt es? v: beim Wasser die Menge, beim Mühlrad die Drehzahl
S.szene(genre); S.treibe({ nur, eile, hoch }); S.szene(null)      // Musik ohne Pausen für Rennen und Spiele
S.spielton({ art, stufe, x, y, z, v })                            // glocke | zunge | saite | pfeife | tropfen; Stufe 0 … 15 der Weltleiter → erklingt er?
S.akkord; S.leiter                                                // { grund, toene, S } des laufenden Akkords; Töne, die das ganze Stück über passen; oder null
```

Alles gilt auch unter der Erde: `wunsch` geht dort an `unten/ton.js` (Unheimliches hebt die Spannung, Stille nimmt die Musik heraus, alles andere spielt ein
Stück), `zeichen` klingt im Raum der Tiefe. `spielton` schweigt dort. Ist der Ton aus oder der Kontext angehalten, geschieht nichts, und nichts wirft.

**Rätsel, Funde, Geschichten** rufen die Glocke (`musik/glocke.js`): `akkord(Hertz, Halbtöne)` rückt von selbst in die Tonart der laufenden Musik,
`stufe(Hertz, i)` zählt Stufen einer Leiter, die zu ihr passt, `ton(Hertz)` spielt genau die verlangte Höhe. Gemessen an allen Akkorden aller
mitgelieferten Stücke: Von den Tönen der Rätsel lagen 48 % außerhalb der Tonart, als Stufen sind es 3 %; von den Akkorden 34 %, jetzt 2 %.

## Grenzen des Geräts

- **Speicher:** Ein Stück braucht ausgepackt 18 bis 38 MB (im Mittel 28), jeder Ton in der Abtastrate seiner Datei. Töne bleiben unter 46 MB, Geräusche unter
  24 MB, beide zusammen unter 60 MB; was am längsten niemand brauchte, wird vergessen. Die fünf Zeichen (rund 6 MB) bleiben liegen, an der Küste noch vier (rund 6 MB); eine andere Welt vergisst sie. Beim Abstieg gibt die Weltmusik ihren Speicher her.
- **Klänge zugleich:** im Mittel 18, höchstens 45 (mit Ausklang), vor dem Umbau 10 und 28. Am Hafen, mit Meer, drei Quellen und einer Weise darüber, im Mittel 36,
  höchstens 62.
- **Rechenzeit:** Komponieren, Partituren und Ersatztöne laufen im eigenen Faden. Im Hauptprogramm kostet die Musik im
  Mittel unter 0,1 ms je Aufruf; einzelne Aufrufe (ein Akkord mit vielen Einsätzen) brauchten auf dem Prüfrechner bis 12 ms.
- **Netz:** 11,8 MB, geholt nach Bedarf (ein Stück braucht rund zehn Instrumente, 3 bis 5 MB). Liegen die Dateien im Vorrat der App, geht alles ohne Netz.

## Prüfen

```
node --test tools/test/orchester.test.mjs     Bibliothek, Lader, Satz, alte Stände, Wünsche, Zeichen, Bauwerke, Unterwelt, Spiele
node --test tools/test/ortsklang.test.mjs     Geräusche der Orte: Wer klingt, wer weicht, was bleibt zurück
node --test tools/test/musik.test.mjs         Erbgut, Ohr, Komponist, Geräusche, Gesang, Räume, Aufräumen
node --test tools/test/auftakt.test.mjs       Auftakt: Bild und Musik meinen dieselben Augenblicke
```

`tools/test/tonknoten.mjs` baut die Tonknoten eines Browsers nach und zählt, was gestartet und wieder weggeräumt wird; die Aufnahmen darin sind Stille mit
den richtigen Längen. Lautheit und Klang wurden mit den echten Klassen in Chrome gemessen (OfflineAudioContext mit virtueller Uhr).

## Was fehlt

- Kein Mensch hat die Mischung beurteilt, weder am Telefon noch mit Kopfhörern. Auf dem iPhone selbst wurde nichts geprüft.
- Die Instrumente haben meist eine Lautstärkestufe; lauter heißt heller und stärker, nicht anders gestrichen.
- Der Chor singt zwei Silben, keine Worte. Die Lieder der Bewohner sind weiter gerechnete Stimmen, nur die Begleitung ist aufgenommen.
- Reisemusik (`features/journeys/`) ist noch mit gerechneten Instrumenten entstanden, Geschirr am Café und die Glocke der Straßenbahn
  (`audio/spatial.js`) sind weiter gerechnet.
- Die Klänge der Orte stammen aus kurzen Aufnahmen (fünf Sekunden). Schleifen werden daraus gewoben; wer lange an derselben Stelle steht, könnte sie erkennen.
