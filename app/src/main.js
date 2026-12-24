// Einstieg: startet die App, meldet den Service Worker an (für Offline-Start
// und "Zum Home-Bildschirm") und zeigt verständlich, wenn etwas nicht geht.

import { TerraApp } from './app.js';
import { host } from './platform/host.js';
import { toast } from './ui/feedback.js';
import { t } from './ui/i18n.js';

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
  const sw = navigator.serviceWorker, known = !!sw.controller;   // known: Diese Seite kommt schon aus einer gespeicherten Fassung
  const stand = () => caches.keys().then((keys) => { app.build = keys.find((k) => k.startsWith('terra-shell-'))?.slice(12) || ''; }).catch(() => {});
  stand();
  const anmelden = () => sw.register(new URL('../sw.js', import.meta.url), { updateViaCache: 'none' }).then((reg) => {
    // Vom Home-Bildschirm bleibt die App oft tagelang offen: beim Zurückkommen nachsehen, höchstens einmal je Stunde
    let asked = Date.now();
    if (known) setTimeout(() => reg.update().catch(() => {}), 5000);   // sonst lässt sich mancher Browser damit eine halbe Minute Zeit
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 36e5) { asked = Date.now(); reg.update().catch(() => {}); } });
  }).catch((err) => console.info('[terra] Kein Service Worker', err?.message || err));
  // boot.js lädt diese Datei nach – dann kann „load“ schon vorbei sein
  if (document.readyState === 'complete') anmelden(); else addEventListener('load', anmelden);
  // Eine neue Fassung ist vollständig geladen. Gesagt wird es nur am Globus, nie mitten in einer Tour.
  sw.addEventListener('controllerchange', () => {
    if (!known) { stand(); return; }
    const tell = () => { if (app.state === 'orbit' && !document.hidden) toast(t('updateReady'), 12000, { label: t('updateNow'), run: () => location.reload() }); else setTimeout(tell, 5000); };
    tell();
  });
}
