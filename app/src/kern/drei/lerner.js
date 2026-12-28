// W und L: was eine Welt weiß und wie sie es aus Erlebtem gewinnt.
//
// Erlebt wird eine Folge von Augenblicken (Tat, Zeichen). Eine Erklärung ist eine Auswahl von höchstens drei Unterscheidungen (merker.js) und eine Tafel: Tat + Werte → Zeichen.
// Gesucht sind die knappsten Erklärungen, die allem Erlebten standhalten. Zwei Augenblicke mit gleicher Tat und verschiedenem Zeichen müssen durch mindestens eine der gewählten
// Unterscheidungen getrennt sein. Jede verworfene Erklärung liefert ein solches Paar, und jede neue muss alle gesammelten Paare trennen. Das Paar ist der Kern jeder Erkenntnis:
// zwei Verläufe, die bisher gleich aussahen und verschieden ausgingen.
//
// Alles hängt nur vom Verlauf und der Saat ab. Wer beides aufhebt, bekommt nach einem Neustart dieselbe Lernerin zurück (wissen(), Lerner.aus()).

import { zufall } from '../sprache.js';
import { IMMER, NIE, ZS, ZM, LT, VA, VO, LO, VOR, anfang, grundformen, klasseVon, merkerText, preisVon, weite } from './merker.js';

const DM = 1152, DW = DM / 32, ZMAX = 384, ZW = ZMAX / 32;             // Platz für Unterscheidungen und für trennende Paare
/** Die gewöhnliche Art, aus Erlebtem Erklärungen zu machen. Im Hauptversuch für alle gleich.
 *  Gewogen wird in Bit: Wie lang ist die Erklärung, und wie lang ist das Erlebte, wenn man es mit ihr aufschreibt? Ein neues Feld kostet so viel wie sein erstes Zeichen, eine Bestätigung fast nichts,
 *  eine seltene Ausnahme viel, eine häufige wenig (fest: wie sehr sie damit rechnet, dass ein Feld immer dasselbe zeigt). Auswendiglernen verliert so von selbst gegen eine einfache Regel mit Ausnahmen.
 *  viele: so viele Erklärungen bleiben im Blick · dicht: Ab diesem Anteil einmaliger Felder treten Näherungen gegen genaue Erklärungen an · not: Kostet die beste Erklärung mehr Bit je Augenblick, erfindet sie neue Unterscheidungen · sicher: ab welchem Gewicht sie antwortet
 *  weite: Fragen reichen höchstens so viele Schritte nach einem frischen Anfang. Passt keine Erklärung auf alles Erlebte, muss sie nur noch hierfür gelten: Was keine Frage je berührt, darf niemanden verwirren
 *  (angeregt durch Gl. (3) der dritten Arbeit: Es zählt nur, was mit dem Empfänger überlappt) */
export const L0 = Object.freeze({ name: 'L0', fest: 0.03, dicht: 0.3, not: 0.2, viele: 24, tief: 3, sicher: 0.6, klassen: null, weite: 11 });
/** Kosten eines Zeichens in 1/1024 Bit, als ganze Zahl: So hängt eine Summe nie davon ab, auf welchem Weg sie entstand */
const KO = new Map(); function kosten(q, fest) { const s = `${q}.${fest}`; let T = KO.get(s); if (!T) { T = new Int32Array(256 * 256); for (let n = 0; n < 256; n++) for (let o = 0; o <= n; o++) T[n * 256 + o] = Math.round(-1024 * Math.log2((o + fest) / (n + q * fest))); KO.set(s, T); } return T; }
const bit = (x) => 1 << x, ctz = (x) => 31 - Math.clz32(x & -x);

export class Lerner {
  /** k: Taten · q: Zeichen · L: Lernart · saat · formen: nur diese Unterscheidungen (für innere Welten) */
  constructor(k, q, { L = L0, saat = 1, platz = 256, formen = null, arbeit = null } = {}) {
    this.k = k; this.q = q; this.L = L; this.KO = kosten(q, L.fest); this.saat = saat; this.wuerfel = zufall(saat * 7919 + 17); this.uhr = arbeit || { n: 0 };
    const G = formen || Lerner.grund(k, q); this.formen = G.slice(); this.klein = !!formen; const M = formen ? formen.length + 40 : DM; this.M = M; this.W = Math.ceil(M / 32);
    this.art = new Uint8Array(M); this.c = new Uint8Array(M); this.m1 = new Int32Array(M); this.m2 = new Int32Array(M); this.wt = new Uint8Array(M); this.preis = new Float32Array(M); this.kl = new Uint8Array(M); this.anf = new Uint8Array(M); this.xe = new Int8Array(M); this.ye = new Int8Array(M);
    this.ereignis = []; this.D = 0; for (const m of G) this._dazu(m); this.D0 = this.D; this._ordne();
    this.reg = this.anf.slice(); this.la = new Uint8Array(VOR); this.lo = new Uint8Array(VOR);
    this.platz = platz; this.A = new Uint8Array(platz); this.O = new Uint8Array(platz); this.F = new Uint8Array(platz); this.V = new Uint8Array(platz * M); this.G = new Uint8Array(platz); this.T = 0; this.neu = 1; this.alter = 0; this.eng = false;
    this.tz = new Uint16Array(k * q); this.Z = new Uint32Array(ZMAX * this.W); this.H = new Uint32Array(M * ZW); this.nZ = 0; this.zp = []; this.zo = new Int16Array(ZMAX); this.zn = new Int16Array(ZMAX);
    this.E = [this._tafel(new Int16Array(0))]; this.ueberraschung = -1; this.stand = 0; this.gesucht = 0; this.suchen = 0; this.erweitert = 0; this.letzteWeite = -99; this.beinahe = false; this.mehr = true;
  }
  static grund(k, q) { const s = k * 16 + q; Lerner.G ||= new Map(); let g = Lerner.G.get(s); if (!g) { g = grundformen(k, q); const n = k + q; if (n > 8) g = g.filter((m) => !(m.art === ZS && m.c === 6) && !(m.art === ZM && m.c === 5)); if (n > 9) g = g.filter((m) => !(m.art <= ZM && m.x >= k && m.y >= k)); Lerner.G.set(s, g); } return g; }
  _maske(x) { return x === IMMER ? bit(30) : x === NIE ? 0 : bit(x); }
  _dazu(m) { const i = this.D++; this.art[i] = m.art; this.c[i] = m.c; this.xe[i] = m.x; this.ye[i] = m.y; this.m1[i] = this._maske(m.x); this.m2[i] = this._maske(m.y); this.wt[i] = weite(m, this.k, this.q); this.kl[i] = klasseVon({ ...m, x: m.x >= this.k + this.q ? this.k : m.x, y: m.y >= this.k + this.q ? this.k : m.y }, this.k); this.anf[i] = anfang(m); const g = this.L.klassen; this.preis[i] = preisVon(m, this.k, this.q) + (g ? g[this.kl[i]] : 0); return i; }
  /** Reihenfolge nach Einfachheit; bei Gleichstand entscheidet die Saat, damit keine Tat bevorzugt wird */
  _ordne() { const r = this.wuerfel, z = Float64Array.from({ length: this.D }, () => r()); this.ord = Int16Array.from({ length: this.D }, (_, i) => i).sort((a, b) => this.preis[a] - this.preis[b] || z[a] - z[b]); this.uhr.n += this.D; }
  form(i) { return this.formen[i]; }

  // ───────────────────────────────────────────────────────────────── Erleben ──
  /** Eine frische Kopie der Welt: Alle Unterscheidungen beginnen von vorn, das Wissen bleibt */
  frisch() { this.reg.set(this.anf); this.la.fill(0); this.lo.fill(0); this.neu = 1; this.alter = 0; }
  _weiterZaehlen(reg, a, o) {
    const { D0, D, art, c, m1, m2, ereignis, k, q } = this; let m = bit(30) | bit(a) | bit(k + o); for (let x = 0; x < ereignis.length; x++) { const e = ereignis[x]; if ((e.t < 0 || e.t === a) && reg[e.m] === e.w) m |= bit(k + q + x); }
    const la = this.la, lo = this.lo; for (let i = VOR - 1; i > 0; i--) { la[i] = la[i - 1]; lo[i] = lo[i - 1]; } la[0] = a + 1; lo[0] = o + 1;
    for (let i = 0; i < D; i++) { switch (art[i]) {
      case ZS: if (m & m2[i]) reg[i] = 0; else if (m & m1[i] && reg[i] < c[i]) reg[i]++; break;
      case ZM: if (m & m2[i]) reg[i] = 0; else if (m & m1[i]) reg[i] = reg[i] + 1 === c[i] ? 0 : reg[i] + 1; break;
      case LT: if (m & m1[i]) reg[i] = 1; else if (m & m2[i]) reg[i] = 2; break;
      case VA: reg[i] = la[c[i] - 1]; break; case VO: reg[i] = lo[c[i] - 1]; break; default: if (m & m1[i]) reg[i] = o + 1;
    } }
  }
  /** Tut a, sieht o. @returns {boolean} hat das die beste Erklärung überrascht? */
  erlebe(a, o) {
    if (this.T === this.platz) this._mehrPlatz(); const t = this.T++, M = this.M; this.A[t] = a; this.O[t] = o; this.tz[a * this.q + o]++; this.F[t] = this.neu; this.neu = 0; this.G[t] = Math.min(255, this.alter++); this.V.set(this.reg.subarray(0, this.D), t * M); let top = false; const E = this.E, zaehlt = !this.eng || this.G[t] < this.L.weite;
    if (zaehlt) for (let i = 0; i < E.length; i++) { const e = E[i], z = this._feld(e, a, this.reg); if (i === 0 && e.best[z] >= 0 && e.best[z] !== o) top = true; this._zaehle(e, z, o); }
    this._weiterZaehlen(this.reg, a, o); this.uhr.n += this.D * 2 + E.length * 6; this.stand++;
    if (top) this.ueberraschung = t; if (this._zuWenig(top)) this.suche(); else if (E.length > 1) this._reihe(); return top;
  }
  /** Nachgesucht wird, wenn keine Erklärung mehr passt oder wenn eine abgeschnittene Liste zur Neige geht. Eine vollständige Liste kann durch neue Erlebnisse nur kürzer werden */
  _zuWenig(top) { if (this.E[0].fehler) return this.T - this.gesucht >= 12; let n = 0; for (const e of this.E) if (!e.fehler) n++; return n ? (this.mehr && n < 6) || (top && this.T - this.gesucht >= 6) : top && !this.beinahe || this.T - this.gesucht >= 12; }
  _mehrPlatz() { const n = this.platz * 2, g = (X, w = 1) => { const Y = new Uint8Array(n * w); Y.set(X); return Y; }; this.A = g(this.A); this.O = g(this.O); this.F = g(this.F); this.G = g(this.G); this.V = g(this.V, this.M); this.platz = n; }
  _feld(e, a, r) { let z = a; for (let j = 0; j < e.m.length; j++) z = z * e.w[j] + r[e.m[j]]; return z; }
  /** Trägt ein Zeichen ins Feld ein und rechnet die Länge fort. fehler: Augenblicke, die nicht zum häufigsten Zeichen ihres Feldes passen */
  _zaehle(e, z, o) { const i = z * this.q, b = e.best[z]; if (b < 0) { e.nz++; e.best[z] = o; e.summe[z] = 1; e.zahl[i + o] = 1; e.bit += this.KO[0]; } else { const m = e.zahl[i + b], n = e.zahl[i + o], s = e.summe[z]; e.bit += this.KO[s * 256 + n]; if (s < 255) { e.summe[z]++; e.zahl[i + o]++; } if (o !== b) { if (n + 1 <= m) e.fehler++; if (n + 1 >= m) e.best[z] = o; } } e.rang = e.preis + e.bit / 1024; }

  // ─────────────────────────────────────────────────────────────── Erklären ──
  _leer(m) { let n = this.k, p = 0; const w = new Uint8Array(m.length); for (let j = 0; j < m.length; j++) { w[j] = this.wt[m[j]]; n *= w[j]; p += this.preis[m[j]]; } return { m, w, n, preis: p, rang: p, bit: 0, nz: 0, fehler: 0, zahl: new Uint8Array(n * this.q), summe: new Uint8Array(n), best: new Int8Array(n).fill(-1), kette: null }; }
  /** Baut die Tafel aus allem Erlebten; duldet Widersprüche und zählt sie */
  _tafel(m) { const e = this._leer(m), { V, M, A, O, G } = this, W = this.eng ? this.L.weite : 256; for (let t = 0; t < this.T; t++) { if (G[t] >= W) continue; let z = A[t]; for (let j = 0; j < m.length; j++) z = z * e.w[j] + V[t * M + m[j]]; this._zaehle(e, z, O[t]); } this.uhr.n += this.T * (m.length + 1); return e; }
  /** Hält die Auswahl m allem Erlebten stand? @returns −1 oder die Nummer eines neuen trennenden Paars */
  _pruefe(m) { const { V, M, A, O, G } = this, W = this.eng ? this.L.weite : 256, n = m.length; let gr = this.k; for (let j = 0; j < n; j++) gr *= this.wt[m[j]]; if (!this.erst || this.erst.length < gr) { this.erst = new Int32Array(Math.max(gr, 4096)); this.marke = new Int32Array(this.erst.length); this.mk = 0; } const k = ++this.mk, E = this.erst, S = this.marke;
    for (let t = 0; t < this.T; t++) { if (G[t] >= W) continue; let z = A[t]; for (let j = 0; j < n; j++) z = z * this.wt[m[j]] + V[t * M + m[j]]; if (S[z] !== k) { S[z] = k; E[z] = t; } else if (O[E[z]] !== O[t]) { this.uhr.n += t * (n + 1); return this._paar(E[z], t); } } this.uhr.n += this.T * (n + 1); return -1; }
  /** Zwei Augenblicke, gleiche Tat, verschiedenes Zeichen: Welche Unterscheidungen trennen sie? */
  _paar(s, t) { if (this.nZ === ZMAX) this._vergissPaare(); const { V, M, D, W, Z, H } = this, r = this.nZ++, z0 = r * W, w = r >> 5, b = 1 << (r & 31); Z.fill(0, z0, z0 + W); let c = 0; for (let i = 0; i < D; i++) if (V[s * M + i] !== V[t * M + i]) { Z[z0 + (i >> 5)] |= 1 << (i & 31); H[i * ZW + w] |= b; c++; } this.zp[r] = s * 65536 + t; this.zn[r] = c; let j = r; while (j > 0 && this.zn[this.zo[j - 1]] > c) { this.zo[j] = this.zo[j - 1]; j--; } this.zo[j] = r; // die trennschärfsten Paare zuerst
    this.uhr.n += D; return r; }
  _vergissPaare() { const alt = this.zp.slice(ZMAX / 2, ZMAX); this.nZ = 0; this.H.fill(0); this.zp.length = 0; for (const p of alt) this._paar(p >>> 16, p & 65535); }
  _reihe() { this.E.sort((a, b) => a.rang - b.rang || a.preis - b.preis || this._name(a.m) - this._name(b.m)); }

  /** Sucht die knappsten Erklärungen, die alle Paare trennen und dann allem Erlebten standhalten */
  suche({ grenze = 3e6 } = {}) {
    this.gesucht = this.T; this.suchen++; const { D, W, Z, H, preis, ord, L } = this, bis = this.uhr.n + grenze, viele = L.viele; const gut = [], da = new Set(); for (const e of this.E) if (!e.fehler) { gut.push(e); da.add(this._name(e.m)); } 
    const K = new Uint32Array(W), voll = (m) => { for (let w = 0; w * 32 < this.nZ; w++) { let c = 0; for (const i of m) c |= H[i * ZW + w]; const all = (w + 1) * 32 <= this.nZ ? -1 : (1 << (this.nZ & 31)) - 1; if ((~c & all) !== 0) return false; } return true; };
    // Kandidaten: alle Einzelnen und Paare, die jedes gesammelte Augenblickspaar trennen, die einfachsten zuerst
    let L1 = [], schwelle = Infinity; const HALTE = viele * 8, nimm = (m, p) => { if (p > schwelle) return; L1.push({ m, p }); if (L1.length >= HALTE * 2) { L1.sort((a, b) => a.p - b.p); L1.length = HALTE; schwelle = L1[HALTE - 1].p; } };
    /** K := Unterscheidungen, die alle Paare trennen, die von m noch nicht getrennt sind. @returns Zahl gelesener Zeilen oder −1, wenn keine übrig bleibt */
    const zo = this.zo, rest = (a, b) => { K.fill(0xffffffff); let n = 0; const ha = a * ZW, hb = b * ZW; for (let j = 0; j < this.nZ; j++) { const r = zo[j], w = r >> 5, m = 1 << (r & 31); if ((a >= 0 && H[ha + w] & m) || (b >= 0 && H[hb + w] & m)) continue; n++; let x = 0; const z = r * W; for (let i = 0; i < W; i++) x |= K[i] &= Z[z + i]; if (!x) { this.uhr.n += n * W + j; return -1; } } this.uhr.n += n * W + this.nZ; return n; };
    const pruefe = () => { L1.sort((a, b) => a.p - b.p); for (const x of L1) { if (gut.length >= viele || this.uhr.n > bis) break; const s = this._name(x.m); if (da.has(s)) continue; if (!voll(x.m)) continue; da.add(s); if (this._pruefe(x.m) < 0) gut.push(this._tafel(Int16Array.from(x.m))); } };
    // Sammeln und prüfen im Wechsel: Jede verworfene Erklärung liefert ein neues Paar, das die nächste Sammlung enger macht
    for (let runde = 0; runde < 12; runde++) {
      L1 = []; schwelle = Infinity; const vor = this.nZ; if (!this.nZ) nimm([], 0);
      if (this.nZ && rest(-1, -1) >= 0) for (let w = 0; w < W; w++) { let u = K[w]; while (u) { const i = (w << 5) + ctz(u); u &= u - 1; if (i < D) nimm([i], preis[i]); } }
      if (this.nZ && L.tief > 1) for (let x = 0; x < D; x++) { const a = ord[x]; if (preis[a] * 2 > schwelle || this.uhr.n > bis) break; const n = rest(a, -1); if (n <= 0) continue; for (let w = 0; w < W; w++) { let u = K[w]; while (u) { const i = (w << 5) + ctz(u); u &= u - 1; if (i < D && preis[i] >= preis[a] && i !== a && preis[a] + preis[i] <= schwelle) nimm(a < i ? [a, i] : [i, a], preis[a] + preis[i]); } } }
      this.mehr = L1.length >= HALTE; pruefe(); if (gut.length >= viele) { this.mehr = true; break; } if (!this.mehr && vor) break; if (this.nZ === vor || this.uhr.n > bis) break; // Eine vollständige Liste war schon vollständig: Neue Paare streichen nur daraus
    }
    // Reicht das nicht, dann Dreier: nur aus den Unterscheidungen, die viele Paare trennen
    if (!gut.length && this.nZ && L.tief > 2) for (let runde = 0; runde < 3 && !gut.length && this.uhr.n < bis; runde++) {
      const G = this._trennstarke(32); L1 = []; schwelle = Infinity; const vor = this.nZ; for (let x = 0; x < G.length && this.uhr.n < bis; x++) for (let y = x + 1; y < G.length; y++) { if (preis[G[x]] + preis[G[y]] > schwelle) continue; const n = rest(G[x], G[y]); if (n <= 0) continue; for (let w = 0; w < W; w++) { let u = K[w]; while (u) { const i = (w << 5) + ctz(u); u &= u - 1; if (i < D && i !== G[x] && i !== G[y] && preis[G[x]] + preis[G[y]] + preis[i] <= schwelle) nimm([G[x], G[y], i].sort((p, r) => p - r), preis[G[x]] + preis[G[y]] + preis[i]); } } }
      pruefe(); if (this.nZ === vor) break;
    }
    // Nichts passt auf alles? Dann muss es nur noch dort gelten, wohin Fragen reichen. Paare aus fernen Augenblicken zählen nicht mehr
    if (!gut.length && !this.eng && this.uhr.n < bis && this._fern()) { this.eng = true; const P = this.zp.filter((p) => this.G[p >>> 16] < L.weite && this.G[p & 65535] < L.weite); this.nZ = 0; this.H.fill(0); this.zp.length = 0; for (const p of P) this._paar(p >>> 16, p & 65535); this.E = []; return this.suche({ grenze }); }
    // Passt nur, was fast jeden Augenblick einzeln merkt, dann treten einfachere Erklärungen mit Ausnahmen dagegen an
    if (gut.length && this.nZ && this.T > 20 && Math.min(...gut.map((e) => e.nz)) > L.dicht * this.T) for (const e of this._annaehern()) if (!da.has(this._name(e.m))) gut.push(e);
    this.beinahe = !gut.length; if (!gut.length) for (const e of this._annaehern()) gut.push(e);
    // Bleibt auch die beste Erklärung teuer, fehlt ein Begriff: neue Unterscheidungen aus mehreren Ereignissen erfinden und noch einmal suchen
    if (!this.klein && this.T >= 30 && this.T - this.letzteWeite >= 30 && this.uhr.n < bis) { gut.sort((a, b) => a.rang - b.rang || this._name(a.m) - this._name(b.m)); if (gut[0].bit / 1024 > L.not * this.T + 6) { this.letzteWeite = this.T; const alt = gut.filter((e) => e.m.every((i) => i < this.D0)).map((e) => e.m); if (this.weiter(gut.filter((e) => e.m.every((i) => i < this.D0)))) { this.E = []; const r = this.suche({ grenze }); for (const m of alt) if (!r.some((e) => this._name(e.m) === this._name(m))) r.push(this._tafel(m)); this.E = r; this._reihe(); if (r.length > viele) r.length = viele; return r; } } }
    this.E = gut; this._reihe(); if (this.E.length > viele) this.E.length = viele; return this.E;
  }
  _fern() { for (let t = 0; t < this.T; t++) if (this.G[t] >= this.L.weite) return true; return false; }
  _name(m) { let s = 1; for (const i of m) s = s * 2048 + i; return s; }
  /** Die n Unterscheidungen, die gemessen an ihrer Länge am meisten trennen */
  _trennstarke(n) { const { D, H, preis } = this, w = new Float32Array(D); for (let i = 0; i < D; i++) { let c = 0; for (let j = 0; j * 32 < this.nZ; j++) { let u = H[i * ZW + j]; u -= (u >>> 1) & 0x55555555; u = (u & 0x33333333) + ((u >>> 2) & 0x33333333); c += (((u + (u >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; } w[i] = c / this.nZ - preis[i] * 0.02; } this.uhr.n += D * 4; return Array.from(this.ord).sort((a, b) => w[b] - w[a]).slice(0, n); }
  /** Länge des Erlebten in 1/1024 Bit, wenn man es mit der Auswahl m aufschreibt, ohne die Tafel zu behalten */
  _laenge(m) { const { V, M, A, O, G, q } = this, W = this.eng ? this.L.weite : 256, n = m.length; let gr = this.k; for (let j = 0; j < n; j++) gr *= this.wt[m[j]]; if (!this.lz || this.lz.length < gr * (q + 1)) this.lz = new Uint8Array(Math.max(8192, gr * (q + 1))); const Z = this.lz.fill(0, 0, gr * (q + 1)), a = m[0], b = m[1], c = m[2], wa = this.wt[a], wb = this.wt[b], wc = this.wt[c]; let s = 0;
    for (let t = 0; t < this.T; t++) { if (G[t] >= W) continue; const v = t * M; let z = A[t] * wa + V[v + a]; if (n > 1) z = z * wb + V[v + b]; if (n > 2) z = z * wc + V[v + c]; z *= q + 1; const x = Z[z + q]; s += this.KO[x * 256 + Z[z + O[t]]]; if (x < 255) { Z[z + q] = x + 1; Z[z + O[t]]++; } } this.uhr.n += this.T * 2 + (gr >> 2); return s; }
  /** Die kürzesten Erklärungen, Ausnahmen erlaubt: erst einzelne, dann die besten mit einer zweiten und dritten */
  _annaehern() {
    const K = this._trennstarke(Math.min(this.D, 160)), wert = (m) => { let p = 0; for (const i of m) p += this.preis[i]; return p + this._laenge(m) / 1024; }, ab = (x, y) => x.w - y.w || this._name(x.m) - this._name(y.m), E1 = K.map((i) => ({ m: [i], w: wert([i]) })).sort(ab), da = new Set(), E2 = [], E3 = [], neu = (m, i, Z) => { if (m.includes(i)) return; const n = [...m, i].sort((a, b) => a - b), s = this._name(n); if (da.has(s)) return; da.add(s); Z.push({ m: n, w: wert(n) }); };
    for (const e of E1.slice(0, 5)) for (const f of E1.slice(0, 30)) neu(e.m, f.m[0], E2); E2.sort(ab); if (this.L.tief > 2) for (const e of E2.slice(0, 3)) for (const f of E1.slice(0, 24)) neu(e.m, f.m[0], E3); return [...E1.slice(0, 6), ...E2.slice(0, 8), ...E3.sort(ab).slice(0, 6)].sort(ab).slice(0, 12).map((x) => this._tafel(Int16Array.from(x.m)));
  }

  // ──────────────────────────────────────────────────── Eine neue Messgröße aus mehreren Ereignissen ──
  /** Erfindet Ereignisse der Form „Tat a, während Unterscheidung m den Wert w hat“ und daraus neue Unterscheidungen. Behalten wird, was offene Widersprüche trennt */
  weiter(nahe) {
    if (!nahe.length) return false;
    const { k, q, M } = this, frei = 29 - k - q, basis = [...new Set(nahe.slice(0, 3).flatMap((e) => [...e.m]))].filter((i) => i < this.D0).slice(0, 4); if (!basis.length || frei < 4) return false;
    // Offene Widersprüche: Paare, die die beste Näherung nicht trennt
    const e0 = nahe[0], P = []; { const erst = new Map(); for (let t = 0; t < this.T && P.length < 60; t++) { if (this.eng && this.G[t] >= this.L.weite) continue; let z = this.A[t]; for (let j = 0; j < e0.m.length; j++) z = z * e0.w[j] + this.V[t * M + e0.m[j]]; for (let o = 0; o < q; o++) if (o !== this.O[t] && erst.has(z * q + o)) P.push([erst.get(z * q + o), t]); erst.set(z * q + this.O[t], t); } } if (P.length < 2) return false;
    const EV = []; for (const m of basis) for (let w = 0; w < this.wt[m]; w++) for (let t = -1; t < k; t++) EV.push({ t, m, w }); const G = [];
    const formen = (x) => { const L = []; for (const c of [1, 2, 3]) { L.push({ art: ZS, x, y: NIE, c }); L.push({ art: ZS, x: IMMER, y: x, c }); } L.push({ art: ZM, x, y: NIE, c: 2 }, { art: ZM, x, y: NIE, c: 3 }); for (let a = 0; a < k + q; a++) L.push({ art: ZS, x, y: a, c: 1 }, { art: ZS, x: a, y: x, c: 1 }, { art: LT, x: a, y: x, c: 0 }, { art: LT, x, y: a, c: 0 }); return L; };
    // Jedes Ereignis einzeln durch den Verlauf: Welche seiner Unterscheidungen trennt offene Paare?
    const x0 = k + q, FO = formen(x0), n = FO.length, r = new Uint8Array(n), a0 = Uint8Array.from(FO, anfang), S = new Uint8Array(this.T * n);
    const EB = 1 << 29, um = (x) => (x === IMMER ? 1 << 30 : x === NIE ? 0 : x === x0 ? EB : 1 << x), b1 = Int32Array.from(FO, (f) => um(f.x)), b2 = Int32Array.from(FO, (f) => um(f.y)), ar = Uint8Array.from(FO, (f) => f.art), cc = Uint8Array.from(FO, (f) => f.c), basisMaske = new Int32Array(this.T); for (let t = 0; t < this.T; t++) basisMaske[t] = (1 << 30) | (1 << this.A[t]) | (1 << (k + this.O[t]));
    const { V, A, F, T } = this; for (const ev of EV) { let hat = 0; for (let t = 0; t < T; t++) if ((ev.t < 0 || ev.t === A[t]) && V[t * M + ev.m] === ev.w) hat++; if (hat < 2 || hat > T - 2) { this.uhr.n += T; continue; }
      for (let t = 0; t < T; t++) { if (F[t]) r.set(a0); const s0 = t * n; let m = basisMaske[t]; if ((ev.t < 0 || ev.t === A[t]) && V[t * M + ev.m] === ev.w) m |= EB; for (let i = 0; i < n; i++) { const v = r[i]; S[s0 + i] = v; if (ar[i] === LT) { if (m & b1[i]) r[i] = 1; else if (m & b2[i]) r[i] = 2; } else if (m & b2[i]) r[i] = 0; else if (m & b1[i]) { if (ar[i] === ZS) { if (v < cc[i]) r[i] = v + 1; } else r[i] = v + 1 === cc[i] ? 0 : v + 1; } } }
      this.uhr.n += T * n; for (let i = 0; i < n; i++) { let c = 0; for (let j = 0; j < P.length; j++) if (S[P[j][0] * n + i] !== S[P[j][1] * n + i]) c++; if (c > P.length * 0.35) G.push({ ev, i, c }); } }
    if (!G.length) return false; G.sort((a, b) => b.c - a.c || a.i - b.i); const nr = new Map(), neu = [], EN = []; for (const g of G) { const s = `${g.ev.t}.${g.ev.m}.${g.ev.w}`; if (!nr.has(s)) { if (nr.size >= Math.min(frei, 14)) continue; nr.set(s, nr.size); EN.push(g.ev); } const x = x0 + nr.get(s), f = FO[g.i]; neu.push({ ...f, x: f.x === x0 ? x : f.x, y: f.y === x0 ? x : f.y }); if (this.D0 + neu.length >= Math.min(M, this.D0 + 160)) break; }
    // Erst jetzt, wo etwas Brauchbares da ist, weichen die früheren Erfindungen
    this.erweitert++; if (this.D > this.D0) { this.D = this.D0; this.formen.length = this.D0; for (let i = this.D0; i < M; i++) this.H.fill(0, i * ZW, (i + 1) * ZW); } this.ereignis = EN; for (const m of neu) { this.formen.push(m); this._dazu(m); } this._nachrechnen(); return true;
  }
  /** Rechnet alle Unterscheidungen durch den ganzen Verlauf nach, sammelt die Paare neu */
  _nachrechnen() { const { M, D } = this, reg = this.reg, la = this.la.slice(), lo = this.lo.slice(); reg.set(this.anf); this.la.fill(0); this.lo.fill(0); for (let t = 0; t < this.T; t++) { if (this.F[t]) { reg.set(this.anf); this.la.fill(0); this.lo.fill(0); } this.V.set(reg.subarray(0, D), t * M); this._weiterZaehlen(reg, this.A[t], this.O[t]); } if (this.neu) { reg.set(this.anf); this.la.set(la); this.lo.set(lo); } this.uhr.n += this.T * D; const P = this.zp.slice(0, this.nZ); this.nZ = 0; this.zp.length = 0; this.H.fill(0); for (const p of P) this._paar(p >>> 16, p & 65535); this._ordne(); this.E = []; }

  // ─────────────────────────────────────────────────────────── Vorhersagen ──
  /** Alles, was man mitführen muss, um eine Erklärung laufen zu lassen: ihre Unterscheidungen und die, an denen deren Ereignisse hängen */
  _kette(e) { if (e.kette) return e.kette; const n = this.k + this.q, K = [], nimm = (i) => { if (K.includes(i)) return; for (const x of [this.xe[i], this.ye[i]]) if (x >= n) nimm(this.ereignis[x - n].m); K.push(i); }; for (const i of e.m) nimm(i); const ev = []; for (const i of K) for (const x of [this.xe[i], this.ye[i]]) if (x >= n && !ev.some((v) => v.x === x)) { const v = this.ereignis[x - n]; ev.push({ x, t: v.t, p: K.indexOf(v.m), w: v.w, b: bit(x) }); } let zeichen = false; for (const i of K) { const a = this.art[i]; if (a === VO || a === LO) zeichen = true; else if (a !== VA) for (const x of [this.xe[i], this.ye[i]]) if (x >= this.k && x < n) zeichen = true; }
    return (e.kette = { K: Int16Array.from(K), ev, zeichen, ort: Int8Array.from(e.m, (i) => K.indexOf(i)), lag: K.some((i) => this.art[i] === VA || this.art[i] === VO), alles: e.w.every((w) => w > 0) }); }
  /** Lässt eine Erklärung einen Plan durchspielen. frisch: aus einer neuen Welt, sonst vom jetzigen Augenblick. aus[i]: Zeichen oder −1 (unbekannt). @returns erste unbekannte Stelle oder Länge */
  spiele(e, plan, n, frisch, aus, felder = null) {
    const K = this._kette(e), R = RG, la = LAG, lo = LOG, nk = K.K.length, { art, c, m1, m2, k, q } = this; let von = frisch; const setze = () => { for (let i = 0; i < nk; i++) R[i] = von ? this.anf[K.K[i]] : this.reg[K.K[i]]; if (K.lag) for (let i = 0; i < VOR; i++) { la[i] = von ? 0 : this.la[i]; lo[i] = von ? 0 : this.lo[i]; } }; setze(); let erste = n;
    for (let s = 0; s < n; s++) { const a = plan[s]; if (a === k) { von = true; setze(); aus[s] = -2; if (felder) felder[s] = -1; continue; } let z = a; for (let j = 0; j < K.ort.length; j++) z = z * e.w[j] + R[K.ort[j]]; let o = e.best[z]; if (felder) felder[s] = z; aus[s] = o; if (o < 0) { if (s < erste) erste = s; if (K.zeichen) { for (let i = s + 1; i < n; i++) { aus[i] = -1; if (felder) felder[i] = -1; } break; } o = 0; }
      let m = bit(30) | bit(a) | bit(k + o); for (const v of K.ev) if ((v.t < 0 || v.t === a) && R[v.p] === v.w) m |= v.b; if (K.lag) { for (let i = VOR - 1; i > 0; i--) { la[i] = la[i - 1]; lo[i] = lo[i - 1]; } la[0] = a + 1; lo[0] = o + 1; }
      for (let i = 0; i < nk; i++) { const d = K.K[i]; switch (art[d]) { case ZS: if (m & m2[d]) R[i] = 0; else if (m & m1[d] && R[i] < c[d]) R[i]++; break; case ZM: if (m & m2[d]) R[i] = 0; else if (m & m1[d]) R[i] = R[i] + 1 === c[d] ? 0 : R[i] + 1; break; case LT: if (m & m1[d]) R[i] = 1; else if (m & m2[d]) R[i] = 2; break; case VA: R[i] = la[c[d] - 1]; break; case VO: R[i] = lo[c[d] - 1]; break; default: if (m & m1[d]) R[i] = o + 1; } } }
    this.uhr.n += n * (nk * 2 + 3); return erste;
  }
  /** Gewicht der i-ten Erklärung gegenüber der besten */
  gewicht(i) { const d = this.E[i].rang - this.E[0].rang; return d > 30 ? 0 : 2 ** -d; }
  /** Antwort auf „frisch anfangen, das alles tun: Was zeigt sich am Ende?“ Der Löser ist für alle derselbe. @returns {{ o: Zeichen oder −1, p }} */
  antworte(folge, hoechst = 12) { const n = folge.length, S = new Float64Array(this.q + 1), E = this.E; let alle = 0; for (let i = 0; i < Math.min(hoechst, E.length); i++) { const w = this.gewicht(i); if (w < 1e-6) break; alle += w; this.spiele(E[i], folge, n, true, AUS, FELD_); const o = AUS[n - 1]; if (o < 0) S[this.q] += w; else if (!E[i].fehler) S[o] += w; else { const z = FELD_[n - 1] * this.q; let s = 0; for (let x = 0; x < this.q; x++) s += E[i].zahl[z + x]; for (let x = 0; x < this.q; x++) S[x] += (w * E[i].zahl[z + x]) / s; } } let b = -1, m = 0; for (let o = 0; o < this.q; o++) if (S[o] > m) { m = S[o]; b = o; } return b < 0 || m / (alle || 1) < this.L.sicher ? { o: -1, p: m / (alle || 1), b } : { o: b, p: m / alle, b }; }

  /** Wie viel ist ihr Wissen auf diese Frage wert? Gewicht auf dem richtigen Zeichen, minus das halbe Gewicht auf falschen. Unbekanntes zählt null: Nichtwissen ist besser als ein Irrtum */
  gewichtAuf(folge, o, hoechst = 8) { const n = folge.length, E = this.E; let alle = 0, s = 0; for (let i = 0; i < Math.min(hoechst, E.length); i++) { const w = this.gewicht(i); if (w < 1e-3) break; alle += w; this.spiele(E[i], folge, n, true, AUS); s += AUS[n - 1] === o ? w : AUS[n - 1] < 0 ? 0 : -0.5 * w; } return s / alle; }

  // ───────────────────────────────────────────────────── Aufheben, teilen, abschreiben ──
  /** Alles, was nötig ist, um genau so weiterzumachen: Verlauf, Paare und die Erklärungen in ihrer Reihenfolge */
  wissen() { return { k: this.k, q: this.q, L: this.L.name, saat: this.saat, wuerfel: this.wuerfel.stand(), A: Array.from(this.A.subarray(0, this.T)), O: Array.from(this.O.subarray(0, this.T)), F: Array.from(this.F.subarray(0, this.T)), neu: this.neu, ev: this.ereignis.map((e) => [e.t, e.m, e.w]), nf: this.formen.slice(this.D0).map((m) => [m.art, m.x, m.y, m.c]), ord: Array.from(this.ord), zp: this.zp.slice(0, this.nZ), E: this.E.map((e) => Array.from(e.m)), z: [this.ueberraschung, this.stand, this.gesucht, this.suchen, this.erweitert, this.letzteWeite, this.beinahe ? 1 : 0, this.mehr ? 1 : 0, this.eng ? 1 : 0], formen: this.klein ? this.formen.slice(0, this.D0).map((m) => [m.art, m.x, m.y, m.c]) : null }; }
  static aus(w, { L = L0, arbeit = null } = {}) {
    const um = ([art, x, y, c]) => ({ art, x, y, c }), l = new Lerner(w.k, w.q, { L, saat: w.saat, platz: Math.max(64, w.A.length + 32), formen: w.formen ? w.formen.map(um) : null }); for (const [t, m, v] of w.ev) l.ereignis.push({ t, m, w: v }); for (const m of w.nf) { l.formen.push(um(m)); l._dazu(um(m)); } l.reg.set(l.anf); l.la.fill(0); l.lo.fill(0);
    l.eng = !!w.z[8]; for (let t = 0; t < w.A.length; t++) { if (w.F[t]) { l.reg.set(l.anf); l.la.fill(0); l.lo.fill(0); l.alter = 0; } l.G[t] = Math.min(255, l.alter++); l.A[t] = w.A[t]; l.O[t] = w.O[t]; l.tz[w.A[t] * w.q + w.O[t]]++; l.F[t] = w.F[t]; l.V.set(l.reg.subarray(0, l.D), t * l.M); l._weiterZaehlen(l.reg, w.A[t], w.O[t]); } l.T = w.A.length; if (w.neu) l.frisch(); else l.neu = 0; l.ord = Int16Array.from(w.ord); for (const p of w.zp) l._paar(Math.floor(p / 65536), p % 65536); l.E = w.E.map((m) => l._tafel(Int16Array.from(m)));
    [l.ueberraschung, l.stand, l.gesucht, l.suchen, l.erweitert, l.letzteWeite] = w.z; l.beinahe = !!w.z[6]; l.mehr = !!w.z[7]; l.wuerfel.setze(w.wuerfel); l.uhr = arbeit || { n: 0 }; return l;
  }
  /** Eine Tochter bekommt eine kleinere Lernerin: dieselbe Vergangenheit, aber nur die Unterscheidungen, um die es gerade geht */
  tochter(auswahl, { saat = 1, dazu = 48, arbeit = this.uhr } = {}) {
    const n = this.k + this.q, I = [], nimm = (i) => { if (I.includes(i) || this.xe[i] >= n || this.ye[i] >= n) return; I.push(i); }; for (const i of auswahl) nimm(i); const r = zufall(saat * 31 + 5); for (let j = 0; j < dazu * 2 && I.length < auswahl.length + dazu; j++) { const g = Math.floor(r() ** 2 * this.D0); nimm(this.ord[g] < this.D0 ? this.ord[g] : g); }
    const l = new Lerner(this.k, this.q, { L: this.L, saat, platz: this.T + 48, formen: I.map((i) => this.formen[i]), arbeit }), M = l.M; for (let t = 0; t < this.T; t++) for (let j = 0; j < I.length; j++) l.V[t * M + j] = this.V[t * this.M + I[j]]; l.A.set(this.A.subarray(0, this.T)); l.O.set(this.O.subarray(0, this.T)); l.F.set(this.F.subarray(0, this.T)); l.G.set(this.G.subarray(0, this.T)); l.alter = this.alter; l.eng = this.eng; l.tz.set(this.tz); l.T = this.T; for (let j = 0; j < I.length; j++) l.reg[j] = this.reg[I[j]]; l.la.set(this.la); l.lo.set(this.lo); l.neu = this.neu; l.uhr.n += this.T * I.length;
    for (let r = Math.max(0, this.nZ - 48); r < this.nZ; r++) l._paar(this.zp[r] >>> 16, this.zp[r] & 65535); const um = new Map(I.map((i, j) => [i, j])); l.E = []; for (const e of this.E) if (e.m.every((i) => um.has(i)) && l.E.length < 12) { const m = Int16Array.from(e.m, (i) => um.get(i)).sort(); l.E.push(this.L.viele && l._tafel(m)); } if (!l.E.length) l.suche({ grenze: 4e5 }); else l._reihe(); l.gesucht = l.T; l.herkunft = I; return l;
  }
  erklaerungText(e, T = null, S = null) { const n = this.k + this.q, F = {}; const ev = (x) => { const v = this.ereignis[x - n]; return `„${v.t < 0 ? 'etwas getan' : T?.[v.t] ?? `T${v.t + 1}`}, während ${merkerText(this.formen[v.m], this.k, T, S)} = ${v.w}“`; }; for (const i of e.m) for (const x of [this.xe[i], this.ye[i]]) if (x >= n) F[x] = ev(x); return e.m.length ? [...e.m].map((i) => merkerText(this.formen[i], this.k, T, S, F)).join(' und ') : 'nur die Tat selbst'; }
}
const RG = new Uint8Array(16), LAG = new Uint8Array(VOR), LOG = new Uint8Array(VOR), AUS = new Int8Array(64), FELD_ = new Int32Array(64);
