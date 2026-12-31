// Karst: Höhlen, die nicht gewürfelt sind, sondern dort liegen, wo das Wasser sie gemacht hat.
//
// Ein Karstnetz hat dieselbe Schnittstelle wie das Netz der Unterwelt (netz.js), aber seine Kammern und Gänge kommen aus einem Plan
// (region/hoehlenplan.js): vom Tor in der Klippe über Hallen bis unter die Quelle und durch einen gemauerten Stollen zum Dorfbrunnen. Oben und
// unten gelten dieselben Koordinaten.
//
// Die Form kommt aus dem Gestein: Harte Bänke stehen als Simse vor, weiche Lagen sind ausgewaschen, dazwischen liegen Fugen (schicht). Entlang der
// Spur ist die Wand feucht; an ihrem Rand hat Sickerwasser einen hellen Kalksaum hinterlassen. Wer ihm folgt, kommt zur Quelle.
//
//   { seed, K: [[Name, x, z, y, Art, Halbmesser, Höhe]…], G: [[von, nach, halbe Weite, Höhe, gemauert]…], spur: [[x, z, Stärke]…] }

import { Bachbett } from '../region/bett.js';
import { Netz, klemm, rau, wurf } from './netz.js';

const misch = (a, b, t) => a + (b - a) * t;
export class Karstnetz extends Netz {
  constructor(plan) {
    super(plan.seed, 0, [], []); this.karst = plan; this.KL = plan.K.map(([id, x, z, y, art, r, H], i) => ({ i, j: 0, id, name: id, x, z, y, art, r, H, p: 2, w: wurf(i, 3, 7, plan.seed), nass: false })); const N = new Map(this.KL.map((k) => [k.id, k]));
    this.GL = plan.G.map(([a, b, w, H, stollen], q) => {
      const A = N.get(a), B = N.get(b), dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz), n = Math.max(6, Math.ceil(l / 4)), s = stollen ? 0.05 : 0.2, u = wurf(q, 1, 5, plan.seed) - 0.5, v = wurf(q, 2, 5, plan.seed) - 0.5, P = []; for (let k = 0; k <= n; k++) { const t = k / n, e = Math.sin(t * Math.PI), o = l * s * (u * 1.6 * e + v * 1.2 * Math.sin(t * 2 * Math.PI)); P.push([A.x + dx * t - (dz / l) * o, A.z + dz * t + (dx / l) * o, misch(A.y, B.y, stollen ? t : t * t * (3 - 2 * t))]); }
      let lang = 0; const D = [0]; for (let k = 1; k <= n; k++) D.push((lang += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]))); return { id: `${a}/${b}`, a: A, b: B, P, D, lang, w, H, p: stollen ? 5 : 2, stollen: !!stollen, eng: 0, wurf: wurf(q, 4, 5, plan.seed), schiene: false, tot: false };
    }); this.spur = plan.spur || [];
  }
  knoten(i) { return this.KL[klemm(i | 0, 0, this.KL.length - 1)]; }
  gaenge() { return []; }
  punkt(id) { return this.KL.find((k) => k.id === id) || null; }
  gang(a, b) { return this.GL.find((g) => (g.a.id === a && g.b.id === b) || (g.a.id === b && g.b.id === a)) || null; }
  sammle(x0, z0, x1, z1) { return { K: this.KL.filter((k) => k.x + k.r + 6 > x0 && k.x - k.r - 6 < x1 && k.z + k.r + 6 > z0 && k.z - k.r - 6 < z1), G: this.GL.filter((g) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of g.P) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } return b + 9 > x0 && a - 9 < x1 && d + 9 > z0 && c - 9 < z1; }) }; }
  nachbarn(k) { const L = []; for (const g of this.GL) { if (g.a === k) L.push([g, g.b]); else if (g.b === k) L.push([g, g.a]); } return L; }
  nah(x, z, art = null) { let b = null, bl = 1e9; for (const k of this.KL) { if (art && k.art !== art) continue; const l = Math.hypot(k.x - x, k.z - z); if (l < bl) { bl = l; b = k; } } return b; }
  halle() { return this.KL[0]; }
  /** Rinnen, die sich das Wasser in den Boden gegraben hat: { quelle, spalt, schuetz }. Tiefer als oben im Land, damit sie im Raster des Steinmetzwerks (0,6 m) nicht verschwinden */
  get betten() {
    if (this._betten) return this._betten; const R = this.karst.rinnen, h = (x, z) => super.schnitt(x, z, {}).unten, B = {}; if (!R) return B; B.quelle = new Bachbett(R.quelle, h, { frei: 0, meer: -99, mal: 0.8, topf: 2.8, tief: 0.62 }); const ab = B.quelle.L[B.quelle.L.length - 1].w; for (const k of ['spalt', 'schuetz']) B[k] = new Bachbett(R[k], h, { frei: 0, meer: -99, mal: 0.8, ab, tief: 0.62 }); return (this._betten = B);
  }
  schnitt(x, z, o, M = null) { super.schnitt(x, z, o, M); const B = this.betten, y0 = o.unten; for (const k in B) { const y = B[k].hoehe(x, z, o.unten); if (y < o.unten) o.unten = y; } o.rinne = y0 - o.unten; return o; }
  /** Wie feucht die Wand hier ist: 0 trocken, um 0,45 der Kalksaum, 1 nass */
  feucht(x, z) { let b = 0; const S = this.spur; for (let i = 0; i < S.length - 1; i++) { const p = S[i], q = S[i + 1], ux = q[0] - p[0], uz = q[1] - p[1], t = klemm(((x - p[0]) * ux + (z - p[1]) * uz) / (ux * ux + uz * uz || 1), 0, 1), d = Math.hypot(x - p[0] - ux * t, z - p[1] - uz * t); if (d > 3.4) continue; const e = d + 0.5 * rau(x * 0.7, z * 0.7, 3); b = Math.max(b, klemm(1.25 - e / 1.9, 0, 1) * misch(p[2], q[2], t)); } return b; }
  feldRoh(x, z, out = {}) { return super.feld(x, z, out); }
  feld(x, z, out = {}, M = null) { super.feld(x, z, out, M); out.nass = this.feucht(x, z); out.karst = 1; return out; }
}

/** Dicke einer Bank in Metern. Muss mehr als zwei Maschen des Steinmetzwerks (0,6 m) fassen, sonst verschwinden die Simse */
export const BANK = 1.5;
/** Eine Bank im Kalk: positiv = hart, steht vor. y in Metern; die Lagen fallen leicht ein und schwanken */
export function schicht(x, y, z) {
  const q = (y + 0.05 * x + 0.03 * z + 0.4 * rau(x * 0.045, z * 0.045, 31)) / BANK, n = Math.floor(q), t = q - n, h = wurf(n, 17, 3, 5), h2 = wurf(n, 29, 3, 5), kante = Math.min(1, Math.min(t, 1 - t) / 0.2); return ((n & 1 ? 0.5 + 0.5 * h : 0.5 - 0.5 * h) - 0.5) * 2.1 * kante * (0.7 + 0.3 * h2);
}
/** Aus einer Nachricht an den Rechenfaden wieder ein Netz */
export const netzAus = (m) => (m.karst ? new Karstnetz(m.karst) : new Netz(m.seed, m.e, m.saele || [], m.erbe || []));
