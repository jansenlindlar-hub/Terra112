// Ausdrücke in Kleinpython. Ein Ausdruck ist ein Baum; aus ihm entstehen der Python-Text und eine schnelle Rechenfunktion mit derselben Bedeutung.
//
//   Zahlen   v der eigene Speicher, w ein anderer, a die gedrückte Taste, c und d feste Zahlen (freie Stellen), 0, 1
//   Listen   s der eigene Speicher, t ein anderer
//   Rechnen  + − * // % min max, Vergleiche, „X if B else Y“
//   Listen   s + [x], [x] + s, s[1:], s[:-1], s[-c:], s[::-1], sorted(s), ohne x, x in s, len, s[0], s[-1], s.count(x)
//
// // und % runden in Python immer nach unten, auch bei negativen Zahlen; durch null teilen ist ein Fehler. Ein Fehler setzt eine Marke, und die ganze Rechnung liefert −999: Das Programm ist an dieser Stelle ungültig.
// Grenzen dieses Interpreters (Python selbst hat sie nicht): Listenwerte 0 … 15, Listen bis 200 Einträge, Zahlen bis rund eine Million. Wer sie überschreitet, gilt ebenfalls als ungültig.
import { LMAX } from './listen.js';
export const FEHL = -999;
const E = { fehl: 0 }, faul = () => { E.fehl = 1; return 0; };
/** Bauteile: Name → { art des Ergebnisses, arten der Eingänge, Python-Text, JavaScript-Text } */
export const TEILE = {
  '+': { r: 'i', e: 'ii', py: (x, y) => `${x} + ${y}`, js: (x, y) => `(${x}+${y})`, stark: 3 }, '-': { r: 'i', e: 'ii', py: (x, y) => `${x} - ${y}`, js: (x, y) => `(${x}-${y})`, stark: 3 }, '*': { r: 'i', e: 'ii', py: (x, y) => `${x} * ${y}`, js: (x, y) => `mal(${x},${y})`, stark: 4 },
  '//': { r: 'i', e: 'ii', py: (x, y) => `${x} // ${y}`, js: (x, y) => `div(${x},${y})`, stark: 4 }, '%': { r: 'i', e: 'ii', py: (x, y) => `${x} % ${y}`, js: (x, y) => `mod(${x},${y})`, stark: 4 },
  min: { r: 'i', e: 'ii', py: (x, y) => `min(${x}, ${y})`, js: (x, y) => `mi(${x},${y})`, ruf: 1 }, max: { r: 'i', e: 'ii', py: (x, y) => `max(${x}, ${y})`, js: (x, y) => `ma(${x},${y})`, ruf: 1 },
  '==': { r: 'b', e: 'ii', py: (x, y) => `${x} == ${y}`, js: (x, y) => `(${x}===${y}?1:0)`, stark: 2 }, '<': { r: 'b', e: 'ii', py: (x, y) => `${x} < ${y}`, js: (x, y) => `(${x}<${y}?1:0)`, stark: 2 }, '>=': { r: 'b', e: 'ii', py: (x, y) => `${x} >= ${y}`, js: (x, y) => `(${x}>=${y}?1:0)`, stark: 2 },
  wenn: { r: 'i', e: 'iib', py: (x, y, b) => `${x} if ${b} else ${y}`, js: (x, y, b) => `(${b}?${x}:${y})`, stark: 1 }, wennL: { r: 'l', e: 'llb', py: (x, y, b) => `${x} if ${b} else ${y}`, js: (x, y, b) => `(${b}?${x}:${y})`, stark: 1 },
  len: { r: 'i', e: 'l', py: (s) => `len(${s})`, js: (s) => `B.lang[${s}]`, ruf: 1 }, erstes: { r: 'i', e: 'l', py: (s) => `${s}[0]`, js: (s) => `er(B,${s})`, stark: 6 }, letztes: { r: 'i', e: 'l', py: (s) => `${s}[-1]`, js: (s) => `le(B,${s})`, stark: 6 }, zaehl: { r: 'i', e: 'li', py: (s, x) => `${s}.count(${x})`, js: (s, x) => `za(B,${s},${x})`, stark: 6 },
  drin: { r: 'b', e: 'li', py: (s, x) => `${x} in ${s}`, js: (s, x) => `(za(B,${s},${x})>0?1:0)`, stark: 2 }, voll: { r: 'b', e: 'l', py: (s) => s, js: (s) => `(${s}!==0?1:0)`, stark: 9 },
  an: { r: 'l', e: 'li', py: (s, x) => `${s} + [${x}]`, js: (s, x) => `an(B,${s},${x})`, stark: 3 }, vorn: { r: 'l', e: 'li', py: (s, x) => `[${x}] + ${s}`, js: (s, x) => `vo(B,${s},${x})`, stark: 3 }, ohneErstes: { r: 'l', e: 'l', py: (s) => `${s}[1:]`, js: (s) => `B.ohneErstes(${s})`, stark: 6 }, ohneLetztes: { r: 'l', e: 'l', py: (s) => `${s}[:-1]`, js: (s) => `B.ohneLetztes(${s})`, stark: 6 },
  ende: { r: 'l', e: 'lc', py: (s, c) => `${s}[-${c}:]`, js: (s, c) => `B.ende(${s},${c})`, stark: 6 }, um: { r: 'l', e: 'l', py: (s) => `${s}[::-1]`, js: (s) => `um(B,${s})`, stark: 6 }, sortiert: { r: 'l', e: 'l', py: (s) => `sorted(${s})`, js: (s) => `so(B,${s})`, ruf: 1 }, ohne: { r: 'l', e: 'li', py: (s, x) => `[b for b in ${s} if b != ${x}]`, js: (s, x) => `oh(B,${s},${x})`, stark: 9 },
};
export const HILFE = {
  E, div: (x, y) => (y === 0 ? faul() : Math.floor(x / y)), mod: (x, y) => (y === 0 ? faul() : ((x % y) + y) % y), mal: (x, y) => { const r = x * y; return r > 1073741824 || r < -1073741824 ? faul() : r; }, mi: (x, y) => (x < y ? x : y), ma: (x, y) => (x > y ? x : y), er: (B, s) => (s ? B.wert('erstes', s, (L) => L[0]) : faul()), le: (B, s) => (s ? B.letzt[s] : faul()), za: (B, s, x) => (s ? B.wert(`zaehl${x}`, s, (L) => L.reduce((n, y) => n + (y === x ? 1 : 0), 0)) : 0),
  an: (B, s, x) => { const r = B.an(s, x); return r < 0 ? faul() : r; }, vo: (B, s, x) => { if (x < 0 || x > 15 || B.lang[s] >= LMAX) return faul(); return B.wert(`vorn${x}`, s, (L) => [x, ...L]); }, um: (B, s) => B.wert('um', s, (L) => L.reverse()), so: (B, s) => B.wert('sortiert', s, (L) => L.sort((x, y) => x - y)), oh: (B, s, x) => B.wert(`ohne${x}`, s, (L) => L.filter((y) => y !== x)),
};
/** Baum: ein Blatt ist ein Text ('v', 'w', 'a', 'c', 'd', 's', 't', '[]') oder eine Zahl, sonst [Teil, …Kinder] */
export const istBlatt = (x) => !Array.isArray(x);
export function groesse(x) { return istBlatt(x) ? 1 : 1 + x.slice(1).reduce((n, y) => n + groesse(y), 0); }
export const blaetter = (x, L = []) => { if (istBlatt(x)) L.push(x); else for (const y of x.slice(1)) blaetter(y, L); return L; };
/** Python-Text. N: Namen der Blätter, z. B. { v: 'z', c: 3 } */
export function alsPython(x, N = {}, aussen = 0) {
  if (istBlatt(x)) { const n = N[x] ?? x; return typeof n === 'number' && n < 0 && aussen > 2 ? `(${n})` : String(n); }
  const T = TEILE[x[0]], s = T.stark ?? 9; if (x[0] === 'wenn' || x[0] === 'wennL') { const t = T.py(alsPython(x[1], N, 2), alsPython(x[2], N, 1), alsPython(x[3], N, 2)); return aussen > 1 ? `(${t})` : t; }
  const k = x.slice(1).map((y, i) => alsPython(y, N, T.ruf ? 0 : T.e[i] === 'l' && s >= 6 ? 7 : i ? s + 1 : s)); if (x[0] === 'an') k[1] = alsPython(x[2], N, 0); if (x[0] === 'vorn') { k[1] = alsPython(x[2], N, 0); k[0] = alsPython(x[1], N, 4); } if (x[0] === 'zaehl') k[1] = alsPython(x[2], N, 0); if (x[0] === 'drin') { k[0] = alsPython(x[1], N, 3); k[1] = alsPython(x[2], N, 3); } if (x[0] === 'voll') return alsPython(x[1], N, aussen);
  const t = T.py(...k); return s < aussen ? `(${t})` : t;
}
const BLATT = new Set(['v', 'w', 'a', 'c', 'd', 's', 't', '[]']);
/** JavaScript-Text. Er wird ausgeführt, deshalb kommt nur hinein, was oben steht: bekannte Blätter, endliche Zahlen, bekannte Teile mit der richtigen Zahl von Eingängen. Alles andere ist ein Fehler, auch wenn es aus einer eingelesenen Datei stammt */
export const JS = (x) => { if (istBlatt(x)) { if (x === '[]') return '0'; if (typeof x === 'number' ? Number.isFinite(x) : BLATT.has(x)) return String(x); throw new Error('Unbekanntes Blatt im Ausdruck'); } const T = typeof x[0] === 'string' && Object.hasOwn(TEILE, x[0]) ? TEILE[x[0]] : null; if (!T || x.length !== T.e.length + 1) throw new Error('Unbekanntes Teil im Ausdruck'); return T.js(...x.slice(1).map(JS)); };
const FN = new Map();
/** Rechenfunktion (v, w, a, c, d, B) → Zahl oder Listennummer. Für Listen heißen v und w dieselben Plätze wie s und t */
export function rechner(x) { const q = JS(x), k = q.replace(/\bs\b/g, 'v').replace(/\bt\b/g, 'w'); let f = FN.get(k); if (!f) { const H = Object.keys(HILFE); f = new Function(...H, `return (v,w,a,c,d,B)=>{const r=${k};if(E.fehl){E.fehl=0;return -999;}return r;}`)(...H.map((h) => HILFE[h])); FN.set(k, f); } return f; }
