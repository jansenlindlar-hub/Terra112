// Die Schöpfung als eine Maschine, die man in Scheiben laufen lassen kann: eine Runde am Selbst, eine an den Werken –
// Direktor mit Welt, Zuchtmeister der Organe –, immer im Wechsel. Läuft im Worker (worker.js), auf dem Hauptfaden (kleine Scheiben, wenn es keinen Worker
// gibt) und genauso in Node. Nach außen gibt sie nur Daten: Welt, Bewerber für Organe, Kennzahlen.

import { canon, fromJSON, parse, toText } from './lang.js';
import { knapp, lang } from './knapp.js';
import { MUTATOR, seedMutator } from './vary.js';
import { Genesis, sanitizeCore } from './genesis.js';
import { OwnWorld, SIG } from './world.js';
import { Studio, areas } from './studio.js';
import { Director, DIREKTOR } from './director.js';
import { Dunkel } from './dunkel.js';
import { Atelier } from './atelier.js';
import { HANDVOLL, WIEDERKEHR, ausStand, lebende } from './erinnerung.js';
import { Self } from './self.js';
import { ORGANS, Breeder, setTwin } from './organs.js';
import { Schoenheit } from './schoenheit.js';
import { Gehirn, HIRNE } from './gehirn.js';
import { SEHBAR } from './blick.js';
import { BEISPIELE } from './schoenheit_daten.js';
import HIRN from './hirn_start.js';
import { rng } from '../core/math.js';

/** So viele Zeichen dürfen die Sammlungen im gespeicherten Stand belegen, und so viele alles zusammen (memory.js erlaubt 1,8 Millionen; darüber fiele jede Sammlung auf die Hälfte) */
const PLATZ = 1.12e6, ALLES = 1.7e6;
/** Woraus der Architekt baut – und was darum in die Bibliothek kommt */
const VORRAT = ['form', 'koerper', 'wesen', 'bauwerk', 'gebilde', 'mensch'];

/**
 * Legt die Gehirne für Übungsaufgaben bereit, wo keine Werkstatt läuft (Helfer, Prüfungen): das erste brauchbare aus den
 * Quellen, sonst das mitgelieferte. Es hat aus Hunderttausenden Werken gelernt, die das Labor gebaut hat (tools/evolve/hirn).
 */
export function grundwissen(...quellen) { const A = areas({ amp: 620 }); for (const id of SEHBAR) { const h = new Gehirn(A[id], BEISPIELE[id]); if ([...quellen, HIRN].some((q) => q && typeof q === 'object' && Object.hasOwn(q, id) && h.load(q[id]))) HIRNE.set(id, h); } return HIRNE; }

const text = (t, sig) => { try { return t ? canon(parse(t, sig)) : null; } catch { return null; } };

export class Engine {
  /** @param {object} o { seed, stand: gespeicherter Stand oder Vorfahren, organs: {name: Text}, out(nachricht) } */
  constructor({ seed = 1, stand = {}, organs = {}, out = () => {} }) {
    const rnd = this.rnd = rng(seed >>> 0); this.out = out; this.breeders = new Map(); this.turn = 0; this.evals = 0; this.births = 0;
    this.self = new Self({ rnd }); this.self.load(stand.selbst);
    this.world = new OwnWorld(stand.welt || {}); this.g = new Genesis({ rnd, lib: this.world.lib, mut: this.self.mut || seedMutator(), core: sanitizeCore(this.self.core), ahnung: this.self.ahnung, strategie: this.self.strategie });
    this.sinn = new Schoenheit(); this.sinn.load(stand.sinn);
    this.studio = new Studio({ genesis: this.g, amp: this.world.amp, sinn: this.sinn, hirn: [stand.hirn, HIRN] }); this.gemerkt = this.studio.erfahrung; this.studio.load(stand.studio, MUTATOR, this.world.gattungen);
    this.self.source = () => this.g.bestMutators(5); if (stand.gast) this.self.invite(stand.gast);
    this.director = new Director({ rnd, world: this.world, studio: this.studio, self: this.self, rule: text(stand.regel, DIREKTOR) });
    this.director.bauLies(stand.bau); this.director.onOrt = (ort, wunsch) => this.out({ t: 'ort', ort, wunsch }); this._gesandt = new Set();
    this.tief = this.director.tief = new Dunkel({ rnd, oben: this.director.fam }); this.tief.load(stand.dunkel); this.atelier = this.director.atelier = new Atelier({ rnd, oben: this.director.fam }); this.atelier.load(stand.atelier);                              // die Familie der Tiefe
    this.organs = organs; this.pending = []; this.world.on('change', (d) => this.pending.push(d));
    this._urteil = (dom, a) => { const f = a.f && Float64Array.from(a.f); try { return f && VORRAT.includes(dom) ? this.sinn.werk(dom, { p: a.p, f }, a.sinn ?? 0) : 5; } catch { return 5; } }; this.frueher = stand.frueher || null; this._genannt = new Set(); this._seit = 0;            // ein Stand aus einer früheren Fassung, dessen Werke in die Bibliothek gehören
  }

  breeder(name) {
    let b = this.breeders.get(name);
    if (!b) { const o = ORGANS.get(name); b = new Breeder({ rnd: this.rnd, organ: o, mut: this.self.mut, core: this.self.core, ahnung: this.self.ahnung, strategie: this.self.strategie, champion: text(this.organs[name], o.sig), batch: 10 }); this.breeders.set(name, b); }
    return b;
  }
  /** Ein Herz oder eine Ablehnung: zählt für die Art selbst und als Beispiel für den Schönheitssinn */
  like(id, v) { const w = this.world, a = w.arten.find((x) => x.id === id), k = a ? null : w.klang.patches.find((x) => x.id === id); if (!w.like(id, v)) return; if (a?.f) this.sinn.lerne(a.dom, Float64Array.from(a.f), v, a.sinn || 0); else if (k?.f) this.sinn.lerne('klang', Float64Array.from(k.f), v, 0); }
  twin(t) { setTwin(t); for (const n of ['regler']) this.breeders.delete(n); }

  /** Arbeit an einem Organ der App: reihum, jedes in seiner Sammlung */
  *organ(units, clock) {
    const names = this.names ||= [...ORGANS.keys()].filter((n) => n !== 'mutator'), name = names[this.turn++ % names.length], b = this.breeder(name); b.follow(this.self);
    yield* b.train(units, clock);
    if (b.g.evals > 400) { const win = b.promote(2); if (win) this.out({ t: 'organ', name, text: toText(win.p), beleg: { plus: win.plus, t: win.t, n: win.n, rms: win.rms, von: win.von, auf: win.auf } }); }
    yield 0;
  }

  /** Endloser Ablauf: eine Runde am Selbst, eine an Welt und App, und so fort. unit: Millisekunden Rechenzeit je Epoche (zwei Runden) */
  *run(unit = 3000, clock = () => performance.now()) {
    this.director.onRound = (r) => { this.round = r; this.out({ t: 'runde', ...r }); }; if (this.frueher) { let L = []; try { for (const x of ausStand(this.frueher, this._urteil)) { L.push(x); if (L.length >= 48) { this.out({ t: 'werke', L }); L = []; } yield 0; } } catch { /* dann eben nur, was bis dahin zu lesen war */ } if (L.length) this.out({ t: 'werke', L }); this.frueher = null; this.out({ t: 'geerbt' }); }
    for (;;) {
      const F = this.director.fam || this.g, e0 = F.evals, r = yield* this.director.epoch(unit, (u) => this.organ(u, clock)); this.evals += F.evals - e0; this.births = F.births;
      const w = this.world, S = this.self;
      this.werke(); if (++this._seit >= WIEDERKEHR) { this._seit = 0; this.out({ t: 'bitte', was: HANDVOLL }); } if (this.director.brauchtVorrat) { this.director.brauchtVorrat = false; this.out({ t: 'bitte', n: 160 }); } const B = this.director.bau;
      this.out({ t: 'welt', welt: w.toJSON(false), bau: B ? { von: B.g.name, genre: B.gj, n: B.P.n, soll: B.max, note: B.P.best?.note || 0, wunsch: !!B.wunsch } : null, delta: this.pending.splice(0), ertrag: r.ertrag, werte: w.wachstum[w.wachstum.length - 1], runde: this.round, selbst: { code: Self.code(S.version), wins: S.wins, tried: S.tried, since: S.since, koennen: S.koennen, kurve: S.curve.slice(-60) }, schulen: Object.values(this.studio.dom).map((d) => [d.id, d.schools.map((s) => [s.name, Number(s.y.toFixed(2)), s.pop.size])]), evals: this.evals, hirn: this.studio.wissen() });
      if (!this.tief.sicht) this.out({ t: 'unten', d: this.tief.fuerUnten() });
      if (!this.atelier.sicht) this.out({ t: 'atelier', d: this.atelier.fuerApp() });
      if (w.epoch % 3 === 0) this.out({ t: 'stand', stand: this.stand() });
      if (this.studio.erfahrung - this.gemerkt > 4000) { this.gemerkt = this.studio.erfahrung; this.out({ t: 'hirn', hirn: this.studio.gehirne() }); }
    }
  }

  /** Das Schönste aus den Sammlungen geht in die Bibliothek der App (bibliothek.js): Dort bleibt es für immer und steht dem Architekten auch dann noch zur Verfügung, wenn die Sammlungen längst weiter sind. */
  werke() {
    const D = this.director, L = []; for (const id of VORRAT) { const d = this.studio.dom[id]; if (!d) continue; for (const s of d.schools) for (const e of s.pop.list) { if (this._gesandt.has(e.p.hash)) continue; let k = -1, bv = 0; for (let i = 0; i < 3; i++) { const v = this.sinn.werk(id, e, i) - D.bar(id, i); if (v > bv) { bv = v; k = i; } } if (k >= 0) L.push({ id, e, s, k, v: bv }); } }
    L.sort((x, y) => y.v - x.v); const aus = []; for (const { id, e, s, k } of L.slice(0, 24)) { this._gesandt.add(e.p.hash); const p = canon(e.p, this.world.lib); if (!p) continue; const rez = s.pop.area.rezept; aus.push({ h: `${id}/${p.hash}`, p: knapp(p), f: Array.from(e.f, (x) => Number(x.toFixed(3))), k, n: Number(this.sinn.werk(id, e, k).toFixed(2)), r: rez ? { ort: rez.ort, gang: rez.gang, teile: rez.teile.map((q) => [q.dom, knapp(q.p)]) } : undefined }); }
    if (this._gesandt.size > 60e3) this._gesandt.clear(); if (aus.length) this.out({ t: 'werke', L: aus });
    const N = []; for (const x of lebende(this.world, this._urteil)) { const k = `${x.h}|${x.name}|${x.l || 0}`; if (!this._genannt.has(k)) { this._genannt.add(k); N.push(x); } } for (let i = 0; i < N.length; i += 48) this.out({ t: 'werke', L: N.slice(i, i + 48) }); if (this._genannt.size > 20e3) this._genannt.clear();                 // was in der Welt lebt, steht mit seinem Namen in der Bibliothek
  }
  /** Eine Handvoll von früher aus der Bibliothek, für Tiefe, Atelier und Spielwiese. Jeder prüft das Seine neu. */
  erinnere(E) { if (!E || typeof E !== 'object') return 0; return this.tief.erinnere(E) + this.atelier.erinnere(E) + (this.g.spielwiese?.erinnere(E.funktion) || 0); }
  /** Eine Handvoll aus der Bibliothek, für den nächsten Entwurf. Alles wird neu geprüft: Die Bibliothek liegt außerhalb dieses Fadens. */
  vorrat(L) {
    const zu = (t, sig) => { const q = lang(t, sig.B), p = q && fromJSON(q, sig, null, 1200); return p ? canon(p) : null; }, out = [];
    for (const x of Array.isArray(L) ? L.slice(0, 400) : []) { const id = String(x?.h || '').split('/')[0]; if (!VORRAT.includes(id) || !Array.isArray(x.f)) continue; try { const p = zu(x.p, SIG[id]); if (!p) continue; let rez = null; if (id === 'gebilde') { const T = (Array.isArray(x.r?.teile) ? x.r.teile.slice(0, 3) : []).map((q) => (Array.isArray(q) && Object.hasOwn(SIG, q[0]) && q[0] !== 'gebilde' ? { dom: q[0], p: zu(q[1], SIG[q[0]]), seed: 7 } : null)); if (!T.length || T.some((q) => !q?.p)) continue; rez = { teile: T, ort: String(x.r.ort), gang: String(x.r.gang) }; } const n = this.studio.areas[id]?.sight.length || 20, f = Float64Array.from(x.f.slice(0, n), Number); if (f.length < 12 || f.some((v) => !Number.isFinite(v))) continue; out.push({ dom: id, p, f, rez, name: '' }); } catch { /* dieses Werk entfällt */ } }
    this.director.mehr = out; return out.length;
  }

  /** Sofort alles herausgeben, was gelernt wurde (die App geht in den Hintergrund) */
  sichern(id = 1) { this.out({ t: 'stand', stand: this.stand(), antwort: id }); if (this.studio.erfahrung - this.gemerkt > 300) { this.gemerkt = this.studio.erfahrung; this.out({ t: 'hirn', hirn: this.studio.gehirne() }); } }

  /** Alles, was zum Weitermachen nötig ist (ohne die Welt, die kommt mit jeder Epoche). keep: Werke je Schule; 0: so viele, wie Platz haben */
  stand(keep = 0) {
    const rest = { regel: toText(this.director.rule), selbst: this.self.toJSON(), sinn: this.sinn.toJSON(), bau: this.director.bauText(), dunkel: this.tief.toJSON(), atelier: this.atelier.toJSON() };
    const platz = keep ? 0 : Math.max(PLATZ / 2, Math.min(PLATZ, ALLES - JSON.stringify(rest).length - JSON.stringify(this.world.toJSON(false)).length));
    let k = keep || Math.min(900, Math.round((this.keep || 100) * 1.25)), studio = this.studio.toJSON(k);
    if (!keep) for (let i = 0; i < 6 && k > 12; i++) { const n = JSON.stringify(studio).length; if (n <= platz) break; k = Math.max(12, Math.floor((k * platz * 0.97) / n)); studio = this.studio.toJSON(k); }
    if (!keep) this.keep = k; return { studio, ...rest };
  }
}

/**
 * Helfer für die Nacht, je einer in einem weiteren Faden: übt nur am Selbst und schlägt vor, was im Turnier vorn lag. Über
 * jeden Vorschlag entscheidet der Zweikampf in der Hauptmaschine, auf Aufgaben, die der Helfer nicht kennt.
 */
export class Helper {
  constructor({ seed = 1, helfer = 1, stand = {}, out = () => {} }) { this.out = out; grundwissen(stand.hirn); this.self = new Self({ rnd: rng((seed + helfer * 7919) >>> 0) }); this.load(stand.selbst); this.self.drill += helfer * 1.5e6; }
  /** Neuer Amtsinhaber: ab jetzt gegen ihn üben */
  load(j) { const S = this.self, d = S.drill, e = S.elders; S.load(j); S.drill = Math.max(d, S.drill); if (e) S.elders = e; }
  *run(unit = 20e3, clock = () => performance.now()) { for (;;) yield* this.self.train(unit, clock, null, (v) => this.out({ t: 'fassung', fassung: Self.text(v) })); }
}
