// Welche Zeilen und welche Ablesungen lassen sich in Kleinpython überhaupt schreiben? Hier werden sie der Größe nach aufgezählt. Was sich auf allen Proben gleich verhält, ist dasselbe; behalten wird die kürzeste Schreibweise.
//
//   Zeile      neuer Wert eines Speichers nach einer Taste: Zahl (v, dazu ein anderer Speicher w, die Taste a) oder Liste (s, dazu w)
//   Ablesung   Welche Klasse zeigt der Speicher beim Drücken einer Taste? Es zählt nur die Einteilung, nicht der Name der Klasse
//
// Von mir ist die Grammatik. Welche Zeilen etwas taugen, steht nirgends: Am Anfang ist jede nur so wahrscheinlich, wie sie kurz ist.
import { Listenbaum } from './listen.js';
import { FEHL, blaetter, groesse, istBlatt, rechner } from './ausdruck.js';

const KONST = [[1, 2], [2, 3], [3, 5], [2, 4], [4, 3]], VI = [0, 1, 2, 3, 4, 6, -1, -3], WI = [0, 1, 2, 5], AI = [0, 2, 3];
const hat = (x, b) => blaetter(x).includes(b), konst = (x) => (hat(x, 'd') ? 2 : hat(x, 'c') ? 1 : 0);
/** Verhalten auf den Proben als Text. einteilung: nur die Gruppierung zählt */
function verhalten(x, typ, B, proben, einteilung) { const f = rechner(x), n = konst(x), S = []; for (const [c, d] of n ? KONST : [KONST[0]]) { const M = new Map(); for (const [v, w, a] of proben) { let y = f(v, w, a, c, d, B); if (typ === 'l' && y < 0) y = FEHL; if (y !== y) y = FEHL; if (einteilung && y !== FEHL) { if (!M.has(y)) M.set(y, M.size); y = M.get(y); } S.push(y); } } return S.join(','); }
function sammle(stufen, typ, B, proben, { einteilung = false, verboten = null, viele = 1e9 } = {}) {
  const da = new Map(), R = []; for (const L of stufen) for (const x of L) { if (hat(x, 'd') && !hat(x, 'c')) continue; const v = `${konst(x)}|${verhalten(x, typ, B, proben, einteilung)}`; if (verboten?.has(v) || da.has(v)) continue; da.set(v, x); R.push(x); if (R.length >= viele) return R; } return R;
}
const paare = (A, B, f) => { for (const x of A) for (const y of B) f(x, y); };
/** Alle Zeilen für einen Zahlenspeicher, der Größe nach */
export function zahlenzeilen() {
  const B = new Listenbaum(), P = []; for (const v of VI) for (const w of WI) for (const a of AI) P.push([v, w, a]);
  const g1 = [0, 1, 'c', 'w', 'a'], bl = ['v', 'w', 'a', 1, 'c'], g3 = [], g5 = [], b1 = ['w', 'v'], b3 = [], ga = [], gb = [], gc = [];
  paare(['v', 'w', 'a', 1, 'c'], ['v', 'w', 'a', 1, 'c'], (x, y) => { for (const o of ['+', '-', '*', '//', '%', 'min', 'max']) if (!(istBlatt(x) && istBlatt(y) && !['v', 'w', 'a'].includes(x) && !['v', 'w', 'a'].includes(y))) g3.push([o, x, y]); });
  paare(g3, ['c', 'd', 0, 1, 'w'], (x, y) => { for (const o of ['%', 'min', 'max', '+', '-']) if (hat(x, 'v')) g5.push([o, hat(x, 'c') && y === 'c' ? x : x, hat(x, 'c') && y === 'c' ? 'd' : y]); });
  paare(['v', 'w'], ['c', 0, 'w', 'a'], (x, y) => { if (x !== y) for (const o of ['==', '<', '>=']) b3.push([o, x, y]); });
  const kurz = [0, 1, 'v', 'w', 'c', 'a'], schritt = [['+', 'v', 1], ['-', 'v', 1], ['+', 'v', 'c'], ['-', 'v', 'c'], ['+', 'v', 'a'], ['+', 'v', 'w'], ['-', 1, 'v']]; paare(kurz, kurz, (x, y) => { if (x !== y) for (const b of b1) ga.push(['wenn', x, y, b]); }); paare([...kurz, ...schritt], [...kurz, ...schritt], (x, y) => { if (x !== y && (!istBlatt(x) || !istBlatt(y))) for (const b of b1) gb.push(['wenn', x, y, b]); });
  paare([...kurz, ...schritt], [...kurz, ...schritt], (x, y) => { if (x !== y) for (const b of b3) { const z = hat(x, 'c') || hat(y, 'c'); gc.push(['wenn', x, y, z && hat(b, 'c') ? [b[0], b[1], 'd'] : b]); if (z && hat(b, 'c')) gc.push(['wenn', x, y, b]); } });
  const alle = [...g1, ...g3, ...g5, ...ga, ...gb, ...gc].sort((x, y) => groesse(x) - groesse(y)), stufen = []; for (const x of alle) (stufen[groesse(x)] ||= []).push(x); return sammle(stufen.filter(Boolean), 'i', B, P, { verboten: new Set([`0|${verhalten('v', 'i', B, P)}`]) });
}
/** Alle Zeilen für einen Listenspeicher */
export function listenzeilen() {
  const B = new Listenbaum(), LL = [[], [1], [2], [1, 2], [2, 1], [3, 1, 2], [1, 1, 2], [2, 3, 1, 1], [1, 2, 3, 0, 2]].map((L) => B.aus(L)), P = []; for (const s of LL) for (const w of [0, 1, 2]) for (const a of [0, 1, 2]) P.push([s, w, a]);
  const ein = (s) => [['an', s, 'a'], ['an', s, 'c'], ['an', s, 1], ['an', s, 'w'], ['vorn', s, 'a'], ['vorn', s, 'c'], ['ohneErstes', s], ['ohneLetztes', s], ['um', s], ['sortiert', s], ['ohne', s, 'a'], ['ohne', s, 'c'], ['ende', s, 'c']], g1 = ein('s'), g2 = []; for (const x of g1) for (const y of ein(x)) g2.push(hat(x, 'c') && blaetter(y).filter((b) => b === 'c').length > 1 ? [y[0], x, ...y.slice(2).map((b) => (b === 'c' ? 'd' : b))] : y);
  const g3 = []; for (const x of [['an', ['ohne', 's', 'a'], 'a'], ['vorn', ['ohne', 's', 'a'], 'a']]) g3.push(['ende', x, 'c'], ['wennL', ['ohneErstes', 's'], 's', 'w']); const bed = [['voll', 's'], 'w', ['<', ['len', 's'], 'c'], ['drin', 's', 'a'], ['==', ['len', 's'], 'c']], gw = []; for (const x of ['[]', ['an', 's', 'a'], ['an', 's', 'c'], ['ohneErstes', 's'], ['ohneLetztes', 's'], ['vorn', 's', 'a']]) for (const y of ['s', '[]', ['an', 's', 'a'], ['ohneErstes', 's']]) if (JSON.stringify(x) !== JSON.stringify(y)) for (const b of bed) gw.push(['wennL', x, y, hat(x, 'c') && hat(b, 'c') ? [b[0], b[1], 'd'] : b], ['wennL', y, x, hat(x, 'c') && hat(b, 'c') ? [b[0], b[1], 'd'] : b]);
  const alle = ['[]', ...g1, ...g2, ...g3, ...gw].sort((x, y) => groesse(x) - groesse(y)), stufen = []; for (const x of alle) (stufen[groesse(x)] ||= []).push(x); return sammle(stufen.filter(Boolean), 'l', B, P, { verboten: new Set([`0|${verhalten('s', 'l', B, P)}`]) });
}
/** Ablesungen einer oder zweier Zahlen. Nur die Einteilung zählt */
export function ablesungen() {
  const B = new Listenbaum(), P = []; for (const v of [0, 1, 2, 3, 4, 5, 6, 8, -1, -2, -3]) for (const w of [0, 1, 2, 4]) P.push([v, w, 0]);
  const g1 = ['v', 'w'], g3 = [], g5 = [], g7 = []; paare(['v', 'w'], ['c', 0, 'w', 1], (x, y) => { if (x !== y) for (const o of ['==', '<', '>=', '%', '//', 'min', 'max', '+', '-', '*']) g3.push([o, x, y]); });
  paare(g3.filter((x) => ['%', '//', 'min', 'max', '+', '-', '*'].includes(x[0])), ['c', 0, 'w', 1], (x, y) => { for (const o of ['==', '<', '>=', '%', '//', 'min', 'max', '+']) if (blaetter(x).some((b) => b === 'v' || b === 'w')) g5.push([o, x, hat(x, 'c') && y === 'c' ? 'd' : y]); });
  g7.push(['+', ['>=', 'v', 0], ['>=', 'v', 1]], ['+', ['>=', 'v', 'c'], ['>=', 'v', 'd']], ['+', ['>=', 'v', 1], ['>=', 'v', 'c']], ['+', ['==', ['%', 'v', 'c'], 0], ['*', 2, ['==', ['%', 'v', 'd'], 0]]], ['+', ['<', 'v', 'w'], ['*', 2, ['<', 'w', 'v']]]);
  const alle = [...g1, ...g3, ...g5, ...g7].sort((x, y) => groesse(x) - groesse(y)), stufen = []; for (const x of alle) (stufen[groesse(x)] ||= []).push(x); return sammle(stufen.filter(Boolean), 'i', B, P, { einteilung: true }).filter((x) => blaetter(x).some((b) => b === 'v' || b === 'w'));
}
/** Was sich als fertige Funktion des Verlaufs schreiben lässt, ohne eigene Schleife: zählen, summieren, letzter Wert, größter, kleinster; filtern, abschneiden, Fenster */
const FERTIG = new Set([['+', 'v', 1], ['+', 'v', 'c'], ['-', 'v', 1], ['-', 'v', 'c'], 0, 1, 'c', ['+', 'v', 'a'], 'a', ['max', 'v', 'a'], ['min', 'v', 'a'], '[]', ['an', 's', 'a'], ['ende', ['an', 's', 'a'], 'c']].map((x) => JSON.stringify(x)));
let G = null;
/** @returns {{ i: [Familie], l: [Familie], ab: [Familie] }} Familie: { nr, x: Baum, konst, w: braucht einen anderen Speicher, fertig, g: Größe, f: Rechenfunktion } */
export function grammatik() {
  if (G) return G; const um = (L, t) => L.map((x, i) => ({ typ: t === 'l' ? 'l' : 'i', nr: `${t}${i}`, name: JSON.stringify(x), x, konst: konst(x), w: hat(x, 'w'), a: hat(x, 'a'), v: hat(x, 'v') || hat(x, 's'), fertig: FERTIG.has(JSON.stringify(x)), g: groesse(x), f: rechner(x) }));
  G = { i: um(zahlenzeilen(), 'z'), l: um(listenzeilen(), 'l'), ab: um(ablesungen(), 'a') }; return G;
}
