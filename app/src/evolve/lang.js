// Die Sprache des Erbguts – in ihr schreibt GENESIS Programme: Formen, Landschaften, Klänge, Regler und sich selbst.
//
// Ein Programm ist eine Liste von Rechenschritten ohne Schleifen und ohne Sprünge zurück; jeder Schritt darf nur auf
// frühere Werte zeigen. Damit endet jedes Programm von selbst, und seine Länge ist zugleich seine Laufzeit.
// Gedächtnis zwischen zwei Aufrufen gibt es in wenigen Speicherzellen (sig.mem); Wiederholung entsteht, weil der
// Gastgeber ein Programm mehrfach aufruft (Wachstum: einmal je Trieb-Abschnitt).
//
// Sicher ist sie aus Bauart, nicht aus Vertrauen:
//   · Es gibt nur die Befehle der Tabelle. Kein Name, kein Text aus einem Programm gelangt je in erzeugten Code.
//   · Jeder Schritt liefert eine endliche Zahl: Teilen durch fast null, Wurzeln aus Negativem und Überläufe sind
//     festgelegt statt undefiniert. NaN kann nicht entstehen.
//   · Eine Bereichsrechnung (ranges) beweist, wo diese Vorsicht unnötig ist – nur dort lässt der Übersetzer sie weg.
//
// Drei Wege zur Ausführung, alle mit derselben Bedeutung: der Deuter (Machine; braucht kein `new Function`, läuft also
// auch unter strenger Inhaltsrichtlinie), JavaScript (toJS) und GLSL (toGLSL).

export const LIMIT = 1e12;        // Betrag, den kein Zwischenwert überschreitet (passt quadriert noch in 32 Bit)
export const MEM_LIMIT = 1e3;     // Speicherzellen
export const EPS = 1e-6;
export const MAX_NODES = 160;     // Schritte eines Programms, Bausteine als ein Schritt gezählt
export const MAX_FLAT = 1200;     // Schritte nach dem Auffalten aller Bausteine
export const LIB = 64;            // Befehlsnummern ab hier sind Bausteine der Bibliothek (library.js)

export const F = 0, V = 1;        // Arten: Zahl, Raumvektor

// Name, Stelligkeit, Kosten je Zahl, Arten der Argumente (a: beliebig, f: Zahl, v: Vektor), Art des Ergebnisses
// (a: Vektor, sobald ein Argument einer ist). Kosten: geschätzte Takte einer skalar rechnenden Telefon-Grafikeinheit –
// Kehrwert, Wurzel, exp/log/sin laufen dort in einer langsameren Sondereinheit; Begrenzen auf 0…1 ist fast umsonst.
const TABLE = [
  ['k', 0, 0, '', 'f'], ['kv', 0, 0, '', 'v'],
  ['neg', 1, 0, 'a', 'a'], ['abs', 1, 0, 'a', 'a'], ['sqrt', 1, 8, 'a', 'a'], ['exp', 1, 5, 'a', 'a'], ['log', 1, 5, 'a', 'a'],
  ['sin', 1, 8, 'a', 'a'], ['floor', 1, 2, 'a', 'a'], ['fract', 1, 3, 'a', 'a'], ['sat', 1, 0.25, 'a', 'a'],
  ['add', 2, 1, 'aa', 'a'], ['sub', 2, 1, 'aa', 'a'], ['mul', 2, 1, 'aa', 'a'], ['div', 2, 5, 'aa', 'a'],
  ['min', 2, 1, 'aa', 'a'], ['max', 2, 1, 'aa', 'a'], ['step', 2, 1, 'aa', 'a'], ['pow', 2, 10, 'aa', 'a'],
  ['clamp', 3, 2, 'aaa', 'a'], ['mix', 3, 2, 'aaa', 'a'], ['smooth', 3, 5, 'aaa', 'a'], ['sel', 3, 1, 'faa', 'a'],
  ['dot', 2, 3, 'vv', 'f'], ['vec', 3, 0, 'fff', 'v'], ['x', 1, 0, 'v', 'f'], ['y', 1, 0, 'v', 'f'], ['z', 1, 0, 'v', 'f'],
];
export const OPS = TABLE.map(([name, ar, cost, args, res]) => ({ name, ar, cost, args, res }));
/** Name → Befehlsnummer */
export const OP = Object.freeze(Object.fromEntries(OPS.map((o, i) => [o.name, i])));
const { k: K, kv: KV, neg: NEG, abs: ABS, sqrt: SQRT, exp: EXP, log: LOG, sin: SIN, floor: FLOOR, fract: FRACT, sat: SAT, add: ADD, sub: SUB, mul: MUL, div: DIV,
  min: MIN, max: MAX, step: STEP, pow: POW, clamp: CLAMP, mix: MIX, smooth: SMOOTH, sel: SEL, dot: DOT, vec: VEC, x: X, y: Y, z: Z } = OP;
const COMM = new Set([ADD, MUL, MIN, MAX, DOT]);   // Reihenfolge der Argumente egal

/** Zahl auf sechs gültige Stellen – so überlebt jede Konstante den Weg durch Text und JSON unverändert. */
export const r6 = (x) => { x = Number(Number(x).toPrecision(6)); return x === 0 ? 0 : x; };
const fin = (r) => (r > -LIMIT && r < LIMIT ? r : r > 0 ? LIMIT : r < 0 ? -LIMIT : 0);

/** Die Bedeutung jedes Befehls auf einzelnen Zahlen. Alle Übersetzer müssen dasselbe liefern (geprüft in evolve.test.mjs). */
export function num(op, a, b, c) {
  switch (op) {
    case NEG: return -a;
    case ABS: return Math.abs(a);
    case SQRT: return Math.sqrt(a > 0 ? a : 0);
    case EXP: return Math.exp(a < 27 ? a : 27);
    case LOG: return Math.log(a > 1e-9 ? a : 1e-9);
    case SIN: return Math.sin(a);
    case FLOOR: return Math.floor(a);
    case FRACT: return a - Math.floor(a);
    case SAT: return a > 0 ? (a < 1 ? a : 1) : 0;
    case ADD: return fin(a + b);
    case SUB: return fin(a - b);
    case MUL: return fin(a * b);
    case DIV: return fin(a / (b < EPS && b > -EPS ? EPS : b));
    case MIN: return a < b ? a : b;
    case MAX: return a > b ? a : b;
    case STEP: return b >= a ? 1 : 0;
    case POW: return fin(Math.pow(a > 1e-9 ? a : 1e-9, b < -9 ? -9 : b > 9 ? 9 : b));
    case CLAMP: { const m = a > b ? a : b; return m < c ? m : c; }
    case MIX: return fin(a + (b - a) * c);
    case SMOOTH: { let d = b - a; if (d < EPS && d > -EPS) d = EPS; let t = (c - a) / d; t = t > 0 ? (t < 1 ? t : 1) : 0; return t * t * (3 - 2 * t); }
    case SEL: return a > 0 ? b : c;
    default: return 0;
  }
}

/**
 * Signatur: was hinein- und herausgeht.
 * in: [{ n, t?:'v', lo, hi, u?:true }] (u: für alle Punkte eines Bildes gleich) · out: [{ n, t?, lo, hi }] · mem: Zahl der Speicherzellen
 */
export function makeSig({ name, in: ins, out, mem = 0, init = null }) {
  const i = ins.map((x) => ({ lo: -1, hi: 1, ...x, t: x.t === 'v' ? V : F })), o = out.map((x) => ({ lo: 0, hi: 1, ...x, t: x.t === 'v' ? V : F }));
  return Object.freeze({ name, in: i, out: o, mem, init: init || new Array(mem).fill(0), B: i.length + mem });
}

export const makeProg = (sig, nodes, outs) => ({ sig, nodes, outs });
export const cloneProg = (p) => ({ sig: p.sig, nodes: p.nodes.map((q) => q.slice()), outs: p.outs.slice() });

/** Art des Ergebnisses eines Schritts oder −1, wenn die Argumente nicht passen. t: Arten der Argumente. */
export function resType(op, t, lib) {
  if (op >= LIB) {
    const d = lib?.get(op);
    if (!d || t.length !== d.t.length) return -1;
    for (let i = 0; i < t.length; i++) if (t[i] !== d.t[i]) return -1;
    return d.rt;
  }
  const o = OPS[op];
  if (!o || t.length !== o.ar) return -1;
  let r = F;
  for (let i = 0; i < t.length; i++) {
    const want = o.args[i];
    if ((want === 'f' && t[i] !== F) || (want === 'v' && t[i] !== V)) return -1;
    if (want === 'a' && t[i] === V) r = V;
  }
  return o.res === 'a' ? r : o.res === 'v' ? V : F;
}

/** Arten aller Werte (Eingänge, Speicher, Schritte) oder null, wenn das Programm nicht wohlgeformt ist. */
export function types(p, lib = null) {
  const { sig, nodes } = p, B = sig.B, t = new Array(B + nodes.length);
  for (let i = 0; i < B; i++) t[i] = i < sig.in.length ? sig.in[i].t : F;
  const at = [];
  for (let i = 0; i < nodes.length; i++) {
    const q = nodes[i], op = q[0];
    if (op === K) { t[B + i] = F; continue; }
    if (op === KV) { t[B + i] = V; continue; }
    at.length = q.length - 1;
    for (let j = 1; j < q.length; j++) { const r = q[j]; if (!(r >= 0 && r < B + i) || r !== (r | 0)) return null; at[j - 1] = t[r]; }
    const r = resType(op, at, lib);
    if (r < 0) return null;
    t[B + i] = r;
  }
  return t;
}

/** Prüft Form und Grenzen. @returns {string|null} Grund der Ablehnung oder null */
export function check(p, lib = null, maxNodes = MAX_NODES) {
  if (!p || !p.sig || !Array.isArray(p.nodes) || !Array.isArray(p.outs)) return 'kein Programm';
  if (p.nodes.length > maxNodes) return 'zu lang';
  for (const q of p.nodes) {
    if (!Array.isArray(q) || q.length > 6) return 'Schritt ungültig';
    for (const v of q) if (typeof v !== 'number' || !Number.isFinite(v)) return 'keine endliche Zahl';
    if (q[0] !== (q[0] | 0) || q[0] < 0) return 'Befehl unbekannt';
    if (q[0] === K && q.length !== 2) return 'Konstante ungültig';
    if (q[0] === KV && q.length !== 4) return 'Konstante ungültig';
    if (q[0] <= KV) for (let j = 1; j < q.length; j++) if (Math.abs(q[j]) > LIMIT) return 'Konstante zu groß';
  }
  const t = types(p, lib);
  if (!t) return 'Verweis oder Art ungültig';
  const { sig } = p, total = sig.B + p.nodes.length;
  if (p.outs.length !== sig.out.length + sig.mem) return 'Zahl der Ausgänge falsch';
  for (let i = 0; i < p.outs.length; i++) {
    const r = p.outs[i];
    if (!(r >= 0 && r < total) || r !== (r | 0)) return 'Ausgang ungültig';
    const want = i < sig.out.length ? sig.out[i].t : F;
    if (t[r] === V && want === F) return 'Ausgang: Vektor statt Zahl';
  }
  return null;
}

// ─────────────────────────────────────────────────────────── Aufbau und kanonische Form ──

const mixh = (h, x) => { h = Math.imul(h ^ x, 0x9e3779b1); return h ^ (h >>> 15); };
const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
const numHash = (x, h) => { f64[0] = x; return mixh(mixh(h, u32[0]), u32[1]); };

/**
 * Baut Programme Schritt für Schritt, fasst Gleiches zusammen und vereinfacht dabei (x + 0, x · 1, Konstantes ausrechnen …).
 * Zwei Programme, die auf dieselbe Rechnung hinauslaufen, bekommen so meistens dieselbe Form und denselben Hash.
 */
export class Builder {
  constructor(sig) {
    this.sig = sig; this.B = sig.B; this.nodes = []; this.t = []; this.h = []; this.g = [];
    this.map = new Map(); this.ks = new Map();
    for (let i = 0; i < sig.B; i++) { this.t.push(i < sig.in.length ? sig.in[i].t : F); this.h.push(mixh(0x51ed27, i + 1)); this.g.push(mixh(0x2f6e2b, i + 1)); }
  }

  k(x) {
    x = fin(x); if (x === 0) x = 0;
    let r = this.ks.get(x);
    if (r === undefined) { r = this._push([K, x], F, numHash(x, 0x1337), numHash(x, 0x7331)); this.ks.set(x, r); }
    return r;
  }

  kv(a, b, c) {
    const key = `${a},${b},${c}`;
    let r = this.ks.get(key);
    if (r === undefined) { r = this._push([KV, a, b, c], V, numHash(c, numHash(b, numHash(a, 0x1a2b))), numHash(c, numHash(b, numHash(a, 0x3c4d)))); this.ks.set(key, r); }
    return r;
  }

  _push(node, t, h, g) { this.nodes.push(node); this.t.push(t); this.h.push(h); this.g.push(g); return this.B + this.nodes.length - 1; }
  /** Wert, wenn r eine Zahlkonstante ist, sonst NaN */
  val(r) { const q = r >= this.B ? this.nodes[r - this.B] : null; return q && q[0] === K ? q[1] : NaN; }
  node(r) { return r >= this.B ? this.nodes[r - this.B] : null; }

  /** Ein Schritt – vereinfacht, wenn es geht. Argumente sind Verweise auf vorhandene Werte. */
  mk(op, a, b, c) {
    if (op === K || op === KV) throw new Error('Konstanten über k/kv');
    const ar = OPS[op].ar, ka = this.val(a), kb = ar > 1 ? this.val(b) : NaN, kc = ar > 2 ? this.val(c) : NaN;
    const T = this.t, na = this.node(a), allK = ka === ka && (ar < 2 || kb === kb) && (ar < 3 || kc === kc);
    if (allK && op < DOT) return this.k(r6(num(op, ka, kb, kc)));
    switch (op) {
      case NEG: if (na?.[0] === NEG) return na[1]; if (na?.[0] === SUB) return this.mk(SUB, na[2], na[1]); break;
      case ABS: if (na?.[0] === ABS || na?.[0] === SAT || na?.[0] === SQRT || na?.[0] === EXP) return a; if (na?.[0] === NEG) return this.mk(ABS, na[1]); break;
      case SAT: if (na?.[0] === SAT || na?.[0] === FRACT || na?.[0] === STEP || na?.[0] === SMOOTH) return a; break;
      case ADD: {
        if (ka === 0 && T[b] >= T[a]) return b; if (kb === 0) return a;
        if (ka === ka) return this.mk(ADD, b, a);                                   // Konstante immer hinten
        const nb = this.node(b);
        if (kb === kb && na?.[0] === ADD) { const kk = this.val(na[2]); if (kk === kk) return this.mk(ADD, na[1], this.k(r6(kk + kb))); }
        if (nb?.[0] === NEG) return this.mk(SUB, a, nb[1]);
        if (na?.[0] === NEG) return this.mk(SUB, b, na[1]);
        break;
      }
      case SUB: {
        if (a === b) return T[a] === V ? this.kv(0, 0, 0) : this.k(0);
        if (kb === kb) return this.mk(ADD, a, this.k(-kb));
        if (ka === 0) return this.mk(NEG, b);
        const nb = this.node(b); if (nb?.[0] === NEG) return this.mk(ADD, a, nb[1]);
        break;
      }
      case MUL: {
        if (ka === ka) return this.mk(MUL, b, a);
        if (kb === 1) return a; if (kb === -1) return this.mk(NEG, a);
        if (kb === 0) return T[a] === V ? this.kv(0, 0, 0) : this.k(0);
        if (kb === kb && na?.[0] === MUL) { const kk = this.val(na[2]); if (kk === kk) return this.mk(MUL, na[1], this.k(r6(kk * kb))); }
        if (kb === kb && na?.[0] === NEG) return this.mk(MUL, na[1], this.k(-kb));
        break;
      }
      case DIV: if (kb === kb && Math.abs(kb) > EPS) return this.mk(MUL, a, this.k(r6(1 / kb))); break;
      case MIN: case MAX: if (a === b) return a; if (ka === ka) return this.mk(op, b, a); break;
      case POW: if (kb === 1 && na?.[0] === ABS) return a; if (kb === 2 && na?.[0] === ABS) return this.mk(MUL, na[1], na[1]); if (kb === 0) return T[a] === V ? this.kv(1, 1, 1) : this.k(1); break;
      case CLAMP: if (kb === 0 && kc === 1) return this.mk(SAT, a); if (kb >= kc) return T[a] === V ? this.kv(kc, kc, kc) : c; break;
      case MIX: {
        if (kc === 0 && T[a] >= T[b]) return a; if (kc === 1 && T[b] >= T[a]) return b; if (a === b && T[c] === F) return a;
        if (ka === ka && kb === kb) return this.mk(ADD, this.mk(MUL, c, this.k(r6(kb - ka))), a);
        break;
      }
      case SEL: if (ka === ka) { const r = ka > 0 ? b : c; if (T[r] === (T[b] | T[c])) return r; } if (b === c) return b; break;
      case VEC: {
        if (allK) return this.kv(ka, kb, kc);
        const nb = this.node(b), nc = this.node(c);
        if (na?.[0] === X && nb?.[0] === Y && nc?.[0] === Z && na[1] === nb[1] && nb[1] === nc[1]) return na[1];
        break;
      }
      case X: case Y: case Z: if (na?.[0] === VEC) return na[1 + op - X]; if (na?.[0] === KV) return this.k(na[1 + op - X]); break;
      default:
    }
    if (COMM.has(op) && kb !== kb && (this.h[a] > this.h[b] || (this.h[a] === this.h[b] && this.g[a] > this.g[b]))) { const s = a; a = b; b = s; }
    const key = op + 32 * (a + 2048 * ((ar > 1 ? b : 0) + 2048 * (ar > 2 ? c : 0)));
    const old = this.map.get(key);
    if (old !== undefined) return old;
    const o = OPS[op], t = o.res === 'v' ? V : o.res === 'f' ? F : T[a] | (ar > 1 ? T[b] : 0) | (ar > 2 ? T[c] : 0);
    let h = mixh(mixh(op + 77, this.h[a]), ar > 1 ? this.h[b] : 1), g = mixh(mixh(op + 991, this.g[a]), ar > 1 ? this.g[b] : 1);
    h = mixh(h, ar > 2 ? this.h[c] : 2); g = mixh(g, ar > 2 ? this.g[c] : 2);
    const r = this._push(ar === 1 ? [op, a] : ar === 2 ? [op, a, b] : [op, a, b, c], t, h, g);
    this.map.set(key, r);
    return r;
  }

  /** Ein Baustein als ein einziger Schritt (ohne ihn aufzufalten). */
  call(op, args, rt) {
    const key = `${op}:${args.join()}`, old = this.ks.get(key);
    if (old !== undefined) return old;
    let h = mixh(op, 0x77), g = mixh(op, 0x99);
    for (const a of args) { h = mixh(h, this.h[a]); g = mixh(g, this.g[a]); }
    const r = this._push([op, ...args], rt, h, g);
    this.ks.set(key, r);
    return r;
  }

  /**
   * Setzt ein kanonisches Programm in dieses ein: ins sind Verweise für seine Eingänge (und Speicherzellen). Gibt die
   * Verweise seiner Ausgänge zurück, auf ihren erlaubten Bereich begrenzt – so lassen sich Rahmen bauen, die ein
   * entwickeltes Programm mehrfach aufrufen.
   */
  embed(p, ins) {
    const to = ins.slice(), R = ranges(p);
    for (const q of p.nodes) to.push(q[0] === K ? this.k(q[1]) : q[0] === KV ? this.kv(q[1], q[2], q[3]) : this.mk(q[0], to[q[1]], q.length > 2 ? to[q[2]] : 0, q.length > 3 ? to[q[3]] : 0));
    return p.outs.map((r, i) => { const o = p.sig.out[i]; return !o || inside(R, r, o) ? to[r] : this.mk(CLAMP, to[r], this.k(o.lo), this.k(o.hi)); });
  }

  /** Fertiges Programm: nur, was die Ausgänge brauchen, in fester Reihenfolge – mit Hash. */
  finish(outs) {
    const { B, nodes } = this, to = new Int32Array(B + nodes.length).fill(-1), list = [], stack = [];
    for (let i = 0; i < B; i++) to[i] = i;
    for (const o of outs) {
      stack.push(o);
      while (stack.length) {
        const r = stack[stack.length - 1];
        if (to[r] >= 0) { stack.pop(); continue; }
        const q = nodes[r - B]; let open = false;
        if (q[0] > KV) for (let j = q.length - 1; j > 0; j--) if (to[q[j]] < 0) { stack.push(q[j]); open = true; }
        if (open) continue;
        stack.pop();
        list.push(q[0] <= KV ? q.slice() : q.map((v, j) => (j ? to[v] : v)));
        to[r] = B + list.length - 1;
      }
    }
    let h = 17, g = 71;
    for (const o of outs) { h = mixh(h, this.h[o]); g = mixh(g, this.g[o]); }
    const p = makeProg(this.sig, list, outs.map((o) => to[o]));
    p.hash = (h >>> 0).toString(36).padStart(7, '0') + (g >>> 0).toString(36).padStart(7, '0').slice(0, 4);
    p.canon = true;
    return p;
  }
}

/** Faltet alle Bausteine der Bibliothek auf, wirft Totes weg und bringt das Programm in kanonische Form (mit Hash). null: zu groß. */
export const canon = (p, lib = null) => (p.canon ? p : rebuild(p, lib, false));
/** Gefaltete Normalform: vereinfacht und ohne Totes, aber die Bausteine bleiben als Schritte stehen (für library.js). */
export function tidy(p, lib) { const q = rebuild(p, lib, true); if (q) q.canon = false; return q; }

function rebuild(p, lib, keep) {
  const { sig, nodes } = p, B = sig.B, n = nodes.length, live = new Uint8Array(n), b = new Builder(sig), to = new Int32Array(B + n);
  for (const r of p.outs) if (r >= B) live[r - B] = 1;
  for (let i = n - 1; i >= 0; i--) if (live[i] && nodes[i][0] > KV) { const q = nodes[i]; for (let j = 1; j < q.length; j++) if (q[j] >= B) live[q[j] - B] = 1; }
  for (let i = 0; i < B; i++) to[i] = i;
  for (let i = 0; i < n; i++) {
    if (!live[i]) continue;
    const q = nodes[i], op = q[0];
    if (op === K) to[B + i] = b.k(q[1]);
    else if (op === KV) to[B + i] = b.kv(q[1], q[2], q[3]);
    else if (op < LIB) to[B + i] = b.mk(op, to[q[1]], q.length > 2 ? to[q[2]] : 0, q.length > 3 ? to[q[3]] : 0);
    else if (keep) to[B + i] = b.call(op, q.slice(1).map((r) => to[r]), lib.get(op).rt);
    else to[B + i] = inline(b, lib, op, q.slice(1).map((r) => to[r]), 0);
    if (b.nodes.length > MAX_FLAT || b.voll) return null;
  }
  return b.finish(p.outs.map((r) => to[r]));
}

/**
 * Setzt einen Baustein mit seinen Argumenten ein. Bausteine nennen nur ältere Bausteine, die Tiefe ist also endlich.
 * Eine Schleife (d.w Umläufe, spielwiese.js) wird dabei ausgerollt: Der erste Parameter ist der Zustand, hinter den Parametern
 * steht der Zähler. Wie viel eingesetzt werden darf, ist begrenzt, auch wenn sich dabei alles zu einer Zahl vereinfacht.
 */
function inline(b, lib, op, args, depth) {
  const d = lib?.get(op);
  if (d && (b.takt = (b.takt || 0) + d.nodes.length * (d.w || 1)) > 10 * MAX_FLAT) b.voll = true;
  if (!d || depth > 24 || b.voll || b.nodes.length > MAX_FLAT) return d?.rt === V ? b.kv(0, 0, 0) : b.k(0);
  if (!d.w) return koerper(b, lib, d, args.slice(), depth);
  let z = args[0]; for (let i = 0; i < d.w; i++) z = koerper(b, lib, d, [z, ...args.slice(1), b.k(i)], depth);
  return z;
}
function koerper(b, lib, d, to, depth) {
  for (const q of d.nodes) {
    if (q[0] === K) to.push(b.k(q[1]));
    else if (q[0] === KV) to.push(b.kv(q[1], q[2], q[3]));
    else if (q[0] < LIB) to.push(b.mk(q[0], to[q[1]], q.length > 2 ? to[q[2]] : 0, q.length > 3 ? to[q[3]] : 0));
    else to.push(inline(b, lib, q[0], q.slice(1).map((r) => to[r]), depth + 1));
  }
  return to[to.length - 1];                                   // der letzte Schritt ist das Ergebnis
}

// ───────────────────────────────────────────────────────────── Bereichsrechnung und Kosten ──

export const GUARD = { div: 1, limit: 2, dom: 4, wide: 8 };

/**
 * Wertebereiche aller Schritte aus den Bereichen der Eingänge (Intervallrechnung). Das ist ein Beweis, keine Stichprobe:
 * Kein Eingang im erlaubten Bereich führt aus diesen Grenzen hinaus. g[i] sagt, welche Vorsicht der Schritt noch braucht.
 */
export function ranges(p) {
  if (p.rng) return p.rng;
  const { sig, nodes } = p, B = sig.B, N = B + nodes.length, lo = new Float64Array(N), hi = new Float64Array(N), g = new Uint8Array(N);
  for (let i = 0; i < B; i++) { const s = sig.in[i]; lo[i] = s ? s.lo : -MEM_LIMIT; hi[i] = s ? s.hi : MEM_LIMIT; }
  for (let i = 0; i < nodes.length; i++) {
    const q = nodes[i], op = q[0], r = B + i, a = q[1], b = q[2], c = q[3];
    let l = 0, u = 0, f = 0;
    const al = lo[a], ah = hi[a], bl = lo[b], bh = hi[b], cl = lo[c], ch = hi[c];
    switch (op) {
      case K: l = u = a; break;
      case KV: l = Math.min(a, b, c); u = Math.max(a, b, c); break;
      case NEG: l = -ah; u = -al; break;
      case ABS: l = al > 0 ? al : ah < 0 ? -ah : 0; u = Math.max(-al, ah); break;
      case SQRT: if (al < 0) f |= GUARD.dom; l = Math.sqrt(Math.max(al, 0)); u = Math.sqrt(Math.max(ah, 0)); break;
      case EXP: if (ah > 27) f |= GUARD.dom; l = Math.exp(Math.min(al, 27)); u = Math.exp(Math.min(ah, 27)); break;
      case LOG: if (al < 1e-9) f |= GUARD.dom; l = Math.log(Math.max(al, 1e-9)); u = Math.log(Math.max(ah, 1e-9)); break;
      case SIN: {
        if (al < -4000 || ah > 4000) f |= GUARD.wide;                                 // darüber wird ein 32-Bit-Sinus spürbar ungenau
        const q1 = Math.ceil((al - Math.PI / 2) / (2 * Math.PI)) * 2 * Math.PI + Math.PI / 2, q3 = Math.ceil((al + Math.PI / 2) / (2 * Math.PI)) * 2 * Math.PI - Math.PI / 2;
        u = q1 <= ah ? 1 : Math.max(Math.sin(al), Math.sin(ah)); l = q3 <= ah ? -1 : Math.min(Math.sin(al), Math.sin(ah)); break;
      }
      case FLOOR: l = Math.floor(al); u = Math.floor(ah); break;
      case FRACT: if (Math.floor(al) === Math.floor(ah)) { l = al - Math.floor(al); u = ah - Math.floor(ah); } else { l = 0; u = 1; } break;
      case SAT: l = Math.min(1, Math.max(0, al)); u = Math.min(1, Math.max(0, ah)); break;
      case ADD: l = al + bl; u = ah + bh; break;
      case SUB: l = al - bh; u = ah - bl; break;
      case MUL: if (a === b) { u = Math.max(al * al, ah * ah); l = al > 0 ? al * al : ah < 0 ? ah * ah : 0; } else { const w = al * bl, x = al * bh, y = ah * bl, z = ah * bh; l = Math.min(w, x, y, z); u = Math.max(w, x, y, z); } break;
      case DIV: {
        if (bl > EPS || bh < -EPS) { const w = al / bl, x = al / bh, y = ah / bl, z = ah / bh; l = Math.min(w, x, y, z); u = Math.max(w, x, y, z); }
        else { f |= GUARD.div; const m = Math.max(-al, ah, 0) / EPS; l = -m; u = m; }
        break;
      }
      case MIN: l = Math.min(al, bl); u = Math.min(ah, bh); break;
      case MAX: l = Math.max(al, bl); u = Math.max(ah, bh); break;
      case STEP: l = bl >= ah ? 1 : 0; u = bh >= al ? 1 : 0; break;
      case POW: {
        if (al < 1e-9 || bl < -9 || bh > 9) f |= GUARD.dom;
        const x0 = Math.max(al, 1e-9), x1 = Math.max(ah, 1e-9), y0 = Math.min(9, Math.max(-9, bl)), y1 = Math.min(9, Math.max(-9, bh));
        const w = x0 ** y0, x = x0 ** y1, y = x1 ** y0, z = x1 ** y1; l = Math.min(w, x, y, z); u = Math.max(w, x, y, z); break;
      }
      case CLAMP: l = Math.min(Math.max(al, bl), cl); u = Math.min(Math.max(ah, bh), ch); break;
      case MIX: if (cl >= 0 && ch <= 1) { l = Math.min(al, bl); u = Math.max(ah, bh); } else { const dl = bl - ah, dh = bh - al, w = dl * cl, x = dl * ch, y = dh * cl, z = dh * ch; l = al + Math.min(w, x, y, z); u = ah + Math.max(w, x, y, z); } break;
      case SMOOTH: if (!(bl - ah > EPS)) f |= GUARD.div; l = 0; u = 1; break;
      case SEL: if (al > 0) { l = bl; u = bh; } else if (ah <= 0) { l = cl; u = ch; } else { l = Math.min(bl, cl); u = Math.max(bh, ch); } break;
      case DOT: {
        const nb = b >= B ? nodes[b - B] : null, na = a >= B ? nodes[a - B] : null, kv = nb?.[0] === KV ? nb : na?.[0] === KV ? na : null;
        if (kv) { const vl = kv === nb ? al : bl, vh = kv === nb ? ah : bh; for (let j = 1; j < 4; j++) { l += Math.min(vl * kv[j], vh * kv[j]); u += Math.max(vl * kv[j], vh * kv[j]); } }
        else if (a === b) { u = 3 * Math.max(al * al, ah * ah); l = al > 0 ? 3 * al * al : ah < 0 ? 3 * ah * ah : 0; }
        else { const w = al * bl, x = al * bh, y = ah * bl, z = ah * bh; l = 3 * Math.min(w, x, y, z); u = 3 * Math.max(w, x, y, z); }
        break;
      }
      case VEC: l = Math.min(al, bl, cl); u = Math.max(ah, bh, ch); break;
      default: l = al; u = ah;                                                         // x, y, z
    }
    if (!(l >= -LIMIT && u <= LIMIT)) { f |= GUARD.limit; l = Math.max(-LIMIT, Math.min(LIMIT, l)); u = Math.max(-LIMIT, Math.min(LIMIT, u)); if (l !== l) l = -LIMIT; if (u !== u) u = LIMIT; }
    lo[r] = l; hi[r] = u; g[r] = f;
  }
  p.rng = { lo, hi, g };
  return p.rng;
}

const inside = (R, r, o) => R.lo[r] >= o.lo - 1e-9 && R.hi[r] <= o.hi + 1e-9;

/**
 * Geschätzte Kosten auf einer Grafikeinheit (gewichtete Befehle je Bildpunkt). Gerechnet wird so, wie ein guter
 * Treiber übersetzt: Multiplizieren und Addieren verschmelzen; was nur von Konstanten und Bild-Werten (u) abhängt, wird
 * einmal vorab gerechnet und kostet nichts; Teilen durch so einen Wert ist ein Malnehmen. Vorsicht zählt mit.
 */
export function cost(p) {
  if (p.cost !== undefined) return p.cost;
  const { sig, nodes } = p, B = sig.B, R = ranges(p), N = B + nodes.length, uses = new Uint16Array(N), vary = new Uint8Array(N), t = types(p);
  for (const q of nodes) if (q[0] > KV) for (let j = 1; j < q.length; j++) uses[q[j]]++;
  for (const o of p.outs) uses[o]++;
  for (let i = 0; i < B; i++) vary[i] = i < sig.in.length && sig.in[i].u ? 0 : 1;
  let sum = 0;
  for (let i = 0; i < nodes.length; i++) {
    const q = nodes[i], op = q[0], r = B + i;
    if (op <= KV) continue;
    for (let j = 1; j < q.length; j++) if (vary[q[j]]) vary[r] = 1;
    if (!vary[r]) continue;
    let c = OPS[op].cost;
    if (op === DIV && !vary[q[2]]) c = 1;
    if (op === SMOOTH && !vary[q[1]] && !vary[q[2]]) c = 3.5;
    if (op === MIX && !vary[q[1]] && !vary[q[2]]) c = 1;
    if (op === ADD || op === SUB) {                                                    // a·b + c in einem Befehl
      for (let j = 1; j < 3; j++) { const s = q[j] - B; if (s >= 0 && nodes[s][0] === MUL && uses[q[j]] === 1 && vary[q[j]] && t[q[j]] === t[r]) { c = 0; break; } }
    }
    if (R.g[r] & GUARD.div) c += 2; if (R.g[r] & GUARD.limit) c += 2; if (R.g[r] & GUARD.dom) c += 1; if (R.g[r] & GUARD.wide) c += 3;
    sum += c * (t[r] === V ? 3 : 1);
  }
  for (let i = 0; i < sig.out.length; i++) { const o = sig.out[i]; if (!inside(R, p.outs[i], o)) sum += (o.lo === 0 && o.hi === 1 ? 0.25 : 2) * (o.t === V ? 3 : 1); }
  p.cost = sum;
  return sum;
}

// ──────────────────────────────────────────────────────────────────────── Ausführen: Deuter ──

/** Zerlegt Vektoren in Zahlen und macht aus dem kanonischen Programm eine flache Befehlsliste für den Deuter. */
export function assemble(p) {
  if (p.asm) return p.asm;
  const { sig, nodes } = p, B = sig.B, t = types(p), at = new Array(B + nodes.length), ks = [], code = [];
  let reg = 0;
  for (let i = 0; i < sig.in.length; i++) { const v = sig.in[i].t === V; at[i] = v ? [reg, reg + 1, reg + 2] : [reg, reg, reg]; reg += v ? 3 : 1; }
  const nIn = reg;
  for (let i = 0; i < sig.mem; i++) { at[sig.in.length + i] = [reg, reg, reg]; reg++; }
  const emit = (op, a, b, c) => { code.push(op, reg, a, b, c); return reg++; };
  const konst = (x) => { ks.push(reg, x); return reg++; };
  for (let i = 0; i < nodes.length; i++) {
    const q = nodes[i], op = q[0];
    if (op === K) { const r = konst(q[1]); at[B + i] = [r, r, r]; continue; }
    if (op === KV) { at[B + i] = [konst(q[1]), konst(q[2]), konst(q[3])]; continue; }
    const a = at[q[1]], b = q.length > 2 ? at[q[2]] : a, c = q.length > 3 ? at[q[3]] : a;
    if (op === VEC) { at[B + i] = [a[0], b[0], c[0]]; continue; }
    if (op >= X) { const r = a[op - X]; at[B + i] = [r, r, r]; continue; }
    if (op === DOT) { const m0 = emit(MUL, a[0], b[0], 0), m1 = emit(MUL, a[1], b[1], 0), m2 = emit(MUL, a[2], b[2], 0), s = emit(ADD, m0, m1, 0), r = emit(ADD, s, m2, 0); at[B + i] = [r, r, r]; continue; }
    if (t[B + i] === V) at[B + i] = [emit(op, a[0], b[0], c[0]), emit(op, a[1], b[1], c[1]), emit(op, a[2], b[2], c[2])];
    else { const r = emit(op, a[0], b[0], c[0]); at[B + i] = [r, r, r]; }
  }
  const outs = [], oLo = [], oHi = [], mems = [];
  p.outs.forEach((r, i) => { const s = sig.out[i]; if (s) for (let j = 0; j < (s.t === V ? 3 : 1); j++) { outs.push(at[r][j]); oLo.push(s.lo); oHi.push(s.hi); } else mems.push(at[r][0]); });
  p.asm = { code: Int32Array.from(code), ks: Float64Array.from(ks), nReg: reg, nIn, nMem: sig.mem, outs: Int32Array.from(outs), oLo: Float64Array.from(oLo), oHi: Float64Array.from(oHi), mems: Int32Array.from(mems) };
  return p.asm;
}

/**
 * Der Deuter: führt Programme aus, ohne Code zu erzeugen. Eine gemeinsame Schleife für alle – darum ist sie auch für
 * Programme schnell, die nur ein paar hundert Mal laufen (die Evolution probiert ja fast nur solche).
 */
export class Machine {
  constructor() { this.R = new Float64Array(4096); this.cur = null; }

  load(p) {
    const a = p.asm || assemble(p);
    if (a.nReg > this.R.length) this.R = new Float64Array(a.nReg * 2);
    for (let i = 0; i < a.ks.length; i += 2) this.R[a.ks[i]] = a.ks[i + 1];
    this.cur = a;
    return this;
  }

  /** I: Eingänge (Vektoren als drei Zahlen), M: Speicherzellen (werden fortgeschrieben), O: Ausgänge (im erlaubten Bereich). */
  run(I, M, O) {
    const a = this.cur, R = this.R, code = a.code, n = code.length;
    for (let i = 0; i < a.nIn; i++) R[i] = I[i];
    for (let i = 0; i < a.nMem; i++) R[a.nIn + i] = M[i];
    for (let i = 0; i < n; i += 5) {
      const x = R[code[i + 2]], y = R[code[i + 3]], z = R[code[i + 4]];
      let r;
      switch (code[i]) {
        case NEG: r = -x; break;
        case ABS: r = x < 0 ? -x : x; break;
        case SQRT: r = x > 0 ? Math.sqrt(x) : 0; break;
        case EXP: r = Math.exp(x < 27 ? x : 27); break;
        case LOG: r = Math.log(x > 1e-9 ? x : 1e-9); break;
        case SIN: r = Math.sin(x); break;
        case FLOOR: r = Math.floor(x); break;
        case FRACT: r = x - Math.floor(x); break;
        case SAT: r = x > 0 ? (x < 1 ? x : 1) : 0; break;
        case ADD: r = x + y; break;
        case SUB: r = x - y; break;
        case MUL: r = x * y; break;
        case DIV: r = x / (y < EPS && y > -EPS ? EPS : y); break;
        case MIN: r = x < y ? x : y; break;
        case MAX: r = x > y ? x : y; break;
        case STEP: r = y >= x ? 1 : 0; break;
        case POW: r = Math.pow(x > 1e-9 ? x : 1e-9, y < -9 ? -9 : y > 9 ? 9 : y); break;
        case CLAMP: { const m = x > y ? x : y; r = m < z ? m : z; break; }
        case MIX: r = x + (y - x) * z; break;
        case SMOOTH: { let d = y - x; if (d < EPS && d > -EPS) d = EPS; let u = (z - x) / d; u = u > 0 ? (u < 1 ? u : 1) : 0; r = u * u * (3 - 2 * u); break; }
        default: r = x > 0 ? y : z;
      }
      R[code[i + 1]] = r > -LIMIT && r < LIMIT ? r : r > 0 ? LIMIT : r < 0 ? -LIMIT : 0;
    }
    const outs = a.outs;
    for (let i = 0; i < outs.length; i++) { const v = R[outs[i]], l = a.oLo[i], h = a.oHi[i]; O[i] = v > l ? (v < h ? v : h) : l; }
    for (let i = 0; i < a.nMem; i++) { const v = R[a.mems[i]]; M[i] = v > -MEM_LIMIT ? (v < MEM_LIMIT ? v : MEM_LIMIT) : -MEM_LIMIT; }
  }
}

// ──────────────────────────────────────────────────────────────── Ausführen: JavaScript, GLSL ──

const lit = (x) => (x < 0 ? `(${x})` : String(x));

/** JavaScript-Text eines Programms: function(I, M, O). Enthält nur Zahlen, feste Namen und die Befehle der Tabelle. */
export function toJS(p) {
  const { sig, nodes } = p, B = sig.B, R = ranges(p), t = types(p), nm = new Array(B + nodes.length), out = ['"use strict";'];
  let k = 0;
  sig.in.forEach((s, i) => {
    const names = [];
    for (let j = 0; j < (s.t === V ? 3 : 1); j++) { out.push(`const i${k}=I[${k}]>${s.lo}?(I[${k}]<${s.hi}?I[${k}]:${s.hi}):${s.lo};`); names.push(`i${k}`); k++; }   // NaN fällt auf die Untergrenze
    nm[i] = s.t === V ? names : [names[0], names[0], names[0]];
  });
  for (let i = 0; i < sig.mem; i++) { out.push(`const m${i}=M[${i}];`); nm[sig.in.length + i] = [`m${i}`, `m${i}`, `m${i}`]; }
  const one = (op, g, a, b, c) => {
    const lim = (e) => (g & GUARD.limit ? `L(${e})` : e);
    switch (op) {
      case NEG: return `-${a}`; case ABS: return `Math.abs(${a})`;
      case SQRT: return g & GUARD.dom ? `Math.sqrt(${a}>0?${a}:0)` : `Math.sqrt(${a})`;
      case EXP: return g & GUARD.dom ? `Math.exp(${a}<27?${a}:27)` : `Math.exp(${a})`;
      case LOG: return g & GUARD.dom ? `Math.log(${a}>1e-9?${a}:1e-9)` : `Math.log(${a})`;
      case SIN: return `Math.sin(${a})`; case FLOOR: return `Math.floor(${a})`; case FRACT: return `${a}-Math.floor(${a})`;
      case SAT: return `${a}>0?(${a}<1?${a}:1):0`;
      case ADD: return lim(`${a}+${b}`); case SUB: return lim(`${a}-${b}`); case MUL: return lim(`${a}*${b}`);
      case DIV: return lim(g & GUARD.div ? `${a}/(${b}<1e-6&&${b}>-1e-6?1e-6:${b})` : `${a}/${b}`);
      case MIN: return `${a}<${b}?${a}:${b}`; case MAX: return `${a}>${b}?${a}:${b}`; case STEP: return `${b}>=${a}?1:0`;
      case POW: return lim(g & GUARD.dom ? `Math.pow(${a}>1e-9?${a}:1e-9,${b}<-9?-9:${b}>9?9:${b})` : `Math.pow(${a},${b})`);
      case CLAMP: return `C(${a},${b},${c})`; case MIX: return lim(`${a}+(${b}-${a})*${c}`); case SMOOTH: return `S(${a},${b},${c})`;
      default: return `${a}>0?${b}:${c}`;
    }
  };
  for (let i = 0; i < nodes.length; i++) {
    const q = nodes[i], op = q[0], g = R.g[B + i];
    if (op === K) { const s = lit(q[1]); nm[B + i] = [s, s, s]; continue; }
    if (op === KV) { nm[B + i] = [lit(q[1]), lit(q[2]), lit(q[3])]; continue; }
    const a = nm[q[1]], b = q.length > 2 ? nm[q[2]] : a, c = q.length > 3 ? nm[q[3]] : a;
    if (op === VEC) { nm[B + i] = [a[0], b[0], c[0]]; continue; }
    if (op >= X) { const s = a[op - X]; nm[B + i] = [s, s, s]; continue; }
    if (op === DOT) { const [l, r] = g & GUARD.limit ? ['L(', ')'] : ['', '']; out.push(`const v${i}=${l}${l}${l}${a[0]}*${b[0]}${r}+${l}${a[1]}*${b[1]}${r}${r}+${l}${a[2]}*${b[2]}${r}${r};`); nm[B + i] = [`v${i}`, `v${i}`, `v${i}`]; continue; }
    if (t[B + i] === V) { const s = ['x', 'y', 'z'].map((e) => `v${i}${e}`); for (let j = 0; j < 3; j++) out.push(`const ${s[j]}=${one(op, g, a[j], b[j], c[j])};`); nm[B + i] = s; }
    else { out.push(`const v${i}=${one(op, g, a[0], b[0], c[0])};`); nm[B + i] = [`v${i}`, `v${i}`, `v${i}`]; }
  }
  k = 0;
  p.outs.forEach((r, i) => {
    const s = sig.out[i];
    if (s) for (let j = 0; j < (s.t === V ? 3 : 1); j++) { out.push(`O[${k}]=${inside(R, r, s) ? nm[r][j] : `C(${nm[r][j]},${s.lo},${s.hi})`};`); k++; }
    else out.push(`M[${i - sig.out.length}]=C(${nm[r][0]},-${MEM_LIMIT},${MEM_LIMIT});`);
  });
  return out.join('\n');
}

const helpC = (x, a, b) => { const m = x > a ? x : a; return m < b ? m : b; };
const helpS = (a, b, x) => num(SMOOTH, a, b, x);
let canCompile = null;

/**
 * Macht ein Programm lauffähig: (I, M, O) => void. Bevorzugt erzeugten Code; verbietet die Seite das (Inhaltsrichtlinie),
 * übernimmt der Deuter – gleiche Ergebnisse, nur langsamer. fn.via sagt, welcher Weg es wurde.
 */
export function compile(p, { interpret = false } = {}) {
  if (!interpret && canCompile !== false) {
    try {
      const f = new Function('C', 'S', 'L', `return function(I,M,O){${toJS(p)}}`)(helpC, helpS, fin);
      canCompile = true; f.via = 'js';
      return f;
    } catch (err) { if (canCompile === null) canCompile = false; else throw err; }
  }
  const m = new Machine().load(p), f = (I, M, O) => m.run(I, M, O);
  f.via = 'deuter';
  return f;
}

/** GLSL-Zahl: immer mit Punkt, sonst wäre es eine ganze Zahl. */
export const glf = (x) => { let s = String(x); if (/^-?\d+e/.test(s)) s = s.replace('e', '.0e'); else if (!/[.e]/.test(s)) s += '.0'; return s; };

/**
 * GLSL-Funktion eines Programms ohne Speicherzellen. name muss ein einfacher Bezeichner sein.
 * Mehrere Ausgänge gibt es hier nicht: genau ein Ausgang, Zahl oder vec3.
 */
export function toGLSL(p, name, note = '') {
  if (!/^[A-Za-z_]\w*$/.test(name)) throw new Error('Name ungültig');
  const { sig, nodes } = p, B = sig.B, R = ranges(p), t = types(p), N = B + nodes.length, uses = new Uint16Array(N), ex = new Array(N), lines = [];
  if (sig.mem || sig.out.length !== 1) throw new Error('GLSL: ein Ausgang, kein Speicher');
  for (const q of nodes) if (q[0] > KV) for (let j = 1; j < q.length; j++) uses[q[j]]++;
  for (const o of p.outs) uses[o]++;
  sig.in.forEach((s, i) => { ex[i] = [s.n, 9]; });
  let tn = 0;
  const w = (r, prec) => (ex[r][1] < prec ? `(${ex[r][0]})` : ex[r][0]);               // Klammern nur, wo die Rangfolge sie braucht
  const vv = (r) => (t[r] === V ? ex[r][0] : `vec3(${ex[r][0]})`);
  for (let i = 0; i < nodes.length; i++) {
    const q = nodes[i], op = q[0], r = B + i, a = q[1], b = q[2], c = q[3], g = R.g[r], vec = t[r] === V;
    if (op === K) { ex[r] = [glf(a), a < 0 ? 3 : 9]; continue; }
    if (op === KV) { ex[r] = [`vec3(${glf(a)}, ${glf(b)}, ${glf(c)})`, 9]; continue; }
    let e, pr = 9;
    const same = (f, ...rs) => `${f}(${rs.map((x) => (vec ? vv(x) : ex[x][0])).join(', ')})`;
    switch (op) {
      case NEG: e = `-${w(a, 8)}`; pr = 3; break;
      case SQRT: e = g & GUARD.dom ? `sqrt(max(${ex[a][0]}, 0.0))` : `sqrt(${ex[a][0]})`; break;
      case EXP: e = g & GUARD.dom ? `exp(min(${ex[a][0]}, 27.0))` : `exp(${ex[a][0]})`; break;
      case LOG: e = g & GUARD.dom ? `log(max(${ex[a][0]}, 1e-9))` : `log(${ex[a][0]})`; break;
      case ABS: case SIN: case FLOOR: case FRACT: e = `${OPS[op].name}(${ex[a][0]})`; break;
      case SAT: e = `clamp(${ex[a][0]}, 0.0, 1.0)`; break;
      case ADD: e = `${w(a, 3)} + ${w(b, 4)}`; pr = 3; break;
      case SUB: e = `${w(a, 3)} - ${w(b, 4)}`; pr = 3; break;
      case MUL: e = `${w(a, 5)} * ${w(b, 6)}`; pr = 5; break;
      case DIV: e = g & GUARD.div ? (t[b] === V ? `${w(a, 5)} / mix(${ex[b][0]}, vec3(1e-6), step(abs(${ex[b][0]}), vec3(1e-6)))` : `${w(a, 5)} / (abs(${ex[b][0]}) < 1e-6 ? 1e-6 : ${ex[b][0]})`) : `${w(a, 5)} / ${w(b, 6)}`; pr = 5; break;
      case MIN: case MAX: e = same(OPS[op].name, a, b); break;
      case STEP: e = same('step', a, b); break;
      case POW: e = g & GUARD.dom ? `pow(max(${vec ? vv(a) : ex[a][0]}, ${vec ? 'vec3(1e-9)' : '1e-9'}), clamp(${vec ? vv(b) : ex[b][0]}, -9.0, 9.0))` : same('pow', a, b); break;
      case CLAMP: e = R.hi[b] <= R.lo[c] ? same('clamp', a, b, c) : `min(${same('max', a, b)}, ${vec ? vv(c) : ex[c][0]})`; break;
      case MIX: e = same('mix', a, b, c); break;
      case SMOOTH: e = g & GUARD.div ? null : same('smoothstep', a, b, c); break;
      case SEL: e = `(${ex[a][0]} > 0.0 ? ${vec ? vv(b) : ex[b][0]} : ${vec ? vv(c) : ex[c][0]})`; break;
      case DOT: e = `dot(${ex[a][0]}, ${ex[b][0]})`; break;
      case VEC: e = `vec3(${ex[a][0]}, ${ex[b][0]}, ${ex[c][0]})`; break;
      default: e = `${w(a, 9)}.${OPS[op].name}`;
    }
    if (e === null) {   // smoothstep mit möglicherweise vertauschten Kanten: in GLSL undefiniert, hier ausgeschrieben
      const ty = vec ? 'vec3' : 'float', d = `d${tn}`, s = `s${tn}`; tn++;
      const one = vec ? 'vec3(1e-6)' : '1e-6', A = vec ? vv(a) : ex[a][0], BB = vec ? vv(b) : ex[b][0], C = vec ? vv(c) : ex[c][0];
      lines.push(`  ${ty} ${d} = ${BB} - (${A});`, `  ${ty} ${s} = clamp((${C} - (${A})) / mix(${d}, ${one}, step(abs(${d}), ${one})), 0.0, 1.0);`);
      e = `${s} * ${s} * (3.0 - 2.0 * ${s})`; pr = 5;
    }
    if (g & GUARD.limit) { e = `clamp(${e}, -1e12, 1e12)`; pr = 9; }
    if ((uses[r] > 1 && op < VEC) || e.length > 90) { const s = `t${tn++}`; lines.push(`  ${vec ? 'vec3' : 'float'} ${s} = ${e};`); ex[r] = [s, 9]; } else ex[r] = [e, pr];
  }
  const o = sig.out[0], r = p.outs[0];
  let res = o.t === V && t[r] === F ? `vec3(${ex[r][0]})` : ex[r][0];
  if (!inside(R, r, o)) res = `clamp(${res}, ${glf(o.lo)}, ${glf(o.hi)})`;
  const args = sig.in.map((s) => `${s.t === V ? 'vec3' : 'float'} ${s.n}`).join(', ');
  return `${note ? `// ${note.replace(/[^\p{L}\p{N} .,:·–()/+-]/gu, '')}\n` : ''}${o.t === V ? 'vec3' : 'float'} ${name}(${args}) {\n${lines.join('\n')}${lines.length ? '\n' : ''}  return ${res};\n}`;
}

// ─────────────────────────────────────────────────────────────────────────── Text und JSON ──

const TNAME = { smooth: 'smoothstep', sel: 'select', vec: 'vec3' };
const fname = (op, lib) => (op >= LIB ? lib?.get(op)?.name || `b${op}` : TNAME[OPS[op].name] ?? OPS[op].name);

/** Lesbarer Quelltext: eine Zeile je Zwischenwert, der mehr als einmal gebraucht wird, dann die Ausgänge. parse() liest ihn zurück. */
export function toText(p, lib = null) {
  const { sig, nodes } = p, B = sig.B, N = B + nodes.length, uses = new Uint16Array(N), ex = new Array(N), live = new Uint8Array(N), lines = [];
  for (const o of p.outs) { uses[o]++; live[o] = 1; }
  for (let i = nodes.length - 1; i >= 0; i--) if (live[B + i] && nodes[i][0] > KV) for (let j = 1; j < nodes[i].length; j++) { uses[nodes[i][j]]++; live[nodes[i][j]] = 1; }
  sig.in.forEach((s, i) => { ex[i] = [s.n, 9]; });
  for (let i = 0; i < sig.mem; i++) ex[sig.in.length + i] = [`m${i}`, 9];
  let tn = 1;
  const w = (r, prec) => (ex[r][1] < prec ? `(${ex[r][0]})` : ex[r][0]);
  for (let i = 0; i < nodes.length; i++) {
    const q = nodes[i], op = q[0], r = B + i;
    if (!live[r]) continue;
    if (op === K) { ex[r] = [String(q[1]), q[1] < 0 ? 0 : 9]; continue; }
    if (op === KV) { ex[r] = [`vec3(${q[1]}, ${q[2]}, ${q[3]})`, 9]; continue; }
    let e, pr = 9;
    if (op === ADD) { e = `${w(q[1], 1)} + ${w(q[2], 2)}`; pr = 1; } else if (op === SUB) { e = `${w(q[1], 1)} - ${w(q[2], 2)}`; pr = 1; }
    else if (op === MUL) { e = `${w(q[1], 2)} * ${w(q[2], 3)}`; pr = 2; } else if (op === DIV) { e = `${w(q[1], 2)} / ${w(q[2], 3)}`; pr = 2; }
    else if (op === NEG) { e = `-${w(q[1], 9)}`; pr = 1; }
    else if (op >= X && op < LIB) e = `${w(q[1], 9)}.${OPS[op].name}`;
    else e = `${fname(op, lib)}(${q.slice(1).map((x) => ex[x][0]).join(', ')})`;
    if (uses[r] > 1 || e.length > 96) { const s = `t${tn++}`; lines.push(`${s} = ${e}`); ex[r] = [s, 9]; } else ex[r] = [e, pr];
  }
  p.outs.forEach((o, i) => {
    if (i < sig.out.length) lines.push(`${sig.out[i].n} = ${ex[o][0]}`);
    else if (o !== sig.in.length + i - sig.out.length) lines.push(`m${i - sig.out.length} = ${ex[o][0]}`);
  });
  return lines.join('\n');
}

const ALIAS = { saturate: 'sat', smoothstep: 'smooth', select: 'sel', vec3: 'vec', lerp: 'mix' };

/**
 * Liest die Textform. Wirft bei jedem Fehler – Unbekanntes wird nie geraten. Namen dienen nur zum Auflösen der Verweise;
 * im Programm stehen danach nur noch Zahlen.
 */
export function parse(text, sig, lib = null) {
  if (typeof text !== 'string' || text.length > 20000) throw new Error('Text fehlt oder ist zu lang');
  const src = text.replace(/\/\/[^\n]*/g, '').replace(/;/g, '\n'), re = /\s*(?:(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)|([A-Za-z_]\w*)|([-+*/(),.=?:<>]))/y;
  const names = new Map(), nodes = [], t = [], B = sig.B, konst = new Map(), byName = new Map();
  if (lib) for (const d of lib.values()) byName.set(d.name, d.id);
  sig.in.forEach((s, i) => { names.set(s.n, i); t[i] = s.t; });
  for (let i = 0; i < sig.mem; i++) { names.set(`m${i}`, sig.in.length + i); t[sig.in.length + i] = F; }
  const outs = new Array(sig.out.length + sig.mem).fill(-1);
  for (let i = 0; i < sig.mem; i++) outs[sig.out.length + i] = sig.in.length + i;
  const put = (q) => {
    if (nodes.length >= MAX_FLAT) throw new Error('zu lang');
    let r = F;
    if (q[0] === KV) r = V;
    else if (q[0] !== K) { r = resType(q[0], q.slice(1).map((x) => t[x]), lib); if (r < 0) throw new Error(`Arten passen nicht: ${fname(q[0], lib)}`); }
    nodes.push(q); t.push(r); return B + nodes.length - 1;
  };
  const k = (x) => { x = r6(x); if (!(Math.abs(x) <= LIMIT)) throw new Error('Zahl zu groß'); let r = konst.get(x); if (r === undefined) { r = put([K, x]); konst.set(x, r); } return r; };
  const kval = (r) => (r >= B && nodes[r - B][0] === K ? nodes[r - B][1] : NaN);
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const tok = []; re.lastIndex = 0;
    while (re.lastIndex < line.length) { const m = re.exec(line); if (!m) throw new Error(`Zeichen unbekannt: ${line.slice(0, 40)}`); tok.push(m[1] !== undefined ? { v: Number(m[1]) } : m[2] !== undefined ? { id: m[2] } : { s: m[3] }); }
    let i = 0, depth = 0;
    while (tok[i]?.id && ['let', 'const', 'float', 'vec3'].includes(tok[i].id) && tok[i + 1]?.id) i++;
    const target = tok[i]?.id;
    if (!target || tok[i + 1]?.s !== '=') throw new Error(`Erwartet: name = Ausdruck (${line.slice(0, 40)})`);
    i += 2;
    const is = (s) => tok[i]?.s === s, need = (s) => { if (!is(s)) throw new Error(`Erwartet: ${s}`); i++; };
    const expr = () => {
      if (++depth > 60) throw new Error('zu tief geschachtelt');
      let a = sum();
      if (is('<') || is('>')) { const s = tok[i++].s, b = sum(); a = put([SUB, s === '>' ? a : b, s === '>' ? b : a]); need('?'); const x = expr(); need(':'); const y = expr(); a = put([SEL, a, x, y]); }
      else if (is('?')) { i++; const x = expr(); need(':'); const y = expr(); a = put([SEL, a, x, y]); }
      depth--;
      return a;
    };
    const sum = () => { let a = prod(); while (is('+') || is('-')) { const s = tok[i++].s, b = prod(); a = put([s === '+' ? ADD : SUB, a, b]); } return a; };
    const prod = () => { let a = unary(); while (is('*') || is('/')) { const s = tok[i++].s, b = unary(); a = put([s === '*' ? MUL : DIV, a, b]); } return a; };
    const unary = () => {
      if (++depth > 60) throw new Error('zu tief geschachtelt');
      let a;
      if (is('-')) { i++; if (tok[i]?.v !== undefined && tok[i + 1]?.s !== '.') a = k(-tok[i++].v); else a = put([NEG, unary()]); } else if (is('+')) { i++; a = unary(); } else a = post();
      depth--;
      return a;
    };
    const post = () => { let a = atom(); while (is('.')) { i++; const c = 'xyz'.indexOf(tok[i++]?.id || '?'); if (c < 0) throw new Error('nur .x .y .z'); a = put([X + c, a]); } return a; };
    const atom = () => {
      const q = tok[i++];
      if (!q) throw new Error('Ausdruck unvollständig');
      if (q.v !== undefined) return k(q.v);
      if (q.s === '(') { const a = expr(); need(')'); return a; }
      if (!q.id) throw new Error(`Unerwartet: ${q.s}`);
      if (!is('(')) { const r = names.get(q.id); if (r === undefined) throw new Error(`Name unbekannt: ${q.id}`); return r; }
      i++;
      const args = [];
      if (!is(')')) { args.push(expr()); while (is(',')) { i++; args.push(expr()); } }
      need(')');
      if (byName.has(q.id)) { const id = byName.get(q.id), d = lib.get(id); if (args.length !== d.t.length) throw new Error(`Zahl der Argumente: ${q.id}`); return put([id, ...args]); }
      const nm = Object.hasOwn(ALIAS, q.id) ? ALIAS[q.id] : q.id, op = Object.hasOwn(OP, nm) ? OP[nm] : undefined;
      if (op === undefined || op <= KV) throw new Error(`Funktion unbekannt: ${q.id}`);
      if (args.length !== OPS[op].ar) throw new Error(`Zahl der Argumente: ${q.id}`);
      if (op === CLAMP && kval(args[1]) === 0 && kval(args[2]) === 1) return put([SAT, args[0]]);
      if (op === VEC && args.every((r) => kval(r) === kval(r))) return put([KV, ...args.map(kval)]);
      return put([op, ...args]);
    };
    const r = expr();
    if (i !== tok.length) throw new Error(`Unerwartetes Ende: ${line.slice(0, 60)}`);
    const oi = sig.out.findIndex((o) => o.n === target), mi = /^m\d+$/.test(target) ? Number(target.slice(1)) : -1;
    if (oi >= 0) { if (sig.out[oi].t === F && t[r] === V) throw new Error(`${target}: Zahl erwartet`); outs[oi] = r; }
    else if (mi >= 0) { if (mi >= sig.mem) throw new Error(`Speicherzelle ${target} gibt es nicht`); if (t[r] === V) throw new Error(`${target}: Zahl erwartet`); outs[sig.out.length + mi] = r; }
    else { if (names.has(target) && names.get(target) < B) throw new Error(`Eingang überschrieben: ${target}`); names.set(target, r); }
  }
  for (let i = 0; i < sig.out.length; i++) if (outs[i] < 0) throw new Error(`Ausgang fehlt: ${sig.out[i].n}`);
  return makeProg(sig, nodes, outs);
}

/** Knappes JSON: Schritte als Zahlenlisten. */
export const toJSON = (p) => ({ n: p.nodes, o: p.outs });
/** @returns {object|null} geprüftes Programm oder null – Fremdes wird nie halb übernommen */
export function fromJSON(j, sig, lib = null, maxNodes = MAX_NODES) {
  if (!j || !Array.isArray(j.n) || !Array.isArray(j.o)) return null;
  const p = makeProg(sig, j.n.slice(0, maxNodes + 1).map((q) => (Array.isArray(q) ? q.slice(0, 7).map((v, i) => (i && q[0] <= KV ? r6(v) : v)) : q)), j.o.slice(0, 64));
  return check(p, lib, maxNodes) ? null : p;
}

/** Befehle eines kanonischen Programms, wie eine Grafikeinheit sie zählt: a·b + c ist einer, Konstanten keiner. */
export function instructions(p) {
  const B = p.sig.B, uses = new Uint16Array(B + p.nodes.length); let n = 0;
  for (const q of p.nodes) if (q[0] > KV) for (let j = 1; j < q.length; j++) uses[q[j]]++;
  for (const o of p.outs) uses[o]++;
  for (const q of p.nodes) { if (q[0] <= KV || (q[0] >= VEC && q[0] < LIB)) continue; n++; if (q[0] === ADD || q[0] === SUB) for (let j = 1; j < 3; j++) { const m = q[j] - B; if (m >= 0 && p.nodes[m][0] === MUL && uses[q[j]] === 1) { n--; break; } } }
  return n;
}

/** Zahl der lebendigen Schritte – das Längenmaß der Bibliothek (Konstanten zählen halb). */
export function size(p) {
  const { sig, nodes } = p, B = sig.B, live = new Uint8Array(nodes.length);
  for (const r of p.outs) if (r >= B) live[r - B] = 1;
  let s = 0;
  for (let i = nodes.length - 1; i >= 0; i--) if (live[i]) { const q = nodes[i]; if (q[0] <= KV) { s += 0.5; continue; } s++; for (let j = 1; j < q.length; j++) if (q[j] >= B) live[q[j] - B] = 1; }
  return s;
}
