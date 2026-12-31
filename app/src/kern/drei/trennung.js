// Mögliche Welten auseinanderhalten – oder zeigen, warum es nicht geht.
//
// Eine Welt ist hier alles, was noch wahr sein kann: welches Gesetz gilt, ob ein Modell dem Vorbild gleicht, ob eine Leitung verdreht ist. Jede hat ein Gewicht, eine richtige Handlung und eine
// Antwort auf jeden erlaubten Versuch. Gesucht ist ein Plan, der mit den erlaubten Versuchen bis zur richtigen Handlung führt. Gibt es keinen, sind zwei Welten der Beleg: Beide sind noch möglich,
// beide verlangen etwas anderes, und auf diesen Versuch antworten beide gleich.
//
// Zwei Fassungen: planBaum rechnet mit einer Liste von Möglichkeiten, trenne sucht zwischen zwei Erklärungen einer Lernerin den billigsten Weg, an dem sie Verschiedenes vorhersagen.

import { VOR } from './merker.js';
import { Modell } from './modell.js';

/**
 * @param welten [{ gewicht, tat, zeigt: (Versuch) → Zeichen, name }] · versuche: erlaubte Versuche · runden: so viele Antworten sind erlaubt
 * @returns {{ plan, sicher, pflicht, zeugen }} plan: Baum { probe, wenn: { Zeichen: Plan | Tat | null } } · sicher: Gewicht der Welten, in denen der Plan ohne Fehler zur richtigen Tat führt ·
 *   pflicht: Trefferquote, wenn immer geantwortet werden muss · zeugen: je Versuch zwei Welten, die er nicht trennt, obwohl sie Verschiedenes verlangen
 */
export function planBaum(welten, versuche, runden, uhr = { n: 0 }) {
  const alle = welten.reduce((s, w) => s + w.gewicht, 0), T = versuche.map((v) => welten.map((w) => { uhr.n++; return w.zeigt(v); })), merk = new Map();
  /** Bestes Ergebnis für eine Menge noch möglicher Welten. Erst zählt, was sicher ist, dann was man im Zweifel träfe */
  const best = (I, r) => {
    const k = `${r}:${I.join()}`; if (merk.has(k)) return merk.get(k); const je = new Map(); let g = 0; for (const i of I) { je.set(welten[i].tat, (je.get(welten[i].tat) || 0) + welten[i].gewicht); g += welten[i].gewicht; } const [tat, m] = [...je].sort((a, b) => b[1] - a[1] || (String(a[0]) < String(b[0]) ? -1 : 1))[0]; let o = je.size === 1 ? { sicher: g, pflicht: g, plan: tat } : { sicher: 0, pflicht: m, plan: null };
    if (je.size > 1 && r > 0) { const da = new Set(); for (let v = 0; v < versuche.length; v++) { const Z = new Map(); for (const i of I) { uhr.n++; const z = T[v][i]; if (!Z.has(z)) Z.set(z, []); Z.get(z).push(i); } if (Z.size < 2) continue; const muster = [...Z.values()].map((x) => x.join()).sort().join('|'); if (da.has(muster)) continue; da.add(muster); const K = [...Z].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([z, J]) => [z, best(J, r - 1)]), s = K.reduce((a, [, x]) => a + x.sicher, 0), p = K.reduce((a, [, x]) => a + x.pflicht, 0); if (s > o.sicher + 1e-12 || (s > o.sicher - 1e-12 && p > o.pflicht + 1e-12)) o = { sicher: s, pflicht: p, plan: { probe: versuche[v], wenn: Object.fromEntries(K.map(([z, x]) => [z, x.plan])) } }; } }
    merk.set(k, o); return o;
  };
  const o = best(welten.map((_, i) => i), runden), z = []; if (o.sicher < alle - 1e-12) for (let v = 0; v < versuche.length; v++) { let da = null; for (let i = 0; i < welten.length && !da; i++) for (let j = i + 1; j < welten.length; j++) if (welten[i].tat !== welten[j].tat && T[v][i] === T[v][j]) { da = { probe: versuche[v], a: welten[i].name, b: welten[j].name, zeichen: T[v][i], tatA: welten[i].tat, tatB: welten[j].tat }; break; } if (da) z.push(da); }
  // Zwei Welten, die überhaupt kein erlaubter Versuch trennt, sind der stärkste Beleg
  let nie = null; for (let i = 0; i < welten.length && !nie; i++) for (let j = i + 1; j < welten.length; j++) if (welten[i].tat !== welten[j].tat && T.every((t) => t[i] === t[j])) { nie = { a: welten[i].name, b: welten[j].name, tatA: welten[i].tat, tatB: welten[j].tat }; break; } return { plan: vereinfache(o.plan), sicher: o.sicher / alle, pflicht: o.pflicht / alle, zeugen: z, nie, arbeit: uhr.n };
}
/** Ein Ast ohne sichere Antwort heißt „offen“; ein Baum, der nirgends etwas entscheidet, ist keiner */
const vereinfache = (p) => { if (p === null || typeof p !== 'object') return p; const W = Object.fromEntries(Object.entries(p.wenn).map(([z, q]) => [z, vereinfache(q)])); return Object.values(W).every((q) => q === null) ? null : { probe: p.probe, wenn: W }; };

/**
 * Der billigste Weg, auf dem zwei Erklärungen Verschiedenes vorhersagen. erlaubt: Taten, die gerade zugänglich sind (die Zahl k steht für einen frischen Anfang) · hoechst: Kosten
 * @returns {{ plan, kosten, a, b }|{ plan: null, geprueft, grund }} Ohne Weg bleibt der Widerspruch bestehen
 */
export function trenne(l, e1, e2, { erlaubt = null, hoechst = 24, kosten = null, frisch = 2, knoten = 20000 } = {}) {
  const A = Modell.aus(l, e1, { kosten, frisch }), B = Modell.aus(l, e2, { kosten, frisch }), k = l.k, T = erlaubt || [...Array(k + 1).keys()], c = (a) => (a === k ? frisch : kosten ? kosten[a] : 1), a0 = new Int32Array(A.n), b0 = new Int32Array(B.n); A.jetzt(a0, l); B.jetzt(b0, l); void VOR;
  const S = [[{ a: a0, b: b0, p: [] }]], da = new Set([a0.join() + '|' + b0.join()]); let n = 0, unbekannt = 0; for (let g = 0; g <= hoechst; g++) for (const x of S[g] || []) for (const t of T) { const g2 = g + c(t); if (g2 > hoechst || n >= knoten) continue; n++; const a = x.a.slice(), b = x.b.slice(), p = [...x.p, t]; if (t === k) { A.neu(a); B.neu(b); } else { const f1 = feld(A, a, t), f2 = feld(B, b, t); if (A.best[f1] < 0 || B.best[f2] < 0) { unbekannt++; continue; } const o1 = A.tue(a, t), o2 = B.tue(b, t); if (o1 !== o2) { l.uhr.n += n * 20; return { plan: p, kosten: g2, a: o1, b: o2, geprueft: n }; } } const s = a.join() + '|' + b.join(); if (da.has(s)) continue; da.add(s); (S[g2] ||= []).push({ a, b, p }); }
  l.uhr.n += n * 20; return { plan: null, geprueft: n, unbekannt, grund: n >= knoten ? 'Suche begrenzt, nicht alles geprüft' : unbekannt ? 'nur über Lagen, zu denen eine der beiden nichts sagt' : `kein Unterschied erreichbar bis Kosten ${hoechst}` };
}
const feld = (m, z, a) => { let f = a; for (let j = 0; j < m.ort.length; j++) f = f * m.w[j] + z[m.ort[j]]; return f; };
