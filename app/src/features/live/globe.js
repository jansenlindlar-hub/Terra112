// Erdbeben auf dem Orbit-Globus: dieselben Pulse wie im Kosmos (cosmos/layers/quakes.js), von außen in die Szene
// des Globus gehängt – render/globe.js bleibt unberührt. Nur live (USGS, ab Magnitude 4,5, letzte 24 Stunden);
// folgt dem Schalter "Beben" der Anzeige. Beim ersten Mal sagt ein Hinweis, was die Pulse sind und woher sie kommen.

import { t } from '../../ui/i18n.js';
import { toast } from '../../ui/feedback.js';
import { makeQuakePoints, fillQuakePoints } from '../../cosmos/layers/quakes.js';

export function createGlobeQuakes(app, live) {
  const globe = app.globe, hub = live.hub;
  if (!globe?.scene?.add) return null;
  const points = makeQuakePoints();
  points.renderOrder = 3;
  const u = points.material.uniforms;
  // Der Globus kennt keine Erweiterungen je Bild: die Uhr der Pulse läuft beim Zeichnen mit
  points.onBeforeRender = (renderer) => { u.uTime.value = (performance.now() / 1000) % 3600; u.uPx.value = renderer.getPixelRatio() * 0.8; };
  globe.scene.add(points);
  let version = -1, at = 0, shown = [];

  return {
    points,
    get shown() { return shown; },
    /** Soll USGS gerade gefragt werden? (nur wenn der Globus zu sehen und die Ebene an ist) */
    get wanted() { return app.state === 'orbit' && live.layers.quakes?.enabled !== false && hub.mode === 'live'; },
    /** Einmal je Sekunde. */
    update() {
      const on = this.wanted, list = hub.live.quakes?.list, fresh = hub.live.quakes?.meta?.live;
      if (on && list && fresh && (version !== hub.version || Date.now() - at > 120000)) { version = hub.version; at = Date.now(); shown = fillQuakePoints(points, list, Date.now()); }
      points.visible = on && !!fresh && shown.length > 0;
      u.uGain.value = 1.1;
      // einmal erklären – aber keinem anderen Hinweis ins Wort fallen
      if (points.visible && !app.settings.hints?.liveQuakes && document.getElementById('toast')?.hidden) {
        app.settings.hints = { ...(app.settings.hints || {}), liveQuakes: 1 }; app.saveSettings?.();
        toast(t('liveGlobeQuakes', { n: shown.length }), 6500);
      }
    },
  };
}
