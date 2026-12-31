// Das Gehirn: Es lernt aus jedem gebauten Werk und sieht mit der Zeit voraus, was aus einem Entwurf wird – bevor er gebaut ist.
//
// Zu jedem Bereich gehört ein neuronales Netz mit zwei verborgenen Schichten. Hinein geht die Skizze eines Entwurfs
// (blick.js), heraus kommen die Messwerte, die das Auge am fertigen Werk finden würde, und die Aussicht, dass es überhaupt
// eines wird. Gelernt wird nebenbei: jede Messung frisch, dazu Erinnerungen an frühere Werke.
//
// Was GENESIS damit anfängt, steht in genesis.js: Es zeugt mehrere Entwürfe und baut nur den aussichtsreichsten. Wie weit
// es sich dabei auf sein Gehirn verlässt, misst es laufend: Jede Vorhersage wird mit dem verglichen, was wirklich herauskam
// (treu). Ausprobiert und verworfen: im Kopf noch an den Zahlen eines Entwurfs drehen, bis er besser zu werden verspricht –
// bei gleicher Rechenzeit kam nicht mehr heraus.
// Anders als die Sammlungen fängt das Gehirn nicht mit jeder Suche von vorn an: Es gehört dem ganzen Bereich und wird
// gespeichert. Was GENESIS einmal verstanden hat, muss es nicht noch einmal ausprobieren.
//
// Gerechnet wird mit Vektorbefehlen (WebAssembly, 933 Byte, Quelltext in tools/evolve/kern.wat); kann ein Gerät das nicht,
// rechnet JavaScript dasselbe, nur langsamer. Wie groß ein Netz ist, entscheidet es mit der Zeit selbst (wachstum.js).

import { canon, parse } from './lang.js';
import { blick } from './blick.js';
import { rng } from '../core/math.js';
import { Wachstum, formGueltig, gewichte, rate } from './wachstum.js';

const KERN = 'AGFzbQEAAAABHgNgBn9/f39/fwBgB39/f39/f38AYAd/f39/f319AAIIAQFlAW0CAAEDBAMAAQIHFgMDdm9yAAAFcnVlY2sAAQRhZGFtAAIK0gYDiAMDBH8EewF9IAIgBEECdGohBiABIANBAnRqIQggASADQXBxQQJ0aiEHAkADQCACIAZPDQH9DAAAAAAAAAAAAAAAAAAAAAAhCv0MAAAAAAAAAAAAAAAAAAAAACEL/QwAAAAAAAAAAAAAAAAAAAAAIQz9DAAAAAAAAAAAAAAAAAAAAAAhDSABIQkCQANAIAkgB08NASAKIAD9AAQAIAn9AAQA/eYB/eQBIQogCyAA/QAEECAJ/QAEEP3mAf3kASELIAwgAP0ABCAgCf0ABCD95gH95AEhDCANIAD9AAQwIAn9AAQw/eYB/eQBIQ0gAEHAAGohACAJQcAAaiEJDAALCwJAA0AgCSAITw0BIAogAP0ABAAgCf0ABAD95gH95AEhCiAAQRBqIQAgCUEQaiEJDAALCyAKIAv95AEgDCAN/eQB/eQBIQogCv0fACAK/R8BkiAK/R8CIAr9HwOSkiEOIAUgDkMAAAAAXXEEQCAOQ83MzD2UIQ4LIAIgDjgCACACQQRqIQIMAAsLC7ABAwN/AXsBfSADIAZBAnRqIQcgBUECdCEJAkADQCADIAdPDQEgAyoCACELIAtDAAAAAFwEQCAL/RMhCkEAIQgDQCABIAhqIAEgCGr9AAQAIAogAiAIav0ABAD95gH95AH9CwQAIAQgCGogBCAIav0ABAAgCiAAIAhq/QAEAP3mAf3kAf0LBAAgCEEQaiEIIAggCUkNAAsLIANBBGohAyAAIAlqIQAgASAJaiEBDAALCwuTAgIBfwZ7IAAgBEECdGohByAF/RMhDCAG/RMhDQJAA0AgACAHTw0BIAH9AAQAIQggAv0ABAAhCSAD/QAEACEKIAD9AAQAIQsgCf0MzczMPc3MzD3NzMw9zczMPSAIIAn95QH95gH95AEhCSAK/QxvEoM6bxKDOm8SgzpvEoM6IAggCP3mASAK/eUB/eYB/eQBIQogAiAJ/QsEACADIAr9CwQAIAH9DAAAAAAAAAAAAAAAAAAAAAD9CwQAIAAgCyAMIAkgCv3jAf0Mlb/WM5W/1jOVv9Yzlb/WM/3kAf3nASANIAv95gH95AH95gH95QH9CwQAIABBEGohACABQRBqIQEgAkEQaiECIANBEGohAwwACwsL';
const von64 = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
const zu64 = (a) => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };

/** Speicher und Rechenbefehle für alle Netze. Adressen zählen in Zahlen (Float32), nicht in Byte. */
export class Kern {
  constructor({ js = false } = {}) {
    this.n = 0; this.leer = []; this.wasm = null; this.mem = null; this.f = new Float32Array(1 << 18);
    if (!js) try { const mem = new WebAssembly.Memory({ initial: 16 }), k = new WebAssembly.Instance(new WebAssembly.Module(von64(KERN)), { e: { m: mem } }).exports; this.mem = mem; this.f = new Float32Array(mem.buffer); this.wasm = k; } catch { this.wasm = null; }
  }
  platz(n) {
    const m = (n + 3) & ~3, i = this.leer.findIndex((x) => x[1] >= m); if (i >= 0) { const L = this.leer[i], at = L[0]; if (L[1] === m) this.leer.splice(i, 1); else { L[0] += m; L[1] -= m; } return at; }
    const at = this.n; this.n += (n + 3) & ~3; if (this.n <= this.f.length) return at;
    if (this.mem) { this.mem.grow(Math.ceil((this.n * 4 - this.mem.buffer.byteLength) / 65536) + 16); this.f = new Float32Array(this.mem.buffer); } else { const f = new Float32Array(Math.ceil(this.n * 1.5)); f.set(this.f); this.f = f; } return at;
  }
  /** Gibt einen Platz zurück: Netze, die wachsen, lassen ihr altes Zuhause hinter sich */
  frei(at, n) { const L = this.leer; L.push([at, (n + 3) & ~3]); L.sort((a, b) => a[0] - b[0]); for (let i = L.length - 1; i > 0; i--) if (L[i - 1][0] + L[i - 1][1] === L[i][0]) { L[i - 1][1] += L[i][1]; L.splice(i, 1); } }
  vor(w, x, y, s, o, act) {
    if (this.wasm) { this.wasm.vor(w * 4, x * 4, y * 4, s, o, act); return; }
    const f = this.f; for (let j = 0, k = w; j < o; j++) { let r = 0; for (let i = 0; i < s; i++, k++) r += f[k] * f[x + i]; f[y + j] = act && r < 0 ? r * 0.1 : r; }
  }
  rueck(w, g, x, d, u, s, o) {
    if (this.wasm) { this.wasm.rueck(w * 4, g * 4, x * 4, d * 4, u * 4, s, o); return; }
    const f = this.f; for (let j = 0; j < o; j++) { const q = f[d + j], a = j * s; if (q === 0) continue; for (let i = 0; i < s; i++) { f[g + a + i] += q * f[x + i]; f[u + i] += q * f[w + a + i]; } }
  }
  adam(w, g, m, v, n, r, wd) {
    if (this.wasm) { this.wasm.adam(w * 4, g * 4, m * 4, v * 4, n, r, wd); return; }
    const f = this.f; for (let i = 0; i < n; i++) { const q = f[g + i]; f[m + i] += 0.1 * (q - f[m + i]); f[v + i] += 0.001 * (q * q - f[v + i]); f[g + i] = 0; f[w + i] -= r * (f[m + i] / (Math.sqrt(f[v + i]) + 1e-7) + wd * f[w + i]); }
  }
}
/** Die Gehirne, mit denen gerade gearbeitet wird, je Bereich eines – auch die Übungsaufgaben des Selbst (aufgaben.js) greifen darauf zu, ohne sie zu verändern */
export const HIRNE = new Map();
let gemeinsam = null; const kern = () => (gemeinsam ||= new Kern());
const vier = (n) => (n + 3) & ~3;

/** Ein Netz: S = [Eingaben, verborgene Schichten …, Ausgaben]. Jede Zeile der Gewichte endet mit dem Grundwert des Neurons. seed 0: alles null (für wachstum.js) */
export class Netz {
  constructor(S, seed = 1, k = kern()) {
    this.S = S; this.k = k; this.L = []; const r = rng(seed), g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r()); let n = 0;
    for (let l = 0; l + 1 < S.length; l++) { const s = vier(S[l] + 1); this.L.push({ s, o: S[l + 1], at: n }); n += s * S[l + 1]; } this.n = n; this.w = k.platz(n); this.a = S.map((x) => k.platz(vier(x + 1))); this.t = 0; this.g = 0;
    const f = k.f; f.fill(0, this.w, this.w + n); if (seed) for (let l = 0; l + 2 < S.length; l++) for (let j = 0; j < S[l + 1]; j++) for (let i = 0; i < S[l]; i++) f[this.w + this.L[l].at + j * this.L[l].s + i] = g() * Math.sqrt(1.6 / S[l]);
  }
  /** Was nur zum Lernen gebraucht wird: Gefälle und sein Gedächtnis (Adam) */
  lernzeug() { const { k, S, n } = this; if (this.g) return; this.g = k.platz(n); this.m1 = k.platz(n); this.m2 = k.platz(n); this.d = S.map((x) => k.platz(vier(x + 1))); for (const a of [this.g, this.m1, this.m2]) k.f.fill(0, a, a + n); }
  gibLernzeugFrei() { const { k, S, n } = this; if (!this.g) return; for (const a of [this.g, this.m1, this.m2]) k.frei(a, n); S.forEach((x, i) => k.frei(this.d[i], vier(x + 1))); this.g = 0; }
  gibFrei() { const { k, S, n } = this; this.gibLernzeugFrei(); k.frei(this.w, n); S.forEach((x, i) => k.frei(this.a[i], vier(x + 1))); }
  /** Rechnet vorwärts. @returns {number} Adresse der Ausgaben im gemeinsamen Speicher (k.f) */
  vor(x) {
    const { k, a, L, S } = this, f = k.f; f.set(x, a[0]); f[a[0] + S[0]] = 1; for (let i = S[0] + 1; i < L[0].s; i++) f[a[0] + i] = 0;
    for (let l = 0; l < L.length; l++) { const q = L[l], last = l === L.length - 1; k.vor(this.w + q.at, a[l], a[l + 1], q.s, q.o, last ? 0 : 1); if (!last) { f[a[l + 1] + q.o] = 1; for (let i = q.o + 1; i < vier(q.o + 1); i++) f[a[l + 1] + i] = 0; } } return a[a.length - 1];
  }
  /** Trägt den Fehler an den Ausgaben zurück; vorher muss vor(x) gelaufen sein. fehler(Adresse der Ausgaben, Adresse der Fehler) füllt sie */
  zurueck(fehler) {
    const { k, a, L, S } = this; this.lernzeug();
    const f = k.f, d = this.d; fehler(a[a.length - 1], d[d.length - 1]);
    for (let l = L.length - 1; l >= 0; l--) { const q = L[l]; f.fill(0, d[l], d[l] + q.s); k.rueck(this.w + q.at, this.g + q.at, a[l], d[l + 1], d[l], q.s, q.o); if (l) for (let i = 0; i < S[l]; i++) if (f[a[l] + i] <= 0) f[d[l] + i] *= 0.1; }
  }
  schritt(rate) { this.t++; const c1 = 1 - 0.9 ** this.t, c2 = 1 - 0.999 ** this.t; this.k.adam(this.w, this.g, this.m1, this.m2, this.n, (rate * Math.sqrt(c2)) / c1, 0.0004); }
  /** Gewichte mit je einem Byte, je Zeile ein eigener Maßstab (als Zweierpotenz-Achtel, wieder ein Byte) */
  toJSON() { const { S, L, k } = this, f = k.f, out = []; for (const [l, q] of L.entries()) for (let j = 0; j < q.o; j++) { const at = this.w + q.at + j * q.s; let top = 1e-9; for (let i = 0; i <= S[l]; i++) top = Math.max(top, Math.abs(f[at + i])); const e = Math.max(0, Math.min(255, Math.ceil(Math.log2(top) * 8) + 160)), z = 2 ** ((e - 160) / 8) / 127; out.push(e); for (let i = 0; i <= S[l]; i++) { const v = f[at + i] / z / 127; out.push(Math.round(Math.sign(v) * Math.sqrt(Math.min(1, Math.abs(v))) * 127) & 255); } } return zu64(Uint8Array.from(out)); }
  load(s) { if (typeof s !== 'string') return false; let b; try { b = von64(s); } catch { return false; } const { S, L, k } = this; let n = 0; for (const [l, q] of L.entries()) n += q.o * (S[l] + 2); if (b.length !== n) return false; const f = k.f; let p = 0; for (const [l, q] of L.entries()) for (let j = 0; j < q.o; j++) { const at = this.w + q.at + j * q.s, z = 2 ** ((b[p++] - 160) / 8) / 127; for (let i = 0; i <= S[l]; i++) { const v = b[p++], q = (v > 127 ? v - 256 : v) / 127; f[at + i] = Math.sign(q) * q * q * z * 127; } } this.t = 0; if (this.g) { f.fill(0, this.g, this.g + this.n); f.fill(0, this.m1, this.m1 + this.n); f.fill(0, this.m2, this.m2 + this.n); } return true; }
}

/** Was gespeicherte Gehirne wissen: [Bereich, gesehene Werke, wie treu die Vorhersagen zuletzt waren 0…1] */
export const wissen = (J) => Object.entries(J && typeof J === 'object' ? J : {}).filter(([, j]) => j && Array.isArray(j.q)).map(([id, j]) => { const [a, b, c] = j.q.map(Number), t = a / Math.sqrt(b * c); return [id, num(j.k, 0, 1e12, 0), Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0]; });

const H = [128, 64], MERKEN = 1200, num = (x, a, b, d) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d);
/** Das Gehirn eines Bereichs */
export class Gehirn {
  /** @param {object} area Bereich aus studio.js  @param {object} mass { m, s } übliche Mitte und Streuung der Messwerte */
  constructor(area, mass, k = kern()) {
    this.id = area.id; this.auge = blick(area.id, area.sig); this.x = new Float32Array(512); this.n = this.auge.sieh(canon(parse(area.germ, area.sig)), this.x); this.x = this.x.slice(0, this.n); this.nf = mass.m.length; this.m = Float64Array.from(mass.m); this.s = Float64Array.from(mass.s);
    this.netz = new Netz([this.n, ...H, this.nf + 1], 4711 + area.id.charCodeAt(0) * 7 + area.id.length, k); this.k = 0; this.neu = 0; this.X = []; this.Y = []; this.at = 0; this.rnd = rng(99); this.version = 1; this.wuchs = new Wachstum(this);
    this.pq = 0.02; this.pp = 0.02; this.qq = 0.02;                                          // Vorhersage mal Wirklichkeit, Vorhersage und Wirklichkeit im Quadrat – laufend gemittelt
  }
  /** Erfahren genug, um mitzureden? */
  get reif() { return this.k >= 400; }
  /** Wie treu die Vorhersagen zuletzt waren: 0 geraten, 1 genau */
  get treu() { return Math.max(0, Math.min(1, this.pq / Math.sqrt(this.pp * this.qq + 1e-12))); }
  /** Um wie viel eine Vorhersage zu stutzen ist, damit sie im Mittel stimmt */
  get mut() { return Math.max(0.15, Math.min(1, this.pq / (this.pp + 1e-9))); }
  sieh(c) { return (c.bild ||= (this.auge.sieh(c, this.x), Float32Array.from(this.x))); }
  /** Rohe Ausgaben des Netzes für ein Programm, gemerkt bis zum nächsten Lernschritt */
  denke(c) { if (c.bv !== this.version) { const o = this.netz.vor(this.sieh(c)); c.bo = this.netz.k.f.slice(o, o + this.nf + 1); c.bv = this.version; } return c.bo; }
  /**
   * Sagt die Messwerte eines Kindes voraus. Die der Mutter sind bekannt, also zählt nur der Unterschied, den das Netz
   * zwischen beiden sieht. @returns {number} Aussicht 0…1, dass ein gültiges Werk entsteht; die Messwerte stehen in out
   */
  ahne(x, mo, mf, out) { const at = this.netz.vor(x), a = this.netz.k.f, { s, nf } = this, q = this.mut; for (let j = 0; j < nf; j++) out[j] = mf[j] + (a[at + j] - mo[j]) * s[j] * q; return 1 / (1 + Math.exp(-a[at + nf])); }
  /** Eine Messung: f sind die Messwerte des Auges oder null, wenn kein gültiges Werk entstand; ma: die Mutter { c, f } */
  lerne(c, f, ma = null) {
    const { nf, m, s, netz } = this, x = this.sieh(c), y = new Float32Array(nf + 1); if (f) for (let j = 0; j < nf; j++) y[j] = Math.max(-4, Math.min(4, (f[j] - m[j]) / s[j])); y[nf] = f ? 1 : 0;
    if (f && ma?.c) { const a = this.denke(c), b = this.denke(ma.c); let pq = 0, pp = 0, qq = 0; for (let j = 0; j < nf; j++) { const p = a[j] - b[j], q = Math.max(-4, Math.min(4, (f[j] - ma.f[j]) / s[j])); pq += p * q; pp += p * p; qq += q * q; } this.pq += (pq / nf - this.pq) * 0.01; this.pp += (pp / nf - this.pp) * 0.01; this.qq += (qq / nf - this.qq) * 0.01; }
    this.k++; if (this.X.length < MERKEN) { this.X.push(x); this.Y.push(y); } else { this.at = (this.at + 1) % MERKEN; this.X[this.at] = x; this.Y[this.at] = y; }
    // Zum Neuen kommen Erinnerungen (eine, oder so viele, wie sich lohnen: wachstum.js); ein Lernschritt, sobald sich acht Beispiele angesammelt haben
    // Ist ein Umbau auf Probe (wachstum.js), lernt er an denselben Beispielen mit; der Fehler am frischen Beispiel ist für beide die Prüfung
    const P = this.wuchs.probe?.netz, r = this.k < 3000 ? 0.0015 : this.k < 30000 ? 0.0006 : 0.0002, e0 = this._uebe(netz, x, y, r), e1 = P ? this._uebe(P, x, y, r) : 0; this.wuchs.weiter(e0, e1, x, y);
  }
  /** Ein Netz lernt aus einer Messung und ein paar Erinnerungen. @returns {number} sein Fehler an der Messung, bevor es daraus lernte */
  _uebe(netz, x, y, r) {
    const e = this._bei(x, y, netz), n = netz.ueb || 1; netz.offen = (netz.offen || 0) + 1; for (let u = 0; u < n; u++) { const q = Math.floor(this.rnd() * this.X.length); this._bei(this.X[q], this.Y[q], netz); if (++netz.offen >= 8) { netz.schritt(rate(netz, r)); netz.offen = 0; if (netz === this.netz) this.version++; } } return e;
  }
  /** Ein Beispiel vor und zurück; das Gefälle sammelt sich an. @returns {number} der Fehler davor */
  _bei(x, y, netz = this.netz) { const { nf } = this; let e = 0; netz.vor(x); netz.zurueck((o, d) => { const g = netz.k.f, ok = y[nf]; for (let j = 0; j < nf; j++) { const v = ok ? g[o + j] - y[j] : 0, w = v > 1.5 ? 1.5 : v < -1.5 ? -1.5 : v; e += w * (v - 0.5 * w); g[d + j] = w / 8; } e = e / nf + this._zweifel(g[o + nf], ok); g[d + nf] = (1 / (1 + Math.exp(-g[o + nf])) - ok) / 8; }); return e; }
  /** Wie sehr daneben lag die Aussicht, dass überhaupt ein Werk entsteht? */
  _zweifel(z, ok) { return 0.5 * Math.log1p(Math.exp(Math.max(-30, Math.min(30, ok ? -z : z)))); }
  /** Fehler an einem Beispiel, ohne daraus zu lernen */
  _miss(x, y, netz = this.netz) { const { nf } = this, o = netz.vor(x), g = netz.k.f, ok = y[nf]; let e = 0; if (ok) for (let j = 0; j < nf; j++) { const v = g[o + j] - y[j], w = v > 1.5 ? 1.5 : v < -1.5 ? -1.5 : v; e += w * (v - 0.5 * w); } return e / nf + this._zweifel(g[o + nf], ok); }
  /** Gewichte aller anderen Gehirne, mit denen gerade gearbeitet wird */
  get andere() { let n = 0; for (const [id, h] of HIRNE) if (id !== this.id) n += gewichte(h.netz.S); return n; }
  /** Gewichte aller Gehirne samt dem, was gerade auf Probe oder für den Rückweg dabei ist */
  get alles() { let n = 0; for (const h of new Set([...HIRNE.values(), this])) for (const q of [h.netz, h.wuchs.probe?.netz, h.wuchs.vorher?.netz]) if (q) n += gewichte(q.S); return n; }
  toJSON() { const r = (v) => Array.from(v, (x) => Number(x.toPrecision(5))); return { k: this.k, q: r([this.pq, this.pp, this.qq]), m: r(this.m), s: r(this.s), n: this.n, h: this.netz.S.slice(1, -1), w: this.netz.toJSON(), wuchs: this.wuchs.toJSON() }; }
  load(j) { if (!j || typeof j !== 'object' || j.n !== this.n || !Array.isArray(j.m) || j.m.length !== this.nf || !Array.isArray(j.s) || j.s.length !== this.nf || ![...j.m, ...j.s].every((x) => Number.isFinite(x)) || !j.s.every((x) => x > 0)) return false; const h = j.h === undefined ? H : j.h; if (!formGueltig(h, this.n, this.nf + 1)) return false; if (String(h) === String(this.netz.S.slice(1, -1))) { if (!this.netz.load(j.w)) return false; } else { const neu = new Netz([this.n, ...h, this.nf + 1], 0, this.netz.k); if (!neu.load(j.w)) { neu.gibFrei(); return false; } this.netz.gibFrei(); this.netz = neu; } this.wuchs.load(j.wuchs); this.netz.offen = 0; this.m = Float64Array.from(j.m); this.s = Float64Array.from(j.s); this.k = Math.floor(num(j.k, 0, 1e9, 0)); [this.pq, this.pp, this.qq] = [0, 1, 2].map((i) => num(j.q?.[i], -9, 9, 0.02)); this.pp = Math.max(1e-4, this.pp); this.qq = Math.max(1e-4, this.qq); this.version++; return true; }
}
