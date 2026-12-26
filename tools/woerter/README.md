# Der Wortschatz von GENESIS

`app/assets/library/wortschatz.json` ordnet rund 11 000 deutsche und englische Hauptwörter dem nächstverwandten Rezept zu („Dackel“ → Hund,
„Okapi“ → Giraffe). Er ist die letzte Stufe des Verstehens. Vorher kommen, in dieser Reihenfolge:

1. die Wörter der Rezepte selbst (`schoepfung/*_wissen.js`, `sachen_*.js`),
2. was von Hand zugeordnet ist (`schoepfung/alltag.js`),
3. zusammengesetzte Wörter, die der Verstand zerlegt („Drachenburg“).

Erst wenn nichts davon passt, wird hier nachgesehen. Fehlt die Datei, etwa beim allerersten Start ohne Netz, geht alles weiter, nur mit weniger Wörtern.

## Neu bauen

Nötig, wenn viele Rezepte dazugekommen sind. Die Quellen liegen nicht im Projekt; sie kommen in einen eigenen Ordner, hier `/tmp/wn`:

```bash
mkdir -p /tmp/wn && cd /tmp/wn
git clone --depth 1 https://github.com/hdaSprachtechnologie/odenet od
git clone --depth 1 https://github.com/globalwordnet/cili cili
npm pack wordnet-db@3.1.14 && tar xzf wordnet-db-3.1.14.tgz      # ergibt package/
```

Dann, in `tools/woerter`:

```bash
node rezepte.mjs /tmp/wn/rezepte.json
python3 bauen.py /tmp/wn /tmp/wn/rezepte.json /tmp/wn/roh.json
node filtern.mjs /tmp/wn/roh.json ../../app/assets/library/wortschatz.json
node --test ../test/wortschatz.test.mjs
```

- `anker.txt` legt für Rezepte, deren Name mehrdeutig ist, den gemeinten Begriff fest („Mutter“ ist hier ein Mensch und keine Schraube).
- `bauen.py` steigt im Netz der Oberbegriffe hinauf, bis ein Begriff kommt, den ein Rezept trifft. Bei Tieren, Pflanzen und Speisen darf es auch ein
  naher Geschwisterbegriff sein. Ein `/g`, `/k` oder `/farbe` hinter dem Rezept heißt: größer, kleiner oder in dieser Farbe.
- `filtern.mjs` wirft weg, was der Verstand schon ohne die Liste versteht.

Schimpfwörter und Wörter für Sexuelles und Gewalt an Menschen nimmt `bauen.py` nicht auf (`NEIN`). Das betrifft nur diese
Zuordnung; was GENESIS selbst erfindet und baut, wird nicht gefiltert.

## Lizenz

Die Datei ist aus OdeNet (CC BY-SA 4.0), WordNet (Princeton) und CILI (CC BY 4.0) abgeleitet und steht selbst unter CC BY-SA 4.0. Der Hinweis liegt
neben ihr: `app/assets/library/LIZENZ-wortschatz.txt`. Er muss mitgeliefert werden.
