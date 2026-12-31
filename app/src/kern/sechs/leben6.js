// Ein ganzes Leben im Programm: 220 bezahlte Beobachtungen an einem unbekannten Gerät, danach Prüffragen. Läuft ohne Speicher und ohne Netz, im Browser wie in Node.
import { Netz } from '../drei/netz.js';
import { PREIS } from '../drei/welt.js';
import { Kasse } from '../fuenf/welt.js';
import { Ruheplan } from '../fuenf/ruheplan.js';
import { Satzkunde } from '../fuenf/satzkunde.js';
import { methode } from '../fuenf/methode.js';
import { Erfahrung } from './erfahrung.js';
import { Lerner6, Welt6 } from './lerner6.js';
export const AUSSEN = 220, PUNKTE = [1 / 8, 1 / 2, 1];
export const METHODEN = [methode('pass 0', 'kuerzer 0'), methode('pass 0', 'kuerzer 0', 'pass 1', 'unten 1', 'klettern 2', 'kuerzer 1'), methode('pass 0', 'kuerzer 0', 'pass 1', 'unten 1', 'klettern 2', 'kuerzer 1', 'umbau 1', 'klettern 2', 'beweis 0', 'glut 1', 'klettern 2', 'farbe 1', 'klettern 2')];
/** Die leichte Fassung für das Gerät in der Hand: F aus packs/kern/genesis6.json, erbe: alles, was sie über Generationen gelernt hat */
export function fassung(F, erbe, { X = null, schreiben = 6 } = {}) { const S = F.satzkunde ? Satzkunde.aus(F.satzkunde) : null, w = erbe?.wahl; return { P: F.P, L: { ...F.L }, budget: F.budget, spaet: F.spaet, vorsorge: F.vorsorge, pflicht: F.pflicht, satzkunde: S, bibliothek: null, plan: (saat) => new Ruheplan({ ruhe: F.ruhe, saat, methoden: METHODEN }), schreibt: { X: X || new Erfahrung({ modus: 'D', daten: erbe }), budget: schreiben, ...(w ? { wahl: { kappa: w.kappa, wandern: w.wandern, rand: w.rand, viele: w.viele } } : {}) } }; }
/** @returns {{ P: [[r|f|o je Frage, Gewicht, bei Antwortpflicht]], lerner, ms, log: { k, q, A, O, F } }} */
export function lebe(G, W, Q, { saat = 1, topf = AUSSEN, punkte = PUNKTE, beiPunkt = null } = {}) {
  const P = [], t0 = performance.now(), H = { beiPunkt: (w, i) => { const u = w.netz.uhr, n0 = u.n; let s = '', z = ''; const g = []; for (const x of Q) { const y = w.lerner.antworte(x.f), b = y.b ?? y.o; s += y.o < 0 ? 'o' : y.o === x.o ? 'r' : 'f'; z += b === x.o ? 'r' : 'f'; g.push(Math.round(100 * (y.p || 0))); } P.push([s, g, z]); w.unten += u.n - n0; beiPunkt?.(w, i); } };
  const N = new Netz({ arten: { fuenf: Welt6 }, haken: H }), s = saat * 101 + 1, kasse = new Kasse({ budget: G.budget * PREIS, pflicht: (G.pflicht ?? 0) * PREIS, hoechst: G.hoechst ?? 1, spaet: G.spaet ?? 1, vorsorge: G.vorsorge ?? false });
  const lerner = new Lerner6(W.k, W.q, { saat: s, L: G.L, arbeit: N.uhr, plan: G.plan(s), kasse, bibliothek: G.bibliothek, satzkunde: G.satzkunde, schreibt: G.schreibt }), w = N.neueWelt({ fremd: 'fuenf', umg: W, P: G.P, L: lerner.L, lerner, saat: s, topf: topf * PREIS, punkte: punkte.map((p) => p * topf * PREIS), kasse });
  while (N.laufe()); const T = lerner.T; return { P, lerner, w, ms: performance.now() - t0, log: { k: W.k, q: W.q, A: [...lerner.A.subarray(0, T)], O: [...lerner.O.subarray(0, T)], F: [...lerner.F.subarray(0, T)] } };
}
const zahl = (s, c) => { let n = 0; for (const x of s) if (x === c) n++; return n; };
/** Richtig, falsch, offen in Prozent über die drei Zeitpunkte, dazu der Stand am Ende */
export const note = (P) => { const n = P[0][0].length, m = (c) => (100 * P.reduce((a, p) => a + zahl(p[0], c), 0)) / P.length / n; return { r: m('r'), f: m('f'), o: m('o'), ende: (100 * zahl(P.at(-1)[0], 'r')) / n }; };
