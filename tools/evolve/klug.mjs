// Sucht GENESIS klüger? Zwei Fassungen des Suchkerns, gleicher Anfang (der ausgelieferte Stand), gleicher Aufwand, frische Startzahlen,
// im echten Werkstattbetrieb mit Familie und Schulen. Gezählt wird, wie viel Gutes danach neu in den Sammlungen liegt.
//
//   node tools/evolve/klug.mjs <saaten von-bis> <aufwand> [bereiche]        z. B.  1-8 900
//
// Aufwand heißt: Messungen, und jede Geburt zählt den Teil einer Messung, den sie an Rechenzeit kostet (KOSTEN, geeicht mit
// Stoppuhr). So hängt das Ergebnis nicht davon ab, was der Rechner nebenher tut. ZUWACHS: Jedes Werk zählt 0 … 1 danach, wie weit es
// nach dem Schönheitssinn im besten Viertel aller Werke beider Fassungen liegt; davon ab geht, was schon am Anfang da war.
//
// Ergebnisse vom 25.12. (Mittel, 95 %-Bereich, gewonnene Paare):
//   Warteliste mit halb so vielen Geburten, fremder Partner, Neuland zählt für sich:
//     Kern wie ausgeliefert, gleich viel echte Prozessorzeit (1,5 s je Bereich, 501–506)  Zuwachs ×1.094 [1.056–1.133], 30 von 36
//     dasselbe für Land und Klang (601–612)                                               Zuwachs ×1.113 [1.015–1.220], 18 von 24; Boden hat kein Gehirn und bleibt, wie er war
//     noch ohne Schonfrist für junge Sammlungen: 1,5 s (301–306) ×1.092 [1.047–1.140], 26 von 36 · 5 s (401–404) ×1.110 [1.066–1.157], 21 von 24
//     ebenso, nach dem geeichten Aufwand gezählt (900 Messungen, 101–108)                 Zuwachs ×1.110 [1.084–1.137], 46 von 48
//     Die besten Werke werden dadurch nicht besser (×1.001), es werden mehr gute und verschiedenere (×1.20 verschiedene Werke).
// Einzeln, gegen die Warteliste allein (diese gegen vorher: alles Gute im Bestand ×1.072 [1.053–1.092], 21 von 23):
//   Neuland und fremder Partner                       ×1.050 [1.015–1.086] · mit anderer Startzahl ×1.074 [1.036–1.112]   übernommen
//   perfekte Vorhersage (gibt es nicht)               ×1.340 [1.285–1.397]   so viel wäre mit einem besseren Gehirn höchstens zu holen
// Geprüft und verworfen:
//   doppelt so viele Geburten ohne Warteliste         ×0.86 · halb so viele ohne Warteliste ×1.00 · eine Geburt je Messung ×0.85 · anderthalb ×0.93 · drei ×0.93
//   Enkel im Kopf (aus noch ungebauten Kindern weiterzüchten)          ×0.98 · jede Messung allen Nachbarschulen anbieten ×0.99
//   bester statt zufälliger Partner ×0.93 · guter und ähnlicher ×0.87 · Partner öfter aus Nachbarschulen ×0.98 · eine gemeinsame Liste je Schule ×0.99 (sie spart Speicher, darum gilt sie)
//   Hoffnung mit Unsicherheit (erwarteter Gewinn)     ×0.90 · Mutterglück nach dem Wert der Kinder ×0.96 · mehr Eigenschaften vom Vater ×1.02
//   die letzte Schicht des Gehirns laufend nachstellen: Vorhersage in 5 von 6 Bereichen schlechter (Fehler ×1.00 … ×1.04)
// Grenze: Eine Sammlung, die ganz von vorn beginnt, klettert noch, da zählt strenge Auslese mehr als Breite. Von Null an bringt der neue
// Kern dort nur ×0.82 [0.71–0.94] (260 Messungen, 24 Paare). Darum sucht jede Sammlung bis 2500 Messungen wie zuvor (JUNG in genesis.js);
// danach ist er von Null an gleichauf (×0.98 [0.95–1.02], 10 Paare). Der Gewinn oben gilt für die ausgelieferten Sammlungen, die nach jedem Start weiterwachsen.

import { Engine } from '../../app/src/evolve/engine.js';
import { Atelier } from '../../app/src/evolve/atelier.js';
import { Director } from '../../app/src/evolve/director.js';
import ANCESTORS from '../../app/src/evolve/ancestors.js';

/** Was eine Geburt samt Einschätzung kostet, in Messungen */
export const KOSTEN = { form: 0.135, koerper: 0.069, wesen: 0.115, bauwerk: 0.056, mensch: 0.088, gebilde: 0.052 };
Atelier.prototype._beginne = () => {}; Director.prototype.recheck = () => [];                    // hier nicht gebraucht, kostet nur Anlaufzeit
const anfang = (id) => ({ welt: ANCESTORS.welt, studio: { ...ANCESTORS.studio, dom: { [id]: ANCESTORS.studio.dom[id] } }, regel: ANCESTORS.regel, selbst: ANCESTORS.selbst });
/** Ein Lauf. stell(genesis) richtet jeden Suchkern der Familie ein. @returns {{ vorher: number[], nachher: number[], messungen: number }} Noten aller Werke */
export function lauf(id, saat, aufwand, stell) {
  const e = new Engine({ seed: saat * 131 + 17, stand: anfang(id) }), st = e.studio, d = st.dom[id], P = d.schools.map((s) => s.pop), G = [...new Set([e.g, ...e.director.fam.list.map((x) => x.g)])]; for (const g of G) stell(g); for (const s of d.schools) s.regrade();
  const noten = () => { const M = new Map(); for (const s of d.schools) for (const x of s.pop.list) { const v = st.sinn.werk(id, x, s.art); if (!(M.get(x.h) >= v)) M.set(x.h, v); } return [...M.values()]; }, vorher = noten(), summe = (L, k) => L.reduce((x, q) => x + q[k], 0), b0 = summe(G, 'births'), e0 = summe(P, 'evals'), kost = () => (summe(G, 'births') - b0) * KOSTEN[id] + (summe(P, 'evals') - e0) * (G[0].klug ? 1.012 : 1);
  let voll = false, r = 0; while (!voll) { let n = 0; for (const _ of st.work(id, aufwand * d.area.cost * 0.12)) { n++; if ((++r & 7) === 0 && kost() >= aufwand) { voll = true; break; } } if (!n) break; } for (const s of d.schools) s.regrade(); return { vorher, nachher: noten(), messungen: summe(P, 'evals') - e0, P, G };
}
/** Vergleicht zwei Läufe mit gemeinsamem Maßstab. @returns {number} Zuwachs von b gegen a */
export function zuwachs(a, b) { const J = [...a.nachher, ...b.nachher].sort((x, y) => x - y), at = (x) => J[Math.floor(J.length * x)], m0 = at(0.75), m1 = Math.max(0.15, (at(0.95) - at(0.6)) / 2.5), gut = (L) => L.reduce((s, v) => s + 1 / (1 + Math.exp(-(v - m0) / m1)), 0); return (gut(b.nachher) - gut(b.vorher)) / (gut(a.nachher) - gut(a.vorher)); }

if (process.argv[1]?.endsWith('klug.mjs')) {
  const [, , s = '1-4', n = '900', b] = process.argv, [von, bis] = s.split('-').map(Number), L = []; for (let saat = von; saat <= (bis || von); saat++) for (const id of b ? b.split(',') : Object.keys(KOSTEN)) { const x = lauf(id, saat, Number(n), (g) => { g.klug = false; }), y = lauf(id, saat, Number(n), (g) => { g.klug = true; }), q = zuwachs(x, y); L.push(Math.log(q)); console.log(String(saat).padStart(4), id.padEnd(8), `Zuwachs ×${q.toFixed(3)}, Messungen ${x.messungen} → ${y.messungen}`); }
  const m = L.reduce((x, y) => x + y, 0) / L.length, se = Math.sqrt(L.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, L.length - 1) / L.length); console.log(`neu gegen vorher: ×${Math.exp(m).toFixed(3)} [${Math.exp(m - 2 * se).toFixed(3)}–${Math.exp(m + 2 * se).toFixed(3)}], ${L.filter((x) => x > 0).length} von ${L.length} Paaren gewonnen`);
}
