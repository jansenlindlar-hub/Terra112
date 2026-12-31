// Wo kann ein Steg stehen? Vorn trockenes Land auf Höhe der Bohlen, dahinter überall tiefer, niemand im Weg.
import { FELD } from './hofbau.js';
/**
 * @param {object} S spiel  @param {object} o { b, h: Felder, um: {x, z}, weit: [von, bis], frei: [{x, z, r}], gut?: (o) → Zuschlag oder Infinity, aus?: so weit hinaus muss es tief sein }
 * @returns {{ x, z, d, y } | null} Mitte des Stegs, Drehung, Höhe
 */
export function uferplatz(S, { b, h: hoch, um, weit = [10, 120], frei = [], gut = null, aus = 0, n = 2200 }) {
  const p = S.place, sea = p.snap.land.sea || 0, h = (x, z) => p.h(x, z), H = hoch * FELD, B = b * FELD, L = S.bauh.s.L.filter((q) => q.w === S.bauh._welt()); let best = null, bw = 1e9;
  for (let i = 0; i < n; i++) { const a = i * 2.39996, q = weit[0] + (weit[1] - weit[0]) * Math.sqrt(i / n), x = um.x + Math.sin(a) * q, z = um.z + Math.cos(a) * q, y = h(x, z); if (y < sea + 0.7 || y > sea + 1.9) continue; for (let k = 0; k < 16; k++) { const w = (k * Math.PI) / 8, s = Math.sin(w), c = Math.cos(w); if (h(x + s * 6, z + c * 6) > y - 0.4 || h(x + s * H, z + c * H) > sea - 0.5 || (aus && h(x + s * (H + aus), z + c * (H + aus)) > sea - 1)) continue; let ok = true, r = 0; for (let v = 2.2; v <= H && ok; v += 2.2) for (const u of [-B / 2, 0, B / 2]) if (h(x + s * v + c * u, z + c * v - s * u) > y - 0.14) { ok = false; break; } if (!ok) continue; for (const [u, v] of [[-1, -1], [1, -1], [0, -2.5], [-2, -3], [2, -3]]) r = Math.max(r, Math.abs(h(x + s * v + c * u, z + c * v - s * u) - y)); if (r > 0.75) continue; const mx = x + s * (H / 2), mz = z + c * (H / 2), rr = Math.hypot(H, B) / 2; if (L.some((o) => Math.hypot(o.x - mx, o.z - mz) < (o.was === 'pruefhof' ? 19 : o.R) + rr + 1 || Math.hypot(o.x - x, o.z - z) < (o.was === 'pruefhof' ? 19 : o.R) + 3) || frei.some((o) => Math.hypot(o.x - mx, o.z - mz) < o.r + rr)) continue; const O = { x: mx, z: mz, d: w, y }, g = q + 26 * r + (gut ? gut(O) : 0); if (g < bw) { bw = g; best = O; } } }
  return best;
}
