// Einstieg: startet die App, meldet den Service Worker an (für Offline-Start
// und "Zum Home-Bildschirm") und zeigt verständlich, wenn etwas nicht geht.

import { TerraApp } from './app.js';
import { host } from './platform/host.js';
import { bus } from './core/events.js';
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

/** Ein Hinweis stört gerade niemanden: keine Tour, kein Film, kein Gespräch, kein Menü */
const ruhig = () => !document.hidden && !app.guide?.active && !app.ruht && (app.state === 'orbit' || app.state === 'world') && !['auftakt', 'menue', 'tour', 'film', 'sprich', 'mg'].some((k) => document.body.dataset[k]);
// Seit 0.24 gibt es die Bildstufe „Höchste“. Wer „Hoch“ sieht oder früher selbst heruntergestellt hat (und gepackte Bilder lesen kann, also ein neueres Telefon
// hält), erfährt das einmal, mit einer Taste dazu; umgestellt wird nichts von selbst
const kannMehr = () => app.engine?.level === 'high' || (['low', 'medium'].includes(app.settings.quality) && !!app.engine?.renderer?.extensions?.has('WEBGL_compressed_texture_astc'));
const stelleVor = () => {
  const S = app.settings; if (!S?.hints || S.hints.hoechste || S.quality === 'max' || new URLSearchParams(location.search).has('q')) return;
  if (app.state !== 'world' || !kannMehr() || !ruhig() || !document.getElementById('toast')?.hidden) { setTimeout(stelleVor, 5000); return; }
  S.hints.hoechste = true; app.saveSettings(); toast(t('neuHoechste'), 16000, { label: t('neuHoechsteAn'), run: () => app.setQuality('max') });
};
setTimeout(stelleVor, 40000);

if (!host.embedded && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  const sw = navigator.serviceWorker, known = !!sw.controller;   // known: Diese Seite kommt schon aus einer gespeicherten Fassung
  // Stand der Aktualisierung fürs Menü: wie viel von einer neuen Fassung schon geladen ist (null: keine unterwegs), ob sie ganz da ist, und sieh() fragt sofort nach
  const F = (app.fassung = { anteil: null, da: false, sieh: null }), sag = () => bus.emit('fassung', F);
  const anmelden = () => sw.register(new URL('../sw.js', import.meta.url), { updateViaCache: 'none' }).then((reg) => {
    // Vom Home-Bildschirm bleibt die App oft tagelang offen: beim Zurückkommen nachsehen, höchstens alle fünf Minuten, und beim Spielen jede Viertelstunde. Ist ein Laden
    // abgebrochen (Bildschirm aus, andere App), schon nach einer Minute: Der Service Worker macht dort weiter, wo er war
    let asked = Date.now(); const frage = () => { asked = Date.now(); return reg.update(); };
    F.sieh = async () => { await frage(); return F.da || !!(reg.installing || reg.waiting); };
    if (known) setTimeout(() => frage().catch(() => {}), 5000);   // sonst lässt sich mancher Browser damit eine halbe Minute Zeit
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > (F.anteil === null || F.da ? 3e5 : 6e4)) frage().catch(() => {}); });
    setInterval(() => { if (!document.hidden && !F.da && Date.now() - asked > 9e5) frage().catch(() => {}); }, 6e4);   // und wer lange am Stück spielt, erfährt es auch
  }).catch((err) => console.info('[terra] Kein Service Worker', err?.message || err));
  // boot.js lädt diese Datei nach – dann kann „load“ schon vorbei sein
  if (document.readyState === 'complete') anmelden(); else addEventListener('load', anmelden);
  // Der Service Worker einer neuen Fassung meldet, wie weit er ist. An diesem Wort erkennt er auch, dass diese Seite selbst Bescheid sagt (sw.js, wechsle)
  sw.addEventListener('message', (e) => { if (e.data?.type === 'fassung-laedt' && known && !F.da) { F.anteil = e.data.fertig / e.data.von; sag(); } });
  // Eine neue Fassung ist vollständig geladen. Im Menü steht es ab jetzt oben, als Hinweis erscheint es einmal, und nie mitten in einer Tour, einem Film oder einem Gespräch.
  sw.addEventListener('controllerchange', () => {
    if (!known) return;
    F.da = true; sag();
    const tell = () => { if (ruhig()) toast(t('updateReady'), 12000, { label: t('updateNow'), run: () => location.reload() }); else setTimeout(tell, 5000); };
    tell();
  });
}
