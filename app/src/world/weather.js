// Live-Wetter am Ort (optional). Quelle: Open-Meteo, ohne Schlüssel.
// Liefert zugleich die echte Zeitzone des Ortes für die Ortszeit-Anzeige.

import { CONFIG } from '../config.js';

/** Neutrales Wetter, solange nichts bekannt ist. */
export const CALM = Object.freeze({
  known: false, code: 1, kind: 'clear', clouds: 0.22, rain: 0, snow: 0, fog: 0,
  temperature: null, wind: 2, windDir: 250, utcOffset: null, timezone: null, snowDepth: 0,
});

// Wetter zum Ausprobieren: gespielt, nicht gemessen. Die Anzeige sagt das dazu.
export const STAGED = Object.freeze({
  clear: { code: 0, clouds: 0.06, rain: 0, snow: 0, fog: 0, wind: 2 },
  partly: { code: 2, clouds: 0.45, rain: 0, snow: 0, fog: 0, wind: 4 },
  overcast: { code: 3, clouds: 0.95, rain: 0, snow: 0, fog: 0, wind: 5 },
  rain: { code: 63, clouds: 0.97, rain: 0.8, snow: 0, fog: 0, wind: 7 },
  storm: { code: 95, clouds: 1, rain: 1, snow: 0, fog: 0, wind: 14 },
  snow: { code: 73, clouds: 0.95, rain: 0, snow: 0.8, fog: 0, wind: 3, snowDepth: 0.08 },
  fog: { code: 45, clouds: 0.7, rain: 0, snow: 0, fog: 1, wind: 1 },
  // Nebelmeer: unten dicht, darüber Sonne – die Lage, für die man auf Berge steigt
  sea: { code: 45, clouds: 0.1, rain: 0, snow: 0, fog: 0, wind: 1.5, sea: 1, seaTop: 230 },
});

// WMO-Wettercodes → TERRA-Zustände
function classify(code) {
  if (code === 0) return 'clear';
  if (code <= 2) return 'partly';
  if (code === 3) return 'overcast';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'partly';
}

export async function fetchWeather(lat, lon) {
  if (!CONFIG.sources.weather) return CALM;
  const url = `${CONFIG.sources.weather}?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}`
    + '&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,precipitation,snow_depth,is_day&wind_speed_unit=ms&timezone=auto';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return CALM;
    const json = await res.json();
    const c = json.current || {};
    const kind = classify(c.weather_code ?? 1);
    const precip = Math.max(0, c.precipitation ?? 0);
    const wet = kind === 'rain' || kind === 'storm' ? Math.min(1, 0.45 + precip / 4) : kind === 'drizzle' ? 0.3 : 0;
    return {
      known: true,
      code: c.weather_code ?? 1,
      kind,
      clouds: Math.min(1, Math.max(0, (c.cloud_cover ?? 20) / 100)),
      rain: wet,
      snow: kind === 'snow' ? Math.min(1, 0.4 + precip / 2) : 0,
      fog: kind === 'fog' ? 1 : 0,
      temperature: typeof c.temperature_2m === 'number' ? c.temperature_2m : null,
      wind: c.wind_speed_10m ?? 2,
      windDir: c.wind_direction_10m ?? 250,
      utcOffset: typeof json.utc_offset_seconds === 'number' ? json.utc_offset_seconds : null,
      timezone: json.timezone || null,
      snowDepth: typeof c.snow_depth === 'number' ? Math.max(0, c.snow_depth) : 0, // Meter
    };
  } catch {
    return CALM;
  } finally {
    clearTimeout(timer);
  }
}
