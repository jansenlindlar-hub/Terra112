// Eine leere Lernerin von GENESIS IV in derselben fremden Welt wie die beiden anderen im Weltenbaum. Sie bringt eine Lernart und einen kleinen Baukasten mit, keine Lösungen: Der Baukasten nennt nur Rollen,
// welche Taste welche Rolle spielt, muss sie hier selbst herausfinden. Wird erst geladen, wenn jemand sie leben lässt.

import { Netz } from '../../../kern/drei/netz.js';
import { PREIS } from '../../../kern/drei/welt.js';
import { MW } from '../../../kern/vier/merkwerk.js';
import { Lerner4 } from '../../../kern/vier/lerner.js';
import { stromText } from '../../../kern/vier/strom.js';
import { Welt4 } from '../../../kern/vier/welt.js';
import { merkerText } from '../../../kern/drei/merker.js';

/** G: { P, L, stuecke } · W: die Welt (tafelwelt) · d: ihre Beschreibung mit den Prüffragen */
export function lebeHier4(G, W, d, { saat = 1, topf = 240 } = {}) {
  const R = [], V = [], t0 = performance.now(), N = new Netz({ arten: { vier: Welt4 }, haken: { beiPunkt(w) { const r = [0, 0, 0]; for (const x of d.aufgaben) { const o = w.lerner.antworte(x.f).o; r[o < 0 ? 2 : o === x.o ? 0 : 1]++; } R.push(r); }, vorTat(w, D) { if (w.mutter === null) w.jetzt = { p: Array.from(D.L[0].p), o: [], T: w.lerner.T }; }, beiSchritt(w, a, o) { if (w.mutter === null && w.jetzt) w.jetzt.o.push([a, o]); }, nachPlan(w) { if (w.mutter === null && w.jetzt) { V.push(w.jetzt); w.jetzt = null; } } } });
  const l = new Lerner4(W.k, W.q, { saat: saat * 101 + 1, L: G.L, arbeit: N.uhr }); l.stuecke = G.stuecke; const w = N.neueWelt({ fremd: 'vier', umg: W, P: G.P, L: l.L, lerner: l, saat: saat * 101 + 1, topf: topf * PREIS, punkte: [1 / 8, 1 / 2, 1].map((p) => p * topf * PREIS) }); while (N.laufe());
  const e = w.lerner.E[0], T = [...Array(W.k).keys()].map((i) => `Taste ${i + 1}`), Z = [...Array(W.q).keys()].map((i) => `Licht ${i + 1}`), womit = [...e.m].map((i) => { const f = w.lerner.formen[i]; return f.art === MW ? (f.von?.x ? stromText(f.von.x, T, Z) : `eine eigene Zustandstafel mit ${f.n} Lagen`) : merkerText(f, W.k, T, Z); }); return { punkte: R, versuche: V, echt: w.echt, womit, ausnahmen: e.fehler, ms: performance.now() - t0 };
}
