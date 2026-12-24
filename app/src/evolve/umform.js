// Umformen und Kürzen – für Rechenkerne, bei denen es auf jeden Befehl ankommt.
//
// Zufällige Änderungen allein bleiben an einem fertigen Kern hängen: Fast jeder Schritt zerstört ihn, und der Weg zu
// einer kürzeren Fassung führt oft über eine gleich teure, nur anders aufgeschriebene. Darum zwei Werkzeuge:
//   reform  schreibt eine Stelle nach einer Rechenregel um (Ausklammern, Skalarprodukt in Summanden zerlegen, Vektor in
//           drei Zahlen zerlegen …) – die Bedeutung bleibt, abgesehen von der letzten Rundung
//   strip   lässt ein Stück weg – die Bedeutung ändert sich, meist ein wenig; danach werden die Zahlen nachgestellt
//           (organs.js · polish) und die Abweichung gemessen
// Welche Umformung wo hilft, weiß hier niemand; das findet die Suche.

import { Builder, OP, F, V } from './lang.js';

const { k: K, kv: KV, sat: SAT, add: ADD, sub: SUB, mul: MUL, div: DIV, min: MIN, max: MAX, mix: MIX, dot: DOT, vec: VEC, x: X, y: Y, z: Z } = OP;

/** Baut p neu auf; am Schritt `at` steht, was alt(b, q, to) liefert. Unpassende Art oder null: unverändert. */
function rebuild(p, at, alt) {
  const b = new Builder(p.sig), B = p.sig.B, to = Array.from({ length: B }, (_, i) => i);
  p.nodes.forEach((q, i) => {
    const r = q[0] === K ? b.k(q[1]) : q[0] === KV ? b.kv(q[1], q[2], q[3]) : b.mk(q[0], to[q[1]], q.length > 2 ? to[q[2]] : 0, q.length > 3 ? to[q[3]] : 0), n = B + i === at ? alt(b, q, to, r) : null;
    to.push(n !== null && n !== undefined && b.t[n] === b.t[r] ? n : r);
  });
  return b.finish(p.outs.map((o) => to[o]));
}

/** Alle Schreibweisen, die für diesen Schritt in Frage kommen */
function forms(b, op, a, c, d, r) {
  const L = [], n = (q) => b.node(q) || [-1], na = n(a), nc = c === undefined ? [-1] : n(c), m = (...x) => b.mk(...x);
  if (op === DOT) for (const [k, v] of [[na, c], [nc, a]]) if (k[0] === KV) L.push(() => [1, 2, 3].sort((i, j) => Math.abs(k[j]) - Math.abs(k[i])).filter((i) => k[i]).map((i) => m(MUL, m(X + i - 1, v), b.k(k[i]))).reduce((s, t) => m(ADD, s, t)));
  if (op === MUL) for (const [q, o] of [[na, c], [nc, a]]) {
    if (q[0] === ADD || q[0] === SUB) L.push(() => m(q[0], m(MUL, q[1], o), m(MUL, q[2], o)));
    if (q[0] === MUL) L.push(() => m(MUL, q[1], m(MUL, q[2], o)), () => m(MUL, q[2], m(MUL, q[1], o)));
    if (q[0] === DIV) L.push(() => m(DIV, m(MUL, q[1], o), q[2]));
  }
  if (op === ADD || op === SUB) {
    if (na[0] === MUL && nc[0] === MUL) for (const [i, j] of [[1, 1], [1, 2], [2, 1], [2, 2]]) if (na[i] === nc[j]) L.push(() => m(MUL, m(op, na[3 - i], nc[3 - j]), na[i]));
    if (na[0] === ADD) L.push(() => m(ADD, na[1], m(op, na[2], c)), () => m(ADD, na[2], m(op, na[1], c)));
    if (nc[0] === ADD) L.push(() => m(op, m(op, a, nc[1]), nc[2]), () => m(op, m(op, a, nc[2]), nc[1]));
    const k = b.val(c); if (na[0] === MUL && k === k) { const s = b.val(na[2]); if (s === s && Math.abs(s) > 1e-4) L.push(() => m(MUL, m(op, na[1], b.k(k / s)), na[2])); }
  }
  if (op === DIV && na[0] === MUL) L.push(() => m(MUL, na[1], m(DIV, na[2], c)), () => m(MUL, na[2], m(DIV, na[1], c)));
  if (op === MIX) L.push(() => m(ADD, m(MUL, m(SUB, c, a), d), a), () => m(ADD, m(MUL, a, m(SUB, b.k(1), d)), m(MUL, c, d)));
  if (b.t[r] === V && (op === ADD || op === SUB || op === MUL || op === DIV || op === MIX || op === SAT || op === MIN || op === MAX)) {
    const part = (q, i) => (b.t[q] === V ? m(i, q) : q);
    L.push(() => m(VEC, ...[X, Y, Z].map((i) => (c === undefined ? m(op, part(a, i)) : d === undefined ? m(op, part(a, i), part(c, i)) : m(op, part(a, i), part(c, i), part(d, i))))));
  }
  return L;
}

/** Schreibt eine zufällige Stelle um. @param {object} p kanonisches Programm @returns {object} kanonisches Programm (notfalls dasselbe) */
export function reform(rnd, p) {
  const B = p.sig.B, s = Math.floor(rnd() * p.nodes.length);
  for (let k = 0; k < p.nodes.length; k++) {
    const i = (s + k) % p.nodes.length; if (p.nodes[i][0] <= KV) continue; let done = false;
    const q = rebuild(p, B + i, (b, n, to, r) => { const L = forms(b, n[0], to[n[1]], n.length > 2 ? to[n[2]] : undefined, n.length > 3 ? to[n[3]] : undefined, r); if (!L.length) return null; done = true; return L[Math.floor(rnd() * L.length)](); });
    if (done && q.hash !== p.hash) return q;
  }
  return p;
}

/** Lässt eine zufällige Stelle weg: Der Schritt wird durch eines seiner Argumente, eine Zahl oder einen anderen vorhandenen Wert ersetzt. */
export function strip(rnd, p) {
  const B = p.sig.B, i = Math.floor(rnd() * p.nodes.length), x = rnd();
  return rebuild(p, B + i, (b, q, to, r) => {
    if (q[0] === K) return b.k([0, 0, 1, -1, 2][Math.floor(rnd() * 5)]);
    if (q[0] === KV) { const v = q.slice(1); v[Math.floor(rnd() * 3)] = rnd() < 0.7 ? 0 : 1; return b.kv(...v); }
    if (x < 0.75) { const A = q.slice(1).map((j) => to[j]).filter((j) => b.t[j] === b.t[r]); return A.length ? A[Math.floor(rnd() * A.length)] : null; }
    if (x < 0.87) { const v = rnd() < 0.5 ? 0 : rnd() < 0.6 ? 1 : 0.5; return b.t[r] === V ? b.kv(v, v, v) : b.k(v); }
    const o = Math.floor(rnd() * to.length); return b.t[to[o]] === b.t[r] ? to[o] : null;
  });
}

