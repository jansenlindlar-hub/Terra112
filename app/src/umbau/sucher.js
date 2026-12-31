// Die Suche als eine einzige Funktion – läuft im Gewebe des Kandidaten, also mit dem Quelltext, den GENESIS gerade
// ausprobiert. Zurück kommen nur Texte von Werken. Was sie wert sind, sagt der Schiedsrichter (pruefstand.js) mit dem
// ursprünglichen Quelltext; ein Kandidat, der sich selbst bessere Noten gibt, hat davon nichts.
import { canon, parse, toText } from '../evolve/lang.js';
import { Genesis, Population, sanitizeCore } from '../evolve/genesis.js';
import { areas } from '../evolve/studio.js';
import { Commons, grade, tasteSig } from '../evolve/judge.js';
import { Library } from '../evolve/library.js';
import { MUTATOR } from '../evolve/vary.js';
import { AHNUNG } from '../evolve/ahnung.js';
import { STRATEGIE } from '../evolve/strategie.js';
import { rng } from '../core/math.js';

let A = null;
/**
 * Sucht und hält nach jedem Schritt an – so kann der Schiedsrichter zwei Fassungen in kleinen Scheiben abwechseln lassen.
 * @param {object} o { fassung: Texte des Selbst, dom, geschmack: Text, seed }, @yields {number} Messungen bisher, @returns {string[]} Werke
 */
export function* schritte({ fassung: v, dom, geschmack, seed }) {
  A ||= areas({ amp: 620 }); const area = A[dom], commons = new Commons(area.sight.length), taste = canon(parse(geschmack, tasteSig(area.sight))), pop = new Population(area, (f, nov) => grade(taste, commons.usual, f, nov), { commons });
  const g = new Genesis({ rnd: rng(seed), lib: new Library(), mut: canon(parse(v.mut, MUTATOR)), core: sanitizeCore(v.core), ahnung: v.ahnung ? canon(parse(v.ahnung, AHNUNG)) : null, strategie: v.strategie ? canon(parse(v.strategie, STRATEGIE)) : null });
  g.plant(pop, parse(area.germ, area.sig)); const werke = () => pop.list.map((e) => toText(canon(e.p))); // Eine Fassung, die nur noch auf der Stelle tritt, wird nicht endlos weitergefragt
  for (let k = 0; k < 300 + 30 * g.evals; k++) { if (yield g.evals) break; g.step(pop); } return werke();
}
/** Dasselbe in einem Zug, bis n Messungen verbraucht sind */
export function suche(o, n) { const L = schritte(o); let r = L.next(); while (!r.done) r = L.next(r.value >= n); return r.value; }

/** Feste Werke nachmessen: Misst diese Fassung noch dasselbe, und wie lange braucht sie dafür? */
export function messe(dom, texte) { A ||= areas({ amp: 620 }); const a = A[dom], out = []; for (const t of texte) { const f = a.measure(canon(parse(t, a.sig))); out.push(f ? Array.from(f) : null); } return out; }
