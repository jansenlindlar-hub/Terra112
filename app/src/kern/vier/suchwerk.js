// Suchwerke: kleine Programme, die zu einem Erlebten die kürzeste Zustandstafel suchen.
//
// Bis Fassung IV.2 stand der Ablauf dieser Suche fest (./zustandstafel.js · baueTafeln). Hier ist er selbst etwas Lernbares: eine kurze Liste von Schritten mit wenigen Zahlen. Eine Einheit kann ihr Suchwerk verändern,
// verkürzen, weitergeben und sich Teile von anderen geben lassen. Alle Schritte sind geprüfte, begrenzte Bausteine; ein Programm kann nichts anderes tun als sie der Reihe nach ausführen, und jedes endet.
//
//   pass n mut            n schnelle Durchgänge vom Anfang her, mut: wie viel Zufall
//   unten proben mut mal  mit wenigen Lagen anfangen und mehr erlauben, bis es geht
//   oben proben mut       eine Lage weniger als bisher versuchen
//   farbe schritte mut n  das ganze Erlebte auf einmal färben (./farben.js), n verschiedene Lagenzahlen
//   andere n proben mut   weitere Lösungen mit gleicher oder etwas größerer Zahl von Lagen
//   umbau n frei          von der besten Tafel das meiste stehen lassen, den Rest neu entscheiden
//   glut schritte zu heiss  ausglühen: Übergänge verbiegen, Fehler vorübergehend erlauben
//   klettern n            einzelne Übergänge ändern, solange es kürzer wird
//   halt mindest | ruhe   aufhören, wenn es sicher nicht mit weniger Lagen geht · wenn der letzte Schritt nichts brachte
import { zufall } from '../sprache.js';
import { Farben } from './farben.js';
import { HOECHST } from './merkwerk.js';
import { Tafelbau, anfangsbaum, felder, kinder, laenge } from './zustandstafel.js';

const PROBEN = [150, 300, 600, 1500, 3000, 6000, 12000, 30000];
/** Jeder Schritt mit den Zahlen, die er annehmen darf */
export const SCHRITTE = Object.freeze({
  pass: [[1, 2, 3, 5, 8, 12, 20, 40], [0, 0.4, 0.8, 1.5]], unten: [PROBEN, [0.2, 0.5, 1, 1.5], [1, 2, 4]], oben: [PROBEN, [0.2, 0.5, 1]], farbe: [[5e4, 1e5, 2e5, 4e5, 8e5, 1.6e6, 3.2e6], [0.05, 0.1, 0.3], [1, 2, 3]],
  andere: [[1, 2, 5, 10, 20, 40], PROBEN.slice(1, 5), [0.5, 1, 2]], umbau: [[3, 6, 12, 25, 50, 100], [0.15, 0.3, 0.5]], glut: [[200, 500, 1000, 2000, 4000], [0, 1], [3, 6, 10]], klettern: [[1, 2, 4, 8]], halt: [['mindest', 'ruhe']],
});
export const HOECHSTENS = 10;
/** Prüft ein Programm von außen. @returns {string|null} Grund der Ablehnung */
export function pruefeWerk(P) { if (!Array.isArray(P) || P.length < 1 || P.length > HOECHSTENS) return 'Länge'; for (const s of P) { const Z = Array.isArray(s) ? SCHRITTE[s[0]] : null; if (!Z || s.length !== Z.length + 1) return 'Schritt'; for (let i = 0; i < Z.length; i++) if (!Z[i].includes(s[i + 1])) return 'Zahl'; } return P[0][0] === 'halt' ? 'Anfang' : null; }
/** Größe eines Programms in Bit: welcher Schritt, welche Zahlen */
export const groesseWerk = (P) => P.reduce((b, s) => b + Math.log2(Object.keys(SCHRITTE).length) + SCHRITTE[s[0]].reduce((x, Z) => x + Math.log2(Z.length), 0), Math.log2(HOECHSTENS));
export const werkText = (P) => P.map((s) => s.map((x) => (typeof x === 'number' ? String(x).replace('.', ',') : x)).join(' ')).join(' · ');

/** Glüht eine fertige Tafel aus. Aus dem Archiv: am 28.12. um 16:48 gebaut und als Zusatz zur festen Suche abgelehnt, weil sie dort 0,4 Einheiten je Fall kostete und kaum half */
export function gluehe(l, m, r, { schritte = 2000, zu = 1, heiss = 6, kalt = 0.4, fehler = 7 } = {}) {
  const { k, q, T, A, O, F, G } = l, n = Math.min(HOECHST - 1, m.n + zu), W = l.eng ? l.L.weite : 256, lq = Math.log2(q), D = new Int8Array(n * k), aus = new Int8Array(n * k), l1 = [0.8, ...Array.from({ length: n }, (_, i) => 0.8 + Math.log2(i + 2))]; for (let s = 0; s < n; s++) for (let a = 0; a < k; a++) { const t = s < m.n ? m.D[s][a] : -1; D[s * k + a] = t < 0 ? (r() < 0.6 ? s : Math.floor(r() * n)) : t; }
  let arbeit = 0; const koste = () => { aus.fill(-1); let s = 0, f = 0, e = 0; for (let t = 0; t < T; t++) { if (F[t]) s = 0; if (G[t] >= W) continue; const i = s * k + A[t]; if (aus[i] < 0) { aus[i] = O[t]; f++; } else if (aus[i] !== O[t]) e++; s = D[i]; } arbeit += T * 3; let lagen = 0, b = 1; for (let s1 = 0; s1 < n; s1++) { let da = false; for (let a = 0; a < k; a++) if (aus[s1 * k + a] >= 0) da = true; if (da) lagen++; } const ln = l1[Math.max(1, lagen)]; for (let a = 0; a < k; a++) { let fest = true, x = 0, y = 0; for (let s1 = 0; s1 < n; s1++) { const i = s1 * k + a; if (aus[i] < 0) continue; if (D[i] === s1) x++; else { y++; fest = false; } } b += fest ? (x ? 0.7 : 0) : x * 0.8 + y * ln; } return [b + lagen * 0.5 + f * lq + e * fehler, e]; };
  let [c, e] = koste(), best = e ? Infinity : c, B = e ? null : D.slice(); const q0 = Math.pow(kalt / heiss, 1 / Math.max(1, schritte)); let H = heiss; for (let j = 0; j < schritte; j++, H *= q0) { let i; do i = Math.floor(r() * n * k); while (aus[i] < 0); const alt = D[i], s = Math.floor(i / k), u = r(); D[i] = u < 0.25 ? s : Math.floor(r() * n); if (D[i] === alt) continue; const [c1, e1] = koste(); if (c1 <= c || r() < Math.exp((c - c1) / H)) { c = c1; e = e1; if (!e && c < best - 1e-6) { best = c; B = D.slice(); } } else { D[i] = alt; if (aus[i] < 0) koste(); } }
  l.uhr.n += arbeit; if (!B) return null; D.set(B); koste(); const nr = new Map([[0, 0]]), R = [0]; for (let j = 0; j < R.length; j++) for (let a = 0; a < k; a++) { const i = R[j] * k + a; if (aus[i] >= 0 && !nr.has(D[i])) { nr.set(D[i], R.length); R.push(D[i]); } } return { n: R.length, D: R.map((s) => Array.from({ length: k }, (_, a) => (aus[s * k + a] < 0 ? -1 : nr.get(D[s * k + a])))) };
}

/** Eine laufende Suche an einem Erlebten. l: wie eine Lernerin ({ k, q, T, A, O, F, G, tz, uhr }) */
export class Suche {
  constructor(l, { saat = 1, baum = null, hoechst = HOECHST - 1, deckel = Infinity } = {}) { this.l = l; this.b = baum || anfangsbaum(l); if (baum) l.uhr.n += l.T; this.T = new Tafelbau(this.b, l.uhr); this.r = zufall(saat * 7321 + 3); this.M = new Map(); this.best = null; this.hoechst = hoechst; this.anfang = l.uhr.n; this.deckel = deckel; this.C = null; this.zuletzt = false; }
  /** Geht eine Tafel mit allem auf, was erlebt wurde? @returns Zahl der Augenblicke, zu denen sie nichts sagt, oder −1 bei einem Widerspruch */
  geht(D) { const { T, A, O, F } = this.l, { k } = this.b, aus = new Int8Array(D.length * k).fill(-1); let s = 0, lose = 0; this.l.uhr.n += T * 2; for (let t = 0; t < T; t++) { if (F[t]) s = 0; if (s < 0) { lose++; continue; } const i = s * k + A[t]; if (aus[i] < 0) aus[i] = O[t]; else if (aus[i] !== O[t]) return -1; if (D[s][A[t]] < 0) lose++; s = D[s][A[t]]; } return lose; }
  nimm(m) { if (!m) return null; const s = JSON.stringify(m.D); let x = this.M.get(s); if (!x) { const lose = this.geht(m.D); if (lose !== 0) return null; const bit = laenge(m, this.b.k); this.M.set(s, (x = { n: m.n, D: m.D, bit, alles: bit + felder(m) * Math.log2(this.b.q) })); } if (!this.best || x.alles < this.best.alles - 1e-9) { this.best = x; this.zuletzt = true; } return x; }
  farben() { return (this.C ||= new Farben(this.b, this.l.uhr)); }
  rest() { return this.deckel - (this.l.uhr.n - this.anfang); }
  /** @returns {boolean} weitermachen? */
  schritt(s) {
    const { T, r, l, hoechst } = this, voll = () => this.rest() <= 0; if (s[0] === 'halt') return s[1] === 'ruhe' ? this.zuletzt : !(this.best && this.best.n <= Math.max(1, this.farben().clique.length)); this.zuletzt = false; if (voll()) return false;
    switch (s[0]) {
      case 'pass': { let g = this.best ? Math.min(hoechst, this.best.n + 1) : hoechst; for (let i = 0; i < s[1] && !voll(); i++) { const m = T.durchgang(r, { mut: i ? s[2] * (0.6 + 0.35 * (i % 5)) : 0, hoechst: g }); this.nimm(m); if (m) g = Math.min(g, m.n + 1); } break; }
      case 'unten': { let klein = Math.min(hoechst + 1, ...[...this.M.values()].map((m) => m.n)); for (let n = this.C ? Math.max(2, this.C.clique.length) : 2; n <= Math.min(klein, hoechst) && !voll(); n++) { let da = 0; for (let j = 0; j < s[3] && !voll(); j++) { const m = T.flink(r, n, s[1], s[2] * (1 + j)); if (m) { this.nimm(m); da++; } else if (T.rest > 0) break; } if (da) { klein = Math.min(klein, n); break; } } break; }
      case 'oben': { let n = this.best ? this.best.n - 1 : hoechst, fehl = 0; while (n >= 1 && fehl < 2 && !voll()) { const m = T.flink(r, n, s[1], s[2] * (1 + fehl)); if (m) { this.nimm(m); n = m.n - 1; fehl = 0; } else { if (T.rest > 0) break; fehl++; } } break; }
      case 'farbe': { const C = this.farben(); let da = 0; for (let n = Math.max(2, C.clique.length); n <= hoechst && da < s[3] && !voll(); n++) { if (this.best && n > this.best.n + 2) break; const m = C.suche(n, Math.min(s[1], Math.max(0, this.rest())), r, s[2]); if (m) { this.nimm(m); da++; } } break; }
      case 'andere': { if (!this.best) break; const n0 = Math.min(...[...this.M.values()].map((m) => m.n)); for (let j = 0; j < s[1] && !voll(); j++) this.nimm(T.flink(r, Math.min(hoechst, n0 + (j % 3)), s[2], s[3] * (0.4 + 0.4 * (j % 5)))); break; }
      case 'umbau': { let jetzt = this.best; for (let i = 0; i < s[1] && jetzt && !voll(); i++) { const x = this.nimm(T.durchgang(r, { mut: 0.5 + 0.5 * (i % 4), hoechst: Math.min(hoechst, this.best.n + 2), alt: jetzt, frei: s[2] })); if (x && x.alles <= jetzt.alles + (i % 5 === 4 ? 3 : 0)) jetzt = x; } break; }
      case 'glut': if (this.best) this.nimm(gluehe(l, this.best, r, { schritte: s[1], zu: s[2], heiss: s[3] })); break;
      case 'klettern': for (let i = 0; i < s[1] && !voll(); i++) { const B = this.best; if (!B || B.geklettert) break; B.geklettert = true; for (const x of kinder(l, B, { viele: 3 })) if (x.alles < B.alles - 1e-6) this.nimm(x); } break;
      default: throw new Error(`Schritt ${s[0]}`);
    } return true;
  }
  /** Führt ein Programm aus. @returns die kürzeste gefundene Tafel oder null */
  lauf(P) { for (const s of P) if (!this.schritt(s)) break; return this.best; }
  /** Die kürzesten verschiedenen Tafeln */
  viele(n) { return [...this.M.values()].sort((x, y) => x.alles - y.alles).slice(0, n); }
}
/** Was man einem Erlebten ansieht, bevor man sucht. Kostet fast nichts; die Mindestzahl an Lagen (Gruppe) gibt es nur, wenn jemand danach fragt */
export const MERKMALE4 = ['Augenblicke', 'Tasten', 'Lichter', 'Knoten', 'Anfänge', 'Wechseltasten', 'Knoten je Taste'];
export function anblick(l, b) { const { k, q, T, F, tz } = l; let anf = 0, w = 0; for (let t = 0; t < T; t++) if (F[t] || !t) anf++; for (let a = 0; a < k; a++) { let n = 0; for (let o = 0; o < q; o++) if (tz[a * q + o] > 0) n++; if (n > 1) w++; } l.uhr.n += T + k * q; return [T, k, q, b.n, anf, w, Math.round(b.n / k)]; }
/** Ein Verteiler ist ein kleiner Baum aus Ja-Nein-Fragen an den Anblick; an den Blättern stehen Suchwerke. { f: Merkmal, w: Schwelle, ja, nein } oder { P: Programm } */
export function verteile(V, x) { while (!V.P) V = x[V.f] <= V.w ? V.ja : V.nein; return V; }
export const blaetter = (V) => (V.P ? [V] : [...blaetter(V.ja), ...blaetter(V.nein)]);
export const groesseVerteiler = (V) => (V.P ? groesseWerk(V.P) : Math.log2(MERKMALE4.length) + 6 + groesseVerteiler(V.ja) + groesseVerteiler(V.nein));
export function pruefeVerteiler(V, tief = 0) { if (!V || tief > 6) return 'Tiefe'; if (V.P) return pruefeWerk(V.P); if (!Number.isInteger(V.f) || V.f < 0 || V.f >= MERKMALE4.length || !Number.isFinite(V.w)) return 'Frage'; return pruefeVerteiler(V.ja, tief + 1) || pruefeVerteiler(V.nein, tief + 1); }
/** Sucht mit einem Verteiler: erst hinsehen, dann das zuständige kleine Suchwerk */
export function sucheMit(l, V, o = {}) { const S = new Suche(l, o), B = V.P ? V : verteile(V, anblick(l, S.b)); S.lauf(B.P); return S; }
