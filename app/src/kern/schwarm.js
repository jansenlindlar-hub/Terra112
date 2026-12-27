// Der Schwarm: mehrere Arten zu suchen an einer Aufgabe, zusammen nie teurer als eine allein.
//
//   einzeln      eine Suche mit dem ganzen Budget
//   getrennt     vier verschiedene mit je einem Viertel, ohne ein Wort zueinander
//   zusammen     dieselben vier; zur Halbzeit und am Ende hält jede ihre Reste an die Lücken der anderen. Was die eine nicht zu Ende denken
//                konnte, hat die andere vielleicht schon ausgerechnet
//
// Reden kostet: jeder ausgetauschte Fingerabdruck einen Schritt beim Senden und einen beim Vergleichen, alles aus demselben Budget.

import { OPS, Raum } from './sprache.js';
import { Suche } from './suche.js';

/** Vier Temperamente. seltene: Schritte, die dieser Kopie noch nie geholfen haben, kosten mehr */
export function temperamente(G) {
  const n = Math.max(1, G.zaehler.geloest), selten = Object.fromEntries(Object.keys(OPS).filter((o) => (G.erfolg[o] || 0) / n < 0.04).map((o) => [o, 2])), zahlen = Object.fromEntries(Object.keys(OPS).filter((o) => OPS[o].sigs.every((s) => s.a === 'z' || s.a === 'b')).map((o) => [o, 1])), reihen = Object.fromEntries(['durch', 'mal', 'rest', 'ganz', 'laenge', 'und', 'oder', 'gleich'].map((o) => [o, 2]));
  return [{ name: 'gründlich', gewichte: null, zuege: [['vor', 3], ['rueck', 1, 3], ['vor', 60]] }, { name: 'aus Erfahrung', gewichte: selten, zuege: [['vor', 3], ['rueck', 1, 3], ['vor', 60]] }, { name: 'vom Ziel her', gewichte: null, zuege: [['vor', 3], ['rueck', 2, 3], ['teilen', 24], ['vor', 60]] }, { name: 'erst ordnen', gewichte: { ...reihen, ...zahlen, durch: 2, mal: 2, rest: 2 }, zuege: [['vor', 4], ['rueck', 1, 4], ['vor', 60]] }];
}
const baue = (G, a, t, budget, raum) => new Suche({ k: a.beispiele.length, ein: a.typen.map((typ, i) => ({ typ, werte: a.beispiele.map((b) => b.ein[i]) })), aus: { typ: a.aus, werte: a.beispiele.map((b) => b.aus) }, W: G.W, aktiv: G.spielt(), budget, gewichte: t.gewichte, gesetze: G.gesetze, raum });
const laufe = (S, t, bis) => { const voll = S.budget; S.budget = Math.min(voll, bis); while (t.i < t.zuege.length && !S.loesung && !S.fertig) { const z = t.zuege[t.i]; const fertig = z[0] === 'vor' ? S.vorwaerts(z[1]) : z[0] === 'rueck' ? S.rueckwaerts({ tiefe: z[1], bis: z[2] }) : S.teile({ k: z[1] }); if (!fertig && !S.loesung) break; t.i++; } if (!S.loesung) S.budget = voll; };

/** @returns {{ ausdruck, schritte, wer, gemeinsam: boolean, gerede: Schritte für den Austausch }} */
export function loeseImSchwarm(G, a, { budget = 4e6, art = 'zusammen' } = {}) {
  const T = temperamente(G).map((t) => ({ ...t, i: 0 })); if (art === 'einzeln') { const t = T[0], S = baue(G, a, { ...t, zuege: null }, budget); t.zuege = [['vor', 3], ['rueck', 1, 3], ['vor', 4], ['teilen', 24], ['vor', 60]]; S.blaetter(); laufe(S, t, budget); return { ausdruck: S.loesung?.t || null, schritte: Math.min(budget, S.Q.n), wer: t.name, gemeinsam: false, gerede: 0 }; }
  const raum = new Raum(a.beispiele.length), je = budget / T.length, L = T.map((t) => { const S = baue(G, a, t, je, raum); S.blaetter(); return S; }); let gerede = 0; const summe = () => L.reduce((s, S) => s + Math.min(je, S.Q.n), 0) + gerede, fertig = () => L.findIndex((S) => S.loesung);
  const ende = (i, mehr = {}) => ({ ausdruck: i >= 0 ? L[i].loesung.t : null, schritte: Math.min(budget, summe()), wer: i >= 0 ? T[i].name : null, gemeinsam: false, gerede, ...mehr });
  if (art === 'getrennt') { for (const [i, S] of L.entries()) { laufe(S, T[i], je); if (S.loesung) return ende(i); } return ende(-1); }
  const teil = [0.42, 0.9], stand = L.map(() => 0); for (const f of teil) {
    for (const [i, S] of L.entries()) { laufe(S, T[i], je * f); if (S.loesung) return ende(i); }
    // Austausch: neue Reste der einen gegen die Lücken der anderen
    for (const [j, B] of L.entries()) { const neu = B.E.length - stand[j]; gerede += neu; for (const [i, A] of L.entries()) { if (i === j || !A.G) continue; gerede += neu; for (let q = stand[j]; q < B.E.length; q++) { const e = B.E[q], g = A.T2.hole(e.key); if (g < 0) continue; const alt = A.funde.length; A._schliesse(A.G[g], { ...e, t: B.term(e), op: null }); if (A.funde.length > alt) { const t = A.funde.at(-1).t; return { ausdruck: t, schritte: Math.min(budget, summe()), wer: `${T[i].name} + ${T[j].name}`, gemeinsam: true, gerede }; } } } stand[j] = B.E.length; } if (summe() > budget) return ende(-1);
  } return ende(fertig());
}
