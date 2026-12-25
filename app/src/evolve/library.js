// Bibliothek: GENESIS baut sich seine eigenen Grundbausteine.
//
// In den Programmen, die sich bewährt haben, kehren Teilstücke wieder. Kommt ein Stück oft genug vor, wird es
// herausgelöst: Was überall gleich ist, bleibt darin; was sich unterscheidet, wird zum Parameter. Es bekommt einen Namen
// und ist von da an ein Befehl wie jeder andere – auch in weiteren Bausteinen. So wächst Komplexität in Stufen statt in
// Länge. (Der Gedanke stammt aus DreamCoder, Ellis u. a. 2021, und Stitch, Bowers u. a. 2023; diese Fassung sucht durch
// Vergleichen zufälliger Paare statt erschöpfend, damit sie auf einem Telefon läuft.)
//
// Maß ist die Beschreibungslänge in Bit: Bausteine und Programme zusammen müssen kürzer werden, sonst lohnt es nicht.
// Ein größerer Wortschatz macht jedes einzelne Wort teurer – deshalb wird Unbenutztes wieder vergessen.
//
// Bausteine mit einer Zahl w sind Schleifen: Der erste Parameter geht w-mal durch den Körper (spielwiese.js, dort entstehen sie).

import { OPS, OP, LIB, F, V, canon, tidy, r6 } from './lang.js';
import { SCHLEIFE, umlaufErlaubt } from '../umbau/grenzen.js';

const { k: K, kv: KV } = OP;
const MAX_ARGS = 4, MAX_BODY = 22, KBITS = 12;

const SYL = ['ba', 'be', 'da', 'do', 'fa', 'fe', 'fi', 'ga', 'go', 'ha', 'he', 'ka', 'ke', 'la', 'le', 'li', 'lo', 'lu', 'ma', 'me', 'mi', 'mo', 'na', 'ne', 'ni', 'no', 'nu', 'ra', 're', 'ri', 'ro', 'ru', 'sa', 'se', 'si', 'so', 'su', 'ta', 'te', 'ti', 'to', 'va', 've', 'vi', 'wa', 'wi', 'za', 'zi'];
const END = ['l', 'n', 'r', 's', 'm', '', '', 'x'];
/** Zufällige Silben ergeben manchmal echte Wörter: Marken, Schimpfwörter und Finsteres sollen nicht darunter sein */
const TABU = /natas|fifa|nokia|sanofi|milka|satan|nazi|nig[ae]|nega|hamas|taliba|kaka|lego|nike|sega|rolex|visa|nasa|semen|saliva|sadis|fekal|sidas|ebola|korona|gore|gestapo|titan[il]?c/;
export const nameOk = (s) => !TABU.test(String(s).toLowerCase());
/** Klangname aus einer Zahl: gleich bleibende, sprechbare Kunstwörter. */
export function makeName(seed, n = 3) {
  let x = seed >>> 0, s = '';
  for (let k = 0; k < 9; k++) { s = ''; for (let i = 0; i < n; i++) { x = Math.imul(x ^ (x >>> 13), 0x5bd1e995) + 0x3779 >>> 0; s += SYL[x % SYL.length]; } s += END[(x >>> 9) % END.length]; if (nameOk(s)) break; }
  return s;
}

export class Library {
  constructor() { this.defs = new Map(); this.next = LIB; this.version = 0; this.lost = 0; this._list = null; }

  get(id) { return this.defs.get(id); }
  values() { return this.defs.values(); }
  get size() { return this.defs.size; }
  /** Nach Gebrauch sortiert, Häufiges vorn. */
  get list() { return this._list || (this._list = [...this.defs.values()].filter((d) => !d.leih).sort((a, b) => b.uses - a.uses || a.id - b.id)); }
  touch() { this._list = this._sch = null; this.version++; }
  /** Eigene Funktionen mit Schleife, soweit bewährt */
  get schleifen() { return this._sch || (this._sch = [...this.defs.values()].filter((d) => d.w && !d.leih)); }
  /** So oft läuft der innerste Körper höchstens, wenn man id einmal ruft */
  umlaeufe(id, seen = 0) { const d = this.defs.get(id); if (!d || seen > 24) return 1; let m = 1; for (const q of d.nodes) if (q[0] >= LIB) m = Math.max(m, this.umlaeufe(q[0], seen + 1)); return m * (d.w || 1); }
  /** Nimmt eine neue Funktion nur zur Probe auf: noch ohne Namen und für andere unsichtbar. @returns {number} Nummer oder 0, wenn sie die Grenzen verletzt */
  leihe(d) { const id = this.next, x = { id, name: '', nodes: d.nodes, t: d.t, rt: d.rt, w: d.w, uses: 0, idle: 0, from: '', epoch: 0, leih: true }; if (d.t.length > MAX_ARGS || !validBody(x, this)) return 0; this.next++; this.defs.set(id, x); if (this.umlaeufe(id) > SCHLEIFE.gesamt) { this.zurueck(id); return 0; } return id; }
  /** Sie hat sich bewährt: Jetzt bekommt sie ihren Namen */
  behalte(id, from = '', epoch = 0) { const d = this.defs.get(id); if (!d?.leih) return null; delete d.leih; d.name = this._name(id); d.from = from; d.epoch = epoch; d.uses = 1; this.touch(); return d; }
  zurueck(id) { if (!this.defs.get(id)?.leih) return; this.defs.delete(id); if (id === this.next - 1) this.next--; }

  /** Stufe eines Bausteins: 1 aus Grundbefehlen, sonst eins über dem tiefsten, den er benutzt. */
  depth(id, seen = 0) { const d = this.defs.get(id); if (!d || seen > 24) return 0; let m = 0; for (const q of d.nodes) if (q[0] >= LIB) m = Math.max(m, this.depth(q[0], seen + 1)); return m + 1; }
  get maxDepth() { let m = 0; for (const d of this.defs.values()) m = Math.max(m, this.depth(d.id)); return m; }

  /** @param {object} d { nodes, t, rt, from, epoch } – Verweise 0…t.length−1 sind die Parameter, danach die eigenen Schritte */
  add(d) {
    const id = this.next++, name = this._name(id);
    this.defs.set(id, { id, name, nodes: d.nodes, t: d.t, rt: d.rt, w: d.w | 0, uses: d.uses || 0, idle: 0, from: d.from || '', epoch: d.epoch || 0 });
    this.touch();
    return id;
  }

  _name(id) { const taken = new Set([...this.defs.values()].map((x) => x.name)); let seed = id * 7919, name = makeName(seed); while (taken.has(name) || Object.hasOwn(OP, name) || name.length < 5) name = makeName(++seed); return name; }

  /** Beschreibungslänge eines (gefalteten) Programms oder Bausteins in Bit. */
  bits(nodes, B) {
    const w = Math.log2(OPS.length + this.defs.size);
    let b = 0;
    for (let i = 0; i < nodes.length; i++) { const q = nodes[i]; b += w + (q[0] === K ? KBITS : q[0] === KV ? 3 * KBITS : (q.length - 1) * Math.log2(B + i + 1)); }
    return b;
  }

  /** Gesamtlänge: alle Bausteine plus alle Programme. */
  total(progs) { let b = 0; for (const d of this.defs.values()) b += this.bits(d.nodes, d.t.length + (d.w ? 1 : 0)) + (d.w ? 3 : 0); for (const p of progs) b += this.bits(p.nodes, p.sig.B); return b; }

  /**
   * Eine Lernrunde über gelungene Programme. Sie werden dabei umgeschrieben (gleiche Bedeutung, kürzer).
   * @param {Array} progs gefaltete Programme
   * @returns {{ progs, added:number[], before:number, after:number }}
   */
  learn(rnd, progs, { epoch = 0, from = '', rounds = 4, pairs = 2600, maxSize = 96 } = {}) {
    progs = progs.map((p) => tidy(p, this) || p);
    const before = this.total(progs), added = [];
    for (let k = 0; k < rounds && this.defs.size < maxSize; k++) {
      const best = this._search(rnd, progs, pairs);
      if (!best) break;
      const key = JSON.stringify([best.t, best.nodes]), twin = [...this.defs.values()].find((d) => !d.w && JSON.stringify([d.t, d.nodes]) === key);
      const id = twin ? twin.id : this.add({ ...best, from, epoch }), next = [];
      let hits = 0;
      for (const p of progs) { const r = rewrite(p, this.defs.get(id), id, this); hits += r.hits; next.push(r.p); }
      const now = this.total(next);
      if (hits < 1 || now > this.total(progs) + 1) { if (!twin) { this.defs.delete(id); this.next--; this.touch(); } break; }   // Versprechen nicht gehalten
      this.defs.get(id).uses += hits;
      progs = next; this.touch(); if (!twin) added.push(id);
    }
    return { progs, added, before, after: this.total(progs) };
  }

  /** Sucht das Teilstück, das am meisten Bit spart: zwei zufällige Stellen mit gleichem Befehl vergleichen, Unterschiede werden Parameter. */
  _search(rnd, progs, pairs) {
    const sites = new Map(), all = [];
    progs.forEach((p, pi) => { const uses = useCount(p); p.nodes.forEach((q, i) => { if (q[0] <= KV) return; const s = { p, pi, i, uses }; if (!sites.has(q[0])) sites.set(q[0], []); sites.get(q[0]).push(s); all.push(s); }); });
    if (all.length < 8) return null;
    const seen = new Set();
    let best = null, bestU = 6;
    for (let k = 0; k < pairs; k++) {
      const a = all[Math.floor(rnd() * all.length)], peers = sites.get(a.p.nodes[a.i][0]), b = peers[Math.floor(rnd() * peers.length)];
      if (a === b || (a.p === b.p && a.i === b.i)) continue;
      const pat = generalize(a, b);
      if (!pat || pat.n < 2) continue;
      const key = JSON.stringify(pat.tree);
      if (seen.has(key)) continue;
      seen.add(key);
      const body = compileBody(pat, this);
      if (!body) continue;
      // Ersparnis: je Fundstelle die ersetzten Schritte minus der Aufruf, einmal die Beschreibung des Bausteins
      const cost = this.bits(body.nodes, body.t.length) + 6;
      let save = 0; const where = new Set();
      let calls = 0;
      for (const s of peers) { const g = match(pat.tree, s.p, s.i, s.uses, typesOf(s.p, this), body.t).gain; if (g > 0) { save += g; calls++; where.add(s.pi); } }
      const w = Math.log2(OPS.length + this.defs.size + 1), call = w + body.t.length * 5.4, u = save * (w + 8.5) - calls * call - cost;
      if (where.size >= 3 && u > bestU) { bestU = u; best = body; }
    }
    return best;
  }

  /** Zählt, wer noch gebraucht wird; vergisst, was mehrere Runden lang niemand benutzt hat. @returns {string[]} Namen der vergessenen */
  forget(progs, patience = 3) {
    for (const d of this.defs.values()) d.uses = 0;
    for (const p of progs) for (const q of p.nodes) if (q[0] >= LIB) { const d = this.defs.get(q[0]); if (d) d.uses++; }
    for (const d of this.defs.values()) for (const q of d.nodes) if (q[0] >= LIB) { const e = this.defs.get(q[0]); if (e) e.uses++; }
    const gone = [];
    for (const d of [...this.defs.values()].reverse()) {
      d.idle = d.uses ? 0 : d.idle + 1;
      if (d.idle >= patience) { this.defs.delete(d.id); gone.push(d.name); this.lost++; }
    }
    this.touch();
    return gone;
  }

  toJSON() { return { next: this.next, lost: this.lost, defs: [...this.defs.values()].filter((d) => !d.leih).map((d) => ({ i: d.id, n: d.name, q: d.nodes, t: d.t, r: d.rt, u: d.uses, f: d.from, e: d.epoch, ...(d.w ? { w: d.w, g: [Math.round(d.mal || 0), Math.round(d.gut || 0)] } : {}) })) }; }

  /** Liest eine Bibliothek; jeder Baustein wird geprüft, ein ungültiger (und was auf ihm baut) entfällt. */
  static fromJSON(j) {
    const L = new Library();
    if (!j || !Array.isArray(j.defs)) return L;
    for (const d of j.defs.slice(0, 2000).sort((a, b) => a?.i - b?.i)) {
      if (!d || !Number.isInteger(d.i) || d.i < LIB || d.i > 1e6 || L.defs.has(d.i) || !/^[a-z]{4,12}$/.test(d.n) || Object.hasOwn(OP, d.n)) continue;
      if (!Array.isArray(d.t) || !d.t.length || d.t.length > MAX_ARGS || d.t.some((x) => x !== F && x !== V)) continue;
      const def = { id: d.i, name: d.n, nodes: d.q, t: d.t, rt: d.r === V ? V : F, uses: Number(d.u) | 0, idle: 0, from: String(d.f || '').replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 24), epoch: Number(d.e) | 0, w: 0 };
      if (d.w !== undefined) { if (!umlaufErlaubt(d.w)) continue; def.w = d.w; def.mal = Math.max(0, Number(d.g?.[0]) | 0); def.gut = Math.min(def.mal, Math.max(0, Number(d.g?.[1]) | 0)); }
      if (!validBody(def, L)) continue;
      L.defs.set(def.id, def); if (def.w && L.umlaeufe(def.id) > SCHLEIFE.gesamt) { L.defs.delete(def.id); continue; }
      L.next = Math.max(L.next, def.id + 1);
    }
    if (Number.isInteger(j.next) && j.next > L.next && j.next < 1e6) L.next = j.next;
    L.lost = Number(j.lost) | 0;
    return L;
  }
}

function validBody(d, lib) {
  if (!Array.isArray(d.nodes) || !d.nodes.length || d.nodes.length > MAX_BODY * 2) return false;
  if (d.w && (d.t[0] !== d.rt || !umlaufErlaubt(d.w) || d.nodes.length > SCHLEIFE.koerper)) return false;  // eine Schleife gibt zurück, was sie als Zustand bekam
  const t = d.w ? [...d.t, F] : d.t.slice(), sig = { B: t.length };
  for (let i = 0; i < d.nodes.length; i++) {
    const q = d.nodes[i];
    if (!Array.isArray(q) || q.length > 6 || q.some((v) => typeof v !== 'number' || !Number.isFinite(v)) || !Number.isInteger(q[0]) || q[0] < 0) return false;
    if (q[0] === K) { if (q.length !== 2 || Math.abs(q[1]) > 1e12) return false; q[1] = r6(q[1]); t.push(F); continue; }
    if (q[0] === KV) { if (q.length !== 4) return false; for (let j = 1; j < 4; j++) q[j] = r6(q[j]); t.push(V); continue; }
    if (q[0] >= LIB && (q[0] >= d.id || !lib.get(q[0]))) return false;                 // nur ältere Bausteine: keine Kreise
    for (let j = 1; j < q.length; j++) if (!Number.isInteger(q[j]) || q[j] < 0 || q[j] >= sig.B + i) return false;
    const r = libType(q, t, lib);
    if (r < 0) return false;
    t.push(r);
  }
  return t[t.length - 1] === d.rt;
}

function libType(q, t, lib) {
  if (q[0] >= LIB) { const d = lib.get(q[0]); if (!d || d.t.length !== q.length - 1) return -1; for (let j = 1; j < q.length; j++) if (t[q[j]] !== d.t[j - 1]) return -1; return d.rt; }
  const o = OPS[q[0]];
  if (!o || o.ar !== q.length - 1) return -1;
  let r = F;
  for (let j = 1; j < q.length; j++) { const a = o.args[j - 1], x = t[q[j]]; if ((a === 'f' && x !== F) || (a === 'v' && x !== V)) return -1; if (a === 'a' && x === V) r = V; }
  return o.res === 'v' ? V : o.res === 'f' ? F : r;
}

function useCount(p) {
  const u = new Uint16Array(p.nodes.length), B = p.sig.B;
  for (const q of p.nodes) if (q[0] > KV) for (let j = 1; j < q.length; j++) if (q[j] >= B) u[q[j] - B]++;
  for (const r of p.outs) if (r >= B) u[r - B]++;
  return u;
}

/** Kleinste gemeinsame Verallgemeinerung zweier Stellen: Baum aus Schritten; wo sie sich unterscheiden, eine Lücke (Parameter). */
function generalize(a, b) {
  const holes = new Map(), kinds = [];
  let n = 0, ok = true;
  const hole = (ra, rb) => {
    const key = ra * 100003 + rb;
    let h = holes.get(key);
    if (h === undefined) { h = holes.size; holes.set(key, h); kinds.push([ra, rb]); }
    return { h };
  };
  const walk = (ra, rb, depth) => {
    const qa = a.p.nodes[ra - a.p.sig.B], qb = b.p.nodes[rb - b.p.sig.B];
    if (!qa || !qb || ra < a.p.sig.B || rb < b.p.sig.B || qa[0] !== qb[0] || qa.length !== qb.length || depth > 7 || n > MAX_BODY) return hole(ra, rb);
    if (qa[0] <= KV) { for (let j = 1; j < qa.length; j++) if (qa[j] !== qb[j]) return hole(ra, rb); n += 0.5; return { q: qa }; }
    n++;
    return { op: qa[0], a: qa.slice(1).map((r, j) => walk(r, qb[j + 1], depth + 1)) };
  };
  const tree = walk(a.p.sig.B + a.i, b.p.sig.B + b.i, 0);
  if (holes.size > MAX_ARGS || holes.size < 1 || tree.h !== undefined) ok = false;
  if (!ok) return null;
  return { tree, n, args: holes.size, at: kinds, src: a };
}

/** Macht aus dem Baum eine Schrittliste mit Parametern vorn. Die Arten der Parameter ergeben sich aus der Fundstelle. */
function compileBody(pat, lib) {
  const t = new Array(pat.args).fill(F), nodes = [], memo = new Map(), ty = [];
  const st = typesOf(pat.src.p, lib);
  pat.at.forEach(([ra], i) => { t[i] = st[ra]; });
  const go = (x) => {
    if (x.h !== undefined) return x.h;
    const key = JSON.stringify(x);
    if (memo.has(key)) return memo.get(key);
    const q = x.q ? x.q.slice() : [x.op, ...x.a.map(go)];
    nodes.push(q); ty.push(0);
    const r = pat.args + nodes.length - 1;
    memo.set(key, r);
    return r;
  };
  const root = go(pat.tree);
  if (root !== pat.args + nodes.length - 1) return null;
  return { nodes, t, rt: st[pat.src.p.sig.B + pat.src.i] };
}

const typeCache = new WeakMap();
function typesOf(p, lib) {
  let t = typeCache.get(p.nodes);
  if (t) return t;
  t = []; typeCache.set(p.nodes, t);
  const B = p.sig.B;
  for (let i = 0; i < B; i++) t[i] = i < p.sig.in.length ? p.sig.in[i].t : F;
  for (const q of p.nodes) t.push(q[0] === K ? F : q[0] === KV ? V : libType(q, t, lib));
  return t;
}

const NO = { gain: 0, holes: null };
/** Passt der Baum auf Stelle i? gain: Schritte, die dort wegfielen (0: passt nicht), holes: Werte für die Parameter. */
function match(tree, p, i, uses, ty, want) {
  const B = p.sig.B, holes = [];
  let gain = 0;
  const go = (x, r, top) => {
    if (x.h !== undefined) { if (holes[x.h] === undefined) { if (ty[r] !== want[x.h]) return false; holes[x.h] = r; return true; } return holes[x.h] === r; }
    const q = r >= B ? p.nodes[r - B] : null;
    if (!q) return false;
    if (x.q) { if (q[0] !== x.q[0]) return false; for (let j = 1; j < q.length; j++) if (q[j] !== x.q[j]) return false; gain += 0.5; return true; }
    if (q[0] !== x.op || q.length !== x.a.length + 1) return false;
    if (top || uses[r - B] === 1) gain++;                                                // innen mitbenutzte Schritte bleiben stehen
    for (let j = 0; j < x.a.length; j++) if (!go(x.a[j], q[j + 1], false)) return false;
    return true;
  };
  return go(tree, B + i, true) ? { gain, holes } : NO;
}

/** Ersetzt im Programm alle Fundstellen des Bausteins durch einen Aufruf. */
function rewrite(p, def, id, lib) {
  const tree = bodyTree(def), uses = useCount(p), ty = typesOf(p, lib), nodes = p.nodes.map((q) => q.slice());
  let hits = 0;
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (nodes[i][0] !== tree.op) continue;
    const m = match(tree, p, i, uses, ty, def.t);
    if (!m.holes) continue;
    nodes[i] = [id, ...m.holes];
    hits++;
  }
  if (!hits) return { p, hits: 0 };
  const q = tidy({ sig: p.sig, nodes, outs: p.outs.slice() }, lib);
  return q ? { p: q, hits } : { p, hits: 0 };
}

function bodyTree(def) {
  const m = def.t.length, go = (r) => { if (r < m) return { h: r }; const q = def.nodes[r - m]; return q[0] <= KV ? { q } : { op: q[0], a: q.slice(1).map(go) }; };
  return go(m + def.nodes.length - 1);
}

/** Kennzahlen eines Programms: Schritte gefaltet, aufgefaltet, Stufe der Bibliothek darin. */
export function complexity(p, lib) {
  const f = tidy(p, lib) || p, flat = canon(p, lib);
  let depth = 0;
  for (const q of f.nodes) if (q[0] >= LIB) depth = Math.max(depth, lib.depth(q[0]));
  return { folded: f.nodes.length, flat: flat ? flat.nodes.length : 0, depth };
}
