// Wie die besonderen Orte im Land liegen – und wie das Land selbst verwittert.
//
// Ein Ort bringt seinen Grund mit, aber nicht seinen Platz: GENESIS darf sein Land jederzeit neu schreiben, und wo gestern ein
// Hügel war, ist heute vielleicht das Meer. Darum wird die Höhe eines Orts nicht geglaubt, sondern an der Stelle gemessen, an
// der er liegt. An Land schmiegt er sich in den Hang; liegt er im Wasser, wird er eine Insel mit Strand und flachem Saum.
//
// Verwitterung: Das Land von GENESIS ist aus wenigen großen Wellen gebaut, glatt wie ein Tuch. Wind und Wasser fehlen ihm.
// Kleine Kuppen und Mulden, dazu hier und da Felsbänder am Hang, geben dem Auge Halt und dem Licht etwas, woran es sich fängt.
// Am Ufer und unter Wasser bleibt alles, wie es ist: Dort liest auch das Wasser (terrain.js) die Tiefe aus der Formel.

import { Gelaende } from '../../evolve/orte.js';
import { hoehe } from '../../evolve/architekt.js';
import { bereit } from '../../evolve/domains/grund.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, { sin, sqrt, floor } = Math;

/** So weit (in Radien) formt ein Ort das Land höchstens */
export const REICH = 2.75;

/** Höhe y des nackten Landes an (x, z) → Höhe nach Wind und Wetter. land: das nackte Land, für die Neigung am Hang */
export function verwittert(x, z, y, land = null) {
  if (y < 2.5) return y; const k = glatt(2.5, 26, y);
  const c = sin(x * 0.0151 + z * 0.0093 + 2.2 * sin(z * 0.0071 - x * 0.0043)), a = sin(x * 0.061 + 1.9 * sin(z * 0.023 + 0.7)), b = sin(z * 0.057 - 1.7 * sin(x * 0.027 + 2.1));
  y += k * (1.25 * a * b + 1.9 * c * sin(z * 0.0177 - x * 0.0068 + 0.9) + 0.22 * sin(x * 0.23 + 2 * b) * sin(z * 0.21 - 2 * a));
  // Felsbänder: Wo der Stein härter ist, bleibt eine Stufe stehen. Im Flachen merkt man davon nichts, am Hang wird daraus eine Wand mit Absatz
  let f = 0.8 * glatt(0.05, 0.45, sin(x * 0.0053 + 1.3 * sin(z * 0.0037 + 0.4)) * sin(z * 0.0049 + 1.1 * sin(x * 0.0041))) * glatt(12, 34, y);
  if (f > 0.004 && land) { const y0 = land(x, z); f *= glatt(0.3, 0.52, sqrt((land(x + 7, z) - y0) ** 2 + (land(x, z + 7) - y0) ** 2) / 7); }
  if (f > 0.004) { const H = 13 + 3 * c, q = y / H, i = floor(q); y = misch(y, (i + glatt(0.42, 1, q - i)) * H, f); }
  return y;
}

export class Einbettung extends Gelaende {
  /** @param {function} land (x, z) → Höhe ohne Orte */
  constructor(land) { super(); this.land = land; }
  setze(orte) {
    super.setze(orte); this.weit = new Map(); this.stand = (this.stand || 0) + 1;
    for (const o of orte) { const r = o.R * REICH; for (let i = floor((o.x - r) / 256); i <= floor((o.x + r) / 256); i++) for (let j = floor((o.z - r) / 256); j <= floor((o.z + r) / 256); j++) { const k = i * 65536 + j, L = this.weit.get(k); if (L) L.push(o); else this.weit.set(k, [o]); } }
  }
  /** Das Land ist ein anderes: Jeder Ort sucht seine Höhe neu, sobald jemand hinsieht */
  neuesLand() { this.stand++; }

  /** Misst den Platz: Höhe der Mitte, wie weit der Rand ausläuft, ob Wasser ringsum ist */
  _passe(o) {
    o._stand = this.stand; const E = o.E, R = o.R, L = this.land; if (!E) return; let m = 0, g = 0, nass = 0, lo = 1e9, hi = -1e9;
    for (const [q, w] of [[0, 1], [0.5, 1], [0.95, 1.6], [1.4, 1.5], [1.9, 0.6]]) for (let k = 0, n = q ? 12 : 1; k < n; k++) { const a = (k / n) * 6.28319 + q * 2, y = L(o.x + sin(a) * q * R, o.z + Math.cos(a) * q * R); m += (w * Math.max(y, -4)) / n; g += w / n; if (y < 1) nass += w / n; if (q > 1 && q < 1.5) { if (y < lo) lo = y; if (y > hi) hi = y; } }
    m /= g; nass /= g; let grund = 0; bereit(E.grund); for (let k = 0; k < 25; k++) { const q = k ? (k < 9 ? 0.3 : k < 17 ? 0.6 : 0.85) * R : 0, a = k * 0.785; grund = Math.min(grund, hoehe(E, sin(a) * q, Math.cos(a) * q)); }
    // Versunkene Orte dürfen Wasser halten, alle anderen liegen im Trockenen. Inseln sind verschieden hoch
    const taucht = o.genre?.a === 'versunken', z = Math.abs(sin(o.x * 12.9898 + o.z * 78.233)) % 1; o.nass = nass; o.basis = taucht ? Math.max(1.7, Math.min(m, m * 0.6 + 2)) : Math.max(4 + 5 * z * nass, m, 1.5 - grund);
    const steil = Math.max(o.basis - Math.max(lo, 0), hi - o.basis, 0) / (0.4 * R); o.saum = klemm(1.42 + 0.95 * steil, 1.48, 2.45); o.beule = [0.12 * sin(z * 40), 0.09 * sin(z * 70 + 1), 0.05 * sin(z * 110 + 2)];
  }

  hoehe(x, z, h0) { const L = this.weit.get(floor(x / 256) * 65536 + floor(z / 256)); if (!L) return h0; for (let i = 0; i < L.length; i++) h0 = this.im(L[i], x, z, h0); return h0; }
  im(o, x, z, h0) {
    const dx = x - o.x, dz = z - o.z, d = dx * dx + dz * dz, R = o.R; if (d > (R * REICH) ** 2) return h0; const E = o.E; if (!E) return h0; if (o._stand !== this.stand) this._passe(o);
    const l0 = sqrt(d) / R, u = l0 > 1e-6 ? dx / (l0 * R) : 0, v = l0 > 1e-6 ? dz / (l0 * R) : 1, B = o.beule, l = l0 + (B[0] * 2 * u * v + B[1] * (4 * u * u * u - 3 * u) + B[2] * (16 * v ** 5 - 20 * v ** 3 + 5 * v)) * glatt(1, 1.6, l0);          // kein Ufer ist ein Kreis
    if (o.nass > 0.02 && l > 0.9) { const s = 1.5 - (l - 1.14) * R * 0.085 - Math.max(0, l - 1.9) ** 2 * R * 1.1, t = klemm(0.5 + (s - h0) / 3, 0, 1); h0 = misch(h0, s, t) + 1.5 * t * (1 - t); }          // Strand und flacher Saum, der langsam ins Tiefe fällt
    if (l >= o.saum) return h0; const k = klemm((l - 0.94) / (o.saum - 0.94), 0, 1), w = 1 - k * k * (3 - 2 * k); bereit(E.grund); return misch(h0, o.basis + hoehe(E, dx * o.c - dz * o.s, dx * o.s + dz * o.c), w);
  }
}
