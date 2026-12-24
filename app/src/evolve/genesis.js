// Der Kern von GENESIS: Vielfalt sammeln, statt einen Sieger zu suchen.
//
// Eine Sammlung (Population) ist eine Karte der Möglichkeiten: Jedes Feld steht für eine Art zu sein (schlank und luftig,
// breit und dicht …) und hält das beste bisher gefundene Werk dieser Art (MAP-Elites, Mouret und Clune 2015). Auch ein
// schwaches Werk bleibt, solange es das einzige seiner Art ist – oft führt gerade der Umweg weiter. Ist die Karte voll,
// wird sie feiner (refine): So geht der Vorrat an Möglichkeiten nicht aus.
//
// Jedes Werk trägt im Erbgut auch das Programm, mit dem es Kinder zeugt (vary.js). Linien mit besseren Mutatoren bringen
// mehr hervor und breiten sich aus: Die Suche verbessert nebenbei ihre eigene Art zu suchen. Ob das wirklich so ist,
// entscheidet nicht der Augenschein, sondern der Vergleich auf unbekannten Aufgaben (self.js).
//
// Der Kern weiß nicht, was ein „Programm“ ist. Alles, was das Erbgut betrifft, steckt im Medium (hier: MEDIUM für die
// kleine Sprache aus lang.js). Ein anderes Medium – etwa Syntaxbäume echter Quelltexte – braucht nur dieselben Funktionen.

import { canon, size } from './lang.js';
import { breed, pair, pull, spontaneous } from './vary.js';
import { Hunch, print } from './ahnung.js';
import { Plan } from './strategie.js';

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
  }

  get size() { return this.cells.size; }
  /** Feld eines Werks: Grundkarte des Bereichs, dazu die Teilungen, die diese Sammlung bisher vorgenommen hat */
  place(f) { let c = this.area.cellOf(f); for (const [k, m] of this.split) c = c * 2 + (f[k] > m ? 1 : 0); return c; }
  /**
   * Teilt alle Felder an dem Merkmal, in dem sich die vorhandenen Werke am stärksten unterscheiden (nur bei solchen, die
   * noch nicht geteilt sind). @param {Float64Array} s übliche Streuung je Merkmal @returns {number} Merkmal oder −1
   */
  refine(s, most = 6) {
    const L = this.list; if (L.length < 12 || this.split.length >= most) return -1; let best = -1, bv = 0, bm = 0;
    for (let k = 0; k < s.length; k++) { if (this.split.some((x) => x[0] === k)) continue; const v = L.map((e) => e.f[k]).sort((a, b) => a - b), q = (p) => v[Math.floor(p * (v.length - 1))], w = (q(0.8) - q(0.2)) / (s[k] + 1e-9); if (w > bv && q(0.5) < q(0.9)) { bv = w; best = k; bm = q(0.5); } }
    if (best < 0) return -1;
    this.split.push([best, Number(bm.toPrecision(5))]); this.cells.clear(); for (const e of L) { e.cell = this.place(e.f); this.cells.set(e.cell, e); } this._index(); this.newAt = this.evals;
    return best;
  }
  _index() { this.list = [...this.cells.values()]; let b = null; for (const e of this.list) if (!b || e.note > b.note) b = e; this.best = b; }

  /** Legt ein Werk in sein Feld, wenn es leer oder das neue besser ist. @returns {number} 0: nein, 1: verbessert, 2: neues Feld */
  offer(e) {
    const old = this.cells.get(e.cell);
    if (old && !(e.note > old.note + 1e-6 || (e.note > old.note - 1e-6 && e.size < old.size))) return 0;
    this.cells.set(e.cell, e);
    if (old) { const i = this.list.indexOf(old); if (i >= 0) this.list[i] = e; else this._index(); } else this.list.push(e);
    if (!this.best || this.best === old || e.note > this.best.note) this._index();
    if (!old) this.newAt = this.evals;
    return old ? 1 : 2;
  }

  /** Noten neu vergeben (der Maßstab hat sich verschoben oder die Schule hat sich geändert). */
  regrade() { for (const e of this.cells.values()) e.note = this.note(e.f, e.nov); this._index(); }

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
    this.evals = 0; this.births = 0; this.mutStats = new Map();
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

  /** Zeugt ein Kind. @returns {object|null} null, wenn nichts Messbares dabei herauskam (wirkungslos, bekannt, zu groß) */
  _kid(pop, others) {
    const { rnd, medium } = this, core = this.plan ? this.plan.next(rnd, pop, this.births) : this.core;
    this.births++; pop.born++;
    const ma = pop.choose(rnd, core);
    const mp = others?.length && rnd() < core.fremd ? others[Math.floor(rnd() * others.length)] : pop, pa = mp.list.length ? mp.list[Math.floor(rnd() * mp.list.length)] : ma;
    const ctx = { mate: pa.p, lib: this.lib, libList: this.lib?.list, stau: Math.min(1, pop.stall / core.stau), erfolg: ma.tries ? ma.ok / ma.tries : 0.2, max: pop.area.max };
    const wild = rnd() < core.urzeugung * (pop.stall > core.stau ? 4 : 1);
    let geno = ma.p, plain = true, way = 2;
    if (!wild && core.paar > 0 && pa !== ma && rnd() < core.paar) { geno = medium.pair(rnd, geno, pa.p, { anteil: core.anteil, misch: core.misch, max: ctx.max }); plain = false; way = 0; }
    if (!wild && core.zug > 0 && rnd() < core.zug) { geno = medium.pull(rnd, geno, { weit: core.weit, max: ctx.max }); if (plain) way = 1; plain = false; }
    const kid = wild ? medium.spontaneous(rnd, pop.area.sig, ctx) : plain || rnd() < core.dazu ? medium.breed(rnd, geno, ma.mut, ctx) : geno;
    ma.tries++;
    const c = medium.canon(kid, this.lib);
    if (!c) { pop.failed++; ma.luck *= 0.97; return null; }
    if (c.hash === ma.h) { pop.neutral++; if (rnd() < core.drift) ma.p = kid; return null; }
    if (pop.seen.has(c.hash)) return null;
    return { ma, mp, pa, ctx, wild, kid, c, way };
  }

  /** Mehrere Geburten, eine Messung: Die Ahnung sucht aus. */
  _best(pop, others, n) {
    let best = null, bv = -1; const L = pop.list;
    for (let k = 0; k < n; k++) {
      const x = this._kid(pop, others); if (!x) continue;
      let under = 0; for (let i = 0; i < 6; i++) if (L[Math.floor(this.rnd() * L.length)].note <= x.ma.note) under++;
      x.ma.print ||= print(this.medium.canon(x.ma.p, this.lib));
      const v = this.hunch.rate(this.rnd, pop, x, this.medium.size(x.kid), under / 6, x.ctx.stau); if (v > bv) { bv = v; best = x; }
    }
    return best;
  }

  /** Eine Messung mit allem davor. @returns {number} 1, wenn wirklich ein Werk gemessen wurde (das ist das Maß des Aufwands) */
  step(pop, others = null) {
    const { rnd, core, medium } = this, n = Math.round(core.wahl);
    if (!pop.list.length) return 0;
    const x = n > 1 && this.hunch ? this._best(pop, others, n) : this._kid(pop, others);
    if (!x) return 0;
    const { ma, mp, pa, ctx, wild, kid, c } = x;
    if (pop.seen.size > 6000) { let k = 0; for (const h of pop.seen) { pop.seen.delete(h); if (++k > 2000) break; } }
    pop.seen.add(c.hash);
    const f = pop.area.measure(c, ma);
    this.evals++; pop.evals++;
    if (!f) { pop.failed++; ma.luck *= 0.95; this.plan?.won(x.way, 0); return 1; }
    if (n > 1 && this.hunch) this.hunch.saw(pop, x, f);
    const nov = pop.commons ? pop.commons.distance(f) : 0, neu = pop.commons ? pop.commons.offer(f, nov) : false;
    let mut = ma.mut;
    if (rnd() < core.erbmut) { const m = medium.canon(medium.breed(rnd, ma.mut, ma.mut, { mate: pa.mut, lib: this.lib, libList: null, max: 60, stau: ctx.stau, erfolg: ctx.erfolg }), this.lib); if (m) mut = m; }
    const cell = pop.place(f), before = pop.cells.get(cell)?.note ?? 0;
    const e = { id: nextId++, p: kid, h: c.hash, f: Float64Array.from(f), nov, note: pop.note(f, nov), cell, size: medium.size(kid), mut, ma: ma.id, from: wild ? 'urzeugung' : pa !== ma && mp !== pop ? 'fremd' : 'kind', gen: wild ? 0 : ma.gen + 1, luck: 0.3, ok: 0, tries: 0, print: c.print };
    const r = pop.offer(e);
    if (neu) pop.fresh++; this.plan?.won(x.way, r > 0);
    if (r) { ma.ok++; ma.luck = ma.luck * 0.8 + 0.2; pop.stall = 0; pop.gain += r === 2 ? 1 : Math.min(1, Math.max(0, e.note - before) * 4); this._credit(ma.mut, 1); }
    else { ma.luck *= 0.93; pop.stall++; this._credit(ma.mut, 0); }
    return 1;
  }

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
