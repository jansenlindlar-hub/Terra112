// Die besonderen Orte in der Welt: wo sie liegen und wie sie das Land formen. Entworfen werden sie vom Architekten
// (architekt.js), beschlossen vom Familienrat, gezeigt von features/genesis/orte.js.
//
// Ein Ort ist ein Kreis von sechzig bis hundertdreißig Metern. Drinnen gilt sein eigener Grund, am Rand geht er sanft in das
// Land von GENESIS über. Orte liegen weit genug auseinander, dass jeder für sich steht, und nah genug, dass man vom einen
// das Wahrzeichen des nächsten ahnt.

import { hoehe, klemm, misch, ortLies, ortText } from './architekt.js';
import { bereit } from './domains/grund.js';
import { genre, ortsname } from './genres.js';

/** Abstand der Mitten, so weit reicht der Übergang (Anteil am Radius) */
export const ABSTAND = 470, SAUM = 1.4;
const TAU = 6.283185307;

/**
 * Wo passt ein neuer Ort hin? land(x, z) → Höhe. Der erste sucht sich gutes Tiefland, die weiteren wachsen darum herum, immer
 * ein Stück weiter hinaus. nass: mag Wasser (versunkene Orte)
 */
export function platz(rnd, land, da, R, nass = false, um = null) {
  if (um) return beiMir(rnd, land, da, R, nass, um); const lust = 250 + 420 * rnd() ** 2 + (rnd() < 0.12 ? 500 : 0), n = Math.min(da.length, 24), cx = n ? da.slice(0, n).reduce((s, o) => s + o.x, 0) / n : 0, cz = n ? da.slice(0, n).reduce((s, o) => s + o.z, 0) / n : 0; let b = null, bv = -1e9;
  for (let i = 0; i < (n ? 420 : 900); i++) {
    const a = rnd() * TAU, l = n ? 150 + 230 * Math.sqrt(da.length + 1) * (0.3 + 1.15 * rnd()) : 2400 * Math.sqrt(rnd()), x = cx + Math.sin(a) * l, z = cz + Math.cos(a) * l; let nah = 1e9; for (const o of da) nah = Math.min(nah, Math.hypot(o.x - x, o.z - z) - (o.R || 90) - R); if (nah < ABSTAND - 180) continue;
    let m = 0, lo = 1e9, hi = -1e9, sea = 0; for (let k = 0; k < 17; k++) { const q = k ? (k < 9 ? 0.55 : 1.1) * R : 0, w = k * 0.785 + (k < 9 ? 0 : 0.39), h = land(x + Math.sin(w) * q, z + Math.cos(w) * q); m += h / 17; lo = Math.min(lo, h); hi = Math.max(hi, h); if (h < 0) sea++; }
    const v = -(hi - lo) / 30 + (nass ? -Math.abs(m + 2) / 12 : m < 2 ? -2.4 : Math.min(1, m / 50) * 0.5 - Math.max(0, m - 110) / 60) - sea * (nass ? 0 : 0.12) - l / 1900 - (n ? Math.abs(nah - lust) / 420 : 0) + rnd() * 0.6; if (v > bv) { bv = v; b = { x: Math.round(x), z: Math.round(z), basis: Math.max(nass ? 1.6 : 3.2, m) }; }
  } return b;
}

/** Ein gewünschter Ort entsteht dort, wo der Mensch gerade steht: nah genug, um zuzusehen, weit genug, dass ihm der Boden nicht unter den Füßen wegwächst */
function beiMir(rnd, land, da, R, nass, um) {
  let b = null, bv = -1e9; for (let i = 0; i < 700; i++) { const a = rnd() * TAU, l = R * SAUM + 30 + 620 * rnd() ** 1.6, x = um.x + Math.sin(a) * l, z = um.z + Math.cos(a) * l; let nah = 1e9; for (const o of da) nah = Math.min(nah, Math.hypot(o.x - x, o.z - z) - ((o.R || 90) + R) * SAUM); if (nah < 12) continue; let m = 0, lo = 1e9, hi = -1e9, sea = 0; for (let k = 0; k < 17; k++) { const q = k ? (k < 9 ? 0.55 : 1.1) * R : 0, w = k * 0.785 + (k < 9 ? 0 : 0.39), h = land(x + Math.sin(w) * q, z + Math.cos(w) * q); m += h / 17; lo = Math.min(lo, h); hi = Math.max(hi, h); if (h < 0) sea++; } const v = -(hi - lo) / 34 - l / 420 - sea * (nass ? 0 : 0.09) + rnd() * 0.2; if (v > bv) { bv = v; b = { x: Math.round(x), z: Math.round(z), basis: Math.max(nass ? 1.6 : 3.2, m) }; } } return b;
}

/**
 * Ein Ort. Sein Entwurf (E) wird erst gelesen, wenn ihn jemand braucht: Gelesen belegt er zehnmal so viel Speicher wie als
 * Text. So kann die Welt Hunderte Orte haben, und nur die nächsten kosten etwas. Im Rechenfaden fehlt der Entwurf ganz.
 */
export class Ort {
  constructor(o, sig = null) { this._E = undefined; this._sig = sig; Object.assign(this, o); }
  get E() { if (this._E === undefined) { this._E = this.text && this._sig ? ortLies(this.text, this._sig) : null; if (this._E) this.R = this._E.R; } return this._E; }
  set E(x) { this._E = x; }
  /** Den gelesenen Entwurf wieder loslassen */
  ruhe() { if (this.text && this._sig) this._E = undefined; }
}

/** Ein Ort: Lage, Name, Entwurf. E: Entwurf des Architekten */
export const neuerOrt = (rnd, { id, E, lage, da = [], von = '', e = 0, note = 0 }) => { const g = genre(E.genre), name = ortsname(rnd, g, da.map((o) => o.name.de)); const q = lage.zu || da.slice().sort((a, b) => Math.hypot(a.x - lage.x, a.z - lage.z) - Math.hypot(b.x - lage.x, b.z - lage.z))[0] || { x: 0, z: 0 }; return new Ort({ id, name, x: lage.x, z: lage.z, basis: Number(lage.basis.toFixed(2)), dreh: Number(Math.atan2(q.x - lage.x, q.z - lage.z).toFixed(4)), R: E.R, genre: E.genre, farbe: E.musterfarbe, von, e, note, E }); };      // der Eingang zeigt dorthin, wo man herkommt: zum nächsten Ort
const z2 = (x) => Number((x || 0).toFixed(2));
export const ortAlsText = (o) => ({ id: o.id, name: o.name, x: o.x, z: o.z, basis: o.basis, dreh: o.dreh, von: o.von, e: o.e, note: z2(o.note), E: o.text ||= ortText(o.E) });
/** Nur, was man wissen muss, um daneben zu bauen (für den Rechenfaden) */
export const ortLeicht = (o) => ({ id: o.id, name: o.name, x: o.x, z: o.z, basis: o.basis, dreh: o.dreh, von: o.von, e: o.e, note: z2(o.note), R: o.R, genre: o.genre, farbe: o.farbe, b: o.besucht ? 1 : undefined, h: o.herz || undefined });
const num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? klemm(x, a, b) : d; }, wort = (s, n) => String(s ?? '').replace(/[<>&"`]/g, '').slice(0, n);
/** Liest einen Ort, ganz (mit Entwurf E) oder leicht. Der Entwurf selbst wird erst beim ersten Gebrauch geprüft (Ort). null: unbrauchbar */
export function ortAusText(j, SIG) {
  if (!j || typeof j !== 'object' || !/^[a-z0-9]{1,16}$/i.test(String(j.id))) return null; const T = j.E && typeof j.E === 'object' && Array.isArray(j.E.schichten) && Array.isArray(j.E.teile) ? j.E : null, q = T || j, G = q.genre, f = T ? T.musterfarbe : j.farbe; if (!T && j.R === undefined) return null;
  const gj = { a: wort(G?.a, 12), b: G?.b ? wort(G.b, 12) : null, t: num(G?.t, 0.2, 0.7, 0.4), name: wort(G?.name, 24) }, g = genre(gj);
  return new Ort({ id: String(j.id), name: { de: wort(j.name?.de, 60) || '…', en: wort(j.name?.en, 60) || '…' }, x: num(j.x, -9e3, 9e3, 0), z: num(j.z, -9e3, 9e3, 0), basis: num(j.basis, 0.5, 900, 4), dreh: num(j.dreh, -7, 7, 0), R: num(q.R, 40, 160, 90), genre: gj, farbe: [0, 1, 2].map((i) => num(f?.[i], -2, 3, g.muster[i])), von: wort(j.von, 24), e: num(j.e, 0, 1e7, 0) | 0, note: num(j.note, 0, 10, 0), besucht: !!j.b, herz: num(j.h, -1, 1, 0), text: T }, SIG);
}

/** Höhe des Landes samt den Orten darin. orte: Liste, h0: Höhe des nackten Landes */
export class Gelaende {
  constructor(orte = []) { this.setze(orte); }
  setze(orte) { this.orte = orte; this.feld = new Map(); for (const o of orte) { o.c = Math.cos(o.dreh); o.s = Math.sin(o.dreh); const r = o.R * SAUM; for (let i = Math.floor((o.x - r) / 256); i <= Math.floor((o.x + r) / 256); i++) for (let j = Math.floor((o.z - r) / 256); j <= Math.floor((o.z + r) / 256); j++) { const k = i * 65536 + j; if (!this.feld.has(k)) this.feld.set(k, []); this.feld.get(k).push(o); } } }
  /** Der Ort, in dessen Kreis (samt Saum) diese Stelle liegt, oder null */
  bei(x, z) { const L = this.feld.get(Math.floor(x / 256) * 65536 + Math.floor(z / 256)); if (L) for (const o of L) { const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz < (o.R * SAUM) ** 2) return o; } return null; }
  hoehe(x, z, h0) { const o = this.bei(x, z); return o ? this.im(o, x, z, h0) : h0; }
  im(o, x, z, h0) { const E = o.E; if (!E) return h0; const dx = x - o.x, dz = z - o.z, l = Math.sqrt(dx * dx + dz * dz), k = klemm((l / o.R - 0.94) / (SAUM - 0.94), 0, 1), w = 1 - k * k * (3 - 2 * k); bereit(E.grund); const y = o.basis + hoehe(E, dx * o.c - dz * o.s, dx * o.s + dz * o.c); return misch(h0, y, w); }
  /** Weltkoordinaten → Koordinaten des Ortes (Eingang bei +z) und zurück */
  static hinein(o, x, z) { const dx = x - o.x, dz = z - o.z; return [dx * o.c - dz * o.s, dx * o.s + dz * o.c]; }
  static hinaus(o, x, z) { return [o.x + x * o.c + z * o.s, o.z - x * o.s + z * o.c]; }
}
