// Der Kern von GENESIS: Vielfalt sammeln, statt einen Sieger zu suchen.
//
// Eine Sammlung (Population) ist eine Karte der Möglichkeiten: Jedes Feld steht für eine Art zu sein (schlank und luftig,
// breit und dicht …) und hält das beste bisher gefundene Werk dieser Art (MAP-Elites, Mouret und Clune 2015). Auch ein
// schwaches Werk bleibt, solange es das einzige seiner Art ist – oft führt gerade der Umweg weiter. Landet nur noch selten
// etwas auf einem leeren Feld, wird die Karte feiner (refine): So geht der Vorrat an Möglichkeiten nicht aus, und was
// gefunden wurde, wird nicht gleich wieder überschrieben.
//
// Jedes Werk trägt im Erbgut auch das Programm, mit dem es Kinder zeugt (vary.js). Linien mit besseren Mutatoren bringen
// mehr hervor und breiten sich aus: Die Suche verbessert nebenbei ihre eigene Art zu suchen. Ob das wirklich so ist,
// entscheidet nicht der Augenschein, sondern der Vergleich auf unbekannten Aufgaben (self.js).
//
// Der Kern weiß nicht, was ein „Programm“ ist. Alles, was das Erbgut betrifft, steckt im Medium (hier: MEDIUM für die
// kleine Sprache aus lang.js). Ein anderes Medium – etwa Syntaxbäume echter Quelltexte – braucht nur dieselben Funktionen.
//
// Hat ein Bereich ein Gehirn (gehirn.js), entstehen je Messung mehrere Kinder, und gebaut wird nur das, von dem sich
// GENESIS am meisten verspricht. Das Bauen kostet die meiste Zeit, aber auch das Zeugen und Vorausdenken ist nicht umsonst.
// Darum die Warteliste: Wer nicht gleich gebaut wird, verfällt nicht, sondern wartet in seiner Sammlung und tritt beim nächsten
// Mal wieder an. So genügen halb so viele Geburten, und ausgesucht wird trotzdem strenger. Was sonst noch hilft und was nicht,
// steht mit Zahlen in tools/evolve/klug.mjs.

import { LIB, canon, size } from './lang.js';
import { breed, pair, pull, spontaneous } from './vary.js';
import { Hunch, print } from './ahnung.js';
import { Plan } from './strategie.js';
import { zusammenhang } from './blick.js';
import { Spielwiese } from './spielwiese.js';

/** Medium „kleine Sprache“: Zeugen, Normalform mit Hash, Länge. */
export const MEDIUM = {
  breed: (rnd, p, mut, ctx) => breed(rnd, p, mut, ctx),
  pair, pull,
  spontaneous: (rnd, sig, ctx) => spontaneous(rnd, sig, 16 + Math.floor(rnd() * 50), ctx),
  canon: (p, lib) => canon(p, lib),
  size,
};

/** Kernparameter mit Grenzen [klein, groß, Anfang] – auch sie treten gegen ihre Vorgänger an (self.js). */
export const CORE = {
  neugier: [0, 1, 0.5],          // Anteil der Eltern aus Feldern, in denen zuletzt etwas gelang
  auslese: [0, 1, 0.35],         // Anteil der Eltern nach Note
  grenze: [0, 1, 0],             // vom Rest: Anteil nach Neuheit bei der Geburt – Eltern vom Rand des Bekannten
  fremd: [0, 0.6, 0.15],         // Partner aus einer anderen Sammlung
  urzeugung: [0, 0.08, 0.01],    // Neubeginn aus dem Nichts
  erbmut: [0, 0.4, 0.1],         // wie oft auch der Mutator mutiert
  drift: [0, 1, 0.5],            // wirkungslose Kinder ersetzen ihre Mutter (neutrale Drift)
  stau: [60, 2000, 400],         // nach so vielen Versuchen ohne Neues gilt es als Stillstand
  paar: [0, 1, 0],               // so oft entsteht ein Kind durch Paarung nach Eigenschaften (vary.js · pair)
  anteil: [0.02, 0.8, 0.3],      // … und so viele Eigenschaften kommen dabei vom Vater
  misch: [0, 1, 0.4],            // … gemischt statt übernommen
  zug: [0, 1, 0],                // so oft wird unmittelbar an Eigenschaften gezogen (vary.js · pull)
  weit: [0.05, 2, 0.5],          // … und so kräftig
  dazu: [0, 1, 0.5],             // danach zusätzlich der Mutator
  wahl: [1, 16, 1],              // so viele Kinder je Messung; gemessen wird nur das aussichtsreichste (ahnung.js)
  schau: [1, 16, 4],             // … und so viele, wenn das Gehirn des Bereichs die Kinder einschätzen kann (mehr, wo das Bauen teurer ist)
};
export const defaultCore = () => Object.fromEntries(Object.entries(CORE).map(([k, v]) => [k, v[2]]));
export function sanitizeCore(c) { const d = defaultCore(); if (c && typeof c === 'object') for (const k of Object.keys(CORE)) { const v = Number(c[k]); if (Number.isFinite(v)) d[k] = Math.min(CORE[k][1], Math.max(CORE[k][0], v)); } return d; }
/** Kernparameter zweier Fassungen gemischt */
export const blendCore = (rnd, a, b) => sanitizeCore(Object.fromEntries(Object.keys(CORE).map((k) => { const t = rnd() < 0.5 ? (rnd() < 0.5 ? 0 : 1) : rnd(); return [k, a[k] + (b[k] - a[k]) * t]; })));
export function mutateCore(rnd, c) {
  const d = { ...c }, keys = Object.keys(CORE), n = 1 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) { const k = keys[Math.floor(rnd() * keys.length)], [a, b] = CORE[k]; d[k] = k === 'stau' ? d[k] * Math.exp((rnd() - 0.5) * 1.4) : d[k] + (rnd() - 0.5) * 0.5 * (b - a); }
  return sanitizeCore(d);
}

/** Mit Gehirn: So viele Kinder warten höchstens je Sammlung, und um so viel weniger werden dafür geboren. Eine junge Sammlung klettert noch,
 *  da zählt strenge Auslese mehr als Breite: Bis zu so vielen Messungen sucht sie wie zuvor */
const WARTEN = 24, GEBURTEN = 0.5, JUNG = 2500;

let nextId = 1;
/** Laufende Nummer für Werke; nach dem Laden eines Standes weiterzählen. */
export const bumpId = (n) => { if (n >= nextId) nextId = n + 1; };

/**
 * Eine Sammlung.
 * @param {object} area  Bereich: { id, sig, max, cells, measure(prog) → Zahlen|null, cellOf(f) → Feld }
 * @param {function} note (f, nov) → Note; für Werke das Urteil einer Schule, für Organe die gemessene Leistung
 */
export class Population {
  constructor(area, note, { name = area.id, commons = null } = {}) {
    this.area = area; this.note = note; this.name = name; this.commons = commons;
    this.cells = new Map(); this.list = []; this.seen = new Set(); this.stall = 0; this.evals = 0; this.born = 0;
    this.gain = 0; this.fresh = 0; this.neutral = 0; this.failed = 0; this.best = null; this.split = []; this.newAt = 0;
    this.puls = 1; this.splitAt = 0;                                                       // Anteil der letzten rund fünfzig Werke, die ein leeres Feld fanden
    this.hirn = null; this.lernt = false; this.wert = 0; this.treffer = 0; this._latte = -1; this._m0 = 0; this._m1 = 1;     // Gehirn des Bereichs, und ob es aus dieser Sammlung lernt; wert, treffer: Gewinn an Gutem bisher, Zahl der aufgenommenen Werke
  }

  get size() { return this.cells.size; }
  /** Feld eines Werks: Grundkarte des Bereichs, dazu die Teilungen, die diese Sammlung bisher vorgenommen hat */
  place(f) { let c = this.area.cellOf(f); for (const [k, m] of this.split) c = c * 2 + (f[k] > m ? 1 : 0); return c; }
  /**
   * Teilt alle Felder an dem Merkmal, in dem sich die vorhandenen Werke am stärksten unterscheiden (nur bei solchen, die
   * noch nicht geteilt sind). @param {Float64Array} s übliche Streuung je Merkmal @returns {number} Merkmal oder −1
   */
  refine(s, most = 8) {
    const L = this.list; if (L.length < 12 || this.split.length >= most) return -1; let best = -1, bv = 0, bm = 0;
    for (let k = 0; k < s.length; k++) { if (this.split.some((x) => x[0] === k)) continue; const v = L.map((e) => e.f[k]).sort((a, b) => a - b), q = (p) => v[Math.floor(p * (v.length - 1))], w = (q(0.8) - q(0.2)) / (s[k] + 1e-9); if (w > bv && q(0.5) < q(0.9)) { bv = w; best = k; bm = q(0.5); } }
    if (best < 0) return -1;
    this.split.push([best, Number(bm.toPrecision(5))]); this.cells.clear(); for (const e of L) { e.cell = this.place(e.f); this.cells.set(e.cell, e); } this._index(); this.newAt = this.splitAt = this.evals; this.puls = 1;
    return best;
  }
  /** Ist die Karte zu grob geworden? Dann verdrängt fast jedes neue Werk ein anderes, statt daneben zu stehen. */
  get eng() { return this.puls < 0.2 && this.evals - this.splitAt > 120; }
  /**
   * Was ist eine Note wert? Nicht jede Verbesserung zählt gleich: Aus Schlechtem Mittelmäßiges zu machen, bringt der Welt
   * nichts. 0 … 1; die Mitte liegt dort, wo das beste Viertel der Sammlung beginnt, und steigt mit ihr.
   */
  wertvoll(note) {
    if (this._latte !== this.evals >> 6) { this._latte = this.evals >> 6; const L = this.list, v = L.map((e) => e.note).sort((a, b) => a - b), q = (x) => v[Math.floor(x * (v.length - 1))]; if (v.length) { this._m0 = q(0.75); this._m1 = Math.max(0.02, (q(0.95) - q(0.6)) / 2.5); } }
    return 1 / (1 + Math.exp(-(note - this._m0) / this._m1));
  }
  _index() { this.list = [...this.cells.values()]; let b = null; for (const e of this.list) if (!b || e.note > b.note) b = e; this.best = b; }

  /** Legt ein Werk in sein Feld, wenn es leer oder das neue besser ist. @returns {number} 0: nein, 1: verbessert, 2: neues Feld */
  offer(e) {
    const old = this.cells.get(e.cell); this.puls += ((old ? 0 : 1) - this.puls) * 0.02;
    if (old && !(e.note > old.note + 1e-6 || (e.note > old.note - 1e-6 && e.size < old.size))) return 0;
    this.cells.set(e.cell, e);
    if (old) { const i = this.list.indexOf(old); if (i >= 0) this.list[i] = e; else this._index(); } else this.list.push(e);
    if (!this.best || this.best === old || e.note > this.best.note) this._index();
    if (!old) this.newAt = this.evals;
    return old ? 1 : 2;
  }

  /** Noten neu vergeben (der Maßstab hat sich verschoben oder die Schule hat sich geändert). */
  regrade() { for (const e of this.cells.values()) { e.note = this.note(e.f, e.nov, e); if (e.warm) e.warm = false; else if (e.c) e.c = null; } this._latte = -1; this._index(); }          // wer länger nicht Mutter war, gibt seine Übersetzung frei (Speicher)

  choose(rnd, core) {
    const L = this.list, n = L.length, x = rnd();
    if (n < 3) return L[Math.floor(rnd() * n)];
    if (x < core.neugier) { let b = L[Math.floor(rnd() * n)]; for (let i = 0; i < 2; i++) { const e = L[Math.floor(rnd() * n)]; if (e.luck > b.luck) b = e; } return b; }
    if (x < core.neugier + (1 - core.neugier) * core.auslese) { let b = L[Math.floor(rnd() * n)]; for (let i = 0; i < 2; i++) { const e = L[Math.floor(rnd() * n)]; if (e.note > b.note) b = e; } return b; }
    if (core.grenze > 0 && rnd() < core.grenze) { let b = L[Math.floor(rnd() * n)]; for (let i = 0; i < 2; i++) { const e = L[Math.floor(rnd() * n)]; if (e.nov > b.nov) b = e; } return b; }
    return L[Math.floor(rnd() * n)];
  }
}

export class Genesis {
  /**
   * @param {object} o { rnd, lib, mut (kanonischer Mutator), core, ahnung (kanonisches Programm oder null), medium }
   */
  constructor({ rnd, lib = null, mut, core = defaultCore(), ahnung = null, strategie = null, medium = MEDIUM }) {
    this.rnd = rnd; this.lib = lib; this.mut = mut; this.core = core; this.medium = medium; this.setHunch(ahnung); this.setPlan(strategie);
    this.evals = 0; this.births = 0; this.mutStats = new Map(); this.eigen = 0; this.klug = true; this.spielwiese = lib && medium === MEDIUM ? (lib.wiese ||= new Spielwiese({ rnd, lib })) : null;                // eigen: so oft zeugt statt des ererbten der eigene Mutator (familie.js)
  }

  setPlan(p) { if (p === this.strategie && this.planFor === this.core) return; this.strategie = p; this.planFor = this.core; this.plan = p ? new Plan(p, this.core) : null; }
  setHunch(p) { if (p === this.ahnung) return; this.ahnung = p; this.hunch = p ? new Hunch(p) : null; }

  /** Setzt ein Programm als Werk in eine Sammlung ein (Saat, Vorfahr, Zuwanderer). */
  plant(pop, geno, { mut = this.mut, from = 'saat', ma = 0 } = {}) {
    const c = this.medium.canon(geno, this.lib);
    if (!c) return null;
    const f = pop.area.measure(c);
    this.evals++; pop.evals++;
    if (!f) return null;
    const nov = pop.commons ? pop.commons.distance(f) : 0;
    pop.commons?.offer(f, nov);
    const e = { id: nextId++, p: geno, h: c.hash, f: Float64Array.from(f), nov, note: pop.note(f, nov), cell: pop.place(f), size: this.medium.size(geno), mut, ma, from, gen: 0, luck: 0.3, ok: 0, tries: 0 };
    pop.seen.add(c.hash);
    pop.offer(e);
    return e;
  }

  /** Sucht diese Sammlung schon in die Breite? */
  _breit(pop) { return this.klug && !!pop.hirn?.reif && pop.evals >= JUNG; }
  /** Der Partner: unter vieren der, der ihr am wenigsten ähnelt. Aus Fremdem entsteht mehr als aus Gutem und Gutem */
  _fern(L, ma) { const { rnd } = this, F = ma.f; let b = ma, bd = -1; for (let i = 0; i < 4; i++) { const x = L[Math.floor(rnd() * L.length)], f = x.f; let d = 0; for (let k = 0; k < F.length; k++) { const q = (f[k] - F[k]) / (Math.abs(f[k]) + Math.abs(F[k]) + 0.1); d += q * q; } if (x !== ma && d > bd) { bd = d; b = x; } } return b; }

  /** Zeugt ein Kind. @returns {object|null} null, wenn nichts Messbares dabei herauskam (wirkungslos, bekannt, zu groß) */
  _kid(pop, others) {
    const { rnd, medium } = this, core = this.plan ? this.plan.next(rnd, pop, pop.born) : this.core, viel = pop.area.sig.out.length > 1;      // eine einzige Eigenschaft (Klang): nichts zu paaren, und ein Zug daran löscht das ganze Werk
    this.births++; pop.born++;
    const ma = pop.choose(rnd, core);
    const mp = others?.length && rnd() < core.fremd ? others[Math.floor(rnd() * others.length)] : pop, pa = !mp.list.length ? ma : this._breit(pop) ? this._fern(mp.list, ma) : mp.list[Math.floor(rnd() * mp.list.length)];
    const ctx = { mate: pa.p, lib: this.lib, libList: this.lib?.list, stau: Math.min(1, pop.stall / core.stau), erfolg: ma.tries ? ma.ok / ma.tries : 0.2, max: pop.area.max };
    const wild = rnd() < core.urzeugung * (pop.stall > core.stau ? 4 : 1);
    // Manchmal kein gewöhnliches Kind, sondern eines mit einer eigenen kleinen Funktion samt Schleife (spielwiese.js)
    const sw = !wild && this.spielwiese?.kind(ma.p, ctx.max || 160, pop.area.id); if (sw) { ma.tries++; const c = medium.canon(sw.p, this.lib); if (!c || c.hash === ma.h || pop.seen.has(c.hash) || this._zulang(sw.p, c, ma, pop)) { this.spielwiese.verwirf(sw); if (!c) pop.failed++; return null; } return { ma, mp, pa, ctx, wild, mit: false, mut: ma.mut, kid: sw.p, c, way: -1, sw }; }
    let geno = ma.p, plain = true, way = 2;
    if (!wild && viel && core.paar > 0 && pa !== ma && rnd() < core.paar) { geno = medium.pair(rnd, geno, pa.p, { anteil: core.anteil, misch: core.misch, max: ctx.max }); plain = false; way = 0; }
    if (!wild && viel && core.zug > 0 && rnd() < core.zug) { geno = medium.pull(rnd, geno, { weit: core.weit, max: ctx.max }); if (plain) way = 1; plain = false; }
    const mit = !wild && (plain || rnd() < core.dazu), mut = this.eigen > 0 && rnd() < this.eigen ? this.mut : ma.mut, kid = wild ? medium.spontaneous(rnd, pop.area.sig, ctx) : mit ? medium.breed(rnd, geno, mut, ctx) : geno;
    ma.tries++;
    const c = medium.canon(kid, this.lib);
    if (!c) { pop.failed++; ma.luck *= 0.97; return null; }
    if (c.hash === ma.h) { pop.neutral++; if (rnd() < core.drift) ma.p = kid; return null; }                // gleiche Normalform: ma.c gilt weiter
    if (pop.seen.has(c.hash) || this._zulang(kid, c, ma, pop)) return null;
    return { ma, mp, pa, ctx, wild, mit, mut, kid, c, way };
  }

  /** Rechenbudget für Schleifen: Ausgerollt darf ein Programm nicht länger werden, als eines dieses Bereichs überhaupt sein darf – oder als seine Mutter schon war */
  _zulang(kid, c, ma, pop) { const g = pop.area.max || 160; if (!this.lib || !(c.nodes.length > g) || !kid.nodes.some((q) => q[0] >= LIB && this.lib.get(q[0])?.w)) return false; return c.nodes.length > Math.max(g, (ma.c || this.medium.canon(ma.p, this.lib))?.nodes.length || 0); }

  /** Wie viel verspricht dieses Kind gerade? */
  _wie(pop, x) {
    const L = pop.list, ma = x.ma; if (x.rang === undefined) { let u = 0; for (let i = 0; i < 6; i++) if (L[Math.floor(this.rnd() * L.length)].note <= ma.note) u++; x.rang = u / 6; }
    if (pop.hirn?.reif) { ma.c ||= this.medium.canon(ma.p, this.lib); ma.warm = true; } if (this.hunch.far || this.hunch.near || !pop.hirn?.reif) ma.print ||= print(this.medium.canon(ma.p, this.lib));
    x.v = this.hunch.rate(this.rnd, pop, x, this.medium.size(x.kid), x.rang, x.ctx.stau, this._breit(pop)); x.wann = pop.evals; x.bew = pop.cells.get(x.cell)?.note; return x.v;
  }
  /** Mehrere Geburten, eine Messung: Die Ahnung sucht aus. */
  _best(pop, others, n) {
    const W = this._breit(pop) ? (pop.warten ||= []) : null, rein = (x) => { let i = W.length; while (i && W[i - 1].v > x.v) i--; W.splice(i, 0, x); }; let best = null, bv = -1;
    for (let k = 0; k < n; k++) {
      const x = this._kid(pop, others); if (!x) continue; const v = this._wie(pop, x); if (W && !x.sw) { rein(x); continue; }              // wer eine geliehene Funktion trägt, wartet nicht
      if (v > bv) { this.spielwiese?.verwirf(best?.sw); bv = v; best = x; } else this.spielwiese?.verwirf(x.sw);
    }
    if (!W) return best; if (W.length > WARTEN) W.splice(0, W.length - WARTEN);
    // Wer schon länger wartet oder wessen Platz inzwischen anders besetzt ist, wird noch einmal eingeschätzt, bevor er drankommt
    for (let k = 0; k < 6 && W.length; k++) {
      const x = W.pop(); if (pop.seen.has(x.c.hash) || !this._heil(x.kid)) { k--; continue; } if ((pop.evals - x.wann > 12 || pop.cells.get(x.cell)?.note !== x.bew) && this._wie(pop, x) < (W[W.length - 1]?.v ?? -1)) { rein(x); continue; }
      if (best && bv > x.v) rein(x); else { this.spielwiese?.verwirf(best?.sw); best = x; } break;
    }
    return best;
  }
  /** Gibt es alle Bausteine noch, die dieses Programm benutzt? Während es wartete, kann einer vergessen worden sein */
  _heil(p) { for (const q of p.nodes || []) if (q[0] >= LIB && !this.lib?.get(q[0])) return false; return true; }

  /** Eine Messung mit allem davor. @returns {number} 1, wenn wirklich ein Werk gemessen wurde (das ist das Maß des Aufwands) */
  step(pop, others = null) {
    if (pop.area.rezept) zusammenhang(pop.area.kontext);
    const { rnd, core, medium } = this, n = pop.hirn?.reif ? Math.max(1, Math.min(16, Math.round(core.schau * (this._breit(pop) ? GEBURTEN : 1) * Math.sqrt((pop.area.bau || 0.6) / 0.6)))) : Math.round(core.wahl);
    if (!pop.list.length) return 0;
    const x = n > 1 && this.hunch ? this._best(pop, others, n) : this._kid(pop, others);
    if (!x) return 0;
    const { ma, mp, pa, ctx, wild, mit, kid, c } = x; let { mut } = x;
    if (pop.seen.size > 6000) { let k = 0; for (const h of pop.seen) { pop.seen.delete(h); if (++k > 2000) break; } }
    pop.seen.add(c.hash);
    const f = pop.area.measure(c, ma);
    this.evals++; pop.evals++;
    if (pop.lernt) pop.hirn.lerne(c, f, ma.c ? ma : null);
    if (!f) { pop.failed++; ma.luck *= 0.95; if (x.way >= 0) this.plan?.won(x.way, 0); this._gespielt(x, 0, 0, pop); return 1; }
    if (n > 1 && this.hunch) this.hunch.saw(pop, x, f);
    const nov = pop.commons ? pop.commons.distance(f) : 0, neu = pop.commons ? pop.commons.offer(f, nov) : false;
    const zeug = mut; if (rnd() < core.erbmut) { const m = medium.canon(medium.breed(rnd, mut, mut, { mate: pa.mut, lib: this.lib, libList: null, max: 60, stau: ctx.stau, erfolg: ctx.erfolg }), this.lib); if (m) mut = m; }
    const cell = pop.place(f), before = pop.cells.get(cell)?.note ?? 0;
    const e = { id: nextId++, p: kid, h: c.hash, f: Float64Array.from(f), nov, note: pop.note(f, nov), cell, size: medium.size(kid), mut, c: pop.hirn ? c : null, ma: ma.id, from: wild ? 'urzeugung' : x.sw ? 'schleife' : pa !== ma && mp !== pop ? 'fremd' : 'kind', gen: wild ? 0 : ma.gen + 1, luck: 0.3, ok: 0, tries: 0, print: c.print };
    const r = x.sw && !this.spielwiese.taugt(e, ma, pop) ? 0 : pop.offer(e), gewinn = r ? (r === 2 ? 0.05 : 0) + Math.max(0, pop.wertvoll(e.note) - (r === 2 ? 0 : pop.wertvoll(before))) : 0; if (r) pop.treffer++; pop.wert += gewinn;
    if (neu) pop.fresh++; if (x.way >= 0) this.plan?.won(x.way, r > 0); this._gespielt(x, r, gewinn, pop);
    if (r) { ma.ok++; ma.luck = ma.luck * 0.8 + 0.2; pop.stall = 0; pop.gain += r === 2 ? 1 : Math.min(1, Math.max(0, e.note - before) * 4); if (mit) this._credit(zeug, 1); }
    else { ma.luck *= 0.93; pop.stall++; if (mit) this._credit(zeug, 0); }            // gezählt wird nur, woran der Mutator beteiligt war
    return 1;
  }

  _gespielt(x, r, gewinn, pop) { const s = this.spielwiese; if (!s) return; if (x.sw) s.urteil(x.sw, r > 0, gewinn, pop.area.id, pop.name); else s.daneben(gewinn, pop.area.id); }

  /** Erfolg je Mutator mitzählen – daraus kommen die Herausforderer der zweiten Ebene. */
  _credit(mut, win) {
    let s = this.mutStats.get(mut.hash);
    if (!s) { if (this.mutStats.size > 400) { let k = 0; for (const [h, v] of this.mutStats) if (v.n < 6 || k++ < 40) this.mutStats.delete(h); } this.mutStats.set(mut.hash, s = { mut, n: 0, w: 0 }); }
    s.n++; s.w += win;
  }

  /** Mutatoren, deren Linien am meisten hervorgebracht haben (untere Vertrauensgrenze, damit Glückstreffer nicht zählen). */
  bestMutators(k = 4) {
    return [...this.mutStats.values()].filter((s) => s.n >= 12).map((s) => { const p = s.w / s.n; return { ...s, v: p - Math.sqrt((p * (1 - p) + 0.02) / s.n) }; }).sort((a, b) => b.v - a.v).slice(0, k);
  }

  /** Rechnet, bis die Zeit um oder die Zahl der Messungen erreicht ist. Als Generator, damit auch ein Hauptfaden ihn in Scheiben führen kann. */
  *work(pop, evals, others = null) {
    let n = 0, idle = 0;
    while (n < evals) { const d = this.step(pop, others); n += d; idle = d ? 0 : idle + 1; if (idle > 400) break; yield n; }
    return n;
  }
}

/** Führt einen Generator höchstens ms Millisekunden. @returns {boolean} fertig? */
export function runFor(gen, ms, clock = () => performance.now()) {
  const end = clock() + ms;
  do { if (gen.next().done) return true; } while (clock() < end);
  return false;
}
