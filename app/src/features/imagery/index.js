// Luftbild-Ebene: echte Satellitenbilder als Grundfarbe des Geländes (optional, braucht Netz).
//
// Quelle: „Sentinel-2 cloudless 2016“ von EOX IT Services, CC BY 4.0 (Adresse in config.js). Nur
// dieser Jahrgang ist frei nutzbar – die Mosaike ab 2018 stehen unter einer Lizenz, die
// kommerzielle Nutzung ausschließt, und sind hier tabu.
//
// Die Bilder haben etwa 10 m je Bildpunkt. Sie färben darum nur die Landschaft: Wiese, Acker,
// Wald, Fels und die Fernsicht. Straßen, Wege, Wasser und Markierungen bleiben scharf aus den
// Kartendaten, und aus der Nähe gewinnen die Foto-Materialien des Bodens an Eigenfarbe
// (render/materials/ground.js, far.js). Geladen wird dreistufig wie alles andere
// (Welt-Paket → Cache des Geräts → Netz, data/tile-io.js); ein Paket darf also Luftbilder
// mitbringen ("imagery": { "path": "i/{z}/{x}/{y}.jpg", "ranges": { … } } in pack.json).
//
// In der eingebetteten Vorschau (kein Netz) ist die Ebene aus. Der Schalter steht im Menü unter
// Einstellungen; solange die Ebene aktiv ist, steht die verlangte Quellenangabe im Bild.

import { CONFIG } from '../../config.js';
import { host } from '../../platform/host.js';
import { extendStrings } from '../../ui/i18n.js';
import { bus } from '../../core/events.js';

extendStrings({
  de: {
    imagery: 'Luftbild (Sentinel-2)',
    imageryInfo: 'Färbt Landschaft und Fernsicht mit echten Satellitenbildern (etwa 10 m je Bildpunkt). Braucht Netz und lädt zusätzliche Daten.',
  },
  en: {
    imagery: 'Aerial imagery (Sentinel-2)',
    imageryInfo: 'Colours the landscape and the distant view with real satellite images (about 10 m per pixel). Needs a connection and loads additional data.',
  },
});

export async function install(app) {
  const src = CONFIG.sources.imagery || {};
  let override = null;
  try { override = new URLSearchParams(location.search).get('imagery'); } catch { /* kein Fenster */ }
  if (override) src.template = override;   // Tests: nachgestellte Quelle

  // Quellenangabe, sichtbar solange die Ebene aktiv ist
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./imagery.css', import.meta.url).href }));
  const credit = Object.assign(document.createElement('div'), { id: 'credit-imagery', className: 'credit-imagery', hidden: true, textContent: src.attribution || '' });
  document.getElementById('credit')?.after(credit);

  const api = {
    /** In der eingebetteten Vorschau gibt es kein Netz – dort ist die Ebene nicht wählbar (außer ein Paket bringt Bilder mit). */
    available: !!src.template && (!host.embedded || app.service.packs?.some((p) => p.imagery)),
    enabled: false,
    attribution: src.attribution || '',
    license: src.license || '',
    setEnabled(on) {
      api.enabled = !!on && api.available;
      app.settings.imagery = api.enabled;
      app.saveSettings();
      apply(true);
    },
  };

  function apply(reload) {
    const on = api.available && api.enabled;
    app.service.configure({ imageryTemplate: on ? src.template : null });
    app.world.tiles.imagery = on ? { maxZoom: src.maxZoom ?? 13 } : null;
    showCredit();
    if (reload && app.world.active) app.world.tiles.reset();
  }
  // Die Quellenangabe steht nur da, wenn das Bild auch gezeigt wird (die einfache Stufe zeichnet es nicht).
  function showCredit() { credit.hidden = !(api.available && api.enabled && app.engine.tierId !== 'low'); }
  bus.on('tile:ready', showCredit);

  api.enabled = api.available && (!!override || app.settings.imagery === true);
  apply(false);
  return api;
}
