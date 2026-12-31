// Eine Bedeutung für Lernkern und Spiel.
//
// Beide übersetzen einen Ausdruck mit genau dieser Datei. Wo es kein Ergebnis gibt (Teilen durch null, ein Wert jenseits von GROSS), kommt NaN, und NaN bleibt es in jedem weiteren
// Schritt. NaN heißt „keine Antwort“; im Spiel macht der Aufrufer dann weiter wie bisher. Bis Fassung 0.14 hatte das Spiel eine eigene Übersetzung (einsatz.js), in der Teilen durch
// null eine Null ergab, während der Kern „keine Antwort“ sagte.
//
// streng: Bei „wenn“ müssen beide Zweige eine Antwort haben, so rechnet die Ausdruckssuche (sprache.js · rechne). Sonst zählt nur der gewählte Zweig, so laufen die Merkwerke.

import { GROSS } from './sprache.js';

const nah0 = 1e-9, UNTEN = -GROSS, im = (v) => (v < GROSS && v > UNTEN ? v : NaN);

/** Übersetzt einen Ausdruck in eine Funktion über den Werten x */
export function funktion(t, streng = false) {
  if (typeof t === 'number') return () => t; if (typeof t === 'string') { const i = Number(t.slice(1)); return (x) => x[i]; } const [a, b, c] = t.slice(1).map((u) => funktion(u, streng));
  switch (t[0]) {
    case 'plus': return (x) => im(a(x) + b(x)); case 'minus': return (x) => im(a(x) - b(x)); case 'mal': return (x) => im(a(x) * b(x));
    case 'durch': return (x) => { const q = b(x); return q < nah0 && q > -nah0 ? NaN : im(a(x) / q); };
    case 'rest': return (x) => { const q = b(x), p = a(x); return q < nah0 && q > -nah0 ? NaN : im(p - q * Math.floor(p / q + nah0)); };
    case 'ganz': return (x) => Math.floor(a(x) + nah0); case 'klein2': return (x) => { const p = a(x), q = b(x); return p < q || p !== p ? p : q; }; case 'gross2': return (x) => { const p = a(x), q = b(x); return p > q || p !== p ? p : q; };
    case 'kleiner': return (x) => { const p = a(x), q = b(x) - nah0; return p < q ? 1 : p >= q ? 0 : NaN; }; case 'gleich': return (x) => { const d = a(x) - b(x); return d < 1e-6 && d > -1e-6 ? 1 : d !== d ? NaN : 0; };
    case 'und': return (x) => { const p = a(x), q = b(x); return p !== p || q !== q ? NaN : p && q ? 1 : 0; }; case 'oder': return (x) => { const p = a(x), q = b(x); return p !== p || q !== q ? NaN : p || q ? 1 : 0; }; case 'nicht': return (x) => { const p = a(x); return p !== p ? NaN : p ? 0 : 1; };
    case 'wenn': return streng ? (x) => { const w = a(x), p = b(x), q = c(x); return w !== w || p !== p || q !== q ? NaN : w ? p : q; } : (x) => { const w = a(x); return w !== w ? NaN : w ? b(x) : c(x); }; case 'zahl': return a; default: throw new Error(`kein Schritt für einzelne Zahlen: ${t[0]}`);
  }
}
