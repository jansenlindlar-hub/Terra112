// Der Bauer: GENESIS baut weiter, während man spielt.
//
// Alle ein bis zwei Minuten beginnt er ein Vorhaben in der Nähe des Spielers, und man sieht ihm dabei zu: ein neuer Ort mit einer Idee in der Mitte
// (vorhaben.js), ein Tor in eine Welt, die es eben noch nicht gab, ein Riesentier mit einer Stadt, ein Ausbau, eine Ringbahn, jemand, dem etwas fehlt (noete.js).
// Was er wählt, hängt davon ab, was hier schon steht, was zuletzt drankam und was der Spieler mag. Was man löst, lässt Orte wachsen: Wer hilft, bekommt mehr Welt.
//
// Ein Vorhaben ist eine Folge von Schritten (ein Generator), jeder Schritt wartet auf den vorigen. Es fängt nie an, während jemand redet, spielt oder reist.
// Gebaut wird nur, wo man hinkommt (gehweg.js), nie auf Wegen, in stillen Landschaften oder anderen vor der Nase. Gespeichert werden Orte, Nöte und Verweise
// auf Bauwerke, keine Netze. Abschalten: Menü, „GENESIS baut von selbst weiter“.

import './bauer_texte.js';
import { getLanguage, t } from '../../../ui/i18n.js';
import { RAETSEL, hash } from '../raetsel.js';
import { Spuren } from '../spuren.js';
import { gehweg, gerundet } from './gehweg.js';
import { fahrbar, halb, lebt, name as dingName, pruefe } from './gedanke.js';
import { NAMEN, NOETE, VERLIERBAR, gestillt, kannD } from './noete.js';
import { PLAENE, entwirfOrt, wuerfel, wunder } from './vorhaben.js';
import { ZUG } from './welten_wissen.js';
import { REZEPTE } from './wissen.js';
import { oklch } from '../../../evolve/color.js';

const ERST = 50, TAKT = 90, ORTE = 60, ORTE_WELT = 14, FENSTER = 360, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), l = () => (getLanguage() === 'de' ? 'de' : 'en'), eins = (L) => L[Math.floor(Math.random() * L.length)], weit = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rund = (v) => Math.round(v * 10) / 10, saat = () => 1 + Math.floor(Math.random() * 2 ** 30), fuell = (k, ...a) => a.reduce((s, x, i) => s.replaceAll(`{${i}}`, x), t(k)), LEITER = [0, 2, 4, 7, 9, 12, 14, 16], MOLL = [0, 3, 5, 7, 10, 12, 15, 17];
const FARBE = { klang: [0.75, 0.7, 1], licht: [1, 0.85, 0.5], wasser: [0.5, 0.85, 1], garten: [0.65, 1, 0.55], markt: [1, 0.72, 0.4], wissen: [0.6, 0.75, 1], rast: [1, 0.65, 0.35], spiel: [1, 0.6, 0.8], gedenken: [0.85, 0.88, 1], werk: [1, 0.8, 0.45], wacht: [1, 0.9, 0.7], zauber: [0.8, 0.55, 1], grusel: [0.5, 0.9, 0.55], tor: [0.55, 0.8, 1] };
const TON = { klang: 0.76, licht: 0.2, wasser: 0.62, garten: 0.38, markt: 0.13, wissen: 0.7, rast: 0.1, spiel: 0.96, gedenken: 0.68, werk: 0.16, wacht: 0.18, zauber: 0.83, grusel: 0.42, tor: 0.6 };

/** Was zu einem Ort dazukommt, je weiter er ist: [Ding oder null für eine Erfindung, wer dazugehört, welches Tier] */
const ANBAU = [
  [[{ r: 'haus' }, 'frau'], [{ r: 'haus', gr: 0.9 }, 'mann'], [{ r: 'hofscheune' }, 'mann', 'schaf'], [{ r: 'scheune' }, null, 'kuh'], [{ r: 'werkhalle' }, 'zwerg']],
  [[{ r: 'pavillon' }, 'frau'], [{ r: 'laufbrunnen' }, 'kind'], [{ r: 'kapelle' }, 'frau'], [{ b: 'garten', gr: 0.75 }, 'mann'], [{ r: 'gasthaus' }, 'koch'], [{ r: 'baumhaus' }, 'kind']],
  [[null, 'zwerg'], [null, 'mann'], [{ b: 'muehle' }, 'mann'], [{ b: 'statue' }, null], [{ r: 'observatorium' }, 'zauberer']],
  [[null, 'roboter'], [{ b: 'turm' }, 'ritter'], [{ r: 'karussell' }, 'kind'], [{ b: 'kirche' }, 'frau']],
];

export class Bauer {
  constructor(S) { this.S = S; this.t = 0; this.place = null; this.spur = null; this.R = new Map(); this._leer(); }
  _leer() { this.O = []; this.N = []; this.schatz = []; this.nr = 1; this.n = 0; this.war = []; this.was = []; this.mal = 1; this.T = ERST; this.V = null; this.traegt = null; this.eile = 0; this.soll = null; this.wall = 0; this.nach = 0; this.neu = []; }
  get an() { return !this.S.spiel.s.aus?.bauer; }
  get welt() { return this.S.welt; }
  get sp() { return this.S.spiel; }
  hier() { const w = this.welt; return this.O.filter((o) => o.w === w); }

  // ──────────────────────────────────────────────────────────────── Merken ──
  zustand() { return { v: 1, nr: this.nr, n: this.n, mal: this.mal, T: Math.round(this.T), war: this.war.slice(-40), was: this.was.slice(-24), O: this.O.map((o) => ({ id: o.id, w: o.w, x: rund(o.x), z: rund(o.z), R: rund(o.R), d: Number(o.d.toFixed(3)), n: o.n, zw: o.zw, pl: o.pl, st: o.st, reif: o.reif, r: o.r || undefined, lohn: o.lohn || undefined, tor: o.tor || undefined, ring: o.ring || undefined, da: o.da ? 1 : 0, m: o.m, B: o.B, W: o.W, weg: o.weg?.length ? o.weg.map((p) => p.map(rund)) : undefined, ak: o.ak?.length ? o.ak.map((p) => p.map((v) => Number(v.toFixed(2)))) : undefined })), N: this.N.map(({ q, ...n }) => { void q; return n; }), schatz: this.schatz, wall: Date.now() }; }
  lies(j) {
    this._leer(); this.R.clear(); if (!j || j.v !== 1) return; const z = (v, a, b, d = 0) => (Number.isFinite(Number(v)) ? klemm(Number(v), a, b) : d), T = (s, n = 60) => (typeof s === 'string' ? s.slice(0, n) : ''), W = (w) => (/^(o|w\d{1,5})$/.test(w) ? w : null), ids = (L, n = 60) => (Array.isArray(L) ? L : []).filter(Number.isInteger).slice(0, n);
    this.nr = z(j.nr, 1, 1e6, 1) | 0; this.n = z(j.n, 0, 1e6) | 0; this.mal = z(j.mal, 0.3, 4, 1); this.T = klemm(z(j.T, 0, 400, ERST), 20, 200); this.wall = z(j.wall, 0, 1e15); this.war = (Array.isArray(j.war) ? j.war : []).filter(Array.isArray).slice(-40).map((k) => k.filter((x) => typeof x === 'string' && x.length < 40).slice(0, 14)); this.was = (Array.isArray(j.was) ? j.was : []).filter((x) => typeof x === 'string').slice(-24);
    for (const o of (Array.isArray(j.O) ? j.O : []).slice(-ORTE)) { const w = W(o?.w); if (!w || !/^b\d{1,7}$/.test(o.id || '')) continue; this.O.push({ id: o.id, w, x: z(o.x, -1e6, 1e6), z: z(o.z, -1e6, 1e6), R: z(o.R, 2, 60, 10), d: z(o.d, -7, 7), n: { de: T(o.n?.de) || 'Ort', en: T(o.n?.en) || 'Place' }, zw: FARBE[o.zw] ? o.zw : 'licht', pl: PLAENE[o.pl] ? o.pl : '', st: z(o.st, 0, 9) | 0, reif: z(o.reif, 0, 9) | 0, r: Array.isArray(o.r) && RAETSEL[o.r[0]] ? [o.r[0], o.r[1] ? 1 : 0] : null, lohn: o.lohn === 'tor' ? 'tor' : null, tor: o.tor ? 1 : 0, ring: o.ring ? 1 : 0, da: o.da ? 1 : 0, m: Number.isInteger(o.m) ? o.m : null, B: ids(o.B), W: ids(o.W), weg: (Array.isArray(o.weg) ? o.weg : []).filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)).slice(0, 90), ak: (Array.isArray(o.ak) ? o.ak : []).filter((p) => Array.isArray(p) && p.length === 5 && p.every(Number.isFinite)).slice(0, 8) }); }
    for (const n of (Array.isArray(j.N) ? j.N : []).slice(-24)) { const w = W(n?.w); if (!w || !NOETE[n.t] || !Number.isInteger(n.i)) continue; const d = n.ding ? pruefe(n.ding) : null; if (n.ding && !d) continue; this.N.push({ w, t: n.t, i: n.i, o: T(n.o, 10), x: z(n.x, -1e6, 1e6), z: z(n.z, -1e6, 1e6), zu: Number.isInteger(n.zu) ? n.zu : undefined, ding: d || undefined, b: Number.isInteger(n.b) ? n.b : undefined, wo: Array.isArray(n.wo) && n.wo.every(Number.isFinite) ? n.wo.slice(0, 2) : undefined, W: (Array.isArray(n.W) ? n.W : []).filter((x) => ['bauen', 'fuehren', 'bringen', 'holen'].includes(x)), an: n.an ? 1 : 0 }); }
    this.schatz = (Array.isArray(j.schatz) ? j.schatz : []).filter((q) => W(q?.w) && Number.isFinite(q.x) && Number.isFinite(q.z)).slice(-12).map((q) => ({ w: q.w, x: q.x, z: q.z, a: T(q.a), b: T(q.b) }));
    const h = this.wall ? (Date.now() - this.wall) / 3.6e6 : 0; this.nach = h > 2 && this.O.length ? Math.min(3, 1 + Math.floor(h / 8)) : 0;
  }

  // ───────────────────────────────────────────────────────── Kommen und Gehen ──
  _betritt(place) { this.place = place; this.V?.g.return?.(); this.V = null; this.R.clear(); this.traegt = null; this.T = Math.max(this.T, this.eile ? 3 : this.n ? 24 : ERST); this._spuren(); this._ringe(); for (const n of this.N) if (n.w === this.welt && n.ding && n.wo && !this._stueck(n.b)) n.b = this._lege(n)?.i; }
  /** Die Spurenkarte dieser Welt: Wo es eine Region gibt, ist es ihre; sonst ein Fenster, das mit dem Spieler wandert */
  _spuren(neu = false) {
    const p = this.place, P = this.S.app.player.pos, reg = this.S.region.spuren; if (!neu && this.eigen) this._spurWeg(); if (reg) { this.spur = reg; this.mitte = null; } else { const x = Math.round(P.x), z = Math.round(P.z); this._spurWeg(); this.spur = new Spuren({ x0: x - FENSTER, z0: z - FENSTER, x1: x + FENSTER, z1: z + FENSTER }); this.eigen = true; this.mitte = { x, z }; } const X = this.hier(); if (!X.length && reg) return; for (const o of X) this._male(o); this.spur.setze(); for (const o of X) this._maehe(o); void p;
  }
  _spurWeg() { if (this.eigen) this.spur?.dispose(); this.eigen = false; this.spur = null; }
  _male(o, bis = 1e9) { const S = this.spur; S.platz(o.x, o.z, o.R * 0.92, 0.72); if (o.weg?.length > 1) S.weg(o.weg.slice(0, bis), 1.5); for (const a of o.ak || []) S.acker(...a); }
  _maehe(o) { const F = this.place.flora; F.leereIm?.(o.x, o.z, o.R); for (const a of o.ak || []) F.leereIm?.(a[0], a[1], Math.hypot(a[2], a[3])); for (let i = 0; i < (o.weg?.length || 0); i += 3) F.leereIm?.(o.weg[i][0], o.weg[i][1], 4); }
  _ringe() { const P = this.sp.platz; if (P) P.extra = this.hier().filter((o) => o.ring).map((o) => ({ id: o.id, x: o.x, z: o.z, R: o.R + 8 })); }
  raus() { this.V?.g.return?.(); this.V = null; this._spurWeg(); this.place = null; this.R.clear(); this.traegt = null; }
  /** Eine Welt, die gerade zum ersten Mal betreten wird: Wahrzeichen und Tiere sofort, dann drei Vorhaben dicht hintereinander */
  belebe(W) {
    const S = this.S, place = S.spiel.place; if (!place || !this.an) return; this.eile = 4; if (this.place !== place) this._betritt(place); this.T = 7; const A = W.a.map((k) => ZUG[k]), wahr = A.flatMap((z) => z.wahr || []).sort(() => Math.random() - 0.5).slice(0, 2), tiere = [...new Set(A.flatMap((z) => z.tiere || []))].filter((q) => REZEPTE[q]?.lebt).sort(() => Math.random() - 0.5).slice(0, 4);
    for (const d0 of wahr) { const d = pruefe(d0); if (!d) continue; const R = halb(d) + 2, p = this._platz(R, { von: R + 45, bis: 190, sicht: false }); if (p) this._setz(null, d, p.x, p.z, S.zumSpieler(p.x, p.z), { sofort: true }); } for (const r of tiere) { const p = this._platz(3, { von: 22, bis: 110, sicht: false }); if (p) for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i++) S.wesen.erschaffe({ r }, p.x + i * 2.4, p.z + i * 1.7, { auftritt: false }); } setTimeout(() => { if (this.place === place) this._sagt(t('bau_lebt1')); }, 5200);
  }

  // ─────────────────────────────────────────────────────────────────── Jedes Bild ──
  frame(dt, L, nah) {
    const place = this.sp.place; if (!place) return; this.t += dt; if (this.place !== place) this._betritt(place); const P = this.S.app.player.pos; if (this.mitte && Math.hypot(P.x - this.mitte.x, P.z - this.mitte.z) > 170) this._spuren(true);
    this._orte(dt, L, nah, P); this._noete(dt, L, nah, P); this._hand(L, nah, P); if (!this.an || this._stoert()) return; if (this.V) { this._weiter(dt); return; } if ((this.T -= dt * this.mal) < 0) this._beginne();
  }
  /** Redet, spielt, reist jemand? Dann wartet er */
  _stoert() { const sp = this.sp; return !!(sp.redet || sp.platz?.jetzt || sp.platz?.rahmen?.offen || sp.warte?.length || this.S.app.guide?.active || this.S.regeln.fahrtJ || this.S.welten.geht || sp.tiefe?.geht); }
  _weiter(dt) {
    const V = this.V; V.t += dt; if ((V.w -= dt) > 0) return; let r; try { r = V.g.next(); } catch (e) { console.error('[genesis] Bauer', V.art, e); this.V = null; this.T = 25; return; }
    if (!r.done) { V.w = Number(r.value) || 0.2; if (V.t > 260) { V.g.return(); this.V = null; this.T = 20; } return; } this.V = null; if (r.value === false) { this.T = 12; this.was.pop(); return; } this.n++; this.T = this.nach > 0 && --this.nach >= 0 && this.nach ? 0.5 : TAKT * (0.75 + 0.5 * Math.random()) * (this.eile > 0 && this.eile-- ? 0.14 : 1); if (!this.nach && this.neu.length) { const L = this.neu.splice(0); this._sagt(fuell('bau_weg0', L.join(', ')), 7600); } this.sp.sichere?.(true);
  }

  // ──────────────────────────────────────────────────────────────── Was als Nächstes? ──
  _beginne() { const art = this.soll?.art || this._waehle(), X = this.soll?.X || {}; this.soll = null; if (!art) { this.T = 20; return; } this.V = { art, g: this[`_v_${art}`]({ ...X, sofort: this.nach > 0 }), w: 0, t: 0 }; this.was.push(art); while (this.was.length > 24) this.was.shift(); }
  _waehle() {
    const P = this.S.app.player.pos, X = this.hier(), nah = X.filter((o) => weit(o, P) < 190), offen = this.N.filter((n) => n.w === this.welt && Math.hypot(n.x - P.x, n.z - P.z) < 320), G = { ort: X.length >= ORTE_WELT ? 0.15 : nah.length < 4 ? 3 : 0.6, portal: X.some((o) => o.tor && weit(o, P) < 620) ? 0.2 : 1.9, wunder: this.n > 1 && !this.S.wesen.L.some((w) => w.welt === this.welt && w.d.siedl) ? 1 : 0.04, ausbau: X.reduce((s, o) => s + (weit(o, P) < 420 ? o.reif : 0), 0) * 2.6 + (nah.some((o) => o.st < 2) ? 0.5 : 0), not: X.length && offen.length < 2 ? 2 : 0.1, ring: nah.some((o) => !o.ring && !o.tor) && !X.some((o) => o.ring && weit(o, P) < 500) ? 0.9 : 0 };
    if (this.S.region.p) G.wunder = 0; for (const [i, a] of [...this.was].reverse().slice(0, 6).entries()) if (G[a]) G[a] *= [0.12, 0.4, 0.6, 0.8, 0.9, 0.95][i]; if (!this.n) return 'ort'; let s = Math.random() * Object.values(G).reduce((a, b) => a + b, 0); for (const [k, g] of Object.entries(G)) if ((s -= g) < 0) return k; return 'ort';
  }
  _mag(k) { const M = this.S.geist?.mag, q = /^(m|w|u|auf):(b:)?(\w+)$/.exec(k); return (q && M?.get(q[3])) || 0; }
  _sagt(x, ms = 6200) { this.sp.erzaehle ? this.sp.erzaehle(x, 'leise') : this.sp.sage(x, ms); }
  _ansage(k, n, ...a) { this._sagt(fuell(`${k}${1 + Math.floor(Math.random() * n)}`, ...a)); }

  // ────────────────────────────────────────────────────────────────────────── Wo? ──
  get _G() { const p = this.place; return { h: (x, z) => p.h(x, z), tief: (x, z) => { const w = p.wasser?.(x, z); return w ? w.spiegel - w.grund : 0; }, suess: (x, z) => { const w = p.wasser?.(x, z); return w && w.art !== 'meer' ? w.spiegel - w.grund : 0; } }; }
  _frei(x, z, R) {
    const S = this.S, p = this.place, reg = S.region.p; if (!S.bauh.grund.frei(x, z, R) || (p.orte && !p.orte.frei(x, z, R)) || p.flora.dorf?.zu?.(x, z, R + 4)) return false; for (let k = 0; k < 9; k++) { const a = k * 0.785, r = k ? R * 0.85 : 0; if (this.spur && !this.spur.frei(x + Math.sin(a) * r, z + Math.cos(a) * r, 1)) return false; }
    const q = { x, z }; if (reg && (reg.stille.some((s) => weit(s, q) < s.r + R) || reg.orte.some((o) => weit(o, q) < (o.R || 12) + R + 5) || (reg.bach || []).some((b, i) => i % 3 === 0 && Math.hypot(b[0] - x, b[1] - z) < R + 5))) return false; return !this.hier().some((o) => weit(o, q) < o.R + R + 14);
  }
  _note(x, z, R) { const { h, tief } = this._G, sea = this.place.snap.land.sea || 0, y = h(x, z); if (y < sea + 0.9 || tief(x, z) > 0.05) return null; let lo = y, hi = y; for (let k = 0; k < 14; k++) { const a = k * 0.449, r = k % 2 ? R : R * 0.55, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, q = h(X, Z); if (q < sea + 0.6 || tief(X, Z) > 0.05) return null; lo = Math.min(lo, q); hi = Math.max(hi, q); } const s = (hi - lo) / (2 * R); return s > 0.3 || !this._frei(x, z, R) ? null : s * 6; }
  /** Ein Platz in der Nähe: eben, trocken, frei, zu Fuß erreichbar, am liebsten dort, wo man hinschaut */
  _platz(R, { von = R + 16, bis = 125, sicht = true, um = null, lage = null } = {}) {
    const P = um || this.S.app.player.pos, be = this.S.app.rig.bearing, { h } = this._G, L = [], auge = h(P.x, P.z) + 3, N = 90; for (let i = 0; i < N; i++) { const q = i / N, a = be + (i % 2 ? 1 : -1) * (0.12 + 3 * q ** 1.6), r = von + (bis - von) * ((i * 0.618034) % 1), x = P.x + Math.sin(a) * r, z = P.z - Math.cos(a) * r, n = this._note(x, z, R); if (n === null) continue; const vorteil = lage ? this._lage(lage, x, z, R) : 0; if (vorteil === null) continue; let s = n - vorteil + 0.006 * r + 0.3 * Math.abs(Math.atan2(Math.sin(a - be), Math.cos(a - be))); if (sicht) { const y1 = h(x, z) + 4; for (let k = 1; k < 7; k++) { const u = k / 7; if (h(P.x + (x - P.x) * u, P.z + (z - P.z) * u) > auge + (y1 - auge) * u) { s += 1.1; break; } } } L.push([s, x, z]); }
    L.sort((a, b) => a[0] - b[0]); for (const [, x, z] of L.slice(0, 6)) { const w = this._hin(P, { x, z }, R + 3); if (w) return { x, z, weg: w.weg }; } return null;
  }
  /** Auf der Höhe oder am Ufer? Je besser es passt, desto größer; null: gar nicht */
  _lage(lage, x, z, R) { const { h, tief } = this._G; if (lage === 'hoch') { let m = 0; for (let k = 0; k < 8; k++) m += h(x + Math.sin(k * 0.785) * 60, z + Math.cos(k * 0.785) * 60) / 8; return klemm((h(x, z) - m) / 5, -0.6, 1.4); } for (let k = 0; k < 16; k++) if (tief(x + Math.sin(k * 0.393) * (R + 9), z + Math.cos(k * 0.393) * (R + 9)) > 0.3) return 1; return null; }
  _amUfer(P) { const { tief } = this._G; for (let k = 0; k < 60; k++) if (tief(P.x + Math.sin(k * 2.4) * (30 + 2 * k), P.z + Math.cos(k * 2.4) * (30 + 2 * k)) > 0.5) return true; return false; }
  /** Ein freier Fleck dicht bei jemandem, auch mitten in einem Ort, nur nicht auf dessen Weg */
  _nahbei(q, R, von = R + 2, bis = von + 12) {
    const { h, tief } = this._G, P = this.S.app.player.pos, W = this.hier().flatMap((o) => o.weg || []), y0 = h(q.x, q.z), a0 = Math.atan2(P.x - q.x, P.z - q.z); let best = null, bs = 0.9; for (let i = 0; i < 64; i++) { const u = i / 64, a = a0 + 0.9 + i * 2.4, r = von + (bis - von) * u, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r; if (tief(x, z) > 0.05 || !this.S.bauh.grund.frei(x, z, R) || Math.hypot(x - P.x, z - P.z) < R + 1.3 || W.some((p) => Math.hypot(p[0] - x, p[1] - z) < R + 1.2) || (this.place.orte && !this.place.orte.frei(x, z, R))) continue; const s = Math.max(Math.abs(h(x + R, z) - h(x - R, z)), Math.abs(h(x, z + R) - h(x, z - R))) / (2 * R) + 0.4 * u + 0.04 * Math.abs(h(x, z) - y0); if (s < bs) { bs = s; best = { x, z }; } } return best;
  }
  /** Der Spieler wünscht sich etwas, und jemand hier wartet genau darauf? Dann entsteht es bei ihm und nicht irgendwo im Blickfeld */
  wunschort(d, R = halb(d) + 0.6) {
    if (!d || !this.place) return null; const P = this.S.app.player.pos; let best = null, bd = 48; for (const n of this.N) { if (n.w !== this.welt) continue; const q = this._wer(n), e = q ? Math.hypot(q.x - P.x, q.z - P.z) : 1e9, was = NOETE[n.t].was; if (e > bd || !(was === 'gleich' ? d.r === q.d.r : was === 'ding' ? d.r === n.ding?.r : was === 'wasser' ? d.r === 'teich' || kannD(d, was) : was !== 'mutter' && kannD(d, was))) continue; const p = this._nahbei(q, R, R + 2.6, Math.max(R + 5, Math.min(R + 14, NOETE[n.t].r * 0.8 + R))); if (p) { best = p; bd = e; } } return best;
  }
  _hin(a, b, nahe = 5, o = {}) { const d = Math.hypot(a.x - b.x, a.z - b.z), w = gehweg(this._G, a, b, { nahe, g: d > 170 ? 7 : 5, schwimmt: true, ...o }); return w && w.lang < d * 3.4 + 60 ? w : null; }

  // ────────────────────────────────────────────────────────────────────── Vorhaben ──
  _stueck(i) { return Number.isInteger(i) ? this.S.bauh.s.L.find((b) => b.i === i && !b.ab) || null : null; }
  /** Setzt ein Ding oder Wesen, das zu einem Ort gehört. @returns {{ b?, w? }|null} */
  _setz(o, d, x, z, dreh, { sofort = false, v = 3 } = {}) { const S = this.S; if (lebt(d) || fahrbar(d)) { const w = S.wesen.erschaffe(d, x, z, { yaw: dreh, auftritt: !sofort }); o?.W.push(w.i); return { w }; } const b = S.bauh.ding({ d, W: S.platzAn(d, x, z, dreh), sel: 1, sofort, v }); if (b) o?.B.push(b.i); return b ? { b } : null; }
  _welt(o, x, z) { const c = Math.cos(o.d), s = Math.sin(o.d); return [o.x + x * c + z * s, o.z - x * s + z * c]; }
  _neuer(p, R, n, zw) { const S = this.S, W = p.weg?.length > 2 ? gerundet(p.weg.map((q) => [...q])) : []; while (W.length > 2 && Math.hypot(W[W.length - 1][0] - p.x, W[W.length - 1][1] - p.z) < R * 0.7) W.pop(); const e = W[W.length - 1] || [S.app.player.pos.x, S.app.player.pos.z], o = { id: `b${this.nr++}`, w: this.welt, x: p.x, z: p.z, R, d: Math.atan2(e[0] - p.x, e[1] - p.z), n, zw, st: 0, reif: 0, r: null, lohn: null, tor: 0, ring: 0, da: 0, m: null, B: [], W: [], weg: W.slice(0, 90), baut: 1 }; this.O.push(o); this._raeume(); return o; }
  /** Zu viele Orte? Der älteste in dieser Welt, den nie jemand betreten hat, verschwindet wieder */
  _raeume() { const X = this.hier(), P = this.S.app.player.pos; if (X.length <= ORTE_WELT && this.O.length <= ORTE) return; const o = X.filter((q) => !q.baut && !q.da && !q.tor && weit(q, P) > 220)[0] || X.filter((q) => !q.baut && !q.tor && weit(q, P) > 320)[0]; if (!o) return; for (const i of o.B) { const b = this._stueck(i); if (b) this.S.bauh.streiche(b); } for (const i of o.W) { const w = this.S.wesen.L.find((q) => q.i === i); if (w && w.modus !== 'folgt') this.S.wesen.weg(w); } this.O.splice(this.O.indexOf(o), 1); this.N = this.N.filter((n) => n.o !== o.id); }
  *_wegLegen(o, sofort) { const n = o.weg.length; if (n < 3) { this.spur.platz(o.x, o.z, o.R * 0.92, 0.72); this.spur.setze(); this._maehe(o); return; } for (let k = sofort ? n : 6; ; k = Math.min(n, k + 7)) { this._male(o, k); this.spur.setze(); if (k >= n) break; yield 0.45; } this._maehe(o); }
  _zeig(o, hoehe = 9) { this.S.zeige(o.x, this.place.h(o.x, o.z) + hoehe, o.z, 40); }

  /** Ein Stück eines Orts: ein bekanntes Ding, oder eine Erfindung für eine Aufgabe */
  *_teil(o, q, x, z, sofort, v = 3) { const S = this.S; if (!q.tut) return this._setz(o, q.d, x, z, o.d + q.dreh, { sofort, v }); let fertig = false, r = null; const letzt = S.letzt, lb = S.bauh.letzt; S.erfindung({ tut: [q.tut] }, { still: true, wo: { x, z }, gib: (e) => { S.letzt = letzt; S.bauh.letzt = lb; r = e; fertig = true; } }); for (let i = 0; i < 90 && !fertig; i++) yield 0.35; if (r?.b) { r.b.sel = 1; r.b.d = o.d + q.dreh; o.B.push(r.b.i); } else if (r?.w) o.W.push(r.w.i); return r || this._setz(o, pruefe({ b: 'turm', gr: 0.6 }), x, z, o.d, { sofort, v }); }
  _eben(x, z, R) { const { h, tief } = this._G; let lo = 1e9, hi = -1e9; for (let k = 0; k < 9; k++) { const a = k * 0.785, r = k ? R : 0, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, y = h(X, Z); if (tief(X, Z) > 0.02) return false; lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo < 0.34 * R && this.S.bauh.grund.frei(x, z, R * 0.7) && !(this.place.orte && !this.place.orte.frei(x, z, R)); }
  /** Ein neuer Ort: erst der Weg dorthin, dann die Mitte, dann alles ringsum, zuletzt wer dort lebt und was ihm fehlt */
  *_v_ort({ sm = null, plan = null, sofort = false } = {}) {
    const S = this.S, W = S.welten.jetzt, zug = W?.a?.[0] || null, A = (W?.a || []).map((k) => ZUG[k]), P = S.app.player.pos, e = entwirfOrt(saat(), { war: this.war, mag: (k) => this._mag(k), zug, sm: sm === 'grusel' ? 'grusel' : null, plan, volk: hash(`${this.welt}/${this.place.snap.seed}`) % 2 ? 'kalk' : 'steg', ufer: this._amUfer(P), wahr: A.flatMap((z) => z.wahr || []), streu: A.flatMap((z) => (z.streu || []).map((q) => q[0])), tiere: A.flatMap((z) => z.tiere || []) }), p = this._platz(e.R, { lage: e.lage }) || this._platz(e.R, { bis: 250, sicht: false, lage: e.lage }) || (e.R > 16 ? null : this._platz(e.R - 2, { bis: 250, sicht: false })); if (!p) return false;
    const o = this._neuer(p, e.R, e.n, e.zw); o.pl = e.plan; this.war.push(e.k); yield 0.05; if (sofort) this.neu.push(o.n[l()]); else { this._ansage('bau_ort', 4, o.n[l()]); this._zeig(o); S.sound?.zeichen?.('neu'); yield 2.5; } yield* this._wegLegen(o, sofort);
    const [m, ...T] = e.teile, [mx, mz] = this._welt(o, m.x, m.z), r = yield* this._teil(o, m, mx, mz, sofort, 2); o.m = r?.b?.i ?? null; yield sofort ? 0.05 : 4; const not = this._notArt(o, e.not.length ? eins(e.not) : null, e.not); for (const q of T) { if (not && q.d && kannD(q.d, NOETE[not].was)) continue; const [x, z] = this._welt(o, q.x, q.z); if (this._G.tief(x, z) > 0.05 || Math.abs(this.place.h(x, z) - this.place.h(o.x, o.z)) > 0.5 * Math.hypot(q.x, q.z) + 0.5) continue; yield* this._teil(o, q, x, z, sofort); yield sofort ? 0.02 : 1.7; }
    o.ak = []; for (const [x0, z0, a, b, d] of e.acker) { const [x, z] = this._welt(o, x0, z0); if (this._eben(x, z, Math.hypot(a, b) * 0.8)) o.ak.push([x, z, a, b, o.d + d]); } if (o.ak.length) { this._male(o); this.spur.setze(); this._maehe(o); }
    for (const [L2, r0] of [[e.tier, 0.95], [e.mensch, 0.55]]) for (const [k, n] of L2) for (let i = 0; i < n; i++) { const a = o.d + 0.6 * (Math.random() - 0.5) * 6, q = e.R * r0 * (0.6 + 0.4 * Math.random()); this._setz(o, { r: k }, o.x + Math.sin(a) * q, o.z + Math.cos(a) * q, a, { sofort }); yield sofort ? 0.02 : 0.7; }
    if (e.raetsel) { o.r = [e.raetsel, 0]; if (Math.random() < 0.35) o.lohn = 'tor'; } if (not) this._gibNot(o, not); o.baut = 0; if (!sofort && o.r && weit(o, S.app.player.pos) < 140) { yield 7; this._sagt(fuell('bau_raetsel', o.n[l()])); } return true;
  }
  /** Ein Tor in eine Welt, die eben erst erfunden wurde, umgeben von dem, was von drüben herüberweht */
  *_v_portal({ sofort = false } = {}) {
    const S = this.S, K = Object.keys(ZUG).filter((k) => !ZUG[k].fest), war = new Map(); for (const W of S.welten.L) for (const a of W.a) war.set(a, (war.get(a) || 0) + 1 + 0.1 * W.b); const k = K.map((q) => [(war.get(q) || 0) + 0.8 * Math.random(), q]).sort((a, b) => a[0] - b[0])[0][1], p = this._platz(9) || this._platz(8, { bis: 230, sicht: false }); if (!p) return false; const W = S.welten.erfinde({ arten: [k] }), n = W.n[l()], o = this._neuer(p, 8.5, { de: `Tor: ${W.n.de}`, en: `Gate: ${W.n.en}` }, 'tor'); o.tor = 1; if (sofort) this.neu.push(o.n[l()]); else { this._ansage('bau_portal', 2, n); this._zeig(o); S.sound?.zeichen?.('neu'); yield 2.5; }
    yield* this._wegLegen(o, sofort); const b = S.portale.baue({ art: 'welt', i: W.i }, { W: S.platzAn({ r: 'portal' }, o.x, o.z, o.d), v: 2 }); if (b) { b.sel = 1; o.B.push(b.i); o.m = b.i; } yield sofort ? 0.05 : 4; const D = (ZUG[k].streu || []).map((s) => s[0]).filter((d) => (REZEPTE[d.r]?.h || 9) * (d.gr || 1) < 6); if (D.length) for (let i = 0; i < 6; i++) { const a = o.d + 0.9 + (i + 0.5) * 0.75, q = 5.6 + 2.2 * Math.random(), d = pruefe({ ...eins(D) }); if (d) this._setz(o, d, o.x + Math.sin(a) * q, o.z + Math.cos(a) * q, Math.random() * 6.28, { sofort }); yield sofort ? 0.02 : 1.3; } this.war.push([`z:tor`, `k:${k}`]); o.baut = 0; return true;
  }
  /** Ein Riesentier, das eine Siedlung trägt */
  *_v_wunder({ sofort = false } = {}) { const S = this.S, p = this._platz(14, { von: 85, bis: 230, sicht: false }); if (!p) return false; const d = wunder(saat()), w = S.wesen.erschaffe(d, p.x, p.z, { yaw: S.zumSpieler(p.x, p.z) }), n = S.wesen.ruf(w), P = S.app.player.pos, a = Math.atan2(p.x - P.x, p.z - P.z); if (sofort) this.neu.push(n); else { this._ansage('bau_wunder', 2, n); w.modus = 'zieht'; w.eile = 1.6; w.zx = w.hx = P.x + Math.sin(a) * (w.h * 1.6 + 16); w.zz = w.hz = P.z + Math.cos(a) * (w.h * 1.6 + 16); for (let i = 0; i < 100 && w.modus === 'zieht'; i++) { if (i % 6 === 0) S.zeige(w.x, w.y + w.h, w.z, 12); if (Math.hypot(w.zx - w.x, w.zz - w.z) < 4 + w.h * 0.6) break; yield 0.6; } if (w.modus === 'zieht') w.modus = 'streift'; } return true; }
  /** Ein Ort wächst: ein Haus und wer darin wohnt, später etwas für alle, dann eine Erfindung. Jedes Mal mit eigenem Pfad vom Platz dorthin */
  *_v_ausbau({ o = null, sofort = false } = {}) {
    const S = this.S, P = S.app.player.pos; o ||= this.hier().filter((q) => !q.baut && !q.tor && weit(q, P) < 420 && q.st < 5).sort((a, b) => b.reif * 100 - weit(b, P) - (a.reif * 100 - weit(a, P)))[0]; if (!o) return false; const R0 = o.R, fehlt = this.N.filter((n) => n.o === o.id).map((n) => NOETE[n.t].was), D = ANBAU[Math.min(o.st, ANBAU.length - 1)].filter(([d]) => !d || !fehlt.some((w) => kannD(d, w))), [d0, wer, tier] = eins(D.length ? D : [[{ r: 'haus' }, 'frau']]), q = d0 ? { d: pruefe({ ...d0 }), dreh: 0 } : { tut: eins(['klang', 'mehl', 'leuchten', 'gruen', 'aussicht', 'zeit'].filter((x) => !fehlt.length || x === 'zeit')), dreh: 0 }, R = q.d ? halb(q.d) : 5; let best = null;
    for (let i = 0; i < 26; i++) { const a = o.d + 0.9 + (i / 26) * 4.5, e = R0 * 0.8 + R + 1 + (i % 3) * 3, x = o.x + Math.sin(a) * e, z = o.z + Math.cos(a) * e; if (!this._eben(x, z, R + 0.5) || !S.bauh.grund.frei(x, z, R)) continue; const s = Math.abs(this.place.h(x, z) - this.place.h(o.x, o.z)) + 0.8 * Math.random(); if (!best || s < best[0]) best = [s, a, x, z, e]; } if (!best) { o.st = 9; return false; }
    o.baut = 1; o.reif = Math.max(0, o.reif - 1); const [, a, x, z] = best; if (sofort) this.neu.push(o.n[l()]); else { this._ansage('bau_ausbau', 2, o.n[l()]); S.zeige(x, this.place.h(x, z) + 6, z, 30); yield 1.5; } { const k = Math.min(R0 * 0.35, 6); this.spur.weg([[o.x + Math.sin(a) * k, o.z + Math.cos(a) * k], [o.x + (x - o.x) * 0.6 + 1.2, o.z + (z - o.z) * 0.6], [x, z]], 1.3); this.spur.setze(); this.place.flora.leereIm?.(x, z, R + 2); }
    q.dreh = a + Math.PI - o.d; yield* this._teil(o, q, x, z, sofort, 3); yield sofort ? 0.02 : 3; if (wer) this._setz(o, { r: wer }, x - Math.sin(a) * (R + 1.5), z - Math.cos(a) * (R + 1.5), a + Math.PI, { sofort }); if (tier) for (let i = 0; i < 2; i++) this._setz(o, { r: tier }, x + Math.cos(a) * (R + 2 + i), z - Math.sin(a) * (R + 2 + i), a, { sofort }); if (this._eben(x + Math.cos(a) * (R + 2.5), z - Math.sin(a) * (R + 2.5), 0.8)) this._setz(o, pruefe({ r: fehlt.includes('licht') ? 'busch' : 'standlaterne' }), x + Math.cos(a) * (R + 2.5), z - Math.sin(a) * (R + 2.5), a, { sofort }); o.R = Math.min(34, Math.max(R0, best[4] + R * 0.5)); o.st++; o.baut = 0; return true;
  }
  *_v_ring() { const P = this.S.app.player.pos, o = this.hier().filter((q) => !q.ring && !q.tor && !q.baut).sort((a, b) => weit(a, P) - weit(b, P))[0]; if (!o) return false; o.ring = 1; this._ringe(); yield 6; this._ansage('bau_ring', 1, o.n[l()]); return true; }
  *_v_not({ zeig = false } = {}) { const P = this.S.app.player.pos; for (const o of this.hier().filter((q) => !q.baut && !q.tor && weit(q, P) < 330 && !this.N.some((n) => n.o === q.id)).sort((a, b) => weit(a, P) - weit(b, P)).slice(0, 4)) { const n = this._gibNot(o, this._notArt(o, null)); yield 0.1; if (n) { this._sagt(this._satz('bauAuf', n)); if (zeig) this.S.zeige(n.q.x, n.q.y + n.q.h + 2, n.q.z, 60); return true; } } return false; }

  // ──────────────────────────────────────────────────────────────── Orte und Rätsel ──
  _orte(dt, L, nah, P) {
    const h = this.place.h, cam = this.S.app.engine.camera; for (const o of this.hier()) {
      const d = weit(o, P); if (d > 320) { if (this.R.has(o.id)) this.R.delete(o.id); continue; } const c = FARBE[o.zw], y = h(o.x, o.z); if (o.baut) L.strahl(o.x, y, o.z, o.x, y + 70, o.z, 1.6 + 0.3 * Math.sin(this.t * 2), c, 0.34, true); if (!o.baut && !o.da && d < o.R + 5) { o.da = 1; this.sp.titelText(o.n[l()], t(o.r && !o.r[1] ? 'bau_sub_raetsel' : 'bau_sub')); this.S.sound?.zeichen?.('entdeckt'); this.sp.funke?.(1); } if (o.r && !o.r[1] && !o.baut && d < o.R + 16) this._raetsel(o, dt, L, nah, P, cam); else if (o.r?.[1]) for (let i = 0; i < 7; i++) { const a = i * 0.9 + this.t * 0.25, u = (i * 0.31 + this.t * 0.06) % 1; L.punkt(o.x + Math.sin(a) * 2.4, y + 0.6 + u * 7, o.z + Math.cos(a) * 2.4, 0.3, c, 0.75 * Math.sin(u * 3.14)); }
    }
    for (const o of this.flucht || []) if (o.w === this.welt) this._raetsel(o, dt, L, nah, P, cam); for (const s of [...this.schatz]) if (s.w === this.welt && Math.hypot(s.x - P.x, s.z - P.z) < 2.6) nah.push({ x: s.x, y: h(s.x, s.z) + 1, z: s.z, r: 2.6, was: 'bauGrabe', tu: () => { this.schatz.splice(this.schatz.indexOf(s), 1); this._setz(null, { r: 'truhe' }, s.x, s.z, Math.atan2(P.x - s.x, P.z - s.z), { v: 6 }); this.S.regeln.funken({ x: s.x, y: h(s.x, s.z), z: s.z }, [0.6, 0.45, 0.3], 20); this._sagt(t('bauSchatz')); this.sp.sichere?.(true); } });
  }
  _raetsel(o, dt, L, nah, P, cam) {
    let r = this.R.get(o.id); if (!r) { const p = this.place, art = o.r[0], H = hash(o.id), f0 = 196 * 2 ** ((H % 7) / 12), T = ['gedenken', 'grusel', 'zauber'].includes(o.zw) ? MOLL : LEITER, c = Math.cos(o.d || 0), s = Math.sin(o.d || 0), lz = o.fluechtig ? 0 : Math.min(9, o.R * 0.7), hx = o.x + lz * s, hz = o.z + lz * c, ton = TON[o.zw] ?? 0.6, Q = { hoehe: (x, z) => p.h(x, z), schiebe: (q, w, y) => p.collision.pushOut?.(q, w, y) }; r = new RAETSEL[art]({ o: { id: o.id, x: o.x, z: o.z, R: o.R * 1.75, c, s, hart: [] }, O: Q, K: this.sp.K, stufe: klemm(this.O.filter((q) => q.r?.[1]).length, 0, 9), H: { x: hx, z: hz, y: p.h(hx, hz), lx: 0, lz }, farbe: (q) => { const f = [0, 0, 0]; oklch(0.74, 0.17, (ton + [0, 0.09, 0.42][Math.floor(q * 2.99) % 3]) % 1, f); return f; }, toene: T.map((k) => f0 * 2 ** (k / 12)) }); r.onschritt = (a, b) => { if (b > 1) this.sp.sage(fuell('spStand', a, b), 1800); }; r.onfertig = () => this._geloest(o); r.zeit = 0; this.R.set(o.id, r); }
    r.update(dt, P, L, cam); for (const d of r.dinge()) nah.push(d); if (!r.gesagt && (r.zeit += dt) > 9) { r.gesagt = 1; this.sp.sage(t(`spH_${o.r[0]}`), 9000); }
  }
  _geloest(o) {
    o.r[1] = 1; this.R.delete(o.id); const S = this.S; S.sound?.zeichen?.('entdeckt'); S.regeln.funken({ x: o.x, y: this.place.h(o.x, o.z), z: o.z }, FARBE[o.zw] || [1, 0.8, 0.4], 40); if (o.fluechtig) { this.flucht = this.flucht.filter((q) => q !== o); this.sp.funke?.(2); this.sp.sichere?.(true); return; } this.sp.funke?.(3); o.reif++; this.T = Math.min(this.T, 10); this._ansage('bau_geloest', 2, o.n[l()]);
    if (o.lohn === 'tor') { o.lohn = null; const p = this._platz(4, { von: o.R + 4, bis: o.R + 26, sicht: false, um: { x: o.x, z: o.z } }); if (p) { const W = S.welten.erfinde({}); const b = S.portale.baue({ art: 'welt', i: W.i }, { W: S.platzAn({ r: 'portal' }, p.x, p.z, Math.atan2(o.x - p.x, o.z - p.z)), v: 3 }); if (b) { o.B.push(b.i); setTimeout(() => { if (this.place) { this._sagt(t('bau_tor')); S.zeige(b.x, b.y + 4, b.z, 40); } }, 5200); } } } this.sp.sichere?.(true);
  }
  /** Ein Rätselding (Schachbrett, Sphinx, Rechner) wird berührt */
  raetselAn(b) { this.flucht ||= []; if (this.flucht.some((q) => q.id === `p${b.i}`)) return; const art = eins(Object.keys(RAETSEL)); this.flucht.push({ id: `p${b.i}`, w: this.welt, x: b.x, z: b.z, R: b.R + 7, zw: 'wissen', r: [art, 0], fluechtig: 1, n: b.n }); while (this.flucht.length > 3) this.R.delete(this.flucht.shift().id); this.sp.sage(t(`spH_${art}`), 8000); }

  // ─────────────────────────────────────────────────────────────────────────── Nöte ──
  get _U() {
    const S = this.S, w = this.welt; if (this._um?.w === w && this._um.p === this.place) return this._um; const { suess } = this._G, U = (this._um = { w, p: this.place, nass: (x, z, r) => { for (let k = 0; k < 17; k++) { const a = k * 0.785, q = k ? (k < 9 ? r * 0.55 : r) : 0; if (suess(x + Math.sin(a) * q, z + Math.cos(a) * q) > 0.12) return true; } return false; }, habe: (was, x, z, r, neu = false) => S.bauh.s.L.some((b) => b.w === w && !b.ab && (neu ? b.f >= 1 && !b.sel : true) && Math.hypot(b.x - x, b.z - z) < r + b.R && kannD(b.g.d || { b: b.was }, was)) || (was === 'wasser' && (neu ? S.see.some((g) => g.w === w && Math.hypot(g.x - x, g.z - z) < r + g.r) : U.nass(x, z, r))) || S.wesen.L.some((q) => q.welt === w && (q.d.an || q.d.brennt || q.d.leuchtet) && Math.hypot(q.x - x, q.z - z) < r && kannD(q.d, was)), neu: (was, x, z, r) => U.habe(was, x, z, r, true), habeDing: (d, x, z, r) => S.bauh.s.L.some((b) => b.w === w && !b.ab && b.f >= 1 && !b.sel && b.g.d?.r === d.r && Math.hypot(b.x - x, b.z - z) < r + b.R), gleich: (q, r, zu) => S.wesen.L.find((o) => o !== q && o.welt === w && o.d.r === q.d.r && Math.hypot(o.x - q.x, o.z - q.z) < r + q.h) || (void zu, null), wesen: (i) => S.wesen.L.find((o) => o.i === i) || null }); return U;
  }
  _wer(n) { return n.q && this.S.wesen.L.includes(n.q) ? n.q : (n.q = this.S.wesen.L.find((w) => w.i === n.i) || null); }
  _ruf(n) { const w = this._wer(n); return w ? this.S.wesen.ruf(w) : ''; }
  /** Satz mit Namen: {0} wer, am Satzanfang · {1} Mein Ding · {2} wen · {3} wer, mitten im Satz · {4} ein Ding, als Ziel */
  _satz(k, n) {
    const w = this._wer(n), de = l() === 'de', G = { m: ['der', 'den', 'einen', 'Mein'], f: ['die', 'die', 'eine', 'Meine'], n: ['das', 'das', 'ein', 'Mein'] }, R = REZEPTE[w?.d.r], g = G[R?.g] || G.n, D = REZEPTE[n.ding?.r], d = G[D?.g] || G.n, nm = w?.ruf || (R ? R[l()] : this._ruf(n)), klein = nm.toLowerCase(), dn = D?.[l()] || '';
    const W = w?.ruf ? [nm, nm, nm] : de ? [`${g[0][0].toUpperCase()}${g[0].slice(1)} ${nm}`, `${g[1]} ${nm}`, `${g[0]} ${nm}`] : [`The ${klein}`, `the ${klein}`, `the ${klein}`]; return fuell(k, W[0], de ? `${d[3]} ${dn}` : `My ${dn.toLowerCase()}`, W[1], W[2], de ? `${d[2]} ${dn}` : `${/^[aeiou]/i.test(dn) ? 'an' : 'a'} ${dn.toLowerCase()}`);
  }
  _wesenVon(o, wer) { return o.W.map((i) => this.S.wesen.L.find((w) => w.i === i)).filter((w) => w && !w.d.siedl && (wer === 'mensch' ? REZEPTE[w.d.r]?.leut : !REZEPTE[w.d.r]?.leut && w.l.art === 'geht' && !w.l.fahrzeug)); }
  /** Welche Not passt hierher? Erst die, die zum Zweck gehört, dann irgendeine, deren Mangel wirklich besteht. Vor dem Bau der Umgebung schon festgelegt */
  _notArt(o, wunsch, nur = PLAENE[o.pl]?.not) { const U = this._U, war = this.N.map((n) => n.t), K = nur || NAMEN, L = [...(wunsch ? [wunsch] : []), ...K.filter((k) => k !== wunsch).sort(() => Math.random() - 0.5)].filter((k) => !war.slice(-2).includes(k)); for (const k of L) { const N = NOETE[k]; if (['wasser', 'licht', 'feuer', 'essen', 'klang'].includes(N.was) && U.habe(N.was, o.x, o.z, N.r + o.R * 0.5)) continue; return k; } return null; }
  /** Macht aus einem Mangel eine Aufgabe – nur wenn mindestens zwei Wege zum Ziel führen */
  _gibNot(o, k) {
    if (!k) return null; const N = NOETE[k], S = this.S, U = this._U, Q = this._wesenVon(o, N.wer); let q = Q[0]; if (!q) { const Z = PLAENE[o.pl] || PLAENE.hof, L = (N.wer === 'mensch' ? Z.mensch.length ? Z.mensch : PLAENE.hof.mensch : N.wer === 'tier' ? Z.tier : [...Z.mensch, ...Z.tier]).map((q) => q[0]).filter((r) => REZEPTE[r]?.lebt && (REZEPTE[r].lebt.art === 'geht' || N.wer === 'mensch') && !['unheimlich', 'wild'].includes(REZEPTE[r].lebt.c)); if (!L.length) return null; const [x, z] = this._welt(o, -2.6, o.R * 0.7); q = this._setz(o, { r: eins(L) }, x, z, o.d).w; } if (!q || (N.wer === 'tier' && q.l.art !== 'geht')) return null;
    const n = { w: this.welt, t: k, i: q.i, o: o.id, x: rund(o.x), z: rund(o.z), W: [], an: 0, q };
    for (const w of N.wege) if (this._geht(n, w, o, q)) n.W.push(w); if (n.W.length > 1) { if (k === 'verirrt') { const g = q.d.gr || 1; if (g > 0.6) S.wesen.wandle(q, pruefe({ ...q.d, gr: Number((g * 0.6).toFixed(2)) })); } if (k === 'allein') for (const w of [...S.wesen.L]) if (w !== q && w.i !== n.zu && w.welt === this.welt && w.d.r === q.d.r && Math.hypot(w.x - q.x, w.z - q.z) < 45) { S.wesen.weg(w); o.W = o.W.filter((i) => i !== w.i); } }
    if (n.W.length < 2 || gestillt(n, q, U)) { if (n.b) { const b = this._stueck(n.b); if (b) S.bauh.streiche(b); } if (n.zu && n.fremd) { const m = U.wesen(n.zu); if (m) S.wesen.weg(m); } return null; } delete n.fremd; q.hx = o.x + 3; q.hz = o.z + 3; this.N.push(n); this.sp.sichere?.(true); return n;
  }
  /** Führt dieser Weg hier wirklich zum Ziel? Legt dabei hin, was er braucht */
  _geht(n, w, o, q) {
    const S = this.S, G = this._G; if (w === 'bauen') { if (n.t === 'verloren') { n.ding ||= pruefe({ r: eins(VERLIERBAR.filter((r) => REZEPTE[r])), gr: 1.2 }); } return true; }
    if (w === 'bringen') { n.ding ||= pruefe(n.t === 'verloren' ? { r: eins(VERLIERBAR.filter((r) => REZEPTE[r])), gr: 1.2 } : NOETE[n.t].ding); const p = this._platz(1.6, { von: 45, bis: 135, sicht: false, um: { x: o.x, z: o.z } }); if (!p) return false; n.wo = [rund(p.x), rund(p.z)]; n.b = this._lege(n)?.i; return !!n.b; }
    if (n.t === 'durst') { let v = 0; for (let r = 30; r < 330; r += 12) for (let k = 0; k < 28; k++) { const a = k * 0.2244 + r, x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r, t0 = G.suess(x, z); if (t0 < 0.12 || t0 > 1.4) continue; if (this._hin(q, { x, z }, 8, { schwimmt: false, tief: 0.6 })) { n.wo = [rund(x), rund(z)]; return true; } if (++v > 5) return false; k += 3; } return false; }
    if (n.zu) return true; const p = this._platz(3, { von: 70, bis: 165, sicht: false, um: { x: o.x, z: o.z } }); if (!p || !this._hin(p, o, 9, { schwimmt: false })) return false; const m = S.wesen.erschaffe(pruefe({ r: q.d.r }), p.x, p.z, { auftritt: false }); n.zu = m.i; n.fremd = 1; n.wo = [rund(p.x), rund(p.z)]; return true;
  }
  _lege(n) { const [x, z] = n.wo; return this._setz(null, n.ding, x, z, 0, { sofort: true })?.b || null; }
  _noete(dt, L, nah, P) {
    this.pruefT = (this.pruefT || 0) - dt; const pruef = this.pruefT < 0; if (pruef) this.pruefT = 0.8; for (const n of [...this.N]) {
      if (n.w !== this.welt) continue; const q = this._wer(n); if (!q) { this.N.splice(this.N.indexOf(n), 1); const b = this._stueck(n.b); if (b) this.S.bauh.streiche(b); continue; } const d = Math.hypot(q.x - P.x, q.z - P.z); if (pruef && d < 240) { const wie = gestillt(n, q, this._U); if (wie) { if (d < 75) this._loese(n, wie); else this.N.splice(this.N.indexOf(n), 1); continue; } }
      if (d < 130) { const y = q.y + q.h * 1.35 + 0.8, a = klemm((130 - d) / 40, 0, 1); L.kristall(q.x, y + 0.12 * Math.sin(this.t * 1.7), q.z, 0.34 + 0.04 * q.h, this.t, [1, 0.78, 0.36], 0.95 * a); L.punkt(q.x, y, q.z, 1.5, [1, 0.7, 0.3], 0.4 * a); } if (d < 3.4 + q.h * 1.2 && !this.traegt) nah.push({ x: q.x + (P.x - q.x) * 0.3, y: P.y + 1, z: q.z + (P.z - q.z) * 0.3, r: 4 + q.h * 1.3, was: 'bauWas', tu: () => this._frage(n) });
      if (n.an && n.zu) { const m = this.S.wesen.L.find((w) => w.i === n.zu), e = m ? Math.hypot(m.x - P.x, m.z - P.z) : 1e9; if (e < 150) { const y = m.y + m.h * 1.3 + 0.7; L.punkt(m.x, y + 0.1 * Math.sin(this.t * 2), m.z, 0.8 + 0.5 * m.h, [1, 0.85, 0.5], 0.55 * klemm((150 - e) / 40, 0, 1)); if (m.modus !== 'folgt' && q.modus !== 'folgt' && e < 3.6 + m.h * 1.4) nah.push({ x: m.x + (P.x - m.x) * 0.4, y: P.y + 1, z: m.z + (P.z - m.z) * 0.4, r: 4.4 + m.h * 1.4, was: 'bauKomm', tu: () => { m.modus = 'folgt'; m.mut = 1; this.S.laut?.(m, 'froh'); this.S.zeige(q.x, q.y + q.h + 2, q.z, 60); } }); } }
      const b = this._stueck(n.b); if (b && !this.traegt) { const e = Math.hypot(b.x - P.x, b.z - P.z); if (e < 110) L.punkt(b.x, b.y + 1.5 + 0.15 * Math.sin(this.t * 2), b.z, 0.9, [1, 0.85, 0.5], 0.6); if (e < 2.8) nah.push({ x: b.x, y: P.y + 1, z: b.z, r: 2.8, was: 'bauNimm', tu: () => { this.S.bauh.streiche(b); n.b = undefined; this.traegt = n; this.S.sound?.zeichen?.('entdeckt'); this.sp.sage(fuell('bauTraegst', dingName(n.ding)[l()]), 5200); const w = this._wer(n); if (w) this.S.zeige(w.x, w.y + w.h + 2, w.z, 60); } }); }
    }
  }
  /** Was man trägt, schwebt als Licht neben einem her, bis man es übergibt */
  _hand(L, nah, P) { const n = this.traegt; if (!n) return; const a = this.S.app.player.heading + 1.1, x = P.x + Math.sin(a) * 0.7, z = P.z - Math.cos(a) * 0.7, y = P.y + 1.15 + 0.06 * Math.sin(this.t * 3); L.kristall(x, y, z, 0.3, this.t * 1.4, [1, 0.82, 0.45], 1); L.punkt(x, y, z, 1.1, [1, 0.75, 0.35], 0.5); const q = this._wer(n); if (q && Math.hypot(q.x - P.x, q.z - P.z) < 4.2 + q.h) nah.push({ x: q.x + (P.x - q.x) * 0.3, y: P.y + 1, z: q.z + (P.z - q.z) * 0.3, r: 5 + q.h, was: 'bauGib', tu: () => { this.traegt = null; n.gab = 1; this._loese(n, 'bringen'); } }); }
  _frage(n) {
    const q = this._wer(n), sp = this.sp; if (!q) return; const mensch = !!REZEPTE[q.d.r]?.leut, nm = this.S.wesen.ruf(q), x = this._satz(`not_${n.t}${mensch ? '_m' : ''}`, n), rat = n.W.map((w) => this._satz(`rat_${n.t}_${w}`, n)).join(' '), zu = () => sp._redeZu(); q.modus = 'bleibt'; q.t = 1e9; sp.karte(nm, x, [[t('bauTu'), () => { n.an = 1; zu(); q.modus = 'streift'; this._sagt(rat, 9000); if (n.wo) this.S.zeige(n.wo[0], this.place.h(n.wo[0], n.wo[1]) + 3, n.wo[1], 90); if (n.t === 'durst' || n.t === 'verirrt') q.modus = 'folgt'; sp.sichere?.(true); }], [t('bauSpaeter'), () => { zu(); q.modus = 'streift'; }]]); sp.redet.p = { x: q.x, z: q.z }; if (mensch) this.S.sprich?.(q, x);
  }
  /** Gestillt: Dank, Folgen, und der Ort darf wachsen */
  _loese(n, wie) {
    const S = this.S, q = this._wer(n), o = this.O.find((x) => x.id === n.o), mensch = !!REZEPTE[q.d.r]?.leut; this.N.splice(this.N.indexOf(n), 1); { const b = this._stueck(n.b); if (b) S.bauh.streiche(b); } if (this.traegt === n) this.traegt = null; const x = this._satz(`dank_${n.t}_${wie}`, n); this._sagt(x, 8200); if (mensch) S.sprich?.(q, x); S.sound?.zeichen?.(n.t === 'durst' ? 'wasser_kommt' : 'entdeckt'); this.sp.funke?.(2); S.regeln.funken({ x: q.x, y: q.y, z: q.z }, [1, 0.8, 0.4], 26); q.mut = 1; if (q.modus === 'bleibt' || q.modus === 'folgt') q.modus = 'streift'; if (wie === 'fuehren' && n.t === 'durst') { q.hx = q.x; q.hz = q.z; }
    const dazu = (d, m, ab = 16) => { for (let i = 0; i < m; i++) { const a = Math.random() * 6.28, w = S.wesen.erschaffe(pruefe(d), q.x + Math.sin(a) * ab, q.z + Math.cos(a) * ab); w.hx = q.x; w.hz = q.z; w.modus = 'zieht'; w.zx = q.x + Math.sin(a) * 4; w.zz = q.z + Math.cos(a) * 4; w.eile = 1.5; o?.W.push(w.i); setTimeout(() => { if (w.modus === 'zieht') w.modus = 'streift'; }, 16000); } }; const nahe = (d, r0 = 5) => { const p = this._nahbei(q, halb(d) + 0.4, r0, r0 + 14); if (p) this._setz(o, d, p.x, p.z, Math.atan2(q.x - p.x, q.z - p.z)); };
    if (n.t === 'durst') { dazu({ r: q.d.r }, 2, 24); nahe(pruefe({ r: 'busch' }), 7); nahe(pruefe({ r: 'busch', gr: 0.8 }), 9); } else if (n.t === 'hunger') nahe(pruefe({ b: 'garten', gr: 0.7 }), 8); else if (n.t === 'allein') setTimeout(() => { if (this.place && S.wesen.L.includes(q)) { const w = S.wesen.erschaffe(pruefe({ ...q.d, gr: Number(((q.d.gr || 1) * 0.45).toFixed(2)) }), q.x + 1.5, q.z + 1); w.modus = 'streift'; o?.W.push(w.i); S.laut?.(w); } }, 21000); else if (n.t === 'kalt') { nahe(pruefe({ r: 'zelt', gr: 0.42 }), 7); dazu({ r: eins(['mann', 'frau', 'kind']) }, 2); } else if (n.t === 'still') { q.modus = 'tanzt'; q.t = 11; dazu({ r: eins(['kind', 'frau', 'mann']) }, 2); } else if (n.t === 'dunkel') for (let i = 0; i < 3; i++) nahe(pruefe({ r: 'standlaterne' }), 5 + 6 * i);
    if ((n.t === 'verirrt' || n.t === 'verloren') && o) this._vergrabe(o); if (o) { o.reif++; this.T = Math.min(this.T, 14); } S.geist?.merke?.(q.d, 0.3); this.sp.sichere?.(true);
  }
  /** Zum Dank ein Hinweis: zwischen zwei Orten, näher beim ersten */
  _vergrabe(o) { const X = [...this.hier(), ...(this.place.orte?.alle || []).map((q) => ({ x: q.x, z: q.z, n: { de: this.sp.name(q), en: this.sp.name(q) } }))].filter((q) => q !== o && weit(q, o) > 40 && weit(q, o) < 420).sort((a, b) => weit(a, o) - weit(b, o)), b = X[0]; if (!b) return; for (const u of [0.32, 0.4, 0.26, 0.45]) { const x = o.x + (b.x - o.x) * u, z = o.z + (b.z - o.z) * u; if (this._note(x, z, 1.4) === null || !this._hin(o, { x, z }, 4)) continue; this.schatz.push({ w: this.welt, x: rund(x), z: rund(z), a: o.n[l()], b: b.n[l()] }); setTimeout(() => { if (this.place) this._sagt(fuell('schatz_1', o.n[l()], b.n[l()]), 9000); }, 8600); return; } }
  /** Was jemand erzählt, dem geholfen wurde */
  sagt(w) { const o = this.O.find((q) => q.W.includes(w.i)); return o && o.st > 0 ? t('neu_mensch') : null; }

  // ─────────────────────────────────────────────────────── Von außen gerufen ──
  neuerOrt({ sm = null, plan = null } = {}) { this.V?.g.return?.(); this.V = null; this.soll = { art: 'ort', X: { sm, plan } }; this.T = 0; }
  tempo(mal) { this.mal = klemm(this.mal * (mal || 1), 0.4, 4); this.T = Math.min(this.T, 20); }
  /** „Gib mir eine Aufgabe“ */
  aufgabe() { const P = this.S.app.player.pos, n = this.N.filter((q) => q.w === this.welt && this._wer(q)).sort((a, b) => Math.hypot(a.q.x - P.x, a.q.z - P.z) - Math.hypot(b.q.x - P.x, b.q.z - P.z))[0]; if (n) { this.S.zeige(n.q.x, n.q.y + n.q.h + 2, n.q.z, 90); return { text: this._satz('bauAuf', n) }; } this.soll = this.hier().length ? { art: 'not', X: { zeig: true } } : { art: 'ort', X: {} }; this.T = 0; return { text: t('bauKeine') }; }
  fertig() {}
  /** Der Ort, dessen Mitte dieses Bauwerk ist: Nur die Mitten stehen auf der Karte */
  ortVon(i) { return this.O.find((o) => o.m === i) || null; }
  /** Fürs Menü: die jüngsten Orte */
  liste(n = 6) { return this.O.filter((o) => !o.baut).slice(-n).reverse(); }
}

/** Menüseite: an oder aus, und was zuletzt entstanden ist */
export function bauerMenue(spiel, body, h, schalter) {
  const B = spiel.schoepf?.bauer; if (!B) return; const L = B.liste(), w = B.S.welt; body.append(h('h3', { text: t('bauListe') }), h('div', { class: 'sp-liste' }, schalter('bauer', 'bauSelbst', 'bauSelbstInfo'), ...L.map((o) => { const hier = o.w === w && spiel.place; return h('div', {}, h('div', {}, o.n[l()], h('small', { text: hier ? '' : t('bauAnders') })), hier ? h('button', { class: 'ghost', type: 'button', text: t('bauHin'), onclick: () => { B._zeig(o); spiel.app.ui.menu.close?.(); } }) : ''); })));
}
