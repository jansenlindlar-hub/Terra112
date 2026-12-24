// Die Schöpfung als eine Maschine, die man in Scheiben laufen lassen kann: eine Runde am Selbst, eine an den Werken –
// Direktor mit Welt, Zuchtmeister der Organe –, immer im Wechsel. Läuft im Worker (worker.js), auf dem Hauptfaden (kleine Scheiben, wenn es keinen Worker
// gibt) und genauso in Node. Nach außen gibt sie nur Daten: Welt, Bewerber für Organe, Kennzahlen.

import { canon, parse, toText } from './lang.js';
import { MUTATOR, seedMutator } from './vary.js';
import { Genesis, sanitizeCore } from './genesis.js';
import { OwnWorld } from './world.js';
import { Studio } from './studio.js';
import { Director, DIREKTOR } from './director.js';
import { Self } from './self.js';
import { ORGANS, Breeder, setTwin } from './organs.js';
import { rng } from '../core/math.js';

const text = (t, sig) => { try { return t ? canon(parse(t, sig)) : null; } catch { return null; } };

export class Engine {
  /** @param {object} o { seed, stand: gespeicherter Stand oder Vorfahren, organs: {name: Text}, out(nachricht) } */
  constructor({ seed = 1, stand = {}, organs = {}, out = () => {} }) {
    const rnd = this.rnd = rng(seed >>> 0); this.out = out; this.breeders = new Map(); this.turn = 0; this.evals = 0; this.births = 0;
    this.self = new Self({ rnd }); this.self.load(stand.selbst);
    this.world = new OwnWorld(stand.welt || {}); this.g = new Genesis({ rnd, lib: this.world.lib, mut: this.self.mut || seedMutator(), core: sanitizeCore(this.self.core), ahnung: this.self.ahnung, strategie: this.self.strategie });
    this.studio = new Studio({ genesis: this.g, amp: this.world.amp }); this.studio.load(stand.studio, MUTATOR);
    this.self.source = () => this.g.bestMutators(5);
    this.director = new Director({ rnd, world: this.world, studio: this.studio, self: this.self, rule: text(stand.regel, DIREKTOR) });
    this.organs = organs; this.pending = []; this.world.on('change', (d) => this.pending.push(d));
  }

  breeder(name) {
    let b = this.breeders.get(name);
    if (!b) { const o = ORGANS.get(name); b = new Breeder({ rnd: this.rnd, organ: o, mut: this.self.mut, core: this.self.core, ahnung: this.self.ahnung, strategie: this.self.strategie, champion: text(this.organs[name], o.sig), batch: 10 }); this.breeders.set(name, b); }
    return b;
  }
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
    this.director.onRound = (r) => { this.round = r; this.out({ t: 'runde', ...r }); };
    for (;;) {
      const e0 = this.g.evals, r = yield* this.director.epoch(unit, (u) => this.organ(u, clock)); this.evals += this.g.evals - e0; this.births = this.g.births;
      const w = this.world, S = this.self;
      this.out({ t: 'welt', welt: w.toJSON(), delta: this.pending.splice(0), ertrag: r.ertrag, werte: w.wachstum[w.wachstum.length - 1], runde: this.round, selbst: { code: Self.code(S.version), wins: S.wins, tried: S.tried, since: S.since, koennen: S.koennen, kurve: S.curve.slice(-60) }, schulen: Object.values(this.studio.dom).map((d) => [d.id, d.schools.map((s) => [s.name, Number(s.y.toFixed(2)), s.pop.size])]), evals: this.evals });
      if (w.epoch % 3 === 0) this.out({ t: 'stand', stand: this.stand(12) });
    }
  }

  /** Alles, was zum Weitermachen nötig ist (ohne die Welt, die kommt mit jeder Epoche). keep: Werke je Schule */
  stand(keep = 12) { return { studio: this.studio.toJSON(keep), regel: toText(this.director.rule), selbst: this.self.toJSON() }; }
}

/**
 * Helfer für die Nacht, je einer in einem weiteren Faden: übt nur am Selbst und schlägt vor, was im Turnier vorn lag. Über
 * jeden Vorschlag entscheidet der Zweikampf in der Hauptmaschine, auf Aufgaben, die der Helfer nicht kennt.
 */
export class Helper {
  constructor({ seed = 1, helfer = 1, stand = {}, out = () => {} }) { this.out = out; this.self = new Self({ rnd: rng((seed + helfer * 7919) >>> 0) }); this.load(stand.selbst); this.self.drill += helfer * 1.5e6; }
  /** Neuer Amtsinhaber: ab jetzt gegen ihn üben */
  load(j) { const S = this.self, d = S.drill, e = S.elders; S.load(j); S.drill = Math.max(d, S.drill); if (e) S.elders = e; }
  *run(unit = 20e3, clock = () => performance.now()) { for (;;) yield* this.self.train(unit, clock, null, (v) => this.out({ t: 'fassung', fassung: Self.text(v) })); }
}
