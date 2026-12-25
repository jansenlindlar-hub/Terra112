#!/usr/bin/env node
// Das Labor: rechnet GENESIS mit voller Kraft auf einem Computer und schreibt bessere Vorfahren für die App.
//
//   node tools/evolve/lab.mjs selbst --minuten 8     das Selbst verbessern: Mutator, Ahnung, Kernparameter
//   node tools/evolve/lab.mjs welt   --minuten 8     die eigene Welt durch weitere Epochen führen (im Wechsel mit Runden am
//                                                    Selbst; mit --werk fast nur an der Welt, wenn das Selbst eigene Läufe hat)
//   node tools/evolve/lab.mjs organe --minuten 8     Regler, Lerner und Shader-Kerne weiterentwickeln
//   node tools/evolve/lab.mjs --forever              alles im Wechsel, bis Strg+C
//   node tools/evolve/lab.mjs bericht                Vorfahren schreiben und Kennzahlen zeigen (auch am Ende jedes Laufs)
//
// Ein Prozess, ein Kern; der Stand liegt in tools/evolve/stand/ und wird bei jedem Aufruf fortgesetzt. Gibt es noch keinen,
// beginnt das Labor bei den mitgelieferten Vorfahren. Kein Netz, kein Sprachmodell: Alles entsteht aus GENESIS selbst.
// Weitere Schalter: --neu (von vorn, neue Welt), --stand Ordner, --epoche ms, --nur Organ,Organ.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rng } from '../../app/src/core/math.js';
import { canon, parse, toText } from '../../app/src/evolve/lang.js';
import { Genesis, defaultCore } from '../../app/src/evolve/genesis.js';
import { MUTATOR, seedMutator } from '../../app/src/evolve/vary.js';
import { Self } from '../../app/src/evolve/self.js';
import { OwnWorld } from '../../app/src/evolve/world.js';
import { Studio } from '../../app/src/evolve/studio.js';
import { Director, DIREKTOR } from '../../app/src/evolve/director.js';
import { Schoenheit } from '../../app/src/evolve/schoenheit.js';
import { grundwissen } from '../../app/src/evolve/engine.js';
import HIRN from '../../app/src/evolve/hirn_start.js';
import ANCESTORS from '../../app/src/evolve/ancestors.js';

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const mode = args[0] && !args[0].startsWith('--') ? args[0] : 'alles', minutes = Number(flag('minuten', 5)), dir = resolve(flag('stand', `${here}/stand`)), forever = args.includes('--forever');
mkdirSync(dir, { recursive: true });
const start = { welt: { welt: ANCESTORS.welt, studio: ANCESTORS.studio, regel: ANCESTORS.regel }, selbst: ANCESTORS.selbst, organe: null, hirn: HIRN, zeit: null };
const read = (n) => { const f = `${dir}/${n}.json`; return args.includes('--neu') ? null : existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : start[n] ?? null; };
const save = (n, j) => { const f = `${dir}/${n}.json`; writeFileSync(`${f}.neu`, JSON.stringify(j)); renameSync(`${f}.neu`, f); };
const clock = () => performance.now(), mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
/** Mittelwert und 95-%-Vertrauensbereich */
export const ci = (v) => { const m = mean(v), s = Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, v.length - 1)); return [m, (1.96 * s) / Math.sqrt(v.length)]; };
const used = read('zeit') || { sekunden: 0 }, begin = clock();
const book = () => { used.sekunden += (clock() - begin - (book.at || 0)) / 1000; book.at = clock() - begin; save('zeit', used); };
const drain = (gen) => { let r; do r = gen.next(); while (!r.done); return r.value; };

function newSelf(seed) { grundwissen(read('hirn')); const s = new Self({ rnd: rng(seed) }), j = read('selbst'); if (j) s.load(j); return s; }

// ── Das Selbst: Mutatoren üben, dann im Zweikampf auf frischen Aufgaben prüfen
function runSelf(min) {
  const S = newSelf((Date.now() ^ (used.sekunden * 1000)) >>> 0), end = clock() + min * 60e3; let w = S.wins;
  while (clock() < end) {
    drain(S.train(Math.min(60e3, end - clock()), clock, (top, n) => console.log(`  Turnier ${S.rounds}: Bester ${(100 * (Math.exp(top.m) - 1)).toFixed(1)} % ± ${(196 * top.se).toFixed(1)} auf ${n} Übungsaufgaben`)));
    if (S.wins > w) { w = S.wins; const h = S.hist[S.hist.length - 1]; console.log(`  ► neue Fassung ${S.mut.hash}: ${(100 * (Math.exp(h[2]) - 1)).toFixed(1)} % mehr, t = ${h[3].toFixed(1)}, ${h[4]} unbekannte Aufgaben`); }
    save('selbst', S); book();
  }
  drain(S.examine(24)); save('selbst', S); const k = S.koennen;
  console.log(`Selbst: ${S.tried} Zweikämpfe, ${S.wins} gewonnen; Mutator ${S.mut.hash}, Ahnung ${S.ahnung.hash}, ${S.core.wahl.toFixed(1)} Kinder je Messung; Können ${k ? `${(k.wert * 100).toFixed(0)} % der Urfassung (${(k.von * 100).toFixed(0)}–${(k.bis * 100).toFixed(0)}, ${k.n} Aufgaben)` : 'noch ungeprüft'}`);
}

// ── Die Welt
export function openWorld(seed, j = read('welt')) {
  const rnd = rng(seed), w = new OwnWorld(j?.welt || { seed: 20261224 }), selbst = newSelf(seed ^ 77), g = new Genesis({ rnd, lib: w.lib, mut: selbst.mut, core: selbst.core, ahnung: selbst.ahnung, strategie: selbst.strategie }), st = new Studio({ genesis: g, amp: w.amp, sinn: new Schoenheit(), hirn: [read('hirn'), HIRN] });
  if (j?.studio) st.load(j.studio, MUTATOR, w.gattungen);
  let rule = null; try { rule = j?.regel ? canon(parse(j.regel, DIREKTOR)) : null; } catch { /* dann die Saat */ }
  selbst.source = () => g.bestMutators(5);
  const D = new Director({ rnd, world: w, studio: st, self: selbst, rule, own: args.includes('--werk') ? 0.08 : null, architekt: 0 });                              // die Orte entstehen am Ende, wenn das Land feststeht (lab.mjs orte)
  return { w, g, st, D, selbst };
}
function runWorld(min) {
  const o = openWorld((Date.now() ^ 5) >>> 0), end = clock() + min * 60e3, n0 = o.w.epoch;
  while (clock() < end) {
    const r = drain(o.D.epoch(Number(flag('epoche', 6000))));
    if (o.w.epoch % 10 === 0) { const v = o.w.wachstum[o.w.wachstum.length - 1]; console.log(`  Epoche ${r.epoch}: ${v[3]} Arten, ${v[1]} Bausteine bis Stufe ${v[2]}, Vielfalt ${v[4].toFixed(2)}, Länge ${v[5].toFixed(0)}/${v[6].toFixed(0)}, Ertrag ${v[7].toFixed(0)} je 1000`); saveWorld(o); book(); }
  }
  saveWorld(o); console.log(`Welt ${o.w.name}: Epoche ${n0} → ${o.w.epoch}`);
}
const saveWorld = (o) => { save('welt', { welt: o.w, studio: o.st.toJSON(), regel: toText(o.D.rule) }); save('selbst', o.selbst); save('hirn', o.st.gehirne()); };

// ── Vorfahren schreiben
/** So viele Werke je Schule, dass die Sammlungen in etwa 900 000 Zeichen passen */
function passend(st, platz = 9e5) { let k = 300, j = st.toJSON(k); for (let i = 0; i < 8; i++) { const n = JSON.stringify(j).length; if (n <= platz) break; k = Math.max(12, Math.floor((k * platz * 0.97) / n)); j = st.toJSON(k); } return j; }
export function writeAncestors() {
  const j = read('welt'), s = read('selbst'), org = read('organe'), o = j ? openWorld(3, j) : null;
  if (!o) { console.log('Noch keine Welt – erst „welt“ rechnen.'); return; }
  const data = { v: 1, herkunft: { werkzeug: 'tools/evolve/lab.mjs', rechenminuten: Math.round(used.sekunden / 60), epochen: o.w.epoch }, welt: o.w, studio: passend(o.st), regel: toText(o.D.rule), selbst: s ? { ...s, hist: s.hist.slice(-40), know: s.know?.slice(-160), pool: s.pool?.slice(0, 5) } : null,
    // Je Organ die letzten Fassungen mit Beleg; Generation 0 ist die Saat und steht im Quelltext (organs.js)
    organe: !org ? ANCESTORS.organe : { tree: Object.fromEntries(Object.entries(org || {}).filter(([, j]) => j.stamm?.length).map(([n, j]) => [n, j.stamm.slice(-4).map((x) => ({ gen: x.gen, text: x.text, from: 'labor', t: 0, note: { plus: x.beleg.plus ?? x.beleg.von - x.kosten, t: x.beleg.t ?? 0, n: x.beleg.n ?? 4000 } }))])) } };
  writeFileSync(resolve(here, '../../app/src/evolve/ancestors.js'), `// Automatisch erzeugt von tools/evolve/lab.mjs – nicht von Hand ändern.\n// Die mitgelieferten Vorfahren: Programme als Text, dazu Herkunft und Messwerte. Als Modul statt JSON, damit die Welt\n// ohne Netzabruf sofort da ist.\nexport default ${JSON.stringify(data)};\n`);
  // Was die Gehirne im Labor dazugelernt haben, kommt mit
  writeFileSync(resolve(here, '../../app/src/evolve/hirn_start.js'), `// Automatisch erzeugt von tools/evolve/lab.mjs – nicht von Hand ändern.\n// Das mitgelieferte Wissen der Gehirne: je Bereich ein Netz (gehirn.js), vorgelernt an Werken, die GENESIS im Labor gebaut\n// hat. k: so viele Werke hat es gesehen.\nexport default ${JSON.stringify(o.st.gehirne())};\n`);
  console.log(`Vorfahren geschrieben: ${o.w.arten.length} Arten, ${o.w.lib.size} Bausteine, ${(JSON.stringify(data).length / 1024).toFixed(0)} KB`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const organs = async (m) => (await import('./organe.mjs')).run({ minutes: m, read, save, clock, book, newSelf, log: console.log, only: flag('nur', '') ? flag('nur', '').split(',') : null });
  do {
    if (mode === 'selbst' || mode === 'alles') runSelf(mode === 'alles' ? minutes * 0.35 : minutes);
    if (mode === 'welt' || mode === 'alles') runWorld(mode === 'alles' ? minutes * 0.45 : minutes);
    if (mode === 'organe' || mode === 'alles') await organs(mode === 'alles' ? minutes * 0.2 : minutes);
    if (mode !== 'selbst') writeAncestors();
    book();
  } while (forever);
  console.log(`Rechenzeit bisher: ${(used.sekunden / 60).toFixed(1)} Minuten`);
}
