// Wie eine GENESIS in einer Rätselwelt einen Weg sucht – allein, nebeneinander oder ineinander verschachtelt.
//
//   Haltung      zwei Gewichtstafeln: „an dieser Stelle, in dieser Lage“ und „zu dieser Zeit, an dieser Stelle“, dazu wenige allgemeine Gewohnheiten (G), die von Welt zu Welt mitgehen
//   Verlauf      ein Durchgang vom Start bis zum Ende oder Ziel. Jeder Schritt kostet 1, in welcher Tiefe auch immer
//   Lernen       die Haltung rückt ein Stück auf den besten bekannten Verlauf zu (das Nachrechnen des Verlaufs kostet seine Länge)
//   Tochter      bekommt eine Kopie der Haltung ihrer Mutter (kostet KOPIE), probiert, verwirft – und schickt nur ihren besten Verlauf zurück (kostet Länge/8)
//   Nachbarin    behält ihre eigene Haltung und liest von der gemeinsamen Tafel (gleiche Kosten je Nachricht)
//
// Das Verfahren der verschachtelten Haltung geht auf C. Rosin zurück (Nested Rollout Policy Adaptation, 2011). Neu sind hier die Konten, die Anordnungen und die Wahl durch GENESIS.

import { TATEN, wuerfel } from './raetsel.js';

const N = 1 << 13, M = N - 1; export const KOPIE = 64, GEWOHNHEITEN = 8;
export class Konto { constructor(rest) { this.rest = rest; this.voll = rest; this.schritte = 0; this.lernen = 0; this.kopien = 0; this.post = 0; this.welten = 0; } nimm(n, was) { this.rest -= n; this[was] += n; return this.rest > 0; } }
export class Haltung { constructor(von = null, G = null) { this.a = von ? von.a.slice() : new Float32Array(N); this.b = von ? von.b.slice() : new Float32Array(N); this.G = Float64Array.from(von ? von.G : G || new Float64Array(GEWOHNHEITEN)); } }

const lage = (S) => { let z = (S.auf * 31 + S.gl) | 0; if (S.k) for (let i = 0; i < S.k.length; i++) z = (Math.imul(z, 131) + S.k[i] + 7) | 0; return z; };
const h1 = (z, p, a) => (Math.imul(Math.imul(z, 2654435761 | 0) ^ (p * 8 + a), 1597334677) >>> 15) & M, h2 = (t, p, a) => (Math.imul((t * 1024 + p) * 8 + a, 2246822519 | 0) >>> 13) & M;
const DX = [0, 0, 0, 1, -1], DZ = [0, -1, 1, 0, 0];
/** Gewohnheiten: Merkmale einer Tat, unabhängig vom Ort: näher am nächsten Ziel, weiter weg, warten, warten vor einem geschlossenen Tor, umkehren, geradeaus, Hebel betreten, Kiste schieben */
function merkmale(P, S, a, war, F) { F.fill(0); if (!a) { F[2] = 1; for (let d = 1; d < 5; d++) { const c = S.p + DX[d] + DZ[d] * P.b, g = P.torAn[c]; if (g >= 0 && !P.torOffen(g, S.t + 1)) F[3] = 1; } return; } const D = P.wege(S.gl < P.glocken.length ? P.glocken[S.gl] : P.ziel), c = S.p + DX[a] + DZ[a] * P.b; if (D[c] < D[S.p]) F[0] = 1; else if (D[c] > D[S.p]) F[1] = 1; if (war && ((war === 1 && a === 2) || (war === 2 && a === 1) || (war === 3 && a === 4) || (war === 4 && a === 3))) F[4] = 1; if (war === a) F[5] = 1; const h = P.hebelAn[c]; if (h >= 0 && !(S.auf & (1 << h))) F[6] = 1; if (P.kisteAuf(c, S) >= 0) F[7] = 1; }
const E = new Float64Array(TATEN), FM = Array.from({ length: TATEN }, () => new Float64Array(GEWOHNHEITEN));
function waage(P, S, H, war) { const z = lage(S); let s = 0; for (let a = 0; a < TATEN; a++) { if (!P.darf(S, a)) { E[a] = 0; continue; } merkmale(P, S, a, war, FM[a]); let w = H.a[h1(z, S.p, a)] + H.b[h2(S.t, S.p, a)]; for (let i = 0; i < GEWOHNHEITEN; i++) w += H.G[i] * FM[a][i]; E[a] = Math.exp(w < -30 ? -30 : w > 30 ? 30 : w); s += E[a]; } return s; }

/** Ein Durchgang. @returns {{ w: number, L: number[] }} */
export function verlauf(P, H, r, K, start = null) { const S = start ? { ...start, k: start.k ? start.k.slice() : null } : P.zustand(), L = []; let war = 0; while (S.t < P.dauer && !S.fertig && !S.tot && K.rest > 0) { let q = waage(P, S, H, war) * r(), a = 0; for (let i = 0; i < TATEN; i++) { if (!E[i]) continue; a = i; if ((q -= E[i]) <= 0) break; } P.tu(S, a); L.push(a); war = a; K.nimm(1, 'schritte'); } return { w: P.wert(S), L, fertig: S.fertig }; }
/** Rückt die Haltung auf einen Verlauf zu. g: Lernrate der Gewohnheiten (0: bleiben, wie sie sind) */
export function lerne(P, H, L, K, alpha = 1, g = 0) { const S = P.zustand(), A = H.a, B = H.b, D = []; let war = 0; for (const a of L) { if (S.fertig || S.tot) break; const s = waage(P, S, H, war), z = lage(S); for (let i = 0; i < TATEN; i++) if (E[i]) { const q = (i === a ? 1 : 0) - E[i] / s; D.push(h1(z, S.p, i), h2(S.t, S.p, i), q); if (g) for (let k = 0; k < GEWOHNHEITEN; k++) H.G[k] += g * q * FM[i][k]; } P.tu(S, a); war = a; } for (let i = 0; i < D.length; i += 3) { A[D[i]] += alpha * D[i + 2]; B[D[i + 1]] += alpha * D[i + 2]; } K.nimm(L.length, 'lernen'); }

const besser = (a, b) => !b || a.w >= b.w;
/** Eine Welt probiert allein, bis ihr Anteil aufgebraucht ist. Sie rückt nach jedem Verlauf auf den besten zu. geduld: so lange ohne Verbesserung, dann beginnt sie mit frischer Haltung (0: nie) */
export function allein(P, H, r, K, anteil, { best = null, geduld = 0, alpha = 1, bisFertig = true, start = null } = {}) { const ende = Math.max(0, K.rest - anteil); let still = 0, B = best, hier = best; const G = H.G; while (K.rest > ende && K.rest > 0) { const v = verlauf(P, H, r, K, start); if (besser(v, hier)) { still = v.w > (hier?.w ?? -1e9) ? 0 : still + 1; hier = v; } else still++; if (besser(v, B)) B = v; if (bisFertig && B.fertig) break; lerne(P, H, hier.L, K, alpha); if (geduld && still > geduld) { H = new Haltung(null, G); hier = null; still = 0; K.nimm(KOPIE, 'kopien'); } } return B; }

// ───────────────────────────────────────────────────────────────────────────── Zwischenstände ──
/**
 * Merkmale einer Lage, aus denen GENESIS ihre Unterscheidungen baut. Was sie bedeuten, erfährt sie nicht: Für sie sind es Nummern.
 *  0 Weg zum nächsten Ziel · 1 Kisten bis zu freien Platten · 2 Figur bis zur nächsten Kiste · 3 Figur bis zum nächsten ungenutzten Hebel · 4 Takt des nächsten Tors · 5 Spalte · 6 Zeile · 7 Zeit · 8 Kisten verschoben · 9 offene Tore
 */
export const MERKMALE = 10;
const abst = (P, a, b) => Math.abs((a % P.b) - (b % P.b)) + Math.abs(((a / P.b) | 0) - ((b / P.b) | 0));
export function merkmal(P, S, i) {
  if (i === 0) return P.wege(S.gl < P.glocken.length ? P.glocken[S.gl] : P.ziel)[S.p]; if (i === 5) return S.p % P.b; if (i === 6) return (S.p / P.b) | 0; if (i === 7) return S.t;
  if (i === 1) { let s = 0; for (const g of P.tueren) if (g.art === 'platte' && S.k) { let m = 99; for (const c of S.k) m = Math.min(m, abst(P, c, g.q)); s += m; } return s; }
  if (i === 2) { let m = 0; if (S.k) { m = 99; for (const c of S.k) if (!P.tueren.some((g) => g.q === c)) m = Math.min(m, abst(P, S.p, c)); if (m === 99) m = 0; } return m; }
  if (i === 3) { let m = 99; for (let k = 0; k < P.tueren.length; k++) if (P.tueren[k].art !== 'platte' && !(S.auf & (1 << k))) m = Math.min(m, P.wege(P.tueren[k].q)[S.p]); return m === 99 ? 0 : m; }
  if (i === 4) { let m = 99, f = 0; for (const g of P.tore) { const d = P.wege(g.c)[S.p]; if (d < m) { m = d; f = (((S.t + g.f) % g.p) + g.p) % g.p; } } return f; }
  if (i === 8) { let n = 0; if (S.k) for (let k = 0; k < S.k.length; k++) n += S.k[k] !== P.kisten[k] ? 1 : 0; return n; } let n = 0; for (let k = 0; k < P.tore.length; k++) n += P.torOffen(k, S.t) ? 1 : 0; return n;
}
/** Eine Unterscheidung: teil[i] = 0: beachte Merkmal i nicht, sonst in Stufen dieser Breite. zieh[i]: Gewicht in der Bewertung. Die Grundfassung hat der Entwickler geschrieben */
export const GRUND = Object.freeze({ teil: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0], zieh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], weit: 24, neugier: 14, zug: Object.freeze([]) });
/**
 * Ein Handgriff [i, n, z]: „Suche von hier aus, bis Nummer i kleiner ist als jetzt.“ Breite zuerst, höchstens n Lagen; z = 1: Dieselbe Stelle zu einer anderen Zeit gilt als andere Lage.
 * Das Verfahren ist allgemein und vom Entwickler geschrieben. Welche Nummer, wie weit, in welcher Reihenfolge und wofür – das steht nirgends und muss gefunden werden. Jede ausprobierte Tat kostet einen Schritt.
 */
export function griff(P, S0, [i, n, z], K) {
  const m0 = merkmal(P, S0, i); if (m0 <= 0) return null; const key = (S) => (Math.imul(lage(S) ^ (S.p * 7919), 2654435761 | 0) ^ (z ? Math.imul(S.t + 1, 40503) : 0)) | 0, war = new Set([key(S0)]), Q = [{ S: S0, v: null, a: 0 }];
  for (let q = 0; q < Q.length && q < n && K.rest > 0; q++) { const e = Q[q]; if (e.S.t >= P.dauer) continue; for (let a = z ? 0 : 1; a < TATEN; a++) { if (!P.darf(e.S, a)) continue; const T = P.tu(kopie(e.S), a); K.nimm(1, 'schritte'); if (T.tot) continue; if (T.fertig || merkmal(P, T, i) < m0) { const L = [a]; for (let x = e; x.v; x = x.v) L.push(x.a); return { S: T, L: L.reverse() }; } const k = key(T); if (war.has(k)) continue; war.add(k); Q.push({ S: T, v: e, a }); } } return null;
}
export function station(P, S, U = GRUND) { let z = (Math.imul(S.auf, 2654435761 | 0) ^ Math.imul(S.gl + 1, 97531)) | 0; if (S.k) for (let i = 0; i < P.tueren.length; i++) if (P.tueren[i].art === 'platte' && P.kisteAuf(P.tueren[i].q, S) >= 0) z = (z + (1 << i) * 7919) | 0; for (let i = 0; i < MERKMALE; i++) if (U.teil[i]) z = (Math.imul(z ^ (Math.floor(merkmal(P, S, i) / U.teil[i]) + i * 512), 1597334677) + 0x5bd1e995) | 0; return z; }
export function wertung(P, S, U = GRUND) { let w = P.wert(S); if (!S.fertig) for (let i = 0; i < MERKMALE; i++) if (U.zieh[i]) w -= U.zieh[i] * merkmal(P, S, i); return w; }
const kopie = (S) => ({ ...S, k: S.k ? S.k.slice() : null });
/**
 * Eine Welt mit einem Regal voller Zwischenstände. Sie holt einen heraus, probiert von dort weiter und stellt jeden neuen oder früher erreichten hinein.
 * A: Map Station → { S, L (Weg bis dorthin), w, n (wie oft versucht) }. Herausholen kostet 4.
 */
export class Regal {
  constructor(P, von = null, U = GRUND) { this.P = P; this.U = U; this.A = new Map(); this.B = null; if (von) this.stelle(von.S, von.L); else this.stelle(P.zustand(), []); }
  stelle(S, L) { const k = station(this.P, S, this.U), w = wertung(this.P, S, this.U), e = this.A.get(k); if (e && e.L.length <= L.length) return false; this.A.set(k, { S: kopie(S), L: L.slice(), w, n: e ? e.n * 0.5 : 0, k }); return true; }
  /** Vielversprechend ist, was weit gekommen und noch selten versucht ist */
  waehle(r, neugier = this.U.neugier) { let b = null, bw = -1e9; for (const e of this.A.values()) { const w = e.w - neugier * Math.log(1 + e.n) - 6 * Math.log(1e-9 + r()) * -1 * 0.35; if (w > bw) { bw = w; b = e; } } b.n++; return b; }
  probiere(H, r, K, weit, alpha) {
    const P = this.P, e = this.waehle(r); let S = kopie(e.S); const L = []; K.nimm(4, 'kopien'); let war = 0, neu = 0, bw = e.w, bL = 0; const Z = this.U.zug; if (Z?.length) { let j = Math.floor(r() * Z.length), aus = 0; for (let d = 0; d < 12 && aus < Z.length && K.rest > 0; d++) { const g = griff(P, S, Z[j], K); if (!g) { j = (j + 1) % Z.length; aus++; continue; } aus = 0; S = g.S; for (const a of g.L) L.push(a); war = L[L.length - 1]; if (S.fertig) { this.B = { w: P.wert(S), L: [...e.L, ...L], fertig: true }; return 2; } this.stelle(S, [...e.L, ...L]) && (neu = 1); if (r() < 0.3) j = (j + 1) % Z.length; } } const bis = Math.min(P.dauer, S.t + weit); while (S.t < bis && !S.fertig && !S.tot && K.rest > 0) { let q = waage(P, S, H, war) * r(), a = 0; for (let i = 0; i < TATEN; i++) { if (!E[i]) continue; a = i; if ((q -= E[i]) <= 0) break; } P.tu(S, a); L.push(a); war = a; K.nimm(1, 'schritte'); if (S.tot) break; const w = wertung(P, S, this.U); if (w > bw) { bw = w; bL = L.length; } if (S.fertig) { this.B = { w, L: [...e.L, ...L], fertig: true }; return 2; } const k = station(P, S, this.U), x = this.A.get(k), n = e.L.length + L.length; if (!x || x.L.length > n) { this.A.set(k, { S: kopie(S), L: [...e.L, ...L], w, n: x ? x.n * 0.5 : 0, k }); neu = 1; } }
    if (bL && alpha) { const s = e.S, D = []; const Z = kopie(s); let v = 0; for (let i = 0; i < bL; i++) { const a = L[i], q = waage(P, Z, H, v), z = lage(Z); for (let j = 0; j < TATEN; j++) if (E[j]) D.push(h1(z, Z.p, j), h2(Z.t, Z.p, j), (j === a ? 1 : 0) - E[j] / q); P.tu(Z, a); v = a; } for (let i = 0; i < D.length; i += 3) { H.a[D[i]] += alpha * D[i + 2]; H.b[D[i + 1]] += alpha * D[i + 2]; } K.nimm(bL, 'lernen'); } return neu;
  }
  /** Die besten Stände, höchstens n */
  spitze(n) { return [...this.A.values()].sort((a, b) => b.w - a.w || a.L.length - b.L.length).slice(0, n); }
}
/** Mit Regal, in denselben Anordnungen. o: { art, k | zweige, weit, alpha, runde, teilt: so viele Stände gehen je Nachricht über die Tafel oder zurück zur Mutter } */
export function ordneRegal(P, G, saat, K, o) {
  const U = o.U || GRUND, weit = o.weit ?? U.weit, al = o.alpha ?? 0, n0 = o.teilt ?? 3; if (o.art === 'eine') { const R = new Regal(P, null, U), H = new Haltung(null, G), r = wuerfel(saat); K.welten++; while (K.rest > 0) if (R.probiere(H, r, K, weit, al) === 2) return R.B; return R.spitze(1)[0]; }
  if (o.art === 'einzeln') { let B = null; const voll = K.rest; for (let i = 0; i < o.k && K.rest > 0; i++) { K.welten++; K.nimm(KOPIE, 'kopien'); const R = new Regal(P, null, U), H = new Haltung(null, G), r = wuerfel(saat * 31 + i), ende = K.rest - voll / o.k + KOPIE; while (K.rest > ende && K.rest > 0) if (R.probiere(H, r, K, weit, al) === 2) return R.B; const b = R.spitze(1)[0]; if (!B || b.w > B.w) B = b; } return B; }
  const post = (K, e) => K.nimm(1 + e.L.length / 8, 'post');
  if (o.art === 'neben') { const T = new Regal(P, null, U), L = Array.from({ length: o.k }, (_, i) => ({ R: new Regal(P, null, U), H: new Haltung(null, G), r: wuerfel(saat * 31 + i) })); K.welten += o.k; K.nimm(KOPIE * o.k, 'kopien'); while (K.rest > 0) for (const x of L) { for (let i = 0; i < o.runde && K.rest > 0; i++) if (x.R.probiere(x.H, x.r, K, weit, al) === 2) return x.R.B; for (const e of x.R.spitze(n0)) if (T.stelle(e.S, e.L)) post(K, e); for (const e of T.spitze(n0)) if (x.R.stelle(e.S, e.L)) post(K, e); if (K.rest <= 0) break; } return T.spitze(1)[0]; }
  // Verschachtelt: Die Mutter gibt einen Zwischenstand ab; die Tochter beginnt ihre ganze Welt dort, mit einer Kopie der Haltung. Zurück kommen ihre besten Stände
  const Z = o.zweige, voll = K.rest, jeBlatt = voll / Z.reduce((a, b) => a * b, 1); const hinab = (von, H, t, r) => { const R = new Regal(P, von, U); if (t === Z.length) { const ende = K.rest - jeBlatt + KOPIE; while (K.rest > ende && K.rest > 0) if (R.probiere(H, r, K, weit, al) === 2) return R; return R; } for (let i = 0; i < Z[t] && K.rest > 0; i++) { const e = R.waehle(r); K.welten++; K.nimm(KOPIE, 'kopien'); post(K, e); const C = hinab(e, new Haltung(H), t + 1, r); if (C.B) { R.B = C.B; return R; } for (const q of C.spitze(n0)) if (R.stelle(q.S, q.L)) post(K, q); } return R; }; K.welten++; const R = hinab(null, new Haltung(null, G), 0, wuerfel(saat)); return R.B || R.spitze(1)[0];
}

/**
 * Anordnungen. o: { art: 'eine' | 'einzeln' | 'neben' | 'tief', k: Zahl der Welten, tiefe, geduld, alpha, runde, uebernahme }
 * Alle bekommen dieselbe Aufgabe, dieselben Gewohnheiten, dasselbe Konto. @returns {{ w, L, fertig }}
 */
export function ordne(P, G, saat, K, o) {
  const r = wuerfel(saat); if (o.art === 'eine') { K.welten++; return allein(P, new Haltung(null, G), r, K, K.rest, o); }
  if (o.art === 'einzeln') { let B = null; const n = o.k, voll = K.rest; for (let i = 0; i < n && K.rest > 0; i++) { K.welten++; K.nimm(KOPIE, 'kopien'); const b = allein(P, new Haltung(null, G), wuerfel(saat * 31 + i), K, voll / n - KOPIE, o); if (b && besser(b, B)) B = b; if (B?.fertig) break; } return B; }
  // Nebeneinander, mit gemeinsamer Tafel: Alle leben gleichzeitig. Nach jeder Runde schreibt jede ihren besten Verlauf an und liest den besten aller; mit Wahrscheinlichkeit „uebernahme“ rückt sie auf ihn statt auf den eigenen zu
  if (o.art === 'neben') { const n = o.k, L = Array.from({ length: n }, (_, i) => ({ H: new Haltung(null, G), r: wuerfel(saat * 31 + i), b: null })); K.welten += n; K.nimm(KOPIE * n, 'kopien'); let T = null; while (K.rest > 0) for (const x of L) { for (let i = 0; i < o.runde && K.rest > 0; i++) { const v = verlauf(P, x.H, x.r, K); if (besser(v, x.b)) x.b = v; if (x.b.fertig) return x.b; lerne(P, x.H, x.b.L, K, o.alpha ?? 1); } if (x.b && besser(x.b, T)) T = x.b; K.nimm(1 + (x.b?.L.length || 0) / 8, 'post'); if (T && x.r() < (o.uebernahme ?? 0.5)) { x.b = T; lerne(P, x.H, T.L, K, o.alpha ?? 1); } if (K.rest <= 0) break; } return T; }
  // Verschachtelt: Jede Tochter beginnt mit dem Stand ihrer Mutter, die Mutter lernt nur aus dem, was zurückkommt. zweige: Töchter je Ebene, von oben nach unten
  const Z = o.zweige, blaetter = Z.reduce((a, b) => a * b, 1), jeBlatt = K.rest / blaetter; const hinab = (H, t, rr) => { if (t === Z.length) return allein(P, H, rr, K, jeBlatt - KOPIE, { ...o, geduld: 0 }); let B = null; for (let i = 0; i < Z[t] && K.rest > 0; i++) { K.welten++; K.nimm(KOPIE, 'kopien'); const b = hinab(new Haltung(H), t + 1, rr); if (!b) break; K.nimm(1 + b.L.length / 8, 'post'); if (besser(b, B)) B = b; if (B.fertig) return B; lerne(P, H, B.L, K, o.alpha ?? 1); } return B; }; K.welten++; return hinab(new Haltung(null, G), 0, r);
}
