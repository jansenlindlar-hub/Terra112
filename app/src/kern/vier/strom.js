// Der Baukasten: Aus wenigen geprüften Bausteinen entstehen Gedächtnisse und Ereignisse, und jedes Stück lässt sich in jedes passende andere stecken.
//
// Zwei Arten von Strömen laufen neben dem Leben her. Ein Ereignis (E) ist in jedem Augenblick da oder nicht. Ein Wert (W) ist das, was man vor der nächsten Tat weiß. Rollen (T0, T1 … Taten, Z0 … Zeichen) sind offen: Erst die
// Welt, die ein Stück benutzt, findet heraus, welche ihrer Tasten gemeint sein könnte.
//
//   E   ['T', r] die Tat r · ['Z', r] das Zeichen r · ['immer'] · ['oder', E, E] · ['und', E, E] · ['nicht', E] · ['ist', W, c] der Wert ist gerade c · ['gleich', X, X] zwei Dinge sind gleich
//   W   ['halte', X, E] merkt sich X, sooft E geschieht · ['zähl', E, E|null, n, art, s] zählt das erste, das zweite setzt zurück · ['pendel', E, E, n, art, s] das eine hinauf, das andere hinab
//   X   ein Wert oder ['Tat'], ['Zeichen'] dieses Augenblicks
//   n: 2 … 8 Werte · art: 'w' Wand oder 'r' Ring · s: Wert bei einem frischen Anfang. Zahlen dürfen offen bleiben: 'n', 'n2', 'a', 'a2', 's'
//   ['loch', 'E'|'W'] ist eine offene Stelle: Hier fehlt noch etwas, das ein anderes Stück liefern könnte
//
// Jeder Ausdruck ist begrenzt groß, hat keine Schleife und keinen Zugriff auf irgendetwas außer Tat, Zeichen und seine eigenen Werte. Ausgeführt wird er nur als Tafel mit höchstens 64 Lagen.

export const GROSS = 24, LAGEN = 64, WERTE = 9;
const E = new Set(['T', 'Z', 'immer', 'oder', 'und', 'nicht', 'ist', 'gleich']), W = new Set(['halte', 'zähl', 'pendel']);
/** Art der offenen Stellen eines Bausteins, der Reihe nach */
export const STELLEN = Object.freeze({ T: [], Z: [], immer: [], oder: ['E', 'E'], und: ['E', 'E'], nicht: ['E'], ist: ['W'], gleich: ['X', 'X'], halte: ['X', 'E'], zähl: ['E', 'E?'], pendel: ['E', 'E'] });
export const typ = (x) => (x[0] === 'loch' ? x[1] : E.has(x[0]) ? 'E' : W.has(x[0]) ? 'W' : x[0] === 'Tat' || x[0] === 'Zeichen' ? 'X' : null);
export const groesse = (x) => (!Array.isArray(x) ? 0 : 1 + (STELLEN[x[0]] || []).reduce((s, _, i) => s + groesse(x[i + 1]), 0));
const offen = (v, L) => L.includes(v);
/** Prüft einen Ausdruck von außen. @returns {string|null} */
export function pruefeStrom(x, art = null) {
  let n = 0; const geh = (y, soll) => { if (++n > GROSS || !Array.isArray(y)) return 'Größe'; const t = typ(y); if (!t) return 'Baustein'; if (soll === 'E' && t !== 'E') return 'Ereignis erwartet'; if (soll === 'W' && t !== 'W') return 'Wert erwartet'; if (soll === 'X' && t === 'E') return 'Wert erwartet'; const [b] = y;
    if (b === 'loch') return y[1] === 'E' || y[1] === 'W' ? null : 'Loch'; if (b === 'T' || b === 'Z') return Number.isInteger(y[1]) && y[1] >= 0 && y[1] < 8 ? null : 'Rolle'; if (b === 'ist' && !(Number.isInteger(y[2]) && y[2] >= 0 && y[2] < WERTE) && !offen(y[2], ['c'])) return 'Zahl';
    if (b === 'zähl' || b === 'pendel') { if (!(Number.isInteger(y[3]) && y[3] >= 2 && y[3] <= 8) && !offen(y[3], ['n', 'n2'])) return 'Zahl'; if (!offen(y[4], ['w', 'r', 'a', 'a2'])) return 'Rand'; if (!(Number.isInteger(y[5]) && y[5] >= 0 && y[5] < 8) && !offen(y[5], ['s', 'voll'])) return 'Anfang'; }
    const S = STELLEN[b] || []; for (let i = 0; i < S.length; i++) { if (S[i] === 'E?' && y[i + 1] === null) continue; const f = geh(y[i + 1], S[i][0]); if (f) return f; } return null; }; return geh(x, art);
}
/** Wendet f auf jeden Teilausdruck an, von innen nach außen */
export function karte(x, f) { if (!Array.isArray(x)) return x; const S = STELLEN[x[0]]; if (!S) return f(x); const y = x.slice(); for (let i = 0; i < S.length; i++) if (y[i + 1]) y[i + 1] = karte(y[i + 1], f); return f(y); }
export function teile(x, L = []) { if (Array.isArray(x)) { L.push(x); for (let i = 0; i < (STELLEN[x[0]] || []).length; i++) if (x[i + 1]) teile(x[i + 1], L); } return L; }
/** Rollen der Reihe nach neu nummerieren, vertauschbare Teile ordnen: Gleiches soll gleich aussehen */
export function ordne(x) { const y = karte(x, (v) => { if (v[0] === 'oder' || v[0] === 'und' || v[0] === 'gleich') { const a = JSON.stringify(v[1]), b = JSON.stringify(v[2]); return a <= b ? v : [v[0], v[2], v[1]]; } return v; }); const T = new Map(), Z = new Map(); const geh = (v) => { if (!Array.isArray(v)) return v; if (v[0] === 'T') { if (!T.has(v[1])) T.set(v[1], T.size); return ['T', T.get(v[1])]; } if (v[0] === 'Z') { if (!Z.has(v[1])) Z.set(v[1], Z.size); return ['Z', Z.get(v[1])]; } const w = v.slice(); for (let i = 0; i < (STELLEN[v[0]] || []).length; i++) if (w[i + 1]) w[i + 1] = geh(w[i + 1]); return w; }; return geh(y); }
export const rollen = (x) => { let t = 0, z = 0, l = 0; for (const v of teile(x)) { if (v[0] === 'T') t = Math.max(t, v[1] + 1); if (v[0] === 'Z') z = Math.max(z, v[1] + 1); if (v[0] === 'loch') l++; } return { t, z, l }; };
/** Verschiebt die Rollennummern, damit zwei Stücke nebeneinander Platz haben */
export const schiebe = (x, t, z) => karte(x, (v) => (v[0] === 'T' ? ['T', v[1] + t] : v[0] === 'Z' ? ['Z', v[1] + z] : v));
/** Offene Zahlen und ihre möglichen Werte */
export function zahlen(x) { const da = new Set(); for (const v of teile(x)) for (const y of v.slice(1)) if (typeof y === 'string' && ['n', 'n2', 'a', 'a2', 's', 'c'].includes(y)) da.add(y); return [...da].sort(); }
export const BEREICH = { n: [2, 3, 4, 5, 6], n2: [2, 3, 4], a: ['w', 'r'], a2: ['w', 'r'], s: [0, 'mitte', 'voll'], c: [0, 1, 2] };
/** Jede Belegung der offenen Zahlen */
export function belege(x) { const Z = zahlen(x); let L = [{}]; for (const z of Z) L = L.flatMap((d) => BEREICH[z].map((v) => ({ ...d, [z]: v }))); return L.map((d) => setze(x, d)); }
export function setze(x, d) { return karte(x, (v) => { if (v[0] === 'zähl' || v[0] === 'pendel') { const y = v.slice(); for (const i of [3, 4]) if (y[i] in d) y[i] = d[y[i]]; if (y[5] in d) y[5] = d[y[5]]; if (y[5] === 'mitte') y[5] = y[3] >> 1; if (y[5] === 'voll') y[5] = y[3] - 1; return y; } if (v[0] === 'ist' && v[2] in d) return ['ist', v[1], d[v[2]]]; return v; }); }
/** Rollen mit Taten und Zeichen besetzen */
export const besetze = (x, T, Z) => karte(x, (v) => (v[0] === 'T' ? ['T', T[v[1]]] : v[0] === 'Z' ? ['Z', Z[v[1]]] : v));

// ─────────────────────────────────────────────────────────────── Am Verlauf entlang ──
// Jeder besetzte Ausdruck wird einmal in Knoten zerlegt; gleiche Teile sind derselbe Knoten. So rechnet ein Verlauf jeden Teil nur einmal.
const CODE = { T: 0, Z: 1, immer: 2, Tat: 3, Zeichen: 4, oder: 5, und: 6, nicht: 7, ist: 8, gleich: 9, halte: 10, 'zähl': 11, pendel: 12 }, KN = new Map(); let knr = 0;
export function knoten(x) { const s = JSON.stringify(x); let k = KN.get(s); if (k) return k; if (KN.size > 200000) { KN.clear(); } const S = STELLEN[x[0]] || []; k = { id: knr++, art: CODE[x[0]], a: null, b: null, i: 0, n: 0, r: false, s: 0, w: 0, x }; if (x[0] === 'T' || x[0] === 'Z') k.i = x[1]; else if (S.length) { k.a = x[1] ? knoten(x[1]) : null; if (S.length > 1) k.b = x[2] ? knoten(x[2]) : null; if (x[0] === 'ist') k.i = x[2]; if (x[0] === 'zähl' || x[0] === 'pendel') { k.n = x[3]; k.r = x[4] === 'r'; k.s = x[5]; } if (x[0] === 'halte') k.w = typ(x[1]) === 'W' ? 1 : 0; } KN.set(s, k); return k; }
/** Rechnet Ströme an einem Verlauf aus und merkt sich jeden Teil, damit nichts zweimal gerechnet wird. v: { k, q, T, A, O, F } */
export class Fluss {
  constructor(v, uhr = { n: 0 }) { this.v = v; this.uhr = uhr; this.M = new Map(); this.frei = new Uint8Array(v.T); }
  /** Zahl der Werte, die ein Ausdruck annehmen kann */
  weite(k) { if (Array.isArray(k)) k = knoten(k); switch (k.art) { case 3: return this.v.k + 1; case 4: return this.v.q + 1; case 10: return this.weite(k.a) + k.w; case 11: case 12: return k.n; default: return 2; } }
  /** einmal: Das Ergebnis wird sofort gebraucht und danach überschrieben */
  gib(k, einmal = false) {
    if (Array.isArray(k)) k = knoten(k); const da = this.M.get(k.id); if (da) return da; const { T, A, O, F } = this.v, e = k.a ? this.gib(k.a) : null, f = k.b ? this.gib(k.b) : null, Y = einmal ? this.frei : new Uint8Array(T), i = k.i; this.uhr.n += T * 3;
    switch (k.art) {
      case 0: for (let t = 0; t < T; t++) Y[t] = A[t] === i ? 1 : 0; break; case 1: for (let t = 0; t < T; t++) Y[t] = O[t] === i ? 1 : 0; break; case 2: Y.fill(1); break; case 3: for (let t = 0; t < T; t++) Y[t] = A[t] + 1; break; case 4: for (let t = 0; t < T; t++) Y[t] = O[t] + 1; break;
      case 5: for (let t = 0; t < T; t++) Y[t] = e[t] | f[t]; break; case 6: for (let t = 0; t < T; t++) Y[t] = e[t] & f[t]; break; case 7: for (let t = 0; t < T; t++) Y[t] = 1 - e[t]; break; case 8: for (let t = 0; t < T; t++) Y[t] = e[t] === i ? 1 : 0; break; case 9: for (let t = 0; t < T; t++) Y[t] = e[t] === f[t] ? 1 : 0; break;
      case 10: { const p = k.w; let h = 0; for (let t = 0; t < T; t++) { if (F[t]) h = 0; Y[t] = h; if (f[t]) h = e[t] + p; } break; }
      case 11: { const n = k.n - 1, z = k.r ? 0 : n, s0 = k.s; let w = s0; if (f) for (let t = 0; t < T; t++) { if (F[t]) w = s0; Y[t] = w; if (f[t]) w = 0; else if (e[t]) w = w < n ? w + 1 : z; } else for (let t = 0; t < T; t++) { if (F[t]) w = s0; Y[t] = w; if (e[t]) w = w < n ? w + 1 : z; } break; }
      default: { const n = k.n - 1, z = k.r ? 0 : n, u = k.r ? n : 0, s0 = k.s; let w = s0; for (let t = 0; t < T; t++) { if (F[t]) w = s0; Y[t] = w; const d = e[t] - f[t]; if (d > 0) w = w < n ? w + 1 : z; else if (d < 0) w = w > 0 ? w - 1 : u; } }
    } if (!einmal && this.M.size < 3000) this.M.set(k.id, Y); return Y;
  }
}

// ──────────────────────────────────────────────────────────────────── Als Tafel ──
/** Übersetzt einen besetzten Wert-Ausdruck in eine Tafel über (Tat, Zeichen, Lage). @returns {null | { n, s0, tab, aus, werte }} null, wenn es mehr als LAGEN Lagen bräuchte */
export function alsTafel(x, k, q, hoechst = LAGEN) {
  const S = [], nr = new Map(), sammle = (y) => { if (!Array.isArray(y)) return; for (let i = 0; i < (STELLEN[y[0]] || []).length; i++) if (y[i + 1]) sammle(y[i + 1]); if (W.has(y[0])) { const s = JSON.stringify(y); if (!nr.has(s)) { nr.set(s, S.length); S.push(y); } } }; sammle(x); const ort = (y) => nr.get(JSON.stringify(y)), m = S.length;
  const E1 = (y, a, o, z) => { switch (y[0]) { case 'T': return a === y[1] ? 1 : 0; case 'Z': return o === y[1] ? 1 : 0; case 'immer': return 1; case 'oder': return E1(y[1], a, o, z) | E1(y[2], a, o, z); case 'und': return E1(y[1], a, o, z) & E1(y[2], a, o, z); case 'nicht': return 1 - E1(y[1], a, o, z); case 'ist': return X1(y[1], a, o, z) === y[2] ? 1 : 0; case 'gleich': return X1(y[1], a, o, z) === X1(y[2], a, o, z) ? 1 : 0; default: return 0; } }, X1 = (y, a, o, z) => (y[0] === 'Tat' ? a + 1 : y[0] === 'Zeichen' ? o + 1 : z[ort(y)]);
  const s0 = S.map((y) => (y[0] === 'halte' ? 0 : y[5])), Q = [s0], da = new Map([[s0.join(), 0]]), D = []; for (let i = 0; i < Q.length; i++) { const z = Q[i]; for (let a = 0; a < k; a++) for (let o = 0; o < q; o++) { const y = z.slice(); for (let j = 0; j < m; j++) { const v = S[j]; if (v[0] === 'halte') { if (E1(v[2], a, o, z)) y[j] = X1(v[1], a, o, z) + (typ(v[1]) === 'W' ? 1 : 0); } else { const n = v[3], r = v[4] === 'r', e = E1(v[1], a, o, z), f = v[2] ? E1(v[2], a, o, z) : 0; if (v[0] === 'zähl') { if (f) y[j] = 0; else if (e) y[j] = z[j] + 1 < n ? z[j] + 1 : r ? 0 : z[j]; } else if (e && !f) y[j] = z[j] + 1 < n ? z[j] + 1 : r ? 0 : z[j]; else if (f && !e) y[j] = z[j] > 0 ? z[j] - 1 : r ? n - 1 : 0; } }
      const s = y.join(); let t = da.get(s); if (t === undefined) { if (Q.length >= hoechst) return null; t = Q.length; da.set(s, t); Q.push(y); } D.push(t); } }
  const n = Q.length, tab = new Uint8Array(k * q * n); let i = 0; for (let s = 0; s < n; s++) for (let a = 0; a < k; a++) for (let o = 0; o < q; o++) tab[(a * q + o) * n + s] = D[i++]; const r = ort(x), aus = Uint8Array.from(Q, (z) => z[r]); let werte = 0; for (const v of aus) werte = Math.max(werte, v + 1); return { n, s0: 0, tab, aus, werte };
}

// ─────────────────────────────────────────────────────────────── In gewöhnlichem Deutsch ──
export function stromText(x, T = null, Z = null) { const g = (y) => { switch (y[0]) { case 'T': return T?.[y[1]] ?? `T${y[1]}`; case 'Z': return Z?.[y[1]] ?? `Zeichen ${y[1]}`; case 'immer': return 'jeder Schritt'; case 'Tat': return 'die jetzige Tat'; case 'Zeichen': return 'das jetzige Zeichen'; case 'loch': return y[1] === 'E' ? '⟨irgendein Ereignis⟩' : '⟨irgendein Wert⟩'; case 'oder': return `${g(y[1])} oder ${g(y[2])}`; case 'und': return `(${g(y[1])} und zugleich ${g(y[2])})`; case 'nicht': return y[1][0] === 'gleich' ? `(${g(y[1][1])} ist anders als ${g(y[1][2])})` : `nicht ${g(y[1])}`; case 'ist': return `(${g(y[1])} = ${y[2]})`; case 'gleich': return `(${g(y[1])} ist gleich ${g(y[2])})`;
  case 'halte': return `[merke ${g(y[1])} bei: ${g(y[2])}]`; case 'zähl': return `[zähle ${g(y[1])}${y[2] ? `, von vorn bei: ${g(y[2])}` : ''}, ${y[3]} Werte${y[4] === 'r' ? ' im Kreis' : y[4] === 'w' ? '' : ', Wand oder Kreis'}]`; case 'pendel': return `[hinauf bei: ${g(y[1])}, hinab bei: ${g(y[2])}, ${y[3]} Werte${y[4] === 'r' ? ' im Kreis' : y[4] === 'w' ? ' mit Wänden' : ', Wand oder Kreis'}]`; default: return '?'; } }; return g(x); }
