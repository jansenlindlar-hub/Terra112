// Vorlernen, Schritt 1: viele Werke bauen und vermessen lassen, mit wechselnden Startzahlen und Schulen.
//   node tools/evolve/hirn/sammeln.mjs <bereich> <Messungen je Lauf> <Läufe> <erste Startzahl> <ausgabe.txt>
// Eine Zeile je Werk: [Programm (knapp.js), Messwerte oder null, Zeile der Mutter]. Eine Million Zeilen dauern auf einem Kern rund eine halbe Stunde.
import { writeFileSync } from 'node:fs';
import { rng } from '../../../app/src/core/math.js';
import { canon, fromJSON, parse } from '../../../app/src/evolve/lang.js';
import { knapp } from '../../../app/src/evolve/knapp.js';
import { Genesis } from '../../../app/src/evolve/genesis.js';
import { Library } from '../../../app/src/evolve/library.js';
import { Schoenheit } from '../../../app/src/evolve/schoenheit.js';
import { Studio, programm } from '../../../app/src/evolve/studio.js';
import { MUTATOR } from '../../../app/src/evolve/vary.js';
import { AHNUNG } from '../../../app/src/evolve/ahnung.js';
import { STRATEGIE } from '../../../app/src/evolve/strategie.js';
import { LAND, LAND_GERM, frameLand } from '../../../app/src/evolve/domains/land.js';
import A from '../../../app/src/evolve/ancestors.js';

const [,, dom = 'form', n = 1000, laeufe = 1, von = 1, out = `/tmp/${dom}.txt`] = process.argv, rows = [], S = A.selbst, sinn = new Schoenheit(), lib = Library.fromJSON(A.welt.lib);
const laender = A.studio.dom.land.schools.flatMap((q) => q.list).map((e) => { try { return canon(programm(e, LAND, lib), lib); } catch { return null; } }).filter(Boolean); void fromJSON;
for (let s = +von; s < +von + +laeufe; s++) {
  const g = new Genesis({ rnd: rng(s * 7919 + 5), lib: new Library(), mut: canon(parse(S.mut, MUTATOR)), core: S.core, ahnung: canon(parse(S.ahnung, AHNUNG)), strategie: S.strategie ? canon(parse(S.strategie, STRATEGIE)) : null }), st = new Studio({ genesis: g, amp: 620, sinn });
  st.prepareGround(frameLand(s % 2 && laender.length ? laender[(s * 7) % laender.length] : canon(parse(LAND_GERM, LAND))), 620, [0.5, 0, 0]);
  const area = st.dom[dom].area, miss = area.measure, nr = new Map(); area.measure = (c, ma) => { const f = miss(c, ma), k = rows.length; rows.push([c, f ? Array.from(f, (x) => +x.toPrecision(4)) : null, ma ? nr.get(ma.h) ?? -1 : -1]); nr.set(c.hash, k); return f; };
  st.sow(); const e0 = g.evals; while (g.evals - e0 < +n) for (const _ of st.work(dom, 240)) void _;
}
writeFileSync(out, rows.map(([c, f, ma]) => JSON.stringify([knapp(c), f, ma])).join('\n')); console.log(dom, rows.length, 'Werke →', out);
