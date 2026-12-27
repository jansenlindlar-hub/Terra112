// Ein Lernschritt zum Nachrechnen: Zustand davor, die Regel der Veränderung, Zustand danach. Alles kommt aus dem laufenden Kern, nichts ist aufgemalt.
import { Genesis, URMETHODE } from '../../app/src/kern/genesis.js';
import { falte, kern } from '../../app/src/kern/werkzeuge.js';
import { groesse, lesbar, schluessel } from '../../app/src/kern/sprache.js';
import { besteht } from './pruefer.mjs';

const A = (typen, aus, B) => ({ typen, aus, beispiele: B.map(([ein, a]) => ({ ein, aus: a })) }), abst = (x) => x.slice(1).map((v, i) => v - x[i]), R = [[3, 7, 2, 9], [5, 5, 8, 1, 4], [10, 4, 6], [1, 2, 9, 3, 7], [6, 1, 1, 8], [2, 9, 4, 4, 12], [7, 3, 5, 0], [4, 11, 6, 13]];
export const AUFGABEN = [['größter Sprung', A(['l'], 'z', R.map((x) => [[x], Math.max(...abst(x))]))], ['kleinster Sprung', A(['l'], 'z', R.map((x) => [[x], Math.min(...abst(x))]))], ['Sprünge der Größe nach', A(['l'], 'l', R.slice(0, 6).map((x) => [[x], abst(x).sort((a, b) => a - b)]))]];
const FREMD = [[9, 2, 2, 5, 11, 3], [1, 4, 8, 8], [12, 7, 7, 9, 1], [3, 3, 3, 6, 5, 7, 2]], neu = (x) => abst(x).filter((v) => v > 0).length;
export const NEU = ['Anstiege zählen', A(['l'], 'z', [...R, [4, 4, 4], [8, 6, 3, 2]].map((x) => [[x], neu(x)]))];
/** Stimmt die Lösung auch auf Reihen, die in den Beispielen nicht vorkamen? */
const stimmt = (t, W) => !!t && besteht(t, ['l'], FREMD.map((x) => ({ ein: [x], aus: neu(x) })), W);
export function rechne(sag = console.log) {
  const G = new Genesis({ methode: { ...URMETHODE, schlaf: { ...URMETHODE.schlaf, nach: 99 }, pflege: ['verdichten'] }, budget: 2e7 }), vorher = G.kopie().loese(NEU[1]), urteil = (x, W) => `${x.ausdruck ? lesbar(x.ausdruck, W) : 'keine Lösung'}   nach ${x.schritte.toLocaleString('de-DE')} Schritten, an vier fremden Reihen ${stimmt(x.ausdruck, W) ? 'richtig' : 'falsch'}`; sag('ZUSTAND DAVOR: drei gelöste Aufgaben, kein Werkzeug\n'); for (const [name, a] of AUFGABEN) { const x = G.lerne(a, name); sag(`  ${name.padEnd(24)} ${lesbar(x.ausdruck).padEnd(58)} Größe ${groesse(x.ausdruck)}, ${x.schritte.toLocaleString('de-DE')} Schritte`); } const L = G.L.map((l) => l.t);
  sag('\nREGEL DER VERÄNDERUNG\n  1. Je zwei Teilstücke übereinanderlegen: Gleiches bleibt, Verschiedenes wird Eingang ◻.'); const innen = (t) => (Array.isArray(t) ? [t, ...t.slice(1).flatMap(innen)] : []), P = innen(L[0]).flatMap((a) => innen(L[1]).filter((b) => b[0] === a[0]).map((b) => falte(a, b, ['l'], ['l'], G.W, []))).filter((m) => Array.isArray(m) && kern(m) >= 2).sort((a, b) => kern(b) - kern(a))[0]; sag(`     aus „${AUFGABEN[0][0]}“ und „${AUFGABEN[1][0]}“ bleibt ${lesbar(P)}`);
  G.zaehler.seit = 0; G.pflege(); const w = [...G.W.values()][0], f = kern(w.rumpf), q = w.quellen.length; sag(`  2. Nutzen = (Quellen − 1) · (feste Schritte − 1) − 0,6 · Eingänge − 0,15 · feste Schritte\n            = (${q} − 1) · (${f} − 1) − 0,6 · ${w.ein.length} − 0,15 · ${f} = ${((q - 1) * (f - 1) - 0.6 * w.ein.length - 0.15 * f).toFixed(2).replace('.', ',')}   (Schwelle ${String(URMETHODE.schlaf.ab).replace('.', ',')})\n  3. Über der Schwelle: Das Stück bekommt einen Namen, und alle Lösungen werden mit ihm geschrieben.`);
  sag(`\nZUSTAND DANACH: ein Werkzeug, dieselben Lösungen kürzer\n\n  ${w.name}(◻) = ${lesbar(w.rumpf)}     aus: ${w.quellen.join(', ')}`); for (const l of G.L) sag(`  ${l.quelle.padEnd(24)} ${lesbar(l.t, G.W).padEnd(58)} Größe ${groesse(l.t)}`); const nachher = G.loese(NEU[1]); sag(`\nDIE NÄCHSTE AUFGABE: ${NEU[0]}\n  ohne ${w.name}: ${urteil(vorher, null)}\n  mit  ${w.name}: ${urteil(nachher, G.W)}`); return { werkzeug: w, vorher: vorher.schritte, nachher: nachher.schritte, geloest: [stimmt(vorher.ausdruck, null), stimmt(nachher.ausdruck, G.W)], schluessel: schluessel(w.rumpf) };
}
if (process.argv[1]?.endsWith('beispiel.mjs')) rechne();
