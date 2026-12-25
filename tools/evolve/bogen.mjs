#!/usr/bin/env node
// Kontaktbögen der eigenen Welt – zum Ansehen, ohne Browser.
//   node tools/evolve/bogen.mjs [pflanze|wesen|meer|bau|beste|alle] [--fern] [--stand] [--aus Datei.png] [--kante 240] [--spalten 6]
// Ohne --stand zeigt er die mitgelieferten Vorfahren, mit --stand den Zwischenstand des Labors.
// „beste“ wählt nicht der Mensch: Aus jeder Schule kommen die Arten, denen sie selbst die höchste Note gibt.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OwnWorld } from '../../app/src/evolve/world.js';
import { shot, sheet } from './sheet.mjs';

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; }, has = (n) => args.includes(`--${n}`);
const what = args[0] && !args[0].startsWith('--') ? args[0] : 'alle', s = Number(flag('kante', 240)), cols = Number(flag('spalten', 6)), out = resolve(flag('aus', `${here}/ausgabe/${what}.png`));
mkdirSync(dirname(out), { recursive: true });
const state = has('stand') ? JSON.parse(readFileSync(`${here}/stand/welt.json`, 'utf8')) : (await import('../../app/src/evolve/ancestors.js')).default, w = new OwnWorld(state.welt), snap = w.snapshot();

let L = snap.arten.map((a, i) => ({ a, q: w.arten[i] }));
if (what === 'pflanze') L = L.filter(({ a }) => a.art === 'pflanze' && a.reich === 'land'); if (what === 'meer') L = L.filter(({ a }) => a.reich === 'meer'); if (what === 'wesen') L = L.filter(({ a }) => a.art === 'wesen'); if (what === 'bau') L = L.filter(({ a }) => a.art === 'bau' || a.art === 'stein');
if (what === 'beste') {
  const { Studio } = await import('../../app/src/evolve/studio.js'), { Genesis } = await import('../../app/src/evolve/genesis.js'), { MUTATOR, seedMutator } = await import('../../app/src/evolve/vary.js');
  const { Schoenheit } = await import('../../app/src/evolve/schoenheit.js'), st = new Studio({ genesis: new Genesis({ rnd: Math.random, lib: w.lib, mut: seedMutator() }), amp: w.amp, sinn: new Schoenheit() }); st.load(state.studio, MUTATOR);
  const note = ({ q }) => { const s = st.dom[q.dom]?.schools.find((x) => x.name === q.school); if (!s || !q.f) return -9; const all = s.pop.list.map((e) => e.note).sort((x, y) => x - y), n = s.pop.note(Float64Array.from(q.f), 1); return all.filter((x) => x < n).length / Math.max(1, all.length); };
  L = L.map((x) => ({ ...x, n: note(x) })).sort((x, y) => y.n - x.n); const per = {}; L = L.filter((x) => (per[x.q.school] = (per[x.q.school] || 0) + 1) <= 3).slice(0, Number(flag('zahl', 18)));
}
const t0 = performance.now(), shots = L.map(({ a }) => { const m = has('fern') ? a.lod : a.mesh, sea = a.reich === 'meer'; return shot(m, s, { height: a.height, radius: a.radius, glow: a.glow, az: a.art === 'wesen' ? 1.05 : 0.6, ...(sea ? { sky: [0.24, 0.46, 0.60], ground: [0.33, 0.36, 0.30], sun: [0.75, 0.95, 1] } : {}) }); });
sheet(out, shots, s, cols);
console.log(`${w.name}, Epoche ${w.epoch}: ${L.length} Gestalten in ${((performance.now() - t0) / 1000).toFixed(1)} s → ${out}`);
console.log(L.map(({ a }, i) => `${i + 1} ${a.name} (${a.art}${a.reich === 'meer' ? ', Meer' : ''}, ${a.height.toFixed(1)} m, ${a.tris} Dreiecke, ${a.schule})`).join(' · '));
