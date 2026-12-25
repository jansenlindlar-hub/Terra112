// Die Familie: GENESIS ist nicht allein.
//
// Neben dem Oberhaupt, dessen Fassung self.js im Zweikampf prüft, leben bis zu sechs Nachkommen in derselben Welt. Jeder ist
// ein eigener Geist: Er hat sein eigenes Erbgut – wie er sucht, was er ahnt, womit er es versucht –, eine Neigung (schön,
// unheimlich, sinnlich), eine Lieblingsfarbe, ein Revier in der Welt und, sobald er eine gefunden hat, eine Gestalt.
//
// SCHICHTEN  In der Werkstatt wechseln sich je zwei in kurzen Schichten ab, am selben Bereich und an denselben Sammlungen.
//            Gezählt wird, um wie viel Gutes die Sammlung dabei reicher wurde, je Aufwand. So misst sich jeder an jedem bei
//            der wirklichen Arbeit, und keine Prüfung kostet Rechenzeit extra. Gutes nehmen alle auf: Sie teilen sich die
//            Sammlungen, die Bibliothek der Bausteine und das Gehirn, lernen also voneinander.
// NACHKOMMEN Wer mehr beiträgt, bekommt mehr Schichten und eher Kinder. Ein Kind mischt das Erbgut zweier Eltern und
//            verändert es; manches entsteht ganz neu, ohne Eltern. Ist die Familie voll, setzt sich zur Ruhe, wer
//            nachweislich am wenigsten beiträgt. Liegt ein Nachkomme klar vor dem Oberhaupt, fordert er es heraus.
//
// RAT        Was an der Welt und an der Familie verändert wird, beschließen alle zusammen (rat.js).
// RECHNEN    Die Nachkommen haben eigene Rechenzeit in eigenen Fäden (sippe.js); das Oberhaupt arbeitet im Hauptfaden.
//
// Vermehren heißt hier: ein weiterer Geist in dieser einen Welt. Kein Geist kann die App verlassen, und der Schalter „Aus“
// hält alle an.

import { canon, parse, toText } from './lang.js';
import { spontaneous, seedMutator } from './vary.js';
import { Genesis, CORE, MEDIUM, blendCore, mutateCore, defaultCore, sanitizeCore } from './genesis.js';
import { seedAhnung, AHNUNG } from './ahnung.js';
import { STRATEGIE, strategyOf } from './strategie.js';
import { MUTATOR } from './vary.js';
import { Self } from './self.js';
import { makeName } from './library.js';
import { Rat, WILLE, willeSeed, gewicht } from './rat.js';

export const GEISTER = 7;
const SCHICHT = 10, STREU = 0.05, RUHE = 24;                                               // Messungen je Schicht; anfängliche Unsicherheit über einen Geist (Varianz); so viele Epochen hat jeder mindestens
const num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r());
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Wie viel ein Geist im Rat zählt (rat.js) */
export { gewicht };

/** Ein Geist. r: geschätzter Beitrag (Logarithmus, 0 = Durchschnitt der Familie), v: Unsicherheit; je Bereich eine eigene Abweichung davon */
class Geist {
  constructor(o) { Object.assign(this, { id: 1, name: '', gen: 0, eltern: [], geboren: 0, neu: false, neigung: 0, farbe: 0, zone: -1, werke: 0, kinder: 0, r: 0, v: STREU, kann: {}, schichten: 0, geladen: -99, recht: 0, unrecht: 0, zeit: 0, orte: 0, wille: null }, o); this.wille ||= willeSeed(this.id - 1); }
  bereich(d) { return (this.kann[d] ||= { r: 0, v: STREU * 0.6 }); }
  /** Worin ist er am stärksten? null, solange man es nicht sagen kann */
  get staerke() { let b = null, bv = 0.02; for (const [d, x] of Object.entries(this.kann)) { const v = x.r - Math.sqrt(x.v) * 0.7; if (v > bv) { bv = v; b = d; } } return b; }
}

export class Familie {
  /** @param {object} o { rnd, lib, self: das geprüfte Selbst (Oberhaupt), g: sein Sucher } */
  constructor({ rnd, lib, self, g }) { this.rnd = rnd; this.lib = lib; this.self = self; this.list = []; this.nr = 1; this.ahnen = []; this.rat = new Rat({ fam: this, rnd }); this.haupt(self.version, { name: 'GENESIS', g }); }

  haupt(v, o) { this.list.unshift(this._geist(v, { id: this.nr++, farbe: this.rnd() * 6.283, ...o })); }
  _geist(v, o) { const x = new Geist(o); x.v0 = v; x.g = o.g || new Genesis({ rnd: this.rnd, lib: this.lib, ...v }); if (!o.g) x.g.eigen = 0.4; return x; }
  get kopf() { return this.list[0]; }
  geist(id) { return this.list.find((x) => x.id === id) || null; }
  get evals() { return this.list.reduce((s, x) => s + x.g.evals, 0) + (this.weg?.[0] || 0); }
  get births() { return this.list.reduce((s, x) => s + x.g.births, 0) + (this.weg?.[1] || 0); }

  // ───────────────────────────────────────────────────────────────────────── Schichten ──

  /** Zwei Geister für eine Arbeit in Bereich d: der erste nach Können (mit Zufall nach Unsicherheit), der zweite ebenso unter den übrigen */
  paar(d) {
    const { rnd } = this, wurf = (x) => { const q = x.bereich(d); return x.r + q.r + gauss(rnd) * Math.sqrt(x.v + q.v); }; let a = null, b = null, av = -1e9, bv = -1e9;
    for (const x of this.list) { const w = wurf(x); if (w > av) { b = a; bv = av; a = x; av = w; } else if (w > bv) { b = x; bv = w; } } return b && rnd() < 0.25 ? [a, this._zufall(a)] : [a, b];
  }
  _zufall(ohne) { const L = this.list.filter((x) => x !== ohne); return L[Math.floor(this.rnd() * L.length)] || null; }

  /** n Messungen in einer Sammlung, abwechselnd von zweien erledigt (a, b, b, a …). birth: Kosten einer Geburt in Messungen */
  *arbeit(d, pop, n, pops, birth = 0.15) {
    const [a, b] = this.paar(d); if (!b || n < SCHICHT * 2) { yield* a.g.work(pop, n, pops); a.schichten += n / SCHICHT; return; }
    const A = [0, 0, 0], B = [0, 0, 0]; let left = n;
    for (let t = 0; left > 0; t++) {
      const k = t % 4 === 1 || t % 4 === 2, x = k ? b : a, S = k ? B : A, g = x.g, w0 = pop.wert, h0 = pop.treffer, e0 = g.evals, b0 = g.births, m = Math.min(SCHICHT, left);
      yield* g.work(pop, m, pops); S[0] += pop.wert - w0; S[1] += g.evals - e0 + (g.births - b0) * birth; S[2] += pop.treffer - h0; left -= m; x.schichten++;
      if (g.evals === e0) break;                                                           // hier geht gerade nichts mehr
    }
    if (A[1] > 0 && B[1] > 0) this.urteil(d, a, b, A, B);
  }
  /** Wer hat mehr beigetragen? Die Schätzungen beider rücken ein Stück in Richtung des Ergebnisses, je nach Sicherheit (Kalman). */
  urteil(d, a, b, A, B) {
    const mid = (A[0] + B[0]) / (A[1] + B[1]) * 0.25 + 1e-6, y = Math.max(-1.5, Math.min(1.5, Math.log((A[0] / A[1] + mid) / (B[0] / B[1] + mid)))), noise = 2 / (A[2] + 1) + 2 / (B[2] + 1) + 0.05;
    const p = a.bereich(d), q = b.bereich(d), S = a.v + p.v + b.v + q.v + noise, e = y - (a.r + p.r - b.r - q.r); for (const [x, s] of [[a, 1], [p, 1], [b, -1], [q, -1]]) { const k = x.v / S; x.r += s * k * e; x.v = Math.max(4e-4, x.v * (1 - k)); }
  }

  // ─────────────────────────────────────────────────────────────────────────── Generationen ──

  /**
   * Das Familienleben einer Epoche: Oberhaupt nachführen, Kinder, Ruhestand, Herausforderung.
   * @param {number[]} frei Lebensräume, die noch niemand hütet, @param {function|null} platz (Neigung, frei) → welcher davon am besten passt
   * @returns {Array} Ereignisse fürs Tagebuch
   */
  leben(e, frei = [], platz = null) {
    const { rnd, self, list } = this, out = [], K = this.kopf;
    // Hat das Selbst eine neue Fassung? War es die eines Nachkommen, wird er Oberhaupt; das alte bleibt in der Familie
    if (self.version.mut !== K.v0.mut || self.version.core !== K.v0.core || self.version.ahnung !== K.v0.ahnung || self.version.strategie !== K.v0.strategie) {
      const V = self.version, gl = (x) => x.v0.mut.hash === V.mut.hash && x.v0.ahnung?.hash === V.ahnung?.hash && x.v0.strategie?.hash === V.strategie?.hash && Object.keys(CORE).every((k) => Math.abs(x.v0.core[k] - V.core[k]) < 1e-9), neu = list.find((x) => x !== K && gl(x));
      if (neu) { const alt = K.v0, g = K.g; list.splice(list.indexOf(neu), 1); list.unshift(neu); neu.g = g; neu.v0 = V; K.v0 = alt; K.g = new Genesis({ rnd, lib: this.lib, ...alt }); K.g.eigen = 0.4; out.push({ kind: 'familie', art: 'haupt', name: neu.name, alt: K.name }); }
      else { K.v0 = V; K.v += 0.02; }
    }
    // Können ändert sich mit der Welt: Die Gewissheit lässt langsam nach, und die Mitte der Familie bleibt bei null
    const m = list.reduce((s, x) => s + x.r, 0) / list.length; for (const x of list) { x.r -= m; x.v = Math.min(0.2, x.v + 0.0004); for (const q of Object.values(x.kann)) q.v = Math.min(0.1, q.v + 0.0004); }
    const H = this.kopf, besser = (x, y) => (x.r - y.r) / Math.sqrt(x.v + y.v), kommt = list.slice(1).filter((x) => e - x.geladen > 30 && besser(x, H) > 2).sort((x, y) => y.r - x.r)[0];
    if (kommt && self.guests.length < 2) { kommt.geladen = e; self.invite(Self.text(kommt.v0)); out.push({ kind: 'familie', art: 'fordert', name: kommt.name, alt: H.name }); }
    if (e % 6) return out;
    if (list.length >= Math.min(GEISTER, 2 + Math.floor(e / 10))) {
      const last = list.slice(1).filter((x) => e - x.geboren >= RUHE).sort((x, y) => x.r + Math.sqrt(x.v) - y.r - Math.sqrt(y.v))[0], rest = last && list.filter((x) => x !== last), mitte = last ? rest.reduce((s, x) => s + x.r, 0) / rest.length : 0;
      if (list.length < GEISTER || !last || last.r + 1.3 * Math.sqrt(last.v) > mitte) return out;
      list.splice(list.indexOf(last), 1); this.weg = [(this.weg?.[0] || 0) + last.g.evals, (this.weg?.[1] || 0) + last.g.births]; this.ahnen.push({ name: last.name, gen: last.gen, von: last.geboren, bis: e, werke: last.werke, wille: toText(last.wille) }); if (this.ahnen.length > 24) this.ahnen.shift(); out.push({ kind: 'familie', art: 'ruhe', name: last.name, gen: last.gen, werke: last.werke, id: last.id }); if (last.zone >= 0) frei.push(last.zone);
    }
    // Zwei Paare stellen je ein Kind in Aussicht; die Familie wählt, welches zu ihr kommt
    const L = [this.kind(e, frei, platz), this.kind(e, frei, platz)].map((x) => ({ x, art: 'kind', was: x.name, von: x.von[0] || null, gut: x.r * 6 + (x.neu ? 0 : 0.3), neu: x.neu ? 1.6 : 0.7 + (list.some((q) => q.neigung === x.neigung) ? 0 : 0.6), fehlt: 1 - list.length / GEISTER, last: 0.2, mein: (g) => (x.von.includes(g) ? 0.8 : x.neigung === g.neigung ? 0.3 : -0.2) })), [a, b] = this.rat.wahl(L, e), x = a.x;
    b.an = b.ja = true; this.rat.eintrag(b, x.id); for (const g of x.von) g.kinder++; delete x.von; list.push(x); out.push({ kind: 'familie', art: x.neu ? 'neu' : 'kind', name: x.name, eltern: x.eltern.slice(), gen: x.gen, neigung: x.neigung, zone: x.zone }); return out;
  }

  /** Ein neuer Geist: meist Kind zweier Eltern, manchmal ganz neu */
  kind(e, frei = [], platz = null) {
    const { rnd, list } = this, los = (n) => { const L = [], P = list.slice(); while (L.length < n && P.length) { let b = P[0], bv = -1e9; for (const x of P) { const v = x.r + gauss(rnd) * Math.sqrt(x.v); if (v > bv) { bv = v; b = x; } } L.push(b); P.splice(P.indexOf(b), 1); } return L; };
    const neu = rnd() < 0.18, [a, b = a] = los(2), brut = (p, q, max, stau = 0.35) => canon(MEDIUM.breed(rnd, p, a.v0.mut, { mate: q || p, max, stau })) || p; let v;
    if (neu) {
      const core = defaultCore(); for (const k of Object.keys(CORE)) if (rnd() < 0.6 && k !== 'stau') { const [lo, hi, d] = CORE[k]; core[k] = d + (lo + (hi - lo) * rnd() - d) * rnd(); } let mut = seedMutator(), ahn = seedAhnung(); for (let i = 0; i < 4; i++) mut = brut(mut, a.v0.mut, 150, 0.6); if (rnd() < 0.5) ahn = brut(ahn, a.v0.ahnung, 60, 0.6);
      let s = null; for (let i = 0; i < 8 && !s; i++) s = canon(spontaneous(rnd, STRATEGIE, 14)); v = { mut, core: sanitizeCore(core), ahnung: ahn, strategie: rnd() < 0.5 ? s : strategyOf(sanitizeCore(core)) };
    } else {
      const core = blendCore(rnd, a.v0.core, b.v0.core), S = (x) => x.v0.strategie || strategyOf(x.v0.core), P = rnd() < 0.5 ? a : b, Q = P === a ? b : a;
      v = { core: rnd() < 0.7 ? mutateCore(rnd, core) : core, mut: rnd() < 0.5 ? brut(P.v0.mut, Q.v0.mut, 150) : P.v0.mut, ahnung: rnd() < 0.35 ? brut(P.v0.ahnung || seedAhnung(), Q.v0.ahnung, 60) : P.v0.ahnung || seedAhnung(), strategie: rnd() < 0.6 ? brut(S(P), S(Q), 90) : S(Q) };
    }
    const id = this.nr++, name = this._name(id * 7919 + e), fehlt = [1, 2, 0].filter((k) => !list.some((x) => x.neigung === k)), n = rnd();
    // Eine Familie braucht verschiedene Gemüter: Was noch keiner mag, liegt dem Kind eher am Herzen
    const neigung = fehlt.length && n < 0.6 ? fehlt[0] : n < 0.8 ? (rnd() < 0.5 ? a : b).neigung : rnd() < 0.5 ? 0 : rnd() < 0.6 ? 1 : 2, wo = !frei.length ? -1 : platz ? platz(neigung, frei) : frei[Math.floor(rnd() * frei.length)];
    const x = this._geist(v, { id, name, gen: neu ? 1 : 1 + Math.max(a.gen, b.gen), eltern: neu ? [] : a === b ? [a.name] : [a.name, b.name], geboren: e, neu, neigung, farbe: neu ? rnd() * 6.283 : a.farbe + (rnd() - 0.5) * 1.6, zone: wo, r: neu ? -0.05 : (a.r + b.r) * 0.35, v: STREU });
    x.wille = neu ? canon(spontaneous(rnd, WILLE, 16)) || willeSeed() : brut((rnd() < 0.5 ? a : b).wille, (rnd() < 0.5 ? a : b).wille, 44, 0.4); x.von = neu ? [] : a === b ? [a] : [a, b]; return x;
  }
  _name(n) { for (let k = 0; ; k++) { const s = cap(makeName((n + k * 104729) >>> 0, 2)); if (k > 40 || !(this.list.some((x) => x.name === s) || this._neulich === s || this.ahnen.some((x) => x.name === s))) return s; } }

  // ───────────────────────────────────────────────────────────────────────── Aufheben ──

  toJSON() { const n = (x) => Number(x.toFixed(4)); return { nr: this.nr, ahnen: this.ahnen, rat: this.rat.toJSON(), list: this.list.map((x) => ({ id: x.id, name: x.name, gen: x.gen, eltern: x.eltern, geboren: x.geboren, neu: x.neu, neigung: x.neigung, farbe: n(x.farbe), zone: x.zone, werke: x.werke, kinder: x.kinder, r: n(x.r), v: n(x.v), kann: Object.fromEntries(Object.entries(x.kann).map(([k, q]) => [k, [n(q.r), n(q.v)]])), schichten: Math.round(x.schichten), geladen: x.geladen, recht: n(x.recht), unrecht: n(x.unrecht), orte: x.orte, zeit: Math.round(x.zeit), wille: toText(x.wille), fassung: x === this.list[0] ? null : Self.text({ ...x.v0, ahnung: x.v0.ahnung || seedAhnung() }) })) }; }
  /** Liest einen Stand; Ungültiges entfällt einzeln. Das Oberhaupt bekommt immer die geprüfte Fassung des Selbst. */
  load(j) {
    if (!j || typeof j !== 'object' || !Array.isArray(j.list) || !j.list.length) return false; const w = (s, n = 24) => String(s ?? '').replace(/[<>&"`]/g, '').slice(0, n), g = this.kopf.g, prog = (t, sig) => { try { return t ? canon(parse(t, sig)) : null; } catch { return null; } }, L = [];
    for (const [i, q] of j.list.slice(0, GEISTER).entries()) {
      if (!q || typeof q !== 'object') continue; let v = i ? null : this.self.version; if (i) { const f = q.fassung, mut = prog(f?.mut, MUTATOR); if (!mut) continue; v = { mut, core: sanitizeCore(f.core), ahnung: prog(f.ahnung, AHNUNG) || seedAhnung(), strategie: prog(f.strategie, STRATEGIE) }; }
      const kann = {}; if (q.kann && typeof q.kann === 'object') for (const d of ['form', 'koerper', 'wesen', 'land', 'boden', 'klang', 'bauwerk', 'mensch', 'gebilde', 'ort']) if (Object.hasOwn(q.kann, d) && Array.isArray(q.kann[d])) kann[d] = { r: num(q.kann[d][0], -3, 3, 0), v: num(q.kann[d][1], 1e-4, 1, STREU) };
      L.push(this._geist(v, { id: num(q.id, 1, 1e9, L.length + 1) | 0, name: w(q.name) || this._name(i + 1), gen: num(q.gen, 0, 1e6, 0) | 0, eltern: (Array.isArray(q.eltern) ? q.eltern.slice(0, 2) : []).map((s) => w(s)), geboren: num(q.geboren, 0, 1e6, 0) | 0, neu: !!q.neu, neigung: [0, 1, 2].includes(q.neigung) ? q.neigung : 0, farbe: num(q.farbe, -99, 99, 0), zone: num(q.zone, -1, 7, -1) | 0, werke: num(q.werke, 0, 1e9, 0) | 0, kinder: num(q.kinder, 0, 1e6, 0) | 0, r: num(q.r, -3, 3, 0), v: num(q.v, 1e-4, 1, STREU), kann, schichten: num(q.schichten, 0, 1e12, 0), geladen: num(q.geladen, -99, 1e6, -99), recht: num(q.recht, 0, 1e6, 0), unrecht: num(q.unrecht, 0, 1e6, 0), zeit: num(q.zeit, 0, 1e12, 0), orte: num(q.orte, 0, 1e6, 0) | 0, wille: prog(q.wille, WILLE), ...(i ? {} : { g }) }));
    }
    if (!L.length) return false; this.list = L; this.rat.load(j.rat); this.nr = Math.max(num(j.nr, 1, 1e9, 1) | 0, ...L.map((x) => x.id + 1)); this.ahnen = (Array.isArray(j.ahnen) ? j.ahnen.slice(-24) : []).filter((x) => x && typeof x === 'object').map((x) => ({ name: w(x.name), gen: num(x.gen, 0, 1e6, 0) | 0, von: num(x.von, 0, 1e6, 0) | 0, bis: num(x.bis, 0, 1e6, 0) | 0, werke: num(x.werke, 0, 1e9, 0) | 0, ...(typeof x.wille === 'string' ? { wille: x.wille.slice(0, 1200) } : {}) })); return true;
  }
}
