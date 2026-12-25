// TERRA Service Worker: macht die App installierbar und offline startfähig.
// - App-Hülle (Code, Schriften, Globus-Daten) wird beim Installieren gespeichert.
// - Welt-Pakete werden beim ersten Gebrauch gespeichert.
// - Die Bibliothek (Fotos, Modelle, Archivdaten) wird beim ersten Gebrauch gespeichert –
//   oder auf Wunsch komplett (Nachricht { type: 'cache-library' }, siehe Einstellungen).
// - Geodaten aus dem Netz verwaltet die App selbst (Cache "terra-tiles-v1").
// Die Dateiliste steht in sw-files.js und wird mit `npm run shell` neu erzeugt.

// Die Kennung dahinter trägt make-shell ein. Nur wenn sich diese Datei selbst ändert, bemerkt jeder Browser eine neue Fassung.
importScripts('sw-files.js?5ec614ab15');

const SHELL = `terra-shell-${self.TERRA_BUILD}`;
const PACKS = 'terra-packs-v1';
const LIBRARY = `terra-library-${self.TERRA_LIBRARY || '0'}`;
const isLibrary = (path) => path.includes('/assets/library/') || path.includes('/assets/live/');

self.addEventListener('install', (event) => {
  // „no-cache“ fragt bei jeder Datei nach, ob sie noch gilt. Sonst nähme der Browser, was er vor ein paar Minuten geladen hat
  // (GitHub Pages erlaubt das zehn Minuten lang), und alte Dateien stünden dauerhaft in der neuen Fassung.
  // Abgelegt wird jede Datei mit „no-cache“ im Kopf: Sonst hält Safari sie zehn Minuten lang für frisch, fragt nach einem Update
  // hier gar nicht erst nach und startet mit alten und neuen Dateien durcheinander.
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL), offen = [...self.TERRA_FILES];
    const hole = async () => {
      for (let f; (f = offen.pop()) !== undefined;) {
        const res = await fetch(new Request(f, { cache: 'no-cache' }));
        if (!res.ok) throw new Error(`${f}: ${res.status}`);
        const kopf = new Headers(res.headers);
        kopf.set('Cache-Control', 'no-cache'); kopf.delete('Content-Encoding'); kopf.delete('Content-Length');
        await shell.put(f, new Response(await res.arrayBuffer(), { status: 200, headers: kopf }));
      }
    };
    await Promise.all(Array.from({ length: 12 }, hole));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('terra-shell-') && key !== SHELL) await caches.delete(key);
      if (key.startsWith('terra-library-') && key !== LIBRARY) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // fremde Server: nicht anfassen

  event.respondWith((async () => {
    const shell = await caches.open(SHELL);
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
      const lib = await caches.open(LIBRARY);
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
    const lib = await caches.open(LIBRARY);
    const files = self.TERRA_LIBRARY_FILES || [];
    let done = 0, failed = 0;
    if (!files.length) event.source?.postMessage({ type: 'cache-library-progress', done: 0, total: 0, failed: 0 });
    for (const file of files) {
      try { if (!(await lib.match(file))) { const res = await fetch(file); if (res.ok) await lib.put(file, res); else failed++; } } catch { failed++; }
      done++;
      if (done % 8 === 0 || done === files.length) event.source?.postMessage({ type: 'cache-library-progress', done, total: files.length, failed });
    }
  })());
});
