// Polarlicht am Boden: Steht laut Daten am Ort des Spielers Polarlicht am Himmel, zeigt es der Himmel (render/sky.js).
//
// Woher es kommt:  live aus dem OVATION-Raster von NOAA (bzw. dem Kp-Modell, wenn das Raster fehlt) für die Uhrzeit
//                  der Welt; liegt diese Uhr im Archiv-Zeitraum ("Archiv-Nacht"), aus dem Archiv-Ereignis.
// Was daraus wird: Lage des Leuchtbandes (Entfernung polwärts, Breite), Stärke und Rotanteil – der Himmel rechnet
//                  daraus perspektivisch, wie hoch es steht. Ob man es sieht, entscheiden Dunkelheit und Wolken des Ortes.
// Die Archiv-Nacht: versetzt die Uhr der Welt in die Sturmnacht vom 10./11. Mai 2024 (Ortsmitternacht nahe dem
//                  Höhepunkt). Sonne, Mond und Sterne stehen dann, wie sie damals standen. Das Wetter jener Nacht ist
//                  nicht Teil des Archivs: TERRA nimmt klaren Himmel an und sagt das.

import { t } from '../../ui/i18n.js';
import { toast } from '../../ui/feedback.js';
import { compassWord } from '../../ui/i18n.js';

const HOUR = 3600000, DAY = 86400000;

export function createGround(app, live) {
  const hub = live.hub, sky = app.engine.sky, env = app.world.env;
  let told = '', chip = null, smooth = 0, last = null, prevTime = 0;
  sky.setAuroraQuality?.(app.engine.tierId === 'high' ? 16 : app.engine.tierId === 'low' ? 6 : 10);

  const ground = {
    /** Was der Himmel gerade zeigt: { strength, distance, width, bearing, red, model, quality } oder null. */
    get state() { return last; },
    night: null,

    /** Einmal je Sekunde: Daten → Himmel. */
    update() {
      if (!sky.setAurora) return;
      if (app.state !== 'world' && app.state !== 'loading' && app.state !== 'travel') { sky.setAurora(null); last = null; smooth = 0; if (this.night && app.state === 'orbit') this.setNight(false); return; }
      const time = env.now();
      // Die Uhr ist gesprungen (Archiv-Nacht betreten oder verlassen, Zeit verstellt): nichts vom alten Himmel nachleuchten lassen
      if (Math.abs(time - prevTime) > 30 * 60000) { smooth = 0; last = null; }
      prevTime = time;
      const inArchive = !!hub.archive && time > hub.archive.range[0] - HOUR && time < hub.archive.range[1] + HOUR;
      if (inArchive !== (hub.mode === 'archive')) hub.setMode(inArchive ? 'archive' : 'live');
      if (!inArchive && env.state.night > 0.25) hub.need('ovation');
      const a = hub.auroraAtPlace(time, env.lat, env.lon);
      let target = 0;
      // Nur wenn es vom Ort aus über den Horizont reicht (Oberkante in 300 km Höhe) – sonst bleibt der Himmel leer
      if (a && a.peak >= 8 && (a.overhead >= 8 || a.elev >= 0.8)) {
        const kp = hub.kpAt(time)?.kp ?? a.kp ?? 3;
        target = Math.min(1, Math.max(0, (a.peak - 5) / 60) ** 0.85);
        // Das Kp-Modell sagt nur, WO das Oval liegt (nicht wie hell es ist): bei ruhigem Feld leuchtet es schwach.
        // OVATION bringt die Stärke schon mit.
        if (a.model !== 'OVATION') target *= Math.max(0.3, Math.min(1, 0.3 + 0.14 * kp));
        last = { strength: target, distance: a.center, width: Math.max(110, a.spread * 1.15), bearing: a.poleBearing, red: Math.max(0, Math.min(1, (kp - 4.5) / 4)), toward: a.bearing, model: a.model, quality: a.quality, elev: a.elev, overhead: a.overhead, kp };
      }
      smooth += (target - smooth) * 0.35;                       // weich ein- und ausblenden
      if (smooth < 0.01 || !last) { sky.setAurora(null); if (target === 0) last = null; return; }
      sky.setAurora({ ...last, strength: smooth });
      // einmal je Ort Bescheid sagen – mit Quelle
      const dark = env.state.night > 0.7 && (env.weather?.clouds ?? 0) < 0.75, key = `${env.lat.toFixed(1)},${env.lon.toFixed(1)},${hub.mode}`;
      if (app.state === 'world' && dark && target > 0 && smooth > 0.12 && (last.overhead >= 12 || last.elev >= 5) && told !== key) {
        told = key;
        const src = inArchive ? t('liveGroundArchive') : last.model === 'OVATION' ? t('liveModelOvation') : t('liveModelKpLong');
        toast(last.overhead >= 40 ? t('liveGroundAuroraOver', { src }) : t('liveGroundAurora', { dir: compassWord(Number.isFinite(last.toward) ? last.toward : last.bearing), src }), 6500);
      }
    },

    /** Archiv-Nacht ein- oder ausschalten. */
    async setNight(on, place = null) {
      if (on) {
        const a = hub.archive || (await live.archiveReady);
        if (!a || !place) return false;
        // Ortsmitternacht (nach dem Längengrad), die dem Höhepunkt des Sturms am nächsten liegt
        const peak = a.boundary?.peak ?? a.start;
        let tN = Date.UTC(2024, 4, 11) - (place.lon / 15) * HOUR;
        while (tN - peak > DAY / 2) tN -= DAY;
        while (peak - tN > DAY / 2) tN += DAY;
        this.night = { t: tN, place, liveWeather: env.liveWeather };
        env.liveWeather = false;                                 // das Wetter von damals ist nicht belegt → klar
        env.timeOffset = tN - Date.now(); env._clock = 99;
        if (app.state === 'cosmos') app.leaveCosmos();
        this._chip(true);
        await app.travelTo({ lat: place.lat, lon: place.lon, name: place.name });
        return true;
      }
      if (!this.night) return false;
      env.liveWeather = this.night.liveWeather; env.timeOffset = 0; env._clock = 99;
      this.night = null; this._chip(false);
      if (hub.mode === 'archive' && app.state !== 'cosmos') hub.setMode('live');
      if (app.world.active) env.refreshWeather();
      return true;
    },

    /** Kennzeichen im HUD: in der Archiv-Nacht steht dort immer, dass es Archiv ist. */
    _chip(on) {
      if (on && !chip) {
        chip = document.createElement('button');
        chip.type = 'button'; chip.className = 'live-chip'; chip.dataset.state = 'archive';
        chip.innerHTML = '<i class="live-dot"></i><span class="live-chip-text"></span><b class="live-chip-kp"></b>';
        chip.addEventListener('click', () => { this.setNight(false); toast(t('liveNightBack'), 2400); });
        (document.querySelector('#hud .place') || document.getElementById('hud')).append(chip);
      }
      if (chip) { chip.hidden = !on; chip.children[1].textContent = t('liveNightBadge'); chip.children[2].textContent = '✕'; chip.setAttribute('aria-label', `${t('liveNightBadge')} – ${t('liveNightBack')}`); }
    },
  };
  return ground;
}
