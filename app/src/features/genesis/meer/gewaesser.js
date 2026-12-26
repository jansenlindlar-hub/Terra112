// Gewässer, die nicht das Meer sind: Teiche, Seen, Becken und Brunnen, irgendwo im Land und in jeder Höhe.
//
// Das Meer von GENESIS ist einfach das Land unter null. Ein See auf einem Hügel braucht dagegen eine Mulde, einen eigenen Spiegel und ein
// Ufer, das ihn hält – auch am Hang, wo der Boden talwärts sonst unter dem Wasser läge. Ein Gewässer ist nur ein paar Zahlen; daraus folgen
// hier Grund, Ufer und Spiegel, immer gleich, ohne dass etwas gespeichert werden muss. Wer eines anlegt, sagt mindestens, wo und wie groß.
//
// Reine Rechnung ohne three.js: Gelände (place.js), Kollision, Taucher, Tests und das Bild (wasser.js) fragen dieselben Funktionen.

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, zahl = (x, d) => (Number.isFinite(x) ? x : d);
const FELD = 64, WEIT = 2.4;                                             // Raster zum schnellen Finden [m]; so viele Halbmesser weit formt ein Gewässer höchstens das Land
/** Künstliche Becken sind rund und haben senkrechte Wände; ihr Rand gehört dem, der sie baut */
const GEBAUT = new Set(['becken', 'brunnen']);

/**
 * Macht aus einer Angabe ein Gewässer mit allen Werten. Ungültiges wird begrenzt, nie abgelehnt.
 * @param {object} o { x, z, r, spiegel?, tief?, art?, id? } Mitte, Halbmesser der Wasserfläche, Höhe des Spiegels, Tiefe in der Mitte [m]
 * @param {function} boden (x, z) → Höhe des Landes ohne dieses Gewässer
 * @param {number} meer Höhe des Meeresspiegels
 */
export function fasse(o, boden, meer = 0) {
  const x = zahl(o.x, 0), z = zahl(o.z, 0), r = klemm(zahl(o.r, 8), 1.2, 160), art = String(o.art || (r > 26 ? 'see' : 'teich')), gebaut = GEBAUT.has(art), w = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
  const G = { id: o.id ?? `w${Math.round(x)}_${Math.round(z)}`, x, z, r, art, gebaut, form: gebaut ? [0, 0, 0, 0, 0, 0] : [0.13, w * 6.28, 0.08, w * 17.1, 0.035, w * 31.7], tief: klemm(zahl(o.tief, r * 0.25), 0.3, 40), spiegel: 0, saum: 0 };
  let lo = 1e9, hi = -1e9; for (let k = 0; k < 16; k++) { const a = k * 0.3927, q = r * 1.12 * rand(G, a), y = boden(x + Math.sin(a) * q, z + Math.cos(a) * q); if (y < lo) lo = y; if (y > hi) hi = y; }
  G.spiegel = Math.max(meer, zahl(o.spiegel, Math.min(lo + 0.35 * (hi - lo), lo + 2.5) - 0.15));                                          // Am Hang liegt der Spiegel etwas über der tiefsten Stelle; talwärts entsteht ein niedriger Damm
  G.saum = klemm(0.55 + (1.7 * Math.max(Math.abs(hi - G.spiegel), Math.abs(lo - G.spiegel))) / r, 0.55, WEIT - 1); return G;
}

/** Wie weit das Ufer in Richtung a von der runden Form abweicht (Faktor auf den Halbmesser) */
export const rand = (G, a) => { const f = G.form; return 1 + f[0] * Math.sin(2 * a + f[1]) + f[2] * Math.sin(3 * a + f[3]) + f[4] * Math.sin(5 * a + f[5]); };
/** Abstand zur Mitte in Halbmessern: < 1 im Wasser, 1 am Ufer */
export const lage = (G, x, z) => { const dx = x - G.x, dz = z - G.z, d = Math.sqrt(dx * dx + dz * dz); return d < 1e-6 ? 0 : d / (G.r * (G.gebaut ? 1 : rand(G, Math.atan2(dx, dz)))); };

/** Höhe des Bodens mit diesem Gewässer. h0: ohne */
export function forme(G, x, z, h0) {
  const q = lage(G, x, z); if (G.gebaut) return q < 1 ? G.spiegel - G.tief : h0; if (q >= 1 + G.saum) return h0;
  if (q < 1) { const t = 1 - q * q; return G.spiegel - G.tief * t ** 1.1 * (0.94 + 0.06 * Math.sin(x * 0.9 + 1.3 * Math.sin(z * 0.7))); }
  return h0 + (G.spiegel + 0.3 * glatt(0, 0.14, q - 1) - h0) * (1 - glatt(0.05, G.saum, q - 1));
}

export class Gewaesser {
  constructor() { this.liste = []; this.feld = new Map(); this.stand = 0; }
  /** Übernimmt die Liste. boden: Land ohne jedes dieser Gewässer @returns {object[]} neue, geänderte und entfallene Gewässer: Dort ist das Land neu zu bauen */
  setze(L, boden, meer = 0) {
    const alt = new Map(this.liste.map((G) => [G.id, G])), neu = [], anders = []; for (const o of L || []) { if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.z)) continue; const G = fasse(o, boden, meer), w = alt.get(G.id); alt.delete(G.id); if (w && gleich(w, G)) neu.push(w); else { neu.push(G); anders.push(G); if (w) anders.push(w); } }
    anders.push(...alt.values()); if (!anders.length) return anders; this.liste = neu; this.stand++; this.feld.clear();
    for (const G of neu) { const w = G.r * 1.25 * (1 + G.saum); for (let i = Math.floor((G.x - w) / FELD); i <= Math.floor((G.x + w) / FELD); i++) for (let j = Math.floor((G.z - w) / FELD); j <= Math.floor((G.z + w) / FELD); j++) { const k = i * 65536 + j, F = this.feld.get(k); if (F) F.push(G); else this.feld.set(k, [G]); } }
    return anders;
  }
  _um(x, z) { return this.feld.size ? this.feld.get(Math.floor(x / FELD) * 65536 + Math.floor(z / FELD)) : undefined; }
  /** Boden mit allen Gewässern */
  hoehe(x, z, h0) { const L = this._um(x, z); if (L) for (const G of L) h0 = forme(G, x, z, h0); return h0; }
  /** Das Gewässer, dessen Fläche hier liegt, oder null */
  bei(x, z) { const L = this._um(x, z); if (L) for (let i = L.length - 1; i >= 0; i--) if (lage(L[i], x, z) < 1) return L[i]; return null; }
  /** Darf hier etwas von der Wiese wachsen? rand: Abstand zum Ufer [m] */
  frei(x, z, rand_ = 0) { const L = this._um(x, z); if (L) for (const G of L) if ((lage(G, x, z) - 1) * G.r < rand_) return false; return true; }
}
const gleich = (a, b) => ['x', 'z', 'r', 'tief', 'spiegel', 'art'].every((k) => (typeof a[k] === 'number' ? Math.abs(a[k] - b[k]) < 1e-6 : a[k] === b[k]));
