// Die Schöpfung: Was man GENESIS sagt, wird hier verstanden und in die Welt gesetzt – und was ihm selbst einfällt, auch.
//
//   Satz → verstand.js (Absichten und Gedanken) → tun.js (Handlung) → Bauhütte · wesen.js · portal.js · welten.js · wetter.js
//
// Gewöhnliche Bauwerke entwirft weiterhin der Rat der Familie (bauhuette/). Alles andere ist ein Gedanke (gedanke.js) und wird aus
// Rezepten, Teilen und gelernten Wörtern zusammengesetzt. Gespeichert werden nur Gedanken und Orte, nie Netze.
//
// Andocken wie Spielplatz und Abenteuer: betritt(place), verlasse(), raus(), frame(dt, L, nah), zustand(), lies(j).

import './texte.js';
import { getLanguage, t } from '../../../ui/i18n.js';
import { glieder } from '../bauhuette/bauhuette.js';
import { WOERTER, halb, lebt, loese, name as dingName, pruefe } from './gedanke.js';
import { verstehe } from './verstand.js';
import { TUN, einfach, fahrbar, fuell, setze } from './tun.js';
import { Wesen } from './wesen.js';
import { Portale } from './portal.js';
import { Welten, zugVon } from './welten.js';
import { Wetter } from './wetter.js';
import { Regeln } from './regeln.js';
import { Geist } from './geist.js';
import { WT } from './werkteile.js';
import { Triebwerk } from './triebwerk.js';
import { erklaere, nenne } from './erfinder.js';
import { REZEPTE } from './wissen.js';
import { schacht } from '../unten/schacht.js';
import { Region } from '../region/index.js';
import { Bauer } from './bauer.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), WOERTER_HOECHST = 120, l = () => (getLanguage() === 'de' ? 'de' : 'en');

export class Schoepfung {
  constructor(spiel) {
    this.spiel = spiel; this.app = spiel.app; this.bauh = spiel.bauh; this.glieder = glieder; this.fuell = fuell; this.letzt = null; this.geht = false; this.gelernt = []; this.see = []; this.weg0 = null;
    this.wesen = new Wesen(this); this.portale = new Portale(this); this.welten = new Welten(this); this.wetter = new Wetter(this); this.regeln = new Regeln(this); this.geist = new Geist(this); this.trieb = new Triebwerk(this); this.region = new Region(this); this.bauer = new Bauer(this);
  }
  get unten() { return this.spiel.tiefe?.unten || null; }
  /** Der Boden unter allem: die Welt oben oder die Tiefe */
  get place() { return this.unten || this.spiel.place; }
  get welt() { return this.bauh._welt(); }
  get sound() { return this.spiel.gen.sound; }

  // ──────────────────────────────────────────────────────────────── Merken ──
  zustand() { return { v: 1, wesen: this.wesen.zustand(), welten: this.welten.zustand(), woerter: this.gelernt.map((w) => ({ n: w.n, d: w.d, selbst: w.selbst })), see: this.see, heim: this.weg0, geist: this.geist?.zustand(), bauer: this.bauer?.zustand(), region: this.region.zustand() }; }
  lies(j) {
    for (const w of this.gelernt) WOERTER.delete(w.n); this.gelernt = []; this.see = []; const o = j && typeof j === 'object' ? j : {}, z = (x, a, b, s = 0) => { const v = Number(x); return Number.isFinite(v) ? klemm(v, a, b) : s; };
    for (const w of (Array.isArray(o.woerter) ? o.woerter : []).slice(-WOERTER_HOECHST)) if (typeof w?.n === 'string' && /^[\p{L}\d -]{2,28}$/u.test(w.n)) this.lerne(w.n, pruefe(w.d), !!w.selbst); this.welten.lies(o.welten); this.wesen.lies(o.wesen); for (const g of (Array.isArray(o.see) ? o.see : []).slice(-40)) this.see.push({ x: z(g.x, -1e6, 1e6), z: z(g.z, -1e6, 1e6), r: z(g.r, 1.2, 160, 8), tief: z(g.tief, 0.3, 40, 3), art: g.art === 'see' ? 'see' : 'teich', w: /^(o|w\d{1,5})$/.test(g.w) ? g.w : 'o' });
    this.weg0 = Array.isArray(o.heim) && o.heim.length === 2 && o.heim.every(Number.isFinite) ? { x: o.heim[0], z: o.heim[1] } : o.heim && Number.isFinite(o.heim.x) ? { x: z(o.heim.x, -1e6, 1e6), z: z(o.heim.z, -1e6, 1e6) } : null; this.geist?.lies(o.geist); this.region.lies(o.region); this.bauer?.lies(o.bauer);
  }

  // ───────────────────────────────────────────────────────── Kommen und Gehen ──
  betritt(place) { const alt = place.nachLuft; place.nachLuft = (S, dt) => { alt?.(S, dt); this.wetter.luft(S, dt); }; this.wetter.betritt(); this._seen(); this.wesen.bord.betritt(place); this.portale.sperre = 3; setTimeout(() => { if (this.spiel.place === place) { this.bauh._stoffOben(); this.bauh._faden(); } }, 6000); }
  /** Der Schritt durch ein Tor ist geschafft. W: die Welt oder null (daheim) */
  angekommen(W, von) {
    if (W) { W.b++; const P = this.app.player.pos, be = this.app.rig.bearing, x = W.heim ? W.heim[0] : P.x - Math.sin(be) * 9, z = W.heim ? W.heim[1] : P.z + Math.cos(be) * 9; if (!this.bauh.s.L.some((b) => b.w === W.i && b.ziel?.art === 'heim')) this.portale.baue({ art: 'heim' }, { W: this.platzAn({ r: 'portal' }, x, z, Math.atan2(P.x - x, P.z - z)), v: 9 }); this.portale.sperre = 6; if (W.neu) { W.neu = 0; this._belebe(W); } } else this.portale.sperre = 6; void von; }
  /** Wo man in der ersten Welt durch das Tor ging */
  heimweg() { return this.weg0 ? { x: this.weg0.x, z: this.weg0.z } : null; }
  raus() { if (!this.unten && !this.place?.welt && this.app.state === 'world') { const P = this.app.player.pos; this.weg0 = { x: Math.round(P.x), z: Math.round(P.z) }; } this.wesen.absteigen(); for (const w of this.wesen.L) this.wesen._raus(w); this.portale.raeume(); this.regeln.ende(); this.bauer.raus(); this.region.raus(); }
  verlasse() { this.bauer.raus(); this.region.raus(); this.wesen.verlasse(); this.portale.raeume(); this.regeln.ende(); }

  /** Zurück dorthin, wo man aufgehört hat – einmal nach dem Start, sobald die Ankunft vorbei ist */
  _heimkehr(dt) { const sp = this.spiel, { app, gen } = sp; if (app.guide?.active || app.state !== 'world' || gen.pruefung || sp.auftakt?.active) return; if ((this._warteT = (this._warteT || 0) + dt) < 0.8) return; this._zurueck = true; const d = sp.s.dort, W = d && !this.place.welt ? this.welten.finde(d[0]) : null; if (W) this.welten.hinein(W, { wo: { x: d[1], z: d[2], be: d[3] }, still: true }); }
  frame(dt, L, nah) { if (!this.place) return; if (!this._zurueck) this._heimkehr(dt); this.wesen.frame(dt, L, nah); this.portale.frame(dt, L, nah); this.regeln.frame(dt, L, nah); this.trieb.frame(dt, L, nah); if (!this.unten) { this.wetter.frame(dt, L); this.region.frame(dt, L, nah); this.bauer?.frame(dt, L, nah); } this.geist?.frame?.(dt); }

  // ─────────────────────────────────────────────────────────────── Zuhören ──
  /** Ein Satz des Spielers. @returns {string|null} was daraus wurde; null: Die Bauhütte soll ihn selbst lesen */
  hoere(text) {
    const q = this.gemeint(null), V = verstehe(text, { letzt: !!q, letztR: q ? (q.w ? q.w.d.r : q.b.g.d?.r || q.b.was) : null }), sp = this.spiel; sp._redeZu(); const T = V.taten.filter((a) => TUN[a.art]); if (!T.length) { this.bauh.oeffne(t('schUnklar')); return 'unklar'; }
    const viele = T.filter((a) => a.art === 'erschaffe').length > 1, A = []; let tat = ''; for (const a of T.slice(0, 6)) { if (a.d) { a.d = pruefe(a.d); if (!a.d) continue; } tat ||= a.art; try { const r = TUN[a.art](this, a, text, viele); if (r?.text) A.push(r.text); if (r === 'alt') return null; } catch (e) { console.error('[genesis] Schöpfung', a.art, e); } }
    if (A.length) this.bauh._sagt(A.slice(0, 2).join(' ')); else if (!tat) { this.bauh.oeffne(t('schUnklar')); return 'unklar'; } sp.sichere(true); return tat;
  }

  /**
   * Etwas, das es noch nicht gab: erst nachdenken (nebenbei, geist.js), dann bauen. a: { tut, von, form, teil }
   * still: ohne Ansage; wo: fester Ort; gib(Ergebnis von setze() oder null, plan)
   */
  erfindung(a, { still = false, wo = null, gib = null } = {}) {
    const W = { ...(a.tut?.length ? { tut: a.tut } : this.geist.einfall()), von: a.von || [], form: a.form || null, mit: a.mit || [] }; this.geist.gruebeln(W, (plan) => { const sag = (x) => { if (!still && x) this.bauh._sagt(x); }; if (!plan || !this.place) { sag(t('schErfNix')); gib?.(null, null); return; } const h = this.geist.gebaut(plan), d = pruefe({ r: 'erfindung', erf: plan, ...(a.teil ? { teil: a.teil } : {}) }), r = setze(this, d, {}, { still, wo }); if (!r) { sag(t(this.unten ? 'bhEKein' : 'bhKeinPlatz')); gib?.(null, plan); return; } const p = r.w || r.b, n = nenne(plan)[l()]; if (!still) { this.zeige(p.x, p.y + Math.min(14, plan.H * 0.7), p.z); this.sound?.zeichen?.('neu'); sag(`${n}. ${t(h.art === 'erstmals' ? 'schErfNeu' : h.art === 'angepasst' ? 'schErfAngepasst' : 'schErfAlt')} ${erklaere(plan, l())}`); } this.spiel.sichere(true); gib?.(r, plan); });
  }
  /** „Bau es anders“ an der Tafel: gleiche Aufgabe, andere Idee, gleicher Platz */
  erfindeNeu(e) { const q = e.b ? { b: e.b } : { w: e.w }, tut = e.p.n.flatMap((n) => WERKTEIL(n)).slice(0, 2); this.geist.gruebeln({ tut, von: [], form: null }, (plan) => { if (!plan || !this.place) { this.bauh._sagt(t('schErfNix')); return; } this.geist.gebaut(plan); this.ersetze(q, { ...this.gedanke(q), erf: plan }); this.bauh._sagt(`${nenne(plan)[l()]}. ${erklaere(plan, l())}`); this.spiel.sichere(true); }); }

  // ──────────────────────────────────────────────────────── Finden und Ändern ──
  /** Wovon ist die Rede? wer: Rezept, Bauwerk oder Wort; null: das zuletzt Geschaffene oder das Nächste. @returns {{ w } | { b } | null} */
  gemeint(wer = null, streng = false) {
    const P = this.app.player.pos, w = this.welt, passt = (d) => !wer || d?.r === wer || d?.b === wer || d?.n === wer; if (this.letzt && !(streng && wer)) { const a = this.letzt.w && this.wesen.L.find((x) => x.i === this.letzt.w && x.welt === w), b = this.letzt.b && this.bauh.s.L.find((x) => x.i === this.letzt.b && x.w === w && !x.ab), q = a || b; if (q && Math.hypot(q.x - P.x, q.z - P.z) < 400 && (a ? passt(a.d) : passt(b.g.d) || (wer && b.was === wer))) return a ? { w: a } : { b }; }
    let best = null, bl = wer ? 900 : 160; for (const x of this.wesen.L) if (x.welt === w && (passt(x.d) || (wer && x.ruf?.toLowerCase() === String(wer).toLowerCase()))) { const d = Math.hypot(x.x - P.x, x.z - P.z); if (d < bl) { bl = d; best = { w: x }; } } for (const x of this.bauh.s.L) if (x.w === w && !x.ab && (x.g.d ? passt(x.g.d) : !wer || x.was === wer)) { const d = Math.hypot(x.x - P.x, x.z - P.z); if (d < bl) { bl = d; best = { b: x }; } } return best;
  }
  /** Wo gibt es das? Auch Orte, Schächte und das Meer */
  finde(was) { if (was === 'unterwelt') { const P = this.app.player.pos, L = (this.spiel.O?.alle || []).map((o) => [schacht(o), o]).filter((x) => x[0]).sort((a, b) => Math.hypot(a[0].x - P.x, a[0].z - P.z) - Math.hypot(b[0].x - P.x, b[0].z - P.z)); return L.length ? { p: { x: L[0][0].x, z: L[0][0].z, y: L[0][0].y || 0 }, name: t('schZielTief') } : null; } if (was === 'meer') { const p = this._tiefesWasser(); return p ? { p, name: t('schZielMeer') } : null; } if (!was) return null; const q = this.gemeint(was, true); if (q) return q; const O = (this.spiel.O?.alle || []).find((o) => this.spiel.name(o).toLowerCase() === String(was).toLowerCase()); return O ? { p: { x: O.x, z: O.z, y: O.basis || 0 }, name: this.spiel.name(O) } : null; }
  nameVon(q) { return q.w ? this.wesen.ruf(q.w) : q.b.n[l()]; }
  /** Der Gedanke hinter etwas, das schon dasteht */
  gedanke(q) { if (q.w) return q.w.d; if (q.b.g.d) return q.b.g.d; const g = q.b.g, G = { s: g.s, hoch: Number((g.hoch || 1).toFixed(2)), ecken: g.ecken, tuerme: g.tuerme }; return pruefe({ b: q.b.was, g: G, ...(g.stoff ? { st: g.stoff } : {}), ...(g.farbe ? { fa: g.farbe } : {}), ...(g.stimmung === 'grusel' ? { sm: 'grusel' } : {}), gr: g.gross }); }
  /** „größer“, „rot“, „gib ihm Flügel“ */
  aendere(q, M, text) {
    if (q.b && !q.b.g.d && !M.teil && !M.an && !M.k && !M.brennt && !M.schwebt && !M.dreht && !M.leuchtet) return this.bauh._alt(text) === 'unklar' ? { text: t('schUnklar') } : null; if (M.dreh && q.b) { q.b.d += Math.PI / 2; q.b._c = undefined; this.bauh._weg(q.b); return { text: t('schGeaendert') }; } if (M.dreh && q.w) { q.w.yaw += Math.PI; return { text: t('schGeaendert') }; } if (M.naeher) { const P = this.app.player.pos, a = this.app.rig.bearing; if (q.w) { q.w.modus = 'kommt'; return { text: this.fuell('schFolgt', this.nameVon(q)) }; } const W = this.platzAn(q.b.g.d || { r: 'fels' }, P.x + Math.sin(a) * (q.b.R + 5), P.z - Math.cos(a) * (q.b.R + 5)); this.bauh._weg(q.b); Object.assign(q.b, W, { _c: undefined }); this.bauh._grund(); this.bauh._boden(q.b); return { text: t('schGeaendert') }; }
    if (M.tempo && q.w) { q.w.l.v *= M.tempo; return { text: t('schGeaendert') }; } const d = structuredClone(this.gedanke(q)); if (M.mal) d.gr = klemm((d.gr || 1) * M.mal, 0.05, 12); for (const k of ['st', 'fa', 'sm', 'schwebt', 'brennt', 'dreht', 'raucht', 'glimmt', 'leuchtet', 'aus', 'text']) if (M[k]) d[k] = M[k]; if (M.st && !M.fa) delete d.fa; if (M.teil) d.teil = [...new Set([...(d.teil || []), ...M.teil])]; if (M.an) d.an = [...(d.an || []), ...M.an]; if (M.k) d.k = { ...(d.k || {}), ...M.k }; if (M.zahl) d.zahl = M.zahl; if (M.neu && q.b) q.b.g.s = 1 + Math.floor(Math.random() * 2 ** 30); this.ersetze(q, d); this.geist?.merke(d, 0.3, 'wunsch'); return { text: t('schGeaendert') };
  }
  /** Etwas wird etwas anderes, am selben Platz. Bekommt ein Haus Beine, läuft es los */
  ersetze(q, d0, extra = {}) {
    const d = pruefe(d0); if (!d) return; const lebendig = lebt(d) || fahrbar(d); if (q.w && lebendig) { this.wesen.wandle(q.w, d); if (fahrbar(d) && !lebt(d)) q.w.l = fahrbar(d); this.letzt = { w: q.w.i }; return; } const p = q.w || q.b, x = p.x, z = p.z, dreh = q.b ? q.b.d : q.w.yaw; if (q.w) this.wesen.weg(q.w); else if (!lebendig && q.b.g.d) { this.bauh._umbau(q.b, { g: { ...q.b.g, d } }); const n = dingName(d); q.b.n = { de: n.de, en: n.en }; this.letzt = { b: q.b.i }; return; } else { this.bauh._weg(q.b); this.bauh.s.L.splice(this.bauh.s.L.indexOf(q.b), 1); this.bauh._grund(); this.bauh._boden(q.b); }
    if (lebendig) { const r = setze(this, d, extra, { wo: { x, z } }); if (r?.w) r.w.yaw = dreh; } else { const b = this.bauh.ding({ d, W: { ...this.platzAn(d, x, z), d: dreh } }); if (b) this.letzt = { b: b.i }; }
  }
  allesWeg() { const w = this.welt; for (const b of [...this.bauh.s.L]) if (b.w === w && !(b.ziel?.art === 'heim')) b.ab = 1; for (const x of [...this.wesen.L]) if (x.welt === w) this.wesen.weg(x); if (this.see.some((g) => g.w === w)) { this.see = this.see.filter((g) => g.w !== w); this._seen(); } this.letzt = null; }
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
  sprich(w, x) { const S = this.spiel, g = w.l.c === 'unheimlich'; if (S.stimme.an) try { S.stimme.sprich(x, S.stimme.profil({ a: w.i * 37 + 11, g: REZEPTE[w.d.r]?.g === 'f' ? 1 : 0, s: w.i % 5 }, getLanguage(), { k: g ? 1 : 0 }), { wo: () => [w.x, w.y + 1.5, w.z], hall: g ? 0.5 : 0.18, wer: `w${w.i}`, v: 1 }); } catch { /* dann eben nur geschrieben */ } }
  rede(w) {
    const S = this.spiel, g = w.l.c === 'unheimlich', L = g ? ['schGrusel1', 'schGrusel2', 'schGrusel3'] : ['schGerede1', 'schGerede2', 'schGerede3', 'schGerede4', 'schGerede5', 'schGerede6'], x = w.rede?.[l()] || (!g && this.bauer.sagt(w) && !(w.sagte % 3) && this.bauer.sagt(w)) || t(L[(w.i + (w.sagte = (w.sagte ?? -1) + 1)) % L.length]), n = this.wesen.ruf(w); S.karte(n, x, [[t('schFolge'), () => { S._redeZu(); this.wesen.befehl('folgen', w.ruf?.toLowerCase() || w.d.r); }], [t('schWarte'), () => { S._redeZu(); w.modus = 'bleibt'; w.t = 1e9; }], [t('schTanze'), () => { S._redeZu(); w.modus = 'tanzt'; w.t = 8; }], [t('schTschuess'), () => { S._redeZu(); if (w.modus === 'bleibt') w.modus = 'streift'; }]], g); S.redet.wesen = w; S.redet.p = { x: w.x, z: w.z }; this.sprich(w, x);
  }
}
/** Wofür ein Teil da ist, ohne das Nebenbei */
const WERKTEIL = (n) => (WT[n].art === 'ziel' && !['kammer', 'aussicht'].includes(n) ? WT[n].gibt.filter((f) => f !== 'wasser').slice(0, 1) : []);
export { einfach, loese };
