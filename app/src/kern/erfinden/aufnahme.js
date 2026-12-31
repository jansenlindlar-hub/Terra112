// Aufnahme: Ein Rezept ist ein Programm, das mit dem Stift zeichnet. Hier zeichnet es für einen Schreiber mit, der statt Dreiecken seine Teile aufschreibt: Form, Maße, Lage, Stoff.
// Damit kann GENESIS jedes Ding der Bibliothek auseinandernehmen, auch Dinge, die sie nie gebaut hat. Zufall ist fest (gleiche Saat, gleiche Teile). Kein Browser nötig.
import { Stift } from '../../features/genesis/schoepfung/plan.js';
import { REZEPTE } from '../../features/genesis/schoepfung/wissen.js';
import { ECHT } from '../../features/genesis/schoepfung/echt.js';
import { auf, lage } from '../../features/genesis/schoepfung/formen.js';
import { dreh3, zufall } from './rechnen.js';
const leer = () => {}, K0 = (rnd) => ({ rnd, fein: 1, lichter: [], punkte: [], wasser: [], i: [], p: [], n: [], c: [], s: [], m: [], stuecke: [], V: [], stufe: 0, dreht: 0, traufe: null, neu: leer, ecke: () => 0, stein: leer, balken: leer, viereck: leer, flaeche: leer, wand: leer, klotz: leer, masse: leer, richte: leer, richtung: () => [0, 1, 0], walzig: leer, werk: leer, ton: (f) => f, abschnitt() { return this; }, lager(x, y, z, d, f) { f(); return this; }, ort: (x, y, z) => [x, y, z] });
const stoffName = (s) => (Array.isArray(s) ? `farbe:#${s[0].map((v) => Math.round(255 * Math.max(0, Math.min(1, v)) ** (1 / 2.2)).toString(16).padStart(2, '0')).join('')}` : String(s || 'stein').replace(/^\*/, ''));
class Schreiber extends Stift {
  constructor(k, saat) { const rnd = zufall(saat), K = new Proxy(K0(rnd), { get: (o, n) => (n in o || typeof n === 'symbol' ? o[n] : (o[n] = Object.assign(() => 0, { push: leer, forEach: leer }))) }); super({ K, r: rnd, g: { d: { r: k }, m: {} }, W: { pflanzen: [], figuren: [] } }); this.L = []; this.fern = false; this.gruppe = 0; this.gn = 0; }
  winzig() { return this.L.length > 1400; }
  get zuViel() { return this.L.length > 1400; }
  _ab(form, x, y, z, d, m, s, mehr = {}) { if (this.L.length > 1400) return this; const T = d || x || y || z ? lage(this.T, [x, y, z], d) : this.T; this.L.push({ form, p: T.p.slice(), R: Array.from(T.R), s: T.s, m, st: stoffName(s), g: this.gruppe, ...(this.glied ? { glied: this.glied } : {}), ...mehr }); return this; }
  q(x, y, z, w, h, t, s, o = {}) { return o.unsichtbar ? this : this._ab('quader', x, y, z, o.d, [w, h, t], s, o.oben !== undefined && o.oben !== 1 ? { oben: o.oben, obenZ: o.obenZ ?? o.oben } : {}); }
  stirn(x, y, z, w, h, t, s, d = 0) { return this._ab('quader', x, y, z, [0, d, 0], [w, h, Math.max(0.004, Math.min(0.02, t))], s, { zier: 1 }); }
  leiste(x, y, z, w, h, t, s) { return this._ab('quader', x, y, z, null, [w, h, t], s, { zier: 1 }); }
  schindel(x, y, z, w, t, dick, s) { return this._ab('quader', x, y, z, null, [w, dick, t], s, { zier: 1 }); }
  w(x, y, z, r0, r1, h, s, o = {}) { return this._ab('walze', x, y, z, o.d, [r0, r1, h], s, { ...(o.n ? { n: o.n } : {}), ...(o.deckel === false ? { offen: 1 } : {}) }); }
  k(x, y, z, r, s, o = {}) { const [a, b, c] = Array.isArray(r) ? r : [r, r, r]; return this._ab('kugel', x, y, z, o.d, [a, b, c], s, { ...(o.von !== undefined || o.bis !== undefined ? { von: o.von ?? 0, bis: o.bis ?? 1 } : {}) }); }
  o(x, y, z, R, r, s, o = {}) { return this._ab('ring', x, y, z, o.d, [R, r], s, { ...(o.bogen !== undefined && o.bogen !== 1 ? { bogen: o.bogen, ab: o.ab || 0 } : {}) }); }
  r(W, r0, r1, s, o = {}) { return this._ab('rohr', 0, 0, 0, null, [r0, r1 ?? r0], s, { W: W.map((p) => p.slice(0, 3)), ...(o.bauch ? { bauch: o.bauch } : {}) }); }
  l(W, R, s) { return this._ab('leib', 0, 0, 0, null, [0, 0], s, { W: W.map((p) => p.slice(0, 3)), Q: R.map((r) => (Array.isArray(r) ? r.slice(0, 2) : [r, r])) }); }
  dr(x, y, z, U, s, o = {}) { return this._ab('dreh', x, y, z, o.d, [0, 0], s, { U: U.map((u) => u.slice(0, 2)) }); }
  pl(x, y, z, U, d, s, o = {}) { const k = o.s || 1; return this._ab('platte', x, y, z, o.d, [d * k], s, { U: U.map((u) => [u[0] * k, u[1] * k]) }); }
  h(P, s, o = {}) { const n = o.n || 7, m = o.m || 5, N = []; for (let j = 0; j <= 3; j++) for (let i = 0; i <= 4; i++) { const q = P(i / 4, j / 3); if (!q || q.some((v) => !Number.isFinite(v))) return this; N.push(q.slice(0, 3)); } void n; void m; return this._ab('tuch', 0, 0, 0, null, [5, 4], s, { N }); }
  t(x, y, z, T, h, s, o = {}) { return this._ab('text', x, y, z, o.d, [h], s, { T: String(T), zier: 1 }); }
  welt(x, y, z, h, art = 'pflanzen') { return this._ab(art === 'pflanzen' ? 'pflanze' : 'figur', x, y, z, null, [h], 'laub'), true; }
  licht(x, y, z, f, w = 9) { return this._ab('licht', x, y, z, null, [w], 'glut'); }
  flamme(x, y, z, gross = 0) { return this._ab('feuer', x, y, z, null, [gross ? 1 : 0.4], 'glut'); }
  punkt(art, x, y, z) { this.K.punkte.push([art, x, y, z]); return this._ab('punkt', x, y, z, null, [0.1], 'glut', { art }); }
  echt(k, x = 0, y = 0, z = 0, o = {}) { const E = ECHT[k]; if (!E) return 0; const f = (o.h ? o.h / E.m[1] : o.s || 1); this._ab('scan', x, y, z, o.d, [E.m[0] * f, E.m[1] * f, E.m[2] * f], 'farbe', { scan: k }); return E.m[1] * f; }
  gr(x, y, z, o, f) { const T = this.T, alt = this.glied, g = this.gruppe; this.T = lage(T, [x, y, z], o.d, o.s ?? 1); if (o.glied && !alt && this.nr < 8) this.glied = ++this.nr; this.gruppe = ++this.gn; f(this); this.T = T; this.glied = alt; this.gruppe = g; return this; }
  imGlied(k, f) { const a = this.glied; this.glied = k; f(this); this.glied = a; return this; }
  fleisch(o, f) { (f || o)?.(this); return this; }
  rezept(k) { REZEPTE[k]?.f(this, { ...this.g, m: {} }); return this; }
  ab() { return this; }
  _stoss() {}
  // Was ein Rezept unmittelbar als Körper zeichnet (Leiber von Tieren, Felsen), zählt als eigene Form in seiner Lage
  quader(w, h, t, f) { return this._ab('quader', 0, -h / 2, 0, null, [w, h, t], [f]); }
  kugel(a, b, c, f) { return this._ab('kugel', 0, 0, 0, null, [a, b, c], [f]); }
  walze(r0, r1, h, f) { return this._ab('walze', 0, -h / 2, 0, null, [r0, r1, h], [f]); }
  ring(R, r, f) { return this._ab('ring', 0, 0, 0, null, [R, r], [f]); }
  rohr(W, r0, r1, f) { return this._ab('rohr', 0, 0, 0, null, [r0, r1], [f], { W: W.map((p) => p.slice(0, 3)) }); }
  leib(W, R, f) { return this._ab('leib', 0, 0, 0, null, [0, 0], [f], { W: W.map((p) => p.slice(0, 3)), Q: R.map((r) => (Array.isArray(r) ? r.slice(0, 2) : [r, r])) }); }
  gedreht(U, f) { return this._ab('dreh', 0, 0, 0, null, [0, 0], [f], { U: U.map((u) => u.slice(0, 2)) }); }
  platte(U, d, f) { return this._ab('platte', 0, 0, 0, null, [d], [f], { U: U.map((u) => u.slice(0, 2)) }); }
  haut(n, m, P, f) { return this.h(P, [f]); }
  text() { return this; }
  _flach() {} _e() { return 0; } _neu() {} augapfel(r, f) { return this._ab('kugel', 0, 0, 0, null, [r, r, r], [f]); }
}
/** Die Teile eines Dings. @returns null, wenn es sich nicht aufschreiben lässt */
export function nimmAuf(k, saat = 7) { const Q = REZEPTE[k]; if (!Q?.f) return null; const S = new Schreiber(k, saat); try { Q.f(S, { ...S.g, m: {} }); } catch (e) { return { fehler: e.message, wo: String(e.stack).split('\n').slice(1, 3).map((z) => z.trim().replace(/.*schoepfung\/|.*genesis\//, '')).join(' < '), L: S.L }; } return { k, de: Q.de, h: Q.h, g: Q.g, L: S.L.filter((t) => t.m.every((v) => Number.isFinite(v)) && t.p.every((v) => Number.isFinite(v))) }; }
export { auf, dreh3, lage };
