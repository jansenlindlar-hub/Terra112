// Träume: GENESIS baut sich eigene Übungsgeräte. Sie nimmt ein oder zwei Begriffe, die sie kennt (oder die einfachsten Merker, solange sie nichts kennt), und hängt eine Anzeige daran, die so noch
// nicht vorkam. Geübt wird also nicht das, was war, sondern das, was kommen könnte. Ein Traumgerät ist ein gewöhnliches Merkwerk; der Prüfer behandelt es wie jedes andere Gerät.

import { Lauf, funktion, vorrat } from './merkwerk.js';

const wahl = (r, L) => L[Math.floor(r() * L.length)], ganz = (r, a, b) => a + Math.floor(r() * (b - a + 1));
/** @param {Array} begriffe [{ s, g, loch, weiter }] über einem Ereignis aus einer Zahl. @returns {{ ke, erlaubt, M }|null} */
export function traeume(begriffe, r, { versuche = 60 } = {}) {
  const B = begriffe.filter((b) => !b.weiter && b.eigen), Q = B.length >= 6 ? B : vorrat(1).L.filter((g) => g.eigen && !g.weiter && g.c <= 5).slice(0, 160).map((g) => ({ s: wahl(r, [0, 0, 'e']), g: g.t, loch: g.loch }));
  for (let v = 0; v < versuche; v++) {
    const zwei = r() < 0.35, W = [wahl(r, Q), ...(zwei ? [wahl(r, Q)] : [])], c = ganz(r, 2, 7), n = W.length, um = (t, j) => (Array.isArray(t) ? [t[0], ...t.slice(1).map((q) => um(q, j))] : t === 'x0' ? `x${2 + j}` : t === 'x1' ? 'x0' : t === 'x3' ? c : t), merker = W.map((b, j) => ({ s: b.s, g: um(b.g, j) })), m = 'x2', a = `x${2 + n}`, w = zwei ? 'x3' : null, k = ganz(r, 2, 6);
    const A = zwei ? [['plus', m, w], ['minus', m, w], ['wenn', ['kleiner', k, w], m, 'x0'], ['mal', m, w], ['gross2', m, w]] : [m, m, m, ['plus', m, 'x0'], ['minus', 'x0', a], ['minus', m, 'x0'], ['mal', m, 'x0'], ['zahl', ['kleiner', k, m]], ['zahl', ['kleiner', a, 'x0']], ['wenn', ['kleiner', k, m], 'x0', 0], ['rest', m, k], a], M = { ke: 1, merker, aus: wahl(r, A) }, erlaubt = [[0, wahl(r, [2, 4, 6, 9])]], L = new Lauf(M), E = Array.from({ length: 24 }, () => Array.from({ length: ganz(r, 3, 9) }, () => ganz(r, erlaubt[0][0], erlaubt[0][1]))), Y = E.map((e) => { L.neu(); return e.map((x) => L.tu(x)); });
    if (Y.some((y) => y.some((q) => !Number.isFinite(q) || Math.abs(q) > 1e5))) continue; const enden = Y.map((y) => y.at(-1)); if (new Set(enden).size < 2) continue; if (E.every((e, i) => e.every((x, t) => Y[i][t] === x))) continue; // Zeigt es nur das Ereignis, oder hängt es gar nicht an der Vergangenheit?
    const nur = new Map(); let braucht = false; E.forEach((e, i) => e.forEach((x, t) => { const q = nur.get(x); if (q === undefined) nur.set(x, Y[i][t]); else if (Math.abs(q - Y[i][t]) > 1e-9) braucht = true; })); if (!braucht) continue; return { ke: 1, erlaubt, M };
  } return null;
}
export { funktion };
