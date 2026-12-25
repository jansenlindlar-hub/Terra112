// Verschlossene Zimmer. In jedem Haus lässt sich eines nicht öffnen, bis man den Schlüssel gefunden hat; er liegt immer in
// einem anderen Teil des Hauses. In manchen Häusern ist dazu ein Tresor in der Wand, der statt eines Zahlenrads ein Zifferblatt
// hat. Die richtige Stunde zeigen die Uhren des Hauses: Sie ticken, aber ihre Zeiger stehen.
//
// Alles folgt aus dem Erbgut des Hauses und ist darum beim nächsten Besuch dasselbe. Gemerkt wird nur, was man getan hat.

import * as THREE from '../../../../vendor/three.min.js';
import { t, getLanguage } from '../../../ui/i18n.js';
import { wurf } from './wuerfel.js';
import { Korb, STOFF as S } from './koerbe.js';
import { geo } from './kleines.js';
import { FUNDE, MOTIVE, SCHILD } from './funde.js';

const PI = Math.PI, R = Math.random, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), GOLD = [0.95, 0.72, 0.36], DUNKEL = [0.3, 0.27, 0.26], PAPIER = [0.62, 0.57, 0.44], ROT = [0.52, 0.1, 0.09];
/** Worauf etwas liegen kann, und wie hoch das ist */
const AUF = { schreibtisch: 0.79, nachttisch: 0.55, stehtisch: 0.76, anrichte: 0.68, altar: 1.0, tafel: 0.765, marmortisch: 0.49, werktisch: 0.64, klavier: 1.24 }, TRESOR = ['arbeit', 'akten', 'bibliothek', 'labor', 'schlaf', 'salon', 'speise', 'klasse', 'station', 'galerie', 'lager', 'werkstatt', 'musik', 'kabinett', 'naeh', 'kueche'];
const KANN = { schluessel: 1, offen: 2, fund: 4, tresor: 8 };

/** Entfernung in Türen von Zimmer a aus; ohne: dieses Zimmer gilt als zu */
export function wege(h, a, ohne = -1) { const D = new Array(h.raeume.length).fill(-1); if (a === ohne) return D; D[a] = 0; const L = [a]; while (L.length) { const r = L.shift(); for (const i of h.raeume[r].tueren) for (const q of h.tueren[i].r) if (q >= 0 && q !== ohne && D[q] < 0) { D[q] = D[r] + 1; L.push(q); } } return D; }
const oben = (d) => AUF[d.g] ?? (AUF[d.m] ? AUF[d.m] * (d.s || 1) : undefined);
/** Wo liegt der Schlüssel, wo das Fundstück, welche Stunde ist es? Nur aus dem Plan, also immer gleich. @returns {object|null} */
export function plan(h) {
  if (!h.schloss) return null; const z = h.raeume[h.schloss.raum], w = (n) => wurf(h.g.s, n, 53, 17), a = h.tueren.find((q) => q.haupt)?.r[0] ?? 0, D = wege(h, a, z.id), E = wege(h, z.id), stelle = (d, u, v) => { const c = Math.cos(d.d), s = Math.sin(d.d); return { x: d.x + u * c + v * s, y: (d.y || 0) + oben(d), z: d.z - u * s + v * c, raum: d.raum }; }, mitte = (r, u = 0) => ({ x: (r.x0 + r.x1) / 2 + u, y: 0.012, z: (r.z0 + r.z1) / 2, raum: r.id });
  let k = null, b = -9; h.dinge.forEach((d, i) => { if (oben(d) === undefined || D[d.raum] < 0 || d.raum === z.id) return; const v = Math.min(5, E[d.raum]) * 0.5 + w(i + 9) * 1.4; if (v > b) { b = v; k = stelle(d, 0.16 * (w(i) - 0.5), 0.1); } });
  if (!k) { const r = h.raeume.filter((q) => D[q.id] >= 0 && q.id !== z.id).sort((p, q) => E[q.id] - E[p.id])[0]; k = r ? mitte(r, 0.4) : null; } if (!k) return null; const T = h.dinge.find((d) => d.raum === z.id && oben(d) !== undefined); return { raum: z.id, tueren: z.tueren.filter((i) => h.tueren[i].schloss), schluessel: k, fund: T ? stelle(T, 0, 0.06) : mitte(z), motiv: Math.floor(w(1) * MOTIVE.length), stunde: 1 + Math.floor(w(2) * 11), minute: 5 * (1 + Math.floor(w(3) * 11)), tresor: w(4) < 0.62, D };
}
/** Ein freies Stück Wand in Zimmer r. y: Höhe, luft: Abstand zu Türen und Dingen, scheiben: Fenster des Hauses */
function freieWand(h, r, w, y, luft, scheiben) {
  const m = 0.1, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; for (let n = 0; n < 40; n++) { const k = Math.floor(w(n * 7 + r.id) * 4), q = k % 2 ? r.z1 - r.z0 : r.x1 - r.x0; if (q < 1.6 + luft) continue; const u = (w(n * 11 + r.id * 3 + 1) - 0.5) * (q - 1.4), x = k === 1 ? r.x1 - m : k === 3 ? r.x0 + m : cx + u, z = k === 0 ? r.z0 + m : k === 2 ? r.z1 - m : cz + u;
    if (r.tueren.some((i) => Math.hypot(h.tueren[i].x - x, h.tueren[i].z - z) < h.tueren[i].b / 2 + 0.25 + luft) || scheiben.some((f) => Math.hypot(f.x - x, f.z - z) < 1.3) || h.dinge.some((d) => d.raum === r.id && !['teppich', 'papier', 'pfuetze'].includes(d.g) && Math.hypot(d.x - x, d.z - z) < (d.hoch || 0.5) + luft)) continue; return { x, y, z, d: [0, -PI / 2, PI, PI / 2][k], raum: r.id }; } return null;
}
/** Der Tresor, 1,3 m über dem Boden, und die Wanduhren, die seine Stunde kennen. @returns {{ tresor, uhren }|null} */
export function wandplatz(h, P, scheiben = []) {
  const w = (n) => wurf(h.g.s, n, 91, 5), da = h.raeume.filter((r) => P.D[r.id] >= 0 && r.id !== P.raum), misch = (L, n) => L.sort((a, b) => w(a.id + n) - w(b.id + n)); let tresor = null; for (const r of misch(da.filter((q) => TRESOR.includes(q.art)), 0)) if ((tresor = freieWand(h, r, w, 1.32, 0.5, scheiben))) break; if (!tresor) return null;
  const uhren = []; for (const r of [...misch(da.filter((q) => q.art === 'flur' || q.art === 'halle'), 50), ...misch(da.filter((q) => TRESOR.includes(q.art) && q.id !== tresor.raum), 90)]) { if (uhren.length > 2) break; const q = freieWand(h, r, (n) => w(n + 400), 2.12, 0.15, scheiben); if (q) uhren.push(q); } return uhren.length || h.dinge.some((d) => d.g === 'uhr' && d.raum !== tresor.raum) ? { tresor, uhren } : null;
}

/** Zeiger auf ein Zifferblatt: Mitte bei (0, y, z) */
function zeiger(K, y, z, std, min, r, m = S.eisen, f = [0.16, 0.14, 0.13]) { for (const [a, l, b] of [[((std % 12) + min / 60) / 12 * 2 * PI, r * 0.56, r * 0.055], [(min / 60) * 2 * PI, r * 0.86, r * 0.036]]) K.kiste(Math.sin(a) * l * 0.42, y + Math.cos(a) * l * 0.42, z, b, l / 2, 0.0025, m, { kipp: -a, f }); K.kiste(0, y, z + 0.002, r * 0.07, r * 0.07, 0.004, m, { kipp: 0.78, f }); }
function schluesselform(K) { const f = GOLD, m = S.eisen, ring = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * 2 * PI; ring.push([-0.055 + Math.cos(a) * 0.021, 0.006, Math.sin(a) * 0.017, 0.0042]); } K.zug(ring, m, { ecken: 6, f, zu: false }); K.zug([[-0.034, 0.006, 0, 0.004], [-0.028, 0.006, 0, 0.0062], [-0.02, 0.006, 0, 0.004], [0.045, 0.006, 0, 0.0038], [0.052, 0.006, 0, 0.0055]], m, { ecken: 7, f }); for (const [x, l] of [[0.03, 0.016], [0.039, 0.011], [0.047, 0.018]]) K.kiste(x, 0.006, l / 2, 0.0026, 0.0024, l / 2, m, { f }); }
const FORM = {
  kasten(K) { K.kiste(0, 0.045, 0, 0.085, 0.04, 0.06, S.holz, { f: [0.42, 0.28, 0.2], fase: 0.006 }); K.kiste(0, 0.092, 0, 0.092, 0.008, 0.066, S.holz, { f: DUNKEL, fase: 0.004 }); K.zug([[0.085, 0.05, 0, 0.005], [0.115, 0.05, 0, 0.005], [0.115, 0.075, 0, 0.005], [0.135, 0.075, 0, 0.009]], S.eisen, { ecken: 6, f: GOLD }); },
  blatt(K) { const e = K.zahl, n = 6; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n - 0.5, v = j / n - 0.5; K.ecke(u * 0.2, 0.004 + 0.02 * Math.max(0, Math.abs(u) + Math.abs(v) - 0.55) ** 1.4 * 3, v * 0.28, 0, 1, 0, S.papier, 1, 0, 0.35, ...PAPIER, u + 0.5, v + 0.5); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = e + j * (n + 1) + i; K.i.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } },
  uhr(K) { K.dreh(0, 0, 0, [[0.05, 0], [0.056, 0.006], [0.056, 0.014], [0.05, 0.018], [0, 0.018]], S.eisen, { seg: 18, f: GOLD }); K.zug([[0, 0.01, -0.056, 0.004], [0, 0.012, -0.075, 0.007], [0.05, 0.004, -0.1, 0.002], [0.11, 0.004, -0.07, 0.002], [0.15, 0.004, -0.11, 0.002]], S.eisen, { ecken: 5, f: GOLD }); },
  puppe(K) { K.dreh(0, 0.1, 0, [[0.012, 0], [0.04, 0.03], [0.05, 0.07], [0.034, 0.12], [0, 0.135]], S.stoff, { seg: 12, f: ROT }); for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI, s = Math.sin(a), c = Math.cos(a); K.zug([[s * 0.012, 0.11, c * 0.012, 0.012], [s * 0.05, 0.075, c * 0.05, 0.011], [s * 0.085, 0.02, c * 0.085, 0.009], [s * 0.12, 0.012, c * 0.12, 0.004]], S.stoff, { ecken: 5, f: ROT }); } },
  kerze(K) { K.dreh(0, 0, 0, [[0.06, 0], [0.062, 0.008], [0.03, 0.014], [0.024, 0.02]], S.eisen, { seg: 14, f: GOLD }); K.dreh(0, 0.016, 0, [[0.022, 0], [0.022, 0.12], [0.017, 0.128], [0, 0.126]], S.wachs, { seg: 12 }); K.zug([[0, 0.14, 0, 0.0018], [0.002, 0.158, 0, 0.0012]], S.eisen, { ecken: 4, f: [0.1, 0.1, 0.1] }); },
  schild(K) { K.kiste(0, 0.006, 0, 0.07, 0.004, 0.036, S.eisen, { f: [0.72, 0.66, 0.5], fase: 0.002 }); K.kiste(0, 0.011, 0, 0.055, 0.001, 0.02, S.papier, { f: PAPIER }); },
};
function tresorform(K, P, auf) {
  K.stelle(P.x, P.y, P.z, P.d); const f = [0.34, 0.36, 0.36], g = 0.27; for (const s of [-1, 1]) { K.kiste(s * (g + 0.03), 0, 0.03, 0.035, g + 0.065, 0.045, S.eisen, { f, fase: 0.008 }); K.kiste(0, s * (g + 0.03), 0.03, g, 0.035, 0.045, S.eisen, { f, fase: 0.008 }); }
  if (auf) { K.kiste(0, 0, -0.03, g, g, 0.02, S.eisen, { f: [0.05, 0.05, 0.05] }); K.kiste(0, -0.06, 0.02, g, 0.006, 0.05, S.eisen, { f }); K.stelle(P.x + Math.cos(P.d) * -g, P.y, P.z + Math.sin(P.d) * g, P.d - 1.75); } const x0 = auf ? g : 0; K.kiste(x0, 0, 0.045, g - 0.005, g - 0.005, 0.022, S.eisen, { f: [0.4, 0.42, 0.42], fase: 0.01 });
  const e = K.zahl; for (let j = 0; j <= 28; j++) { const a = (j / 28) * 2 * PI; K.ecke(x0 + Math.cos(a) * 0.15, 0.03 + Math.sin(a) * 0.15, 0.0705, 0, 0, 1, S.papier, 1, 0, 0.62, ...PAPIER, 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)); } for (let j = 1; j < 28; j++) K.i.push(e, e + j, e + j + 1); const kr = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * 2 * PI; kr.push([x0 + Math.cos(a) * 0.158, 0.03 + Math.sin(a) * 0.158, 0.07, 0.008]); } K.zug(kr, S.eisen, { ecken: 6, f: GOLD, zu: false }); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, l = i % 3 ? 0.012 : 0.022; K.kiste(x0 + Math.sin(a) * 0.128, 0.03 + Math.cos(a) * 0.128, 0.0722, 0.0035, l, 0.0012, S.eisen, { kipp: -a, f: [0.12, 0.1, 0.1] }); }
  return x0;
}

/** Eine Wanduhr, wie sie in Ämtern und Schulen hängt */
function wanduhr(K, u, y, P) {
  K.stelle(u.x, y + u.y, u.z, u.d); const kr = [], e = K.zahl; for (let j = 0; j <= 28; j++) { const a = (j / 28) * 2 * PI; K.ecke(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.03, 0, 0, 1, S.papier, 1, 0, 0.62, 0.66, 0.63, 0.55, 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)); kr.push([Math.cos(a) * 0.212, Math.sin(a) * 0.212, 0.022, 0.017]); } for (let j = 1; j < 28; j++) K.i.push(e, e + j, e + j + 1); K.zug(kr, S.eisen, { ecken: 7, f: DUNKEL, zu: false });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, l = i % 3 ? 0.012 : 0.022; K.kiste(Math.sin(a) * 0.172, Math.cos(a) * 0.172, 0.0315, i % 3 ? 0.004 : 0.007, l, 0.001, S.eisen, { kipp: -a, f: [0.1, 0.09, 0.09] }); } zeiger(K, 0, 0.035, P.stunde, P.minute, 0.178);
}

export class Schloesser {
  constructor(unten) { this.W = unten; this.H = new Map(); this.t = 0; this.karte = null; }
  get stand() { return (this.W.U.schloss ||= {}); }
  _hat(k, was) { return !!((this.stand[k] || 0) & KANN[was]); }
  _merk(k, was) { const L = this.stand; L[k] = (L[k] || 0) | KANN[was]; const A = Object.keys(L); if (A.length > 240) delete L[A[0]]; this.W.spiel.sichere(true); }
  weg() { for (const q of this.H.values()) this._raus(q); this.H.clear(); this._karteWeg(); }
  dispose() { this.weg(); }
  _raus(q) { for (const m of [q.fest, q.sch, q.ding, q.beute]) if (m) { m.removeFromParent(); m.geometry.dispose(); } q.fest = q.sch = q.ding = q.beute = null; }
  _netz(fuell, x = 0, y = 0, z = 0) { const K = new Korb(); fuell(K); const m = new THREE.Mesh(geo(K), this.W.bau.st.ding); m.position.set(x, y, z); m.userData.eigen = true; this.W.engine.scene.add(m); return m; }

  /** Ein Haus ist da: Tür verriegeln, Zeiger stellen, Dinge hinlegen */
  _haus(H) {
    const k = `${this.W.netz.e}/${H.k.id}`, P = plan(H.h), q = { H, k, P }; if (!P) return q; if (!this._hat(k, 'offen')) for (const i of P.tueren) { H.tueren[i].zu = 1; H.tueren[i].w = 0; } if (P.tresor) { const W2 = wandplatz(H.h, P, H.scheiben || []); q.tr = W2?.tresor || null; q.wu = W2?.uhren || []; for (const u of q.wu) H.uhren.push([u.x, H.y + u.y, u.z]); } const y = H.y; this._bauFest(q);
    if (!this._hat(k, 'schluessel') && !this._hat(k, 'offen')) { const s = P.schluessel; q.sch = this._netz(schluesselform, s.x, y + s.y, s.z); q.sch.rotation.y = wurf(H.h.g.s, 5) * 6; q.sch.scale.setScalar(1.35); } if (!this._hat(k, 'fund')) q.beute = this._beute(P.fund, y, H.h.g.s); return q;
  }
  _beute(s, y, saat) { const f = this._naechstes(saat); const m = this._netz((K) => FORM[f.f](K), s.x, y + s.y, s.z); m.rotation.y = wurf(saat, 6) * 6; m.scale.setScalar(1.25); m.userData.fund = f; return m; }
  /** Was liegt in diesem Haus? Reihum, was man noch nicht hat; danach Namensschilder */
  _naechstes(saat) { const da = new Set(this.W.U.funde || []), L = FUNDE.filter((f) => !da.has(f.k)); return L.length ? L[Math.floor(wurf(saat, 7) * L.length)] : SCHILD; }
  _bauFest(q) { const { H, P } = q, y = H.y; q.fest?.removeFromParent(); q.fest?.geometry.dispose(); q.fest = this._netz((K) => { for (const d of H.h.dinge) if (d.g === 'uhr') { K.stelle(d.x, y, d.z, d.d); zeiger(K, 1.73, 0.191, P.stunde, P.minute, 0.165); } for (const u of q.wu || []) wanduhr(K, u, y, P); if (q.tr) { const auf = this._hat(q.k, 'tresor'), T = { ...q.tr, y: y + q.tr.y }, x0 = tresorform(K, T, auf); K.stelle(T.x, T.y, T.z, T.d); if (!auf) zeiger(K, 0.03, 0.074, 12, 0, 0.14); void x0; } }); }

  // ─────────────────────────────────────────────────────────────────── Jedes Bild ──

  frame(dt, L, nah, P) {
    this.t += dt; const W = this.W, bau = W.bau; for (const [id, H] of bau.H) if (!this.H.has(id) || this.H.get(id).H !== H) { const a = this.H.get(id); if (a) this._raus(a); this.H.set(id, this._haus(H)); } for (const [id, q] of this.H) if (bau.H.get(id) !== q.H) { this._raus(q); this.H.delete(id); }
    const d = bau.drin; if (!d) return; const q = this.H.get(d.H.k.id); if (!q?.P) return; const y = d.H.y, glimm = (p, h, f, v) => { const l = Math.hypot(p.x - P.x, p.z - P.z); if (l < 9 && bau.sicht(P.x, P.z, p.x, p.z)) L.punkt(p.x, y + h, p.z, 0.26 + 0.05 * Math.sin(this.t * 2.4), f, v * klemm((9 - l) / 5, 0, 1) * (0.5 + 0.5 * Math.sin(this.t * 1.7) ** 8)); return l; };
    if (q.sch) { const s = q.P.schluessel; if (glimm(s, s.y + 0.03, [1, 0.8, 0.45], 0.75) < 2.3 && d.r?.id === s.raum) nah.push({ x: s.x, y: y + s.y, z: s.z, r: 2.4, was: 'unSchluessel', tu: () => this._nimmSchluessel(q) }); }
    if (!this._hat(q.k, 'offen') && this._hat(q.k, 'schluessel')) for (const i of q.P.tueren) { const T = q.H.tueren[i]; if (Math.hypot(T.x - P.x, T.z - P.z) < 2.4) nah.push({ x: T.x, y: y + 1, z: T.z, r: 2.3, was: 'unAufschl', tu: () => this._auf(q, T) }); }
    if (q.beute && d.r?.id === q.P.raum) { const s = q.P.fund; if (glimm(s, s.y + 0.08, [0.75, 0.88, 1], 0.6) < 2.6) nah.push({ x: s.x, y: y + s.y, z: s.z, r: 2.6, was: 'unAnsehen', tu: () => this._nimm(q, 'fund', q.beute.userData.fund, s) }); }
    if (q.tr && d.r?.id === q.tr.raum && Math.hypot(q.tr.x - P.x, q.tr.z - P.z) < 2.3 && !this._hat(q.k, 'tresor')) nah.push({ x: q.tr.x, y: y + 1.1, z: q.tr.z, r: 2.4, was: 'unTresor', tu: () => this._tresor(q) });
  }
  /** Man drückt gegen eine verschlossene Tür */
  ruettelt(T) { const W = this.W; if (this.t < (this._rt || 0)) return; this._rt = this.t + 5; W.ton.riegel ? W.ton.riegel(T.x, W.app.player.pos.y + 1, T.z) : W.ton.klicken(T.x, W.app.player.pos.y + 1, T.z); const q = [...this.H.values()].find((x) => x.P && x.H.tueren.includes(T)); if (!q) return; if (this._hat(q.k, 'schluessel')) return; W.spiel.erzaehle(this._f('unVerschl', MOTIVE[q.P.motiv][getLanguage() === 'de' ? 0 : 1]), 'leise'); }
  _f(k, ...a) { return a.reduce((s, x, i) => s.replace(`{${i}}`, x), t(k)); }
  _nimmSchluessel(q) { const W = this.W, p = q.sch.position; this._merk(q.k, 'schluessel'); q.sch.removeFromParent(); q.sch.geometry.dispose(); q.sch = null; W.ton.schluessel ? W.ton.schluessel(p.x, p.y, p.z) : W.ton.klicken(p.x, p.y, p.z); W.spiel.erzaehle(this._f('unSchlDa', MOTIVE[q.P.motiv][getLanguage() === 'de' ? 0 : 1]), 'leise'); W.app.haptic?.(12); if (!W.spiel.s.aus.schreck && R() < 0.6) setTimeout(() => { if (W.spiel.tiefe.unten !== W) return; const T = q.H.tueren[q.P.tueren[0]]; W.ton.klopfen(T.x, q.H.y + 1.2, T.z, 3); }, 2600); }
  _auf(q, T) { const W = this.W, P = W.app.player.pos; this._merk(q.k, 'offen'); for (const i of q.P.tueren) q.H.tueren[i].zu = 0; W.ton.schloss ? W.ton.schloss(T.x, q.H.y + 1, T.z) : W.ton.klicken(T.x, q.H.y + 1, T.z); setTimeout(() => { if (W.spiel.tiefe.unten !== W) return; const n = T.achse ? P.x - T.x : P.z - T.z; T.dir = n > 0 ? 1 : -1; T.soll = 0.55; T.v = 0.35; W.ton.tuer(T.x, q.H.y, T.z, false); }, 700); }

  /** Man nimmt, was da liegt. Danach ist es im Haus nicht mehr ganz so still */
  _nimm(q, was, f, wo) {
    const W = this.W, sp = W.spiel, de = getLanguage() === 'de', h = q.H, uhr = de ? `${q.P.stunde}:${String(q.P.minute).padStart(2, '0')} Uhr` : `${q.P.stunde}:${String(q.P.minute).padStart(2, '0')}`, ahn = W._werte().ahn, [titel, text] = f[de ? 'de' : 'en'].map((x) => x.replace('{uhr}', uhr).replace('{ahn}', ahn)); this._merk(q.k, was); if (was === 'fund') { q.beute?.removeFromParent(); q.beute?.geometry.dispose(); q.beute = null; } const U = W.U; if (f !== SCHILD && !(U.funde ||= []).includes(f.k)) U.funde.push(f.k); W.ruhepause = true; W.ton.vorbereiten?.(2.2, false); sp.stimme.still?.();
    const n = (U.funde || []).length, fertig = () => { sp._redeZu(); W.ruhepause = false; sp.funke(1); sp.tiefe.wert(0, 0.03); sp.sichere(true); this._danach(q, wo); if (n === FUNDE.length && !U.alleFunde) { U.alleFunde = 1; setTimeout(() => { if (sp.tiefe.unten === W) W._tief?.(t('unAlleFunde'), { leise: false, v: 1.3 }); }, 5200); sp.tiefe.wert(0, 0.2); } }; sp.karte(titel, `${text}${f === SCHILD ? '' : ` (${this._f('unFundNr', n, FUNDE.length)})`}`, [[t('unNehmen'), fertig]], true); void h;
  }
  _danach(q, wo) {
    const W = this.W, sp = W.spiel, still = !!sp.s.aus.schreck, H = q.H, P = W.app.player.pos, T = q.H.tueren[H.h.raeume[wo.raum]?.tueren[0]], da = (f, ms) => setTimeout(() => { if (sp.tiefe.unten === W && W.bau.H.get(H.k.id) === H) f(); }, ms), w = R(); if (still) { da(() => W.ton.fluester(P.x + 2, P.y + 1.4, P.z, 0.4), 2500); return; }
    if (w < 0.3 && T && !T.zu && T.w > 0.3 && T.w < 5) { da(() => { T.soll = 0; T.v = 9; }, 900); da(() => { T.w = 0; T.soll = null; W.ton.knall(T.x, H.y + 1, T.z); W.app.rig.shake?.(0.3); W.app.haptic?.(30); }, 1080); da(() => W.ton.schritteOben(P.x, P.y, P.z, 6), 4200); }
    else if (w < 0.62) { da(() => { W.ausfall = W.t + 5.5; W.ton.lampe(P.x, P.y + 1, P.z); }, 1300); da(() => W.ton.atem(P.x - 0.7, P.y + 1.4, P.z + 0.7, 1), 4600); da(() => { if (R() < 0.5) W.schick(null, false); }, 9000); }
    else { da(() => { const a = W.app.rig.bearing + PI; W.ton.klopfen(P.x + Math.sin(a) * 3.4, P.y + 1.2, P.z - Math.cos(a) * 3.4, 3); }, 2400); da(() => { const a = W.app.rig.bearing + PI; W.ton.kratzen(P.x + Math.sin(a) * 2.4, P.y + 1, P.z - Math.cos(a) * 2.4); }, 6200); da(() => { if (R() < 0.6) W.schick(null, false); }, 11000); }
  }

  // ─────────────────────────────────────────────────────────────────────── Tresor ──

  /** Zwei Zeiger, die man zieht. Es rastet alle fünf Minuten ein, und bei der richtigen Stunde macht es klack */
  _tresor(q) {
    const W = this.W, sp = W.spiel, NS = 'http://www.w3.org/2000/svg', el = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; }, div = document.createElement('div'), svg = el('svg', { viewBox: '-150 -150 300 300', role: 'application', 'aria-label': t('unTresor') }); this._karteWeg(); div.className = 'un-uhr'; W.ruhepause = true; document.body.dataset.sprich = '1'; sp.redet = { wer: null, p: null };
    svg.append(el('circle', { r: 142, class: 'rand' }), el('circle', { r: 128, class: 'blatt' })); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, r = i % 3 ? 108 : 100; svg.append(el('line', { x1: Math.sin(a) * r, y1: -Math.cos(a) * r, x2: Math.sin(a) * 118, y2: -Math.cos(a) * 118, class: i % 3 ? 'strich' : 'strich dick' })); } const std = el('g', { class: 'std' }), min = el('g', { class: 'min' }); std.append(el('path', { d: 'M-7 14L-4.5-62L0-74L4.5-62L7 14Z' })); min.append(el('path', { d: 'M-5 20L-3-98L0-110L3-98L5 20Z' })); svg.append(std, min, el('circle', { r: 9, class: 'nabe' }));
    let h = 12, m = 0, zieh = null, zu = false; const stell = () => { std.setAttribute('transform', `rotate(${(h % 12) * 30 + m * 0.5})`); min.setAttribute('transform', `rotate(${m * 6})`); }, lage = (e) => { const r = svg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width - 0.5) * 300, ((e.clientY - r.top) / r.height - 0.5) * 300]; }, dreh = (e) => { const [x, y] = lage(e), a = (Math.atan2(x, -y) / (2 * PI) + 1) % 1, v = Math.round(a * 12) % 12; const alt = `${h}/${m}`; if (zieh === 'min') m = v * 5; else h = v || 12; if (alt !== `${h}/${m}`) { (W.ton.tresorrad || W.ton.klicken).call(W.ton, q.tr.x, q.H.y + 1.3, q.tr.z); W.app.haptic?.(6); stell(); } };
    svg.addEventListener('pointerdown', (e) => { if (zu) return; const [x, y] = lage(e), l = Math.hypot(x, y), a = Math.atan2(x, -y), ab = (b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), dh = ab(((h % 12) + m / 60) / 12 * 2 * PI), dm = ab((m / 60) * 2 * PI); zieh = l > 84 ? 'min' : dh < dm ? 'std' : dm < 0.35 ? 'min' : 'std'; svg.setPointerCapture?.(e.pointerId); dreh(e); }); svg.addEventListener('pointermove', (e) => { if (zieh) dreh(e); }); const los = () => { if (!zieh) return; zieh = null; if (!zu && h === q.P.stunde && m === q.P.minute) { zu = true; div.classList.add('ist-auf'); W.ton.schloss ? W.ton.schloss(q.tr.x, q.H.y + 1.3, q.tr.z) : W.ton.rahmen(q.tr.x, q.H.y + 1.3, q.tr.z); setTimeout(() => W.ton.tresortuer?.(q.tr.x, q.H.y + 1.3, q.tr.z), 850); setTimeout(() => { this._karteWeg(); this._merk(q.k, 'tresor'); this._bauFest(q); this._nimm(q, 'tresor', this._naechstes(q.H.h.g.s + 77), { raum: q.tr.raum }); }, 1100); } }; for (const n of ['pointerup', 'pointercancel']) svg.addEventListener(n, los);
    const p = document.createElement('p'), b = document.createElement('button'); p.textContent = t('unTresorText'); b.type = 'button'; b.textContent = t('unLassen'); b.addEventListener('click', () => { this._karteWeg(); W.ruhepause = false; sp._redeZu(); }); div.append(svg, p, b); stell(); sp.el.append(div); requestAnimationFrame(() => div.classList.add('is-on')); this.karte = div; this._zeit = [q.P.stunde, q.P.minute];
  }
  _karteWeg() { this.karte?.remove(); this.karte = null; }
}
