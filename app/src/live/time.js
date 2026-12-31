// Zeitangaben der Datendienste lesen. Jeder Dienst schreibt UTC anders:
//   NOAA SWPC   "2026-12-14T00:00:00" (ohne Z), "2026-12-22T02:50:00Z", "2026-12-20 23:57:14.543"
//   NASA DONKI  "2024-05-08T09:30Z" (ohne Sekunden)
//   JPL         "2026-Dec-23 18:44" (TDB – die gut 69 s Abstand zu UTC spielen hier keine Rolle)
//   USGS        Millisekunden seit 1970 als Zahl
// Alles ist UTC gemeint; `Date.parse` würde Angaben ohne "Z" als Ortszeit lesen – darum von Hand.

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const RE = /^\s*(\d{4})-(\d{1,2}|[A-Za-z]{3})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(\.\d+)?)?)?\s*(Z|UTC|[+-]\d{2}:?\d{2})?\s*$/;

/** Zeitangabe → Millisekunden seit 1970 (UTC). Unlesbares ergibt NaN. */
export function parseUTC(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  if (v instanceof Date) return v.getTime();
  if (typeof v !== 'string') return NaN;
  const m = RE.exec(v);
  if (!m) return NaN;
  const month = /^\d/.test(m[2]) ? +m[2] - 1 : MONTHS[m[2].toLowerCase()];
  if (month === undefined) return NaN;
  let ms = Date.UTC(+m[1], month, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), m[7] ? Math.round(+m[7] * 1000) : 0);
  const z = m[8];
  if (z && z !== 'Z' && z !== 'UTC') { const s = z[0] === '-' ? 1 : -1, d = z.replace(/[+\-:]/g, ''); ms += s * (+d.slice(0, 2) * 60 + +d.slice(2)) * 60000; }
  return ms;
}

/** "2024-05-10T16:36Z" – kurz, eindeutig, für Protokoll und Archivdatei. */
export const isoMinute = (ms) => new Date(ms).toISOString().slice(0, 16) + 'Z';

/** Zahl lesen, die auch als Zeichenkette, leer oder als Füllwert ("-999", "9999.9") kommen kann. */
export function num(v, fill = null) {
  if (v === null || v === undefined || v === '') return fill;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fill;
}
