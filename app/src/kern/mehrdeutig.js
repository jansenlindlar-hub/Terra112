// Mehrdeutigkeit: Was die Beispiele offenlassen.
//
// GENESIS I nahm die erste Erklärung, die zu den Beispielen passte. Bei gleich guten entschied der Zufall der Ablage: _erinnere() sieht zuerst nach,
// was zuletzt gelernt wurde, und die Suche streicht alles, was auf den Beispielen dasselbe ergibt. Beides war von außen nicht zu sehen.
//
// Hier wird gesammelt statt gestrichen:
//   1  jede frühere Lösung, die passt, gleich in welcher Reihenfolge sie abgelegt wurde
//   2  jede Erklärung aus der Suche, auch die gleich großen, die sie sonst wegwirft
//   3  Bündel: Erklärungen, die sich auch an selbst ausgedachten Fällen nie unterscheiden, sind eine
//   4  Gewicht: Kürze und die Zahl unabhängiger Quellen. Wann etwas gelernt wurde, geht nicht ein
// Bleiben mehrere ernsthafte Bündel, nennt sie die Alternativen und den kleinsten Fall, der sie trennt. Antworten darf sie trotzdem, wo alle dasselbe sagen.

import { OPS, Raum, Zaehler, aufgefaltet, feld, groesse, lesbar, rechne, schluessel, summe53, werte, zufall } from './sprache.js';
import { gleichWert } from './gesetze.js';

const PERM = { 1: [[0]], 2: [[0, 1], [1, 0]], 3: [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] }, um = (t, p) => (Array.isArray(t) ? [t[0], ...t.slice(1).map((q) => um(q, p))] : typeof t === 'string' ? `x${p[Number(t.slice(1))]}` : t);
/** Wert eines Ausdrucks für eine einzelne Eingabe, null: gibt es hier nicht */
export function wert(t, typen, ein, W = null, Q = new Zaehler()) { const R = new Raum(1), v = rechne(t, ein.map((x, i) => feld(R, typen[i], [x])), R, { W, Q }); return v ? werte(R, v)[0] : null; }
const text = (v) => (v === null ? '–' : JSON.stringify(v, (_, x) => (typeof x === 'number' ? Number(x.toFixed(6)) : x)));

/** Fälle, wie sie auch hätten vorkommen können: aus den Beispielen gemischt, gekürzt, verlängert, verändert. Der Zufall hängt nur von den Beispielen ab */
export function gedachteFaelle(a, zahl = 60) {
  const r = zufall(parseInt(summe53(JSON.stringify(a.beispiele.map((b) => JSON.stringify(b)).sort())), 36) | 0), alle = a.beispiele.flatMap((b) => b.ein.flat()), lo = Math.min(...alle, 0), hi = Math.max(...alle, 1), eins = () => (r() < 0.7 ? alle[Math.floor(r() * alle.length)] : lo + Math.floor(r() * (hi - lo + 1))), L = [];
  for (let i = 0; i < zahl; i++) { const b = a.beispiele[Math.floor(r() * a.beispiele.length)], n = 1 + Math.floor(r() * 5); L.push(b.ein.map((x, j) => { if (a.typen[j] !== 'l') return r() < 0.5 ? x : eins(); const y = x.slice(), art = i % 5; if (art === 0) for (let q = y.length - 1; q > 0; q--) { const w = Math.floor(r() * (q + 1)); [y[q], y[w]] = [y[w], y[q]]; } else if (art === 1) y.reverse(); else if (art === 2 && y.length) y[Math.floor(r() * y.length)] = eins(); else if (art === 3) return Array.from({ length: a.typen.filter((t) => t === 'l').length > 1 ? y.length : n }, eins); else if (y.length > 1 && a.typen.filter((t) => t === 'l').length < 2) y.splice(Math.floor(r() * y.length), 1); return y; })); } return L;
}
/** Alles, was zu den Beispielen passt. @returns {{ E: [{ t, g, quellen }], schritte, vollstaendig }} */
export function erklaerungen(G, a, { budget = G.budget, mehr = 0.35, hoechst = 60, worte = [], kennt = [] } = {}) {
  const S = G._suche(a, budget), E = new Map(), dazu = (t, quelle = null) => { const voll = aufgefaltet(t, G.W), k = schluessel(voll); let e = E.get(k); if (!e) { if (E.size >= hoechst * 4) return; E.set(k, (e = { t: voll, g: groesse(voll), quellen: new Set() })); } if (quelle) e.quellen.add(quelle); };
  let gesehen = 0; for (const l of G.L) { if (S.fertig) break; gesehen++; if (l.aus !== a.aus || l.ein.length !== a.typen.length) continue; for (const p of PERM[l.ein.length] || []) if (p.every((j, q) => l.ein[q] === a.typen[j]) && S.pruefe(um(l.t, p))) { dazu(um(l.t, p), l.quelle); break; } }
  for (const t of kennt) if (S.pruefe(t)) dazu(t); for (const n of worte) S.ops.unshift({ ...OPS[n], nr: 9000 + S.ops.length, verbot: null });
  // Die Suche, die sonst beim ersten Fund aufhört: noch eine Größe weiter, und was gleich aussieht, wird aufgeschrieben
  S.alle = true; S._gleichstark = (da, o, args) => { if (S.E[da].key === S.ziel.key && E.size < hoechst * 4) dazu([o.name, ...args.map((x) => S.term(x))]); }; const fund = S._gefunden.bind(S); S._gefunden = (t, c, wie) => { dazu(t); fund(t, c, wie); };
  S.blaetter(); if (S.loesung) S.stufe(S.stand + 1); else { S.vorwaerts(3); if (!S.loesung) S.rueckwaerts({ tiefe: 1, bis: 3 }); if (!S.loesung) S.vorwaerts(4); if (!S.loesung) S.teile({ k: 24 }); if (!S.loesung) S.vorwaerts(40); } if (S.loesung && !S.fertig) { S.budget = Math.min(S.budget, Math.round(S.Q.n * (1 + mehr)) + 2e5); S.stufe(S.stand + 1); }
  return { E: [...E.values()], schritte: Math.min(S.Q.n, budget), vollstaendig: gesehen === G.L.length };
}
/**
 * Deutet eine Aufgabe. ernst: ab diesem Anteil gilt eine Erklärung als ernsthaft; sicher: ab dieser Einigkeit antwortet sie
 * @returns {{ art: 'eindeutig'|'mehrdeutig'|'ratlos', B: Bündel, trenner, sag(ein), nimm(ein, aus) }}
 */
export function deuteAufgabe(G, a, { budget = G.budget, ernst = 0.02, sicher = 0.9, basis = 5, worte = [], kennt = [] } = {}) {
  const { E, schritte, vollstaendig } = erklaerungen(G, a, { budget, worte, kennt }), F = gedachteFaelle(a), W = G.W; let B = new Map();
  E.sort((x, y) => x.g - y.g || (schluessel(x.t) < schluessel(y.t) ? -1 : 1)); for (const e of E) { const o = F.map((x) => text(wert(e.t, a.typen, x))), k = o.join('|'); let b = B.get(k); if (!b) B.set(k, (b = { o, w: 0, t: e.t, g: e.g, quellen: new Set(), arten: 0 })); b.w += basis ** -e.g; b.arten++; for (const q of e.quellen) b.quellen.add(q); if (e.g < b.g || (e.g === b.g && schluessel(e.t) < schluessel(b.t))) { b.g = e.g; b.t = e.t; } }
  B = [...B.values()]; for (const b of B) b.w += b.quellen.size * basis ** -2; // was sich anderswo bewährt hat, zählt wie ein kurzes Wort, je unabhängiger Quelle einmal
  const D = { a, F, B, schritte, vollstaendig, quelle: G, W }; ordne(D, ernst); D.sag = (ein) => { const M = new Map(); for (const b of D.B) { const v = text(wert(b.t, a.typen, ein)); M.set(v, (M.get(v) || 0) + b.anteil); } const [v, p] = [...M].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0] || [null, 0]; return { wert: v === null || v === '–' ? null : JSON.parse(v), sicherheit: p, offen: p < sicher || v === null || v === '–', stimmen: [...M].map(([w, q]) => [w === '–' ? null : JSON.parse(w), Number(q.toFixed(3))]) }; };
  D.nimm = (ein, aus) => { D.B = D.B.filter((b) => gleichWert(wert(b.t, a.typen, ein), aus)); ordne(D, ernst); return D; }; return D;
}
function ordne(D, ernst) {
  const s = D.B.reduce((x, b) => x + b.w, 0) || 1; for (const b of D.B) b.anteil = b.w / s; D.B.sort((x, y) => y.w - x.w || (schluessel(x.t) < schluessel(y.t) ? -1 : 1)); const L = D.B.filter((b) => b.anteil >= ernst); D.ernst = L; D.art = !L.length ? 'ratlos' : L.length === 1 ? 'eindeutig' : 'mehrdeutig'; D.trenner = null; if (L.length < 2) return;
  // Der Fall, an dem die ernsthaften Erklärungen am uneinigsten sind; unter gleich guten der kleinste
  let best = null; D.F.forEach((x, i) => { const M = new Map(); for (const b of L) M.set(b.o[i], (M.get(b.o[i]) || 0) + b.anteil); if (M.size < 2 || M.has('–')) return; const w = 1 - Math.max(...M.values()) / [...M.values()].reduce((p, q) => p + q, 0), n = x.flat().length; if (!best || w > best.w + 1e-9 || (w > best.w - 1e-9 && n < best.n)) best = { w, n, i, M }; }); if (best) D.trenner = { ein: D.F[best.i], sagt: [...best.M].map(([v, q]) => ({ wert: JSON.parse(v), anteil: Number(q.toFixed(3)), erklaerungen: L.filter((b) => b.o[best.i] === v).map((b) => lesbar(b.t)) })) };
}
/** In Worten, ohne eine Zahl, die nicht aus der Rechnung kommt */
export const nenne = (D) => (D.art === 'ratlos' ? 'Keine Erklärung gefunden.' : D.art === 'eindeutig' ? `Eine Erklärung: ${lesbar(D.ernst[0].t)}` : `Offen zwischen ${D.ernst.slice(0, 4).map((b) => lesbar(b.t)).join(' und ')}${D.trenner ? `. Entscheiden würde ${JSON.stringify(D.trenner.ein)}: ${D.trenner.sagt.map((s) => `${JSON.stringify(s.wert)} spräche für ${s.erklaerungen[0]}`).join(', ')}` : '. Kein ausgedachter Fall trennt sie'}`);

// ─────────────────────────────────────────────────────── Zwei Kennungen für zwei Fragen ──
/** Weiß sie dasselbe? Die Reihenfolge, in der sie es gelernt hat, zählt nicht */
export const wissenskennung = (G) => summe53(JSON.stringify([[...G.W.values()].map((w) => schluessel(aufgefaltet(w.rumpf, G.W))).sort(), G.L.map((l) => `${l.quelle} ${schluessel(aufgefaltet(l.t, G.W))}`).sort()]));
/** Wird sie sich gleich verhalten? Alles, was eine spätere Entscheidung beeinflussen kann, in der Reihenfolge, in der es gelesen wird */
export const verhaltenskennung = (G) => summe53(JSON.stringify([G.methode, G.budget, G.saat, G.r.stand?.() ?? null, G.uhr, G.gelesen || 0, G.zaehler, Object.entries(G.erfolg).sort(([a], [b]) => (a < b ? -1 : 1)), [...G.W.values()].map((w) => [w.id, w.rumpf, !!w.ruht, w.gebraucht || 0, w.seit || 0, w.zuletzt || 0, w.v || 1, w.quellen || []]), G.L.map((l) => [l.quelle, l.t, l.ein, l.aus, l.bei]), G.offen.map((q) => [q.quelle, q.a]), G.letzte.map((q) => [q.quelle, q.a]), [...(G.schon || [])].sort()]));
