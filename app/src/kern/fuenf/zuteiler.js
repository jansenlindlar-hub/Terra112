// Der Zuteiler: Wer bekommt die nächste Portion Rechenarbeit, wie groß ist sie, und wann ist Schluss?
//
//   G  gleichmäßig   jeder Zweig der Reihe nach mit gleich viel Arbeit
//   N  nächster      der Zweig, dessen letzte Portion am meisten je Rechenschritt brachte
//   F  frei          gelernte Schätzungen: Wie wahrscheinlich ist der Fall nach dieser Portion gelöst, wie wahrscheinlich nach einer kleinen Folge von Portionen, und was kostet das? Lohnt nichts seinen Preis, hört sie auf
//   Z  zufällig      Portionen wie bei F, aber ohne hinzusehen
//   W  fest          feste Gewichte je Zweig, auch sehr ungleiche, unabhängig vom Fall
//   P  Programm      eine kurze feste Methode mit Bedingungen (./methode.js), so wie sie aus Zusammenarbeit verdichtet wurde
//
// Von mir programmiert: die Grundmerkmale, die Form der Schätzung (kleiner Wald, ./wald.js), der Vergleich „Treffer je Rechenschritt“ und die beiden Weiten (eine Portion, eine Folge von dreien).
// Von GENESIS gelernt: alle Fragen und Zahlen in den Bäumen, also welche Portion wann etwas wert ist und wann Schluss ist. Als gelöst gilt beim Lernen die kürzeste Erklärung, die sie selbst je zu diesem Fall gefunden hat;
// die Wahrheit kennt sie nicht. Sie sieht nur, was vor der Entscheidung feststeht. Die Arbeit des Entscheidens zählt auf derselben Uhr.
import { zufall } from '../sprache.js';
import { pflanze, schaetze, waldAus, waldText, fragen } from './wald.js';
import { NAMEN, STUFEN, ZAHL } from './werkstatt.js';

export const A = ZAHL * STUFEN;
export const SICHT = Object.freeze(['Länge des Erlebten', 'Tasten', 'verschiedene Anfänge', 'Verdichtung', 'Lagen', 'verschiedene Tafeln', 'dieselbe wiedergefunden', 'Portionen seit Fund', 'Arbeit seit Fund', 'Arbeit bisher', 'Abstand zur Mindestzahl', 'letzter Gewinn', 'Abstand zum Bewiesenen', 'geklettert', 'neue Tafeln zuletzt', 'geerbt', ...NAMEN.map((n) => `${n}: wie oft`), ...NAMEN.map((n) => `${n}: leer hintereinander`)]);
export const D = SICHT.length;
const L = new Float64Array(12);
export function sicht(W, X = new Float64Array(D)) { W.lage(L); const b = W.best; for (let i = 0; i < 12; i++) X[i] = L[i]; X[12] = b ? b.n - W.bew : 12; X[13] = b && b.geklettert ? 1 : 0; X[14] = Math.min(20, W.neue || 0); X[15] = W.anlass; for (let z = 0; z < ZAHL; z++) { const Z = W.zweige[z]; X[16 + z] = Z.hier ?? Z.mal; X[16 + ZAHL + z] = Math.min(4, Z.leer); } W.l.uhr.n += D; return X; }

/** Gelernte Schätzungen: je Portion ein Wald für „danach gelöst“ (eine Portion), einer für „nach einer Folge gelöst“ und einer für den Preis */
export class Schaetzung {
  constructor({ T1 = [], T3 = [], K1 = [], K3 = [], n = 0 } = {}) { this.T1 = T1; this.T3 = T3; this.K1 = K1; this.K3 = K3; this.n = n; }
  daten() { const g = (L) => L.map((w) => (w ? waldText(w) : null)); return { T1: g(this.T1), T3: g(this.T3), K1: g(this.K1), K3: g(this.K3), n: this.n }; }
  static aus(d) { const g = (L) => L.map((t) => (t ? waldAus(t) : null)); return new Schaetzung({ T1: g(d.T1), T3: g(d.T3), K1: g(d.K1), K3: g(d.K3), n: d.n }); }
  get fragen() { return [this.T1, this.T3, this.K1, this.K3].flat().reduce((s, w) => s + (w ? fragen(w) : 0), 0); }
  get handlungen() { return this.T1.filter(Boolean).length; }
}
export class Zuteiler {
  /** S: Schätzung (F) · preis: so viele Treffer je Million Rechenschritte muss eine Portion erwarten lassen · mischung: { zahl, a } (Z) · gewicht (W) · methode (P) · anfang: feste erste Portionen, gelten für alle */
  constructor({ art = 'F', S = null, preis = 0.05, mischung = null, gewicht = null, methode = null, anfang = [0], saat = 1, wuerfel = 0, weit = true, runden = 60 } = {}) { this.art = art; this.S = S; this.preis = preis; this.mischung = mischung; this.gewicht = gewicht; this.methode = methode; this.anfang = anfang; this.r = zufall(saat * 9176 + 5); this.wuerfel = wuerfel; this.weit = weit; this.runden = runden; this.X = new Float64Array(D); this.neuerFall(); }
  neuerFall() { this.konto = new Float64Array(ZAHL); this.nz = 0; this.offen = null; this.pc = 0; }
  /** @returns {{ z, stufe, wert } | null} null: hier aufhören */
  waehle(W, rest) {
    const uhr = W.l.uhr; if (rest <= 0 || W.sicher) return null; if (this.art !== 'P' && this.nz < this.anfang.length && !W.anlass) { const a = this.anfang[this.nz]; return { z: Math.floor(a / STUFEN), stufe: a % STUFEN, wert: 1 }; }
    switch (this.art) {
      case 'F': {
        if (this.wuerfel && this.r() < this.wuerfel) { const Z = NAMEN.map((_, z) => z).filter((z) => W.moeglich(z)); if (!Z.length) return null; const u = this.r(); return { z: Z[Math.floor(this.r() * Z.length)], stufe: u < 0.5 ? 0 : u < 0.8 ? 1 : 2, wert: 0, los: 1 }; }
        const { S } = this, X = sicht(W, this.X); let b = null, m = this.preis; for (let z = 0; z < ZAHL; z++) { if (!W.moeglich(z)) continue; for (let i = 0; i < STUFEN; i++) { const a = z * STUFEN + i, w = S.T1[a]; if (!w) continue; const k = 2 ** schaetze(S.K1[a], X, uhr), v = schaetze(w, X, uhr) / k; if (v > m) { m = v; b = { z, stufe: i, wert: v, k, weite: 1 }; } if (this.weit && S.T3[a]) { const v3 = schaetze(S.T3[a], X, uhr) / 2 ** schaetze(S.K3[a], X, uhr); if (v3 > m) { m = v3; b = { z, stufe: i, wert: v3, k, weite: 3 }; } } } } return b;
      }
      // Gleich viel Arbeit für jeden: Dran ist, wer bisher am wenigsten verbraucht hat; die Stufe wächst, solange er leer ausgeht
      case 'G': case 'W': { let b = -1, m = Infinity; for (let z = 0; z < ZAHL; z++) { if (!W.moeglich(z)) continue; const g = this.gewicht ? this.gewicht[z] : 1; if (g <= 0) continue; const v = this.konto[z] / g; if (v < m) { m = v; b = z; } } uhr.n += ZAHL * 2; return b < 0 ? null : { z: b, stufe: Math.min(STUFEN - 1, W.zweige[b].leer) }; }
      // Der größte zuletzt beobachtete Gewinn je Rechenschritt. Wer noch nie dran war, kommt zuerst, der Billigste vorn. Brachte zuletzt niemand etwas, der Reihe nach eine Stufe größer, bis alle Stufen leer waren
      case 'N': { let b = -1, m = 0; for (let z = 0; z < ZAHL; z++) { if (!W.moeglich(z)) continue; const Z = W.zweige[z], v = Z.kf ? Z.zuletzt / Z.kf : 1e9 - z; if (v > m) { m = v; b = z; } } uhr.n += ZAHL * 3; if (b < 0) { let g = Infinity; for (let z = 0; z < ZAHL; z++) if (W.moeglich(z) && W.zweige[z].leer < STUFEN) { const v = this.konto[z]; if (v < g) { g = v; b = z; } } } return b < 0 ? null : { z: b, stufe: Math.min(STUFEN - 1, W.zweige[b].leer) }; }
      case 'Z': { if (this.offen === null) { const Q = this.mischung.zahl; this.offen = Q[Math.floor(this.r() * Q.length)]; } if (this.offen-- <= 0) return null; const Q = this.mischung.a; for (let v = 0; v < 20; v++) { const a = Q[Math.floor(this.r() * Q.length)], z = Math.floor(a / STUFEN); if (W.moeglich(z)) return { z, stufe: a % STUFEN }; } return null; }
      case 'P': return this.methode.naechster(this, W);
      default: throw new Error(this.art);
    }
  }
  merke(p, W) { this.konto[p.z] += p.kosten; W.zweige[p.z].kf = p.kosten; this.nz++; }
  /** Untersucht einen Fall, bis die Regel aufhört, etwas bewiesen ist oder die Grenze erreicht ist. haken(Wahl, Portion): zum Mitschreiben */
  untersuche(W, grenze = Infinity, haken = null) { const uhr = W.l.uhr, n0 = uhr.n; for (;;) { const rest = grenze - (uhr.n - n0); if (rest <= 0 || this.nz >= this.runden) break; const w = this.waehle(W, rest); if (!w) break; const r2 = grenze - (uhr.n - n0); if (r2 <= 0) break; const p = W.portion(w.z, w.stufe, r2); this.merke(p, W); haken?.(w, p); if (p.ab) break; } return this.nz; }
}

// ─────────────────────────────────────────────────────────────── Lernen, was eine Portion wert ist ──
/**
 * V: Verläufe, jeder eine Liste { X, a, c: Kosten in Millionen, gut: ist die Erklärung vor diesem Schritt schon die kürzeste bekannte }; der letzte Eintrag ohne a.
 * Aus jedem Schritt wird eine Beobachtung: War der Fall danach gelöst, nach dreien, und was hat das gekostet? @returns {Schaetzung}
 */
export function lerne(V, { baeume = 20, tiefe = 3, blatt = 30, r = zufall(3), uhr = null, mindestens = 120, behalte = null } = {}) {
  const F = Array.from({ length: A }, () => []); let n = 0; for (const v of V) for (let i = 0; i + 1 < v.length; i++) { let c3 = 0, g3 = 0, j = i; for (; j + 1 < v.length && j < i + 3; j++) { c3 += v[j].c; if (v[j + 1].gut) { g3 = 1; break; } } const g0 = v[i].gut; F[v[i].a].push([v[i].X, g0 ? 0 : v[i + 1].gut, g0 ? 0 : g3, v[i].c, Math.max(c3, 1e-4)]); n++; }
  const S = new Schaetzung({ n }); F.forEach((P, a) => { if (P.length < mindestens || (behalte && !behalte.includes(a))) { S.T1[a] = S.T3[a] = S.K1[a] = S.K3[a] = null; return; } const X = new Float64Array(P.length * D); P.forEach((p, i) => X.set(p[0], i * D)); const o = { baeume, tiefe, blatt, r, uhr }, k = { ...o, baeume: 8, rate: 0.5 }; S.T1[a] = pflanze(X, Float64Array.from(P, (p) => p[1]), D, o); S.T3[a] = pflanze(X, Float64Array.from(P, (p) => p[2]), D, o); S.K1[a] = pflanze(X, Float64Array.from(P, (p) => Math.log2(Math.max(p[3], 1e-4))), D, k); S.K3[a] = pflanze(X, Float64Array.from(P, (p) => Math.log2(p[4])), D, k); }); return S;
}
