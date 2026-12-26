// Was nach einer Geschichte anders ist – und bleibt. Ein Ding wächst aus dem Boden (dinge.js), Lichter hängen in der Luft, der Boden glüht von innen, der Himmel über dem Ort
// bekommt seine eigene Stunde. Dazu die Wirkungen des Wendepunkts: Sie dauern nur ein paar Atemzüge, aber sie gehen durch den ganzen Ort.
//
// Alles, was an einem Ort steht, ist ein einziger Zeichenbefehl (spiele/teile.js), gebaut in Etappen, damit kein Bild stockt; alles, was leuchtet, geht durch die Leuchten
// des Spiels. Den Himmel rechnet luft.js in jedem Bild neu, darum mischt nach() erst danach hinein (place.js ruft nachLuft).

import { Form } from '../spiele/form.js';
import { Teile } from '../spiele/teile.js';
import { glatt, streu, wuerfel } from '../spiele/bahn.js';
import { DINGE, baue } from './dinge.js';
import { gestalt } from './schritte.js';

const TAU = 6.283185, sin = Math.sin, cos = Math.cos, WARM = [1, 0.68, 0.3], zu = (h, z) => ((z - h + 36) % 24) - 12;
/** Himmel, die ein Ort behalten kann. sonne: Höhe in Grad · uhr: Diese Stunde zieht den Tag dort zu sich heran · klar: So viel vom Dunst verschwindet. Die übrigen Werte wie in luft.js */
export const HIMMEL = {
  klar: { sonne: 24, tint: [1, 0.99, 0.96], dunst: [0.62, 0.78, 0.98], haze: 0.15, decke: 0.03, nebel: 0, fahl: -0.1, sat: 1.18, hell: 1.04, rand: 0, klar: 0.6 }, morgen: { uhr: 6.9, sonne: 5.5, tint: [1, 0.87, 0.76], dunst: [1, 0.78, 0.64], haze: 0.8, decke: 0.2, nebel: 0, fahl: -0.12, sat: 1.16, hell: 1.06, rand: 0.03, klar: 0.35 },
  abend: { uhr: 18.5, sonne: 3.4, tint: [1, 0.76, 0.58], dunst: [0.98, 0.6, 0.42], haze: 0.9, decke: 0.26, nebel: 0, fahl: -0.12, sat: 1.18, hell: 1.02, rand: 0.05, klar: 0.35 }, polar: { uhr: 20.9, sonne: -9, tint: [0.82, 1, 1.02], dunst: [0.08, 0.26, 0.32], haze: 0.2, decke: 0.02, nebel: 0, fahl: -0.05, sat: 1.16, hell: 1.12, rand: 0.08, klar: 0.6 },
  tief: { uhr: 22.4, sonne: -17, tint: [0.86, 0.9, 1.12], dunst: [0.03, 0.045, 0.16], haze: 0.1, decke: 0, nebel: 0, fahl: -0.05, sat: 1.2, hell: 1.14, rand: 0.08, klar: 0.7 },
};
/** Und was der Wendepunkt für ein paar Atemzüge daraus macht */
const WENDE = {
  dunkel: { sonne: -15, tint: [0.62, 0.7, 0.9], dunst: [0.012, 0.018, 0.03], haze: 1.4, decke: 0.5, fahl: 0.45, sat: 0.72, hell: 0.62, rand: 0.46 }, erscheinung: { sonne: -7, tint: [0.7, 0.86, 1], dunst: [0.1, 0.16, 0.22], haze: 1.8, decke: 0.5, nebel: 0.12, fahl: 0.35, sat: 0.6, hell: 0.8, rand: 0.36 },
  stille: { tint: [0.95, 0.97, 1], haze: 1, fahl: 0.3, sat: 0.12, hell: 0.92, rand: 0.3 }, beben: { tint: [1, 0.82, 0.62], dunst: [0.62, 0.46, 0.32], haze: 2.2, fahl: 0.12, sat: 0.9, hell: 0.9, rand: 0.24 }, himmel: { sonne: 6, decke: 0.04, haze: 0.3, fahl: -0.3, sat: 1.42, hell: 1.12, rand: 0.1, bluete: 0.12, klar: 0.6 },
};
/** Alles, was es geben kann, und was davon gespeichert werden darf */
export const wandelOk = (w) => w === 'licht' || w === 'boden' || w === 'bewohner' || (typeof w === 'string' && ((w.startsWith('ding:') && Object.hasOwn(DINGE, w.slice(5))) || (w.startsWith('himmel:') && Object.hasOwn(HIMMEL, w.slice(7)))));
// Plätze rund ums Herz, abseits des Wegs, der dort ankommt: [quer, längs]
const PLATZ = [[-8.5, 3], [9, 2], [-12.5, -5], [13, -4], [-9.5, 12], [10, 12.5], [-17, 4], [17.5, 5]], schwung = (u) => (u >= 1 ? 1 : 1 + 2.1 * (u - 1) ** 3 + 1.1 * (u - 1) ** 2);

/** Blendet den fertigen Himmel S (place.js, in jedem Bild frisch gerechnet) zu Z hinüber. k 0…1 */
const blende = (S, Z, k, D) => { if (k < 0.003) return; for (const n of ['haze', 'decke', 'nebel', 'fahl', 'sat', 'hell', 'rand', 'bluete']) if (Z[n] !== undefined && S[n] !== undefined) S[n] += (Z[n] - S[n]) * k; if (Z.sonne !== undefined && S.sunAlt !== undefined) S.sunAlt += (Z.sonne - S.sunAlt) * k; if (Z.tint) for (let i = 0; i < 3; i++) S.tint[i] += (Z.tint[i] - S.tint[i]) * k; if (Z.dunst && S.dunst) { for (let i = 0; i < 3; i++) D[i] = S.dunst[i] + (Z.dunst[i] - S.dunst[i]) * k; S.dunst = D; } if (Z.klar) { S.dichte *= 1 - Z.klar * k; S.misch *= 1 - Z.klar * k; } };

export class Wandel {
  constructor({ engine }) { this.engine = engine; this.O = new Map(); this.t = 0; this.w = null; this.hk = 0; this.hz = null; this._d = [[0, 0, 0], [0, 0, 0]]; }

  /** Wo Nummer nr stehen kann: eben, frei und nahe am gedachten Platz */
  _platz(w0, H, nr, r) { const [qx, qz] = PLATZ[nr % PLATZ.length]; let b = null, bn = 1e9; for (let i = 0; i < 14; i++) { const a = i * 2.4, l = i * 0.62, p = w0.frei(H.lx + qx + cos(a) * l, H.lz + qz + sin(a) * l), h = [0, 1, 2, 3, 4, 5].map((j) => w0.h(p.x + cos(j * 1.047) * r, p.z + sin(j * 1.047) * r)), hoch = Math.max(...h), tief = Math.min(...h), z = { x: p.x, z: p.z }; w0.schiebe(z, r + 0.3); const n = (hoch - tief) / r + 0.09 * i + Math.hypot(z.x - p.x, z.z - p.z) * 1.4; if (n < bn) { bn = n; b = { x: p.x, z: p.z, y: Math.min(p.y, tief + (hoch - tief) * 0.35) }; } } return b; }

  /** Zeigt in jedem Bild, was an Ort o geblieben ist. W: Liste, w0: Boden und Hindernisse, H: Herz, F: Farbe(0…1), g: Genre, dunkel 0…1, jung: So viele am Ende der Liste sind gerade erst entstanden */
  zeig(o, W, { w0, H, F, g, dunkel, dt, P, L, uhr, orte }, jung = 0) {
    const sig = W.join(); let E = this.O.get(o.id); if (!E || E.sig !== sig || E.hz !== H.da) { const alt = E; alt?.alt?.teile?.dispose(); E = this._bau(o, W, w0, H, g, sig, alt ? 0 : jung, alt); this.O.set(o.id, E); } if (E.it && E.it.next().done) E.it = null; const netz = E.teile || E.alt?.teile; E.t += dt; const { r } = E, t = this.t, d0 = Math.hypot(o.x - P.x, o.z - P.z), nacht = 0.3 + 0.7 * dunkel;
    for (const D of E.D) {
      if (D.f < 1) { D.f = Math.min(1, D.f + dt / 5.5); const n = 10; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + t * 1.3, R = D.r * (1.5 - D.f) + 0.3, y = ((i * 0.37 + D.f * 2.2) % 1) * (D.h + 0.6); L.punkt(D.x + cos(a) * R, D.y + y, D.z + sin(a) * R, 0.55, F(i / n), 0.9 * sin(Math.PI * Math.min(1, D.f * 1.02))); } } const s = schwung(D.f), nah = Math.hypot(P.x - D.x, P.z - D.z); D.nah += ((nah < 9 ? 1 : 0) - D.nah) * Math.min(1, dt * 0.7); const c = cos(D.yaw), q = sin(D.yaw), M = [];
      D.T.forEach((T, k) => { let [x, y, z] = T.p, dreh = D.yaw, neig = 0, nick = 0, gr = s; if (T.wiegt) { neig = T.wiegt * (T.glocke ? 0.25 + 1.6 * D.nah : 1) * sin(t * (T.glocke ? 2.5 : 1.1) + D.x); nick = (T.neig || 0) + (T.stampft || 0) * sin(t * 0.8 + D.z); } if (T.dreht) D.w[k] = (D.w[k] || 0) + dt * T.dreht * (D.was === 'karussell' ? 0.12 + 1.9 * D.nah : 1); if (T.dreht) dreh += D.w[k]; if (T.schwebt) y += T.schwebt * sin(t * 1.3); if (T.tuer) dreh -= T.tuer * (0.25 + 0.75 * D.nah) + 0.03 * sin(t * 0.6); if (T.zeiger) neig = -TAU * ((uhr % T.zeiger) / T.zeiger); if (T.blueht) gr = s * (0.82 + 0.18 * (1 - 0.6 * dunkel)); M[k] = { x: D.x + (x * c + z * q) * s, y: D.y + y * s - 0.4 * (1 - D.f), z: D.z + (-x * q + z * c) * s, dreh, neig, nick, gross: Math.max(0.002, gr) }; const hell = 0.35 + 0.75 * nacht; netz?.stell(D.t0 + k, M[k].x, M[k].y, M[k].z, M[k], [hell, hell, hell]); });
      if (d0 < 260) for (const [k, x, y, z, gr, f, a, was] of D.licht) { const m = M[k], cc = cos(m.dreh), ss = sin(m.dreh), xx = x * cos(m.neig) - y * sin(m.neig), yy = x * sin(m.neig) + y * cos(m.neig); L.punkt(m.x + (xx * cc + z * ss) * s, m.y + yy * s, m.z + (-xx * ss + z * cc) * s, gr * s, f === 'warm' ? WARM : D.C.glut, a * nacht * s * (was === 'blinkt' ? (t % 2.6 < 0.16 || (t % 2.6 > 0.4 && t % 2.6 < 0.56) ? 1 : 0.15) : 1)); }
    } netz?.frame(t);
    // Lichter, die in der Luft hängen: kleine Laternen ohne Laterne
    for (const q of E.lichter) { q.f = Math.min(1, q.f + dt / (2 + q.i * 0.4)); const y = q.y + q.f * q.h + 0.16 * sin(t * 0.7 + q.i * 1.9), x = q.x + 0.25 * sin(t * 0.31 + q.i), a = q.f * nacht * (0.8 + 0.2 * sin(t * 1.7 + q.i * 2.3)); L.punkt(x, y, q.z, 2.1, q.warm ? WARM : F(q.u), 0.4 * a); L.punkt(x, y, q.z, 0.34, q.warm ? [1, 0.88, 0.62] : F(q.u), a); }
    if (E.boden && o.slot !== undefined) { E.glut = Math.min(1, E.glut + dt * 0.16); const U = orte.uniforms.uOrtM.value[o.slot], z = E.glut * (1.15 + 0.6 * dunkel + 0.12 * sin(t * 0.6)); if (U.w < z) U.w += (z - U.w) * Math.min(1, dt); }
    if (E.himmel === 'polar' && dunkel > 0.12) this._polar(o, L, d0, dunkel, t, r); if (E.himmel === 'tief' && dunkel > 0.4) this._schnuppe(o, L, dt, E, dunkel); return E;
  }
  /** Je Bild ein Ding: Netz, Platz, Blickrichtung. Am Ende wird daraus ein einziger Zeichenbefehl. Was schon gebaut war (alt), wird übernommen */
  *_netze(E, o, namen, w0, H, g, jung, alt) {
    const h = o.farbe?.[0] ?? g.h?.[0] ?? 0.6, r = wuerfel(streu(`platz/${o.id}`)), D = [], hz = w0.frei(H.lx, H.lz); let n = 0; for (const [i, w] of namen.entries()) { const was = w.slice(5), dreh = (r() - 0.5) * 0.3, war = alt?.D[i]?.was === was && alt.D[i].t0 === n ? alt.D[i] : null; if (war) { D.push(war); n += war.T.length; continue; } const F = new Form(), D0 = baue(F, was, n, streu(`${o.id}/${was}/${i}`), h, g.h?.[1] ?? h + 0.4), p = this._platz(w0, H, i, D0.r); yield; D.push({ ...D0, ...p, G: F.fertig(), yaw: Math.atan2(hz.x - p.x, hz.z - p.z) + dreh, f: alt || i >= namen.length - jung ? 0 : 1, w: [], nah: 0 }); n += D0.T.length; yield; }
    const L = D.map((d) => d.G), alle = (k, A = Float32Array) => { const X = new A(L.reduce((q, G) => q + G[k].length, 0)); let q = 0, v = 0; for (const G of L) { X.set(G[k], q); if (k === 'index') { for (let i = 0; i < G.index.length; i++) X[q + i] += v; v += G.position.length / 3; } q += G[k].length; } return X; }, G = n ? { position: alle('position'), normal: alle('normal'), farbe: alle('farbe'), teil: alle('teil'), index: alle('index', Uint32Array) } : null; alt?.teile?.dispose(); if (alt) alt.teile = null; E.teile = G && new Teile({ scene: this.engine.scene, form: { fertig: () => G }, n }); E.D = D; E.dreiecke = G ? G.index.length / 3 : 0; E.alt = null;
  }
  _bau(o, W, w0, H, g, sig, jung, alt) {
    const r = wuerfel(streu(`wandel/${o.id}`)), namen = W.filter((w) => w.startsWith('ding:')).slice(-PLATZ.length);
    const nl = W.filter((w) => w === 'licht').length, lichter = Array.from({ length: Math.min(22, nl ? 10 + 5 * nl : 0) }, (_, i) => { const a = i * 2.4 + 0.5, l = 5.5 + 2.1 * Math.sqrt(i * 5.2), p = w0.frei(H.lx + sin(a) * l, H.lz + cos(a) * l * 0.85); return { x: p.x, z: p.z, y: p.y + 0.4, h: 1.5 + 2.6 * r(), i, u: r(), warm: r() < 0.6, f: alt?.lichter[i]?.f ?? (alt || jung ? 0 : 1) }; });
    const E = { sig, hz: H.da, r, D: alt?.D || [], teile: null, alt, dreiecke: 0, lichter, boden: W.includes('boden'), glut: alt?.glut ?? (jung ? 0 : 1), himmel: W.filter((w) => w.startsWith('himmel:')).at(-1)?.slice(7) || null, t: 0, st: 3 }; E.it = this._netze(E, o, namen, w0, H, g, jung, alt); return E;
  }
  /** Hindernisse: Was hier steht, durchläuft man nicht. p: {x, z} */
  schiebe(p, r = 0.45) { for (const E of this.O.values()) for (const D of E.D) { if (D.f < 0.5) continue; const R = D.r + r, dx = p.x - D.x, dz = p.z - D.z, l = Math.hypot(dx, dz); if (l < R && l > 1e-3) { p.x += (dx / l) * (R - l); p.z += (dz / l) * (R - l); } } return p; }

  _polar(o, L, d0, dunkel, t, r) { void r; const R = o.R * 1.9 + 60; for (let i = 0; i < 26; i++) { const a = 0.5 + i * 0.075 + 0.05 * sin(t * 0.11 + i * 0.5), w = sin(i * 0.42 + t * 0.23) + 0.6 * sin(i * 0.17 - t * 0.13), l = R + 26 * w, x = o.x + sin(a + (o.R % 6)) * l, z = o.z + cos(a + (o.R % 6)) * l, y = o.basis + 78 + 16 * w, k = 0.5 + 0.5 * sin(i * 0.6 + t * 0.5); L.strahl(x, y, z, x + 7 * w, y + 82 + 26 * k, z + 4, 10, [0.18 + 0.4 * (1 - k), 0.95, 0.62 + 0.3 * (1 - k)], (0.045 + 0.075 * k) * dunkel * glatt(900, 420, d0), true); } }
  _schnuppe(o, L, dt, E, dunkel) { if ((E.st -= dt) < 0) { const a = E.r() * TAU, l = 150 + 120 * E.r(); E.st = 4 + 9 * E.r(); E.sn = { x: o.x + sin(a) * l, z: o.z + cos(a) * l, y: o.basis + 130 + 60 * E.r(), a: E.r() * TAU, u: 0 }; } const s = E.sn; if (!s) return; s.u += dt / 0.9; if (s.u > 1) { E.sn = null; return; } const v = 120 * s.u, x = s.x + sin(s.a) * v, z = s.z + cos(s.a) * v, y = s.y - 34 * s.u; L.strahl(x, y, z, x - sin(s.a) * 26, y + 8, z - cos(s.a) * 26, 0.7, [0.9, 0.95, 1], 0.9 * sin(Math.PI * s.u) * dunkel, true); }

  /** Der Himmel dieses Orts, je tiefer man drin ist (k 0…1), desto mehr. frei: Die Geschichte braucht gerade die wirkliche Stunde */
  himmel(place, W, k, dt, frei) {
    const Z = HIMMEL[W.filter((w) => w.startsWith('himmel:')).at(-1)?.slice(7)] || null; if (Z !== this.hz && this.hk < 0.02) { this.hz = Z; this.hk = 0; } this.hk += ((frei || Z !== this.hz ? 0 : k) - this.hk) * Math.min(1, dt * 0.6); const H = this.hz; this.hs = 0; if (!H || this.hk < 0.004) return; const d = H.uhr === undefined ? 0 : zu(place.uhr, H.uhr), g = Math.abs(d) < 7.5 ? 0.95 : 0.95 * Math.max(0, 1 - (Math.abs(d) - 7.5) / 4); this.hs = g * this.hk; if (H.uhr !== undefined) place.uhr = (place.uhr + d * g * glatt(0, 1, this.hk) + 48) % 24; this.hn = H.uhr === undefined ? place.dunkel : 0;
  }
  /** Nach der Luft (place.js · nachLuft): Erst hier ist der Himmel dieses Bildes fertig, darum wird hier gemischt */
  nach(S) { if (this.hz && this.hs > 0) { const H = this.hz, n = this.hn; blende(S, n ? { ...H, sonne: S.sunAlt + (H.sonne - S.sunAlt) * (1 - n), dunst: H.dunst.map((x, i) => x + (S.dunst[i] - x) * n) } : H, this.hs, this._d[0]); } const w = this.w; if (w?.h > 0) blende(S, w.art === 'himmel' ? { ...WENDE.himmel, tint: w.X.F(0.35).map((x) => 0.72 + 0.5 * x), dunst: w.X.F(0.35).map((x) => 0.35 + 0.6 * x) } : WENDE[w.art], w.h * 0.96, this._d[1]); }

  // ───────────────────────────────────────────────────────── Der Wendepunkt ──

  /** Eine Wirkung beginnt. X: { o, H, F, w0, K: Glocke, rig, place } */
  wirke(art, X) { const b = X.rig?.bearing || 0; this.w = { art, X, t: 0, n: 0, h: 0, vx: sin(b), vz: -cos(b) }; const { K, o, H, F } = X, O = X.place.orte; if (art === 'himmel') { O.licht(H.x, H.z, o.R * 1.5, F(0.3).map((x) => x * 1.7), 2, 26); K.akkord(110, [0, 7, 14, 19, 23], 0.09, 8); } if (art === 'dunkel') K.ton(55, 0.2, 7); if (art === 'stille') K.stufe(880, 0, 0.05, 5, 0.9); if (art === 'beben') K.ton(41, 0.3, 5); if (art === 'erscheinung') K.akkord(92.5, [0, 6, 13, 18], 0.06, 9); }
  /** Was dabei leuchtet; dunkler wird es über nach(). Die Hälfte davon geschieht dort, wo man gerade hinsieht: links und rechts der eigenen Figur. @returns {boolean} läuft sie noch? */
  wirkung(dt, P, L) {
    const w = this.w; if (!w) return false; w.t += dt; const { X, t, vx, vz } = w, { o, H, F, w0, place, K } = X, D = 11.5, h = (w.h = glatt(0, w.art === 'beben' ? 0.7 : 2.6, t) * glatt(D, D - 3, t)); if (t > D) { this.w = null; return false; } const vor = (q, v) => [P.x + vx * v - vz * q, P.z + vz * v + vx * q];
    if (w.art === 'dunkel' || w.art === 'erscheinung') place.uhr = (place.uhr + zu(place.uhr, 23) * h * (w.art === 'dunkel' ? 1 : 0.8) + 48) % 24;
    if (w.art === 'dunkel') for (let i = 0; i < 18; i++) { const s = i % 2 ? 1 : -1, [x, z] = i < 12 ? vor(s * (1.9 + 0.52 * i), 3.4 + 1.15 * i) : [P.x + sin(i * 2.4) * 11, P.z + cos(i * 2.4) * 11], y = w0.h(x, z) + 1.1 + ((i * 0.37) % 1) * 1.7, blick = Math.max(0, sin(t * 0.9 + i * 1.7)) ** 0.2, k = h * blick * glatt(1 + i * 0.24, 2.2 + i * 0.24, t), l = Math.hypot(P.x - x, P.z - z) || 1, qx = (P.z - z) / l, qz = -(P.x - x) / l; for (const e of [-1, 1]) { L.punkt(x + qx * 0.15 * e, y, z + qz * 0.15 * e, 0.24, [1, 0.93, 0.7], k); L.punkt(x + qx * 0.15 * e, y, z + qz * 0.15 * e, 0.8, [1, 0.72, 0.36], 0.3 * k); } }
    if (w.art === 'erscheinung') for (const [i, [q, v]] of [[-2.1, 4.6], [2.2, 5.6], [-3.6, 8.2], [3.9, 7.6], [-0.4, 14], [-5.6, 12], [6, 11.5], [-6, -4], [6, -5]].entries()) { const nah2 = 1 - 0.16 * glatt(2, 10, t), [x, z] = vor(q * nah2, v * nah2), k = h * glatt(0.8 + i * 0.45, 2.6 + i * 0.45, t) * (0.8 + 0.2 * sin(t * 3 + i * 2)); gestalt(L, x, w0.h(x, z), z, Math.atan2(P.x - x, P.z - z), t * 0.4 + i, F(0.2 + 0.07 * i), 0.72 * k, i === 3 || i === 5 ? 0.64 : 1.04, 0.08, i === 1 ? glatt(5, 6.2, t) * glatt(9.8, 8.6, t) : 0); }
    if (w.art === 'beben') { if (w.n < 5 && t > [0.1, 0.75, 1.5, 3.2, 4.1][w.n]) { X.rig?.shake?.([0.32, 0.4, 0.5, 0.22, 0.16][w.n]); K.ton(37 + 3 * w.n, 0.24, 2.4); place.orte.licht(H.x, H.z, o.R * 1.3, F(0.1 + 0.2 * w.n).map((x) => x * 1.5), 1.6, 34 + 8 * w.n); w.n++; } for (let i = 0; i < 70; i++) { const u = (t * (0.17 + 0.05 * (i % 4)) + i * 0.137) % 1, [x, z] = i % 3 ? vor((((i * 0.618) % 1) - 0.5) * 13, 1.5 + ((i * 0.381) % 1) * 16) : [P.x + sin(i * 2.4) * 7, P.z + cos(i * 2.4) * 7]; L.punkt(x, w0.h(x, z) + u * u * 4.4, z, 0.55 * (1 - 0.4 * u), [0.95, 0.76, 0.5], 0.62 * h * (1 - u)); } }
    if (w.art === 'himmel') for (let i = 0; i < 15; i++) { const s = i % 2 ? 1 : -1, [x, z] = i < 9 ? vor(s * (2.6 + 0.9 * i), 5 + 2.4 * i) : [H.x + sin(i * 2.4) * o.R * 0.05 * i, H.z + cos(i * 2.4) * o.R * 0.05 * i], k = h * glatt(0.8 + 0.28 * i, 2.6 + 0.28 * i, t), y = w0.h(x, z); L.strahl(x, y, z, x, y + 80 * k + 1, z, 0.2 + 0.035 * i, F(i / 15), 0.62 * k, true); L.punkt(x, y + 0.4, z, 2.4, F(i / 15), 0.6 * k); for (let j = 0; j < 4; j++) { const u = (t * 0.22 + j * 0.25 + i * 0.13) % 1; L.punkt(x + 0.4 * sin(j * 2 + t), y + u * 9, z + 0.4 * cos(j * 2 + t), 0.34, F(i / 15), k * (1 - u)); } }
    if (w.art === 'stille') for (let i = 0; i < 80; i++) { const [x, z] = i % 4 ? vor((((i * 0.618) % 1) - 0.5) * 12, 1 + ((i * 0.381) % 1) * 15) : [P.x + sin(i * 2.4) * 6, P.z + cos(i * 2.4) * 6], u = (t * 0.07 + i * 0.29) % 1; L.punkt(x, w0.h(x, z) + 5.4 * (1 - u), z, 0.26, [0.97, 0.98, 1], 0.85 * h * Math.min(1, 6 * u, 6 * (1 - u))); } return true;
  }

  weg(id) { const E = this.O.get(id); E?.teile?.dispose(); E?.alt?.teile?.dispose(); this.O.delete(id); }
  alles() { for (const id of [...this.O.keys()]) this.weg(id); this.w = null; this.hk = this.hs = 0; this.hz = null; }
}
