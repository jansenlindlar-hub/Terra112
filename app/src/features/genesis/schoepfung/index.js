// Die Schöpfung: Was man GENESIS sagt, wird hier verstanden und in die Welt gesetzt – und was ihm selbst einfällt, auch.
//
//   Satz → verstand.js (Absichten und Gedanken) → tun.js (Handlung) → Bauhütte · wesen.js · portal.js · welten.js · wetter.js
//
// Gewöhnliche Bauwerke entwirft weiterhin der Rat der Familie (bauhuette/). Alles andere ist ein Gedanke (gedanke.js) und wird aus
// Rezepten, Teilen und gelernten Wörtern zusammengesetzt. Gespeichert werden nur Gedanken und Orte, nie Netze.
//
// Andocken wie Spielplatz und Abenteuer: betritt(place), verlasse(), raus(), frame(dt, L, nah), zustand(), lies(j).

import { neu } from '../../../infinity/schalter.js';
import './texte.js';
import { getLanguage, t } from '../../../ui/i18n.js';
import { glieder } from '../bauhuette/bauhuette.js';
import { WOERTER, halb, lebt, loese, name as dingName, pruefe } from './gedanke.js';
import { verstehe } from './verstand.js';
import { hoehe } from './absicht.js';
import { TUN, einfach, fahrbar, fuell, setze } from './tun.js';
import { Wesen } from './wesen.js';
import { Portale } from './portal.js';
import { Welten, zugVon } from './welten.js';
import { Innenwelten } from '../innenwelt/index.js';
import { Wetter } from './wetter.js';
import { Regeln } from './regeln.js';
import { Geist } from './geist.js';
import { WT } from './werkteile.js';
import { Triebwerk } from './triebwerk.js';
import { erklaere, nenne } from './erfinder.js';
import { erfinderei } from './erfinderei.js';
import { REZEPTE } from './wissen.js';
import { schacht } from '../unten/schacht.js';
import { Region } from '../region/index.js';
import { Bauer } from './bauer.js';
import { Kampf } from './kampf.js';
import { FARBEN } from './formen.js';
import { stelle } from './lage.js';
import { hole } from './wortschatz.js';
import { Bachbett } from '../region/bett.js';
import { faerbU } from '../stoff.js';
import { vereint } from './tragen.js';
import { vereintLeib } from './leibteile.js';
import { teileAn, vereintTeile } from './dingteile.js';
import { GESTALT, gestaltFuer, weiblich } from '../lebendig/liste.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), WOERTER_HOECHST = 120, l = () => (getLanguage() === 'de' ? 'de' : 'en');

const massNeu = () => neu.mass;          // Die Größe führt dann infinity/groesse.js

/** 0 Frau, 1 Mann, wie es die Stimme braucht: zuerst nach dem echten Körper, sonst nach dem Wort */
const mannOderFrau = (w) => { const R = REZEPTE[w.d.r]; if (GESTALT[w.d.r] && R?.leut) { const id = gestaltFuer(w.d, w.i); if (id) return weiblich(id) ? 0 : 1; } return R?.g === 'f' ? 0 : 1; };

/** Was im Wunsch stand und nicht gebaut wurde, sagt GENESIS dazu: unbekannte Hauptwörter und Eigenschaften, und was sie hätte weglassen sollen. Sonst nichts */
function uebrig(text, V, T) {
  const bau = T.find((a) => a.art === 'erschaffe' && a.d); if (!bau) return null; const roh = String(text).split(/[^\p{L}-]+/u).filter(Boolean), eben = (w) => w.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss'); if (bau.extra?.ohne?.length && bau.d.r && !lebt(bau.d)) { const m = /\b(?:ohne|without)\s+(?:(?:ein\p{L}*|die|den|das|jede\p{L}*|any|a|the)\s+)?(\p{L}{3,})/iu.exec(text); if (m) return fuell('schOhneNicht', m[1]); }
  const L = []; for (const f of V.fremd || []) { const w = roh.find((x, i) => eben(x) === f && f.length > 3 && ((i > 0 && /^\p{Lu}\p{Ll}/u.test(x)) || /(?:ig|lich|isch|bar|sam|haft)(?:e|en|er|es|em)?$|^(?:ge|ver|be|zer|ent)\w{3,}(?:t|en)(?:e|en|er|es|em)$/.test(f))); if (w && !L.includes(w)) L.push(w); } return L.length ? fuell('schUebrig', L.slice(0, 2).map((w) => `„${w}“`).join(l() === 'de' ? ' und ' : ' and ')) : null;
}
export class Schoepfung {
  constructor(spiel) {
    setTimeout(() => erfinderei().lade().catch(() => { /* ohne die eigenen Erfindungen geht alles andere weiter */ }), 9000); // Ihre Namen sollen in Wünschen bekannt sein, ohne dass der Start darauf wartet
    this.spiel = spiel; this.app = spiel.app; this.bauh = spiel.bauh; this.glieder = glieder; this.fuell = fuell; this.letzt = null; this.geht = false; this.gelernt = []; this.see = []; this.weg0 = null;
    this.wesen = new Wesen(this); this.portale = new Portale(this); this.welten = new Welten(this); this.wetter = new Wetter(this); this.regeln = new Regeln(this); this.geist = new Geist(this); this.trieb = new Triebwerk(this); this.region = new Region(this); this.bauer = new Bauer(this); this.innen = new Innenwelten(this); this.kampf = new Kampf(this); this.baeche = []; this.pfade = []; this.ich = {}; this.himmelFa = {}; this.naturFa = {}; this.mengen = {}; this.rueck = null; this.seit = -1e9; hole();
  }
  get unten() { return this.spiel.tiefe?.unten || null; }
  /** Der Boden unter allem: die Welt oben oder die Tiefe */
  get place() { return this.unten || this.spiel.place; }
  get welt() { return this.bauh._welt(); }
  get sound() { return this.spiel.gen.sound; }

  // ──────────────────────────────────────────────────────────────── Merken ──
  zustand() { return { v: 1, wesen: this.wesen.zustand(), welten: this.welten.zustand(), woerter: this.gelernt.map((w) => ({ n: w.n, d: w.d, selbst: w.selbst })), see: this.see, baeche: this.baeche, pfade: this.pfade, ich: this.ich, himmel: this.himmelFa, natur: this.naturFa, menge: this.mengen, heim: this.weg0, geist: this.geist?.zustand(), bauer: this.bauer?.zustand(), region: this.region.zustand() }; }
  lies(j) {
    for (const w of this.gelernt) WOERTER.delete(w.n); this.gelernt = []; this.see = []; this.baeche = []; this.pfade = []; this.ich = {}; this.himmelFa = {}; this.naturFa = {}; this.mengen = {}; this.rueck = null; const o = j && typeof j === 'object' ? j : {}, z = (x, a, b, s = 0) => { const v = Number(x); return Number.isFinite(v) ? klemm(v, a, b) : s; };
    for (const w of (Array.isArray(o.woerter) ? o.woerter : []).slice(-WOERTER_HOECHST)) if (typeof w?.n === 'string' && /^[\p{L}\d -]{2,28}$/u.test(w.n)) this.lerne(w.n, pruefe(w.d), !!w.selbst); this.welten.lies(o.welten); this.wesen.lies(o.wesen); for (const g of (Array.isArray(o.see) ? o.see : []).slice(-40)) this.see.push({ x: z(g.x, -1e6, 1e6), z: z(g.z, -1e6, 1e6), r: z(g.r, 1.2, 160, 8), tief: z(g.tief, 0.3, 40, 3), art: g.art === 'see' ? 'see' : 'teich', w: /^(o|w\d{1,5})$/.test(g.w) ? g.w : 'o' });
    for (const b of (Array.isArray(o.baeche) ? o.baeche : []).slice(-6)) if (Array.isArray(b?.P) && b.P.length > 8 && /^(o|w\d{1,5})$/.test(b.w)) this.baeche.push({ w: b.w, breit: z(b.breit, 0, 1), P: b.P.slice(0, 160).filter((q) => Array.isArray(q) && q.length >= 2 && q.every(Number.isFinite)).map((q) => [q[0], q[1]]) }); for (const b of (Array.isArray(o.pfade) ? o.pfade : []).slice(-40)) if (Array.isArray(b?.P) && b.P.length > 2 && /^(o|w\d{1,5})$/.test(b.w)) this.pfade.push({ w: b.w, P: b.P.slice(0, 400).filter((q) => Array.isArray(q) && q.length >= 2 && Number.isFinite(q[0]) && Number.isFinite(q[1])).map((q) => [q[0], q[1]]) }); if (o.ich && typeof o.ich === 'object') for (const [k, a, b] of [['schwer', 0.1, 1], ['flink', 0.5, 3], ['gross', 0.35, 5]]) if (o.ich[k] !== undefined) this.ich[k] = z(o.ich[k], a, b, 1); if (o.himmel && typeof o.himmel === 'object') for (const [k, v] of Object.entries(o.himmel)) if (/^(o|w\d{1,5})$/.test(k) && FARBEN[v]) this.himmelFa[k] = v; if (o.ich?.fort) this.ich.fort = 1; if (o.menge && typeof o.menge === 'object') for (const [k, v] of Object.entries(o.menge)) if (/^(o|w\d{1,5})$/.test(k) && v && typeof v === 'object') for (const w of ['baeume', 'blumen']) if (Number.isFinite(v[w])) (this.mengen[k] ||= {})[w] = klemm(v[w], 0, 3); if (o.natur && typeof o.natur === 'object') for (const [k, v] of Object.entries(o.natur)) if (/^(o|w\d{1,5})$/.test(k) && v && typeof v === 'object') for (const w of ['boden', 'pflanzen', 'blumen', 'wasser']) if (FARBEN[v[w]]) (this.naturFa[k] ||= {})[w] = v[w];
    this.weg0 = Array.isArray(o.heim) && o.heim.length === 2 && o.heim.every(Number.isFinite) ? { x: o.heim[0], z: o.heim[1] } : o.heim && Number.isFinite(o.heim.x) ? { x: z(o.heim.x, -1e6, 1e6), z: z(o.heim.z, -1e6, 1e6) } : null; this.geist?.lies(o.geist); this.region.lies(o.region); this.bauer?.lies(o.bauer);
  }

  // ───────────────────────────────────────────────────────── Kommen und Gehen ──
  betritt(place) { const alt = place.nachLuft; place.nachLuft = (S, dt) => { alt?.(S, dt); this.wetter.luft(S, dt); }; this.wetter.betritt(); this._seen(); this._wuensche(place); this.wesen.bord.betritt(place); this.portale.sperre = 3; setTimeout(() => { if (this.spiel.place === place) { this.bauh._stoffOben(); this.bauh._faden(); } }, 6000); }
  /** Der Schritt durch ein Tor ist geschafft. W: die Welt oder null (daheim) */
  angekommen(W, von) {
    if (W?.eigen) { W.b++; this.portale.sperre = 6; W.ankunft?.(this, von); return; } if (W?.innen) { W.b++; this.portale.sperre = 6; this.innen.angekommen(W); return; } if (W) { W.b++; const P = this.app.player.pos, be = this.app.rig.bearing, x = W.heim ? W.heim[0] : P.x - Math.sin(be) * 9, z = W.heim ? W.heim[1] : P.z + Math.cos(be) * 9; if (!this.bauh.s.L.some((b) => b.w === W.i && b.ziel?.art === 'heim')) this.portale.baue({ art: 'heim' }, { W: this.platzAn({ r: 'portal' }, x, z, Math.atan2(P.x - x, P.z - z)), v: 9 }); this.portale.sperre = 6; if (W.neu) { W.neu = 0; this._belebe(W); } } else this.portale.sperre = 6; void von; }
  /** Wo man in der ersten Welt durch das Tor ging */
  heimweg() { return this.weg0 ? { x: this.weg0.x, z: this.weg0.z } : null; }
  raus() { this.innen.raus(); this.kampf.ende(); if (!this.unten && !this.place?.welt && this.app.state === 'world') { const P = this.app.player.pos; this.weg0 = { x: Math.round(P.x), z: Math.round(P.z) }; } this.wesen.absteigen(); for (const w of this.wesen.L) this.wesen._raus(w); this.portale.raeume(); this.regeln.ende(); this.bauer.raus(); this.region.raus(); }
  verlasse() { this.bauer.raus(); this.region.raus(); this.wesen.verlasse(); this.portale.raeume(); this.regeln.ende(); }

  /** Zurück dorthin, wo man aufgehört hat – einmal nach dem Start, sobald die Ankunft vorbei ist */
  _heimkehr(dt) { const sp = this.spiel, { app, gen } = sp; if (app.guide?.active || app.state !== 'world' || gen.pruefung || sp.auftakt?.active) return; if ((this._warteT = (this._warteT || 0) + dt) < 0.8) return; this._zurueck = true; const d = sp.s.dort, W = d && !this.place.welt ? this.welten.finde(d[0]) : null; const los = () => { sp.s.dortN = (sp.s.dortN || 0) + 1; sp.sichere(true); return Promise.resolve(this.welten.hinein(W, { wo: { x: d[1], z: d[2], be: d[3] }, still: true })).then(() => { const p = this.place; setTimeout(() => { if (this.place === p) { sp.s.dortN = 0; sp.sichere(true); } }, 25000); return sp.tiefe.wieder(); }); }; /* Brach die App dort zweimal gleich wieder ab, wird erst gefragt */
    if (!W) sp.tiefe.wieder(); else if ((sp.s.dortN || 0) >= 2) sp.karte(fuell('schWieder', W.n[getLanguage() === 'de' ? 'de' : 'en']), t('schWiederText'), [[t('schWiederJa'), () => { sp._redeZu(); los(); }], [t('schWiederNein'), () => { sp._redeZu(); sp.s.dort = undefined; sp.s.dortN = 0; sp.sichere(true); sp.tiefe.wieder(); }]]); else los(); }
  frame(dt, L, nah) { if (!this.place) return; for (const u of Object.values(faerbU)) if (u.ziel !== undefined && Math.abs(u.value.w - u.ziel) > 1e-3) u.value.w += (u.ziel - u.value.w) * (1 - Math.exp(-dt * 1.4)); if (!this._zurueck) this._heimkehr(dt); this.wesen.frame(dt, L, nah); this.portale.frame(dt, L, nah); this.regeln.frame(dt, L, nah); this.trieb.frame(dt, L, nah); this.innen.frame(dt, L, nah); if (!this.unten) { this.wetter.frame(dt, L); this.region.frame(dt, L, nah); this.bauer?.frame(dt, L, nah); } this.geist?.frame?.(dt); this.uhr = (this.uhr || 0) + dt; if (!this.unten) this.kampf.frame(dt, L); else if (this.kampf.laeuft) this.kampf.ende(); }

  // ─────────────────────────────────────────────────────────────── Zuhören ──
  /** Ein Satz des Spielers. @returns {string|null} was daraus wurde; null: Die Bauhütte soll ihn selbst lesen */
  /** Ein Ding hinstellen und wissen, was daraus wurde: { b } oder { w } */
  tueDing(d) { return setze(this, d, {}, { still: true }); }
  /** Eine einzelne Tat, ohne dass jemand einen Satz gesagt hat */
  tue(a) { return TUN[a.art]?.(this, a, '', false) || {}; }
  hoere(text) {
    { const e = /^(?:bau\w*|stell\w*|mach\w*|setz\w*|erschaff\w*|zauber\w*|gib|noch|ich (?:will|möchte|brauche)|build|make|give|place)\b/i.test(String(text).trim()) && erfinderei().imSatz(text); if (e) { const v = this._merkeStand(this.gemeint(null)), r = this.stelleErfindung(e); this._haltFest(v); if (!r) this.bauh._sagt(t(this.unten ? 'bhEKein' : 'bhKeinPlatz')); return 'erschaffe'; } }
    const q = this.gemeint(null), V = verstehe(text, { letzt: !!q, letztR: q ? (q.w ? q.w.d.r : q.b.g.d?.r || q.b.was) : null, frisch: this.uhr - this.seit < 75, gibt: (k) => !!this.gemeint(k, true), rufe: this.wesen.L.filter((w) => w.ruf && w.welt === this.welt).map((w) => [w.ruf, w.d.r]) }), sp = this.spiel; sp._redeZu(); const vor = V.taten[0]?.art === 'zurueck' ? null : this._merkeStand(q); const T = V.taten.filter((a) => TUN[a.art]); if (!T.length) { this.bauh.oeffne(t('schUnklar')); return 'unklar'; }
    const viele = T.filter((a) => a.art === 'erschaffe').length > 1, A = [], NA = []; let tat = ''; for (const a of T.slice(0, 6)) { if (a.d) { a.d = pruefe(a.d); if (!a.d) continue; } tat ||= a.art; try { const r = TUN[a.art](this, a, text, viele); if (r?.name) NA.push(r.name); else if (r?.text) A.push(r.text); if (r === 'alt') return null; } catch (e) { console.error('[genesis] Schöpfung', a.art, e); } }
    if (vor) this._haltFest(vor); if (NA.length > 1) A.unshift(fuell('schDaN', NA.slice(0, -1).join(', ') + t('schUnd') + NA.at(-1))); else if (NA.length) A.unshift(fuell('schDa3', NA[0])); { const u = A.length && uebrig(text, V, T); if (u) A.splice(Math.min(2, A.length), A.length, u); } if (A.length) this.bauh._sagt(A.slice(0, 3).join(' ')); else if (!tat) { this.bauh.oeffne(t('schUnklar')); return 'unklar'; } sp.sichere(true); return tat;
  }

  /**
   * Etwas, das es noch nicht gab: erst nachdenken (nebenbei, geist.js), dann bauen. a: { tut, von, form, teil }
   * still: ohne Ansage; wo: fester Ort; gib(Ergebnis von setze() oder null, plan)
   */
  erfindung(a, { still = false, wo = null, gib = null } = {}) {
    const W = { ...(a.tut?.length ? { tut: a.tut } : this.geist.einfall()), von: a.von || [], form: a.form || null, mit: a.mit || [] }; this.geist.gruebeln(W, (plan) => { const sag = (x) => { if (!still && x) this.bauh._sagt(x); }; if (!plan || !this.place) { sag(t('schErfNix')); gib?.(null, null); return; } const h = this.geist.gebaut(plan), d = pruefe({ r: 'erfindung', erf: plan, ...(a.teil ? { teil: a.teil } : {}) }), r = setze(this, d, {}, { still, wo }); if (!r) { sag(t(this.unten ? 'bhEKein' : 'bhKeinPlatz')); gib?.(null, plan); return; } const p = r.w || r.b, n = nenne(plan)[l()]; if (!still) { this.zeige(p.x, p.y + Math.min(14, plan.H * 0.7), p.z); this.sound?.zeichen?.('neu'); sag(`${n}. ${t(h.art === 'erstmals' ? 'schErfNeu' : h.art === 'angepasst' ? 'schErfAngepasst' : 'schErfAlt')} ${erklaere(plan, l())}`); } this.spiel.sichere(true); gib?.(r, plan); });
  }
  // ── Nützliches erfinden (erfinderei.js): Zwecke statt Rezepte
  /** Eine fertige Erfindung hinstellen. @returns { b } oder null */
  stelleErfindung(e, { still = false } = {}) { const d = pruefe(erfinderei().gedanke(e)), r = d && setze(this, d, {}, { still: true }); if (!r) return null; const p = r.b || r.w; this.zeige(p.x, p.y + Math.min(6, (e.mass?.[1] || 1) * 0.7), p.z); this.sound?.zeichen?.('neu'); if (!still) this.bauh._sagt(this._erfText(e)); this.spiel.sichere(true); return r; }
  _erfText(e) { const t2 = erfinderei().text(e), en = getLanguage() === 'en'; return en ? `${e.name}. I made this one up myself and had it checked.` : `${e.name}. Man kann ${t2.zweck}. ${t2.her}.`; }
  /** „Erfinde etwas, worauf man sitzen kann und das rollt“: erst nachdenken, dann bauen */
  erfindeZweck(Z) { const E = erfinderei(); E.erfinde(Z, { von: 'wunsch' }).then((e) => { if (!this.place) return; if (!e.gut) { this.bauh._sagt(getLanguage() === 'en' ? `I tried ${e.versuche} designs and none of them held. Take one purpose away and I will try again.` : `Ich habe ${e.versuche} Entwürfe versucht, keiner hat bestanden. ${e.grund || ''}. Mit einem Zweck weniger klappt es oft.`); return; } if (!this.stelleErfindung(e)) this.bauh._sagt(t(this.unten ? 'bhEKein' : 'bhKeinPlatz')); }).catch((x) => { console.info('[genesis] Erfinder', x?.message || x); this.bauh._sagt(t('schErfNix')); }); }
  /** „Bau es anders“ an der Tafel: gleiche Aufgabe, andere Idee, gleicher Platz */
  erfindeNeu(e) { const q = e.b ? { b: e.b } : { w: e.w }, tut = e.p.n.flatMap((n) => WERKTEIL(n)).slice(0, 2); this.geist.gruebeln({ tut, von: [], form: null }, (plan) => { if (!plan || !this.place) { this.bauh._sagt(t('schErfNix')); return; } this.geist.gebaut(plan); this.ersetze(q, { ...this.gedanke(q), erf: plan }); this.bauh._sagt(`${nenne(plan)[l()]}. ${erklaere(plan, l())}`); this.spiel.sichere(true); }); }

  // ──────────────────────────────────────────────────────── Finden und Ändern ──
  /** Wovon ist die Rede? wer: Rezept, Bauwerk oder Wort; null: das zuletzt Geschaffene oder das Nächste. @returns {{ w } | { b } | null} */
  gemeint(wer = null, streng = false) {
    const P = this.app.player.pos, w = this.welt, INS = /^(?:meer)?insel_?$/, passt = (d) => !wer || d?.r === wer || d?.b === wer || d?.n === wer || (INS.test(wer) && INS.test(d?.r || '')); if (this.letzt && !(streng && wer)) { const a = this.letzt.w && this.wesen.L.find((x) => x.i === this.letzt.w && x.welt === w), b = this.letzt.b && this.bauh.s.L.find((x) => x.i === this.letzt.b && x.w === w && !x.ab), q = a || b; if (q && Math.hypot(q.x - P.x, q.z - P.z) < 400 && (a ? passt(a.d) : passt(b.g.d) || (wer && b.was === wer))) return a ? { w: a } : { b }; }
    let best = null, bl = wer ? 900 : 160; for (const x of this.wesen.L) if (x.welt === w && (passt(x.d) || (wer && x.ruf?.toLowerCase() === String(wer).toLowerCase()))) { const d = Math.hypot(x.x - P.x, x.z - P.z); if (d < bl) { bl = d; best = { w: x }; } } for (const x of this.bauh.s.L) if (x.w === w && !x.ab && (x.g.d ? passt(x.g.d) : !wer || x.was === wer)) { const d = Math.hypot(x.x - P.x, x.z - P.z); if (d < bl) { bl = d; best = { b: x }; } }
    // „das Haus“ kann auch auf Stelzen stehen oder von einer Schildkröte getragen werden
    if (!best && wer) { const in_ = (d) => (d?.an || []).some((q) => q.d && (q.d.r === wer || q.d.b === wer || q.d.n === wer || in_(q.d))); for (const [L, k] of [[this.bauh.s.L.filter((x) => x.w === w && !x.ab), 'b'], [this.wesen.L.filter((x) => x.welt === w), 'w']]) for (const x of L) { const d = Math.hypot(x.x - P.x, x.z - P.z); if (d < bl && in_(k === 'b' ? x.g.d : x.d)) { bl = d; best = { [k]: x }; } } }
    return best;
  }
  /** Wo gibt es das? Auch Orte, Schächte und das Meer */
  finde(was) { if (was === 'unterwelt') { const P = this.app.player.pos, L = (this.spiel.O?.alle || []).map((o) => [schacht(o), o]).filter((x) => x[0]).sort((a, b) => Math.hypot(a[0].x - P.x, a[0].z - P.z) - Math.hypot(b[0].x - P.x, b[0].z - P.z)); return L.length ? { p: { x: L[0][0].x, z: L[0][0].z, y: L[0][0].y || 0 }, name: t('schZielTief') } : null; } if (was === 'meer') { const p = this._tiefesWasser(); return p ? { p, name: t('schZielMeer') } : null; } if (!was) return null; const q = this.gemeint(was, true); if (q) return q; const O = (this.spiel.O?.alle || []).find((o) => this.spiel.name(o).toLowerCase() === String(was).toLowerCase()); return O ? { p: { x: O.x, z: O.z, y: O.basis || 0 }, name: this.spiel.name(O) } : null; }
  nameVon(q) { return q.w ? this.wesen.ruf(q.w) : q.b.n[l()]; }
  /** Der Gedanke hinter etwas, das schon dasteht */
  gedanke(q) { if (q.w) return q.w.d; if (q.b.g.d) return q.b.g.d; const g = q.b.g, G = { s: g.s, hoch: Number((g.hoch || 1).toFixed(2)), ecken: g.ecken, tuerme: g.tuerme }; return pruefe({ b: q.b.was, g: G, ...(g.stoff ? { st: g.stoff } : {}), ...(g.farbe ? { fa: g.farbe } : {}), ...(g.stimmung === 'grusel' ? { sm: 'grusel' } : {}), gr: g.gross }); }
  /** „größer“, „rot“, „gib ihm Flügel“ */
  aendere(q, M, text) {
    if (q.b && !q.b.g.d && !M.teil && !M.an && !M.k && !M.lb && !M.tl && !M.tr && !M.brennt && !M.schwebt && !M.dreht && !M.leuchtet && !M.meter && !M.dach && !M.ohne && text) return this.bauh._alt(text) === 'unklar' ? { text: t('schUnklar') } : null; if (M.dreh && q.b) { q.b.d += Math.PI / 2; q.b._c = undefined; this.bauh._weg(q.b); return { text: t('schGeaendert') }; } if (M.dreh && q.w) { q.w.yaw += Math.PI; return { text: t('schGeaendert') }; } if (M.naeher) { const P = this.app.player.pos, a = this.app.rig.bearing; if (q.w) { q.w.modus = 'kommt'; return { text: this.fuell('schFolgt', this.nameVon(q)) }; } const W = this.platzAn(q.b.g.d || { r: 'fels' }, P.x + Math.sin(a) * (q.b.R + 5), P.z - Math.cos(a) * (q.b.R + 5)); this.bauh._weg(q.b); Object.assign(q.b, W, { _c: undefined }); this.bauh._grund(); this.bauh._boden(q.b); return { text: t('schGeaendert') }; }
    if (M.tempo && q.w) { q.w.l.v *= M.tempo; return { text: t('schGeaendert') }; } const d = structuredClone(this.gedanke(q)); if (M.meter) d.gr = klemm(M.meter / hoehe({ ...d, gr: 1 }), 0.05, 24); if (M.mal) d.gr = klemm((d.gr || 1) * M.mal, 0.05, 12); for (const k of ['st', 'fa', 'sm', 'schwebt', 'brennt', 'dreht', 'raucht', 'glimmt', 'leuchtet', 'aus', 'text', 'dach']) if (M[k]) d[k] = M[k]; if (M.kopfueber) { if (d.kopfueber) delete d.kopfueber; else d.kopfueber = 1; } if (M.st && !M.fa) delete d.fa; if (M.farblos) { delete d.fa; delete d.st; } if (M.teil) d.teil = [...new Set([...(d.teil || []), ...M.teil])]; if (M.ohne) { const k = String(M.ohne); if (k.startsWith('an:')) d.an = (d.an || []).filter((q) => q.d.r !== k.slice(3)); else { d.teil = (d.teil || []).filter((q) => q !== k); if (d.k) { delete d.k[k === 'hoerner' ? 'horn' : k]; if (!Object.keys(d.k).length) delete d.k; } } if (!d.an?.length) delete d.an; if (!d.teil?.length) delete d.teil; } if (M.an) d.an = [...(d.an || []), ...M.an]; if (M.k) d.k = { ...(d.k || {}), ...M.k }; if (M.lb) d.lb = vereintLeib(d.lb, M.lb); if (M.tl) { const da = teileAn(d.r), T = M.tl.filter((x) => da.has(x.t)); if (!T.length) return { text: t('schUnklar') }; d.tl = vereintTeile(d.tl, T); } if (M.tr) { d.tr = vereint(d.tr, M.tr); if (!d.tr.length) delete d.tr; } if (M.zahl) d.zahl = M.zahl; if (M.neu && q.b) q.b.g.s = 1 + Math.floor(Math.random() * 2 ** 30); this.ersetze(q, d); this.geist?.merke(d, 0.3, 'wunsch'); return { text: t('schGeaendert') };
  }
  /** Etwas wird etwas anderes, am selben Platz. Bekommt ein Haus Beine, läuft es los */
  ersetze(q, d0, extra = {}) {
    const d = pruefe(d0); if (!d) return; const lebendig = lebt(d) || fahrbar(d); if (q.w && lebendig) { this.wesen.wandle(q.w, d); if (fahrbar(d) && !lebt(d)) q.w.l = fahrbar(d); this.letzt = { w: q.w.i }; return; } const p = q.w || q.b, x = p.x, z = p.z, dreh = q.b ? q.b.d : q.w.yaw; if (q.w) this.wesen.weg(q.w); else if (!lebendig && q.b.g.d) { this.bauh._umbau(q.b, { g: { ...q.b.g, d } }); const n = dingName(d); q.b.n = { de: n.de, en: n.en }; this.letzt = { b: q.b.i }; return; } else { this.bauh._weg(q.b); this.bauh.s.L.splice(this.bauh.s.L.indexOf(q.b), 1); this.bauh._grund(); this.bauh._boden(q.b); }
    if (lebendig) { const r = setze(this, d, extra, { wo: { x, z } }); if (r?.w) r.w.yaw = dreh; } else { const b = this.bauh.ding({ d, W: { ...this.platzAn(d, x, z), d: dreh } }); if (b) this.letzt = { b: b.i }; }
  }
  // ──────────────────────────────────────────────── Zurücknehmen, Verrücken, Verwandeln im Großen ──
  /** Der Stand vor einem Wunsch: genug, um ihn ungeschehen zu machen */
  _merkeStand(q) { const p = q && (q.w || q.b); return { B: new Set(this.bauh.s.L.map((b) => b.i)), W: new Set(this.wesen.L.map((w) => w.i)), see: this.see.length, bach: this.baeche.length, pfad: this.pfade.length, q: q ? { b: q.b?.i, w: q.w?.i, d: structuredClone(this.gedanke(q)), x: p.x, y: p.y, z: p.z, dreh: q.b ? q.b.d : q.w.yaw } : null, letzt: this.letzt, himmel: this.himmelFa[this.welt], natur: { ...this.naturFa[this.welt] }, menge: { ...this.mengen[this.welt] }, ich: { ...this.ich } }; }
  _haltFest(v) { v.nB = this.bauh.s.L.filter((b) => !v.B.has(b.i) && !b.r && b.sel !== 1).map((b) => b.i); v.nW = this.wesen.L.filter((w) => !v.W.has(w.i)).map((w) => w.i); v.B = v.W = null; this.rueck = v; if (v.nB.length || v.nW.length) this.seit = this.uhr || 0; }
  /** Der letzte Wunsch war nichts. @returns {boolean} gab es etwas zurückzunehmen? */
  nimmZurueck() {
    const v = this.rueck; if (!v) return false; this.rueck = null; let da = false; for (const i of v.nB) { const b = this.bauh.s.L.find((x) => x.i === i); if (b && b.i !== v.q?.b) { this.bauh.streiche(b); da = true; } } for (const i of v.nW) { const w = this.wesen.L.find((x) => x.i === i); if (w) { this.wesen.weg(w); da = true; } } if (this.see.length > v.see) { this.see.length = v.see; this._seen(); da = true; } if (this.pfade.length > v.pfad) { const weg = this.pfade.splice(v.pfad); this.bauer._spuren(true); for (const q of weg) this._maehe(q.P); da = true; } if (this.baeche.length > v.bach) { this.baeche.length = v.bach; this._baeche(this.spiel.place, true); da = true; } if (JSON.stringify(this.ich) !== JSON.stringify(v.ich)) { this.ich = v.ich; this._koerper(); da = true; } if (this.himmelFa[this.welt] !== v.himmel) { this.himmel(v.himmel || null); da = true; } if (JSON.stringify(this.naturFa[this.welt] || {}) !== JSON.stringify(v.natur)) { if (Object.keys(v.natur).length) this.naturFa[this.welt] = v.natur; else delete this.naturFa[this.welt]; this._natur(true); da = true; } if (JSON.stringify(this.mengen[this.welt] || {}) !== JSON.stringify(v.menge)) { if (Object.keys(v.menge).length) this.mengen[this.welt] = v.menge; else delete this.mengen[this.welt]; this._menge(); da = true; }
    const o = v.q; if (o) { const w = o.w && this.wesen.L.find((x) => x.i === o.w), b = o.b && this.bauh.s.L.find((x) => x.i === o.b); if (w && JSON.stringify(w.d) !== JSON.stringify(o.d)) { this.wesen.wandle(w, pruefe(o.d)); da = true; } else if (b && b.g.d && JSON.stringify(b.g.d) !== JSON.stringify(o.d)) { this.ersetze({ b }, o.d); da = true; } else if (!w && !b && (o.w || o.b)) { const r = setze(this, pruefe(o.d), {}, { wo: { x: o.x, z: o.z, dreh: o.dreh } }); if (r) da = true; } else if (b && Math.hypot(b.x - o.x, b.z - o.z) > 0.5) { this._rueckeHin({ b }, { x: o.x, z: o.z, dreh: o.dreh }); da = true; } } this.letzt = v.letzt; return da;
  }
  _rueckeHin(q, W) {
    if (q.w) { const w = q.w; w.rad = 0; if (w.l.fahrzeug) { w.x = W.x; w.z = W.z; } else { w.modus = 'zieht'; w.zx = W.x; w.zz = W.z; w.eile = 2.4; } w.hx = W.x; w.hz = W.z; return true; }
    const b = q.b, d = this.gedanke(q), P = this.platzAn(d, W.x, W.z, W.dreh ?? b.d); if (W.y !== undefined) P.y = W.y; this.bauh._weg(b); Object.assign(b, P, { R: b.R, _c: undefined }); this.bauh._grund(); this.bauh._boden(b); return true;
  }
  /** „Setz es auf den Berg“ */
  versetze(q, lage) {
    if (q.b?.r) return false; const d = pruefe(this.gedanke(q)) || { r: 'fels' }, W = stelle(this, lage, d); if (!W) return false; if (W.an) { const o = W.an.b || W.an.w; if (o === (q.b || q.w)) return false; this.aendere(W.an, { an: [{ wo: W.an.w ? 'ruecken' : 'oben', d }] }, ''); if (q.w) this.wesen.weg(q.w); else this.bauh.streiche(q.b); this.letzt = W.an.b ? { b: W.an.b.i } : { w: W.an.w.i }; return true; }
    if (W.luft) { if (q.w) { this.ersetze(q, { ...d, schwebt: 1 }); return true; } this.ersetze(q, { ...d, schwebt: 1 }); return true; } this._rueckeHin(q, W); this.zeige(W.x, this.place.h(W.x, W.z) + 4, W.z); return true;
  }
  /** „Lass alles leuchten“, „alle Tiere sollen tanzen“. @returns {number} wie viele es betraf */
  alles({ M = {}, tu = null, wen = 'alles' }) {
    const P = this.app.player.pos, w = this.welt, nah = (o, r) => Math.hypot(o.x - P.x, o.z - P.z) < r, tier = (x) => !REZEPTE[x.d.r]?.leut, art = typeof wen === 'object' && wen, passt = (d) => !!d && (art.r ? d.r === art.r : art.b ? d.b === art.b : false); let n = 0; const W = this.wesen.L.filter((x) => x.welt === w && !x.l.fahrzeug && nah(x, 170) && (art ? passt(x.d) : wen === 'alles' || (wen === 'tiere') === tier(x))).slice(0, 40); for (const x of W) { if (tu === 'kommen') { x.modus = 'kommt'; n++; } else if (tu === 'tanzen' || tu === 'singen') { x.modus = 'tanzt'; x.t = 25; n++; } else if (tu === 'bleiben') { x.modus = 'bleibt'; x.t = 1e9; n++; } else if (tu === 'ruhen' && (x.modus === 'tanzt' || x.modus === 'duell')) { x.modus = 'bleibt'; x.t = 8; n++; } }
    if (Object.keys(M).length) { const alt = this.letzt, B = wen === 'alles' || art ? this.bauh.s.L.filter((b) => (!art || passt(this.gedanke({ b }))) && b.w === w && !b.ab && !b.r && !b.ziel && b.f >= 1 && nah(b, 170)).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, 24) : []; for (const b of B) { this.aendere({ b }, { ...M }, ''); n++; } for (const x of W.slice(0, 20)) { this.aendere({ w: x }, { ...M }, ''); n++; } this.letzt = alt; } return n;
  }
  /** „Mach die Bäume blau, das Gras lila, das Wasser rot“. was: 'boden' | 'pflanzen' | 'wasser' | 'alles', fa: Farbe oder null */
  natur(was, fa) { const w = this.welt, N = (this.naturFa[w] ||= {}); for (const k of was === 'alles' ? ['boden', 'pflanzen', 'blumen', ...(fa ? [] : ['wasser'])] : [was]) if (fa) N[k] = fa; else delete N[k]; if (!Object.keys(N).length) delete this.naturFa[w]; this._natur(true); }
  /** „Mehr Bäume“, „Keine Blumen“: Faktor auf alles, was von selbst wächst */
  menge(was, mal, fest = false) { const w = this.welt, N = (this.mengen[w] ||= {}); N[was] = fest ? mal : mal ? klemm((N[was] || 1) * mal, 0.1, 3) : 0; if (Math.abs(N[was] - 1) < 0.06) delete N[was]; if (!Object.keys(N).length) delete this.mengen[w]; this._menge(); }
  _menge() { const N = this.mengen[this.welt] || {}; this.spiel.place?.flora?.setMenge?.(N.baeume ?? 1, N.blumen ?? 1); }
  _natur(sacht = false) { const N = this.naturFa[this.welt] || {}, setz = (u, k) => { const c = N[k] && FARBEN[N[k]]; if (c) { const m = Math.max(...c, 0.2); u.value.set(...c.map((v) => v / m), sacht ? u.value.w : 0.86); } u.ziel = c ? 0.86 : 0; if (!sacht) u.value.w = u.ziel; }; setz(faerbU.uFaerbB, 'boden'); setz(faerbU.uFaerbP, 'pflanzen'); setz(faerbU.uFaerbL, 'blumen'); this.spiel.place?.terrain?.meer?.faerbe?.(N.wasser ? FARBEN[N.wasser] : null); }
  himmel(fa) { if (fa) this.himmelFa[this.welt] = fa; else delete this.himmelFa[this.welt]; this.wetter.himmel(fa ? FARBEN[fa] : null); }
  /** Was der Spieler sich für den eigenen Leib gewünscht hat */
  koerper(was) { const I = this.ich, Gr = neu.mass && this.app.infinity?.groesse; if (Gr && ['gross', 'klein', 'normal'].includes(was)) { if (was === 'normal') Gr.zurueck(); else Gr.setze(Gr.hoehe * (was === 'gross' ? 1.9 : 0.5), 'stimme'); if (was !== 'normal') return; }
    if (was === 'normal') this.ich = {}; else if (was === 'leicht') I.schwer = 0.28; else if (was === 'schnell') I.flink = klemm((I.flink || 1) * 1.8, 1, 3); else if (was === 'gross') I.gross = klemm((I.gross || 1) * 1.9, 0.35, 5); else if (was === 'klein') I.gross = klemm((I.gross || 1) * 0.5, 0.35, 5); else if (was === 'unsichtbar') I.fort = 1; this._koerper(true); }
  _koerper(neu = false) { const I = this.ich, p = this.app.player, a = this.app.avatars; p.schwer = I.schwer || 1; p.flink = I.flink || 1; if (I.schwer) p.sprung = Math.max(p.sprung || 1, 1.25); else if (neu) p.sprung = Math.max(this.spiel.kann?.('sprung') ? 1.95 : 1, 1); if ((I.gross || neu || this._warGross) && !massNeu()) a?.local?.gross?.(I.gross || a.look?.gross || 1, 5); this._warGross = !!I.gross; if (a) a.verborgen = !!I.fort; }
  /** Beim Betreten einer Welt gilt wieder, was man sich gewünscht hat */
  _wuensche(place) { this._baeche(place); this._natur(); this._menge(); this.wetter.himmel(this.himmelFa[place.welt || 'o'] ? FARBEN[this.himmelFa[place.welt || 'o']] : null); setTimeout(() => { if (this.spiel.place === place) this._koerper(); }, 60); }
  /** Bäche auf Wunsch: echte Rinnen im Land mit fließendem Wasser (region/bett.js). In einer Welt mit eigenem Bach kommen sie dazu */
  _baeche(place, neu = false) { if (!place || !('baeche' in place)) return; const eigen = place.baeche.filter((B) => !B.wunsch); place.baeche = eigen; const h = (x, z) => place.trocken?.(x, z) ?? place.h(x, z); for (const b of this.baeche.filter((q) => q.w === (place.welt || 'o'))) { const B = new Bachbett(b.P, h, { frei: 0, meer: place.snap.land.sea || 0, mal: b.breit ? 1.55 : 1, tief: b.breit ? 0.55 : 0.36 }); B.voll = 1; B.wunsch = 1; place.baeche.push(B); } if (place.baeche.length || neu) { place.laufe?.(true); if (neu) for (const b of this.baeche.filter((q) => q.w === (place.welt || 'o'))) for (let i = 0; i < b.P.length; i += 4) { place.terrain.neuIm(b.P[i][0], b.P[i][1], 9, false); place.flora.leereIm?.(b.P[i][0], b.P[i][1], b.breit ? 4.2 : 2.6); } } }
  /** Ein Weg, den sich jemand gewünscht hat: Er liegt als Spur im Boden (bauer.js · _spuren) und bleibt. licht: Laternen am Rand */
  neuerPfad(P, licht = 0) { const w = this.welt, R = P.map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]); this.pfade.push({ w, P: R }); while (this.pfade.filter((q) => q.w === w).length > 8) this.pfade.splice(this.pfade.findIndex((q) => q.w === w), 1); this.bauer._spuren(true); this._maehe(R); if (licht) { const letzt = this.letzt; for (let i = 2, n = 0; i < R.length - 1 && n < 12; i += 4, n++) { const [x, z] = R[i], [a, b] = R[i + 1], l = Math.hypot(a - x, b - z) || 1, e = n % 2 ? 1.9 : -1.9; setze(this, { r: 'lampe' }, {}, { still: true, wo: { x: x - ((b - z) / l) * e, z: z + ((a - x) / l) * e } }); } this.letzt = letzt; } }
  _maehe(P) { const F = this.spiel.place?.flora; for (let i = 0; i < P.length; i += 2) F?.leereIm?.(P[i][0], P[i][1], 3); }
  neuerBach(B, breit = 0) { if (this.place !== this.spiel.place) return false; this.baeche.push({ w: this.welt, breit: breit ? 1 : 0, P: B.P }); while (this.baeche.filter((q) => q.w === this.welt).length > 3) this.baeche.splice(this.baeche.findIndex((q) => q.w === this.welt), 1); this._baeche(this.spiel.place, true); this.bauer._spuren(true); if (B.teich) this.gewaesser({ r: 'teich', gr: breit ? 1.5 : 1 }, B.teich); return true; }
  allesWeg() { const w = this.welt; if (this.pfade.some((q) => q.w === w)) { this.pfade = this.pfade.filter((q) => q.w !== w); this.bauer._spuren(true); } for (const b of [...this.bauh.s.L]) if (b.w === w && !(b.ziel?.art === 'heim')) b.ab = 1; for (const x of [...this.wesen.L]) if (x.welt === w) this.wesen.weg(x); if (this.baeche.some((g) => g.w === w)) { this.baeche = this.baeche.filter((g) => g.w !== w); this._baeche(this.spiel.place, true); } if (this.see.some((g) => g.w === w)) { this.see = this.see.filter((g) => g.w !== w); this._seen(); } this.letzt = null; }
  /** Ein neues Wort. selbst: von GENESIS erfunden, nicht beigebracht */
  lerne(n, d, selbst = false) { if (!d) return; const k = n.toLowerCase().normalize('NFC'), nm = dingName(d); if (JSON.stringify(d).includes(`"n":"${k}"`)) return; const alt = this.gelernt.findIndex((w) => w.n === k); if (alt >= 0) this.gelernt.splice(alt, 1); this.gelernt.push({ n: k, d, selbst: selbst ? 1 : 0 }); WOERTER.set(k, { d, de: n[0].toUpperCase() + n.slice(1), en: n[0].toUpperCase() + n.slice(1), g: nm.g === 'pl' ? 'n' : nm.g }); while (this.gelernt.length > WOERTER_HOECHST) WOERTER.delete(this.gelernt.shift().n); }

  // ────────────────────────────────────────────────────────────────────── Wo? ──
  zumSpieler(x, z) { const P = this.app.player.pos; return Math.atan2(P.x - x, P.z - z); }
  /** Ein Platz für etwas Lebendiges: in Blickrichtung, trocken – oder im Wasser, wenn es dort hingehört */
  platzFuer(d, L) {
    const p = this.place, P = this.app.player.pos, be = this.app.rig.bearing, R = halb({ ...d, an: undefined }), nass = L.wasser, h = (x, z) => p.h(x, z), W = (x, z) => (p.wasser ? p.wasser(x, z) : null); let best = null, bs = 1e9; for (let i = 0; i < 90; i++) { const q = i / 90, a = be + Math.sin(i * 2.4) * (0.25 + 2.6 * q * q), r = (nass ? 8 : 5) + R * 1.7 + (nass ? 170 : 34) * q * q, x = P.x + Math.sin(a) * r, z = P.z - Math.cos(a) * r, w = W(x, z), tief = w ? w.spiegel - w.grund : 0, hang = Math.hypot(h(x + 2, z) - h(x, z), h(x, z + 2) - h(x, z)) / 2; let s = r * 0.06 + Math.abs(Math.atan2(Math.sin(a - be), Math.cos(a - be))) * 2; if (nass) s += tief > Math.min(6, R * 0.7 + 0.6) ? 0 : 60; else s += (tief > 0.3 ? 50 : 0) + hang * 8 + (this.bauh.grund.frei(x, z, R) ? 0 : 12); if (s < bs) { bs = s; best = { x, z }; } if (bs < 1.4) break; }
    if (nass && bs > 50 && !this.unten) { const g = this.gewaesser({ r: 'teich', gr: klemm(R / 2.2, 1, 5) }); if (g) return { x: g.x, z: g.z }; } return best;
  }
  /** Fester Platz für ein Ding an genau dieser Stelle */
  platzAn(d, x, z, dreh = null) { const p = this.place, R = halb(d) + 0.6, H = []; for (let k = 0; k < 9; k++) { const a = k * 0.785, r = k ? R * 0.8 : 0; H.push(p.h(x + Math.sin(a) * r, z + Math.cos(a) * r)); } const lo = Math.min(...H), hi = Math.max(...H), m = H.reduce((s, v) => s + v, 0) / 9, sea = p.snap?.land?.sea || 0; return { x, z, y: this.unten ? p.netz?.boden?.(x, z) ?? m : Math.max(R > 6.5 ? m + 0.3 * (hi - m) : m - 0.3 * Math.min(2.4, hi - lo), sea + 0.3), d: dreh ?? this.zumSpieler(x, z), R, B: R > 6.5 ? Math.max(8, R * 0.45, (hi - lo) * 1.1) : 1.5 }; }
  /** Ein Teich oder See auf Wunsch: echtes Wasser, in das man hineingehen kann (place.js · gewaesser) */
  gewaesser(d, wo = null) { const p = this.spiel.place; if (!p || this.unten || !('gewaesser' in p)) return null; const r = klemm(8 * (d.gr || 1), 4, 90), W = wo ? { ...wo, y: p.h(wo.x, wo.z) } : this.bauh._platz({ was: 'plan', d: { r: 'fels', gr: r / 1.9 }, gross: 1, hoch: 1 }); if (!W) return null; const g = { x: Math.round(W.x), z: Math.round(W.z), r, tief: klemm(1.6 + r * 0.22, 1.8, 16), art: r > 26 ? 'see' : 'teich', w: this.welt }; this.see.push(g); while (this.see.length > 40) this.see.shift(); this._seen(); const q = p.wasser(g.x, g.z); this.letzt = null; return { ...g, spiegel: q?.spiegel ?? W.y }; }
  _seen() { const p = this.spiel.place; if (p && 'gewaesser' in p) p.gewaesser = [...this.see.filter((g) => g.w === (p.welt || 'o')).map((g) => ({ x: g.x, z: g.z, r: g.r, tief: g.tief, art: g.art })), ...this.region.seen()]; }
  _tiefesWasser() { const p = this.spiel.place, P = this.app.player.pos; if (!p?.wasser) return null; let b = null, bs = 1e9; for (let i = 0; i < 900; i++) { const r = 20 + 3000 * (i / 900) ** 1.4, a = i * 2.399963, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, w = p.wasser(x, z); if (!w) continue; const t = w.spiegel - w.grund; if (t < 9) continue; const s = r - 12 * Math.min(30, t); if (s < bs) { bs = s; b = { x, z, y: w.spiegel, grund: w.grund }; } if (b && r > 900) break; } return b; }
  /** Unter das Meer: an die nächste tiefe Stelle, und gleich hinein */
  async insMeer() { const w = this._tiefesWasser(); if (!w) return; await this.portale._hin(w.x, w.z, this.app.rig.bearing); const p = this.app.player; p.pos.y = w.y - 2.5; p.abtauchen?.(true) ?? p.tauche?.(true); }
  zeige(x, y, z, s = 40) { this.spiel.zeigOrt = { x, y, z, t: s }; }

  /** Aus dem, was gesagt wurde, werden Züge und Bewohner einer Welt */
  weltWunsch(a) { const A = [...(a.arten || [])], D = [...(a.dinge || [])], w = String(a.wunsch || ''); if (w.startsWith('ding:')) { const r = w.slice(5); if (REZEPTE[r]) D.unshift({ r }); } else if (zugVon(w)) A.unshift(w); return { arten: A, dinge: D.map((d) => pruefe(d)).filter(Boolean) }; }
  /** Eine neue Welt bekommt Leben, sobald man sie zum ersten Mal betritt */
  _belebe(W) { if (this.bauer?.belebe) { this.bauer.belebe(W); return; } }
  /** Was GENESIS still gebaut hat, ist fertig */
  fertig(b, d) { this.bauer?.fertig?.(b, d); }
  aufgabe(a) { return this.bauer?.aufgabe ? this.bauer.aufgabe(a) : { text: t('schUnklar') }; }

  // ──────────────────────────────────────────────────────── Stimmen und Laute ──
  laut(w) { this.sound?.tier?.(w.l.laut || 'sanft', [w.x, w.y + w.h, w.z], w.h); }
  /** Ein Wesen sagt etwas mit seiner eigenen Stimme */
  sprich(w, x) { const S = this.spiel, g = w.l.c === 'unheimlich'; if (S.stimme.an) try { S.stimme.sprich(x, S.stimme.profil({ a: w.i * 37 + 11, g: w.innenP ? (w.innenP.w === 'f' ? 0 : 1) : mannOderFrau(w), s: w.i % 5 }, getLanguage(), { k: g ? 1 : 0 }), { wo: () => [w.x, w.y + 1.5, w.z], hall: g ? 0.5 : 0.18, wer: `w${w.i}`, v: 1 }); } catch { /* dann eben nur geschrieben */ } }
  rede(w) {
    if (w.innenP) { this.innen.rede(w); return; }
    const S = this.spiel, g = w.l.c === 'unheimlich', L = g ? ['schGrusel1', 'schGrusel2', 'schGrusel3'] : ['schGerede1', 'schGerede2', 'schGerede3', 'schGerede4', 'schGerede5', 'schGerede6'], x = w.rede?.[l()] || (!g && this.bauer.sagt(w) && !(w.sagte % 3) && this.bauer.sagt(w)) || t(L[(w.i + (w.sagte = (w.sagte ?? -1) + 1)) % L.length]), n = this.wesen.ruf(w); S.karte(n, x, [[t('schFolge'), () => { S._redeZu(); this.wesen.befehl('folgen', w.ruf?.toLowerCase() || w.d.r); }], [t('schWarte'), () => { S._redeZu(); w.modus = 'bleibt'; w.t = 1e9; }], [t('schTanze'), () => { S._redeZu(); w.modus = 'tanzt'; w.t = 8; }], [t('schTschuess'), () => { S._redeZu(); if (w.modus === 'bleibt') w.modus = 'streift'; }]], g); S.redet.wesen = w; S.redet.p = { x: w.x, z: w.z }; this.sprich(w, x);
  }
}
/** Wofür ein Teil da ist, ohne das Nebenbei */
const WERKTEIL = (n) => (WT[n].art === 'ziel' && !['kammer', 'aussicht'].includes(n) ? WT[n].gibt.filter((f) => f !== 'wasser').slice(0, 1) : []);
export { einfach, loese };
