// Der Baukasten der Abenteuer: was man in einer Geschichte tun kann. Jeder Schritt ist reine Rechnung – er kennt den Boden, einen Ort und jemanden, der dort
// umhergeht, sonst nichts. Darum läuft derselbe Schritt in der Welt und im Probelauf (dichter.js), in dem gerechnete Wanderer jede Geschichte durchspielen,
// bevor man sie zu sehen bekommt.
//
//   folgen    Ein Licht zieht nur weiter, solange man stillsteht. Manche zeigen sich nur nachts.
//   tragen    Etwas wird mit jedem Schritt schwerer. Unterwegs gibt es Steine zum Absetzen.
//   begleiten Jemand geht mit, bleibt stehen, wo eine Erinnerung ist, und braucht dann dein Licht.
//   echo      Der Ort klopft einen Takt. Man antwortet mit einem Finger.
//   flamme    Eine Flamme von Lampe zu Lampe tragen. Wer rennt, dem geht sie aus.
//   spur      Zeichen am Boden. Die echten atmen, die falschen stehen still.
//   tarnen    Etwas Scheues. Man darf nur näher, wenn es wegsieht – oder wenn es einen für einen Stein hält.
//   wache     Sich setzen und bleiben, während die Zeit vergeht.
//   stimmen   Drei Bewohner fragen. Jeder sieht es anders.
//   spiel     Das Spiel dieses Ortes als Prüfung (spiele/).
//
// W, die Welt eines Schritts: R Halbmesser · mitte, herz { x, z } · h(x, z) Boden · frei(quer, längs) → { x, y, z } Meter vom Ort aus, gedreht wie er, nie im Wasser oder in
// einem Hindernis · welt(x, z) dasselbe für einen Punkt der Welt · schiebe(x, z) aus Hindernissen heraus · farbe(0…1) · ton(i, v, l) · nacht() 0…1 · nachtwarten() ·
// uhr(stunden) · schwer(0…1) · figur(wer, x, z, yaw, geht) führt 'a' oder 'b' · wo(wer) wo jemand steht · erinnere(i) · aussage(wer, i) · hinweis(schlüssel) ·
// stand(schlüssel), spielOrt(schlüssel) für das Spiel des Orts. P: { x, y, z, tempo, tarnung }.
//
// Jeder Schritt kann sagen, wohin es geht (ziel), was man ansehen sollte (schau) und was ein Wanderer jetzt täte (rat).

import { klemm, streu, wuerfel } from '../spiele/bahn.js';

const TAU = 6.283185, weit = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Eine Gestalt aus Licht: Kopf, Rumpf, Arme, Beine. geht 0…1: Schrittweite, hebt 0…1: Sie winkt */
export function gestalt(L, x, y, z, yaw, t, f, a, gr = 1, geht = 0, hebt = 0) {
  if (a < 0.01) return; const c = Math.cos(yaw), s = Math.sin(yaw), p = (q, h, v, g, k) => L.punkt(x + (q * c + v * s) * gr, y + h * gr, z + (v * c - q * s) * gr, g * gr, f, a * k), auf = geht * 0.04 * Math.abs(Math.sin(t * 5.2)); p(0, 1.68 + auf, 0.02, 0.62, 0.8); p(0, 1.68 + auf, 0.02, 0.28, 1); for (let i = 0; i < 5; i++) p(0, 0.88 + i * 0.15 + auf, 0, 0.4 + (i > 2 ? 0.08 : 0), 0.62);
  for (const e of [-1, 1]) { const w = geht * 0.55 * Math.sin(t * 5.2 + (e > 0 ? Math.PI : 0)), hoch = e > 0 ? hebt : 0; for (let j = 0; j < 4; j++) { const u = -w * (1 - hoch), b = 2.5 * hoch + 0.18 * hoch * Math.sin(t * 7); p(e * (0.2 + 0.19 * j * Math.sin(b + 0.12)), 1.44 + auf - 0.19 * j * Math.cos(b) * Math.cos(u), 0.19 * j * Math.sin(u) + 0.05 * hoch, 0.27, 0.7); } for (let j = 0; j < 5; j++) p(e * 0.1, 0.78 + auf - 0.185 * j * Math.cos(w), 0.185 * j * Math.sin(w), 0.29, 0.66 - 0.06 * j); }
}

class Schritt {
  constructor(W, q) { this.W = W; this.q = q; this.r = wuerfel(streu(`${q.k}/${q.s}`)); this.t = 0; this.fertig = false; this.still = 0; this.fehl = 0; this.init(); }
  /** Stelle im Abstand r (Teile des Halbmessers) in Richtung a */
  dort(r, a) { return this.W.frei(Math.sin(a) * r * this.W.R, Math.cos(a) * r * this.W.R); }
  /** Ein Ziel, das man von weitem findet */
  leuchtet(L, Z) { const f = this.W.farbe(0.3), a = 0.3 + 0.12 * Math.sin(this.t * 1.8); L.punkt(Z.x, Z.y + 1.4, Z.z, 3.4, f, a); L.strahl(Z.x, Z.y, Z.z, Z.x, Z.y + 16, Z.z, 0.34, f, 0.9 * a, true); for (let i = 0; i < 7; i++) { const w = i * 0.898 + this.t * 0.4; L.punkt(Z.x + 1.5 * Math.cos(w), Z.y + 0.25 + 0.12 * Math.sin(this.t * 2 + i), Z.z + 1.5 * Math.sin(w), 0.4, f, 0.8); } }
  ruhig(dt, P) { this.still = P.tempo < 0.45 ? this.still + dt : 0; }
  init() {}
  /** Wohin als Nächstes (für die kleinen Lichter, die einem den Weg zeigen) */
  ziel() { return null; }
  /** Was ansehen, wenn man stillsteht? Die Kamera rückt dann zur Seite, damit die eigene Figur es nicht verdeckt */
  schau() { return null; }
  /** Was täte ein Wanderer jetzt? { x, z, tempo } hingehen · { warte } · { tu } berühren */
  rat() { return { warte: true }; }
  ende() {}
}

class Folgen extends Schritt {
  init() { const { r, q } = this, dreh = r() < 0.5 ? 1 : -1; let a = r() * TAU; this.X = []; for (let i = 0; i <= q.n; i++) { a += dreh * (0.45 + 0.6 * r()); this.X.push(this.dort(0.4 + 0.62 * r(), a)); } this.k = 0; this.p = { ...this.X[0] }; this.flug = false; this.sp = []; this.spT = 0; }
  get tag() { return !!this.q.nacht && this.W.nacht() < 0.4; }
  update(dt, P, L, nah) {
    this.t += dt; this.ruhig(dt, P); const { W, p, X } = this, d = weit(P, p); if (this.tag) { if (d < 34) nah?.push({ x: P.x, y: P.y + 1, z: P.z, r: 9, was: 'abNacht', tu: () => W.nachtwarten() }); L?.punkt(p.x, p.y + 0.6, p.z, 0.5, W.farbe(0.6), 0.16); return; }
    if (!this.flug) { if (d < 7.5 && this.still > 0.5) { if (this.k >= X.length - 1) { this.fertig = true; W.ton(6, 0.2, 3); return; } this.flug = true; W.ton(this.k, 0.13, 1.6); } } else { const Z = X[this.k + 1], l = weit(p, Z); if (this.still > 0.2) { const v = Math.min(l, 6.2 * dt); if (l > 1e-3) { p.x += ((Z.x - p.x) / l) * v; p.z += ((Z.z - p.z) / l) * v; } p.y += (W.h(p.x, p.z) - p.y) * Math.min(1, dt * 4); } if (l < 0.5) { this.k++; this.flug = false; } }
    if (!L) return; const zagt = this.flug && this.still < 0.2, y = p.y + 2.7 + 0.22 * Math.sin(this.t * 2.1) + (this.flug ? 0.7 : 0), hell = zagt ? 0.35 + 0.25 * Math.sin(this.t * 19) : 1; L.punkt(p.x, y, p.z, 3, W.farbe(0.3), 0.8 * hell); L.kristall(p.x, y, p.z, 0.42, this.t * 1.3, W.farbe(0.3), 1.6 * hell); L.punkt(p.x + 0.45 * Math.cos(this.t * 2.6), y + 0.3 * Math.sin(this.t * 3.7), p.z + 0.45 * Math.sin(this.t * 2.6), 0.5, W.farbe(0.85), hell); if ((this.spT -= dt) < 0) { this.spT = 0.13; this.sp.push([p.x, y, p.z, 1]); if (this.sp.length > 30) this.sp.shift(); } for (const s of this.sp) { s[3] -= dt * 0.3; if (s[3] > 0) L.punkt(s[0], s[1], s[2], 0.5 * s[3], W.farbe(0.3), 0.6 * s[3]); }
  }
  ziel() { return this.flug ? null : this.p; }
  schau() { return { x: this.p.x, y: this.p.y + 2.7, z: this.p.z }; }
  rat(P) { if (this.tag) return weit(P, this.p) < 26 ? { tu: true } : { x: this.p.x, z: this.p.z, tempo: 4.4 }; return this.flug || weit(P, this.p) < 6 ? { warte: true } : { x: this.p.x, z: this.p.z, tempo: 3.6 }; }
}

class Tragen extends Schritt {
  init() { const { r, q } = this, a = r() * TAU; this.A = this.dort(0.75 + 0.3 * r(), a); this.Z = q.heim ? { ...this.W.herz } : this.dort(0.6 + 0.3 * r(), a + Math.PI + (r() - 0.5)); this.steine = Array.from({ length: q.n }, (_, i) => { const u = (i + 1) / (q.n + 1), l = weit(this.A, this.Z), s = (r() - 0.5) * 0.22 * l, dx = (this.Z.x - this.A.x) / l, dz = (this.Z.z - this.A.z) / l, x = this.A.x + (this.Z.x - this.A.x) * u - dz * s, z = this.A.z + (this.Z.z - this.A.z) * u + dx * s; return { ...this.W.welt(x, z), an: true }; }); this.hat = false; this.weg = 0; this.g = 0.1; }
  update(dt, P, L, nah) {
    this.t += dt; this.ruhig(dt, P); const { W } = this; if (!this.hat) { const y = this.A.y + 1.1 + 0.1 * Math.sin(this.t * 1.6); nah?.push({ x: this.A.x, y, z: this.A.z, r: 3.4, was: 'abNehmen', tu: () => { this.hat = true; this.vor = { x: P.x, z: P.z }; W.ton(2, 0.2, 2.4); } }); if (L) { L.kristall(this.A.x, y, this.A.z, 0.75, this.t * 0.7, W.farbe(0.15), 1.4); L.punkt(this.A.x, y, this.A.z, 2.4, W.farbe(0.15), 0.5); L.strahl(this.A.x, y - 1, this.A.z, this.A.x, y + 11, this.A.z, 0.12, W.farbe(0.15), 0.4, true); } return; }
    this.weg += Math.min(3, Math.hypot(P.x - this.vor.x, P.z - this.vor.z)); this.vor = { x: P.x, z: P.z }; this.g = klemm(0.1 + this.weg / 44, 0, 1); W.schwer(this.g); this.steine.forEach((s, i) => { if (s.an && weit(P, s) < 3 && this.still > 1.4) { s.an = false; this.weg = 0; W.ton(4 + i, 0.18, 2.6); W.erinnere(i); } if (L) { L.kristall(s.x, s.y + 0.35, s.z, 0.6, 0.6 + i, W.farbe(0.6), s.an ? 0.7 : 0.25); if (s.an) L.punkt(s.x, s.y + 0.5, s.z, 1.3 + 0.7 * this.g, W.farbe(0.6), (0.25 + 0.45 * this.g) * (0.7 + 0.3 * Math.sin(this.t * 2.4))); } });
    if (L) { const y = P.y + 2.1 - 0.55 * this.g + 0.06 * Math.sin(this.t * 3); L.kristall(P.x, y, P.z, 0.6 + 0.35 * this.g, this.t * 0.8, W.farbe(0.15), 1.5 - 0.6 * this.g); L.punkt(P.x, y, P.z, 1.8, W.farbe(0.15), 0.45); this.leuchtet(L, this.Z); }
    if (weit(P, this.Z) < 3.2) { this.fertig = true; W.schwer(0); W.ton(6, 0.22, 3); }
  }
  schau() { return this.hat ? null : { x: this.A.x, y: this.A.y + 1.1, z: this.A.z }; }
  ziel() { return !this.hat ? this.A : this.g > 0.75 ? this.steine.find((s) => s.an) || this.Z : this.Z; }
  rat(P) { if (!this.hat) return weit(P, this.A) < 2.6 ? { tu: true } : { x: this.A.x, z: this.A.z, tempo: 4.4 }; const s = this.g > 0.55 && this.steine.find((q) => q.an && weit(q, this.Z) < weit(P, this.Z) + 6); if (s) return weit(P, s) < 2.4 ? { warte: true } : { x: s.x, z: s.z, tempo: 5 }; return { x: this.Z.x, z: this.Z.z, tempo: 5 }; }
  ende() { this.W.schwer(0); }
}

class Begleiten extends Schritt {
  init() { const { r, q, W } = this, a = r() * TAU, s = W.wo(q.wen); this.A = s ? { ...s } : this.dort(0.7, a); const w = Math.atan2(this.A.x - W.mitte.x, this.A.z - W.mitte.z); this.Z = q.heim ? { ...W.herz } : this._fern(w); this.p = { x: this.A.x, z: this.A.z }; this.yaw = 0; this.H = Array.from({ length: q.n }, (_, i) => { const u = (i + 1) / (q.n + 1); return { ...W.welt(this.A.x + (this.Z.x - this.A.x) * u + (r() - 0.5) * 9, this.A.z + (this.Z.z - this.A.z) * u + (r() - 0.5) * 9), an: true }; }); this.zagt = -1; this.los = false; this.fern = 0; }
  /** Weit genug weg, dass es ein Gang wird */
  _fern(w) { let b = null, bl = 0; for (let i = 0; i < 7; i++) { const p = this.dort(0.55 + 0.4 * this.r(), this.r() * TAU), l = weit(p, this.A); if (l > bl && l < 130) { bl = l; b = p; } } void w; return b || this.dort(0.6, this.r() * TAU); }
  update(dt, P, L, nah) {
    this.t += dt; this.ruhig(dt, P); const { W, p } = this, d = Math.hypot(P.x - p.x, P.z - p.z); let geht = false; if (!this.los) { nah?.push({ x: p.x, y: W.h(p.x, p.z) + 1, z: p.z, r: 3.6, was: 'abKomm', tu: () => { this.los = true; W.ton(1, 0.14, 2); } }); }
    else if (this.zagt >= 0) { const h = this.H[this.zagt]; if (d < 3.4 && this.still > 1.2) { h.an = false; W.erinnere(this.zagt); W.ton(3 + this.zagt, 0.16, 2.6); this.zagt = -1; } } else { this.fern = d > 17 ? this.fern + dt : 0; if (this.fern > 3.5) { this.fern = -9; W.hinweis('ab_h_warte'); } if (d > 2.4 && d < 26) { const v = Math.min(d - 2, Math.min(4.8, 1 + (d - 2) * 0.9) * dt), n = W.schiebe(p.x + ((P.x - p.x) / d) * v, p.z + ((P.z - p.z) / d) * v); p.x = n.x; p.z = n.z; geht = true; } const i = this.H.findIndex((h) => h.an && Math.hypot(h.x - p.x, h.z - p.z) < 7); if (i >= 0) this.zagt = i; if (Math.hypot(p.x - this.Z.x, p.z - this.Z.z) < 4.6) { this.fertig = true; W.ton(6, 0.2, 3); } }
    const w = Math.atan2(P.x - p.x, P.z - p.z); this.yaw += Math.atan2(Math.sin(w - this.yaw), Math.cos(w - this.yaw)) * Math.min(1, dt * 5); W.figur(this.q.wen, p.x, p.z, this.yaw, geht); if (!L) return; const y = W.h(p.x, p.z); if (this.zagt >= 0) L.punkt(p.x, y + 1, p.z, 2.4, W.farbe(0.6), 0.2 + 0.15 * Math.sin(this.t * 6)); if (this.los) this.leuchtet(L, this.Z); for (const h of this.H) if (h.an) L.punkt(h.x, h.y + 0.7, h.z, 0.9, W.farbe(0.6), 0.25);
  }
  schau() { return !this.los || this.zagt >= 0 ? { x: this.p.x, y: this.W.h(this.p.x, this.p.z) + 1.5, z: this.p.z } : null; }
  ziel() { return this.los && this.zagt < 0 ? this.Z : { x: this.p.x, y: this.W.h(this.p.x, this.p.z), z: this.p.z }; }
  rat(P) { const d = Math.hypot(P.x - this.p.x, P.z - this.p.z); if (!this.los) return d < 2.6 ? { tu: true } : { x: this.p.x, z: this.p.z, tempo: 4.4 }; if (this.zagt >= 0 || d > 12) return d < 2.8 ? { warte: true } : { x: this.p.x, z: this.p.z, tempo: 3.4 }; return { x: this.Z.x, z: this.Z.z, tempo: 3.2 }; }
}

class Echo extends Schritt {
  init() { const { r, q } = this; this.S = this.dort(0.35 + 0.35 * r(), r() * TAU); this.M = Array.from({ length: q.n }, (_, i) => Array.from({ length: 2 + i }, () => [0.45, 0.45, 0.9, 0.9, 1.35][Math.floor(r() * 5)])); this.runde = 0; this.wie = 1; this._ruf(1); }
  _ruf(w = 1.4) { this.st = 'ruf'; this.u = -w; this.j = 0; this.T = []; this.g = 0; }
  get takt() { let s = 0; return [0, ...this.M[this.runde].map((x) => (s += x * this.wie))]; }
  update(dt, P, L, nah) {
    this.t += dt; const { W, S } = this, d = weit(P, S), y = S.y + 2.9; this.g = Math.max(0, this.g - dt * 3.4); if (d > 13) { this._ruf(0.6); } else { this.u += dt; const T = this.takt; if (this.st === 'ruf') { while (this.j < T.length && this.u >= T[this.j]) { this.j++; this.g = 1; W.ton(1 + (this.runde % 3), 0.2, 0.9); } if (this.j >= T.length && this.u > T.at(-1) + 0.75) { this.st = 'hoert'; this.u = 0; this.letzt = 0; } } else if (this.u - this.letzt > 4.6) this._ruf(0.5); }
    if (this.st === 'hoert' && nah) nah.push({ x: S.x, y: S.y + 1, z: S.z, r: 14, was: 'abAntworten', tu: () => this.klopf() }); if (!L) return; L.kristall(S.x, y, S.z, 1.1 + 0.35 * this.g, this.t * 0.3, W.farbe(this.st === 'hoert' ? 0.6 : 0.1), 0.7 + 1.3 * this.g); L.punkt(S.x, y, S.z, 1.6 + 3 * this.g, W.farbe(this.st === 'hoert' ? 0.6 : 0.1), 0.3 + 0.7 * this.g); const T = this.takt, ganz = T.at(-1) || 1, l = Math.max(0.1, d), qx = -(P.z - S.z) / l, qz = (P.x - S.x) / l; T.forEach((x, i) => { const v = (x / ganz - 0.5) * 3.6, an = this.st === 'ruf' ? i < this.j : i < this.T.length; L.punkt(S.x + qx * v, y + 1.5 + 0.35 * Math.sin((x / ganz) * Math.PI), S.z + qz * v, an ? 0.75 : 0.42, W.farbe(an ? 0.1 : 0.6), an ? 1 : 0.45); });
  }
  klopf() { if (this.st !== 'hoert') return; const { W } = this; this.T.push(this.u); this.letzt = this.u; this.g = 1; W.ton(4 + (this.runde % 3), 0.2, 0.9); const M = this.M[this.runde]; if (this.T.length <= M.length) return; const D = this.T.slice(1).map((x, i) => x - this.T[i]), k = M.reduce((a, b) => a + b, 0) / Math.max(0.05, D.reduce((a, b) => a + b, 0)), gut = k > 0.4 && k < 2.6 && D.every((x, i) => Math.abs(x * k - M[i]) < 0.34 * M[i] + 0.13); if (gut) { this.runde++; if (this.runde >= this.M.length) { this.fertig = true; this.runde--; W.ton(6, 0.22, 3); return; } W.hinweis('ab_h_ja'); this._ruf(1.6); } else { this.fehl++; this.wie = Math.min(1.5, this.wie * 1.12); W.hinweis('ab_h_nochmal'); this._ruf(1.8); } }
  ziel() { return this.S; }
  schau() { return { x: this.S.x, y: this.S.y + 3, z: this.S.z }; }
  rat(P, zittern = 0) { if (weit(P, this.S) > 7) return { x: this.S.x, z: this.S.z, tempo: 4.4 }; if (this.st !== 'hoert') return { warte: true }; const i = this.T.length, soll = 0.7 + this.takt[i] + zittern; return this.u >= soll ? { tu: true } : { warte: true }; }
}

class Flamme extends Schritt {
  init() { const { r, q } = this, a = r() * TAU; this.Q = this.dort(0.22, a); this.N = Array.from({ length: q.n }, (_, i) => ({ ...this.dort(0.5 + 0.42 * r(), a + 0.6 + ((i + 0.2 + 0.6 * r()) / q.n) * 5.2), an: false })); this.f = 0; }
  update(dt, P, L, nah) {
    this.t += dt; const { W, Q } = this; if (this.f <= 0) nah?.push({ x: Q.x, y: Q.y + 1, z: Q.z, r: 3.4, was: 'abFeuer', tu: () => { this.f = 1; W.ton(3, 0.16, 2); } }); else { this.f -= dt * (P.tempo > 4.3 ? 1 / 9 : P.tempo > 0.5 ? 1 / 36 : 1 / 80); if (this.f <= 0) { this.fehl++; W.hinweis('ab_h_aus'); W.ton(0, 0.12, 1.2); } for (const n of this.N) if (!n.an && this.f > 0 && weit(P, n) < 2.8) { n.an = true; this.f = Math.min(1, this.f + 0.4); W.ton(2 + this.N.filter((x) => x.an).length, 0.2, 2.8); } if (this.N.every((n) => n.an)) { this.fertig = true; } }
    if (!L) return; const fl = 0.8 + 0.2 * Math.sin(this.t * 9) * Math.sin(this.t * 5.7), G = [1, 0.62, 0.24]; L.punkt(Q.x, Q.y + 1, Q.z, 3.6 * fl, G, 0.7); for (let i = 0; i < 9; i++) { const u = (this.t * 1.1 + i * 0.111) % 1, w = i * 2.4 + this.t; L.punkt(Q.x + 0.34 * (1 - u) * Math.cos(w), Q.y + 0.2 + 1.7 * u, Q.z + 0.34 * (1 - u) * Math.sin(w), 0.95 * (1 - 0.7 * u), u < 0.4 ? [1, 0.86, 0.5] : G, 0.9 * (1 - u)); } for (const n of this.N) { L.strahl(n.x, n.y, n.z, n.x, n.y + 2.7, n.z, 0.05, n.an ? G : W.farbe(0.6), 0.75); L.kristall(n.x, n.y + 3, n.z, 0.85, 0.4 + (n.an ? this.t * 0.6 : 0), n.an ? G : W.farbe(0.6), n.an ? 2 : 0.45); if (n.an) { L.punkt(n.x, n.y + 3, n.z, 4 * fl, G, 0.8); L.punkt(n.x, n.y + 0.3, n.z, 3, G, 0.25); } else { L.punkt(n.x, n.y + 3, n.z, 1.5, W.farbe(0.6), 0.3 + 0.15 * Math.sin(this.t * 2)); L.strahl(n.x, n.y + 3.4, n.z, n.x, n.y + 14, n.z, 0.1, W.farbe(0.6), 0.32, true); } } if (this.f > 0) { L.punkt(P.x, P.y + 1.9, P.z, 0.5 + 1.7 * this.f * fl, G, 0.35 + 0.6 * this.f); L.punkt(P.x, P.y + 1.8, P.z, 0.25 + 0.4 * this.f, [1, 0.9, 0.6], 1); }
  }
  ziel(P) { return this.f <= 0 ? this.Q : this._naechste(P); }
  _naechste(P) { return this.N.filter((n) => !n.an).sort((a, b) => weit(a, P) - weit(b, P))[0] || null; }
  rat(P, z, eile = 0) { if (this.f <= 0) return weit(P, this.Q) < 2.6 ? { tu: true } : { x: this.Q.x, z: this.Q.z, tempo: 4.4 }; const n = this._naechste(P); return n ? { x: n.x, z: n.z, tempo: 3.4 + (this.fehl ? 0 : 2.4 * eile) } : { warte: true }; }
}

class Spur extends Schritt {
  init() { const { r, q } = this; let a = r() * TAU; const s = this.dort(0.75, a); this.X = [s]; this.F = []; a += Math.PI + (r() - 0.5); let p = s; for (let i = 0; i < q.n; i++) { a += (r() - 0.5) * 1.5; const l = 14 + 8 * r(), n = this._weiter(p, a, l); this.X.push(n); this.F.push([1, -1].map((v) => ({ ...this._weiter(p, a + v * (0.95 + 0.7 * r()), l * (0.85 + 0.3 * r())), an: true }))); a = Math.atan2(n.x - p.x, n.z - p.z); p = n; } this.k = 0; this.da = false; }
  _weiter(p, a, l) { const M = this.W.mitte; for (let i = 0; i < 6; i++) { const q = this.W.welt(p.x + Math.sin(a) * l, p.z + Math.cos(a) * l); if (Math.hypot(q.x - M.x, q.z - M.z) < this.W.R * 1.35) return q; a += 0.9; } return this.W.welt(p.x + (M.x - p.x) * 0.4, p.z + (M.z - p.z) * 0.4); }
  update(dt, P, L) {
    this.t += dt; const { W, X } = this, atmet = 0.5 + 0.5 * Math.sin(this.t * 2.3); if (!this.da) { if (weit(P, X[0]) < 3) { this.da = true; W.ton(0, 0.14, 1.8); } if (L) { L.punkt(X[0].x, X[0].y + 0.4, X[0].z, 2, W.farbe(0.2), 0.3 + 0.5 * atmet); L.strahl(X[0].x, X[0].y, X[0].z, X[0].x, X[0].y + 12, X[0].z, 0.16, W.farbe(0.2), 0.2 + 0.25 * atmet, true); } return; } const Z = X[this.k + 1]; if (weit(P, Z) < 2.5) { this.k++; W.ton(this.k, 0.16, 1.8); if (this.k >= X.length - 1) { this.fertig = true; return; } } for (const f of this.F[this.k]) if (f.an && weit(P, f) < 2.2) { f.an = false; this.fehl++; W.ton(0, 0.08, 0.8); W.hinweis('ab_h_falsch'); }
    if (!L) return; const zeig = (p, hell, gr) => { for (let i = 0; i < 6; i++) { const w = i * 1.0472 + p.x; L.punkt(p.x + 0.5 * gr * Math.cos(w), p.y + 0.18, p.z + 0.5 * gr * Math.sin(w), 0.36 * gr, W.farbe(0.2), hell); } L.punkt(p.x, p.y + 0.22, p.z, 1.9 * gr, W.farbe(0.2), 0.32 * hell); if (gr > 0.75) { L.strahl(p.x, p.y, p.z, p.x, p.y + 4.6 * gr, p.z, 0.36 * gr, W.farbe(0.2), 0.34 * hell, true); L.punkt(p.x, p.y + 3.1, p.z, 0.8 * gr, W.farbe(0.2), 0.5 * hell); } }; const Z2 = X[this.k + 1]; if (Z2) zeig(Z2, 0.25 + 0.95 * atmet, 0.8 + 0.45 * atmet); for (const f of this.F[this.k] || []) if (f.an) zeig(f, 0.72, 1); for (let i = Math.max(0, this.k - 4); i <= this.k; i++) zeig(X[i], 0.22, 0.7);
  }
  ziel() { return this.da ? null : this.X[0]; }
  rat(P, z, eile = 0) { if (!this.da) return { x: this.X[0].x, z: this.X[0].z, tempo: 4.4 }; const f = eile > 0.5 && (this.k + this.q.s) % 3 === 0 && this.F[this.k]?.find((q) => q.an), Z = f || this.X[this.k + 1]; return { x: Z.x, z: Z.z, tempo: 3.4 }; }
}

class Tarnen extends Schritt {
  init() { const { r } = this; this.Z = this.dort(0.5 + 0.4 * r(), r() * TAU); this.st = 'zu'; this.u = 1.5; this.schreck = 0; this.auf = 0; }
  update(dt, P, L) {
    this.t += dt; this.ruhig(dt, P); const { W, Z } = this, d = weit(P, Z), mild = Math.min(3, this.fehl); this.schreck = Math.max(0, this.schreck - dt); if ((this.u -= dt) < 0) { if (this.st === 'zu') { this.st = 'warn'; this.u = 0.95; if (d < 40) W.ton(1, 0.07, 0.5); } else if (this.st === 'warn') { this.st = 'offen'; this.u = 2.2 + 1.1 * this.r() - 0.3 * mild; } else { this.st = 'zu'; this.u = 3.1 + 1.5 * this.r() + 0.5 * mild; } } this.auf += ((this.st === 'offen' ? 1 : this.st === 'warn' ? 0.35 : 0) - this.auf) * Math.min(1, dt * 7);
    if (this.st === 'offen' && !this.schreck && d < 27 && d > 3.6 && P.tempo > 0.7 && (P.tarnung || 0) < 0.4) { this.fehl++; this.schreck = 2.6; W.ton(0, 0.16, 1.6); W.hinweis('ab_h_gesehen'); const w = Math.atan2(Z.x - P.x, Z.z - P.z) + (this.r() - 0.5) * 1.6, l = d < 14 ? 9 : 4, n = W.welt(Z.x + Math.sin(w) * l, Z.z + Math.cos(w) * l); if (Math.hypot(n.x - W.mitte.x, n.z - W.mitte.z) < W.R * 1.2) this.Z = n; } else if (d < 3.6 && !this.schreck) { this.fertig = true; W.ton(6, 0.2, 3); return; }
    if (!L) return; const y = Z.y + 2.7 + 0.12 * Math.sin(this.t * 1.3), w = Math.atan2(P.x - Z.x, P.z - Z.z), c = Math.cos(w), s = Math.sin(w), z = this.schreck > 0 ? 0.3 : 1; L.kristall(Z.x, y, Z.z, 1.7, w, W.farbe(0.35), 0.45 * z + 0.35 * this.auf); L.punkt(Z.x, y, Z.z, 3, W.farbe(0.35), 0.2 * z); for (let i = 0; i < 10; i++) { const v = i * 0.628, q = 0.95 + 0.5 * this.auf * (0.8 + 0.2 * Math.sin(this.t * 2 + i)) - (this.schreck > 0 ? 0.4 : 0), hh = -0.5 + 0.35 * Math.sin(this.t * 1.1 + i * 1.7); for (let j = 1; j < 4; j++) L.punkt(Z.x + Math.cos(v + w) * q * j * 0.36, y + hh * j * 0.34, Z.z - Math.sin(v + w) * q * j * 0.36, 0.34 - 0.05 * j, W.farbe(0.35 + 0.05 * j), 0.6 * z); } for (const e of [-1, 1]) { const k = 0.12 + 0.88 * this.auf; L.punkt(Z.x + c * 0.36 * e + s * 0.6, y + 0.3, Z.z - s * 0.36 * e + c * 0.6, 0.24 + 0.75 * this.auf, this.schreck > 0 ? [1, 0.3, 0.2] : [1, 0.95, 0.75], k * z); } if (this.auf > 0.4) L.strahl(Z.x + s * 0.6, y + 0.3, Z.z + c * 0.6, Z.x + s * 24, Z.y + 0.6, Z.z + c * 24, 1.3 * this.auf, [1, 0.95, 0.8], 0.2 * this.auf, true);
  }
  ziel(P) { return weit(P, this.Z) > 26 ? this.Z : null; }
  schau() { return { x: this.Z.x, y: this.Z.y + 2.7, z: this.Z.z }; }
  rat(P, z, eile = 0) { const nah = weit(P, this.Z) < 28, stopp = this.st === 'offen' || (this.st === 'warn' && (eile < 0.5 || this.fehl > 1)); return nah && stopp ? { warte: true } : { x: this.Z.x, z: this.Z.z, tempo: 4.4 }; }
}

class Wache extends Schritt {
  init() { const { r } = this; this.S = this.dort(0.3 + 0.4 * r(), r() * TAU); this.u = 0; this.sitzt = false; this.n = 0; this.w0 = r() * TAU; }
  update(dt, P, L, nah) {
    this.t += dt; const { W, S } = this, d = weit(P, S), D = this.q.dauer; if (!this.sitzt) { nah?.push({ x: S.x, y: S.y + 0.9, z: S.z, r: 3.4, was: 'abSetzen', tu: () => { this.sitzt = true; this.ab = 0; W.ton(1, 0.14, 3); } }); } else { this.ab += dt; if ((P.tempo > 0.8 && this.ab > 0.8) || d > 6) { this.sitzt = false; this.fehl++; this.u = Math.max(0, this.u - 0.18); W.hinweis('ab_h_bleib'); } else { this.u += dt / D; W.uhr((this.q.stunden / D) * dt); while (this.n < 3 && this.u > 0.2 + 0.27 * this.n) W.erinnere(this.n++); if (this.u >= 1) { this.fertig = true; W.ton(6, 0.2, 4); } } }
    if (!L) return; L.punkt(S.x, S.y + 0.7, S.z, this.sitzt ? 1 : 1.7, W.farbe(0.2), this.sitzt ? 0.25 : 0.45 + 0.15 * Math.sin(this.t * 1.7)); if (!this.sitzt) L.kristall(S.x, S.y + 0.55, S.z, 0.5, this.t * 0.4, W.farbe(0.2), 0.8); this.sieht = null; if (this.sitzt) for (let k = 0; k < 3; k++) { const v = (this.u - 0.14 - 0.28 * k) / 0.26; if (v <= 0 || v >= 1) continue; const l = 6.6 + 0.8 * k, gang = k < 2 ? 1 : 0, a = this.w0 + k * 2.1 + (gang ? (v - 0.5) * 1.7 : 0), x = S.x + Math.sin(a) * l, z = S.z + Math.cos(a) * l, y = W.h(x, z), h = Math.sin(Math.PI * v) ** 0.6, f = W.farbe(0.2 + 0.25 * k), yaw = gang ? a + Math.PI / 2 : a + Math.PI; this.sieht = { x, y: y + 1.3, z }; gestalt(L, x, y, z, yaw, this.t, f, 0.62 * h, 1, gang, k === 2 ? klemm((v - 0.3) * 4, 0, 1) * klemm((0.86 - v) * 6, 0, 1) : 0); if (k === 1) { const b = a + 0.11; gestalt(L, S.x + Math.sin(b) * (l + 0.35), W.h(x, z), S.z + Math.cos(b) * (l + 0.35), b + Math.PI / 2, this.t * 1.4 + 1, W.farbe(0.8), 0.62 * h, 0.6, 1); } if (v > 0.8) for (let i = 0; i < 9; i++) L.punkt(x + 0.3 * Math.sin(i * 2.4), y + 0.4 + i * 0.17 + (v - 0.8) * 9, z + 0.3 * Math.cos(i * 2.4), 0.3, f, 0.8 * h); }
  }
  ziel() { return this.sitzt ? null : this.S; }
  schau() { return this.sitzt ? this.sieht : null; }
  rat(P) { return this.sitzt ? { warte: true } : weit(P, this.S) < 2.6 ? { tu: true } : { x: this.S.x, z: this.S.z, tempo: 4.4 }; }
}

class Stimmen extends Schritt {
  init() { this.offen = this.q.leute.map((i) => ({ i, an: true })); }
  update(dt, P, L, nah) { this.t += dt; const { W } = this; this.offen.forEach((q, n) => { if (!q.an) return; const p = (q.p = W.wo(q.i) || q.p || this.dort(0.5, n * 2.1)); nah?.push({ x: p.x, y: p.y + 1.1, z: p.z, r: 3.7, was: 'abFragen', tu: () => { if (!q.an) return; q.an = false; W.aussage(q.i, n); this.redet = { q, bis: this.t + 5 }; W.ton(2 + n, 0.12, 1.6); } }); if (L) { const y = p.y + (p.hoch || 1.7) + 0.75 + 0.08 * Math.sin(this.t * 2 + n); for (let k = 0; k < 2; k++) { const w = this.t * 2.2 + k * Math.PI; L.punkt(p.x + 0.2 * Math.cos(w), y, p.z + 0.2 * Math.sin(w), 0.42, W.farbe(k ? 0.85 : 0.2), 0.95); } } }); if (this.offen.every((q) => !q.an)) { this.warte = (this.warte || 0) + dt; if (this.warte > 3.4) this.fertig = true; } }
  schau() { const r = this.redet; return r && this.t < r.bis && r.q.p ? { x: r.q.p.x, y: r.q.p.y + 1.5, z: r.q.p.z } : null; }
  _n(P) { return this.offen.filter((q) => q.an && q.p).sort((a, b) => weit(a.p, P) - weit(b.p, P))[0]?.p || null; }
  ziel(P) { return this._n(P); }
  rat(P) { const p = this._n(P); return !p ? { warte: true } : weit(P, p) < 2.8 ? { tu: true } : { x: p.x, z: p.z, tempo: 4.4 }; }
}

class Spielen extends Schritt {
  init() { this.n0 = this.W.stand(this.q.was); }
  update(dt, P, L) { this.t += dt; const n = this.W.stand(this.q.was), Z = this.ziel(); if (n > this.n0) { this.fertig = true; this.W.ton(5, 0.2, 3); return; } if (Z && L) L.punkt(Z.x, Z.y + 3.4 + 0.3 * Math.sin(this.t * 1.4), Z.z, 1.6, this.W.farbe(0.2), 0.7); }
  ziel() { return this.W.spielOrt(this.q.was); }
  rat(P) { const Z = this.ziel(); return !Z || weit(P, Z) < 3 ? { spielt: true } : { x: Z.x, z: Z.z, tempo: 5 }; }
}

export const SCHRITTE = { folgen: Folgen, tragen: Tragen, begleiten: Begleiten, echo: Echo, flamme: Flamme, spur: Spur, tarnen: Tarnen, wache: Wache, stimmen: Stimmen, spiel: Spielen };
/** Was ein Schritt von einem verlangt. Eine gute Geschichte verlangt Verschiedenes */
export const ART = { folgen: 'still', tragen: 'last', begleiten: 'fuersorge', echo: 'takt', flamme: 'langsam', spur: 'auge', tarnen: 'mut', wache: 'still', stimmen: 'reden', spiel: 'spiel' };
export const bau = (W, q) => new SCHRITTE[q.k](W, q);
