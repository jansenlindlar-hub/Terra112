# TERRA hosten – mit vollem Umfang

TERRA ist eine statische Web-App: Der Ordner `app/` ist alles, was ein Server ausliefern muss.
Es gibt keinen Build-Schritt und keinen eigenen Server-Code. Lokal und gehostet läuft derselbe
Stand; gehostet kommen die Dinge dazu, die Netz brauchen (jeder Ort der Erde, Wetter, Luftbild,
Live-Daten aus dem All).

## 1. Hochladen

1. `npm install` (nur für die Werkzeuge) und `npm run shell` – das schreibt `app/sw-files.js`,
   die Liste für den Offline-Start. **Nach jeder Änderung an `app/` erneut ausführen.**
2. Den Inhalt von `app/` auf einen beliebigen statischen Dienst legen (eigener Webserver,
   GitHub Pages, Netlify, Cloudflare Pages, S3 …). Die App nutzt nur relative Adressen und läuft
   auch in einem Unterordner.
3. **HTTPS ist Pflicht** (Service Worker, Standort, Installieren als App).

Worauf der Server achten muss:

| Punkt | Warum |
|---|---|
| Richtige Typen: `.js` → `text/javascript`, `.json` → `application/json`, `.webmanifest` → `application/manifest+json`, `.glb` → `model/gltf-binary`, `.woff2` → `font/woff2` | Module laden sonst nicht |
| `sw.js` nicht lange zwischenspeichern (`Cache-Control: no-cache`) | sonst kommen Aktualisierungen verspätet an. Die zehn Minuten von GitHub Pages sind kein Problem: Beim Laden einer neuen Fassung fragt die App bei jeder Datei nach |
| Alles andere darf lange gespeichert werden | die App prüft selbst über die Build-Kennung |
| Kompression (gzip/brotli) für `.js`, `.json`, `.css` | `three.min.js` und die Daten schrumpfen auf etwa ein Drittel |

Größe: Die Hülle (Code, Schriften, Globus-Daten) ist klein und wird beim ersten Besuch
gespeichert. Die **Bibliothek** (`app/assets/library/`: Fotos, Materialien, Modelle) wird nach
Bedarf geladen – Weltraum-Aufnahmen erst im Orbit, Stadtmaterialien erst bei der Landung – und
danach vom Service Worker behalten. In den Einstellungen gibt es „Für offline speichern“, das die
ganze Bibliothek auf einmal holt.

### GitHub Pages (Testseite)

Für GitHub Pages liegt alles bereit: `.github/workflows/pages.yml` veröffentlicht den Ordner `app/`
bei jeder Änderung auf `main`. Solange Pages im Repository nicht eingeschaltet ist, tut der Ablauf
nichts.

1. Einschalten: im Repository **Settings → Pages → Source: „GitHub Actions“**.
2. Den Ablauf einmal von Hand starten (**Actions → „TERRA auf GitHub Pages“ → Run workflow**) oder
   etwas an `app/` ändern.
3. Die Seite liegt dann unter `https://<dein-name>.github.io/<repository>/`.

Was man vorher wissen muss:

- **Die Seite ist öffentlich.** Wer die Adresse kennt, kann sie öffnen – auch wenn das Repository
  privat ist. Einen Zugriffsschutz für Pages gibt es nur im Enterprise-Tarif von GitHub.
- **Privates Repository:** Pages aus einem privaten Repository braucht GitHub Pro (oder Team,
  Enterprise). Mit dem kostenlosen Konto muss das Repository öffentlich sein, der Code ist dann
  für alle lesbar.
- **Suchmaschinen:** Der Ablauf setzt in die veröffentlichte Kopie `noindex, nofollow`. Für den
  öffentlichen Start die Repository-Variable `TERRA_INDEXABLE` auf `yes` setzen.
- **Wieder abschalten:** in **Settings → Pages** die Seite zurückziehen (Unpublish).
- **Live-Daten:** Pages liefert nur Dateien aus. Den Proxy aus Abschnitt 2 muss, wer ihn braucht,
  woanders betreiben.

Soll wirklich nur ein Mensch hineinkommen, braucht es einen Dienst mit Anmeldung davor, zum Beispiel
Cloudflare Pages mit Cloudflare Access (für kleine Gruppen kostenlos): Repository verbinden,
Ausgabeordner `app`, kein Build-Befehl, dann die Zugriffsregel einschalten.

## 2. Was gehostet dazukommt

| Was | Quelle | Schlüssel nötig | Von mir geprüft |
|---|---|---|---|
| Jeder Ort der Erde (Gebäude, Straßen, Namen) | OpenFreeMap (OpenStreetMap-Daten) | nein | nur gegen nachgestellte Server im selben Format |
| Relief | AWS Terrain Tiles (Terrarium) | nein | ebenso |
| Wetter und Zeitzone am Ort | Open-Meteo | nein | ebenso |
| Ortssuche | Photon (Komoot) | nein | nein |
| Luftbild auf dem Gelände | EOX Sentinel-2 cloudless 2016 (CC BY 4.0) | nein | nur gegen künstliche Kacheln |
| Weltraumwetter, Sonnenstürme, Polarlicht | NOAA SWPC, NASA DONKI | nein (`DEMO_KEY`, siehe unten) | nur gegen nachgestellte Daten im dokumentierten Format |
| ISS und Raumstationen | CelesTrak | nein | ebenso |
| Erdbeben, Asteroiden-Vorbeiflüge | USGS, NASA/JPL | nein | ebenso |

Meine Arbeitsumgebung erreicht keinen dieser Server. Die Formate sind nach deren Dokumentation
gebaut und gegen nachgestellte Antworten geprüft – der erste echte Start ist also der eigentliche
Test. Alle Adressen stehen in `app/src/config.js` (`CONFIG.sources`) und lassen sich dort oder über
`window.TERRA_CONFIG` vor dem Laden ändern. Fällt eine Quelle aus, läuft TERRA ohne sie weiter und
sagt es in der Anzeige.

### Erster Start: so prüfst du die Quellen

1. Seite öffnen, an einen Ort außerhalb von Zürich reisen: Baut sich die Stadt auf, funktionieren
   Kacheln und Relief. Das Menü „Über TERRA“ nennt, woher die Daten gerade kommen.
2. In den Kosmos wechseln, die Anzeige „Weltraumwetter“ öffnen, dort „Quellen“: Je Dienst steht
   „abgerufen …“ oder der Fehler.
3. Meldet ein Dienst einen Fehler, obwohl seine Adresse im Browser direkt aufgeht, verweigert er
   den Zugriff aus fremden Seiten (CORS). Dafür ist der Proxy da (nächster Abschnitt).

### Proxy für Dienste ohne Browser-Freigabe

Ob NOAA, NASA, CelesTrak und JPL Browser-Zugriffe von deiner Adresse erlauben, ließ sich aus
deren Dokumentation nicht sicher belegen. Für die, die es nicht tun, trägst du einen Vorsatz ein:

```js
// vor dem Laden der App, z. B. in index.html
window.TERRA_CONFIG = { sources: { live: { proxy: 'https://dein-proxy.example/?url=', proxyFor: ['donki', 'celestrak'] } } };
```

Ein passender Proxy ist wenige Zeilen lang – hier als Cloudflare Worker, der nur die fünf
Datendienste durchlässt (kein offener Proxy):

```js
const ALLOWED = ['services.swpc.noaa.gov', 'api.nasa.gov', 'earthquake.usgs.gov', 'celestrak.org', 'ssd-api.jpl.nasa.gov'];
export default {
  async fetch(request) {
    const target = new URL(request.url).searchParams.get('url');
    let url;
    try { url = new URL(target); } catch { return new Response('url fehlt', { status: 400 }); }
    if (url.protocol !== 'https:' || !ALLOWED.includes(url.hostname)) return new Response('nicht erlaubt', { status: 403 });
    const upstream = await fetch(url, { cf: { cacheTtl: 120 } });
    const headers = new Headers(upstream.headers);
    headers.set('Access-Control-Allow-Origin', '*');           // oder gezielt deine Adresse
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
```

Für NASA DONKI gilt mit dem Vorgabe-Schlüssel `DEMO_KEY` eine Grenze von 30 Abrufen je Stunde
und Netzadresse. Für eine öffentliche Seite einen eigenen, kostenlosen Schlüssel bei api.nasa.gov
holen und in `CONFIG.sources.live.donkiKey` eintragen.

### Reisebegleiter

Gehostet spricht der Begleiter ohne weiteres Zutun aus Wikipedia (Artikel rund um den Standpunkt,
Abruf direkt aus dem Browser, Text CC BY-SA 4.0 mit Link) und fällt ohne Netz auf die Kartendaten
zurück. Für einen KI-Begleiter wie in der Claude-App braucht es einen eigenen kleinen Dienst, der
ein Sprachmodell anspricht – der Schlüssel dafür gehört auf den Server, nie in die App:

```js
// app/src/config.js
companion: { endpoint: 'https://dein-dienst.example/companion', wikipedia: true },
```

Der Dienst bekommt `POST { prompt, lang }` (der Prompt enthält die Regeln und die Ortsdaten) und
antwortet mit `{ "text": "…" }`. Ungeprüft: Dieser Weg ist gebaut, aber gegen keinen echten Dienst gelaufen.

## 3. Regeln der Quellen und Nennungen

- Die Kartendaten sind © OpenStreetMap-Mitwirkende (ODbL); die Nennung steht in der App und muss
  sichtbar bleiben. OpenFreeMap, Open-Meteo und Photon sind freie Dienste ohne Garantie – für
  viel Verkehr eigene Kachel-Server oder ein bezahltes Angebot einplanen (die Adresse ist eine
  Zeile in der Konfiguration, das Format bleibt gleich).
- Luftbild: „Sentinel-2 cloudless – https://s2maps.eu by EOX IT Services GmbH (Contains modified
  Copernicus Sentinel data 2016 & 2017)“ – wird eingeblendet, sobald die Ebene sichtbar ist.
  Nur der Jahrgang 2016 ist frei für jede Nutzung; die neueren sind es nicht.
- Bibliothek: `docs/CREDITS.md` listet jede Datei mit Urheber und Lizenz; dieselbe Liste zeigt
  die App unter „Über TERRA“. Bei CC-BY-Material (z. B. Solar System Scope, ESO/S. Brunier) ist
  diese Nennung die Bedingung der Nutzung – nicht entfernen.
- Die Figuren stammen aus Microsofts Rocketbox-Bibliothek (MIT), der Raumanzug aus NASAs
  3D-Ressourcen (gemeinfrei; Flagge und Abzeichen sind entfernt, und TERRA darf nicht den Eindruck
  erwecken, von der NASA zu stammen oder empfohlen zu sein).

## 4. Als App

- **Installieren (PWA):** Im Browser „Zum Startbildschirm“. Danach startet TERRA ohne
  Adressleiste und – mit gespeicherter Bibliothek – ohne Netz (dann mit den mitgelieferten und
  bereits besuchten Orten).
- **Native Hülle (iOS/Android):** `capacitor.config.json` liegt bei (`webDir: app`). Nicht gebaut
  und nicht geprüft; in einer nativen Hülle entfällt die CORS-Frage für die Live-Daten, wenn die
  Abrufe über das native HTTP-Plugin laufen.

## 5. Bibliothek neu aufbauen

Die mitgelieferte Bibliothek ist fertig. Wer sie neu erzeugen oder erweitern will:
`npm run assets` lädt jede Datei aus ihrer Originalquelle (Adressen und Lizenzen in
`tools/assets/sources/*.json`) und bringt sie auf Größe; `node tools/assets/index.mjs` schreibt
danach das Verzeichnis und `docs/CREDITS.md`. Einzelne Modelle (Figuren, Raumanzug, Bäume) haben
eigene Umwandlungs-Skripte unter `tools/assets/scripts/` mit zusätzlichen Abhängigkeiten – die
jeweilige Bereichs-Doku (`docs/avatar.md`, `docs/ground.md` …) nennt sie.
