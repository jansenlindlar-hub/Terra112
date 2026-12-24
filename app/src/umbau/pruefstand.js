// Der Schiedsrichter. Gehört nicht zum Erbgut, steht für sich allein und rechnet immer mit dem ursprünglichen Quelltext.
//
//   STADT   Beide Fassungen bauen dieselben Kacheln. Zugelassen ist nur, wer dieselbe Stadt baut; gewertet wird die Zeit.
//   SELBST  Beide Fassungen suchen nach Pflanzen, Tieren, Körpern und Klängen. Findet die neue dasselbe, zählt die Zeit.
//           Findet sie anderes, zählt, was in gleicher Zeit herauskommt – hier neu vermessen: Wie viele verschiedene Werke
//           sind es, und wie gut findet sie eine Schule?
//
// Gemessen wird immer paarweise und abwechselnd (alt, neu, neu, alt …), beide frisch geladen, damit Wärme, andere Programme
// und der Anlauf des Übersetzers beide gleich treffen. Wer gewinnt, wird mit einer frisch geladenen Fassung noch einmal gemessen; berichtet wird diese zweite Messung.

/** Gleiche Ergebnisse? Zahlen dürfen in der letzten Rundung abweichen (Zehntelmillimeter). @returns {string|null} erste Abweichung */
export function anders(a, b, wo = '') {
  if (a === b) return null; if (typeof a !== typeof b || a === null || b === null) return wo || 'Art';
  if (typeof a === 'number') return Math.abs(a - b) <= 1e-4 + 1e-5 * Math.abs(a) || (a !== a && b !== b) ? null : `${wo} ${a} / ${b}`;
  if (typeof a !== 'object') return wo;
  if (ArrayBuffer.isView(a)) {
    if (!ArrayBuffer.isView(b) || a.length !== b.length || a.constructor.name !== b.constructor.name) return `${wo} Länge`; const art = a.constructor.name, ganz = !/Float/.test(art); let off = 0;
    for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; if (d === 0 || (a[i] !== a[i] && b[i] !== b[i])) continue; if (ganz ? Math.abs(d) > 1 || /32/.test(art) || ++off > a.length * 0.002 + 1 : !(Math.abs(d) <= 1e-4 + 1e-5 * Math.abs(a[i]))) return `${wo}[${i}] ${a[i]} / ${b[i]}`; } return null;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return wo; const K = Object.keys(a), Q = Object.keys(b); if (K.length !== Q.length) return `${wo} Schlüssel`;
  for (const k of K) { if (!(k in b)) return `${wo}.${k}`; const d = anders(a[k], b[k], `${wo}.${k}`); if (d) return d; } return null;
}

/** Mitte und Sicherheit (t) einer Reihe. Das äußere Fünftel auf jeder Seite zählt nicht mit: Fremde Last macht einzelne Messungen beliebig langsam. */
export function sicher(v) { const w = v.slice().sort((a, b) => a - b), n = w.length, g = Math.floor(n * 0.2), k = w.slice(g, n - g), m = k.reduce((s, x) => s + x, 0) / k.length, W = w.map((x) => Math.min(w[n - g - 1], Math.max(w[g], x))), q = W.reduce((s, x) => s + x, 0) / n, sw = Math.sqrt(W.reduce((s, x) => s + (x - q) ** 2, 0) / Math.max(1, n - 1)); return { m, t: m / (sw / (1 - (2 * g) / n) / Math.sqrt(n) + 1e-9), n }; }

const ZEITWERT = 0.37;   // Doppelte Zeit bringt 2^0,37 = 29 % mehr Wert (gemessen: 40 Aufgaben, 210 gegen 420 Messungen)
const WARM = 24;   // so viele Läufe braucht frisch geladener Code, bis der Browser ihn übersetzt hat – vorher wirkt er bis zur Hälfte langsamer
/**
 * Zwei Fassungen im Wechsel stoppen: viele kurze Läufe derselben Aufgabe, alt–neu, neu–alt … a(i), b(i) → Millisekunden.
 * Nach jeder Stufe wird entschieden, ob es sich lohnt weiterzumessen. ziel: ab welchem Gewinn es zählt
 */
async function stoppen(a, b, { stufen = [12, 24, 48, 96], ziel = 0.006, t: T = 3 } = {}) {
  const d = []; let s = { m: 0, t: 0, n: 0 };
  for (const bis of stufen) {
    while (d.length < bis) { const i = d.length, um = i % 4 === 1 || i % 4 === 2, k = i >> 1, x = await (um ? b(k) : a(k)), y = await (um ? a(k) : b(k)); d.push(Math.log((um ? x : y) / (um ? y : x))); }
    s = sicher(d); if ((s.m < -ziel && s.t < -T) || s.m > -ziel / 2 || (s.t > -1 && bis > stufen[0])) break;
  }
  return { ja: s.m < -ziel && s.t < -T, gewinn: 1 - Math.exp(s.m), t: -s.t, n: d.length };
}

export class StadtPruefung {
  /** @param {object} o { io, jobs: Aufträge, takt: jobs für die Zeitmessung (Nummern), clock, rast } */
  constructor({ io, jobs, takt, clock, rast = async () => {} }) { Object.assign(this, { io, jobs, takt, clock, rast }); this.soll = []; }
  /** Gesamtvergleich zweier Fassungen, mit allen Kacheln */
  async vergleich(alt, neu, n) { const d = await this.gleich(neu); if (d) return { fehler: d }; for (let i = 0; i < 8; i++) for (const k of this.takt) { await this.bau(alt, k); await this.bau(neu, k); } const N = this.jobs.length, f = (ns) => async (i) => (await this.bau(ns, i % N)).ms, r = await stoppen(f(alt), f(neu), { stufen: [n], ziel: 0, t: 0 }); return { gewinn: r.gewinn, t: r.t, n: r.n, art: 'zeit' }; }
  /** Bilder werden nicht verglichen (die entstehen im Zeichenwerk des Browsers), alles andere schon */
  async bau(ns, k) { const j = this.jobs[k], t = this.clock(), r = await (j.kind === 'far' ? ns.buildFarTile : ns.buildNearTile)({ ...j }, this.io), ms = this.clock() - t, o = {}; for (const n in r.result) if (!/Image$|^io$|^signs$/.test(n)) o[n] = r.result[n]; await this.rast(); return { ms, o }; }
  async start(ns) { for (let k = 0; k < this.jobs.length; k++) this.soll[k] = (await this.bau(ns, k)).o; for (const k of this.takt) await this.bau(ns, k); }
  async gleich(ns, nur = this.jobs.keys()) { for (const k of nur) { const d = anders(this.soll[k], (await this.bau(ns, k)).o); if (d) return `Kachel ${k}: ${d}`.slice(0, 120); } return null; }
  /** @param {function} laden → [alte, neue Fassung], beide frisch geladen: Frischer Code ist zuerst langsam, das soll beide gleich treffen */
  async pruefe(laden, o) {
    let [alt, neu] = await laden(); const d = await this.gleich(neu); if (d) return { ok: false, grund: `andere Stadt (${d})` }; const T = this.takt, f = (ns) => async (i) => (await this.bau(ns, T[i % T.length])).ms, warm = async () => { for (let i = 0; i < WARM; i++) { await f(alt)(i); await f(neu)(i); } };
    await warm(); const a = await stoppen(f(alt), f(neu), o); if (!a.ja) return { ok: false, grund: 'nicht schneller', ...a }; [alt, neu] = await laden(); await warm();
    const b = await stoppen(f(alt), f(neu), { stufen: [40, 80], ziel: 0, t: 2 }); return { ok: b.ja, grund: b.ja ? 'gleiche Stadt, weniger Zeit' : 'nicht bestätigt', gewinn: b.gewinn, t: b.t, n: a.n + b.n, art: 'zeit', ns: neu };
  }
}

export class SelbstPruefung {
  /** @param {object} o { O: ursprüngliche Module { lang, studio, judge, ancestors, math }, clock, rast, rnd } */
  constructor({ O, clock, rast = async () => {}, rnd }) {
    Object.assign(this, { O, clock, rast, rnd }); const A = O.ancestors.default; this.areas = O.studio.areas({ amp: 620 }); this.fassung = { mut: A.selbst.mut, core: A.selbst.core, ahnung: A.selbst.ahnung, strategie: A.selbst.strategie }; this.usual = {}; this.taste = {}; this.mix = ['form', 'wesen', 'form', 'koerper', 'klang', 'form', 'wesen']; this.werke = {};
    for (const d of new Set(this.mix)) { const a = this.areas[d], C = new O.judge.Commons(a.sight.length), D = A.studio.dom[d]; C.usual.fit((D?.rows || []).filter((r) => r.length === a.sight.length).map((r) => Float64Array.from(r))); this.usual[d] = C.usual; this.taste[d] = O.judge.seedTastes(a.sight, a.tastes).map((t) => O.lang.toText(t.taste)); }
    // Feste Werke zum Nachmessen: je Bereich ein Dutzend aus den mitgelieferten Schulen
    const lib = O.library.Library.fromJSON(A.welt.lib); for (const d of Object.keys(this.usual)) this.werke[d] = (A.studio.dom[d]?.schools || []).flatMap((q) => (q.list || []).slice(0, 4)).slice(0, d === 'klang' ? 4 : 14).map((e) => { try { return O.lang.toText(O.lang.canon(O.lang.fromJSON(e.p, this.areas[d].sig, lib), lib)); } catch { return null; } }).filter(Boolean);
  }
  aufgabe() { const r = this.O.math.rng((this.rnd() * 2 ** 32) >>> 0), dom = this.mix[Math.floor(r() * this.mix.length)], T = this.taste[dom]; return { fassung: this.fassung, dom, geschmack: T[Math.floor(r() * T.length)], seed: Math.floor(r() * 2 ** 31) }; }
  /** Wert der abgelieferten Werke: verschiedene Felder mal Güte, alles neu gemessen */
  wert(auf, werke) {
    const { lang, judge } = this.O, a = this.areas[auf.dom], u = this.usual[auf.dom], t = lang.canon(lang.parse(auf.geschmack, judge.tasteSig(a.sight))), best = new Map(); let k = 0;
    for (const text of werke) { if (++k > 600) break; let p = null; try { p = lang.canon(lang.parse(text, a.sig)); } catch { continue; } const f = p && a.measure(p); if (!f) continue; const c = a.cellOf(f), q = 0.5 + 1 / (1 + Math.exp(-judge.grade(t, u, f, 1))); if (!(best.get(c) >= q)) best.set(c, q); }
    let s = 0; for (const q of best.values()) s += q; return s;
  }
  async fest(ns, auf, n) { const w = ns.suche(auf, n).join('\n¶'); await this.rast(); return w; }
  /** Feste Werke in Päckchen von etwa 20 ms, reihum durch alle Bereiche */
  get paeckchen() { return (this._pk ||= Object.keys(this.werke).flatMap((d) => { const L = this.werke[d], n = Math.ceil(L.length / 2); return [{ d, L: L.slice(0, n) }, { d, L: L.slice(n) }]; }).filter((p) => p.L.length)); }
  packen(ns) { return async (i) => { const p = this.paeckchen[i % this.paeckchen.length], t = this.clock(); ns.messe(p.d, p.L); const d = this.clock() - t; await this.rast(); return d; }; }
  messung(ns) { const F = {}; for (const d in this.werke) F[d] = ns.messe(d, this.werke[d]); return F; }
  async start(ns) { this.feste = [0, 1, 3].map((i) => ({ ...this.aufgabe(), dom: this.mix[i] })).map((a) => ({ ...a, geschmack: this.taste[a.dom][0] })); for (let i = 0; i < 3; i++) this.soll = this.messung(ns); this.fsoll = []; for (const a of this.feste) this.fsoll.push(await this.fest(ns, a, 160)); }
  /** Misst die Fassung noch dasselbe? (für Änderungen, die eigentlich der Stadt gelten) */
  async gleich(ns) { return anders(this.soll, this.messung(ns)); }

  /** Beide Fassungen suchen in kleinen Scheiben abwechselnd. n: Messungen je Fassung. @returns { tempo: alte durch neue Zeit je Messung, a, b: Werke } */
  async doppelt(alt, neu, auf, n) {
    const L = [alt.schritte(auf), neu.schritte(auf)], z = [L[0].next(), L[1].next()], S = [[], []], W = [null, null]; for (let k = 0; k < 400 && !(W[0] && W[1]); k++) for (const i of k % 2 ? [1, 0] : [0, 1]) { if (W[i]) continue; const e0 = z[i].value, t = this.clock(); let j = 0; while (!z[i].done && j++ < 200 && z[i].value < e0 + 12) z[i] = L[i].next(z[i].value >= n); const d = this.clock() - t; if (z[i].done) W[i] = z[i].value; else if (z[i].value > e0) S[i].push(d / (z[i].value - e0)); await this.rast(); }
    const m = S.map((v) => { v.sort((p, q) => p - q); const g = v.slice(0, Math.max(1, Math.ceil(v.length * 0.7))); return g.reduce((s, x) => s + x, 0) / g.length; }); return { tempo: m[0] / m[1], a: W[0] || [], b: W[1] || [] };
  }
  async pruefe(laden, o = {}) {
    let [alt, neu] = await laden(); const nah = anders(this.soll, this.messung(neu)); let gleich = !nah; if (gleich) for (let i = 0; i < this.feste.length && gleich; i++) gleich = (await this.fest(neu, this.feste[i], 160)) === this.fsoll[i];
    const warm = async (f, n) => { for (let i = 0; i < n; i++) { await f(alt, i); await f(neu, i); } }, messen = (ns, i) => this.packen(ns)(i), suchen = (ns, i) => this.fest(ns, this.feste[i % 3], 120);
    // Eine Stellgröße, die nichts ändert, macht auch nichts schneller
    if (o.tempo && gleich) return { ok: false, grund: 'ohne Wirkung' };
    // Fast dieselbe Messung: Dann zählt die Zeit dafür
    if (!nah && !o.tempo) {
      await warm(messen, WARM); const a = await stoppen(this.packen(alt), this.packen(neu)); let r = { ok: false, grund: 'nicht schneller', ...a };
      if (a.ja) { [alt, neu] = await laden(); await warm(messen, WARM); const b = await stoppen(this.packen(alt), this.packen(neu), { stufen: [60, 120], ziel: 0, t: 2 }); r = { ok: b.ja, grund: b.ja ? (gleich ? 'gleiche Messung, weniger Zeit' : 'gleiche Messung bis auf Rundung, weniger Zeit') : 'nicht bestätigt', gewinn: b.gewinn, t: b.t, n: a.n + b.n, art: 'zeit', ns: neu }; }
      if (r.ok && !gleich) { await warm(suchen, 3); const w = await this.wettlauf(alt, neu, { min: 8, max: 8 }); return w.m < -0.05 ? { ok: false, grund: 'sucht schlechter' } : r; } if (r.ok || !gleich) return r;
    }
    // Dieselbe Suche: ebenso, aber über ganze Läufe
    if (gleich) {
      const auf = Array.from({ length: 8 }, () => this.aufgabe()), lauf = async (n, A) => { const d = []; for (let i = 0; i < n; i++) { const r = await this.doppelt(alt, neu, A?.[i % A.length] || this.aufgabe(), 120); if (r.a.join() !== r.b.join() || !(r.tempo > 0)) return null; d.push(-Math.log(r.tempo)); if (A && d.length % 8 === 0) { const z = sicher(d); if (z.m > -0.004 || (d.length === 16 && z.t > -1) || z.t < -4) break; } } return sicher(d); };
      await warm(suchen, 5); const s = await lauf(40, auf); if (!s) return { ok: false, grund: 'andere Werke bei neuen Aufgaben' }; if (!(s.m < -0.006 && s.t < -2.6)) return { ok: false, grund: 'nicht schneller', gewinn: 1 - Math.exp(s.m), t: -s.t, n: s.n };
      [alt, neu] = await laden(); await warm(suchen, 5); const q = await lauf(32); if (!q) return { ok: false, grund: 'andere Werke bei neuen Aufgaben' }; return { ok: q.t < -2, grund: q.t < -2 ? 'gleiche Werke, weniger Zeit' : 'nicht bestätigt', gewinn: 1 - Math.exp(q.m), t: -q.t, n: s.n + q.n, art: 'zeit', ns: neu };
    }
    await warm(suchen, 3); const a = await this.wettlauf(alt, neu, { min: 6, max: 48, t: 2.6, nurSchneller: o.tempo }); if (!a.ja) return { ok: false, grund: 'findet nicht mehr', gewinn: Math.exp(a.m) - 1, t: a.t, n: a.n };
    [alt, neu] = await laden(); await warm(suchen, 3); const b = await this.wettlauf(alt, neu, { min: 40, max: 40, t: 2 }); return { ok: b.ja, grund: b.ja ? 'mehr Werke in gleicher Zeit' : 'nicht bestätigt', gewinn: Math.exp(b.m) - 1, t: b.t, n: a.n + b.n, art: 'werke', tempo: b.tempo, ns: neu };
  }
  async vergleich(alt, neu, n) { for (let i = 0; i < 6; i++) { await this.fest(alt, this.feste[i % 3], 150); await this.fest(neu, this.feste[i % 3], 150); } const w = await this.wettlauf(alt, neu, { min: n, max: n, t: 99 }), f = this.packen(neu); for (let i = 0; i < 2 * WARM; i++) { await this.packen(alt)(i); await f(i); } const z = await stoppen(this.packen(alt), f, { stufen: [240], ziel: 0, t: 0 }); return { gewinn: Math.exp(w.m) - 1, t: w.t, n: w.n, art: 'werke', messen: { gewinn: z.gewinn, t: z.t } }; }
  /**
   * Wer findet in gleicher Zeit mehr? Beide suchen in Scheiben abwechselnd mit gleich vielen Messungen; dann wird der Wert ihrer
   * Funde verglichen und das Tempo angerechnet. Das Tempo kommt aus derselben Aufgabe, damit ein Messfehler darin sich
   * nicht durch alle Aufgaben zieht. @returns Unterschied der Werte (Logarithmus)
   */
  async wettlauf(alt, neu, { min, max, t: T = 2, mess = 420, nurSchneller = false }) {
    // Bei Stellgrößen lohnt der lange Vergleich nur, wenn sie das Suchen überhaupt beschleunigen
    if (nurSchneller) { const g = []; for (let i = 0; i < 4; i++) g.push(Math.log((await this.doppelt(alt, neu, this.aufgabe(), 150)).tempo)); const m = g.reduce((s, x) => s + x, 0) / 4; if (m < 0.02) return { m: m * ZEITWERT, t: 0, n: 4, ja: false }; }
    const d = []; let s = { m: 0, t: 0, n: 0 }, tempo = 0;
    for (let i = 0; i < max; i++) { const auf = this.aufgabe(), q = await this.doppelt(alt, neu, auf, mess), l = Math.log(q.tempo); if (!Number.isFinite(l)) return { m: -1, t: -99, n: d.length + 1, tempo: 0, ja: false }; tempo += l; d.push(Math.log((this.wert(auf, q.b) + 1) / (this.wert(auf, q.a) + 1)) + ZEITWERT * l); await this.rast(); if (d.length < min) continue; s = sicher(d); if (s.t < (d.length < 12 ? 0.4 : d.length < 24 ? 1 : 1.6) || s.t > T + 1.2) break; }
    return { ...s, tempo: Math.exp(tempo / d.length), ja: s.t > T && s.m > 0.015 };
  }
}
