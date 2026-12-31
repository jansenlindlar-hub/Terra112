// Forschen in Welten in Welten.
//
//   Ebene 0  Ursprung: Eine Reihe fremder Aufgaben kommt an. Woran sie scheitert, das ist ihre Frage
//   Ebene 1  Tochter: hält einen unveränderten Kontrollzweig bereit, verändert die Unterscheidungen (suche.js · GRUND) und prüft sie an Kopien der gescheiterten Aufgabe
//   Ebene 2  Enkelin: prüft an einem Ausschnitt – ein Raum, eine Wand –, das kostet einen Bruchteil
//   Ebene 3  Grundregeln: nimmt Teile weg, solange der Fehler bleibt; geprüft wird am kleinsten Fall, der noch scheitert
//   Ebene 4  Andere Gesetze: schaltet je ein Gesetz ab und sieht, welches den Fehler trägt; danach wird bevorzugt verändert, was damit zu tun hat
//   Ebene 5  Lernen über das Lernen: merkt sich, welche Art von Änderung bisher half, und gibt das der Nachfolgerin mit
//
// Was zurückkommt, ist ein Vorschlag mit Herkunft und Kosten. Übernommen wird er erst, wenn die Mutter ihn an eigenen offenen Aufgaben gegen die bisherige Fassung geprüft hat.
// Jeder Schritt in jeder Tiefe geht von demselben Konto ab.

import { Plan, WAND, wuerfel } from './raetsel.js';
import { GRUND, Haltung, KOPIE, Konto, MERKMALE, Regal, ordneRegal } from './suche.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
export const GEWOHNT = [1.2, -0.6, -0.3, 0.8, -0.9, 0.2, 1, 0.3];
const BREITEN = [0, 1, 2, 3, 5, 8], ZUEGE = [0, 0.5, 1, 2, 4, 8, -1], WEITEN = [8, 12, 16, 24, 36, 60], NEUGIER = [4, 8, 14, 25, 45];
export const name = (U) => `${U.teil.join('')}|${U.zieh.join(',')}|${U.weit}|${U.neugier}|${U.zug.map((z) => z.join('.')).join(' ')}`;
const LAGEN = [15, 40, 100, 250, 600];
/** Stellen einer Unterscheidung: beachten 0…9 · ziehen 10…19 · weit 20 · Neugier 21 · Handgriff mit Nummer 0…9: 22…31 */
export const STELLEN = 3 * MERKMALE + 2;
/** Eine Änderung an ein oder zwei Stellen. V: Vorliebe je Stelle (Ebene 4 und 5) */
export function veraendere(U, r, V = null) {
  const n = { teil: [...U.teil], zieh: [...U.zieh], weit: U.weit, neugier: U.neugier, zug: U.zug.map((z) => [...z]), orte: [] }, k = r() < 0.55 ? 1 : 2, g = Array.from({ length: STELLEN }, (_, i) => (V ? V[i] : 1)), w = (L, alt) => { let x = alt; for (let v = 0; v < 9 && x === alt; v++) x = L[Math.floor(r() * L.length)]; return x; };
  for (let j = 0; j < k; j++) { let s = r() * g.reduce((a, b) => a + b, 0), i = 0; while (i < g.length - 1 && (s -= g[i]) > 0) i++; if (i < MERKMALE) n.teil[i] = w(BREITEN, n.teil[i]); else if (i < 2 * MERKMALE) n.zieh[i - MERKMALE] = w(ZUEGE, n.zieh[i - MERKMALE]); else if (i === 2 * MERKMALE) n.weit = w(WEITEN, n.weit); else if (i === 2 * MERKMALE + 1) n.neugier = w(NEUGIER, n.neugier); else { const m = i - 2 * MERKMALE - 2, da = n.zug.findIndex((z) => z[0] === m), q = r(); if (da >= 0 && q < 0.3) n.zug.splice(da, 1); else if (da >= 0 && q < 0.65) n.zug[da][1] = w(LAGEN, n.zug[da][1]); else if (da >= 0 && q < 0.85) n.zug[da][2] ^= 1; else if (n.zug.length < 5) n.zug.splice(Math.floor(r() * (n.zug.length + 1)), 0, [m, LAGEN[Math.floor(r() * LAGEN.length)], r() < 0.4 ? 1 : 0]); else n.zug[Math.floor(r() * n.zug.length)][0] = m; } n.orte.push(i); } if (!n.teil.some(Boolean)) n.teil[0] = 2; return n;
}

/** Ein Versuch: Kandidat U an Welt P mit höchstens q Schritten. @returns {{ geloest, s: verbrauchte Schritte, weit: 0…1 }} */
export function versuch(P, U, saat, K, q) { const k = new Konto(Math.min(q, K.rest)), a = k.rest; if (a < 200) return { geloest: false, s: 0, weit: 0 }; const b = ordneRegal(P, GEWOHNT, saat, k, { art: 'eine', U }), s = a - Math.max(0, k.rest); K.nimm(s, 'schritte'); return { geloest: !!b?.fertig, s, L: b?.L || null, q: a }; }
const punkte = (v) => (v.geloest ? 1 + 0.4 * (1 - v.s / Math.max(1, v.q)) : 0);

/** Ein Ausschnitt einer Welt: eine Wand mit den beiden Räumen davor und dahinter. Was dort nicht hineingehört, fällt weg */
export function ausschnitt(P, r, K) {
  const W = []; for (let z = 1; z < P.h - 1; z++) { let n = 0; for (let x = 1; x < P.b - 1; x++) n += P.feld[z * P.b + x] !== 0 ? 1 : 0; if (n >= P.b - 4) W.push(z); } K.nimm(8 + P.b, 'kopien'); K.welten++; if (W.length < 2) return P; const i = Math.floor(r() * W.length); let u = i, o = i; while (o + 1 < W.length && W[o + 1] === W[o] + 1) o++; while (u > 0 && W[u - 1] === W[u] - 1) u--; const a = u ? W[u - 1] : 0, b = o < W.length - 1 ? W[o + 1] : P.h - 1, h = b - a + 1, um = (c) => c - a * P.b, drin = (c) => c > a * P.b && c < b * P.b + P.b, feld = P.feld.slice(a * P.b, (b + 1) * P.b); for (let x = 0; x < P.b; x++) feld[x] = feld[(h - 1) * P.b + x] = WAND;
  const n = { b: P.b, h, feld, tore: P.tore.filter((g) => drin(g.c)).map((g) => ({ ...g, c: um(g.c) })), tueren: P.tueren.filter((g) => drin(g.c)).map((g) => ({ ...g, c: um(g.c), q: drin(g.q) ? um(g.q) : -1 })), kisten: P.kisten.filter(drin).map(um), faehren: P.faehren.filter((f) => f.L.every(drin)).map((f) => ({ ...f, L: f.L.map(um) })), strom: P.strom.filter((g) => drin(g.c)).map((g) => ({ ...g, c: um(g.c) })), glocken: P.glocken.filter(drin).map(um) }, belegt = new Set([...n.kisten, ...n.tueren.flatMap((g) => [g.c, g.q]), ...n.tore.map((g) => g.c)]); n.tore = n.tore.filter((g) => n.feld[g.c] !== WAND); n.tueren = n.tueren.filter((g) => n.feld[g.c] !== WAND); const leer = (z0, z1) => { for (let k = 0; k < 80; k++) { const c = (z0 + Math.floor(r() * (z1 - z0 + 1))) * P.b + 1 + Math.floor(r() * (P.b - 2)); if (n.feld[c] === 0 && !belegt.has(c)) { belegt.add(c); return c; } } return -1; }, wo = W[u] - a, wu = W[o] - a; for (const g of n.tueren) if (g.q < 0) g.q = leer(1, Math.max(1, wo - 1)); if (n.tueren.some((g) => g.q < 0)) return P; const start = leer(1, Math.max(1, wo - 1)), ziel = leer(Math.min(h - 2, wu + 1), h - 2); if (start < 0 || ziel < 0) return P; const Q = new Plan({ ...n, start, ziel, dauer: Math.max(24, Math.ceil((P.dauer * h) / P.h) + 8) }); Q.familie = P.familie; Q.von = 'ausschnitt'; return Q;
}
/** Nimmt Teile weg, solange U daran scheitert. @returns {Plan} der kleinste gefundene Fall, der noch scheitert */
export function kleinster(P, U, r, K, q, spuren = null) { let Q = P; for (const t of ['strom', 'glocken', 'tore', 'tueren', 'faehren']) { if (!Q[t].length || (t === 'faehren' && Q.feld.includes(2))) continue; const V = Q.mit({ [t]: Q[t].slice(0, Math.floor(Q[t].length / 2)) }); V.familie = P.familie; K.nimm(KOPIE, 'kopien'); K.welten++; const v = versuch(V, U, 1 + Math.floor(r() * 1e6), K, q); if (!v.geloest) { Q = V; spuren?.push([t, 'entbehrlich']); } else spuren?.push([t, 'trägt den Fehler']); if (K.rest <= 0) break; } return Q; }
/** Schaltet je ein Gesetz ab. Löst sich die Aufgabe dann, trägt dieses Gesetz den Fehler. @returns Vorliebe je Stelle der Unterscheidung */
export function gesetze(P, U, r, K, q, spuren = null) { const V = new Array(STELLEN).fill(0.5), dazu = { toreAuf: [4, 9, 7], tuerenAuf: [1, 2, 3, 8], stromRuht: [5, 6], wasserTraegt: [4, 7, 5] }; for (const [g, M] of Object.entries(dazu)) { if ((g === 'toreAuf' && !P.tore.length) || (g === 'tuerenAuf' && !P.tueren.length) || (g === 'stromRuht' && !P.strom.length) || (g === 'wasserTraegt' && !P.faehren.length)) continue; K.nimm(KOPIE, 'kopien'); K.welten++; const v = versuch(P.mit({ gesetz: { ...P.gesetz, [g]: true } }), U, 1 + Math.floor(r() * 1e6), K, q); if (v.geloest) for (const m of M) { V[m] += 2; V[m + MERKMALE] += 2; V[m + 2 * MERKMALE + 2] += 2; } spuren?.push([g, v.geloest ? 'trägt den Fehler' : 'ändert nichts']); if (K.rest <= 0) break; } return V; }


// ───────────────────────────────────────────────────────────────────────────── Eine Reihe fremder Aufgaben ──
/** Eigene Gesetze (nur Fassung F): Welche Lockerung gerade ausprobiert wird. Ein Ergebnis dort ist ein Hinweis; gültig wird es erst durch Nachgehen in der Mutterwelt */
const LOCKER = ['toreAuf', 'tuerenAuf', 'stromRuht', 'wasserTraegt'];
/** Anlagen einer Fassung. Alles Zahlen, damit GENESIS sie auf offenen Reihen selbst einstellen kann (tools/kern16/haupt/abstimmen.mjs) */
export const ANLAGE = Object.freeze({ art: 'selbst', g: 1500, wachs: 1.5, neu: 0.35, k: 8, klein: 0.5, sieb: 6, prf: 2, tiefe: 2, ohne: 0, teil: 0.5, gesetz: 0, diag: 0.05, lern: 1 });

/**
 * Eine GENESIS, ein Konto, eine Reihe fremder Aufgaben. o: Anlagen. Zuerst bekommt jede Aufgabe einen Versuch, danach geht es um die offenen.
 *   eine      nur weiter versuchen, nichts lernen
 *   selbst    verändert ihre Unterscheidungen und Handgriffe und probiert sie an den Aufgaben selbst aus
 *   getrennt  k kleine, jede mit einem k-tel der Aufgaben und des Kontos, ohne Austausch
 *   neben     k gleichrangige mit gemeinsamer Tafel: Jede entscheidet bei jedem Versuch neu, was sie als Nächstes prüft
 *   tief      Die Mutter wählt die Frage, die Tochter führt den Vergleich mit Kontrollzweig, tiefere Ebenen sieben, verkleinern, prüfen Gesetze (siehe oben)
 *   frei      ein Plan aus den obigen, je nachdem, wie die letzte Runde ausging (o.plan)
 */
export class Reihe {
  constructor(A, saat, voll, o) { this.A = A; this.o = { ...ANLAGE, ...o }; this.K = new Konto(voll); this.r = wuerfel(saat); this.L = A.map(() => null); this.U = o.start || GRUND; this.V = o.V ? [...o.V] : null; this.T = new Map(); this.log = []; this.zahl = { versuche: 0, uebernommen: 0, verworfen: 0, kopien: 0, gesetze: 0 }; this.buch(this.U); }
  offen() { const O = []; for (let i = 0; i < this.A.length; i++) if (!this.L[i]) O.push(i); return O; }
  buch(U) { const k = name(U); let e = this.T.get(k); if (!e) this.T.set(k, (e = { U, n: 0, p: 0, kl: 0, kn: 0, s: 0 })); return e; }
  /** Vertrauen in eine Fassung aus Erfolgen an ganzen Aufgaben und, schwächer, an Ausschnitten */
  guete(e) { return (e.p + 0.25 * e.kl + 0.2) / (e.n + 0.25 * e.kn + 1); }
  geloest(i, L, X) { if (!this.L[i]) this.L[i] = { L, bei: this.K.voll - this.K.rest, U: name(X) }; }
  /** Die Mutter versucht Aufgabe i selbst */
  los(i, X, q) { const v = versuch(this.A[i], X, 1 + Math.floor(this.r() * 1e9), this.K, q), e = this.buch(X); e.n++; e.s += v.s; this.zahl.versuche++; if (v.geloest) { e.p++; this.geloest(i, v.L, X); } return v; }
  /** Eine Kopie versucht Aufgabe i in ihrer eigenen Welt. Gelingt es, geht die Lösung als Nachricht zurück, und die Mutter geht sie nach */
  kopie(i, X, q, saat) { const K = this.K; K.welten++; K.nimm(KOPIE, 'kopien'); this.zahl.kopien++; const v = versuch(this.A[i], X, saat ?? 1 + Math.floor(this.r() * 1e9), K, q), e = this.buch(X); e.n++; e.s += v.s; K.nimm(1 + (v.geloest ? v.L.length / 8 : 0), 'post'); if (v.geloest) { e.p++; if (!this.L[i]) { const P = this.A[i], S = P.zustand(); for (const a of v.L) { if (S.fertig || S.tot || !P.darf(S, a)) break; P.tu(S, a); } K.nimm(v.L.length, 'schritte'); if (S.fertig) this.geloest(i, v.L, X); } } return v; }
  /** Probe an einem Ausschnitt */
  probe(Q, X, saat) { const K = this.K; K.welten++; K.nimm(KOPIE, 'kopien'); const v = versuch(Q, X, saat, K, this.o.g * 0.3), e = this.buch(X); e.kn++; if (v.geloest) e.kl++; K.nimm(1, 'post'); return v; }
  /** Eine gute Fassung ziehen: die beste aus einer kleinen Stichprobe */
  zieh(n = 4) { const E = [...this.T.values()]; let b = E[Math.floor(this.r() * E.length)]; for (let j = 1; j < n; j++) { const x = E[Math.floor(this.r() * E.length)]; if (this.guete(x) > this.guete(b)) b = x; } return b; }
  beste() { let b = null; for (const e of this.T.values()) if (!b || this.guete(e) > this.guete(b)) b = e; return b; }
  zug() { const O = this.offen(); return O[Math.floor(this.r() * O.length)]; }
  uebernimm(X, warum) { if (name(X) === name(this.U)) return; this.zahl.uebernommen++; this.log.push({ was: 'übernommen', U: name(X), von: name(this.U), warum, bei: this.K.voll - this.K.rest, offen: this.offen().length }); this.U = X; }

  /** Ein Schritt „selbst“: an einer offenen Aufgabe, mit der besten oder einer veränderten Fassung */
  schrittSelbst(q) { const i = this.zug(), { r, o } = this; const X = r() < o.neu ? veraendere(this.zieh().U, r, this.V) : r() < 0.7 ? this.beste().U : this.zieh().U; this.los(i, X, q); }
  /** Ein Umlauf der k Nachbarinnen. Sie können alles, was die verschachtelten auch können: Fälle verkleinern, Gesetze abschalten, an Ausschnitten sieben, ganze Kopien prüfen, Vorlieben lernen. Jede liest die Tafel (kostet 1) und entscheidet für sich, was sie als Nächstes tut */
  schrittNeben(q) {
    const { o, r, K } = this; this.F ||= []; for (let j = 0; j < o.k && K.rest > 0; j++) { if (!this.offen().length) return; K.nimm(1, 'post'); const i = this.zug(); if (r() < o.diag) { const D = [], fall = kleinster(this.A[i], this.U, r, K, o.g * 0.4, D), g = gesetze(fall, this.U, r, K, o.g * 0.4, D); this.zahl.gesetze++; this.V = this.V ? this.V.map((x, n) => Math.min(8, Math.max(0.05, Math.sqrt(x * g[n])))) : g; this.F.push(fall); if (this.F.length > 6) this.F.shift(); K.nimm(8, 'post'); continue; }
      const neu = r() < o.neu, X = neu ? veraendere(this.zieh().U, r, this.V) : r() < 0.6 ? this.beste().U : this.zieh().U; if (neu && r() < o.klein) { const Q = ausschnitt(this.F.length && r() < 0.4 ? this.F[Math.floor(r() * this.F.length)] : this.A[i], r, K); if (!this.probe(Q, X, 1 + Math.floor(r() * 1e9)).geloest) continue; } const v = this.kopie(i, X, q); if (v.geloest && neu && o.lern && X.orte) { this.V ||= new Array(STELLEN).fill(1); for (const w of X.orte) this.V[w] = Math.min(8, this.V[w] * 1.3); } }
  }
  /** Eine verschachtelte Untersuchung zu einer einzigen Frage */
  schrittTief(q) {
    const { o, r, K } = this, M = o.tiefe, da = (e) => M >= e && o.ohne !== e, i = this.zug(), P = this.A[i], D = [], saat = () => 1 + Math.floor(r() * 1e9); K.welten++; K.nimm(KOPIE, 'kopien'); let fall = P; if (da(3)) fall = kleinster(P, this.U, r, K, o.g * 0.4, D); let V = this.V; if (da(4)) { const g = gesetze(fall, this.U, r, K, o.g * 0.4, D); this.zahl.gesetze++; V = V ? V.map((x, j) => x * g[j]) : g; } if (K.rest <= 0) return;
    // Ebene 1: Kandidaten und Kontrollzweig
    const b = this.beste().U, C = Array.from({ length: Math.max(2, Math.round(o.k)) }, (_, j) => ({ U: j === 0 && name(b) !== name(this.U) ? b : veraendere(r() < 0.6 ? b : this.zieh().U, r, V), p: 0 })); let L = C;
    // Ebene 2: Enkelinnen sieben an Ausschnitten; ohne sie geht dieselbe Arbeit in ganze Versuche
    if (da(2)) for (let m = 0; m < 2 && L.length > 2; m++) { const n = Math.max(1, Math.round(o.sieb / 2)), S = Array.from({ length: n }, () => [ausschnitt(da(3) && r() < 0.5 ? fall : P, r, K), saat()]); for (const c of L) for (const [Q, s] of S) { if (K.rest <= 0) return; c.p += punkte(this.probe(Q, c.U, s)); } L = [...L].sort((x, y) => y.p - x.p).slice(0, Math.max(2, Math.ceil(L.length / 2))); }
    // Vergleich an ganzen Kopien: dieselbe Frage, dazu eine zweite offene Aufgabe, gleiche Würfel für alle
    const S = [[i, saat()]]; for (let j = 1; j < o.prf; j++) S.push([this.zug() ?? i, saat()]); const kon = { U: this.U, v: 0 }; for (const c of [kon, ...L]) { c.v = 0; for (const [n, s] of S) { if (K.rest <= 0) return; c.v += punkte(this.kopie(n, c.U, q, s)); } } const sieg = L.sort((x, y) => y.v - x.v)[0]; this.log.push({ was: 'Frage', i, familie: P.familie, kontrolle: +kon.v.toFixed(2), sieger: +sieg.v.toFixed(2), U: name(sieg.U), D, bei: K.voll - K.rest }); if (sieg.v > kon.v + 0.05) { if (da(5) && sieg.U.orte) { this.V ||= new Array(STELLEN).fill(1); for (const w of sieg.U.orte) this.V[w] = Math.min(8, this.V[w] * 1.6); } this.uebernimm(sieg.U, `Frage ${i}`); } else this.zahl.verworfen++;
  }
  /** Fassung F: ein selbst gewähltes Gesetz, dort lösen, den Weg in der Mutterwelt nachgehen, soweit er trägt, und von dort weiter */
  schrittGesetz(q) { const { r, K } = this, i = this.zug(), P = this.A[i], G = (this.G ||= new Map()), wahl = () => { const g = {}; for (const n of LOCKER) if (r() < 0.45) g[n] = true; return g; }, E = [...G.values()]; let g = wahl(); if (E.length && r() < 0.6) { let b = null; for (const e of E) if (!b || (e.p + 0.2) / (e.n + 1) > (b.p + 0.2) / (b.n + 1)) b = e; g = b.g; } const kn = Object.keys(g).join('+') || 'keins', e = G.get(kn) || { g, n: 0, p: 0 }; G.set(kn, e); e.n++; this.zahl.gesetze++; K.welten++; K.nimm(KOPIE, 'kopien'); const X = this.beste().U, v = versuch(P.mit({ gesetz: { ...P.gesetz, ...g } }), X, 1 + Math.floor(r() * 1e9), K, q * 0.4); if (!v.geloest) return; K.nimm(1 + v.L.length / 8, 'post');
    const S = P.zustand(), W = [], R = new Regal(P, null, X); for (const a of v.L) { if (S.fertig || S.tot) break; const b = P.darf(S, a) ? a : 0; P.tu(S, b); W.push(b); K.nimm(1, 'schritte'); if (!S.tot) R.stelle(S, W); } if (S.fertig) { e.p++; this.geloest(i, W, X); return; } const ende = K.rest - q * 0.6, H = new Haltung(null, GEWOHNT), rr = wuerfel(1 + Math.floor(r() * 1e9)); while (K.rest > ende && K.rest > 0) if (R.probiere(H, rr, K, X.weit, 0) === 2) { e.p++; this.geloest(i, R.B.L, X); this.log.push({ was: 'über ein eigenes Gesetz gelöst', i, gesetz: kn, bei: K.voll - K.rest }); return; } }

  /** Alles auf einmal (Prüfung) */
  laufe() { while (!this.weiter()) { /* bis das Konto leer oder alles gelöst ist */ } return this.bericht(); }
  /** Ein Stück Arbeit. @returns {boolean} fertig? Im Spiel wird dies in kleinen Portionen gerufen */
  weiter() {
    const { o, K, A } = this; if (o.art === 'getrennt') return this.getrennt(); if (this.i === undefined) this.i = 0; if (this.i < A.length && K.rest > 0) { this.los(this.i++, this.U, o.g); if (this.i === A.length) this.erste = this.L.filter(Boolean).length; return false; } const O = this.offen(); if (!O.length || K.rest < 300) return true;
    const nach = K.voll - K.rest, frist = this.frist ||= K.rest * (1 - o.teil), forscht = o.art !== 'eine' && K.rest > frist, q = Math.min(K.rest, o.g * (this.zorn || 1));
    if (forscht) { let art = o.art, sich = null; if (art === 'frei') { const vor = this.war || { gut: 1, o: O.length }; const pl = o.plan[vor.gut ? (O.length > A.length * 0.2 ? 0 : 1) : O.length > A.length * 0.2 ? 2 : 3]; art = pl.art; sich = this.o; this.o = { ...o, ...pl }; } const vorher = this.offen().length, u = this.zahl.uebernommen; if (this.o.gesetz && this.r() < this.o.gesetz) this.schrittGesetz(q); else if (art === 'neben') this.schrittNeben(q); else if (art === 'tief') this.schrittTief(q); else this.schrittSelbst(q); if (sich) { this.o = sich; this.war = { gut: this.offen().length < vorher || this.zahl.uebernommen > u ? 1 : 0 }; } if (art !== 'tief') { const b = this.beste(); if (b.p >= 2 && name(b.U) !== name(this.U) && this.guete(b) > this.guete(this.buch(this.U)) + 0.1) this.uebernimm(b.U, 'Tafel'); } this._r = (this._r || 0) + (nach ? 1 : 0); return false; }
    // Rest: offene Aufgaben reihum mit der besten bekannten Fassung, jedes Mal etwas geduldiger
    if (this.j === undefined || this.j >= this.R.length) { this.R = O; this.j = 0; if (this.zorn === undefined) this.zorn = 1; else this.zorn *= o.wachs; } const i = this.R[this.j++]; if (!this.L[i]) this.los(i, o.art === 'eine' ? this.U : this.r() < 0.75 ? this.U : this.zieh(6).U, Math.min(K.rest, o.g * this.zorn)); return false;
  }
  getrennt() { const { A, K, o } = this, k = Math.max(1, Math.round(o.k)); this.B ||= Array.from({ length: k }, (_, j) => new Reihe(A.filter((_, i) => i % k === j), Math.floor(this.r() * 1e9), K.voll / k, { ...o, art: 'selbst' })); for (const b of this.B) b.laufe(); this.B.forEach((b, j) => b.L.forEach((l, n) => { if (l) this.L[n * k + j] = l; })); for (const w of ['schritte', 'kopien', 'post', 'welten', 'lernen']) K[w] = this.B.reduce((s, b) => s + b.K[w], 0); K.welten += k; K.rest = this.B.reduce((s, b) => s + Math.max(0, b.K.rest), 0); this.zahl.uebernommen = this.B.reduce((s, b) => s + b.zahl.uebernommen, 0); const b = this.B.map((x) => x.beste()).sort((x, y) => y.p - x.p)[0]; this.U = b ? b.U : this.U; this.erste = this.B.reduce((s, x) => s + (x.erste || 0), 0); return true; }
  bericht() { const n = this.L.filter(Boolean).length, K = this.K; return { geloest: n, erste: this.erste || 0, offen: this.A.length - n, U: this.U, V: this.V, konto: { voll: K.voll, schritte: Math.round(K.schritte), kopien: K.kopien, post: Math.round(K.post), welten: K.welten, rest: Math.max(0, Math.round(K.rest)) }, zahl: this.zahl, fassungen: this.T.size, L: this.L, log: this.log }; }
}
export const reihe = (A, saat, voll, o) => new Reihe(A, saat, voll, o).laufe();
void klemm;
