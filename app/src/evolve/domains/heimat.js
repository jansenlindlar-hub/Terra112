// Bereich „heimat“: wo eine Art wächst. Ein kleines Programm sagt für Höhe, Neigung, Feuchte und Zufall, wie gern sie dort
// steht. Es entwickelt sich für eine Lücke: Belohnt wird Wuchs, wo noch wenig ist, bestraft Gedränge, wo schon viel steht.
import { makeSig, Machine, compile, parse, canon } from '../lang.js';
import { breed } from '../vary.js';

export const HEIMAT = makeSig({ name: 'heimat', in: [{ n: 'hoch', lo: -1, hi: 1 }, { n: 'steil', lo: 0, hi: 2 }, { n: 'feucht', lo: 0, hi: 1 }, { n: 'r', lo: 0, hi: 1 }], out: [{ n: 'da', lo: 0, hi: 1 }] });
export const heimatGerm = (hoch, steil) => `da = exp(-14 * (hoch - ${hoch.toFixed(3)}) * (hoch - ${hoch.toFixed(3)})) * sat(${(1.25 + steil).toFixed(2)} - steil) * (0.4 + 0.6 * r)`;

const vm = new Machine(), I = new Float64Array(4), O = new Float64Array(1);
/** Wie dicht stünde die Art an den Stichproben des Landes? spots: { n, h, s, f, r } */
export function occupy(p, spots, out) { vm.load(p); for (let i = 0; i < spots.n; i++) { I[0] = spots.h[i]; I[1] = spots.s[i]; I[2] = spots.f[i]; I[3] = spots.r[i]; vm.run(I, null, O); out[i] = O[0]; } return out; }

/** Entwickelt eine Heimat für die Lücke gap (Gewicht je Stichprobe, 1: leer und gesucht, 0: besetzt). */
export function settle(rnd, spots, gap, mut, lib, tries = 90) {
  let hs = 0, ss = 0, g = 1e-9; for (let i = 0; i < spots.n; i++) { hs += spots.h[i] * gap[i]; ss += spots.s[i] * gap[i]; g += gap[i]; }
  const a = new Float64Array(spots.n);
  const fit = (p) => { occupy(p, spots, a); let on = 0, off = 0, all = 0, q = 1e-9; for (let i = 0; i < spots.n; i++) { on += a[i] * gap[i]; off += a[i] * (1 - gap[i]); q += 1 - gap[i]; all += a[i]; } all /= spots.n; return on / g - 0.8 * (off / q) - (all < 0.03 ? 1 : 0) - Math.max(0, all - 0.5) - p.nodes.length * 0.004; };
  let best = canon(parse(heimatGerm(hs / g, ss / g), HEIMAT)), bf = fit(best), geno = best;
  for (let k = 0; k < tries; k++) { const c = breed(rnd, geno, mut, { lib, libList: lib?.list, max: 28 }), q = canon(c, lib); if (!q || q.hash === best.hash) continue; const f = fit(q); if (f >= bf) { bf = f; best = q; geno = c; } }
  return { prog: best, fit: bf };
}
/** (Höhe in Metern, Steigung als Höhe je Strecke, Feuchte 0…1, Zufall 0…1) → 0…1. Landarten stehen nie im Meer und umgekehrt. */
export function habitatJS(p, amp, meer = false) { const f = compile(p), I = new Float64Array(4), O = new Float64Array(1); return (h, slope, feucht, r) => { if (meer ? h > -0.5 : h <= 0) return 0; I[0] = h / amp; I[1] = slope; I[2] = feucht; I[3] = r; f(I, null, O); return O[0]; }; }
