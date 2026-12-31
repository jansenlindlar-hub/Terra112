// Formen: Kugeln, Walzen, Röhren, gedrehte Körper, Schriften, Blätter – alles, was die Bauhütte nicht aus Steinen mauert.
//
// Ihr Baukasten (bauhuette/werkzeug.js) kennt Mauern, Türme und Dächer und dreht nur um die Senkrechte. Wer einen Drachen, ein
// Riesenrad oder eine Rakete erschaffen will, braucht mehr: beliebig gedrehte Körper, ineinander verschachtelt, einzelne davon
// beweglich. Hier stehen die Grundkörper; was daraus wird, sagt der Plan (plan.js).
//
// Läuft im Rechenfaden. Meter, Winkel in Grad, y nach oben. Eine Lage ist { R: neun Zahlen, s: Größe, p: Ort }.

import { FL, istHolz } from '../bauhuette/werkzeug.js';
import { flaeche, mittelVon } from '../bauhuette/flaechen.js';
import { Haut } from './haut.js';

const PI = Math.PI, G2R = PI / 180, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
export const EINS = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], s: 1, p: [0, 0, 0] };
const mal3 = (A, B) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return o; };
export const dreh3 = (x = 0, y = 0, z = 0) => { const a = Math.cos(x * G2R), b = Math.sin(x * G2R), c = Math.cos(y * G2R), d = Math.sin(y * G2R), e = Math.cos(z * G2R), f = Math.sin(z * G2R); return [c * e, -c * f, d, a * f + b * d * e, a * e - b * d * f, -b * c, b * f - a * d * e, b * e + a * d * f, a * c]; };
export const auf = (T, x, y, z) => { const { R, s, p } = T; return [p[0] + s * (R[0] * x + R[1] * y + R[2] * z), p[1] + s * (R[3] * x + R[4] * y + R[5] * z), p[2] + s * (R[6] * x + R[7] * y + R[8] * z)]; };
/** Eine Lage in einer Lage */
export const lage = (T, p = [0, 0, 0], d = null, s = 1) => ({ R: d ? mal3(T.R, dreh3(...d)) : T.R, s: T.s * s, p: auf(T, p[0], p[1], p[2]) });
/** Dreht y in Richtung v (für Röhren, Äste, Stangen) */
export const nach = (v) => { const l = Math.hypot(...v) || 1, u = v.map((x) => x / l), h = Math.abs(u[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0]; let a = [h[1] * u[2] - h[2] * u[1], h[2] * u[0] - h[0] * u[2], h[0] * u[1] - h[1] * u[0]]; const q = Math.hypot(...a); a = a.map((x) => x / q); const b = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]]; return [a[0], u[0], b[0], a[1], u[1], b[1], a[2], u[2], b[2]]; };

/** Farben mit Namen, linear */
export const FARBEN = { rot: [0.6, 0.05, 0.04], blau: [0.05, 0.14, 0.55], gruen: [0.07, 0.32, 0.07], gelb: [0.85, 0.58, 0.05], orange: [0.85, 0.27, 0.03], lila: [0.27, 0.07, 0.45], rosa: [0.85, 0.25, 0.4], weiss: [0.86, 0.86, 0.84], schwarz: [0.018, 0.018, 0.022], tuerkis: [0.04, 0.45, 0.45], braun: [0.2, 0.1, 0.045], silber: [0.6, 0.62, 0.66], grau: [0.3, 0.3, 0.31], gold: [0.9, 0.6, 0.18], beige: [0.7, 0.58, 0.4], dunkelgruen: [0.03, 0.12, 0.04], hellblau: [0.35, 0.62, 0.85] };
export const farbe = (x, d = [0.5, 0.5, 0.5]) => { if (Array.isArray(x)) return x.length >= 3 ? x.slice(0, 3).map((v) => klemm(Number(v) || 0, 0, 1)) : d; if (typeof x !== 'string') return d; if (FARBEN[x]) return FARBEN[x]; const m = /^#?([0-9a-f]{6})$/i.exec(x), k = /^#?([0-9a-f]{3})$/i.exec(x), h = m ? m[1] : k ? [...k[1]].map((c) => c + c).join('') : null; return h ? [0, 2, 4].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) : d; };


/** Wofür welche Oberfläche: [Nummer in bauhuette/werkzeug.js, Farbe, wenn keine genannt ist] */
/** Fotografierte Oberfläche als Stoff: n Name in flaechen_liste.js, f Farbe (sonst die des Fotos), zwei: dünn, von beiden Seiten zu sehen */
const foto = (n, f = null, zwei = false) => [flaeche(n, zwei), f || mittelVon(n)];
export const STOFFE = {
  stein: [FL.kalk, [0.52, 0.49, 0.44]], fels: [FL.fels, [0.4, 0.38, 0.35]], ziegel: [FL.putz, [0.5, 0.24, 0.17]], putz: [FL.putz, [0.8, 0.76, 0.68]], marmor: [FL.marmor, [0.86, 0.84, 0.8]], holz: [FL.holz, [0.4, 0.28, 0.18]], bretter: [FL.bretter, [0.42, 0.3, 0.2]], dielen: [FL.dielen, [0.42, 0.31, 0.22]], rinde: [FL.wurzel, [0.24, 0.17, 0.11]], erde: [FL.erde, [0.24, 0.17, 0.11]], bruchstein: [FL.bruch, [0.5, 0.47, 0.42]],
  eisen: [FL.eisen, [0.2, 0.2, 0.21]], metall: foto('gebuerstet', [0.72, 0.74, 0.77]), stahl: foto('stahl', [0.56, 0.57, 0.58]), gold: foto('messing', [0.95, 0.68, 0.24]), silber: foto('gebuerstet', [0.8, 0.82, 0.85]), kupfer: foto('messing', [0.72, 0.38, 0.22]), messing: foto('messing', [0.78, 0.55, 0.26]), glas: [FL.eis, [0.5, 0.72, 0.78]], eis: [FL.eis, [0.66, 0.86, 0.96]], kristall: [FL.eis, [0.62, 0.42, 0.95]], wasser: [FL.fluss, [0.05, 0.24, 0.31]], lava: [FL.lava, [1, 0.42, 0.1]],
  // Lack, Kunststoff, Blech
  farbe: foto('lack', [0.7, 0.7, 0.7]), lack: foto('waffenstahl', [0.7, 0.7, 0.7]), kunststoff: foto('kunststoff', [0.6, 0.6, 0.6]), gummi: foto('kunststoff', [0.75, 0.2, 0.3]), kohle: foto('kunststoff', [0.045, 0.043, 0.042]), steinkohle: [FL.fels, [0.05, 0.047, 0.045]], rostlack: foto('rostlack'), rost: foto('rostlack', [0.34, 0.155, 0.065]), nieten: foto('nieten', [0.5, 0.51, 0.53]), riffel: foto('riffel', [0.6, 0.61, 0.63]), wellblech: foto('wellblech'), technik: foto('technik'), technikrot: foto('technikrot'), schiffsboden: foto('schiffsboden'), bodenplatte: foto('bodenplatte', [0.4, 0.41, 0.43]), kohlefaser: foto('kohlefaser'),
  // Stein, Straße, Dach, Boden
  beton: foto('beton'), asphalt: foto('asphalt'), pflaster: foto('pflaster'), pflasterblau: foto('pflasterblau'), verbund: foto('verbund'), rasengitter: foto('rasengitter'), backstein: foto('backstein'), quader: foto('quader'), kacheln: foto('kacheln'), izkacheln: foto('izkacheln'), schiefer: foto('schiefer'), dachstein: foto('dachstein'), reet: foto('reet'), waschbeton: foto('waschbeton'), kiesel: foto('kiesel'), splitt: foto('splitt'), geroell: foto('geroell'), risse: foto('risse'), sandstein: foto('sandstein'), flechten: foto('flechten'), laubboden: foto('laubboden'), wiesenboden: foto('wiesenboden'), sand: foto('sand', [0.7, 0.56, 0.34]), schnee: foto('schnee', [0.92, 0.95, 0.99]), eisrisse: foto('eisrisse'),
  // Holz und Rinde
  beize: foto('maserung', [0.42, 0.27, 0.15]), nussholz: foto('nussholz'), spanplatte: foto('spanplatte'), schalung: foto('schalung'), eichenrinde: foto('eichenrinde'), birkenrinde: foto('birkenrinde'), kiefernrinde: foto('kiefernrinde'), weidenrinde: foto('weidenrinde'), korb: foto('korb'),
  // Stoffe, Leder, Papier
  stoff: foto('leinen', [0.6, 0.12, 0.12]), jute: foto('jute', [0.5, 0.4, 0.26]), jeans: foto('jeans'), waffel: foto('waffel', [0.8, 0.78, 0.74]), leder: foto('leder', [0.34, 0.2, 0.12]), samt: foto('samt', [0.4, 0.04, 0.07]), damast: foto('damast'), paisley: foto('paisley'), cord: foto('streifen'), teppich: foto('teppich'), blaublume: foto('blaublume'), tulpen: foto('tulpen'), ikat: foto('ikat'), goldtupfen: foto('goldtupfen'), karmesin: foto('karmesin'), blattwerk: foto('blattwerk'), streifenblau: foto('streifenblau'), purpur: foto('purpur'), gitterrot: foto('gitterrot'), sonnen: foto('sonnen'), toile: foto('toile'), rosenzweig: foto('rosenzweig'), flicken: foto('flicken'), magenta: foto('magenta'), karton: foto('karton'),
  tuch: foto('leinen', [0.7, 0.16, 0.14], true), papier: foto('papier', [0.93, 0.9, 0.82], true), banner: [FL.tuch, [0.7, 0.16, 0.14]],
  // Gewachsenes
  membran: [FL.membran, [0.3, 0.12, 0.1]], laub: [FL.laub, [0.13, 0.3, 0.09]], gras: [FL.laub, [0.2, 0.4, 0.1]], haut: [FL.haut, [0.62, 0.42, 0.31]], fell: [FL.fell, [0.4, 0.27, 0.16]], schuppen: [FL.schuppen, [0.12, 0.3, 0.12]], reptil: [FL.reptil, [0.3, 0.32, 0.18]], fischhaut: [FL.fisch, [0.2, 0.36, 0.44]], horn: [FL.horn, [0.3, 0.2, 0.11]], flosse: [FL.flosse, [0.5, 0.3, 0.16]], boot: [FL.boot, [0.2, 0.3, 0.3]], auge: [FL.auge, [0.55, 0.34, 0.1]], feder: [FL.feder, [0.45, 0.36, 0.26]], knochen: [FL.putz, [0.86, 0.82, 0.7]], schokolade: [FL.haut, [0.12, 0.045, 0.02]], lebkuchen: [FL.haut, [0.42, 0.2, 0.07]], zucker: [FL.haut, [0.92, 0.5, 0.62]], kaese: [FL.haut, [0.88, 0.6, 0.12]],
  // Licht und Zauber
  glut: [FL.glut, [1, 0.45, 0.12]], licht: [FL.glut, [1, 0.8, 0.5]], neon: [FL.glut, [0.2, 0.85, 1]], schatten: [FL.farbe, [0.006, 0.006, 0.012]], nebel: [FL.glut, [0.3, 0.34, 0.4]], galaxie: [FL.galaxie, [0.2, 0.14, 0.5]], regenbogen: [FL.regenbogen, [0.8, 0.8, 0.8]],
};

/** Was zu einer Haut verschmelzen kann */
const ORGANISCH = new Set([FL.fell, FL.schuppen, FL.haut, FL.feder, FL.stoff, FL.wurzel, FL.reptil, FL.fisch]);

/** Fünf mal sieben Punkte je Zeichen, Zeile für Zeile von oben, je Zeile eine Zahl */
const SCHRIFT = { A: '4AHVHHH', B: 'UHHUHHU', C: 'EHGGGHE', D: 'UHHHHHU', E: 'VGGUGGV', F: 'VGGUGGG', G: 'EHGNHHE', H: 'HHHVHHH', I: 'E44444E', J: '72222IC', K: 'HIKOKIH', L: 'GGGGGGV', M: 'HRLLHHH', N: 'HPLJHHH', O: 'EHHHHHE', P: 'UHHUGGG', Q: 'EHHHLID', R: 'UHHUKIH', S: 'FGGE11U', T: 'V444444', U: 'HHHHHHE', V: 'HHHHHA4', W: 'HHHLLRH', X: 'HHA4AHH', Y: 'HHA4444', Z: 'V1248GV', 0: 'EHJLPHE', 1: '4C4444E', 2: 'EH1248V', 3: 'V2421HE', 4: '26AIV22', 5: 'VGU11HE', 6: '68GUHHE', 7: 'V124888', 8: 'EHHEHHE', 9: 'EHHF12C', '!': '4444404', '?': 'EH12404', '.': '00000CC', '-': '000V000', '&': 'CIKCLID', '+': '044V440', '♥': '0ALHHA4' };
const zeile = (c) => parseInt(c, 32);

export class Former {
  /** @param {object} K Baukasten  @param {function} rnd  @param {number} fein 1 nah, unter 0,5 fern */
  constructor(K, rnd, fein = 1) { this.K = K; this.rnd = rnd; this.fein = fein; this.T = EINS; this.glied = 0; this.zeit = 0; this.voll = 90000; this.rund = 0; this.heft = null; this.hz = null; this.H = null; }
  get zuViel() { return this.K.p.length / 3 > this.voll; }
  _dreh(v) { const { R } = this.T; return [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]]; }
  /** Mitte und Glied des nächsten Stücks, wie _neu sie setzen würde */
  _sitz(m) { const q = this.heft ? this.heft.slice() : auf(this.T, ...m); if (this.hz !== null) q[2] = this.hz; return { glied: this.glied, heft: q, gelenk: this.gelenk }; }
  /** Gehört dieser Körper zur Haut, die gerade entsteht? */
  _haut(l) { return this.H && ORGANISCH.has(l) ? this.H : null; }
  /**
   * Alles Organische in f wird zu einer einzigen Haut verschmolzen (haut.js). ziel: Dreiecke aus der Nähe; weich: wie sehr es fließt;
   * falten: Tiefe der Falten in Metern; kurz: kurzes, glänzendes Fell. Augen, Krallen, Hörner und Stoffbahnen bleiben, was sie sind.
   */
  fleisch(o, f) {
    if (this.H || this.fein < 0.25) { f(); return; } const H = (this.H = new Haut(o)); f(); this.H = null; if (H.leer) return; let A = 0, k = 1e9; for (const T of H.T) if (T.art === 'ei') { A += 12.6 * ((T.r[0] * T.r[1]) ** 1.6 / 3 + (T.r[0] * T.r[2]) ** 1.6 / 3 + (T.r[1] * T.r[2]) ** 1.6 / 3) ** 0.625; k = Math.min(k, T.k); } else for (const S of T.S) A += 3.14 * (S.q0[0] + S.q0[1] + S.q1[0] + S.q1[1]) * 0.5 * S.L; const ziel = (o.ziel || 11000) * (this.fein < 0.5 ? 0.17 : this.fein < 1 ? 0.7 : 1); H.masche = Math.max(1.6 * Math.sqrt(A / ziel), 1e-4); const K = this.K; K.dreht = 0; K.neu(...H.T[0].heft); K.hefte ||= [];
    const zwei = new Map(), hefte = new Map(), doppelt = (v, L) => { const k = v * 64 + L; if (zwei.has(k)) return zwei.get(k); const i = K.p.length / 3; for (const [A, n] of [[K.p, 3], [K.n, 3], [K.s, 4], [K.m, 4]]) for (let q = 0; q < n; q++) A.push(A[v * n + q]); K.s[i * 4] = K.s[v * 4] - (K.s[v * 4] % 64) + L; for (let q = 0; q < 3; q++) K.c.push(F0.get(L)?.[q] ?? K.c[v * 3 + q]); const h = hefte.get(v); if (h) K.hefte.push([i, ...h]); zwei.set(k, i); return i; }, F0 = new Map(); for (const T of H.T) if (!F0.has(T.l)) F0.set(T.l, T.farbe(0.5, 0.25));
    H.bau((p, n, c, l, glied, heft, ge) => { K.dreht = 64 * glied; const v = K.ecke(p[0], p[1], p[2], n[0], n[1], n[2], c, l, o.kurz ? 0.83 : 0.86, ge, 1); if (glied) { K.hefte.push([v, heft[0], heft[1], heft[2]]); hefte.set(v, heft); } return v; }, (a, b, c) => { const s = K.s, la = s[a * 4] % 64, lb = s[b * 4] % 64, lc = s[c * 4] % 64; if (la !== lb || lb !== lc) { const L = la === lb || la === lc ? la : lb; [a, b, c] = [a, b, c].map((v) => (s[v * 4] % 64 === L ? v : doppelt(v, L))); } K.i.push(a, b, c); }); K.dreht = 64 * this.glied;
  }
  /** Federn, Haare, Blätter: was mitten in der Haut für sich bleiben soll */
  lose(f) { const H = this.H; this.H = null; f(); this.H = H; }
  /** Ohren, Finger, Mähnen: verschmelzen nur am Ansatz */
  hart(f) { const h = this.hart_; this.hart_ = true; f(); this.hart_ = h; }
  /** Alles in f gehört zu einem Glied mit dieser Mitte: Fuß und Kralle drehen mit dem Bein */
  an(x, y, z, f) { const a = this.heft; this.heft = auf(this.T, x, y, z); f(); this.heft = a; }
  mit(T, f) { const a = this.T; this.T = T; f(); this.T = a; }
  /** Beginnt ein Stück; es fliegt beim Bauen als Ganzes heran */
  _neu(x = 0, y = 0, z = 0) { const q = this.heft || auf(this.T, x, y, z); if (this.hz !== null) q[2] = this.hz; this.K.dreht = 64 * this.glied; this.K.neu(q[0], q[1], q[2], this.zeit); }
  _e(x, y, z, a, b, c, f, l, g = 0, ku = 0.5, kv = 0.5) { const P = auf(this.T, x, y, z), { R } = this.T, n = Math.hypot(a, b, c) || 1; if (this.rund && !g && l !== FL.tuch && l !== FL.segel && l !== FL.glut) { g = 0.86; ku = kv = 1; } a /= n; b /= n; c /= n; return this.K.ecke(P[0], P[1], P[2], R[0] * a + R[1] * b + R[2] * c, R[3] * a + R[4] * b + R[5] * c, R[6] * a + R[7] * b + R[8] * c, f, l, g, ku, kv); }
  _n(r) { return Math.round(klemm(7 + 5.5 * Math.sqrt(r * this.T.s), 6, 26) * (this.fein < 0.25 ? 0.36 : this.fein < 0.5 ? 0.6 : 1)); }

  /** Quader mit Verjüngung nach oben */
  quader(w, h, t, f, l, { oben = 1, obenZ = oben, g = 0 } = {}) {
    this._neu(); w /= 2; h /= 2; t /= 2; const P = (x, y, z) => [x * w * (y > 0 ? oben : 1), y * h, z * t * (y > 0 ? obenZ : 1)], S = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]];
    const lang = !g && istHolz(l) ? (w >= h && w >= t ? 0 : h >= t ? 1 : 2) : -1; S.forEach((q, i) => this._flach(q.map((v) => P(...v)), f, l, lang === (i < 2 ? 2 : i < 4 ? 0 : 1) ? 0.3 : g));
  }
  /**
   * Ein Leib in einem Stück: vom Rumpf bis zur Nase, ohne Naht. W: Punkte, R: [halbe Breite, halbe Höhe] an jedem Punkt.
   * bauch: Farbe der Unterseite, muster: (t, w) → 0…1 Anteil der zweiten Farbe f2
   */
  leib_(W, R, f, l, { g = 0, bauch = null, f2 = null, muster = null, n = 0 } = {}) {
    const k = this.fein < 0.25 ? 1 : this.fein < 0.5 ? 2 : 4, C = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), P = [], Q = []; for (let i = 0; i < W.length - 1; i++) { const [a, b, c, d] = [Math.max(0, i - 1), i, i + 1, Math.min(W.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k; P.push([0, 1, 2].map((q) => C(W[a][q], W[b][q], W[c][q], W[d][q], t))); Q.push([0, 1].map((q) => Math.max(1e-3, C(R[a][q], R[b][q], R[c][q], R[d][q], t)))); } } P.push(W[W.length - 1]); Q.push(R[R.length - 1]);
    const N = P.length, M = (this.fein < 0.25 ? 0 : n) || Math.max(this.fein < 0.25 ? 4 : 7, this._n(Math.max(...R.map((q) => Math.max(...q)))) + (muster ? 6 : 1)), m = P[N >> 1], e = this.K.p.length / 3, H = this._haut(l); if (!H) this._neu(...m); const v0 = P[1].map((x, q) => x - P[0][q]), quer = Math.abs(v0[0]) > 0.8 * Math.hypot(...v0), XA = []; let X = quer ? [0, 0, -Math.sign(v0[0])] : [1, 0, 0], vorX = X; for (let i = 0; i < N; i++) {
      const p = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)], v = b.map((x, q) => x - a[q]), L = Math.hypot(...v) || 1e-6, u = v.map((x) => x / L), q = X[0] * u[0] + X[1] * u[1] + X[2] * u[2]; let x = X.map((w, j) => w - q * u[j]); const z = Math.hypot(...x); if (z > 0.05) x = x.map((w) => w / z); else { const h = vorX[0] * u[0] + vorX[1] * u[1] + vorX[2] * u[2], y = Math.abs(h) < 0.95 ? vorX.map((w, j) => w - h * u[j]) : [-u[2], 0, u[0]], l2 = Math.hypot(...y) || 1; x = y.map((w) => w / l2); } if (i && x[0] * vorX[0] + x[1] * vorX[1] + x[2] * vorX[2] < 0) x = x.map((w) => -w); vorX = x; if (H) { XA.push(x); continue; } const y = [u[1] * x[2] - u[2] * x[1], u[2] * x[0] - u[0] * x[2], u[0] * x[1] - u[1] * x[0]], [rx, ry] = Q[i], A = Q[Math.max(0, i - 1)], B = Q[Math.min(N - 1, i + 1)], st = -((B[0] + B[1] - A[0] - A[1]) / 2) / L;
      for (let j = 0; j <= M; j++) { const w = (j / M) * 2 * PI, c = Math.cos(w), s = Math.sin(w), nn = [0, 1, 2].map((h) => (x[h] * c) / rx + (y[h] * s) / ry), nl = Math.hypot(...nn) || 1; let F = f; if (bauch) { const h = klemm((-s - 0.25) * 2.2, 0, 1); if (h) F = f.map((o, h2) => o + (bauch[h2] - o) * h); } if (muster && f2) { const h = klemm(muster(i / (N - 1), w / (2 * PI)), 0, 1); if (h) F = F.map((o, h2) => o + (f2[h2] - o) * h); } this._e(p[0] + x[0] * c * rx + y[0] * s * ry, p[1] + x[1] * c * rx + y[1] * s * ry, p[2] + x[2] * c * rx + y[2] * s * ry, nn[0] / nl + u[0] * st, nn[1] / nl + u[1] * st, nn[2] / nl + u[2] * st, F, l, g); } }
    if (H) { const F = (t, w) => { let c = f; if (bauch) { const h = klemm((-Math.sin(w * 2 * PI) - 0.25) * 2.2, 0, 1); if (h) c = f.map((o, i) => o + (bauch[i] - o) * h); } if (muster && f2) { const h = klemm(muster(t, w < 0 ? w + 1 : w), 0, 1); if (h) c = c.map((o, i) => o + (f2[i] - o) * h); } return c; }; H.kette(P.map((p) => auf(this.T, ...p)), Q.map((q) => [q[0] * this.T.s, q[1] * this.T.s]), XA.map((x) => this._dreh(x)), { l, farbe: F, ...this._sitz(m), hart: this.hart_ }); return; }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < M; j++) { const a = e + i * (M + 1) + j, b = a + M + 1; this.K.i.push(a, a + 1, b, a + 1, b + 1, b); }
    for (const [i, s] of [[0, -1], [N - 1, 1]]) { const p = P[i], q = P[i ? i - 1 : 1], d = p.map((x, h) => x - q[h]), a = this.K.p.length / 3, o = e + i * (M + 1); this._e(...p, ...d, f, l, g); for (let j = 0; j < M; j++) this.K.i.push(a, s > 0 ? o + j : o + j + 1, s > 0 ? o + j + 1 : o + j); }
  }
  /** Ebenes Vieleck aus Punkten, eine Seite */
  _flach(e, f, l, g = 0, kanten = true) { const u = e[1].map((v, i) => v - e[0][i]), k = e[e.length - 1].map((v, i) => v - e[0][i]), n = [u[1] * k[2] - u[2] * k[1], u[2] * k[0] - u[0] * k[2], u[0] * k[1] - u[1] * k[0]], a = this.K.p.length / 3, K4 = e.length === 4 && kanten; if (Math.hypot(...n) < 1e-9) return; e.forEach((p, i) => this._e(...p, ...n, f, l, g, K4 ? (i === 1 || i === 2 ? 1 : 0) : 0.5, K4 ? (i > 1 ? 1 : 0) : 0.5)); if (K4 && l !== FL.tuch && l !== FL.segel) this.K.masse(a); for (let i = 1; i < e.length - 1; i++) this.K.i.push(a, a + i, a + i + 1); }

  /** Kugel, Ei, Linse; von, bis: Ausschnitt von oben (0) nach unten (1) */
  kugel_(rx, ry, rz, f, l, { von = 0, bis = 1, g = 0, wild = 0, rund = 0 } = {}) {
    if (this._haut(l) && von === 0 && bis === 1) { const F = this.K.ton(f, 0.02); this.H.ei(this.T.p.slice(), this.T.R, [rx * this.T.s, ry * this.T.s, rz * this.T.s], { l, farbe: () => F, ...this._sitz([0, 0, 0]), hart: this.hart_ }); return; }
    this._neu(); const r = Math.max(rx, ry, rz), n = rund || this._n(r) + 3, m = Math.max(3, Math.round(n * 0.55 * (bis - von) + 1)), e = this.K.p.length / 3, w = wild ? (a, b) => 1 + wild * (Math.sin(a * 3 + this.T.p[0] * 1.7) * Math.sin(b * 4 + this.T.p[2]) + 0.6 * Math.sin(a * 7 + b * 5 + this.T.p[1])) : () => 1;
    for (let j = 0; j <= m; j++) { const b = (von + ((bis - von) * j) / m) * PI, sb = Math.sin(b), cb = Math.cos(b); for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * PI, q = w(a % (2 * PI), b), sa = Math.sin(a), ca = Math.cos(a); this._e(sa * sb * rx * q, cb * ry * q, ca * sb * rz * q, (sa * sb) / rx, cb / ry, (ca * sb) / rz, f, l, g); } }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = e + j * (n + 1) + i, b = a + n + 1; if (j || von > 0) this.K.i.push(a, b, a + 1); if (j < m - 1 || bis < 1) this.K.i.push(a + 1, b, b + 1); }
  }
  /** Augapfel, Blick nach +z. Die Ecken tragen Winkel statt Fläche: Pupille, Iris und Weiß zeichnet der Bildpunkt (oberflaeche.js). schlitz: 0 rund … 1 schmal */
  augapfel(r, f, schlitz = 0) {
    this._neu(); const n = this.fein < 0.5 ? 8 : 18, m = this.fein < 0.5 ? 5 : 11, K = this.K, e = K.p.length / 3; for (let j = 0; j <= m; j++) { const b = (j / m) ** 1.25 * PI * 0.72, s = Math.sin(b), c = Math.cos(b), q = 1 + 0.07 * Math.exp(-((b / 0.55) ** 2)); for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * PI, k = this._e(Math.cos(a) * s * r * q, Math.sin(a) * s * r * q, c * r * q, Math.cos(a) * s, Math.sin(a) * s, c, f, FL.auge, 0.95, i / n, b / PI); K.m[k * 4 + 1] = schlitz; } }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = e + j * (n + 1) + i, b = a + n + 1; K.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  /** Walze, Kegel, Prisma um die Hochachse, Mitte in der Mitte. n: Ecken (0: rund), hohl: ohne Deckel */
  walze_(r0, r1, h, f, l, { n = 0, deckel = true, g = 0, dreh = 0 } = {}) {
    this._neu(); const eck = n > 2, N = eck ? n : this._n(Math.max(r0, r1)), y = h / 2, ny = (r0 - r1) / (h || 1), K = this.K; if (eck) for (let i = 0; i < N; i++) { const a = ((i + 0) / N) * 2 * PI + dreh * G2R, b = ((i + 1) / N) * 2 * PI + dreh * G2R, P = (w, r, v) => [Math.sin(w) * r, v, Math.cos(w) * r], q = [P(a, r0, -y), P(b, r0, -y), P(b, r1, y), P(a, r1, y)]; if (r1 < 1e-3) q.pop(); this._flach(q, f, l, g); } else { const e = K.p.length / 3; for (let i = 0; i <= N; i++) { const a = (i / N) * 2 * PI, s = Math.sin(a), c = Math.cos(a); for (const [r, v, q] of [[r0, -y, 0], [r1, y, 1]]) { const k = this._e(s * r, v, c * r, s, ny, c, f, l, g, 0.5, q); if (!g && (l < 16 || l > 999)) K.walzig(k, i / N, q, 2 * PI * Math.max(r0, r1) * this.T.s, h * this.T.s, ...this._dreh([c, 0, -s])); } } for (let i = 0; i < N; i++) { const a = e + i * 2; K.i.push(a, a + 2, a + 3, a, a + 3, a + 1); } }
    if (deckel) for (const [r, v, s] of [[r1, y, 1], [r0, -y, -1]]) { if (r < 1e-3) continue; const e = K.p.length / 3, gd = !g && istHolz(l) ? 0.3 : g; this._e(0, v, 0, 0, s, 0, f, l, gd); for (let i = 0; i <= N; i++) { const a = (i / N) * 2 * PI + (eck ? dreh * G2R : 0); this._e(Math.sin(a) * r, v, Math.cos(a) * r, 0, s, 0, f, l, gd); if (i) K.i.push(e, s > 0 ? e + i : e + i + 1, s > 0 ? e + i + 1 : e + i); } }
  }
  /** Ring (Torus) in der x-z-Ebene; bogen: 0…1 Anteil des Kreises */
  ring_(R, r, f, l, { bogen = 1, g = 0, ab = 0 } = {}) {
    this._neu(); const N = Math.max(5, Math.round((this._n(R) + 6) * bogen)), M = this.fein < 0.5 ? 5 : Math.max(6, Math.round(this._n(r) * 0.8)), e = this.K.p.length / 3; for (let i = 0; i <= N; i++) { const a = (ab + (i / N) * bogen) * 2 * PI, s = Math.sin(a), c = Math.cos(a); for (let j = 0; j <= M; j++) { const b = (j / M) * 2 * PI, u = Math.cos(b), v = Math.sin(b); this._e(s * (R + r * u), r * v, c * (R + r * u), s * u, v, c * u, f, l, g); } } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = e + i * (M + 1) + j, b = a + M + 1; this.K.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  /** Röhre entlang eines Wegs, vorn r0, hinten r1 dick; bauch: Verdickung in der Mitte. weich: Weg als Kurve */
  rohr_(W, r0, r1, f, l, { g = 0, bauch = 0, weich = true, zu = true } = {}) {
    if (W.length < 2) return; let L = W; if (weich && W.length > 2) { L = []; const n = this.fein < 0.5 ? 2 : 4; for (let i = 0; i < W.length - 1; i++) { const a = W[Math.max(0, i - 1)], b = W[i], c = W[i + 1], d = W[Math.min(W.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; L.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } L.push(W[W.length - 1]); }
    if (this._haut(l)) { const n = L.length, XA = []; let B0 = [1, 0, 0]; for (let i = 0; i < n; i++) { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], v = b.map((x, q) => x - a[q]), D = nach(v), u = [D[1], D[4], D[7]], k = B0[0] * u[0] + B0[1] * u[1] + B0[2] * u[2]; let q = B0.map((x, j) => x - k * u[j]); const w = Math.hypot(...q); q = w > 0.05 ? q.map((x) => x / w) : [D[0], D[3], D[6]]; XA.push(this._dreh(q)); B0 = q; } this.H.kette(L.map((p) => auf(this.T, ...p)), L.map((_, i) => { const t = i / (n - 1), q = (r0 + (r1 - r0) * t + bauch * Math.sin(t * PI)) * this.T.s; return [q, q]; }), XA, { l, farbe: () => f, ...this._sitz(L[n >> 1]), hart: this.hart_ }); return; }
    let weg = 0; for (let i = 1; i < L.length; i++) weg += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1], L[i][2] - L[i - 1][2]); const m = L[L.length >> 1]; this._neu(...m); const N = L.length, M = Math.max(5, Math.round(this._n(Math.max(r0, r1)) * 0.75)), e = this.K.p.length / 3; let B = null; for (let i = 0; i < N; i++) { const p = L[i], a = L[Math.max(0, i - 1)], b = L[Math.min(N - 1, i + 1)], v = b.map((x, q) => x - a[q]), t = i / (N - 1), r = r0 + (r1 - r0) * t + bauch * Math.sin(t * PI), D = nach(v); let ax = [D[0], D[3], D[6]]; const u = [D[1], D[4], D[7]]; if (B) { const k = B[0] * u[0] + B[1] * u[1] + B[2] * u[2]; let q = B.map((x, j) => x - k * u[j]); const w = Math.hypot(...q); if (w > 1e-3) ax = q.map((x) => x / w); } B = ax; const bx = [u[1] * ax[2] - u[2] * ax[1], u[2] * ax[0] - u[0] * ax[2], u[0] * ax[1] - u[1] * ax[0]]; for (let j = 0; j <= M; j++) { const w = (j / M) * 2 * PI, c = Math.cos(w), s = Math.sin(w), n = [0, 1, 2].map((q) => ax[q] * c + bx[q] * s), k = this._e(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, ...n, f, l, g); if (!g && (l < 16 || l > 999)) this.K.walzig(k, j / M, t, 2 * PI * Math.max(r0, r1) * this.T.s, weg * this.T.s, ...this._dreh([0, 1, 2].map((q) => bx[q] * c - ax[q] * s))); } }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < M; j++) { const a = e + i * (M + 1) + j, b = a + M + 1; this.K.i.push(a, a + 1, b, a + 1, b + 1, b); }
    if (zu) for (const [i, s] of [[0, -1], [N - 1, 1]]) { const p = L[i], q = L[i ? i - 1 : 1], n = p.map((x, k) => x - q[k]), a = this.K.p.length / 3, o = e + i * (M + 1); this._e(...p, ...n, f, l, g); for (let j = 0; j < M; j++) this.K.i.push(a, s > 0 ? o + j : o + j + 1, s > 0 ? o + j + 1 : o + j); }
  }
  /** Gedrehter Körper aus einem Umriss [[Radius, Höhe] …] von unten nach oben */
  gedreht_(U, f, l, { g = 0, n = 0 } = {}) { this._neu(0, (U[0][1] + U[U.length - 1][1]) / 2, 0); const N = n || this._n(Math.max(...U.map((u) => u[0]))) + 2, e = this.K.p.length / 3; U.forEach(([r, y], i) => { const a = U[Math.max(0, i - 1)], b = U[Math.min(U.length - 1, i + 1)], nx = b[1] - a[1], ny = a[0] - b[0]; for (let j = 0; j <= N; j++) { const w = (j / N) * 2 * PI, s = Math.sin(w), c = Math.cos(w); this._e(s * r, y, c * r, s * nx, ny, c * nx, f, l, g); } }); for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < N; j++) { const a = e + i * (N + 1) + j, b = a + N + 1; this.K.i.push(a, a + 1, b + 1, a, b + 1, b); } }
  // Diese Körper haben keine Seiten; der Bildpunkt sucht sich seine Oberfläche selbst (stoffe.js: g = 0,86)
  kugel(...a) { this.rund++; this.kugel_(...a); this.rund--; }
  ring(...a) { this.rund++; this.ring_(...a); this.rund--; }
  rohr(...a) { this.rund++; this.rohr_(...a); this.rund--; }
  leib(...a) { this.rund++; this.leib_(...a); this.rund--; }
  gedreht(...a) { this.rund++; this.gedreht_(...a); this.rund--; }
  walze(r0, r1, h, f, l, o = {}) { const w = o.n > 2 ? 0 : 1; this.rund += w; this.walze_(r0, r1, h, f, l, o); this.rund -= w; }
  /** Platte aus einem Umriss [[x, y] …] (gegen den Uhrzeigersinn), Dicke d in z; auch einspringende Ecken */
  platte(U, d, f, l, { g = 0 } = {}) {
    let A = 0; for (let i = 0; i < U.length; i++) { const [a, b] = U[i], [c, e] = U[(i + 1) % U.length]; A += a * e - c * b; } if (A < 0) U = U.slice().reverse(); const mx = U.reduce((s, u) => s + u[0], 0) / U.length, my = U.reduce((s, u) => s + u[1], 0) / U.length; this._neu(mx, my, 0); const h = d / 2, D = dreiecke(U), K = this.K; for (const s of [1, -1]) { const e = K.p.length / 3; for (const [x, y] of U) this._e(x, y, h * s, 0, 0, s, f, l, g); for (const [a, b, c] of D) K.i.push(e + a, e + (s > 0 ? b : c), e + (s > 0 ? c : b)); }
    if (d > 1e-3) for (let i = 0; i < U.length; i++) { const [a, b] = U[i], [c, e] = U[(i + 1) % U.length]; this._flach([[a, b, h], [a, b, -h], [c, e, -h], [c, e, h]], f, l, g, false); }
  }
  /** Dünnes, von beiden Seiten sichtbares Tuch oder Blatt aus einem Gitter von Punkten n × m; Stoffe tuch und laub */
  haut(n, m, P, f, l, { flatter = 0 } = {}) {
    // Senkrecht zur Fläche. In einer Spitze (Blatt, Blüte, Zipfel) fallen alle Punkte einer Reihe zusammen: Dort gibt es keine Richtung, und das Ende bliebe schwarz. Gemessen wird dann ein Stück davor
    const quer = (u, v) => { const b = P(Math.min(1, u + 0.01), v), c = P(u, Math.min(1, v + 0.01)), b0 = P(Math.max(0, u - 0.01), v), c0 = P(u, Math.max(0, v - 0.01)), x = b.map((q, k) => q - b0[k]), y = c.map((q, k) => q - c0[k]), N = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], q = x[0] * x[0] + x[1] * x[1] + x[2] * x[2] + y[0] * y[0] + y[1] * y[1] + y[2] * y[2]; return N[0] * N[0] + N[1] * N[1] + N[2] * N[2] < 1e-6 * q * q ? null : N; };
    // Über 0,8 heißt bei Fotostoffen „rund“: Das bewegt sich nicht (oberflaeche.js · bauOrt)
    const M = P(0.5, 0.5); this._neu(...M); const e = this.K.p.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m, N = quer(u, v) || quer(Math.min(0.94, Math.max(0.06, u)), Math.min(0.94, Math.max(0.06, v))) || [0, 1, 0]; this._e(...P(u, v), ...N, f, l, l > 999 ? Math.min(0.8, flatter * u) : flatter * u, u, v); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = e + i * (m + 1) + j, b = a + m + 1; this.K.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  /** Schrift aus Klötzchen, h: Höhe der Buchstaben; mittig, Fuß bei 0 */
  text(T, h, f, l, { g = 0, tief = 0.22 } = {}) { const Z = [...String(T).toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS')].slice(0, 24), d = h / 7, W = Z.length * 6 * d; Z.forEach((c, i) => { const B = SCHRIFT[c]; if (!B) return; const x0 = -W / 2 + i * 6 * d + d / 2; this.mit(lage(this.T, [x0 + 2.5 * d, 3.5 * d, 0]), () => { this._neu(); }); for (let r = 0; r < 7; r++) { const q = zeile(B[r]); let a = 0; while (a < 5) { if (!((q >> (4 - a)) & 1)) { a++; continue; } let b = a; while (b < 5 && (q >> (4 - b)) & 1) b++; const w = (b - a) * d; this.mit(lage(this.T, [x0 + (a * d) + w / 2, (6 - r + 0.5) * d, 0]), () => { const n = this._neu; this._neu = () => {}; this.quader(w, d, h * tief, f, l, { g }); this._neu = n; }); a = b; } } }); return W; }
}

/** Zerlegt einen einfachen Umriss in Dreiecke (Ohren abschneiden) */
function dreiecke(U) {
  const I = U.map((_, i) => i), o = [], kreuz = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let wache = 0;
  while (I.length > 3 && wache++ < 600) { let ok = false; for (let i = 0; i < I.length; i++) { const p = I[(i + I.length - 1) % I.length], q = I[i], r = I[(i + 1) % I.length], a = U[p], b = U[q], c = U[r]; if (kreuz(a, b, c) <= 1e-9) continue; let leer = true; for (const k of I) { if (k === p || k === q || k === r) continue; const x = U[k]; if (kreuz(a, b, x) >= -1e-9 && kreuz(b, c, x) >= -1e-9 && kreuz(c, a, x) >= -1e-9) { leer = false; break; } } if (!leer) continue; o.push([p, q, r]); I.splice(i, 1); ok = true; break; } if (!ok) break; }
  if (I.length === 3) o.push(I); return o;
}
/** Umrisse für Platten */
export const UMRISS = {
  stern: (r, n = 5, i = 0.42) => Array.from({ length: n * 2 }, (_, k) => { const a = (k / (n * 2)) * 2 * PI + PI / 2, q = k % 2 ? r * i : r; return [Math.cos(a) * q, Math.sin(a) * q]; }),
  herz: (r) => Array.from({ length: 28 }, (_, k) => { const t = (k / 28) * 2 * PI; return [(r / 16) * 16 * Math.sin(t) ** 3 * -1, (r / 16) * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }),
  mond: (r) => [...Array.from({ length: 15 }, (_, k) => { const a = PI / 2 + 0.35 + (k / 14) * (PI * 2 - 1.9 - 0.35); return [Math.cos(a) * r, Math.sin(a) * r]; }), ...Array.from({ length: 13 }, (_, k) => { const a = PI * 2 - 1.2 - (k / 12) * (PI * 2 - 2.5); return [r * 0.42 + Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78]; })],
  blatt: (r) => Array.from({ length: 16 }, (_, k) => { const t = k / 16, a = t * 2 * PI; return [Math.sin(a) * r * 0.42 * (1 + 0.3 * Math.cos(a)), -Math.cos(a) * r]; }),
  vieleck: (r, n = 6) => Array.from({ length: n }, (_, k) => { const a = (k / n) * 2 * PI + PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; }),
  zahnrad: (r, n = 12) => Array.from({ length: n * 4 }, (_, k) => { const a = (k / (n * 4)) * 2 * PI, q = k % 4 < 2 ? r : r * 0.82; return [Math.cos(a) * q, Math.sin(a) * q]; }),
  tropfen: (r) => Array.from({ length: 20 }, (_, k) => { const a = (k / 20) * 2 * PI; return [Math.sin(a) * r * 0.7 * Math.sin(a / 2) ** 1.2, -Math.cos(a) * r]; }),
};
