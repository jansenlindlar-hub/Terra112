// Der erste abweichende Augenblick: derselbe Weg mit zwei Regeln, angehalten dort, wo sie zum ersten Mal Verschiedenes tun.
//
// Alles hier wird gerechnet, nichts ist aufgezeichnet. Ab dem Augenblick lässt sich eine Kopie anders weiterführen: ohne die Erinnerung, die bis dahin entstanden ist, oder mit genau dieser
// einen Entscheidung vertauscht. Bis dahin sind alle Kopien Schritt für Schritt gleich.

import { baueMerkregel } from '../../../kern/einsatz.js';
import { DT, Gang, STROEME, mitRegel } from './nachspiel.js';
import { Werkbank } from './werkbank.js';

/** 0 wartet · 1 wird gerechnet · 2 ist fertig und wartet im Verborgenen · 3 steht fein da */
const lage = (G) => G.R.map((q) => (q.nah ? (q.zeigt ? 3 : 2) : q.wnah ? 1 : 0)), regel = (e) => mitRegel(e ? baueMerkregel(e) : null);
/** Läuft bis zum Augenblick i (nicht einschließlich) */
export function bisHier(o, e, i) { const G = new Gang(o, regel(e)); while (G.i < i && G.schritt()); return G; }
/** Wo tun a und b zum ersten Mal Verschiedenes? @returns {{ i, haeuser: [{ i, was, a, b, sieht, merktA, merktB }] } | null} */
export function ersterUnterschied(o, a, b) {
  const A = new Gang(o, regel(a)), B = new Gang(o, regel(b)); while (A.i < o.P.length) { const i = A.i, vorA = A.Z.map((z) => (z === null ? null : JSON.parse(JSON.stringify(z)))), vorB = B.Z.map((z) => (z === null ? null : JSON.parse(JSON.stringify(z)))); if (!A.schritt()) break; B.schritt(); const x = lage(A), y = lage(B); if (x.some((v, j) => v !== y[j])) { const P = o.P[i], da = o.B.map((h) => [A.sicht(h, P), h]).sort((p, q) => p[0].d - q[0].d), rang = new Map(da.map(([, h], n) => [h.i, n + 1])), S = new Map(da.map(([s, h]) => [h.i, s])); return { i, zeit: i * DT, haeuser: o.B.map((h, j) => j).filter((j) => x[j] !== y[j]).map((j) => ({ i: j, was: o.B[j].was, a: x[j], b: y[j], sieht: { Rang: rang.get(j), Abstand: S.get(j).d, Winkel: S.get(j).winkel, 'sichtbare Fläche': S.get(j).flaeche, imBild: S.get(j).imBild }, merktA: vorA[j], merktB: vorB[j] })) }; } } return null;
}
/**
 * Führt b ab dem Augenblick i anders weiter. art: 'ohne Erinnerung' (alles bis dahin Gemerkte ist fort) · 'vertauscht' (in diesem einen Augenblick entscheidet a)
 * @returns {Gang} steht am Augenblick i + 1 und kann weiterlaufen
 */
export function anders(o, a, b, i, art) { const G = bisHier(o, b, i); if (art === 'ohne Erinnerung') { if (G.merker) G.Z = G.Z.map(() => G.merker.neu()); G.schritt(); } else { const alt = { platz: G.platz, wert: G.wert, voraus: G.voraus, halten: G.halten }, n = regel(a), Z = bisHier(o, a, i).Z; const eigen = G.Z; Object.assign(G, { platz: n.platz || 0, wert: n.wert || null, voraus: n.voraus || null, halten: n.halten || null }); if (n.merker) G.Z = Z; const m = G.merker; G.merker = n.merker || null; G.schritt(); Object.assign(G, alt); G.merker = m; G.Z = eigen; if (m && i % 5 === 0) { const P = o.P[i], da = o.B.map((h) => [G.sicht(h, P), h]).sort((p, q) => p[0].d - q[0].d); da.forEach(([s, h], r) => m.nimm(G.Z[h.i], [r + 1, s.d, s.winkel, s.flaeche])); } } return G; }
/** Störung bis hierher, 1 = so viel wie der ganze Weg ohne jede Regel */
export const stoerung = (ohne, G) => Werkbank.stoerung({ ohne }, G.zahl);
/** Verlauf der Störung für die kleine Kurve */
export function verlauf(G, ohne, je = 10) { const L = []; while (G.schritt()) if (G.i % je === 0) L.push([G.i, stoerung(ohne, G)]); L.push([G.i, stoerung(ohne, G)]); return L; }
export const NAMEN = STROEME;
