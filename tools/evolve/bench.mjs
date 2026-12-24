#!/usr/bin/env node
// Vergleich im Gerätesimulator: GENESIS gegen den heutigen Regler (core/quality.js) und feste Einstellungen.
//   node tools/evolve/bench.mjs [Sitzungen je Gerät] [Minuten]
// Alle fahren dasselbe Drehbuch. Startzahlen ab 700000 – sie kommen in keiner Übung vor.
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { ResolutionGovernor } from '../../app/src/core/quality.js';
import { Steer } from '../../app/src/evolve/steer.js';
import { Adoption } from '../../app/src/evolve/adopt.js';
import { Immune } from '../../app/src/evolve/immune.js';
import { ORGANS } from '../../app/src/evolve/organs.js';
import ANCESTORS from '../../app/src/evolve/ancestors.js';
import { DEVICES, makeKnobs, simulate, governorCtl, fixedCtl, points } from './sim.mjs';

export const EXAM = 700000;
/** Die mitgelieferten Fassungen (oder die Saat) von Regler und Lerner */
export function programs(kind = 'vorfahr') { const a = new Adoption({ immune: new Immune() }); if (kind === 'vorfahr') a.load(ANCESTORS.organe); return { regler: a.node('regler').p, lerner: a.node('lerner').p }; }
export function genesisCtl(knobs, p, memory = null) { const s = new Steer({ knobs, ...p }); if (memory) s.load_(memory, 600); s.jump(memory ? s.start : s.level); return { frame: (f) => s.frame(f), get every() { return s.every; }, s }; }
export const ORG = ORGANS;
export const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
export const half = (v) => { const m = mean(v); return (1.96 * Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, v.length - 1))) / Math.sqrt(v.length); };

/** Lässt einen Regler über viele Sitzungen laufen. make(knobs) → ctl */
export function many(dev, make, n, minutes = 6, opt = {}) {
  const out = { pts: [], q: [], t: [], worst: [], changes: [], outside: 0 };
  for (let i = 0; i < n; i++) { const knobs = makeKnobs(opt.knobs), ctl = make(knobs), m = simulate({ dev, seed: EXAM + (opt.from || 0) + i, minutes, knobs, ctl, ...opt.sim }); out.pts.push(points(m)); out.q.push(m.q); out.t.push(m.inTime); out.worst.push(m.worst); out.changes.push(knobs.rev / minutes); out.outside += knobs.outside; }
  return out;
}
export const RIVALS = { 'fest (Vorgabe)': () => fixedCtl(), 'heutiger Regler': (k) => governorCtl(k, ResolutionGovernor), 'fest (alles klein)': (k) => { for (const x of k.K) k.set(x.id, x.min); return fixedCtl(); }, 'GENESIS, Saat': (k) => genesisCtl(k, SEED), 'GENESIS': (k) => genesisCtl(k, BEST) };
const SEED = programs('saat'), BEST = programs('vorfahr');

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const n = Number(process.argv[2] || 6), min = Number(process.argv[3] || 6), all = {}, t0 = performance.now(); let frames = 0; void frames;
  for (const [name, dev] of Object.entries(DEVICES)) { const line = [name.padEnd(24)]; for (const [r, make] of Object.entries(RIVALS)) { const m = many(dev, make, n, min); (all[r] ||= []).push(...m.pts); line.push(`${r}: Q ${(mean(m.q) * 100).toFixed(0)} %, Takt ${(mean(m.t) * 100).toFixed(1)} %, ${mean(m.pts).toFixed(0)} P`); } console.log(line.join(' | ')); }
  console.log(`\nPunkte über alle Geräte (${n} Sitzungen je Gerät, ${min} Minuten):`); for (const [r, v] of Object.entries(all)) console.log(`  ${r.padEnd(20)} ${mean(v).toFixed(1)} ± ${half(v).toFixed(1)}`);
  console.log(`Rechenzeit ${((performance.now() - t0) / 1000).toFixed(0)} s`);
}
