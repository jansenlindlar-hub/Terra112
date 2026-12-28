// Was man unter der Erde spielen kann: In den Stollen wartet irgendwo eine Lore auf ihrem Gleis (lorenfahrt.js), und in einer Kammer sitzt jemand an einem
// Tisch und hat schon aufgestellt (brettspiel.js). Beides steht einfach da. Wer vorbeigeht, geht vorbei.
//
// Einbinden (unten/index.js): in enter() new Untenspiele({ app, spiel, unten: this, platz: spiel.platz }), in leave() dispose(), als Letztes in frame()
// frame(dt, L, nah). Wechselt die Schicht, merkt es das selbst. laeuft ist true, solange gespielt wird.

import './texte.js';
import * as THREE from '../../../../vendor/three.min.js';
import { t, getLanguage } from '../../../ui/i18n.js';
import { bildAdresse } from '../../../avatar/wesen_bild.js';
import { makeName } from '../../../evolve/library.js';
import { wurf } from '../unten/wuerfel.js';
import { streu } from './bahn.js';
import { TischUnten } from './brettbild.js';
import { DER_ERSTE, Erster, KRAUSE } from './brettgegner.js';
import { Brettrunde, Brettspiel } from './brettspiel.js';
import { RICHTUNG, satz } from './brettworte.js';
import { Gleis } from './gleis.js';
import { Klang } from './klang.js';
import { Lorenfahrt } from './lorenfahrt.js';
import { Rahmen } from './rahmen.js';
import { LATERNE, Stueck, lore, schienen } from './untenbild.js';
import { fuell } from './texte.js';

const gross = (s) => s[0].toUpperCase() + s.slice(1), NAH = 16, FERN = 96, WEG = 125;
/** In manchen Stollen steht schon eine Lore im Weg (bau.js). Dort fährt keine zweite */
export const besetzt = (g) => g.schiene && wurf(g.a.i, g.a.j, 77, 1) < 0.42;

export class Untenspiele {
  constructor({ app, spiel, unten, platz }) { Object.assign(this, { app, spiel, unten, platz }); this.merk = platz.merk; this.rahmen = platz.rahmen ||= new Rahmen(); this.t = 0; this.jetzt = null; this.reste = []; this.nr = 0; this.frieden = 0; this._neu(); }
  get laeuft() { return !!this.jetzt; }
  /** Eine andere Schicht: Was hier stand, steht dort nicht */
  _neu() { this.abbruch(); this._raeumeLore(); this._raeumeTisch(); for (const r of this.reste) this._weg(r); this.reste = []; this.netz = this.unten.netz; this.war = new Set(); this.warT = new Set(); this.sT = 1.2; }
  abbruch() { const j = this.jetzt; if (!j) return; this.jetzt = null; try { j.gehtWeg = true; j.raeume(); } catch (e) { console.error('[terra] Spiel aufräumen', e); } }
  karteZu() { if (this.rahmen.offen) this.rahmen.zu(); this.unten.ruhepause = this.ruhe0 || false; }
  dispose() { if (this.rahmen.offen) this.rahmen.zu(); this.abbruch(); this._raeumeLore(); this._raeumeTisch(); for (const r of this.reste) this._weg(r); this.reste = []; }

  frame(dt, L, nah) { { const j = this.jetzt, lore = j instanceof Lorenfahrt; this.unten?.ton?.stueck?.(lore ? 'rennen' : j ? 'unterwelt' : null, lore ? 0.45 : 0.4); }
    const { unten, app } = this, P = app.player.pos; this.t += dt; if (unten.netz !== this.netz) this._neu(); this.platz.werk.frame(); if (this.jetzt) { this.jetzt.frame(dt, L, nah); nah.length = 0; return; } this._brennt(dt, L, P); this._tisch(dt, L, nah, P); if (this.rahmen.offen) { nah.length = 0; this.platz._malen(); return; }
    // Nach einer gewonnenen Partie lässt er einen eine Weile in Ruhe. Wann sie um ist, sagt er
    if (this.frieden) { if (unten.t < this.frieden) unten.ruhepause = true; else { this.frieden = 0; unten.ruhepause = false; this.spiel.erzaehle?.(t('mgBrettAus'), 'leise'); unten.ton.schleifen?.(P.x + 3, P.y, P.z + 6, 0.6); } }
    if ((this.sT -= dt) < 0) { this.sT = 0.7; if ((this.dran = !this.dran)) this._sucheLore(P); else this._sucheTisch(P); } const W = this.wartet; if (W) { const d = Math.hypot(W.p.x - P.x, W.p.z - P.z), l = W.lampe; if (d > WEG) { this._raeumeLore(); return; } if (d < 46) { unten.bau.fest?.push(l); L.punkt(l.x, l.y, l.z, 0.55, [1, 0.6, 0.25], 0.7 + 0.1 * Math.sin(this.t * 9) * Math.sin(this.t * 5.3)); } if (d < 30 && (W.knarrt = (W.knarrt ?? 3) - dt) < 0) { W.knarrt = 9 + 8 * Math.random(); unten.ton.aechzen?.(W.p.x, W.p.y + 0.6, W.p.z, 0.7); } if (d < 3.1) nah.push({ x: W.p.x, y: W.p.y + 1, z: W.p.z, r: 3.2, was: 'mgLoreEin', tu: () => this._steigEin() }); }
  }

  // ─────────────────────────────────────────────────────────────────────── Lore ──

  /** Von wo aus geht es weit genug? Ein Knoten je Blick in die Runde, der passendste zuerst: nah genug, dass man hinfindet, weit genug, dass man sie nicht auftauchen sieht */
  _sucheLore(P) {
    const N = this.netz; if (this.wartet || N.e || !this.unten.bau.fertig) return; const m = N.nah(P.x, P.z), L = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = N.knoten(m.i + i, m.j + j), d = Math.hypot(k.x - P.x, k.z - P.z); if (d < NAH || d > FERN || k.haus || k.bau || this.war.has(k.id)) continue; L.push([Math.abs(d - 34), k]); } const k = L.sort((a, b) => a[0] - b[0])[0]?.[1]; if (!k) return; this.war.add(k.id);
    const seed = streu(`${this.netz.seed}/lore/${k.id}/${this.nr}`), G = new Gleis(N, k, seed, { meiden: besetzt }); if (!G.beginne(7)) return; const p = G.bei(1.2, {}), o = N.schnitt(p.x, p.z, {}); if (o.d < 0.95 || Math.hypot(p.x - P.x, p.z - P.z) < NAH || (Math.hypot(p.x - P.x, p.z - P.z) < 34 && N.sicht(P.x, P.z, p.x, p.z))) return; { const q = { x: p.x, y: p.y, z: p.z }; if (this.unten.bau.stoss(q, 0.7)) return; }
    const bau = this.unten.bau, M = new THREE.Matrix4(), S = new Stueck(bau, lore(0.2 + 0.5 * ((seed % 97) / 97))), g = G.bei(1.2, {}); M.compose(new THREE.Vector3(p.x, p.y + 0.166, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan(g.st), Math.PI - p.psi, 0.012, 'YXZ')), new THREE.Vector3(1, 1, 1)); S.setz(M); const l = new THREE.Vector3(...LATERNE).applyMatrix4(M), n = Math.min(G.x.length, 48), B = schienen(G, 0, n), Q = B.i.length ? new Stueck(bau, B, { schatten: false }) : null;
    this.wartet = { G, seed, p, k, wagen: S, gleise: Q, bis: n - 1, lampe: { x: l.x, y: l.y, z: l.z, r: 8, f: [1.25, 0.66, 0.27], id: 'lorewartet', w: 0.37, feuer: true } };
  }
  _raeumeLore() { const W = this.wartet; if (!W) return; W.wagen?.weg(); W.gleise?.weg(); this.wartet = null; }

  /** Ist etwas hinter einem her, gibt es keine Karte. Dann fährt man */
  _steigEin() {
    const W = this.wartet, U = this.unten; if (!W || this.jetzt) return; this.app.sound?.unlock?.(); W.name = fuell('mgLoreName', gross(makeName(W.seed, 2))); if (U._jagt || U.jaeger?.some((j) => !j.nur && (j.d ?? 99) < 16)) { this._fahre(W, true); return; }
    this.spiel.sichere?.(true); const O = this.merk.kennt('lore'), zu = () => this.karteZu(); this.ruhe0 = U.ruhepause; U.ruhepause = true; for (const j of U.jaeger || []) if (!j.nur) j.setz?.('wandert'); this.rahmen.start({ kicker: t('mgLore'), name: W.name, regel: t('mgLoreRegel'), tipps: ['mgLoreT_halt', 'mgLoreT_ab', 'mgLoreT_auf', 'mgLoreT_seit'].map((k) => t(k)), zusatz: t('mgLoreZusatz'), gegner: [], werte: O?.mal ? [['uhr', t('mgLoreBest'), `${Math.round(O.best)} m`], ['pokal', t('mgLoreFahrten'), `${O.siege} / ${O.mal}`]] : [], spielen: t('mgLoreLos'), ja: () => { zu(); this._fahre(W); }, nein: zu });
  }
  _fahre(W, flucht = false) {
    if (this.jetzt) return; const { app, spiel, unten, rahmen, merk } = this, O = merk.kennt('lore'); this.wartet = null; this.nr++; const F = new Lorenfahrt({ app, spiel, unten, rahmen, merk, klang: new Klang(app.sound, { seed: W.seed, leiter: [0, 1, 5, 7, 8], grund: 55 }), gleis: W.G, wagen: W.wagen, seed: W.seed, name: W.name, haerte: Math.min(1.1, 0.3 + 0.2 * (O?.siege || 0)), schon: { bis: W.bis, q: W.gleise }, flucht, fertig: (E) => this._nachher(E, W) }); this.jetzt = F; if (flucht) { unten.ausfall = unten.t + 0.45; F.beginne(); } else rahmen.wechsel(() => F.beginne(), 420).catch((e) => { console.error('[terra] Lore', e); this.abbruch(); });
  }
  _nachher(E, W) { this.jetzt = null; this.war.clear(); this.war.add(W.k.id); this.sT = 6; this.reste.push({ x: E.kerzen?.licht?.x ?? this.app.player.pos.x, z: E.kerzen?.licht?.z ?? this.app.player.pos.z, wagen: E.wagen, kerzen: E.kerzen }); while (this.reste.length > 3) this._weg(this.reste.shift()); this.spiel.sichere?.(true); if (E.neu?.lohn) setTimeout(() => { if (this.spiel.an) this.spiel.funke(E.neu.lohn); }, 1200); }

  // ───────────────────────────────────────────────────────────────────── Zwölf Lichter ──

  /** Er sitzt in einer Kammer, das Gesicht zu dem Gang, aus dem man kommt. Er zeigt sich erst, wenn man weiß, dass es ihn gibt */
  _sucheTisch(P) {
    const N = this.netz, U = this.unten; if (this.T || !U.bau.fertig || !(U.U.kap > 0 || U.U.gefasst > 0 || N.e > 0)) return; const m = N.nah(P.x, P.z), L = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = N.knoten(m.i + i, m.j + j), d = Math.hypot(k.x - P.x, k.z - P.z); if (k.art === 'gang' || k.haus || k.bau || k.nass || d < 24 || d > 105 || this.warT.has(k.id)) continue; L.push([Math.abs(d - 40), k]); } const k = L.sort((a, b) => a[0] - b[0])[0]?.[1]; if (!k) return; this.warT.add(k.id);
    const tor = N.nachbarn(k).map(([g, b]) => { const vor = g.a.id === k.id, q = g.P[vor ? Math.min(2, g.P.length - 1) : Math.max(0, g.P.length - 3)]; return [Math.hypot(b.x - P.x, b.z - P.z), Math.atan2(q[0] - k.x, q[1] - k.z)]; }).sort((a, b) => a[0] - b[0])[0]; if (!tor) return;
    // Wo die Treppe, eine Aufzeichnung oder ein Gefangener ist (index.js, tiefe.js), bleibt Platz
    const o = {}, belegt = [[k.x + 3, k.z, 3.4], [k.x - 1.8, k.z + 1, 2.6], ...(U.fund ? [[U.fund.x, U.fund.z, 4]] : [])]; for (const l of [0.34, 0.2, 0.5, 0]) for (const w of [0, 0.7, -0.7, 1.5, -1.5]) { const a = tor[1] + Math.PI + w, x = k.x + Math.sin(a) * k.r * l, z = k.z + Math.cos(a) * k.r * l, yaw = Math.atan2(k.x + Math.sin(tor[1]) * k.r - x, k.z + Math.cos(tor[1]) * k.r - z); if (N.feld(x, z, o).d < 2 || belegt.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) continue; const y = N.boden(x, z); let eben = true; for (let i = 0; i < 6; i++) if (Math.abs(N.boden(x + Math.cos(i * 1.047) * 1.2, z + Math.sin(i * 1.047) * 1.2) - y) > 0.16) eben = false; const q = { x, y, z }; if (!eben || U.bau.stoss(q, 1.5) || (Math.hypot(x - P.x, z - P.z) < 34 && N.sicht(P.x, P.z, x, z))) continue; const T = new TischUnten({ unten: U, x, y, z, yaw, w: (streu(k.id) % 97) / 97 }); this.T = { x, y, z, tisch: T, gegner: null, k, leer: Array(25).fill(null) }; return; }
  }
  _raeumeTisch() { const T = this.T; if (!T) return; T.tisch.weg(); T.gegner?.weg(); this.T = null; }
  _tisch(dt, L, nah, P) {
    const T = this.T, U = this.unten; if (!T) return; const d = Math.hypot(T.x - P.x, T.z - P.z); if (d > (T.fort ? 62 : WEG)) { this._raeumeTisch(); return; } if (d > 58) return; T.tisch.male(dt, T.leer, L); if (!T.gegner && !T.fort) T.gegner = new Erster({ app: this.app, unten: U, tisch: T.tisch, name: t('unErster') }); const G = T.gegner; if (!G) return; if (d < 44) G.da(dt); G.blick(d < 15 ? [P.x, P.y + 0.7, P.z] : null);
    if (d < 7.5 && !T.sprach) { T.sprach = true; const s = satz('erster', this.merk.tisch('erster').n ? 'wieder' : 'gruss', getLanguage(), { u: this.merk.tisch('erster').d?.u || 0 }, (this.w0 ||= {})); G.sprich(s); this.spiel.erzaehle?.(s, 'tief'); } if (d < 2.7) nah.push({ x: T.x, y: T.y + 1, z: T.z, r: 2.8, was: 'mgBrettSetz', tu: () => this._setzDich() });
  }
  _setzDich() {
    const T = this.T, U = this.unten; if (!T?.gegner || this.jetzt || U._jagt) return; this.app.sound?.unlock?.(); const R = (this.runde ||= new Brettrunde({ merk: this.merk, werk: this.platz.werk, wer: 'erster', sichere: () => this.spiel.sichere?.() })), zu = () => this.karteZu(); this.ruhe0 = U.ruhepause; U.ruhepause = true; R.karte(this.rahmen, { name: T.gegner.name, bild: this._antlitz(), farbe: T.gegner.farbe, zusatz: t('mgBrettVon'), ja: () => { zu(); this._spiele(T, R); }, nein: zu });
  }
  /** Sein Bild für die Karte. Es zu malen dauert einen Augenblick, darum erst, wenn die Karte steht */
  _antlitz() { if (this.bild) return this.bild; const i = new Image(); i.alt = ''; i.width = i.height = 46; this.bild = i; (this.platz._male ||= []).push(() => { i.src = bildAdresse(DER_ERSTE, KRAUSE, { breite: 46, hoehe: 46, nah: 0.78, winkel: 12, neigung: 3, schaerfe: 3 }); }); return i; }
  _spiele(T, R) {
    if (this.jetzt) return; const { app, spiel, unten, rahmen, merk } = this, B = new Brettspiel({ app, spiel, rahmen, merk, klang: new Klang(app.sound, { seed: 9, leiter: [0, 1, 5, 7, 8], grund: 73.4 }), tisch: T.tisch, gegner: T.gegner, denker: R.denker, B: R.B, name: t('mgBrettName'), unten, h: unten.h, werte: () => this._werte(), lerne: (m) => R.uebe(60, m), fertig: (E) => { this.jetzt = null; if (E.sieg === undefined) { T.gegner?.zeig(true); T.tisch.hell = 1; } else { T.gegner?.weg(); T.gegner = null; T.fort = true; T.tisch.hell = E.sieg ? 1 : 0.4; if (E.sieg) this.frieden = unten.t + 240; } spiel.sichere?.(true); if (E.neu?.lohn) setTimeout(() => { if (spiel.an) spiel.funke(E.neu.lohn); }, 1200); } }); this.jetzt = B; rahmen.wechsel(() => B.beginne(), 420).catch((e) => { console.error('[terra] Brett', e); this.abbruch(); });
  }
  /** Zahlen für das, was er verrät. Sie stimmen */
  _werte() { const U = this.unten, V = {}; try { Object.assign(V, U._werte?.()); } catch { /* ohne Zahlen schweigt er eben */ } const f = U.fund, P = this.app.player.pos; if (f) V.wo = RICHTUNG[getLanguage()]?.[Math.round((Math.atan2(f.x - P.x, P.z - f.z) / 6.28318) * 8 + 8) % 8]; return V; }

  /** Was von den Fahrten übrig ist: eine leere Lore und Kerzen, die weiterbrennen */
  _brennt(dt, L, P) { for (let i = this.reste.length - 1; i >= 0; i--) { const r = this.reste[i], d = Math.hypot(r.x - P.x, r.z - P.z); if (d > WEG) { this._weg(r); this.reste.splice(i, 1); continue; } const K = r.kerzen; if (!K?.licht || d > 42) continue; this.unten.bau.fest?.push(K.licht); K.L.forEach(([x, y, z], j) => L.punkt(x, y + 0.02, z, 0.42, [1, 0.62, 0.26], 0.5 + 0.16 * Math.sin(this.t * 7 + j * 2.1) * Math.sin(this.t * 4.3 + j))); } void dt; }
  _weg(r) { r.wagen?.weg(); r.kerzen?.K?.weg(); }
}
