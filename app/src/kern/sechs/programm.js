// Vom inneren Programm zum Python-Text. Der Text ist vollständig und läuft unverändert in jedem Python ab 3.8; ob er dasselbe tut wie der Suchmotor, prüft der Käfig an jedem Programm, bevor es antworten darf.
import { FEHL, alsPython } from './ausdruck.js';
import { LISTENFUNKTIONEN } from './listenfunktionen.js';
import { BLEIBT } from './motor.js';
/** Namen der Speicher: Zahlen z, y, w, Listen s, t, u in der Reihenfolge ihres Auftretens */
export const namen = (typ) => { let i = 0, l = 0; return typ.map((t) => (t === 'i' ? ['z', 'y', 'w'][i++] : ['s', 't', 'u'][l++])); };
/** Schreibt Zeilen als Python und sammelt unterwegs die eigenen Funktionen, die dafür gebraucht werden */
class Schreiber {
  constructor() { this.D = new Map(); this.n = 0; }
  zeile(x, v, w) { if (!x.alt) return alsPython(x.fam.x, { v, s: v, w, t: w, a: 'a', c: x.c, d: x.d, '[]': '[]' }); const f = this.funktion(x); return `${f}(${[v, ...(x.fam.w ? [w] : []), ...(x.fam.a ? ['a'] : [])].join(', ')})`; }
  funktion(x) { if (this.D.has(x)) return this.D.get(x).name; const name = x.eigen ? x.eigen.id : `neu${++this.n}`, e = { name }; this.D.set(x, e); let g = x; while (g.alt) g = g.alt; const v = g.fam.typ === 'l' ? 's' : 'z', a = this.zeile(x.alt, v, 'w'), b = this.zeile(x.x, v, 'w'); this.D.delete(x); this.D.set(x, e); e.text = `def ${name}(${[v, ...(x.fam.w ? ['w'] : []), ...(x.fam.a ? ['a'] : [])].join(', ')}):\n    ${v} = ${a}\n    return ${b}`; return name; }
  kopf() { return [...this.D.values()].map((e) => e.text); }
}
export const funktionstext = (F, n) => { const L = LISTENFUNKTIONEN[F.name]; return L.py.replace(/\bs\b/g, n).replace(/\bc\b/g, String(F.c)); };
/** Text einer Ablesung als Ausdruck über den Speichernamen */
export function lesetext(l, N, typ) {
  const hol = (i, F) => (F ? funktionstext(F, N[i]) : N[i]), auf = (x, v, w) => (x ? alsPython(x.fam.x, { v, w, c: x.c, d: x.d }) : v), kl = (t) => (/^[\w.[\]()-]+$/.test(t) ? t : `(${t})`), roh = N.map((n, i) => (typ[i] === 'l' ? `tuple(${n})` : n));
  switch (l.art) { case 'roh': return roh.length === 1 ? roh[0] : `(${roh.join(', ')})`; case 'ein': return auf(l.x, l.x ? kl(hol(l.i, l.F)) : hol(l.i, l.F)); case 'zwei': return auf(l.x, kl(hol(l.i, l.F)), kl(hol(l.j, l.G))); case 'paar': return `(${auf(l.x, kl(hol(l.i, l.F)))}, ${auf(l.y, kl(hol(l.j, l.G)))})`; default: return null; }
}
/** Klasse in Python-Schreibweise, damit die Tafel im Text dieselben Schlüssel hat wie die Ablesung */
function schluessel(W, P, l, v, a) {
  const hol = (i, F) => (F ? (F.taste ? F.f(W.M.inhalt(v[i]), a) : F.f(W.M.inhalt(v[i]), F.c)) : v[i]), auf = (x, p, q = 0) => (x ? x.f(p, q, 0, x.c, x.d, null) : p); if (l.art === 'roh') { const R = v.slice(0, P.nv).map((y, i) => (P.typ[i] === 'l' ? `(${W.M.inhalt(y).map((z) => `${z},`).join('')})` : String(y))); return R.length === 1 ? R[0] : `(${R.join(', ')})`; } if (l.art === 'ein') { const x = hol(l.i, l.F); return x === FEHL ? null : String(auf(l.x, x)); } const x = hol(l.i, l.F), y = hol(l.j, l.G); if (x === FEHL || y === FEHL) return null; return l.art === 'zwei' ? String(auf(l.x, x, y)) : `(${auf(l.x, x)}, ${auf(l.y, y)})`;
}
/** Das Gedächtnis: die Schleife über die gedrückten Tasten */
export function schleifentext(P, k, S, N = namen(P.typ)) {
  if (!P.nv) return []; const K = k + 1, Z = [`    ${N.join(', ')} = ${P.typ.map((t, i) => (t === 'i' ? String(P.s[i] || 0) : '[]')).join(', ')}`, `    for a in ${P.m ? 'x' : 'x[:-1]'}:`], satz = (c) => { const T = []; for (let i = 0; i < P.nv; i++) { const x = P.L[i * K + c] || P.L[i * K + k]; if (x && x !== BLEIBT) T.push([N[i], S.zeile(x, N[i], N[P.w[i]] ?? '0')]); } return T.length ? `${T.map((t) => t[0]).join(', ')} = ${T.map((t) => t[1]).join(', ')}` : 'pass'; }, G = new Map(); for (let c = 0; c < k; c++) { let hat = false; for (let i = 0; i < P.nv; i++) hat ||= !!P.L[i * K + c]; if (!hat) continue; const s = satz(c); if (!G.has(s)) G.set(s, []); G.get(s).push(c); }
  let erst = true; for (const [s, C] of G) { Z.push(`        ${erst ? 'if' : 'elif'} ${C.length === 1 ? `a == ${C[0]}` : `a in (${C.join(', ')})`}: ${s}`); erst = false; } const T = satz(k); if (T !== 'pass') { Z.push(erst ? `        ${T}` : `        else: ${T}`); erst = false; } if (erst) Z.push('        pass'); return Z;
}
/** Das ganze Gerät als Python: geraet(x) → was die letzte Taste von x zeigt, None wo das Programm nichts weiß. W: Schreibwerk, in dem P gefunden wurde */
export function programmText(P, W, name = 'geraet') {
  const N = namen(P.typ), k = W.k, S = new Schreiber(), schleife = schleifentext(P, k, S, N), Z = [], kn = P.m ? 1 : k, T = Array.from({ length: kn }, () => new Map()); W.M.lauf(P); const { S: Q } = W.M; for (let t = 0; t < W.T; t++) { const a = P.m ? 0 : W.A[t], l = P.lese[a]; if (l.art === 'fest' || l.art === 'nie') continue; const s = schluessel(W, P, l, [Q[0][t], Q[1][t], Q[2][t]], P.m ? -1 : W.A[t]); if (s !== null) T[a].set(s, W.O[t]); }
  const fest = new Map(), tafel = (l, a) => { const e = lesetext(l, N, P.typ), M = [...T[a]].sort((x, y) => (x[0].length - y[0].length) || (x[0] < y[0] ? -1 : 1)).map(([s, o]) => `${s}: ${o}`).join(', '); return l.direkt ? `{${M}}.get(${e}, ${e})` : `{${M}}.get(${e})`; }; P.lese.forEach((l, a) => { if (l.art === 'fest') { if (!fest.has(l.o)) fest.set(l.o, []); fest.get(l.o).push(a); } });
  if (P.m) { const l = P.lese[0]; Z.push(l.art === 'fest' ? `    return ${l.o}` : l.art === 'nie' ? '    return None' : `    return ${tafel(l, 0)}`); } else { Z.push('    a = x[-1]'); P.lese.forEach((l, a) => { if (l.art !== 'fest' && l.art !== 'nie') Z.push(`    if a == ${a}: return ${tafel(l, a)}`); }); for (const [o, C] of fest) Z.push(`    if a ${C.length === 1 ? `== ${C[0]}` : `in (${C.join(', ')})`}: return ${o}`); }
  return [...S.kopf(), `def ${name}(x):  # x: alle gedrückten Tasten, die letzte ist die Frage`, ...schleife, ...Z].join('\n');
}
/** Welche Module der Text wirklich braucht */
export const module = (P) => [...new Set(P.lese.flatMap((l) => [l.F, l.G]).filter(Boolean).map((F) => LISTENFUNKTIONEN[F.name].aus))].filter((m) => m !== 'builtins').sort();
/** Text mit den nötigen import-Zeilen */
export const vollText = (P, W, name) => { const m = module(P); return `${m.map((x) => `import ${x}\n`).join('')}${m.length ? '\n' : ''}${programmText(P, W, name)}\n`; };
