// Urteil ohne Mensch und ohne Sprachmodell.
//
// Zwei Dinge sind streng getrennt:
//   · Das AUGE misst. Es zeichnet eine Gestalt klein in zwei Ansichten und liefert Zahlen: Wie zerklüftet ist der Umriss
//     (fraktale Dimension), wie spiegelgleich, wie viel sieht man hindurch, wie verteilen sich große und kleine Formen …
//     Es bewertet nichts.
//   · Die SCHULEN urteilen. Jede Schule ist ein Geschmacksprogramm über diesen Zahlen, hat ihre eigene Sammlung und
//     damit ihre eigene Handschrift. Schulen leben nebeneinander, wetteifern um Rechenzeit, vererben sich und sterben.
//
// Es gibt absichtlich keine von Hand gesetzte Schönheitsschwelle: Nichts wird abgelehnt, weil es seltsam aussieht.
// Eine Schule ist gut, wenn durch sie Neues entsteht und sie noch dazulernt – nicht, wenn sie sich gute Noten gibt.
// Dagegen, dass eine Schule alles (oder nichts) lobt, hilft kein Appell, sondern Bauart: Es zählen nur Rangunterschiede;
// wer nicht unterscheidet, wählt nicht aus, bringt nichts hervor und verliert seine Rechenzeit (discern, yieldOf).

import { makeSig, Machine, canon, parse } from './lang.js';
import { Raster } from './raster.js';
import { oklab, len as LEN } from './color.js';

/** Was das Auge an Gestalten misst. Reihenfolge ist Teil des gespeicherten Erbguts – nur hinten anfügen. */
export const FORM_SIGHT = ['fuell', 'rand', 'symm', 'stufen', 'schlank', 'schwer', 'kontrast', 'bunt', 'satt', 'hell', 'loch', 'teile', 'rhythmus'];

/** Mindestens so viele der 2640 Bildpunkte muss eine Gestalt füllen. Kein Geschmack, sondern Technik: Dünneres ist in der App schmaler als ein Bildpunkt und flimmert nur. */
const THIN = 18;
const VW = 44, VH = 60, eye = new Raster(VW, VH), mask = new Uint8Array(VW * VH), lum = new Float32Array(VW * VH), LAB = new Float64Array(3), width = new Float64Array(VH);

/**
 * Misst ein Netz in zwei Ansichten. Größe spielt keine Rolle – die Gestalt füllt immer das Bild.
 * @param {object} m Netz, @param {object} s { height, radius, parts }, @param {Float64Array} F Ergebnis (13 Zahlen)
 * @returns {boolean} false, wenn nichts zu sehen ist
 */
export function look(m, s, F, cs = 1) {
  F.fill(0); let most = 0;
  const scale = Math.min((VH - 4) / s.height, (VW - 4) / (2 * s.radius));
  for (let v = 0; v < 2; v++) {
    eye.clear().mesh(m, { az: v ? 2.0 : 0.35, tilt: 0.12, scale, x: VW / 2, y: VH - 2 - s.radius * scale * 0.11, cs });
    const { z, c, n } = eye;
    let A = 0, sx = 0, sy = 0, L1 = 0, L2 = 0, ca = 0, cb = 0, cc = 0, top = VH, bot = 0, left = VW, right = 0, span = 0, edge = 0;
    for (let y = 0; y < VH; y++) {
      let a = -1, b = -1;
      for (let x = 0; x < VW; x++) {
        const i = y * VW + x;
        if (z[i] < -1e8) { mask[i] = 0; continue; }
        mask[i] = 1; A++; sx += x; sy += y; if (a < 0) a = x; b = x;
        const k = i * 3, nl = LEN(n[k], n[k + 1], n[k + 2]) || 1, d = 0.42 + 0.58 * Math.max(0, (-0.5 * n[k] + 0.72 * n[k + 1] + 0.48 * n[k + 2]) / nl);
        oklab(c[k] * d, c[k + 1] * d, c[k + 2] * d, LAB);
        lum[i] = LAB[0]; L1 += LAB[0]; L2 += LAB[0] * LAB[0]; ca += LAB[1]; cb += LAB[2]; cc += LEN(LAB[1], LAB[2]);
      }
      width[y] = a < 0 ? 0 : b - a + 1;
      if (a >= 0) { if (y < top) top = y; bot = y; if (a < left) left = a; if (b > right) right = b; span += b - a + 1; }
    }
    if (A < 12) return false; if (A > most) most = A;
    const bh = bot - top + 1, bw = right - left + 1, mx = sx / A;
    // Umriss: Kästchenzählung über vier Größen
    const N = [0, 0, 0, 0];
    for (let e = 0; e < 4; e++) {
      const q = 1 << e, gw = Math.ceil(VW / q), gh = Math.ceil(VH / q);
      for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
        let some = false, none = false;
        const y1 = Math.min(VH, gy * q + q + 1), x1 = Math.min(VW, gx * q + q + 1);
        for (let y = gy * q; y < y1 && !(some && none); y++) for (let x = gx * q; x < x1; x++) { if (mask[y * VW + x]) some = true; else none = true; if (some && none) break; }
        if (some && none) N[e]++;
      }
    }
    edge = (3 * (Math.log(N[0] + 1) - Math.log(N[3] + 1)) + (Math.log(N[1] + 1) - Math.log(N[2] + 1))) / (10 * Math.LN2);
    // Spiegelgleichheit um die Schwerachse; feine und grobe Helligkeitsstufen
    let both = 0, any = 0, fine = 0, fN = 0, coarse = 0, cN = 0;
    for (let y = top; y <= bot; y++) for (let x = 0; x < VW; x++) {
      const i = y * VW + x, x2 = Math.round(2 * mx - x), o = x2 >= 0 && x2 < VW ? mask[y * VW + x2] : 0;
      if (mask[i] || o) { any++; if (mask[i] && o) both++; }
      if (!mask[i]) continue;
      if (x + 1 < VW && mask[i + 1]) { fine += Math.abs(lum[i] - lum[i + 1]); fN++; }
      if (y + 1 < VH && mask[i + VW]) { fine += Math.abs(lum[i] - lum[i + VW]); fN++; }
      if (x + 7 < VW && y + 7 < VH && mask[i + 7 * VW + 7]) { coarse += Math.abs(lum[i] - lum[i + 7 * VW + 7]); cN++; }
    }
    // Rhythmus: Wiederkehr in der Breite von oben nach unten (nach Abzug des groben Verlaufs)
    let best = 0;
    if (bh > 14) {
      const m0 = new Float64Array(bh); for (let k = 0; k < bh; k++) { let a = 0, q = 0; for (let j = -4; j <= 4; j++) if (k + j >= 0 && k + j < bh) { a += width[top + k + j]; q++; } m0[k] = width[top + k] - a / q; }
      let e0 = 1e-6; for (const x of m0) e0 += x * x;
      for (let lag = 3; lag < bh / 2.5; lag++) { let r = 0; for (let k = lag; k < bh; k++) r += m0[k] * m0[k - lag]; best = Math.max(best, r / e0); }
    }
    const h = 0.5;
    F[0] += h * A / (bw * bh); F[1] += h * edge; F[2] += (h * both) / any; F[3] += h * Math.log((coarse / (cN || 1) + 0.004) / (fine / (fN || 1) + 0.004));
    F[5] += h * (bot - sy / A) / bh; F[6] += h * Math.sqrt(Math.max(0, L2 / A - (L1 / A) ** 2)); F[7] += h * (cc > 1e-6 ? 1 - LEN(ca, cb) / cc : 0); F[8] += (h * cc) / A; F[9] += (h * L1) / A; F[10] += h * (1 - A / span); F[12] += h * best;
  }
  F[4] = Math.log2(s.height / (2 * s.radius)); F[11] = Math.log(1 + s.parts);
  return most >= THIN;
}

// ──────────────────────────────────────────────────────────────────────────────── Schulen ──

/** Signatur eines Geschmacks: Messwerte als Abweichung vom Üblichen (in Standardabweichungen), dazu Neuheit → Note.
 * Die Note ist nach oben offen und nur innerhalb einer Schule vergleichbar: Es zählt der Rang, nie die Höhe. */
export function tasteSig(sight) {
  return makeSig({ name: 'geschmack', in: [...sight, 'neu'].map((n) => ({ n, lo: -3, hi: 3 })), out: [{ n: 'note', lo: -20, hi: 20 }] });
}

/** Saat des Geschmacks für Gestalten – fünf grobe Vorlieben, von Hand gesetzt. Ab hier entwickeln sie sich. */
export const FORM_TASTES = [
  ['Filigran', 'note = 0.45 + 0.1 * rand + 0.09 * loch + 0.06 * teile - 0.05 * fuell + 0.05 * neu'],
  ['Ruhe', 'note = 0.5 + 0.12 * symm + 0.08 * rhythmus - 0.05 * abs(rand) - 0.05 * bunt + 0.06 * stufen + 0.03 * neu'],
  ['Fülle', 'note = 0.42 + 0.1 * teile + 0.09 * kontrast + 0.07 * fuell - 0.04 * loch + 0.05 * neu'],
  ['Wunder', 'note = 0.35 + 0.17 * neu + 0.06 * bunt + 0.06 * satt + 0.05 * abs(schwer)'],
  ['Maß', 'note = exp(-0.16 * ((rand - 0.4) * (rand - 0.4) + loch * loch + (symm - 0.7) * (symm - 0.7) + (kontrast - 0.8) * (kontrast - 0.8))) * 0.85 + 0.05 * neu'],
];

/** Laufende Mittelwerte und Streuungen der Messwerte – das „Übliche“, an dem Auffälliges gemessen wird. */
export class Usual {
  constructor(n) { this.n = n; this.m = new Float64Array(n); this.s = new Float64Array(n).fill(1); this.count = 0; }
  /** Aus einer Stichprobe von Messreihen neu bestimmen (robust: ohne die äußersten Zehntel) */
  fit(rows) {
    if (rows.length < 12) return;
    for (let j = 0; j < this.n; j++) {
      const v = rows.map((r) => r[j]).sort((a, b) => a - b), k = Math.floor(v.length * 0.1); let m = 0, s = 0, c = 0;
      for (let i = k; i < v.length - k; i++) { m += v[i]; c++; } m /= c;
      for (let i = k; i < v.length - k; i++) s += (v[i] - m) ** 2;
      this.m[j] = m; this.s[j] = Math.max(1e-4, Math.sqrt(s / c) * 1.5);
    }
    this.count = rows.length;
  }
  z(f, out) { for (let j = 0; j < this.n; j++) { const v = (f[j] - this.m[j]) / this.s[j]; out[j] = v > 3 ? 3 : v > -3 ? v : -3; } return out; }
}

/** Allmende: Messreihen aller je gesehenen, voneinander verschiedenen Werke. Maßstab für Neuheit – unabhängig von jeder Schule. */
export class Commons {
  constructor(n, max = 360) { this.n = n; this.max = max; this.rows = []; this.usual = new Usual(n); this.near = 0.55; this.added = 0; }
  /** Abstand zu den drei nächsten Bekannten (in Standardabweichungen je Messwert) */
  distance(f) {
    const { usual: u, n } = this; let a = 1e9, b = 1e9, c = 1e9;
    for (const r of this.rows) { let d = 0; for (let j = 0; j < n; j++) { const q = (f[j] - r[j]) / u.s[j]; d += q * q; if (d > c) break; } if (d < a) { c = b; b = a; a = d; } else if (d < b) { c = b; b = d; } else if (d < c) c = d; }
    if (a > 1e8) return 3;
    return (Math.sqrt(a / n) + Math.sqrt((b < 1e8 ? b : a) / n) + Math.sqrt((c < 1e8 ? c : a) / n)) / 3;
  }
  /** Nimmt eine Messreihe auf, wenn sie sich vom Bekannten genug unterscheidet. @returns {boolean} neu? */
  offer(f, d = this.distance(f)) {
    if (d < this.near && this.rows.length > 20) { this.near = Math.max(0.12, this.near * 0.99996); return false; }          // lange nichts Neues: genauer hinsehen
    this.rows.push(Float64Array.from(f)); this.added++;
    if (this.rows.length > this.max) { this.near *= 1.04; this.rows.splice(Math.floor(this.rows.length * ((this.added * 0.618) % 1)), 1); }
    if (this.added < 200 ? this.added % 20 === 0 : this.added % 100 === 0) this.usual.fit(this.rows);
    return true;
  }
}

const vm = new Machine(), ZI = new Float64Array(32), NO = new Float64Array(1);

/** Note eines Werks im Urteil eines Geschmacksprogramms. nov: Neuheit (Abstand zur Allmende) */
export function grade(taste, usual, f, nov) {
  usual.z(f, ZI); ZI[usual.n] = Math.min(3, nov * 2 - 1);
  if (vm.cur !== taste.asm) vm.load(taste);
  vm.run(ZI, null, NO);
  return NO[0];
}

/** Wie gut unterscheidet ein Geschmack? 0: alles gleich (blind), 1: volle Spreizung über die Allmende. */
export function discern(taste, commons) {
  const g = commons.rows.map((r) => grade(taste, commons.usual, r, 1)).sort((a, b) => a - b);
  if (g.length < 12) return 1;
  let ties = 0; for (let i = 1; i < g.length; i++) if (g[i] - g[i - 1] < 1e-4) ties++;
  return Math.max(0, 1 - ties / (g.length - 1)) * Math.min(1, (g[Math.floor(g.length * 0.9)] - g[Math.floor(g.length * 0.1)]) / 0.05);
}

/** Rang-Ähnlichkeit zweier Geschmäcker (Spearman) über die Allmende – neue Schulen brauchen eine eigene Handschrift. */
export function kinship(a, b, commons) {
  const ra = rank(commons.rows.map((r) => grade(a, commons.usual, r, 1))), rb = rank(commons.rows.map((r) => grade(b, commons.usual, r, 1)));
  let s = 0; const n = ra.length; if (n < 8) return 0;
  for (let i = 0; i < n; i++) s += (ra[i] - rb[i]) ** 2;
  return 1 - (6 * s) / (n * (n * n - 1));
}
function rank(v) { const o = v.map((x, i) => i).sort((a, b) => v[a] - v[b]), r = new Array(v.length); o.forEach((i, k) => { r[i] = k; }); return r; }

export const seedTastes = (sight, list) => { const sig = tasteSig(sight); return list.map(([name, src]) => ({ name, taste: canon(parse(src, sig)) })); };
