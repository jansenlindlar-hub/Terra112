# Woher kommt, was in TERRA klingt?

Kurz: Die Musik **komponiert** die App selbst, gespielt wird sie auf **Aufnahmen einzelner Instrumententöne** aus freien Sammlungen (CC0, MIT). Dazu kommen
25 kurze Naturklänge und Klangbetten für die wirkliche Welt, drei Sprachmodelle für die Stimmen (sie wurden mit Aufnahmen von Menschen trainiert) und
die Sätze des Auftakts, die eines dieser Modelle gesprochen hat. Fertige Musikstücke oder Melodien Dritter sind nicht enthalten.

Stand: nach Fassung 12, mit dem Orchester. Grundlage sind die Manifeste und eine Suche nach allen Dateien unter `app/src`, die Ton erzeugen oder abspielen; gelesen wurden dort
die Kopfzeilen, nicht jede Zeile. Keine Rechtsberatung.

## 1. Aufnahmen in der App

`app/assets/library/sound/` – Urheber, Fundstelle und Bearbeitung jeder Datei stehen in `manifest.json` und in `CREDITS.md`.

| Dateien | Urheber | Lizenz | Pflicht |
|---|---|---|---|
| `rain` | D W (freesound 136971) | CC BY | **Name nennen** |
| `rain-forest` | Corsica_S (freesound 169031) | CC BY | **Name nennen** |
| `stream` | mystiscool (freesound 7138) | CC BY | **Name nennen** |
| `city`, `square`, `sea`, `gulls`, `frogs` | Joseph SARDIN, BigSoundBank | CC0 | keine |
| `wind`, `cows` | felix.blume | CC0 | keine |
| `bird-thrush` urupin · `bird-garden` dwareing · `bird-song`, `bird-chirps` keweldog · `crow-1` Q.K. · `crow-2` UncleSigmund · `cricket-evening` adneonlux · `cricket-field` FreethinkerAnon · `bell-peal` thaighaudio · `bell-tower` TrygveN · `bell-deep` Ohrwurm · `dog-night` rickyjezz · `dog-yard` magnus589 · `rooster` ra_gun · `sheep` swiftoid | siehe links, freesound.org | CC0 | keine |

Die Einzelklänge (nicht die Klangbetten) wurden als Fünf-Sekunden-Ausschnitte aus der Sammlung ESC-50 bezogen. Die Sammlung als Ganzes steht
unter CC BY-**NC**, die Ursprungsaufnahmen sind dort als CC0 geführt. Wer vor einem Verkauf ganz sicher gehen will, lädt die Originale von den genannten
freesound-Seiten und schneidet sie neu. Dort lässt sich auch die Fassung der drei CC-BY-Lizenzen nachsehen, sie steht in unseren Unterlagen nicht.

### Instrumente

`app/assets/library/musik/` – 44 Dateien, 523 einzelne Töne, Schläge und Geräusche. Urheber und Fundstelle jeder Datei stehen in `manifest.json`, in `CREDITS.md` und in
`LIZENZEN.md` neben den Dateien; dort steht auch der Hinweis, den die MIT-Lizenz verlangt.

| Sammlung | Urheber | Lizenz | Was daraus kommt | Pflicht |
|---|---|---|---|---|
| VSCO 2 Community Edition | Versilian Studios (Sam Gossner), Ivy Audio (Simon Dalzell) | CC0 1.0 | Streicher, Holz, Blech, Pauken, Teile von Schlagwerk und Schlägen | keine |
| Versilian Community Sample Library | Versilian Studios (Sam Gossner) und Mitwirkende | CC0 1.0 | Flügel, Harfe, Orgel, Blockflöten, Stabspiele, Glocken, Psalter, Glas, Schlagwerk, gestrichenes Metall, Zither (Đàn tranh), Kalimba, Rahmen- und Schlitztrommeln | keine |
| Karoryfer x bigcat cello | Karoryfer Lecolds, bigcat instruments; Cello: Kamila Borowiak | CC0 1.0 | Solocello | keine |
| Otto-Rubner-Kontrabass | D. Smolken | CC0 1.0 | Knarren und Stöhnen des Bogens, das Ächzen im Schacht zur Unterwelt | keine |
| `wind` aus `library/sound` (freesound 139337) | felix.blume | CC0 1.0 | der Zug aus dem Schacht (`ortluft`) | keine |
| FluidR3, einkanalige Fassung aus MuseScore 3 | Frank Wen; Michael Cowgill | **MIT** | Chor (zwei Silben), Celesta | **Hinweis mitliefern**: liegt in `LIZENZEN.md` |
| ESC-50, nur dort als CC0 geführte Aufnahmen | Adam_N, cidchili, mariiao2, nickrave, kyles, stijnjobse, tec studios, Ryding, Elfman-Rox, hybu, willstepp, mlsprovideos, LanDub, Oneirophile, mhtaylor67, toiletrolltube, rafael45, l3ardoc, alienistcog, RutgerMuller, BitsyMcNics, Filipe Chagas, morosopher, soundmary, sagetyrtle, Vurca, monotraum, vibe_crc, Swoboman87, justingregoire, MentalSanityOff, SGAK, freakinbehemoth, Q.K. (freesound.org) | CC0 | Atem, Knarren, Klopfen, einzelne Wassertropfen; Wasser, Schlürfen und Schlucken, Holz, Säge, Tauwerk, Geröll und Knistern für die Klänge der Orte | keine |

Bearbeitet ist alles: Töne ausgeschnitten, umgestimmt, eingepegelt, mehrere Aufnahmen zu Gruppen übereinandergelegt, Schleifen gerechnet. Geprüft wurden die
Lizenzangaben der Sammlungen, nicht die Herkunft jeder einzelnen Aufnahme darin.

## 2. Stimmen

| Was | Herkunft | Lizenz | Pflicht |
|---|---|---|---|
| Deutsche Männerstimme `stimme/de_m.onnx` | Thorsten-Voice (emotional), Projekt Piper | Datensatz CC0 | keine; **Vorgängermodell klären** |
| Deutsche Frauenstimme `stimme/de_f.onnx` | Kerstin, Projekt Piper | Datensatz CC0 | keine; **Vorgängermodell klären** |
| Englische Stimmen `stimme/en.onnx` | LibriTTS-R (Koizumi et al.), Projekt Piper | Datensatz CC BY 4.0 | **Namen nennen; Vorgängermodell klären** |
| Laufzeit `stimme/ort*` | ONNX Runtime Web 1.31.1, Microsoft | MIT | Lizenztext beilegen |
| Wörterbuch `src/stimme/worte.js` | Ergebnis von eSpeak NG (GPL 3); das Programm ist nicht enthalten | – | keine bekannt |
| Sätze des Auftakts `auftakt/de*.mp3`, `en*.mp3` | mit `de_f` und `en` (Sprecherin 236) gesprochen, nachbearbeitet | wie das jeweilige Modell | wie oben |
| Ersatzstimme des Geräts | Sprachausgabe von iOS bzw. Browser, nichts davon liegt in der App | Bedingungen des Herstellers | keine |

**Offener Punkt vor einem Verkauf:** Alle drei Modelle wurden aus älteren Stimmen weitertrainiert, deren Aufnahmen nach unserem Wissen für Forschung oder
nicht-kommerzielle Zwecke gedacht waren. Einzelheiten und Auswege: `app/assets/library/stimme/LIZENZEN.md`.

## 3. Errechnet: kein fremdes Material

| Was man hört | Datei |
|---|---|
| Alle Kompositionen: 23 Klangsprachen, 115 mitgelieferte Stücke, 40 für Touren, die Zeichen und alles, was der Komponist auf dem Gerät dazuerfindet (nur die Noten; gespielt wird auf Aufnahmen) | `features/genesis/musik/` (`stile`, `erbgut`, `satz`, `ohr`, `komponist`, `gesten`, `landschaft`, `musik_start`, `reise_start`) |
| Ersatztöne, solange eine Aufnahme noch nicht geladen ist; alle Räume und ihr Hall | `musik/instrumente.js`, `musik/dsp.js`, `musik/raeume.js` |
| Singstimmen der Bewohner: Lieder, Arbeits- und Abendlieder (Begleitung und Geläut sind Aufnahmen) | `musik/lied.js`, `musik/gemeinsam.js` |
| Schritte, Flüstern, Weinen, Herz, Wasser und Luft in der Tiefe; Baustellen (Türen, Atem, Klopfen, Holz, Metall und der Schreck sind Aufnahmen) | `musik/geraeusche.js`, `musik/bauklang.js`, `unten/ton.js` |
| Auftakt: die Noten von Funke, Thema, Tor und Landung (gespielt auf Aufnahmen); gerechnet sind Luft, Meer und die Steine des Tores | `assets/library/auftakt/auftakt-*.mp3`, Partitur in `tools/auftakt/auftakt.mjs` |
| Wasser am Ufer der Welt GENESIS | Klangprogramme aus `src/evolve/`, gespielt von `features/genesis/sound.js` |
| Wind, Staub und Rutschen in den Spielen (Figuren, Musik und Wagenstimmen sind Aufnahmen); die Klangprogramme, die man im Archiv abspielen kann | `features/genesis/spiele/klang.js`, `innen/archiv.js` |
| Rückfall der Reisemusik, wenn die Aufnahmen nicht zu haben sind; der Hauch der Atemhilfe | `features/journeys/music-synth.js`, `music.js` |
| Murmeln, wenn es weder eigene Stimmen noch die des Geräts gibt | `src/stimme/stimme.js` |
| Wind, Wasser, Schritte, Jetpack, Helm im All, Umgebungsklänge | `src/audio/*.js` |

Errechnet heißt: Schwingungen, Rauschen und Filter nach Formeln, ohne Vorlage aus einer Aufnahme. Bekannte Verfahren sind frei beschrieben (Karplus-Strong für
Saiten, Frequenzmodulation, modale Synthese, Formantfilter, Faltungshall). Die Melodien entstehen aus Regeln und Zufall oder sind für diese App gesetzt.
Sie wurden **nicht** gegen eine Sammlung vorhandener Stücke abgeglichen. Eine zufällige Ähnlichkeit kann niemand ausschließen, eine beabsichtigte gibt es nicht.

## 4. So kann es in der App stehen

> Klänge: Regen von D W, Waldregen von Corsica_S, Bach von mystiscool (freesound.org, CC BY). Weitere Aufnahmen gemeinfrei, unter anderem von
> Joseph SARDIN (BigSoundBank) und felix.blume. Englische Stimmen: LibriTTS-R, Koizumi et al. 2023, CC BY 4.0 (openslr.org/141), Modell des Projekts Piper;
> bearbeitet. Deutsche Stimmen: Thorsten-Voice und Kerstin (CC0), Projekt Piper. Spracherzeugung mit ONNX Runtime, © Microsoft, MIT-Lizenz.
> Musik: für TERRA komponiert von der App selbst. Instrumente: Versilian Studios (VSCO 2 CE, VCSL), Karoryfer und bigcat, D. Smolken (CC0); Chor und Celesta aus
> FluidR3, © 2000–2002, 2008 Frank Wen, einkanalige Fassung © 2014–17 Michael Cowgill, MIT-Lizenz. Alle übrigen Klänge: errechnet.

## 5. Checkliste vor dem App Store

1. Namensnennung aus Abschnitt 4 in den Quellenangaben der App zeigen.
2. Vorgängermodelle der drei Stimmen fachlich klären lassen – oder `Stimme.art = 'geraet'` setzen, den Ordner `library/stimme` weglassen und die Sätze des
   Auftakts neu einsprechen.
3. Fassung der drei CC-BY-Aufnahmen (Regen, Waldregen, Bach) auf den freesound-Seiten nachsehen und eintragen.
4. Den MIT-Lizenztext der ONNX Runtime in die Lizenzliste der App aufnehmen (in den Dateien steht bisher nur der Kurzhinweis).
5. Den MIT-Hinweis zu FluidR3 (`app/assets/library/musik/LIZENZEN.md`) in dieselbe Lizenzliste aufnehmen.
6. Auf Wunsch die 16 Ausschnitte aus ESC-50 durch Schnitte aus den Originalen ersetzen.
