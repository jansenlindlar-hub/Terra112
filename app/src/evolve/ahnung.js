// Die Ahnung: Welches Kind lohnt eine Messung?
//
// Zeugen ist billig, Messen ist teuer: Eine Pflanze wachsen zu lassen, zu zeichnen und zu vermessen dauert rund zwanzigmal
// so lange wie ihr Programm zu schreiben. Also zeugt GENESIS mehrere Kinder und misst nur das aussichtsreichste. Welches
// das ist, schätzt ein kleines Programm – aus dem, was sich ohne Messung sagen lässt: Wie anders antwortet das Kind auf
// ein paar Stichproben als seine Mutter, wie nah ist es Bekanntem, wie ist es gewachsen, wie gut war die Mutter? Dazu
// kommt, was das Gehirn (gehirn.js) über das Kind vorhersagt; wo es keines gibt, hilft ein einfaches Modell, das
// während der Suche mitlernt. Auch dieses Programm entwickelt sich weiter und tritt gegen seinen Vorgänger an (self.js).

import { makeSig, parse, canon, Machine } from './lang.js';
import { rng } from '../core/math.js';

export const AHNUNG = makeSig({
  name: 'ahnung',
  in: [
    { n: 'weite', lo: 0, hi: 1 },    // Unterschied zur Mutter auf Stichproben (0: antwortet gleich)
    { n: 'nah', lo: 0, hi: 1 },      // Abstand zum ähnlichsten von einigen zufällig gezogenen Werken der Sammlung
    { n: 'wuchs', lo: -1, hi: 1 },   // Längenänderung
    { n: 'rang', lo: 0, hi: 1 },     // Rang der Mutter in ihrer Sammlung (1: beste)
    { n: 'erfolg', lo: 0, hi: 1 },   // Anteil gelungener Kinder der Mutter
    { n: 'stau', lo: 0, hi: 1 },     // wie lange nichts Neues kam
    { n: 'zufall', lo: 0, hi: 1 },
    { n: 'leer', lo: 0, hi: 1 },     // Vorhersage: Wahrscheinlichkeit, dass das Kind in einem leeren Feld landet
    { n: 'gewinn', lo: -1, hi: 1 },  // Vorhersage: Note des Kindes gegen den Bewohner seines Feldes (leeres Feld: gegen den Durchschnitt)
    { n: 'fern', lo: 0, hi: 1 },     // Vorhersage: wie weit es sich in den Messwerten von der Mutter entfernt
    { n: 'sicher', lo: 0, hi: 1 },   // wie gut die Vorhersage zuletzt traf
    { n: 'wert', lo: -1, hi: 1 },    // Vorhersage: wie viel die Sammlung an wirklich Gutem gewinnt (Population.wertvoll)
    { n: 'gilt', lo: 0, hi: 1 },     // Vorhersage: Aussicht, dass überhaupt ein gültiges Werk entsteht
  ],
  out: [{ n: 'gut', lo: 0, hi: 1 }],
});
/** Von Hand: dorthin, wo die Sammlung nach der Vorhersage am meisten an Gutem gewinnt; Neues zählt ein wenig für sich. */
export const AHNUNG_SEED = 'gut = 0.5 + 0.5 * gilt * (0.05 * leer + wert)';
let seed = null;
export const seedAhnung = () => (seed ||= canon(parse(AHNUNG_SEED, AHNUNG)));

const N = 7, vm = new Machine(), PROBES = new Map(), NEULAND = 0.15;
/** Immer dieselben Stichproben je Signatur: Zufallswerte aus den erlaubten Bereichen */
function probes(sig) {
  let P = PROBES.get(sig);
  if (!P) {
    const r = rng(90210), k = sig.in.reduce((s, x) => s + (x.t ? 3 : 1), 0), w = sig.out.reduce((s, x) => s + (x.t ? 3 : 1), 0), X = []; for (let i = 0; i < N; i++) { const I = new Float64Array(k); let j = 0; for (const x of sig.in) for (let c = x.t ? 3 : 1; c > 0; c--) I[j++] = Math.max(-50, x.lo) + r() * (Math.min(50, x.hi) - Math.max(-50, x.lo)); X.push(I); }
    PROBES.set(sig, P = { X, w, M: new Float64Array(sig.mem), init: sig.init, O: new Float64Array(w) });
  }
  return P;
}
/** Antworten eines kanonischen Programms auf die Stichproben – sein Fingerabdruck, ohne es zu bauen oder zu zeichnen */
export function print(p) { const P = probes(p.sig), out = new Float32Array(N * P.w); vm.load(p); P.M.set(P.init); for (let i = 0; i < N; i++) { vm.run(P.X[i], P.M, P.O); out.set(P.O, i * P.w); } return out; }
/** Unterschied zweier Fingerabdrücke 0…1: je Ausgang das Verhältnis von Abstand zu Größe, gemittelt */
export function differ(a, b) { const w = a.length / N; let s = 0; for (let j = 0; j < w; j++) { let d = 0, m = 1e-6; for (let i = j; i < a.length; i += w) { const x = a[i], y = b[i]; d += x > y ? x - y : y - x; m += (x > 0 ? x : -x) + (y > 0 ? y : -y); } s += d / m; } return s / w; }

/**
 * Das Modell im Kopf: Aus Fingerabdruck wird vorhergesagter Messwert. Es lernt während der Suche aus jeder Messung mit
 * (lineare Regression mit Dämpfung) und sagt nicht das Werk voraus, sondern die Änderung gegenüber der Mutter, deren
 * Messwerte ja bekannt sind. So reichen ein paar Dutzend Messungen, damit es hilft.
 */
export class Model {
  constructor(n) { this.n = n; this.d = 0; this.k = 0; this.err = new Float64Array(n).fill(1); this.hit = 0.5; }
  /** Merkmale eines Fingerabdrucks: je Ausgang Mittel, Streuung und Anfang-Ende-Unterschied; feste 1 */
  phi(f) { const w = f.length / N, x = new Float64Array(w * 2 + 1); for (let j = 0; j < w; j++) { let m = 0, s = 0; for (let i = j; i < f.length; i += w) m += f[i]; m /= N; for (let i = j; i < f.length; i += w) s += Math.abs(f[i] - m); x[j] = squash(m); x[w + j] = squash(s / N) * 1.5; } x[w * 2] = 1; return x; }
  /** Eine Messung: Merkmale x, Messwerte f. scale: übliche Streuung je Messwert */
  learn(x, f) {
    const { n } = this; if (!this.d) { this.d = x.length; this.A = new Float64Array(this.d * this.d); this.B = new Float64Array(this.d * n); for (let i = 0; i < this.d; i++) this.A[i * this.d + i] = 0.6; }
    const { d, A, B } = this; for (let i = 0; i < d; i++) { const a = x[i]; if (!a) continue; for (let j = 0; j <= i; j++) A[i * d + j] += a * x[j]; for (let k = 0; k < n; k++) B[i * n + k] += a * f[k]; }
    if (++this.k >= 24 && this.k % (this.k < 120 ? 12 : 40) === 0) this.solve();
  }
  /** Löst die Normalgleichungen (Cholesky) */
  solve() {
    const { d, n } = this, L = this.L ||= new Float64Array(d * d), W = Float64Array.from(this.B); L.set(this.A);
    for (let i = 0; i < d; i++) { for (let j = 0; j <= i; j++) { let s = L[i * d + j]; for (let k = 0; k < j; k++) s -= L[i * d + k] * L[j * d + k]; if (i === j) L[i * d + i] = Math.sqrt(s > 1e-9 ? s : 1e-9); else L[i * d + j] = s / L[j * d + j]; } }
    for (let c = 0; c < n; c++) { for (let i = 0; i < d; i++) { let s = W[i * n + c]; for (let k = 0; k < i; k++) s -= L[i * d + k] * W[k * n + c]; W[i * n + c] = s / L[i * d + i]; } for (let i = d - 1; i >= 0; i--) { let s = W[i * n + c]; for (let k = i + 1; k < d; k++) s -= L[k * d + i] * W[k * n + c]; W[i * n + c] = s / L[i * d + i]; } }
    this.W = W;
  }
  /** Vorhergesagte Messwerte eines Kindes; null, solange zu wenig gelernt ist */
  guess(x, y, f, out) { if (!this.W) return null; const { d, n, W } = this; out.set(f); for (let i = 0; i < d; i++) { const a = x[i] - y[i]; if (a) for (let k = 0; k < n; k++) out[k] += a * W[i * n + k]; } return out; }
}
const squash = (x) => x / (1 + (x < 0 ? -x : x) * 0.25);

/** Schätzt Kinder. Ein Exemplar je Suche; je Sammlung lernt ein eigenes Modell mit. */
export class Hunch {
  constructor(prog) {
    this.vm = new Machine().load(prog); this.I = new Float64Array(13); this.O = new Float64Array(1); this.models = new WeakMap();
    // Nur rechnen, was das Programm auch liest: Manche Ahnung kommt ohne Vorhersage aus
    const reads = (i) => prog.outs.includes(i) || prog.nodes.some((q) => q[0] > 1 && q.indexOf(i, 1) > 0); this.far = reads(0); this.near = reads(1); this.deep = [7, 8, 9, 10, 11, 12].some(reads);
  }
  model(pop, n) { let m = this.models.get(pop); if (!m) this.models.set(pop, m = new Model(n)); return m; }
  /** Ein gemessenes Werk: daraus lernt die Vorhersage – und sie erfährt, ob sie recht hatte. */
  saw(pop, x, f) {
    if (!this.deep || pop.hirn?.reif) return;                                              // das Gehirn lernt für sich (genesis.js)
    const m = this.model(pop, f.length); x.c.print ||= print(x.c); const p = x.phi || m.phi(x.c.print);
    if (x.cell !== undefined) m.hit += ((pop.place(f) === x.cell ? 1 : 0) - m.hit) * 0.05;
    m.learn(p, f);
  }
  /** neuland: ein leeres Feld zählt für sich, nicht nur, was dort zu erwarten ist. @returns {number} wie sehr sich die Messung lohnt, 0…1 */
  rate(rnd, pop, x, size, rang, stau, neuland = false) {
    const I = this.I, { c, ma } = x, H = pop.hirn?.reif ? pop.hirn : null, L = pop.list; I[0] = 0; let near = 1;
    if (this.far || this.near || (this.deep && !H)) { const f = c.print ||= print(c); if (this.far) I[0] = differ(f, ma.print); if (this.near) for (let k = 0; k < 6 && L.length; k++) { const e = L[Math.floor(rnd() * L.length)]; if (e.print) near = Math.min(near, differ(f, e.print)); } } I[1] = near;
    I[2] = Math.max(-1, Math.min(1, (size - ma.size) / (ma.size + 4))); I[3] = rang; I[4] = ma.tries ? Math.min(1, ma.ok / ma.tries) : 0.2; I[5] = stau; I[6] = rnd(); I[7] = 0.3; I[8] = 0; I[9] = 0; I[10] = 0; I[11] = 0; I[12] = 1;
    if (!this.deep) { this.vm.run(I, null, this.O); return this.O[0]; }
    const g = this.G?.length === ma.f.length ? this.G : (this.G = new Float64Array(ma.f.length)); let ok = false, sure = 0;
    if (H) { I[12] = H.ahne(H.sieh(c), H.denke(ma.c), ma.f, g); ok = true; sure = H.treu; }
    else { const m = this.model(pop, ma.f.length); x.phi = m.phi(c.print); ma.phi ||= m.phi(ma.print); ok = !!m.guess(x.phi, ma.phi, ma.f, g); sure = m.hit; }
    if (ok) {
      let far = 0, bad = false; for (let k = 0; k < g.length; k++) { if (!Number.isFinite(g[k])) bad = true; const s = pop.commons ? pop.commons.usual.s[k] : 1, d = (g[k] - ma.f[k]) / s; far += d < 0 ? -d : d; }
      if (!bad) { x.cell = pop.place(g); const o = pop.cells.get(x.cell), n = pop.note(g, 0.6); I[7] = o ? 0 : 1; I[8] = Math.max(-1, Math.min(1, n - (o ? o.note : this.mid(pop)))); I[9] = Math.min(1, far / g.length); I[10] = sure; I[11] = o ? pop.wertvoll(n) - pop.wertvoll(o.note) : Math.min(1, pop.wertvoll(n) + (neuland && H ? NEULAND : 0)); }
    }
    this.vm.run(I, null, this.O); return this.O[0];
  }
  mid(pop) { const L = pop.list; return L.length ? L[L.length >> 1].note : 0; }
}
