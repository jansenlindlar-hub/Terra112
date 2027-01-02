// Der Klang der Welt von GENESIS: seine Musik, seine Lieder, seine Zeichen.
//
// Er komponiert ganze Stücke für ein Orchester (musik/). Jeder Ort hat seine eigenen; sie tauchen auf, wenn man näher kommt, in der Tonart
// der Welt, und gehen wieder. Schläft ein Ort noch, hört man nur, was unter der Musik liegt – Streicher, Bass, eine zweite Stimme –, erwacht
// er, setzt die Melodie ein. Auch unterwegs wird gespielt, leiser und weiter weg. Dazwischen ist es wirklich still: gut ein Drittel der Zeit
// hört man nur den Wind.
//
// Von außen kann man verlangen: Musik einer Stimmung (wunsch), ein kurzes Zeichen, dass etwas geschehen ist (zeichen), Musik ohne Pausen für
// eine Szene wie ein Rennen (szene) und einzelne Töne für Bauwerke, die klingen (spielton).

import { knapp } from '../../core/faeden.js';
import { leihe } from './musik/werkbank.js';
import { Kapelle } from './musik/kapelle.js';
import { Komponist } from './musik/komponist.js';
import { umfang } from './musik/instrumente.js';
import { GENRES_MUSIK, LEITERN, STIMMUNGEN, toenung } from './musik/stile.js';
import { Raumhall } from './musik/hallweg.js';
import { Ortsklang } from './musik/ortsklang.js';
import { Glocke } from './musik/glocke.js';
import { Volksfarbe } from './musik/volk.js';
import { ZEICHEN, Zeichenkasten, zeichenVon } from './musik/zeichen.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, R = Math.random, zw = (a, b) => a + (b - a) * R(), aus = (L) => L[Math.floor(R() * L.length)];
/** So laut ist Musik im Verhältnis zu allem anderen (Stücke haben −20 LUFS, am Ausgang also rund −25) */
const GRUND = 0.56;
/** Was ein schlafender Ort spielt: alles, was liegt und trägt */
const SCHLAF = new Set(['flaeche', 'bass', 'gegen', 'geste']);
/** Sekunden Stille zwischen zwei Stücken: an einem Ort, unterwegs, nach dem Aufbruch von einem Ort */
const PAUSE = { ort: [22, 55], weg: [30, 75], fort: [6, 14] };
const streu = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Bauwerke, die klingen. tief: Dort oder knapp darüber liegt Stufe 0; T: [Instrument, Stärke]; l: Dauer (s), ein: Ansatz, aus: Ausklang */
const BAUTON = {
  glocke: { tief: 56, T: [['handglocken', 0.95]], l: 3.2, ein: 0.003, aus: 0.5 }, zunge: { tief: 58, T: [['celesta', 1]], l: 1.8, ein: 0.003, aus: 0.35 }, saite: { tief: 47, T: [['harfe', 1.05]], l: 2.6, ein: 0.003, aus: 0.4 },
  pfeife: { tief: 45, T: [['orgel', 0.8]], l: 1.5, ein: 0.16, aus: 0.22 }, tropfen: { tief: 58, T: [['tropfen', 0.75], ['vibraphon', 0.32]], l: 1.4, ein: 0.002, aus: 0.4 },
};
/** So weit hört man sie (m), so viele Töne zugleich, so viele bleiben ausgepackt liegen */
const HOERWEITE = 70, TOENE_ZUGLEICH = 8, TOENE_DA = 24;
/** Musste ein Zeichen erst gemischt werden und kam so viel später (s), bleibt es weg */
const ZU_SPAET = 3;

export class OwnSound {
  /** @param {object} scape Soundscape der App  @param {object} snap Schnappschuss der Welt  @param {object} o { lager: { hol, leg }, laut: Musik 0…1, stand: Gedächtnis des Komponisten, neu: (stueck) => void, sprache: () => 'de' | 'en' } */
  constructor(scape, snap, { lager = null, laut = 1, stand = null, neu = null, sprache = null } = {}) {
    this.sprache = sprache; this.s = scape; const c = (this.c = scape.ctx); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(scape.master); this.room = c.createGain(); this.room.gain.value = 0.55; this.room.connect(scape.reverb?.input || scape.master); this.bufs = new Map(); this.jobs = []; this.t = 0; scape.eigen = this;
    this.leihe = leihe(c); this.bank = this.leihe.bank; this.kapelle = new Kapelle({ ctx: c, ziel: scape.master, bank: this.bank }); this.kapelle.laut(GRUND * laut); this.mv = laut; this.kasten = new Zeichenkasten({ bank: this.bank, tonart: () => this.tonart, musik: () => this.kapelle.jetzt }); this.komponist = new Komponist({ lager, bank: this.bank, neu: (s) => this.neuesStueck?.(s) }); this.neuesStueck = neu; if (stand) this.komponist.lies(stand); this.pause = 7; this.dichtT = 75; this.war = null; this.folge = {}; this.hall = new Raumhall(scape, this.bank); this.abendT = zw(20, 60); this._sammlung();
    this.out.gain.setTargetAtTime(0.85, c.currentTime, 2.5); this.setWorld(snap);
  }
  /** Die mitgelieferten Stücke und die, die seither dazugekommen sind */
  async _sammlung() { try { const { START } = await import('./musik/musik_start.js'); for (const s of START) this.komponist._auf(s, false); await this.komponist.beginne(); this.da = true; } catch (e) { console.info('[musik] Sammlung', e?.message || e); } }

  /** Tonart und Leiter der Welt gelten für alles, was hier klingt */
  setWorld(snap) { this.snap = snap; const K = snap.klang, pc = (7 + (snap.seed % 12)) % 12; if (pc !== this.pc) { this.kasten.leer(); this._bereit = false; } this.pc = pc; this.skala = K.skala?.length ? K.skala : [0, 2, 4, 7, 9]; this.farbe_ = toenung(this.skala); this.gegend = null; this.wasser = (K.patches || []).filter((p) => p.rolle === 'wasser'); for (const p of this.wasser) if (!this.bufs.has(p.id)) this.jobs.push(p); }
  /** Grundton der Welt und Tönung (stile.js) dessen, was spielt oder zuletzt gespielt hat: darin klingen Zeichen und Geläut */
  get tonart() { const A = this.kapelle.jetzt; if (A?.laeuft) this.farbe_ = toenung(LEITERN[A.g.m]); return { grund: this.pc, farbe: this.farbe_ }; }

  // ──────────────────────────────────────────────────────────────────── Wasser am Ufer ──

  /** GENESIS schreibt auch das Rauschen seiner Ufer selbst (evolve). Gerechnet wird einmal, in kleinen Portionen */
  _render(p) {
    const f = 98 * 2 ** (this.pc / 12), sr = 22050; let d; try { d = p.render(sr, 6, f); } catch { return; } let m = 1e-6, e = 0; for (const v of d) { m = Math.max(m, Math.abs(v)); e += v * v; } const n = d.length, k = Math.min(0.8 / m, 0.16 / Math.sqrt(e / n + 1e-9)), a = Math.floor(sr * 0.4), z = Math.floor(sr * 1.6), b = this.c.createBuffer(1, n, sr), o = b.getChannelData(0); for (let i = 0; i < n; i++) o[i] = d[i] * k * Math.min(1, i / a, (n - i) / z); this.bufs.set(p.id, b);
  }
  _ufer(app) {
    const sea = app._sea; if (!Number.isFinite(sea) || sea >= 160 || this.t <= (this._w || 0) || !this.wasser.length) return; this._w = this.t + 4.2; const b = this.bufs.get(aus(this.wasser).id); if (!b) return; const c = this.c, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(), w = c.createGain(), K = [s, l, g, w]; s.buffer = b; l.type = 'lowpass'; l.frequency.value = 5200; g.gain.value = 0.24 * (1 - sea / 160); w.gain.value = 0.35; s.connect(l); l.connect(g); let o = g; if (c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = zw(-0.4, 0.4); g.connect(o); K.push(o); } o.connect(this.out); o.connect(w); w.connect(this.room); s.start(); s.onended = () => { for (const x of K) x.disconnect(); };
  }

  update(dt, app) { if (this.c.state !== 'running') return; this.t += dt; if (this.jobs.length && (this._j = (this._j || 0) + 1) % 8 === 0) this._render(this.jobs.shift()); this._musik(dt, app); if (!this.stumm) this._ufer(app); }

  // ──────────────────────────────────────────────────────────────────────────── Musik ──

  /** Welches Genre gehört zu diesem Ort? Mischungen wechseln zwischen ihren Eltern */
  _genre(o, n) { const E = o.genre || o.E?.genre || {}; return E.b && n % 3 === 2 ? E.b : E.a || 'eden'; }
  /** Das nächste Stück dieses Ortes. Jeder Ort hat zwei, drei eigene, die immer wiederkehren, und ab und zu ein neues */
  _fuer(o) { const n = (this.folge[o.id] = (this.folge[o.id] ?? -1) + 1), ge = this._genre(o, n), L = this.komponist.von(ge).filter((s) => (this.komponist.herzen[s.id] || 0) >= 0).sort((a, b) => (a.id < b.id ? -1 : 1)); if (!L.length) return null; const h = streu(o.id); return n % 4 === 3 ? this.komponist.waehle(ge, { ausser: this.zuletzt }) : L[(h + (n % 3) * 7) % L.length]; }
  /** Und was passt unterwegs? Nachts anderes als am Tag, hoch oben anderes als am Wasser */
  _fuerWeg(app) { const dunkel = (app.world.own?.dunkel ?? 0) > 0.5, hoch = (app.player.agl || 0) > 90, meer = Number.isFinite(app._sea) && app._sea < 120; return this.komponist.waehle(this.gegend && R() < (dunkel ? 0.4 : 0.65) ? this.gegend : dunkel ? aus(['nacht', 'kosmos', 'stille', 'versunken']) : hoch ? aus(['kosmos', 'eden', 'fantasie', 'held']) : meer ? aus(['kueste', 'kueste', 'versunken', 'eden', 'stille']) : aus(['eden', 'stille', 'fantasie', 'eden', 'kosmos']), { ausser: this.zuletzt, skala: this.skala }); }
  /** Die Klangsprache der Gegend (musik/stile.js), etwa 'kueste': Unterwegs spielt dort meist, was zu ihr gehört. null: keine eigene. Gilt, bis eine andere Welt kommt */
  heimat(genre) { this.gegend = GENRES_MUSIK.includes(genre) ? genre : null; if (this.gegend === 'kueste') this.kasten.lege(zeichenVon('kueste')); }
  _los(s, o) { this.zuletzt = s.id; this.kapelle.spiele(s, o); }
  _musik(dt, app) {
    if (this.stumm || !this.da) return; const K = this.kapelle, sp = app.genesis?.spiel, P = app.player.pos; if ((this._m = (this._m || 0) - dt) > 0) return; const d = 0.25; this._m = d;
    // Eine Tour bringt ihre eigene Musik mit (features/journeys). So lange schweigt die der Welt, und danach lässt sie sich etwas Zeit
    if (app.guide?.active && app.guide.musicOn) { if (K.jetzt) K.halt(3); this.war = null; this.frei = false; this.pause = PAUSE.fort[1]; return; } this.pause -= d; this._dichte(d); if (this.t > 9 && (!K.jetzt || (K.jetzt.laeuft && K.jetzt.t > 5))) { if (this._bereit) this.kasten.takt(d); else this._bereite(); }
    // Spricht jemand oder summt ein Rätsel, tritt die Musik zurück; bei einem Zeichen auch, aber nur kurz
    const redet = sp?.stimme?.redet || this.singt; this.farbe?.takt(this.t, !this.szene_ && !redet && this.t > (this.zeichenBis || 0)); let frage = false; if (sp?.R) for (const r of sp.R.values()) if (r.art === 'lied' && !r.fertig && Math.hypot(P.x - r.H.x, P.z - r.H.z) < 22) frage = true; K.senke(frage ? 0.12 : redet ? 0.34 : this.t < (this.zeichenBis || 0) && this.t > this.zeichenAb - 0.3 ? this.neben : 1);
    if (this.szene_) { K.nah(1); if (!K.spielt && this.pause <= 0) { const s = this.komponist.waehle(this.szene_, { ausser: this.zuletzt }); if (s) { this._los(s, { grund: this.pc, ein: 0.4, ueber: 1.5, nur: this.spielart.nur, trieb: this.spielart }); this.pause = 1; } } return; }
    if (this.wunsch_) { K.nah(1); const W = this.wunsch_; if (K.spielt || W.laedt) return; if (W.bis && this.t < W.bis - 25) { const s = this.komponist.waehle(aus(W.G), { ausser: this.zuletzt }); if (s) { this._los(s, { grund: this.pc, ein: 1.5 }); return; } } this.wunsch_ = null; this.pause = Math.max(this.pause, zw(...PAUSE.ort)); }
    const wo = app.world.own?.orte?.wo?.(P.x, P.z), o = wo && wo.l < 1.95 ? wo.o : null, wach = o && !!sp?.s?.wach?.[o.id], fest = o && sp?.leben?.fest?.o === o.id && sp.leben.fest.bis > sp.leben.t; if (o && wach) this._abend(d, app, o);
    if (this.war && (!o || o.id !== this.war)) { K.nah(0); if ((this.fort = (this.fort || 0) + d) > 3.5) { K.halt(3); this.war = null; this.fort = 0; this.pause = Math.max(this.pause, zw(...PAUSE.fort)); } return; } this.fort = 0;
    if (this.war) { K.nah(0.2 + 0.8 * (1 - glatt(0.95, 1.95, wo.l))); K.nur(wach || fest ? null : SCHLAF); if (!K.spielt) { this.war = null; this.pause = zw(...PAUSE.ort); } return; }
    // Unterwegs klingt es weiter weg. Kommt man an einen Ort, macht dieses Stück dem des Ortes Platz
    if (K.spielt) { if (this.frei && o && wo.l < 1.5) { K.halt(5); this.frei = false; this.pause = zw(5, 9); } return; } this.frei = false; if (this.pause > 0) return;
    if (o && wo.l < 1.5) { if ((this.bleibt = (this.bleibt || 0) + d) < 2) return; this.bleibt = 0; const s = fest ? this.komponist.waehle('fest', { ausser: this.zuletzt }) : this._fuer(o); if (!s) { this.pause = 20; return; } this.war = o.id; K.nah(0.2); this._los(s, { grund: this.pc, ein: 2.5, nur: wach || fest ? null : SCHLAF }); return; } this.bleibt = 0;
    if (!o) { const s = this._fuerWeg(app); if (!s) { this.pause = 20; return; } this.frei = true; K.nah(0.72); this._los(s, { grund: this.pc, ein: 4 }); this.pause = zw(...PAUSE.weg) + 90; }
  }
  /** Und nebenher schreibt er weiter: selten, in einem eigenen Faden, und nur, wenn gerade nichts zu laden ist */
  _dichte(d) { if ((this.dichtT -= d) > 0) return; this.dichtT = zw(45, 100); if (this.dichtet || (this.kapelle.jetzt && !this.kapelle.jetzt.laeuft) || this.darfDichten?.() === false || knapp()) return; this.dichtet = true; this.komponist.schritt(this.war && R() < 0.4 ? this.komponist.alle.get(this.zuletzt)?.genre || null : null).catch(() => {}).finally(() => { this.dichtet = false; }); }
  /** Musik lauter, leiser, aus: 0…1, unabhängig von allen Geräuschen */
  musikLaut(v) { this.mv = klemm(Number(v) || 0, 0, 1); this.kapelle.laut(GRUND * (this.szene_ ? 1.35 : 1) * this.mv * (this.rv ?? 1)); }
  /** Der Regler des Spielers („Musik leiser“) liegt über allem, was das Spiel selbst mit der Lautstärke tut */
  musikRegler(v) { this.rv = klemm(Number.isFinite(Number(v)) ? Number(v) : 1, 0, 1); this.musikLaut(this.mv); }
  /** Ein anderes Stück, jetzt */
  weiter() { this.kapelle.halt(1.2); this.wunsch_ = null; this.war = null; this.frei = false; this.bleibt = 0; this.pause = 0.8; }
  /** Für besondere Szenen, etwa ein Rennen: spielt ohne Pause Stücke dieser Art, bis null kommt */
  szene(genre) { if ((this.szene_ || null) === (genre || null)) return; this.szene_ = genre || null; this.spielart = { nur: null, eile: 1, hoch: 0 }; this.wunsch_ = null; this.war = null; this.kapelle.halt(genre ? 1 : 3); this.pause = genre ? 0 : 12; this.musikLaut(this.mv); }
  /** Wie eine Szene gespielt wird. nur: Set der Rollen, die dabei sind (satz.js), oder null; eile: Faktor aufs Tempo; hoch: Halbtöne. Bleibt für alle Stücke der Szene */
  treibe({ nur = null, eile = 1, hoch = 0 } = {}) { if (!this.szene_) return; this.spielart = { nur, eile, hoch }; this.kapelle.nur(nur); this.kapelle.treibe({ eile, hoch }); }
  /** Der Akkord, der gerade klingt (0…11), oder null: für Zeichen, die in die Musik passen sollen */
  get akkord() { return this.kapelle.jetzt?.akkord || null; }
  /** Die Töne (0…11), die das ganze laufende Stück über passen, oder null */
  get leiter() { return this.kapelle.jetzt?.leiter || null; }
  /** Gefällt mir (1) oder nicht (−1): das Stück, das gerade läuft, oder eines mit dieser Kennung */
  herz(v, id = null) { const s = id || this.kapelle.spielt?.id; return s ? this.komponist.herz(s, v) : false; }
  get spielt() { return this.kapelle.spielt; }

  /**
   * Musik einer Stimmung, sofort. Meist ein frisch komponiertes Stück; dauert das zu lange, eines aus der Sammlung. Danach geht alles weiter wie sonst.
   * Mit volk stattdessen die Musikfarbe eines Volks der Küste (musik/volk.js): Was spielt, spielt weiter, und dann und wann erklingt darüber eine Weise.
   * @param {object} o { stimmung: ruhig | froh | traurig | episch | geheimnisvoll | grusel | still, dauer: Sekunden (ohne Angabe: ein Stück; bei still zwei Minuten; bei volk 75 s),
   *   volk: kalk | steg | meer, null: keine Weisen mehr }
   * @returns {Promise<{ id: string, name: object, genre: string, dauer: number }|null>} was jetzt spielt; null: Stille oder unbekannte Stimmung
   */
  async wunsch({ stimmung = 'ruhig', dauer = 0, volk } = {}) {
    if (volk !== undefined) return this._volk(volk, dauer); if (this.stumm && this.s.unten?.an) return this.s.unten.wunsch({ stimmung, dauer }); const K = this.kapelle; dauer = klemm(Number(dauer) || 0, 0, 3600); if (stimmung === 'still') { this.farbe?.ruf(null); this.wunsch_ = null; this.war = null; this.frei = false; K.halt(3); this.pause = dauer || 120; return null; } const G = STIMMUNGEN[stimmung]; if (!G) return null; const W = (this.wunsch_ = { G, bis: dauer ? this.t + dauer : 0, laedt: true }); this.war = null; this.frei = false; this.szene_ = null; K.halt(2.5);
    const ge = aus(G); let s = null; for (let i = 0; !this.da && i < 40; i++) await new Promise((r) => setTimeout(r, 100)); if (R() < 0.7) s = await Promise.race([this.komponist.frisch(ge, { dauer: dauer && dauer < 170 ? dauer : null, skala: this.skala }).catch(() => null), new Promise((r) => { setTimeout(r, 4500, null); })]); if (this.wunsch_ !== W) return null; W.laedt = false; s ||= this.komponist.waehle(ge, { ausser: this.zuletzt, skala: this.skala }) || this.komponist.waehle('eden'); if (!s || this.stumm) { this.wunsch_ = null; return null; } K.nah(1); this._los(s, { grund: this.pc, ein: 1.2, ueber: 2 }); await K.jetzt?.bereit; if (this.wunsch_ !== W) return null; return { id: s.id, name: s.name, genre: s.genre, dauer: K.jetzt?.dauer || 0 };
  }

  /** @returns {{ volk: string, dauer: number }|null} */
  _volk(volk, dauer) {
    if (!volk || this.stumm) { this.farbe?.ruf(null); return null; } dauer = klemm(Number(dauer) || 75, 5, 3600); this.farbe ||= new Volksfarbe({ glocke: new Glocke(this.s), musik: () => this.kapelle.jetzt, tonart: () => this.pc, laut: () => this.mv, meer: () => (this.s.unterWasser ? this.s.leiser : null) }); return this.farbe.ruf(volk, dauer, this.t) ? { volk, dauer } : null;
  }

  /** Holt, was der erste Fund braucht (glocke.js), und mischt die Zeichen im Voraus; was danach fällig wird, erledigt der Kasten (zeichen.js) nebenher */
  async _bereite() { this._bereit = true; this.kasten.lege(zeichenVon()); const { VORRAT } = await import('./musik/glocke.js'); for (const [i, m] of VORRAT) { if (this.stumm) return; await this.bank.ton(i, m).catch(() => null); } await this.kasten.fuelle(); }
  /** Mischt ein Zeichen im Voraus, damit es im rechten Augenblick da ist. Die der Küste liegen von selbst bereit, sobald heimat('kueste') gilt. @returns {Promise<boolean>} liegt es bereit? */
  bereite(art) { return this.kasten.bereite(art); }
  /**
   * Ein kurzes Zeichen, dass etwas geschehen ist: eine kleine Geste des Orchesters, in der Tönung des Stücks, das gerade spielt. neu und entdeckt warten bis zu 2,6 und 1,3 s auf den
   * nächsten Akkord und wechseln zwischen drei Fassungen; neu fällt weg, solange ein anderes Zeichen klingt. Musik tritt so lange zurück, bei wasser_kommt (11 s) hört sie auf.
   * @param {string} art fund | geschafft | neu | entdeckt | portal | gefahr, an der Küste auch wasser_kommt | rad_dreht | stein_faellt @param {object} o { v: Stärke 0…1, neben: wie laut die Musik daneben bleibt 0…1 } @returns {Promise<number>} Dauer in Sekunden, 0: gerade ging es nicht
   */
  async zeichen(art, { v = 1, neben = ZEICHEN[art]?.neben ?? 0.4 } = {}) {
    const c = this.c; if (c.state !== 'running' || (ZEICHEN[art]?.weicht && this.t < (this.zeichenBis || 0))) return 0; const unten = this.stumm && this.s.unten?.an, t0 = c.currentTime, Z = await this.kasten.hol(art); if (!Z || c.state !== 'running' || c.currentTime > t0 + ZU_SPAET) return 0; const w = this.kasten.wann(art), s = c.createBufferSource(), g = c.createGain(), l = Z.b.duration; s.buffer = Z.b; s.playbackRate.value = 2 ** ((this.kapelle.jetzt?.hoch_ || 0) / 12); g.gain.value = 0.9 * klemm(Number(v) || 0, 0, 1.5) * Math.sqrt(0.25 + 0.75 * this.mv); s.connect(g); g.connect(unten ? this.s.unten.innen : this.s.master);
    this.zeichenAb = this.t + w; this.zeichenBis = this.zeichenAb + l * 0.55; this.neben = klemm(neben, 0, 1); if (art === 'wasser_kommt' && !this.stumm) { this.kapelle.halt(1.8); this.war = null; this.frei = false; this.pause = Math.max(this.pause, l + 10); } s.start(c.currentTime + w); s.onended = () => { s.disconnect(); g.disconnect(); }; return w + l;
  }

  /**
   * Ein Ton eines klingenden Bauwerks, an seinem Ort und in der Leiter der Welt. Nur Aufnahmen: Was noch nicht geladen ist, bleibt still und ist beim nächsten Mal da.
   * Die Musik spielt daneben weiter. @param {object} o { art: glocke | zunge | saite | pfeife | tropfen, stufe: 0 (tief) … 15, x, y, z: Ort in der Welt, v: 0…1 } @returns {boolean} erklingt er?
   */
  spielton({ art, stufe = 0, x = NaN, y = NaN, z = NaN, v = 0.6 } = {}) {
    const c = this.c, B = BAUTON[art]; v = klemm(Number(v) || 0, 0, 1); if (!B || this.stumm || c.state !== 'running' || !v) return false; const ort = Number.isFinite(x + y + z), K = this.s.kopf, d = ort && K ? Math.hypot(x - K[0], y - K[1], z - K[2]) : 0; if (d > HOERWEITE) return false;
    const n = klemm(Math.round(stufe) || 0, 0, 15), k = this.skala.length, m = B.tief + ((((this.pc - B.tief) % 12) + 12) % 12) + this.skala[n % k] + 12 * Math.floor(n / k), L = B.T.map(([i, a]) => [this._bauton(i, m), a]); if (!L[0][0]) return false; const S = (this.spieler ||= []); if (S.length >= TOENE_ZUGLEICH) S.shift().aus(); const t = c.currentTime + 0.004, g = c.createGain(), w = c.createGain(), Q = [], KN = [g, w]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.25 * v * (1 - glatt(0.7, 1, d / HOERWEITE)), t + B.ein); g.gain.setTargetAtTime(0, t + B.l * 0.6, B.aus); w.gain.value = 0.4; let a = g; if (ort && c.createPanner) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 4; p.rolloffFactor = 1.1; if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); g.connect(p); a = p; KN.push(p); } a.connect(this.s.master); a.connect(w); w.connect(this.room);
    for (const [G, st] of L) { if (!G) continue; const s = c.createBufferSource(), h = c.createGain(); s.buffer = G.b; s.playbackRate.value = (440 * 2 ** ((G.hoehe - 69) / 12)) / G.f; if (G.e > 0) { s.loop = true; s.loopStart = G.a; s.loopEnd = G.e; } h.gain.value = st * G.v; s.connect(h); h.connect(g); s.start(t, G.von); s.stop(t + B.l * 0.6 + B.aus * 6); Q.push(s); KN.push(s, h); } const E = { aus: () => { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, 0.03); for (const s of Q) s.stop(c.currentTime + 0.2); } }; S.push(E); let offen = Q.length; for (const s of Q) s.onended = () => { if (--offen) return; for (const q of KN) q.disconnect(); const i = S.indexOf(E); if (i >= 0) S.splice(i, 1); }; return true;
  }
  /** Ein ausgepackter Ton für spielton; die zuletzt gebrauchten bleiben liegen. null: wird gerade geholt */
  _bauton(i, m) { const [u, o] = umfang(i), M = (this.bautoene ||= new Map()); while (m < u) m += 12; while (m > o) m -= 12; const k = `${i}|${m}`, da = M.get(k); if (da) { M.delete(k); M.set(k, da); return da; } if (da === undefined) { M.set(k, null); this.bank.ton(i, m).then((G) => { if (!G?.echt || this.stumm) { M.delete(k); return; } M.set(k, { ...G, hoehe: m }); for (const x of M.keys()) { if (M.size <= TOENE_DA) break; M.delete(x); } }, () => M.delete(k)); } return null; }

  /**
   * Ein Geräusch, das an einem Ort andauert (musik/ortsklang.js). In jedem Bild rufen, solange es da ist; bleibt der Ruf aus, blendet es aus.
   * Höchstens sechs zugleich, die nächsten gewinnen. @param {string} name kanal | quelle | sickern | muehlrad | werft | hafen | steinbruch | brunnen_leer | laufbrunnen | trinken | schacht | riff | tangfeld
   * @param {object} o { x, y, z: Ort in der Welt, v: 0…1 (beim Wasser: wie viel fließt, beim Mühlrad: wie schnell es sich dreht) } @returns {boolean} klingt es gerade?
   */
  dauer(name, { x = NaN, y = NaN, z = NaN, v = 1 } = {}) { this.orte ||= new Ortsklang(this.s, this.bank); return this.orte.dauer(name, x, y, z, v); }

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

  /** Unter der Erde schweigt die Musik der Welt und gibt ihren Speicher her; was gerade noch klingt, klingt aus */
  leise(an) { this.stumm = an; if (an) this.hall.gib(); this.out.gain.setTargetAtTime(an ? 0 : 0.85, this.c.currentTime, an ? 0.6 : 2.5); this.wunsch_ = null; if (an) { this.farbe?.ruf(null); this.kapelle.halt(1.5); this.war = null; this.frei = false; this.aufhoeren?.(); this.bautoene?.clear(); this.bank.leere(); } else this.pause = zw(5, 12); }

  stop() { if (this.s.eigen === this) this.s.eigen = null; this.hall.gib(); this.out.gain.setTargetAtTime(0, this.c.currentTime, 0.8); this.stumm = true; this.aufhoeren?.(); this.orte?.ende(); this.kapelle.ende(); setTimeout(() => { try { this.out.disconnect(); this.room.disconnect(); } catch { /* schon weg */ } this.leihe.zurueck(); }, 5000); }
}
