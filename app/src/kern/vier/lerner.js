// L4: die Lernerin aus GENESIS III+ (../drei/lerner.js, unverändert), erweitert um Merkwerke. Eine Erklärung darf jetzt auch Gedächtnisse benutzen, die nicht angeboren sind.
//
// Woher die Merkwerke kommen, entscheidet nicht diese Datei. Sie sorgt nur dafür, dass ein Merkwerk wie jede andere Unterscheidung mitläuft, gewogen wird, Pläne durchspielt, aufgehoben und wiederhergestellt wird.

import { IMMER, NIE, ZS, ZM, LT, VA, VO, VOR, merkerText } from '../drei/merker.js';
import { L0, Lerner } from '../drei/lerner.js';
import { MW, werkform } from './merkwerk.js';
import { alsWerkzeug, baueTafeln, kinder } from './zustandstafel.js';
import { sucheStuecke } from './bauen.js';
import { GRUNDSTUECKE, paarungen } from './fundus.js';
import { baupreis } from './preis.js';
import { anprobe } from './leihe.js';
import { alsWerk, anfaenge, sucheZellen, zelleName } from './zelle.js';

/** Zusätze zur Lernart: tafel: ab welchem Augenblick sie eigene Zustandstafeln baut (0: nie) · takt: frühestens nach so vielen Augenblicken wieder · paesse, genau: Mühe je Bau · tafeln: so viele Fassungen bleiben im Blick · dazu: Aufpreis in Bit gegenüber angeborenen Begriffen */
export const L4 = Object.freeze({ ...L0, name: 'L4', sperre: false, tafel: 8, takt: 4, paesse: 10, genau: 600, umbau: 0, art: null, kinder: 0, tafeln: 6, dazu: 0, zellen: 0, breit: 1, zutakt: 12, zab: 12, basis: 6, starts: 4, strafe: 0, mild: 1, bau: 0, bautakt: 14, bauab: 12, baumenge: 6e6, baugenau: false, baufehl: true, erfahrung: 0, breit2: 0, breitab: 40, breittakt: 60, breitmenge: 4e7, weiterbau: 0, weiterab: 50, weitertakt: 30, weitermenge: 2e7, flink: false, klettern: 0, farben: 0, farbab: 20, farbtakt: 16 });
const ZW = 12, bit = (x) => 1 << x, RG = new Uint8Array(24), RS = new Uint8Array(24), LAG = new Uint8Array(VOR), LOG = new Uint8Array(VOR);
export class Lerner4 extends Lerner {
  constructor(k, q, o = {}) { super(k, q, { L: L4, ...o }); this.mw = []; this.mz = new Uint8Array(this.M); this.werke = []; this.tief_ = 0; this.letzteTafel = -99; this.gebaut = 0; }
  /** Nimmt ein Merkwerk auf. x: { w, B } ein Werkzeug mit Besetzung oder { x } ein besetzter Ausdruck aus dem Baukasten · preis in Bit */
  nimmWerk(x, B, preis) { if (B !== undefined) x = { w: x, B }; const m = werkform(x, this.k, this.q, preis ?? x.preis); if (!m) return -1; this.formen.push(m); return this._dazu(m); }
  _dazu(m) {
    if (m.art !== MW) return super._dazu(m); this.mw ||= []; const i = this.D++; this.art[i] = MW; this.c[i] = m.c; this.xe[i] = NIE; this.ye[i] = NIE; this.m1[i] = 0; this.m2[i] = 0; this.wt[i] = m.c; this.kl[i] = 0; this.anf[i] = m.aus ? m.aus[m.s0] : m.s0; if (this.mz) this.mz[i] = m.s0; this.preis[i] = m.preis; this.mw.push(i); return i;
  }
  /** Jede Ausnahme kostet einen Aufpreis: In einer Welt, in der dasselbe immer dasselbe zeigt, ist eine Erklärung mit Ausnahmen fast sicher falsch */
  _zaehle(e, z, o) { super._zaehle(e, z, o); if (e.fehler) e.rang += this.L.strafe * e.fehler; }
  _weiterZaehlen(reg, a, o) { super._weiterZaehlen(reg, a, o); const M = this.mw; if (!M?.length) return; const e = a * this.q + o; for (let j = 0; j < M.length; j++) { const i = M[j]; if (i >= this.D) break; const m = this.formen[i], z = (this.mz[i] = m.tab[e * m.n + this.mz[i]]); reg[i] = m.aus ? m.aus[z] : z; } }
  frisch() { super.frisch(); for (const i of this.mw || []) this.mz[i] = this.formen[i].s0; }
  /** Wirft alle erfundenen Unterscheidungen weg, auch die Merkwerke */
  _leereErfundenes() { const ZW = this.H.length / this.M; this.D = this.D0; this.formen.length = this.D0; this.H.fill(0, this.D0 * ZW); this.ereignis = []; this.mw = []; }
  _kette(e) { if (e.kette) return e.kette; const K = super._kette(e); K.mw = []; for (let j = 0; j < K.K.length; j++) { const i = K.K[j]; if (this.art[i] === MW) { const m = this.formen[i]; K.mw.push({ j, i, tab: m.tab, n: m.n, aus: m.aus, s0: m.s0 }); if (m.zeichen) K.zeichen = true; } } return K; }
  /** Wie viel eine Erklärung gegenüber der besten zählt. mild > 1: Auch etwas längere behalten Gewicht */
  gewicht(i) { const d = (this.E[i].rang - this.E[0].rang) / this.L.mild; return d > 30 ? 0 : 2 ** -d; }
  /** Was sie genau so schon erlebt hat: Derselbe Lauf von einem frischen Anfang aus zeigte dieses Zeichen. −1: nie so erlebt · −2: einmal so, einmal anders */
  erlebtes(folge) { const { A, O, F, T } = this, n = folge.length; let o = -1; for (let s = 0; s + n <= T; s++) { if (!F[s]) continue; let i = 0; while (i < n && A[s + i] === folge[i] && (!i || !F[s + i])) i++; if (i < n) continue; const x = O[s + n - 1]; if (o < 0) o = x; else if (o !== x) return -2; } this.uhr.n += T; return o; }
  /** Eine Antwort darf der eigenen Messung nie widersprechen, auch dann nicht, wenn die widerlegende Beobachtung die allerletzte war und zum Umdenken keine Zeit mehr blieb */
  antworte(folge, hoechst = 12) { const r = super.antworte(folge, hoechst); if (!this.L.sperre) return r; const o = this.erlebtes(folge); return o === -1 || o === r.o ? r : o < 0 ? { o: -1, p: r.p, b: r.b, gesperrt: r.o } : { o, p: 1, b: o, gesperrt: r.o }; }
  /** Wie in ../drei/lerner.js, dazu die Merkwerke */
  spiele(e, plan, n, frisch, aus, felder = null) {
    const K = this._kette(e); if (!K.mw.length) return super.spiele(e, plan, n, frisch, aus, felder); const R = RG, la = LAG, lo = LOG, nk = K.K.length, { art, c, m1, m2, k, q } = this; let von = frisch; const setze = () => { for (let i = 0; i < nk; i++) R[i] = von ? this.anf[K.K[i]] : this.reg[K.K[i]]; for (let j = 0; j < K.mw.length; j++) RS[j] = von ? K.mw[j].s0 : this.mz[K.mw[j].i]; if (K.lag) for (let i = 0; i < VOR; i++) { la[i] = von ? 0 : this.la[i]; lo[i] = von ? 0 : this.lo[i]; } }; setze(); let erste = n;
    for (let s = 0; s < n; s++) { const a = plan[s]; if (a === k) { von = true; setze(); aus[s] = -2; if (felder) felder[s] = -1; continue; } let z = a; for (let j = 0; j < K.ort.length; j++) z = z * e.w[j] + R[K.ort[j]]; let o = e.best[z]; if (felder) felder[s] = z; aus[s] = o; if (o < 0) { if (s < erste) erste = s; if (K.zeichen) { for (let i = s + 1; i < n; i++) { aus[i] = -1; if (felder) felder[i] = -1; } break; } o = 0; }
      let m = bit(30) | bit(a) | bit(k + o); for (const v of K.ev) if ((v.t < 0 || v.t === a) && R[v.p] === v.w) m |= v.b; if (K.lag) { for (let i = VOR - 1; i > 0; i--) { la[i] = la[i - 1]; lo[i] = lo[i - 1]; } la[0] = a + 1; lo[0] = o + 1; }
      for (let i = 0; i < nk; i++) { const d = K.K[i]; switch (art[d]) { case ZS: if (m & m2[d]) R[i] = 0; else if (m & m1[d] && R[i] < c[d]) R[i]++; break; case ZM: if (m & m2[d]) R[i] = 0; else if (m & m1[d]) R[i] = R[i] + 1 === c[d] ? 0 : R[i] + 1; break; case LT: if (m & m1[d]) R[i] = 1; else if (m & m2[d]) R[i] = 2; break; case VA: R[i] = la[c[d] - 1]; break; case VO: R[i] = lo[c[d] - 1]; break; case MW: break; default: if (m & m1[d]) R[i] = o + 1; } }
      const ex = a * q + o; for (let j = 0; j < K.mw.length; j++) { const x = K.mw[j], y = (RS[j] = x.tab[ex * x.n + RS[j]]); R[x.j] = x.aus ? x.aus[y] : y; } }
    this.uhr.n += n * (nk * 2 + 3); return erste;
  }
  wissen() { const w = super.wissen(); w.nf = this.formen.slice(this.D0).map((m) => (m.art === MW ? { ...m.von, preis: m.preis } : [m.art, m.x, m.y, m.c])); w.vier = [this.letzteTafel, this.gebaut, this.werke.map((x) => x.quelle || null), this.werke.map((x) => [x.nr ?? null, x.T || null]), this.erfragt || []]; return w; }
  static aus(w, { L = L4, arbeit = null } = {}) {
    const um = (m) => (Array.isArray(m) ? { art: m[0], x: m[1], y: m[2], c: m[3] } : werkform(m, w.k, w.q, m.preis)), l = new Lerner4(w.k, w.q, { L, saat: w.saat, platz: Math.max(64, w.A.length + 32), formen: w.formen ? w.formen.map(um) : null }); for (const [t, m, v] of w.ev) l.ereignis.push({ t, m, w: v }); for (const m of w.nf) { const f = um(m); l.formen.push(f); l._dazu(f); } l.reg.set(l.anf); l.la.fill(0); l.lo.fill(0);
    l.eng = !!w.z[8]; for (let t = 0; t < w.A.length; t++) { if (w.F[t]) { l.reg.set(l.anf); l._werkeFrisch(); l.la.fill(0); l.lo.fill(0); l.alter = 0; } l.G[t] = Math.min(255, l.alter++); l.A[t] = w.A[t]; l.O[t] = w.O[t]; l.tz[w.A[t] * w.q + w.O[t]]++; l.F[t] = w.F[t]; l.V.set(l.reg.subarray(0, l.D), t * l.M); l._weiterZaehlen(l.reg, w.A[t], w.O[t]); } l.T = w.A.length; if (w.neu) l.frisch(); else l.neu = 0; l.ord = Int16Array.from(w.ord); for (const p of w.zp) l._paar(Math.floor(p / 65536), p % 65536); l.E = w.E.map((m) => l._tafel(Int16Array.from(m)));
    [l.ueberraschung, l.stand, l.gesucht, l.suchen, l.erweitert, l.letzteWeite] = w.z; l.beinahe = !!w.z[6]; l.mehr = !!w.z[7]; l.wuerfel.setze(w.wuerfel); l.uhr = arbeit || { n: 0 }; [l.letzteTafel, l.gebaut] = w.vier || [-99, 0]; l.werke = l.mw.map((i, j) => ({ ...l.formen[i].von, preis: l.formen[i].preis, quelle: w.vier?.[2]?.[j] || null, nr: w.vier?.[3]?.[j]?.[0] ?? undefined, T: w.vier?.[3]?.[j]?.[1] || undefined, i })); l.erfragt = (w.vier?.[4] || []).slice(); return l;
  }
  _werkeFrisch() { for (const i of this.mw) this.mz[i] = this.formen[i].s0; }
  /** Wie in ../drei/lerner.js, dazu die inneren Lagen der Merkwerke */
  _nachrechnen() { const { M, D } = this, reg = this.reg, la = this.la.slice(), lo = this.lo.slice(); const los = () => { reg.set(this.anf); this._werkeFrisch(); this.la.fill(0); this.lo.fill(0); }; los(); for (let t = 0; t < this.T; t++) { if (this.F[t]) los(); this.V.set(reg.subarray(0, D), t * M); this._weiterZaehlen(reg, this.A[t], this.O[t]); } if (this.neu) { reg.set(this.anf); this._werkeFrisch(); this.la.set(la); this.lo.set(lo); } this.uhr.n += this.T * D; const P = this.zp.slice(0, this.nZ); this.nZ = 0; this.zp.length = 0; this.H.fill(0); for (const p of P) this._paar(p >>> 16, p & 65535); this._ordne(); this.E = []; }

  // ──────────────────────────────────────────────────────────── Eigene Begriffe ──
  /** Ersetzt die Merkwerke in der Liste. Erfundene Ereignisse davor bleiben. L: [{ w, B, preis, … }] */
  setzeWerke(L) {
    const { M, V, T, A, O, F, q } = this, von = this.mw.length ? this.mw[0] : this.D; for (const i of this.mw) this.H.fill(0, i * ZW, (i + 1) * ZW); this.D = von; this.formen.length = von; this.mw = []; this.werke = []; const paare = this.zp.slice(0, this.nZ);
    for (const x of L) { if (this.D >= M) break; const i = this.nimmWerk(x); if (i < 0) continue; const m = this.formen[i], { n, tab, aus } = m; this.werke.push({ ...x, i }); let s = m.s0; for (let t = 0; t < T; t++) { if (F[t]) s = m.s0; V[t * M + i] = aus ? aus[s] : s; s = tab[(A[t] * q + O[t]) * n + s]; } if (this.neu) s = m.s0; this.mz[i] = s; this.reg[i] = aus ? aus[s] : s; for (let r = 0; r < paare.length; r++) if (V[(paare[r] >>> 16) * M + i] !== V[(paare[r] & 65535) * M + i]) { this.H[i * ZW + (r >> 5)] |= 1 << (r & 31); this.Z[r * this.W + (i >> 5)] |= 1 << (i & 31); } else this.Z[r * this.W + (i >> 5)] &= ~(1 << (i & 31)); }
    this.uhr.n += T * L.length * 2; this._ordne();
  }
  suche(o) { this.tief_++; const r = super.suche(o); this.tief_--; if (!this.tief_ && this.L.tafel && !this.klein) { this._tafeln(); return this.E; } return r; }
  weiter(nahe) { const mw = this.mw, W = this.werke; this.mw = []; if (!super.weiter(nahe)) { this.mw = mw; return false; } this.werke = []; this.setzeWerke(W); return true; }
  erlebe(a, o) { const top = super.erlebe(a, o); if (this.L.tafel && !this.klein && this.T >= this.L.tafel && this.T - this.letzteTafel >= this.L.takt && (this.E[0].fehler || !this.werke.length || this.werke.some((x) => this.E.some((e) => e.fehler && e.m.includes(x.i))))) this._tafeln(); return top; }
  /** Baut eigene Begriffe aus dem Verlauf und stellt sie neben die anderen Erklärungen */
  _tafeln() {
    const { L, T } = this; if (T < L.tafel || T - this.letzteTafel < L.takt) return; this.letzteTafel = T; this.gebaut++; const B = [...Array(this.k).keys()], alt = this.E.filter((e) => e.m.every((i) => this.art[i] !== MW)), neu = [], best = alt[0]?.rang ?? Infinity;
    if (L.tafeln) { const stark = L.farben && T >= L.farbab && (T - (this.letzteFarben ?? -99) >= L.farbtakt || this.E[0].fehler); if (stark) this.letzteFarben = T; const M = baueTafeln(this, { paesse: L.paesse, genau: L.genau, umbau: L.umbau, art: L.art, saat: this.saat + T, viele: L.tafeln, flink: L.flink, klettern: L.klettern, farben: stark ? L.farben : 0 }); if (L.kinder && M.length) { const da = new Set(M.map((m) => JSON.stringify(m.D))); for (const x of kinder(this, M[0], { viele: L.kinder, art: L.art })) if (!da.has(JSON.stringify(x.D))) M.push(x); }
      for (const m of M) { const w = alsWerkzeug(m, this.k); if (w) neu.push({ w, B, preis: m.bit + L.dazu, quelle: m.anders ? 'kind' : 'tafel' }); } }
    // Der Baukasten: Stücke aus dem Regal an den eigenen Verlauf legen, sooft die Erklärung noch teuer ist oder gerade widerlegt wurde
    if (L.bau && this.stuecke?.length && T >= L.bauab && (T - (this.letzterBau ?? -99) >= L.bautakt || (L.baufehl && (this.gebautes || []).some((x) => x.fehl)))) { this.letzterBau = T; this.gebautes = sucheStuecke(this, this.stuecke, { menge: L.baumenge, viele: L.bau, grenze: best, genau: L.baugenau }); } for (const x of this.gebautes || []) neu.push({ ...x, quelle: 'bau', nr: x.nr, g: x });
    // Die große Runde: Passt nach einer Weile nichts Kurzes, wird einmal alles Kleine durchprobiert, auch was sich noch nie bewährt hat. Teuer, darum selten
    if (L.breit2 && this.alles_?.length && T >= L.breitab && T - (this.letzteBreite ?? -999) >= L.breittakt) { const e0 = this.E[0]; if (e0.fehler || e0.m.some((i) => this.werke.some((x) => x.i === i && x.quelle === 'tafel')) || e0.bit / 1024 > L.not * T) { this.letzteBreite = T; this.breites = sucheStuecke(this, this.alles_, { menge: L.breitmenge, viele: L.breit2, grenze: best, genau: L.breitgenau ?? true, jeStueck: 2 }); } } for (const x of this.breites || []) neu.push({ ...x, quelle: 'breit', nr: 5e5 + x.nr, g: x });
    // Weiterbauen: Was hier halb passt, bekommt ein Teil dazu. Nur wenn es nach einer Weile noch keine genaue kurze Erklärung gibt
    if (L.weiterbau && this.gebautes?.length && T >= L.weiterab && T - (this.letztesWeiter ?? -99) >= L.weitertakt) { const e0 = this.E[0], roh = e0.fehler || e0.m.some((i) => this.werke.some((x) => x.i === i && x.quelle === 'tafel')); if (roh) { this.letztesWeiter = T; const da = new Set(), S = []; for (const g of this.gebautes.slice(0, L.weiterbau)) { const st = this.stuecke.find((x) => x.nr === g.nr) || (this.eigene || []).find((x) => x.nr === g.nr); if (!st) continue; for (const B of GRUNDSTUECKE) for (const p of paarungen(st.x, B)) { const j = JSON.stringify(p.x); if (!da.has(j)) { da.add(j); S.push({ nr: 1e6 + S.length, x: p.x, preis: st.preis + baupreis(p.x) - baupreis(st.x) }); } } } this.eigene = S; const M = sucheStuecke(this, S, { menge: L.weitermenge, viele: 6, grenze: best, genau: L.weitergenau ?? true }); this.weitergebaut = (this.weitergebaut || 0) + 1; this.eigenes = M; } } for (const x of this.eigenes || []) neu.push({ ...x, quelle: 'eigen', nr: x.nr, g: x });
    // Geliehenes: jedes Werkzeug aus dem Regal an den eigenen Verlauf legen
    if (this.regal?.length && T - (this.letzteLeihe ?? -99) >= (L.leihtakt || 12)) { this.letzteLeihe = T; this.geliehen = anprobe(this, this.regal, { viele: L.leihe || 8, grenze: best }); } for (const x of this.geliehen || []) neu.push({ ...x, quelle: 'regal' });
    // Zellen: von den besten bisherigen und aus dem Nichts, immer nur ein Grund auf einmal
    if (L.zellen && T >= L.zab) { const sucht = T - (this.letzteZelle ?? -99) >= L.zutakt || (this.zellen || []).some((x) => x.fehl); if (sucht) { this.letzteZelle = T; const basis = [-1, ...new Set(this.E.slice(0, 4).flatMap((e) => [...e.m]).filter((i) => i < this.D0))].slice(0, 1 + L.basis), starts = [...(this.zellen || []).slice(0, L.starts).map((x) => x.z), ...anfaenge(this.k, this.q)]; this.zellen = sucheZellen(this, { starts, basis, breit: L.breit, viele: L.zellen, saat: this.saat + T }).map((c) => ({ z: c.z, bei: c.bei, p: c.p, x: alsWerk(c.z, this.k, this.q) })).filter((c) => c.x); }
      for (const c of this.zellen || []) neu.push({ w: c.x.w, B: c.x.B, preis: c.p, quelle: 'zelle', bei: c.bei, c }); }
    this.setzeWerke(neu); const E = alt, da = new Set(E.map((e) => this._name(e.m))); for (const x of this.werke) { const m = Array.isArray(x.bei) ? [...x.bei, x.i] : x.bei >= 0 ? [x.bei, x.i] : [x.i], n = this._name(m); if (da.has(n)) continue; da.add(n); const e = this._tafel(Int16Array.from(m)); if (x.c) x.c.fehl = e.fehler > 0; if (x.g) x.g.fehl = e.fehler > 0; E.push(e); } this.E = E; if (!E.length) this.E = [this._tafel(new Int16Array(0))]; this._reihe(); if (this.E.length > L.viele) this.E.length = L.viele;
  }
  /** Rechnet den ganzen Verlauf für neu aufgenommene Unterscheidungen ab Nummer von nach */
  nachgerechnet(von) { this._nachrechnen(); return this.D - von; }
}
export { IMMER, NIE };
