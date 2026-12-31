// Das Bachbett: eine flache Rinne im Land, in der das Wasser liegt statt darauf.
//
// Der Spiegel folgt aus dem Boden selbst: Er liegt überall unter dem tiefsten Punkt des Querschnitts und fällt flussab immer. Darum steht nirgends Wasser
// auf der Böschung, und nirgends läuft es bergauf. Das gezeichnete Wasserband ist breiter als das Bett; wo es aufhört, entscheidet das Ufer.
// Solange der Bach trocken liegt, ist die Rinne genauso da: Man sieht und spürt sie beim Hindurchgehen. Reine Rechnung.

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { x = klemm((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, FELD = 8, UFER = 1.7, TIEF = 0.34, WEIT = 3.6;

export class Bachbett {
  /**
   * @param {number[][]} P Lauf flussab alle paar Meter: [x, z, , , gemauert]. Zwischen Mauern ist das Bett schmal und hat kaum Böschung
   * @param {function} h (x, z) → Boden ohne Bett
   * @param {object} o { frei: so weit vom Anfang bleibt der Boden, wie er ist [m], meer: Meeresspiegel, mal: Breite gegenüber einem Bach auf der Wiese, ab: höher als hier darf das Wasser am Anfang nicht stehen, topf: Halbmesser des Quelltopfs am Anfang, tief: Tiefe der Rinne }
   */
  constructor(P, h, { frei = 5, meer = 0, mal = 1, ab = 1e9, topf = 0, tief = TIEF } = {}) {
    this.voll = 0; this.tief = tief; const n = P.length, L = (this.L = []), A = P[0]; let y = ab;
    for (let i = 0; i < n; i++) {
      const [x, z] = P[i], a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; let lo = 1e9; for (const q of [-2.4, -1.2, 0, 1.2, 2.4]) lo = Math.min(lo, h(x + nx * q * mal, z + nz * q * mal));
      y = Math.min(y - 0.008, lo - 0.1); const ende = klemm((i - n + 14) / 14, 0, 1); const m = P[i][4], r = Math.hypot(x - A[0], z - A[1]), rund = topf && r < topf * 2 ? Math.sqrt(Math.max(0.02, 1 - (r / topf - 1) ** 2)) * topf : 0, b = m ? 0.95 : Math.max(rund, mal * (0.95 + 0.26 * Math.sin(i * 0.31) * Math.sin(i * 0.13 + 1) + 0.9 * ende)), u = m ? 0.45 : UFER * mal; L.push({ x, z, nx, nz, w: Math.max(meer - 0.3, y), b, u, s: m ? 1.16 : 2 * b + 0.88 * u, e: frei ? glatt(frei, frei + 3, r) : 1 });
    }
    this.von = Math.max(0, L.findIndex((q) => q.e > 0.25)); this.feld = new Map(); for (let i = 0; i < n - 1; i++) { const a = L[i], b = L[i + 1]; for (let p = Math.floor((Math.min(a.x, b.x) - WEIT) / FELD); p <= Math.floor((Math.max(a.x, b.x) + WEIT) / FELD); p++) for (let q = Math.floor((Math.min(a.z, b.z) - WEIT) / FELD); q <= Math.floor((Math.max(a.z, b.z) + WEIT) / FELD); q++) { const k = p * 65536 + q, F = this.feld.get(k); if (F) F.push(i); else this.feld.set(k, [i]); } }
    this._o = { d: 0, w: 0, b: 0, u: 0, e: 0, i: 0 };
  }
  /** Der nächste Abschnitt: Abstand d zur Mitte, Spiegel w, halbe Breite b, Breite der Böschung u, Stärke e */
  bei(x, z) {
    const F = this.feld.get(Math.floor(x / FELD) * 65536 + Math.floor(z / FELD)); if (!F) return null; const o = this._o; o.d = WEIT; let da = false; for (const i of F) { const a = this.L[i], c = this.L[i + 1], dx = c.x - a.x, dz = c.z - a.z, u = klemm(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1), d = Math.hypot(x - a.x - dx * u, z - a.z - dz * u); if (d < o.d) { o.d = d; o.w = a.w + (c.w - a.w) * u; o.b = a.b + (c.b - a.b) * u; o.u = a.u + (c.u - a.u) * u; o.e = a.e + (c.e - a.e) * u; o.i = i + u; da = true; } } return da ? o : null;
  }
  /** Boden mit Bett. y: ohne */
  hoehe(x, z, y) { const o = this.bei(x, z); if (!o || !o.e || o.d > o.b + o.u) return y; const v = o.d < o.b ? o.w + 0.03 - this.tief * (1 - (o.d / o.b) ** 2) ** 0.6 : o.w + 0.03 + (y - o.w - 0.03) * glatt(0, 1, (o.d - o.b) / o.u); return y + (v - y) * o.e; }
  /** Höhe des Wassers an dieser Stelle, solange der Bach läuft */
  spiegel(x, z) { if (this.voll < 0.3) return undefined; const o = this.bei(x, z); return o && o.e > 0.5 && o.d < o.b + 0.4 ? o.w : undefined; }
}
