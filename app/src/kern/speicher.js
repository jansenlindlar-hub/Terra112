// Die getrennten Speicher des Programms, mit denselben Augen gesehen.
//
// Baupläne des Erfinders, Bausteine der Evolution und das Archiv im Lesesaal liegen jeder für sich, in eigener Form. Hier wird nichts verschoben
// und nichts kopiert: Jeder Speicher bekommt nur eine Lesebrille, die seine Einträge als Band zeigt (von —weg→ nach). Damit findet eine einzige
// Suche (bibliothek.js · suche, quellen) nach Wirkung in allen zugleich.

/** Bauideen des Erfinders (schoepfung/erfahrung.js): Wirkung, für die sie sich bewährt haben, und der Plan */
export const ausErfahrung = (E) => () => [...(E?.M || [])].flatMap(([k, L]) => L.map((x, i) => ({ id: `erfinder:${k}:${i}`, v: 1, art: 'werk', name: `Bauidee für ${k.replace('+', ' und ')}`, von: { ziele: k.split('+') }, weg: x.p, nach: { wirkt: k.split('+'), wert: x.w, teile: x.p.n, kraefte: [...new Set(x.p.k.map((q) => q[2]))] }, belege: [`erfinder:${k}`], aus: [], braucht: [], gegen: [], stand: { erfinder: 'erprobt' }, speicher: 'genesis.spiel' })));
/** Bausteine der Evolution (evolve/library.js). Ihre Sprache ist eine andere (evolve/lang.js): Man findet sie, ausführen kann sie nur dort */
export const ausEvolution = (lib) => () => [...(lib?.values?.() || [])].filter((d) => !d.leih).map((d) => ({ id: `evolution:${d.id}`, v: 1, art: 'faehigkeit', name: d.name, von: d.t, weg: d.nodes, nach: { art: d.rt, schleife: d.w || 0, gebraucht: d.uses || 0 }, belege: [d.from || 'evolution'], aus: [], braucht: d.nodes.filter((q) => q[0] >= 64).map((q) => `evolution:${q[0]}@1`), gegen: [], stand: { evolution: 'erprobt' }, sprache: 'evolve/lang.js', speicher: 'evolve.welt' }));
/** Eine Auswahl aus dem Archiv (bibliothek/lager.js), einmal geholt; das Archiv selbst arbeitet mit Bändern auf der Platte und antwortet verzögert */
export async function ausArchiv(lager, arten, n = 60) { const O = []; for (const a of arten) for (const e of (await lager.auswahl(a, n)) || []) O.push({ id: `archiv:${e.a}/${e.i}`, v: 1, art: 'werk', name: e.n?.de || e.n || `${e.a} ${e.i}`, von: { bereich: e.a }, weg: e.d, nach: { bereich: e.a, zeit: e.t }, belege: [`archiv:${e.a}/${e.i}`], aus: [], braucht: [], gegen: [], stand: { [e.a]: 'erprobt' }, speicher: 'terra.bibliothek' }); return () => O; }
/** Passt ein Eintrag zu einer gewünschten Wirkung? Zählt gemeinsame Wirkungen und Kräfte, gleich aus welchem Speicher */
export const wirktWie = (Z) => (e) => { const da = [...(e.nach?.wirkt || []), ...(e.nach?.kraefte || []), ...(e.nach?.spiel >= 0 ? ['haelt'] : []), ...(e.nach?.faktor > 1 ? ['verstaerkt'] : [])]; const n = Z.filter((z) => da.includes(z)).length; return n ? n + Math.min(0.9, Math.max(0, (e.nach?.wert || 0) / 10)) : 0; };
