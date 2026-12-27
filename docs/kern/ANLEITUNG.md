# GENESIS, der lernende Kern

Diese Anleitung beschreibt das Paket GENESIS-Kern: der Kern allein, mit Rohdaten und Bibliothek. In TERRA liegen dieselben Programme unter `app/src/kern` und
`tools/kern`; der kurze Versuch heißt dort `node tools/kern/kurz.mjs`.

Braucht nur Node ab Fassung 20. Kein Netz, kein Konto, keine weiteren Pakete, keine fremde KI. Geprüft unter Linux; für Windows und Mac geschrieben, dort nicht ausprobiert.

## Starten

| | Befehl | Dauer |
|---|---|---|
| Kurzer Versuch, jedes Mal dasselbe Ergebnis | `node start-kurz.mjs` | rund eine halbe Minute |
| Der ganze Vergleich von vorn | `node start-ausfuehrlich.mjs` | etwa eine Stunde |
| Die zweite Reihe noch einmal | `node tools/kern/reihe2.mjs abschluss versuch/lauf versuch/neue-reihe2` | etwa eine halbe Stunde |
| Die dritte Reihe noch einmal | `node tools/kern/reihe3.mjs versuch/lauf versuch/neue-reihe3` | etwa 25 Minuten |
| Prüfungen | `node --test tools/test/kern.test.mjs` | eine halbe Minute |

Bricht der ganze Vergleich ab, macht derselbe Befehl dort weiter. Er schreibt nach `versuch/neuer-lauf`; die mitgelieferten Ergebnisse bleiben, wie sie sind.

## Was wo liegt

| Ordner | Inhalt |
|---|---|
| `lies/` | der Bericht, die Idee mit durchgerechnetem Beispiel, die Versuchsdatei, die Ergebnisse, der Bildvergleich |
| `bibliothek/` | die GENESIS-Bibliothek und eine lesbare Übersicht (`BIBLIOTHEK.md`) |
| `versuch/lauf/` | der entscheidende Lauf: jede Messung als Datei, dazu der leere, der mittlere und der gelernte Stand aus fünf Lernläufen |
| `versuch/reihe2/`, `versuch/reihe3/` | die beiden späteren Reihen mit frischen Fällen und die Nachfrage zur Rangfolge |
| `app/src/kern/` | der Algorithmus |
| `tools/kern/` | Aufgaben, Prüfer, Versuche, Auswertung |
| `app-aenderungen/` | alles, was sich in TERRA 0.13 geändert hat, als eine Datei |

## Selbst benutzen

```js
import { Kern } from './app/src/kern/kern.js';
import { Datei } from './tools/kern/datei.mjs';

const K = await Kern.oeffne({ ablage: new Datei('meine-bibliothek.txt') });   // im Browser: new Browserablage()

// Eine Aufgabe: Beispiele rein, Verfahren raus. Jeder Versuch wird sofort abgelegt
K.lerne({ typen: ['l'], aus: 'z', beispiele: [
  { ein: [[3, 7, 2, 9]], aus: 7 }, { ein: [[5, 5, 8]], aus: 3 }, { ein: [[10, 4, 6]], aus: 2 }, { ein: [[1, 2, 9, 3]], aus: 7 },
] }, 'größter Sprung');

K.loese(aufgabe)                       // nur lösen, nichts merken
K.passeAn('versuch:…', aufgabe, 'neue Bedingung')     // das kleinste Stück ersetzen, das genügt; sonst neu suchen
K.entwirf(forderung, 'Lastenaufzug')   // ein Gerät bauen, vorher in der Bibliothek nach der Wirkung suchen
K.forsche(aufgaben)                    // eigene Fragen stellen und prüfen
```

`l` ist eine Reihe, `z` eine Zahl, `b` ja oder nein. Zurück kommt eine Lösung oder „unsicher“ mit Grund.

## Bibliothek: zurückgehen, sichern, weitergeben

```js
K.bib.zurueck('regel:erfinder.hinstellen')    // zur vorigen Fassung
K.bib.hole('faehigkeit:abc@1')                // genau diese Fassung
K.bib.abstammung('werk:…')                    // woher etwas kommt
const text = K.bib.exportiere();              // eine Datei mit Prüfsumme
andere.importiere(text);                      // geprüft; aus fremder Hand gilt alles erst als experimentell
```

## In TERRA

Die Regeln arbeiten an den Stellen, an denen sie ihre Anforderung erfüllt haben. Welche das sind, steht in `bibliothek/BIBLIOTHEK.md`.

- Alles abschalten: `?kern=aus` an die Adresse hängen. Dann läuft überall das bisherige Verfahren.
- Der ganze lernende Kern im Browser: `await __terra.genesis.lernkern()`. Im gewöhnlichen Spiel ruft ihn niemand.
