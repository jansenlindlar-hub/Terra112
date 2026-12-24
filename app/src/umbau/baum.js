// Quelltext als Baum: lesen, durchlaufen, Stücke austauschen, Zähler einbauen. Gehört nicht zum Erbgut – der Türsteher und
// der Schiedsrichter verlassen sich darauf.

import { parse } from '../../vendor/acorn.js';

export const read = (text) => parse(text, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true });

/** Läuft durch den Baum. fn(knoten, eltern, schlüssel, weg) – weg: Liste aller Vorfahren */
export function walk(node, fn, parent = null, key = '', path = []) {
  fn(node, parent, key, path); path.push(node);
  for (const k in node) {
    if (k === 'type' || k === 'start' || k === 'end') continue; const v = node[k];
    if (Array.isArray(v)) { for (const x of v) if (x && typeof x.type === 'string') walk(x, fn, node, k, path); } else if (v && typeof v.type === 'string') walk(v, fn, node, k, path);
  }
  path.pop();
}
/** Eine Änderung ist ein Stück [von, bis, neuer Text] */
export const apply = (text, edits) => { let s = text; for (const [a, b, t] of edits.slice().sort((x, y) => y[0] - x[0] || y[1] - x[1])) s = s.slice(0, a) + t + s.slice(b); return s; };
/** Überschneiden sich zwei Änderungslisten? */
export const clash = (A, B) => A.some(([a, b]) => B.some(([c, d]) => a < d && c < b));

/**
 * Baut in jede Funktion und jede Schleife einen Zähler ein: __h(nummer). So weiß GENESIS, wo gerechnet wird – und eine
 * Fassung, die davonläuft, bricht ab, bevor sie das Gerät belastet. @returns {{ text: string, B: Array<{a,b,n}> }}
 */
export function zaehlwerk(text, ab = 0) {
  const B = [], E = []; walk(read(text), (n, p, k, path) => {
    const q = /Function/.test(n.type) ? n.body : /^(For\w*|While|DoWhile)Statement$/.test(n.type) ? n.body : null;
    if (q && (q.type === 'BlockStatement' || !/Function/.test(n.type))) { const nr = ab + B.length; B.push({ a: q.start, b: q.end, n: 0 }); if (q.type === 'BlockStatement') E.push([q.start + 1, q.start + 1, `__h(${nr});`]); else { E.push([q.start, q.start, `{__h(${nr});`], [q.end, q.end, '}']); } }
    void p; void k; void path;
  });
  B.forEach((x, i) => { x.i = i; }); const at = innerst(B); walk(read(text), (n) => { const b = at(n); if (b) b.n++; }); return { text: apply(text, E), B };
}
/** Findet zu einem Knoten das innerste gezählte Stück */
export const innerst = (B) => (n) => { let b = null; for (const x of B) if (x.a <= n.start && x.b >= n.end && (!b || x.a >= b.a)) b = x; return b; };

/** Macht aus einer Änderung Stücke, die auch in einer etwas anderen Fassung der Datei wiederzufinden sind */
export const stuecke = (text, edits) => edits.map(([a, b, t]) => ({ p: a, v: text.slice(Math.max(0, a - 24), a), a: text.slice(a, b), n: text.slice(b, b + 24), t }));
/** Setzt solche Stücke ein. @returns {string|null} null, wenn eines nicht mehr passt */
export function einsetzen(text, S) {
  const E = []; for (const q of S) {
    if (typeof q?.v !== 'string' || typeof q.a !== 'string' || typeof q.n !== 'string' || typeof q.t !== 'string') return null; const w = q.v + q.a + q.n; let i = Number(q.p) - q.v.length;
    if (text.slice(i, i + w.length) !== w) { const alle = []; for (let k = text.indexOf(w); k >= 0 && alle.length < 9; k = text.indexOf(w, k + 1)) alle.push(k); if (!alle.length) return null; i = alle.reduce((x, y) => (Math.abs(y - i) < Math.abs(x - i) ? y : x)); }
    E.push([i + q.v.length, i + q.v.length + q.a.length, q.t]);
  }
  return E.some((e, i) => clash([e], E.slice(i + 1))) ? null : apply(text, E);
}
