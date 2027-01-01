// TERRA Service Worker: macht die App installierbar und offline startfähig.
// - App-Hülle (Code, Schriften, Globus-Daten) wird beim Installieren gespeichert.
// - Welt-Pakete werden beim ersten Gebrauch gespeichert.
// - Die Bibliothek (Fotos, Modelle, Archivdaten) wird beim ersten Gebrauch gespeichert –
//   oder auf Wunsch komplett (Nachricht { type: 'cache-library' }, siehe Einstellungen).
// - Geodaten aus dem Netz verwaltet die App selbst (Cache "terra-tiles-v1").
// Die Dateiliste mit Prüfsummen steht in sw-files.js und wird mit `npm run shell` neu erzeugt.

// Die Kennung dahinter trägt make-shell ein. Nur wenn sich diese Datei selbst ändert, bemerkt jeder Browser eine neue Fassung.
importScripts('sw-files.js?10f8e5e6f5');

const HUELLE = 'terra-shell-', SHELL = HUELLE + self.TERRA_BUILD;
const PACKS = 'terra-packs-v1';
// Die Fotos der vorigen Fassung gelten weiter, wenn sich an keiner Datei etwas geändert hat (das prüft make-shell). Sonst müsste ein Telefon jedes Bild nach jeder Aktualisierung noch einmal laden.
const BIBLIOTHEKEN = [self.TERRA_LIBRARY || '0', ...(self.TERRA_LIBRARY_ERBT || [])].map((k) => `terra-library-${k}`);
let bibName;
const bibliothek = () => (bibName ||= caches.keys().then((da) => BIBLIOTHEKEN.find((n) => da.includes(n)) || BIBLIOTHEKEN[0]).catch(() => { bibName = null; return BIBLIOTHEKEN[0]; }));
const MERK = 'terra-seiten';
const DATEIEN = self.TERRA_FILES, SUMMEN = self.TERRA_SUMS;
const isLibrary = (path) => path.includes('/assets/library/') || path.includes('/assets/live/');
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const seiten = (type = 'window') => self.clients.matchAll({ includeUncontrolled: true, type });

// ── Eine neue Fassung holen ──
// Ein Telefon unterbricht dabei gern: Bildschirm aus, andere App, Funkloch, Absturz. Darum:
// · Was schon da ist, bleibt liegen. Der nächste Versuch macht dort weiter und fängt nicht von vorn an.
// · Was sich seit der vorigen Fassung nicht geändert hat, kommt aus deren Hülle und nicht noch einmal aus dem Netz.
// · Reißt eine Verbindung ab, wird nur diese Datei noch einmal geholt.
// Ob eine Datei wirklich zu dieser Fassung gehört, entscheidet ihre Prüfsumme.
self.addEventListener('install', (event) => { event.waitUntil(holeFassung().then(() => self.skipWaiting())); });

async function holeFassung() {
  const shell = await caches.open(SHELL), da = new Set((await shell.keys()).map((r) => r.url)), von = DATEIEN.length, vorige = [];
  const offen = DATEIEN.map((_, i) => i).filter((i) => !da.has(new URL(DATEIEN[i], self.location).href));
  for (const k of await caches.keys()) if (k.startsWith(HUELLE) && k !== SHELL) vorige.push(await caches.open(k));
  let fertig = von - offen.length, gesagt = 0;
  const sage = async () => { gesagt = Date.now(); for (const c of await seiten()) c.postMessage({ type: 'fassung-laedt', fertig, von }); };
  const einer = async () => { for (let i; (i = offen.shift()) !== undefined;) { await holeDatei(i, shell, vorige); fertig++; if (Date.now() - gesagt > 600) sage(); } };
  await Promise.all(Array.from({ length: 12 }, einer));
}

async function holeDatei(i, shell, vorige) {
  const f = DATEIEN[i];
  for (const alt of vorige) { const r = await alt.match(f); if (r && await passt(i, await r.clone().arrayBuffer())) return shell.put(f, r); }
  for (let versuch = 0; ; versuch++) {
    try {
      // „no-cache“ fragt nach, ob die Datei noch gilt. Sonst nähme der Browser, was er vor ein paar Minuten geladen hat (GitHub Pages
      // erlaubt das zehn Minuten lang). Ab dem zweiten Versuch wird sie ganz neu geholt, ab dem vierten an jedem Zwischenspeicher vorbei.
      const res = await fetch(new Request(versuch > 2 ? `${f}?${self.TERRA_BUILD}-${versuch}` : f, { cache: versuch ? 'reload' : 'no-cache', signal: AbortSignal.timeout?.(40000) }));
      if (!res.ok) throw new Error(`${f}: ${res.status}`);
      const b = await res.arrayBuffer();
      if (!await passt(i, b)) throw new Error(`${f}: gehört zu einer anderen Fassung`);
      // Abgelegt wird mit „no-cache“ im Kopf: Sonst hält Safari die Datei zehn Minuten lang für frisch, fragt nach einem Update
      // hier gar nicht erst nach und startet mit alten und neuen Dateien durcheinander.
      const kopf = new Headers(res.headers);
      kopf.set('Cache-Control', 'no-cache'); kopf.delete('Content-Encoding'); kopf.delete('Content-Length');
      return await shell.put(f, new Response(b, { status: 200, headers: kopf }));
    } catch (err) {
      if (versuch === 7) throw err;
      await warte(Math.min(15000, 400 * 2 ** versuch) * (0.7 + 0.6 * Math.random()));
    }
  }
}

/** Stimmt die Prüfsumme (die ersten sechs Bytes von SHA-256)? index.html bekommt beim Veröffentlichen eine Zeile für Suchmaschinen dazu, die zählt nicht. */
async function passt(i, b) {
  if (DATEIEN[i] === './' || DATEIEN[i] === 'index.html') b = new TextEncoder().encode(new TextDecoder().decode(b).replace(/\n<meta name="robots"[^>]*>/, ''));
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
  let s = '';
  for (let k = 0; k < 6; k++) s += d[k].toString(16).padStart(2, '0');
  return s === SUMMEN.slice(i * 12, i * 12 + 12);
}

// ── Der Wechsel ──
// Läuft noch eine Seite aus der vorigen Fassung, bekommt sie bis zu ihrem Ende deren Dateien. Alte und neue Teile gemischt brächten sie zum Absturz.
let zettel; // { von: Hülle der vorigen Fassung, alt: [Kennungen ihrer Seiten], neu: ist schon eine neue Seite offen? } oder null; steht auch im Speicher, falls der Service Worker neu startet
const lies = async () => { if (zettel === undefined) { const r = await (await caches.open(MERK)).match('seiten'); if (zettel === undefined) zettel = r ? await r.json() : null; } return zettel; };
const merke = async (z) => { zettel = z; const c = await caches.open(MERK); if (z) await c.put('seiten', new Response(JSON.stringify(z))); else await c.delete('seiten'); };

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const offen = await seiten('all'), namen = await caches.keys(), bib = await bibliothek();
    let von = null;
    for (const k of namen) {
      if (k.startsWith('terra-library-') && k !== bib) await caches.delete(k);
      if (!k.startsWith(HUELLE) || k === SHELL) continue;
      // Die älteste vollständige Hülle ist die laufende; spätere sind abgebrochene Versuche
      if (!von && offen.length && await (await caches.open(k)).match('index.html')) von = k; else await caches.delete(k);
    }
    await merke(von ? { von, alt: offen.map((c) => c.id) } : null);
    await self.clients.claim();
    if (von) wechsle(von, offen).catch(() => {}); // nicht abwarten: Der Seitenaufruf käme sonst nie dran
  })());
});

/**
 * Seit 0.23.1 sagt eine Seite selbst, dass eine neue Fassung da ist, und startet erst neu, wenn jemand tippt. Ältere taten das nur am
 * Globus, also fast nie: Sie starten hier einmal von selbst neu. Welche Art es ist, steht in der main.js, aus der sie läuft.
 */
async function wechsle(von, offen) {
  const main = await (await caches.open(von)).match('src/main.js');
  if (!main || (await main.text()).includes('fassung-laedt')) return;
  await warte(1500);
  for (const c of offen) if (c.type === 'window') c.navigate?.(c.url).catch(() => {});
}

/** Ist die letzte Seite der vorigen Fassung zu, geht auch ihre Hülle. */
async function raeumeAuf() {
  const z = await lies();
  if (!z) return;
  for (const id of z.alt) if (await self.clients.get(id)) return;
  await caches.delete(z.von);
  await merke(null);
}

/** Aus welcher Hülle diese Anfrage bedient wird. Bis die erste neue Seite aufgeht, gehört alles noch zur alten, auch ihre Arbeiter, die eigene Kennungen haben. */
async function huelleFuer(event) {
  const z = await lies();
  if (!z) return SHELL;
  if (event.request.mode === 'navigate') {
    if (!z.neu) { z.neu = true; await merke(z); }
    try { event.waitUntil(warte(12000).then(raeumeAuf)); } catch { /* dann beim nächsten Start */ }
    return SHELL;
  }
  const id = event.clientId;
  if (id && !z.neu && !z.alt.includes(id)) { z.alt.push(id); await merke(z); }
  return z.alt.includes(id) ? z.von : SHELL;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // fremde Server: nicht anfassen

  event.respondWith((async () => {
    const shell = await caches.open(await huelleFuer(event).catch(() => SHELL)); // ein klemmender Merkzettel darf die App nie aufhalten
    if (req.mode === 'navigate') {
      // Seitenaufruf: die gespeicherte Hülle, damit Seite und Code immer aus derselben Fassung sind. Eine neue Fassung lädt
      // der Browser nebenbei als Ganzes; sie gilt ab dem nächsten Start (main.js sagt Bescheid).
      const stored = (await shell.match('index.html')) || (await shell.match('./'));
      if (stored) return stored;
      try { return await fetch(req); } catch { return Response.error(); }
    }
    const hit = await shell.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (url.pathname.includes('/packs/')) {
      const packs = await caches.open(PACKS);
      const stored = await packs.match(req);
      if (stored) return stored;
      const res = await fetch(req);
      if (res.ok) packs.put(req, res.clone());
      return res;
    }
    if (isLibrary(url.pathname)) {
      const lib = await caches.open(await bibliothek());
      const stored = await lib.match(req);
      if (stored) return stored;
      const res = await fetch(req);
      if (res.ok) lib.put(req, res.clone());
      return res;
    }
    return fetch(req);
  })());
});

// Die ganze Bibliothek für den Offline-Gebrauch holen – meldet den Fortschritt zurück.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'cache-library') return;
  event.waitUntil((async () => {
    const lib = await caches.open(await bibliothek());
    // Von Bildern, die es gepackt und ungepackt gibt, nur die Hälfte, die dieses Gerät zeigen kann
    const ohne = new Set(event.data.gepackt === undefined ? [] : self.TERRA_LIBRARY_NUR?.[event.data.gepackt ? 'roh' : 'gepackt'] || []);
    const files = (self.TERRA_LIBRARY_FILES || []).filter((_, i) => !ohne.has(i));
    let done = 0, failed = 0;
    if (!files.length) event.source?.postMessage({ type: 'cache-library-progress', done: 0, total: 0, failed: 0 });
    for (const file of files) {
      try { if (!(await lib.match(file))) { const res = await fetch(file); if (res.ok) await lib.put(file, res); else failed++; } } catch { failed++; }
      done++;
      if (done % 8 === 0 || done === files.length) event.source?.postMessage({ type: 'cache-library-progress', done, total: files.length, failed });
    }
  })());
});
