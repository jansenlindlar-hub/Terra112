// Das Spiel in der Welt von GENESIS. Es drängt sich nicht auf: Wer nur wandern will, merkt davon kaum etwas. Wer einem Licht
// folgt, einen Ort betritt, jemanden anspricht oder einen Stein berührt, gerät hinein – und es wird tiefer, je weiter man geht.
//
// Hier laufen die Fäden zusammen: Orte entdecken und wecken (raetsel.js), Leute und ihre Geschichten (leben.js), Funken
// sammeln, Fähigkeiten freischalten, Ereignisse an den Orten. Gezeichnet wird mit leuchten.js, gespeichert im Speicher der App.

import { Spielplatz } from './spiele/index.js';
import { Abenteuer } from './abenteuer/index.js';
import { Bauhuette } from './bauhuette/bauhuette.js';
import { Schoepfung } from './schoepfung/index.js';
import './spiel_texte.js';
import { t, getLanguage } from '../../ui/i18n.js';
import { toast, veil } from '../../ui/feedback.js';
import { stimmRegler } from '../../ui/stimmregler.js';
import { bus } from '../../core/events.js';
import { Gelaende } from '../../evolve/orte.js';
import { karte } from './karte.js';
import { FUNDE } from './unten/funde.js';
import { GENRES, GRUNDGENRES, genre } from '../../evolve/genres.js';
import { oklch } from '../../evolve/color.js';
import { FERN, Leben, STUNDE } from './leben.js';
import { sag } from './geschichten.js';
import { Leuchten } from './leuchten.js';
import { kuesteMenue } from './pruefung/menue.js';
import { bauerMenue } from './schoepfung/bauer.js';
import { Glocke } from './musik/glocke.js';
import { RAETSEL, hash } from './raetsel.js';
import { Gespraech, tatsachen } from './gespraech.js';
import { Ohr, Stimme } from '../../stimme/stimme.js';
import { Tiefe, leer as untenLeer, pruefe as untenPruefe, liesOrt } from './unten/tiefe.js';

/** Was es wofür gibt: Zahl der Funken → Fähigkeit. Danach alle sechs Funken ein weiterer Wunsch. */
const LOHN = [[1, 'spur'], [2, 'sprung'], [3, 'freund'], [5, 'blumen'], [7, 'innen'], [9, 'portal'], [12, 'zeit'], [15, 'wunsch'], [19, 'sterne'], [24, 'wunsch']];
const lohn = (n) => LOHN.find((x) => x[0] === n)?.[1] || (n > 24 && (n - 24) % 6 === 0 ? 'wunsch' : null), naechster = (n) => LOHN.find((x) => x[0] > n) || [24 + 6 * (Math.floor((n - 24) / 6) + 1), 'wunsch'];
const BILD = { spur: 'M4 19c4-1 5-5 8-7s6-1 8-6M7 20h.01M11 16h.01M15 12h.01M19 7h.01', sprung: 'M12 20V6M6 12l6-7 6 7M5 21h14', freund: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3', blumen: 'M12 12c0-4 4-6 4-9M12 12c-4 0-6-4-9-4M12 12c4 0 6 4 9 4M12 12c0 4-4 6-4 9', innen: 'M5 21V9a7 7 0 0114 0v12M9 21V10a3 3 0 016 0v11', portal: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7a5 5 0 100 10 5 5 0 000-10z', zeit: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l4 2', wunsch: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z', sterne: 'M4 20L14 6M9 21l8-11M14 6l1 3 3-1-3-1-1-3-1 3z', wach: 'M12 21V9M12 9c-5 0-7-3-7-6 4 0 7 2 7 6zM12 12c4 0 6-2 6-5-3 0-6 1-6 5z' };
/** Diese Sätze erzählt niemand laut: Sie beschreiben, was zu sehen ist */
const ERZAEHLT = new Set(['stille_1', 'stille_fund', 'finde_fund', 'lied_fund', 'du_not']);
const fuell = (key, ...a) => a.reduce((s, x, i) => s.replace(`{${i}}`, x), t(key)), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }, glatt = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); }, SCHLUESSEL = 'genesis.spiel';

/** Beginnt die App mit dem Flug in diese Welt oder am Globus? Das muss schon vor allem anderen feststehen, darum liegt es im localStorage */
const auftaktSchalter = (h) => { const aus = () => { try { return localStorage.getItem('terra.auftakt') === 'aus'; } catch { return false; } }, b = h('button', { class: 'ghost', type: 'button', text: t(aus() ? 'spAus' : 'spAn') }); b.classList.toggle('is-on', !aus()); b.addEventListener('click', () => { try { if (aus()) localStorage.removeItem('terra.auftakt'); else localStorage.setItem('terra.auftakt', 'aus'); } catch { /* ohne Speicher bleibt er an */ } b.textContent = t(aus() ? 'spAus' : 'spAn'); b.classList.toggle('is-on', !aus()); }); return h('div', {}, h('div', {}, t('auSchalter'), h('small', { text: t('auSchalterInfo') })), b); };

export class Spiel {
  constructor({ app, gen }) { this.app = app; this.gen = gen; this.s = this._leer(); this.stimme = new Stimme({ scape: app.sound }); this.ohr = new Ohr(); this.t = 0; this.an = false; this.leben = null; this.R = new Map(); this._baue(); this.tiefe = new Tiefe(this); this.platz = new Spielplatz({ app, gen, spiel: this }); this.aben = new Abenteuer({ app, gen, spiel: this }); this.bauh = new Bauhuette(this); this.schoepf = new Schoepfung(this); this.geladen = this._lade(); bus.on('player:step', () => { if (this.an && this.kann('blumen')) this._blume(); }); app.input.onTap = (x, y) => this._tipp(x, y); }
  _leer() { return { v: 1, funken: 0, entdeckt: {}, wach: {}, frei: {}, wuensche: 0, faden: null, leben: null, wall: 0, gesehen: {}, aus: {}, unten: untenLeer() }; }
  kann(k) { return !!this.s.frei[k]; }
  get de() { return getLanguage() === 'de'; }
  name(o) { return (this.de ? o.name.de : o.name.en) || o.name.de; }

  // ──────────────────────────────────────────────────────────────── Merken ──

  /** Wer in einer anderen Welt aufhört, soll dort wieder ankommen. In einer Höhle unter ihr zählt der Eingang */
  _merkeDort() {
    if (this.app.state !== 'world') return; const p = this.place, R = this.tiefe.unten?.region, r = (v) => Math.round(v * 10) / 10; if (R) { const T = R.p?.O.hoehle; if (T) this.s.dort = [R.weltId, r(T.x + Math.sin(T.dreh) * 1.7), r(T.z + Math.cos(T.dreh) * 1.7), Number(Math.atan2(Math.sin(T.dreh), -Math.cos(T.dreh)).toFixed(3))]; return; }
    if (!p || this.tiefe.unten) return; if (!p.welt) { if (this.schoepf._zurueck) this.s.dort = undefined; return; } if (this.app.guide?.active) return; const P = this.app.player.pos; this.s.dort = [p.welt, r(P.x), r(P.z), Number((this.app.rig.bearing % 6.2832).toFixed(3))];
  }
  async _lade() { try { const j = await this.app.store?.get(SCHLUESSEL, null); if (j?.v === 1) { const n = (x, a, b) => Math.min(b, Math.max(a, Number(x) || 0)), M = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 2000).filter(([k]) => /^[\w-]{1,24}$/.test(k)).map(([k, v]) => [k, n(v, 0, 1e15)])); this.s = { v: 1, funken: n(j.funken, 0, 1e6) | 0, entdeckt: M(j.entdeckt), wach: M(j.wach), frei: M(j.frei), wuensche: n(j.wuensche, 0, 1e4) | 0, faden: Number.isInteger(j.faden) ? j.faden : null, leben: j.leben, wall: n(j.wall, 0, 1e15), gesehen: M(j.gesehen), aus: M(j.aus), unten: untenPruefe(j.unten), zuletzt: Array.isArray(j.zuletzt) && j.zuletzt.length === 3 && j.zuletzt.every((x) => Number.isFinite(x) && Math.abs(x) < 1e6) ? j.zuletzt : undefined, dort: Array.isArray(j.dort) && j.dort.length === 4 && /^w\d{1,4}$/.test(j.dort[0]) && j.dort.slice(1).every((x) => Number.isFinite(x) && Math.abs(x) < 1e6) ? j.dort : undefined, tiefort: liesOrt(j.tiefort) }; this.platz.lies(j.platz); this.aben.lies(j.abenteuer); this.schoepf.lies(j.schoepfung); this.bauh.lies(j.bauten); this.stimme.an = !this.s.aus.stimme; } } catch { /* dann beginnt es neu */ } }
  sichere(now = false) { if (!now && this.t - (this._gesichert || 0) < 12) return; this._gesichert = this.t; if (this.leben) this.s.leben = this.leben.toJSON(); this.s.platz = this.platz.zustand(); this.s.abenteuer = this.aben.zustand(); this.s.bauten = this.bauh.zustand(); this.s.schoepfung = this.schoepf.zustand(); if (this.place && !this.place.welt && !this.tiefe.unten && this.app.state === 'world' && !this.app.guide?.active) { const P = this.app.player.pos; this.s.zuletzt = [Math.round(P.x * 10) / 10, Math.round(P.z * 10) / 10, Number((this.app.rig.bearing % 6.2832).toFixed(3))]; } this._merkeDort(); this.tiefe.merke(); this.s.wall = Date.now(); try { this.app.store?.set(SCHLUESSEL, this.s); } catch { /* beim nächsten Mal */ } }
  async vergiss() { this.s = this._leer(); this.tiefe.ort(undefined); this.leben = null; this.platz.lies(null); this.aben.lies(null); this.schoepf.lies(null); this.bauh.lies(null); this.R.clear(); try { await this.app.store?.set(SCHLUESSEL, this.s); } catch { /* egal */ } }

  // ───────────────────────────────────────────────────────── Kommen und Gehen ──

  betritt(place) {
    this.platz.betritt(place); this.aben.betritt(place); this.place = place; this.O = place.orte; this.L = new Leuchten(this.app.engine); this.K = new Glocke(this.app.sound); this.an = true; this.el.hidden = false; this.R.clear(); this.war = null; this.still = 0; this.szene = null; this.naechste = 25; this.pfad = []; this.bluet = []; this.app.player.sprung = this.kann('sprung') ? 1.95 : 1;
    const snap = place.snap; this.geladen.then(() => { if (!this.an) return; if (this.place === place) { this.bauh.betritt(place); this.schoepf.betritt(place); } const W = this._welt(snap); if (!this.leben) { this.leben = new Leben({ seed: snap.seed, stand: this.s.leben, welt: W }); this.G = new Gespraech(this.leben); this.G.gerede = (p) => this.tiefe.gerede(p); this.G.sprache = getLanguage; this.G.fakten = () => tatsachen(this); for (const id in this.s.wach) this.leben.wach.add(id); if (!this.s.leben) this.leben.weiter(24 * 21); else { const h = (Date.now() - this.s.wall) / 1000 / FERN; if (h > 0.2) { const n = this.leben.weiter(h); this.weg = { h, n: n.length }; if (h > 20) setTimeout(() => { if (this.an) this.sage(fuell('spNeuDu', h >= 47 ? fuell('spTage', Math.round(h / 24)) : h >= 23 ? t('spTag1') : fuell('spStunden', Math.round(h))), 6500); }, 9000); } } } else this.leben.setzeWelt(W); this.app.player.sprung = this.kann('sprung') ? 1.95 : 1; });
  }
  _welt(snap) { return { orte: (snap.orte || []).map((o) => ({ id: o.id, name: o.name, genre: o.genre.a, k: (o.g ||= genre(o.genre)).k, von: o.von, e: o.e })), werke: snap.arten.filter((a) => a.dom === 'gebilde' || a.dom === 'koerper').map((a) => a.name).slice(0, 40), geister: (snap.familie || []).map((x) => x.name) }; }
  neueWelt(snap) { if (this.leben) this.leben.setzeWelt(this._welt(snap)); }
  verlasse() { if (!this.an) return; this.tiefe.ort(undefined); this.platz.verlasse(); this.aben.verlasse(); this.an = false; this.sichere(true); this.schoepf.verlasse(); this.bauh.verlasse(); this.tiefe.unten = this.gen.unten = null; this.gen.evo?.tauche?.(false); this.tiefe._hud(); this.tiefe.schwarz.classList.remove('is-on'); this.sichere(true); this._redeZu(); this.stimme.schlaf(); this.blase.classList.remove('is-on'); for (const r of this.R.values()) r.ende?.(); this.R.clear(); this.L.dispose(); this.L = null; this.el.hidden = true; this.place = null; this.app.player.sprung = 1; }

  // ─────────────────────────────────────────────────────────────── Anzeige ──

  _baue() {
    const E = (this.el = el('div')); E.id = 'spiel'; E.hidden = true; this.titel = el('div', 'sp-titel'); this.titel.append(el('b'), el('span')); this.knopf = el('button', 'sp-knopf'); this.knopf.type = 'button'; this.rede = el('div', 'sp-rede'); this.sagt = el('div', 'sp-sag'); this.blase = el('div', 'sp-blase'); this.zielEl = el('div', 'sp-ziel'); this.zielEl.append(el('i'), el('span')); this.lohnEl = el('div', 'sp-lohn'); E.append(this.zielEl, this.blase, this.titel, this.sagt, this.knopf, this.rede, this.lohnEl); document.body.append(E); this.knopf.addEventListener('click', () => this._tu());
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./spiel.css', import.meta.url).href; document.head.append(l); addEventListener('keydown', (e) => { if (e.code === 'KeyF' && this.an) this._tu(); });
  }
  /** Der Name eines Ortes, groß und kurz */
  zeigeTitel(o, lang = false) { this.titel.children[0].textContent = this.name(o); const g = genre(o.genre); this.titel.children[1].textContent = fuell('spGenre', this.de ? g.de : g.en, o.von || 'GENESIS'); this.titel.classList.add('is-on'); clearTimeout(this._tt); this._tt = setTimeout(() => this.titel.classList.remove('is-on'), lang ? 6200 : 3200); }
  /** Ein leiser Satz */
  sage(text, ms = 5200) { this.sagt.textContent = text; this.sagt.classList.add('is-on'); clearTimeout(this._ts); this._ts = setTimeout(() => this.sagt.classList.remove('is-on'), ms); }
  /** Belohnung: Bild, Titel, Satz – und erst weiter, wenn man will */
  _belohne(bild, klein, titel, text) { const d = el('div'), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', BILD[bild] || BILD.wach); s.append(p); const b = el('button', '', t('spWeiter')); b.type = 'button'; d.append(s, el('small', '', klein), el('h2', '', titel), el('p', '', text), b); (this.warte ||= []).push(d); b.addEventListener('click', () => { this.lohnEl.classList.remove('is-on'); setTimeout(() => { this.warte.shift(); this._naechsteBelohnung(); }, 500); }); if (this.warte.length === 1) this._naechsteBelohnung(); }
  _naechsteBelohnung() { const d = this.warte[0]; if (!d) { this.lohnEl.replaceChildren(); delete document.body.dataset.sprich; const T = this._tDann; this._tDann = null; if (T) this.titelText(...T); return; } document.body.dataset.sprich = '1'; this.titel.classList.remove('is-on'); this.lohnEl.replaceChildren(d); this.lohnEl.classList.add('is-on'); }

  funke(n = 1) { for (let i = 0; i < n; i++) { this.s.funken++; const k = lohn(this.s.funken); if (!k) continue; if (k === 'wunsch') this.s.wuensche++; this.s.frei[k] = Date.now(); if (k === 'sprung') this.app.player.sprung = 1.95; const wer = this.place?.snap.familie?.[1]?.name || 'GENESIS'; this._belohne(k, t('spLohn'), t(`fr_${k}`), fuell(`fr_${k}_i`, wer)); } this.sichere(true); }

  // ───────────────────────────────────────────────────────────── Jedes Bild ──

  frame(dt) {
    if (!this.an || !this.L) return; if (this.tiefe.unten) { this.tiefe.frame(dt); return; } if (!this.O) return; if (this.place.welt) { this._andereWelt(dt); return; } const { app, L, O, s } = this, P = app.player.pos, cam = app.engine.camera; this.t += dt; L.leer(); const wo = O.wo(P.x, P.z), nah = []; this.gaeste = [];
    // Entdecken: Beim ersten Mal steht der Name groß in der Luft
    if (wo && wo.l < 1.12 && this.war !== wo.o.id) { const neu = !s.entdeckt[wo.o.id]; this.war = wo.o.id; if (neu) { s.entdeckt[wo.o.id] = Date.now(); this.gen.evo.besucht?.(wo.o.id); this.K.akkord(110 * 2 ** (hash(wo.o.id) % 7 / 12), [0, 7, 12, 16], 0.1); this.sichere(true); } this.zeigeTitel(wo.o, neu); this.hinweis = neu || !s.wach[wo.o.id] ? 7 : 0; } else if (!wo || wo.l > 1.5) this.war = null;
    for (const o of O.alle) this._ort(o, dt, P, cam, nah);
    if (this.leben) this.place.uhr = (this.leben.t + (this.phase ??= 9.5 - (this.leben.t % 24)) + 48) % 24; this.tiefe.oben(dt, P, L, nah, wo, this.place.dunkel);
    this._faeden(dt, P, nah); this._koennen(dt, P, cam, wo); if (wo && wo.k > 0.6) this._ereignis(dt, wo.o, P); else this.szene = null; this.place.flora.gaeste = this.gaeste;
    this.platz.frame(dt, L, nah); this.aben.frame(dt, L, nah); this.bauh.frame(dt, L, nah); this.schoepf.frame(dt, L, nah); this.auftakt?.frame(dt, L, nah); this.greifen(nah); if (this.redet?.p) { const g = this.redet.p, l = Math.hypot(g.x - P.x, g.z - P.z); if (l > 9) this._redeZu(); }
    this._uhr = (this._uhr || 0) + dt; if (this._uhr > 1 && this.leben) { const N = this.leben.weiter(this._uhr / STUNDE); this._uhr = 0; const e = N.find((x) => x.w && wo && x.o === wo.o.id); if (e && !this.redet) this.sage(sag(e.k, e.V, getLanguage(), e.v), 6000); this.sichere(); }
    this._fluestere(dt, P); this._ansprache(dt, P, wo); this._zeigeZiel(cam); L.zeig(cam);
  }

  /** In einer erschaffenen Welt (schoepfung/welten.js) gibt es keine besonderen Orte und keine Dörfer – nur, was gebaut wurde und dort lebt */
  _andereWelt(dt) {
    const { app, L } = this, P = app.player.pos, cam = app.engine.camera, nah = []; this.t += dt; L.leer(); this.gaeste = []; const u = this.schoepf.wetter.festeUhr; if (u !== null && u !== undefined) this.place.uhr = u; else if (this.leben) this.place.uhr = (this.leben.t + (this.phase ??= 9.5 - (this.leben.t % 24)) + 48) % 24; this._koennen(dt, P, cam, null); this.place.flora.gaeste = this.gaeste; this.platz.frame(dt, L, nah); this.bauh.frame(dt, L, nah); this.schoepf.frame(dt, L, nah); this.greifen(nah); if (this.redet?.p) { const g = this.redet.p; if (Math.hypot(g.x - P.x, g.z - P.z) > 9) this._redeZu(); }
    this._uhr = (this._uhr || 0) + dt; if (this._uhr > 1 && this.leben) { this.leben.weiter(this._uhr / STUNDE); this._uhr = 0; this.sichere(); } this._zeigeZiel(cam); L.zeig(cam);
  }

  /** Was liegt am nächsten? Nur das bekommt einen Knopf */
  greifen(nah) { const P = this.app.player.pos; let b = null, bd = 1e9; for (const d of nah) { const l = Math.hypot(d.x - P.x, d.z - P.z, (d.y - P.y - 1) * 0.6); if (l < (d.r || 3) && l < bd) { bd = l; b = d; } } this.nahes = nah; this.greif = this.redet || this.warte?.length ? null : b; this.knopf.classList.toggle('is-on', !!this.greif); if (this.greif) { const x = t(this.greif.was || 'spBeruehren'); if (this.knopf.textContent !== x) this.knopf.textContent = x; } }
  /** Die Welt oben verlassen, ohne das Spiel zu verlassen (Abstieg) – und wiederkommen */
  raus() { this.schoepf.raus(); this.platz.verlasse(); this.aben.verlasse(); for (const r of this.R.values()) r.ende?.(); this.R.clear(); this._blaseZu(); this.zielEl.classList.remove('is-on'); this.place = null; this.O = null; this.burst = null; this.regen = null; this.wink = null; }
  wechsel(place) { this.platz.betritt(place); if (!place.welt) this.aben.betritt(place); this.place = place; this.O = place.orte; this.bauh.hinauf(); this.bauh.betritt(place); this.schoepf.betritt(place); this.war = null; this._mk = null; for (const p of this.leben?.leute || []) p._p = null; this.app.player.sprung = this.kann('sprung') ? 1.95 : 1; if (this.leben && !place.welt) this.leben.setzeWelt(this._welt(place.snap)); }

  /** Eine Karte mit freiem Text und eigenen Antworten: [[Aufschrift, Tat]…] */
  karte(name, text, W, tief = false) { this.redet = { wer: null, p: null }; document.body.dataset.sprich = '1'; const w = el('div', 'wahl'); for (const [x, tu] of W) { const b = el('button', '', x); b.type = 'button'; b.addEventListener('click', tu); w.append(b); } this.rede.classList.toggle('ist-tief', tief); this.rede.replaceChildren(el('b', '', name), el('p', '', text), w); this.rede.classList.add('is-on'); }
  /** Erzählt etwas als Untertitel. art: 'rede' jemand spricht, 'leise' ein Hinweis, 'tief' eine Stimme im Kopf */
  erzaehle(text, art = 'leise') { this.sagt.classList.toggle('ist-tief', art === 'tief'); this.sage(text, 2600 + text.length * (art === 'leise' ? 62 : 78)); }
  /** Große Schrift oben. Liegt gerade eine Belohnungskarte da, wartet sie, bis die Karte weg ist */
  titelText(a, b) { if (this.warte?.length) { this._tDann = [a, b]; return; } this.titel.children[0].textContent = a; this.titel.children[1].textContent = b; this.titel.classList.add('is-on'); clearTimeout(this._tt); this._tt = setTimeout(() => this.titel.classList.remove('is-on'), 5200); }
  blaseText(text, ms) { this.sagt.classList.remove('ist-tief'); this.sage(text, ms); }

  /** Farbe im Ton des Ortes; x: 0 … 1 durch seine Palette */
  _farbe(o) { const g = (o.g ||= genre(o.genre)); return (x) => { const c = [0, 0, 0], i = Math.floor(x * 2.99) % g.h.length; oklch(0.74, 0.17, x < 0.12 ? o.farbe[0] : g.h[i], c); return c; }; }
  /** Wo das Herz eines Ortes schwebt: vor dem Wahrzeichen, dort, wo der Weg ankommt */
  _herz(o) { const da = !!o._E; if (o._hz && (o._hz.da || !da)) return o._hz; const h = da && o._E.schichten.find((q) => q.rolle === 'herz'), r = h ? h.gross * (h.fuss ?? 0.35) * 1.05 + 1.5 : 8, lz = Math.min(o.R * 0.55, Math.max(10, r + 8)), [x, z] = Gelaende.hinaus(o, 0, lz); return (o._hz = { x, z, y: da ? this.O.hoehe(x, z) : o.basis, lx: 0, lz, da }); }

  _ort(o, dt, P, cam, nah) {
    const { L, s } = this, d = Math.hypot(o.x - P.x, o.z - P.z); if (d > 3400) return; const wach = !!s.wach[o.id], F = (o.f ||= this._farbe(o)), H = this._herz(o), tt = this.t;
    if (wach) { L.strahl(H.x, H.y - 1, H.z, H.x, H.y + 420, H.z, 0.9 + d * 0.0022, F(0), 0.5 + 0.1 * Math.sin(tt * 0.8), true); } else if (d < 1100 && !s.entdeckt[o.id]) L.strahl(H.x, H.y, H.z, H.x, H.y + 160, H.z, 0.5 + d * 0.0016, F(0), 0.1 * glatt(1100, 500, d) * (0.6 + 0.4 * Math.sin(tt * 0.5)), true);
    if (!o.da || d > o.R * 2.6) { const r = this.R.get(o.id); if (r) { r.ende(); this.R.delete(o.id); } return; }
    // Das Herz
    const y = H.y + 2 + 0.18 * Math.sin(tt * 0.9); L.kristall(H.x, y, H.z, wach ? 1.9 : 1.35, tt * (wach ? 0.5 : 0.15), F(0.05), wach ? 1.7 : 0.35); L.punkt(H.x, y, H.z, wach ? 5.5 : 1.6, F(0.05), wach ? 0.8 : 0.16 + 0.07 * Math.sin(tt * 1.4)); if (wach) for (let i = 0; i < 9; i++) { const a = tt * 0.35 + i * 0.7, r = 2.2 + 0.7 * Math.sin(tt * 0.6 + i), hh = ((tt * 0.22 + i / 9) % 1) * 7; L.punkt(H.x + Math.cos(a) * r, H.y + 0.5 + hh, H.z + Math.sin(a) * r, 0.35, F(i / 9), 0.9 * (1 - hh / 7)); }
    if (!wach) { if (this.aben.lauf?.o !== o) this._raetsel(o, dt, P, cam, H, F, nah); } else if (o.auf === undefined) o.auf = 1; if (o.auf !== undefined && o.auf < 1) o.auf = Math.min(1, o.auf + dt * 0.12); if (this.leben) this._leute(o, dt, P, nah, F);
    { const f = s.unten.gefallen; if (wach && f?.art === 'licht' && f.x === o.id && Math.hypot(P.x - H.x, P.z - H.z) < 6) nah.push({ x: H.x, y: H.y + 1.5, z: H.z, r: 5.5, was: 'spLoeschen', tu: () => { this.R.delete(o.id); this.tiefe.loesche(o); } }); }
    if (this.kann('innen') && o === this.O.alle[0]) this._tor(o, P, nah, F);
  }

  _raetsel(o, dt, P, cam, H, F, nah) {
    let r = this.R.get(o.id); if (!r) { const g = (o.g ||= genre(o.genre)), art = g.raetsel[hash(o.id) % g.raetsel.length], T = g.klang, f0 = 196 * 2 ** T[0] * 2 ** ((hash(o.id) % 5) / 12), toene = Array.from({ length: 8 }, (_, i) => f0 * 2 ** ((T[3][i % T[3].length] + 12 * Math.floor(i / T[3].length)) / 12)); r = new RAETSEL[art]({ o, O: this.O, K: this.K, stufe: Object.keys(this.s.wach).length, H, farbe: F, toene }); r.art = art; r.onschritt = (a, b) => { if (b > 1) this.sage(fuell('spStand', a, b), 1800); }; r.onfertig = () => this.wecke(o); this.R.set(o.id, r); }
    r.update(dt, P, this.L, cam); for (const d of r.dinge()) nah.push(d); const l = Math.hypot(P.x - H.x, P.z - H.z); if (this.hinweis > 0 && l < Math.max(24, o.R * 0.5)) { this.hinweis -= dt; if (this.hinweis <= 5.5 && !this._gesagt?.has(o.id)) { (this._gesagt ||= new Set()).add(o.id); this.sage(t(`spH_${r.art}`), 9000); } }
  }

  /** Ein Ort erwacht: Licht läuft über den Boden, Schwebendes steigt, eine Säule steht bis in den Himmel */
  wecke(o) {
    if (this.s.wach[o.id]) return; this.s.wach[o.id] = Date.now(); this.R.get(o.id)?.ende(); this.R.delete(o.id); const H = this._herz(o), F = o.f, T = (o.g ||= genre(o.genre)).klang; this.O.licht(H.x, H.z, o.R * 1.5, F(0.05).map((x) => x * 1.6), 2.2, 30); setTimeout(() => this.O.licht(H.x, H.z, o.R * 1.5, F(0.6).map((x) => x * 1.4), 1.6, 38), 1100); this.K.akkord(98 * 2 ** T[0], [0, T[3][1] ?? 4, T[3][3] ?? 7, 12, 16, 19, 24], 0.13, 7); o.auf = 0; if (o.slot !== undefined) this.O.uniforms.uOrtM.value[o.slot].w = Math.min(1.8, (o.g.glut || 0.3) * 1.5 + 0.3); this.burst = { x: H.x, y: H.y + 2, z: H.z, t: 0, F };
    this.leben?.geweckt(o.id); this.app.haptic?.(20); setTimeout(() => { if (!this.an) return; this._belohne('wach', `${this.s.funken + 1} ${t(this.s.funken ? 'spFunken' : 'spFunke')}`, fuell('spGeweckt', this.name(o)), t('spGewecktSub')); this.funke(1); }, 5200); this.sichere(true);
  }

  // ──────────────────────────────────────────────────────────────────── Leute ──

  _leute(o, dt, P, nah, F) {
    const K = (this._mk && this._mkt === this.place.flora.kinds.length ? this._mk : ((this._mkt = this.place.flora.kinds.length), (this._mk = this.place.flora.kinds.filter((k) => k.a.dom === 'mensch' && !k.geist && k.gang)))); if (!K.length) return; const L = this.leben.an(o.id);
    for (const p of L.slice(0, 14)) { if (p._bau) continue;
      if (p._o !== o.id || !p._p) { const f = this.leben.faeden.find((q) => q.art === 'suche' && q.d.b === p.i), h = hash(`${p.i}${o.id}`), a = (h % 628) / 100, r = o.R * (f ? 0.92 : 0.2 + 0.5 * ((h >>> 9) % 100) / 100), [x, z] = Gelaende.hinaus(o, Math.sin(a) * r, Math.cos(a) * r), q = { x, z, y: 0 }; this.O.schiebe(q, 0.7, this.O.hoehe(x, z)); p._o = o.id; p._p = { x: q.x, z: q.z, bx: q.x, bz: q.z, yaw: a, w: 0 }; }
      const q = p._p, d = Math.hypot(q.x - P.x, q.z - P.z), nahe = d < 4.6 || this.redet?.wer === p; let geht = false;
      if (p._folgt) { const l = Math.max(d, 0.01); if (d > 3) { geht = true; const v = Math.min(5.2, 1.2 + (d - 3) * 0.9) * dt, n = { x: q.x + ((P.x - q.x) / l) * v, z: q.z + ((P.z - q.z) / l) * v }; this.O.schiebe(n, 0.45, 0); q.x = n.x; q.z = n.z; q.yaw = Math.atan2(P.x - q.x, P.z - q.z); } if (d > 90) p._folgt = false; } else
      if (nahe) { const z = Math.atan2(P.x - q.x, P.z - q.z); q.yaw += Math.atan2(Math.sin(z - q.yaw), Math.cos(z - q.yaw)) * Math.min(1, dt * 5); } else if (d < 90) { q.w -= dt; if (q.w < 0) { q.w = 4 + 9 * Math.random(); q.zx = q.bx + (Math.random() - 0.5) * 9; q.zz = q.bz + (Math.random() - 0.5) * 9; } const dx = (q.zx ?? q.x) - q.x, dz = (q.zz ?? q.z) - q.z, l = Math.hypot(dx, dz); if (l > 0.3) { geht = true; const v = Math.min(l, 0.75 * dt), n = { x: q.x + (dx / l) * v, z: q.z + (dz / l) * v }; if (!this.O.schiebe(n, 0.45, 0)) { q.x = n.x; q.z = n.z; } else q.w = 0; const z = Math.atan2(dx, dz); q.yaw += Math.atan2(Math.sin(z - q.yaw), Math.cos(z - q.yaw)) * Math.min(1, dt * 3); } }
      const k = K[p.a % K.length], sc = p.klein ? 0.62 : 1, y = this.O.hoehe(q.x, q.z); p._y = y; p._h = k.height * sc; if (d < 9 && d > 3 && this.leben.anliegen(p)) this._vorab(p); this.gaeste.push({ k, x: q.x, y: y + (geht ? 0.05 * Math.abs(Math.sin(this.t * 7 + p.i)) : 0), z: q.z, yaw: q.yaw, s: sc }); const kopf = y + k.height * sc + 0.45; if (this.leben.anliegen(p)) this.L.punkt(q.x, kopf + 0.06 * Math.sin(this.t * 2 + p.i), q.z, 0.5, [1, 0.72, 0.32], 0.9); if (d < 7) nah.push({ x: q.x, y: y + 1, z: q.z, r: 3.4, was: 'spReden', tu: () => this._spreche(p) });
    }
  }
  _satz(g) { const l = getLanguage(), V = { ...g.V }; if (V.d?.e) V.d = sag(V.d.e.k, V.d.e.V, l, V.d.e.v); return sag(g.k, V, l, g.v); }
  /** Hörprobe zum Regler „Lautstärke der Stimmen“ in den Einstellungen */
  stimmProbe() { const l = getLanguage(), S = this.stimme; this.app.sound.unlock(); if (S.an) S.sprich(l === 'de' ? 'Hallo. So laut spreche ich jetzt.' : 'Hello. This is how loud I am now.', S.profil({ a: 5, g: 0, s: 0.2 }, l), { v: 1, hall: 0.1, wer: 'probe' }).catch(() => {}); }
  /** Wie diese Person gerade klingt */
  _klang(p, mehr = {}) { const o = this.O?.alle.find((q) => q.id === p.o), g = o && (o.g ||= genre(o.genre)); return this.stimme.profil(p, getLanguage(), { k: g?.k || 0, ...mehr }); }
  _hall(p) { const o = this.O?.alle.find((q) => q.id === p.o), g = o && (o.g ||= genre(o.genre)); return 0.12 + 0.6 * (g?.klang?.[2] ?? 0.4); }
  /** Lässt jemanden sprechen, von dort, wo er steht. text erscheint dabei Wort für Wort in ziel */
  _sprich(p, text, ziel = null, q = null, v = 1) {
    const W = text.split(' '), marke = (this._lies = ziel ? {} : this._lies), zeig = (D) => { if (!ziel) return; const t0 = performance.now(), lauf = () => { if (this._lies !== marke) return; const k = Math.min(1, (performance.now() - t0) / (D * 940)); ziel.textContent = W.slice(0, Math.max(1, Math.ceil(W.length * k))).join(' '); if (k < 1) setTimeout(lauf, 60); else this.app.avatars.krake?.gefuehl?.('ruhig', 1); }; lauf(); this.app.avatars.krake?.gefuehl?.('spricht', D); };
    return this.stimme.sprich(text, q || this._klang(p), { wo: () => (p._p ? [p._p.x, (p._y || 0) + 1.5, p._p.z] : null), hall: this._hall(p), wer: `p${p.i}`, v, anfang: zeig });
  }
  _spreche(p) { const g = p._g?.t > this.t - 90 ? p._g.g : this.leben?.sprich(p.i); p._g = null; if (!g) return; if (['ruhig', 'froh', 'hallo_kennt', 'traurig'].includes(g.k) && Math.random() < (p.unten === 2 ? 0.8 : this.s.unten.offen ? 0.42 : 0.12)) g.k = this.tiefe.gerede(p); this._blaseZu(); this.K.stufe(330, p.i % 6, 0.03, 0.5, 0.2); this._zeigeRede(g); }
  /** Was jemand gleich sagen wird, liegt schon bereit, wenn man vor ihm steht */
  _vorab(p) { if (p._g || !this.stimme.an || this.redet) return; const k = p.k, g = this.leben.sprich(p.i); if (!g) return; p._g = { g, t: this.t, k }; if (!ERZAEHLT.has(g.k)) this.stimme.bereite(this._satz(g), this._klang(p)); }
  _zeigeRede(g) {
    if (!g) { this._redeZu(); return; } const p = g.wer; this.redet = { wer: p, p: p._p, g }; document.body.dataset.sprich = '1'; const w = el('div', 'wahl'), l = getLanguage(); for (const [id, k] of g.wahl) { const b = el('button', '', sag(k, g.V, l, g.v) || k); b.type = 'button'; b.addEventListener('click', () => { if (id === 'ende') { this._redeZu(); return; } const f = g.f; const n = this.leben.waehle(g, id); if (id === 'ja' && f) this.s.faden = f.nr; this._zeigeRede(n); }); w.append(b); }
    this.rede.classList.remove('ist-tief'); if (!g.getan) for (const [id, x] of this.tiefe.wahl(p).reverse()) { const b = el('button', 'ist-tief', x); b.type = 'button'; b.addEventListener('click', () => { const n = this.tiefe.tu(p, id); n.getan = true; this._zeigeRede(n); }); w.prepend(b); }
    const text = this._satz(g), abs = el('p', ''), nur = el('b', '', p.n); abs.addEventListener('click', () => { this._lies = null; abs.textContent = text; }); this.rede.replaceChildren(nur, abs, w, this._eingabe(g)); this.rede.classList.add('is-on'); if (ERZAEHLT.has(g.k) || g.still) abs.textContent = text; else { if (!this.stimme.an) abs.textContent = text; else { abs.textContent = '…'; } this._sprich(p, text, abs); }
    if (g.sing) this._singt(p); if (g.zeig) { this.zeigOrt = { id: g.zeig, t: 18 }; } if (g.lohn) { if (this.s.faden === g.f?.nr) this.s.faden = null; this.sichere(true); if (g.lohn.funke) setTimeout(() => { this._redeZu(); this.K.akkord(220, [0, 4, 7, 12], 0.1); this.sage(`+1 ${t('spFunke')}`, 2600); this.funke(g.lohn.funke); }, 7600); }
  }
  /** Frei reden: tippen oder – wo das Gerät es kann – sprechen */
  _eingabe(g) {
    const z = el('form', 'sp-frei'), i = el('input'), m = el('button', 'sp-mikro'), sende = () => { const x = i.value.trim(); if (!x) return; i.value = ''; i.blur(); const n = this.G.hoere(g, x); if (n?.f && n.k === 'dank') this.s.faden = n.f.nr; this.app.avatars.krake?.welle?.([0.5, 0.8, 1], 0.7); this.sichere(true); this._zeigeRede(n); }; i.type = 'text'; i.placeholder = t('spSagEtwas'); i.maxLength = 160; i.autocomplete = 'off'; i.enterKeyHint = 'send'; i.setAttribute('aria-label', t('spSagEtwas')); i.addEventListener('keydown', (e) => e.stopPropagation()); z.addEventListener('submit', (e) => { e.preventDefault(); sende(); });
    m.type = 'button'; m.setAttribute('aria-label', t('spMikro')); m.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4"/></svg>'; m.hidden = !this.ohr.kann; m.addEventListener('click', () => { if (m.classList.contains('is-on')) { this.ohr.halt(); return; } this.stimme.still(); const alt = i.placeholder; if (this.ohr.hoer(getLanguage(), (x) => { i.value = x; }, (da, zu) => { m.classList.remove('is-on'); i.placeholder = alt; if (da && i.value.trim()) sende(); else if (zu) { m.hidden = true; i.placeholder = t('spMikroZu'); } })) { m.classList.add('is-on'); i.placeholder = t('spHoert'); } }); z.append(i, m); return z;
  }
  _redeZu() { const p = this.redet?.wer; this.redet = null; this._lies = null; this.ohr.halt(); if (p) this.stimme.halt(`p${p.i}`); if (!this.warte?.length) delete document.body.dataset.sprich; this.rede.classList.remove('is-on'); if (this.rede.contains(document.activeElement)) document.activeElement.blur(); }

  // ───────────────────────────────────────────────────── Von selbst: rufen, plaudern ──

  _blaseZeig(p, text, D) { this.blase.textContent = text; this.blase.classList.add('is-on'); this._bl = { p, bis: this.t + D + 1.2 }; }
  _blaseZu() { this._bl = null; this.blase.classList.remove('is-on'); }
  /** Wer vorbeikommt, wird ab und zu angesprochen; und wer beieinandersteht, redet miteinander, ob jemand zuhört oder nicht */
  _ansprache(dt, P, wo) {
    if (this._bl) { const { p } = this._bl, q = p._p && this._bild(p._p.x, (p._y || 0) + (p._h || 1.8) + 0.5, p._p.z); if (!q || this.t > this._bl.bis || this.redet) this._blaseZu(); else { this.blase.style.transform = `translate(${Math.min(innerWidth - 90, Math.max(90, q[0])).toFixed(0)}px, ${Math.max(96, q[1]).toFixed(0)}px) translate(-50%, -100%)`; } }
    if (this.redet) { const q = this.redet.p, r = this.app.rig; if (q) { const z = Math.atan2(q.x - P.x, P.z - q.z) + 0.42, d = Math.atan2(Math.sin(z - r.bearing), Math.cos(z - r.bearing)); if (r._idle > 0.6) { r.bearing += d * Math.min(1, dt * 1.7); r.pitch += (0.1 - r.pitch) * Math.min(1, dt * 1.2); } this.app.avatars.krake?.blick?.(q.x, (this.redet.wer._y || 0) + 1.6, q.z); } return; }
    if (!wo || !this.leben || this.s.aus.ruf) return; if (wo.l < 2 && !this._warm) { this._warm = true; this.stimme.waerme(getLanguage()); } this._still = (this._still ?? 12) - dt; if (this._still > 0 || this.stimme.redet || this.warte?.length) return;
    const L = this.leben.an(wo.o.id).filter((p) => p._p).map((p) => [Math.hypot(p._p.x - P.x, p._p.z - P.z), p]).sort((a, b) => a[0] - b[0]); if (!L.length) return; const [d, p] = L[0];
    if (d < 7.5 && !(p._ruf > this.t - 240)) { p._ruf = this.t; const g = this.G.ruf(p); this._still = 34 + 30 * Math.random(); if (!g) return; const x = this._satz(g); this._sprich(p, x, null, null, 0.9); this._blaseZeig(p, x, 1.4 + x.length * 0.06); return; }
    const Z = L.filter((x) => x[0] < 26); if (Z.length > 1 && Math.random() < 0.4) { const a = Z[0][1], b = Z.slice(1).map((x) => x[1]).sort((x, y) => Math.hypot(x._p.x - a._p.x, x._p.z - a._p.z) - Math.hypot(y._p.x - a._p.x, y._p.z - a._p.z))[0], S = this.G.zwei(a, b); this._still = 60 + 50 * Math.random(); if (S) { b._p.zx = a._p.x + 1.5; b._p.zz = a._p.z + 0.4; b._p.w = 14; a._p.w = 14; a._p.zx = a._p.x; a._p.zz = a._p.z; const [x, y] = S.map((g) => this._satz(g)); this._blaseZeig(a, x, 1.4 + x.length * 0.06); this._sprich(a, x, null, null, 0.8).then(() => { if (this.an && !this.redet) { this._blaseZeig(b, y, 1.4 + y.length * 0.06); this._sprich(b, y, null, null, 0.8); } }); } } else this._still = 9;
  }
  /** Jemand singt sein Lied (music.js liefert es, sobald GENESIS eines dafür hat) */
  _singt(p) { this.gen.sound?.lied?.(p, () => (p._p ? [p._p.x, (p._y || 0) + 1.5, p._p.z] : null), getLanguage()); }

  /** Aufgenommene Fäden: Was gefunden werden soll, liegt wirklich da */
  _faeden(dt, P, nah) {
    if (!this.leben) return; for (const f of this.leben.faeden) { if (!f.an || f.s !== 1) continue; const z = this.leben.ziel(f), o = z.ding && this.O.alle.find((q) => q.id === z.ort); if (!o?.da) continue; const n = f.art === 'lied' ? 3 : 1; f._p ||= Array.from({ length: n }, (_, i) => { const h = hash(`${f.nr}/${i}`), a = (h % 628) / 100, r = o.R * (0.35 + 0.6 * ((h >>> 10) % 100) / 100), [x, zz] = Gelaende.hinaus(o, Math.sin(a) * r, Math.cos(a) * r), q = { x, z: zz }; this.O.schiebe(q, 0.6, this.O.hoehe(x, zz)); return { x: q.x, z: q.z, y: this.O.hoehe(q.x, q.z), da: false }; });
      f._p.forEach((q, i) => { if (q.da) return; const y = q.y + 0.9 + 0.12 * Math.sin(this.t * 1.7 + i); this.L.kristall(q.x, y, q.z, 0.42, this.t, [1, 0.8, 0.45], 1.2); this.L.punkt(q.x, y, q.z, 1.7, [1, 0.72, 0.35], 0.55 + 0.25 * Math.sin(this.t * 2.6)); nah.push({ x: q.x, y, z: q.z, r: 2.8, was: 'spNehmen', tu: () => { q.da = true; const g = this.leben.gefunden(f.nr); this.K.akkord(330, [0, 7, 12 + i * 2], 0.1, 2.6); if (g) this.sage(sag(g.k, g.V, getLanguage()), 5600); this.sichere(true); } }); }); }
  }

  // ───────────────────────────────────────────────────────── Berühren und Zeigen ──

  _tu() { const g = this.greif; if (!g) return; this.greif = null; this.knopf.classList.remove('is-on'); g.tu(); }
  /** Man tippt auf etwas: Liegt dort (auf dem Bildschirm) etwas Erreichbares, gilt es */
  _tipp(x, y) { if (!this.an || this.redet || !this.nahes) return; const P = this.app.player.pos; let b = null, bd = 74; for (const d of this.nahes) { if (Math.hypot(d.x - P.x, d.z - P.z) > (d.r || 3) + 4.5) continue; const q = this._bild(d.x, d.y, d.z); if (!q) continue; const l = Math.hypot(q[0] - x, q[1] - y); if (l < bd) { bd = l; b = d; } } b?.tu(); }
  _bild(x, y, z) { const c = this.app.engine.camera, e = c.matrixWorldInverse.elements, p = c.projectionMatrix.elements, a = e[0] * x + e[4] * y + e[8] * z + e[12], b = e[1] * x + e[5] * y + e[9] * z + e[13], d = e[2] * x + e[6] * y + e[10] * z + e[14]; if (d > -0.2) return null; return [((p[0] * a) / -d * 0.5 + 0.5) * innerWidth, (0.5 - (p[5] * b) / -d * 0.5) * innerHeight, -d]; }
  /** Eine Raute zeigt den Weg – nur, wenn man darum gebeten hat */
  _zeigeZiel(cam) {
    const f = this.s.faden !== null && this.leben?.faeden.find((q) => q.nr === this.s.faden && q.an), z = f && this.leben.ziel(f); if (this.zeigOrt && (this.zeigOrt.t -= 0.016) < 0) this.zeigOrt = null; const zg = !this.zeigOrt && !z ? this.tiefe.ziel() : null, id = this.zeigOrt?.x !== undefined ? null : this.zeigOrt?.id || z?.ort || zg?.ort || this.s.zeig, o = id && this.O.alle.find((q) => q.id === id); let T = this.zeigOrt?.x !== undefined ? [this.zeigOrt.x, this.zeigOrt.y, this.zeigOrt.z] : null; if (o) { T = [o.x, this._herz(o).y + 4, o.z]; if (zg?.schacht && o._sch) T = [o._sch.x, (o._sch.y || o.basis) + 2, o._sch.z]; const w1 = z?.wer || zg?.wer, p = w1 && this.leben.person(w1), q = p?._o === o.id && p._p; if (q) T = [q.x, this.O.hoehe(q.x, q.z) + 2.6, q.z]; else if (f?._p) { const i = f._p.find((x) => !x.da); if (i) T = [i.x, i.y + 1.8, i.z]; } }
    const P = this.app.player.pos, d = T ? Math.hypot(T[0] - P.x, T[2] - P.z) : 0; if (!T || d < 6 || this.redet) { this.zielEl.classList.remove('is-on'); return; } let q = this._bild(...T); const W = innerWidth, H = innerHeight, m = 34; if (!q || q[0] < m || q[0] > W - m || q[1] < 90 || q[1] > H - 150) { const e = cam.matrixWorld.elements, dx = T[0] - cam.position.x, dz = T[2] - cam.position.z, r = dx * e[0] + dz * e[2], v = -(dx * e[8] + dz * e[10]), a = Math.atan2(r, v); q = [Math.min(W - m, Math.max(m, W / 2 + Math.sin(a) * W * 0.6)), Math.min(H - 170, Math.max(104, H * 0.42 - Math.cos(a) * H * 0.3))]; }
    this.zielEl.classList.add('is-on'); this.zielEl.style.transform = `translate(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px)`; const x = d > 950 ? `${(d / 1000).toFixed(1).replace('.', this.de ? ',' : '.')} km` : `${Math.round(d / 5) * 5} m`; if (this._zx !== x) { this._zx = x; this.zielEl.children[1].textContent = x; }
  }
  /** Bleibt man eine Weile stehen, ziehen ein paar Funken in die Richtung eines Ortes, den man noch nicht kennt */
  _fluestere(dt, P) { this.still = this.app.player.speed < 0.4 ? this.still + dt : 0; if (this.still > 14 && !this.wink && !this.redet) { let b = null, bd = 2600; for (const o of this.O.alle) if (!this.s.entdeckt[o.id]) { const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < bd) { bd = d; b = o; } } this.wink = b ? { o: b, t: 0 } : null; this.still = -30; } const w = this.wink; if (!w) return; w.t += dt; const l = Math.hypot(w.o.x - P.x, w.o.z - P.z), dx = (w.o.x - P.x) / l, dz = (w.o.z - P.z) / l, F = w.o.f || (w.o.f = this._farbe(w.o)); for (let i = 0; i < 14; i++) { const u = w.t * 0.55 - i * 0.07; if (u < 0 || u > 1) continue; const r = 1.6 + u * 24, q = 0.7 * Math.sin(u * 9 + i); this.L.punkt(P.x + dx * r - dz * q, P.y + 1.2 + 2.2 * u + 0.3 * Math.sin(u * 14 + i), P.z + dz * r + dx * q, 0.5, F(0.05), Math.sin(u * Math.PI)); } if (w.t > 4) this.wink = null; }

  // ───────────────────────────────────────────────────────────────── Fähigkeiten ──

  _koennen(dt, P, cam, wo) {
    const { L, t: T } = this, F = wo?.o.f || ((x) => [0.55 + 0.4 * x, 0.75, 1]); if (this.burst) { const b = this.burst; b.t += dt; for (let i = 0; i < 90; i++) { const a = i * 2.39996, v = 3 + (i % 7), u = b.t * (0.5 + 0.12 * (i % 5)), r = v * u * 1.5; L.punkt(b.x + Math.cos(a) * r, b.y + (6 + (i % 9)) * u - 2.1 * u * u, b.z + Math.sin(a) * r, 0.9, b.F((i % 9) / 9), Math.max(0, 1.3 - b.t / 4.2)); } if (b.t > 5.5) this.burst = null; }
    if (this.kann('spur')) { this._sp = (this._sp || 0) + dt; if (this._sp > 0.09 && this.app.player.speed > 0.7) { this._sp = 0; this.pfad.push([P.x + (Math.random() - 0.5) * 0.4, P.y + 0.15 + Math.random() * 0.9, P.z + (Math.random() - 0.5) * 0.4, 1, Math.random()]); if (this.pfad.length > 70) this.pfad.shift(); } for (const q of this.pfad) { q[3] -= dt * 0.2; if (q[3] > 0) L.punkt(q[0], q[1] + (1 - q[3]) * 0.6, q[2], 0.34 * q[3] + 0.1, F(q[4]), 0.75 * q[3]); } }
    if (this.kann('freund')) { const f = (this.fr ||= { x: P.x, y: P.y + 2, z: P.z }), z = this.O.alle.filter((o) => !this.s.entdeckt[o.id]).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0], l = z ? Math.hypot(z.x - P.x, z.z - P.z) : 1, zx = P.x + (z ? ((z.x - P.x) / l) * 1.5 : 0) + 1.5 * Math.cos(T * 0.7), zz = P.z + (z ? ((z.z - P.z) / l) * 1.5 : 0) + 1.5 * Math.sin(T * 0.7), q = 1 - Math.exp(-dt * 2.4); f.x += (zx - f.x) * q; f.y += (P.y + 2.1 + 0.3 * Math.sin(T * 1.3) - f.y) * q; f.z += (zz - f.z) * q; L.kristall(f.x, f.y, f.z, 0.3, T * 1.2, F(0.3), 1.5); L.punkt(f.x, f.y, f.z, 1.2, F(0.3), 0.75); }
    for (const b of this.bluet) { b[3] += dt; const g = glatt(0, 1.2, b[3]) * (1 - glatt(16, 20, b[3])), y = b[1] + 0.32 * g; for (let i = 0; i < 4; i++) { const a = b[4] + i * 1.571; L.punkt(b[0] + 0.1 * g * Math.cos(a), y, b[2] + 0.1 * g * Math.sin(a), 0.2 * g, F(b[5]), 0.8 * g); } L.punkt(b[0], y, b[2], 0.16 * g, [1, 0.85, 0.5], g); L.strahl(b[0], b[1], b[2], b[0], y, b[2], 0.012, [0.3, 0.8, 0.4], 0.5 * g); } while (this.bluet.length && this.bluet[0][3] > 20) this.bluet.shift();
    if (this.regen) { this.regen.t += dt; if (Math.random() < dt * 5 && this.regen.L.length < 16) { const a = Math.random() * 6.28, r = 120 + 380 * Math.random(); this.regen.L.push({ x: P.x + Math.cos(a) * r, z: P.z + Math.sin(a) * r, y: P.y + 260 + 120 * Math.random(), t: 0, w: Math.random() * 6.28, c: Math.random() }); } for (const m of this.regen.L) { m.t += dt; const u = m.t / 2.1, x = m.x + Math.cos(m.w) * 170 * u, z = m.z + Math.sin(m.w) * 170 * u, y = m.y - 190 * u; L.strahl(x, y, z, x - Math.cos(m.w) * 34, y + 38, z - Math.sin(m.w) * 34, 0.7, F(m.c), 1.6 * Math.sin(Math.min(1, u) * Math.PI), true); L.punkt(x, y, z, 9, F(m.c), Math.sin(Math.min(1, u) * Math.PI)); } this.regen.L = this.regen.L.filter((m) => m.t < 2.1); if (this.regen.t > this.regen.lang && !this.regen.L.length) this.regen = null; }
  }
  _blume() { const P = this.app.player.pos; if (this.app.player.mode !== 'walk' || this.bluet.length > 26) return; const y = this.place.h(P.x, P.z); if (y < 0.3) return; this.bluet.push([P.x + (Math.random() - 0.5) * 0.7, y, P.z + (Math.random() - 0.5) * 0.7, 0, Math.random() * 6.28, Math.random()]); }
  sterne(lang = 14) { this.regen = { t: 0, lang, L: [] }; this.K.akkord(440, [0, 7, 14, 19], 0.06, 5); }

  // ───────────────────────────────────────────────────────────────── Ereignisse ──

  /** An den Orten geschieht von Zeit zu Zeit etwas, auch ohne dass man etwas tut */
  _ereignis(dt, o, P) {
    const F = o.f, H = this._herz(o), { L } = this, fest = this.leben?.fest; if (fest && fest.o === o.id && fest.bis > this.leben.t) for (let i = 0; i < 26; i++) { const a = i * 2.39996, r = 4 + (i % 6) * 2.1, u = (this.t * 0.05 + i * 0.137) % 1; L.punkt(H.x + Math.cos(a + this.t * 0.05) * r, H.y + 1 + 16 * u, H.z + Math.sin(a + this.t * 0.05) * r, 0.9, [1, 0.68, 0.3], 0.95 * Math.sin(u * Math.PI)); }
    let S = this.szene; if (!S) { if ((this.naechste -= dt) > 0) return; const g = (o.g ||= genre(o.genre)), W = g.k === 1 ? ['stille', 'schwarm', 'welle'] : ['schwarm', 'welle', 'steigen', 'bluete', 'sterne']; S = this.szene = { art: W[Math.floor(Math.random() * W.length)], t: 0, o }; this.naechste = 45 + 60 * Math.random(); const T = g.klang, f = 130 * 2 ** T[0]; if (S.art === 'welle') { this.O.licht(H.x, H.z, o.R * 1.4, F(0.05), 1.3, 24); this.K.stufe(f, 0, 0.12, 5, 0.2); } if (S.art === 'sterne') this.sterne(8); if (S.art === 'stille') this.K.stufe(f / 2, 0, 0.16, 7, 0.05); if (S.art === 'bluete') this.K.akkord(f * 2, T[3].slice(0, 4), 0.05, 4); }
    S.t += dt; const u = S.t; if (S.art === 'schwarm') { const n = 64, a0 = glatt(0, 3, u) * (1 - glatt(13, 17, u)); for (let i = 0; i < n; i++) { const w = u * (0.5 + 0.02 * (i % 9)) + i * 0.098, r = o.R * (0.14 + 0.22 * (0.5 + 0.5 * Math.sin(u * 0.4 + i * 0.35))), y = H.y + 5 + (i % 16) * 1.9 + 7 * Math.sin(u * 0.33 + i * 0.2); L.punkt(o.x + Math.cos(w) * r, y, o.z + Math.sin(w) * r, 0.75, F((i % 7) / 7), 0.9 * a0); } if (u > 17) this.szene = null; }
    else if (S.art === 'steigen') { if (o.auf0 === undefined) o.auf0 = o.auf || 0; o.auf = o.auf0 + 1.6 * Math.sin(Math.min(1, u / 12) * Math.PI); if (u > 12) { o.auf = o.auf0; o.auf0 = undefined; this.szene = null; } } else if (S.art === 'bluete') { for (let i = 0; i < 70; i++) { const a = i * 2.39996, v = u * (0.35 + 0.05 * (i % 6)), r = 2 + v * (3 + (i % 8)), y = H.y + 9 + 6 * v - 1.15 * v * v; if (y > H.y) L.punkt(o.x + Math.cos(a) * r, y, o.z + Math.sin(a) * r, 0.7, F((i % 5) / 5), Math.max(0, 1 - u / 11)); } if (u > 11) this.szene = null; }
    else if (S.art === 'stille') { const k = Math.sin(Math.min(1, u / 9) * Math.PI); this.place.luft.S.dichte += 0.006 * k; if (o.slot !== undefined) this.O.uniforms.uOrtM.value[o.slot].w = (o.g.glut || 0.3) * (1 - 0.9 * k) * (Math.random() < 0.06 ? 0.2 : 1); if (u > 9) { if (o.slot !== undefined) this.O.uniforms.uOrtM.value[o.slot].w = o.g.glut; this.szene = null; } } else if (u > 10) this.szene = null;
  }

  /** Das Tor nach innen steht am ersten Ort (innen.js) */
  _tor(o, P, nah, F) { const [x, z] = Gelaende.hinaus(o, -13, this._herz(o).lz + 6), y = this.O.hoehe(x, z), T = this.t; for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283 + T * 0.25; this.L.punkt(x + Math.cos(a) * 2.1 * o.c, y + 2.7 + Math.sin(a) * 2.5, z - Math.cos(a) * 2.1 * o.s, 0.6, F((i % 6) / 6), 0.85); } this.L.punkt(x, y + 2.7, z, 5.5, [0.5, 0.75, 1], 0.4 + 0.12 * Math.sin(T)); nah.push({ x, y: y + 1.6, z, r: 3.6, was: 'spInnenRein', tu: () => this.gen.innen() }); }

  // ─────────────────────────────────────────────────────────────────────── Menü ──

  _vor(h) { const d = this.leben.t - h; return d < 2 ? t('spEben') : fuell('spVor', d >= 47 ? fuell('spTage', Math.round(d / 24)) : d >= 23 ? t('spTag1') : fuell('spStunden', Math.round(d))); }
  panel(body, h) {
    const s = this.s, O = (this.place?.welt ? null : this.O?.alle) || this.gen.snap.orte || [], n = Object.keys(s.entdeckt).filter((id) => O.some((o) => o.id === id)).length, w = Object.keys(s.wach).length; if (!O.length) return; const [zn, zk] = naechster(s.funken), S = [];
    body.append(h('h3', { text: t('spKarte') }), h('p', { class: 'muted', text: fuell('spOrte', n, O.length, w) }), karte(this, O, h)); body.append(h('p', { class: 'muted', text: `${s.funken} ${t(s.funken === 1 ? 'spFunke' : 'spFunken')} · ${fuell('spNaechstes', zn - s.funken, t(`fr_${zk}`))}` }));
    if (this.leben) { const L = this.leben.faeden.filter((f) => f.an), N = this.schoepf?.bauer?.offen?.() || []; body.append(h('h3', { text: t('spFaeden') })); if (!L.length && !N.length) body.append(h('p', { class: 'muted', text: t('spKeine') })); else body.append(h('div', { class: 'sp-liste' }, ...N.map((n) => h('div', {}, h('div', {}, n.text, h('small', { text: n.ort })), h('button', { class: 'ghost', type: 'button', text: t('bauHin'), onclick: () => { n.zeig(); this.app.ui.menu.close?.(); } }))), ...L.map((f) => { const V = this.leben.worte(f), z = this.leben.ziel(f), o = O.find((q) => q.id === z.ort), an = s.faden === f.nr, b = h('button', { class: 'ghost', type: 'button', text: t(an ? 'spLass' : 'spBrauch'), onclick: () => { s.faden = an ? null : f.nr; this.sichere(true); this.app.ui.menu.close?.(); } }); return h('div', {}, h('div', {}, sag(`f_${f.art}`, V, getLanguage()), h('small', { text: o ? this.name(o) : '' })), b); }))); }
    const K = Object.keys(s.frei).filter((k) => BILD[k]); if (K.length) { body.append(h('h3', { text: t('spFrei') }), h('div', { class: 'sp-liste' }, ...K.map((k) => h('div', {}, h('div', {}, t(`fr_${k}`), h('small', { text: fuell(`fr_${k}_i`, this.gen.snap.familie?.[1]?.name || 'GENESIS') })), k === 'sterne' && this.an ? h('button', { class: 'ghost', type: 'button', text: t('spSterneTu'), onclick: () => { this.sterne(20); this.app.ui.menu.close?.(); } }) : '')))); }
    kuesteMenue(this, body, h);
    if (this.kann('zeit') && this.an && this.place && this.leben) { const env = this.app.world.env, r = h('input', { type: 'range', min: '0', max: '24', step: '0.25', value: String(this.place.uhr), style: 'width:100%' }); r.addEventListener('input', () => { this.phase = Number(r.value) - (this.leben.t % 24); env._clock = 99; }); body.append(h('h3', { text: t('spZeit') }), r); }
    { const S = (k, an, aus) => { const b = h('button', { class: 'ghost', type: 'button', text: t(s.aus[k] ? 'spAus' : 'spAn') }); b.classList.toggle('is-on', !s.aus[k]); b.addEventListener('click', () => { s.aus[k] = s.aus[k] ? 0 : 1; b.textContent = t(s.aus[k] ? 'spAus' : 'spAn'); b.classList.toggle('is-on', !s.aus[k]); if (k === 'stimme') { this.stimme.an = !s.aus.stimme; if (s.aus.stimme) this.stimme.still(); } this.sichere(true); }); return h('div', {}, h('div', {}, t(an), h('small', { text: t(aus) })), b); }; bauerMenue(this, body, h, S); body.append(h('h3', { text: t('spReden2') }), h('div', { class: 'sp-liste' }, S('stimme', 'spStimmen', 'spStimmenInfo'), S('ruf', 'spRuf', 'spRufInfo'), auftaktSchalter(h), ...(s.unten.offen ? [S('nacht', 'spNacht', 'spNachtInfo'), S('schreck', 'spSchreck', 'spSchreckInfo'), S('blitz', 'spBlitz', 'spBlitzInfo')] : [])), stimmRegler(this.app)); if (s.unten.offen) { const U = s.unten, f = U.gefallen; body.append(h('h3', { text: t('unWelt') }), h('p', { class: 'muted', text: `${fuell('unStand', U.kap)} ${t(U.nah > U.gut + 0.2 ? 'unSeiteU' : U.gut > U.nah + 0.2 ? 'unSeiteO' : 'unSeite0')}` })); if (f && this.leben) body.append(h('div', { class: 'sp-liste' }, h('div', {}, h('div', {}, this.tiefe.zielText(f), h('small', { text: t('unErster') }))))); this._famTief(body, h); } }
    if (s.wuensche > 0) { const an = new Set(), B = h('div', { class: 'sp-genres' }, ...GRUNDGENRES.map((k) => { const b = h('button', { type: 'button', text: this.de ? GENRES[k].de : GENRES[k].en }); b.addEventListener('click', () => { if (an.has(k)) an.delete(k); else { if (an.size > 1) { const x = [...an][0]; an.delete(x); [...B.children][GRUNDGENRES.indexOf(x)].classList.remove('is-on'); } an.add(k); } b.classList.toggle('is-on', an.has(k)); go.disabled = !an.size; }); return b; })), go = h('button', { class: 'cta', type: 'button', text: t('spWuenschAb'), onclick: () => { const [a, b] = [...an]; if (!a || !this.gen.evo.wunsch?.({ a, b: b || null, t: 0.45 })) return; s.wuensche--; this.sichere(true); toast(t('spWuenschOk'), 5000); this.app.ui.menu.close?.(); } }); go.disabled = true; body.append(h('h3', { text: t('spWuensch') }), h('p', { class: 'muted', text: t('spWuenschInfo') }), B, go); }
    if (this.leben) { const C = this.leben.chronik.slice(-16).reverse(); if (C.length) body.append(h('h3', { text: t('spChronik') }), h('p', { class: 'muted', text: t('spChronikInfo') }), h('div', { class: 'sp-chronik' }, ...C.map((e) => h('p', {}, sag(e.k, e.V, getLanguage(), e.v), h('small', { text: this._vor(e.t) }))))); } void S;
  }
  /** Wer unten baut, was sie beschlossen haben und was sie über einen gelernt haben (evolve/dunkel.js) */
  _famTief(body, h) {
    const F = this.gen.evo?.unten, U = this.s.unten; if (!F?.familie?.length) return; body.append(h('h4', { text: t('unFam') }), h('p', { class: 'muted', text: t('unFamInfo') }), h('div', { class: 'sp-liste' }, ...F.familie.slice(0, 8).map((g, i) => h('div', {}, h('div', {}, g.erster || i === 0 ? `${t('unErster')}${g.name && !/^(Der Erste|The First)$/.test(g.name) ? ` · ${g.name}` : ''}` : g.name, h('small', { text: `${t(`unG_${g.gemuet}`)} · ${g.werke === 1 ? t('unWerk1') : fuell('unWerke', g.werke | 0)}` }))))));
    const G = F.gelernt; if (G?.some((x) => x > 0)) body.append(h('p', { class: 'muted', text: fuell('unGelernt', ...G) })); if (U.funde?.length) { const l = this.de ? 'de' : 'en', L = FUNDE.filter((f) => U.funde.includes(f.k)); body.append(h('h4', { text: `${t('unFunde')} · ${L.length}/${FUNDE.length}` }), h('div', { class: 'sp-chronik' }, ...L.map((f) => h('p', {}, f[l][0], h('small', { text: f[l][1].replace(/ [^.]*\{uhr\}[^.]*\./, '') }))))); } if (U.figuren) body.append(h('p', { class: 'muted', text: fuell('unFiguren', U.figuren) })); const C = (F.chronik || []).slice(-8).reverse().filter((b) => b.von && b.was); if (C.length) body.append(h('h4', { text: t('unStimmen') }), h('div', { class: 'sp-chronik' }, ...C.map((b) => h('p', {}, fuell(b.ja ? 'unJaZu' : 'unNeinZu', b.von, fuell(`unA_${b.art}`, b.art === 'tat' ? t(`unT_${b.was}`) : b.was), b.dafuer, b.dagegen))))); if (F.gegangen?.length) body.append(h('p', { class: 'muted', text: fuell('unFort', F.gegangen.slice(-6).join(', ')) }));
  }
  /** Durch ein Portal zu einem erwachten Ort */
  async reise(o) { const app = this.app; app.ui.menu.close?.(); await veil.show({ kicker: t('fr_portal'), name: o.w ? o.n[this.de ? 'de' : 'en'] : this.name(o), meta: '' }); const [x, z] = o.w ? [o.x + Math.sin(o.d) * (o.R + 14), o.z + Math.cos(o.d) * (o.R + 14)] : Gelaende.hinaus(o, 0, o.R * 1.18), be = Math.atan2(o.x - x, z - o.z); app.player.spawn(x, z, app.world.ground(x, z), be, 'walk'); app.rig.snap(app.player); this.war = null; const t0 = performance.now(); while (performance.now() - t0 < 9000 && !((o.da || (o.w && this.bauh.R.get(o.i)?.nah)) && this.place?.terrain.pending < 8)) await new Promise((r) => setTimeout(r, 150)); veil.hide(); }
}
