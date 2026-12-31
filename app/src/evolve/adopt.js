// Übernahme: Wie ein selbst geschriebenes Programm in das laufende TERRA kommt – und wieder heraus.
//
//   1 Vertrag         wohlgeformt, kurz genug, Bereiche bewiesen (organs.js · contract)
//   2 Zufallsprüfung  tausend Eingaben, auch Unsinn: endlich, im Bereich, wiederholbar (fuzz)
//   3 Messung         Zweikampf gegen den Amtsinhaber auf Aufgaben, die beide nie sahen
//   4 Echter Betrieb  Shader-Kerne laufen eine Weile auf Probe. Regler und Lerner spielen im Wechsel gegen den
//                     Amtsinhaber, vierzig Sekunden er, vierzig der andere: Ein Übungsplatz sagt zu wenig über ein
//                     wirkliches Gerät. Bei jedem Zeichen von Ruckeln geht es sofort zurück.
//   5 Übernahme       in den Stammbaum, mit Quelltext und Beleg
//
// Zurück geht es jederzeit: Der Vorgänger bleibt im Stammbaum, am Anfang jeder Reihe steht unverlierbar die Saat.
// Shader-Kerne wechseln nur an Schnitten; meldet die App einen Übersetzungsfehler, gilt sofort wieder der Vorgänger.

import { canon, parse, toText, toGLSL, instructions, cost } from './lang.js';
import { ORGANS, contract, fuzz } from './organs.js';
import { Duel, POOL } from './self.js';

const TRIAL = 75;                                                                          // Sekunden zählender Bilder im Probelauf eines Shader-Kerns
const BLOCK = 40, SETTLE = 8, MIN = 6, MAX = 16;                                           // Wechselspiel: Länge eines Blocks, davon Eingewöhnung (Sekunden); wenigstens, höchstens so viele Paare
const fnum = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);

export class Adoption {
  /** @param {object} o { immune, wall, emit(type, daten) } */
  constructor({ immune, wall = () => Date.now(), emit = () => {} }) {
    this.immune = immune; this.wall = wall; this.emit = emit; this.tree = {}; this.trial = null; this.queue = []; this.pending = []; this.exam = 0; this.log = [];
    for (const [name, o] of ORGANS) this.tree[name] = [{ gen: 0, hash: o.seed.hash, text: o.seedText.trim(), from: 'saat', t: 0, note: null, p: o.seed }];
  }
  /** Die gültige Fassung: die jüngste, die nicht zurückgenommen wurde */
  node(name) { const t = this.tree[name]; for (let i = t.length - 1; i > 0; i--) if (!t[i].out) return t[i]; return t[0]; }
  /** Das Programm, das gerade im Amt ist (im Kanarienlauf: der Bewerber) */
  current(name) { const c = this.trial; return c?.name === name && c.side !== 0 ? c.node.p : this.node(name).p; }
  /** GLSL-Funktionstext eines Shader-Organs */
  source(name) { const o = ORGANS.get(name); if (o?.art !== 'glsl') return null; const n = this.trial?.name === name ? this.trial.node : this.node(name); return toGLSL(n.p, o.fn, `GENESIS ${name}, Generation ${n.gen}`); }

  /** Stufe 1 und 2 – billig, sofort. @returns {{ ok:boolean, why?:string, p?:object }} */
  examine(name, prog) {
    const o = ORGANS.get(name); if (!o) return { ok: false, why: 'Organ unbekannt' };
    let p; try { p = typeof prog === 'string' ? canon(parse(prog, o.sig)) : canon(prog); } catch (err) { return { ok: false, why: `unlesbar: ${err.message}` }; }
    if (!p) return { ok: false, why: 'zu groß' };
    if (this.immune.banned(p.hash, this.wall())) return { ok: false, why: 'in Quarantäne' };
    if (p.hash === this.node(name).hash) return { ok: false, why: 'schon im Amt' };
    const c = contract(o, p); if (c) return { ok: false, why: `Vertrag: ${c}` };
    const f = fuzz(o, p, 1000); if (f) { this.immune.ban(p.hash, f, this.wall()); return { ok: false, why: `Zufallsprüfung: ${f}` }; }
    return { ok: true, p };
  }

  /** Reiht einen Bewerber ein; gemessen wird in Scheiben (work). trusted: schon im Labor gemessen (mitgelieferte Vorfahren) */
  propose(name, prog, { from = 'evolution', trusted = false } = {}) {
    const e = this.examine(name, prog); this._log(name, e.ok ? 'zugelassen' : 'abgelehnt', e.why);
    if (e.ok && this.queue.length < 8) this.queue.push({ name, p: e.p, from, trusted });
    return e.ok ? { ok: true } : e;
  }

  /** Stufe 3 in kleinen Stücken. @returns {boolean} true, wenn gerade gemessen wurde */
  work(ms = 1.5, clock = () => performance.now()) {
    const q = this.queue[0]; if (!q || this.trial) return false;
    if (q.trusted) { this.queue.shift(); this._try(q, q.note || null); return true; }
    const o = ORGANS.get(q.name), end = clock() + ms, old = this.node(q.name).p; q.d ||= new Duel(96);
    do {
      const s = POOL.auswahl + 5e6 + this.exam++; q.d.add(o.score(q.p, s) - o.score(old, s));
      const v = q.d.verdict(); if (v === null) continue;
      this.queue.shift(); const note = { plus: q.d.mean, t: q.d.t, n: q.d.d.length };
      if (v) this._try(q, note); else this._log(q.name, 'nicht besser', `t = ${note.t.toFixed(1)}, ${note.n} Aufgaben`);
      break;
    } while (clock() < end);
    return true;
  }

  _try(q, note) {
    const o = ORGANS.get(q.name), t = this.tree[q.name], n = { gen: t[t.length - 1].gen + 1, hash: q.p.hash, text: toText(q.p), from: q.from, t: this.wall(), note, p: q.p };
    if (q.name === 'mutator') { this._keep(q.name, n); return; }                            // wirkt nicht auf das Bild: kein Kanarienlauf nötig
    if (o.art === 'glsl') { this.pending.push({ name: q.name, n }); return; }                // wartet auf den nächsten Schnitt
    this.trial = { name: q.name, node: n, side: 1, t: 0, pts: 0, n: 0, runs: [[], []], bad: 0 }; this._log(q.name, 'Wechselspiel');
    this.emit('organ', { name: q.name, art: o.art, version: n.gen, hash: n.hash, canary: true, program: n.p });
  }

  /** Wechselspiel im echten Betrieb: Block um Block neu gegen alt, gewertet wie im Labor – Bildqualität minus teure Strafe für späte Bilder. */
  _duel(c, m) {
    c.t += m.dt; if (c.t > SETTLE) { c.pts += (100 * m.quality - 300 * m.late - 1500 * Math.max(0, m.late - 0.03)) * m.dt; c.n += m.dt; }
    if (c.t < BLOCK) return;
    c.runs[c.side].push(c.pts / c.n); c.t = c.pts = c.n = 0; const [a, b] = c.runs;
    if (a.length === b.length && b.length >= MIN) {
      const d = b.map((x, i) => x - a[i]), k = d.length, q = d.reduce((s, x) => s + x, 0) / k, t = q / Math.sqrt(d.reduce((s, x) => s + (x - q) ** 2, 0) / (k - 1) / k + 1e-9);
      if (t > 2.2) { this.trial = null; c.node.note = { plus: q, t, n: k }; this._keep(c.name, c.node); return; }
      if (t < 0 || k >= MAX) { this.rollback(c.name, 'im echten Betrieb nicht besser'); return; }
    }
    c.side ^= 1; const n = c.side ? c.node : this.node(c.name); this.emit('organ', { name: c.name, art: 'js', version: n.gen, hash: n.hash, canary: true, program: n.p });
  }

  /**
   * Je Viertelsekunde: beobachtet den Kanarienlauf und setzt Shader an Schnitten ein.
   * @param {object} m { dt, late: Anteil später Bilder, counts: Anteil zählender, quality, cut, usual: { late, quality } }
   */
  tick(m) {
    const c = this.trial;
    if (!c) { if (m.cut && this.pending.length) { const { name, n } = this.pending.shift(); this.trial = { name, node: n, time: 0, late: 0, bad: 0, q: 0, glsl: true }; this._log(name, 'Kanarienlauf'); this.emit('organ', { name, art: 'glsl', version: n.gen, hash: n.hash, canary: true, source: this.source(name) }); } return; }
    if (m.counts < 0.3) return;
    if (c.side !== 0) { c.bad = m.late > 0.25 ? c.bad + m.dt : Math.max(0, c.bad - m.dt * 0.5); if (c.bad > 2.5 + 40 * m.usual.late) { this.rollback(c.name, 'es ruckelte'); return; } }
    if (!c.glsl) { this._duel(c, m); return; }
    c.time += m.dt; c.late += m.late * m.dt;
    if (c.time < TRIAL) return;
    const late = c.late / c.time;
    if (late > m.usual.late + 0.02) { this.rollback(c.name, 'im Betrieb langsamer'); return; }
    this.trial = null; this._keep(c.name, c.node);
  }

  _keep(name, n) {
    const t = this.tree[name]; t.push(n); if (t.length > 40) t.splice(1, 1);
    this._log(name, 'übernommen', n.note ? `+${n.note.plus.toFixed(1)}, t = ${n.note.t.toFixed(1)}` : ''); this.emit('adopted', { name, version: n.gen, hash: n.hash, program: n.p });
  }

  /** Zurück zum Vorgänger. Der Gescheiterte kommt in Quarantäne. */
  rollback(name, why = '') {
    if (!Object.hasOwn(this.tree, name)) return false; const c = this.trial; let bad = null;
    if (c?.name === name) { this.trial = null; bad = c.node; } else { const n = this.node(name); if (n.gen === 0) return false; n.out = why || 'zurückgenommen'; bad = n; }
    this.immune.ban(bad.hash, why, this.wall()); this._log(name, 'zurückgenommen', why);
    const o = ORGANS.get(name), n = this.node(name); this.emit('organ', { name, art: o.art, version: n.gen, hash: n.hash, canary: false, rollback: true, program: n.p, source: o.art === 'glsl' ? this.source(name) : undefined });
    return true;
  }
  /** Kürzlich (letzte zehn Minuten) eingesetzte Fassungen – nach einem Absturz verdächtig */
  recent() { const w = this.wall(), out = this.trial ? [this.trial.node.hash] : []; for (const t of Object.values(this.tree)) { const n = t[t.length - 1]; if (n.gen && w - n.t < 6e5) out.push(n.hash); } return out; }
  _log(name, what, why = '') { this.log.push({ t: this.wall(), name, what, why }); if (this.log.length > 60) this.log.shift(); }

  toJSON() { return { exam: this.exam, tree: Object.fromEntries(Object.entries(this.tree).map(([k, t]) => [k, t.slice(1).map(({ gen, text, from, t: at, note, out }) => ({ gen, text, from, t: at, note, out }))])), log: this.log.slice(-30) }; }
  /** Liest einen Stammbaum. Jede Fassung wird neu geprüft; was den Vertrag nicht (mehr) erfüllt, entfällt. */
  load(j) {
    if (!j || typeof j !== 'object') return; if (Number.isSafeInteger(j.exam) && j.exam >= 0) this.exam = j.exam;
    for (const [name, o] of ORGANS) {
      const L = j.tree && typeof j.tree === 'object' && Object.hasOwn(j.tree, name) ? j.tree[name] : null; if (!Array.isArray(L)) continue;
      this.tree[name].length = 1;
      for (const n of L.slice(-40)) {
        let p = null; try { p = canon(parse(n.text, o.sig)); } catch { continue; }
        if (!p || contract(o, p) || fuzz(o, p, 60)) continue;
        const q = n.note && typeof n.note === 'object' ? { plus: fnum(n.note.plus), t: fnum(n.note.t), n: fnum(n.note.n) } : null;
        this.tree[name].push({ gen: Math.max(1, fnum(n.gen) | 0), hash: p.hash, text: toText(p), from: String(n.from || '').replace(/[^\p{L}\d .-]/gu, '').slice(0, 24), t: fnum(n.t), note: q, out: n.out ? String(n.out).replace(/[<>&]/g, '').slice(0, 60) : undefined, p });
      }
      for (const n of this.tree[name]) if (n.gen && this.immune.banned(n.hash, this.wall())) n.out ||= 'in Quarantäne';
    }
    this.log = Array.isArray(j.log) ? j.log.slice(-30).map((x) => ({ t: fnum(x?.t), name: String(x?.name || '').slice(0, 20), what: String(x?.what || '').slice(0, 30), why: String(x?.why || '').slice(0, 80) })) : [];
  }
  /** Für die Oberfläche */
  summary() { return Object.entries(this.tree).map(([name, t]) => { const n = this.node(name), o = ORGANS.get(name); return { name, art: o.art, gen: n.gen, versions: t.length - 1, text: n.text, steps: instructions(n.p), cost: Number(cost(n.p).toFixed(1)), seedCost: Number(cost(t[0].p).toFixed(1)), note: n.note, trial: this.trial?.name === name, tree: t.map((x) => ({ gen: x.gen, from: x.from, t: x.t, note: x.note, out: x.out || null, text: x.text })) }; }); }
}
