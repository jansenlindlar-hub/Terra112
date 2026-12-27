// Versuche: einen unbekannten Mechanismus durch Eingreifen verstehen.
//
// Drei Schalter, eine Lampe. Zu sehen sind die Stellungen der Schalter, die eigenen Griffe und die Lampe. Welche Regel dahintersteckt, weiß nur
// der Prüfer. GENESIS geht so vor:
//
//   1  Alle Erklärungen aufschreiben, die sich mit den erlaubten Eingriffen überhaupt unterscheiden lassen (die Suche ohne Ziel)
//   2  Den Eingriff wählen, bei dem die Erklärungen am uneinigsten sind, und vorher sagen, was sie erwartet
//   3  Eingreifen, die Abweichung festhalten, widerlegte Erklärungen streichen
//   4  Aufhören, wenn nur noch eine Erklärung bleibt. Sagen zwei verschiedene bei jedem erlaubten Eingriff dasselbe, hilft kein weiterer
//      Versuch: Dann ist die ehrliche Antwort „nicht zu entscheiden“, zusammen mit dem Eingriff, der es entscheiden würde
//
// Erfahrung verschiebt nur, womit sie rechnet, nicht was möglich ist. Eine vertraute Regel bekommt Vorschuss, und ein einziger Widerspruch
// genügt, ihn zu verlieren.

import { groesse, lesbar, schluessel } from '../../app/src/kern/sprache.js';
import { Suche } from '../../app/src/kern/suche.js';

/** Schritte, die in diesem Fach gebraucht werden dürfen */
export const FACH = ['plus', 'minus', 'mal', 'rest', 'klein2', 'gross2', 'kleiner', 'gleich', 'nicht', 'und', 'oder', 'letztes', 'laenge', 'summe', 'waehle', 'hole'];
/** Alle Folgen erlaubter Griffe bis zu einer Länge */
export function folgen(griffe, laenge) { let L = [[]], A = [[]]; for (let i = 0; i < laenge; i++) { L = L.flatMap((f) => griffe.map((g) => [...f, g])); A = A.concat(L); } return A; }
/** Stellungen der drei Schalter und die Reihe der Griffe nach einer Folge; so sieht GENESIS die Lage */
export function lage(folge, zeichen, wirkt) { const s = [0, 0, 0]; for (const g of folge) for (const i of wirkt[g]) s[i] ^= 1; return [...s, folge.length ? folge.map((g) => zeichen[g]) : [0]]; }

const um = (t, p) => (Array.isArray(t) ? [t[0], ...t.slice(1).map((q) => um(q, p))] : t === 'x3' ? t : typeof t === 'string' ? `x${p[Number(t[1])]}` : t), PERM = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
const schalterIn = (t, S = new Set()) => { if (Array.isArray(t)) t.slice(1).forEach((q) => schalterIn(q, S)); else if (typeof t === 'string') S.add(t); return S; };

/**
 * @param {object} U Umwelt: { griffe: [0, 1, 2], zeichen: [Zahl je Griff], wirkt: [[Schalter], …], laenge, tu(folge) → Lampe nach jedem Griff (Reihe aus 0 und 1) }
 * @param {object} o { gedaechtnis: [{ t, zeichen }], budget: Schritte für das Aufschreiben, hoechst: Versuche, wahl: 'klug' | 'zufall', r }
 * @returns {{ art: 'loesung'|'unsicher', ausdruck, versuche: [...], griffe, schritte, erklaerungen, grund?, trennt? }}
 */
export function ergruende(U, { gedaechtnis = [], budget = 6e7, hoechst = 40, wahl = 'klug', r = Math.random, sicher = 0.97, proben = 2 } = {}) {
  let tiefer = 0;
  const F = folgen(U.griffe, U.laenge), K = F.length, S = new Suche({ k: K, ein: [0, 1, 2].map((i) => ({ typ: 'z', werte: F.map((f) => lage(f, U.zeichen, U.wirkt)[i]) })).concat({ typ: 'l', werte: F.map((f) => lage(f, U.zeichen, U.wirkt)[3]) }), aus: null, ops: FACH, budget, konst: [0, 1, 2, ...new Set(U.zeichen.filter((z) => z > 2))] });
  // Gleich starke Erklärungen mit anderer Ursache nicht wegwerfen: Sie entscheiden, ob die Frage überhaupt zu beantworten ist
  const andere = new Map(); S.alle = true; S._gleichstark = (nr, o, args, c) => { const e = S.E[nr]; if ((e.typ !== 'z' && e.typ !== 'b') || c > e.c + 0 || c > 7) return; const t = [o.name, ...args.map((a) => S.term(a))], A = [...schalterIn(t)].sort().join(), B = [...schalterIn(S.term(e))].sort().join(); if (A !== B) { if (!andere.has(nr)) andere.set(nr, []); const L = andere.get(nr); if (L.length < 6 && !L.some((q) => q[0] === A)) L.push([A, t]); } };
  S._gleichesBlatt = (nr, t) => { if (typeof t !== 'string') return; if (!andere.has(nr)) andere.set(nr, []); andere.get(nr).push([t, t]); };
  S.blaetter(); S.vorwaerts(9);
  // Eine Erklärung sagt für jede Folge „an“ oder „aus“
  const H = []; for (const e of S.E) if ((e.typ === 'z' || e.typ === 'b') && e.d.every((v) => v === 0 || v === 1)) H.push({ e, d: e.d, c: e.c, t: null, w: 0, bekannt: null }); // Stellungen allein (e.op null) sind auch Erklärungen: „Die Lampe hängt an Schalter 1“
  const nach = new Map(H.map((h) => [Array.prototype.join.call(h.d, ''), h])); let merk = 0; const Q0 = S.Q.n;
  for (const g of gedaechtnis) for (const p of PERM) { const t = um(g.t, p), v = S.rechne(t); if (!v || v.s) continue; const key = Array.prototype.join.call(v.d.subarray(0, K), ''); if (/[^01]/.test(key)) continue; let h = nach.get(key); if (!h) { h = { e: null, d: v.d.slice(0, K), c: groesse(t), t, w: 0, bekannt: null }; H.push(h); nach.set(key, h); } const vertraut = g.zeichen && p.every((x, i) => x === i) && g.zeichen.join() === U.zeichen.join(); const nk = vertraut ? 1 : 2.2; if (h.bekannt === null || nk < h.bekannt) { h.bekannt = nk; h.vertraut = vertraut; merk++; } }
  for (const h of H) h.w = 2 ** (-1.3 * (h.bekannt ?? h.c)); const nr = new Map(F.map((f, i) => [f.join(), i])), P = []; let L = H, griffe = 0;
  const stelle = (f, i) => nr.get(f.slice(0, i).join()), summe = (X) => X.reduce((s, h) => s + h.w, 0);
  const antwort = (h, mehr = {}) => { const t = h.t || S.term(h.e), nrE = h.e?.nr, X = nrE !== undefined ? (andere.get(nrE) || []).filter(([, q]) => groesse(q) <= groesse(t) + 1) : []; return { ausdruck: t, versuche: P, griffe, schritte: S.Q.n, erklaerungen: H.length, erinnert: merk, tiefer, wie: h.bekannt === null ? 'entdeckt' : h.vertraut ? 'vertraut' : 'übertragen', doppelt: X.length ? X : null, ...mehr }; };
  // Was ist mit der leeren Folge? Die Lampe am Anfang sieht man ohne Griff
  { const a = U.tu([])[0]; L = L.filter((h) => h.d[0] === a); }
  // Greift ein und vergleicht: Was habe ich gesagt, was geschah? @returns true, wenn sie sich geirrt hat
  const beob = new Map([['', U.tu([])[0]]]), greifeEin = (f, wozu) => { const W = summe(L), sag = [], top = L.reduce((a, b) => (b.w > a.w ? b : a)); for (let i = 1; i <= f.length; i++) { const j = stelle(f, i); sag.push(Number((L.reduce((s, h) => s + (h.d[j] ? h.w : 0), 0) / W).toFixed(2))); } const sah = U.tu(f); griffe += f.length; f.forEach((_, i) => beob.set(f.slice(0, i + 1).join(), sah[i])); const vor = L.length; L = L.filter((h) => sah.every((y, i) => h.d[stelle(f, i + 1)] === y)); const irrte = sah.some((y, i) => Math.abs(y - sag[i]) > 0.5); P.push({ folge: f, wozu, erwartet: sag, sah, ueberrascht: irrte, erklaerungen: [vor, L.length], glaubte: lesbar(top.t || S.term(top.e), null, ['s1', 's2', 's3', 'griffe']) }); return irrte; };
  // Eine einzige Erklärung ist noch kein Wissen. Sie muss Vorhersagen bestehen, bei denen sie scheitern könnte: lange Folgen mit vielen Lagen, die noch niemand sah
  const bewaehre = () => { let gut = 0; for (let v = 0; v < 6 && gut < proben && L.length; v++) { let best = null, bn = 0; const top = L.reduce((a, b) => (b.w > a.w ? b : a)); for (const f of F) { if (f.length < 2) continue; let n = 0, w0 = 0, w1 = 0; for (let i = 1; i <= f.length; i++) { const k = f.slice(0, i).join(); if (!beob.has(k)) { n++; if (top.d[stelle(f, i)]) w1++; else w0++; } } const x = n + 0.6 * Math.min(w0, w1); if (x > bn + 1e-9) { bn = x; best = f; } } if (!best) return true; if (greifeEin(best, 'bewähren')) gut = 0; else gut++; if (L.length > 1 && gut >= proben) return true; } return L.length > 0; };
  for (let runde = 0; runde < 4; runde++) {
  while (P.length < hoechst && L.length) {
    const W = summe(L), top = L.reduce((a, b) => (b.w > a.w ? b : a)); if (L.length === 1 || top.w / W > sicher) break;
    // Der Eingriff mit der größten erwarteten Einsicht: Wie verschieden sind die Vorhersagen, gewichtet mit dem Glauben an sie?
    let best = null; if (wahl === 'zufall') { for (let v = 0; v < 60 && !best; v++) { const f = F[1 + Math.floor(r() * (K - 1))]; if (!P.some((p) => p.folge.join() === f.join())) best = { f, nutzen: 0 }; } } else { const X = L.length > 400 ? L.slice().sort((a, b) => b.w - a.w).slice(0, 400) : L, w = summe(X); for (const f of F) { if (!f.length) continue; const T = new Map(); for (const h of X) { let k = 0; for (let i = 1; i <= f.length; i++) k = k * 2 + h.d[stelle(f, i)]; T.set(k, (T.get(k) || 0) + h.w); } let en = 0; for (const v of T.values()) en -= (v / w) * Math.log2(v / w); const nutzen = en / (1 + 0.12 * f.length); if (!best || nutzen > best.nutzen + 1e-12) best = { f, nutzen, en }; } S.Q.n += X.length * F.length; }
    if (!best || (wahl !== 'zufall' && best.en < 1e-9)) break; greifeEin(best.f, 'unterscheiden');
  }
    if (L.length && bewaehre()) break;
    // Alles widerlegt: Jetzt mit allem, was sie gesehen hat, gezielt weitersuchen. Tiefer, weil es ein Ziel gibt
    const B = [...beob].map(([k, y]) => [k === '' ? [] : k.split(',').map(Number), y]), X = B.map(([f]) => lage(f, U.zeichen, U.wirkt)); tiefer++;
    for (const aus of ['z', 'b']) { const T = new Suche({ k: B.length, ein: [0, 1, 2].map((i) => ({ typ: 'z', werte: X.map((x) => x[i]) })).concat({ typ: 'l', werte: X.map((x) => x[3]) }), aus: { typ: aus, werte: B.map((b) => b[1]) }, ops: FACH, budget: budget * 0.7, konst: S.konst }); T.blaetter(); T.vorwaerts(3); T.rueckwaerts({ tiefe: 2, bis: 3 }); if (!T.loesung) T.vorwaerts(12); S.Q.n += T.Q.n; const da = new Set(); for (const q of T.funde) { const v = S.rechne(q.t); if (!v || v.s) continue; const d = v.d.slice(0, K), key = Array.prototype.join.call(d, ''); if (/[^01]/.test(key) || da.has(key)) continue; da.add(key); L.push({ e: null, d, c: q.c, t: q.t, w: 2 ** (-1.3 * q.c), bekannt: null }); } }
    L = L.filter((h) => [...beob].every(([k, y]) => h.d[nr.get(k)] === y)); if (!L.length) break;
  }
  if (!L.length) return { art: 'unsicher', grund: 'keine Erklärung passt', ausdruck: null, versuche: P, griffe, schritte: S.Q.n, erklaerungen: H.length }; const top = L.reduce((a, b) => (b.w > a.w ? b : a)), a = antwort(top);
  // Bleiben gleich einfache Erklärungen mit anderer Ursache, die sich bei jedem erlaubten Griff gleich verhalten?
  if (a.doppelt) { const A = a.ausdruck, B = a.doppelt[0][1]; return { ...a, art: 'unsicher', grund: 'mit diesen Eingriffen nicht zu entscheiden', moeglich: [A, ...a.doppelt.map((x) => x[1])], trennt: trenne(A, B, S) }; }
  return { ...a, art: 'loesung', sicherheit: Number((top.w / summe(L)).toFixed(3)), offen: L.length };
}
/** Welche Lage würde zwei Erklärungen unterscheiden, wenn man jeden Schalter für sich bewegen dürfte? */
function trenne(A, B) { const w = (t, s) => { if (typeof t === 'number') return t; if (typeof t === 'string') return s[Number(t[1])]; const q = t.slice(1).map((x) => w(x, s)); return { plus: () => q[0] + q[1], minus: () => q[0] - q[1], mal: () => q[0] * q[1], rest: () => (q[1] ? q[0] - q[1] * Math.floor(q[0] / q[1]) : NaN), klein2: () => Math.min(...q), gross2: () => Math.max(...q), kleiner: () => (q[0] < q[1] ? 1 : 0), gleich: () => (q[0] === q[1] ? 1 : 0), nicht: () => (q[0] ? 0 : 1), und: () => (q[0] && q[1] ? 1 : 0), oder: () => (q[0] || q[1] ? 1 : 0) }[t[0]]?.() ?? NaN; }; for (let i = 0; i < 8; i++) { const s = [i & 1, (i >> 1) & 1, (i >> 2) & 1]; const a = w(A, s), b = w(B, s); if (a !== b && !Number.isNaN(a) && !Number.isNaN(b)) return { stellung: s, a, b }; } return null; }
export { schluessel };
