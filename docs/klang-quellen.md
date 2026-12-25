# Woher kommt, was in TERRA klingt?

Kurz: Musik, Geräusche der Tiefe, Baustellen, Rennen, Lieder und Stimmungen werden **errechnet**. Aufnahmen gibt es an drei Stellen: 25 kurze
Naturklänge und Klangbetten für die wirkliche Welt, drei Sprachmodelle für die Stimmen (sie wurden mit Aufnahmen von Menschen trainiert) und
die Sätze des Auftakts, die eines dieser Modelle gesprochen hat. Musikstücke, Melodien oder Klangbibliotheken Dritter sind nicht enthalten.

Stand: Fassung 12. Grundlage sind die Manifeste und eine Suche nach allen Dateien unter `app/src`, die Ton erzeugen oder abspielen; gelesen wurden dort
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
| Musik der Orte, 20 Klangsprachen, 98 mitgelieferte Stücke und alles, was der Komponist auf dem Gerät dazuerfindet | `features/genesis/musik/` (`stile`, `erbgut`, `satz`, `instrumente`, `komponist`, `musik_start`) |
| Alle Instrumente (43, dazu 17 Schlagklänge) und Räume | `musik/instrumente.js`, `musik/dsp.js`, `musik/raeume.js` |
| Lieder einzelner Bewohner, Arbeits- und Abendlieder, Geläut zum Richtfest | `musik/lied.js`, `musik/gemeinsam.js` |
| Schritte, Türen, Atem, Flüstern, Weinen, Schreck und alles andere in der Tiefe; Baustellen | `musik/geraeusche.js`, `musik/bauklang.js`, `unten/ton.js` |
| Auftakt: Funke, Thema, Tor, Landung | `assets/library/auftakt/auftakt-*.mp3`, Partitur in `tools/auftakt/auftakt.mjs` |
| Grundton und Tierstimmen der Welt GENESIS | Klangprogramme aus `src/evolve/`, gespielt von `features/genesis/sound.js` |
| Rennen, Fahrzeuge, kleine Spielklänge | `features/genesis/spiele/klang.js`, `features/genesis/leuchten.js`, `innen/archiv.js` |
| Reisemusik über echten Landschaften | `features/journeys/music.js` |
| Wind, Wasser, Schritte, Jetpack, Helm im All, Umgebungsklänge | `src/audio/*.js` |

Errechnet heißt: Schwingungen, Rauschen und Filter nach Formeln, ohne Vorlage aus einer Aufnahme. Bekannte Verfahren sind frei beschrieben (Karplus-Strong für
Saiten, Frequenzmodulation, modale Synthese, Formantfilter, Faltungshall). Die Melodien entstehen aus Regeln und Zufall oder sind für diese App gesetzt.
Sie wurden **nicht** gegen eine Sammlung vorhandener Stücke abgeglichen. Eine zufällige Ähnlichkeit kann niemand ausschließen, eine beabsichtigte gibt es nicht.

## 4. So kann es in der App stehen

> Klänge: Regen von D W, Waldregen von Corsica_S, Bach von mystiscool (freesound.org, CC BY). Weitere Aufnahmen gemeinfrei, unter anderem von
> Joseph SARDIN (BigSoundBank) und felix.blume. Englische Stimmen: LibriTTS-R, Koizumi et al. 2023, CC BY 4.0 (openslr.org/141), Modell des Projekts Piper;
> bearbeitet. Deutsche Stimmen: Thorsten-Voice und Kerstin (CC0), Projekt Piper. Spracherzeugung mit ONNX Runtime, © Microsoft, MIT-Lizenz.
> Musik und alle übrigen Klänge: für TERRA errechnet.

## 5. Checkliste vor dem App Store

1. Namensnennung aus Abschnitt 4 in den Quellenangaben der App zeigen.
2. Vorgängermodelle der drei Stimmen fachlich klären lassen – oder `Stimme.art = 'geraet'` setzen, den Ordner `library/stimme` weglassen und die Sätze des
   Auftakts neu einsprechen.
3. Fassung der drei CC-BY-Aufnahmen (Regen, Waldregen, Bach) auf den freesound-Seiten nachsehen und eintragen.
4. Den MIT-Lizenztext der ONNX Runtime in die Lizenzliste der App aufnehmen (in den Dateien steht bisher nur der Kurzhinweis).
5. Auf Wunsch die 16 Ausschnitte aus ESC-50 durch Schnitte aus den Originalen ersetzen.
