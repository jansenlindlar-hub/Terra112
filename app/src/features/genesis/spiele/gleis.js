// Lorenfahrt, nur gerechnet: der Weg durch die Stollen, die Fahrt darauf und das, was hinterherkommt.
//
// Der Weg entsteht unterwegs. An jeder Kreuzung gibt es einen oder zwei fahrbare Stollen; welchen man nimmt, entscheidet die Weiche. Niemand weiß
// vorher, wo man herauskommt, auch das Programm nicht. Zu enge, bebaute und bewohnte Stellen kommen nicht in Frage, und jede Kurve wird vorher
// abgefahren, ob ringsum Platz ist.
//
// Die Fahrt: Die Lore rollt von selbst. In Kurven muss man bremsen, sonst hebt sie ab. Unter Balken muss man sich ducken. Hinter einem läuft etwas, das
// immer etwas schneller ist, als einem lieb ist. Sieht man es an, solange das Licht hinreicht, bleibt es stehen – aber wer nach hinten sieht, sieht nicht,
// was vorne kommt.
//
// Meter, Sekunden. Kein three.js, kein DOM.

import { klemm, streu, winkel, wuerfel } from './bahn.js';

export const DS = 0.5, SPUR = 0.42, REICHT = 15, ZEICHEN = ['licht', 'wind', 'stille', 'tropfen', 'lied', 'kratzer'];
const V0 = 11.2, QUER = 8.6;
/** Wie schnell es läuft (m/s), wie viel schneller, wenn es weit zurückliegt, und ab welchem Abstand (m) */
export const LAUF = [7.4, 4, 9];

/** Der Weg, der unter den Rädern wächst: Reihen von Punkten im Abstand DS */
export class Gleis {
  /**
   * @param {object} netz unten/netz.js  @param {object} k Knoten, an dem es losgeht  @param {number} seed
   * @param {object} o { lang: ab dieser Länge ist der nächste Knoten das Ziel, meiden: (g) => boolean Stollen, die nicht in Frage kommen }
   */
  constructor(netz, k, seed = 1, { lang = 400, meiden = () => false } = {}) { this.netz = netz; this.r = wuerfel(streu(`lore/${seed}`)); this.ziel = lang; this.meiden = meiden; this.x = []; this.z = []; this.y = []; this.psi = []; this.kr = []; this.eigen = []; this.war = new Set([k.id]); this.k0 = k; this.k = k; this.von = null; this.wahl = null; this.fertig = false; this.stuecke = []; this.weichen = []; this.balken = []; this.dunkel = []; this.gestalten = []; }
  get lang() { return Math.max(0, (this.x.length - 1) * DS); }
  /** Fahrbare Stollen an Knoten k, wenn man aus Stollen von kommt */
  wege(k, von = null, letzte = null) {
    const L = []; for (const [g, b] of this.netz.nachbarn(k)) { if (von && g.id === von.id) continue; if (!this._geht(g, b)) continue; const vor = g.a.id === k.id, P = vor ? g.P : [...g.P].reverse(), D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const w = { g, b, k, P, D, lang: D.at(-1) }; if (w.lang < 26) continue; const q = this._bei(w, 7); w.hin = Math.atan2(q[0] - P[0][0], -(q[1] - P[0][1])); if (letzte) { w.dreh = winkel(w.hin - letzte.her); if (Math.abs(w.dreh) > 1.95) continue; w.bogen = this._bogen(letzte, w); if (!w.bogen) continue; } else w.dreh = 0; L.push(w); } return L.sort((a, b) => a.dreh - b.dreh);
  }
  /** Wie viele Stollen geht es von hier noch weiter? (höchstens n) – damit man nicht nach hundert Metern vor einer Wand steht */
  _weit(w, n) { if (!n) return 0; const her = this._her(w); let best = 0; this.war.add(w.b.id); for (const q of this.wege(w.b, w.g, { ...w, her })) best = Math.max(best, 1 + this._weit(q, n - 1)); this.war.delete(w.b.id); return best; }
  _geht(g, b) { return !g.eng && !b.haus && !b.bau && !this.ueberbaut(g.a) && !this.ueberbaut(g.b) && !this.meiden(g) && !this.war.has(b.id); }
  ueberbaut(k) { return !!(k.haus || k.bau); }
  _bei(w, s) { const { P, D } = w; s = klemm(s, 0, w.lang); let i = 0; while (i < P.length - 2 && D[i + 1] < s) i++; const t = klemm((s - D[i]) / (D[i + 1] - D[i] || 1), 0, 1); return [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t]; }
  /** Rundet die Ecke am Knoten zwischen dem letzten Stollen a und dem nächsten b, so weit, wie Platz ist */
  _bogen(a, b) { const o = (this._o ||= {}); for (const c of [11, 9, 7.5, 6, 4.8]) { if (c > a.lang * 0.45 || c > b.lang * 0.45) continue; const A = this._bei(a, a.lang - c), B = this._bei(b, c), K = b.P[0]; let ok = true; const n = Math.ceil((c * 2) / 0.8), L = []; for (let i = 0; i <= n && ok; i++) { const t = i / n, u = (1 - t) ** 2, v = 2 * t * (1 - t), w = t * t, x = u * A[0] + v * K[0] + w * B[0], z = u * A[1] + v * K[1] + w * B[1]; this.netz.feld(x, z, o); if (o.d < 0.95) ok = false; L.push([x, z]); } if (ok) return { c, L }; } return null; }

  /** Der Anfang: der längste Stollen am Startknoten, ab m Meter hinter der Mitte. @returns {boolean} */
  beginne(m = 9) { const W = this.wege(this.k0).map((w) => ({ ...w, n: this._weit(w, 4) })).sort((a, b) => b.n - a.n || b.lang - a.lang), w = W[0]; if (!w || w.n < 2) return false; this._nimm(w, m); return true; }
  /** Hängt einen Stollen an. Danach stehen in wahl die Möglichkeiten am nächsten Knoten */
  _nimm(w, ab = 0) {
    const L = []; if (w.bogen) L.push(...w.bogen.L); const s0 = w.bogen ? w.bogen.c : ab; w.her = this._her(w); this.war.add(w.b.id); this.k = w.b; this.von = w.g; this.jetzt = w; const letzter = this.lang + w.lang - s0 >= this.ziel; let W = letzter ? [] : this.wege(w.b, w.g, w); { const T = W.map((q) => (this.lang + w.lang + q.lang >= this.ziel ? 9 : this._weit(q, 3))), m = Math.max(0, ...T); W = W.filter((q, i) => T[i] >= Math.min(m, 2)); } if (W.length > 2) W = [W[0], W.at(-1)]; if (W.length === 2 && winkel(W[1].hin - W[0].hin) < 0.6) W = [W[this.r() < 0.5 ? 0 : 1]]; const c = W.length ? Math.max(...W.map((q) => q.bogen.c)) : 3.5, ende = w.lang - c; for (let s = s0 + 1; s <= ende; s += 1) L.push(this._bei(w, s)); L.push(this._bei(w, ende)); const von = this.x.length; this._haenge(L, !!w.g.schiene, w); for (const q of W) if (q.bogen.c < c) { q.bogen = { c: q.bogen.c, L: [this._bei(w, ende), ...this._zwischen(w, ende, w.lang - q.bogen.c), ...q.bogen.L] }; }
    const s1 = this.lang; this.stuecke.push({ von, bis: this.x.length, g: w.g, k: w.b, zeichen: w.zeichen || null }); this._bestuecke(von * DS, s1, w); this.fertig = !W.length; this.wahl = W.length ? { s: s1, W, seite: W.length > 1 ? (Math.abs(W[0].dreh) <= Math.abs(W[1].dreh) ? 0 : 1) : 0 } : null; if (W.length > 1) { const Z = ZEICHEN.slice(); for (const q of W) q.zeichen = Z.splice(Math.floor(this.r() * Z.length), 1)[0]; this.weichen.push(this.wahl); } if (this.fertig) this.zielK = w.b; }
  _zwischen(w, a, b) { const L = []; for (let s = a + 1; s < b; s += 1) L.push(this._bei(w, s)); return L; }
  _her(w) { const A = this._bei(w, w.lang - 7), B = w.P.at(-1); return Math.atan2(B[0] - A[0], -(B[1] - A[1])); }
  /** Punkte gleichmäßig verteilen, Höhe vom Boden, geglättet */
  _haenge(L, schiene, w) {
    const o = (this._o ||= {}), n0 = this.x.length; let px = n0 ? this.x[n0 - 1] : L[0][0], pz = n0 ? this.z[n0 - 1] : L[0][1], rest = DS; if (!n0) this._punkt(px, pz, schiene, w); for (let i = n0 ? 0 : 1; i < L.length; i++) { let [x, z] = L[i], l = Math.hypot(x - px, z - pz); while (l > rest - 1e-7 && l > 1e-6) { const t = Math.min(1, rest / l); px += (x - px) * t; pz += (z - pz) * t; this._punkt(px, pz, schiene, w); l -= rest; rest = DS; } if (l > 1e-6) { rest -= l; px = x; pz = z; } }
    const n = this.x.length, a = Math.max(1, n0 - 9); for (let r = 0, steil = 9; r < 140 && (r < 26 || steil > 0.3 * DS); r++) { steil = 0; for (let i = a; i < n; i++) steil = Math.max(steil, Math.abs(this.y[i] - this.y[i - 1])); const Y = this.y.slice(a - 1); for (let i = a; i < n - 1; i++) this.y[i] = 0.25 * Y[i - a] + 0.5 * Y[i - a + 1] + 0.25 * Y[Math.min(Y.length - 1, i - a + 2)]; } for (let r = 0; r < 3; r++) { const X = this.x.slice(a - 1), Z = this.z.slice(a - 1); for (let i = a; i < n - 1; i++) { this.x[i] = 0.25 * X[i - a] + 0.5 * X[i - a + 1] + 0.25 * X[i - a + 2]; this.z[i] = 0.25 * Z[i - a] + 0.5 * Z[i - a + 1] + 0.25 * Z[i - a + 2]; } } for (let i = Math.max(0, n0 - 8); i < n; i++) { const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1); this.psi[i] = Math.atan2(this.x[q] - this.x[p], -(this.z[q] - this.z[p])); } for (let i = Math.max(0, n0 - 8); i < n; i++) { const p = Math.max(0, i - 3), q = Math.min(n - 1, i + 3); this.kr[i] = winkel(this.psi[q] - this.psi[p]) / Math.max(DS, (q - p) * DS); } void o;
  }
  _punkt(x, z, schiene, w) { const y = this.netz.boden(x, z); this.x.push(x); this.z.push(z); this.y.push(y); this.psi.push(0); this.kr.push(0); let nah = 1e9; if (schiene) for (let i = 0; i + 1 < w.P.length; i++) { const a = w.P[i], b = w.P[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], t = klemm(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz), 0, 1); nah = Math.min(nah, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); } this.eigen.push(!schiene || nah > 0.12 || w.b.r > 6 ? 1 : 0); }
  /** Balken, Dunkelheit und Gestalten für diesen Abschnitt. In Kurven kommt nichts dazu, und zwischen zwei Prüfungen bleibt Zeit zum Atmen */
  _bestuecke(a, b, w) { const r = this.r, still = w.zeichen === 'stille', licht = w.zeichen === 'licht'; let s = Math.max(a + 10, (this.balken.at(-1) ?? 16) + 24, 34); while (s < b - 9) { const i = Math.round(s / DS); let krumm = 0; for (let k = -6; k <= 8; k++) krumm = Math.max(krumm, Math.abs(this.kr[i + k] || 0)); if (krumm < 0.05 && r() < (still ? 0.35 : 0.8)) { this.balken.push(s); if (r() < (licht ? 0.12 : 0.42)) this.dunkel.push([s - 15 - 6 * r(), 1.5 + 1.1 * r()]); s += 24 + 26 * r(); } else s += 5; } if ((w.zeichen === 'lied' || r() < 0.3) && b - a > 40) this.gestalten.push(a + 22 + (b - a - 34) * r()); if (!licht && r() < 0.4) this.dunkel.push([a + 8 + (b - a) * 0.7 * r(), 1.8 + r()]); this.dunkel.sort((p, q) => p[0] - q[0]); }
  /** Die Weiche wird überfahren: seite 0 links, 1 rechts (bei nur einem Weg egal) */
  stelle(seite) { const W = this.wahl; if (!W) return false; this._nimm(W.W[W.W.length > 1 ? seite : 0]); return true; }

  _i(s) { const u = klemm(s / DS, 0, this.x.length - 1.001), i = Math.floor(u); return [i, u - i]; }
  bei(s, out = {}) { const [i, f] = this._i(s), m = (A) => A[i] + (A[i + 1] - A[i]) * f; out.x = m(this.x); out.y = m(this.y); out.z = m(this.z); out.psi = this.psi[i] + winkel(this.psi[i + 1] - this.psi[i]) * f; out.kr = m(this.kr); out.st = (this.y[Math.min(this.y.length - 1, i + 3)] - this.y[Math.max(0, i - 2)]) / (DS * (Math.min(this.y.length - 1, i + 3) - Math.max(0, i - 2) || 1)); return out; }
}

export class Lore {
  constructor(gleis, seed = 1, haerte = 1) { this.G = gleis; this.r = wuerfel(streu(`fahrt/${seed}`)); this.h = haerte; this.s = 1.2; this.v = 0; this.duck = 0; this.kipp = 0; this.neig = 0; this.ab = 34; this.t = 0; this.finster = 0; this.stoss = 0; this.meld = []; this.ende = null; this.nB = 0; this.nD = 0; this.nG = 0; this.nS = 0; this.nahe = 99; this.getroffen = 0; this.gehoben = 0; this.p = {}; this.phase = this.r() * 6; this.angesehen = 0; this.weg = 0; }
  melde(art, wert = 0) { this.meld.push({ art, wert }); }
  /** E: { bremse, duck, zurueck, seite: −1 links, 0, 1 rechts } */
  schritt(dt, E) {
    if (this.ende) return; const G = this.G; this.t += dt; const p = G.bei(this.s, this.p); this.stoss = Math.max(0, this.stoss - dt); this.finster = Math.max(0, this.finster - dt); this.duck += ((E.duck ? 1 : 0) - this.duck) * (1 - Math.exp(-dt * 13)); const rest = G.fertig ? G.lang - this.s : 99, S = G.stuecke; while (this.nS < S.length - 1 && S[this.nS].bis * DS < this.s) { this.nS++; if (S[this.nS].zeichen) this.melde('schild', S[this.nS].zeichen); }
    // Die Schilder an den Weichen lügen nicht: Wind schiebt, auf nassen Schienen greift die Bremse schlechter, und wo Kratzer sind, kennt es den Weg
    const schild = S[this.nS]?.zeichen; let a = 2.1 * (1 - this.v / (schild === 'wind' ? V0 + 1.8 : V0)) - 5.5 * klemm(p.st, -0.2, 0.2); if (E.bremse) a -= schild === 'tropfen' ? 5.6 : 7.4; if (rest < 24) a = Math.min(a, (Math.max(0.6, rest * 0.55) - this.v) * 2.4); this.v = klemm(this.v + a * dt, rest < 1.2 ? 0 : 0.9, 15.5);
    // Kurven: Wer zu schnell ist, hebt auf der Innenseite ab. Sich hineinlegen hilft ein wenig
    const inn = E.seite && Math.sign(p.kr) === E.seite ? 0.82 : 1, q = ((this.v * this.v * Math.abs(p.kr)) / QUER) * inn; this.kipp += (klemm((q - 0.72) * 1.7, 0, 1.4) - this.kipp) * (1 - Math.exp(-dt * 4.2)); this.neig = -Math.sign(p.kr) * this.kipp; if (this.kipp > 0.98 && !this.stoss) { this.stoss = 1.2; this.v *= 0.5; this.kipp = 0.35; this.ab -= 5.5; this.gehoben++; this.melde('hebt', Math.sign(p.kr)); }
    const s0 = this.s; this.s += this.v * dt; this.weg += this.v * dt; while (this.nD < G.dunkel.length && G.dunkel[this.nD][0] < this.s) { this.finster = Math.max(this.finster, G.dunkel[this.nD][1]); this.nD++; this.melde('dunkel', this.finster); } while (this.nG < G.gestalten.length && G.gestalten[this.nG] - 19 < this.s) { this.melde('gestalt', G.gestalten[this.nG]); this.nG++; } while (this.nB < G.balken.length && G.balken[this.nB] < this.s) { const b = G.balken[this.nB++]; if (b < s0 - 1) continue; if (this.duck < 0.55) { this.v *= 0.52; this.ab -= 5; this.stoss = 0.9; this.finster = Math.max(this.finster, 0.9); this.getroffen++; this.melde('balken'); } else this.melde('drunter'); }
    // Was hinterherkommt. Liegt es weit zurück, holt es auf: Ganz los wird man es nie
    const licht = this.finster <= 0, sieht = E.zurueck && licht && this.ab < REICHT, vp = sieht ? 0 : (LAUF[0] + 0.0036 * Math.min(420, this.weg) + 1.2 * Math.sin(this.t * 0.42 + this.phase)) * (0.8 + 0.2 * this.h) + (licht ? 0 : 1.6) + LAUF[1] * klemm((this.ab - LAUF[2]) / 16, 0, 1) + (schild === 'kratzer' ? 0.7 : schild === 'tropfen' ? -0.6 : 0); this.angesehen = sieht ? this.angesehen + dt : 0; if (this.t > 5 && rest > 20) this.ab = Math.min(48, this.ab + (this.v - vp) * dt); else this.ab = Math.min(48, this.ab + this.v * dt * 0.4); this.nahe = Math.min(this.nahe, this.ab); if (this.ab <= 0.7) { this.ende = 'gefasst'; this.melde('gefasst'); return; }
    if (G.wahl && this.s >= G.wahl.s - 0.6) { const W = G.wahl; G.stelle(W.seite); this.melde('weiche', W.W.length > 1 ? W.seite : -1); } if (G.fertig && (this.s >= G.lang - 0.7 || (rest < 3 && this.v < 0.7))) { this.ende = 'da'; this.melde('da'); }
  }
  /** Die nächste echte Weiche, wenn sie nah genug ist: { s, seite, W } */
  get weiche() { const W = this.G.wahl; return W && W.W.length > 1 && W.s - this.s < 46 ? W : null; }
}

/** Gerechnete Fahrer: koennen 0 … 1. Der gute bremst vor der Kurve, duckt sich rechtzeitig und sieht sich um, wenn es nahe ist */
export class Kutscher {
  constructor(koennen = 1, seed = 1) { this.k = koennen; this.r = wuerfel(seed * 61 + 9); this.E = { bremse: false, duck: false, zurueck: false, seite: 0 }; this.T = 0; this.fuer = -1; this.merkt = true; this.um = 0; }
  denke(L, dt) {
    const E = this.E, G = L.G, k = this.k, p = (this._p ||= {}); if (k < 0) return E; this.um = Math.max(0, this.um - dt); const n = G.balken[L.nB]; if (n !== undefined && n !== this.fuer) { this.fuer = n; this.merkt = this.r() < 0.5 + 0.5 * k; } const weg = n === undefined ? 99 : n - L.s; E.duck = this.merkt && weg < L.v * (0.28 + 0.22 * k) + 0.6; if ((this.T -= dt) < 0) { this.T = 0.06 + 0.32 * (1 - k); let eng = 99; for (let d = 1; d < 5 + L.v * (0.5 + 0.75 * k); d += 1.5) { const q = G.bei(L.s + d, p); const v = Math.sqrt((QUER * (0.78 + 0.3 * (1 - k))) / Math.max(0.004, Math.abs(q.kr))); eng = Math.min(eng, Math.sqrt(v * v + 2 * 6 * Math.max(0, d - 1.5) * (0.6 + 0.4 * k))); } E.bremse = L.v > eng; E.seite = Math.abs(G.bei(L.s + 3, p).kr) > 0.05 && k > 0.4 ? Math.sign(p.kr) : 0; if (L.ab < 6 + 5 * k && weg > 9 && !E.bremse && L.finster <= 0 && this.r() < 0.25 + 0.6 * k) this.um = 0.7; } E.zurueck = this.um > 0 && !E.duck && !E.bremse; return E;
  }
}

/** Eine ganze Fahrt ohne Bild. @returns {{ ende, t, weg, nahe, getroffen, gehoben, weichen }} */
export function probefahrt(G, koennen, seed = 1, haerte = 1) { const L = new Lore(G, seed, haerte), K = new Kutscher(koennen, seed), r = wuerfel(seed * 7 + 3), dt = 1 / 30; let n = 0; while (!L.ende && n++ < 9000) { const W = L.weiche; if (W && W !== K.w) { K.w = W; W.seite = r() < 0.5 ? 0 : 1; } L.schritt(dt, K.denke(L, dt)); L.meld.length = 0; } return { ende: L.ende, t: L.t, weg: L.weg, nahe: L.nahe, getroffen: L.getroffen, gehoben: L.gehoben, weichen: G.weichen.length, balken: G.balken.length }; }
