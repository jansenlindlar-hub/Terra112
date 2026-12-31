// Eigene Begriffe: Aus Maschinen, die GENESIS in ihren Leben selbst gefunden hat, werden Wörter mit freien Stellen, und aus Wörtern neue Maschinen.
//
//   Kurzform    eine Maschine, die genau so schon vorkam, bekommt eine Kennung (exakt, ohne freie Stelle)
//   Begriff     eine Schablone aus Sätzen (./buendel.js), die in mehreren ihrer Maschinen steckt; die Zahlen darin sind frei
//   Neues       1. andere Zahlen · 2. ein Satz ausgetauscht gegen einen, der in anderen Begriffen an derselben Stelle steht · 3. zwei Begriffe zusammen, verbunden durch Sätze, die sie zwischen zwei Tasten schon gesehen hat
//
// Von mir: das Format, das Zerlegen, die drei Arten zu verändern und die Rechnung der Preise. Von GENESIS: welche Sätze zusammengehören, welche Schablonen es gibt, wie häufig sie sind, was daraus entsteht und was bleibt.
// Jeder Begriff hat Kennung und Fassung. Ändert sich seine Bedeutung, entsteht eine neue Fassung; die alte bleibt lesbar.
import { alsBaustein, baueBuendel, buendelDeutsch, buendelVon, fuelleSchablone, laengeB, schabloneVon } from './buendel.js';
import { Blatt } from './saetze.js';
const L2 = Math.log2;
/** Preis einer Zahl nach eigener Erfahrung, unbekannte Zahlen nach ihrer Größe */
const zahlPreis = (H, p, m) => { let s = 0, c = 0; for (const [z, n] of H) { s += n; if (z === `${p},${m}`) c += n; } const grund = 2 ** -(p + m + 1); return -L2((c + 2 * grund) / (s + 2)); };
export class Wortschatz {
  constructor(name = 'L') { this.name = name; this.B = new Map(); this.K = new Map(); this.leben = 0; this.arbeit = 0; this.paare = new Map(); this.nr = 0; }
  /** Eine eigene Maschine vom Ende eines Lebens. art: nur für die Buchführung, in wie vielen verschiedenen Zusammenhängen ein Begriff vorkam (für GENESIS eine Nummer ohne Bedeutung) */
  lerne(blatt, wo) {
    this.leben++; const uhr = { n: 0 }, b = buendelVon(blatt, { uhr }); this.arbeit += uhr.n; if (!b) return null; const s = schabloneVon(b); let x = this.B.get(s.s); if (!x) { x = { id: `${this.name}-${++this.nr}`, fassung: 1, s: s.s, r: s.r, frei: s.frei.map((f) => f[0]), fest: s.fest, H: s.H, zahlen: s.frei.map(() => new Map()), mal: 0, wo: new Set(), bsp: b, seit: this.leben }; this.B.set(s.s, x); } x.mal++; x.wo.add(wo); s.frei.forEach((f, i) => x.zahlen[i].set(`${f[1]},${f[2]}`, (x.zahlen[i].get(`${f[1]},${f[2]}`) || 0) + 1)); const k = JSON.stringify(b.R); this.K.set(k, (this.K.get(k) || 0) + 1);
    // Was gilt zwischen zwei Tasten? Sätze mit genau zwei verschiedenen Rollen, als Bindeglieder für später
    for (const [u, v] of b.S) { const da = [...new Set([...u, ...v])]; if (da.length !== 2) continue; const f = (w) => w.map((a) => da.indexOf(a)).join(''), t = `${f(u)}=${f(v)}`; this.paare.set(t, (this.paare.get(t) || 0) + 1); } return x;
  }
  get liste() { return [...this.B.values()].sort((a, b) => b.wo.size - a.wo.size || b.mal - a.mal || (a.id < b.id ? -1 : 1)); }
  /** Häufigkeit eines Begriffs als Preis in Bit: Was in vielen verschiedenen Zusammenhängen half, ist kurz */
  preis(x) { let s = 0; for (const y of this.B.values()) s += y.wo.size; return -L2((x.wo.size + 0.3) / (s + 3)); }
  /** Neue Maschinen. was: 'genau' | 'zahlen' | 'tausch' | 'paar' · @returns {{ M: [Baustein], erzeugt, gebaut, verschieden }} */
  erzeuge({ was = ['genau', 'zahlen', 'tausch', 'paar'], hoechst = 1500, da = new Set(), uhr = { n: 0 } } = {}) {
    const L = this.liste, K = [], zahl = { erzeugt: 0, gebaut: 0, verschieden: 0 }; const nimm = (B, bit, wie, von) => { K.push({ B, bit, wie, von }); zahl.erzeugt++; }, ZS = []; for (let p = 1; p <= 8; p++) for (let m = 0; m <= 6 && p + m <= 8; m++) ZS.push([p, m]);
    const belegungen = (x, neu) => { let R = [[[], 0]]; x.zahlen.forEach((H) => { const O = ZS.map(([p, m]) => [[p, m], zahlPreis(H, p, m), H.has(`${p},${m}`)]).filter((o) => (neu ? true : o[2])).sort((a, b) => a[1] - b[1]).slice(0, neu ? 7 : 4); R = R.flatMap(([z, b]) => O.map(([o, c]) => [[...z, o], b + c])); }); return R.sort((a, b) => a[1] - b[1]).slice(0, 24); };
    const T = (x) => ({ r: x.r, frei: x.frei.map((a) => [a, 1, 0]), fest: x.fest, H: x.H });
    for (const x of L) { const p = this.preis(x); if (was.includes('genau') || was.includes('zahlen')) for (const [z, b] of belegungen(x, was.includes('zahlen'))) nimm(fuelleSchablone(T(x), z), p + b, x.zahlen.every((H, i) => H.has(z[i].join())) ? 'genau' : 'zahlen', [x.id]); }
    if (was.includes('tausch')) { const P = [...this.paare].sort((a, b) => b[1] - a[1]), alle = P.reduce((s, x) => s + x[1], 0); for (const x of L.slice(0, 60)) { const p = this.preis(x); x.fest.forEach((f, i) => { const da2 = [...new Set([...f[0], ...f[1]])]; if (da2.length !== 2) return; for (const [t, n] of P.slice(0, 14)) for (const [a, b] of [da2, [da2[1], da2[0]]]) { const um = (w) => [...w].map((c) => (c === '0' ? a : b)), [u, v] = t.split('='), neu = [um(u), um(v)]; if (JSON.stringify(neu) === JSON.stringify(f)) continue; const F = x.fest.slice(); F[i] = neu; const y = { ...T(x), fest: F }; for (const [z, bb] of belegungen(x, false).slice(0, 2)) nimm(fuelleSchablone(y, z), p + bb + 3 - L2(n / alle), 'tausch', [x.id]); } }); } }
    if (was.includes('paar')) { const P = [...this.paare].filter(([t]) => t.split('=')[0].length <= 3).sort((a, b) => b[1] - a[1]).slice(0, 8), alle = P.reduce((s, x) => s + x[1], 0) || 1, X = L.filter((x) => x.r <= 2).slice(0, 14); for (let i = 0; i < X.length; i++) for (let j = i; j < X.length; j++) { const a = X[i], b = X[j]; if (a.r + b.r > 3) continue; for (const [za, ba] of belegungen(a, false).slice(0, 2)) for (const [zb, bb] of belegungen(b, false).slice(0, 2)) { const A = fuelleSchablone(T(a), za), C = fuelleSchablone(T(b), zb), hoch = (w) => w.map((q) => q + a.r); const basis = { r: a.r + b.r, S: [...A.S, ...C.S.map(([u, v]) => [hoch(u), hoch(v)])], H: [...A.H, ...C.H.map(([u, v]) => [hoch(u), hoch(v)])] }, pp = this.preis(a) + this.preis(b) + ba + bb; const kreuz = (t, x, y) => { const [u, v] = t.split('='), um = (w) => [...w].map((c) => (c === '0' ? x : y)); return [um(u), um(v)]; }; for (const [t, n] of P) for (const dreh of [0, 1]) { const S = basis.S.slice(); for (let x = 0; x < a.r; x++) for (let y = 0; y < b.r; y++) S.push(dreh ? kreuz(t, a.r + y, x) : kreuz(t, x, a.r + y)); nimm({ ...basis, S }, pp + 1 - L2(n / alle), 'paar', [a.id, b.id]); } } } }
    K.sort((a, b) => a.bit - b.bit); const M = []; for (const x of K) { if (M.length >= hoechst) break; const m = alsBaustein(x.B, x.bit, { wie: x.wie, von: x.von }); uhr.n += 300; if (!m) continue; zahl.gebaut++; if (da.has(m.abdruck)) continue; da.add(m.abdruck); zahl.verschieden++; M.push(m); } this.arbeit += uhr.n; return { M, ...zahl };
  }
  /** Wörterbuch auf Deutsch */
  woerterbuch(n = 40) { return this.liste.slice(0, n).map((x) => ({ kennung: x.id, fassung: x.fassung, erklaerung: buendelDeutsch(x.bsp), stellen: x.r, freieZahlen: x.zahlen.map((H) => [...H].map(([z, m]) => `${z}×${m}`)), mal: x.mal, zusammenhaenge: x.wo.size, lagen: x.bsp.n, bit: Math.round(x.bsp.bit) })); }
  text() { return { name: this.name, nr: this.nr, leben: this.leben, arbeit: this.arbeit, B: [...this.B.values()].map((x) => ({ ...x, zahlen: x.zahlen.map((H) => [...H]), wo: [...x.wo] })), K: [...this.K], paare: [...this.paare] }; }
  static aus(t) { const W = new Wortschatz(t.name); W.nr = t.nr; W.leben = t.leben; W.arbeit = t.arbeit; for (const x of t.B) W.B.set(x.s, { ...x, zahlen: x.zahlen.map((H) => new Map(H)), wo: new Set(x.wo) }); W.K = new Map(t.K); W.paare = new Map(t.paare); return W; }
}
export { Blatt, baueBuendel, buendelDeutsch, laengeB };
