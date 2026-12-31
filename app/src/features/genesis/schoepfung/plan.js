// Der Stift: Er führt aus, was ein Rezept (wissen.js) oder ein Plan in JSON (vom großen Gehirn, gross.js) beschreibt.
//
// Die Bauhütte kann zweiundzwanzig Bauwerke. Der Stift kann alles, was sich aus Körpern, Tüchern, Gruppen und Bewegungen
// zusammensetzen lässt, und heraus kommt dasselbe wie bei jedem Bauwerk: Stück für Stück baubar, mit Licht und mit Kanten, an
// denen man sich stößt. Wie aus mehreren Dingen eines wird, steht in fuegen.js.
//
// Läuft im Rechenfaden. y nach oben, z nach vorn, Meter; Quader und Walzen stehen auf ihrem Fuß, Kugeln und Ringe haben ihre
// Mitte dort, wo man sie hinsetzt.

import { FL, GLIEDER, ZWEISEITIG } from '../bauhuette/werkzeug.js';
import { artVon } from '../bauhuette/flaechen.js';
import { Former, FARBEN, STOFFE, UMRISS, auf, farbe, lage } from './formen.js';
import { zeichne } from './fuegen.js';
import { REZEPTE } from './wissen.js';
import { legeEcht } from './echt.js';
import { maleTeil } from './erfunden.js';

const PI = Math.PI, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), zahl = (x, d = 0, a = -200, b = 200) => { const v = Number(x); return Number.isFinite(v) ? klemm(v, a, b) : d; };
export class Stift extends Former {
  constructor(C) { super(C.K, C.r, C.K.fein); this.C = C; this.g = C.g; this.fern = C.K.fein < 0.5; this._s = new Map(); this.stoesse = 0; this.frei = false; this.nr = 0; this.grenze = 0.32; }
  z(a, b) { return a + (b - a) * this.rnd(); }
  /** 'holz' · 'farbe:rot' · 'tuch:#a03020' · '*farbe:rot' (Stern: diese Farbe darf der Wunsch ändern). @returns [Farbe, Oberfläche, Leuchten] */
  st(x) {
    if (Array.isArray(x)) return x; let e = this._s.get(x); if (e) return e; let s = String(x || 'stein'); const haupt = s[0] === '*'; if (haupt) s = s.slice(1); const [n, c] = s.split(':'), Q = STOFFE[n] || (FARBEN[n] ? [STOFFE.farbe[0], FARBEN[n]] : STOFFE.farbe), g = this.g; let f = c ? farbe(c, Q[1]) : Q[1], l = Q[0]; const glut = l === FL.glut;
    if (!glut && haupt && g.farbe) { this.stern = true; const F = farbe(g.farbe), h = 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2], q = 0.72 + 0.55 * Math.sqrt(Math.min(1, h)); f = F.map((v) => Math.min(1, v * q)); }
    e ||= [f, l, glut ? (n === 'glut' ? 0.9 : 0.75) : 0]; this._s.set(x, e); return e;
  }
  /** Woraus das Dach ist: was gewünscht wurde („mit goldenem Dach“) oder was das Rezept vorsieht */
  dach(sonst) { const q = this.g?.dachst; return q ? (STOFFE[q] ? q : `ziegel:${q}`) : sonst; }
  /** Selbstleuchtendes, das kein Fenster ist (0,4 … 0,7 gilt im Bildpunkt als Bleiglas) */
  _hell(g) { return g > 0.38 && g < 0.72 ? (g < 0.5 ? 0.36 : 0.74) : g; }
  _t(s, v = 0.06) { const [f, l, g] = this.st(s); return [l === FL.glut || l === FL.metall || artVon(l) === 2 ? f : this.K.ton(f, v), l, g]; }
  /** Zu klein, um von weitem gesehen zu werden? */
  winzig(d) { return this.zuViel || (this.fern && d * this.T.s < this.grenze); }

  // ───────────────────────────────────────────────────────────────── Körper ──

  q(x, y, z, w, h, t, s, o = {}) { if (o.unsichtbar) { this.mit(lage(this.T, [x, y, z], o.d), () => this._stoss(w, h, t, 0, {})); return this; } if (this.winzig(Math.max(w, h, t))) return this; const [f, l, g] = this._t(s); this.mit(lage(this.T, [x, y, z], o.d), () => { this.mit(lage(this.T, [0, h / 2, 0]), () => this.quader(w, h, t, f, l, { oben: o.oben, obenZ: o.obenZ, g: o.g ?? g })); this._stoss(w, h, t, 0, o); }); return this; }
  /** Nur die Vorderseite eines Steins, der ringsum in der Mauer steckt: 4 Ecken statt 24. d: Drehung um die Senkrechte, t: Abstand der Fläche von der Mitte */
  stirn(x, y, z, w, h, t, s, d = 0, gl = null) { if (this.winzig(Math.max(w, h))) return this; const [f, l, g] = this._t(s); this.mit(lage(this.T, [x, y, z], [0, d, 0]), () => { this._neu(0, h / 2, 0); this._flach([[-w / 2, 0, t], [w / 2, 0, t], [w / 2, h, t], [-w / 2, h, t]], f, l, gl ?? g); }); return this; }
  /** Eine Leiste auf einer Wand: vorn und an den beiden langen Seiten, hinten nicht. Maße und Fuß wie q */
  leiste(x, y, z, w, h, t, s) { if (this.winzig(Math.max(w, h))) return this; const [f, l, g] = this._t(s); this.mit(lage(this.T, [x, y, z]), () => { this._neu(0, h / 2, 0); const a = w / 2, b = t / 2; this._flach([[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]], f, l, g); if (h >= w) { this._flach([[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]], f, l, g); this._flach([[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]], f, l, g); } else { this._flach([[-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]], f, l, g); this._flach([[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]], f, l, g); } }); return this; }
  /** Eine Schindel: Oberseite und Stirn */
  schindel(x, y, z, w, t, dick, s) { if (this.winzig(Math.max(w, t))) return this; const [f, l, g] = this._t(s, 0.16); this.mit(lage(this.T, [x, y, z]), () => { this._neu(0, 0, 0); const a = w / 2, b = t / 2; this._flach([[-a, dick, b], [a, dick, b], [a, dick, -b], [-a, dick, -b]], f, l, g); this._flach([[-a, 0, b], [a, 0, b], [a, dick, b], [-a, dick, b]], f, l, g); }); return this; }
  w(x, y, z, r0, r1, h, s, o = {}) { if (this.winzig(Math.max(r0, r1, h * 0.5) * 2)) return this; const [f, l, g] = this._t(s); this.mit(lage(this.T, [x, y, z], o.d), () => { this.mit(lage(this.T, [0, h / 2, 0]), () => this.walze(r0, r1, h, f, l, { n: o.n || 0, deckel: o.deckel !== false, g: this._hell(o.g ?? g), dreh: o.dreh || 0 })); this._stoss(0, h, 0, Math.max(r0, r1 * 0.8), o); }); return this; }
  k(x, y, z, r, s, o = {}) { const [a, b, c] = Array.isArray(r) ? r : [r, r, r]; if (this.winzig(Math.max(a, b, c) * 2)) return this; const [f, l, g] = this._t(s); this.mit(lage(this.T, [x, y, z], o.d), () => { this.kugel(a, b, c, f, l, { von: o.von, bis: o.bis, g: this._hell(o.g ?? g), wild: o.wild }); if (!o.d) this.mit(lage(this.T, [0, -b, 0]), () => this._stoss(0, b * 2, 0, Math.min(a, c) * 0.86, o)); }); return this; }
  o(x, y, z, R, r, s, o = {}) { if (this.winzig(R * 2)) return this; const [f, l, g] = this._t(s); this.mit(lage(this.T, [x, y, z], o.d), () => this.ring(R, r, f, l, { bogen: o.bogen, ab: o.ab, g: this._hell(o.g ?? g) })); return this; }
  r(W, r0, r1, s, o = {}) { let L = 0; for (let i = 1; i < W.length; i++) L += Math.hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1], W[i][2] - W[i - 1][2]); if (this.winzig(L * 0.6)) return this; const [f, l, g] = this._t(s); this.rohr(W, r0, r1 ?? r0, f, l, { g: this._hell(o.g ?? g), bauch: o.bauch, weich: o.weich !== false }); if (o.fest) for (const p of W) this.mit(lage(this.T, p), () => this._stoss(0, 0.6, 0, r0, {})); return this; }
  /** Leib aus Punkten und [halbe Breite, halbe Höhe]: siehe formen.js */
  l(W, R, s, o = {}) { const [f, l, g] = this._t(s); this.leib(W, R, f, l, { g: this._hell(o.g ?? g), bauch: o.bauch ? this.st(o.bauch)[0] : null, f2: o.zwei ? this.st(o.zwei)[0] : null, muster: o.muster, n: o.n }); return this; }
  dr(x, y, z, U, s, o = {}) { const [f, l, g] = this._t(s); this.mit(lage(this.T, [x, y, z], o.d), () => { this.gedreht(U, f, l, { g: this._hell(o.g ?? g), n: o.n }); this._stoss(0, U[U.length - 1][1], 0, Math.max(...U.map((u) => u[0])) * 0.85, o); }); return this; }
  pl(x, y, z, U, d, s, o = {}) { if (this.winzig(Math.max(...U.map((u) => Math.abs(u[0]) + Math.abs(u[1]))))) return this; const [f, l, g] = this._t(s); this.mit(lage(this.T, [x, y, z], o.d, o.s || 1), () => this.platte(U, d, f, l, { g: this._hell(o.g ?? g) })); return this; }
  /** Tuch, Flügel, Segel, Blatt: P(u, v) → [x, y, z]; von beiden Seiten zu sehen */
  h(P, s, o = {}) { if (this.zuViel) return this; const [f, l0, g] = this._t(s), l = ZWEISEITIG.has(l0) ? l0 : l0 > 999 ? 1256 + ((l0 - 1000) & 255) : l0 === FL.haut || l0 === FL.schuppen ? FL.membran : FL.segel; void g; this.haut(this.fern ? 3 : o.n || 7, this.fern ? 2 : o.m || 5, P, f, l, { flatter: o.flatter || 0 }); return this; }
  t(x, y, z, T, h, s, o = {}) { if (this.winzig(h * 1.6)) return this; const [f, l, g] = this.st(s); this.mit(lage(this.T, [x, y, z], o.d), () => this.text(T, h, f, l, { g: o.g ?? g, tief: o.tief })); return this; }
  /** Netz aus der Welt von GENESIS (Pflanze oder Gebilde), y: Fuß, h: gewünschte Höhe */
  welt(x, y, z, h, art = 'pflanzen') { const L = this.C.W[art], [X, Y, Z] = auf(this.T, x, y, z); if (!L?.length || this.zuViel) return false; const M = L[Math.floor(this.rnd() * L.length)]; this.K.dreht = 64 * this.glied; this.K.werk(M, X, Y - 0.05, Z, (h * this.T.s) / Math.max(0.6, M.height), this.rnd() * 6.28, art === 'pflanzen' ? FL.laub : FL.farbe, null, this.zeit); return true; }

  // ───────────────────────────────────────────────────────── Gruppen und Bewegung ──

  /**
   * Alles in f liegt in dieser Lage. o: { d: Drehung [x, y, z] in Grad, s: Größe, glied }
   * glied: { art, um: Drehpunkt, achse, tempo, weite, welle } – dreht · schwingt · haengt (jedes Stück an seinem Punkt) · schwebt · laeuft (Beine und Arme, jedes um seine
   * Hüfte) · flattert (Flügelpaar, um: [Schulter, Höhe]) · wellt (seitlich) · wogt (auf und ab), beides ab um nach hinten · rollt
   */
  gr(x, y, z, o, f) {
    const T = this.T, alt = this.glied; this.T = lage(T, [x, y, z], o.d, o.s ?? 1); if (o.glied && !alt && this.nr < GLIEDER) { const q = o.glied, k = (this.glied = ++this.nr), R = this.T.R, s = this.T.s, a = q.achse || (q.art === 'wellt' || q.art === 'wogt' ? [0, 0, -1] : q.gegen ? [0, -1, 0] : [0, 1, 0]), l = Math.hypot(...a) || 1, w = q.art === 'dreht' || !q.art ? 1 : q.weite ?? 0.35, A = [0, 1, 2].map((i) => ((R[i * 3] * a[0] + R[i * 3 + 1] * a[1] + R[i * 3 + 2] * a[2]) / l) * w * (q.art === 'schwebt' ? s : 1)), n = ['dreht', 'schwingt', 'schwebt', 'laeuft', 'flattert', 'wellt', 'wogt', 'rollt', 'haengt'].indexOf(q.art || 'dreht'), P = auf(this.T, ...(q.um || [0, 0, 0])); this.gelenk = n === 3 ? P[1] : null; if (n === 3) { P[0] = 0; if (q.hz !== undefined) this.hz = auf(this.T, 0, 0, q.hz)[2]; } if (n === 4) { P[0] = Math.abs((q.um?.[0] || 0) * s); P[2] = (q.welle ?? 0.35) / s; } if (n === 5 || n === 6) P[0] = (q.welle ?? 1) / s; if (n === 7 || n === 8) P[0] = 0; this.K.punkte.push(['glied', k, ...P, Math.max(0, n), ...A, (q.tempo ?? 0.6) * (this.g?.rw ? -1 : 1)]); }
    f(this); this.T = T; this.glied = alt; if (!alt) this.hz = this.gelenk = null; this.K.dreht = 64 * alt; return this;
  }
  /** Alles in f gehört zu diesem Teil des Dings (dingteile.js): „ohne Zeiger“, „mit gelben Kissen“ */
  teil(name, f) { const v = this.K._teil; this.K._teil = v || name; f(this); this.K._teil = v; return this; }
  /** Gleich noch einmal in ein bestehendes Glied (linkes und rechtes Bein gehören zusammen) */
  imGlied(k, f) { const a = this.glied; this.glied = k; f(this); this.glied = a; this.K.dreht = 64 * a; return this; }
  /** n Mal im Kreis */
  um(n, r, f, o = {}) { for (let i = 0; i < n; i++) { const a = (o.ab || 0) + (i / n) * (o.bogen || 360); this.gr(Math.sin((a * PI) / 180) * r, 0, Math.cos((a * PI) / 180) * r, { d: [0, a, 0] }, () => f(this, i, a)); } return this; }
  /** Licht ohne Flamme · Flamme · Feuer */
  licht(x, y, z, f = [1, 0.7, 0.35], w = 9) { const p = auf(this.T, x, y, z); this.K.lichter.push([...p, farbe(f, f), w * Math.sqrt(this.T.s), 0.5]); return this; }
  flamme(x, y, z, gross = 0, f = [1, 0.55, 0.2]) { const p = auf(this.T, x, y, z); this.K.lichter.push([...p, farbe(f, f), gross ? 20 : 9, gross ? 1.6 : 1]); return this; }
  punkt(art, x, y, z) { this.K.punkte.push([art, ...auf(this.T, x, y, z)]); return this; }
  /** Ein eingescannter Gegenstand (echt.js). @returns seine Höhe hier, 0: Er fehlt gerade */
  echt(k, x = 0, y = 0, z = 0, o = {}) { return legeEcht(this, k, x, y, z, o); }
  /** Zeichnet ein ganzes Ding aus dem Bestand an die Stelle, an der der Stift gerade steht */
  rezept(k) { REZEPTE[k]?.f(this, { ...this.g, m: {} }); return this; }
  /** Bauabschnitt: 0 Fundament, 1 Mauern, 2 Dächer, 3 und mehr Schmuck */
  ab(n) { this.K.abschnitt(n); return this; }

  /** Woran man sich stößt: Kästen als dicke Wände, Rundes als Pfosten; Kleines, Hohes und Bewegtes nicht */
  _stoss(w, h, t, r, o) {
    if (o.frei || this.frei || this.glied || this.stoesse > 150 || this.C.lebt) return; const { R, s, p } = this.T; if (R[4] < 0.97) return; w *= s; h *= s; t *= s; r *= s; const y0 = p[1], y1 = y0 + h; if (y0 > 40 || y1 < 0.3 || Math.max(w, t, r * 2) < 0.3) return; const K = this.K; this.stoesse++;
    if (r) { K.klotz(p[0], p[2], r, y0, y1); return; } const c = R[0], q = -R[6]; if (t > w) K.wand(p[0] - q * t * 0.5, p[2] - c * t * 0.5, p[0] + q * t * 0.5, p[2] + c * t * 0.5, y0, y1, w, [], true); else K.wand(p[0] - c * w * 0.5, p[2] + q * w * 0.5, p[0] + c * w * 0.5, p[2] - q * w * 0.5, y0, y1, t, [], true);
  }
}

export { zeichne };
/** Feinheit von Fell, Schuppen und Federn: Kleines hat feinere */
export const feinheit = (g) => klemm(2.2 / (REZEPTE[g.d?.r]?.h || 3), 0.8, 7) / Math.max(0.05, (g.gross || 1) * (g.d?.gr || 1));

// ───────────────────────────────────────────────────────────────────── Pläne als JSON ──

const v3 = (x, d = [0, 0, 0]) => (Array.isArray(x) ? [0, 1, 2].map((i) => zahl(x[i], d[i])) : d), WEG = (x) => (Array.isArray(x) ? x.slice(0, 14).filter(Array.isArray).map((p) => v3(p)) : []);
/** Teile: { form, an: [x, y, z], mass: […], stoff, farbe, dreh, … }. Unbekanntes wird übersprungen, nie wird etwas ausgeführt */
export function json(S, L, tief) {
  if (!Array.isArray(L) || tief > 5) return; for (const t of L.slice(0, 160)) {
    if (!t || typeof t !== 'object' || S.zuViel) continue; if (t.p) { maleTeil(S, t); continue; } const [x, y, z] = v3(t.an), M = Array.isArray(t.mass) ? t.mass.map((v) => zahl(v, 1, 0, 120)) : [zahl(t.mass, 1, 0.01, 120)], s = `${STOFFE[t.stoff] ? t.stoff : 'farbe'}${t.farbe ? `:${t.farbe}` : ''}`, o = { d: t.dreh ? v3(t.dreh) : null, g: t.leucht !== undefined ? zahl(t.leucht, 0, 0, 1) : undefined, frei: t.frei ? 1 : 0 }, a = M[0] ?? 1, b = M[1] ?? a, c = M[2] ?? b; S.oben = Math.max(S.oben || 0, y + (t.form === 'quader' ? b : c));
    if (t.form === 'quader') S.q(x, y, z, a, b, c, s, { ...o, oben: zahl(t.oben, 1, 0, 3) }); else if (t.form === 'kugel') S.k(x, y, z, [a, b, c], s, { ...o, wild: zahl(t.wild, 0, 0, 0.3) }); else if (t.form === 'walze' || t.form === 'zylinder') S.w(x, y, z, a, M.length > 2 ? b : a, M.length > 2 ? c : b, s, { ...o, n: zahl(t.ecken, 0, 0, 24) | 0 }); else if (t.form === 'kegel') S.w(x, y, z, a, 0.001, b, s, { ...o, n: zahl(t.ecken, 0, 0, 24) | 0 }); else if (t.form === 'ring') S.o(x, y, z, a, Math.min(b, a * 0.6), s, { ...o, bogen: zahl(t.bogen, 1, 0.05, 1) });
    else if (t.form === 'rohr') { const W = WEG(t.weg); if (W.length > 1) S.gr(x, y, z, { d: o.d }, () => S.r(W, a, M.length > 1 ? b : a, s, { ...o, bauch: zahl(t.bauch, 0, -5, 5) })); } else if (t.form === 'drehkoerper') { const U = (Array.isArray(t.umriss) ? t.umriss : []).slice(0, 24).filter(Array.isArray).map((p) => [Math.max(0.001, zahl(p[0], 0.1)), zahl(p[1], 0)]); if (U.length > 1) S.dr(x, y, z, U, s, o); }
    else if (t.form === 'platte') { const U = UMRISS[t.umriss] ? UMRISS[t.umriss](a) : (Array.isArray(t.umriss) ? t.umriss : []).slice(0, 40).filter(Array.isArray).map((p) => [zahl(p[0]), zahl(p[1])]); if (U.length > 2) S.pl(x, y, z, U, UMRISS[t.umriss] ? b === a ? a * 0.2 : b : a, s, o); } else if (t.form === 'tuch') { const E = WEG(t.ecken); if (E.length === 4) S.h((u, v) => [0, 1, 2].map((i) => [x, y, z][i] + (E[0][i] * (1 - u) + E[1][i] * u) * (1 - v) + (E[3][i] * (1 - u) + E[2][i] * u) * v), `tuch${t.farbe ? `:${t.farbe}` : ''}`, { flatter: zahl(t.flattert, 0, 0, 1) }); }
    else if (t.form === 'text') S.t(x, y, z, String(t.text || '').slice(0, 24), a, s, o); else if (t.form === 'pflanze') S.welt(x, y, z, a, 'pflanzen') || S.w(x, y, z, 0.1, 0.06, a, 'rinde'); else if (t.form === 'figur') S.welt(x, y, z, a, 'figuren'); else if (t.form === 'licht') S.licht(x, y, z, farbe(t.farbe, [1, 0.7, 0.35]), zahl(t.weite, 9, 1, 30)); else if (t.form === 'feuer') S.flamme(x, y, z, a > 0.6 ? 1 : 0, farbe(t.farbe, [1, 0.55, 0.2])); else if (t.form === 'wasser' || t.form === 'rauch' || t.form === 'glimmen') S.punkt(t.form, x, y, z);
    else if (t.form === 'rezept' && REZEPTE[t.name]) S.gr(x, y, z, { d: o.d, s: zahl(t.gross, 1, 0.05, 6) }, () => REZEPTE[t.name].f(S, { ...S.g, m: {} })); else if (t.form === 'gruppe') { const n = zahl(t.mal, 1, 1, 60) | 0, R = zahl(t.radius, 0), sch = v3(t.schritt), B = t.bewegt && typeof t.bewegt === 'object' ? { art: ['dreht', 'schwingt', 'schwebt'].includes(t.bewegt.art) ? t.bewegt.art : 'dreht', achse: v3(t.bewegt.achse, [0, 1, 0]), tempo: zahl(t.bewegt.tempo, 0.5, -8, 8), weite: zahl(t.bewegt.weite, 0.4, 0, 6) } : null; S.gr(x, y, z, { d: o.d, s: zahl(t.gross, 1, 0.02, 20), glied: B }, () => { if (n > 1 && R) S.um(n, R, () => json(S, t.teile, tief + 1)); else for (let i = 0; i < n; i++) S.gr(sch[0] * i, sch[1] * i, sch[2] * i, {}, () => json(S, t.teile, tief + 1)); }); }
  }
}

