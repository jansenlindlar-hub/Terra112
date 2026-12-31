// Spielroboter: Sie spielen jedes erfundene Spiel, ohne es zu kennen. Für jedes Ding schätzen sie, was es bringt und wie lange es dauert, und
// laufen dorthin, wo beides am besten zusammenpasst. Wie gut sie das können, ist eine Zahl: Der Könner sieht voraus, weicht aus und
// entscheidet schnell, der Anfänger irrt sich oft und reagiert spät, der Zufall läuft nur herum.
//
// Mit ihnen misst der Erfinder, ob ein Spiel gut ist. In der Welt lenken sie die Bewohner, gegen die man antritt.

import { TAU, klemm, wuerfel } from './bahn.js';
import { LEIB, PLATTE, TEMPO, rand } from './partie.js';

const len = (x, z) => Math.sqrt(x * x + z * z);

export class Roboter {
  /** koennen: −1 nur Zufall, 0 … 1 */
  constructor(koennen = 0.5, seed = 1) { this.k = koennen; this.rnd = wuerfel(seed * 101 + 5); this.zT = 0; this.ziel = null; this.zx = this.zz = 0; this.lx = this.lz = 0; }

  denke(P, a, dt) {
    const k = this.k, r = this.rnd; if (k < 0) { if ((this.zT -= dt) < 0) { this.zT = 0.5 + 1.2 * r(); const w = r() * TAU, l = rand(P.G.feld, w) * 0.9 * Math.sqrt(r()); this.zx = Math.sin(w) * l; this.zz = Math.cos(w) * l; this.pause = r() < 0.15; } this._geh(a, this.zx, this.zz, this.pause ? 0 : 0.9); return; }
    if ((this.zT -= dt) < 0) { this.zT = 0.12 + 0.55 * (1 - k) * (0.6 + 0.8 * r()); this._waehle(P, a); }
    if (a.jagd) { this._jage(P, a); return; } const z = this.ziel; if (!z) { this._geh(a, 0, 0, 0.3); this._weiche(P, a); return; } let x = z.x, y = z.z, v = 1; if (z.d) { const [px, pz] = this._ort(P, a, z.d); x = px; y = pz; if (z.d.g.k === 'halten') v = klemm(len(x - a.x, y - a.z) / 1.2, 0, 1); } else if (z.p) v = klemm(len(x - a.x, y - a.z) / 0.8, 0, 1); this._geh(a, x + this.lx, y + this.lz, v); this._weiche(P, a);
  }
  /** Wohin man laufen muss, um dieses Ding zu bekommen: Vorhalten, und beim Schieben erst dahinter */
  _ort(P, a, d) {
    const g = d.g, k = this.k; if (g.k === 'schieben') { let b = null, bl = 1e9; for (const h of P.loecher) { const l = len(h.x - d.x, h.z - d.z); if (l < bl) { bl = l; b = h; } } if (!b) return [d.x, d.z]; const nx = (d.x - b.x) / (bl || 1), nz = (d.z - b.z) / (bl || 1), hx = d.x + nx * 1.7, hz = d.z + nz * 1.7, dx = a.x - d.x, dz = a.z - d.z, l = len(dx, dz) || 1, passt = (dx * nx + dz * nz) / l; if (passt > 0.8 + 0.15 * k) return [d.x - nx * 1.5, d.z - nz * 1.5]; if (l < 2.3 && passt < 0.2) { const s = Math.sign(dx * nz - dz * nx) || 1; return [d.x + nz * s * 2.3 + nx * 0.6, d.z - nx * s * 2.3 + nz * 0.6]; } return [hx, hz]; }
    const l = len(d.x - a.x, d.z - a.z), t = (l / TEMPO) * 0.75 * k; return [d.x + d.vx * t, d.z + d.vz * t];
  }
  /** Zählt für jedes Ding Nutzen gegen Zeit auf und nimmt das beste – je nach Können mit mehr oder weniger Irrtum */
  _waehle(P, a) {
    const k = this.k, r = this.rnd, irr = () => 1 + (1 - k) * 1.1 * (r() + r() - 1), Z = P.G.ziel; let b = null, bv = 0; const pruef = (v, z) => { v *= irr(); if (this.ziel && (z.d ? this.ziel.d === z.d : this.ziel.p === z.p && z.p)) v *= 1.15; if (v > bv) { bv = v; b = z; } }; this.lx = (r() - 0.5) * 1.6 * (1 - k); this.lz = (r() - 0.5) * 1.6 * (1 - k);
    if (a.traegt) { pruef(9, { x: a.nest[0], z: a.nest[1], heim: true }); if (r() < 0.9) { this.ziel = b; return; } } if (a.nuss) for (const l of P.L) if (l.an) { const w = len(l.x - a.x, l.z - a.z); pruef(6 / (w / TEMPO + 0.5), { x: l.x, z: l.z }); }
    for (const d of P.D) {
      if (!d.da || d.flug > 0) continue; const g = d.g; if (g.k === 'meiden' || g.k === 'takt') continue; if (g.k === 'tragen' && a.traegt) continue; if (g.k === 'treffen' && a.nuss) continue; let w = len(d.x - a.x, d.z - a.z), t = w / TEMPO, n = g.k === 'halten' ? g.wert * 3 : P._wert(d); if (g.k === 'fangen' || g.lauf === 'flieht') t = w / Math.max(0.7, TEMPO - g.v * (0.35 + 0.4 * k)); if (g.k === 'tragen') t += len(d.x - a.nest[0], d.z - a.nest[1]) / (TEMPO * 0.88); if (g.k === 'treffen') t += 1.1; if (g.k === 'schieben') { let hl = 1e9; for (const h of P.loecher) hl = Math.min(hl, len(h.x - d.x, h.z - d.z)); t += hl / (TEMPO * 0.8) + 0.6; } if (g.k === 'halten') t += 0.9;
      if (k > 0.35) { for (const o of P.A) if (o !== a && !o.raus && !o.jagd) { const lo = len(d.x - o.x, d.z - o.z); if (lo < w * 0.8) n *= 1 - 0.45 * k; } for (const q of P.D) if (q.g.k === 'meiden' && len(q.x - d.x, q.z - d.z) < 1.9) n *= 1 - 0.55 * k; if (g.steigt && d.alt < 3) n *= 0.7; if (P.G.wertung.folge && a.folgeT > 0 && t < a.folgeT) n *= 1.4; } pruef(n / (t + 0.55), { d, x: d.x, z: d.z });
    }
    if (P.platte) { const p = P.platte, w = len(p.x - a.x, p.z - a.z), t = P.schlag - P.taktT, geht = w - PLATTE * 0.6 < t * TEMPO; pruef(geht || k < 0.4 ? (p.g.wert * 2.4) / (Math.max(w / TEMPO, 0.3) + 0.5) : 0.4, { x: p.x, z: p.z, p }); }
    if (Z.art === 'leben' && !b) { let bx = 0, bz = 0, bd = -1; for (let i = 0; i < 6; i++) { const w = r() * TAU, l = rand(P.G.feld, w) * 0.75 * Math.sqrt(r()), x = Math.sin(w) * l, z = Math.cos(w) * l; let d = 9; for (const q of P.D) if (q.da && q.g.k === 'meiden') d = Math.min(d, len(q.x - x, q.z - z)); for (const o of P.A) if (o.jagd) d = Math.min(d, len(o.x - x, o.z - z)); d -= 0.12 * len(x - a.x, z - a.z); if (d > bd) { bd = d; bx = x; bz = z; } } b = { x: bx, z: bz, p: this }; } this.ziel = b;
  }
  _jage(P, a) { const vorn = P.vorn >= 0 && !P.A[P.vorn].jagd ? P.A[P.vorn] : P.A[0]; let b = P.A[0]; if (P.A.length > 2 && this.k > 0.4 && !vorn.raus) b = vorn; if (b.raus) { for (const o of P.A) if (!o.jagd && !o.raus) b = o; } const l = len(b.x - a.x, b.z - a.z), t = (l / TEMPO) * 0.6 * this.k, weg = b.schutz > 0.4; this._geh(a, weg ? -b.x : b.x + b.vx * t, weg ? -b.z : b.z + b.vz * t, weg ? 0.5 : 1); this._weiche(P, a, true); }
  _geh(a, x, z, v) { const dx = x - a.x, dz = z - a.z, l = len(dx, dz) || 1; a.wx = (dx / l) * v * Math.min(1, l * 1.6); a.wz = (dz / l) * v * Math.min(1, l * 1.6); }
  /** Um Steine herum, von Dornen und Jägern weg */
  _weiche(P, a, jaeger = false) {
    const k = this.k, v = len(a.wx, a.wz) || 1, fx = a.wx / v, fz = a.wz / v; for (const s of P.S) { const dx = s[0] - a.x, dz = s[1] - a.z, l = len(dx, dz), vor = dx * fx + dz * fz; if (vor <= 0 || l > s[2] + 2.6) continue; const quer = dx * fz - dz * fx, m = s[2] + LEIB + 0.35; if (Math.abs(quer) < m) { const q = quer > 0 ? -1 : 1, w = (1 - (l - s[2]) / 2.6) * 1.5; a.wx += fz * q * w; a.wz -= fx * q * w; } } if (jaeger) return; const n = 0.35 + 0.65 * k;
    for (const d of P.D) if (d.da && d.g.k === 'meiden') { const x = d.x + d.vx * 0.4 * k, z = d.z + d.vz * 0.4 * k, dx = a.x - x, dz = a.z - z, l = len(dx, dz) || 0.1; if (l < 2.7) { const w = ((2.7 - l) / 2.7) * 2.7 * n; a.wx += (dx / l) * w; a.wz += (dz / l) * w; } } for (const o of P.A) if (o !== a && !o.raus && (o.jagd || (o.dieb && !a.dieb && (a.p > o.p || a.traegt))) && a.schutz <= 0.3) { const dx = a.x - o.x - o.vx * 0.35 * k, dz = a.z - o.z - o.vz * 0.35 * k, l = len(dx, dz) || 0.1, R = o.jagd ? 4.6 : 2.6; if (l < R) { const w = ((R - l) / R) * 2.8 * n; a.wx += (dx / l) * w; a.wz += (dz / l) * w; const L = len(a.x, a.z), Q = rand(P.G.feld, Math.atan2(a.x, a.z)); if (L > Q - 2) { a.wx -= (a.x / L) * w * 0.8; a.wz -= (a.z / L) * w * 0.8; } } }
  }
}
