// Siedlungen in der Welt von GENESIS: wo Häuser stehen, wer dort lebt, und wie man hineingeht.
//
// GENESIS baut die Gebäude (evolve/domains/bauwerk.js) und sagt mit einem Heimatprogramm, wo sie hingehören. Hier werden
// daraus Dörfer: Häuser stehen um einen freien Platz, mit der Tür zur Mitte, im Flachen und mit Wegen dazwischen. Wie bei
// den Pflanzen wird nichts gespeichert – alles folgt aus dem Ort und der Startzahl der Welt.
//
// Begehbar sind sie Klotz für Klotz: Jedes Haus bringt sein Gitter mit. Wände halten auf, durch Türen kommt man hinein,
// einen Klotz hoch steigt man im Gehen, und auf Treppen, Zwischendecken und Dächern kann man stehen.

import { einrichten, stufenVor } from './dorfkram.js';

export const STUFE = 1.12;                                                                  // so hoch darf eine Kante sein, die man im Gehen nimmt: ein Klotz
const G = 420, CELL = 128;                                                                  // Raster der Dörfer, Feld der Häuser (Meter)
const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const wuerfel = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };

/** So hoch steigt man bei richtigen Häusern (haeuser.js) im Gehen: eine Schwelle, keine Tischkante */
const TRITT = 0.42, LEER = new Float32Array(0);
/** Höhe eines Dachs über einer Stelle im Haus oder −∞ */
const dachhoehe = (D, u, v) => { const x = Math.abs(D.quer ? v : u), z = Math.abs(D.quer ? u : v); return x > D.X || z > D.Z ? -Infinity : D.y0 + D.h * Math.min(1 - z / D.Z, D.kr >= 0.999 ? 1 : D.kr + (D.X - x) / D.Z); };

export class Siedlung {
  /** @param {object} o { h: (x, z) → Höhe, level: Wasserspiegel, seed, laune: (x, z) → Stimmung der Gegend 0…2 } */
  constructor({ h, level = 0, seed = 1, laune = null, frei = null }) { this.h = h; this.laune = laune; this.frei = frei; this.level = level; this.seed = seed | 0; this.haus = []; this.leut = []; this.sig = ''; this.orte = new Map(); this.felder = new Map(); }

  /** Übernimmt die Arten der Darstellung (flora.js). @returns {boolean} hat sich an den Häusern etwas geändert? */
  setKinds(kinds) { this.haus = kinds.filter((k) => k.haus); this.leut = kinds.filter((k) => k.a.dom === 'mensch' && !k.geist); const s = [...this.haus, ...this.leut].map((k) => k.id + k.sig.length).join(); if (s === this.sig) return false; this.sig = s; this.orte.clear(); this.felder.clear(); return true; }
  neuesLand() { this.orte.clear(); this.felder.clear(); }

  _lage(x, z, d = 9) { const h = this.h, y = h(x, z), a = h(x + d, z), b = h(x - d, z), c = h(x, z + d), e = h(x, z - d); return [y - this.level, Math.max(Math.abs(a - y), Math.abs(b - y), Math.abs(c - y), Math.abs(e - y)) / d]; }
  /** Mitte des Dorfs in einem Rasterfeld oder null: der flachste von einigen gewürfelten Plätzen, nicht im Wasser und nicht zu hoch */
  mitte(gx, gz) {
    const key = `m${gx},${gz}`; let m = this.orte.get(key); if (m !== undefined) return m; const r = wuerfel(hash(gx, gz, this.seed ^ 0x51ed)); m = null;
    if (r() < 0.72) { let b = -1e9; for (let i = 0; i < 22; i++) { const x = (gx + 0.18 + 0.64 * r()) * G, z = (gz + 0.18 + 0.64 * r()) * G, [y, s] = this._lage(x, z, 22), v = -s * 5 - Math.abs(y - 14) / 70 + 0.25 * r(); if (y > 1.6 && y < 190 && s < 0.24 && v > b && !(this.frei && !this.frei(x, z, 1, 62))) { b = v; m = { x, z, y, s }; } } }
    this.orte.set(key, m); return m;
  }
  /** Das Dorf eines Rasterfelds mit Häusern und Bewohnern */
  dorf(gx, gz) {
    const key = `${gx},${gz}`; let D = this.orte.get(key); if (D !== undefined) return D; const m = this.haus.length ? this.mitte(gx, gz) : null; if (!m) { this.orte.set(key, null); return null; }
    const r = wuerfel(hash(gx, gz, this.seed ^ 0x2f6e)), nass = Math.min(1, Math.max(0, 0.78 - m.y / 620 - m.s * 0.35)), mut = this.laune ? this.laune(m.x, m.z) : -1, gern = (k) => k.dichte * (0.03 + k.a.habitat(m.y, m.s, nass, 0.5)) * (mut < 0 || (k.a.stimmung || 0) === mut ? 1 : 0.05), W = this.haus.map((k) => (k.echt ? Math.sqrt(gern(k)) : gern(k))), sum = W.reduce((a, b) => a + b, 0), platz = 8 + 6 * r(), n = this.haus.some((k) => k.echt) ? 6 + Math.floor(9 * r()) : 4 + Math.floor(10 * r() ** 1.4); D = { ...m, platz, haus: [], leut: [] };
    const zieh = (L, w, s) => { let x = r() * s; for (let i = 0; i < L.length; i++) { x -= w[i]; if (x <= 0) return L[i]; } return L[L.length - 1]; };
    // Eine Kirche und ein Turm reichen für ein Dorf
    let rest = sum; const schon = (k) => { if (k.echt?.art === 'kirche' || k.echt?.art === 'turm') this.haus.forEach((q, j) => { if (q.echt?.art === k.echt.art) W[j] = 0; }); else if (k.echt) W[this.haus.indexOf(k)] *= 0.3; rest = W.reduce((a, b) => a + b, 0) || sum; };
    for (let i = 0; i < n; i++) { const k = zieh(this.haus, W, rest), rad = k.radius; for (let t = 0; t < 12; t++) { const a = i * 2.399963 + r() * 0.8, d = platz + rad + (i < 5 ? 0 : 9 + 9 * r()) + t * 2.6; if (this._stell(D.haus, k, m.x + Math.sin(a) * d, m.z + Math.cos(a) * d, k.echt ? a + Math.PI + 0.24 * (r() - 0.5) : a, r)) { schon(k); break; } } }
    if (this.leut.length && D.haus.length) { const w = this.leut.map(gern), s = w.reduce((a, b) => a + b, 0), c = Math.min(12, 2 + Math.round(D.haus.length * 0.9)); for (let i = 0; i < c; i++) { const a = r() * 6.2832, d = 2 + (platz + 9) * Math.sqrt(r()); D.leut.push({ k: zieh(this.leut, w, s), x: m.x + Math.sin(a) * d, z: m.z + Math.cos(a) * d, r1: r(), r2: r() }); } }
    einrichten(D, this, hash(gx, gz, this.seed ^ 0x6b1d)); for (const o of D.kram) if (o.kram === 'schild') o.name = D.name;
    this.orte.set(key, D); return D;
  }
  /** Stellt ein Haus hin, wenn Boden und Nachbarn es zulassen. dreh: Richtung der Tür */
  _stell(L, k, x, z, dreh, r) {
    const R = k.radius; for (const o of L) if (Math.hypot(o.x - x, o.z - z) < o.r + R * 0.92 + 1.5) return false;
    let lo = 1e9, hi = -1e9; const c = Math.cos(dreh), s = Math.sin(dreh), q = R * 0.72; for (const [a, b] of [[0, 0], [q, q], [-q, q], [q, -q], [-q, -q]]) { const y = this.h(x + a * c + b * s, z - a * s + b * c); if (y < lo) lo = y; if (y > hi) hi = y; }
    if (lo - this.level < 0.7 || hi - lo > Math.min(3.3, 0.36 * R + 0.4)) return false;
    // Die Bodenplatte schließt mit der höchsten Stelle des Bodens ab: Kein Gelände ragt ins Haus, und die Tür liegt auf Höhe des Platzes
    const g = k.echt ? 1 : 0.98 + 0.04 * r(); L.push({ k, x, z, y: hi + 0.14 - (k.echt ? 1 : (k.a.masse || 1) * g), dreh, c, s, r: R, g }); return true;
  }
  /** Alle Häuser eines Felds von 128 m: die der Dörfer und hier und da ein einzelnes */
  feld(cx, cz) {
    const key = `${cx},${cz}`; let L = this.felder.get(key); if (L) return L; L = []; if (this.felder.size > 900) this.felder.clear(); this.felder.set(key, L); if (!this.haus.length) return L;
    const x0 = cx * CELL, z0 = cz * CELL, a = Math.floor((x0 - 90) / G), b = Math.floor((x0 + CELL + 90) / G), c = Math.floor((z0 - 90) / G), d = Math.floor((z0 + CELL + 90) / G);
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const D = this.dorf(i, j); if (D) for (const T of [D.haus, D.kram]) for (const H of T) if (H.x >= x0 && H.x < x0 + CELL && H.z >= z0 && H.z < z0 + CELL) L.push(H); }
    const r = wuerfel(hash(cx, cz, this.seed ^ 0x7a31)); if (!L.length && r() < 0.1) { const x = x0 + (0.2 + 0.6 * r()) * CELL, z = z0 + (0.2 + 0.6 * r()) * CELL, [y, s] = this._lage(x, z), n = Math.min(1, Math.max(0, 0.78 - y / 620 - s * 0.35)); if (y > 1 && s < 0.4) for (let t = 0; t < 4; t++) { const k = this.haus[Math.floor(r() * this.haus.length)]; if (r() < k.a.habitat(y, s, n, r()) + (k.a.stimmung === 1 ? 0.3 : 0) && this._stell(L, k, x, z, r() * 6.28, r)) { L.push(...stufenVor(L[L.length - 1], this.h)); break; } } }
    return L;
  }
  /** Bewohner, deren Heimat in diesem Rechteck liegt */
  leute(x0, z0, w) { const out = [], a = Math.floor((x0 - 40) / G), b = Math.floor((x0 + w + 40) / G), c = Math.floor((z0 - 40) / G), d = Math.floor((z0 + w + 40) / G); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const D = this.dorf(i, j); if (D) for (const P of D.leut) if (P.x >= x0 && P.x < x0 + w && P.z >= z0 && P.z < z0 + w) out.push(P); } return out; }

  // ─────────────────────────────────────────────────────────────── Hineingehen und Anstoßen ──

  /** Häuser im Umkreis einer Stelle */
  _um(x, z, r) { const out = this._l ||= []; out.length = 0; if (!this.haus.length) return out; const a = Math.floor((x - r - 24) / CELL), b = Math.floor((x + r + 24) / CELL), c = Math.floor((z - r - 24) / CELL), d = Math.floor((z + r + 24) / CELL); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) for (const H of this.feld(i, j)) if (Math.abs(H.x - x) < H.r + r && Math.abs(H.z - z) < H.r + r) out.push(H); return out; }
  /** Die nächsten Dörfer, höchstens n */
  nahe(x, z, n = 2) { const a = Math.floor(x / G), b = Math.floor(z / G), L = []; for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const D = this.dorf(i, j); if (D?.wege?.length) { const d = Math.hypot(D.x - x, D.z - z); if (d < 420) L.push([d, D]); } } return L.sort((p, q) => p[0] - q[0]).slice(0, n).map((q) => q[1]); }
  /** Liegt hier Pflaster oder ein Weg? Dort wächst nichts */
  weg(x, z, rand = 0) { if (!this.haus.length) return false; const a = Math.floor(x / G), b = Math.floor(z / G); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const D = this.dorf(i, j); if (!D?.wege?.length || Math.hypot(D.x - x, D.z - z) > 100) continue; if (Math.hypot(D.x - x, D.z - z) < D.pflaster + rand) return true; for (const [p, q, c, d, w0, w1] of D.wege) { const e = c - p, f = d - q, t = Math.max(0, Math.min(1, ((x - p) * e + (z - q) * f) / (e * e + f * f))); if (Math.hypot(x - p - e * t, z - q - f * t) < w0 + (w1 - w0) * t + rand) return true; } } return false; }
  /** Steht hier ein Haus (mit so viel Rand)? platz: Auch der freie Platz in der Dorfmitte zählt */
  zu(x, z, rand = 0, platz = false) { if (platz && this.haus.length) { const a = Math.floor(x / G), b = Math.floor(z / G); const D = this.dorf(a, b); if (D && Math.hypot(D.x - x, D.z - z) < D.platz + rand) return true; if (this.weg(x, z, rand)) return true; } for (const H of this._um(x, z, rand)) if (Math.hypot(H.x - x, H.z - z) < H.r * 0.96 + rand) return true; return false; }
  /** Schiebt eine Figur, die ziellos wandert, um Häuser herum. @returns {boolean} */
  weiche(p, r = 0.5) { let hit = false; for (const H of this._um(p.x, p.z, r)) { const dx = p.x - H.x, dz = p.z - H.z, l = Math.hypot(dx, dz), R = H.r * 0.9 + r; if (l < R && l > 1e-3) { p.x = H.x + (dx / l) * R; p.z = H.z + (dz / l) * R; hit = true; } } return hit; }

  /** Ort in Klötzen des Hauses: u quer, v tief */
  /** Ort im Haus, in Metern */
  _drin(H, x, z) { const dx = x - H.x, dz = z - H.z; this.u = H.c * dx - H.s * dz; this.v = H.s * dx + H.c * dz; return H.k.echt; }
  _in(H, x, z) { const g = H.k.a.gitter, dx = x - H.x, dz = z - H.z, m = H.k.a.masse * H.g; this.m = m; this.u = (H.c * dx - H.s * dz) / m + g.W / 2; this.v = (H.s * dx + H.c * dz) / m + g.D / 2; return g; }
  static voll(g, x, y, z) { return x >= 0 && x < g.W && z >= 0 && z < g.D && y >= 0 && y < g.H && g.b[(y * g.D + z) * g.W + x] > 0; }

  /** Höchste Oberkante unter maxY an dieser Stelle (Stufe, Zwischendecke, Dach) oder −∞ */
  dach(x, z, maxY, mehr = 0) {
    let top = -Infinity; for (const H of this._um(x, z, 0)) {
      if (H.k.echt) { const { koerper, tritt = LEER, schraeg } = this._drin(H, x, z), u = this.u, v = this.v, m = maxY - mehr - H.y; for (const B of [koerper, tritt]) for (let i = 0; i < B.length; i += 6) if (u >= B[i] && u <= B[i + 3] && v >= B[i + 2] && v <= B[i + 5] && B[i + 4] <= m && B[i + 4] + H.y > top) top = B[i + 4] + H.y; for (const D of schraeg) { const y = dachhoehe(D, u, v); if (y <= m && y + H.y > top) top = y + H.y; } continue; }
      if (!H.k.a.gitter) continue; const g = this._in(H, x, z), m = this.m, u = Math.floor(this.u), v = Math.floor(this.v); if (u < 0 || v < 0 || u >= g.W || v >= g.D) continue; for (let y = Math.min(g.H - 1, Math.floor((maxY - H.y) / m)); y >= 0; y--) if (Siedlung.voll(g, u, y, v)) { const t = H.y + (y + 1) * m; if (t <= maxY) { if (t > top) top = t; break; } } } return top;
  }
  /** Ist an diesem Punkt ein Klotz? */
  massiv(x, z, y) { for (const H of this._um(x, z, 0)) { if (H.k.echt) { const { koerper: B, schraeg } = this._drin(H, x, z), u = this.u, v = this.v, m = y - H.y; for (let i = 0; i < B.length; i += 6) if (u > B[i] && u < B[i + 3] && v > B[i + 2] && v < B[i + 5] && m > B[i + 1] && m < B[i + 4]) return true; for (const D of schraeg) { const h = dachhoehe(D, u, v); if (m < h && m > h - D.dick - 0.02) return true; } continue; } if (!H.k.a.gitter) continue; const g = this._in(H, x, z); if (Siedlung.voll(g, Math.floor(this.u), Math.floor((y - H.y) / this.m), Math.floor(this.v))) return true; } return false; }
  /** Die Klötze eines Rechtecks, Säule für Säule, als [x, z, Halbmesser, unten, oben] – für den aufgezeichneten Ablauf, etwas rundlicher als in Wirklichkeit */
  walzen(x0, z0, x1, z1, aus) { for (const H of [...this._um((x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2)]) { if (H.k.echt) { const B = H.k.echt.koerper; for (let i = 0; i < B.length; i += 6) { const a = B[i + 3] - B[i], b = B[i + 5] - B[i + 2], d = Math.min(a, b), q = Math.max(0.32, Math.min(0.7, d)), na = Math.max(1, Math.round(a / q)), nb = Math.max(1, Math.round(b / q)); if (a < 0.2 && b < 0.2) continue; for (let j = 0; j < na; j++) for (let l = 0; l < nb; l++) { const u = B[i] + ((j + 0.5) * a) / na, v = B[i + 2] + ((l + 0.5) * b) / nb, x = H.x + H.c * u + H.s * v, z = H.z - H.s * u + H.c * v; if (x >= x0 && x <= x1 && z >= z0 && z <= z1) aus.push([x, z, q * 0.55, H.y + B[i + 1], H.y + B[i + 4]]); } } continue; } const g = H.k.a.gitter; if (!g) continue; const m = H.k.a.masse * H.g; for (let a = 0; a < g.W; a++) for (let b = 0; b < g.D; b++) { const u = (a + 0.5 - g.W / 2) * m, v = (b + 0.5 - g.D / 2) * m, x = H.x + H.c * u + H.s * v, z = H.z - H.s * u + H.c * v; if (x < x0 || x > x1 || z < z0 || z > z1) continue; for (let y = 0; y < g.H; y++) { if (!Siedlung.voll(g, a, y, b)) continue; let e = y; while (e < g.H && Siedlung.voll(g, a, e, b)) e++; aus.push([x, z, m * 0.55, H.y + y * m, H.y + e * m]); y = e; } } } }
  /** Tiefste Unterseite über minY an dieser Stelle oder ∞ */
  decke(x, z, minY) { let u = Infinity; for (const H of this._um(x, z, 0)) { if (H.k.echt) { const { koerper: B, schraeg } = this._drin(H, x, z), a = this.u, b = this.v, m = minY - H.y; for (let i = 0; i < B.length; i += 6) if (a >= B[i] && a <= B[i + 3] && b >= B[i + 2] && b <= B[i + 5] && B[i + 4] > m) u = Math.min(u, Math.max(minY, B[i + 1] + H.y)); for (const D of schraeg) { const h = dachhoehe(D, a, b); if (h > m) u = Math.min(u, Math.max(minY, h - D.dick + H.y)); } continue; } if (!H.k.a.gitter) continue; const g = this._in(H, x, z), m = this.m, a = Math.floor(this.u), b = Math.floor(this.v); if (a < 0 || b < 0 || a >= g.W || b >= g.D) continue; for (let y = Math.max(0, Math.floor((minY - H.y) / m)); y < g.H; y++) if (Siedlung.voll(g, a, y, b)) { u = Math.min(u, Math.max(minY, H.y + y * m)); break; } } return u; }
  /** Abstand zum nächsten Klotz, höchstens weit */
  abstand(x, y, z, weit) { for (const H of this._um(x, z, weit)) { if (H.k.echt) { const { koerper: B, schraeg } = this._drin(H, x, z), u = this.u, v = this.v, w = y - H.y; for (let i = 0; i < B.length; i += 6) { const d = Math.hypot(Math.max(B[i] - u, 0, u - B[i + 3]), Math.max(B[i + 1] - w, 0, w - B[i + 4]), Math.max(B[i + 2] - v, 0, v - B[i + 5])); if (d < weit) weit = d; } for (const D of schraeg) { const h = dachhoehe(D, u, v), q = 1 / Math.hypot(1, D.h / D.Z), d = w > h ? (w - h) * q : w < h - D.dick ? (h - D.dick - w) * q : 0; if (d < weit) weit = d; } continue; } if (!H.k.a.gitter) continue; const g = this._in(H, x, z), m = this.m, u = this.u, v = this.v, w = (y - H.y) / m, q = weit / m; for (let i = Math.floor(u - q); i <= Math.floor(u + q); i++) for (let j = Math.floor(v - q); j <= Math.floor(v + q); j++) for (let k = Math.max(0, Math.floor(w - q)); k <= Math.floor(w + q); k++) { if (!Siedlung.voll(g, i, k, j)) continue; const d = Math.hypot(Math.max(i - u, 0, u - i - 1), Math.max(k - w, 0, w - k - 1), Math.max(j - v, 0, v - j - 1)) * m; if (d < weit) weit = d; } } return weit; }
  /** Schiebt einen stehenden Körper (Kreis r, von feet bis head) aus den Klötzen. @returns {boolean} angestoßen? */
  schieb(p, r, feet, head) {
    let hit = false; for (const H of this._um(p.x, p.z, r)) {
      if (H.k.echt) { const B = H.k.echt.koerper, unten = feet + TRITT - H.y, oben = head - H.y; for (let n = 0; n < 3; n++) { this._drin(H, p.x, p.z); let u = this.u, v = this.v, mu = 0, mv = 0, tief = 0; for (let i = 0; i < B.length; i += 6) { if (B[i + 4] <= unten || B[i + 1] >= oben || u < B[i] - r || u > B[i + 3] + r || v < B[i + 2] - r || v > B[i + 5] + r) continue; const a = Math.max(B[i], Math.min(B[i + 3], u)), b = Math.max(B[i + 2], Math.min(B[i + 5], v)), du = u - a, dv = v - b, l = Math.hypot(du, dv); if (l >= r) continue; let wu, wv, t; if (l > 1e-5) { t = r - l; wu = (du / l) * t; wv = (dv / l) * t; } else { const L = [u - B[i], B[i + 3] - u, v - B[i + 2], B[i + 5] - v], j = L.indexOf(Math.min(...L)); t = L[j] + r; wu = j === 0 ? -t : j === 1 ? t : 0; wv = j === 2 ? -t : j === 3 ? t : 0; } if (t > tief) { tief = t; mu = wu; mv = wv; } } if (!tief) break; p.x += H.c * mu + H.s * mv; p.z += -H.s * mu + H.c * mv; hit = true; } continue; }
      if (!H.k.a.gitter) continue; const g = H.k.a.gitter; for (let n = 0; n < 2; n++) {
        this._in(H, p.x, p.z); const m = this.m, q = r / m; let u = this.u, v = this.v, mu = 0, mv = 0; const y0 = Math.floor((feet + STUFE - H.y) / m), y1 = Math.floor((head - H.y) / m); if (y1 < 0 || y0 >= g.H) break;
        for (let i = Math.floor(u - q); i <= Math.floor(u + q); i++) for (let j = Math.floor(v - q); j <= Math.floor(v + q); j++) {
          let wand = false; for (let y = Math.max(0, y0); y <= y1 && !wand; y++) wand = Siedlung.voll(g, i, y, j); if (!wand) continue;
          const a = Math.max(i, Math.min(i + 1, u)), b = Math.max(j, Math.min(j + 1, v)), du = u - a, dv = v - b, l = Math.hypot(du, dv); if (l >= q) continue;
          if (l > 1e-5) { const s = (q - l) / l; u += du * s; v += dv * s; mu += du * s; mv += dv * s; } else { const L = [u - i + q, i + 1 - u + q, v - j + q, j + 1 - v + q], k = L.indexOf(Math.min(...L)), s = L[k]; if (k === 0) { u -= s; mu -= s; } else if (k === 1) { u += s; mu += s; } else if (k === 2) { v -= s; mv -= s; } else { v += s; mv += s; } }
        }
        if (!mu && !mv) break; hit = true; p.x += (H.c * mu + H.s * mv) * m; p.z += (-H.s * mu + H.c * mv) * m;
      }
    } return hit;
  }
}
