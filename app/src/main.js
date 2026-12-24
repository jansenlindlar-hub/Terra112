// Einstieg: startet die App, meldet den Service Worker an (für Offline-Start
// und "Zum Home-Bildschirm") und zeigt verständlich, wenn etwas nicht geht.

import { TerraApp } from './app.js';
import { host } from './platform/host.js';

const app = new TerraApp();
globalThis.__terra = app; // für Tests und zum Erkunden in der Konsole

app.start().catch((err) => {
  console.error('[terra] Start fehlgeschlagen', err);
  const veil = document.getElementById('veil');
  veil.classList.add('is-on', 'is-boot');
  document.getElementById('veil-name').textContent = 'TERRA';
  const webgl = /webgl|context/i.test(String(err?.message || err));
  document.getElementById('veil-meta').textContent = webgl
    ? 'Dieses Gerät oder dieser Browser stellt kein WebGL 2 bereit. TERRA braucht es für die 3D-Welt.'
    : `TERRA konnte nicht starten. Bitte die Seite neu laden.\n(${String(err?.message || err).slice(0, 140)})`;
});

if (!host.embedded && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch((err) => console.info('[terra] Kein Service Worker', err?.message || err));
  });
}
