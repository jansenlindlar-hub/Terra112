// Der Klang der Welt von GENESIS: seine eigenen Instrumente, seine Tonleiter, sein Puls – und seine Musik.
//
// GENESIS liefert Klänge als Programme mit einer Rolle: Grund (liegt unter allem), Stimme (singt), Wesen (ruft) und Wasser.
// Gerechnet wird einmal, in kleinen Portionen; gespielt wird danach fast umsonst.
//
// Dazu komponiert er ganze Stücke (musik/). Jeder Ort hat seine eigenen; sie tauchen auf, wenn man näher kommt, in der Tonart
// der Welt, und gehen wieder. Schläft ein Ort noch, hört man nur ihre Begleitung – erwacht er, setzt die Melodie ein. Zwischen
// zwei Stücken ist lange nichts: Dies ist zuerst ein Ort zum Atmen.

import { Werkbank } from './musik/werkbank.js';
import { Kapelle } from './musik/kapelle.js';
import { Komponist } from './musik/komponist.js';
import { LEITERN } from './musik/stile.js';
import { Raumhall } from './musik/hallweg.js';

const NOTE = (root, skala, i) => root * 2 ** ((skala[((i % skala.length) + skala.length) % skala.length] + 12 * Math.floor(i / skala.length)) / 12), klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, R = Math.random, zw = (a, b) => a + (b - a) * R(), GRUND = 0.52, BEGLEITUNG = new Set(['arp', 'flaeche', 'bass', 'akk', 'glanz']);
const streu = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

export class OwnSound {
  /** @param {object} scape Soundscape der App  @param {object} snap Schnappschuss der Welt  @param {object} o { lager: { hol, leg }, laut: Musik 0…1, stand: Gedächtnis des Komponisten, neu: (stueck) => void, sprache: () => 'de' | 'en' } */
  constructor(scape, snap, { lager = null, laut = 1, stand = null, neu = null, sprache = null } = {}) {
    this.sprache = sprache;
    this.s = scape; const c = (this.c = scape.ctx); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(scape.master);
    this.room = c.createGain(); this.room.gain.value = 0.55; this.room.connect(scape.reverb?.input || scape.master); this.bufs = new Map(); this.jobs = []; this.t = 0; this.next = 2; this.grund = []; this.step = 0; this.last = 4;
    this.bank = new Werkbank(c); this.kapelle = new Kapelle({ ctx: c, ziel: scape.master, bank: this.bank }); this.kapelle.laut(GRUND * laut); this.mv = laut; this.komponist = new Komponist({ lager, bank: this.bank, neu: (s) => this.neuesStueck?.(s) }); this.neuesStueck = neu; if (stand) this.komponist.lies(stand); this.pause = 14; this.dichtT = 75; this.war = null; this.folge = {}; this.hall = new Raumhall(scape, this.bank); this.abendT = zw(20, 60); this._sammlung();
    this.out.gain.setTargetAtTime(0.85, c.currentTime, 2.5); this.setWorld(snap);
  }
  /** Die mitgelieferten Stücke und die, die seither dazugekommen sind */
  async _sammlung() { try { const { START } = await import('./musik/musik_start.js'); for (const s of START) this.komponist._auf(s, false); await this.komponist.beginne(); this.da = true; } catch (e) { console.info('[musik] Sammlung', e?.message || e); } }

  setWorld(snap) {
    this.snap = snap; const K = snap.klang; this.root = 98 * 2 ** ((snap.seed % 12) / 12); this.pc = (7 + (snap.seed % 12)) % 12; this.skala = K.skala.length ? K.skala : [0, 2, 4, 7, 9]; this.puls = K.puls;
    this.by = { grund: [], stimme: [], wesen: [], wasser: [] };
    for (const p of K.patches) { this.by[p.rolle]?.push(p); const sig = p.id; if (!this.bufs.has(sig)) this.jobs.push(p); }
    this._drone = 0;
  }

  /** Ein Klang je Anlauf: rechnen und behalten. */
  _render(p) {
    const f = p.rolle === 'grund' ? this.root : p.rolle === 'wesen' ? this.root * 4 : this.root * 2, sec = p.rolle === 'grund' ? 9 : p.rolle === 'wasser' ? 6 : p.rolle === 'stimme' ? 4 : 2.2, sr = 22050;
    let d; try { d = p.render(sr, sec, f); } catch { return; }
    let m = 1e-6, e = 0; for (const v of d) { m = Math.max(m, Math.abs(v)); e += v * v; } const n = d.length, k = Math.min(0.8 / m, 0.16 / Math.sqrt(e / n + 1e-9)), a = Math.floor(sr * 0.008), z = Math.floor(sr * (p.rolle === 'grund' || p.rolle === 'wasser' ? 1.6 : 0.12));
    const b = this.c.createBuffer(1, n, sr), o = b.getChannelData(0); for (let i = 0; i < n; i++) o[i] = d[i] * k * Math.min(1, i / a, (n - i) / z);
    this.bufs.set(p.id, { b, f });
  }

  _play(p, freq, vel, pan, at, wet = 0.6) {
    const q = this.bufs.get(p?.id); if (!q) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(), K = [s, g, l]; s.buffer = q.b; s.playbackRate.value = freq / q.f; l.type = 'lowpass'; l.frequency.value = 5200; g.gain.value = vel;
    s.connect(l); l.connect(g); let o = g; if (c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = pan; g.connect(o); K.push(o); } const w = c.createGain(); w.gain.value = wet; o.connect(this.out); o.connect(w); w.connect(this.room); K.push(w); s.start(at); s.onended = () => { for (const x of K) x.disconnect(); }; return s;
  }

  update(dt, app) {
    if (this.c.state !== 'running') return; this.t += dt; const now = this.c.currentTime;
    if (this.jobs.length && (this._j = (this._j || 0) + 1) % 8 === 0) this._render(this.jobs.shift()); this._musik(dt, app);
    // Spielt Musik, tritt alles andere zurück und hält sich an ihre Töne
    const mu = this.kapelle.spielt, laut = mu ? this.kapelle.n : 0, skala = mu ? mu.g.p || LEITERN[mu.g.m] || this.skala : this.skala;
    // Grund: überlappende lange Klänge, die Grundton und Quinte tragen
    if (this.t >= this._drone) { const L = this.by.grund, p = L[Math.floor(R() * L.length)]; if (p && this.bufs.has(p.id)) { this._play(p, this.root * (R() < 0.3 && !mu ? 1.5 : 1), 0.34 * (1 - 0.72 * laut), (R() - 0.5) * 0.6, now, 0.5); this._drone = this.t + 6.2; } else this._drone = this.t + 1; }
    if (this.t < this.next) return;
    const beat = 60 / this.puls; this.next = this.t + beat * [1, 1, 2, 0.5][Math.floor(R() * 4)] * (app.player.agl > 200 ? 2 : 1); this.step++;
    if (R() < 0.62 * (1 - 0.94 * laut)) {
      // Stimme: wandert in kleinen Schritten durch seine Leiter; die Höhe des Landes voraus zieht sie hinauf und hinab
      const P = app.player, a = P.heading, h = app.world.ground(P.pos.x + Math.sin(a) * 60, P.pos.z - Math.cos(a) * 60), goal = 3 + Math.min(9, Math.max(0, (h / Math.max(60, this.snap.land.amp * 0.5)) * 9)); this.last += Math.sign(goal - this.last) * (R() < 0.6 ? 1 : 0) + Math.round((R() - 0.5) * 2.4); this.last = Math.max(0, Math.min(13, this.last));
      const L = this.by.stimme; this._play(L[Math.floor(this.step / 16) % Math.max(1, L.length)], NOTE(this.root * 2, skala, this.last), 0.2 + 0.08 * R(), (R() - 0.5) * 0.9, now);
    }
    if (R() < 0.07 * (1 - 0.6 * laut) && app.player.agl < 120) { const L = this.by.wesen; this._play(L[Math.floor(R() * L.length)], NOTE(this.root * 4, skala, Math.floor(R() * 5)), 0.10 + 0.08 * R(), (R() - 0.5) * 1.6, now, 0.9); }
    const sea = app._sea; if (Number.isFinite(sea) && sea < 160 && this.t > (this._w || 0)) { const L = this.by.wasser, p = L[Math.floor(R() * L.length)]; this._w = this.t + 4.2; this._play(p, this.bufs.get(p?.id)?.f || 200, 0.24 * (1 - sea / 160), (R() - 0.5) * 0.8, now, 0.35); }
  }

  // ──────────────────────────────────────────────────────────────────────────── Musik ──

  /** Welches Genre gehört zu diesem Ort? Mischungen wechseln zwischen ihren Eltern */
  _genre(o, n) { const E = o.genre || o.E?.genre || {}; return E.b && n % 3 === 2 ? E.b : E.a || 'eden'; }
  /** Das nächste Stück dieses Ortes. Jeder Ort hat zwei, drei eigene, die immer wiederkehren, und ab und zu ein neues */
  _fuer(o) { const n = (this.folge[o.id] = (this.folge[o.id] ?? -1) + 1), ge = this._genre(o, n), L = this.komponist.von(ge).filter((s) => (this.komponist.herzen[s.id] || 0) >= 0).sort((a, b) => (a.id < b.id ? -1 : 1)); if (!L.length) return null; const h = streu(o.id); return n % 4 === 3 ? this.komponist.waehle(ge, { ausser: this.zuletzt }) : L[(h + (n % 3) * 7) % L.length]; }
  _musik(dt, app) {
    if (this.stumm || !this.da) return; const K = this.kapelle, sp = app.genesis?.spiel, P = app.player.pos; if ((this._m = (this._m || 0) - dt) > 0) return; const d = 0.25; this._m = d; this.pause -= d; this._dichte(d);
    // Spricht jemand oder summt ein Rätsel, tritt die Musik zurück
    const redet = sp?.stimme?.redet || this.singt; let frage = false; if (sp?.R) for (const r of sp.R.values()) if (r.art === 'lied' && !r.fertig && Math.hypot(P.x - r.H.x, P.z - r.H.z) < 22) frage = true; K.senke(frage ? 0.12 : redet ? 0.34 : 1);
    if (this.szene_) { K.nah(1); if (!K.spielt && this.pause <= 0) { const s = this.komponist.waehle(this.szene_, { ausser: this.zuletzt }); if (s) { this.zuletzt = s.id; K.spiele(s, { ein: 0.4, ueber: 1.5 }); this.pause = 1; } } return; }
    const wo = app.world.own?.orte?.wo?.(P.x, P.z), o = wo && wo.l < 1.95 ? wo.o : null, wach = o && !!sp?.s?.wach?.[o.id], fest = o && sp?.leben?.fest?.o === o.id && sp.leben.fest.bis > sp.leben.t;
    if (o && wach) this._abend(d, app, o);
    if (this.war && (!o || o.id !== this.war)) { K.nah(0); if ((this.fort = (this.fort || 0) + d) > 3.5) { K.halt(3); this.war = null; this.fort = 0; this.pause = Math.max(this.pause, zw(8, 20)); } return; } this.fort = 0;
    if (this.war) { K.nah(0.15 + 0.85 * (1 - glatt(0.95, 1.95, wo.l))); const nur = wach || fest ? null : BEGLEITUNG; if (K.jetzt && K.jetzt.nur !== nur) K.nur(nur); if (!K.spielt) { this.war = null; this.pause = zw(55, 130); } return; }
    if (K.spielt) { if (this.frei && o) { K.halt(5); this.frei = false; this.pause = zw(6, 12); } return; } this.frei = false; if (this.pause > 0) return;
    if (o && wo.l < 1.5) { if ((this.bleibt = (this.bleibt || 0) + d) < 3) return; this.bleibt = 0; const s = fest ? this.komponist.waehle('fest', { ausser: this.zuletzt }) : this._fuer(o); if (!s) { this.pause = 20; return; } this.zuletzt = s.id; this.war = o.id; K.nah(0.15); K.spiele(s, { grund: this.pc, ein: 3.5, nur: wach || fest ? null : BEGLEITUNG }); return; } this.bleibt = 0;
    // Draußen, weit weg von allem: selten ein leises Stück für den Weg
    if (!o && (this.weit = (this.weit || 0) + d) > 70) { this.weit = 0; if (R() < 0.45) { const s = this.komponist.waehle((app.world.own?.dunkel ?? 0) > 0.5 ? 'nacht' : 'stille', { ausser: this.zuletzt, skala: this.skala }); if (s) { this.zuletzt = s.id; this.frei = true; K.nah(0.6); K.spiele(s, { grund: this.pc, ein: 6 }); this.pause = zw(120, 240); } } else this.pause = 40; }
  }
  /** Und nebenher schreibt er weiter: selten, in einem eigenen Faden, und nur, wenn gerade nichts zu laden ist */
  _dichte(d) { if ((this.dichtT -= d) > 0) return; this.dichtT = zw(45, 100); if (this.dichtet || (this.kapelle.jetzt && !this.kapelle.jetzt.laeuft) || this.darfDichten?.() === false) return; this.dichtet = true; this.komponist.schritt(this.war && R() < 0.4 ? this.komponist.alle.get(this.zuletzt)?.genre || null : null).catch(() => {}).finally(() => { this.dichtet = false; }); }
  /** Musik lauter, leiser, aus: 0…1, unabhängig von allen Geräuschen */
  musikLaut(v) { this.mv = klemm(Number(v) || 0, 0, 1); this.kapelle.laut(GRUND * this.mv); }
  /** Für besondere Szenen, etwa ein Rennen: spielt ohne Pause Stücke dieser Art, bis null kommt */
  szene(genre) { if (this.szene_ === genre) return; this.szene_ = genre; this.war = null; this.kapelle.halt(genre ? 1 : 3); this.pause = genre ? 0 : 20; if (genre) this.kapelle.laut(GRUND * 1.5 * this.mv); else this.kapelle.laut(GRUND * this.mv); }
  /** Gefällt mir (1) oder nicht (−1): das Stück, das gerade läuft, oder eines mit dieser Kennung */
  herz(v, id = null) { const s = id || this.kapelle.spielt?.id; return s ? this.komponist.herz(s, v) : false; }
  get spielt() { return this.kapelle.spielt; }

  /** Jemand singt sein Lied. wo: () => [x, y, z]. @returns {Promise<number>} Dauer in Sekunden */
  async lied(p, wo = null, sprache = 'de') { return this._singen(`${p.i}|${sprache}`, () => this.bank.lied({ p: { a: p.a, i: p.i, g: p.g, klein: p.klein ? 1 : 0, z: p.z }, skala: this.skala, grund: this.pc, sprache }), wo, 1.15); }
  /**
   * Mehrere singen zusammen (höchstens vier). art 'arbeit': einer ruft, alle antworten, und der Hammer fällt; 'abend': mehrstimmig, mit einer Laute.
   * leute: Personen, wo: () => [x, y, z] @returns {Promise<number>} Dauer in Sekunden, 0: gerade ging es nicht
   */
  async chor(leute, wo = null, sprache = 'de', { art = 'abend', v = 1 } = {}) { const L = (leute || []).filter(Boolean).slice(0, 4); if (!L.length) return 0; const nr = (this.chorNr = (this.chorNr || 0) + 1) % 3; return this._singen(`${art}|${L.map((p) => p.i)}|${nr}|${sprache}`, () => this.bank.chor({ leute: L.map((p) => ({ a: p.a, i: p.i, g: p.g, klein: p.klein ? 1 : 0 })), skala: this.skala, grund: this.pc, sprache, art, nr }), wo, 1.5 * v, 5); }
  async _singen(k, rechne, wo, laut, nah = 2.6) {
    const c = this.c; if (c.state !== 'running' || this.singt) return 0; this.singt = true; let L; try { const M = (this.lieder ||= new Map()); L = M.get(k); if (!L) { L = await rechne(); if (L) { M.set(k, L); if (M.size > 4) M.delete(M.keys().next().value); } } } catch { L = null; } if (!L || this.stumm || c.state !== 'running') { this.singt = false; return 0; }
    const s = c.createBufferSource(), g = c.createGain(), w = c.createGain(), K = [s, g, w]; s.buffer = L.b; g.gain.value = laut; w.gain.value = 0.4; s.connect(g); let a = g, n = null; const q = wo?.(); if (q && c.createPanner) { n = c.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = nah; n.rolloffFactor = 1.1; if (n.positionX) { n.positionX.value = q[0]; n.positionY.value = q[1]; n.positionZ.value = q[2]; } else n.setPosition(...q); g.connect(n); a = n; K.push(n); } a.connect(this.s.master); a.connect(w); w.connect(this.room); s.start(); this.aufhoeren = () => { g.gain.setTargetAtTime(0, c.currentTime, 0.12); try { s.stop(c.currentTime + 0.6); } catch { /* schon still */ } };
    const uhr = setInterval(() => { const z = wo?.(); if (z && n?.positionX) { const t = c.currentTime; n.positionX.setTargetAtTime(z[0], t, 0.1); n.positionY.setTargetAtTime(z[1], t, 0.1); n.positionZ.setTargetAtTime(z[2], t, 0.1); } }, 120); return new Promise((ja) => { s.onended = () => { clearInterval(uhr); this.singt = false; this.aufhoeren = null; for (const x of K) x.disconnect(); ja(L.dauer); }; });
  }
  /** Abends sitzen sie zusammen: An einem wachen Ort wird im Dunkeln dann und wann gemeinsam gesungen, und solange schweigt die Musik */
  _abend(d, app, o) {
    if ((this.abendT -= d) > 0) return; this.abendT = 12; const sp = app.genesis?.spiel, P = app.player.pos; if (!sp?.leben?.an || this.singt || (app.world.own?.dunkel ?? 0) < 0.55 || sp.stimme?.redet) return; const L = sp.leben.an(o.id).filter((p) => p._p && !p._folgt && !p._bau && !p.unten && Math.hypot(p._p.x - P.x, p._p.z - P.z) < 90).sort((a, b) => Math.hypot(a._p.x - P.x, a._p.z - P.z) - Math.hypot(b._p.x - P.x, b._p.z - P.z)).slice(0, 4); if (L.length < 2) return; if (this.kapelle.spielt) { if (R() < 0.6) { this.abendT = 25; return; } this.kapelle.halt(5); this.war = null; } this.abendT = zw(150, 300); this.pause = Math.max(this.pause, 60);
    const p = L[0]; this.chor(L, () => (p._p ? [p._p.x, (p._y || 0) + 1.4, p._p.z] : null), this.sprache?.() || 'de', { art: 'abend' }).then((s) => { if (!s) this.abendT = 30; else this.pause = zw(18, 40); });
  }

  /** In welchem Bauwerk man steht (musik/raeume.js: BAUKLANG); null: draußen. Dann antwortet alles in diesem Raum */
  raum(was, gross = 1) { if (this.stumm) return false; return this.hall.setz(was, gross); }

  /** Unter der Erde schweigt die Musik der Welt */
  leise(an) { this.stumm = an; if (an) this.hall.gib(); this.out.gain.setTargetAtTime(an ? 0 : 0.85, this.c.currentTime, an ? 0.6 : 2.5); if (an) { this.kapelle.halt(1.5); this.war = null; this.aufhoeren?.(); setTimeout(() => { if (this.stumm) this.bank.leere(); }, 4000); } else this.pause = zw(14, 30); }

  stop() { this.hall.gib(); this.out.gain.setTargetAtTime(0, this.c.currentTime, 0.8); this.stumm = true; this.aufhoeren?.(); this.kapelle.ende(); setTimeout(() => { try { this.out.disconnect(); this.room.disconnect(); } catch { /* schon weg */ } this.bank.ende(); }, 5000); }
}
