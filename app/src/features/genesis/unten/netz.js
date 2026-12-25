// Das Netz unter der Welt: Stollen, Gänge, Kammern und Hallen, ohne Ende in jede Richtung.
//
// Es ist nirgends gespeichert. Aus der Startzahl der Welt folgt für jede Stelle, ob dort Fels ist oder ein Hohlraum, wie hoch
// der Boden liegt und wie hoch die Decke. Oben und unten teilen sich dieselben Koordinaten: Wer durch einen Schacht
// hinabsteigt und einen Kilometer nach Norden geht, kommt auch oben einen Kilometer weiter nördlich heraus.
//
// Drei Schichten liegen übereinander: die Stollen, die Menschen gegraben haben; darunter das Archiv, in dem steht, was
// GENESIS verworfen hat; und ganz unten das Darunter.

import { HAUS_0, hausweg, plane, stelle, zimmer } from './haus.js';
import { wurf } from './wuerfel.js';

export const EBENEN = ['stollen', 'archiv', 'darunter'];
/** Maschenweite je Schicht und Tiefe des Bodens unter dem Meeresspiegel (m) */
const S = [58, 66, 74], TIEFE = [-60, -150, -260];
const TAU = 6.283185307, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t;
export { wurf };
/** Glattes Rauschen −1…1 */
export function rau(x, z, s) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return 2 * misch(misch(wurf(i, j, s), wurf(i + 1, j, s), a), misch(wurf(i, j + 1, s), wurf(i + 1, j + 1, s), a), b) - 1; }

export class Netz {
  /**
   * @param {Array} saele [[i, j, Erbgut|null, Drehung]…] Knoten, an denen ein bestimmtes Haus steht (null: sicher keines)
   * @param {Array} erbe Entwürfe des Rats der Tiefe. Aus ihnen (sonst aus den ersten) entstehen die Häuser, die noch niemand betreten hat
   */
  constructor(seed = 1, ebene = 0, saele = [], erbe = []) { this.seed = seed | 0; this.saele = saele; this.erbe = erbe; this.ueber = new Map(saele.map((q) => [`${q[0]},${q[1]}`, q])); this.e = ebene; this.S = S[ebene]; this.K = new Map(); this.N = new Map(); this.offen = []; }
  _w(i, j, n) { return wurf(i, j, n, this.seed * 31 + this.e * 7); }

  /** Knoten einer Masche: eine Biegung, eine Kammer oder eine Halle */
  knoten(i, j) {
    const key = `${i},${j}`; let k = this.K.get(key); if (k) return k; const w = (n) => this._w(i, j, n), S = this.S, u = w(1), e = this.e, halle = e === 1 ? 0.3 : 0.12, kammer = halle + (e === 1 ? 0.3 : 0.27);
    const x = (i + 0.5 + (w(2) - 0.5) * 0.62) * S, z = (j + 0.5 + (w(3) - 0.5) * 0.62) * S, art = u < halle ? 'halle' : u < kammer ? 'kammer' : 'gang', y = TIEFE[e] + 13 * rau(x / 170, z / 170, this.seed + e) + (art === 'halle' ? -2 : 0);
    k = { i, j, id: key, x, z, y, art, r: art === 'halle' ? 15 + 9 * w(4) : art === 'kammer' ? 6.5 + 4.5 * w(4) : 2.6 + 1.2 * w(4), H: art === 'halle' ? 11 + 11 * w(5) : art === 'kammer' ? 5.5 + 3 * w(5) : 4.2 + w(5), p: e === 0 ? (w(6) < 0.6 ? 4 : 2) : 2, w: w(7), nass: w(8) < (e === 2 ? 0.35 : 0.2) }; { const q = this.ueber.get(key); if (q?.[4]) { k.art = 'halle'; k.r = q[4][0]; k.H = q[4][1]; k.p = 2; k.nass = false; k.bau = true; } else if (q) { if (q[2]) hausHinein(this, k, q); } else if (art === 'halle' && w(41) < [0.24, 0.3, 0.22][e]) { const L = this.erbe.length ? this.erbe : ERBE_0[e]; const g0 = L[Math.floor(w(42) * L.length)]; hausHinein(this, k, [i, j, { ...g0, s0: g0.s, s: 1 + Math.floor(w(43) * 1e6) }, Math.floor(w(50) * 4)]); } } if (this.K.size > 4000) this.K.clear(); this.K.set(key, k); return k;
  }
  /** Die Gänge, die von einem Knoten nach rechts und nach unten gehen. Mindestens einer immer: So hängt alles zusammen. */
  gaenge(i, j) {
    const key = `${i},${j}`; let L = this.N.get(key); if (L) return L; L = []; const w = (n) => this._w(i, j, n), A = this.knoten(i, j), erst = w(20) < 0.5 ? 0 : 1; for (const d of [0, 1]) {
      if (d !== erst && w(21 + d) > 0.42) continue; const B = d ? this.knoten(i, j + 1) : this.knoten(i + 1, j), dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz), stollen = this.e === 0 && w(24 + d) < 0.68, q = (w(26 + d) - 0.5) * (stollen ? 0.24 : 0.62), mx = (A.x + B.x) / 2 - dz * q, mz = (A.z + B.z) / 2 + dx * q, n = Math.max(6, Math.ceil(l / 5)), P = []; for (let k = 0; k <= n; k++) { const t = k / n, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; P.push([a * A.x + b * mx + c * B.x, a * A.z + b * mz + c * B.z, misch(A.y, B.y, t * t * (3 - 2 * t))]); }
      let lang = 0; const D = [0]; for (let k = 1; k <= n; k++) D.push((lang += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]))); const eng = !stollen && w(28 + d) < 0.16;
      L.push({ id: `${key}/${d}`, a: A, b: B, P, D, lang, w: stollen ? 2.1 + 0.6 * w(30 + d) : 2 + 1.7 * w(30 + d), H: stollen ? 3.5 + 0.7 * w(32 + d) : 3.8 + 2.8 * w(32 + d), p: stollen ? 5 : 2, stollen, eng: eng ? 0.3 + 0.4 * w(34 + d) : 0, wurf: w(36 + d), schiene: stollen && w(38 + d) < 0.6, tot: false });
    } if (this.N.size > 4000) this.N.clear(); this.N.set(key, L); return L;
  }
  /** Alles, was für eine Umgebung zählt: Knoten und Gänge im Kästchen */
  sammle(x0, z0, x1, z1) { const S = this.S, i0 = Math.floor(x0 / S) - 1, i1 = Math.floor(x1 / S) + 1, j0 = Math.floor(z0 / S) - 1, j1 = Math.floor(z1 / S) + 1, K = [], G = []; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = this.knoten(i, j); if (k.x + k.r + 6 > x0 && k.x - k.r - 6 < x1 && k.z + k.r + 6 > z0 && k.z - k.r - 6 < z1) K.push(k); for (const g of this.gaenge(i, j)) G.push(g); } return { K, G }; }
  _hier(x, z) { const c = this._c; if (c && Math.abs(x - c.x) < 14 && Math.abs(z - c.z) < 14) return c.M; const M = this.sammle(x - 34, z - 34, x + 34, z + 34); this._c = { x, z, M }; return M; }
  /** Alle Gänge an einem Knoten, mit dem Knoten am anderen Ende */
  nachbarn(k) { const out = []; for (const g of this.gaenge(k.i, k.j)) out.push([g, g.b]); for (const [i, j] of [[k.i - 1, k.j], [k.i, k.j - 1]]) for (const g of this.gaenge(i, j)) if (g.b.id === k.id) out.push([g, g.a]); return out; }

  /**
   * Was ist an dieser Stelle? out: { d: Abstand zur Wand (innen positiv, im Fels negativ), y: Boden, H: Höhe, p: Eckigkeit,
   * w: halbe Weite dort, roh: 0 gegraben … 1 Fels, nass }. M: Ergebnis von sammle(), sonst wird die Umgebung selbst gesucht.
   */
  feld(x, z, out = {}, M = null) {
    M ||= this._hier(x, z); const f = this.e === 0 ? 0.8 : 1.35, wx = x + f * rau(x * 0.21, z * 0.21, 11 + this.e), wz = z + f * rau(x * 0.21 + 40, z * 0.21 - 17, 12 + this.e); let W = 0, d = -99, y = 0, H = 0, p = 0, w = 0, roh = 0, nass = 0;
    const dazu = (e, Y, HH, P, R, r, n) => { if (e > d) d = e; if (e < -3) return; const g = Math.exp(1.5 * (e < 7 ? e : 7)); W += g; y += g * Y; H += g * HH; p += g * P; w += g * R; roh += g * r; nass += g * n; };
    for (const k of M.K) { const l = k.haus ? Math.hypot(x - k.x, z - k.z) : Math.hypot(wx - k.x, wz - k.z); if (l > k.r + 6) continue; dazu(k.r - l, k.y, k.H * (0.62 + 0.38 * klemm(1 - l / k.r, 0, 1)), k.p, k.r * 0.5, k.p > 3 ? 0.3 : 1, k.nass ? 1 : 0); }
    for (const g of M.G) {
      const P = g.P, X = g.stollen ? x + (wx - x) * 0.35 : wx, Z = g.stollen ? z + (wz - z) * 0.35 : wz; let b = 1e9, bk = 0, bt = 0; const n = P.length - 1; if (Math.min(g.a.x, g.b.x) - 24 > X || Math.max(g.a.x, g.b.x) + 24 < X || Math.min(g.a.z, g.b.z) - 24 > Z || Math.max(g.a.z, g.b.z) + 24 < Z) continue;
      for (let k = 0; k < n; k++) { const a = P[k], c = P[k + 1], ux = c[0] - a[0], uz = c[1] - a[1], t = klemm(((X - a[0]) * ux + (Z - a[1]) * uz) / (ux * ux + uz * uz), 0, 1), q = (X - a[0] - ux * t) ** 2 + (Z - a[1] - uz * t) ** 2; if (q < b) { b = q; bk = k; bt = t; } } b = Math.sqrt(b); if (b > g.w + 6) continue;
      const s = (bk + bt) / n, eng = g.eng ? 1 - 0.62 * Math.exp(-((((s - g.eng) * g.lang) / 3.4) ** 2)) : 1, R = g.w * eng; dazu(R - b, misch(P[bk][2], P[bk + 1][2], bt), g.H * (0.55 + 0.45 * eng), g.p, R, g.stollen ? 0 : 1, 0);
    }
    out.d = d; if (W > 0) { out.y = y / W; out.H = H / W; out.p = p / W; out.w = w / W; out.roh = roh / W; out.nass = nass / W; } else { out.y = TIEFE[this.e]; out.H = 3; out.p = 2; out.w = 2; out.roh = 1; out.nass = 0; } return out;
  }
  /** Querschnitt: Wie weit sind Boden und Decke hier auseinander? Schreibt out.unten und out.oben (Höhen in der Welt) */
  schnitt(x, z, o, M = null) { this.feld(x, z, o, M); const R = Math.min(o.w, 3.4), t = klemm(o.d / R, 0, 1), s = t <= 0 ? 0 : (1 - (1 - t) ** o.p) ** (1 / o.p), fuss = Math.min(1.15, o.H * 0.24), b = o.roh * (0.16 * rau(x * 0.62, z * 0.62, 5) + 0.3 * rau(x * 0.19, z * 0.19, 6)) * Math.min(1, t * 2), c = o.roh * (0.9 * rau(x * 0.33, z * 0.33, 7) + 0.5 * rau(x * 0.9, z * 0.9, 8)) * Math.min(1, t * 1.6) * Math.min(1, o.H / 7); o.s = s; o.unten = o.y + fuss * (1 - s) + b; o.oben = Math.max(o.unten + (t > 0 ? 0.02 : 0), o.y + fuss + (o.H - fuss) * s + c); o.innen = null; this._haus(x, z, o, M); return o; }
  /** Im Haus und auf seinen Stufen ist der Boden eben; o.innen: der Knoten, in dessen Haus man steht. o.fels bleibt der Boden darunter */
  _haus(x, z, o, M) { for (const k of (M || this._hier(x, z)).K) { const h = k.haus; if (k.bau) { const l = Math.hypot(x - k.x, z - k.z) - (k.r - 4.5); if (l < 5) { const e = 1 - klemm(l / 5, 0, 1); o.unten += (k.y - 0.05 - o.unten) * e; } } if (!h) continue; const dx = Math.abs(x - h.ox) - h.X, dz = Math.abs(z - h.oz) - h.Z, a = Math.max(dx, dz); if (a > 6) continue; const e = Math.max(0, 1 - Math.max(0, a - 0.4) / 5.6), glatt = o.y; o.unten += (glatt - o.unten) * e; o.fels = o.unten; if (a <= 0.14) { o.unten = k.y + STUFE; o.oben = o.unten + h.H; o.innen = k; return; } for (const t of h.tueren) { if (!t.aussen) continue; const n = t.achse ? (x - t.x) * Math.sign(t.x - h.ox) : (z - t.z) * Math.sign(t.z - h.oz), l = Math.abs(t.achse ? z - t.z : x - t.x); if (n < -0.05 || n > 2.3 || l > t.b / 2 + 0.95) continue; o.unten = Math.max(o.unten, k.y + STUFE * klemm(1 - (n - 1.35) / 0.85, 0, 1)); } } }
  boden(x, z) { return this.schnitt(x, z, (this._o ||= {})).unten; }
  /** Schiebt eine Stelle von der Wand weg, bis dort r Meter Platz sind. @returns {boolean} hat geschoben */
  schieb(p, r) { const o = (this._p ||= {}); let da = false; for (let k = 0; k < 4; k++) { this.feld(p.x, p.z, o); if (o.d >= r) return da; const h = 0.35, d0 = o.d, gx = this.feld(p.x + h, p.z, o).d - this.feld(p.x - h, p.z, o).d, gz = this.feld(p.x, p.z + h, o).d - this.feld(p.x, p.z - h, o).d, l = Math.hypot(gx, gz); if (l < 1e-5) return da; const q = Math.min(1.4, r - d0) + 0.01; p.x += (gx / l) * q; p.z += (gz / l) * q; da = true; } return da; }
  /** Sieht man von a nach b? (kein Fels dazwischen) */
  sicht(ax, az, bx, bz) { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 1.3), o = (this._s ||= {}); for (let i = 1; i < n; i++) { const t = i / n; if (this.feld(ax + (bx - ax) * t, az + (bz - az) * t, o).d < 0.15) return false; } return true; }
  /** Eine Halle für ein Bauwerk erweitern: q = [i, j, null, 0, [Halbmesser, Höhe]] */
  halle(q) { const key = `${q[0]},${q[1]}`; this.saele = this.saele.filter((x) => x[0] !== q[0] || x[1] !== q[1]); this.saele.push(q); this.ueber.set(key, q); this.K.clear(); this.N.clear(); this._c = null; return this.knoten(q[0], q[1]); }
  /** Der nächste Knoten; art: nur solche */
  nah(x, z, art = null) { const S = this.S, i = Math.floor(x / S), j = Math.floor(z / S); let b = null, bl = 1e9; for (let r = 0; r < 7; r++) { for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) { if (Math.max(Math.abs(a), Math.abs(c)) !== r) continue; const k = this.knoten(i + a, j + c); if (art && k.art !== art) continue; const l = Math.hypot(k.x - x, k.z - z); if (l < bl) { bl = l; b = k; } } if (b && r > bl / S + 1) break; } return b; }
  /** Der kürzeste Weg durchs Netz. @returns {Array|null} Gänge in Reihenfolge: [[Gang, Zielknoten]…] */
  weg(a, b, max = 420) { if (a.id === b.id) return []; const O = [[0, a]], G = new Map([[a.id, 0]]), V = new Map(), zu = new Set(); let n = 0; while (O.length && n++ < max) { let q = 0; for (let i = 1; i < O.length; i++) if (O[i][0] < O[q][0]) q = i; const [, k] = O.splice(q, 1)[0]; if (zu.has(k.id)) continue; zu.add(k.id); if (k.id === b.id) { const L = []; let x = k; while (V.has(x.id)) { const [g, von] = V.get(x.id); L.unshift([g, x]); x = von; } return L; } for (const [g, m] of this.nachbarn(k)) { if (g.tot || zu.has(m.id)) continue; const c = G.get(k.id) + g.lang; if (c < (G.get(m.id) ?? 1e9)) { G.set(m.id, c); V.set(m.id, [g, k]); O.push([c + Math.hypot(m.x - b.x, m.z - b.z), m]); } } } return null; }
}
/** Auf welchem Gang oder in welcher Kammer liegt diese Stelle? @returns {{k}|{g, t}|null} */
Netz.prototype.wo = function wo(x, z) { const M = this._hier(x, z); let b = null, bd = -2; for (const k of M.K) { const d = k.r - Math.hypot(x - k.x, z - k.z); if (d > bd) { bd = d; b = { k }; } } for (const g of M.G) for (let i = 0; i < g.P.length - 1; i++) { const a = g.P[i], c = g.P[i + 1], ux = c[0] - a[0], uz = c[1] - a[1], q = ux * ux + uz * uz, t = klemm(((x - a[0]) * ux + (z - a[1]) * uz) / q, 0, 1), d = g.w - Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t); if (d > bd) { bd = d; b = { g, t: (g.D[i] + t * (g.D[i + 1] - g.D[i])) / g.lang }; } } return b; };
/** Der Weg von einer Stelle zur anderen als Punkte zum Ablaufen. @returns {Array|null} [[x, z]…] */
Netz.prototype._route = function _route(x0, z0, x1, z1, max = 260) {
  const A = this.wo(x0, z0), B = this.wo(x1, z1); if (!A || !B) return null; const P = [], lauf = (g, a, b) => { const n = Math.max(1, Math.ceil((Math.abs(b - a) * g.lang) / 2.4)); for (let i = 1; i <= n; i++) { const q = aufGang(g, a + ((b - a) * i) / n); P.push([q[0], q[1]]); } };
  if (A.g && B.g && A.g === B.g) { lauf(A.g, A.t, B.t); P.push([x1, z1]); return P; } const enden = (q) => (q.k ? [[q.k, 0, 0]] : [[q.g.a, q.t * q.g.lang, 0], [q.g.b, (1 - q.t) * q.g.lang, 1]]); let best = null, bl = 1e9; for (const [a, la, ea] of enden(A)) for (const [b, lb, eb] of enden(B)) { const W = this.weg(a, b, max); if (!W) continue; const l = la + lb + W.reduce((s, w) => s + w[0].lang, 0); if (l < bl) { bl = l; best = { W, a, ea, eb }; } }
  if (!best) return null; if (A.g) lauf(A.g, A.t, best.ea); let von = best.a; for (const [g, k] of best.W) { if (g.a.id === von.id) lauf(g, 0, 1); else lauf(g, 1, 0); von = k; } if (B.g) lauf(B.g, best.eb, B.t); P.push([x1, z1]); P.lang = bl; return P;
};
/** Steht hier ein Haus? @returns {object|null} der Knoten, in dessen Haus man ist */
Netz.prototype.imHaus = function imHaus(x, z) { for (const k of this._hier(x, z).K) if (k.haus && Math.abs(x - k.haus.ox) < k.haus.X && Math.abs(z - k.haus.oz) < k.haus.Z) return k; return null; };
/** Durch ein Haus: von Tür zu Tür. von, bis: Zimmernummern. @returns {Array} Punkte */
function innen(h, von, bis, x, z) { const P = [], W = hausweg(h, von, bis); if (!W) return null; let r = von; for (const t of W) { const n = t.achse ? [1, 0] : [0, 1], R = h.raeume[r], s = t.achse ? Math.sign((R.x0 + R.x1) / 2 - t.x) : Math.sign((R.z0 + R.z1) / 2 - t.z); for (const q of [0.75, 0, -0.75]) P.push([t.x + n[0] * q * s, t.z + n[1] * q * s]); r = t.r[0] === r ? t.r[1] : t.r[0]; } if (x !== undefined) P.push([x, z]); return P; }
/** Der Haupteingang: die Stelle davor und das Zimmer dahinter */
const eingang = (h) => { const t = h.tueren.find((q) => q.haupt), n = [Math.sin(h.eingang.d), Math.cos(h.eingang.d)]; return { x: t.x + n[0] * 3, z: t.z + n[1] * 3, tx: t.x, tz: t.z, n, r: t.r[0] }; };
/** Führt einen Weg, der quer durch ein Haus liefe, außen herum */
function aussenrum(P, h) { const X = h.X + 1.6, Z = h.Z + 1.6, drin = (p) => Math.abs(p[0] - h.ox) < X && Math.abs(p[1] - h.oz) < Z; let a = -1, b = -1; for (let i = 0; i < P.length; i++) if (drin(P[i])) { if (a < 0) a = i; b = i; } if (a < 0) return P; const rand = (p) => { const dx = p[0] - h.ox, dz = p[1] - h.oz; return Math.abs(dx) / X > Math.abs(dz) / Z ? (dx > 0 ? Z + dz : 4 * X + 0 * dz + 2 * Z + Z + (Z - dz) - 2 * X) : dz > 0 ? 2 * Z + (X - dx) : 4 * Z + 2 * X + (X + dx); }, U = 4 * X + 4 * Z, stelle_ = (u) => { u = ((u % U) + U) % U; if (u < 2 * Z) return [h.ox + X, h.oz - Z + u]; u -= 2 * Z; if (u < 2 * X) return [h.ox + X - u, h.oz + Z]; u -= 2 * X; if (u < 2 * Z) return [h.ox - X, h.oz + Z - u]; u -= 2 * Z; return [h.ox - X + u, h.oz - Z]; }; const lage = (p) => { let bu = 0, bd = 1e9; for (let u = 0; u < U; u += 1.5) { const q = stelle_(u), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; bu = u; } } return bu; }; void rand; const u0 = lage(P[Math.max(0, a - 1)]), u1 = lage(P[Math.min(P.length - 1, b + 1)]); let d = u1 - u0; if (d > U / 2) d -= U; if (d < -U / 2) d += U; const n = Math.max(1, Math.ceil(Math.abs(d) / 2.4)), Q = []; for (let i = 0; i <= n; i++) Q.push(stelle_(u0 + (d * i) / n)); return [...P.slice(0, a), ...Q, ...P.slice(b + 1)]; }
/** Der Weg von einer Stelle zur anderen als Punkte zum Ablaufen, auch in Häuser hinein und um sie herum. @returns {Array|null} [[x, z]…] */
Netz.prototype.route = function route(x0, z0, x1, z1, max = 260) {
  const A = this.imHaus(x0, z0), B = this.imHaus(x1, z1); if (A && A === B) { const h = A.haus; return innen(h, zimmer(h, x0, z0)?.id ?? 0, zimmer(h, x1, z1)?.id ?? 0, x1, z1); }
  let P = [], ax = x0, az = z0, bx = x1, bz = z1, ende = []; if (A) { const h = A.haus, e = eingang(h), W = innen(h, zimmer(h, x0, z0)?.id ?? 0, e.r); if (!W) return null; P = [...W, [e.tx, e.tz], [e.x, e.z]]; ax = e.x; az = e.z; } if (B) { const h = B.haus, e = eingang(h), W = innen(h, e.r, zimmer(h, x1, z1)?.id ?? 0, x1, z1); if (!W) return null; bx = e.x; bz = e.z; ende = [[e.tx, e.tz], [e.tx - e.n[0], e.tz - e.n[1]], ...W]; }
  let M = this._route(ax, az, bx, bz, max); if (!M) return null; const lang = M.lang || 0, seen = new Set(); M = [[ax, az], ...M]; for (const [x, z] of M) for (const k of this._hier(x, z).K) if (k.haus && !seen.has(k)) seen.add(k); for (const k of seen) M = aussenrum(M, k.haus); P = [...P, ...M, ...ende]; P.lang = lang; return P;
};
/** Eine Stelle auf einem Gang: t 0…1 von a nach b. @returns {[x, z, Richtung]} */
export function aufGang(g, t) { const l = klemm(t, 0, 1) * g.lang; let k = 1; while (k < g.D.length - 1 && g.D[k] < l) k++; const u = (l - g.D[k - 1]) / (g.D[k] - g.D[k - 1] || 1), a = g.P[k - 1], b = g.P[k]; return [misch(a[0], b[0], u), misch(a[1], b[1], u), Math.atan2(b[0] - a[0], b[1] - a[1])]; }
/** Die ersten Entwürfe je Schicht: oben die Zeche und das Herrenhaus, darunter Heilanstalt, Schule und Theater, ganz unten das Haus noch einmal, nur falsch */
const ERBE_0 = [[HAUS_0, { ...HAUS_0, stil: 3, halle: 0, b: 26, t: 18, hoehe: 3.1, licht: 0.35, warm: 0.7, regel: 0.25 }], [{ ...HAUS_0, stil: 1, halle: 0, b: 36, t: 24, hoehe: 3.3, licht: 0.45, warm: 0.15, flackern: 0.7, regel: 0.35 }, { ...HAUS_0, stil: 2, halle: 0, b: 38, t: 22, hoehe: 3.6, licht: 0.3, warm: 0.3, regel: 0.6, eine: 1 }, { ...HAUS_0, stil: 4, halle: 0, b: 30, t: 28, r: 44, regel: 0.4 }, { ...HAUS_0, stil: 5, halle: 0, b: 26, t: 30, r: 40, licht: 0.6, statuen: 0.9 }], [{ ...HAUS_0, verfall: 0.95, licht: 0.2, regel: 0.95, eine: 5, warm: 0.4, flackern: 0.9 }]];
/** So hoch liegt der Fußboden eines Hauses über dem Hallenboden */
export const STUFE = 0.5;
/** Macht aus einem Knoten eine große Halle mit einem Haus darin. q: [i, j, Erbgut, Drehung] */
function hausHinein(N, k, q) { const h = stelle(plane(q[2]), k.x, k.z, q[3] ?? Math.floor(N._w(k.i, k.j, 50) * 4)); Object.assign(k, { art: 'saal', haus: h, r: Math.hypot(h.X, h.Z) + 8, H: 18.5, nass: false, p: 2.4 }); }
export { TAU, TIEFE, klemm, misch };
