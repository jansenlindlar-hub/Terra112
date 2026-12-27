// Übungswelten für das Lernen des Lernens: Jede ist ein kurzes Leben, eine Folge von Aufgaben und danach fremde Aufgaben derselben Welt.
import { folge, KREUZ_ENTWICKLUNG, LERN, NEU_ENTWICKLUNG } from './aufgaben.mjs';
import { pruefe } from './pruefer.mjs';
import { Genesis } from '../../app/src/kern/genesis.js';
import { zufall } from '../../app/src/kern/sprache.js';

/** @returns {{ lern, test }} Aufgaben zum Üben und zum Messen. Welt für Welt andere Familien */
export function welt(saat, { n = 60, t = 40 } = {}) { const r = zufall(saat * 7919 + 13), F = Object.keys(LERN).sort(() => r() - 0.5).slice(0, 7), fam = Object.fromEntries(F.map((f) => [f, LERN[f]])); return { saat, lern: folge(fam, n, saat * 31 + 1, {}), uebung: [...folge(fam, 14, saat * 31 + 5, {}), ...folge(KREUZ_ENTWICKLUNG, 14, saat * 31 + 6, {})].map((q) => ({ a: q.aufgabe, pruef: q.verborgen })), test: [...folge(fam, Math.round(t * 0.35), saat * 31 + 2, {}), ...folge(KREUZ_ENTWICKLUNG, Math.round(t * 0.45), saat * 31 + 3, {}), ...folge(NEU_ENTWICKLUNG, Math.round(t * 0.2), saat * 31 + 4, {})] }; }
/**
 * Lernertrag einer Methode in einer Welt: Wie viel kann sie nach der Hälfte und am Ende, und was hat das gekostet?
 * Jede fremde Aufgabe zählt 1, wenn die Lösung besteht, dazu bis zu 0,3 für gesparte Schritte; falsche Antworten kosten 0,3
 */
export function ertrag(methode, w, { budget = 2e6, zurueck = false } = {}) {
  const G = new Genesis({ methode, budget, saat: w.saat }), P = []; G.fremde = w.uebung; const wert = (o) => (o.richtig + 0.3 * (o.n - o.schritte / budget) - 0.3 * o.falsch) / o.n; w.lern.forEach((q, i) => { G.lerne(q.aufgabe, q.id); if (i + 1 === w.lern.length >> 1 || i + 1 === w.lern.length) P.push(pruefe(G, w.test)); });
  const kosten = (G.zaehler.lernen + G.zaehler.pflege) / (budget * w.lern.length), y = 0.4 * wert(P[0]) + 0.6 * wert(P[1]) - 0.06 * kosten; return zurueck ? { y, P, kosten, G } : y;
}
