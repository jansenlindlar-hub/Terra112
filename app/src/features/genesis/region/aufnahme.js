// Die Landaufnahme: Was gibt dieses Land her, und wo kommt man sicher durch?
//
// Bevor irgendwo ein Haus steht, wird das Gelände vermessen: Höhe, Hang, Abstand zum Wasser, wohin der Regen läuft, was für Gestein darunter
// liegt. Aus diesen Messwerten folgen die Rohstoffe, aus den Rohstoffen später Berufe und Orte (plan.js). Nichts davon ist für eine bestimmte
// Küste geschrieben: Es genügt eine Höhenfunktion h(x, z) in Metern; wer mehr weiß, gibt gestein(x, z) mit (0 weiche Erde … 1 Kalk).
//
// Kalk ist durchlässig: Regen, der auf ihn fällt, versinkt und kommt dort wieder heraus, wo der Kalk auf dichten Boden trifft. So findet die
// Aufnahme die Karstquelle, statt dass jemand sie hinmalt. Reine Rechnung ohne three.js, für Spiel, Rechenfaden und Test.

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, buckel = (a, b, c, d, x) => glatt(a, b, x) * (1 - glatt(c, d, x)), W2 = Math.SQRT2;
const N8 = [[1, 0, 1], [0, 1, 1], [-1, 0, 1], [0, -1, 1], [1, 1, W2], [-1, 1, W2], [-1, -1, W2], [1, -1, W2]];
export const STOFFE = ['stein', 'lehm', 'holz', 'weide', 'acker', 'fisch', 'salz', 'suess', 'tang', 'wind'];

/** Halde für die Suche nach kürzesten Wegen: das Kleinste zuerst */
export class Halde {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  rein(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  raus() { const K = this.k, V = this.v, r = V[0], k = K.pop(), v = V.pop(), n = K.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return r; }
}

export class Aufnahme {
  /** @param {(x, z) => number} h Höhe in Metern  @param {object} o { x0, z0, x1, z1: Ausschnitt, m: Maschenweite, meer: Wasserspiegel, gestein, saat } */
  constructor(h, { x0, z0, x1, z1, m = 14, meer = 0, gestein = null, saat = 1 }) {
    this.h = h; this.x0 = x0; this.z0 = z0; this.m = m; this.meer = meer; this.saat = saat; const nx = (this.nx = Math.round((x1 - x0) / m) + 1), nz = (this.nz = Math.round((z1 - z0) / m) + 1), n = nx * nz; this.n = n;
    const Y = (this.Y = new Float32Array(n)), s = (this.s = new Float32Array(n)); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) Y[j * nx + i] = h(x0 + i * m, z0 + j * m) - meer;
    // Hang, Blick zur Sonne (Süden = +z), Sprung zur Nachbarschaft: Klippen erkennt man an der Höhe daneben, nicht am mittleren Hang
    const sued = (this.sued = new Float32Array(n)), kante = (this.kante = new Float32Array(n)), tief = (this.unten = new Float32Array(n)); this.jede((k, i, j) => { const a = Y[this.k(i + 1, j)] - Y[this.k(i - 1, j)], b = Y[this.k(i, j + 1)] - Y[this.k(i, j - 1)]; s[k] = Math.hypot(a, b) / (2 * m); sued[k] = klemm(-b / (2 * m) * 2.4, -1, 1); let hi = 0, lo = 0; for (const [p, q] of N8) { const d = Y[this.k(i + p, j + q)] - Y[k]; if (d > hi) hi = d; if (d < lo) lo = d; } kante[k] = hi; tief[k] = -lo; });
    this.land = this._abstand((k) => Y[k] <= 0.1); this.see = this._abstand((k) => Y[k] > 0.1);                     // Meter bis zum Wasser, Meter bis zum Land
    const kalk = (this.kalk = new Float32Array(n)); this.jede((k, i, j) => { kalk[k] = gestein ? gestein(x0 + i * m, z0 + j * m) : glatt(0.5, 0.75, 0.5 + 0.5 * Math.sin((x0 + i * m) * 0.0037 + saat * 1.7) * Math.cos((z0 + j * m) * 0.0031 - saat)) * glatt(4, 12, Y[k]); });
    this._regen(); this._rohstoffe();
  }
  k(i, j) { const { nx, nz } = this; return (j < 0 ? 0 : j >= nz ? nz - 1 : j) * nx + (i < 0 ? 0 : i >= nx ? nx - 1 : i); }
  jede(f) { for (let j = 0, k = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++, k++) f(k, i, j); }
  ort(k) { const i = k % this.nx, j = (k - i) / this.nx; return { x: this.x0 + i * this.m, z: this.z0 + j * this.m }; }
  bei(x, z) { return this.k(Math.round((x - this.x0) / this.m), Math.round((z - this.z0) / this.m)); }
  drin(x, z, rand = 0) { const a = rand + this.m; return x > this.x0 + a && z > this.z0 + a && x < this.x0 + (this.nx - 1) * this.m - a && z < this.z0 + (this.nz - 1) * this.m - a; }
  /** Abstand jeder Masche zur nächsten, für die ist(k) gilt, in Metern */
  _abstand(ist) { const { n, nx, nz, m } = this, D = new Float32Array(n).fill(1e9), H = new Halde(); for (let k = 0; k < n; k++) if (ist(k)) { D[k] = 0; H.rein(0, k); } while (H.size) { const d = H.k[0], k = H.raus(); if (d > D[k]) continue; const i = k % nx, j = (k - i) / nx; for (const [a, b, l] of N8) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= nx || q >= nz) continue; const o = q * nx + p, e = d + l * m; if (e < D[o]) { D[o] = e; H.rein(e, o); } } } return D; }
  /** Regen läuft bergab. Auf Kalk versickert er; was so verschwindet, tritt am Fuß des Kalks wieder aus */
  _regen() {
    const { n, nx, Y, kalk } = this, F = (this.fluss = new Float32Array(n)), O = Array.from({ length: n }, (_, k) => k).filter((k) => Y[k] > 0.1).sort((a, b) => Y[b] - Y[a]), versickert = (this.karst = new Float32Array(n)); for (const k of O) { const w = F[k] + 1, i = k % nx, j = (k - i) / nx; F[k] = w; if (kalk[k] > 0.5) { versickert[k] = w; continue; } let b = -1, t = 0; for (const [a, c, l] of N8) { const o = this.k(i + a, j + c), g = (Y[k] - Y[o]) / l; if (g > t) { t = g; b = o; } } if (b >= 0 && Y[b] > 0.1) F[b] += w; }
    const Q = (this.quellen = []); this.jede((k, i, j) => { if (Y[k] < 2 || kalk[k] > 0.5 || i < 3 || j < 3 || i > nx - 4 || j > this.nz - 4) return; let nah = 0, wasser = 0, hoch = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const o = this.k(i + a, j + b); if (kalk[o] > 0.5 && Y[o] > Y[k] + 2) { nah++; hoch = Math.max(hoch, Y[o] - Y[k]); } } if (nah < 5 || hoch < 6) return; for (let b = -22; b <= 22; b += 2) for (let a = -22; a <= 22; a += 2) { const o = this.k(i + a, j + b); if (versickert[o] && Y[o] > Y[k]) wasser += versickert[o] / (1 + 0.004 * (a * a + b * b)); } Q.push({ k, ...this.ort(k), y: Y[k], w: wasser, hoch }); }); Q.sort((a, b) => b.w - a.w);
  }
  _rohstoffe() {
    const { n, Y, s, land, see, kalk, fluss, sued, kante } = this, R = (this.R = Object.fromEntries(STOFFE.map((x) => [x, new Float32Array(n)])));
    this.jede((k) => { const y = Y[k], a = s[k]; if (y <= 0.1) { const t = -y; R.fisch[k] = buckel(1.5, 4, 14, 26, t) * (1 - glatt(260, 420, see[k])); R.tang[k] = buckel(3, 5, 10, 16, t) * (1 - glatt(0.12, 0.3, a)); return; }
      const nass = klemm(Math.log2(1 + fluss[k]) / 8, 0, 1), eben = 1 - glatt(0.12, 0.3, a); R.stein[k] = kalk[k] * glatt(5, 13, kante[k]); R.lehm[k] = (1 - kalk[k]) * eben * glatt(0.35, 0.7, nass) * glatt(1.2, 3, y); R.holz[k] = glatt(90, 220, land[k]) * buckel(0.03, 0.1, 0.4, 0.65, a) * (0.5 + 0.5 * nass) * (1 - 0.6 * kalk[k]); R.weide[k] = buckel(5, 10, 80, 140, y) * (1 - glatt(0.2, 0.42, a)) * glatt(40, 90, land[k]);
      R.acker[k] = (1 - kalk[k]) * (1 - glatt(0.1, 0.24, a)) * buckel(4, 7, 34, 60, y) * glatt(60, 130, land[k]) * (0.45 + 0.55 * nass) * (0.7 + 0.3 * sued[k]); R.salz[k] = buckel(0.3, 0.8, 1.7, 2.8, y) * (1 - glatt(0.05, 0.12, a)) * (1 - kalk[k]) * (1 - glatt(14, 40, land[k])); R.suess[k] = glatt(0.45, 0.8, nass) * (1 - kalk[k]); R.wind[k] = glatt(3, 12, this.unten[k]) * glatt(0, 200, 260 - land[k]) * glatt(8, 20, y); });
    for (const q of this.quellen.slice(0, 1)) this.jede((k) => { const o = this.ort(k), d = Math.hypot(o.x - q.x, o.z - q.z); if (Y[k] > 0.1 && Y[k] < q.y + 1.5) R.suess[k] = Math.max(R.suess[k], 1 - glatt(60, 260, d)); });
  }
  /** Mittelwert eines Rohstoffs im Umkreis */
  menge(st, x, z, r) { const F = this.R[st], i0 = Math.round((x - this.x0) / this.m), j0 = Math.round((z - this.z0) / this.m), q = Math.ceil(r / this.m); let s = 0, n = 0; for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) { if (a * a + b * b > q * q) continue; const i = i0 + a, j = j0 + b; if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue; s += F[j * this.nx + i]; n++; } return n ? s / n : 0; }
  /** Wo ein Rohstoff im Umkreis am reichsten ist */
  bester(st, x, z, r, gut = null) { const F = this.R[st]; let b = null, bw = 0.12; this.jede((k) => { if (F[k] <= bw) return; const o = this.ort(k), d = Math.hypot(o.x - x, o.z - z); if (d > r) return; const w = F[k] * (1 - 0.4 * (d / r)); if (w > bw && (!gut || gut(o, k))) { bw = w; b = { ...o, k, w }; } }); return b; }
  /** Der Platz mit der höchsten Note f(k, i, j) ≥ min */
  platz(f, min = 0) { let b = null, bw = min; this.jede((k, i, j) => { const w = f(k, i, j); if (w > bw) { bw = w; b = { ...this.ort(k), k, w }; } }); return b; }

  /**
   * Sicherer Weg von a nach b über das Land. Hang kostet, Klippenkanten kosten viel, tiefes Wasser ist gesperrt; wo schon einer geht, ist es billig –
   * darum laufen Wege zusammen. @returns {Array|null} Maschen [k …]
   */
  weg(a, b, { netz = null, meide = null, nass = 0 } = {}) {
    const { nx, nz, m, Y, s, unten, kante, n } = this, von = this.bei(a.x, a.z), zu = this.bei(b.x, b.z), Z = this.ort(zu), G = new Float32Array(n).fill(1e9), V = new Int32Array(n).fill(-1), H = new Halde(); G[von] = 0; H.rein(0, von);
    const auf = (k) => { const O = this.ort(k), w = 1 + 0.35 * rauschen(O.x / 70, O.z / 70, this.saat + 3); if (Y[k] < 0.35) return nass && Y[k] > -nass ? 9 : k === zu || k === von ? 3 : Infinity; let c = w + 14 * s[k] * s[k] + 0.7 * glatt(4, 9, Math.max(unten[k], kante[k])) * 6; if (s[k] > 1.1) c += 30; if (meide) c += meide(k); return netz?.has(k) ? c * 0.42 : c; };
    while (H.size) { const k = H.raus(); if (k === zu) break; const i = k % nx, j = (k - i) / nx, g = G[k]; for (const [p, q, l] of N8) { const x = i + p, z = j + q; if (x < 1 || z < 1 || x >= nx - 1 || z >= nz - 1) continue; const o = z * nx + x, st = Math.abs(Y[o] - Y[k]) / (l * m); if (st > 1.25) continue; const c = g + l * m * (auf(o) + 9 * st * st); if (c < G[o]) { G[o] = c; V[o] = k; const O = this.ort(o); H.rein(c + 0.42 * Math.hypot(O.x - Z.x, O.z - Z.z), o); } } }
    if (G[zu] >= 1e9) return null; const L = []; for (let k = zu; k >= 0; k = V[k]) L.push(k); return L.reverse();
  }
  /** Aus Maschen wird eine weiche Linie mit gleichen Schritten. an, bis: genaue Enden */
  linie(L, { an = null, bis = null, schritt = 2.3, dazu = null, schlingel = 1 } = {}) {
    let P = L.map((k) => { const o = this.ort(k); return [o.x, o.z]; }); if (an) P[0] = [an.x, an.z]; if (bis) P[P.length - 1] = [bis.x, bis.z]; if (P.length === 1) P.push(bis ? [bis.x, bis.z] : [P[0][0] + 1, P[0][1]]);
    // Wie ein Faden, den man an den Enden hält: Er zieht sich glatt, weicht aber Hang, Wasser und Hindernissen aus und liegt nie ganz gerade
    P = gleich(P, 6); const n = P.length, e = 7, last = (x, z) => { const k = this.bei(x, z), y = this.h(x, z) - this.meer, gx = this.h(x + 5, z) - this.h(x - 5, z), gz = this.h(x, z + 5) - this.h(x, z - 5); return 9 * (gx * gx + gz * gz) / 100 + (y < 1 ? (1 - y) * 1.4 : 0) + 0.5 * glatt(4, 9, Math.max(this.unten[k], this.kante[k])) + (dazu ? dazu(x, z) : 0); }; if (n > 3) for (let r = 0; r < 26; r++) for (let i = 1; i < n - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], w = Math.min(1, Math.min(i, n - 1 - i) / 4), gx = (last(b[0] + e, b[1]) - last(b[0] - e, b[1])) / (2 * e), gz = (last(b[0], b[1] + e) - last(b[0], b[1] - e)) / (2 * e), rx = 0.5 * rauschen(b[0] / 37, b[1] / 37, this.saat), rz = 0.5 * rauschen(b[0] / 37 + 50, b[1] / 37, this.saat); b[0] += 0.45 * ((a[0] + c[0]) / 2 - b[0]) + w * (klemm(-9 * gx, -1.1, 1.1) + schlingel * rx); b[1] += 0.45 * ((a[1] + c[1]) / 2 - b[1]) + w * (klemm(-9 * gz, -1.1, 1.1) + schlingel * rz); }
    for (let r = 0; r < 2 && P.length > 2; r++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q.push(P[P.length - 1]); P = Q; }
    const aus = gleich(P, schritt), ges = aus.lang; for (const p of aus) p.push(this.h(p[0], p[1])); aus.lang = ges; return aus;
  }
  /** Sieht man von a nach b über das Land hinweg? ha, hb: Augenhöhe und Höhe des Ziels über dem Boden */
  sicht(ax, az, bx, bz, ha = 1.7, hb = 12) { const l = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(l / (this.m * 1.2))), ya = Math.max(this.meer, this.h(ax, az)) + ha, yb = Math.max(this.meer, this.h(bx, bz)) + hb; for (let i = 1; i < n; i++) { const t = i / n; if (this.Y[this.bei(ax + (bx - ax) * t, az + (bz - az) * t)] + this.meer > ya + (yb - ya) * t) return false; } return true; }
}
/** Glattes Rauschen −1…1, damit Wege und Bäche nicht dem Raster folgen */
export function rauschen(x, z, s = 1) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), H = (p, q) => { let h = Math.imul(i + p, 374761393) ^ Math.imul(j + q, 668265263) ^ Math.imul(s | 0, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) & 65535) / 32767.5 - 1; }, l = H(0, 0) + (H(1, 0) - H(0, 0)) * a, r = H(0, 1) + (H(1, 1) - H(0, 1)) * a; return l + (r - l) * b; }
/** Resampelt eine Punktreihe [[x, z]…] auf gleiche Schritte, Enden bleiben */
export function gleich(P, schritt) { const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const ges = D[D.length - 1], n = Math.max(1, Math.round(ges / schritt)), aus = []; let i = 0; for (let q = 0; q <= n; q++) { const d = (q / n) * ges; while (i < D.length - 2 && D[i + 1] < d) i++; const t = klemm((d - D[i]) / Math.max(1e-6, D[i + 1] - D[i]), 0, 1); aus.push([P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t]); } aus.lang = ges; return aus; }
export { buckel, glatt, klemm };
