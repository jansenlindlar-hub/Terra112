// Der Suchmotor des Schreibwerks in JavaScript: die Referenz. Denselben Ablauf gibt es ein zweites Mal in C (tools/kern6/wasm/motor.c, läuft als WebAssembly), nur schneller. Beide müssen Schritt für Schritt dasselbe finden
// und dasselbe zählen; das prüft tools/kern6/pruefe-motor.mjs.
//
// Ein Programm hat bis zu drei Speicher (Zahl oder Liste) und je Taste höchstens eine Zeile je Speicher; „sonst“ gilt für alle Tasten ohne eigene Zeile. Zwei Augenblicke mit gleicher Taste und verschiedenem Zeichen müssen
// verschiedene Speicher haben. Der erste Verstoß ist ein Gegenbeispiel, und jede Reparatur muss genau dieses Gegenbeispiel auflösen: eine Zeile neu schreiben, eine ändern, einen Speicher dazunehmen oder einen Baustein aus der
// eigenen Bibliothek einsetzen. Dazu gehören: eine Zeile einwickeln (die neue Rechnung bekommt das Ergebnis der alten, so entstehen beliebig tiefe eigene Funktionen) und den Anfangswert eines Speichers setzen. So wächst ein Programm an seinen Fehlern. Gesucht wird nach Länge (Preis in Bit nach der eigenen Erfahrung) plus einem Aufschlag für jeden noch unerklärten Augenblick.
//
// Zwei Lesarten: 0 = je Taste eine Ablesung vom Speicher vor dem Druck · 1 = eine gemeinsame Ablesung vom Speicher nach dem Druck. In Lesart 1 müssen auch verschiedene Tasten zusammenpassen.
import { FEHL } from './ausdruck.js';
import { Listenbaum } from './listen.js';
export const NVMAX = 3, BAND = 1.5, GROSS = 1 << 20, BANDE = 16;
/** Gezählte Schritte je Handgriff, an der Laufzeit des schnellen Motors geeicht (siehe docs/kern6/EICHUNG.md): Ein Schritt soll hier so lange dauern wie ein Schritt in den Kernen IV und V */
export const KOST = Object.freeze({ zug: 180, neu: 120, probe: 18, sim: 9, lauf: 9, speicher: 9, band: 60, lese: 6, blick: 18 });
/** Grenzen beim Ablesen: teuerste Ablesung einer Zahl, einer Listenfunktion, zweier Zahlen; höchstens so viele Klassen */
export const LESE = Object.freeze({ ein: 8, liste: 5, zwei: 7, paar: 6, breit: 40, klassen: 64, zahlen: 8 });
const l2 = Math.log2, R = new Int32Array(3); let marke = 0, NEUES = null, WIEDER = null; const M0 = new Int32Array(4096), E0 = new Int32Array(4096), NZ = new Uint8Array(4096 * 8);
/** Was kostet das Erlebte, wenn man es mit den Speichern eines Programms aufschreibt? Ein neues Feld (Taste und Speicher) kostet nach dem, was dieselbe Taste in anderen Feldern zeigte, eine Bestätigung fast nichts, ein Widerspruch viel. In Bit; [erste Male, Wiederholungen], Zeile: wie oft bisher, Spalte: davon dieses Zeichen */
const TAB = new Map(); export function tabellen(q) { let T = TAB.get(q); if (!T) { const a = new Float64Array(65536), b = new Float64Array(65536); for (let n = 0; n < 256; n++) for (let o = 0; o <= n; o++) { a[n * 256 + o] = -l2((o + 0.4) / (n + 0.4 * q)); b[n * 256 + o] = -l2((o + 0.03) / (n + 0.03 * q)); } TAB.set(q, (T = [a, b])); } return T; }
class Halde { constructor() { this.L = []; } get n() { return this.L.length; } rein(x) { const L = this.L; let i = L.push(x) - 1; while (i > 0) { const j = (i - 1) >> 1; if (L[j].r <= x.r) break; L[i] = L[j]; i = j; } L[i] = x; } raus() { const L = this.L, a = L[0], x = L.pop(); if (L.length) { let i = 0; for (;;) { let j = 2 * i + 1; if (j >= L.length) break; if (j + 1 < L.length && L[j + 1].r < L[j].r) j++; if (L[j].r >= x.r) break; L[i] = L[j]; i = j; } L[i] = x; } return a; } }
/** Wer liest wen: Ein Speicher kann genau einen Partner lesen (w in seinen Zeilen) */
export const partner = (w, nv, neue) => (neue === 1 ? (nv === 0 ? [1] : [...w, 0]) : [...w, ...(neue === 2 ? [nv + 1, nv] : [nv + 1, nv, nv])]);

export class JsMotor {
  constructor() { this.art = 'js'; }
  neu(k, q, X, { kappa = 0.4, breite = 60000, lese = LESE } = {}) {
    this.kl = null;
    this.lese = lese;
    this.k = k; this.K = k + 1; this.q = q; this.X = X; this.kappa = kappa; this.breite = breite; this.B = new Listenbaum(); this.lk = l2(k + 1); this.uhr = 0; this.saat = 12345 + k * 7 + q; this.wander = null; this.A = []; this.O = []; this.von_ = []; this.ep = []; this.T = 0; this.halde = new Halde(); this.da = new Set(); this.zahl = { geprueft: 0, geschrieben: 0, erweitert: 0 }; { const T = tabellen(q); NEUES = T[0]; WIEDER = T[1]; } this.S = [new Int32Array(1024), new Int32Array(1024), new Int32Array(1024)]; this.folgeN = null; this.eigen = new Map(); this.naechste = X.zeilenzahl + 2;
    for (const m of [0, 1]) this._neu({ m, bm: 0, nv: 0, typ: [], w: [], s: [], L: [], preis: X.lesart[m], aus: [] }, X.lesart[m]); return this;
  }
  erlebe(a, o, frisch) { const t = this.T++; this.A.push(a); this.O.push(o); if (frisch || !t) this.ep.push([t, t + 1]); else this.ep.at(-1)[1] = t + 1; this.von_.push(this.ep.at(-1)[0]); this.folgeN = null; if (t >= 1023) throw new Error('Verlauf zu lang'); }
  /** Anfang des Verlaufs, in dem Augenblick t liegt */
  von(t) { return this.von_[t]; }
  _folge() { return (this.folgeN ||= this.ep.slice().sort((x, y) => x[1] - x[0] - (y[1] - y[0]) || x[0] - y[0])); }
  /** Ein Schritt aller Speicher aus den alten Werten. Schreibt nach R */
  _schritt(P, a, v) { const { K, B } = this, { L, nv, w } = P; for (let i = 0; i < nv; i++) { const x = L[i * K + a] || L[i * K + K - 1]; let n = v[i]; if (x) { const p = w[i]; n = x.f(v[i], p < nv ? v[p] : 0, a, x.c, x.d, B); if (n === FEHL || n > GROSS || n < -GROSS) return false; } R[i] = n; } v[0] = R[0]; if (nv > 1) v[1] = R[1]; if (nv > 2) v[2] = R[2]; return true; }
  /** Läuft durch alles Erlebte, die kurzen Verläufe zuerst, zählt Verstöße und merkt sich je Augenblick die Speicher in S. @returns {{ kon: [s, t] | null, fehler, ungueltig }} */
  lauf(P) {
    const { A, O, S } = this, { nv, m: art, s: s0 } = P, E = this._folge(), m = ++marke; let kon = null, fehler = 0, n = 0; this.zahl.geprueft++; const v = [0, 0, 0], je = KOST.lauf + KOST.speicher * nv;
    for (const [von, bis] of E) { v[0] = s0[0] || 0; v[1] = s0[1] || 0; v[2] = s0[2] || 0; for (let t = von; t < bis; t++) {
      if (art && nv && !this._schritt(P, A[t], v)) { this.uhr += (n + 1) * je; return { kon, fehler: 1e6, ungueltig: true }; } const a = art ? 15 : A[t]; let h = (Math.imul(Math.imul(v[0] + 7, 0x9e3779b1) ^ Math.imul(v[1] + 3, 0x85ebca6b) ^ Math.imul(v[2] + 5, 0xc2b2ae35) ^ Math.imul(a + 1, 0x27d4eb2f), 0x9e3779b1) >>> 20), s = -1; while (M0[h] === m) { const x = E0[h]; if ((art || A[x] === a) && S[0][x] === v[0] && S[1][x] === v[1] && S[2][x] === v[2]) { s = x; break; } h = (h + 1) & 4095; } S[0][t] = v[0]; S[1][t] = v[1]; S[2][t] = v[2]; n++;
      if (s < 0) { M0[h] = m; E0[h] = t; } else if (O[s] !== O[t]) { fehler++; if (!kon) kon = [s, t]; }
      if (!art && nv && !this._schritt(P, a, v)) { this.uhr += n * je; return { kon, fehler: 1e6, ungueltig: true }; }
    } } this.uhr += n * je; return { kon, fehler, ungueltig: false };
  }
  // ── Wandern ──
  /** Wie lauf, aber gemessen in Bit (siehe tabellen) und mit einem zufällig gezogenen Verstoß. Schreibt nach mess: [Bits, Verstöße, s, t]. @returns false, wenn das Programm ungültig ist */
  _messe(P, mess, grenze = Infinity) {
    const { A, O, S, q } = this, { nv, m: art, s: s0 } = P, E = this._folge(), m = ++marke, Fe = new Int32Array(17 * 9), kn = (g) => (g < 255 ? g : 255), v = [0, 0, 0], je = KOST.lauf + KOST.speicher * nv + 6; let bits = 0, n = 0, z = 0, ks = -1, kt = -1; this.zahl.geprueft++;
    for (const [von, bis] of E) { v[0] = s0[0] || 0; v[1] = s0[1] || 0; v[2] = s0[2] || 0; for (let t = von; t < bis; t++) {
      if (art && nv && !this._schritt(P, A[t], v)) { this.uhr += (n + 1) * je; return false; } const a = art ? 15 : A[t]; let h = (Math.imul(Math.imul(v[0] + 7, 0x9e3779b1) ^ Math.imul(v[1] + 3, 0x85ebca6b) ^ Math.imul(v[2] + 5, 0xc2b2ae35) ^ Math.imul(a + 1, 0x27d4eb2f), 0x9e3779b1) >>> 20), s = -1; while (M0[h] === m) { const x = E0[h]; if ((art || A[x] === a) && S[0][x] === v[0] && S[1][x] === v[1] && S[2][x] === v[2]) { s = x; break; } h = (h + 1) & 4095; } S[0][t] = v[0]; S[1][t] = v[1]; S[2][t] = v[2]; n++;
      const o = O[t], c = h * 8; if (s < 0) { M0[h] = m; E0[h] = t; NZ.fill(0, c, c + 8); NZ[c + o] = 1; const f = a * 9; bits += NEUES[kn(Fe[f + 8]) * 256 + kn(Fe[f + o])]; Fe[f + 8]++; Fe[f + o]++; } else { let g = 0; for (let i = 0; i < q; i++) g += NZ[c + i]; bits += WIEDER[g * 256 + NZ[c + o]]; if (g < 255) NZ[c + o]++; if (O[s] !== o) { z++; if (this._wurf(z) === 0) { ks = s; kt = t; } } } if (bits > grenze) { this.uhr += n * je; return false; }
      if (!art && nv && !this._schritt(P, a, v)) { this.uhr += n * je; return false; }
    } } this.uhr += n * je; mess[0] = bits; mess[1] = z; mess[2] = ks; mess[3] = kt; return true;
  }
  _los() { this.saat = (this.saat + 0x6d2b79f5) | 0; let t = Math.imul(this.saat ^ (this.saat >>> 15), 1 | this.saat); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; }
  _wurf(n) { return this._los() % n; }
  /** Welche Tafel gilt beim Ziehen für welche Taste? -1: die allgemeine */
  setzeLagen(L) { this.kl = L; }
  _tafel(c, g, typ) { const l = this.kl?.[c] ?? -1; return l < 0 ? this.X.M[g].S[typ] : this.X.LK.T[l][g][typ]; }
  _ziehe(S) { const u = (this._los() / 4294967296) * S[S.length - 1]; let a = 0, b = S.length - 1; while (a < b) { const m = (a + b) >> 1; if (S[m] > u) b = m; else a = m + 1; } return a; }
  /** Eine zufällige Änderung an P, die den Verstoß [s, t] treffen kann. @returns neues Programm mit Preis oder null */
  _aendere(P, tasten) {
    const { K, k, lk } = this, g = P.m, X = this.X.M[g], { nv, L } = P, w = this._wurf(100), i = nv ? this._wurf(nv) : 0, c = this._wurf(100) < 78 ? tasten[this._wurf(tasten.length)] : k, mit = (Q, p) => ({ m: g, bm: Q.bm ?? P.bm, s: Q.s ?? P.s, nv: Q.nv ?? nv, typ: Q.typ ?? P.typ, w: Q.w ?? P.w, L: Q.L ?? L, aus: P.aus, preis: P.preis + p });
    if (!nv || (w >= 88 && nv < NVMAX)) { const typ = this._los() / 4294967296 < X.typI ? 'i' : 'l', x = X.Z[typ][this._ziehe(this._tafel(c, g, typ))]; if (x.fam.w && (!nv || P.typ[0] !== 'i')) return null; if (x.fam.a && c < k) return null; const N = [...L, ...Array(K).fill(null)]; N[nv * K + c] = x; return mit({ bm: P.bm, s: [...P.s, 0], nv: nv + 1, typ: [...P.typ, typ], w: partner(P.w, nv, 1), L: N }, x.p[g] + X.neuerSpeicher[typ] + lk + X.neuBauen); }
    const j = i * K + c, alt = L[j], bau = (P.bm >> i) & 1, typ = P.typ[i], zurueck = alt ? (bau ? lk : -alt.p[g]) : lk, setz = (x) => { const N = L.slice(); N[j] = x; return N; };
    if (w < 52) { const x = X.Z[typ][this._ziehe(this._tafel(c, g, typ))]; if (x === alt || (x.fam.w && (nv < 2 || P.typ[P.w[i]] !== 'i')) || (x.fam.a && c < k)) return null; return mit({ L: setz(x) }, x.p[g] + zurueck); }
    if (w < 60) { if (!alt) return null; return mit({ L: setz(null) }, bau ? 1 + lk : -alt.p[g] - lk); }
    if (w < 70) { if (!alt || alt === BLEIBT || (alt.tief || 0) >= 2 || this.X.huelle > 9) return null; const x = X.Z[typ][this._ziehe(this._tafel(c, g, typ))]; if (!x.fam.v || (x.fam.w && (nv < 2 || P.typ[P.w[i]] !== 'i'))) return null; return mit({ L: setz(this._behalte(this._huelle(alt, x))) }, x.p[g] + this.X.huelle); }
    if (w < 78) { if (!alt || !alt.nachbar) return null; const x = alt.nachbar[this._wurf(4)]; if (!x) return null; return mit({ L: setz(x) }, x.p[g] + (bau ? lk : -alt.p[g])); }
    if (w < 83) { if (typ !== 'i' || !X.anfang.length) return null; const [z, p] = X.anfang[this._wurf(X.anfang.length)], n = P.s[i] === z ? 0 : z; return mit({ s: P.s.map((y, h) => (h === i ? n : y)) }, (n ? p : 0) - (P.s[i] && !bau ? X.anfangspreis(P.s[i]) : 0)); }
    { const d = this._wurf(k), x = L[i * K + d]; if (!x || x === alt || c === d) return null; return mit({ L: setz(x) }, x.p[g] + zurueck); }
  }
  /** Ein Anfang zum Überarbeiten: leer, ein Baustein mit gewürfelten Rollen oder eines der besten bisherigen Programme */
  _anfang(elite) {
    const { k, K } = this, w = this._wurf(100); if (w < 35 && elite.length) return elite[this._wurf(elite.length)]; const m = this._los() / 4294967296 < this.X.lesart0 ? 0 : 1, X = this.X.M[m], P = { m, bm: 0, nv: 0, typ: [], w: [], s: [], L: [], preis: this.X.lesart[m], aus: [] }; if (w < 60 || !X.bausteine.length) return P;
    const b = X.bausteine[this._ziehe(X.SB)], n = b.typ.length; if (b.rollen > k) return P; const R = Array.from({ length: k }, (_, i) => i); for (let i = 0; i < b.rollen; i++) { const j = i + this._wurf(k - i); [R[i], R[j]] = [R[j], R[i]]; } const Q = Array(n * K).fill(null); for (const [i, rolle, x] of b.zeilen) Q[i * K + (rolle < 0 ? k : R[rolle])] = x; let l = 1; for (let i = 0; i < b.rollen; i++) l *= k - i; return { m, bm: (1 << n) - 1, nv: n, typ: b.typ.slice(), w: partner([], 0, n), s: b.s.slice(0, n), L: Q, preis: P.preis + b.p + b.pk + l2(l), aus: [b.id] };
  }
  /** Überarbeitet ganze Programme: Ein zufälliger Verstoß, eine Handvoll Änderungen, die beste bleibt. Wer lange nicht besser wird, fängt neu an. @returns ein Programm ohne Verstoß | null, wenn die Uhr abgelaufen ist */
  wandere(ende) {
    const W = this.wander || (this.wander = { P: null, f: Infinity, ruhe: 0, elite: [], vorher: Infinity }), m = [0, 0, 0, 0], x = [0, 0, 0, 0]; while (this.uhr < ende) {
      if (!W.P || W.ruhe > 14) { if (W.P && W.beste) this._elite(W.beste, W.bf); W.P = this._anfang(W.elite); W.ruhe = 0; W.beste = null; W.bf = Infinity; if (!this._messe(W.P, m)) { W.P = null; continue; } W.f = W.P.preis + m[0]; W.k = m.slice(); }
      if (W.k[1] === 0) { const P = W.P; W.ruhe = 99; if (this._name(P) !== W.zuletzt) { W.zuletzt = this._name(P); this.lauf(P); return { ...P }; } continue; }
      const s = W.k[2], t = W.k[3], tasten = []; for (let i = this.von_[s]; i < s + W.P.m; i++) if (!tasten.includes(this.A[i])) tasten.push(this.A[i]); for (let i = this.von_[t]; i < t + W.P.m; i++) if (!tasten.includes(this.A[i])) tasten.push(this.A[i]); if (!tasten.length) { W.ruhe = 99; continue; }
      let bf = Infinity, bP = null, bk = null; for (let v = 0; v < 24; v++) { this.uhr += KOST.probe * 2; const Q = this._aendere(W.P, tasten); if (!Q || Q.preis > W.bf + 12) continue; if (!this._messe(Q, x, (bf < W.f + 30 ? bf : W.f + 30) - Q.preis)) continue; const f = Q.preis + x[0]; if (f < bf) { bf = f; bP = Q; bk = x.slice(); } }
      if (!bP) { W.ruhe += 2; if (!this._messe(W.P, m)) W.P = null; else W.k = m.slice(); continue; } if (bf < W.f - 0.01 || this._wurf(100) < 25) { W.P = bP; W.f = bf; W.k = bk; } else { if (this._messe(W.P, m)) W.k = m.slice(); } if (bf < W.bf - 0.01) { W.bf = bf; W.beste = bP; W.ruhe = 0; } else W.ruhe++;
    } return null;
  }
  _elite(P, f) { const E = this.wander.elite; if (E.some((x) => Math.abs(x.f - f) < 1e-9)) return; const y = { ...P, f }; let i = E.length; E.push(y); while (i > 0 && E[i - 1].f > f) { E[i] = E[i - 1]; i--; } E[i] = y; if (E.length > 5) E.length = 5; }
  /** Neue Beobachtungen: Die Messwerte der wandernden Programme gelten nicht mehr */
  _wanderNeu() { const W = this.wander; if (!W) return; const m = [0, 0, 0, 0]; const E = W.elite; W.elite = []; for (const P of E) if (this._messe(P, m)) this._elite(P, P.preis + m[0]); if (W.beste) { if (this._messe(W.beste, m)) this._elite(W.beste, W.beste.preis + m[0]); } W.P = null; W.zuletzt = ''; }
  _name(P) { let s = `${P.m}${P.bm}.${P.typ.join('')}${P.w.join('')}${P.s.join(',')}`; for (const x of P.L) s += x ? `|${x.nr}` : '|'; return s; }
  _neu(P, r) { const s = this._name(P); if (this.da.has(s)) return; this.da.add(s); this.uhr += KOST.neu; P.r = r; P.band = -1; P.T = -1; P.fehler = 0; P.kon = null; this.halde.rein(P); this.zahl.geschrieben++; if (this.halde.n > this.breite) { const L = this.halde.L.sort((a, b) => a.r - b.r); L.length = this.breite >> 1; } }
  /** Ein widerlegtes Programm kommt mit seinem Gegenbeispiel zurück auf die Halde: von dort wird es repariert */
  zurueck(P, e) { this.halde.rein({ m: P.m, bm: P.bm, s: P.s, nv: P.nv, typ: P.typ, w: P.w, L: P.L, preis: P.preis, aus: P.aus, kon: e.kon, fehler: e.fehler, band: -1, T: this.T, r: P.preis }); }
  /** Rechnet weiter, bis die Uhr bei ende steht, nichts Kürzeres mehr kommen kann oder ein Programm ohne Verstoß gefunden ist. @returns Programm | null */
  suche(ende, grenze = Infinity) {
    const H = this.halde, { T } = this; while (H.n && this.uhr < ende) {
      if (H.L[0].preis > grenze && H.L[0].r > grenze + 6) return null; const P = H.raus(); this.uhr += KOST.zug;
      if (P.T !== T) { const e = this.lauf(P); P.T = T; if (e.ungueltig) continue; P.kon = e.kon; P.fehler = e.fehler; if (!e.kon) return P; P.r = P.preis + this.kappa * P.fehler + Math.max(0, P.band) * BAND; if (H.n && P.r > H.L[0].r) { H.rein(P); continue; } }
      P.band++; this._erweitere(P, P.band * BAND, (P.band + 1) * BAND); P.r = P.preis + this.kappa * P.fehler + (P.band + 1) * BAND; if (P.band < BANDE) H.rein(P);
    } return null;
  }
  /** Alle Änderungen mit einem Preis in [von, bis), die das Gegenbeispiel von P auflösen */
  _erweitere(P, von, bis) {
    const { K, k, A, lk } = this, g = P.m, X = this.X.M[g], huelle = this.X.huelle, [s, t] = P.kon, { nv, L } = P, s0 = this.von_[s], t0 = this.von_[t], n1 = s - s0 + P.m, n2 = t - t0 + P.m, tasten = [], erst = [new Int32Array(k).fill(-1), new Int32Array(k).fill(-1)], anz = [new Int32Array(k + 1), new Int32Array(k + 1)]; this.uhr += KOST.band + n1 + n2; for (let i = 0; i < n1; i++) { const c = A[s0 + i]; if (!tasten.includes(c)) tasten.push(c); if (erst[0][c] < 0) erst[0][c] = i; anz[0][c]++; } for (let i = 0; i < n2; i++) { const c = A[t0 + i]; if (!tasten.includes(c)) tasten.push(c); if (erst[1][c] < 0) erst[1][c] = i; anz[1][c]++; } anz[0][k] = n1; anz[1][k] = n2; if (!tasten.length) return; this.zahl.erweitert++; const kf = this.kappa * (P.fehler || 0);
    // die Speicher von P entlang beider Anläufe
    const U = [this._spur(P, s0, n1), this._spur(P, t0, n2)], start = [s0, t0], len = [n1, n2], kind = (Q, p) => { Q.preis = p; this._neu(Q, p + kf); }, setze = (i, c, x) => { const N = L.slice(); N[i * K + c] = x; return { m: P.m, bm: P.bm, s: P.s, nv, typ: P.typ, w: P.w, L: N, aus: P.aus }; };
    for (let i = 0; i < nv; i++) {
      const kw = nv < 2 || P.typ[P.w[i]] !== 'i', bau = (P.bm >> i) & 1; // w liest nur Zahlen · bau: Der Speicher kam als Baustein; seine Zeilen wurden nie einzeln bezahlt, also gibt es beim Ersetzen auch nichts zurück
      const Z = X.Z[P.typ[i]], [z0, z1] = band(Z, von, bis, g), ohne = tasten.filter((c) => !L[i * K + c]), ersteSonst = [0, 1].map((u) => { for (let j = 0; j < len[u]; j++) if (!L[i * K + A[start[u] + j]]) return j; return -1; }), gelesen = this._gelesen(P, i);
      const trennt = (x, c) => { this.uhr += KOST.probe; const E = [0, 0]; for (let u = 0; u < 2; u++) { const j = c < k ? erst[u][c] : ersteSonst[u]; if (j < 0) { E[u] = gelesen ? [0, 1, 2].map((m) => (m < nv ? U[u][m][len[u]] : 0)) : U[u][i][len[u]]; continue; } const y = gelesen ? this._weiter(P, i, x, c, start[u], j, len[u], U[u]) : this._weiterEin(P, i, x, c, start[u], j, len[u], U[u]); if (y === null) return false; E[u] = y; } return gelesen ? E[0][0] !== E[1][0] || E[0][1] !== E[1][1] || E[0][2] !== E[1][2] : E[0] !== E[1]; };
      for (let z = z0; z < z1; z++) { const x = Z[z], fam = x.fam; if (fam.w && kw) continue; if (!fam.a) for (const c of tasten) { const alt = L[i * K + c]; if (alt === x) continue; if (trennt(x, c)) kind(setze(i, c, x), P.preis + x.p[g] + (alt ? (bau ? lk : 1 - alt.p[g]) : lk)); } if (ohne.length) { const alt = L[i * K + k]; if (alt === x) continue; if (trennt(x, k)) kind(setze(i, k, x), P.preis + x.p[g] + (alt ? (bau ? lk : 1 - alt.p[g]) : lk)); } }
      // einwickeln: x bekommt das Ergebnis der vorhandenen Zeile
      { const [y0, y1] = band(Z, von - huelle, bis - huelle, g); for (let c = 0; c < K; c++) { const alt = L[i * K + c]; if (!alt || alt === BLEIBT || (alt.tief || 0) >= 2 || (c < k ? !tasten.includes(c) : !ohne.length)) continue; for (let z = y0; z < y1; z++) { const x = Z[z]; if (!x.fam.v || (x.fam.w && kw)) continue; const h = this._huelle(alt, x); if (h && trennt(h, c)) kind(setze(i, c, this._behalte(h)), P.preis + x.p[g] + huelle); } } }
      // anderer Anfangswert
      if (P.typ[i] === 'i') for (const [c, p] of X.anfang) { if (p < von || p >= bis || (P.s[i] || 0) === c) continue; const Q = { ...P, s: P.s.map((x, j) => (j === i ? c : x)) }; this.uhr += KOST.probe; const e = this._ende(Q, s0, n1), f = e && this._ende(Q, t0, n2); if (f && (e[0] !== f[0] || e[1] !== f[1] || e[2] !== f[2])) kind({ m: P.m, bm: P.bm, s: Q.s, nv, typ: P.typ, w: P.w, L, aus: P.aus }, P.preis + p - (P.s[i] && !bau ? X.anfangspreis(P.s[i]) : 0)); }
      if (von === 0 && L[i * K + k]) for (const c of tasten) if (!L[i * K + c] && trennt(BLEIBT, c)) kind(setze(i, c, BLEIBT), P.preis + 1 + lk);
    }
    if (nv >= NVMAX) return; const w1 = partner(P.w, nv, 1);
    for (const typ of ['i', 'l']) { const v = von - X.neuerSpeicher[typ], b = bis - X.neuerSpeicher[typ]; if (b <= 0) continue; const Z = X.Z[typ], [z0, z1] = band(Z, v, b, g); for (let z = z0; z < z1; z++) { const x = Z[z]; if (x.fam.w && (!nv || P.typ[0] !== 'i')) continue; const p = P.preis + x.p[g] + X.neuerSpeicher[typ] + lk + X.neuBauen, neu = (c) => { const N = [...L, ...Array(K).fill(null)]; N[nv * K + c] = x; kind({ m: P.m, bm: P.bm, s: [...P.s, 0], nv: nv + 1, typ: [...P.typ, typ], w: w1, L: N, aus: P.aus }, p); }; if (x.fam.w) { if (!x.fam.a) for (const c of tasten) if (this._mitPartner(x, c, start, len, U)) neu(c); if (this._mitPartner(x, k, start, len, U)) neu(k); continue; } if (!x.fam.a) for (const c of tasten) if (this._oft(x, c, anz[0][c], anz[1][c])) neu(c); if (x.fam.a ? this._durch(x, s0, n1, t0, n2) : this._oft(x, 0, n1, n2)) neu(k); } }
    for (const b of X.bausteine) { const n = b.typ.length; if (b.p >= bis) break; if (n + nv > NVMAX || b.rollen > k) continue; const W = besetzungen(k, b.rollen), pg = b.p + W.lp + b.pk; if (pg < von || pg >= bis) continue; const pb = P.preis + pg, wb = partner([], 0, n), wn = partner(P.w, nv, n); for (const r of W) { const Q = Array(n * K).fill(null); for (const [i, rolle, x] of b.zeilen) Q[i * K + (rolle < 0 ? k : r[rolle])] = x; this.uhr += KOST.probe; const D = { nv: n, typ: b.typ, w: wb, s: b.s, L: Q }, e = this._ende(D, s0, n1), f = e && this._ende(D, t0, n2); if (f && (e[0] !== f[0] || e[1] !== f[1] || e[2] !== f[2])) kind({ m: P.m, bm: P.bm | (((1 << n) - 1) << nv), s: [...P.s, ...b.s], nv: nv + n, typ: [...P.typ, ...b.typ], w: wn, L: [...L, ...Q], aus: [...P.aus, b.id].slice(-3) }, pb); } }
  }
  /** Neue Zeile aus zweien: erst alt, dann x auf das Ergebnis */
  _huelle(alt, x) { const tief = 1 + (alt.tief || 0); return { alt, x, tief, c: 0, d: 0, p: [alt.p[0] + x.p[0] + this.X.huelle, alt.p[1] + x.p[1] + this.X.huelle], fam: { w: alt.fam.w || x.fam.w, a: alt.fam.a || x.fam.a, v: true }, f: (v, w, a, c, d, B) => { const y = alt.f(v, w, a, alt.c, alt.d, B); return y === FEHL || y > GROSS || y < -GROSS ? FEHL : x.f(y, w, a, x.c, x.d, B); } }; }
  _behalte(h) { const s = h.alt.nr * 65536 + h.x.nr; let y = this.eigen.get(s); if (!y) { y = h; y.nr = this.naechste++; this.eigen.set(s, y); } return y; }
  /** Liest ein anderer Speicher den Speicher i? */
  _gelesen(P, i) { const { K } = this; for (let j = 0; j < P.nv; j++) if (j !== i && P.w[j] === i) for (let c = 0; c < K; c++) if (P.L[j * K + c]?.fam.w) return true; return false; }
  _spur(P, von, n) { const U = [0, 1, 2].map(() => new Int32Array(n + 1)), v = [P.s[0] || 0, P.s[1] || 0, P.s[2] || 0]; for (let i = 0; i < 3; i++) U[i][0] = v[i]; for (let j = 0; j < n; j++) { this._schritt(P, this.A[von + j], v); U[0][j + 1] = v[0]; U[1][j + 1] = v[1]; U[2][j + 1] = v[2]; } this.uhr += n * P.nv * KOST.sim; return U; }
  _weiterEin(P, i, x, c, von, j, n, U) { const { K, A, B } = this, { L } = P, p = P.w[i], sonst = c === K - 1 ? x : L[i * K + K - 1]; let v = U[i][j]; this.uhr += (n - j) * KOST.sim; for (; j < n; j++) { const a = A[von + j], y = a === c ? x : L[i * K + a] || sonst; if (!y) continue; v = y.f(v, p < P.nv ? U[p][j] : 0, a, y.c, y.d, B); if (v === FEHL || v > GROSS || v < -GROSS) return null; } return v; }
  _weiter(P, i, x, c, von, j, n, U) { const N = P.L.slice(), Q = { nv: P.nv, w: P.w, s: P.s, L: N }, v = [U[0][j], U[1][j], U[2][j]]; N[i * this.K + c] = x; this.uhr += (n - j) * P.nv * KOST.sim; for (; j < n; j++) if (!this._schritt(Q, this.A[von + j], v)) return null; for (let m = P.nv; m < 3; m++) v[m] = 0; return v; }
  /** Neuer Speicher mit einer Zeile, die nur von sich selbst abhängt: Es zählt, wie oft sie an die Reihe kommt */
  _oft(x, c, n, m) { this.uhr += KOST.probe; if (n === m) return false; const a = Math.min(n, m), b = Math.max(n, m); this.uhr += b * KOST.sim; let v = 0, w = 0; for (let j = 0; j < b; j++) { if (j === a) w = v; v = x.f(v, 0, c, x.c, x.d, this.B); if (v === FEHL || v > GROSS || v < -GROSS) return false; } return v !== w; }
  /** Neuer Speicher, dessen Zeile den ersten Speicher mitliest */
  _mitPartner(x, c, start, len, U) { this.uhr += KOST.probe + (len[0] + len[1]) * KOST.sim; const E = [0, 0]; for (let u = 0; u < 2; u++) { let v = 0; for (let j = 0; j < len[u]; j++) { const a = this.A[start[u] + j]; if (c < this.k && a !== c) continue; v = x.f(v, U[u][0][j], a, x.c, x.d, this.B); if (v === FEHL || v > GROSS || v < -GROSS) return false; } E[u] = v; } return E[0] !== E[1]; }
  _durch(x, s0, n1, t0, n2) { this.uhr += KOST.probe + (n1 + n2) * KOST.sim; const g = (von, n) => { let v = 0; for (let j = 0; j < n; j++) { v = x.f(v, 0, this.A[von + j], x.c, x.d, this.B); if (v === FEHL || v > GROSS || v < -GROSS) return null; } return v; }, p = g(s0, n1); if (p === null) return false; const r = g(t0, n2); return r !== null && p !== r; }
  _ende(D, von, n) { const v = [D.s[0] || 0, D.s[1] || 0, D.s[2] || 0]; this.uhr += n * D.nv * KOST.sim; for (let j = 0; j < n; j++) if (!this._schritt(D, this.A[von + j], v)) return null; return v; }
  // ── Ablesen ──
  grenzen(lese) { this.lese = lese; }
  /** Sucht nach lauf(P) ohne Verstoß je Taste die kürzeste Ablesung, die alle Zeichen trennt. @returns {{ lese, laenge }} | null, wenn das Programm mit Ablesungen länger würde als grenze */
  ablesen(P, grenze = Infinity) {
    const { A, O, S, T, q } = this, k = P.m ? 1 : this.k, lq = l2(Math.max(2, q)), D = Array.from({ length: k }, () => []), M = Array.from({ length: k }, () => new Map()); this.uhr += T * KOST.lauf; for (let t = 0; t < T; t++) { const a = P.m ? 0 : A[t], s = `${S[0][t]},${S[1][t]},${S[2][t]}`; if (!M[a].has(s)) { M[a].set(s, 1); D[a].push([S[0][t], S[1][t], S[2][t], O[t]]); } }
    const fest = D.map((Z) => !Z.length ? -2 : Z.every((z) => z[3] === Z[0][3]) ? Z[0][3] : -1); let rest = 0, sum = P.preis; for (const f of fest) rest += f === -2 ? 0 : f >= 0 ? 0.5 + lq : 3; const lese = []; if (sum + rest > grenze) return null;
    for (let a = 0; a < k; a++) { if (fest[a] === -2) { lese.push({ art: 'nie', p: 0 }); continue; } if (fest[a] >= 0) { lese.push({ art: 'fest', o: fest[a], p: 0.5 }); sum += 0.5 + lq; rest -= 0.5 + lq; continue; } rest -= 3; this.taste = P.m ? -1 : a; const l = this._ablesung(P, D[a], lq, grenze - sum - rest); if (!l) return null; lese.push(l); sum += l.wert; } return { lese, laenge: sum };
  }
  /** Z: verschiedene Speicher [v0, v1, v2, Zeichen] einer Taste · hoechst: mehr darf es nicht kosten */
  _ablesung(P, Z, lq, hoechst) {
    const X = this.X.M[P.m], { nv, typ } = P, m = Z.length, roh = 1 + m * lq; let best = null, zweite = null, wert = Math.min(roh, hoechst) + 1e-6; const KW = new Int32Array(64), KO = new Int32Array(64);
    /** Zahl der Klassen, 0 wenn zwei Zeichen in einer Klasse landen oder ein Wert fehlt */ const teile = (g) => { let n = 0; for (let i = 0; i < m; i++) { const w = g(i); if (w === FEHL) { this.uhr += (i + 1) * KOST.lese; return 0; } let j = 0; while (j < n && KW[j] !== w) j++; if (j === n) { if (n === LESE.klassen) return 0; KW[n] = w; KO[n++] = Z[i][3]; } else if (KO[j] !== Z[i][3]) { this.uhr += (i + 1) * KOST.lese; return 0; } } this.uhr += m * KOST.lese; return n; };
    const direkt = (n) => { if (n < 3) return false; for (let j = 0; j < n; j++) if (KW[j] !== KO[j]) return false; return true; }, nimm = (l) => { const w = l.p + (l.direkt ? 1.5 : l.kl * lq); if (w < wert - 1e-9) { if (best) zweite = best; wert = w; best = l; l.wert = w; } else if (!zweite) { l.wert = w; zweite = l; } }, W = new Int32Array(m);
    const ein = (vorn, basis, teuerst) => { { const n = teile((i) => W[i]); if (n) nimm({ ...vorn, art: 'ein', x: null, p: basis + 1, kl: n, direkt: direkt(n) }); } for (const x of X.A1) { if (x.p > teuerst || basis + x.p + 1.5 >= wert) break; const n = teile((i) => (W[i] === FEHL ? FEHL : x.f(W[i], 0, 0, x.c, x.d, null))); if (n) nimm({ ...vorn, art: 'ein', x, p: basis + x.p, kl: n, direkt: direkt(n) }); } };
    const ln = l2(nv || 1) + (nv > 1 ? 0.5 : 0), zahlen = [], hol = (G, z) => (G.F ? this.listenwert(G.F, z[G.i]) : z[G.i]); for (let i = 0; i < nv; i++) { if (typ[i] === 'i') { for (let j = 0; j < m; j++) W[j] = Z[j][i]; ein({ i, F: null }, ln, this.lese.ein); if (zahlen.length < LESE.zahlen) zahlen.push({ i, F: null, p: 0 }); } else for (const F of X.F) { if (ln + F.p + 2.5 >= wert) break; for (let j = 0; j < m; j++) W[j] = this.listenwert(F, Z[j][i]); this.uhr += m * KOST.blick; ein({ i, F }, ln + F.p, this.lese.liste); if (zahlen.length < LESE.zahlen) zahlen.push({ i, F, p: F.p }); } }
    // zwei Werte zusammen: gemeinsame Rechnung oder zwei Ablesungen nebeneinander
    if (zahlen.length > 1) { const V = zahlen.map((G) => Z.map((z) => hol(G, z))); this.uhr += zahlen.length * m * KOST.blick; for (let g = 0; g < zahlen.length; g++) for (let h = 0; h < zahlen.length; h++) { if (g === h || (zahlen[g].F && zahlen[h].F && g > 4)) continue; const G = zahlen[g], H = zahlen[h], VG = V[g], VH = V[h], basis = 1.5 + G.p + H.p; for (const x of X.A2) { if (basis + x.p + 1.5 >= wert || x.p > this.lese.zwei) break; const n = teile((i) => (VG[i] === FEHL || VH[i] === FEHL ? FEHL : x.f(VG[i], VH[i], 0, x.c, x.d, null))); if (n) nimm({ art: 'zwei', i: G.i, F: G.F, j: H.i, G: H.F, x, p: basis + x.p, kl: n, direkt: direkt(n) }); } if (g < h) this._paar(X, Z, G, H, VG, VH, lq, nimm, () => wert); } }
    if (!best) { if (roh > hoechst) return null; best = { art: 'roh', p: 1, kl: m, wert: roh, direkt: false }; } best.zweite = zweite; return best;
  }
  /** Zwei Ablesungen nebeneinander: Jede trennt einen Teil der Widersprüche, zusammen alle */
  _paar(X, Z, G, H, VG, VH, lq, nimm, wert) {
    const m = Z.length, Q = [], basis = 2 + G.p + H.p; if (basis + 2 + 2 * lq >= wert()) return; for (let i = 0; i < m && Q.length < 60; i++) for (let j = i + 1; j < m && Q.length < 60; j++) if (Z[i][3] !== Z[j][3]) Q.push([i, j]); if (Q.length < 2) return; const voll = (1n << BigInt(Q.length)) - 1n;
    const maske = (V, x) => { const w = V.map((v) => (v === FEHL ? FEHL : x ? x.f(v, 0, 0, x.c, x.d, null) : v)); this.uhr += m * KOST.lese; if (w.includes(FEHL)) return null; let a = 0n; Q.forEach(([i, j], n) => { if (w[i] !== w[j]) a |= 1n << BigInt(n); }); this.uhr += Q.length; return a ? { x, a, w, p: x ? x.p : 1 } : null; }, liste = (V) => { const L = [maske(V, null)]; for (const x of X.A1) { if (x.p > this.lese.paar || L.length > LESE.breit) break; L.push(maske(V, x)); } return L.filter(Boolean); }, LG = liste(VG), LH = liste(VH); this.uhr += LG.length * LH.length;
    for (const g of LG) for (const h of LH) { if ((g.a | h.a) !== voll || basis + g.p + h.p + 2 * lq >= wert()) continue; const KW = [], KO = []; let gut = true; for (let i = 0; i < m && gut; i++) { const s = g.w[i] * 4096 + h.w[i], j = KW.indexOf(s); if (j < 0) { if (KW.length === LESE.klassen) gut = false; else { KW.push(s); KO.push(Z[i][3]); } } else if (KO[j] !== Z[i][3]) gut = false; } this.uhr += m * KOST.lese; if (gut) nimm({ art: 'paar', i: G.i, F: G.F, j: H.i, G: H.F, x: g.x, y: h.x, p: basis + g.p + h.p, kl: KW.length, direkt: false }); }
  }
  /** Eine fertige Funktion auf eine Liste angewendet; −999: gibt es hier nicht */
  listenwert(F, i) { const a = this.taste; return F.taste ? (a < 0 ? FEHL : this.B.wert(`F${F.name}|${a}`, i, (L) => F.f(L, a))) : this.B.wert(`F${F.name}${F.c}`, i, (L) => F.f(L, F.c)); }
  /** Speicher nach den ersten n Tasten einer Folge ab dem Anfang. @returns [v0, v1, v2] | null */
  stand(P, F, n = F.length) { const v = [P.s[0] || 0, P.s[1] || 0, P.s[2] || 0]; for (let j = 0; j < n; j++) if (!this._schritt(P, F[j], v)) return null; return v; }
  inhalt(i) { return this.B.inhalt(i); }
}
/** Ausschnitt einer nach Preis geordneten Liste mit Preisen in [von, bis) */
export function band(Z, von, bis, g) { const such = (p) => { let a = 0, b = Z.length; while (a < b) { const m = (a + b) >> 1; if (Z[m].p[g] < p) a = m + 1; else b = m; } return a; }; return [such(von), such(bis)]; }
const BM = new Map(); export function besetzungen(k, r) { const s = k * 16 + r; let P = BM.get(s); if (!P) { P = []; const g = (L) => { if (L.length === r) { P.push(L); return; } for (let a = 0; a < k; a++) if (!L.includes(a)) g([...L, a]); }; g([]); P.lp = l2(Math.max(1, P.length)); BM.set(s, P); } return P; }
/** Die leere Zeile: Der Speicher bleibt, wie er ist, auch wenn „sonst“ etwas anderes sagt */
export const BLEIBT = { nr: 1, fam: { nr: 'bleibt', name: 'bleibt', x: 'v', g: 1, w: false, a: false, v: true, konst: 0 }, f: (v) => v, c: 0, d: 0, p: [1, 1] };
