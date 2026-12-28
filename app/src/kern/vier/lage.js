// Die Lage im Augenblick einer Entscheidung, wie in ../drei/lage.js. Dazu zwei Versuche, die sich nicht aus Rollen zusammensetzen lassen, sondern im Kopf gesucht werden:
//
//   S   der kürzeste Versuch, an dessen Ende zwei noch mögliche Erklärungen Verschiedenes erwarten
//   U   der kürzeste Weg zu etwas, das die beste Erklärung noch nicht weiß und das eine Frage dieser Welt braucht
//
// Beide gibt es von hier aus und, mit F davor, von einem frischen Anfang aus. Ein Verfahren darf sie benutzen wie jedes andere Muster.

import { Lage } from '../drei/lage.js';
import { IMMER } from '../drei/merker.js';
import { MW } from './merkwerk.js';
import { besetzeFrage, guete } from './pruefung.js';
import { trennweg, wegeInsUnbekannte } from './wege.js';

export class Lage4 extends Lage {
  /** Rollen aus einem Merkwerk: Welche Tat treibt es an, welche nimmt zurück? */
  _posten(d, g, quelle) { if (this.l.art[d] !== MW) return super._posten(d, g, quelle); const t = this.l.formen[d].trieb; return { d, g, quelle, Z: t.Z, R: t.R, m: t.m }; }
  /** Prüffragen, die mit den Stücken der besten Erklärungen hierher gereist sind und in dieser Welt noch nicht gestellt wurden. @returns [{ p, g, fr: [Stück, Nummer der Frage] }] */
  prueffragen(hoechst = 6) {
    const { l, k } = this, L = [], schon = (l.erfragt ||= []); if (!l.stuecke) return L; for (let i = 0; i < Math.min(3, this.nE); i++) { const g = l.gewicht(i); if (g < 0.15) break; for (const d of l.E[i].m) { if (l.art[d] !== MW) continue; const x = l.werke.find((y) => y.i === d); if (!x || x.quelle !== 'bau' || !x.T) continue; const st = l.stuecke.find((y) => y.nr === x.nr); if (!st?.fragen?.length) continue; st.fragen.forEach((f, j) => { for (const p of besetzeFrage(f.m, x.T, k)) { const n = p.join(); if (schon.includes(n) || L.some((y) => y.n === n)) continue; L.push({ p, n, g: g * guete(f), fr: [x.nr, f.nr ?? j] }); } }); } }
    l.uhr.n += 40 + L.length * 12; return L.sort((a, b) => b.g - a.g).slice(0, hoechst);
  }
  plaene(M, viele = 30) {
    const i = M.findIndex((x) => x[0] === 'S' || x[0] === 'U'); if (i < 0) return super.plaene(M, viele); const frisch = i > 0 && M[0][0] === 'F', { l, k } = this, A = [], da = new Set(), E = l.E, nimm = (p, s) => { const v = frisch ? [k, ...p] : p; if (v.length > 24) return; const n = v.join(); if (!da.has(n)) { da.add(n); A.push({ p: v, s }); } };
    if (M[i][0] === 'S') { const n = Math.min(this.nE, 7); for (let j = 1; j < n; j++) { const p = trennweg(l, E[0], E[j], { frisch }); if (p) nimm(p, null); } for (let j = 2; j < Math.min(n, 4); j++) { const p = trennweg(l, E[1], E[j], { frisch }); if (p) nimm(p, null); } }
    else { const B = this.bedarf(); for (const x of wegeInsUnbekannte(l, E[0], (f) => B.get(f) || 0, { frisch })) nimm(x.p, null); } return A;
  }
}
export { IMMER };
