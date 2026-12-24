// Erweiterungen – TERRA wächst, ohne dass der Kern umgebaut wird.
// Jede Erweiterung liegt in src/features/<name>/index.js und exportiert
//   export async function install(app) { … }
// Sie bekommt die fertig verdrahtete App (engine, world, cosmos, globe, ui, input, store, settings …)
// und hängt sich selbst ein: Ebenen im Kosmos (app.cosmos.addLayer), Ereignisse (core/events.js),
// eigene Texte (ui/i18n.js → extendStrings), eigene Oberfläche. Fehlt eine Erweiterung oder
// scheitert ihr Start, läuft TERRA ohne sie weiter.

export const FEATURES = ['imagery', 'live', 'companion', 'genesis', 'journeys', 'motion'];

export async function installFeatures(app) {
  app.features = {};
  for (const name of FEATURES) {
    try {
      const mod = await import(`./features/${name}/index.js`);
      app.features[name] = (await mod.install?.(app)) || mod;
    } catch (err) {
      console.info('[terra] Erweiterung nicht geladen:', name, err?.message || err);
    }
  }
}
