// Die Sprache des Kerns: kleine Rechenschritte auf Zahlen und Zahlenreihen.
//
// Alles, was GENESIS im Kern denkt, ist ein Ausdruck dieser Sprache: eine erlernte Regel, ein Werkzeug, eine Vermutung, die eigene Art zu
// suchen. Ein Ausdruck ist ein verschachteltes Feld: ['minus', ['ohne_erstes', 'x0'], ['ohne_letztes', 'x0']]. Zahlen stehen für sich, 'x0'
// ist die erste Eingabe, 'p0' der erste Platzhalter eines Werkzeugs, 't:…' der Aufruf eines Werkzeugs aus der Bibliothek.
//
// Arten: z Zahl · b ja/nein · l Reihe · m Maske (Reihe aus ja/nein). Es gibt keine Schleifen, keine Namen von außen und keinen Weg nach
// draußen: kein Netz, keine Datei, kein eval. Jeder Schritt endet, und jeder Schritt wird gezählt.
//
// Gerechnet wird immer für alle Beispiele auf einmal. Eine Reihe liegt für k Beispiele hintereinander in einem Feld; die Form (sig) sagt,
// wo welches Beispiel beginnt. Darum kostet ein Vorschlag nur einen kurzen Durchlauf.

export const HOECHST = 64;                      // Glieder, die eine Reihe höchstens hat
export const GROSS = 1e9;                       // Betrag, den kein Wert überschreitet
export const FELD = 8192;                       // Werte in einem Rechenfeld (alle Beispiele zusammen)

/** Formen von Reihen für k Beispiele, jede genau einmal */
export class Raum {
  constructor(k) { this.k = k; this.M = new Map(); this.L = []; }
  /** len: Längen je Beispiel */
  sig(len) {
    let h = 0; if (this.k <= 8) for (let i = 0; i < this.k; i++) h = h * 67 + len[i] + 1; else h = Array.prototype.join.call(len.subarray ? len.subarray(0, this.k) : len.slice(0, this.k), ',');
    let s = this.M.get(h); if (s) return s; const k = this.k, l = new Int32Array(k), off = new Int32Array(k + 1); for (let i = 0; i < k; i++) { l[i] = len[i]; off[i + 1] = off[i] + len[i]; }
    const n = off[k], ex = new Int32Array(n); for (let i = 0; i < k; i++) ex.fill(i, off[i], off[i + 1]); s = { id: this.L.length, len: l, off, ex, n }; this.L.push(s); this.M.set(h, s); return s;
  }
}

const L64 = new Int32Array(4096);               // Längen, während eine neue Form entsteht
// ─────────────────────────────────────────────────────────────── Rechenschritte Glied für Glied ──
const ok = (O, n) => { for (let i = 0; i < n; i++) if (!(O[i] < GROSS && O[i] > -GROSS)) return false; return true; };
const E2 = {
  plus: (A, B, O, n) => { for (let i = 0; i < n; i++) O[i] = A[i] + B[i]; return ok(O, n); },
  minus: (A, B, O, n) => { for (let i = 0; i < n; i++) O[i] = A[i] - B[i]; return ok(O, n); },
  mal: (A, B, O, n) => { for (let i = 0; i < n; i++) O[i] = A[i] * B[i]; return ok(O, n); },
  durch: (A, B, O, n) => { for (let i = 0; i < n; i++) { const b = B[i]; if (b < 1e-9 && b > -1e-9) return false; O[i] = A[i] / b; } return ok(O, n); },
  rest: (A, B, O, n) => { for (let i = 0; i < n; i++) { const b = B[i]; if (b < 1e-9 && b > -1e-9) return false; O[i] = A[i] - b * Math.floor(A[i] / b + 1e-9); } return ok(O, n); },
  klein2: (A, B, O, n) => { for (let i = 0; i < n; i++) O[i] = A[i] < B[i] ? A[i] : B[i]; return true; },
  gross2: (A, B, O, n) => { for (let i = 0; i < n; i++) O[i] = A[i] > B[i] ? A[i] : B[i]; return true; },
  kleiner: (A, B, O, n) => { for (let i = 0; i < n; i++) O[i] = A[i] < B[i] - 1e-9 ? 1 : 0; return true; },
  gleich: (A, B, O, n) => { for (let i = 0; i < n; i++) { const d = A[i] - B[i]; O[i] = d < 1e-6 && d > -1e-6 ? 1 : 0; } return true; },
  und: (A, B, O, n) => { for (let i = 0; i < n; i++) O[i] = A[i] && B[i] ? 1 : 0; return true; },
  oder: (A, B, O, n) => { for (let i = 0; i < n; i++) O[i] = A[i] || B[i] ? 1 : 0; return true; },
};
const E1 = {
  ganz: (A, O, n) => { for (let i = 0; i < n; i++) O[i] = Math.floor(A[i] + 1e-9); return true; },
  nicht: (A, O, n) => { for (let i = 0; i < n; i++) O[i] = A[i] ? 0 : 1; return true; },
};
// ─────────────────────────────────────────────────────────────── Reihe → Zahl ──
const R1 = {
  laenge: (A, s, O) => { for (let i = 0; i < s.len.length; i++) O[i] = s.len[i]; return true; },
  summe: (A, s, O) => { for (let i = 0; i < s.len.length; i++) { let q = 0; for (let j = s.off[i]; j < s.off[i + 1]; j++) q += A[j]; O[i] = q; } return ok(O, s.len.length); },
  groesstes: (A, s, O) => { for (let i = 0; i < s.len.length; i++) { if (!s.len[i]) return false; let q = -Infinity; for (let j = s.off[i]; j < s.off[i + 1]; j++) if (A[j] > q) q = A[j]; O[i] = q; } return true; },
  kleinstes: (A, s, O) => { for (let i = 0; i < s.len.length; i++) { if (!s.len[i]) return false; let q = Infinity; for (let j = s.off[i]; j < s.off[i + 1]; j++) if (A[j] < q) q = A[j]; O[i] = q; } return true; },
  erstes: (A, s, O) => { for (let i = 0; i < s.len.length; i++) { if (!s.len[i]) return false; O[i] = A[s.off[i]]; } return true; },
  letztes: (A, s, O) => { for (let i = 0; i < s.len.length; i++) { if (!s.len[i]) return false; O[i] = A[s.off[i + 1] - 1]; } return true; },
};
// ─────────────────────────────────────────────────────────────── Reihe → Reihe gleicher Form ──
const TMP = new Float64Array(FELD + 1);
const L1 = {
  umkehr: (A, s, O) => { for (let i = 0; i < s.len.length; i++) { const a = s.off[i], b = s.off[i + 1] - 1; for (let j = a; j <= b; j++) O[j] = A[a + b - j]; } return true; },
  sortiere: (A, s, O) => { for (let i = 0; i < s.len.length; i++) { const a = s.off[i], b = s.off[i + 1]; for (let j = a; j < b; j++) { const v = A[j]; let q = j - 1; while (q >= a && O[q] > v) { O[q + 1] = O[q]; q--; } O[q + 1] = v; } } return true; },
  laufsumme: (A, s, O) => { for (let i = 0; i < s.len.length; i++) { let q = 0; for (let j = s.off[i]; j < s.off[i + 1]; j++) O[j] = q += A[j]; } return ok(O, s.n); },
  laufmax: (A, s, O) => { for (let i = 0; i < s.len.length; i++) { let q = -Infinity; for (let j = s.off[i]; j < s.off[i + 1]; j++) { if (A[j] > q) q = A[j]; O[j] = q; } } return true; },
  stellen: (A, s, O) => { for (let i = 0; i < s.len.length; i++) for (let j = s.off[i], q = 1; j < s.off[i + 1]; j++) O[j] = q++; return true; },
};

/**
 * Alle Schritte. e: Arten der Eingänge, a: Art des Ergebnisses. art: E2 E1 R1 L1 oder eigene Rechnung (tu gibt die Form zurück oder null).
 * tausch: Die beiden Eingänge dürfen getauscht werden, ohne dass sich etwas ändert.
 */
export const OPS = {};
const op = (name, art, sigs, o = {}) => { OPS[name] = { name, art, sigs: sigs.map((s) => ({ e: s.slice(0, -1), a: s.slice(-1) })), w: 1, ...o }; };
const RECHNE = ['zzz', 'lzl', 'zll', 'lll'], TAUSCH = ['zzz', 'lzl', 'lll'];
op('plus', 'E2', TAUSCH, { f: E2.plus, tausch: true, zeichen: '+' }); op('minus', 'E2', RECHNE, { f: E2.minus, zeichen: '−' }); op('mal', 'E2', [...TAUSCH, 'lml'], { f: E2.mal, tausch: true, zeichen: '·' });
op('durch', 'E2', RECHNE, { f: E2.durch, zeichen: '/' }); op('rest', 'E2', ['zzz', 'lzl'], { f: E2.rest, zeichen: 'mod' }); op('klein2', 'E2', TAUSCH, { f: E2.klein2, tausch: true }); op('gross2', 'E2', TAUSCH, { f: E2.gross2, tausch: true });
op('kleiner', 'E2', ['zzb', 'lzm', 'zlm', 'llm'], { f: E2.kleiner, zeichen: '<' }); op('gleich', 'E2', ['zzb', 'lzm', 'llm'], { f: E2.gleich, tausch: true, zeichen: '=' });
op('und', 'E2', ['bbb', 'mmm'], { f: E2.und, tausch: true, zeichen: 'und' }); op('oder', 'E2', ['bbb', 'mmm'], { f: E2.oder, tausch: true, zeichen: 'oder' });
op('nicht', 'E1', ['bb', 'mm'], { f: E1.nicht }); op('ganz', 'E1', ['zz', 'll'], { f: E1.ganz });
op('summe', 'R1', ['lz', 'mz'], { f: R1.summe }); for (const k of ['laenge', 'groesstes', 'kleinstes', 'erstes', 'letztes']) op(k, 'R1', ['lz'], { f: R1[k] });
op('laufsumme', 'L1', ['ll', 'ml'], { f: L1.laufsumme }); for (const k of ['umkehr', 'sortiere', 'laufmax', 'stellen']) op(k, 'L1', ['ll'], { f: L1[k] });
// Eigene Rechnungen: bekommen die Eingänge als { d: Werte, s: Form } und schreiben nach O
op('ohne_erstes', 'X', ['ll'], { tu: (R, O, a) => { const s = a.s, k = R.k; let n = 0; for (let i = 0; i < k; i++) { L64[i] = Math.max(0, s.len[i] - 1); for (let j = s.off[i] + 1; j < s.off[i + 1]; j++) O[n++] = a.d[j]; } return R.sig(L64); } });
op('ohne_letztes', 'X', ['ll'], { tu: (R, O, a) => { const s = a.s, k = R.k; let n = 0; for (let i = 0; i < k; i++) { L64[i] = Math.max(0, s.len[i] - 1); for (let j = s.off[i]; j < s.off[i + 1] - 1; j++) O[n++] = a.d[j]; } return R.sig(L64); } });
op('waehle', 'X', ['mll'], { gleich: [0, 1], tu: (R, O, m, a) => { const s = a.s, k = R.k; let n = 0; for (let i = 0; i < k; i++) { const v = n; for (let j = s.off[i]; j < s.off[i + 1]; j++) if (m.d[j]) O[n++] = a.d[j]; L64[i] = n - v; } return R.sig(L64); } });
op('ordne', 'X', ['lll'], { gleich: [0, 1], tu: (R, O, a, b) => { const s = a.s; for (let i = 0; i < R.k; i++) { const p = s.off[i], q = s.off[i + 1]; for (let j = p; j < q; j++) { const v = b.d[j], w = a.d[j]; let r = j - 1; while (r >= p && TMP[r - p] > v) { TMP[r - p + 1] = TMP[r - p]; O[r + 1] = O[r]; r--; } TMP[r - p + 1] = v; O[r + 1] = w; } } return s; } });
op('hole', 'X', ['lzz', 'lll'], { tu: (R, O, a, b) => { const s = a.s; if (!b.s) { for (let i = 0; i < R.k; i++) { const v = b.d[i]; if (!(v >= 1 && v <= s.len[i]) || v !== Math.floor(v)) return null; O[i] = a.d[s.off[i] + v - 1]; } return Z; } const t = b.s; for (let i = 0; i < R.k; i++) for (let j = t.off[i]; j < t.off[i + 1]; j++) { const v = b.d[j]; if (!(v >= 1 && v <= s.len[i]) || v !== Math.floor(v)) return null; O[j] = a.d[s.off[i] + v - 1]; } return t; } });
op('haenge', 'X', ['lll', 'lzl', 'zll'], { tu: (R, O, a, b) => { let n = 0; for (let i = 0; i < R.k; i++) { const v = n; if (a.s) for (let j = a.s.off[i]; j < a.s.off[i + 1]; j++) O[n++] = a.d[j]; else O[n++] = a.d[i]; if (b.s) for (let j = b.s.off[i]; j < b.s.off[i + 1]; j++) O[n++] = b.d[j]; else O[n++] = b.d[i]; L64[i] = n - v; if (n - v > HOECHST) return null; } return R.sig(L64); } });
op('bereich', 'X', ['zl'], { tu: (R, O, a) => { let n = 0; for (let i = 0; i < R.k; i++) { const v = a.d[i]; if (!(v >= 0 && v <= 48) || v !== Math.floor(v)) return null; for (let j = 1; j <= v; j++) O[n++] = j; L64[i] = v; } return R.sig(L64); } });
op('wenn', 'X', ['bzzz', 'mlll', 'mlzl', 'mzll', 'blll'], { gleichListen: true, tu: (R, O, c, a, b) => {
  if (!c.s && !a.s && !b.s) { for (let i = 0; i < R.k; i++) O[i] = c.d[i] ? a.d[i] : b.d[i]; return Z; }
  if (!c.s) { let n = 0; for (let i = 0; i < R.k; i++) { const q = c.d[i] ? a : b, v = n; for (let j = q.s.off[i]; j < q.s.off[i + 1]; j++) O[n++] = q.d[j]; L64[i] = n - v; } return R.sig(L64); }
  const s = c.s; for (let j = 0; j < s.n; j++) { const q = c.d[j] ? a : b; O[j] = q.s ? q.d[j] : q.d[s.ex[j]]; } return s; } });

// ── Dazugekommen mit GENESIS II ──
// zahl: aus ja/nein wird 1/0. Kann nichts Neues (wenn(a, 1, 0) tut dasselbe), ist nur kürzer. Der Schritt steht nicht in der Liste, die GENESIS I
// durchprobiert (Object.keys(OPS)): Wer ihn will, nennt ihn beim Namen. So rechnet die alte Suche Schritt für Schritt wie bisher
op('zahl', 'E1', ['bz', 'ml'], { f: (A, O, n) => { for (let i = 0; i < n; i++) O[i] = A[i] ? 1 : 0; return true; } }); Object.defineProperty(OPS, 'zahl', { enumerable: false });

/** Form einer Zahl: ein Wert je Beispiel */
export const Z = { id: -1, zahl: true };
export const NAMEN = Object.keys(OPS);

// ─────────────────────────────────────────────────────────────────────────── Ausrechnen ──

/** Zählt, was wirklich gerechnet wurde: ein Schritt je Wert, den ein Rechenschritt anfasst */
export class Zaehler { constructor() { this.n = 0; } }
const BA = new Float64Array(FELD), BB = new Float64Array(FELD);
/** Zahl auf die Form einer Reihe strecken */
const strecke = (d, s, O) => { for (let i = 0; i < s.n; i++) O[i] = d[s.ex[i]]; return O; };

/** Führt einen Schritt aus. args: [{ d, s }], O: Ziel. @returns Form des Ergebnisses (Z für Zahlen) oder null, wenn es hier keinen Sinn ergibt */
export function tu(o, args, O, R, Q) {
  const a = args[0], b = args[1];
  switch (o.art) {
    case 'E2': { if (a.s === b.s || (!a.s && !b.s)) { const n = a.s ? a.s.n : R.k; Q.n += n || 1; return n === 0 || o.f(a.d, b.d, O, n) ? a.s || Z : null; } if (a.s && b.s) return null; const s = a.s || b.s; if (s.n > FELD) return null; Q.n += s.n || 1; return s.n === 0 || o.f(a.s ? a.d : strecke(a.d, s, BA), b.s ? b.d : strecke(b.d, s, BB), O, s.n) ? s : null; }
    case 'E1': { const n = a.s ? a.s.n : R.k; Q.n += n || 1; return o.f(a.d, O, n) ? a.s || Z : null; }
    case 'R1': Q.n += a.s.n || 1; return o.f(a.d, a.s, O) ? Z : null;
    case 'L1': Q.n += a.s.n || 1; return o.f(a.d, a.s, O) ? a.s : null;
    default: { let n = 1; for (const q of args) n += q.s ? q.s.n : 0; Q.n += n; if (o.gleich && args[o.gleich[0]].s !== args[o.gleich[1]].s) return null; if (o.gleichListen && args[0].s) for (const q of args) if (q.s && q.s !== args[0].s) return null; const s = o.tu(R, O, ...args); return s && (s === Z || s.n <= FELD) ? s : null; }
  }
}

/** Bringt Beispiele in Feldform. L: ein Wert je Beispiel (Zahl oder Reihe), typ: z b l m */
export function feld(R, typ, L) {
  if (typ === 'z' || typ === 'b') return { typ, s: null, d: Float64Array.from(L, Number) }; const s = R.sig(L.map((x) => x.length)), d = new Float64Array(s.n); L.forEach((x, i) => { for (let j = 0; j < x.length; j++) d[s.off[i] + j] = Number(x[j]); }); return { typ, s, d };
}
/** … und zurück in gewöhnliche Werte */
export function werte(R, v) { if (!v) return null; if (!v.s) return Array.from(v.d.subarray(0, R.k)); return Array.from({ length: R.k }, (_, i) => Array.from(v.d.subarray(v.s.off[i], v.s.off[i + 1]))); }

/** Welche Art hat ein Ausdruck? ein: Arten der Eingaben, par: Arten der Platzhalter, W: Werkzeuge. null: passt nicht zusammen */
export function artVon(t, ein, W = null, par = null) {
  if (typeof t === 'number') return 'z'; if (typeof t === 'string') return t[0] === 'p' ? par?.[Number(t.slice(1))] ?? null : ein[Number(t.slice(1))] ?? null; const A = t.slice(1).map((q) => artVon(q, ein, W, par)); if (A.includes(null)) return null;
  if (t[0].startsWith('t:')) { const w = W?.get(t[0].slice(2)); return w && w.ein.length === A.length && w.ein.every((x, i) => x === A[i]) ? w.aus : null; } const o = OPS[t[0]]; if (!o) return null; for (const s of o.sigs) { if (s.e.length === A.length && [...s.e].every((x, i) => x === A[i])) return s.a; if (o.tausch && A.length === 2 && s.e[0] === A[1] && s.e[1] === A[0]) return s.a; } return null;
}

/**
 * Rechnet einen Ausdruck aus. ein: [{ d, s, typ }], W: Werkzeuge (Map Kennung → { rumpf }), Q: Zähler, grenze: so viele Schritte sind erlaubt.
 * @returns {{ d, s }|null}
 */
export function rechne(t, ein, R, { W = null, Q = new Zaehler(), par = null, tief = 0, grenze = Q.n + 1e7 } = {}) {
  if (tief > 60 || Q.n > grenze) return null; if (typeof t === 'number') return { d: new Float64Array(R.k).fill(t), s: null }; if (typeof t === 'string') return (t[0] === 'p' ? par : ein)?.[Number(t.slice(1))] || null;
  const A = []; for (let i = 1; i < t.length; i++) { const v = rechne(t[i], ein, R, { W, Q, par, tief: tief + 1, grenze }); if (!v) return null; A.push(v); }
  if (t[0].startsWith('t:')) { const w = W?.get(t[0].slice(2)); return w ? rechne(w.rumpf, ein, R, { W, Q, par: A, tief: tief + 1, grenze }) : null; }
  const o = OPS[t[0]]; if (!o || o.sigs[0].e.length !== A.length) return null; let n = R.k; for (const a of A) if (a.s) n += a.s.n; if (n > FELD) return null; const O = new Float64Array(o.name === 'bereich' ? R.k * 48 : n + 8);
  // Getauschte Eingänge dürfen in jeder Reihenfolge kommen; Reihe + Zahl ist dasselbe wie Zahl + Reihe
  const passt = (q) => o.sigs.some((s) => [...s.e].every((x, i) => (x === 'l' || x === 'm') === !!q[i].s)); let B = A; if (!passt(B)) { if (o.tausch && passt([A[1], A[0]])) B = [A[1], A[0]]; else return null; }
  const s = tu(o, B, O, R, Q); if (!s) return null; return { d: O, s: s === Z ? null : s };
}

// ────────────────────────────────────────────────────────────────────────── Ausdrücke ──

/** Zahl der Knoten: das Maß für Einfachheit */
export const groesse = (t) => (Array.isArray(t) ? t.reduce((s, q, i) => s + (i ? groesse(q) : 0), 1) : 1);
export const schluessel = (t) => (Array.isArray(t) ? `(${t[0]} ${t.slice(1).map(schluessel).join(' ')})` : String(t));
/** Alle Teilausdrücke, der ganze zuerst */
export function teile(t, L = []) { if (Array.isArray(t)) { L.push(t); for (let i = 1; i < t.length; i++) teile(t[i], L); } return L; }
/** Setzt Platzhalter ein */
export const setzeEin = (t, P) => (Array.isArray(t) ? [t[0], ...t.slice(1).map((q) => setzeEin(q, P))] : typeof t === 'string' && t[0] === 'p' ? P[Number(t.slice(1))] : t);
/** Faltet Werkzeuge auf, bis nur noch Grundschritte übrig sind. nur: höchstens diese */
export function aufgefaltet(t, W, nur = null) { if (!Array.isArray(t)) return t; const A = t.slice(1).map((q) => aufgefaltet(q, W, nur)); if (t[0].startsWith('t:') && (!nur || nur.has(t[0].slice(2)))) { const w = W.get(t[0].slice(2)); return w ? aufgefaltet(setzeEin(w.rumpf, A), W, nur) : [t[0], ...A]; } return [t[0], ...A]; }
/** Welche Werkzeuge stecken darin? */
export function benutzt(t, S = new Set()) { if (Array.isArray(t)) { if (t[0].startsWith('t:')) S.add(t[0].slice(2)); for (let i = 1; i < t.length; i++) benutzt(t[i], S); } return S; }
/** Zum Lesen: minus(ohne_erstes(a), ohne_letztes(a)) → ohne_erstes(a) − ohne_letztes(a) */
export function lesbar(t, W = null, ein = ['a', 'b', 'c', 'd', 'e', 'f']) {
  if (typeof t === 'number') return String(Number(t.toFixed(4))).replace('.', ','); if (typeof t === 'string') return t[0] === 'p' ? `◻${Number(t.slice(1)) + 1}` : ein[Number(t.slice(1))] ?? t; const A = t.slice(1).map((q) => lesbar(q, W, ein)), o = OPS[t[0]]; if (o?.zeichen) return `(${A.join(` ${o.zeichen} `)})`; return `${t[0].startsWith('t:') ? W?.get(t[0].slice(2))?.name || t[0].slice(2) : t[0]}(${A.join('; ')})`;
}
/** Prüft einen Ausdruck von außen: nur bekannte Schritte, begrenzte Größe und Tiefe. @returns {boolean} */
export function gueltig(t, W = null, { par = 0, ein = 6, tief = 0, max = 200 } = {}) {
  if (tief > 24) return false; if (typeof t === 'number') return Number.isFinite(t) && Math.abs(t) < GROSS; if (typeof t === 'string') { const m = /^([xp])(\d{1,2})$/.exec(t); return !!m && Number(m[2]) < (m[1] === 'p' ? par : ein); } if (!Array.isArray(t) || t.length < 2 || t.length > 5 || typeof t[0] !== 'string' || (tief === 0 && groesse(t) > max)) return false;
  if (t[0].startsWith('t:')) { const w = W?.get(t[0].slice(2)); if (!w || w.ein.length !== t.length - 1) return false; } else { if (!Object.hasOwn(OPS, t[0]) || OPS[t[0]].sigs[0].e.length !== t.length - 1) return false; } return t.slice(1).every((q) => gueltig(q, W, { par, ein, tief: tief + 1, max }));
}

/** Prüfsumme über Text, 53 Bit; dieselbe wie im Gedächtnis der Evolution (evolve/memory.js) */
export function summe53(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
/** Feste Zufallsfolge. stand und setze: damit sie nach einem Neustart genau dort weitergeht */
export const zufall = (s) => { let x = (s | 0) || 1; const f = () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.stand = () => x; f.setze = (y) => { x = y | 0; return f; }; return f; };
