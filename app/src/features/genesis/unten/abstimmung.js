// Fragt man den Rat der Familie um Platz für die Verworfenen, wird nicht gewürfelt: Jeder stimmt mit dem Willen ab, der sich
// in ihm entwickelt hat – demselben kleinen Programm, mit dem er sonst über neue Arten und Orte entscheidet (evolve/rat.js).

import { Machine, canon, parse } from '../../../evolve/lang.js';
import { WILLE, gewicht, willeSeed } from '../../../evolve/rat.js';

/** @returns {{ L: [{ id, name, ja, w }] }} jede Stimme, das Oberhaupt zuletzt */
export function stimme(snap, familie, U) {
  const j = familie?.toJSON ? familie.toJSON() : familie, M = new Machine(), I = new Float64Array(9), O = new Float64Array(1), L = []; for (const g of (Array.isArray(j?.list) ? j.list : []).slice(0, 7)) { let p; try { p = canon(parse(String(g.wille), WILLE)); } catch { p = null; } p ||= willeSeed((g.id || 1) - 1); I[0] = Math.max(-3, Math.min(3, (U.gut + Math.max(0, U.nah)) * 1.6 - 0.2 * U.zorn)); I[1] = g.neigung === 1 ? 0.9 : g.neigung === 2 ? 0.2 : -0.35; I[2] = 1.8; I[3] = 0.9; I[4] = 0.6; I[5] = 0; I[6] = Math.max(-1, Math.min(1, U.gut)); I[7] = 0; I[8] = ((g.id * 37) % 100) / 100; M.load(p); M.run(I, null, O); L.push({ id: g.id | 0, name: String(g.name || '').slice(0, 24), ja: O[0] > 0, w: gewicht(g) }); } if (!L.length) return null; L.push(L.shift()); return { L };
}
