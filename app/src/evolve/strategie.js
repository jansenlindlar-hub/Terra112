// Die Strategie: womit GENESIS als Nächstes sucht – als Programm statt als feste Zahlen.
//
// Am Anfang einer Suche ist fast alles neu, da lohnen weite Sprünge; später bringt es mehr, Bewährtes zu kreuzen. Dieses
// Programm sieht, wie voll die Sammlung ist, wie lange nichts gelang und welche Art, Kinder zu zeugen, zuletzt Erfolg
// hatte, und stellt danach die Regler für die nächste Geburt. Es entwickelt sich wie alles andere weiter (self.js).

import { makeSig, parse, canon, Machine } from './lang.js';

const u01 = (n) => ({ n, lo: 0, hi: 1 });
export const STRATEGIE = makeSig({
  name: 'strategie',
  in: [
    u01('voll'),       // Werke in der Sammlung: 0 leer, 0,5 bei vierzig
    u01('stau'),       // wie lange nichts Neues kam
    u01('erfpaar'),    // Erfolg der letzten Kinder aus Paarung
    u01('erfzug'),     // … aus Zügen an Eigenschaften
    u01('erfmut'),     // … aus dem Mutator allein
    u01('alter'),      // Zahl der Geburten: 0,5 bei dreihundert
    u01('zufall'),
    u01('breit'),      // Zahl der Eigenschaften: Klang 0,3, Boden 0,2, Pflanze 0,8 – wo es kaum welche gibt, ist wenig zu paaren
  ],
  out: ['neugier', 'auslese', 'paar', 'anteil', 'misch', 'zug', 'weit', 'dazu', 'frei'].map(u01),
});
/** Dieselben Regler als Programm, das nichts anderes tut, als die festen Zahlen auszugeben – der Anfang jeder Strategie */
export const strategyText = (c) => `neugier = ${c.neugier.toFixed(3)}\nauslese = ${c.auslese.toFixed(3)}\npaar = ${c.paar.toFixed(3)}\nanteil = ${c.anteil.toFixed(3)}\nmisch = ${c.misch.toFixed(3)}\nzug = ${c.zug.toFixed(3)}\nweit = ${(c.weit / 2).toFixed(3)}\ndazu = ${c.dazu.toFixed(3)}\nfrei = ${(c.urzeugung / 0.08).toFixed(3)}`;
export const strategyOf = (c) => canon(parse(strategyText(c), STRATEGIE));

/** Führt eine Strategie aus. Ein Exemplar je Suche. */
export class Plan {
  constructor(prog, core) { this.vm = new Machine().load(prog); this.I = new Float64Array(8); this.O = new Float64Array(9); this.C = { ...core }; this.luck = [0.2, 0.2, 0.2]; }
  next(rnd, pop, births) {
    const { I, O, C, luck } = this, n = pop.list.length; I[0] = n / (n + 40); I[1] = Math.min(1, pop.stall / C.stau); I[2] = luck[0]; I[3] = luck[1]; I[4] = luck[2]; I[5] = births / (births + 300); I[6] = rnd(); I[7] = this.wide ??= ((w) => w / (w + 5))(pop.area.sig.out.reduce((s, x) => s + (x.t ? 3 : 1), 0));
    this.vm.run(I, null, O); C.neugier = O[0]; C.auslese = O[1]; C.paar = O[2]; C.anteil = 0.02 + 0.78 * O[3]; C.misch = O[4]; C.zug = O[5]; C.weit = 0.05 + 1.95 * O[6]; C.dazu = O[7]; C.urzeugung = O[8] * 0.08;
    return C;
  }
  /** way: 0 Paarung, 1 Zug, 2 Mutator allein */
  won(way, ok) { this.luck[way] += ((ok ? 1 : 0) - this.luck[way]) * 0.06; }
}
