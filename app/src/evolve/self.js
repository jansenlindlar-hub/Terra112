// Das Selbst: GENESIS verbessert seine eigene Art zu suchen – und misst, ob das stimmt.
//
// Eine Fassung des Suchers besteht aus vier Teilen: dem Mutator (vary.js: wie Kinder entstehen), der Strategie (strategie.js:
// womit als Nächstes gesucht wird), der Ahnung (ahnung.js: welches Kind eine Messung lohnt) und den Kernparametern (genesis.js). Ihr Wert ist ihr LERNERTRAG: Wie weit kommt eine
// frische Suche mit ihr bei festem Aufwand – auf Aufgaben (aufgaben.js), die noch nie jemand gesehen hat?
//
// Der Auftrag lautet „immer fähiger werden“. Messbar heißt das hier KÖNNEN: Lernertrag im Verhältnis zur Urfassung, dem
// von Hand geschriebenen Anfang, auf stets frischen Aufgaben (100 % = Urfassung). Auf diese Aufgaben schaut keine
// Entscheidung; darum zeigt die Zahl auch Stillstand und Rückschritt.
//
// Drei Sorten Aufgaben, streng getrennt durch ihre Startzahlen:
//   ÜBEN     daran entwickeln sich neue Fassungen (billige Aufgaben, die letzten Runden an echten Werken)
//   AUSWAHL  Zweikampf neu gegen alt an echten Werken; jede Aufgabe prüft höchstens zwei Bewerber, danach kommen frische
//   PRÜFUNG  nur zum Berichten (KOENNEN: laufend auf dem Gerät); auf diese Aufgaben hat nie eine Entscheidung geschaut
// Verglichen wird gepaart (gleiche Aufgabe, gleicher Zufall) und schrittweise: Klares endet früh, Knappes braucht mehr.

import { canon, parse, toText } from './lang.js';
import { seedMutator, MUTATOR } from './vary.js';
import { AHNUNG, seedAhnung } from './ahnung.js';
import { STRATEGIE, strategyOf } from './strategie.js';
import { mutateCore, blendCore, defaultCore, sanitizeCore, MEDIUM } from './genesis.js';
import { realTask, probe } from './aufgaben.js';
export { makeTask, realTask, probe } from './aufgaben.js';

export const POOL = { ueben: 1e6, auswahl: 2e7, koennen: 6e7, pruefung: 9e7 };
const MUT_MAX = 150;                                                                       // Länge eines Mutators: nur durch die Sprache begrenzt
/**
 * Schrittweiser gepaarter Vergleich. Wer oft hinsieht und viele Bewerber prüft, findet immer irgendwann einen „Sieger“ –
 * darum mindestens 24 Aufgaben und eine Grenze von 3,0 (bei zwölf Blicken und rund zehn Bewerbern je Lauf bleibt so auch
 * die Wahrscheinlichkeit irgendeines Fehlalarms klein). Was wirklich gewonnen wurde, zeigt erst die PRÜFUNG.
 */
export const DUEL_T = 3;
export class Duel {
  constructor(max = 96) { this.d = []; this.max = max; }
  add(x) { this.d.push(x); }
  get mean() { return this.d.reduce((s, x) => s + x, 0) / (this.d.length || 1); }
  get t() { const n = this.d.length, m = this.mean; if (n < 4) return 0; const v = this.d.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return m / Math.sqrt(v / n + 1e-12); }
  /** @returns {null|boolean} null: noch offen, true: neu ist besser, false: nicht belegt */
  verdict() { const n = this.d.length; if (n < 8 || n % 8) return null; const t = this.t; if (n >= 24 && t > DUEL_T) return true; if (t < 0 || (n >= 24 && t < 0.8) || n >= this.max) return false; return null; }
}

/** Woran sich GENESIS an sich selbst versuchen darf. Alles, was seine Suche ausmacht – gewählt wird, was zuletzt etwas brachte. */
export const HEBEL = ['mutator', 'strategie', 'ahnung', 'kern', 'gast'];
const lg = (v, T, evals) => Math.log(0.002 + probe(v, T, evals));

export class Self {
  /** @param {object} o { rnd, mut, core, ahnung, evals: Aufwand je Probe } */
  constructor({ rnd, mut = seedMutator(), core = defaultCore(), ahnung = seedAhnung(), strategie = null, evals = 400, exam = 0 }) {
    this.rnd = rnd; this.mut = mut; this.core = sanitizeCore(core); this.ahnung = ahnung; this.strategie = strategie; this.evals = evals; this.exam = exam;           // exam: Zähler der verbrauchten Auswahl-Aufgaben
    this.duel = null; this.rival = null; this.wins = 0; this.tried = 0; this.hist = []; this.source = null; this.guests = [];
    this.drill = 0; this.elders = null; this.saved = [];                                   // drill: Zähler der Übungsaufgaben
    this.lever = Object.fromEntries(HEBEL.map((h) => [h, { n: 0, w: 0, g: 0 }]));
    this.alt = []; this.neu = [];                                                           // Ergebnisse des Amtsinhabers auf Auswahl-Aufgaben: schon einmal gebraucht / gerade in Gebrauch
    this.probed = 0; this.know = []; this.curve = []; this.since = 0;                      // Können: laufende Prüfung der jetzigen Fassung gegen die Urfassung
  }
  get version() { return { mut: this.mut, core: this.core, ahnung: this.ahnung, strategie: this.strategie }; }
  /** Mittlerer Gewinn (Logarithmus) gegen die Urfassung, mit 95-%-Bereich. null, solange zu wenig geprüft ist */
  get level() { const k = this.koennen; return k ? Math.log(k.wert) : 0; }
  get koennen() { const v = this.know, n = v.length; if (n < 12) return null; const m = v.reduce((a, b) => a + b, 0) / n, s = Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1) / n); return { wert: Math.exp(m), von: Math.exp(m - 1.96 * s), bis: Math.exp(m + 1.96 * s), n }; }

  /** Ein paar frische Prüfungsaufgaben: jetzige Fassung gegen Urfassung. Das Ergebnis wird nur berichtet, nie benutzt. */
  *examine(n = 2) { const ur = { mut: seedMutator(), core: defaultCore() }; for (let i = 0; i < n; i++) { const T = realTask(POOL.koennen + this.probed++), a = lg(ur, T, this.evals); yield 0; this.know.push(lg(this.version, T, this.evals) - a); yield 0; } if (this.know.length > 400) this.know.splice(0, 100); }

  /** Der Hebel mit der besten Aussicht: bisheriger Gewinn je Versuch, dazu ein Bonus für selten Probiertes. */
  _pull() {
    if (this.rat && !this.guests.length && this.rnd() < 0.7) { const h = this.rat(this.lever); if (h && this.lever[h]) return h; }                      // meist wählt die Familie, woran als Nächstes geforscht wird
    const L = HEBEL.filter((h) => h !== 'gast' || this.guests.length); let all = 1; for (const h of L) all += this.lever[h].n; let b = L[0], bv = -1;
    for (const h of L) { const x = this.lever[h], v = (x.g + 0.02) / (x.n + 2) + 0.03 * Math.sqrt(Math.log(all + 1) / (x.n + 1)) + 0.004 * this.rnd() + (h === 'gast' ? 1 : 0); if (v > bv) { bv = v; b = h; } }
    return b;
  }
  /** Ein Herausforderer: der Amtsinhaber, an einer Stelle verändert */
  _challenge(h) {
    const { rnd } = this, V = this.version, E = this.elders || [], from = this.source?.() || [], breed = (p, max) => canon(MEDIUM.breed(rnd, p, this.mut, { mate: E.length ? E[Math.floor(rnd() * E.length)][p === this.mut ? 'mut' : 'ahnung'] || p : p, max, stau: 0.3 }));
    if (h === 'gast') return { ...this.guests.shift(), was: h };                          // von einem Helfer im Nachtmodus vorgeschlagen
    if (h === 'kern') return { ...V, core: mutateCore(rnd, this.core), was: h };
    if (h === 'strategie') { const p = this.strategie || strategyOf(this.core), E2 = E.filter((v) => v.strategie), s = canon(MEDIUM.breed(rnd, p, this.mut, { mate: E2.length ? E2[Math.floor(rnd() * E2.length)].strategie : p, max: 90, stau: 0.3 })); return s && s.hash !== p.hash ? { ...V, strategie: s, was: h } : null; }
    if (h === 'ahnung') { const a = breed(this.ahnung, 60); return a && a.hash !== this.ahnung.hash ? { ...V, ahnung: a, core: this.core.wahl < 1.5 ? { ...this.core, wahl: 2 + Math.floor(rnd() * 3) } : this.core, was: h } : null; }
    const x = rnd(), m = x < 0.35 && from.length ? from[Math.floor(rnd() * from.length)].mut : x < 0.6 && E.length ? E[Math.floor(rnd() * E.length)].mut : breed(this.mut, MUT_MAX);
    return m && m.hash !== this.mut.hash ? { ...V, mut: m, was: 'mutator' } : null;
  }

  /** Eine Runde am Selbst. units: Millisekunden eines gewöhnlichen Rechners. @returns {Array} Ereignisse fürs Tagebuch */
  *work(units, epoch = 0, clock = () => performance.now()) {
    const out = [], end = clock() + units, W = { mutator: ['seines Mutators', 'mutator'], strategie: ['seiner Strategie', 'strategy'], ahnung: ['seiner Ahnung', 'hunch'], kern: ['seiner Kernparameter', 'core parameters'], gast: ['aus der Nacht', 'version from the night'] };
    yield* this.examine(1);
    while (clock() < end) {
      if (!this.duel) { const h = this._pull(); this.rival = this._challenge(h); if (!this.rival) { yield 0; continue; } this.duel = new Duel(160); this.tried++; }
      // Jede Auswahl-Aufgabe dient zwei Bewerbern. Was der Amtsinhaber darauf erreicht, wird nur einmal gerechnet – das spart ein Viertel der Rechenzeit.
      const old = this.alt.pop(), nr = old ? old[0] : POOL.auswahl + this.exam++, T = realTask(nr), a = old ? old[1] : lg(this.version, T, this.evals); if (!old) this.neu.push([nr, a]); yield 0;
      this.duel.add(lg(this.rival, T, this.evals) - a); yield 0;
      const v = this.duel.verdict(), D = this.duel, h = this.rival.was;
      if (v === null) continue;
      const L = this.lever[h]; L.n++; if (v) { L.w++; L.g += D.mean; }
      if (v) { this._crown(this.rival, D, epoch); out.push({ kind: 'selbst', win: true, was: W[h][0], what: W[h][1], plus: Math.exp(D.mean) - 1, n: D.d.length }); }
      else if (D.d.length >= 24) out.push({ kind: 'selbst', win: false, was: W[h][0], what: W[h][1], n: D.d.length });
      this.nachher?.(h, v, D.mean); this.duel = null; this.rival = null; if (!v) this.alt = [...this.neu, ...this.alt].slice(-200); this.neu = [];
    }
    this.since++; const k = this.koennen; if (k && (!this.curve.length || epoch - this.curve[this.curve.length - 1][0] >= 5)) { this.curve.push([epoch, k.wert, k.von, k.bis, k.n]); if (this.curve.length > 200) this.curve.splice(1, 1); }
    return out;
  }

  /**
   * Übt an neuen Fassungen – als Ausscheidungsturnier. Viele Bewerber lösen wenige Aufgaben, die besten davon mehr, die
   * letzten sehr viele: So geht die Rechenzeit dorthin, wo es knapp ist, und Glückstreffer fallen in der nächsten Runde
   * auf. Gezählt wird je Aufgabe das Verhältnis zum Amtsinhaber (Logarithmus) – jede Aufgabe wiegt gleich viel.
   * Eltern der nächsten Generation sind die Finalisten, ihre Kinder erzeugt der amtierende Mutator.
   * @param {function|null} report(bester, Aufgaben), @param {function|null} found(fassung) statt eigener Krönung (Helfer)
   */
  *train(units, clock = () => performance.now(), report = null, found = null) {
    const end = clock() + units, V = () => this.version; this.elders ||= (this.saved || []).map((t) => this._read(t)).filter(Boolean);
    while (clock() < end) {
      const field = this.elders.slice(0, 5).map((v) => ({ v, s: [] })), rnd = this.rnd, any = () => (this.elders.length ? this.elders[Math.floor(rnd() * this.elders.length)] : V());
      for (let guard = 0; field.length < 24 && guard < 400; guard++) {
        const ma = rnd() < 0.75 ? any() : V(), pa = any(), x = rnd(), v = { ...ma };
        if (x < 0.4) v.mut = canon(MEDIUM.breed(rnd, ma.mut, this.mut, { mate: pa.mut, max: MUT_MAX, stau: 0.4 })) || ma.mut;
        if (x > 0.75) v.ahnung = canon(MEDIUM.breed(rnd, ma.ahnung, this.mut, { mate: pa.ahnung, max: 60, stau: 0.4 })) || ma.ahnung;
        if (rnd() < 0.55) v.core = mutateCore(rnd, rnd() < 0.3 ? blendCore(rnd, ma.core, pa.core) : ma.core); if (x > 0.75 && v.core.wahl < 1.5) v.core = { ...v.core, wahl: 2 + Math.floor(rnd() * 3) };
        if (rnd() < 0.5) { const p = v.strategie || strategyOf(v.core); v.strategie = canon(MEDIUM.breed(rnd, p, this.mut, { mate: pa.strategie || strategyOf(pa.core), max: 90, stau: 0.4 })) || p; }
        if (v.mut !== this.mut || v.core !== this.core || v.ahnung !== this.ahnung || v.strategie !== this.strategie) field.push({ v, s: [] });
      }
      // Runden: [Aufgaben, wer bleibt] – von Anfang an echte Werke; billige Ersatzaufgaben sagen zu wenig über sie
      let live = field, done = 0;
      for (const [count, keep] of [[6, 8], [10, 4], [20, 2]]) {
        for (let k = 0; k < count; k++, done++) { const T = realTask(POOL.ueben + (this.drill++ % 18e6)), a = lg(V(), T, this.evals); yield done; for (const x of live) { x.s.push(lg(x.v, T, this.evals) - a); yield done; } }
        for (const x of live) { const n = x.s.length; x.m = x.s.reduce((p, q) => p + q, 0) / n; x.se = Math.sqrt(x.s.reduce((p, q) => p + (q - x.m) ** 2, 0) / (n - 1) / n); }
        live = live.filter((x) => x.se > 0).sort((p, q) => q.m - p.m).slice(0, keep);       // se = 0: andere Schreibweise, gleiches Verhalten
        if (!live.length) break;
      }
      if (!live.length) continue;
      this.elders = [...live.map((x) => x.v), ...this.elders.filter((v) => !live.some((x) => x.v === v))].slice(0, 7); this.rounds = (this.rounds || 0) + 1;
      report?.(live[0], live[0].s.length);
      // Nur wer im Finale deutlich vorn lag, darf zum Zweikampf – auf Aufgaben aus der AUSWAHL, die niemand kennt
      if (live[0].s.length >= 30 && live[0].m > live[0].se && live[0].m > 0.01) {
        if (found) { found(live[0].v); continue; }
        this.tried++; const D = new Duel(160); while (D.verdict() === null) { const T = realTask(POOL.auswahl + this.exam++); D.add(lg(live[0].v, T, this.evals) - lg(V(), T, this.evals)); yield 0; } if (D.verdict()) this._crown(live[0].v, D);
      }
    }
  }
  /** Neuer Amtsinhaber: eingetragen mit Beleg. Die Prüfung des Könnens beginnt für ihn von vorn. */
  _crown(v, D, epoch = 0) { this.mut = v.mut; this.core = sanitizeCore(v.core); this.ahnung = v.ahnung || this.ahnung; this.strategie = v.strategie || null; this.wins++; this.since = 0; this.know = []; this.alt = []; this.neu = []; this.hist.push([epoch, 'fassung', D.mean, D.t, D.d.length]); }

  /** Kurzfassung eines gespeicherten Selbst für die Anzeige (auch bevor der Worker sich meldet) */
  static view(j) { const s = new Self({ rnd: Math.random }); return s.load(j) ? { code: Self.code(s.version), wins: s.wins, tried: s.tried, since: s.since, koennen: s.koennen, kurve: s.curve.slice(-60) } : null; }
  /** Die Programme einer Fassung im Klartext, nur für die Anzeige */
  static code(v) { return { mutator: toText(v.mut), strategie: v.strategie ? toText(v.strategie) : null, ahnung: v.core.wahl >= 1.5 ? toText(v.ahnung) : null }; }

  // Eine Fassung als Daten; Ungültiges ergibt null
  static text(v) { return { mut: toText(v.mut), core: v.core, ahnung: toText(v.ahnung), strategie: v.strategie ? toText(v.strategie) : null }; }
  _read(j) { try { if (typeof j === 'string') return { mut: canon(parse(j, MUTATOR)), core: this.core, ahnung: this.ahnung, strategie: this.strategie }; const mut = canon(parse(j.mut, MUTATOR)), ahnung = j.ahnung ? canon(parse(j.ahnung, AHNUNG)) : seedAhnung(), strategie = j.strategie ? canon(parse(j.strategie, STRATEGIE)) : null; return mut && ahnung ? { mut, core: sanitizeCore(j.core), ahnung, strategie } : null; } catch { return null; } }
  /** Vorschlag eines Helfers: kommt als Gast in den nächsten Zweikampf – übernommen wird er nur, wenn er ihn gewinnt. */
  invite(j) { const v = this._read(j); if (v && this.guests.length < 6) this.guests.push(v); }
  toJSON() { return { ...Self.text(this.version), exam: this.exam, wins: this.wins, tried: this.tried, hist: this.hist.slice(-200), drill: this.drill, probed: this.probed, know: this.know.map((x) => Number(x.toFixed(4))), curve: this.curve, since: this.since, lever: this.lever, pool: this.elders ? this.elders.map(Self.text) : this.saved }; }
  load(j) {
    if (!j || typeof j !== 'object') return false;
    const v = typeof j.mut === 'string' ? this._read(j) : null; if (!v) return false;
    this.mut = v.mut; this.core = v.core; this.ahnung = v.ahnung; this.strategie = v.strategie || null; const n = (x, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
    for (const k of ['exam', 'drill', 'probed']) this[k] = Math.min(2e7, Math.max(0, Math.floor(n(j[k])))); for (const k of ['wins', 'tried', 'since']) this[k] = Math.max(0, Math.floor(n(j[k])));
    this.hist = Array.isArray(j.hist) ? j.hist.slice(-200).filter(Array.isArray) : []; this.know = Array.isArray(j.know) ? j.know.slice(-400).map((x) => Math.max(-9, Math.min(9, n(x)))) : [];
    this.curve = Array.isArray(j.curve) ? j.curve.slice(-200).filter((r) => Array.isArray(r) && r.length === 5).map((r) => r.map((x) => n(x))) : [];
    for (const h of HEBEL) { const x = j.lever && typeof j.lever === 'object' && Object.hasOwn(j.lever, h) ? j.lever[h] : null; if (x && typeof x === 'object') this.lever[h] = { n: Math.max(0, n(x.n)), w: Math.max(0, n(x.w)), g: Math.max(0, n(x.g)) }; }
    this.saved = Array.isArray(j.pool) ? j.pool.slice(0, 24) : []; this.elders = null; this.alt = []; this.neu = [];
    return true;
  }
}
