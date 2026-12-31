// Der Rat der Zeitalter. Niemand weiß, wie es weitergeht. Deshalb denken mehrere Forscher getrennt nach, jeder mit einem anderen Wissen und einer anderen Annahme über die Zukunft. Danach liegt nicht eine Vermutung auf dem Tisch, sondern ein Vorrat an möglichen Zukünften mit Gewichten.
// Kommt später eine Aufgabe, zeigt sich nach und nach, welche Zukunft eingetreten ist. Das Gewicht wandert dann zu dem Forscher, der sie vorausgedacht hat. Die Jahreszahl ist nur ein Schild: Kein Schritt der Rechnung liest sie.
import { AUSGANG, GESETZE, KOPPLUNG, TEILUNG, alsTeil, ausKanon, byteForm, verbinde } from './verbund.js';
import { Traumwerk, rezepte } from './spezialist.js';
import { formAus } from './wiederfinden.js';
const norm = (L) => { const s = L.reduce((a, b) => a + b, 0); return L.map((x) => x / s); };
/** Wer im Rat sitzt. annahme: was dieser Forscher für die Zukunft hält · weiss: worin sein Wissen sich von dem der anderen unterscheidet */
export const FORSCHER = {
  heute: { jahr: 2026, annahme: 'Es geht weiter wie bisher.', weiss: 'kennt alle achtzehn Geräte und hat gezählt, wie Dinge verbunden werden' },
  nah: { jahr: 2035, annahme: 'Nur eine Kleinigkeit ändert sich.', weiss: 'nimmt bekannte Geräte und tauscht genau ein Stück aus' },
  anders: { jahr: 2050, annahme: 'Was heute selten ist, wird üblich.', weiss: 'kehrt die Gewohnheiten beim Verbinden um' },
  tief: { jahr: 2100, annahme: 'Aus Geräten werden Teile von Geräten.', weiss: 'baut mit fertigen Verbindungen weiter, über mehrere Generationen' },
  fremd: { jahr: 2500, annahme: 'Ein Naturgesetz ist anders.', weiss: 'rechnet alles unter den fünf übrigen Gesetzen' },
  frueher: { jahr: 2020, annahme: 'Ich weiß es nicht.', weiss: 'kennt nur die ersten Geräte und hat keine Vorlieben' },
};
/**
 * Was der Rat hinterlässt: Grundwirkungen, Gewohnheiten, Gesetz und je Forscher ein Gewicht. Keine fertigen Lösungen, sondern eine Bauweise für Vermutungen.
 * S: Spezialist nach lerne() · wer: { name: Anteil }
 */
export function hinterlasse(S, wer, { fruehe = null } = {}) { const nT = S.T.length; return { grund: S.grund, gesetz: S.gesetz, sitte: S.sitte, wer: { ...wer }, fremdG: GESETZE.map(() => 1), fruehe: fruehe || S.grund.map((_, i) => i), nT }; }
/** Wie viel Platz braucht dieses Vermächtnis? Grundwirkungen als Formen, je Gewohnheit ein halbes Byte, Gesetz und Gewichte je ein Byte; dazu so viele fertige Funde, wie noch hineinpassen */
export const platz = (V) => V.grund.reduce((a, w) => a + byteForm(w), 0) + Math.ceil((V.sitte.art.length + V.sitte.aus.length + V.sitte.teil.length + 2 * V.nT) / 2) + 1 + Object.keys(V.wer).length;
/** Der Vorrat an Vermutungen für eine Aufgabe: liefert Formen, die nach der jetzigen Mischung wahrscheinlichste zuerst. Gebaut wird erst beim Abruf, und jeder Bau wird bezahlt */
export class Vermutungen {
  constructor(V, K) {
    this.V = V; this.T = V.grund.map((w) => alsTeil(ausKanon(w, 4))); this.R = rezepte(this.T); this.W = GESETZE.map((_, g) => null); const n = this.R.length, L = (this.L = []), W = V.wer; K.zahle(n * Object.keys(W).length, 'ordnen');
    const { sitte: P } = V, wert = (r, Q) => Q.art[r.art] * Q.aus[r.aus] * Q.teil[r.teil] * Q.paar[r.a * V.nT + r.b], je = {}; const verteile = (name, g, f) => { const x = this.R.map(f), s = x.reduce((a, b) => a + b, 0); if (s > 0) (je[name] ||= []).push([g, x.map((q) => q / s)]); };
    if (W.heute) verteile('heute', V.gesetz, (r) => wert(r, P)); if (W.nah) { const N = V.nachbar || new Map(); verteile('nah', V.gesetz, (r, i) => N.get(i) || 0); } if (W.anders) { const o = P.art.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i), art = [...P.art]; o.forEach((i, j) => { art[i] = P.art[o[o.length - 1 - j]]; }); verteile('anders', V.gesetz, (r) => wert(r, { ...P, art })); } if (W.fremd) for (let g = 0; g < GESETZE.length; g++) if (g !== V.gesetz) verteile('fremd', g, (r) => (KOPPLUNG[r.art] === 'neben' ? 0 : wert(r, P)));
    const GS = V.fremdG.reduce((a, x, g) => a + (g === V.gesetz ? 0 : x), 0), anteil = (name, g, X) => (name === 'fremd' ? V.fremdG[g] / GS : 1 / X.length); if (W.frueher) { const f = new Set(V.fruehe); verteile('frueher', V.gesetz, (r) => (f.has(r.a) && f.has(r.b) ? 1 : 0)); }
    const M = new Map(); for (const [name, X] of Object.entries(je)) for (const [g, x] of X) x.forEach((p, i) => { if (!p) return; const s = (KOPPLUNG[this.R[i].art] === 'neben' ? 0 : g) * n + i, e = M.get(s) || M.set(s, { i, r: this.R[i], g: KOPPLUNG[this.R[i].art] === 'neben' ? V.gesetz : g, p: 0, von: {} }).get(s); const q = W[name] * p * anteil(name, g, X); e.p += q; e.von[name] = (e.von[name] || 0) + q; });
    for (const e of M.values()) L.push(e); if (W.tief && V.funde?.length) { const F = V.funde.slice(0, 10); F.forEach((w, j) => { const B = alsTeil(ausKanon(w, 4)); if (B.f.length > 3 || B.n > 6) return; this.T.forEach((A, a) => { P.art.forEach((pa, art) => P.aus.forEach((po, aus) => P.teil.forEach((pt, teil) => { if (art === 0 && aus === 0) return; L.push({ drei: [A, B], a, w, art, aus, teil, g: V.gesetz, p: (W.tief * pa * po * pt) / (F.length * this.T.length), von: { tief: 1 } }); }))); }); }); K.zahle(F.length * this.T.length * 60, 'ordnen'); }
    L.sort((a, b) => b.p - a.p); K.zahle(L.length, 'ordnen'); this.nr = 0; this.gebaut = 0;
  }
  weiter(K) { for (; this.nr < this.L.length;) { const e = this.L[this.nr++], fest = !e.drei && this.R[e.i], T = e.drei ? null : (this.W[e.g] ||= new Traumwerk(this.T, e.g, this.R)), M = e.drei ? verbinde(e.drei[0], e.drei[1], KOPPLUNG[e.art], AUSGANG[e.aus], TEILUNG[e.teil], GESETZE[e.g], 4, K) : T.roh(e.i, K); this.gebaut++; if (!M || M.D.length < 2 || M.D.length > 12 || new Set(M.Y).size < 2) continue; return formAus(M, e.p, { art: 'zusammengesetzt', rez: e, was: fest || null }); } return null; }
}
/** Der Nachbar von 2035: Rezepte, die sich von einem beobachteten in genau einem Stück unterscheiden */
export function nachbarn(S) { const F = S.tafel[S.gesetz]?.F, R = rezepte(S.T), nr = new Map(R.map((r, i) => [`${r.a},${r.b},${r.art},${r.aus},${r.teil},${r.da},${r.db}`, i])), N = new Map(); if (!F) return N; for (const [w, n] of S.B) { const e = F.get(w); if (!e) continue; const g = e.rez.map((r) => S.wert(r, S.sitte)), s = g.reduce((a, b) => a + b, 0); e.rez.forEach((r, j) => { const q = (n * g[j]) / s; if (q < 0.02) return; const probe = (o) => { const z = { ...r, ...o }, i = nr.get(`${z.a},${z.b},${z.art},${z.aus},${z.teil},${z.da},${z.db}`); if (i !== undefined) N.set(i, (N.get(i) || 0) + q); }; for (let x = 0; x < KOPPLUNG.length; x++) if (x !== r.art) probe({ art: x }); for (let x = 0; x < AUSGANG.length; x++) if (x !== r.aus) probe({ aus: x }); for (let x = 0; x < TEILUNG.length; x++) if (x !== r.teil) probe({ teil: x }); for (let x = 0; x < S.T.length; x++) { if (x !== r.a) probe({ a: x, da: 0 }); if (x !== r.b) probe({ b: x, db: 0 }); } }); } S.K.zahle(N.size * 3 + S.B.size * 20, 'ordnen'); return N; }
/**
 * Nach einer gelösten Aufgabe: Welcher Forscher hatte das vorausgesehen? Sein Gewicht wächst, die anderen behalten einen Rest. Auch die Gewohnheiten und das Gesetz rücken nach.
 * belege: alle Rezepte, die genau diese Lösung ergeben, mit ihrem Gewicht. Sagt die Lösung nichts über das Gesetz (weil sie unter mehreren gleich ausfällt), ändert sich daran auch nichts
 */
export function lerneAusTreffer(V, belege, { rate = 0.6, rest = 0.02, schritt = 0.1 } = {}) {
  const s = belege.reduce((a, [, g]) => a + g, 0); if (!s) return; const von = {}, je = GESETZE.map(() => 0); for (const [e, g] of belege) { const w = Object.values(e.von).reduce((a, b) => a + b, 0) || 1; for (const n in e.von) von[n] = (von[n] || 0) + ((g / s) * e.von[n]) / w; je[e.g] += g / s; }
  for (const n in V.wer) V.wer[n] = Math.max(rest, (1 - rate) * V.wer[n] + rate * (von[n] || 0)); const S = Object.values(V.wer).reduce((a, b) => a + b, 0); for (const n in V.wer) V.wer[n] /= S;
  je.forEach((x, g) => { if (g !== V.gesetz) V.fremdG[g] = V.fremdG[g] * (1 - rate) + rate * 6 * x; });
  const P = V.sitte, nT = V.nT, zieh = (L, i, x) => { for (let j = 0; j < L.length; j++) L[j] *= 1 - schritt * x; L[i] += schritt * x; }; for (const [e, g] of belege) { const r = e.r; if (!r) continue; const x = g / s; zieh(P.art, r.art, x); zieh(P.aus, r.aus, x); zieh(P.teil, r.teil, x); zieh(P.paar, r.a * nT + r.b, x); }
}
export { norm };
