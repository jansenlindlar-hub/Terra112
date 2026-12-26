// Das kleine Netz: ahnt, welcher Entwurf das genaue Anordnen lohnt.
//
// Eine Kette von Teilen ist in Mikrosekunden gewürfelt, sie in den Raum zu setzen und zu prüfen kostet Millisekunden. Das Netz sieht nur
// die Kette, die Form und das Tragwerk und schätzt, welche Note am Ende herauskäme. Der Erfinder würfelt je Versuch mehrere Ketten und
// ordnet nur die vielversprechendste an; jeder fünfte Versuch bleibt frei für Ungewöhnliches. Es lernt aus jedem Ergebnis.
//
// Ob es hilft, wird gemessen, nicht geglaubt: vergleiche() löst fremde Aufgaben mit und ohne Netz im selben Zeitbudget. Ein neuer Stand
// ersetzt den bewährten nur, wenn er dabei besser ist (geist.js).

import { FORMEN, HIMMEL, Suche, WIRKUNGEN } from './erfinder.js';
import { WT } from './werkteile.js';
import { zufall } from '../bauhuette/werkzeug.js';

const T = Object.keys(WT), F = Object.keys(FORMEN), G = [...new Set(Object.values(FORMEN).flat())], EIN = T.length + F.length * 2 + G.length + 5, MITTE = 12, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Kette, Form und Tragwerk als Zahlen */
export function merkmale(p, x = new Float32Array(EIN)) { x.fill(0); let o = 0; for (const n of p.n) { x[T.indexOf(n)] = 1; if (WT[n].ort === 'oben') o++; } let i = T.length; x[i + F.indexOf(p.form)] = 1; i += F.length; x[i + F.indexOf(p.form)] = o / 2; i += F.length; x[i + G.indexOf(p.trag)] = 1; i += G.length; x[i] = p.n.length / 7; x[i + 1] = p.k.filter((e) => e[2] === 'wasser').length / 4; x[i + 2] = p.k.filter((e) => e[2] === 'drehung').length / 3; x[i + 3] = o / 3; x[i + 4] = 1; return x; }

export class Netz {
  constructor(saat = 7) { const r = zufall(saat); this.A = Float32Array.from({ length: EIN * MITTE }, () => (r() - 0.5) * 0.5); this.B = Float32Array.from({ length: MITTE + 1 }, () => (r() - 0.5) * 0.5); this.x = new Float32Array(EIN); this.h = new Float32Array(MITTE); this.n = 0; this.fehler = 1; }
  schaetze(p) { const x = merkmale(p, this.x); let y = this.B[MITTE]; for (let j = 0; j < MITTE; j++) { let s = 0; for (let i = 0; i < EIN; i++) if (x[i]) s += x[i] * this.A[j * EIN + i]; this.h[j] = Math.tanh(s); y += this.h[j] * this.B[j]; } return y; }
  /** w: Wert aus der genauen Prüfung; negativ: ging nicht */
  lerne(p, w) { const soll = w < 0 ? -1 : klemm(w - 2, -0.8, 1.6), y = this.schaetze(p), e = klemm(soll - y, -1.5, 1.5), l = 0.06 / (1 + this.n / 6000); for (let j = 0; j < MITTE; j++) { const d = e * this.B[j] * (1 - this.h[j] ** 2) * l; this.B[j] += l * e * this.h[j]; for (let i = 0; i < EIN; i++) if (this.x[i]) this.A[j * EIN + i] += d * this.x[i]; } this.B[MITTE] += l * e; this.n++; this.fehler += (e * e - this.fehler) * 0.01; }
  zustand() { const q = (a) => Array.from(a, (v) => Math.round(v * 1000)); return { e: EIN, n: this.n, a: q(this.A), b: q(this.B) }; }
  static aus(j) { if (!j || j.e !== EIN || !Array.isArray(j.a) || j.a.length !== EIN * MITTE || !Array.isArray(j.b) || j.b.length !== MITTE + 1) return null; const z = (v) => (Number.isFinite(v) ? klemm(v / 1000, -30, 30) : 0), N = new Netz(); N.A = Float32Array.from(j.a, z); N.B = Float32Array.from(j.b, z); N.n = klemm(Number(j.n) || 0, 0, 1e9); return N; }
  kopie() { const N = new Netz(); N.A = this.A.slice(); N.B = this.B.slice(); N.n = this.n; return N; }
}

/** Eine Aufgabe, die so noch nicht dran war */
export function aufgabe(r) { const L = WIRKUNGEN.slice(), tut = [L.splice(Math.floor(r() * L.length), 1)[0]]; if (r() < 0.5) tut.push(L[Math.floor(r() * L.length)]); return { tut, von: r() < 0.4 ? [HIMMEL[Math.floor(r() * 3)]] : [], form: r() < 0.25 ? F[Math.floor(r() * F.length)] : null }; }
/**
 * Dieselben n Aufgaben, je ms Millisekunden, mit jedem der Netze (null: ohne). @returns [{ wert: Mittel der besten Werte, gefunden, versuche }]
 */
export function vergleiche(netze, { n = 12, ms = 25, saat = 1 } = {}) { return netze.map((N) => { let s = 0, da = 0, v = 0; for (let i = 0; i < n; i++) { const S = new Suche(aufgabe(zufall(saat * 1000 + i)), {}, zufall(saat * 77 + i * 13), { versuche: 1e9, netz: N, lernt: false }), t = performance.now(); while (performance.now() - t < ms) S.schritt(); v += S.i; if (S.best) { da++; s += S.best.w; } } return { wert: s / n, gefunden: da / n, versuche: v / n }; }); }
