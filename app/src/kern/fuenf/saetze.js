// Sätze: die eigene kleine Sprache von GENESIS für das, was zwischen Tasten gilt.
//
// Eine Welt ist für sie eine Maschine, von der sie nur Tasten und Zeichen kennt. Ein Satz behauptet, dass zwei Folgen von Tasten überall dasselbe bewirken, egal in welcher Lage man gerade ist. Die Tasten sind freie Stellen:
//
//     ◻1 ◻2 = ◻2 ◻1        in welcher Reihenfolge, ist gleich
//     ◻1 ◻2 = ◻2           ◻2 überschreibt, was ◻1 tat
//     ◻1 ◻1 ◻1 = ·         dreimal ist wie keinmal
//
// Dazu kommen drei Arten von Sätzen über Zeichen: immer dasselbe Zeichen, dasselbe Zeichen wie eine andere Taste, ein Zeichen, das sich aus dem einer anderen Taste ergibt.
//
// Festgelegt und von mir programmiert: diese Grundform (höchstens 3 Stellen, linke Seite höchstens 4 Tasten, rechte höchstens 3, eine einzelne Taste bis 8-mal) und das Schließen: Kennt man eine Seite ganz und fehlt der
// anderen nur der letzte Schritt, ist er damit bekannt (der Grundgedanke der Nebenklassenaufzählung von Todd und Coxeter, 1936). Nicht festgelegt ist, welche der möglichen Sätze einen Namen bekommen, wie weit man ihnen nach
// wie vielen Bestätigungen trauen darf, welche zusammengehören und wann sie benutzt werden. Das lernt GENESIS aus ihren eigenen früheren Leben (./satzkunde.js).
export const STELLEN = 3, LINKS = 4, RECHTS = 3, POTENZ = 8;
const woerter = (n, s) => { let L = [[]]; const R = [[]]; for (let i = 0; i < n; i++) { L = L.flatMap((w) => Array.from({ length: s }, (_, a) => [...w, a])); R.push(...L); } return R; };
const vor = (a, b) => a.length - b.length || (a.join() < b.join() ? -1 : a.join() > b.join() ? 1 : 0);
/** Stellen in der Reihenfolge ihres ersten Auftretens nummerieren */
const ordne = (u, v) => { const nr = new Map(), f = (w) => w.map((a) => { if (!nr.has(a)) nr.set(a, nr.size); return nr.get(a); }); return [f(u), f(v), nr.size]; };
export function richte(u, v) { if (vor(u, v) < 0) [u, v] = [v, u]; const a = ordne(u, v); if (u.length === v.length) { const b = ordne(v, u); return vor(b[0], a[0]) < 0 || (vor(b[0], a[0]) === 0 && vor(b[1], a[1]) < 0) ? b : a; } return a; }
let ALLE_ = null;
/** Alle Sätze der Grundform, jeder einmal. [{ nr, u, v, s }] */
export function alleSaetze() {
  if (ALLE_) return ALLE_; const da = new Map(), L = [], nimm = (u, v) => { const [a, b, s] = richte(u, v), t = `${a.join('')}=${b.join('')}`; if (a.join() === b.join() || da.has(t)) return; da.set(t, 1); L.push({ u: a, v: b, s, t }); };
  const W = woerter(LINKS, STELLEN); for (const u of W) for (const v of W) if (vor(u, v) > 0 && v.length <= RECHTS && u.length + v.length <= 6) nimm(u, v); for (let n = 1; n <= POTENZ; n++) for (let m = Math.max(0, n - 3); m < n; m++) nimm(Array(n).fill(0), Array(m).fill(0)); for (let n = 1; n <= POTENZ; n++) nimm(Array(n).fill(0), []);
  L.sort((a, b) => a.u.length + a.v.length - b.u.length - b.v.length || a.s - b.s || vor(a.u, b.u) || vor(a.v, b.v)); L.forEach((x, i) => (x.nr = i)); return (ALLE_ = L);
}
/** Sätze über Zeichen. gleich: immer dasselbe · wie: wie eine andere Taste · folgt: ergibt sich aus dem Zeichen einer anderen */
export const ZEICHENSAETZE = [{ z: 'gleich', s: 1, t: 'Z1' }, { z: 'wie', s: 2, t: 'Z2' }, { z: 'folgt', s: 2, t: 'Z3' }];
/** Teilt den Stellen verschiedene Tasten zu */
const VT = new Map(); export function verteilungen(k, s) { const t = k * 8 + s; if (VT.has(t)) return VT.get(t); const R = []; const g = (L) => { if (L.length === s) { R.push(L); return; } for (let a = 0; a < k; a++) if (!L.includes(a)) g([...L, a]); }; g([]); VT.set(t, R); return R; }
/** Eine Tafel zum Weiterdenken: n Lagen, k Tasten, D: nächste Lage oder −1, S: Zeichen oder −1 */
export class Blatt {
  constructor(n, k, D, S, platz = 24) { this.n = n; this.k = k; this.platz = platz; this.D = new Int8Array(platz * k).fill(-1); this.S = new Int8Array(platz * k).fill(-1); this.D.set(D); if (S) this.S.set(S); this.uhr = null; this.arbeit = 0; }
  /** Aus einer Tafel der Werkstatt und dem Verlauf, zu dem sie gehört. l: { T, A, O, F } · beleg: So oft muss es nach einem Übergang weitergegangen sein, sonst weiß sie in Wahrheit nicht, wo sie danach war */
  static aus(m, k, l, beleg = 0) { const D = new Int8Array(m.n * k), S = new Int8Array(m.n * k).fill(-1); for (let s = 0; s < m.n; s++) for (let a = 0; a < k; a++) D[s * k + a] = m.D[s][a]; let s = 0; const N = beleg ? new Uint16Array(m.n * k) : null; for (let t = 0; t < l.T; t++) { if (l.F[t]) s = 0; if (s < 0) continue; const i = s * k + l.A[t]; S[i] = l.O[t]; s = D[i]; if (N && t + 1 < l.T && !l.F[t + 1]) N[i]++; } if (N) for (let i = 0; i < N.length; i++) if (N[i] < beleg) D[i] = -1; const b = new Blatt(m.n, k, D, S); b.arbeit += l.T; return b; }
  kopie() { const b = new Blatt(this.n, this.k, this.D, this.S, this.platz); return b; }
  /** Läuft w ab s mit den Tasten T. @returns Lage oder −1 − (Zahl der fehlenden Schritte), dazu this.bei: wo es abbricht */
  lauf(s, w, T) { const { D, k } = this; for (let i = 0; i < w.length; i++) { const x = D[s * k + T[w[i]]]; if (x < 0) { this.bei = s; this.arbeit += i + 1; return i - w.length; } s = x; } this.arbeit += w.length; return s; }
  /** Prüft einen Satz mit diesen Tasten in jeder Lage. @returns bestätigt (−1: widerlegt); this.luecken: wie viele Übergänge er füllen könnte */
  pruefe(x, T) { let c = 0, l = 0; for (let s = 0; s < this.n; s++) { const a = this.lauf(s, x.u, T), b = this.lauf(s, x.v, T); if (a >= 0 && b >= 0) { if (a !== b) return -1; c++; } else if ((a === -1 && b >= 0) || (b === -1 && a >= 0)) l++; } this.luecken = l; return c; }
  /** Füllt, was aus dem Satz folgt. @returns [[Lage, Taste, Ziel]] */
  fuelle(x, T, nimm = true) { const L = [], { D, k } = this; for (let s = 0; s < this.n; s++) { const a = this.lauf(s, x.u, T), pa = this.bei, b = this.lauf(s, x.v, T), pb = this.bei; if (a === -1 && b >= 0) { const t = T[x.u.at(-1)]; if (D[pa * k + t] < 0) { L.push([pa, t, b]); if (nimm) D[pa * k + t] = b; } } else if (b === -1 && a >= 0) { const t = T[x.v.at(-1)]; if (D[pb * k + t] < 0) { L.push([pb, t, a]); if (nimm) D[pb * k + t] = a; } } } return L; }
  /** Prüft einen Zeichensatz. @returns bestätigt (−1: widerlegt) */
  pruefeZ(x, T) { const { S, k, n } = this, a = T[0], b = T[1]; this.arbeit += n * 2; let c = 0, l = 0; if (x.z === 'gleich') { let v = -1; for (let s = 0; s < n; s++) { const y = S[s * k + a]; if (y < 0) { l++; continue; } if (v < 0) v = y; else if (v !== y) return -1; c++; } this.luecken = l; return c; }
    if (x.z === 'wie') { for (let s = 0; s < n; s++) { const y = S[s * k + a], z = S[s * k + b]; if (y < 0 && z >= 0) l++; if (y < 0 || z < 0) continue; if (y !== z) return -1; c++; } this.luecken = l; return c; }
    const g = [-1, -1, -1, -1, -1, -1, -1, -1]; let arten = 0; for (let s = 0; s < n; s++) { const y = S[s * k + a], z = S[s * k + b]; if (y < 0 || z < 0) continue; if (g[z] < 0) { g[z] = y; arten++; } else if (g[z] !== y) return -1; else c++; } for (let s = 0; s < n; s++) if (S[s * k + a] < 0 && S[s * k + b] >= 0 && g[S[s * k + b]] >= 0) l++; this.luecken = l; return arten > 1 ? c : 0; }
  fuelleZ(x, T, nimm = true) { const { S, k, n } = this, a = T[0], b = T[1], L = []; let v = -1; const g = [-1, -1, -1, -1, -1, -1, -1, -1]; for (let s = 0; s < n; s++) { const y = S[s * k + a]; if (y >= 0) { v = y; if (b !== undefined && S[s * k + b] >= 0) g[S[s * k + b]] = y; } } for (let s = 0; s < n; s++) { if (S[s * k + a] >= 0) continue; const y = x.z === 'gleich' ? v : S[s * k + b] < 0 ? -1 : x.z === 'wie' ? S[s * k + b] : g[S[s * k + b]]; if (y < 0) continue; L.push([s, a, y]); if (nimm) S[s * k + a] = y; } return L; }
  /** Wege von der Anfangslage zu jeder Lage, die kürzesten */
  wege() { const { n, k, D } = this, W = Array(n).fill(null); W[0] = []; const Q = [0]; for (const s of Q) for (let a = 0; a < k; a++) { const t = D[s * k + a]; if (t >= 0 && !W[t]) { W[t] = [...W[s], a]; Q.push(t); } } return W; }
  geh(w) { let s = 0; for (const a of w) { s = this.D[s * this.k + a]; if (s < 0) return -1; } return s; }
}
const Z = ['◻1', '◻2', '◻3'], KETTE = (w, N = Z) => (w.length ? w.map((a) => N[a]).join(' ') : '·');
/** Kurz geschrieben */
export const satzText = (x, N = Z) => (x.z ? (x.z === 'gleich' ? `${N[0]} zeigt immer dasselbe` : x.z === 'wie' ? `${N[0]} zeigt dasselbe wie ${N[1]}` : `was ${N[0]} zeigt, folgt aus dem, was ${N[1]} zeigt`) : `${KETTE(x.u, N)} = ${KETTE(x.v, N)}`);
const mal = (w, N) => { const L = []; for (const a of w) { if (L.length && L.at(-1)[0] === a) L.at(-1)[1]++; else L.push([a, 1]); } return L.map(([a, n]) => (n === 1 ? N[a] : `${N[a]} ${n}-mal`)).join(', dann '); };
/** Auf Deutsch, aus der Form abgeleitet */
export function satzDeutsch(x, N = Z) {
  if (x.z) return x.z === 'gleich' ? `Taste ${N[0]} zeigt immer dasselbe Zeichen` : x.z === 'wie' ? `Taste ${N[0]} zeigt überall dasselbe wie Taste ${N[1]}` : `Was Taste ${N[0]} zeigt, lässt sich aus dem Zeichen von Taste ${N[1]} ablesen`;
  const { u, v } = x, t = u.join('') + '=' + v.join(''); if (t === '0=') return `${N[0]} bewirkt nichts`; if (t === '0=1') return `${N[0]} und ${N[1]} bewirken dasselbe`; if (t === '01=10') return `Ob erst ${N[0]} oder erst ${N[1]}, ist gleich`; if (t === '01=1') return `${N[1]} überschreibt, was ${N[0]} getan hat`; if (t === '01=0') return `Nach ${N[0]} bewirkt ${N[1]} nichts`; if (t === '01=') return `${N[1]} macht ${N[0]} rückgängig`; if (t === '00=0') return `${N[0]} ein zweites Mal bewirkt nichts mehr`;
  if (x.s === 1 && !v.length) return `Nach ${u.length}-mal ${N[0]} ist alles wie vorher`; if (x.s === 1 && u.length === v.length + 1) return `Ab ${v.length}-mal ${N[0]} ändert weiteres Drücken nichts`; return `${mal(u, N)} bewirkt dasselbe wie ${v.length ? mal(v, N) : 'gar nichts'}`;
}
