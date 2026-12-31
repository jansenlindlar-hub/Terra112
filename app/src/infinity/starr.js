// Dinge mit Gewicht: Kisten, die sich drehen, Schalen, die kippen und rollen, Fässer, Türen, Keile.
//
//   Form      eine Abstandsfunktion im eigenen Maß (sdf) und Tastpunkte auf der Oberfläche. Stoßen zwei Dinge zusammen, fragt jedes mit seinen Punkten die Form des anderen
//   Welt      wird nur nach Abständen gefragt (collision.abstand, strahl): dieselbe Geometrie, die auch Figur und Kamera hält
//   Rechnung  feste Schritte, Stöße der Reihe nach (sequentielle Impulse) mit Reibung und Rückprall am Berührpunkt. Hebel und Drehung ergeben sich daraus von selbst
//   Schnell   Kein Schritt ist länger als das kleinste Maß des Dings: Nichts fliegt durch dünne Wände
//   Schlaf    Was zur Ruhe kommt, kostet nichts mehr, bis es jemand oder etwas berührt
//
// Rein aus Zahlen, ohne three.js; läuft in Node zum Prüfen (tools/kern16/starr.mjs) genauso wie im Spiel.

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), PI = Math.PI;
export const G = 9.81;
/** Stoffe: Dichte [kg/m³], Reibung, Rückprall, Dämpfung des Rollens, Klang */
export const STOFFE = {
  holz: { dichte: 620, reib: 0.52, prall: 0.18, roll: 0.35, klang: 'holz' }, eiche: { dichte: 750, reib: 0.55, prall: 0.14, roll: 0.35, klang: 'holz' }, stein: { dichte: 2500, reib: 0.62, prall: 0.08, roll: 0.5, klang: 'stein' }, ton: { dichte: 1900, reib: 0.42, prall: 0.22, roll: 0.16, klang: 'ton' }, glas: { dichte: 2500, reib: 0.32, prall: 0.3, roll: 0.12, klang: 'glas' }, metall: { dichte: 7600, reib: 0.38, prall: 0.3, roll: 0.14, klang: 'metall' }, muschel: { dichte: 2300, reib: 0.45, prall: 0.2, roll: 0.22, klang: 'ton' }, kork: { dichte: 220, reib: 0.6, prall: 0.4, roll: 0.3, klang: 'holz' }, tuch: { dichte: 300, reib: 0.75, prall: 0.02, roll: 1.2, klang: 'weich' },
};

// ───────────────────────────────────────────────────────────────────────────── Formen ──
// Jede: { sdf(x, y, z), P: Tastpunkte, R: Umkreis, k: kleinstes Maß, vol: Rauminhalt, I: [Ixx, Iyy, Izz] je kg, hoch: halbe Höhe }. Ursprung im Schwerpunkt, y nach oben.
const punkte = (L) => Float64Array.from(L.flat());
export function kasten(a, b, c) { const P = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (Math.abs(x) + Math.abs(y) + Math.abs(z) >= 2) P.push([x * a, y * b, z * c]);
  // Große flache Stücke (Tür, Tafel) brauchen auch Punkte mitten auf der Fläche: Sonst sinkt eine Tür auf einem Tisch ein, dessen Kanten zwischen ihren Ecken liegen
  { const D = [a, b, c], N = D.map((v) => Math.round((2 * v) / 0.3)); if (Math.max(...N) > 2 && Math.min(a, b, c) < 0.1) { const W = N.map((n) => { const m = Math.max(1, Math.min(9, n)); return Array.from({ length: m + 1 }, (_, i) => (2 * i) / m - 1); }); for (const x of W[0]) for (const y of W[1]) for (const z of W[2]) if ((Math.abs(x) === 1 || Math.abs(y) === 1 || Math.abs(z) === 1) && !P.some((q) => Math.hypot(q[0] - x * a, q[1] - y * b, q[2] - z * c) < 0.04)) P.push([x * a, y * b, z * c]); } } return { art: 'kasten', m: [a, b, c], flach: [a, b, c], sdf: (x, y, z) => { const q = Math.abs(x) - a, r = Math.abs(y) - b, s = Math.abs(z) - c; return Math.hypot(Math.max(q, 0), Math.max(r, 0), Math.max(s, 0)) + Math.min(Math.max(q, r, s), 0); }, P: punkte(P), R: Math.hypot(a, b, c), k: Math.min(a, b, c), vol: 8 * a * b * c, I: [(b * b + c * c) / 3, (a * a + c * c) / 3, (a * a + b * b) / 3], hoch: b }; }
// Runde Formen haben dazu tast(n, aus): die Stellen, die in Richtung −n am weitesten vorn liegen (n im eigenen Maß). Sonst rollten sie wie ein Vieleck.
/** Stehende Walze, wahlweise bauchig (Fass) */
export function walze(r, h, bauch = 0) { const P = [], n = 10, rad = (y) => r * (1 - bauch * (y / h) ** 2); for (const y of bauch ? [-1, -0.45, 0, 0.45, 1] : [-1, 0, 1]) for (let i = 0; i < n; i++) { const w = (i / n) * 2 * PI + (y > 0 ? PI / n : 0); P.push([Math.sin(w) * rad(y * h), y * h, Math.cos(w) * rad(y * h)]); } P.push([0, -h, 0], [0, h, 0]); return { art: 'walze', m: [r, h, bauch], flach: [0, h, 0], rad, sdf: (x, y, z) => { const q = Math.hypot(x, z) - rad(klemm(y, -h, h)), s = Math.abs(y) - h; return (Math.hypot(Math.max(q, 0), Math.max(s, 0)) + Math.min(Math.max(q, s), 0)) * (bauch ? 0.94 : 1); }, P: punkte(P), R: Math.hypot(r, h), k: Math.min(r, h), vol: PI * r * r * 2 * h * (1 - 0.6 * bauch), I: [(3 * r * r + 4 * h * h) / 12, (r * r) / 2, (3 * r * r + 4 * h * h) / 12], hoch: h, rund: 1, tast: (n, aus) => { const l = Math.hypot(n[0], n[2]); if (l < 0.02) return 0; const x = -n[0] / l, z = -n[2] / l; let i = 0; for (const y of bauch ? [-1, -0.5, 0, 0.5, 1] : [-1, 1]) { const q = rad(y * h); aus[i++] = x * q; aus[i++] = y * h; aus[i++] = z * q; } return i / 3; } }; }
export function kugel(r) { const P = []; for (let i = 0; i < 26; i++) { const y = 1 - (2 * (i + 0.5)) / 26, s = Math.sqrt(1 - y * y), w = i * 2.39996; P.push([Math.cos(w) * s * r, y * r, Math.sin(w) * s * r]); } return { art: 'kugel', m: [r], sdf: (x, y, z) => Math.hypot(x, y, z) - r, P: punkte(P), R: r, k: r, vol: (4 / 3) * PI * r ** 3, I: [0.4 * r * r, 0.4 * r * r, 0.4 * r * r], hoch: r, rund: 1, tast: (n, aus) => { aus[0] = -n[0] * r; aus[1] = -n[1] * r; aus[2] = -n[2] * r; return 1; } }; }
/** Eiförmiger Brocken mit drei Halbachsen */
export function ei(a, b, c) { const P = [], n = 40; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, s = Math.sqrt(1 - y * y), w = i * 2.39996; P.push([Math.cos(w) * s * a, y * b, Math.sin(w) * s * c]); } return { art: 'ei', m: [a, b, c], sdf: (x, y, z) => { const k = Math.hypot(x / a, y / b, z / c), g = Math.hypot(x / (a * a), y / (b * b), z / (c * c)); return g < 1e-9 ? -Math.min(a, b, c) : (k * (k - 1)) / g; }, P: punkte(P), R: Math.max(a, b, c), k: Math.min(a, b, c), vol: (4 / 3) * PI * a * b * c, I: [(b * b + c * c) / 5, (a * a + c * c) / 5, (a * a + b * b) / 5], hoch: b, tast: (n, aus) => { const x = n[0] * a, y = n[1] * b, z = n[2] * c, l = Math.hypot(x, y, z) || 1; aus[0] = (-x * a) / l; aus[1] = (-y * b) / l; aus[2] = (-z * c) / l; return 1; } }; }
/** Schale: Kugelkappe, oben offen. r: Rand, t: Tiefe, d: Wandstärke. Der Schwerpunkt liegt unter der Mitte, darum richtet sie sich auf – bis man sie zu weit kippt */
export function schale(r, t, d = 0.012) { const K = (r * r + t * t) / (2 * t), ym = K - t, s = 0.42 * t, P = []; for (const f of [1, 0.72, 0.4]) for (let i = 0; i < (f === 1 ? 14 : 8); i++) { const w = (i / (f === 1 ? 14 : 8)) * 2 * PI + f, a = Math.asin(Math.min(1, (r * f) / K)); P.push([Math.sin(w) * K * Math.sin(a), K - K * Math.cos(a) - s, Math.cos(w) * K * Math.sin(a)]); } P.push([0, -s, 0]); return { art: 'schale', m: [r, t, d], sdf: (x, y, z) => { const Y = y + s - K, q = Math.hypot(x, z), l = Math.hypot(q, Y), oben = y + s - t; if (oben > 0) { const e = q - r; return Math.hypot(e, oben) - d * 0.5; } return Math.abs(l - K + d * 0.5) - d * 0.5; }, P: punkte(P), R: Math.hypot(r, t), k: Math.min(r, t) * 0.5, vol: 2 * PI * K * t * d, I: [0.32 * r * r, 0.5 * r * r, 0.32 * r * r], hoch: t * 0.58, tief: s, ym, rund: 1, hohl: 1, tast: (n, aus) => { const l = Math.hypot(n[0], n[2]), am = Math.asin(Math.min(1, r / K)); let i = 0; if (n[1] > 0) { const w = Math.min(am, Math.atan2(l, n[1])), x = l > 1e-6 ? -n[0] / l : 0, z = l > 1e-6 ? -n[2] / l : 0; aus[i++] = x * K * Math.sin(w); aus[i++] = K - K * Math.cos(w) - s; aus[i++] = z * K * Math.sin(w); } if (l > 0.02) { aus[i++] = (-n[0] / l) * r; aus[i++] = t - s; aus[i++] = (-n[2] / l) * r; } return i / 3; } }; }
/** Keil: unten flach, steigt entlang +x von 0 auf 2·b. Halbe Maße */
export function keil(a, b, c) { const L = Math.hypot(2 * a, 2 * b), nx = (-2 * b) / L, ny = (2 * a) / L, s = b * 0.33; const P = []; for (const z of [-c, 0, c]) P.push([-a, -b + s, z], [0, -b + s, z], [a, -b + s, z], [a, b + s, z], [0, s, z]); return { art: 'keil', m: [a, b, c], sdf: (x, y, z) => { const Y = y - s; return Math.max(-b - Y, x - a, Math.abs(z) - c, (x * nx + Y * ny)); }, P: punkte(P), R: Math.hypot(a, b, c), k: Math.min(a, b, c), vol: 4 * a * b * c, I: [(b * b + c * c) / 3, (a * a + c * c) / 3, (a * a + b * b) / 3], hoch: b, keil: 1 }; }

// ───────────────────────────────────────────────────────────────────────────── Körper ──
let laufnr = 1;
/** Stuhl: vorn die Sitzhöhe, hinten die Lehne, dazwischen schräg. a: halbe Breite, b: halbe Höhe, c: halbe Tiefe; Lehne bei −c */
export function lehne(a, b, c) { const s = -0.16 * b, vorn = -0.04 * b, L = Math.hypot(b - vorn, 2 * c), ny = (2 * c) / L, nz = (b - vorn) / L, P = []; for (const x of [-a, 0, a]) P.push([x, -b - s, -c], [x, -b - s, c], [x, vorn - s, c], [x, b - s, -c], [x, (vorn + b) / 2 - s, 0], [x, -b - s, 0]); return { art: 'lehne', m: [a, b, c], sdf: (x, y, z) => { const Y = y + s; return Math.max(-b - Y, Math.abs(x) - a, -c - z, z - c, Y - b, (Y - vorn) * ny + (z - c) * nz); }, P: punkte(P), R: Math.hypot(a, b, c) * 1.06, k: Math.min(a, b, c), vol: 5.6 * a * b * c, I: [(b * b + c * c) / 3, (a * a + c * c) / 3, (a * a + b * b) / 3], hoch: b + s, lehne: 1 }; }

export class Koerper {
  /** @param {object} o { id, art, form, stoff, x, y, z, q, masse, fest: unbeweglich, angel: { x, y, z, von, bis, d0 } für Türen } */
  constructor(o) {
    this.id = o.id ?? `k${laufnr++}`; this.art = o.art || 'ding'; this.form = o.form; this.stoff = STOFFE[o.stoff] || STOFFE.holz; this.stoffName = STOFFE[o.stoff] ? o.stoff : 'holz'; this.masse = o.masse ?? Math.max(0.02, this.form.vol * this.stoff.dichte * (o.fuellung ?? 1)); this.x = o.x || 0; this.y = o.y || 0; this.z = o.z || 0; this.q = o.q ? [...o.q] : [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.im = o.fest ? 0 : 1 / this.masse; this.Ii = o.fest ? [0, 0, 0] : this.form.I.map((i) => 1 / (i * this.masse)); this.M = new Float64Array(9); this.schlaeft = !!o.schlaeft; this.ruhe = 0; this.zustand = { nass: 0, bruch: 0, klemmt: 0, ...(o.zustand || {}) }; this.traegt = null; this.angel = o.angel || null; if (this.angel) { this.im = 0; this.winkel = o.winkel ?? 0; this.wv = 0; const [a, , c] = this.form.m; this.Ih = this.masse * ((4 * a * a) / 3 + (c * c) / 3); this.feder = o.feder || 0; this._tuer(); } this.F = new Float64Array(this.form.P.length / 3).fill(0); this._dreh();
  }
  _dreh() { const [x, y, z, w] = this.q, M = this.M; M[0] = 1 - 2 * (y * y + z * z); M[1] = 2 * (x * y - w * z); M[2] = 2 * (x * z + w * y); M[3] = 2 * (x * y + w * z); M[4] = 1 - 2 * (x * x + z * z); M[5] = 2 * (y * z - w * x); M[6] = 2 * (x * z - w * y); M[7] = 2 * (y * z + w * x); M[8] = 1 - 2 * (x * x + y * y); }
  /** Tür: Lage aus dem Winkel. Angel bei (x, z), das Blatt reicht 2·a weit */
  _tuer() { const A = this.angel, d = A.d0 + this.winkel, a = this.form.m[0]; this.x = A.x + Math.cos(d) * a; this.z = A.z - Math.sin(d) * a; this.y = A.y + this.form.m[1]; this.q = [0, Math.sin(d / 2), 0, Math.cos(d / 2)]; this._dreh(); this.v[0] = -Math.sin(d) * a * this.wv; this.v[2] = -Math.cos(d) * a * this.wv; this.w[1] = this.wv; }
  welt(px, py, pz, o) { const M = this.M; o[0] = this.x + M[0] * px + M[1] * py + M[2] * pz; o[1] = this.y + M[3] * px + M[4] * py + M[5] * pz; o[2] = this.z + M[6] * px + M[7] * py + M[8] * pz; return o; }
  lokal(X, Y, Z, o) { const M = this.M, a = X - this.x, b = Y - this.y, c = Z - this.z; o[0] = M[0] * a + M[3] * b + M[6] * c; o[1] = M[1] * a + M[4] * b + M[7] * c; o[2] = M[2] * a + M[5] * b + M[8] * c; return o; }
  abstand(X, Y, Z) { const o = this.lokal(X, Y, Z, T0); return this.form.sdf(o[0], o[1], o[2]); }
  /** Richtung aus der Oberfläche heraus an dieser Stelle (Welt) */
  richtung(X, Y, Z, n) { const o = this.lokal(X, Y, Z, T0), f = this.form.sdf, e = 1e-4 * Math.max(0.05, this.form.k) * 20, a = o[0], b = o[1], c = o[2], gx = f(a + e, b, c) - f(a - e, b, c), gy = f(a, b + e, c) - f(a, b - e, c), gz = f(a, b, c + e) - f(a, b, c - e), l = Math.hypot(gx, gy, gz) || 1, M = this.M; n[0] = (M[0] * gx + M[1] * gy + M[2] * gz) / l; n[1] = (M[3] * gx + M[4] * gy + M[5] * gz) / l; n[2] = (M[6] * gx + M[7] * gy + M[8] * gz) / l; return n; }
  /** Geschwindigkeit eines Punkts am Ding */
  tempo(X, Y, Z, o) { const rx = X - this.x, ry = Y - this.y, rz = Z - this.z; if (this.angel) { const A = this.angel; o[0] = this.wv * (Z - A.z); o[1] = 0; o[2] = -this.wv * (X - A.x); return o; } const [a, b, c] = this.w; o[0] = this.v[0] + b * rz - c * ry; o[1] = this.v[1] + c * rx - a * rz; o[2] = this.v[2] + a * ry - b * rx; return o; }
  /** Wie leicht gibt das Ding an dieser Stelle in Richtung n nach? [1/kg] */
  nach(X, Y, Z, n) { if (this.angel) { const A = this.angel, h = (Z - A.z) * n[0] - (X - A.x) * n[2]; return (h * h) / this.Ih; } if (!this.im) return 0; const rx = X - this.x, ry = Y - this.y, rz = Z - this.z, a = ry * n[2] - rz * n[1], b = rz * n[0] - rx * n[2], c = rx * n[1] - ry * n[0], M = this.M, I = this.Ii, u = M[0] * a + M[3] * b + M[6] * c, v = M[1] * a + M[4] * b + M[7] * c, w = M[2] * a + M[5] * b + M[8] * c; return this.im + u * u * I[0] + v * v * I[1] + w * w * I[2]; }
  stoss(X, Y, Z, jx, jy, jz) {
    if (this.angel) { const A = this.angel; this.wv += ((Z - A.z) * jx - (X - A.x) * jz) / this.Ih; return; } if (!this.im) return; const v = this.v, m = this.im, M = this.M, I = this.Ii; v[0] += jx * m; v[1] += jy * m; v[2] += jz * m; const rx = X - this.x, ry = Y - this.y, rz = Z - this.z, a = ry * jz - rz * jy, b = rz * jx - rx * jz, c = rx * jy - ry * jx, u = (M[0] * a + M[3] * b + M[6] * c) * I[0], q = (M[1] * a + M[4] * b + M[7] * c) * I[1], w = (M[2] * a + M[5] * b + M[8] * c) * I[2]; this.w[0] += M[0] * u + M[1] * q + M[2] * w; this.w[1] += M[3] * u + M[4] * q + M[5] * w; this.w[2] += M[6] * u + M[7] * q + M[8] * w;
  }
  weck() { this.schlaeft = false; this.ruhe = 0; }
  /** Höchste Stelle der Oberfläche senkrecht über und unter (X, Z), nicht über max. −∞: dort ist nichts */
  oben(X, Z, max) { let y = Math.min(max, this.y + this.form.R); const unten = this.y - this.form.R; for (let k = 0; k < 40 && y > unten; k++) { const d = this.abstand(X, y, Z); if (d < 0.002) return d < -0.01 && y >= max - 1e-6 ? -Infinity : y; y -= Math.max(0.002, d); } return -Infinity; }
}
const WARM = 0.97, TAST = new Float64Array(24), T0 = [0, 0, 0], T1 = [0, 0, 0], T2 = [0, 0, 0], T3 = [0, 0, 0], T4 = [0, 0, 0];

// ───────────────────────────────────────────────────────────────────────────── Raum ──
export class Raum {
  /** @param {object} W Welt: abstand(x, y, z, weit), strahl(a, b), wasser?(x, z) → Spiegel oder −∞  @param {function} melde Berührungen: ({ a, b, x, y, z, n, kraft, gleitet }) */
  constructor(W, melde = null) { this.W = W; this.L = []; this.melde = melde; this.takt = 1 / 120; this.rest = 0; this.figuren = []; this.g = null; this.K = [];          // g: Schwere als Vektor, wenn „unten“ nicht −y ist
    this.fragen = 0; this.wind = [0, 0, 0]; }
  /** Eine einzige Figur (Prüfungen) */
  set spieler(S) { this.figuren = S ? [S] : []; }
  dazu(k) { k.nummer = this.nummer = (this.nummer || 0) + 1; this.L.push(k); return k; }
  weg(k) { const i = this.L.indexOf(k); if (i >= 0) this.L.splice(i, 1); for (const q of this.L) if (Math.hypot(q.x - k.x, q.z - k.z) < q.form.R + k.form.R + 0.3) q.weck(); }

  /** Ein Bild: feste Schritte, höchstens acht je Bild */
  schritt(dt) { this.rest = Math.min(this.rest + dt, this.takt * 10); let n = 0; while (this.rest >= this.takt - 1e-9 && n < 10) { this._ein(this.takt); this.rest -= this.takt; n++; } return n; }

  _welt(k, dt) {
    const f = k.form, P = f.P, F = k.F, W = this.W, tempo = Math.hypot(k.v[0], k.v[1], k.v[2]) + Math.hypot(k.w[0], k.w[1], k.w[2]) * f.R, haut = klemm(f.k * 0.06, 0.003, 0.02), weit = haut + tempo * dt * 1.6; k.haut = haut;
    // Steckt sogar der Schwerpunkt in etwas, gilt die letzte freie Stelle
    if ((k.mitte = (k.mitte ?? 0) - tempo * dt) < 0.01) { this.fragen++; const m = (k.mitte = W.abstand(k.x, k.y, k.z, f.R + 1.2)); if (m > 0.0005) { if (!k.frei) k.frei = [0, 0, 0]; k.frei[0] = k.x; k.frei[1] = k.y; k.frei[2] = k.z; } else if (k.frei) { [k.x, k.y, k.z] = k.frei; k.v.fill(0); k.w.fill(0); k.gerettet = (k.gerettet || 0) + 1; F.fill(0); /* Steckt es fest (etwa eine Tür quer in einem Tisch), hebt es sich in kleinen Schritten heraus, statt ewig zu zittern */ if ((k.klemmt = (k.klemmt || 0) + 1) > 10) { k.y += 0.015; k.frei[1] = k.y; } } if (m > 0.02) k.klemmt = 0; }
    // Erst der ganze Umkreis: Schwebt das Ding frei, ist keine Frage je Punkt nötig
    if ((k.luft = (k.luft ?? 0) - tempo * dt) <= 0) k.luft = k.mitte - f.R - weit; if (k.luft > 0) return;
    for (let i = 0; i < F.length; i++) { if ((F[i] -= tempo * dt) > weit) continue; const p = k.welt(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], T1); F[i] = this._punkt(k, p[0], p[1], p[2], haut, weit, i); }
    if (f.tast) { let g = k.zug, l = 1; if (!g || Math.hypot(k.x - g[3], k.y - g[4], k.z - g[5]) > Math.min(0.02, 0.15 * f.k)) { const e = 0.01, d0 = W.abstand(k.x, k.y, k.z, 9), a = W.abstand(k.x + e, k.y, k.z, 9) - d0, b = W.abstand(k.x, k.y + e, k.z, 9) - d0, c = W.abstand(k.x, k.y, k.z + e, 9) - d0; l = Math.hypot(a, b, c); this.fragen += 4; g = k.zug = l > 1e-9 ? [a / l, b / l, c / l, k.x, k.y, k.z, d0] : null; } if (g) { l = 1; const M = k.M, n = [(M[0] * g[0] + M[3] * g[1] + M[6] * g[2]) / l, (M[1] * g[0] + M[4] * g[1] + M[7] * g[2]) / l, (M[2] * g[0] + M[5] * g[1] + M[8] * g[2]) / l], m = f.tast(n, TAST); for (let i = 0; i < m; i++) { const p = k.welt(TAST[i * 3], TAST[i * 3 + 1], TAST[i * 3 + 2], T1); this._punkt(k, p[0], p[1], p[2], haut, weit, 800 + i); } } }
  }
  /**
   * Ein Tastpunkt gegen die Welt. Was im nächsten Schritt berührt werden könnte, zählt schon jetzt: Es darf sich nur noch so weit nähern, wie Luft ist.
   * Vom Schwerpunkt aus gesehen muss der Punkt frei liegen; sonst steckt er in etwas oder ist schon hinter einer dünnen Wand. @returns {number} freie Luft dort
   */
  _punkt(k, X, Y, Z, haut, weit, nr) {
    // Seit der letzten Frage kaum bewegt: Dann gilt noch dieselbe Fläche. Liegendes fragt so gar nichts mehr, Rutschendes nur alle paar Millimeter
    const G = (k.Gd ||= new Map()), lim = Math.min(0.01, 0.08 * k.form.k), W = this.W; let z = G.get(nr), gefragt = -1;
    if (z) { const a = X - z.X, b = Y - z.Y, c = Z - z.Z, w = a * a + b * b + c * c; if (w < lim * lim) { const d = z.d + a * z.n[0] + b * z.n[1] + c * z.n[2]; if (d > 0.0004) { if (d <= weit) this.K.push(kontakt(k, null, X, Y, Z, z.n, d - 0.0012, nr)); return d; } } else if (w > 0.09) z = null; }
    // Weiter gewandert, aber immer noch vor derselben Ebene? Eine einzige Frage genügt, um das zu wissen
    if (!z && k.zug && k.mitte > 0.001 && k.mitte < k.form.R + 1.1) { const g = k.zug, D = k.zug[6]; z = { X: g[3] - g[0] * D, Y: g[4] - g[1] * D, Z: g[5] - g[2] * D, n: [g[0], g[1], g[2]], d: 0 }; }
    if (z) { const a = X - z.X, b = Y - z.Y, c = Z - z.Z, p = z.d + a * z.n[0] + b * z.n[1] + c * z.n[2]; if (p > 0.0004) { this.fragen++; const d = W.abstand(X, Y, Z, weit + 0.25); gefragt = d; if (d > weit) return d; if (Math.abs(d - p) < 0.0012 + 0.02 * Math.min(0.1, Math.hypot(a, b, c))) { G.set(nr, { X, Y, Z, n: z.n, d }); this.K.push(kontakt(k, null, X, Y, Z, z.n, d - 0.0012, nr)); return d; } } }
    if (gefragt < 0) this.fragen++; const d = gefragt >= 0 ? gefragt : W.abstand(X, Y, Z, weit + 0.25); if (d > weit) return d; let luft = d - 0.0012, qx = X, qy = Y, qz = Z, innen = false; const l = Math.hypot(X - k.x, Y - k.y, Z - k.z);
    if (l > 1e-5) { A0.x = k.x; A0.y = k.y; A0.z = k.z; A1.x = X; A1.y = Y; A1.z = Z; this.fragen++; const t = W.strahl(A0, A1); if (t < 0.9995) { innen = true; const u = Math.max(0, t - (haut * 0.7) / l); qx = k.x + (X - k.x) * u; qy = k.y + (Y - k.y) * u; qz = k.z + (Z - k.z) * u; } else if (d < 0.0006) { innen = true; const u = Math.max(0, 1 - (haut * 0.7) / l); qx = k.x + (X - k.x) * u; qy = k.y + (Y - k.y) * u; qz = k.z + (Z - k.z) * u; } }
    const e = haut * 0.4, dm = (x, y, z) => W.abstand(x, y, z, 1), d0 = dm(qx, qy, qz), zwei = d0 > e, nx = dm(qx + e, qy, qz) - (zwei ? dm(qx - e, qy, qz) : d0), ny = dm(qx, qy + e, qz) - (zwei ? dm(qx, qy - e, qz) : d0), nz = dm(qx, qy, qz + e) - (zwei ? dm(qx, qy, qz - e) : d0), g = Math.hypot(nx, ny, nz); this.fragen += 5; if (g < 1e-9) return d; const n = [nx / g, ny / g, nz / g]; if (innen) luft = Math.min(-0.0008, d0 + (X - qx) * n[0] + (Y - qy) * n[1] + (Z - qz) * n[2]); if (!innen) G.set(nr, { X, Y, Z, n, d }); else G.delete(nr); this.K.push(kontakt(k, null, X, Y, Z, n, luft, nr)); return innen ? 0 : d;
  }
  /**
   * Zwei Dinge: Tastpunkte des einen gegen die Form des anderen, in beide Richtungen.
   * Hat die Form ebene Flächen, gilt für alle Punkte dieselbe Bezugsfläche: die, vor der das andere Ding am weitesten draußen liegt. Je Punkt gefragt, spränge die Richtung an jeder Kante, und ein Stapel käme nie zur Ruhe.
   */
  _paar(a, b) {
    const haut = Math.max(a.haut || 0.006, b.haut || 0.006), tempo = Math.min(0.12, (Math.hypot(a.v[0] - b.v[0], a.v[1] - b.v[1], a.v[2] - b.v[2]) + Math.hypot(a.w[0], a.w[1], a.w[2]) * a.form.R + Math.hypot(b.w[0], b.w[1], b.w[2]) * b.form.R) * this.takt * 1.3), grenze = haut + tempo; let keilt = 0;
    for (const [p, q, s] of [[a, b, 1], [b, a, -1]]) {
      const P = p.form.P, m = P.length / 3, H = q.form.flach, Q = q.M; let ax = -1, sg = 0;
      if (H) { let best = -1e9; const c = q.lokal(p.x, p.y, p.z, T2); for (let i = 0; i < 3; i++) { if (!H[i]) continue; let lo = 1e9, hi = -1e9; for (let j = 0; j < m; j++) { const o = q.lokal(...p.welt(P[j * 3], P[j * 3 + 1], P[j * 3 + 2], T1), T3)[i]; if (o < lo) lo = o; if (o > hi) hi = o; } const u = lo - H[i], v = -H[i] - hi, d = Math.max(u, v); if (d > best + (q.bez === i ? -0.002 : 0.002)) { best = d; ax = i; sg = u > v ? 1 : -1; } } if (q.form.rad) { const d = Math.hypot(c[0], c[2]) - q.form.m[0] - p.form.k; if (d > best + 0.01) ax = -1; } q.bez = ax; }
      let nn = 0; const nimm = (X, Y, Z, nr) => {
        if (nn >= 12 || Math.hypot(X - q.x, Y - q.y, Z - q.z) > q.form.R + grenze) return; let d, n;
        if (ax >= 0) { const o = q.lokal(X, Y, Z, T3), r = 0.003; if (q.form.rad ? Math.hypot(o[0], o[2]) > q.form.rad(klemm(o[1], -H[1], H[1])) + r : (ax !== 0 && Math.abs(o[0]) > H[0] + r) || (ax !== 1 && Math.abs(o[1]) > H[1] + r) || (ax !== 2 && Math.abs(o[2]) > H[2] + r)) return; d = sg * o[ax] - H[ax]; if (d > grenze || d < -Math.max(0.05, 0.5 * H[ax])) return; n = [Q[ax] * sg, Q[3 + ax] * sg, Q[6 + ax] * sg]; }
        else { d = q.abstand(X, Y, Z); if (d > grenze) return; n = q.richtung(X, Y, Z, [0, 0, 0]); }
        if (s < 0) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; } this.K.push(kontakt(a, b, X, Y, Z, n, d, nr)); nn++; if (d < 0.004) keilt = 1;
      };
      for (let i = 0; i < m; i++) { const X = p.welt(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], T1); nimm(X[0], X[1], X[2], 1000 + i * 2 + (s < 0 ? 1 : 0)); }
      // Rundes tastet dort, wo es dem anderen am nächsten ist
      if (p.form.tast) { const g = q.richtung(p.x, p.y, p.z, T4), M = p.M, l = [M[0] * g[0] + M[3] * g[1] + M[6] * g[2], M[1] * g[0] + M[4] * g[1] + M[7] * g[2], M[2] * g[0] + M[5] * g[1] + M[8] * g[2]], z = p.form.tast(l, TAST); for (let i = 0; i < z; i++) { const X = p.welt(TAST[i * 3], TAST[i * 3 + 1], TAST[i * 3 + 2], T1); nimm(X[0], X[1], X[2], 1900 + i * 2 + (s < 0 ? 1 : 0)); } }
    }
    const tu = a.angel ? a : b.angel ? b : null, ke = tu && (tu === a ? b : a); if (keilt && ke?.form.keil && ke.liegt && ke.M[4] > 0.8) { tu.zustand.klemmt = 0.15; if (tu.wv) tu.klemmRichtung = Math.sign(tu.wv); ke.zustand.klemmt = 0.15; }          // Zwischen Blatt und Boden verkeilt: In dieser Richtung geht nichts mehr, bis jemand den Keil wegnimmt
  }
  /** Die Figur als stehende Walze mit runden Enden: S = { x, y, z, r, h, v: [x, y, z], masse } */
  _figur(k, S) {
    if (k === S.haelt || k.frei0 === S || Math.abs(k.y - S.y - S.h / 2) > S.h / 2 + k.form.R + 0.05 || Math.hypot(k.x - S.x, k.z - S.z) > S.r + k.form.R + 0.05) return; const haut = k.haut || 0.006; let best = null, bd = haut;
    const n = 7; for (let i = 0; i < n; i++) { const y = S.y + S.r + ((S.h - 2 * S.r) * i) / (n - 1), d = k.abstand(S.x, y, S.z) - S.r; if (d < bd) { bd = d; best = y; } }
    if (best !== null) { const m = k.richtung(S.x, best, S.z, T2); const X = S.x - m[0] * S.r, Y = best - m[1] * S.r, Z = S.z - m[2] * S.r; this.K.push(kontakt(k, S, X, Y, Z, [-m[0], -m[1], -m[2]], bd, 5000 + 1000 * (S.nr || 0))); }
    // Spitze Ecken gegen den runden Leib
    const P = k.form.P; for (let i = 0; i < P.length; i += 3) { const p = k.welt(P[i], P[i + 1], P[i + 2], T1), y = klemm(p[1], S.y + S.r, S.y + S.h - S.r), dx = p[0] - S.x, dy = p[1] - y, dz = p[2] - S.z, l = Math.hypot(dx, dy, dz); if (l < S.r + haut && l > 1e-6) this.K.push(kontakt(k, S, p[0], p[1], p[2], [dx / l, dy / l, dz / l], l - S.r, 5001 + i + 1000 * (S.nr || 0))); }
  }

  _ein(dt) {
    const L = this.L, W = this.W, K = this.K; K.length = 0; for (const k of L) { if (k.schlaeft || k.gehalten) continue; if (k.angel) { k.wv += (-k.feder * Math.sin(k.winkel - (k.angel.zu ?? 0)) * dt) / k.Ih; k.wv *= Math.exp(-dt * 0.35); continue; } if (!k.im) continue; if (k.hand) this._hand(k, k.hand, dt); if (this.g) { k.v[0] += this.g[0] * dt; k.v[1] += this.g[1] * dt; k.v[2] += this.g[2] * dt; } else k.v[1] -= G * dt; const s = W.wasser ? W.wasser(k.x, k.z) : -Infinity; if (s > k.y - k.form.R) this._auftrieb(k, s, dt); else if (k.zustand.nass > 0) k.zustand.nass = Math.max(0, k.zustand.nass - dt * 0.004); { const w = Math.hypot(k.w[0], k.w[1], k.w[2]); if (k.liegt && w > 0) { const a = Math.min(w, ((0.12 * k.stoff.roll * G) / k.form.k) * dt) / w; for (let i = 0; i < 3; i++) k.w[i] *= 1 - a; } }          // Rollreibung: ein festes Gegenmoment, darum kommt auch auf sanftem Hang alles einmal zur Ruhe
      const l = Math.exp(-dt * 0.04), r = Math.exp(-dt * 0.12); for (let i = 0; i < 3; i++) { k.v[i] *= l; k.w[i] *= r; } }
    for (const k of L) if (!k.schlaeft && !k.gehalten && !k.angel) this._welt(k, dt);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if ((a.schlaeft || !a.im && !a.angel) && (b.schlaeft || !b.im && !b.angel)) continue; if (a.gehalten || b.gehalten) continue; const R = a.form.R + b.form.R + 0.02; if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 > R * R) continue; const n0 = K.length; this._paar(a, b); if (K.length > n0) { if (a.schlaeft && (Math.hypot(...b.v) > 0.05 || Math.hypot(...b.w) > 0.1 || Math.abs(b.wv || 0) > 0.03)) a.weck(); if (b.schlaeft && (Math.hypot(...a.v) > 0.05 || Math.hypot(...a.w) > 0.1 || Math.abs(a.wv || 0) > 0.03)) b.weck(); } }
    for (const S of this.figuren) for (const k of L) { if (!k.im && !k.angel) continue; const n0 = K.length; this._figur(k, S); if (K.length > n0 && k.schlaeft && Math.hypot(S.v[0], S.v[2]) > 0.05) k.weck(); }
    // Warmstart, dann reihum lösen
    for (const c of K) c.vor(dt); for (const c of K) c.warm(); for (let i = 0; i < 12; i++) for (const c of K) c.loese(); for (const k of L) { k.liegt = 0; k.C2 = null; } for (const c of K) { if (c.n[1] > 0.5) c.a.liegt = 1; if (c.b?.stoff && c.n[1] < -0.5) c.b.liegt = 1; c.merke(); if (this.melde && (c.schlag > 0.12 || c.gleit > 0.25)) this.melde(c); }
    for (const k of L) { k.C = k.C2; if (k.schlaeft || k.gehalten) continue; if (k.angel) { this._tuer(k, dt); continue; } if (!k.im) continue; const v = k.v, w = k.w; let f = 1; { const l = Math.hypot(v[0], v[1], v[2]) * dt; if (l > 0.3 * k.form.k && k.luft < l) { let r = 0.7 * k.form.k, s = 0; for (let i = 0; i < 40 && s < l; i++) { const u = s / l; let d = this.W.abstand(k.x + v[0] * dt * u, k.y + v[1] * dt * u, k.z + v[2] * dt * u, l + r + 0.1); this.fragen++; if (!i) r = Math.min(r, 0.75 * d); d -= r; if (d <= 0.0015) break; s += d; } f = Math.min(1, s / l); k.F.fill(0); } } k.x += v[0] * dt * f; k.y += v[1] * dt * f; k.z += v[2] * dt * f; const q = k.q, a = w[0] * dt * 0.5, b = w[1] * dt * 0.5, c = w[2] * dt * 0.5, [x, y, z, s] = q; q[0] += a * s + b * z - c * y; q[1] += b * s + c * x - a * z; q[2] += c * s + a * y - b * x; q[3] += -a * x - b * y - c * z; const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; for (let i = 0; i < 4; i++) q[i] /= l; k._dreh();
      const still = Math.hypot(v[0], v[1], v[2]) < 0.045 && Math.hypot(w[0], w[1], w[2]) * k.form.R < 0.06; k.ruhe = still && (k.liegt || k.schwimmt) ? k.ruhe + dt : 0; if (k.ruhe > 0.55) { k.schlaeft = true; v.fill(0); w.fill(0); k.C = null; } if (!Number.isFinite(k.x + k.y + k.z + q[0])) { k.verloren = true; k.schlaeft = true; } }
  }
  /**
   * Eine Hand hält das Ding: Sie zieht es zu einer Stelle, so stark sie kann, und dreht es in eine Lage. Das Ding bleibt dabei fest – mit ihm in der Hand kommt niemand durch eine Wand.
   * h: { x, y, z, kraft [N], hebt: trägt auch sein Gewicht, q: gewünschte Lage oder null, v: [Tempo dessen, der hält] }
   */
  _hand(k, h, dt) {
    const m = k.masse, d = [h.x - k.x, h.y - k.y, h.z - k.z], l = Math.hypot(d[0], d[1], d[2]), t = Math.min(11, l * 13), J = [0, 0, 0]; k.ruhe = 0; for (let i = 0; i < 3; i++) J[i] = ((l > 1e-6 ? (d[i] / l) * t : 0) + (h.v?.[i] || 0) - k.v[i]) * m * 0.6; if (h.hebt) J[1] += m * G * dt; else J[1] = Math.min(J[1], 0.3 * m * G * dt); const s = Math.hypot(J[0], J[1], J[2]), f = s > h.kraft * dt ? (h.kraft * dt) / s : 1; for (let i = 0; i < 3; i++) k.v[i] += (J[i] * f) / m; h.last = s / dt; h.weit = l;
    if (h.q) { const [a, b, c, e] = h.q, [x, y, z, w] = k.q; let u = [-e * x + a * w - b * z + c * y, -e * y + a * z + b * w - c * x, -e * z - a * y + b * x + c * w]; const r = e * w + a * x + b * y + c * z, vz = r < 0 ? -1 : 1, W = 2 * vz * Math.min(14, 0.5 / dt * 0.2); for (let i = 0; i < 3; i++) k.w[i] += (u[i] * W - k.w[i]) * 0.3 * f; } else for (let i = 0; i < 3; i++) k.w[i] *= 0.9;
  }
  _tuer(k, dt) { const A = k.angel; if (k.zustand.klemmt > 0) { k.zustand.klemmt -= dt; if (k.wv * k.klemmRichtung > 0) k.wv = 0; } let n = k.winkel + klemm(k.wv, -14, 14) * dt; if (n < A.von) { n = A.von; if (k.wv < -0.3 && this.melde) this.melde({ a: k, b: null, x: k.x, y: k.y, z: k.z, n: [0, 0, 1], schlag: Math.abs(k.wv) * k.masse * k.form.m[0] * 0.5, gleit: 0, zu: true }); k.wv *= -0.12; } if (n > A.bis) { n = A.bis; k.wv *= -0.15; } const b = Math.abs(n - k.winkel); k.winkel = n; k._tuer(); k.ruhe = b < 2e-5 && Math.abs(k.wv) < 0.012 ? k.ruhe + dt : 0; if (k.ruhe > 0.8) { k.schlaeft = true; k.wv = 0; } }
  _auftrieb(k, s, dt) { const f = k.form, ein = klemm((s - (k.y - f.hoch)) / (2 * f.hoch), 0, 1); k.schwimmt = ein > 0.02; if (!ein) return; k.zustand.nass = 1; const voll = f.hohl ? (k.M[4] > 0.35 && s < k.y + f.hoch * 0.86 * k.M[4] ? f.vol * 14 : f.vol) : f.vol * (k.art === 'fass' ? 2.6 : 1), a = (1000 * voll * ein * G) / k.masse; k.v[1] += Math.min(a, 3.2 * G) * dt; const r = Math.exp(-dt * (2.2 * ein)), t = Math.exp(-dt * (2.6 * ein)), st = this.W.strom ? this.W.strom(k.x, k.z) : null; for (let i = 0; i < 3; i++) { k.v[i] = st && i !== 1 ? st[i] + (k.v[i] - st[i]) * r : k.v[i] * r; k.w[i] *= t; } if (!f.rund || f.hohl) { const X = k.M[1], Z = k.M[7]; k.w[0] += -Z * 9 * ein * dt * Math.sign(k.M[4] || 1); k.w[2] += X * 9 * ein * dt * Math.sign(k.M[4] || 1); } }
}
const A0 = { x: 0, y: 0, z: 0 }, A1 = { x: 0, y: 0, z: 0 };

/** Ein Berührpunkt zwischen a und b (null: Welt, Spieler: Figur). n zeigt von b nach a. luft: So viel fehlt noch bis zur Berührung, negativ: stecken ineinander */
function kontakt(a, b, x, y, z, n, luft, nr) { return new Kontakt(a, b, x, y, z, n, luft, nr); }
class Kontakt {
  constructor(a, b, x, y, z, n, luft, nr) { this.a = a; this.b = b; this.x = x; this.y = y; this.z = z; this.n = n; this.luft = luft; this.nr = nr; this.jn = this.j1 = this.j2 = 0; this.schlag = 0; this.gleit = 0; }
  _v(o) { this.a.tempo(this.x, this.y, this.z, o); const b = this.b; if (b) { if (b.tempo) { b.tempo(this.x, this.y, this.z, T4); o[0] -= T4[0]; o[1] -= T4[1]; o[2] -= T4[2]; } else { o[0] -= b.v[0]; o[1] -= b.v[1]; o[2] -= b.v[2]; } } return o; }
  _gib(jx, jy, jz) { this.a.stoss(this.x, this.y, this.z, jx, jy, jz); const b = this.b; if (!b) return; if (b.stoss) b.stoss(this.x, this.y, this.z, -jx, -jy, -jz); else { const m = 1 / b.masse; b.v[0] -= jx * m; b.v[2] -= jz * m; if (jy > 0 === false) b.v[1] -= jy * m * 0.25; b.j[0] -= jx; b.j[1] -= jy; b.j[2] -= jz; } }
  vor(dt) {
    const { a, b, n, x, y, z } = this, S = b ? (b.stoff ? b.stoff : null) : null, m = b && !b.stoff ? 1 / b.masse : 0; this.mu = b?.stoff ? Math.sqrt(a.stoff.reib * b.stoff.reib) : a.stoff.reib * (b ? 0.8 : 1) * (a.zustand.nass ? 0.8 : 1); if (a.form.keil || b?.form?.keil) this.mu = Math.max(this.mu, 0.95); const p = Math.abs(n[0]) < 0.7 ? [1, 0, 0] : [0, 0, 1], u = [n[1] * p[2] - n[2] * p[1], n[2] * p[0] - n[0] * p[2], n[0] * p[1] - n[1] * p[0]], l = Math.hypot(...u); this.u = u.map((q) => q / l); const U = this.u; this.w = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]];
    const kn = (r) => a.nach(x, y, z, r) + (b?.nach ? b.nach(x, y, z, r) : m); this.kn = 1 / Math.max(1e-9, kn(n)); this.k1 = 1 / Math.max(1e-9, kn(this.u)); this.k2 = 1 / Math.max(1e-9, kn(this.w)); const v = this._v(T3), vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; this.prall = vn < -0.35 ? -vn * (S ? Math.max(a.stoff.prall, S.prall) : b ? 0.05 : a.stoff.prall) : 0; this.soll = this.luft > 0 ? -this.luft / dt : Math.min(1.4, (0.16 * Math.max(0, -this.luft - 0.0008)) / dt);          // Luft darf noch aufgebraucht werden, Eindringen wird sanft abgebaut this.vn0 = vn; const t = Math.hypot(v[0] - vn * n[0], v[1] - vn * n[1], v[2] - vn * n[2]); this.vt = t;
  }
  /** Erst wenn alle Punkte ihre Aufprallgeschwindigkeit kennen: Sonst hielte ein Punkt den halb angelegten Druck der Nachbarn für einen Aufprall, und der Stapel hüpfte */
  warm() {
    const { a, x, y, z } = this, C = a.C?.get(this._key()); if (C && Math.hypot(C.x - x, C.y - y, C.z - z) < 0.05) { this.jn = C.jn * WARM; this.j1 = C.j1 * WARM; this.j2 = C.j2 * WARM; this._alle(this.jn, this.j1, this.j2); }
  }
  _key() { return this.nr + (this.b?.stoff ? this.b.nummer * 1e4 : this.b ? 5e8 : 0); }
  _alle(j, p, q) { const { n, u, w } = this; this._gib(n[0] * j + u[0] * p + w[0] * q, n[1] * j + u[1] * p + w[1] * q, n[2] * j + u[2] * p + w[2] * q); }
  loese() {
    const { n, u, w } = this; let v = this._v(T3); const vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], j0 = this.jn; this.jn = Math.max(0, j0 - (vn - (this.prall && this.luft < 0.004 ? Math.max(this.prall, this.soll) : this.soll)) * this.kn); if (this.b && !this.b.stoff && this.b.kraft) this.jn = Math.min(this.jn, this.b.kraft); let d = this.jn - j0; if (d) this._gib(n[0] * d, n[1] * d, n[2] * d);
    v = this._v(T3); const m = this.mu * this.jn, a = this.j1 - (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) * this.k1, b = this.j2 - (v[0] * w[0] + v[1] * w[1] + v[2] * w[2]) * this.k2, l = Math.hypot(a, b), f = l > m ? m / l : 1; d = a * f - this.j1; const e = b * f - this.j2; this.j1 = a * f; this.j2 = b * f; if (d || e) this._gib(u[0] * d + w[0] * e, u[1] * d + w[1] * e, u[2] * d + w[2] * e);
  }
  merke() { const a = this.a; (a.C2 ||= new Map()).set(this._key(), { x: this.x, y: this.y, z: this.z, jn: this.jn, j1: this.j1, j2: this.j2 }); this.schlag = this.vn0 < -0.25 ? this.jn : 0; this.gleit = this.vt > 0.15 ? this.vt * Math.min(1, this.jn * 4) : 0; }
}
