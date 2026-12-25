// Eine Partie eines erfundenen Spiels: das Erbgut als laufendes Spiel, nur gerechnet. Dieselbe Rechnung läuft beim Erfinden (tausendfach, mit
// Robotern) und später in der Welt (spielfeld.js): Dort kommt der Ort des ersten Spielers von der Krake, der Rest bleibt gleich.
//
// ERBGUT { feld: { form, r, h, hr, muster, saat }, dinge: [{ k, n, lauf, v, wert, neu, steigt, bild }], gegner: { n, art, v }, ziel: { art, n },
//          wertung: { folge, eile, verlust }, dauer }
//   k (was man mit einem Ding tut): sammeln, fangen, tragen (heim ins eigene Nest), schieben (ins Loch), treffen (Nuss aufnehmen, im Laufen auf eine
//   Lampe werfen), takt (beim Schlag auf der leuchtenden Platte stehen), halten (im Lichtkreis bleiben), meiden
//   lauf (wie es sich bewegt): ruht, kreist, wandert, flieht, springt, jagt
//   gegner.art: gleich (spielt dasselbe), dieb (spielt mit und nimmt dem Führenden etwas ab), jaeger (sammelt nichts, will nur erwischen)
//   ziel.art: punkte (am Ende die meisten), zuerst (wer n hat), quote (n schaffen, bevor die Zeit um ist), leben (drei Leben, wer am längsten bleibt; je n Punkte
//   gibt es eins zurück)
//
// Meter und Sekunden, Mitte des Felds bei (0, 0). Zufall nur aus der Startzahl. Wer in der Luft ist (luft), kommt über Dornen und Jäger hinweg, bekommt aber
// auch nichts.

import { TAU, klemm, wuerfel } from './bahn.js';

export const KINDER = ['sammeln', 'fangen', 'tragen', 'schieben', 'treffen', 'takt', 'halten', 'meiden'], LAEUFE = ['ruht', 'kreist', 'wandert', 'flieht', 'springt', 'jagt'], FORMEN = ['kreis', 'oval', 'blatt', 'stern', 'ring', 'acht'], MUSTER = ['kranz', 'gitter', 'wall', 'streu'], GEGNER = ['gleich', 'dieb', 'jaeger'], ZIELE = ['punkte', 'zuerst', 'quote', 'leben'];
export const TEMPO = 5.6, LEIB = 0.55, NEST = 1.9, LOCH = 2.1, PLATTE = 1.35;
const len = (x, z) => Math.sqrt(x * x + z * z);

/** Rand des Felds in Richtung w (Bogenmaß) */
export function rand(f, w) { const r = f.r; switch (f.form) { case 'oval': return r * (1 + 0.24 * Math.cos(2 * w)); case 'blatt': return r * (0.9 + 0.17 * Math.cos(3 * w)); case 'stern': return r * (0.92 + 0.15 * Math.cos(5 * w)); case 'acht': return r * (0.84 + 0.34 * Math.cos(2 * w) ** 2); default: return r; } }
/** Hindernisse aus der Startzahl: [x, z, Halbmesser] */
export function steine(f) {
  const r = wuerfel(f.saat * 7 + 1), L = []; if (f.form === 'ring') L.push([0, 0, f.r * 0.36]); for (let i = 0; i < f.h; i++) { const a = (i / f.h) * TAU + 0.3; let x, z; if (f.muster === 'kranz') { x = Math.sin(a) * f.r * 0.55; z = Math.cos(a) * f.r * 0.55; } else if (f.muster === 'gitter') { const n = Math.ceil(Math.sqrt(f.h)), d = (f.r * 1.15) / n; x = ((i % n) - (n - 1) / 2) * d; z = (Math.floor(i / n) - (n - 1) / 2) * d; } else if (f.muster === 'wall') { x = (i - (f.h - 1) / 2) * f.hr * 2.05; z = 0.1 * Math.sin(i * 2); } else { const w = r() * TAU, l = f.r * (0.25 + 0.6 * r()); x = Math.sin(w) * l; z = Math.cos(w) * l; } const q = f.hr * (0.85 + 0.3 * r()); if (len(x, z) < rand(f, Math.atan2(x, z)) - q - 1.2 && !L.some((s) => len(s[0] - x, s[1] - z) < (f.muster === 'wall' ? 0 : s[2] + q + 1.7))) L.push([x, z, q]); } return L;
}

export class Partie {
  /**
   * @param {object} G Erbgut  @param {number} saat  @param {Array} wer Lenker je Mitspieler: { denke(P, a, dt) } oder null (wird von außen bewegt). Der erste ist der, um den es geht
   */
  constructor(G, saat = 1, wer = [null], leise = false) {
    this.leise = leise; this.G = G; this.rnd = wuerfel(saat * 31 + 11); this.t = 0; this.T = G.dauer; this.S = steine(G.feld); this.ende = null; this.meld = []; this.wechsel = 0; this.vorn = -1; this.treffer = 0; this.ereig = 0; this.taktT = 0; this.schlagNr = 0; const n = 1 + G.gegner.n, R = G.feld;
    this.A = Array.from({ length: n }, (_, i) => { const w = (i / n) * TAU + 0.5, l = rand(R, w) * 0.72, nest = [Math.sin(w) * (rand(R, w) - 1.6), Math.cos(w) * (rand(R, w) - 1.6)]; return { i, x: Math.sin(w) * l, z: Math.cos(w) * l, vx: 0, vz: 0, wx: 0, wz: 0, p: 0, leben: 3, raus: false, stumm: 0, schutz: 0, traegt: null, nuss: null, folge: 0, folgeT: 0, nest, tempo: i ? TEMPO * G.gegner.v : TEMPO, jagd: i > 0 && G.gegner.art === 'jaeger', dieb: i > 0 && G.gegner.art === 'dieb', wer: wer[i] || null, weg: 0, halt: 0, wurf: 0 }; }); for (const a of this.A) this._heraus(a, LEIB);
    this.D = []; this.L = []; G.dinge.forEach((d, k) => { for (let i = 0; i < d.n; i++) this.D.push(this._neuesDing(d, k, i)); }); if (G.dinge.some((d) => d.k === 'schieben')) { const w = this.rnd() * TAU, m = 1 + (G.feld.saat % 2); this.loecher = Array.from({ length: m }, (_, i) => { const a = w + (i / m) * TAU, l = rand(R, a) * 0.62, q = { x: Math.sin(a) * l, z: Math.cos(a) * l }; this._heraus(q, LOCH * 0.6); return q; }); } else this.loecher = [];
    if (G.dinge.some((d) => d.k === 'treffen')) { const m = 4, w = this.rnd() * TAU; this.L = Array.from({ length: m }, (_, i) => { const a = w + (i / m) * TAU, l = rand(R, a) * 0.86; return { x: Math.sin(a) * l, z: Math.cos(a) * l, an: 1, zu: 0 }; }); } const tk = G.dinge.find((d) => d.k === 'takt'); this.schlag = tk ? klemm(2.9 - tk.v * 0.32, 1.35, 2.9) : 0; if (tk) this._naechstePlatte();
  }

  _wert(d) { return d.g.wert * (d.g.steigt ? 0.4 + 0.6 * klemm(d.alt / 9, 0, 1) : 1); }
  _frei(r = 0.8, rein = 0.9) { for (let k = 0; k < 24; k++) { const w = this.rnd() * TAU, l = (rand(this.G.feld, w) - 1) * rein * Math.sqrt(this.rnd()), x = Math.sin(w) * l, z = Math.cos(w) * l; if (this.S.every((s) => len(s[0] - x, s[1] - z) > s[2] + r) && (k > 12 || this.A.every((a) => len(a.x - x, a.z - z) > 3.2))) return { x, z }; } return { x: 0, z: this.G.feld.r * 0.5 }; }
  _neuesDing(g, k, i) { const q = g.k === 'takt' ? this._plattenort(g, i) : this._frei(g.k === 'schieben' ? 1 : 0.7, g.k === 'schieben' ? 0.55 : 0.92); return { g, k, i, x: q.x, z: q.z, vx: 0, vz: 0, ph: this.rnd() * TAU, r0: len(q.x, q.z), da: true, neuT: 0, alt: g.steigt ? 9 * this.rnd() : 0, hopp: this.rnd() * 2, zx: q.x, zz: q.z, letzter: -1, bei: null, dr: this.rnd() < 0.5 ? -1 : 1 }; }
  _plattenort(g, i) { const w = (i / g.n) * TAU + this.G.feld.saat, l = rand(this.G.feld, w) * (g.n > 5 && i % 2 ? 0.34 : 0.66), q = { x: Math.sin(w) * l, z: Math.cos(w) * l }; this._heraus(q, 1); return q; }
  _naechstePlatte() { const P = this.D.filter((d) => d.g.k === 'takt'), alt = this.platte; do this.platte = P[Math.floor(this.rnd() * P.length)]; while (P.length > 1 && this.platte === alt); }

  /** Aus Hindernissen heraus und ins Feld hinein. @returns {boolean} angestoßen */
  _heraus(q, r) { let hit = false; for (const s of this.S) { const dx = q.x - s[0], dz = q.z - s[1], l = len(dx, dz) || 0.01, m = s[2] + r; if (l < m) { q.x = s[0] + (dx / l) * m; q.z = s[1] + (dz / l) * m; hit = true; } } const l = len(q.x, q.z), R = rand(this.G.feld, Math.atan2(q.x, q.z)) - r; if (l > R) { q.x *= R / l; q.z *= R / l; hit = true; } return hit; }
  /** leise: Beim Erfinden hört niemand zu */
  melde(art, a, wert = 0, d = null) { if (!this.leise) this.meld.push({ art, a, wert, d, t: this.t }); }

  _punkte(a, w, d) {
    const W = this.G.wertung; if (a.raus) return; if (W.folge) { a.folge = a.folgeT > 0 ? Math.min(4, a.folge + 1) : 1; a.folgeT = 3.6; w *= 1 + 0.5 * (a.folge - 1); } if (W.eile && this.t > this.T * 0.8) w *= 2; w = Math.max(1, Math.round(w)); if (this.G.ziel.art === 'leben' && Math.floor((a.p + w) / this.G.ziel.n) > Math.floor(a.p / this.G.ziel.n) && a.leben < 4) { a.leben++; this.melde('leben', a, 1); } a.p += w; this.ereig++; this.melde('punkt', a, w, d); if (this.G.ziel.art !== 'punkte' && this.G.ziel.art !== 'leben' && a.p >= this.G.ziel.n && !(this.G.ziel.art === 'quote' && a.i)) this._schluss(a.i);
  }
  /** Erwischt: Dornen, Jäger, Diebe */
  _erwischt(a, von, dx, dz) {
    if (a.stumm > 0 || a.schutz > 0 || a.raus) return; a.stumm = 0.75; a.schutz = 2.4; a.folgeT = 0; const l = len(dx, dz) || 1; a.vx = (dx / l) * 7; a.vz = (dz / l) * 7; this.treffer++; if (a.traegt) { a.traegt.bei = null; a.traegt.da = true; a.traegt.x = a.x; a.traegt.z = a.z; a.traegt = null; } a.nuss = null; const W = this.G.wertung; if (this.G.ziel.art === 'leben') { a.leben--; if (a.leben <= 0) { a.raus = true; a.rausT = this.t; } } else if (W.verlust) { const m = Math.min(a.p, Math.max(1, Math.round(a.p * W.verlust))); if (m > 0) { a.p -= m; if (von && !von.jagd) von.p += m; } } this.melde('erwischt', a, 0, von);
  }

  schritt(dt) {
    if (this.ende !== null) return; const G = this.G; this.t += dt; for (const a of this.A) { a.stumm = Math.max(0, a.stumm - dt); a.schutz = Math.max(0, a.schutz - dt); a.folgeT = Math.max(0, a.folgeT - dt); a.wurf = Math.max(0, a.wurf - dt); if (a.raus) continue; if (a.wer) { a.wer.denke(this, a, dt); const m = len(a.wx, a.wz), k = Math.min(1, dt * 7), v = a.stumm > 0 ? 0 : a.tempo * (a.traegt ? 0.88 : 1), q = m > 1 ? 1 / m : 1; if (a.stumm > 0) { a.vx *= 1 - 3 * dt; a.vz *= 1 - 3 * dt; } else { a.vx += (a.wx * q * v - a.vx) * k; a.vz += (a.wz * q * v - a.vz) * k; } a.x += a.vx * dt; a.z += a.vz * dt; } else if (a.stumm > 0) { const q = 1 - 3 * dt; a.vx *= q; a.vz *= q; a.x += a.vx * dt; a.z += a.vz * dt; } a.stoss = this._heraus(a, LEIB); a.weg += len(a.vx, a.vz) * dt; }
    this._begegnen(); for (const d of this.D) this._ding(d, dt); if (this.schlag) this._takt(dt); for (const l of this.L) if (l.zu > 0 && (l.zu -= dt) <= 0) l.an = 1; this._fuehrung();
    if (this.t >= this.T) this._schluss(null); else if (G.ziel.art === 'leben') { const L = this.A.filter((a) => !a.raus && !a.jagd); if (this.A[0].raus && (L.length || G.gegner.n === 0 || G.gegner.art === 'jaeger')) this._schluss(L.length === 1 ? L[0].i : -1); else if (L.length === 1 && G.gegner.n && G.gegner.art !== 'jaeger') this._schluss(L[0].i); }
  }
  _begegnen() {
    const A = this.A; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (a.raus || b.raus || a.luft || b.luft) continue; const dx = b.x - a.x, dz = b.z - a.z, l = len(dx, dz) || 0.01; if (l > LEIB * 2.1) continue; if (a.jagd !== b.jagd) { const o = a.jagd ? b : a, v = a.jagd ? a : b; this._erwischt(o, v, o.x - v.x, o.z - v.z); continue; } if ((a.dieb || b.dieb) && !(a.dieb && b.dieb)) { const v = a.dieb ? a : b, o = a.dieb ? b : a; if (o.p >= v.p || o.traegt) this._erwischt(o, v, o.x - v.x, o.z - v.z); } const w = (LEIB * 2.1 - l) / 2; if (b.wer) { b.x += (dx / l) * w; b.z += (dz / l) * w; } if (a.wer) { a.x -= (dx / l) * w; a.z -= (dz / l) * w; } }
  }

  _ding(d, dt) {
    const g = d.g, k = g.k; if (k === 'takt') return; if (!d.da) { if (d.bei) return; if (g.neu > 0 && (d.neuT -= dt) <= 0) { const q = this._frei(k === 'schieben' ? 1 : 0.7, k === 'schieben' ? 0.55 : 0.92); Object.assign(d, { x: q.x, z: q.z, zx: q.x, zz: q.z, vx: 0, vz: 0, da: true, alt: 0, letzter: -1 }); this.melde('neu', null, 0, d); } return; } d.alt += dt;
    if (d.flug > 0) { this._fliegt(d, dt); return; } if (k === 'schieben') { this._rollt(d, dt); return; } this._laeuft(d, dt); if (k === 'halten') { this._kreis(d, dt); return; }
    for (const a of this.A) { if (a.raus || a.jagd || a.stumm > 0 || a.luft) continue; const dx = d.x - a.x, dz = d.z - a.z, m = k === 'meiden' ? 0.95 : 1.15; if (dx * dx + dz * dz > m * m) continue; if (k === 'sammeln' || k === 'fangen') { this._punkte(a, this._wert(d), d); d.da = false; d.neuT = g.neu; d.weg = true; return; } if (k === 'tragen') { if (a.traegt) continue; a.traegt = d; d.bei = a; d.da = false; this.melde('nimmt', a, 0, d); return; } if (k === 'treffen') { if (a.nuss || a.wurf > 0) continue; a.nuss = d; d.bei = a; d.da = false; a.wurf = 0.3; this.melde('nimmt', a, 0, d); return; } if (k === 'meiden') { this._erwischt(a, null, a.x - d.x, a.z - d.z); } }
  }
  /** Wie Dinge sich bewegen */
  _laeuft(d, dt) {
    const g = d.g, f = this.G.feld, v = g.v; switch (g.lauf) {
      case 'kreist': { d.ph += (d.dr * v * dt) / Math.max(2, d.r0); const R = Math.min(d.r0, rand(f, d.ph) - 1); d.x = Math.sin(d.ph) * R; d.z = Math.cos(d.ph) * R; this._heraus(d, 0.5); break; }
      case 'wandert': { let dx = d.zx - d.x, dz = d.zz - d.z, l = len(dx, dz); if (l < 0.6) { const q = this._frei(); d.zx = q.x; d.zz = q.z; dx = q.x - d.x; dz = q.z - d.z; l = len(dx, dz) || 1; } d.vx += ((dx / l) * v - d.vx) * dt * 2.5; d.vz += ((dz / l) * v - d.vz) * dt * 2.5; d.x += d.vx * dt; d.z += d.vz * dt; if (this._heraus(d, 0.5)) { const q = this._frei(); d.zx = q.x; d.zz = q.z; } break; }
      case 'springt': { d.hopp -= dt; if (d.hopp <= 0) { d.hopp = 0.9 + 6 / (1 + v); const q = this._frei(); d.ax = d.x; d.az = d.z; const l = len(q.x - d.x, q.z - d.z) || 1, w = Math.min(l, 5.5); d.zx = d.x + ((q.x - d.x) / l) * w; d.zz = d.z + ((q.z - d.z) / l) * w; d.sprung = 0.5; } if (d.sprung > 0) { d.sprung -= dt; const k = Math.min(1, dt / Math.max(d.sprung + dt, 0.01)); d.x += (d.zx - d.x) * k; d.z += (d.zz - d.z) * k; this._heraus(d, 0.5); } break; }
      case 'flieht': case 'jagt': { let b = null, bl = 1e9; for (const a of this.A) { if (a.raus || (g.lauf === 'jagt' && (a.schutz > 0.3 || a.jagd))) continue; const l = len(a.x - d.x, a.z - d.z); if (l < bl) { bl = l; b = a; } } let wx = 0, wz = 0; if (g.lauf === 'flieht') { if (b && bl < 5.5) { wx = (d.x - b.x) / bl; wz = (d.z - b.z) / bl; const l = len(d.x, d.z), R = rand(f, Math.atan2(d.x, d.z)), am = klemm((l - R + 3.4) / 3.4, 0, 1); if (am > 0) { const s = Math.sign(wx * d.z - wz * d.x) || 1; wx = wx * (1 - am) + (s * d.z / l) * am - (d.x / l) * am * 0.5; wz = wz * (1 - am) - (s * d.x / l) * am - (d.z / l) * am * 0.5; } } else { d.ph += dt * 1.7; wx = Math.sin(d.ph) * 0.3; wz = Math.cos(d.ph * 0.8) * 0.3; } } else if (b) { wx = (b.x - d.x) / bl; wz = (b.z - d.z) / bl; } d.vx += (wx * v - d.vx) * dt * 5; d.vz += (wz * v - d.vz) * dt * 5; d.x += d.vx * dt; d.z += d.vz * dt; this._heraus(d, 0.5); break; } default:
    }
  }
  _rollt(d, dt) {
    for (const a of this.A) { if (a.raus || a.jagd) continue; const dx = d.x - a.x, dz = d.z - a.z, l = len(dx, dz) || 0.01, m = LEIB + 0.82; if (l < m) { const nx = dx / l, nz = dz / l, va = Math.max(0, a.vx * nx + a.vz * nz), vd = d.vx * nx + d.vz * nz; d.x = a.x + nx * m; d.z = a.z + nz * m; if (va * 1.18 > vd) { d.vx += nx * (va * 1.18 - vd); d.vz += nz * (va * 1.18 - vd); } if (d.letzter !== a.i) { d.letzter = a.i; this.melde('schubst', a, 0, d); } } } const q = Math.exp(-dt * 0.75); d.vx *= q; d.vz *= q; d.x += d.vx * dt; d.z += d.vz * dt; const vx = d.x, vz = d.z; if (this._heraus(d, 0.82)) { const nx = d.x - vx, nz = d.z - vz, l = len(nx, nz) || 1, vn = (d.vx * nx + d.vz * nz) / l; if (vn < 0) { d.vx -= (1.7 * vn * nx) / l; d.vz -= (1.7 * vn * nz) / l; } }
    for (const o of this.D) if (o !== d && o.da && o.g.k === 'schieben' && o.i > d.i) { const dx = o.x - d.x, dz = o.z - d.z, l = len(dx, dz) || 0.01; if (l < 1.64) { const w = (1.64 - l) / 2; d.x -= (dx / l) * w; d.z -= (dz / l) * w; o.x += (dx / l) * w; o.z += (dz / l) * w; const a = (d.vx - o.vx) * (dx / l) + (d.vz - o.vz) * (dz / l); if (a > 0) { d.vx -= (a * dx) / l; d.vz -= (a * dz) / l; o.vx += (a * dx) / l; o.vz += (a * dz) / l; } } }
    for (const h of this.loecher) if (len(h.x - d.x, h.z - d.z) < LOCH * 0.72) { const a = d.letzter >= 0 ? this.A[d.letzter] : null; if (a) this._punkte(a, this._wert(d), d); d.da = false; d.weg = true; d.neuT = Math.max(0.8, d.g.neu); return; }
  }
  _kreis(d, dt) { let n = 0, b = null; for (const a of this.A) if (!a.raus && !a.jagd && a.stumm <= 0 && len(a.x - d.x, a.z - d.z) < 2.35) { n++; b = a; } d.wer = n === 1 ? b.i : n > 1 ? -2 : -1; if (n === 1) { b.halt += dt; if (b.halt >= 1) { b.halt -= 1; this._punkte(b, d.g.wert, d); } } }
  /** Nuss im Flug: trifft eine Lampe */
  _fliegt(d, dt) { d.flug -= dt; d.x += d.vx * dt; d.z += d.vz * dt; for (const l of this.L) if (l.an && len(l.x - d.x, l.z - d.z) < 1.35) { l.an = 0; l.zu = 5.5; const a = this.A[d.letzter]; if (a) this._punkte(a, this._wert(d), d); d.da = false; d.neuT = Math.max(0.5, d.g.neu); d.flug = 0; return; } const l0 = len(d.x, d.z), R = rand(this.G.feld, Math.atan2(d.x, d.z)) - 0.6; if (d.flug <= 0 || l0 > R || this.S.some((s) => len(s[0] - d.x, s[1] - d.z) < s[2] + 0.2)) { d.flug = 0; d.vx = d.vz = 0; this._heraus(d, 0.7); } }
  _takt(dt) {
    this.taktT += dt; if (this.taktT < this.schlag) return; this.taktT -= this.schlag; this.schlagNr++; const p = this.platte; for (const a of this.A) { if (a.raus || a.jagd) continue; if (len(a.x - p.x, a.z - p.z) < PLATTE) this._punkte(a, p.g.wert, p); else a.folgeT = Math.min(a.folgeT, 0.01); } this.melde('schlag', null, 0, p); this._naechstePlatte();
  }
  /** Getragenes geht mit; im Nest zählt es. Nüsse fliegen los, sobald man auf eine Lampe zuläuft */
  _fuehrung() {
    for (const a of this.A) { if (a.traegt) { const d = a.traegt; d.x = a.x; d.z = a.z; if (len(a.x - a.nest[0], a.z - a.nest[1]) < NEST) { this._punkte(a, this._wert(d), d); d.bei = null; a.traegt = null; d.neuT = d.g.neu; d.weg = true; if (!d.g.neu) d.da = false; } } if (a.nuss) { const d = a.nuss, v = len(a.vx, a.vz); d.x = a.x; d.z = a.z; if (a.wurf <= 0 && v > 2) { const fx = a.vx / v, fz = a.vz / v; for (const l of this.L) { if (!l.an) continue; const dx = l.x - a.x, dz = l.z - a.z, w = len(dx, dz); if (w < 10 && w > 0.5 && (dx * fx + dz * fz) / w > 0.965) { d.vx = fx * 15; d.vz = fz * 15; d.x += fx * 0.8; d.z += fz * 0.8; d.flug = 0.85; d.letzter = a.i; d.da = true; d.bei = null; a.nuss = null; a.wurf = 0.4; this.melde('wirft', a, 0, d); break; } } } } }
    let b = 0; const A = this.A, wie = (a) => (this.G.ziel.art === 'leben' ? (a.raus ? -1e6 + (a.rausT || 0) : a.leben) : a.p); for (const a of A) if (!a.jagd && wie(a) > wie(A[b])) b = a.i; const vorn = A.some((a) => a.i !== b && !a.jagd && wie(a) === wie(A[b])) ? this.vorn : b; if (vorn !== this.vorn) { if (this.vorn >= 0 && this.t > 5) this.wechsel++; this.vorn = vorn; }
  }
  /** wer: Nummer des Siegers, −1: niemand, null: Die Zeit ist um */
  _schluss(wer) {
    const Z = this.G.ziel, A = this.A, ich = A[0]; if (wer === null) { if (Z.art === 'quote') wer = ich.p >= Z.n ? 0 : -1; else { const M = A.filter((a) => !a.jagd && !a.raus), w = (a) => (Z.art === 'leben' ? a.leben * 1000 : a.p); if (!M.length) wer = -1; else if (Z.art === 'leben' && (this.G.gegner.n === 0 || this.G.gegner.art === 'jaeger')) wer = ich.raus ? -1 : 0; else { const b = Math.max(...M.map(w)), S = M.filter((a) => w(a) === b); wer = S.length === 1 ? S[0].i : S.some((a) => a.i === 0) ? -2 : S[0].i; } } } this.ende = wer; this.melde('ende', null, wer);
  }
  get rest() { return Math.max(0, this.T - this.t); }
}
