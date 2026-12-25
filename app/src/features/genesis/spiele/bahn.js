// Eine Rennbahn als Zahlen: Mittellinie, Breite, Höhe, Krümmung, Ideallinie – und die Frage „Wo bin ich darauf?“.
// Reine Rechnung ohne three.js und DOM, damit Streckenbauer (strecke.js) und Fahrphysik (fahrt.js) auch im Rechenfaden laufen.
//
// Richtungen wie in der App: Kurs ψ schaut entlang (sin ψ, −cos ψ), rechts davon liegt (cos ψ, sin ψ). Der seitliche Abstand q ist
// rechts positiv, die Krümmung in Rechtskurven.

export const TAU = Math.PI * 2, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, x) => { const q = klemm((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
export const winkel = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
/** Zufall mit Gedächtnis: gleiche Startzahl, gleiche Folge */
export const wuerfel = (s) => { let a = (s >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const streu = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** Neben der Fahrbahn: So breit ist der Rand aus weichem Boden, dahinter hält eine Böschung auf */
export const RAND = 1.7;

/** Höhen eines quadratischen Ausschnitts, einmal abgetastet: So braucht der Rechenfaden das Land nicht zu kennen */
export class Raster {
  constructor(x, z, halb, d, H = null) { this.n = Math.ceil((2 * halb) / d) + 1; this.d = d; this.x0 = x - halb; this.z0 = z - halb; this.H = H || new Float32Array(this.n * this.n); }
  /** Füllt Zeile für Zeile; als Generator, damit es sich auf viele Bilder verteilt */
  *fuelle(h) { for (let j = 0; j < this.n; j++) { for (let i = 0; i < this.n; i++) this.H[j * this.n + i] = h(this.x0 + i * this.d, this.z0 + j * this.d); yield; } }
  h(x, z) { const n = this.n, u = klemm((x - this.x0) / this.d, 0, n - 1.001), v = klemm((z - this.z0) / this.d, 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * n + i, H = this.H; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + n] * (1 - a) + H[o + n + 1] * a) * b; }
  drin(x, z, rand = 0) { const l = (this.n - 1) * this.d; return x > this.x0 + rand && z > this.z0 + rand && x < this.x0 + l - rand && z < this.z0 + l - rand; }
}

const FELDER = ['x', 'z', 'y', 'b', 'tx', 'tz', 'kr', 'ideal', 'tempo', 'neig', 'psi'];
/** Alle Reihen haben n Einträge im Abstand ds und schließen sich zum Kreis */
export class Bahn {
  constructor(n, ds) { this.n = n; this.ds = ds; this.lang = n * ds; for (const f of FELDER) this[f] = new Float32Array(n); this.knospen = []; this.stroeme = []; this.schanzen = []; this.kurven = []; this.seed = 0; this.note = 0; }
  /** Lage einer Reihe von Punkten: Richtung und Krümmung aus den Nachbarn */
  richte() {
    const { n, x, z, tx, tz, kr, psi, ds } = this; for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n, ex = x[b] - x[a], ez = z[b] - z[a], l = Math.hypot(ex, ez) || 1; tx[i] = ex / l; tz[i] = ez / l; psi[i] = Math.atan2(tx[i], -tz[i]); }
    const roh = new Float32Array(n); for (let i = 0; i < n; i++) roh[i] = winkel(psi[(i + 1) % n] - psi[(i + n - 1) % n]) / (2 * ds); for (let i = 0; i < n; i++) kr[i] = (roh[(i + n - 1) % n] + 2 * roh[i] + roh[(i + 1) % n]) / 4; return this;
  }
  i(s) { return ((Math.round(s / this.ds) % this.n) + this.n) % this.n; }
  /** Ein Wert an der Stelle s, zwischen den Einträgen gemischt */
  w(F, s) { const u = s / this.ds, i = Math.floor(u), f = u - i, a = ((i % this.n) + this.n) % this.n; return F[a] + (F[(a + 1) % this.n] - F[a]) * f; }
  /** Punkt in der Welt: s Meter ab dem Start, q nach rechts → out { x, y, z, psi } */
  punkt(s, q, out = {}) { const u = s / this.ds, i = Math.floor(u), f = u - i, a = ((i % this.n) + this.n) % this.n, b = (a + 1) % this.n, tx = misch(this.tx[a], this.tx[b], f), tz = misch(this.tz[a], this.tz[b], f); out.x = misch(this.x[a], this.x[b], f) - tz * q; out.z = misch(this.z[a], this.z[b], f) + tx * q; out.y = misch(this.y[a], this.y[b], f) + this.quer(misch(this.neig[a], this.neig[b], f), misch(this.b[a], this.b[b], f), q); out.psi = Math.atan2(tx, -tz); return out; }
  /** Überhöhung: Außen liegt die Bahn in der Kurve höher */
  quer(neig, b, q) { return -neig * klemm(q, -b - RAND, b + RAND); }
  /**
   * Wo liegt (x, z)? o.i: letzter Fund, von dort wird weitergesucht. Schreibt o.i, o.s (Meter ab dem Start), o.q (rechts positiv), o.f
   */
  ort(x, z, o) {
    const { n, ds } = this; let i = o.i ?? -1; if (i < 0) { let bd = 1e18; for (let k = 0; k < n; k += 2) { const d = (this.x[k] - x) ** 2 + (this.z[k] - z) ** 2; if (d < bd) { bd = d; i = k; } } }
    let f = 0; for (let k = 0; k < 12; k++) { f = ((x - this.x[i]) * this.tx[i] + (z - this.z[i]) * this.tz[i]) / ds; if (f > 1) i = (i + 1) % n; else if (f < 0) i = (i + n - 1) % n; else break; } f = klemm(f, 0, 1);
    const b = (i + 1) % n, tx = misch(this.tx[i], this.tx[b], f), tz = misch(this.tz[i], this.tz[b], f), px = misch(this.x[i], this.x[b], f), pz = misch(this.z[i], this.z[b], f); o.i = i; o.f = f; o.s = (i + f) * ds; o.q = -(x - px) * tz + (z - pz) * tx; o.tx = tx; o.tz = tz; return o;
  }
  /** Fahrbahnhöhe unter einem Fund von ort() */
  hoehe(o) { const a = o.i, b = (a + 1) % this.n, f = o.f; return misch(this.y[a], this.y[b], f) + this.quer(misch(this.neig[a], this.neig[b], f), misch(this.b[a], this.b[b], f), o.q); }
  steigung(o) { const a = o.i, b = (a + 1) % this.n; return (this.y[b] - this.y[a]) / this.ds; }

  alsText() { const r = (F, k) => Array.from(F, (v) => Math.round(v * k)); return { v: 1, n: this.n, ds: this.ds, seed: this.seed, note: Number(this.note.toFixed(3)), x: r(this.x, 100), z: r(this.z, 100), y: r(this.y, 100), b: r(this.b, 100), neig: r(this.neig, 1000), ideal: r(this.ideal, 100), tempo: r(this.tempo, 10), knospen: this.knospen, stroeme: this.stroeme, schanzen: this.schanzen, kurven: this.kurven, mass: this.mass }; }
  static ausText(j) { const b = new Bahn(j.n, j.ds), l = (F, A, k) => { for (let i = 0; i < b.n; i++) F[i] = A[i] / k; }; l(b.x, j.x, 100); l(b.z, j.z, 100); l(b.y, j.y, 100); l(b.b, j.b, 100); l(b.neig, j.neig, 1000); l(b.ideal, j.ideal, 100); l(b.tempo, j.tempo, 10); b.richte(); for (const k of ['knospen', 'stroeme', 'schanzen', 'kurven', 'seed', 'note', 'mass']) b[k] = j[k]; return b; }
}
