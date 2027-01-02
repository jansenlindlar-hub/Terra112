// GENESIS – Einstieg. TERRA entwickelt sich auf dem Gerät weiter: seine eigene Welt, die Regelung seiner Bildqualität,
// zwei Rechenkerne im Bild und die Art, wie es das alles sucht. Überblick und Messwerte: docs/evolution.md
//
//   const evo = new Evolution({ knobs, store });          // knobs und store dürfen fehlen
//   evo.world.snapshot()                                  // die eigene Welt, sofort verfügbar
//   await evo.start({ level, device, crashed });          // Gedächtnis laden, Selbsttest, Worker starten
//   evo.frame({ ms, scene, cut, calm, loading, visible }) // jedes Bild
//
// Auftrag: immer fähiger werden – im Wechsel eine Runde am Selbst, eine an Welt und App (director.js, self.js). Mittel und
// Größe sind innerhalb der App frei; fest sind die Ränder: Es rechnet nur auf diesem Gerät und in dieser Seite, ohne Netz.
// Aus, zurücksetzen und „nicht selbst weiterschreiben“ gehören immer dem Menschen: Kein Programm in GENESIS hat einen
// Eingang oder Ausgang, der diese Schalter erreicht, und keines wird vor dem Abschalten gefragt. Aus heißt: Alle Fäden
// sind beendet, die Schrauben stehen auf Vorgabe, im Bild rechnen die Vorlagen von Hand.

import ANCESTORS from './ancestors.js';
import TIEFE from './dunkel_start.js';
import ORTE from './orte_start.js';
import { OwnWorld } from './world.js';
import { Steer, SCENE_NAMES } from './steer.js';
import { Adoption } from './adopt.js';
import { Immune } from './immune.js';
import { TourTaste } from './taste.js';
import { Slot, seal, unseal, LIMIT_SMALL, LIMIT_WORLD, LIMIT_HIRN } from './memory.js';
import { Dreamer } from './dream.js';
import { Engine } from './engine.js';
import { ORGANS, registerOrgan } from './organs.js';
import { selftest } from './selftest.js';
import { Self } from './self.js';
import { wissen } from './gehirn.js';
import { Schoenheit } from './schoenheit.js';
import HIRN from './hirn_start.js';
import { toGLSL } from './lang.js';
import { Umbau } from '../umbau/umbau.js';
import { KLEIN } from '../core/geraet.js';
import { gib, knapp, nimm, schlaefer } from '../core/faeden.js';
import { Bibliothek } from './bibliothek.js';

const num = (x, a, b, d) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d), RISK = 'evolve.risiko';
const LEVELS = ['low', 'medium', 'high'];
// Anteil eines Rechenfadens, den das Lernen beim Spielen bekommt, nach einem Wunsch für acht Minuten 22 %. 0.17.1 hatte dauernd 22 %: Der Faden wuchs damit in Minuten auf das Vierfache seines Speichers, und die Welt
// bekam alle Viertelminute statt alle zwei Minuten einen neuen Stand. Zu viel für ein Telefon. Richtig viel gelernt wird im Nachtmodus
const TEIL = 0.03, TEIL_ZU_HOCH = 0.22;
/** Nach so viel Rechenzeit (ms) beginnt der Hintergrundfaden auf kleinen Geräten frisch: beim Spielen, im Nachtmodus */
const ANLAUF = 45e3, SCHUB = [40e3, 150e3];      // ms: So lange wartet der Faden auf Telefonen nach dem Start (nach Abbrüchen viermal so lange); nach Abbrüchen arbeitet er so lange und rastet dann so lange
const FRISCH = [20e3, 90e3], pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Was aus einem Stand der Fassungen 10 und 11 bleibt: Herzen und Ablehnungen als Beispiele für den Schönheitssinn (oder was er daraus schon gelernt hatte), die gelernte Art zu suchen als Gast im nächsten Zweikampf */
function erbe(big) {
  const S = new Schoenheit(), L = Array.isArray(big.welt.arten) ? big.welt.arten.slice(0, 200) : []; let n = 0;
  if (big.stand?.sinn && typeof big.stand.sinn === 'object') { S.load(big.stand.sinn); n = S.eigene; }
  if (!n) for (const a of L) if (a && Number(a.like) && Array.isArray(a.f) && a.f.every((x) => Number.isFinite(x)) && S.lerne(String(a.dom), Float64Array.from(a.f), Number(a.like), 0)) n++;
  const q = big.stand?.selbst; return { ...(n ? { sinn: S.toJSON() } : {}), ...(q?.mut ? { gast: { mut: q.mut, core: q.core, ahnung: q.ahnung, strategie: q.strategie } } : {}) };
}

export class Evolution {
  constructor({ knobs = null, store = null, now = () => performance.now(), wall = () => Date.now(), random = Math.random, worker = undefined } = {}) {
    Object.assign(this, { knobs, store, now, wall, random }); this._handlers = new Map(); this._worker = worker;
    this.set = { enabled: true, writing: true, share: TEIL }; this.asleep = false; this.why = ''; this.faults = 0; this.started = false; this.gen = null; this.events = []; this.sessions = [];
    this.immune = new Immune(null, wall()); this.adopt = new Adoption({ immune: this.immune, wall, emit: (t, d) => this._organ(t, d) }); this.adopt.load(ANCESTORS.organe);
    this.taste = new TourTaste(random); this.world = new OwnWorld({ ...ANCESTORS.welt, orte: ORTE }); this.world.onLike = (a, v) => { this.dreamer.post({ t: 'like', id: a.id, v }); this._dirty(); };
    this.small = new Slot(store, 'steuer', LIMIT_SMALL); this.big = new Slot(store, 'welt', LIMIT_WORLD); this.mind = new Slot(store, 'hirn', LIMIT_HIRN); this.stand = null; this.hirn = null; this.steer = null;
    { let war = false; schlaefer(() => { war = !!this._tief; return this.tauche(true); }, () => { if (!war) this.tauche(false); }); /* im Labor gehört der Speicher dem Labor */ }
    this.bib = new Bibliothek({ random }); this.gesehen = {}; this.bau = null;                 // alles für immer (src/bibliothek); welche Orte der Mensch besucht hat; woran der Architekt sitzt
    this.umbau = new Umbau({ wall });   // schreibt am Quelltext der App (src/umbau)
    this.dreamer = new Dreamer({ now, make: () => this._makeWorker(), engine: (o) => new Engine(o), on: (m) => this._news(m) });
  }

  // ── Ereignisse: 'organ' { name, art, source|program, version, canary, rollback }, 'adopted', 'epoche', 'traum', 'zustand'
  on(type, fn) { if (!this._handlers.has(type)) this._handlers.set(type, new Set()); this._handlers.get(type).add(fn); return () => this._handlers.get(type)?.delete(fn); }
  _emit(type, data) { for (const fn of [...(this._handlers.get(type) || [])]) { try { fn(data); } catch (err) { console.error('[genesis] Handler', type, err); } } }

  /** Läuft die Bildqualität gerade unter GENESIS? Sonst soll der alte Regler (core/quality.js) übernehmen. */
  /** Ab welchem Pegel der halbe Takt besser ist als ein weicheres Bild (Stufe, core/quality.js) */
  setLieber30(x) { this.lieber30 = x; if (this.steer) this.steer.lieber30 = x ?? 0.02; }
  get steers() { return this.started && this.set.enabled && !this.asleep && !!this.steer; }
  get enabled() { return this.set.enabled; }
  /** Nur jedes n-te Bild zeichnen (1: jedes) – so entsteht ein gleichmäßiger Takt, wenn 60 Bilder nicht zu halten sind. */
  get every() { return this.steers ? this.steer.every : 1; }
  /** Selbst die sparsamste Einstellung hält den Takt nicht: Die App darf eine Stufe senken. */
  get strained() { return this.steers && !!this.steer.strained; }
  get dreaming() { return this.dreamer.dreaming; }

  /** @param {object} o { level:'high'|'medium'|'low', device, crashed } – darf nach einem Stufenwechsel erneut gerufen werden */
  async start({ level = 'medium', stufe = null, device = {}, crashed = false } = {}) {
    const wall = this.wall(), again = this.started; this.level = LEVELS.includes(level) ? level : 'medium'; this.stufe = stufe || this.level; this.device = device;      // stufe: unter diesem Namen merkt sich die Regelung, was sie gelernt hat („Höchste“ hat einen eigenen)
    if (!again) {
      const s = await this.small.load(), big = await this.big.load(); this.hirn = await this.mind.load(); let risk = null; try { risk = await this.store?.get(RISK, null); } catch { /* egal */ }
      const orte = await this.bib.orte(); this.gesehen = (await this.bib.hole('sonst', 'besucht')) || {};
      if (s) this._restore(s, wall);
      // Nach einem Absturz steht unter Verdacht, was zuletzt geändert wurde: eine Schraube, die Speicher kostet, und frisch eingesetzte Programme. Schärfe, Bewuchs und Wolken können nichts dafür und bleiben, wie sie sind
      if (crashed) { this.immune.blame({ risk: risk && typeof risk === 'object' ? risk : null, raised: [], organs: this.adopt.recent() }, wall); for (const [name] of ORGANS) { const n = this.adopt.node(name); if (n.gen && this.immune.banned(n.hash, wall)) n.out = 'nach einem Absturz'; } }
      // Eine Welt aus der Zeit vor Gehirn und Familie (Fassung 10) wird nicht weitergeführt: Es gilt die mitgelieferte. Mit herüber kommen die Herzen des Menschen und, als Herausforderer, was GENESIS auf diesem Gerät über das Suchen gelernt hat.
      // Ebenso eine aus Fassung 11, die weniger Epochen zählt als die mitgelieferte. Was in der alten Welt gewachsen war, geht nicht verloren: Es kommt in die Bibliothek (erinnerung.js).
      if (big?.welt && (!Array.isArray(big.welt.stimmung) || num(big.welt.epoch, 0, 1e7, 0) < this.world.epoch)) { this.erbe = erbe(big); this.frueher = big; }
      else if (big?.welt) { this.world.load(big.welt); this.stand = big.stand; }
      for (const j of orte) this.world.neuerOrt(j); for (const o of this.world.orte) this._merke(o);
      const t = selftest(this.adopt.current('regler'), this.now); this.test = t; if (!t.ok) { this.asleep = true; this.why = t.why; }
    }
    this.started = true;
    if (this.knobs && !this.asleep) {
      if (!this.steer) { this.steer = new Steer({ lieber30: this.lieber30, knobs: this.knobs, regler: this.adopt.current('regler'), lerner: this.adopt.current('lerner'), onRisk: (id, from, to) => { try { this.store?.set(RISK, { id, from, to, t: this.wall() }); } catch { /* egal */ } } }); this.steer.onTick = (a, b, c, d) => this._tick(a, b, c, d); } else this.steer.recheck();
      this.steer.caps = this.immune.limits(wall);
      if (this.set.enabled) { const m = this.saved?.[this.stufe]; if (m) { this.steer.load_(m.s, (wall - num(m.t, 0, wall, 0)) / 1000); this.steer.jump(this.steer.start ?? this.steer.level); } else if (!again) this.steer.jump(this.steer.level); }
    }
    if (!again && !this.asleep) this._run();
    if (!again) { this.umbau.hold = !this.set.enabled || !this.set.writing; if (this.umbau.boot) { this.umbau.zeig(); setTimeout(() => this.umbau.start().catch((e) => this.events.push({ t: this.wall(), text: `Umbau: ${String(e?.message || e).slice(0, 160)}` })), 15e3); } }
    return { ok: !this.asleep, why: this.why };
  }

  _makeWorker() { if (this._worker === false) return null; if (this._worker) return this._worker(); return typeof Worker === 'undefined' ? null : new Worker(new URL('./worker.js', import.meta.url), { type: 'module', name: 'genesis' }); }
  _run() {
    if (this.dreamer.started || this.asleep || this._tief || this._rast || !this.set.enabled || !this.set.writing) return;
    if (KLEIN && !this._anlauf) { this._anlauf = 1; this._anlaufUhr = setTimeout(() => this._los(), knapp() ? 4 * ANLAUF : ANLAUF); this._anlaufUhr?.unref?.(); } if (this._anlauf === 1) return;      // beim Betreten einer Welt braucht das Telefon jeden Platz selbst
    if (!nimm('forschen')) { clearTimeout(this._wartet); this._wartet = setTimeout(() => this._run(), 9000); this._wartet?.unref?.(); return; }      // erst, wenn nebenan nicht gebaut oder komponiert wird
    this.dreamer.start(this._anfang(), this.set.share); if (knapp()) this._schub();
  }
  /** Sofort anfangen, auch wenn der Anlauf noch läuft oder gerade Rast ist: Der Mensch hat sich etwas gewünscht */
  _los() { if (this._anlauf === 1) { clearTimeout(this._anlaufUhr); this._anlauf = 2; } this._rast = false; if (this.started) this._run(); }
  /** Wurde die Seite vor Kurzem beendet (knapp), arbeitet der Faden auf Telefonen in Schüben. Dazwischen ist er gesichert und beendet; seine 30 bis 100 MB gehören solange dem Spiel */
  _schub() {
    clearTimeout(this._schubUhr); this._schubUhr = setTimeout(async () => {
      if (!this.dreamer.started) return; if (this.dreaming || this._tief || this.dreamer.share > this.set.share + 0.01) { this._schub(); return; }
      this._rast = true; try { await Promise.race([this.sichern(1200), pause(2500)]); } catch { /* der letzte gesicherte Stand gilt */ } if (!this._rast || this.dreaming) return; this.dreamer.stop(); gib('forschen'); this._schubUhr = setTimeout(() => { this._rast = false; if (this.started) this._run(); }, SCHUB[1]);
    }, SCHUB[0]);
  }
  /** Womit der Hintergrundfaden beginnt: alles, was bisher gelernt ist */
  _anfang() { const st = { dunkel: TIEFE.stand, ...(this.stand || { studio: ANCESTORS.studio, regel: ANCESTORS.regel, selbst: ANCESTORS.selbst, ...this.erbe }) }; return { seed: (this.random() * 2 ** 31) | 0, stand: { ...st, hirn: this.hirn, welt: this.world.toJSON('leicht'), ...(this.frueher ? { frueher: this.frueher } : {}) }, organs: this._organTexts() }; }
  /**
   * Beim Lernen wächst der Faden: nach 20 Sekunden Rechenzeit auf das Dreifache, nach drei Minuten auf das Siebenfache. Auf kleinen Geräten beginnt er darum immer wieder frisch, mit allem, was er gesichert hat.
   * Solange ein Wunsch läuft, nicht: Den kennt nur er. @param {number} ms Rechenzeit seit seinem Beginn
   */
  async _frisch(ms) {
    if (!KLEIN || this._frischt || this._tief || ms < (this.dreaming ? FRISCH[1] : FRISCH[0]) || this.dreamer.share > this.set.share + 0.01 && !this.dreaming) return; this._frischt = true;
    try { await Promise.race([this.sichern(2500), pause(5000)]); if (!this._tief && this.dreamer.started && this.set.enabled && this.set.writing) this.dreamer.wechsle(this._anfang()); } catch { /* beim nächsten Mal */ } finally { this._frischt = false; }
  }
  _organTexts() { return Object.fromEntries([...ORGANS.keys()].map((n) => [n, this.adopt.node(n).text])); }

  /** Ein Bild. Wirft nie; nach drei Fehlern schläft die Steuerung, und der alte Regler übernimmt. */
  frame(f) {
    this.umbau.ort(f.scene, !!f.loading);
    if (this.umbau.laeuft) this.umbau.bild(f.scene, f.visible !== false && !f.loading && !this.dreaming);
    if (!this.started || this.asleep || !this.steer) return;
    if (!this.set.enabled) return;
    try { this.steer.frame(f); } catch (err) { if (++this.faults >= 3) { this.asleep = true; this.why = String(err?.message || err).slice(0, 100); this.dreamer.pause(true); try { this.steer.toDefault(); } catch { /* dann bleibt es stehen */ } this._emit('zustand', { asleep: true, why: this.why }); } }
    if (f.visible === false) this.weg(true); else if (this._gone) this.weg(false);
  }

  /**
   * Die App geht in den Hintergrund oder wird geschlossen: jetzt sichern, was seit dem letzten Mal dazugelernt wurde. Auf dem
   * Telefon sind Sitzungen kurz; ohne das wäre jedes Mal alles weg, was in den letzten Minuten entstand. @param {boolean} fort
   */
  weg(fort) {
    if (!this.started || !!this._gone === !!fort) return; this._gone = !!fort; if (!fort) { this.dreamer.visible(); return; }
    this._save(true); if (this.dreamer.started && !this.asleep) this.dreamer.post({ t: 'stand', id: 1 }); if (!this.dreaming) this.dreamer.pause(true);
  }

  /** Je Viertelsekunde aus der Steuerung */
  _tick(late, count, cut, calm) {
    const s = this.steer, u = s.stats[s.scene]; this.n = (this.n || 0) + 1;
    this.adopt.tick({ dt: 0.25, late, counts: count, quality: s.quality, cut, usual: { late: u.n > 600 ? u.late / u.n : 0.02, quality: u.n > 600 ? u.q / u.n : s.quality } });
    if (this.n % 4 === 0) this.dreamer.pause(!this.dreaming && (s.sense.fast > 0.05 || !calm && s.sense.calm < 3));
    if (this.n % 4 === 0) { this.umbau.setTeil(this._gone || this._tief || this.dreamer.warm ? 0 : this.dreaming ? 0.55 : this.dreamer.hold ? 0 : this.set.share * 0.7, this.dreaming); if (this.n % 120 === 0) this.umbau.wache(); }
    if (this.n % 480 === 0 && s.sense.calm > 60) this.good = Object.fromEntries(s.k.map((k) => [k.id, k.u]));   // zwei Minuten sauber: letzter guter Stand
    if (this.n % 40 === 0) setTimeout(() => { try { s.recheck(); if (!this.dreamer.hold) this.adopt.work(1.5, this.now); } catch { /* beim nächsten Mal */ } }, 0);
    if (this.n % 240 === 0) this._save();
  }

  // ── Nachrichten der Schöpfung
  _news(m) {
    if (!m || typeof m !== 'object' || !this.set.enabled) return;
    if (m.t === 'welt') { this.gen = { epoche: m.welt?.epoch, ertrag: num(m.ertrag, 0, 1e5, 0), werte: Array.isArray(m.werte) ? m.werte : [], selbst: m.selbst, runde: m.runde, schulen: m.schulen, evals: num(m.evals, 0, 1e12, 0), hirn: Array.isArray(m.hirn) ? m.hirn.filter((x) => Array.isArray(x)).slice(0, 8).map((x) => [String(x[0]).slice(0, 12), num(x[1], 0, 1e12, 0), num(x[2], 0, 1, 0)]) : null }; if (this.set.writing && m.welt) { this.world.load(m.welt); for (const d of Array.isArray(m.delta) ? m.delta : []) this.world.emit(d); } this._emit('epoche', this.gen); this._saveWorld(); }
    if (m.t === 'getan') this._frisch(num(m.ms, 0, 1e9, 0));
    if (m.t === 'welt') this.bau = m.bau && typeof m.bau === 'object' ? m.bau : null;
    if (m.t === 'ort' && m.ort && this.set.writing) { const o = this.world.neuerOrt(m.ort); if (o) { this.bib.ort(m.ort).catch(() => {}); if (m.wunsch) this._eile(false); this.world.emit({ kind: 'ort', id: o.id, wunsch: !!m.wunsch }); this._emit('ort', { id: o.id, wunsch: !!m.wunsch }); } }
    if (m.t === 'werke' && this.set.writing) this.bib.werke(m.L).catch(() => {});
    if (m.t === 'unten' && m.d && typeof m.d === 'object' && this.set.writing) { this.tiefe = m.d; this._emit('unten', m.d); }
    if (m.t === 'atelier' && m.d && typeof m.d === 'object' && this.set.writing) { this.mode = m.d; this._emit('atelier', m.d); }
    if (m.t === 'bitte' && m.n) this.bib.probe(num(m.n, 1, 400, 160)).then((L) => { if (L.length) this.dreamer.post({ t: 'werke', L }); }).catch(() => {});
    if (m.t === 'bitte' && m.was && typeof m.was === 'object') this._erinnere(m.was).catch(() => {}); if (m.t === 'geerbt') this.frueher = null;
    if (m.t === 'organ' && this.set.writing) { const r = this.adopt.propose(m.name, m.text, { from: 'dieses Gerät', trusted: true }); if (r.ok) { const q = this.adopt.queue[this.adopt.queue.length - 1]; q.note = { plus: num(m.beleg?.plus ?? (m.beleg?.von - m.beleg?.auf), -1e4, 1e4, 0), t: num(m.beleg?.t, 0, 1e3, 0), n: num(m.beleg?.n, 0, 1e6, 0) }; this.adopt.work(1, this.now); } }
    if (m.t === 'stand') { this.stand = m.stand; this._saveWorld(!!m.antwort); }
    if (m.t === 'hirn' && m.hirn && typeof m.hirn === 'object') { this.hirn = m.hirn; this.mind.save(m.hirn).catch(() => {}); }
    if (m.t === 'runde') { this.round = { nr: num(m.nr, 0, 1e9, 0), art: m.art === 'selbst' ? 'selbst' : 'werk' }; this._emit('runde', this.round); }
    if (m.t === 'warm') this._emit('traum', this.dreamState());
    if (m.t === 'wach') this._emit('traum', { ...this.dreamState(), why: m.why });
    if (m.t === 'fehler') this.events.push({ t: this.wall(), text: String(m.text).slice(0, 200) });
    if (this.dreamer.until && this.wall() > this.dreamer.until) this.wake('zeit');
  }
  /** Eine Handvoll von früher für die Entwerfenden: Was die lebenden Sammlungen längst verlassen hat, darf wieder antreten */
  async _erinnere(was) { const E = {}; let n = 0; for (const [art, z] of Object.entries(was).slice(0, 12)) if (/^[a-z]{2,12}$/.test(art)) { const L = await this.bib.zufall(art, num(z, 1, 12, 4)); if (L.length) { E[art] = L.map((e) => e.d); n += L.length; } } if (n) this.dreamer.post({ t: 'erinnerung', E }); }
  /** Für die Sicherung: jetzt ablegen, was gelernt wurde, und warten, bis es steht (höchstens ms) */
  async sichern(ms = 3000) { this._save(true); const s = this.big.seq; if (this.dreamer.started) { this.dreamer.post({ t: 'stand', id: 1 }); for (let i = 0; i < ms / 100 && this.big.seq === s; i++) await new Promise((r) => setTimeout(r, 100)); } await this.big.busy; await this.mind.busy; }
  _organ(type, d) {
    if (d.program && this.steer && (d.name === 'regler' || d.name === 'lerner')) { this.steer.setPrograms(d.name === 'regler' ? d.program : null, d.name === 'lerner' ? d.program : null); this.steer.reset(); }
    if (type === 'adopted') this.dreamer.post({ t: 'organe', organs: this._organTexts() });
    const { program, ...rest } = d; void program; this._emit(type, rest); this._dirty();
  }

  /** GLSL-Funktionstext eines Shader-Organs ('wolkenform' → gWolkeForm, 'filmkurve' → gTon) */
  organSource(name) { const o = ORGANS.get(name); return this.set.enabled || o?.art !== 'glsl' ? this.adopt.source(name) : toGLSL(o.seed, o.fn, `${name}, Vorlage von Hand`); }
  _shaders(back) { for (const [name, o] of ORGANS) if (o.art === 'glsl') { const n = this.adopt.node(name); if (n.gen || back) this._emit('organ', { name, art: 'glsl', version: back ? 0 : n.gen, hash: back ? o.seed.hash : n.hash, canary: false, rollback: back, source: this.organSource(name) }); } }
  /** Die App meldet: Dieser Shader ließ sich nicht übersetzen (oder sah falsch aus). Sofort zurück zum Vorgänger. */
  organFailed(name, why = 'Übersetzungsfehler') { return this.adopt.rollback(name, String(why).slice(0, 60)); }
  registerOrgan(o) { const r = registerOrgan(o); this.adopt.tree[o.name] ||= [{ gen: 0, hash: r.seed.hash, text: r.seedText.trim(), from: 'saat', t: 0, note: null, p: r.seed }]; return r; }

  // ── Orte
  _merke(o) { const h = this.gesehen[o.id]; if (h !== undefined) { o.besucht = true; o.herz = Math.sign(Number(h) || 0); } }
  /** Der Mensch war dort (herz: +1 mag den Ort, −1 nicht). Was besucht wurde, bleibt; was gefiel, stärkt im Rat, wer dafür war. */
  besucht(id, herz = 0) { const o = this.world.orte.find((x) => x.id === id); if (!o || (o.besucht && !herz)) return; this.gesehen[id] = herz || this.gesehen[id] || 0; this._merke(o); this.bib.lege('sonst', 'besucht', this.gesehen); this.dreamer.post({ t: 'besucht', id, herz }); }
  /** Ein Wunsch: ein Ort nach dem Geschmack des Menschen, dort, wo er steht. Bis er fertig ist, darf GENESIS etwas mehr rechnen. @returns {boolean} angenommen? */
  /** Was die Familie der Tiefe zuletzt beschlossen hat (dunkel.js), oder womit sie beginnt */
  get atelier() { return this.mode || null; }
  get unten() { return this.tiefe || TIEFE.unten; }
  /** Wie der Mensch auf Szenen, Häuser und Jäger der Tiefe reagiert hat. L: [{ k, id, r }] */
  reaktion(L) { if (this._tief && L.length && this.set.enabled && this.set.writing) { this._spaet = [...(this._spaet || []), ...L].slice(-60); return true; } if (!this.dreamer.started || !this.set.enabled || !this.set.writing || !L.length) return false; this.dreamer.post({ t: 'reaktion', L }); return true; }
  wunsch({ a, b = null, x, z } = {}) { if (KLEIN && !this.dreamer.started) this._los(); if (!this.dreamer.started || !this.set.enabled || !this.set.writing) return false; this.dreamer.post({ t: 'wunsch', a, b, x, z }); this._eile(true); return true; }
  _eile(an) { clearTimeout(this._eilt); if (this.dreaming) return; this.dreamer.setShare(an ? Math.max(0.22, this.set.share) : this.set.enabled && this.set.writing ? this.set.share : 0); if (an) { this._eilt = setTimeout(() => this._eile(false), 8 * 60e3); this._eilt?.unref?.(); } }

  /**
   * In der Unterwelt und auf dem Weg dorthin gehört der Speicher dem Spiel: Der Hintergrundfaden sichert seinen Stand und wird beendet. Zurück an der Oberfläche macht er dort weiter,
   * und was der Mensch unten gemocht oder gemieden hat, bekommt er dann nachgereicht. @param {boolean} an
   */
  async tauche(an) {
    if (!!this._tief === !!an) return; this._tief = !!an; if (an) { if (this.dreamer.started && !this.dreaming) { try { await Promise.race([this.sichern(1200), pause(2500)]); } catch { /* der letzte gesicherte Stand gilt */ } if (this._tief && !this.dreaming) { this.dreamer.stop(); gib('forschen'); } } return; }
    if (this.started) this._run(); const L = this._spaet; this._spaet = null; if (L?.length) this.reaktion(L);
  }

  // ── Schalter des Menschen
  setEnabled(on) { on = !!on; if (on === this.set.enabled) return; this.set.enabled = on; if (!on) this.dreamer.stop(); if (this.steer) { if (on) this.steer.jump(this.steer.level); else this.steer.toDefault(); } this._shaders(!on); if (on && this.started) this._run(); this._save(true); this.umbau.halt(!on || !this.set.writing); this._emit('zustand', { enabled: on }); }
  /** Darf GENESIS weiterschreiben? Aus: Welt und Programme bleiben, wie sie sind. */
  setWriting(on) { this.set.writing = !!on; if (!on) this.dreamer.stop(); else if (this.started) this._run(); this._save(true); this.umbau.halt(!on || !this.set.enabled); this._emit('zustand', { writing: this.set.writing }); }
  setShare(x) { this.set.share = num(x, 0, 0.5, TEIL); if (!this.dreaming) this.dreamer.setShare(this.set.enabled && this.set.writing ? this.set.share : 0); this._dirty(); }

  /** Alles vergessen: zurück zu den mitgelieferten Vorfahren. */
  async reset() {
    await this.wake(); this.dreamer.stop(); await this.small.clear(); await this.big.clear(); await this.mind.clear(); this.hirn = null; try { await this.store?.del(RISK); } catch { /* war nicht da */ }
    const wall = this.wall(); this.immune = new Immune(null, wall); this.adopt = new Adoption({ immune: this.immune, wall: this.wall, emit: (t, d) => this._organ(t, d) }); this.adopt.load(ANCESTORS.organe); this.taste.load(null); await this.bib.leer(); this.gesehen = {}; this.bau = null; this.world.orte = []; this.world.load({ ...ANCESTORS.welt, orte: ORTE }); this.stand = null; this.saved = null; this.good = null; this.gen = null; this.sessions = [];
    if (this.steer) { this.steer.caps = new Map(); this.steer.k = []; this.steer.base = undefined; this.steer.reset(); this.steer.attach(this.knobs.list()); this.steer.setPrograms(this.adopt.current('regler'), this.adopt.current('lerner')); this.steer.toDefault(); }
    this._shaders(!this.set.enabled); for (const n of ['wolkenform', 'filmkurve']) if (this.set.enabled && !this.adopt.node(n).gen) this._emit('organ', { name: n, art: 'glsl', version: 0, hash: this.adopt.node(n).hash, canary: false, rollback: true, source: this.organSource(n) });
    this.world.emit({ kind: 'land', id: 'neu' });
    this._run(); await this.umbau.vergiss();
  }

  // ── Nachtmodus
  async dream(o = {}) { if (!this.started || this.asleep || !this.set.enabled || !this.set.writing) return false; if (!this.dreamer.started) this._los(); const ok = await this.dreamer.dream(o); this._emit('traum', this.dreamState()); return ok; }
  async wake(why = 'mensch') { const was = this.dreaming; await this.dreamer.wake(why); if (was) this._save(true); }
  dreamState() { return { on: this.dreaming, warm: this.dreamer.warm, awake: !!this.dreamer.lock, charging: this.dreamer.charging, gen: this.gen, world: { epoch: this.world.epoch, name: this.world.name } }; }

  /** Der Grafikspeicher ging verloren. Lag die Seite gerade im Hintergrund, sagt das nichts über die Last. */
  trouble(kind = 'gfx') { if (!this.steer || this.steer.hidden || this.steer.settle > 700) return; this.immune.blame({ raised: [], organs: this.adopt.recent() }, this.wall()); this.events.push({ t: this.wall(), text: String(kind).slice(0, 20) }); this._save(true); }

  // ── Gedächtnis
  _state() { const s = this.steer, w = this.wall(), saved = { ...(this.saved || {}) }; if (s) saved[this.stufe || this.level] = { t: w, s: s.toJSON() }; return { t: w, set: this.set, saved, live: s ? Object.fromEntries(s.k.map((k) => [k.id, Number(k.u.toFixed(3))])) : null, good: this.good || null, immune: this.immune, adopt: this.adopt, taste: this.taste, sessions: this.sessions.slice(-40) }; }
  _restore(s, wall) {
    if (s.set && typeof s.set === 'object') { this.set.enabled = s.set.enabled !== false; this.set.writing = s.set.writing !== false; const n = num(s.set.share, 0, 0.5, TEIL); this.set.share = n === TEIL_ZU_HOCH ? TEIL : n; }
    this.immune = new Immune(s.immune, wall); this.adopt.immune = this.immune; if (s.adopt) this.adopt.load(s.adopt); this.taste.load(s.taste);
    // Die mitgelieferten Vorfahren einer neueren Fassung der App bewerben sich wie jeder andere – sie überschreiben nichts
    for (const [name, L] of Object.entries(ANCESTORS.organe?.tree || {})) { const top = L[L.length - 1]; if (top && ORGANS.has(name) && !this.adopt.tree[name].some((n) => n.text === top.text)) this.adopt.propose(name, top.text, { from: 'Vorfahr der App', trusted: true }); }
    this.saved = {}; for (const l of LEVELS) if (s.saved && typeof s.saved === 'object' && s.saved[l]?.s) this.saved[l] = s.saved[l];
    if (s.good && typeof s.good === 'object') this.good = Object.fromEntries(Object.entries(s.good).slice(0, 32).map(([k, v]) => [String(k).slice(0, 60), num(v, 0, 1, 0.5)]));
    this.sessions = Array.isArray(s.sessions) ? s.sessions.slice(-40).filter((x) => Array.isArray(x)).map((x) => x.slice(0, 4).map((y) => num(y, 0, 1e15, 0))) : [];
  }
  _dirty() { this._save(); }
  _save(soon = false) { if (!this.store || !this.started || this._saving) return; this._saving = setTimeout(async () => { this._saving = null; this._note(); try { await this.small.save(this._state()); } catch { /* beim nächsten Mal */ } }, soon ? 0 : 1500); this._saving?.unref?.(); }
  async _saveWorld(now = false) {
    const gap = this.dreaming ? 45e3 : 150e3; if (!this.store || (!now && this._bigAt && this.now() - this._bigAt < gap)) return;
    // Eine Welt ohne die Sammlungen dahinter wäre nur die Hälfte: erst danach fragen, dann beides zusammen sichern
    if (!now && !this.stand && this.dreamer.started) { if (!this._gefragt) { this._gefragt = true; this.dreamer.post({ t: 'stand', id: 1 }); } return; } this._bigAt = this.now();
    const data = { welt: this.world.toJSON(false), stand: this.stand ? structuredClone(this.stand) : null };
    // Gewachsen über das Fach hinaus? Dann behält jede Schule die bessere Hälfte ihrer Sammlung; die Welt selbst bleibt ganz.
    for (let i = 0; i < 5; i++) { if (await this.big.save(data)) return; if (i === 3) data.stand = null; else for (const d of Object.values(data.stand?.studio?.dom || {})) for (const q of d?.schools || []) if (Array.isArray(q.list)) q.list.length = Math.ceil(q.list.length / 2); }
  }
  /** Eine Zeile je Sitzung für den Verlauf: Zeitpunkt, Qualität, Anteil im Takt, Epoche */
  _note() { const s = this.steer; if (!s) return; let n = 0, l = 0, q = 0; for (const x of s.stats) { n += x.n; l += x.late; q += x.q; } if (n < 1200) return; const row = [this._t0 ||= this.wall(), q / n, 1 - l / n, this.world.epoch]; if (this.sessions.length && this.sessions[this.sessions.length - 1][0] === row[0]) this.sessions[this.sessions.length - 1] = row; else this.sessions.push(row); }

  /** Kleine, geprüfte Datei mit allem Gelernten */
  export() { return seal({ ...this._state(), welt: this.world.toJSON(false), stand: this.stand, hirn: this.hirn }, 1); }
  /** @returns {{ok:boolean, why?:string}} */
  import(json) { const o = unseal(typeof json === 'string' ? json : JSON.stringify(json)); if (!o) return { ok: false, why: 'Datei beschädigt oder fremd' }; const on = { ...this.set }; this._restore(o.data, this.wall()); this.set = on; if (o.data.welt) { this.world.load(o.data.welt); this.stand = o.data.stand; if (o.data.hirn && typeof o.data.hirn === 'object') this.hirn = o.data.hirn; this.world.emit({ kind: 'land', id: 'import' }); } if (this.dreamer.started) { this.dreamer.stop(); this._run(); } this._save(true); return { ok: true }; }

  /** Alles, was die Oberfläche zeigt – nur Daten */
  report() {
    const s = this.steer, w = this.world, st = s ? s.stats.map((x, i) => ({ scene: SCENE_NAMES[i], frames: x.n, inTime: x.n ? 1 - x.late / x.n : 1, quality: x.n ? x.q / x.n : 0 })).filter((x) => x.frames > 600) : [];
    return {
      enabled: this.set.enabled, writing: this.set.writing, share: this.set.share, asleep: this.asleep, why: this.why, test: this.test || null,
      steer: s ? { hz: Math.round(1000 / s.T), fps: Math.round(1000 / s.period), level: s.level, quality: s.quality, warm: s.sense.work, changes: s.changes, scenes: st } : null,
      sessions: this.sessions.slice(), organs: this.adopt.summary(), log: this.adopt.log.slice(-12),
      world: { name: w.name, epoch: w.epoch, arten: w.arten.length, klaenge: w.klang.patches.length, bausteine: w.lib.size, stufe: w.lib.maxDepth, wachstum: w.wachstum.slice(-120), tagebuch: w.tagebuch.slice(-30), stimmung: w.stimmung, familie: w.sippe() },
      hirn: this.gen?.hirn || wissen(this.hirn || HIRN),
      orte: w.orte.length, bau: this.bau, bibliothek: { orte: this.bib.zahl.orte, werke: this.bib.zahl.werke, bytes: this.bib.bytes || 0 },
      genesis: this.gen, runde: this.round || null, selbst: this.gen?.selbst || (this._view ||= Self.view((this.stand || ANCESTORS).selbst)), dream: this.dreamState(), quarantine: { caps: this.immune.caps.slice(), programs: this.immune.progs.size, crashes: this.immune.crashes }, taste: this.taste.summary(), memory: { small: this.small.bytes, world: this.big.bytes, damaged: this.small.damaged + this.big.damaged },
    };
  }
}
