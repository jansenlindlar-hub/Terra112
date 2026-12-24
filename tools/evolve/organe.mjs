// Labor-Teil „organe“: entwickelt Regler, Lerner und die beiden Shader-Kerne weiter. Aufgerufen von lab.mjs.
import { rng } from '../../app/src/core/math.js';
import { canon, cost, instructions, parse, toText } from '../../app/src/evolve/lang.js';
import { ORGANS, Breeder } from '../../app/src/evolve/organs.js';
import { Duel, POOL } from '../../app/src/evolve/self.js';
import { makeKnobs, simulate, points } from './sim.mjs';
import { genesisCtl } from './bench.mjs';

/** Zufälliges Gerät für Übung und Auslese. Die sieben benannten Geräte der Prüfung (sim.mjs · DEVICES) kommen hier nie vor. */
const anyDevice = (r) => ({ gpu: 3 + 28 * r() ** 1.3, cpu: 0.7 + 1.7 * r(), T: 1000 / (r() < 0.7 ? 60 : r() < 0.6 ? 120 : 30), B: r() < 0.75 ? 2 : 1, tau: 120 + 600 * r() ** 2, hot: 0.5 + 0.6 * r(), slow: 0.55 + 0.4 * r(), round: r() < 0.5 ? 1 : 0, gc: 10 + 30 * r() });
/**
 * Der Regler im ausführlichen Simulator. Auf dem vereinfachten Übungsplatz allein ausgelesen, wurde er dort besser und hier
 * nicht (24. 12. 2026) – darum übt er im Labor halb hier, und über die Übernahme entscheidet nur dieser Simulator.
 */
const inSim = (p, seed, lerner) => { const r = rng(seed ^ 0x2b2b), dev = anyDevice(r), k = makeKnobs({ resHard: r() < 0.2 }); return points(simulate({ dev, seed, minutes: 4, knobs: k, ctl: genesisCtl(k, { regler: p, lerner }) })); };

export async function run({ minutes, read, save, clock, book, newSelf, log, only = null }) {
  const st = read('organe') || {}, self = newSelf(4242), names = only || ['regler', 'filmkurve', 'wolkenform', 'lerner'], share = { regler: 0.52, filmkurve: 0.22, wolkenform: 0.12, lerner: 0.14 }, sum = names.reduce((a, n) => a + share[n], 0);
  for (const name of names) {
    const o = ORGANS.get(name), j = st[name] || { gen: 0, stamm: [] }, rnd = rng((Date.now() ^ (name.length * 7919)) >>> 0); let champion = null;
    try { if (j.text) champion = canon(parse(j.text, o.sig)); } catch { /* von der Saat an */ }
    const B = new Breeder({ rnd, organ: o, mut: self.mut, core: self.core, ahnung: self.ahnung, strategie: self.strategie, champion, batch: name === 'lerner' ? 20 : name === 'regler' ? 36 : 16 }), end = clock() + minutes * 60e3 * (share[name] / sum); B.exam = j.exam || 0;
    if (name === 'regler') { const lerner = st.lerner?.text ? canon(parse(st.lerner.text, ORGANS.get('lerner').sig)) : ORGANS.get('lerner').seed, arena = o.arena ||= o.score; o.score = (p, q) => (q % 2 ? inSim(p, q, lerner) : arena(p, q)); B.versus = function (p, q = this.champ, max = 200) { const D = new Duel(max); while (D.verdict() === null) { const x = POOL.auswahl + 1e6 + this.exam++; D.add(inSim(p, x, lerner) - inSim(q, x, lerner)); } return D; }; }
    for (const t of j.pool || []) { try { B.g.plant(B.pop, parse(t, o.sig)); } catch { /* alter Stand */ } }
    while (clock() < end) {
      const g = B.train(Math.min(20e3, end - clock()), clock); while (!g.next().done);
      if (name === 'regler') for (let k = 0; k < 3; k++) { const L = B.pop.list.slice().sort((x, y) => y.note - x.note); B.polish(L[k ? Math.floor(rnd() * Math.min(8, L.length)) : 0], 40); }
      const w = B.promote();
      if (w) { j.gen++; j.text = toText(w.p); j.stamm.push({ gen: j.gen, text: j.text, schritte: instructions(w.p), kosten: Number(cost(w.p).toFixed(2)), beleg: B.kern ? { rms: w.rms, max: w.max, von: w.von } : { plus: w.plus, t: w.t, n: w.n } }); if (j.stamm.length > 40) j.stamm.splice(1, 1); log(`  ${name} Generation ${j.gen}: ${B.kern ? `Kosten ${w.von.toFixed(1)} → ${w.auf.toFixed(1)}, Abweichung ${w.rms.toFixed(4)}` : `+${w.plus.toFixed(2)} Punkte, t = ${w.t.toFixed(1)}`}`); }
    }
    j.exam = B.exam; j.evals = (j.evals || 0) + B.g.evals; j.pool = B.pop.list.slice().sort((a, b) => b.note - a.note).slice(0, 20).map((e) => toText(canon(e.p))); st[name] = j; save('organe', st); book();
    log(`${name}: ${B.g.evals} Messungen, Generation ${j.gen}, ${instructions(B.champ)} Befehle`);
  }
}
