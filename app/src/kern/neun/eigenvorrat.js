// Ihr eigener Vorrat an Bausteinen. Jeder stammt aus einer Aufgabe, die sie selbst gelöst hat: die kleinste Erinnerung, die ihr dort gefehlt hatte (zerfall.js). Gespeichert wird er ohne Namen, nur als Rollen, dazu die Häufigkeit.
// In einer neuen Welt probiert sie die Rollen an den dortigen Zeichen aus, zuerst, was ihr am häufigsten begegnet ist.
import { rollen } from './zerfall.js';
/** Baustein → Art ohne Namen: Wirkung der meisten Zeichen und die abweichenden Wirkungen */
export function artVon(D) { const R = rollen(D), rest = R.reduce((x, y) => (y.x.length > x.x.length || (y.x.length === x.x.length && y.neutral && !x.neutral) ? y : x)); return { n: D.length, rest: rest.f, f: R.filter((r) => r !== rest).flatMap((r) => r.x.map(() => r.f)).map((f) => f.join()).sort().map((s) => s.split(',').map(Number)) }; }
export class Eigenvorrat {
  constructor(d = {}) { this.d = d; }
  lerne(D, g = 1) { const w = JSON.stringify(artVon(D)); this.d[w] = (this.d[w] || 0) + g; return this; }
  get arten() { return Object.entries(this.d).sort((a, b) => b[1] - a[1]).map(([w, g]) => ({ ...JSON.parse(w), g })); }
  /** Alle Besetzungen für k Zeichen, nach Erfahrung je Besetzung geordnet. Doppelte (gleiche Tabelle) nur einmal */
  besetze(k, hoechstens = 400) { const O = []; let ges = 0; for (const t of this.arten) ges += t.g; for (const t of this.arten) { const m = t.f.length; if (m > k) continue; const B = [], geh = (P, i) => { if (B.length > 200) return; if (i === m) { B.push([...P]); return; } for (let x = 0; x < k; x++) { if (P.includes(x)) continue; if (i && t.f[i].join() === t.f[i - 1].join() && x < P[i - 1]) continue; P.push(x); geh(P, i + 1); P.pop(); } }; geh([], 0); for (const P of B) { const zu = new Array(k).fill(t.rest); P.forEach((x, i) => { zu[x] = t.f[i]; }); O.push([t.g / ges / B.length, Array.from({ length: t.n }, (_, s) => zu.map((f) => f[s]))]); } } const da = new Set(), L = []; for (const [g, D] of O.sort((a, b) => b[0] - a[0])) { const w = JSON.stringify(D); if (da.has(w)) continue; da.add(w); L.push({ t: 'eigen', D, g }); if (L.length >= hoechstens) break; } return L; }
  get bytes() { return this.arten.reduce((a, t) => a + 2 + Math.ceil(((t.f.length + 1) * t.n * Math.max(1, Math.ceil(Math.log2(t.n)))) / 8), 0); }
}
