// Vererbung: wie aus einem Programm ein Kind wird.
//
// Was hier steht, sind nur die Handgriffe – Zahl verstellen, Befehl tauschen, Leitung umstecken, einbauen, ausbauen,
// mit einem anderen Programm kreuzen, Baustein der Bibliothek einsetzen. Welcher Handgriff an welcher Stelle wie kräftig
// geschieht, entscheidet ein Programm in derselben Sprache: der Mutator. Jedes Lebewesen trägt seinen eigenen im Erbgut
// und erzeugt damit seine Kinder – auch dessen Mutator (autokonstruktive Evolution nach Lee Spector). So kann sich die
// Art zu suchen selbst entwickeln.
//
// Toter Code bleibt absichtlich im Erbgut liegen: Er kostet nichts, darf sich frei verändern (neutrale Drift) und wird
// manchmal durch Umstecken wieder lebendig.

import { OPS, OP, LIB, F, V, MAX_NODES, makeSig, parse, canon, types, resType, r6, Machine, assemble } from './lang.js';

const { k: K, kv: KV } = OP;

/** Was ein Mutator je Stelle sieht und bestimmt. Alle Werte 0…1, damit kein Mutator aus seinem Rahmen kann. */
export const MUTATOR = makeSig({
  name: 'mutator',
  in: [
    { n: 'lage', lo: 0, hi: 1 },     // Stelle im Programm: vorn 0, hinten 1
    { n: 'nutz', lo: 0, hi: 1 },     // wie oft ihr Wert gebraucht wird (0: toter Code)
    { n: 'zahl', lo: 0, hi: 1 },     // 1: Konstante
    { n: 'bau', lo: 0, hi: 1 },      // 1: Baustein der Bibliothek
    { n: 'voll', lo: 0, hi: 1 },     // Länge gemessen an der Grenze
    { n: 'stau', lo: 0, hi: 1 },     // wie lange nichts Besseres kam
    { n: 'erfolg', lo: 0, hi: 1 },   // Anteil gelungener Kinder in dieser Linie
    { n: 'zufall', lo: 0, hi: 1 },   // Würfelwurf je Stelle
    { n: 'laune', lo: 0, hi: 1 },    // Würfelwurf je Kind
    { n: 'runde', lo: 0, hi: 1 },    // der wievielte Handgriff an diesem Kind
  ],
  out: ['ort', 'wert', 'befehl', 'leitung', 'einbau', 'ausbau', 'kreuz', 'stein', 'kraft', 'mehr'].map((n) => ({ n, lo: 0, hi: 1 })),
});

/** Der Mutator, mit dem alles beginnt – so, wie man ihn von Hand schreiben würde (übliche Raten der linearen genetischen Programmierung). */
export const MUTATOR_SEED = `
ort = nutz > 0.01 ? 1 : 0.12
wert = 0.15 + 0.75 * zahl
befehl = 0.16
leitung = 0.22
einbau = 0.2 * (1 - voll)
ausbau = 0.1 + 0.15 * voll
kreuz = 0.14
stein = 0.08
kraft = 0.12 + 0.5 * laune * laune
mehr = 0.42`;

const TYPES = ['wert', 'befehl', 'leitung', 'einbau', 'ausbau', 'kreuz', 'stein'];
const SITES = 5, MAX_EDITS = 7;
const I = new Float64Array(10), O = new Float64Array(10), W = new Float64Array(TYPES.length * SITES), KR = new Float64Array(SITES), MO = new Float64Array(SITES), SI = new Int32Array(SITES);
const vm = new Machine();
/** Zustand des letzten Aufrufs: welche Handgriffe es waren – für Verhalten und Statistik. */
export const last = { edits: 0, kinds: new Uint8Array(TYPES.length) };

const rounded = (x) => (Math.abs(x) > 1e6 ? Math.sign(x) * 1e6 : r6(Number(x.toPrecision(3))));
export function gauss(rnd) { return Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.283185307 * rnd()); }

// Befehle nach Stelligkeit, für Tausch und Einbau. Teures und Seltenes kommt mit, aber nicht öfter als das Einfache.
const BY_AR = [[], [], [], []];
OPS.forEach((o, i) => { if (i > KV) for (let n = 0; n < (['add', 'mul', 'sub', 'mix', 'smooth', 'sin'].includes(o.name) ? 3 : 1); n++) BY_AR[o.ar].push(i); });
const VEC_OPS = new Set([OP.dot, OP.vec, OP.x, OP.y, OP.z]);
const hasVec = (sig) => sig.in.some((s) => s.t === V) || sig.out.some((s) => s.t === V);

const pick = (rnd, n) => Math.min(n - 1, Math.floor(rnd() * n));

/** Ein früherer Wert der gewünschten Art (vor Schritt i), oder −1. */
function earlier(rnd, t, end, want) {
  for (let k = 0; k < 12; k++) { const r = pick(rnd, end); if (t[r] === want) return r; }
  for (let r = 0; r < end; r++) if (t[r] === want) return r;
  return -1;
}

/** Fügt Schritte vor Position pos ein; list verweist mit fertigen Nummern (B + pos + eigener Index). */
function insert(p, pos, list) {
  const n = list.length, from = p.sig.B + pos;
  for (let i = pos; i < p.nodes.length; i++) { const q = p.nodes[i]; if (q[0] > KV) for (let j = 1; j < q.length; j++) if (q[j] >= from) q[j] += n; }
  for (let i = 0; i < p.outs.length; i++) if (p.outs[i] >= from) p.outs[i] += n;
  p.nodes.splice(pos, 0, ...list);
}

/** Lässt Verbraucher von `from` ab Schritt `after` auf `to` zeigen – alle oder einen zufälligen. */
function redirect(rnd, p, from, to, after, all) {
  const at = [];
  for (let i = after; i < p.nodes.length; i++) { const q = p.nodes[i]; if (q[0] > KV) for (let j = 1; j < q.length; j++) if (q[j] === from) at.push(q, j); }
  for (let i = 0; i < p.outs.length; i++) if (p.outs[i] === from) at.push(p.outs, i);
  if (!at.length) return false;
  if (all) for (let i = 0; i < at.length; i += 2) at[i][at[i + 1]] = to;
  else { const i = pick(rnd, at.length / 2) * 2; at[i][at[i + 1]] = to; }
  return true;
}

/** Wirft toten Code weg (wenn das Erbgut voll ist). */
export function prune(p) {
  const { sig, nodes } = p, B = sig.B, live = new Uint8Array(nodes.length), to = new Int32Array(B + nodes.length), out = [];
  for (const r of p.outs) if (r >= B) live[r - B] = 1;
  for (let i = nodes.length - 1; i >= 0; i--) if (live[i] && nodes[i][0] > KV) for (let j = 1; j < nodes[i].length; j++) if (nodes[i][j] >= B) live[nodes[i][j] - B] = 1;
  for (let i = 0; i < B; i++) to[i] = i;
  nodes.forEach((q, i) => { if (live[i]) { to[B + i] = B + out.length; out.push(q[0] <= KV ? q : q.map((v, j) => (j ? to[v] : v))); } });
  p.nodes = out; p.outs = p.outs.map((r) => to[r]);
  return p;
}

function newConst(rnd, want) {
  const one = () => rounded(rnd() < 0.5 ? rnd() * 2 - 0.5 : gauss(rnd) * 10 ** (rnd() * 1.6 - 0.6));
  return want === V ? [KV, one(), one(), one()] : [K, one()];
}

function tweak(rnd, x, s) {
  const u = rnd();
  if (u < 0.06) return rounded(-x);
  if (u < 0.12) return rounded(gauss(rnd) * 10 ** (rnd() * 1.6 - 0.6));
  return rounded(x * Math.exp(gauss(rnd) * s) + gauss(rnd) * s * 0.12);
}

// ── Die Handgriffe. Jeder gibt true zurück, wenn sich etwas geändert hat. i: Stelle (Schritt), t: Arten aller Werte
const EDIT = {
  wert(rnd, p, t, i, s) {
    let q = p.nodes[i];
    if (q[0] > KV) {                                      // keine Konstante: eine ihrer Zahlen, sonst irgendeine
      const c = [];
      for (let j = 1; j < q.length; j++) { const a = p.nodes[q[j] - p.sig.B]; if (a && a[0] <= KV) c.push(a); }
      if (!c.length) for (const a of p.nodes) if (a[0] <= KV) c.push(a);
      if (!c.length) return false;
      q = c[pick(rnd, c.length)];
    }
    if (q[0] === K) q[1] = tweak(rnd, q[1], s);
    else if (rnd() < 0.4) for (let j = 1; j < 4; j++) q[j] = tweak(rnd, q[j], s * 0.6);
    else { const j = 1 + pick(rnd, 3); q[j] = tweak(rnd, q[j], s); }
    return true;
  },
  befehl(rnd, p, t, i, s, ctx) {
    const q = p.nodes[i], B = p.sig.B;
    if (q[0] <= KV) return EDIT.wert(rnd, p, t, i, s);
    const ar = q.length - 1, at = q.slice(1).map((r) => t[r]), want = t[B + i], vec = hasVec(p.sig);
    for (let k = 0; k < 10; k++) {
      const libs = ctx.libList;
      const op = libs?.length && rnd() < 0.25 ? libs[pick(rnd, libs.length)].id : BY_AR[ar]?.length ? BY_AR[ar][pick(rnd, BY_AR[ar].length)] : -1;
      if (op < 0 || op === q[0] || (!vec && VEC_OPS.has(op)) || resType(op, at, ctx.lib) !== want) continue;
      q[0] = op;
      if (ar === 2 && rnd() < 0.2) { const x = q[1]; q[1] = q[2]; q[2] = x; if (resType(op, [t[q[1]], t[q[2]]], ctx.lib) !== want) { q[2] = q[1]; q[1] = x; } }
      return true;
    }
    return false;
  },
  leitung(rnd, p, t, i) {
    const B = p.sig.B;
    if (rnd() < 0.12) { const o = pick(rnd, p.outs.length), want = p.sig.out[o]?.t ?? F, r = earlier(rnd, t, B + p.nodes.length, want); if (r < 0) return false; p.outs[o] = r; return true; }
    const q = p.nodes[i];
    if (q[0] <= KV) return false;
    const j = 1 + pick(rnd, q.length - 1), r = earlier(rnd, t, B + i, t[q[j]]);
    if (r < 0 || r === q[j]) return false;
    q[j] = r;
    return true;
  },
  einbau(rnd, p, t, i, s, ctx) {
    const B = p.sig.B, site = rnd() < 0.15 ? pick(rnd, B) : B + i, want = t[site], pos = Math.max(0, site - B + 1), vec = hasVec(p.sig);
    for (let k = 0; k < 10; k++) {
      const ar = 1 + pick(rnd, 3), op = BY_AR[ar][pick(rnd, BY_AR[ar].length)];
      if (!vec && VEC_OPS.has(op)) continue;
      const o = OPS[op], me = pick(rnd, ar), list = [], args = [];
      for (let j = 0; j < ar; j++) {
        if (j === me) { args.push(site); continue; }
        const need = o.args[j] === 'v' ? V : o.args[j] === 'f' ? F : rnd() < 0.8 ? F : want;
        if (rnd() < 0.55) { list.push(newConst(rnd, need)); args.push(B + pos + list.length - 1); } else { const r = earlier(rnd, t, B + pos, need); if (r < 0) break; args.push(r); }
      }
      if (args.length < ar) continue;
      const at = args.map((r) => (r >= B + pos ? (list[r - B - pos][0] === KV ? V : F) : t[r]));
      if (resType(op, at, ctx.lib) !== want) continue;
      list.push([op, ...args]);
      insert(p, pos, list);
      return redirect(rnd, p, site, B + pos + list.length - 1, pos + list.length, rnd() < 0.5);
    }
    return false;
  },
  ausbau(rnd, p, t, i) {
    const B = p.sig.B, q = p.nodes[i], c = [];
    if (q[0] > KV) for (let j = 1; j < q.length; j++) if (t[q[j]] === t[B + i]) c.push(q[j]);
    if (!c.length) { const r = earlier(rnd, t, B + i, t[B + i]); if (r < 0) return false; c.push(r); }
    return redirect(rnd, p, B + i, c[pick(rnd, c.length)], i + 1, true);
  },
  kreuz(rnd, p, t, i, s, ctx) {
    // Teilstück aus dem Partner (oder, ohne Partner, aus sich selbst): seine Vorfahren kommen mit, bis die Grenze erreicht ist
    const m = ctx.mate || p, B = p.sig.B, mt = m === p ? t : types(m, ctx.lib), want = t[B + i];
    if (!mt || !m.nodes.length) return false;
    let root = -1;
    for (let k = 0; k < 14; k++) { const j = pick(rnd, m.nodes.length); if (mt[B + j] === want && m.nodes[j][0] > KV) { root = j; break; } }
    if (root < 0) return false;
    const limit = 3 + pick(rnd, 6 + Math.round(26 * s)), take = new Set([root]), todo = [root];
    while (todo.length && take.size < limit) { const q = m.nodes[todo.shift()]; if (q[0] > KV) for (let j = 1; j < q.length; j++) { const a = q[j] - B; if (a >= 0 && !take.has(a) && take.size < limit) { take.add(a); todo.push(a); } } }
    const order = [...take].sort((a, b) => a - b), list = [], to = new Map(), pos = i + 1;
    for (const a of order) {
      const q = m.nodes[a];
      const node = q[0] <= KV ? q.slice() : q.map((r, j) => {
        if (!j) return r;
        if (r < B) return r;
        const x = to.get(r - B); if (x !== undefined) return x;
        const e = earlier(rnd, t, B + pos, mt[r]); return e < 0 ? -1 : e;      // abgeschnitten: hier anschließen
      });
      if (node[0] > KV && node.includes(-1, 1)) { const need = mt[node.indexOf(-1, 1) >= 0 ? q[node.indexOf(-1, 1)] : 0]; list.push(newConst(rnd, need)); const cr = B + pos + list.length - 1; for (let j = 1; j < node.length; j++) if (node[j] === -1) node[j] = cr; }
      list.push(node); to.set(a, B + pos + list.length - 1);
    }
    const r = to.get(root);
    insert(p, pos, list);
    return redirect(rnd, p, B + i, r, pos + list.length, true);
  },
  stein(rnd, p, t, i, s, ctx) {
    const libs = ctx.libList;
    if (!libs?.length) return EDIT.kreuz(rnd, p, t, i, s, ctx);
    const B = p.sig.B, want = t[B + i], pos = i + 1;
    for (let k = 0; k < 8; k++) {
      const d = libs[Math.min(pick(rnd, libs.length), pick(rnd, libs.length))];    // vorn stehen die gebrauchten: die kommen öfter
      if (d.rt !== want) continue;
      const list = [], args = [], me = d.t.indexOf(want) >= 0 ? pick(rnd, d.t.length) : -1;
      let ok = true;
      d.t.forEach((need, j) => {
        if (j === me && need === want) { args.push(B + i); return; }
        if (rnd() < 0.4) { list.push(newConst(rnd, need)); args.push(B + pos + list.length - 1); } else { const r = earlier(rnd, t, B + pos, need); if (r < 0) ok = false; args.push(r); }
      });
      if (!ok) continue;
      list.push([d.id, ...args]);
      insert(p, pos, list);
      return redirect(rnd, p, B + i, B + pos + list.length - 1, pos + list.length, rnd() < 0.6);
    }
    return false;
  },
};

const copy = (p) => ({ sig: p.sig, nodes: p.nodes.map((q) => q.slice()), outs: p.outs.slice() });
/**
 * Paarung nach Eigenschaften: Das Kind gleicht der Mutter, nimmt aber einige Ausgänge – ganze Eigenschaften wie Blattform,
 * Farbe oder Neigung – vom Vater oder mischt beide, auch über einen von ihnen hinaus.
 * @param {object} o { anteil: wie viele Eigenschaften, misch: wie oft gemischt statt übernommen, max }
 */
export function pair(rnd, a, b, { anteil = 0.3, misch = 0.4, max = MAX_NODES } = {}) {
  const p = copy(a), B = a.sig.B, n = p.nodes.length, off = (r) => (r < B ? r : r + n), sure = pick(rnd, p.outs.length);
  for (const q of b.nodes) p.nodes.push(q[0] <= KV ? q.slice() : q.map((v, j) => (j ? off(v) : v)));
  for (let j = 0; j < p.outs.length; j++) {
    if (j !== sure && rnd() >= anteil) continue; const r = off(b.outs[j]);
    if (rnd() < misch) { p.nodes.push([K, rounded(Math.max(-0.7, Math.min(1.7, 0.5 + gauss(rnd) * 0.55)))]); p.nodes.push([OP.mix, p.outs[j], r, B + p.nodes.length - 1]); p.outs[j] = B + p.nodes.length - 1; } else p.outs[j] = r;
  }
  prune(p); return p.nodes.length > max ? copy(a) : p;
}
/** Zug an Eigenschaften: ein paar Ausgänge auf einen neuen Wert setzen, verschieben, strecken oder von einem Eingang abhängig machen. */
export function pull(rnd, a, { weit = 0.5, max = MAX_NODES } = {}) {
  const p = copy(a), { sig } = a, B = sig.B, at = (q) => { p.nodes.push(q); return B + p.nodes.length - 1; };
  for (let e = 0; e < 4; e++) {
    const j = pick(rnd, sig.out.length), o = sig.out[j], w = Math.min(4, o.hi - o.lo), lo = Math.max(-2, o.lo), x = rnd(), v = o.t === V, c = (f) => at(v ? [KV, rounded(f()), rounded(f()), rounded(f())] : [K, rounded(f())]);
    if (x < 0.34) p.outs[j] = c(() => lo + w * rnd());
    else if (x < 0.62) p.outs[j] = at([OP.add, p.outs[j], c(() => gauss(rnd) * 0.6 * weit * w)]);
    else if (x < 0.8) p.outs[j] = at([OP.mul, p.outs[j], c(() => Math.exp(gauss(rnd) * 1.4 * weit))]);
    else { const i = pick(rnd, sig.in.length), q = sig.in[i], r = Math.max(1e-3, Math.min(30, q.hi) - Math.max(-30, q.lo)); if (q.t === V && !v) continue; p.outs[j] = at([OP.add, p.outs[j], at([OP.mul, i, c(() => (gauss(rnd) * 1.2 * weit * w) / r)])]); }
    if (rnd() < 0.5) break;
  }
  if (p.nodes.length > max) prune(p); return p.nodes.length > max ? copy(a) : p;
}

/**
 * Ein Kind von `parent`, erzeugt vom Mutatorprogramm `mut` (kanonisch).
 * @param {object} ctx { mate, lib, libList (nach Gebrauch sortiert), stau 0…1, erfolg 0…1, max }
 * @returns {object} neues Erbgut (nie dasselbe Objekt); immer wohlgeformt
 */
export function breed(rnd, parent, mut, ctx = {}) {
  const max = ctx.max || MAX_NODES;
  const p = { sig: parent.sig, nodes: parent.nodes.map((q) => q.slice()), outs: parent.outs.slice() }, B = p.sig.B;
  if (!mut.asm) assemble(mut);
  vm.load(mut);
  last.edits = 0; last.kinds.fill(0);
  I[5] = ctx.stau || 0; I[6] = ctx.erfolg || 0; I[8] = rnd();
  for (let e = 0; e < MAX_EDITS; e++) {
    if (!p.nodes.length) p.nodes.push(newConst(rnd, F));
    let t = types(p, ctx.lib), n = p.nodes.length, sum = 0;
    const uses = new Uint8Array(n);
    for (const q of p.nodes) if (q[0] > KV) for (let j = 1; j < q.length; j++) if (q[j] >= B) uses[q[j] - B]++;
    for (const r of p.outs) if (r >= B) uses[r - B]++;
    I[4] = Math.min(1, n / max); I[9] = e / MAX_EDITS;
    for (let s = 0; s < SITES; s++) {
      const i = SI[s] = pick(rnd, n), q = p.nodes[i];
      I[0] = i / n; I[1] = Math.min(1, uses[i] / 4); I[2] = q[0] <= KV ? 1 : 0; I[3] = q[0] >= LIB ? 1 : 0; I[7] = rnd();
      vm.run(I, O, O);                                                     // O doppelt: der Mutator hat keinen Speicher
      const ort = O[0] + 1e-3;
      for (let k = 0; k < TYPES.length; k++) sum += W[s * TYPES.length + k] = ort * (O[1 + k] + 1e-4);
      KR[s] = O[8]; MO[s] = O[9];
    }
    let x = rnd() * sum, c = 0;
    while (c < W.length - 1 && (x -= W[c]) > 0) c++;
    const s = Math.floor(c / TYPES.length), kind = c % TYPES.length;
    if (EDIT[TYPES[kind]](rnd, p, t, SI[s], 0.02 + KR[s] * 1.1, ctx)) { last.edits++; last.kinds[kind]++; }
    if (p.nodes.length > max) { prune(p); if (p.nodes.length > max) { p.nodes = parent.nodes.map((q) => q.slice()); p.outs = parent.outs.slice(); } }
    if (last.edits && rnd() >= MO[s] * 0.92) break;
  }
  return p;
}

/** Urzeugung: ein zufälliges Programm – Startpunkt für neue Linien, wenn eine Suche feststeckt. */
export function spontaneous(rnd, sig, n = 24, ctx = {}) {
  const nodes = [], t = [], B = sig.B, vec = hasVec(sig);
  for (let i = 0; i < B; i++) t[i] = i < sig.in.length ? sig.in[i].t : F;
  while (nodes.length < n) {
    if (rnd() < 0.3) { nodes.push(newConst(rnd, vec && rnd() < 0.25 ? V : F)); t.push(nodes[nodes.length - 1][0] === KV ? V : F); continue; }
    const ar = 1 + pick(rnd, 3), op = BY_AR[ar][pick(rnd, BY_AR[ar].length)];
    if (!vec && VEC_OPS.has(op)) continue;
    const q = [op];
    for (let j = 0; j < ar; j++) q.push(rnd() < 0.5 ? pick(rnd, B) : Math.max(0, B + nodes.length - 1 - pick(rnd, 8)));
    const r = resType(op, q.slice(1).map((x) => t[x]), ctx.lib);
    if (r >= 0) { nodes.push(q); t.push(r); }
  }
  const outs = [];
  for (let i = 0; i < sig.out.length + sig.mem; i++) { let r = -1; const want = sig.out[i]?.t ?? F; for (let k = 0; k < 40 && r < 0; k++) { const x = B + pick(rnd, nodes.length); if (t[x] === want || (want === V && k > 25)) r = x; } outs.push(r < 0 ? earlier(rnd, t, t.length, want) : r); }
  for (let i = 0; i < outs.length; i++) if (outs[i] < 0) { nodes.push(newConst(rnd, sig.out[i]?.t ?? F)); outs[i] = B + nodes.length - 1; }
  return { sig, nodes, outs };
}

export const seedMutator = () => canon(parse(MUTATOR_SEED, MUTATOR));
