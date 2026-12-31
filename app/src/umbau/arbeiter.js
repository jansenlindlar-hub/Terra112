// Vorraum für Worker, solange ein Umbau läuft: erst die Bremse fürs Netz, dann das eigentliche Programm.
// Der Startcode (boot.js) schickt jeden Worker hier durch; die erste Nachricht nennt die Adresse des Programms. (Hinter einem
// Doppelkreuz in der Adresse ginge sie verloren, sobald ein Service Worker die Datei ausliefert.) Was danach ankommt, bevor
// das Programm geladen ist, wartet solange.

// Die eigene Adresse nennt import.meta.url; self.location wäre die blob-Adresse, über die boot.js diese Datei aufruft
const HIER = import.meta.url, hier = new URL(HIER).origin, echt = self.fetch.bind(self), eimer = new Map();
// Dieselben Server und Mengen wie in boot.js, geteilt durch die höchstens drei Worker, die Kacheln holen
const HOSTS = { 'tiles.openfreemap.org': [40, 0.7], 's3.amazonaws.com': [16, 0.3], 'tiles.maps.eox.at': [60, 1] };
const fetch = (was, o) => {
  let u; try { u = new URL(was instanceof Request ? was.url : String(was), HIER); } catch { return Promise.reject(new TypeError('Umbau: unlesbare Adresse')); } if (u.origin === hier || u.protocol === 'blob:' || u.protocol === 'data:') return echt(was instanceof Request ? was : u.href, o);
  const [max, je] = HOSTS[u.hostname] || [0, 0], t = performance.now() / 1000, e = eimer.get(u.hostname) || { n: max, t }; e.n = Math.min(max, e.n + (t - e.t) * je); e.t = t; eimer.set(u.hostname, e); if (e.n < 1) return Promise.reject(new TypeError(`Umbau: ${u.hostname} ${max ? 'genug gefragt' : 'ist fremd'}`)); e.n--; return echt(was, o);
};
// Wieder entfernbar, denn manche Worker machen selbst noch alles zu (src/evolve/worker.js); zurück zum echten fetch führt nichts
for (let o = self; o; o = Object.getPrototypeOf(o)) if (Object.hasOwn(o, 'fetch')) { try { delete o.fetch; } catch { /* dann verdeckt es die nächste Zeile */ } }
Object.defineProperty(self, 'fetch', { value: fetch, writable: false, configurable: true });
for (const k of ['XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'RTCPeerConnection', 'Worker', 'SharedWorker', 'importScripts']) if (k in self) try { Object.defineProperty(self, k, { value: undefined, writable: false, configurable: true }); } catch { /* gehört dem Browser */ }

let ziel = null; const wartet = [];
self.addEventListener('message', function halte(e) {
  if (ziel !== null) { e.stopImmediatePropagation(); wartet.push(e); return; } ziel = String(e.data?.umbauZiel || ''); e.stopImmediatePropagation();
  import(ziel).then(() => { self.removeEventListener('message', halte); for (const x of wartet.splice(0)) self.dispatchEvent(new MessageEvent('message', { data: x.data, ports: [...x.ports] })); }, (err) => { setTimeout(() => { throw err; }); });
});
