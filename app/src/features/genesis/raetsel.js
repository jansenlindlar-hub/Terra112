// Die Rätsel der besonderen Orte. Jedes entsteht aus dem Ort selbst (aus seinen Maßen und einer Zahl, die nur ihm gehört)
// und ist immer lösbar: Es wird von der Lösung her gebaut.
//
//   lied     Steine singen eine Melodie. Hör zu und berühr sie in derselben Folge.
//   blick    Splitter schweben umher. Von einer einzigen Stelle aus gesehen werden sie zu einem Zeichen.
//   lichter  Der Ort hat seine Lichter verloren. Find sie wieder.
//   folge    Ein Licht will dir etwas zeigen. Bleib bei ihm.
//   strahl   Spiegel lenken einen Strahl von der Quelle zum Herzen. Dreh sie richtig.
//   schloss  Ein Schloss, das sich erinnert. Es reagiert auf jede Berührung, aber nicht jedes Mal gleich. Finde heraus, was es sich merkt.

import { Gelaende } from '../../evolve/orte.js';
import { rng } from '../../core/math.js';
import { kleinst, sackgassen, schloss as baueSchloss, unterschied, weg } from '../../kern/neun/geraet9.js';
import { artVon } from '../../kern/neun/eigenvorrat.js';
import { Spurlerner } from '../../kern/neun/spurlerner.js';

const TAU = 6.283185, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Zeichen als Linienzüge, −1 … 1 */
const bogen = (x, y, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
const ZEICHEN = [
  [bogen(0, 0, 1, 0, TAU, 14), bogen(0, 0, 0.32, 0, TAU, 6)], [Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 0.42 : 1; return [r * Math.cos(a), r * Math.sin(a)]; })],
  [Array.from({ length: 15 }, (_, i) => { const t = (i / 14) * TAU; return [0.95 * Math.sin(t) ** 3, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 + 0.1]; })], [bogen(0, -0.75, 1.25, 0.64, Math.PI - 0.64, 7), bogen(0, 0.75, 1.25, -0.64, -Math.PI + 0.64, 7), bogen(0, 0, 0.3, 0, TAU, 6)],
  [Array.from({ length: 18 }, (_, i) => { const a = i * 0.72, r = 0.08 + i * 0.054; return [r * Math.cos(a), r * Math.sin(a)]; })], [[[-0.87, -0.5], [0.87, -0.5], [0, 1], [-0.87, -0.5]], bogen(0, 0, 0.42, 0, TAU, 8)], [Array.from({ length: 17 }, (_, i) => { const t = (i / 16) * TAU; return [Math.sin(t), 0.72 * Math.sin(2 * t) * 0.8]; })],
];

/** Gemeinsames: Ort o, Darstellung O (orte.js), Klang K, Mitte H = Platz des Herzens in Weltkoordinaten */
class Raetsel {
  constructor({ o, O, K, stufe, H, farbe, toene, regel = null }) { Object.assign(this, { o, O, K, stufe, H, farbe, toene, regel }); this.rnd = rng(hash(o.id) ^ 0x3c1); this.fertig = false; this.t = 0; this.da = 0; this.init(); }
  welt(x, z) { const [a, b] = Gelaende.hinaus(this.o, x, z); return { x: a, z: b, y: this.O.hoehe(a, b) }; }
  /** Freie Stelle nahe (x, z) im Ort: nicht in etwas hinein */
  frei(x, z) { const p = this.welt(x, z); this.O.schiebe(p, 0.9, p.y); p.y = this.O.hoehe(p.x, p.z); return p; }
  /** Was man gerade berühren kann: { x, y, z, tu } */
  dinge() { return []; }
  ton(i, v = 0.2, l = 2.4) { this.K.stufe(this.toene[0], i, v, l, 0.4); }
  loese() { if (!this.fertig) { this.fertig = true; this.onfertig?.(); } }
  ende() {}
}
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

class Lied extends Raetsel {
  init() { const n = 4 + Math.min(2, Math.floor(this.stufe / 4)), m = 3 + Math.min(4, Math.floor(this.stufe / 2)); this.S = Array.from({ length: n }, (_, i) => ({ ...this.frei(this.H.lx + (i - (n - 1) / 2) * 3.4, this.H.lz + 6.5 - Math.abs(i - (n - 1) / 2) * 0.9), i, g: 0 })); this.M = []; while (this.M.length < m) { const k = Math.floor(this.rnd() * n); if (k !== this.M[this.M.length - 1]) this.M.push(k); } this.pos = 0; this.vor = -1; this.w = 1.2; this.falsch = 0; }
  update(dt, p, L) {
    this.t += dt; const d = Math.hypot(p.x - this.H.x, p.z - this.H.z); this.falsch = Math.max(0, this.falsch - dt); if (d < 17 && this.pos === 0 && !this.falsch) { if ((this.w -= dt) < 0) { this.vor++; if (this.vor >= this.M.length) { this.vor = -1; this.w = 5.5; } else { const s = this.S[this.M[this.vor]]; s.g = 1; this.ton(s.i, 0.15); this.w = 0.72; } } } else if (d > 26) { this.pos = 0; this.vor = -1; this.w = 1; }
    for (const s of this.S) { s.g = Math.max(0, s.g - dt * 1.5); const y = s.y + 1.35 + 0.12 * Math.sin(this.t * 1.1 + s.i), c = this.falsch ? [1, 0.15, 0.1] : this.farbe(s.i / this.S.length); L.kristall(s.x, y, s.z, 1.15, this.t * 0.4 + s.i, c, 0.35 + 1.5 * s.g); L.punkt(s.x, y, s.z, 0.9 + 2.6 * s.g, c, 0.16 + 0.8 * s.g); }
  }
  dinge() { return this.S.map((s) => ({ x: s.x, y: s.y + 1.4, z: s.z, r: 3.2, tu: () => { if (this.falsch) return; this.vor = -1; this.w = 4; s.g = 1; this.ton(s.i); if (s.i === this.M[this.pos]) { if (++this.pos >= this.M.length) this.loese(); } else { this.pos = 0; this.falsch = 1.1; this.w = 1.6; this.K.ton(92, 0.16, 1.2, 0.9); } } })); }
}
class Blick extends Raetsel {
  init() {
    const r = this.rnd, a = (r() < 0.5 ? 1 : -1) * (0.9 + 1.3 * r()), R = this.o.R * (0.4 + 0.25 * r()); this.V = this.frei(Math.sin(a) * R, Math.cos(a) * R); this.V.y += 2.1; const Z = ZEICHEN[Math.floor(r() * ZEICHEN.length)], tx = this.H.x - this.V.x, tz = this.H.z - this.V.z, l = Math.hypot(tx, tz) || 1, fx = tx / l, fz = tz / l, D = 26, G = 7.5, up = 6.5; this.dir = [fx, up / D, fz]; const n = Math.hypot(...this.dir); this.dir = this.dir.map((x) => x / n);
    this.T = []; for (const L of Z) for (let i = 0; i + 1 < L.length; i++) { const s = 0.55 + 1.15 * r(), P = [L[i], L[i + 1]].map(([u, v]) => { const x = this.V.x + fx * D - fz * u * G, y = this.V.y + up + v * G, z = this.V.z + fz * D + fx * u * G; return [this.V.x + (x - this.V.x) * s, Math.max(this.O.hoehe(this.V.x + (x - this.V.x) * s, this.V.z + (z - this.V.z) * s) + 0.4, this.V.y + (y - this.V.y) * s), this.V.z + (z - this.V.z) * s]; }); this.T.push({ P, s }); } this.halt = 0; this.such = 0;
  }
  update(dt, p, L, cam) {
    this.t += dt; const c = cam.position, d = Math.hypot(c.x - this.V.x, c.z - this.V.z), dy = Math.abs(c.y - this.V.y), e = cam.matrixWorld.elements, blick = -(e[8] * this.dir[0] + e[9] * this.dir[1] + e[10] * this.dir[2]), nah = 1 - glatt(1.2, 11, d); const nahH = Math.hypot(p.x - this.H.x, p.z - this.H.z) < 60; if (nahH) this.such += dt;
    const gut = d < 1.9 && dy < 1.6 && blick > 0.93; this.halt = gut ? this.halt + dt : Math.max(0, this.halt - dt * 2); this.s ||= this.K.summ(this.toene[0] / 2); this.s(nah * (0.35 + 0.65 * glatt(0.6, 0.97, blick))); const g = 0.4 + 1.3 * nah * glatt(0.7, 0.97, blick) + 2 * glatt(0, 0.9, this.halt);
    this.T.forEach((t, i) => { const [A, B] = t.P, w = 0.075 * t.s, y = 0; L.strahl(A[0], A[1] + y, A[2], B[0], B[1] + y, B[2], w, this.farbe((i / this.T.length) * 0.6), g); }); if (this.such > 75) L.punkt(this.V.x, this.V.y - 1.9, this.V.z, 1.5, this.farbe(0.5), 0.35 * glatt(75, 100, this.such) * (0.6 + 0.4 * Math.sin(this.t * 2)));
    if (this.halt > 0.9) this.loese();
  }
  ende() { this.s?.(null); this.s = null; }
}
class Lichter extends Raetsel {
  init() { const r = this.rnd, n = 5 + Math.min(3, Math.floor(this.stufe / 3)), H = this.o.hart || []; this.L = []; for (let i = 0; i < n; i++) { let q; if (H.length > 8 && r() < 0.65) { const k = Math.floor(r() * (H.length / 4)) * 4, x = H[k], z = H[k + 1], l = Math.hypot(x - this.o.x, z - this.o.z) || 1, m = H[k + 2] + 1.1, oben = r() < 0.35 && H[k + 3] - this.O.hoehe(x, z) < 26; q = oben ? { x, z, y: H[k + 3] + 0.9 } : { x: x + ((x - this.o.x) / l) * m, z: z + ((z - this.o.z) / l) * m }; if (!oben) q.y = this.O.hoehe(q.x, q.z) + 1; } else { const a = r() * TAU, R = this.o.R * (0.35 + 0.6 * r()); q = this.frei(Math.sin(a) * R, Math.cos(a) * R); q.y += 0.9 + (r() < 0.3 ? 3 + 5 * r() : 0); } this.L.push({ ...q, i, da: false, f: 0 }); } this.n = 0; }
  update(dt, p, L) { this.t += dt; for (const q of this.L) { if (q.da) { q.f = Math.min(1, q.f + dt * 0.5); const a = this.t * 0.8 + q.i * 1.3, k = q.f * q.f * (3 - 2 * q.f), x = q.x + (this.H.x + Math.cos(a) * 1.7 - q.x) * k, z = q.z + (this.H.z + Math.sin(a) * 1.7 - q.z) * k, y = q.y + (this.H.y + 1.7 - q.y) * k + 5 * k * (1 - k); L.punkt(x, y, z, 1, this.farbe(q.i / this.L.length), 1); continue; } const pu = 0.65 + 0.35 * Math.sin(this.t * 2.1 + q.i * 2), y = q.y + 0.2 * Math.sin(this.t + q.i); L.punkt(q.x, y, q.z, 1.5 * pu, this.farbe(q.i / this.L.length), 0.8); L.kristall(q.x, y, q.z, 0.34, this.t, this.farbe(q.i / this.L.length), 1.6); if (Math.hypot(p.x - q.x, p.z - q.z, p.y + 1 - q.y) < 2.9) { q.da = true; this.n++; this.ton(this.n - 1); this.onschritt?.(this.n, this.L.length); if (this.n >= this.L.length) setTimeout(() => this.loese(), 1800); } } }
}
class Folge extends Raetsel {
  init() { const r = this.rnd, n = 6 + Math.min(4, Math.floor(this.stufe / 3)), dreh = r() < 0.5 ? 1 : -1; let a = 0.35 * dreh; this.W = [{ x: this.H.x, y: this.H.y + 1.9, z: this.H.z }]; for (let i = 0; i < n; i++) { a += dreh * (0.7 + 0.5 * r()); const R = this.o.R * (0.3 + 0.62 * r()), q = this.frei(Math.sin(a) * R, Math.cos(a) * R); q.y += 1.6 + (r() < 0.35 ? 4 * r() : 0); this.W.push(q); } this.W.push({ ...this.W[0] }); this.k = 0; this.p = { ...this.W[0] }; this.spur = []; }
  update(dt, p, L) { this.t += dt; const Z = this.W[Math.min(this.k + 1, this.W.length - 1)], d = Math.hypot(p.x - this.p.x, p.z - this.p.z), geht = d < 11, v = geht ? 6.4 * klemm(1.3 - d / 14, 0.4, 1) : 0, dx = Z.x - this.p.x, dy = Z.y - this.p.y, dz = Z.z - this.p.z, l = Math.hypot(dx, dy, dz); if (l < 0.6) { if (this.k + 1 >= this.W.length - 1) { if (this.k > 0) this.loese(); return; } this.k++; this.ton(this.k); this.onschritt?.(this.k, this.W.length - 2); } else if (this.k > 0 || d < 4) { this.p.x += (dx / l) * v * dt; this.p.y += (dy / l) * v * dt; this.p.z += (dz / l) * v * dt; } this.p.y = Math.max(this.p.y, this.O.hoehe(this.p.x, this.p.z) + 1.1);
    const hue = geht || this.k === 0 ? 0 : 0.5 * Math.abs(Math.sin(this.t * 3)), y = this.p.y + 0.2 * Math.sin(this.t * 2.3) + hue; L.punkt(this.p.x, y, this.p.z, 2.1, this.farbe(0.3), 1.1); L.punkt(this.p.x + 0.4 * Math.cos(this.t * 3), y + 0.3 * Math.sin(this.t * 4), this.p.z + 0.4 * Math.sin(this.t * 3), 0.5, this.farbe(0.9), 1); if ((this._s = (this._s || 0) + dt) > 0.12) { this._s = 0; this.spur.push([this.p.x, y, this.p.z, 1]); if (this.spur.length > 34) this.spur.shift(); } for (const s of this.spur) { s[3] -= dt * 0.28; if (s[3] > 0) L.punkt(s[0], s[1], s[2], 0.55 * s[3], this.farbe(0.3), 0.7 * s[3]); } }
}
/** Kristalle weiterdrehen, bis der Strahl jeden einmal trifft. Je Kristall: Z mögliche Ziele, k worauf er zeigt, nach das richtige (x, y, z bleiben sein Ort) */
class Strahl extends Raetsel {
  init() { const r = this.rnd, k = 3 + Math.min(3, Math.floor(this.stufe / 3)); this.N = []; const Q = this.frei(this.H.lx + (r() < 0.5 ? -1 : 1) * 15, this.H.lz + 13); this.N.push({ ...Q, quelle: true }); for (let i = 0; i < k; i++) { const a = -1.9 + (3.8 * (i + 0.5)) / k + (r() - 0.5) * 0.35, R = 9 + 7 * r(); this.N.push({ ...this.frei(this.H.lx + Math.sin(a) * R, this.H.lz + Math.cos(a) * R) }); } this.N.push({ x: this.H.x, y: this.H.y - 0.3, z: this.H.z, herz: true }); const n = this.N.length, w = Array.from({ length: k }, (_, i) => i + 1).sort(() => r() - 0.5), kette = [0, ...w, n - 1]; for (let i = 0; i < n - 1; i++) { const nach = kette[kette.indexOf(i) + 1], rest = Array.from({ length: n - 1 }, (_, j) => j + 1).filter((j) => j !== i && j !== nach).sort(() => r() - 0.5).slice(0, 3); this.N[i].Z = [...rest, nach].sort(() => r() - 0.5); this.N[i].nach = nach; this.N[i].k = this.N[i].Z[0] === nach ? 1 : 0; this.N[i].w = null; } this.N[0].k = this.N[0].Z.indexOf(this.N[0].nach); this.h = 2.1; for (let v = 0; v < 12 && this._voll(); v++) { const q = this.N[1 + (v % k)]; q.k = (q.k + 1) % q.Z.length; } } // auf Umwegen kann der Strahl zufällig schon alles treffen: dann verstellen
  _voll() { const W = this._weg(); return W.length === this.N.length && !!this.N[W[W.length - 1]].herz; }
  _weg() { const W = [0]; let i = 0; while (!this.N[i].herz && W.length < 12) { i = this.N[i].Z[this.N[i].k]; if (W.includes(i)) break; W.push(i); } return W; }
  update(dt, p, L) {
    this.t += dt; const W = this._weg(), alle = W.length === this.N.length && this.N[W[W.length - 1]].herz; for (let i = 0; i + 1 < W.length; i++) { const a = this.N[W[i]], b = this.N[W[i + 1]]; L.strahl(a.x, a.y + this.h, a.z, b.x, b.y + this.h, b.z, 0.07, this.farbe(0.1 + i * 0.12), 1.5 + 0.4 * Math.sin(this.t * 5 - i)); }
    this.N.forEach((q, i) => { if (q.herz) return; const an = W.includes(i), z = this.N[q.Z[q.k]], a = Math.atan2(z.x - q.x, z.z - q.z); q.w = q.w === null ? a : q.w + Math.atan2(Math.sin(a - q.w), Math.cos(a - q.w)) * Math.min(1, dt * 6); L.kristall(q.x, q.y + this.h, q.z, q.quelle ? 1.5 : 1.25, q.w, this.farbe(an ? 0.1 : 0.7), an ? 1.3 : 0.45); L.punkt(q.x, q.y + this.h, q.z, an ? 2.2 : 1, this.farbe(an ? 0.1 : 0.7), an ? 0.7 : 0.15); if (!an) L.strahl(q.x, q.y + this.h, q.z, q.x + Math.sin(q.w) * 2.6, q.y + this.h, q.z + Math.cos(q.w) * 2.6, 0.035, this.farbe(0.7), 0.6, true); });
    if (alle && !this._ok) { this._ok = true; setTimeout(() => this.loese(), 700); }
  }
  dinge() { return this._ok ? [] : this.N.filter((q) => !q.herz && !q.quelle).map((q) => ({ x: q.x, y: q.y + this.h, z: q.z, r: 3.4, tu: () => { q.k = (q.k + 1) % q.Z.length; this.ton(q.k + 1, 0.12, 1.2); } })); }
}
/**
 * Das Schloss ist eine kleine Maschine mit Gedächtnis (geraet9.js). Eine Lösung ist bewiesen, eine Sackgasse gibt es nicht. Die Kerben um das Herz zeigen, wie nah man ihr ist.
 * GENESIS sieht genau dasselbe wie der Spieler und lernt aus denselben Berührungen mit. Wer nicht weiterweiß, bekommt von ihr die Probe, die am meisten verrät, nicht die Lösung
 */
class Schloss extends Raetsel {
  init() {
    const eigen = this.regel?.D && this.regel.k <= 6 && weg(this.regel) && !sackgassen(this.regel) ? this.regel : null; this.G = eigen || baueSchloss(this.rnd, 4 + (this.stufe > 5 ? 1 : 0), this.stufe); this.eigen = !!eigen; const n = this.G.k; this.S = Array.from({ length: n }, (_, i) => ({ ...this.frei(this.H.lx + (i - (n - 1) / 2) * 3.4, this.H.lz + 6.5 - Math.abs(i - (n - 1) / 2) * 0.9), i, g: 0 }));
    this.fern = this.G.D.map((_, s) => weg(this.G, 1, s).length); this.max = Math.max(...this.fern); this.z = 0; this.tat = []; this.sah = [this.max - this.fern[0]]; this.ruhe = 0; this.hell = this.sah[0]; this.zeig = null; this.gesagt = 0; this.blink = 0;
  }
  update(dt, p, L) {
    this.t += dt; const nah = Math.hypot(p.x - this.H.x, p.z - this.H.z) < 24, jetzt = this.max - this.fern[this.z]; this.hell += (jetzt - this.hell) * Math.min(1, dt * 5); this.blink = Math.max(0, this.blink - dt); if (nah) { this.ruhe += dt; if (this.tat.length && !this.fertig) this._denke(); }
    for (let i = 0; i < this.max; i++) { const a = (i / this.max) * TAU + this.t * 0.12, an = klemm(this.hell - i, 0, 1), x = this.H.x + 1.7 * Math.cos(a), z = this.H.z + 1.7 * Math.sin(a), y = this.H.y + 1.5 + 0.08 * Math.sin(this.t * 1.7 + i); L.kristall(x, y, z, 0.3 + 0.12 * an, a, this.farbe(0.12), 0.25 + 1.9 * an); if (an > 0.05) L.punkt(x, y, z, 1.4 * an, this.farbe(0.12), 0.9 * an); }
    for (const s of this.S) { s.g = Math.max(0, s.g - dt * 1.6); const rat = this.zeig && this.zeig.w[this.zeig.i] === s.i ? 0.5 + 0.5 * Math.sin(this.t * 5) : 0, y = s.y + 1.35 + 0.12 * Math.sin(this.t * 1.1 + s.i), c = this.farbe(s.i / this.S.length); L.kristall(s.x, y, s.z, 1.15, this.t * 0.4 + s.i, c, 0.35 + 1.5 * s.g + 0.9 * rat); L.punkt(s.x, y, s.z, 0.9 + 2.6 * s.g + 1.4 * rat, c, 0.16 + 0.8 * s.g + 0.5 * rat); }
    if (nah && this.ruhe > (this.tat.length < 4 ? 30 : 13) && !this.zeig && !this.fertig) this._rat();
  }
  /** Sie denkt mit, in kleinen Stücken zwischen den Bildern (höchstens etwa eine Millisekunde), aus genau dem, was der Spieler auch gesehen hat */
  _denke() { const S = (this.S9 ||= new Spurlerner(this.G.k, { vorrat: 45000, je: 15000, merke: 5, zustaende: 8, wichtig: this.G.k - 1 })); if (!S.S.length) S.zeig([], [this.sah[0]]); while (S.S[0].tat.length < this.tat.length) { const i = S.S[0].tat.length; S.weiter(this.tat[i], this.sah[i + 1]); this.satt = false; } if (!this.satt) { S.ueberlege(); this.satt = !S.leer; } else if (this.geklaert !== this.tat.length) { this.geklaert = this.tat.length; S.klaere({ grenze: 15000 }); } }
  /** Hat sie das Schloss wirklich verstanden? Vollständig verglichen, nicht an der Lösung gemessen; was nach dem Öffnen käme, zählt nicht mit. Nur dann behält sie seine Form */
  _verstanden() { for (let i = 0; i < 12 && !(this.satt && this.geklaert === this.tat.length); i++) this._denke(); const h = this.S9?.beste; if (!h) return null; const k = this.G.k, bis = (D, Y) => ({ k, D: D.map((z, s) => (Y[s] === this.max ? z.map(() => s) : z)), Y }), G = kleinst(bis(this.G.D, this.fern.map((f) => this.max - f))); return unterschied(G, bis(h.D, h.Y.map((y) => y ?? -1))) === null ? JSON.stringify(artVon(G.D)) : null; }
  /** Rat holen: die Folge, bei der sich ihre Vermutungen am stärksten widersprechen; gezeigt wird immer nur der nächste Stein */
  _rat() {
    this.ruhe = 0; if (this.gesagt === 0 && this.eigen && this.regel?.nacht) { this.gesagt = 1; this.onsage?.('Dieses Schloss habe ich in einer Nachtschicht erfunden. Wie es aufgeht, finden wir zusammen heraus.', 7000); return; } if (this.gesagt === 0 && !this.eigen) { this.gesagt = 1; this.onsage?.(this.G.spruch, 7000); return; } if (this.tat.length < 3) { this.onsage?.('Berühr die Steine und achte auf die Kerben am Herzen.', 5000); return; }
    /* Niemand soll hier festsitzen: Nach langer Suche gibt das Schloss selbst nach. Das ist dann kein Schluss von GENESIS, und so heißt es auch */ if (this.tat.length > 25) { this.zeig = { w: weg(this.G, 1, this.z), i: 0 }; this.hat = (this.hat || 0) + 1; this.onsage?.('Das Schloss gibt nach und verrät dir den nächsten Stein.', 6000); return; }
    const S = this.S9, h = S?.beste; if (!h) { this.onsage?.('Ich verstehe es auch noch nicht. Jede Berührung hilft uns.', 5000); return; } let z = 0; for (const x of this.tat) z = h.D[z][x]; const naechste = this._probe(S, z); if (!naechste) { this.onsage?.('Ich verstehe es auch noch nicht. Jede Berührung hilft uns.', 5000); return; } this.zeig = { w: naechste.w, i: 0 }; this.hat = (this.hat || 0) + 1; this.onsage?.(naechste.streit ? `Ich habe ${naechste.zahl} Vermutungen. An dem leuchtenden Stein gehen sie auseinander.` : naechste.neu ? 'Das hier haben wir noch nie versucht. Probier den leuchtenden Stein.' : 'Ich glaube, ich weiß, was es sich merkt. Probier den leuchtenden Stein.', 6500);
  }
  /** Von hier aus weiter, denn zurücksetzen lässt sich das Schloss nicht: erst eine Stelle, an der die Vermutungen verschiedene Kerben erwarten, sonst der vermutete Weg */
  _probe(S, z0) { const H = [...new Set([S.beste, ...S.H, ...(S.R?.rivalen || [])])], Z0 = H.map((h) => this.tat.reduce((z, x) => h.D[z][x], 0)), Q = [[Z0, []]], da = new Set([Z0.join()]); for (const [Z, w] of Q) { if (w.length && new Set(Z.map((z, i) => H[i].Y[z])).size > 1) return { w, streit: true, zahl: H.length }; if (w.length > 4 || Q.length > 900) continue; for (let x = 0; x < S.k; x++) { const N = Z.map((z, i) => H[i].D[z][x]), s = N.join(); if (da.has(s)) continue; da.add(s); Q.push([N, [...w, x]]); } } const h = H[0], w = weg({ k: S.k, D: h.D, Y: h.Y.map((y) => +(y === this.max)) }, 1, z0); if (w?.length) return { w, streit: false }; /* Keine Vermutung kennt den Weg: dorthin, wo sie noch nie hingesehen haben */ const N = new Set(); this.tat.reduce((z, x) => { N.add(`${z}|${x}`); return h.D[z][x]; }, 0); const R = [[z0, []]], war = new Set([z0]); for (const [z, v] of R) for (let x = 0; x < S.k; x++) { const t = h.D[z][x], u = [...v, x]; if (!N.has(`${z}|${x}`)) return { w: u, streit: false, neu: true }; if (!war.has(t)) { war.add(t); R.push([t, u]); } } return null; }
  dinge() { return this.fertig ? [] : this.S.map((s) => ({ x: s.x, y: s.y + 1.4, z: s.z, r: 3.2, tu: () => { if (this.fertig) return; s.g = 1; this.ruhe = 0; this.ton(s.i); const vor = this.fern[this.z]; this.z = this.G.D[this.z][s.i]; this.tat.push(s.i); this.sah.push(this.max - this.fern[this.z]); if (this.zeig) { if (this.zeig.w[this.zeig.i] === s.i && this.zeig.i + 1 < this.zeig.w.length) this.zeig.i++; else this.zeig = null; } const nun = this.fern[this.z]; if (nun < vor) this.K.stufe(this.toene[0] * 2, this.max - nun, 0.1, 1.6, 0.4); else if (nun > vor) this.K.ton(98, 0.12, 0.9, 0.8); if (this.G.Y[this.z]) { this.onoffen?.({ beruehrungen: this.tat.length, bestens: this.fern[0], hilfen: this.hat || 0, eigen: this.eigen, nacht: !!this.regel?.nacht && this.eigen, form: this._verstanden() }); setTimeout(() => this.loese(), 650); } } })); }
}
export const RAETSEL = { lied: Lied, blick: Blick, lichter: Lichter, folge: Folge, strahl: Strahl, schloss: Schloss };
