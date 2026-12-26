// Lichtungen am Meeresgrund: Kreise, in denen nichts wächst – Bauplätze, Wege, der Platz vor einem Tor unter Wasser.
//
// Drei Stellen müssen davon wissen: was das Meer selbst setzt (index.js), die Pflanzen, die GENESIS erfunden hat (../flora.js), und die Karte, nach der der
// Grund gemalt wird (../relief.js), sonst läge gemaltes Riff auf dem Bauplatz. Sie fragen alle hier; ändert sich etwas, sehen sie es an nr und holen sich
// aus geaendert, wo. Es gilt immer für die Welt, in der man gerade ist. Reine Rechnung ohne three.js.

const RAND = 0.8, FELD = 64;                 // m: so weit läuft der gemalte Bewuchs am Rand aus; Feld der Suche
let K = [], netz = new Map(), sig = '';
export const lichtung = { nr: 0, geaendert: [] };
const zahl = (v) => (Number.isFinite(Number(v)) ? Number(v) : NaN), schreibe = (k) => `${k.x.toFixed(1)},${k.z.toFixed(1)},${k.r.toFixed(1)}`;

/** Übernimmt eine Liste [{ x, z, r }]; Unbrauchbares wird übergangen. @returns {object[]} Kreise, in denen sich etwas geändert hat (alte und neue) */
export function setzeLichtungen(L) {
  const N = (Array.isArray(L) ? L : []).map((k) => ({ x: zahl(k?.x), z: zahl(k?.z), r: Math.min(200, zahl(k?.r)) })).filter((k) => Number.isFinite(k.x + k.z) && k.r > 0), s = N.map(schreibe).join('|'); if (s === sig) return [];
  const alt = new Set(K.map(schreibe)), neu = new Set(N.map(schreibe)), anders = [...K.filter((k) => !neu.has(schreibe(k))), ...N.filter((k) => !alt.has(schreibe(k)))]; K = N; sig = s; netz = new Map();
  for (const k of K) for (let i = Math.floor((k.x - k.r - RAND) / FELD); i <= Math.floor((k.x + k.r + RAND) / FELD); i++) for (let j = Math.floor((k.z - k.r - RAND) / FELD); j <= Math.floor((k.z + k.r + RAND) / FELD); j++) { const q = i * 65536 + j, l = netz.get(q); if (l) l.push(k); else netz.set(q, [k]); }
  lichtung.nr++; lichtung.geaendert = anders; return anders;
}
/** Abstand zum Rand der nächsten Lichtung [m], innen negativ (über FELD hinaus ungenau: nur „weit weg“) */
function abstand(x, z) { const L = K.length && netz.get(Math.floor(x / FELD) * 65536 + Math.floor(z / FELD)); let d = 1e3; if (L) for (const k of L) d = Math.min(d, Math.hypot(x - k.x, z - k.z) - k.r); return d; }
/** Darf hier etwas mit dem Halbmesser r wachsen? */
export const wachsen = (x, z, r = 0) => !K.length || abstand(x, z) > r;
/** Wie viel vom Bewuchs hier gemalt wird, 0 in der Lichtung … 1 */
export function anteil(x, z) { if (!K.length) return 1; const t = Math.min(1, Math.max(0, abstand(x, z) / RAND)); return t * t * (3 - 2 * t); }
