// Vom Wunsch zum geprüften Ding: suchen, beruhigen, wachsen lassen, unabhängig nachprüfen, benennen. Dieselbe Werkbank arbeitet im Spiel, im Labor, in der Nachtschicht und in den Versuchen am Computer.
import { Erfinder } from './erfinder.js';
import { baue, nachgeprueft, pruefe } from './pruefer.js';
export { nachgeprueft };
import { benenne } from './namen.js';
import { harmonie } from './harmonie.js';
/** Mitte über den Ursprung, Fuß auf den Boden */
export function zurechtruecken(L) { const D = baue(L); if (!D) return L; const x = (D.lo[0] + D.hi[0]) / 2, z = (D.lo[2] + D.hi[2]) / 2, y = D.wurzel ? 0 : D.lo[1]; return L.map((t) => ({ ...t, p: [t.p[0] - x, t.p[1] - y, t.p[2] - z] })); }
export class Werkbank {
  constructor({ traeger, hol, erfahrung = null, saat = 1, lernt = true, vergeben = () => false }) { this.X = new Erfinder({ traeger, hol, erfahrung, saat, lernt }); this.vergeben = vergeben; }
  /** @returns { gut, name, g, Z, L, her, versuche, mass, kg, grund } */
  erfinde(Z, { budget = 220, grenzen = { teile: 60, kg: 1200 }, schmuck = true, beiVersuch = null } = {}) {
    const X = this.X; let v = 0, letzt = null; for (let anlauf = 0; anlauf < 3 && v < budget; anlauf++) {
      let r = X.suche(Z, { budget: budget - v, grenzen, beiVersuch }); v += r.versuche; if (!r.gut) { letzt = r; break; } r = X.glaette(r, Z, { budget: 50, grenzen }); let L = r.L; if (schmuck) L = X.schmuecke(r, Z, { grenzen: { ...grenzen, teile: (grenzen.teile || 60) + 25, kg: (grenzen.kg || 1200) * 1.4 } }).L; let n = nachgeprueft(L, Z); if (!n.gut && L !== r.L) { L = r.L; n = nachgeprueft(L, Z); } if (!n.gut) { letzt = { gut: false, L, grund: `Fiel bei der zweiten Prüfung durch: ${n.grund}`, P: n }; continue; }
      L = harmonie(zurechtruecken(L), Math.floor(X.r() * 1000)); for (const q of r.E.St) { const m = `${q.T.k}/${q.T.z}`; for (const [k, x] of X.muede) X.muede.set(k, x * 0.97); X.muede.set(m, (X.muede.get(m) || 0) + 1); } const P = pruefe(L, Z), D = baue(L), mass = [0, 1, 2].map((k) => D.hi[k] - D.lo[k]), N = benenne(Z, mass, L, this.vergeben), her = r.E.St.map((q) => ({ z: q.z, k: q.T.k, eigen: q.T.eigen || undefined })); return { gut: true, ...N, Z, L, her, versuche: v, mass, kg: P.kg, E: r.E };
    } return { gut: false, Z, versuche: v, grund: letzt?.grund || letzt?.P?.grund || 'Nicht gefunden', L: letzt?.L };
  }
  /** Was sie gebaut hat, wird selbst zum Kern für das nächste Ding: Die eigene Erfindung wächst in die Bibliothek */
  behalte(E, id) { for (const [z, w] of E.Z) { const T = { id: `${id}/${z}`, k: id, s: 1, z, w: w || 1, L: E.L, kern: E.L.map((_, i) => i), voll: E.L.length, eigen: 1, n: 1 }; this.X.nimm(T); } }
}
