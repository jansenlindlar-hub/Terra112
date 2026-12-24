// Drehbücher der Touren – und die Suche nach dem richtigen Ort und Licht.
//
// Ein Drehbuch ist eine Folge von Abschnitten mit Gewichten; die gewählte Dauer verteilt sich darauf. Wohin genau
// geflogen wird, steht nirgends: Das entscheidet unterwegs der Pilot (pilot.js) aus den Kartendaten.

import { ATLAS } from '../../geo/atlas.js';
import { sunAltitudeDeg } from '../../geo/astro.js';
import { CONFIG } from '../../config.js';

const W = (mode, w, o = {}) => ({ in: 'world', mode, w, ...o });
const S = (scene, w, o = {}) => ({ in: 'space', scene, w, ...o });
export const RISE = { in: 'rise' };
const LAND = (pick) => ({ in: 'land', pick });

/**
 * icon: Zeichen im Stil der App · light: Licht, wenn nichts anderes gewählt ist · net: braucht Netz · space: beginnt im All
 * place: Stimmung für die Ortswahl, wenn keiner feststeht (geo/atlas.js)
 */
export const TOURS = [
  { id: 'ufer', realm: 'land', place: 'golden', kinds: 'cm', acts: () => [W('walk', 1.1), W('skim', 0.5), W('walk', 0.9), W('rest', 0.35)] },
  { id: 'gleiten', realm: 'luft', place: 'golden', acts: () => [W('skim', 0.55), W('roofs', 1), W('wide', 0.6), W('skim', 0.6), W('roofs', 0.7), W('rest', 0.35)] },
  { id: 'tauchen', realm: 'meer', sea: true, place: 'day', only: 'borabora galapagos santorin honolulu positano vernazza dubrovnik geiranger milford halong sansibar lofoten koenigssee queenstown hangaroa', light: 'tag', acts: () => [W('dive', 1)] },
  { id: 'wolken', realm: 'luft', place: 'sunrise', kinds: 'nm', light: 'morgen', sky: 'sea', acts: () => [W('roofs', 0.4), W('clouds', 2.2)] },
  { id: 'umlauf', realm: 'all', space: true, acts: () => [S('orbit', 1)] },
  { id: 'fern', realm: 'all', space: true, acts: () => [S('orbit', 0.55, { fadeOut: true }), S('moon', 0.9, { cut: true, fadeOut: true }), S('jupiter', 0.7, { cut: true, fadeOut: true }), S('saturn', 1, { cut: true, fadeOut: true }), S('drift', 0.7, { cut: true })] },
  { id: 'atem', realm: 'alles', place: 'golden', acts: () => [W('roofs', 0.6), W('wide', 0.35), RISE, S('orbit', 0.55), S('breath', 1.7, { min: 150 }), LAND('same'), W('wide', 0.3), W('roofs', 0.4), W('rest', 0.3)] },
  { id: 'abend', realm: 'alles', place: 'evening', net: true, acts: (n) => { const a = []; for (let i = 0; i < n; i++) { a.push(W('skim', 0.5), W('roofs', 0.8), W('wide', 0.35), RISE, S('orbit', 0.45), LAND('evening')); } a.push(W('roofs', 0.7), W('rest', 0.4)); return a; } },
  { id: 'regen', realm: 'land', place: 'rain', net: true, acts: () => [W('walk', 1.2), W('roofs', 0.5), W('walk', 0.8), W('rest', 0.4)] },
];

/** Dauer verteilen. Aufstieg und Landung haben ihre eigene Zeit. */
export function schedule(tour, minutes) {
  const stops = tour.id === 'abend' ? Math.max(1, Math.round(minutes / 6)) : 1, acts = tour.acts(stops).map((a) => ({ ...a })), fixed = acts.filter((a) => a.in === 'rise').length * 60 + acts.filter((a) => a.in === 'land').length * 75;
  const sum = acts.reduce((n, a) => n + (a.w || 0), 0), free = Math.max(minutes * 60 - fixed, sum * 42);
  for (const a of acts) if (a.w) a.secs = Math.max(a.min || 34, (a.w / sum) * free);
  return acts;
}

// ─────────────────────────────────────────────────────────────── Licht ──

/** Nächster Zeitpunkt, an dem die Sonne hier die Höhe alt durchläuft. @returns {number|null} ms */
export function whenSunAt(lat, lon, alt, rising, from) {
  let a = sunAltitudeDeg(from, lat, lon);
  for (let m = 5; m <= 26 * 60; m += 5) {
    const t = from + m * 60000, b = sunAltitudeDeg(t, lat, lon);
    if ((b > a) === rising && (a - alt) * (b - alt) <= 0 && a !== b) return t - 300000 * (1 - (alt - a) / (b - a));
    a = b;
  }
  return null;
}

/** Verlauf des Lichts über eine Tour: Versatz gegen die echte Zeit am Anfang und am Ende (ms), oder null für „wie es ist“. */
export function lightPlan(kind, lat, lon, now, minutes) {
  if (kind === 'tag') {                                   // unter Wasser braucht es Sonne: Steht sie zu tief, gilt der nächste Mittag
    if (sunAltitudeDeg(now, lat, lon) > 14) return null; let best = -99, at = now; for (let m = 0; m < 1440; m += 10) { const a = sunAltitudeDeg(now + m * 60000, lat, lon); if (a > best) { best = a; at = now + m * 60000; } }
    return { from: at - now, to: at - now };
  }
  const span = { morgen: [-6.5, 9, true], abend: [7.5, -7, false], nacht: [-17, -30, false] }[kind];
  if (!span) return null;
  const a = whenSunAt(lat, lon, span[0], span[2], now - 3 * 3600000); if (a === null) return null;
  const b = kind === 'nacht' ? a + minutes * 60000 * 4 : whenSunAt(lat, lon, span[1], span[2], a);
  if (b === null || b - a > 9 * 3600000) return null;
  return { from: a - now, to: b - now - minutes * 60000 };
}

// ──────────────────────────────────────────────────────────────── Orte ──

/** Ein Ort im gewünschten Licht, der noch nicht dran war. evening: Die Sonne geht dort genau jetzt unter. */
export function findPlace(mood, now, used = new Set(), random = Math.random, kinds = null, only = null) {
  const want = { evening: [3, false], golden: [6, null], sunrise: [0, true], blue: [-5, null], night: [-25, null], day: [35, null] }[mood] || [20, null], list = [];
  for (const p of ATLAS) {
    if (used.has(p.id) || (only && !only.split(' ').includes(p.id))) continue;
    const alt = sunAltitudeDeg(now, p.lat, p.lon), up = sunAltitudeDeg(now + 600000, p.lat, p.lon) > alt;
    list.push({ p, s: Math.abs(alt - want[0]) + (want[1] !== null && up !== want[1] ? 60 : 0) + (kinds && !kinds.includes(p.kind) ? 9 : 0) + random() * 3 });
  }
  list.sort((a, b) => a.s - b.s);
  return list.length ? list[0].p : ATLAS[0];
}

/** Wo regnet es jetzt? Eine einzige Anfrage an den Wetterdienst für viele Orte. @returns {Promise<{place, code}|null>} */
export async function findRain(random = Math.random) {
  const pool = ATLAS.filter((p) => p.kind !== 'n').sort(() => random() - 0.5).slice(0, 70), ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`${CONFIG.sources.weather}?latitude=${pool.map((p) => p.lat.toFixed(2)).join(',')}&longitude=${pool.map((p) => p.lon.toFixed(2)).join(',')}&current=weather_code,precipitation,is_day`, { signal: ctrl.signal });
    if (!r.ok) return null;
    const list = await r.json(), wet = (Array.isArray(list) ? list : [list]).map((x, i) => ({ place: pool[i], code: x.current?.weather_code ?? 0, mm: x.current?.precipitation ?? 0 })).filter((x) => (x.code >= 51 && x.code <= 67) || (x.code >= 80 && x.code <= 82));
    wet.sort((a, b) => b.mm - a.mm);
    return wet.length ? wet[Math.floor(random() * Math.min(3, wet.length))] : null;
  } catch { return null; } finally { clearTimeout(timer); }
}
