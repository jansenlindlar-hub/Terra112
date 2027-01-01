// Zwischen oben und unten: die Schächte, der Abstieg, die Gefallen und die Frage, auf wessen Seite man steht.
//
// Zwei Werte merken sich, was man tut: gut (wie sehr einem die Bewohner trauen) und nah (wie sehr einen die da unten als
// einen der Ihren ansehen). Beide kann man nicht zugleich hoch halten. Kein Weg ist der richtige; jeder verändert die Welt,
// die Leute und am Ende auch die eigene Haut.

import { t, getLanguage } from '../../../ui/i18n.js';
import { sag } from '../geschichten.js';
import { OwnPlace } from '../place.js';
import { GEFALLEN, Unterwelt, schacht } from './index.js';
import { Nacht } from './nacht.js';
import { vorrat, vorratWeg, vorholen } from './vorrat.js';
import { flaechenstapelDa } from '../bauhuette/flaechenstapel.js';
import { pruefeHaus } from './haus.js';
import { ANDENKEN } from '../geschichten.js';
import { Gelaende } from '../../../evolve/orte.js';
import { figur } from './figur.js';
import { Foerderkorb } from './foerderkorb.js';

const R = Math.random, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), warte = (ms) => new Promise((r) => setTimeout(r, ms)), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
/** Was man sich verdient: unten nach Nähe, oben nach Vertrauen */
export const GABEN = { nah: [[0.35, 'leise'], [0.6, 'augen'], [0.85, 'maske']], gut: [[0.35, 'laterne'], [0.6, 'amulett'], [0.85, 'waechter']] };
export const leer = () => ({ v: 1, offen: 0, kap: 0, gut: 0, nah: 0, zorn: 0, gefallen: null, getan: [], verrat: 0, gefasst: 0, ende: null, lernt: null, auf: [], mit: [], gaben: [] });
/** Prüft einen gespeicherten Stand */
export function pruefe(j) { const U = leer(); if (!j || typeof j !== 'object') return U; const n = (x, a, b) => klemm(Number(x) || 0, a, b), W = (L, m) => (Array.isArray(L) ? L.slice(-m).map((x) => String(x).replace(/[^\w-]/g, '').slice(0, 24)) : []); Object.assign(U, { offen: j.offen ? 1 : 0, fuhr: j.fuhr ? 1 : 0, kap: n(j.kap, 0, 99) | 0, gut: n(j.gut, -1, 1), nah: n(j.nah, -1, 1), zorn: n(j.zorn, 0, 1), verrat: n(j.verrat, 0, 1e4) | 0, gefasst: n(j.gefasst, 0, 1e5) | 0, ende: ['tor', 'siegel', 'rat'].includes(j.ende) ? j.ende : null, getan: W(j.getan, 60), auf: W(j.auf, 200), figur: W([j.figur || ''], 1)[0] || null, figuren: n(j.figuren, 0, 1e4) | 0, funde: W(j.funde, 40), alleFunde: j.alleFunde ? 1 : 0, schloss: Object.fromEntries(Object.entries(j.schloss && typeof j.schloss === 'object' ? j.schloss : {}).filter(([k, v]) => /^[012]\/-?\d{1,6},-?\d{1,6}$/.test(k) && Number.isInteger(v)).slice(-240).map(([k, v]) => [k, v & 15])), lied: j.lied ? 1 : 0, mit: W(j.mit, 12).map(Number).filter(Number.isInteger), gaben: W(j.gaben, 12), lernt: j.lernt && typeof j.lernt === 'object' ? j.lernt : null });
  // Häuser, die schon jemand betreten hat, bleiben, wie sie waren
  if (Array.isArray(j.haeuser)) U.haeuser = [0, 1, 2].map((e) => (Array.isArray(j.haeuser[e]) ? j.haeuser[e] : []).slice(-60).map((q) => { const g = Array.isArray(q) && Number.isInteger(q[0]) && Number.isInteger(q[1]) && q[2] && typeof q[2] === 'object' ? pruefeHaus(q[2]) : null; return g ? [q[0], q[1], g, (q[3] | 0) & 3] : null; }).filter(Boolean)); if (Array.isArray(j.betreten)) U.betreten = j.betreten.map(String).filter((x) => /^-?\d{1,6},-?\d{1,6}$/.test(x)).slice(-400); const f = j.gefallen; if (f && GEFALLEN.includes(f.art)) U.gefallen = { art: f.art, x: String(f.x || '').slice(0, 16), a: n(f.a, 0, 1e9) | 0, b: n(f.b, 0, 1e9) | 0, n: n(f.n, 0, 99) | 0, t: n(f.t, 0, 1e9) }; return U; }

/** Wo man unten war (merke), geprüft: Schacht, Welt darüber, Schicht, Stelle, Blick, wo es in dieser Schicht wieder hinaufgeht, und wie oft der Wiedereinstieg schon abbrach */
export function pruefeOrt(j) { const n = (x) => Number.isFinite(x) && Math.abs(x) < 1e6; if (!j || typeof j !== 'object' || ![j.tx, j.tz, j.x, j.z, j.b].every(n) || ![0, 1, 2].includes(j.e) || !Array.isArray(j.s) || j.s.length !== 2 || !j.s.every(n)) return undefined; return { o: String(j.o || '').replace(/[^\w-]/g, '').slice(0, 24), tx: j.tx, tz: j.tz, w: /^w\d{1,4}$/.test(j.w || '') ? j.w : null, e: j.e, x: j.x, z: j.z, b: j.b, s: [j.s[0], j.s[1]], n: klemm(j.n | 0, 0, 9) }; }
/** Die Stelle steht alle zwei Sekunden auch auf einem Zettel neben dem Spielstand: Der wird nur alle zwölf Sekunden geschrieben, und ein Absturz wartet nicht */
const ZETTEL = 'terra.tiefort', zettel = (o) => { try { if (o) localStorage.setItem(ZETTEL, JSON.stringify(o)); else localStorage.removeItem(ZETTEL); } catch { /* dann gilt der Spielstand */ } };
export function liesOrt(j) { let z = null; try { z = JSON.parse(localStorage.getItem(ZETTEL)); } catch { /* keiner da */ } return pruefeOrt(z) || pruefeOrt(j); }

export class Tiefe {
  constructor(spiel) {
    this.s = spiel; this.unten = null; this.nacht = new Nacht(this); this.angst = 0; const E = spiel.el; this.schwarz = el('div', 'un-schwarz'); this.tarn = el('button', 'un-tarn'); this.tarn.type = 'button'; this.tarn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM4 20L20 4"/></svg><span></span>'; E.append(this.tarn); document.body.append(this.schwarz);
    const an = (v) => (e) => { e.preventDefault(); if (this.unten) this.unten.knopfAn = v; this.tarn.classList.toggle('is-on', v); }; this.tarn.addEventListener('pointerdown', an(true)); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) this.tarn.addEventListener(k, an(false)); addEventListener('keydown', (e) => { if (e.code === 'KeyC' && this.unten && !e.repeat) this.unten.knopfAn = true; }); addEventListener('keyup', (e) => { if (e.code === 'KeyC' && this.unten) this.unten.knopfAn = false; });
  }
  get U() { return this.s.s.unten; }
  get ton() { return this.unten?.ton; }
  hat(g) { return this.U.gaben.includes(g); }
  sieht(x, y, z, cam) { return Unterwelt.prototype._sieht(x, y, z, cam); }
  _satz(k, V = {}) { return sag(k, V, getLanguage(), Math.floor(R() * 6)); }
  async _dunkel(an, ms = 700) { this.schwarz.style.transitionDuration = `${ms}ms`; this.schwarz.classList.toggle('is-on', an); await warte(ms + 40); }

  // ──────────────────────────────────────────────────────────────────────────────── Oben ──

  /** Jedes Bild in der Welt oben */
  oben(dt, P, L, nah, wo, dunkel) {
    const U = this.U, sp = this.s, T = sp.t; for (const o of sp.O.alle) { const s = schacht(o); if (!s) continue; const d = Math.hypot(s.x - P.x, s.z - P.z); if (d > 420) continue; if (d < 180 && !this.vorausGeholt) { this.vorausGeholt = true; vorholen(sp.app.engine.renderer).catch(() => {}); } s.y ??= sp.O.hoehe(s.x, s.z); if (o.da) s.y = sp.O.hoehe(s.x, s.z); const auf = U.auf.includes(o.id); { const k = Math.min(1, (420 - d) / 120) * Math.min(1, Math.max(0, (d - 18) / 70)), f = 0.8 + 0.2 * Math.sin(T * 1.7 + s.x); if (k > 0) { L.strahl(s.x, s.y, s.z, s.x + 1.2 * Math.sin(T * 0.13), s.y + 58, s.z, 2.6, [1, 0.2, 0.08], 0.2 * k * f, true); L.strahl(s.x, s.y, s.z, s.x, s.y + 24, s.z, 1.1, [1, 0.34, 0.14], 0.4 * k * f, true); L.punkt(s.x, s.y + 1, s.z, 7, [1, 0.25, 0.1], 0.35 * k * f); for (let i = 0; i < 6; i++) { const u = (T * 0.05 + i * 0.171) % 1; L.punkt(s.x + Math.sin(i * 2.1 + T * 0.3) * (0.5 + 2.2 * u), s.y + 2 + 30 * u, s.z + Math.cos(i * 2.7 + T * 0.23) * (0.5 + 2.2 * u), 0.5, [1, 0.45, 0.18], 0.8 * k * Math.sin(u * 3.14)); } } if (d < 74) sp.gen.sound?.dauer?.('schacht', { x: s.x, y: s.y + 1, z: s.z, v: 1 }); if (d < 190 && !U.gezeigt && !sp.redet && !sp.app.guide?.active) { U.gezeigt = 1; sp.erzaehle(t('unSchein'), 'leise'); sp.zeigOrt = { x: s.x, y: s.y + 5, z: s.z, t: 60 }; } } for (let i = 0; i < (auf ? 16 : 7); i++) { const u = (T * 0.09 + i * 0.137) % 1; L.punkt(s.x + Math.sin(i * 2.4 + T * 0.2) * 0.8 * (1 + u), s.y + 0.4 + u * (auf ? 5 : 2.6), s.z + Math.cos(i * 2.4 + T * 0.2) * 0.8 * (1 + u), 0.7, auf ? [0.5, 0.1, 0.06] : [0.2, 0.22, 0.24], 0.35 * Math.sin(u * 3.14)); } if (this.hat('laterne') || U.gut > 0.3) L.punkt(s.x + 1.7, s.y + 2.1, s.z, 1.6, [1, 0.66, 0.3], 0.6 + 0.1 * Math.sin(T * 5)); if (d < 5.5) { const f = U.gefallen; if (f?.art === 'schacht' && f.x === o.id) nah.push({ x: s.x, y: s.y + 1, z: s.z, r: 4.6, was: 'unOeffnen', tu: () => { U.auf.push(o.id); sp.leben._sag('c_schacht', { x: o.name }, o.id, 1); this.erfuellt(); } }); else nah.push({ x: s.x, y: s.y + 1, z: s.z, r: 4.4, was: 'unHinab', tu: () => this.frage(o) }); if (f?.art === 'bringen' && sp.leben) { const p = sp.leben.person(f.a); if (p?._folgt) { p._folgt = false; p.weg = 1; p.unten = 1; p.uz = sp.leben.t + 200; sp.erzaehle(this._satz('o_unten', { a: sp.leben._w(p) }), 'rede'); sp.leben._sag('c_fort', { a: sp.leben._w(p) }, p.h, 1); this.erfuellt(); } } } }
    this.nacht.frame(dt, P, L, wo, dunkel, (x, z) => sp.place.h(x, z)); if (sp.leben) this.nacht.taten(sp.leben); const f = U.gefallen; if (f && sp.leben && sp.leben.t - f.t > 60 && !f.mahn) { f.mahn = 1; U.zorn = Math.min(1, U.zorn + 0.4); }
    this._figur(P, nah); this._lied(dt, P, dunkel);
    const K = sp.app.avatars.krake, q = klemm((U.nah - Math.max(0, U.gut)) * 1.2, 0, 1); if (K?.zeichen && Math.abs((this._zq ?? -1) - q) > 0.03) { this._zq = q; K.zeichen(q); }
  }
  /** Was sie nachts hingestellt haben, steht wirklich da, bis man es nimmt */
  _figur(P, nah) {
    const U = this.U, sp = this.s, o = U.figur && sp.O.alle.find((q) => q.id === U.figur), da = o?.da && Math.hypot(o.x - P.x, o.z - P.z) < o.R + 160; if (!da) { if (this.fig) { this.fig.removeFromParent(); this.fig = null; } return; }
    if (!this.fig) { const [x, z] = Gelaende.hinaus(o, o.R * 0.24, o.R * 0.5), q = { x, z }; sp.O.schiebe(q, 0.5, sp.O.hoehe(x, z)); const m = (this.fig = figur()); m.position.set(q.x, sp.O.hoehe(q.x, q.z), q.z); sp.app.engine.scene.add(m); }
    const m = this.fig, p = m.position, d = Math.hypot(p.x - P.x, p.z - P.z); m.rotation.y += Math.atan2(Math.sin(Math.atan2(P.x - p.x, P.z - p.z) - m.rotation.y), Math.cos(Math.atan2(P.x - p.x, P.z - p.z) - m.rotation.y)) * (sp.app.engine.camera && !this.sieht(p.x, p.y + 0.3, p.z, sp.app.engine.camera) ? 1 : 0);
    if (d < 5) nah.push({ x: p.x, y: p.y + 0.4, z: p.z, r: 2.8, was: 'spNehmen', tu: () => { U.figur = null; U.figuren = (U.figuren || 0) + 1; this.fig?.removeFromParent(); this.fig = null; sp.K.akkord(98, [0, 6, 13], 0.1, 4); sp.erzaehle(this._satz('o_figur'), 'tief'); this.wert(0, 0.04); sp.funke?.(1); sp.sichere(true); } });
  }
  /** An den Schächten singt es nachts durch den Boden: eine Weise, die sich die Tiefe selbst ausgedacht hat */
  _lied(dt, P, dunkel) {
    const U = this.U, sp = this.s; if (!U.lied || dunkel < 0.6 || sp.s.aus.nacht) { this._ld = 12; return; } if ((this._ld = (this._ld ?? 12) - dt) > 0) return; const o = sp.O.alle.find((q) => { const s = schacht(q); return s && Math.hypot(s.x - P.x, s.z - P.z) < 48; }); if (!o) { this._ld = 3; return; } this._ld = 26 + 30 * R();
    const W = sp.gen.evo?.unten?.weisen, L = Array.isArray(W) && W.length ? W[Math.floor(R() * W.length)] : [0, 3, 7, 12, 11, null, 8, 7]; L.forEach((v, i) => { if (v !== null) setTimeout(() => { if (sp.an && !this.unten) sp.K.ton(98 * 2 ** (v / 12), 0.05, 1.5, 0.3); }, i * 640); });
  }
  /** Zeichnet eine Gestalt der Nacht */
  zeig(g, dt, L, freund) { if (!g.figur && !g.ohne) { try { g.figur = this.s.app.avatars.wesen?.(g.art) || null; } catch { /* dann ohne */ } if (g.figur) this.s.app.engine.scene.add(g.figur.root); else g.ohne = true; } const c = freund ? [0.5, 0.85, 1] : [1, 0.86, 0.66]; if (g.figur) { g.figur.root.visible = g.a > 0.05; g.figur.root.position.set(g.x, g.y - (1 - g.a) * 2.6, g.z); g.figur.root.rotation.y = g.dir; g.figur.update(dt, { mode: g.v < 0.2 ? 'idle' : g.v < 2.8 ? 'walk' : 'run', speed: g.v, turn: 0, vertical: 0, night: 1, boden: (x, z) => this.s.place.h(x, z) }); } const H = { langbein: 3.7, lauscher: 2.2, spiegel: 2, kriecher: 1 }[g.art] || 2.2; if (!g.figur || g.d > 18) for (const s of [-1, 1]) L.punkt(g.x + Math.cos(g.dir) * 0.14 * s, g.y + H, g.z - Math.sin(g.dir) * 0.14 * s, 0.2 + (g.d || 0) * 0.004, c, 0.85 * g.a); }

  /** Vor dem ersten Abstieg: eine ehrliche Warnung */
  frage(o) {
    vorrat(this.s.app.engine.renderer, this.s.app.engine.tierId); const K = this.s, licht = () => { if (K.s.aus.blitz !== undefined) { this.hinab(o); return; } K.karte(t('unBlitz'), t('unBlitzText'), [[t('unBlitzNein'), () => { K.s.aus.blitz = 1; K.sichere(true); this.hinab(o); }], [t('unBlitzJa'), () => { K.s.aus.blitz = 0; K.sichere(true); this.hinab(o); }]]); }; if (this.U.offen) { licht(); return; } K.karte(t('un18'), t('un18Text'), [[t('un18Ja'), () => { this.U.offen = 1; K.sichere(true); licht(); }], [t('un18Sanft'), () => { this.U.offen = 1; K.s.aus.schreck = 1; K.sichere(true); licht(); }], [t('un18Nein'), () => K._redeZu()]]);
  }

  // ──────────────────────────────────────────────────────────────────── Hinab und hinauf ──

  async hinab(o, { gefasst = false, wieder = null } = {}) {
    if (this.geht) return; this.geht = true; const sp = this.s, { app, gen } = sp, z = schacht(o) || { x: o.x, z: o.z }; sp._redeZu(); sp.stimme.schlaf(); if (gefasst || wieder) await this._dunkel(true, 160); else { sp.K.ton(52, 0.3, 3, 0.05); await this._dunkel(true, 900); }
    try { const von = sp.place?.welt || null; await gen.evo?.tauche?.(true); flaechenstapelDa()?.ruhe(); /* erst Platz schaffen, dann die Bilder der Tiefe holen */ await vorrat(app.engine.renderer, app.engine.tierId); sp.raus(); const U = new Unterwelt({ app, spiel: sp, snap: gen.snap, x: wieder ? wieder.s[0] : z.x, z: wieder ? wieder.s[1] : z.z, ebene: wieder?.e || 0 }); U.tor = o; U.von = von; this.unten = gen.unten = U; sp.bauh?.hinab(U); flaechenstapelDa()?.weiter(); app.world.enterOwn(U); gen.sound?.leise?.(true); if (wieder) { const q = U.netz.feld(wieder.x, wieder.z, {}).d > 0.45 ? wieder : U.netz.nah(wieder.x, wieder.z); U.ruhepause = true; this._stell(q.x, q.z, U, wieder.b); } else this._stell(U.start.x, U.start.z, U); await this._bereit(() => (gefasst || wieder ? U.ready : !!U.bau.st?.ding)); sp.L.leer(); } catch (e) { console.error('[genesis] Unterwelt', e); this.geht = false; await this.hinauf(o); return; }
    this._hud(); this.bekannt = true; if (gefasst) { await warte(900); this.geht = false; this._gefangen(); return; }
    if (wieder) { const U = this.unten; U.bau.waerme?.(); await this._dunkel(false, 1300); this.geht = false; sp.titelText(t('unWelt'), t(`unEbene${wieder.e}`)); sp.sichere(true); setTimeout(() => { if (this.unten !== U) return; if (!U.spiele?.laeuft) U.ruhepause = false; }, 9000); setTimeout(() => { if (this.unten !== U || !sp.s.tiefort) return; this.ort({ ...sp.s.tiefort, n: 0 }); sp.sichere(true); }, 25000); return; } { const U = this.unten; let F = null; try { F = U.fahrt = new Foerderkorb(U, { lang: !this.U.fuhr, still: !!sp.s.aus.schreck }); if (!this.U.fuhr) { this.U.fuhr = 1; sp.sichere(true); /* bricht die lange erste Fahrt ab, ist die nächste die kurze */ } } catch (e) { console.info('[genesis] Förderkorb', e?.message || e); await this._bereit(() => U.ready); } U.bau.waerme?.(); await this._dunkel(false, 1300); if (F) { await F.fertig; if (this.unten !== U) return; } } this.geht = false; sp.sichere(true); sp.titelText(t('unWelt'), t('unEbene0')); if (!this.U.kap) setTimeout(() => { if (this.unten) sp.erzaehle(t('unTipp'), 'leise'); }, 5200);
  }
  async hinauf(o) {
    if (this.geht) return; this.geht = true; const sp = this.s, { app, gen } = sp, z = schacht(o) || { x: o.x, z: o.z, a: 0 }; { const W = this.unten; if (W && !W.gefasst && !W.fehler) { try { W.fahrt?.weg(); await this._dunkel(true, 260); const F = (W.fahrt = new Foerderkorb(W, { auf: true })); await this._dunkel(false, 420); await F.fertig; this.schwarz.classList.add('ist-hell'); } catch (e) { console.info('[genesis] Förderkorb', e?.message || e); } } } await this._dunkel(true, 800); if (sp.stimme.klein) sp.stimme.schlaf(); const U = this.U, dort = this.unten?.tor, zu = this.unten?.von && (o === dort || /^p\d/.test(o?.id || '')) ? sp.schoepf.welten.finde(this.unten.von) : null; if (U.mit.length && sp.leben) { for (const i of U.mit) { const p = sp.leben.person(i); if (p) this.zurueck(p, true); } U.mit = []; }
    if (zu) { const q = schacht(dort || o) || z, a = q.a || 0; this.unten = gen.unten = null; vorratWeg(); sp.bauh.hinauf(); await sp.schoepf.welten.hinein(zu, { still: true, wo: { x: q.x + Math.sin(a) * 5.5, z: q.z + Math.cos(a) * 5.5, be: Math.atan2(Math.sin(a), -Math.cos(a)) } }); await Promise.race([gen.place?.flaechen, warte(6000)]); gen.sound?.leise?.(false); this._hud(); await this._dunkel(false, 900); this.schwarz.classList.remove('ist-hell'); this.geht = false; gen.evo?.tauche?.(false); sp.sichere(true); return; }
    this.unten = gen.unten = null; vorratWeg(); const p = (gen.place = new OwnPlace({ engine: app.engine, snap: gen.snap })); p.eilig = true; p._start = { x: z.x + Math.sin(z.a) * 6, z: z.z + Math.cos(z.a) * 6 }; app.world.enterOwn(p); const a = z.a, x = z.x + Math.sin(a) * 5.5, y = z.z + Math.cos(a) * 5.5; this._stell(x, y, p, Math.atan2(o.x - x, y - o.z)); sp.wechsel(p); await this._bereit(() => p.terrain.pending < 10 && p.flora.todo.length < 2 && (o.da || Math.hypot(o.x - x, o.z - y) > 500), 14000); await Promise.race([p.flaechen, warte(6000)]); p.eilig = false; gen.sound?.leise?.(false); this._hud(); await this._dunkel(false, 1700); this.schwarz.classList.remove('ist-hell'); this.geht = false; gen.evo?.tauche?.(false); sp.sichere(true);
    const f = U.gefallen; if (f && !f.gesagt) { f.gesagt = 1; sp.erzaehle(this.zielText(f), 'leise'); }
  }
  async schicht(e) { if (this.geht || !this.unten) return; this.geht = true; const U = this.unten, P = this.s.app.player.pos; await this._dunkel(true, 700); U.start0 = { x: P.x, z: P.z }; U.auf = null; U.fund = null; U._netz(e); U.bau.waerme?.(); this._stell(U.start.x, U.start.z, U); await this._bereit(() => U.ready); await this._dunkel(false, 1400); this.geht = false; this.s.sichere(true); this.s.titelText(t('unWelt'), t(`unEbene${e}`)); if (e === 1 && !this.U.gruss) { this.U.gruss = 1; setTimeout(() => this.unten?._tief(this._satz('e_gruss'), { leise: false, v: 1.2 }), 7000); this.s.erzaehle(this._satz('e_gruss'), 'rede'); } }
  ort(o) { this.s.s.tiefort = o; zettel(o); }
  /** Wo man unten gerade ist, kommt in den Spielstand (spiel.js, sichere). In der Lore und im Korb gilt, wo man eingestiegen ist. Eine Höhle unter einer anderen Welt merkt sich ihren Eingang selbst */
  merke() {
    const sp = this.s, U = this.unten; if (sp.app.state !== 'world') return; if (!U) { if (this.bekannt && !this.geht && sp.s.tiefort) this.ort(undefined); return; }
    if (this.geht || U.region || !U.netz || U.gefasst || U.spiele?.laeuft || (U.fahrt && !U.fahrt.da)) return; const q = U.tor && (schacht(U.tor) || U.tor), P = sp.app.player.pos, r = (v) => Math.round(v * 10) / 10; if (!q) return;
    this.ort(pruefeOrt({ o: U.tor.id, tx: r(q.x), tz: r(q.z), w: U.von, e: U.netz.e, x: r(P.x), z: r(P.z), b: Number((sp.app.rig.bearing % 6.2832).toFixed(3)), s: [r(U.start0.x), r(U.start0.z)], n: sp.s.tiefort?.n }));
  }
  /**
   * Nach dem Start: War man zuletzt unten, weil die App abstürzte oder geschlossen wurde, geht es genau dort weiter, ohne Schacht und ohne Fahrt. Brach auch das zweimal gleich wieder ab, wird erst gefragt.
   * @returns {Promise<boolean>} ob man wieder unten ist
   */
  async wieder() {
    const sp = this.s, w = sp.s.tiefort; if (this.unten || this.geht || !sp.an || !sp.O) return false; if (!w || (w.w || null) !== (sp.place?.welt || null)) { this.bekannt = true; return false; }
    const o = sp.O.alle.find((q) => q.id === w.o && schacht(q)) || { id: w.o, x: w.tx, z: w.tz }, los = async () => { sp._redeZu(); w.n = (w.n || 0) + 1; this.ort(w); sp.sichere(true); await this.hinab(o, { wieder: w }); this.bekannt = true; return !!this.unten; }, oben = () => { sp._redeZu(); this.bekannt = true; sp.sichere(true); };
    if ((w.n || 0) >= 2) { sp.karte(t('unWieder'), t('unWiederText'), [[t('unWiederJa'), los], [t('unWiederNein'), oben]]); return false; } return los();
  }
  _stell(x, z, own, kurs = null) { const { app } = this.s; let b = kurs; if (b === null) { const N = own.netz, k = N?.nah(x, z), w = k && N.nachbarn(k)[0]; b = w ? Math.atan2(w[1].x - x, z - w[1].z) : 0; } app.player.spawn(x, z, own.h(x, z), b, 'walk'); app.rig.snap(app.player); app.rig.bearing = b; app.rig.pitch = 0.1; }
  async _bereit(ok, max = 12000) { const t0 = performance.now(); while (performance.now() - t0 < max && !ok()) await warte(120); }
  _hud() { const an = !!this.unten && !this.unten.ruhig; this.tarn.classList.toggle('is-da', an); this.tarn.lastChild.textContent = t('unTarnen'); }

  /** Jedes Bild unter der Erde */
  frame(dt) { const sp = this.s, L = sp.L, nah = []; sp.t += dt; if ((this._mT = (this._mT || 0) + dt) > 2) { this._mT = 0; this.merke(); } L.leer(); this.unten.frame(dt, L, nah); this._gefangene(L, nah); sp.schoepf?.frame(dt, L, nah); sp.greifen(nah); if (sp.leben) { sp._uhr = (sp._uhr || 0) + dt; if (sp._uhr > 1) { sp.leben.weiter(sp._uhr / 45); sp._uhr = 0; sp.sichere(); } } L.zeig(sp.app.engine.camera); }
  /** Wer verschwunden ist, sitzt hier unten irgendwo im Dunkeln */
  _gefangene(L, nah) { const U = this.unten, le = this.s.leben, P = this.s.app.player.pos; if (!le || U.ruhig || U.netz.e > 1) return; const M = le.leute.filter((p) => p.unten === 1 && !this.U.mit.includes(p.i)).slice(0, 3); M.forEach((p, i) => { let q = p._u; if (!q || Math.hypot(q.x - P.x, q.z - P.z) > 320 || q.e !== U.netz.e) { const a = i * 2.1 + p.i, k = U.netz.nah(P.x + Math.sin(a) * 130, P.z + Math.cos(a) * 130, 'kammer'); if (!k) return; const s = { x: k.x - 1.8, z: k.z + 1 }; U.netz.schieb(s, 1); q = p._u = { ...s, y: U.netz.boden(s.x, s.z), e: U.netz.e }; } const d = Math.hypot(q.x - P.x, q.z - P.z); if (d > 60) return; L.punkt(q.x, q.y + 1.2, q.z, 0.9, [0.8, 0.85, 1], 0.25 + 0.08 * Math.sin(U.t * 1.7)); if (d < 22 && !p._rief) { p._rief = true; const l = getLanguage(); this.s.stimme.sprich(sag('r_hier', {}, l, p.i), this.s.stimme.profil(p, l, { laune: 'traurig' }), { wo: () => [q.x, q.y + 1.2, q.z], v: 1, hall: 0.8, wer: `u${p.i}`, leicht: true }); } if (d < 4) nah.push({ x: q.x, y: q.y + 1, z: q.z, r: 3.6, was: 'unMit', tu: () => { this.U.mit.push(p.i); this.wert(0.12, -0.08); this.s.erzaehle(sag('r_mit', { a: le._w(p) }, getLanguage()), 'rede'); } }); }); }
  /** Jemand kommt wieder nach oben. mit: Man hat ihn heimgebracht */
  zurueck(p, mit = false) { const le = this.s.leben; p.weg = 0; p.unten = 2; p.o = p.h; p._u = null; p.s = mit ? 0.6 : -0.2; if (!mit) { p.z[4] = klemm(p.z[4] + 0.3, 0, 1); p.z[3] = klemm(p.z[3] - 0.2, 0, 1); } else p.dank = 1; le._sag('c_zurueck', { a: le._w(p) }, p.h, 1); }

  // ───────────────────────────────────────────────────────────── Gefasst, Bitten, Verrat ──

  /** Etwas hat einen erwischt: kein Tod, nur Dunkelheit – und dann eine Stimme */
  async gefasst(U) { if (this.geht) return; this.geht = true; const sp = this.s; this.U.gefasst++; if (this.hat('amulett') && (this.amT || -999) < sp.t - 600) { this.amT = sp.t; U.gefasst = false; for (const j of U.jaeger) j.setz('flieht'); U.ton.schlag(1); sp.erzaehle(t('unAmulett'), 'leise'); this.geht = false; return; } U.ruhepause = true; U.ton.schluss(); sp.stimme.still(); await this._dunkel(true, 110); for (const j of U.jaeger) j.weg_ = true; const P = sp.app.player.pos, k = U.netz.nah(P.x + (R() < 0.5 ? 1 : -1) * 150, P.z + (R() - 0.5) * 200, 'kammer') || U.netz.nah(P.x, P.z); this._stell(k.x, k.z, U); await warte(2600); this.geht = false; this._gefangen(); }
  /** Nachts oben geholt */
  geholt() { this.U.gefasst++; const P = this.s.app.player.pos, O = this.s.O.alle.map((o) => [schacht(o), o]).filter((x) => x[0]).sort((a, b) => Math.hypot(a[0].x - P.x, a[0].z - P.z) - Math.hypot(b[0].x - P.x, b[0].z - P.z)); if (O.length) this.hinab(O[0][1], { gefasst: true }); }
  async _gefangen() {
    const sp = this.s, U = this.unten; if (!U) return; U.gefasst = false; U.ruhepause = true; U.jaeger = U.jaeger.filter((j) => !j.weg_); this._dunkel(false, 2600); U._tief(this._satz('e_gefangen'), { leise: false, v: 1.3 }); const wieder = () => { U.ruhepause = false; }; if (this.U.gefallen) { sp.karte(t('unErster'), `${this._satz('e_gefangen')} ${this.zielText(this.U.gefallen)}.`, [[sag('w_tun', {}, getLanguage()), () => this._geh(U)], [sag('w_nie', {}, getLanguage()), () => { this.U.gefallen = null; this._lauf(U); }]], true); return; }
    const f = this._bitte(); if (!f) { wieder(); sp.karte(t('unErster'), this._satz('e_lauf'), [[t('spWeiter'), () => { sp._redeZu(); this._lauf(U); }]], true); return; } const text = sag(`g_${f.art}`, this.worte(f), getLanguage()); setTimeout(() => { if (this.unten === U) U._tief(text, { leise: false, v: 1.3 }); }, 4600);
    sp.karte(t('unErster'), `${this._satz('e_gefangen')} … ${text}`, [[sag('w_tun', {}, getLanguage()), () => { f.t = sp.leben.t; this.U.gefallen = f; this._geh(U); }], [sag('w_nie', {}, getLanguage()), () => this._lauf(U)]], true);
  }
  async _geh(U) { this.s._redeZu(); U._tief(this._satz('e_geh'), { leise: false, v: 1.2 }); await warte(3400); this.hinauf(U.tor || this.s.gen.snap.orte[0]); }
  _lauf(U) { this.s._redeZu(); this.U.zorn = Math.min(1, this.U.zorn + 0.25); this.wert(0.05, -0.05); U._tief(this._satz('e_lauf'), { leise: false, v: 1.3 }); setTimeout(() => { U.ruhepause = false; U.schick(null, true); if (this.U.gefasst > 3) U.schick(null, true); }, 5200); const k = U.netz.nah(U.start0.x, U.start0.z); U.spur = { x: k.x, z: k.z }; this.s.erzaehle(t('unLauf'), 'leise'); }
  /** Worum bittet der Erste? Nur, was es oben wirklich gibt */
  _bitte() {
    const sp = this.s, le = sp.leben, O = sp.gen.snap.orte, L = []; if (!le) return null; const wach = O.filter((o) => sp.s.wach[o.id]), M = le.leute.filter((p) => !p.weg && !p.klein && !p.stummT), v = (X) => X[Math.floor(R() * X.length)], kennt = M.filter((p) => p.k > 0), p = v(kennt.length && R() < 0.7 ? kennt : M), letzt = this.U.getan[this.U.getan.length - 1];
    if (wach.length) L.push({ art: 'licht', x: v(wach).id }); if (p) { L.push({ art: 'stimme', a: p.i, x: p.o }, { art: 'ding', a: p.i, x: p.o, n: Math.floor(R() * ANDENKEN.length) }); if (this.U.getan.length > 1 || this.U.nah > 0.25) L.push({ art: 'bringen', a: p.i, x: p.o }); } const F = M.map((a) => [a, le.freunde(a).find((b) => !b.weg)]).filter((x) => x[1]), q = v(F); if (q) L.push({ art: 'luege', a: q[0].i, b: q[1].i, x: q[0].o }); const zu = O.filter((o) => schacht(o) && !this.U.auf.includes(o.id)); if (zu.length) L.push({ art: 'schacht', x: v(zu).id }); const W = L.filter((x) => x.art !== letzt); return v(W.length ? W : L) || null;
  }
  worte(f) { const le = this.s.leben, a = le?.person(f.a), b = le?.person(f.b), o = this.s.gen.snap.orte.find((q) => q.id === (a ? a.o : f.x)); const A = ANDENKEN[f.n || 0]; return { a: a && le._w(a), b: b && le._w(b), x: o?.name || { de: '…', en: '…' }, d: { de: A[0], en: A[2] }, D: { de: A[1], en: A[2] } }; }
  zielText(f) { return sag(`z_${f.art}`, this.worte(f), getLanguage()); }
  /** Wohin führt der Gefallen gerade? @returns {{ort, wer}|null} */
  ziel() { const f = this.U.gefallen, p = f && this.s.leben?.person(f.a); if (!f) return null; if (f.art === 'schacht' || f.art === 'licht') return { ort: f.x, schacht: f.art === 'schacht' }; return p ? { ort: p.o, wer: p.i } : null; }

  /** Zusätzliche Antworten im Gespräch, wenn es um diese Person geht */
  wahl(p) { const f = this.U.gefallen; if (!f || f.a !== p.i || !['stimme', 'luege', 'ding', 'bringen'].includes(f.art)) return []; const k = { stimme: 'w_stimme', luege: 'w_luege', ding: 'w_ding', bringen: 'w_komm' }[f.art], V = this.worte(f); return [[`t:${f.art}`, sag(k, V, getLanguage())], ['t:warnen', sag('w_warnen', V, getLanguage())]]; }
  /** Man tut es – oder warnt. @returns {object} was dann gesagt wird, wie bei leben.sprich() */
  tu(p, id) {
    const f = this.U.gefallen, le = this.s.leben, V = this.worte(f), aus = (k, nur = false) => ({ wer: p, k, V, v: 0, wahl: [['ende', 'w_tschuess']], f: null, still: nur }); if (id === 't:warnen') { this.U.gefallen = null; this.U.verrat++; this.U.zorn = Math.min(1, this.U.zorn + 0.45); this.wert(0.22, -0.2); p.s = klemm(p.s + 0.4, -1, 1); p.dank = 1; p.du = klemm((p.du || 0) + 0.5, -1, 1); setTimeout(() => this._ins_ohr('e_verrat'), 9000); return aus('o_warn'); }
    if (f.art === 'stimme') { p.stummT = le.t + 24 * 9; p.stumm = p.stummT; le._sag('c_stumm', { a: le._w(p) }, p.o, 1); this.erfuellt(); return aus('o_stimme', true); } if (f.art === 'luege') { const b = le.person(f.b); if (b) le._mag(p, b, -1.3); le._sag('c_streit', { a: le._w(p), b: le._w(b || p) }, p.o, 1); this.erfuellt(); return aus('o_luege'); } if (f.art === 'ding') { p.s = klemm(p.s - 0.4, -1, 1); le._sag('c_verlust', { a: le._w(p), d: V.d, D: V.D }, p.o, 1); this.erfuellt(); return aus('o_ding', true); } p._folgt = true; return aus('o_komm');
  }
  /** Das Licht eines Ortes löschen */
  loesche(o) { const sp = this.s; delete sp.s.wach[o.id]; o.auf = undefined; if (o.slot !== undefined) sp.O.uniforms.uOrtM.value[o.slot].w = 0.04; sp.leben.wach.delete(o.id); for (const p of sp.leben.an(o.id)) p.s = klemm(p.s - 0.6, -1, 1); sp.leben._sag('c_licht_aus', { x: o.name }, o.id, 1); sp.K.akkord(98, [0, 1, 6, 13], 0.12, 5); this.erfuellt(); }
  erfuellt() { const f = this.U.gefallen; if (!f) return; this.U.getan.push(f.art); this.U.gefallen = null; this.U.zorn = Math.max(0, this.U.zorn - 0.5); this.wert(f.art === 'bringen' ? -0.3 : -0.15, f.art === 'bringen' ? 0.3 : 0.2); setTimeout(() => this._ins_ohr('e_getan'), 6000); this.s.sichere(true); }
  _ins_ohr(k) { const sp = this.s; if (!sp.an || this.unten) return; const x = this._satz(k), P = sp.app.player.pos, l = getLanguage(), q = sp.stimme.profil({ a: 77, g: 1, s: 0 }, l, { fluestern: true }); sp.stimme.sprich(x, q, { wo: () => [P.x - 0.8, P.y + 1.8, P.z + 0.4], v: 1, hall: 0.5, wer: 'tief' }); sp.erzaehle(x, 'tief'); }
  /** Vertrauen verschiebt sich; ab bestimmten Werten gibt es eine Gabe */
  wert(gut, nah) { const U = this.U; U.gut = klemm(U.gut + gut, -1, 1); U.nah = klemm(U.nah + nah, -1, 1); for (const k of ['nah', 'gut']) for (const [ab, g] of GABEN[k]) if (U[k] >= ab && !U.gaben.includes(g)) { U.gaben.push(g); setTimeout(() => this.s._belohne(k === 'nah' ? 'innen' : 'freund', t(k === 'nah' ? 'unGabeNah' : 'unGabeGut'), t(`ga_${g}`), t(`ga_${g}_i`)), 1800); } }

  /** Was man oben darüber sagt */
  gerede(p) { const U = this.U; if (p?.unten === 2) return 'u_zurueck'; if (!U.offen) return 'u_vorher'; if (U.nah > U.gut + 0.25) return 'u_dir'; if (U.gut > 0.3 && R() < 0.6) return 'u_held'; return R() < 0.65 ? 'u_nacht' : 'u_vorher'; }

  // ─────────────────────────────────────────────────────────────────────── Die drei Türen ──

  tueren(W) {
    const sp = this.s, l = getLanguage(); W.ruhepause = true; W._tief(this._satz('e_wahl'), { leise: false, v: 1.3 }); const zu = () => { sp._redeZu(); W.ruhepause = false; }; sp.karte(t('unErster'), this._satz('e_wahl'), [[sag('t_tor', {}, l), () => this._ende(W, 'tor')], [sag('t_siegel', {}, l), () => this._ende(W, 'siegel')], [sag('t_rat', {}, l), () => this._rat(W)], [sag('t_warte', {}, l), zu]], true);
  }
  async _ende(W, k) { const sp = this.s, U = this.U, l = getLanguage(); U.ende = k; sp._redeZu(); const x = sag(`x_${k}`, {}, l); W._tief(x, { leise: false, v: 1.3 }); sp.erzaehle(x, 'rede'); if (k === 'tor') this.wert(-0.2, 0.5); if (k === 'siegel') { this.wert(0.4, -0.6); U.zorn = 0; } if (k === 'rat') this.wert(0.25, 0.3); sp.leben._sag(`c_ende_${k}`, {}, null, 1); if (k !== 'siegel') sp.gen.evo.wunsch?.({ a: 'horror', b: k === 'rat' ? 'stille' : 'kosmos', x: W.tor.x, z: W.tor.z }); sp.funke(3); sp.sichere(true); await warte(12000); this.hinauf(W.tor); }
  /** Die Familie stimmt wirklich ab, mit dem Willen, den jeder von ihnen hat (evolve/rat.js) */
  async _rat(W) {
    const sp = this.s, l = getLanguage(); sp._redeZu(); sp.erzaehle(sag('x_rat', {}, l), 'rede'); await warte(5200); let S = null; try { S = (await import('./abstimmung.js')).stimme(sp.gen.snap, sp.gen.evo.world.familie, this.U); } catch (e) { console.info('[genesis] Abstimmung', e?.message || e); } if (!S) { W.ruhepause = false; return; } let j = 0, n = 0; for (const g of S.L) { if (this.unten !== W) return; const x = t(g.ja ? 'unJa' : 'unNein'); if (g.ja) j += g.w; else n += g.w; sp.blaseText(`${g.name}: ${x}`, 2300); sp.stimme.sprich(x, sp.stimme.profil({ a: g.id * 97, g: g.id % 2, s: g.ja ? 0.3 : -0.3 }, l), { v: 1.1, hall: 0.9, wer: 'rat' }); sp.K.ton(g.ja ? 392 : 147, 0.09, 1.4, 0.2); await warte(2500); }
    if (j > n) this._ende(W, 'rat'); else { sp.leben._sag('c_ende_nein', {}, null, 1); sp.erzaehle(sag('c_ende_nein', {}, l), 'rede'); W._tief(this._satz('e_ohne'), { leise: true }); W.ruhepause = false; }
  }
}
export { schacht };
