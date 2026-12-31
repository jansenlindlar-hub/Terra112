// Der Spielplatz: Jedes Dorf und jeder Ort der Welt von GENESIS bekommt ein eigenes Spiel. In den Dörfern wird gefahren (rennen.js), an
// den Orten gelten Spiele, die GENESIS selbst erfunden hat (erfinder.js), dazu Ringflug und Tauchen. Wo die Familie umhergeht, steht ein Tisch mit
// Lichtern (brettspiel.js). Was unter der Erde gespielt wird, steht in unten.js.
//
// Alles ist freiwillig. Wer nur spazieren geht, sieht ein kleines Zeichen am Weg: eine schwebende Knospe mit einem Kreis aus Licht. Erst wer sie
// berührt, bekommt eine Karte zu sehen, und auf der steht auch „Lieber nicht“.
//
// Einbinden (spiel.js): im Konstruktor new Spielplatz({ app, gen, spiel }); betritt(place), verlasse(); in jedem Bild frame(dt, L, nah), bevor
// der Knopf gewählt wird; zustand() und lies(j) zum Speichern; laeuft und abbruch() für alle, die Vorrang haben.

import './texte.js';
import { t, getLanguage } from '../../../ui/i18n.js';
import { makeName } from '../../../evolve/library.js';
import { genre } from '../../../evolve/genres.js';
import { Raster as Zeichner } from '../../../evolve/raster.js';
import { Bahn, RAND, Raster, klemm, streu, winkel } from './bahn.js';
import { ARTNAMEN } from './fahrt.js';
import { STILE, gefaehrtFuer, stilVon } from './fahrer.js';
import { Form } from './form.js';
import { bildnetz, farbsatz } from './wagen.js';
import { Gedaechtnis } from './gedaechtnis.js';
import { Klang } from './klang.js';
import { Rahmen, zeit } from './rahmen.js';
import { Kartrennen } from './rennen.js';
import { Erfunden, lichte } from './spielfeld.js';
import { Ringflug } from './ringflug.js';
import { Schreiber, entwirf, flieg } from './ringbahn.js';
import { Flieger, Lotse, durchflug } from './flug.js';
import { Tauchen } from './tauchen.js';
import { ZELLE, suchePlatz, verteile } from './tauchgrund.js';
import { TischOben } from './brettbild.js';
import { Geist as Brettgeist } from './brettgegner.js';
import { Brettrunde, Brettspiel } from './brettspiel.js';
import { FUNDNAMEN } from './funde.js';
import { merkmale, pruefeSpiel } from './erfinder.js';
import { spielfarben } from './bilder.js';
import { spielhinweise, spielname, spielregel } from './spielwort.js';
import { KINDER, rand } from './partie.js';
import { Werk } from './werk.js';
import { fuell } from './texte.js';

const FELD = 420, HALB = 112, SCHRITT = 2.6, NAH = 250, ORTNAH = 330, gross = (s) => s[0].toUpperCase() + s.slice(1); void STILE;

const schluesselOk = (k) => /^[\w:,.-]{1,40}$/.test(k); void spielfarben;
export class Spielplatz {
  constructor({ app, gen, spiel }) { this.app = app; this.gen = gen; this.spiel = spiel; this.merk = new Gedaechtnis(); this.rahmen = null; this.werk = new Werk(); this.place = null; this.jetzt = null; this.S = new Map(); this.t = 0; this.bilder = new Map(); }

  // ──────────────────────────────────────────────────────────── Schnittstelle ──

  get laeuft() { return !!this.jetzt; }
  zustand() { return this.merk.zustand(); }
  lies(j) { this.merk.lies(j); return this; }
  betritt(place) { this._tischWeg(); this.place = place; this.S.clear(); this.saat = place.snap.seed >>> 0; if (place.welt) { this.rahmen ||= new Rahmen(); return; } // In erschaffenen Welten gibt es Tauchen und die Ringbahnen, die GENESIS dort aufhängt (extra)
    if (this.merk.saat !== undefined && this.merk.saat !== this.saat) { /* andere Welt: Strecken passen nicht mehr, die Leute auch nicht */ } this.merk.saat = this.saat; this.rahmen ||= new Rahmen(); }
  verlasse() { this.abbruch(); this.karteZu(); this._tischWeg(); this.place = null; this.S.clear(); }
  /** Bricht ein laufendes Spiel sofort ab und stellt alles wieder her */
  abbruch() { const j = this.jetzt; if (!j) return; this.jetzt = null; j.gehtWeg = true; try { j.raeume(); } catch (e) { console.error('[terra] Spiel aufräumen', e); } }

  frame(dt, L, nah) {
    if (!this.place) return; this.t += dt; this.werk.frame(); const P = this.app.player.pos; if (this.jetzt) { this.jetzt.frame(dt, L, nah); return; } if (!this.place.welt) this._tisch(dt, L, nah, P); if (this.rahmen?.offen) { nah.length = 0; this._malen(); return; }
    if ((this._suchT = (this._suchT || 0) - dt) < 0) { this._suchT = 0.7; this._umsehen(P); this._orte(P); this._wasser(P); } this._rastern(); this._vermessen(P); for (const s of this.S.values()) if (s.da) this._zeichen(s, L, nah, P);
  }

  // ─────────────────────────────────────────────────────────── Dörfer und Strecken ──

  /** Welche Dörfer sind in der Nähe? Für die wird rechtzeitig eine Strecke entworfen */
  _umsehen(P) {
    const D = this.place.flora.dorf; if (!D?.haus?.length) return; const a = Math.floor(P.x / FELD), b = Math.floor(P.z / FELD); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = `d${a + i},${b + j}`; if (this.S.has(k)) continue; const d = D.dorf(a + i, b + j); if (!d || d.haus.length < 2) { this.S.set(k, { k, nein: true }); continue; } if (Math.hypot(d.x - P.x, d.z - P.z) < NAH) this.S.set(k, { k, art: 'rennen', d, stufe: 'raster', nr: streu(`${this.saat}/${k}`) }); }
    for (const [k, s] of this.S) if (s.d && Math.hypot(s.d.x - P.x, s.d.z - P.z) > 900) this.S.delete(k);
  }
  /** Tastet das Gelände um ein Dorf ab, ein paar Zeilen je Bild, und gibt es dann ins Werk */
  _rastern() {
    for (const s of this.S.values()) {
      if (s.stufe !== 'raster') continue; if (!s.G) { s.G = new Raster(s.d.x, s.d.z, HALB, SCHRITT); s.it = s.G.fuelle(this.place.h); } let r; for (let i = 0; i < 4; i++) { r = s.it.next(); if (r.done) break; } if (r.done) { s.stufe = 'werk'; const O = this.merk.kennt(s.k), d = s.d, f = this.place.orte.frei; void f; this.werk.frag({ art: 'strecke', G: { x: d.x, z: d.z, halb: HALB, d: SCHRITT, H: s.G.H }, haeuser: d.haus.map((h) => ({ x: h.x, z: h.z, r: h.r })), mitte: { x: d.x, z: d.z, y: d.y }, platz: d.platz, meer: this.place.snap.land.sea || 0, seed: s.nr, saat: O?.saat || 0, versuche: 110, gut: 11, vor: true }).then((q) => { if (this.S.get(s.k) !== s) return; if (!q?.bahn) { s.stufe = 'nein'; return; } s.bahn = Bahn.ausText(q.bahn); s.saat = q.saat; this._fertig(s); }); } return;
    }
  }
  _fertig(s) {
    const B = s.bahn, d = s.d; let best = null, bl = 1e9; for (const e of [-1, 1]) for (const l of [-7, 5, 16]) { const q = e * (B.w(B.b, l) + RAND + 2.3), p = B.punkt(l, q), w = Math.hypot(p.x - d.x, p.z - d.z) + (this.place.flora.dorf.zu?.(p.x, p.z, 1) ? 80 : 0); if (w < bl) { bl = w; best = { x: p.x, z: p.z }; } } s.x = best.x; s.z = best.z; s.y = this.place.h(s.x, s.z); s.name = this._streckenname(s.nr, B); s.ton = this._farbton(s.x, s.z); s.farbe = farbsatz(s.ton).licht; s.stufe = 'da'; s.da = true;
  }
  _streckenname(nr, B) { const n = gross(makeName(nr >>> 0, 2)), de = getLanguage() === 'de', L = de ? [`${n}-Schleife`, `Ring von ${n}`, `Die ${n}-Runde`, `Der Lauf um ${n}`] : [`${n} Loop`, `Ring of ${n}`, `The ${n} Round`, `The Run around ${n}`], S = de ? [`Der Sprung von ${n}`, `${n}-Sprungbahn`] : [`The Leap of ${n}`, `${n} Jump Run`], K = de ? [`Die Kehren von ${n}`, `${n}-Schlange`] : [`The Hairpins of ${n}`, `${n} Serpent`]; const W = [...L, ...(B.schanzen.length ? S : []), ...(B.kurven.length > 9 ? K : [])]; return W[(nr >>> 5) % W.length]; }
  // ──────────────────────────────────────────────────────── Orte und erfundene Spiele ──

  /** Die besonderen Orte in der Nähe. Jeder bekommt ein Spielfeld am Rand und ein Spiel, das es sonst nirgends gibt */
  _orte(P) { for (const o of this.place.orte.alle) { const k = `o${o.id}`, d = Math.hypot(o.x - P.x, o.z - P.z) - o.R; if (d > ORTNAH || !schluesselOk(k)) continue; if (!this.S.has(k)) this.S.set(k, { k, art: 'spiel', o, stufe: 'platz', nr: streu(`${this.saat}/${k}`), x: o.x, z: o.z, y: 0 }); this._ring(o); } for (const o of this.extra || []) if (Math.hypot(o.x - P.x, o.z - P.z) - o.R < ORTNAH) this._ring(o); for (const [k, s] of this.S) if ((s.art === 'spiel' || s.art === 'ring') && s.stufe !== 'werk' && Math.hypot(s.o.x - P.x, s.o.z - P.z) - s.o.R > ORTNAH * 2.2) this.S.delete(k); }
  _ring(o) { const r = `r${o.id}`; if (schluesselOk(r) && !this.S.has(r)) this.S.set(r, { k: r, art: 'ring', o, stufe: 'ringe', nr: streu(`${this.saat}/${r}`), x: o.x, z: o.z, y: 0 }); }
  /** Sucht ein ebenes Stück Land für das Feld, ein paar Proben je Bild */
  _vermessen() { for (const s of this.S.values()) { if (s.stufe === 'ringe') { this._ringe(s); return; } if (s.stufe !== 'platz') continue; s.it ||= this._feldplatz(s.o, s.nr); const r = s.it.next(); if (!r.done) return; if (!r.value) { s.stufe = 'nein'; return; } s.mitte = r.value; s.stufe = 'spiel'; this._spielFuer(s); return; } }
  *_feldplatz(o, nr) {
    const h = this.place.h, F = this.place.flora, meer = this.place.snap.land.sea || 0; let best = null; for (const R of [20, 15.5]) { for (let i = 0; i < 44; i++) { const w = i * 2.39996 + (nr % 628) / 100, l = o.R * 1.32 + R + 4 + (i % 11) * 7, x = o.x + Math.sin(w) * l, z = o.z + Math.cos(w) * l, y = h(x, z); if (y < meer + 1.4 || (F.frei && !F.frei(x, z, 1, R * 0.6)) || F.dorf.zu?.(x, z, R)) { if (i % 4 === 3) yield; continue; } let lo = y, hi = y, uneben = 0; const H = []; for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.28318, r = k % 2 ? R : R * 0.55, q = h(x + Math.sin(a) * r, z + Math.cos(a) * r); H.push(q); lo = Math.min(lo, q); hi = Math.max(hi, q); } for (let k = 0; k < 12; k++) uneben = Math.max(uneben, Math.abs(H[k] + H[(k + 6) % 12] - 2 * y)); yield; if (lo < meer + 0.8) continue; const steil = (hi - lo) / (2 * R), v = steil * 9 + uneben * 1.4 + l * 0.006; if (steil < 0.17 && uneben < 1.7 && (!best || v < best.v)) best = { x, z, R, v }; } if (best) return best; } return null;
  }
  _spielFuer(s) {
    const O = this.merk.kennt(s.k); if (O?.spiel?.g) { this._setzeSpiel(s, O.spiel); return; } s.stufe = 'werk'; const alle = this._alleSpiele(); this.werk.frag({ art: 'erfinde', seed: s.nr, gegen: alle.map(merkmale), ahnen: [...alle.slice(-8), ...(this.frueher || [])], soll: this._soll(alle, s.nr), ruhig: true }).then((q) => { if (this.S.get(s.k) !== s) return; if (!q?.spiel) { s.stufe = 'nein'; return; } const E = this.merk.ort(s.k); E.spiel = { g: q.spiel, m: q.mass, n: q.note, p: q.probiert, nr: this._alleSpiele().length + 1 }; this._setzeSpiel(s, E.spiel); this.spiel.sichere?.(); });
  }
  _alleSpiele() { return Object.values(this.merk.platz).filter((p) => p.spiel?.g).map((p) => pruefeSpiel(p.spiel.g)); }
  /** Was es in dieser Welt am seltensten gibt, wird als Nächstes erfunden */
  _soll(alle, nr) { const L = KINDER.filter((k) => k !== 'meiden').map((k, i) => [alle.filter((g) => g.dinge.some((d) => d.k === k)).length + ((nr >>> i) % 7) * 0.05, k]); return L.sort((a, b) => a[0] - b[0])[0][1]; }
  _setzeSpiel(s, q) {
    const G = (s.G = pruefeSpiel(q.g)), m = s.mitte, o = s.o; if (G.feld.r > m.R - 3.5) G.feld.r = Math.max(8.5, m.R - 3.5); let w = Math.atan2(o.x - m.x, o.z - m.z), l = rand(G.feld, w) + 2.2; s.q = q; s.x = m.x + Math.sin(w) * l; s.z = m.z + Math.cos(w) * l; s.y = this.place.h(s.x, s.z); s.ton = this._farbton(o.x, o.z); s.farbe = farbsatz(s.ton).licht; s.stufe = 'da'; s.da = true;
  }

  // ───────────────────────────────────────────────────────────── Ringflug und Tauchen ──

  /** Das Gelände um den Ort wird einmal abgetastet und geht ins Werk; dort werden viele Bahnen entworfen und abgeflogen */
  _ringe(s) {
    const o = s.o; if (!s.G) { s.G = new Raster(o.x, o.z, 176, 7); s.it = s.G.fuelle(this.place.h); } let r; for (let i = 0; i < 3; i++) { r = s.it.next(); if (r.done) break; } if (!r.done) return; s.stufe = 'werk'; const O = this.merk.kennt(s.k), hart = [[o.x, o.z, o.R * 0.16 + 4, this.place.h(o.x, o.z) + o.R * 0.55 + 8]], m = { seed: s.nr, x: o.x, z: o.z, R: o.R, meer: this.place.snap.land.sea || 0, hart };       // Das Wahrzeichen in der Mitte wird immer gleich geschätzt: Aus derselben Startzahl muss dieselbe Bahn werden
    this.werk.frag({ art: 'ringe', ...m, G: { x: o.x, z: o.z, halb: 176, d: 7, H: s.G.H }, saat: O?.saat || 0, versuche: 60 }).then((q) => { if (this.S.get(s.k) !== s) return; if (!q?.saat) { s.stufe = 'nein'; return; } s.saat = q.saat; s.note = q.note; const G = s.G, h = (x, z) => G.h(x, z); s.bahn = entwirf({ ...m, seed: q.saat, h }); if (!s.bahn) { s.stufe = 'nein'; return; } const st = s.bahn.start; let x = st.x, z = st.z; for (let l = 0; l < 60 && (this.place.flora.dorf.zu?.(x, z, 1.5) || this.place.h(x, z) < m.meer + 0.6); l += 4) { x = st.x + Math.sin(st.psi + 1.6) * l; z = st.z - Math.cos(st.psi + 1.6) * l; } s.x = x; s.z = z; s.y = this.place.h(x, z); if (s.y < m.meer + 0.3) { s.stufe = 'nein'; return; } s.ton = this._farbton(o.x, o.z); s.farbe = farbsatz(s.ton).licht; s.stufe = 'da'; s.da = true; });
  }
  _karteRing(s) {
    const O = this.merk.kennt(s.k), n = s.bahn.ringe.length, pz = Math.round(s.bahn.ringe.reduce((a, r) => a + r.y, 0)); if (O?.geist && Math.abs((O.pz || 0) - pz) > 5) { delete O.geist; O.best = 0; } s.pz = pz; s.name = this._ringname(s); let geist = O?.geist, von = 'du', gz = O?.best || 0; if (!geist?.length) { const q = this._vorflug(s); geist = q.L; von = 'genesis'; gz = q.zeit; } s.geist = geist; s.geistVon = von; this._male = []; this.rahmen.start({ kicker: t('mgRing'), name: s.name, regel: t('mgRingRegel'), zusatz: `${fuell('mgRingWeg', n, Math.round(s.bahn.lang))}. ${von === 'du' ? t('mgRingDu') : fuell('mgRingGenesis', zeit(gz, 1))}`, gegner: [], werte: O?.mal ? [['uhr', t('mgBest'), `${zeit(O.best, 1)} s`]] : [], ja: () => this._starteFlug(s), nein: () => this.karteZu() });
  }
  /** GENESIS fliegt die Bahn einmal vor, nicht zu gut */
  _vorflug(s) { const B = s.bahn, F = new Flieger(), P = new Lotse(0.42, s.nr), st = B.start, S = new Schreiber(st.x, st.y, st.z), dt = 1 / 30, h = this.place.h, meer = this.place.snap.land.sea || 0; F.setze(st.x, st.y, st.z, st.psi); F.v = 9; let i = 0, t = 0; while (i < B.ringe.length && t < 170) { P.denke(F, B.ringe[i], B.ringe[i + 1], dt); const x = F.x, y = F.y, z = F.z; F.schritt(dt, P.lenk, P.hoch); F.y = Math.max(F.y, Math.max(h(F.x, F.z), meer) + 1.6); t += dt; S.nimm(dt, F.x, F.y, F.z); const e = durchflug(B.ringe[i], x, y, z, F); if (e) { i++; if (e === 'mitte') F.schwung(0.7); } } return { L: S.L, zeit: t }; }
  _ringname(s) { const n = gross(makeName(s.nr >>> 0, 2)), de = getLanguage() === 'de', L = de ? [`Die Kette von ${n}`, `${n}-Bogen`, `Himmelsweg ${n}`, `Die Ringe von ${n}`] : [`The Chain of ${n}`, `${n} Arc`, `Skyway ${n}`, `The Rings of ${n}`]; return L[(s.nr >>> 4) % L.length]; }
  _klang(s) { return new Klang(this.app.sound, { seed: s.nr, leiter: this._leiter(), grund: 98 * 2 ** ((s.nr % 7) / 12) }); }
  _starteFlug(s) { const O = this.merk.ort(s.k); O.saat = s.saat; O.pz = s.pz;       // hat sich das Land seither verändert, gilt der alte Flug nicht mehr
    this._los(s, new Ringflug({ ...this._gemeinsam(s), bahn: s.bahn, geist: s.geist, geistVon: s.geistVon })); }
  _gemeinsam(s) { return { app: this.app, spiel: this.spiel, place: this.place, rahmen: this.rahmen, merk: this.merk, klang: this._klang(s), name: s.name, ort: s.k, farbton: s.ton, ergebnis: (E, neu) => { this._lohn = (this._lohn || 0) + neu.lohn; this.spiel.sichere?.(true); } }; }
  _los(s, spiel) { if (this.jetzt) return; this.karteZu(); spiel.fertig = () => { if (this.jetzt === spiel) this.jetzt = null; this.spiel.sichere?.(true); if (this._lohn) { const n = this._lohn; this._lohn = 0; setTimeout(() => { if (this.place) this.spiel.funke(n); }, 900); } }; this.jetzt = spiel; this.rahmen.wechsel(() => spiel.baue(), 380).catch((e) => { console.error('[terra] Spiel', e); this.abbruch(); }); }

  /** Tiefes Wasser mit einem Ufer daneben, eine Zelle je Blick in die Runde */
  _wasser(P) {
    const a = Math.floor(P.x / ZELLE), b = Math.floor(P.z / ZELLE), meer = this.place.snap.land.sea || 0; for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const k = `t${this.place.welt ? `${this.place.welt}:` : ''}${a + i},${b + j}`; if (this.S.has(k)) continue; const p = suchePlatz(a + i, b + j, this.saat, this.place.h, meer), nr = streu(`${this.saat}/${k}`); if (!p) { this.S.set(k, { k, nein: true, i: a + i, j: b + j }); return; } const L = verteile(p, 6, nr, this.place.h, meer), W = FUNDNAMEN.map((q, n) => [streu(`${nr}/${n}`), q]).sort((x, y) => x[0] - y[0]); if (L.length < 4) { this.S.set(k, { k, nein: true, i: a + i, j: b + j }); return; } L.forEach((q, n) => { q.art = W[n][1]; }); const u = p.ufer; this.S.set(k, { k, art: 'tauch', stufe: 'da', da: true, nr, platz: p, L, i: a + i, j: b + j, x: u.x, z: u.z, y: this.place.h(u.x, u.z), ton: 0.52, farbe: farbsatz(0.5).licht }); return; }
    for (const [k, s] of this.S) if (k[0] === 't' && Math.max(Math.abs(s.i - a), Math.abs(s.j - b)) > 3) this.S.delete(k);
  }
  _karteTauchen(s) { const O = this.merk.kennt(s.k), n = gross(makeName(s.nr >>> 0, 2)), meer = this.place.snap.land.sea || 0, neu = s.L.filter((q) => !this.merk.funde[q.art]).length; void neu; s.name = fuell(['mgUfer_a', 'mgUfer_b', 'mgUfer_c'][(s.nr >>> 3) % 3], n); this._male = []; this.rahmen.start({ kicker: t('mgTauch'), name: s.name, regel: t('mgTauchRegel'), zusatz: `${fuell('mgTauchInfo', s.L.length, Math.round(Math.max(...s.L.map((q) => meer - q.y))))}.`, gegner: [], werte: [...(O?.best ? [['uhr', t('mgBest'), `${zeit(O.best, 1)} s`]] : []), ['auge', t('mgSammlung'), `${FUNDNAMEN.filter((k) => this.merk.funde[k]).length} / ${FUNDNAMEN.length}`]], ja: () => this._los(s, new Tauchen({ ...this._gemeinsam(s), platz: s.platz, dinge: s.L, saat: s.nr })), nein: () => this.karteZu() }); }

  // ───────────────────────────────────────────────────────────────────── Zwölf Lichter ──

  /** Der Tisch steht dort, wo die Familie umhergeht (flora.heim). Wer sich setzt, bekommt jemanden von ihr zum Gegner, am liebsten jemand Helles aus der Nähe */
  _tisch(dt, L, nah, P) {
    const F = this.place.flora, H = F.heim, d = H ? Math.hypot(H.x - P.x, H.z - P.z) : 1e9; if (d > 240) { this._tischWeg(); return; } let T = this.tisch; if (!T) { if (d > 170 || !(F.cells[0]?.size > 20) || (this.tischT = (this.tischT ?? 2) - dt) > 0) return; this.tischT = 6; const p = this._tischplatz(H); if (!p) return; const ton = this._farbton(p.x, p.z), r = streu(`${this.saat}/tisch`), Z = Array.from({ length: 25 }, (_, i) => { const w = streu(`${r}/${i}`) % 100; return i !== 12 && w < 38 ? { seite: w < 19 ? 1 : -1, gross: 1, hoch: 0, nick: 0, hell: 0.8 } : null; }), alt = F.frei, neu = (x, z, q = 1, saum = 0) => (!saum && Math.hypot(x - p.x, z - p.z) < 4.2 + Math.min(q, 2.5) ? false : alt ? alt(x, z, q, saum) : true); F.frei = neu; lichte(F, p.x, p.z, 7); T = this.tisch = { ...p, t: new TischOben({ scene: this.app.engine.scene, ...p, farbton: ton }), Z, F, alt, neu }; }
    const l = Math.hypot(T.x - P.x, T.z - P.z); T.t.teile.mesh.visible = l < 95; if (l > 95) return; T.t.male(dt, T.Z, L); if (l < 2.9) nah.push({ x: T.x, y: T.y + 0.9, z: T.z, r: 3, was: 'mgBrettSetz', tu: () => this._setzDich() });
  }
  _tischWeg() { const T = this.tisch; if (!T) return; T.t.weg(); if (T.F.frei === T.neu) T.F.frei = T.alt; this.tisch = null; this.tischT = undefined; }
  /** Eben, trocken, nichts im Weg, und so gedreht, dass man über den anderen hinweg ins Land sieht */
  _tischplatz(H) {
    const h = this.place.h, F = this.place.flora, meer = this.place.snap.land.sea || 0; let best = null; for (let i = 0; i < 260; i++) { const w = i * 2.39996 + 0.9, l = 9 + 78 * Math.sqrt(i / 260), x = H.x + Math.sin(w) * l, z = H.z + Math.cos(w) * l, y = h(x, z); if (y < meer + 0.8 || F.dorf.zu?.(x, z, 2.6) || (F.frei && !F.frei(x, z, 1.2))) continue; let lo = y, hi = y; for (let k = 0; k < 8; k++) { const q = h(x + Math.sin(k * 0.785) * 1.25, z + Math.cos(k * 0.785) * 1.25); lo = Math.min(lo, q); hi = Math.max(hi, q); } const v = (hi - lo) * 10 + l * 0.022; if (hi - lo < 0.6 && (!best || v < best.v)) best = { x, z, y: lo * 0.35 + hi * 0.65 - 0.02, v }; } if (!best) return null;
    let yaw = 0, tief = 1e9; for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.28318, s = Math.sin(a), c = Math.cos(a), y = Math.max(h(best.x - s * 9, best.z - c * 9), h(best.x - s * 28, best.z - c * 28)); if (y < tief) { tief = y; yaw = a; } } return { x: best.x, y: best.y, z: best.z, yaw };
  }
  _setzDich() {
    const T = this.tisch, K = this.place.flora.kinds.filter((k) => k.geist && k.gang && k.full); if (!T || this.jetzt || !K.length) return; const rang = (k) => { if (k._hell === undefined) { const C = k.a.mesh?.color || [], n = Math.max(3, 3 * Math.floor(C.length / 900)); let s = 0, m = 0; for (let i = 0; i + 2 < C.length; i += n) { s += 0.3 * C[i] + 0.6 * C[i + 1] + 0.1 * C[i + 2]; m++; } k._hell = m ? s / m / 255 : 0; } return (k.at ? Math.min(60, Math.hypot(k.at.x - T.x, k.at.z - T.z)) : 60) * 0.01 - k._hell; }, kind = K.sort((a, b) => rang(a) - rang(b))[0], R = (this.runde ||= new Brettrunde({ merk: this.merk, werk: this.werk, wer: 'geist', sichere: () => this.spiel.sichere?.() })); this.app.sound?.unlock?.(); this._male = []; R.karte(this.rahmen, { name: kind.a.name, bild: this._portraet(kind), farbe: 'rgb(190 214 255)', zusatz: t('mgBrettVonO'), ja: () => { this.karteZu(); const s = { nr: T.x | 0 }, G = new Brettgeist({ app: this.app, spiel: this.spiel, tisch: T.t, kind }), B = new Brettspiel({ app: this.app, spiel: this.spiel, rahmen: this.rahmen, merk: this.merk, klang: this._klang(s), tisch: T.t, gegner: G, denker: R.denker, B: R.B, name: t('mgBrettName'), place: this.place, h: this.place.h, lerne: (m) => R.uebe(60, m), fertig: (E) => { if (this.jetzt === B) this.jetzt = null; G.weg(); this.spiel.sichere?.(true); if (E.neu?.lohn) setTimeout(() => { if (this.place) this.spiel.funke(E.neu.lohn); }, 900); } }); this.jetzt = B; this.rahmen.wechsel(() => B.beginne(), 380).catch((e) => { console.error('[terra] Brett', e); this.abbruch(); }); }, nein: () => this.karteZu() });
  }

  /** Wer spielt mit? Die Leute des Ortes, zuerst die, die man schon kennt */
  _mitspieler(s, n) {
    if (!n) return []; const L = this.spiel.leben?.leute || [], O = new Map(this.place.orte.alle.map((o) => [o.id, o])), K = this._gestalten(); if (!K.length) return null; const C = L.filter((p) => !p.klein && !p.weg && !p.stumm && !p._bau && !p._folgt && O.has(p.o)).map((p) => ({ p, v: (p.o === s.o.id ? 0 : 400 + Math.hypot(O.get(p.o).x - s.o.x, O.get(p.o).z - s.o.z)) - (this.merk.wer(p.i) ? 60 : 0) + ((p.a >>> 3) % 120) })).sort((a, b) => a.v - b.v).slice(0, n); if (C.length < n) return null;
    const eigen = this._eigenerTon(), toene = [eigen]; return C.map(({ p }) => { let ton = ((p.a * 0.61803) % 1 + 1) % 1; for (let k = 0; k < 14 && toene.some((x) => Math.abs(winkel((x - ton) * 6.2832)) < 0.9); k++) ton = (ton + 0.137) % 1; toene.push(ton); return { p, kind: K[p.a % K.length], ton, stil: stilVon(p.z), farbe: farbsatz(ton).licht }; });
  }

  _karteSpiel(s) {
    const l = getLanguage(), G = s.G, feld = (s.feld = this._mitspieler(s, G.gegner.n)); if (!feld) return; const M = this.merk, O = M.kennt(s.k), q = s.q, min = G.ziel.art === 'zuerst' || G.ziel.art === 'quote'; this._male = []; const css = (c) => `rgb(${c.slice(0, 3).map((x) => Math.round(255 * Math.min(1, x) ** 0.4545)).join(' ')})`, eigen = gross(makeName(streu(`${s.nr}/${O?.fassung || 0}`), 2)), m = q.m || {}, zahl = (x) => Math.round(10 * (x || 0)); s.name = spielname(G, l);
    this.rahmen.start({ kicker: t('mgErfunden'), name: s.name, regel: spielregel(G, l), tipps: spielhinweise(G, l, feld[0]?.p.n), zusatz: [fuell('mgNennt', eigen), O?.fassung ? fuell('mgFassungN', O.fassung + 1) : fuell('mgErfundenAls', q.nr || 1, Math.max(1, (q.p || 40) - 1)), fuell('mgPruef', zahl(m.K), zahl(m.A))].join(' '), gegnerTitel: t(!feld.length ? 'mgAllein' : G.gegner.art === 'jaeger' ? 'mgJagt' : 'mgMit'),
      gegner: feld.map((f) => { const [k, ...a] = M.bemerkung(f.p.i, f.p.z); return { bild: this._portraet(f.kind), name: f.p.n, stil: t(`mgStil_${f.stil}`), text: fuell(k === 'mgM_neu' ? 'mgM_neuS' : k, ...a), farbe: css(f.farbe) }; }), werte: O?.mal ? [...(O.best ? [['uhr', t(min ? 'mgBest' : 'mgBestWert'), min ? `${zeit(O.best, 1)} s` : String(Math.round(O.best))]] : []), ['pokal', t('mgSiege'), `${O.siege} / ${O.mal}`]] : [], ja: () => this._starteSpiel(s), nein: () => this.karteZu() });
  }
  _starteSpiel(s) {
    if (this.jetzt) return; this.karteZu(); const spiel = new Erfunden({ app: this.app, spiel: this.spiel, place: this.place, rahmen: this.rahmen, merk: this.merk, klang: new Klang(this.app.sound, { seed: s.nr, leiter: this._leiter(), grund: 98 * 2 ** ((s.nr % 7) / 12) }), G: s.G, name: s.name, ort: s.k, mitte: { x: s.mitte.x, z: s.mitte.z }, feld: s.feld, farbe: farbsatz(this._eigenerTon()).licht, farbton: s.ton,
      ergebnis: (E, neu) => { this._gemerktSpiel(E, neu); if (E.sieg === 1 && this.merk.kennt(s.k).siege % 2 === 0) { neu.fassung = true; s.weiter = true; } }, fertig: () => { if (this.jetzt === spiel) this.jetzt = null; this.spiel.sichere?.(true); if (s.weiter) this._weiter(s); if (this._lohn) { const n = this._lohn; this._lohn = 0; setTimeout(() => { if (this.place) this.spiel.funke(n); }, 900); } } }); this.jetzt = spiel; this.rahmen.wechsel(() => spiel.baue(), 380).catch((e) => { console.error('[terra] Spiel', e); this.abbruch(); });
  }
  /** GENESIS hat zugesehen: Wer ein Spiel zweimal gewonnen hat, findet dort beim nächsten Mal eine neue Fassung davon */
  _weiter(s) {
    s.weiter = false; s.stufe = 'werk'; s.da = false; const alt = s.G, O = this.merk.ort(s.k), n = (O.fassung || 0) + 1; this.werk.frag({ art: 'erfinde', seed: streu(`${s.nr}/${n}`), gegen: this._alleSpiele().map(merkmale), ahnen: [alt], nah: true, soll: alt.dinge[0].k === 'meiden' ? null : alt.dinge[0].k, mind: 30, versuche: 90, vor: true }).then((q) => { if (this.S.get(s.k) !== s) return; if (q?.spiel) { O.fassung = n; O.best = 0; O.spiel = { g: q.spiel, m: q.mass, n: q.note, p: q.probiert, nr: O.spiel?.nr || 1 }; } this._setzeSpiel(s, O.spiel); this.spiel.sichere?.(); });
  }
  _gemerktSpiel(E, neu) { this._lohn = (this._lohn || 0) + neu.lohn; const L = this.spiel.leben; if (L?.person) for (const q of E.leute) { const w = L.person(q.i); if (w) { w.k = Math.max(w.k || 0, 1); w.s = klemm((w.s || 0) + (q.vorn ? 0.15 : 0.06), -1, 1); } } this.spiel.sichere?.(true); }

  /** Leitfarbe einer Gegend: die des nächsten Ortes */
  _farbton(x, z) { let b = null, bd = 1e9; for (const o of this.place.orte.alle) { const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; b = o; } } if (!b) return 0.55; const g = genre(b.genre); return (b.farbe?.[0] ?? g.h?.[0] ?? 0.55) % 1; }

  /** Wer fährt mit? Die Nachbarn: Bewohner der nächsten Orte, am liebsten welche, die man schon kennt */
  _fahrer(s) {
    const L = this.spiel.leben?.leute || [], O = new Map(this.place.orte.alle.map((o) => [o.id, o])), K = this._gestalten(), C = L.filter((p) => !p.klein && !p.weg && !p.stumm && O.has(p.o)).map((p) => { const o = O.get(p.o), w = this.merk.wer(p.i); return { p, v: Math.hypot(o.x - s.d.x, o.z - s.d.z) - (w ? 260 + 40 * Math.min(6, w.m) : 0) + ((p.a >>> 2) % 240) }; }).sort((a, b) => a.v - b.v).slice(0, 5), arten = {}, toene = [this._eigenerTon()]; if (C.length < 5 || !K.length) return null;
    return C.map(({ p }) => { let art = gefaehrtFuer(p.z, p.a); if ((arten[art] || 0) >= 2) art = ARTNAMEN.find((x) => !arten[x]) || art; arten[art] = (arten[art] || 0) + 1; let ton = ((p.a * 0.61803) % 1 + 1) % 1; for (let k = 0; k < 12 && toene.some((x) => Math.abs(winkel((x - ton) * 6.2832)) < 0.62); k++) ton = (ton + 0.137) % 1; toene.push(ton); return { p, kind: K[p.a % K.length], art, ton, stil: stilVon(p.z) }; });
  }
  _gestalten() { return this.place.flora.kinds.filter((k) => k.a.dom === 'mensch' && !k.geist && k.gang); }
  /** Farbton des eigenen Gefährts: wie die Krake leuchtet */
  _eigenerTon() { const c = this.app.avatars.krake?.plan?.haut?.licht || [0.2, 0.8, 0.9], m = Math.max(...c), n = Math.min(...c), d = m - n; if (d < 0.02) return 0.55; const h = m === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : m === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; return (h / 6 + 0.07) % 1; }

  /** Das kleine Zeichen am Weg */
  _zeichen(s, L, nah, P) { const d = Math.hypot(s.x - P.x, s.z - P.z); if (d > 150) return; const a = klemm((150 - d) / 60, 0, 1), c = s.farbe, T = this.t + (s.nr % 7), y = s.y + 1.25 + 0.1 * Math.sin(T * 1.3); if (s.art === 'ring') { for (let i = 0; i < 18; i++) { const w = i * 0.349 + T * 0.5, r = 1.05; L.punkt(s.x + Math.cos(w) * r * Math.cos(T * 0.35), y + 0.85 + Math.sin(w) * r, s.z + Math.cos(w) * r * Math.sin(T * 0.35), 0.3, c, 0.85 * a); } L.punkt(s.x, y + 0.85, s.z, 2.4, c, 0.24 * a); if (d < 7) nah.push({ x: s.x, y, z: s.z, r: 5, was: 'mgZeichen', tu: () => this.oeffne(s) }); return; } if (s.art === 'tauch') for (let i = 0; i < 6; i++) { const q = (T * 0.28 + i / 6) % 1; L.punkt(s.x + 0.3 * Math.sin(i * 2.4 + T), s.y + 0.2 + q * 2.6, s.z + 0.3 * Math.cos(i * 2.4 + T), 0.16 + 0.14 * q, c, 0.8 * a * (1 - q)); } L.kristall(s.x, y, s.z, 0.62, T * 0.8, c, 0.85 * a); L.punkt(s.x, y, s.z, 2.1, c, 0.32 * a); if (d < 70) for (let i = 0; i < 5; i++) { const w = T * 0.9 + i * 1.2566; L.punkt(s.x + Math.cos(w) * 0.75, y + 0.12 * Math.sin(w * 2), s.z + Math.sin(w) * 0.75, 0.22, c, 0.8 * a); } if (d < 7) nah.push({ x: s.x, y, z: s.z, r: 5, was: 'mgZeichen', tu: () => this.oeffne(s) }); }

  // ───────────────────────────────────────────────────────────────────── Karten ──

  oeffne(s) { this.app.sound?.unlock?.(); if (s.art === 'rennen') this._karteRennen(s); else if (s.art === 'spiel') this._karteSpiel(s); else if (s.art === 'ring') this._karteRing(s); else if (s.art === 'tauch') this._karteTauchen(s); }
  karteZu() { if (this.rahmen?.offen) this.rahmen.zu(); this._male = null; }
  /** Ein Bild je Bild zeichnen: Porträts und Gefährte entstehen nacheinander, damit nichts stockt */
  _malen() { const f = this._male?.shift(); if (f) try { f(); } catch (e) { console.info('[terra] Bild:', e.message); } }
  _leinwand(b, h) { const c = document.createElement('canvas'); c.width = b; c.height = h; c.setAttribute('aria-hidden', 'true'); return c; }
  _bild(c, M, v, licht = 1.35) { const W = c.width, H = c.height, R = (this.zr ||= new Map()).get(W * 1000 + H) || new Zeichner(W, H); this.zr.set(W * 1000 + H, R); R.clear().mesh(M, v); const img = new ImageData(W, H), D = img.data; for (let i = 0; i < W * H; i++) { if (R.z[i] < -1e8) continue; const l = 0.42 + 0.7 * Math.max(0, Math.abs(-0.4 * R.n[i * 3] + 0.7 * R.n[i * 3 + 1] + 0.55 * R.n[i * 3 + 2])); for (let e = 0; e < 3; e++) D[i * 4 + e] = 255 * Math.min(1, R.c[i * 3 + e] * l * licht) ** 0.4545; D[i * 4 + 3] = 255; } c.getContext('2d').putImageData(img, 0, 0); }
  /** Kopf und Schultern eines Bewohners */
  _portraet(kind, S = 92) { const c = this._leinwand(S, S), a = kind.a; (this._male ||= []).push(() => { const k = S / (a.height * 0.46); this._bild(c, a.mesh, { az: 0.45, tilt: 0.05, scale: k, x: S / 2, y: S * 1.02 + a.height * 0.55 * k, cs: 255 }, 1.9); }); return c; }
  _gefaehrt(art, ton, S = 128) { const c = this._leinwand(S, S * 0.94); (this._male ||= []).push(() => this._bild(c, bildnetz(Form, art, farbsatz(ton)), { az: 0.72, tilt: 0.3, scale: S / 3.1, x: S * 0.5, y: S * (art === 'qualle' ? 0.86 : 0.74), cs: 1 }, 1.3)); return c; }

  _karteRennen(s) {
    const feld = (s.feld = this._fahrer(s)); if (!feld) return; const M = this.merk, O = M.kennt(s.k), B = s.bahn, eigen = this._eigenerTon(); this._male = []; const css = (h) => { const c = farbsatz(h).licht; return `rgb(${c.slice(0, 3).map((x) => Math.round(255 * Math.min(1, x) ** 0.4545)).join(' ')})`; };
    this.rahmen.start({ kicker: t('mgKart'), name: s.name, regel: t('mgKartRegel'), zusatz: `${fuell(B.schanzen.length ? 'mgStreckeS' : 'mgStrecke', Math.round(B.lang), B.kurven.length)}. ${B.mass?.probiert ? `${fuell('mgProbe', B.mass.probiert)}.` : ''}`,
      wahl: { titel: t('mgGefaehrt'), aktiv: M.art, tu: (id) => { M.art = id; }, liste: ARTNAMEN.map((id) => ({ id, name: t(`mgArt_${id}`), info: t(`mgArt_${id}_i`), bild: this._gefaehrt(id, eigen) })) },
      gegner: feld.map((f) => { const [k, ...a] = M.bemerkung(f.p.i, f.p.z); return { bild: this._portraet(f.kind), name: f.p.n, stil: t(`mgStil_${f.stil}`), text: fuell(k, ...a), farbe: css(f.ton) }; }), werte: O?.mal ? [['uhr', t('mgBest'), zeit(O.best)], ['uhr', t('mgBestRunde'), zeit(O.runde)], ['pokal', t('mgSiege'), `${O.siege} / ${O.mal}`]] : [], ja: () => this._starteRennen(s), nein: () => this.karteZu() });
  }
  _leiter() { const o = this.place.orte.wo(this.app.player.pos.x, this.app.player.pos.z)?.o || this.place.orte.alle[0], g = o && genre(o.genre); return g?.klang?.[3] || [0, 3, 5, 7, 10]; }
  _starteRennen(s) {
    if (this.jetzt) return; this.karteZu(); const pl = this.place, O = this.merk.ort(s.k); O.saat = s.saat; const spiel = new Kartrennen({ app: this.app, spiel: this.spiel, place: pl, rahmen: this.rahmen, merk: this.merk, klang: new Klang(this.app.sound, { seed: s.nr, leiter: this._leiter(), grund: 98 * 2 ** ((s.nr % 7) / 12) }), bahn: s.bahn, name: s.name, ort: s.k, feld: s.feld, art: this.merk.art, ton: this._eigenerTon(), farbton: s.ton,
      ergebnis: (E, neu) => this._gemerkt(E, neu), fertig: () => { if (this.jetzt === spiel) this.jetzt = null; this.spiel.sichere?.(true); if (this._lohn) { const n = this._lohn; this._lohn = 0; setTimeout(() => { if (this.place) this.spiel.funke(n); }, 900); } } }); this.jetzt = spiel; this.rahmen.wechsel(() => spiel.baue(), 380).catch((e) => { console.error('[terra] Rennen', e); this.abbruch(); });
  }
  /** Was von einem Rennen bleibt: Funken, Beziehungen unter den Bewohnern, eine Zeile in der Chronik */
  _gemerkt(E, neu) { this._lohn = (this._lohn || 0) + neu.lohn; const L = this.spiel.leben; if (L?.person) { const p = (i) => L.person(i); if (E.streit) { const [a, b] = E.streit.map(p); if (a && b) L._mag?.(a, b, -0.25); } if (E.freunde) { const [a, b] = E.freunde.map(p); if (a && b) L._mag?.(a, b, 0.2); } for (const q of E.leute) { const w = p(q.i); if (w) { w.k = Math.max(w.k || 0, 1); w.s = klemm((w.s || 0) + (q.platz <= 3 ? 0.15 : 0.03) - 0.05 * q.rammVonDir, -1, 1); } } } this.spiel.sichere?.(true); }
}
