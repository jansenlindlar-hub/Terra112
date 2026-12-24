// Handgriffe am Quelltext: wie aus einem Modul der App eine leicht veränderte Fassung wird.
//
// Gearbeitet wird am Syntaxbaum (acorn), geschrieben wird in den Text: Eine Änderung ist ein Stück [von, bis, neuer Text].
// So bleiben Kommentare und Form erhalten, und jede Änderung lässt sich als Vorher und Nachher zeigen.
//
// Zwei Arten von Griffen:
//   REGELN   schreiben dasselbe anders (Math.hypot(a, b) → Math.sqrt(a * a + b * b)) – die Bedeutung bleibt bis auf die
//            letzte Rundung, die Geschwindigkeit ändert sich. Wo es sich lohnt, weiß hier niemand; das wird gemessen.
//   GRIFFE   ändern die Bedeutung: Zahl verstellen, Schritt weglassen, vertauschen oder verdoppeln, Bedingung festlegen,
//            Ausdruck durch einen Teil von sich ersetzen, eine Farbe oder eine Zahl in einem Schattenprogramm verschieben
//            (genetische Programmverbesserung nach Langdon und Harman).
// Was davon erlaubt ist, entscheidet nicht diese Datei, sondern der Türsteher (tor.js). Die Handgriffe selbst gehören zum
// Erbgut: GENESIS darf auch ändern, wie es ändert.

import { read, walk, clash } from './baum.js';

const PURE = new Set(['Identifier', 'Literal', 'ThisExpression']);
/** Ohne Nebenwirkung und billig genug, um zweimal dazustehen */
const simple = (n) => PURE.has(n.type) || (n.type === 'MemberExpression' && simple(n.object) && (!n.computed || simple(n.property))) || (n.type === 'UnaryExpression' && n.operator === '-' && simple(n.argument)) || (n.type === 'BinaryExpression' && '+-*'.includes(n.operator) && simple(n.left) && simple(n.right));
const isMath = (n, name) => n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && !n.callee.computed && n.callee.object.name === 'Math' && n.callee.property.name === name && n.arguments.every((a) => a.type !== 'SpreadElement');
const wrap = (n, s) => (PURE.has(n.type) || n.type === 'MemberExpression' ? s : `(${s})`);

const FN = /Function/, BLOCK = new Set(['BlockStatement', 'Program', 'StaticBlock']);
const inner = (b, s) => (b.type === 'BlockStatement' ? s.slice(b.start + 1, b.end - 1) : s.slice(b.start, b.end)), isPush = (c) => c.type === 'CallExpression' && c.callee.type === 'MemberExpression' && !c.callee.optional && c.callee.property.name === 'push' && c.arguments.length > 0 && simple(c.callee.object);
/** Ein Name, den es im Modul noch nicht gibt */
const fresh = (s, k, n) => { while (s.includes(`${k}${n}`)) n++; return `${k}${n}`; };

/** Regeln: (Knoten, Quelltext) → neuer Text oder null */
export const RULES = {
  hypot(n, s) {
    if (!isMath(n, 'hypot') || n.arguments.length < 2 || n.arguments.length > 3) return null; const A = n.arguments.map((a) => s.slice(a.start, a.end));
    if (n.arguments.every(simple)) return `Math.sqrt(${n.arguments.map((a, i) => `${wrap(a, A[i])} * ${wrap(a, A[i])}`).join(' + ')})`;
    const v = ['ha', 'hb', 'hc'].slice(0, A.length); return `((${v.join(', ')}) => Math.sqrt(${v.map((x) => `${x} * ${x}`).join(' + ')}))(${A.join(', ')})`;
  },
  potenz(n, s) {
    const [x, k] = n.type === 'BinaryExpression' && n.operator === '**' ? [n.left, n.right] : isMath(n, 'pow') && n.arguments.length === 2 ? n.arguments : []; if (!k || k.type !== 'Literal') return null; const t = wrap(x, s.slice(x.start, x.end));
    if (k.value === 0.5) return `Math.sqrt(${s.slice(x.start, x.end)})`; if (!simple(x)) return null; return k.value === 2 ? `(${t} * ${t})` : k.value === 3 ? `(${t} * ${t} * ${t})` : k.value === 4 ? `(${t} * ${t} * ${t} * ${t})` : null;
  },
  betrag(n, s) { if (!isMath(n, 'abs') || !simple(n.arguments[0])) return null; const t = wrap(n.arguments[0], s.slice(n.arguments[0].start, n.arguments[0].end)); return `(${t} < 0 ? -${t} : ${t})`; },
  kleiner(n, s) { for (const [name, op] of [['min', '<'], ['max', '>']]) if (isMath(n, name) && n.arguments.length === 2 && n.arguments.every(simple)) { const [a, b] = n.arguments.map((x) => wrap(x, s.slice(x.start, x.end))); return `(${a} ${op} ${b} ? ${a} : ${b})`; } return null; },
  /** for (const x of liste) → Zählschleife. Gilt nur für Listen; bei allem anderen fällt die Fassung durch die Prüfung. */
  schleife(n, s) {
    if (n.type !== 'ForOfStatement' || n.await || n.left.type !== 'VariableDeclaration' || n.right.type === 'CallExpression') return null; const d = n.left.declarations[0].id, i = fresh(s, 'i', n.start), a = fresh(s, 'a', n.start);
    return `for (let ${i} = 0, ${a} = ${s.slice(n.right.start, n.right.end)}; ${i} < ${a}.length; ${i}++) { ${n.left.kind} ${s.slice(d.start, d.end)} = ${a}[${i}]; ${inner(n.body, s)} }`;
  },
  /** [a, b] = [b, a] ohne Wegwerfliste */
  tausch(n, s) { if (n.type !== 'ExpressionStatement' || n.expression.type !== 'AssignmentExpression') return null; const { left: l, right: r } = n.expression; if (l.type !== 'ArrayPattern' || r.type !== 'ArrayExpression' || l.elements.length !== 2 || r.elements.length !== 2 || ![...l.elements, ...r.elements].every((x) => x && simple(x))) return null; const [a, b, c, d] = [...l.elements, ...r.elements].map((x) => s.slice(x.start, x.end)); return `{ const t0 = ${c}, t1 = ${d}; ${a} = t0; ${b} = t1; }`; },
  /** const [a, b] = x → zwei Zugriffe. Der Weg über den Iterator der Sprache kostet in heißen Schleifen viel. */
  zerlegt(n, s) {
    const flat = (d) => d?.type === 'ArrayPattern' && d.elements.length && d.elements.every((e) => !e || e.type === 'Identifier'), parts = (d, v) => d.elements.map((e, i) => (e ? `${e.name} = ${v}[${i}]` : '')).filter(Boolean).join(', '), v = fresh(s, 'a', n.start);
    if (n.type === 'VariableDeclaration' && n.declarations.length === 1 && n.declarations[0].init && flat(n.declarations[0].id)) { const d = n.declarations[0]; return `${n.kind} ${v} = ${s.slice(d.init.start, d.init.end)}, ${parts(d.id, v)}${s[n.end - 1] === ';' ? ';' : ''}`; }
    if (n.type !== 'ForOfStatement' || n.await || n.left.type !== 'VariableDeclaration' || !flat(n.left.declarations[0].id)) return null; return `for (const ${v} of ${s.slice(n.right.start, n.right.end)}) { ${n.left.kind} ${parts(n.left.declarations[0].id, v)}; ${inner(n.body, s)} }`;
  },
  /** liste.push(a, b, c) → an die nächsten Plätze schreiben */
  anhang(n, s) { const c = n.type === 'ExpressionStatement' && n.expression; if (!c || !isPush(c) || c.arguments.some((a) => a.type === 'SpreadElement')) return null; const x = s.slice(c.callee.object.start, c.callee.object.end), i = fresh(s, 'i', n.start); return `{ const ${i} = ${x}.length; ${c.arguments.map((a, k) => `${x}[${k ? `${i} + ${k}` : i}] = ${s.slice(a.start, a.end)};`).join(' ')} }`; },
  /** liste.push(...andere) → Schleife */
  streu(n, s) { const c = n.type === 'ExpressionStatement' && n.expression; if (!c || !isPush(c) || c.arguments.length !== 1 || c.arguments[0].type !== 'SpreadElement') return null; const x = s.slice(c.callee.object.start, c.callee.object.end), y = c.arguments[0].argument, i = fresh(s, 'i', n.start), a = fresh(s, 'a', n.start); return `{ const ${a} = ${s.slice(y.start, y.end)}; for (let ${i} = 0; ${i} < ${a}.length; ${i}++) ${x}.push(${a}[${i}]); }`; },
  /** liste.forEach((x, i) => { … }) → Zählschleife, wenn im Rumpf nichts zurückgegeben wird */
  jeder(n, s) {
    const c = n.type === 'ExpressionStatement' && n.expression, f = c?.type === 'CallExpression' && c.callee.type === 'MemberExpression' && !c.callee.optional && c.callee.property.name === 'forEach' && c.arguments[0]; if (!f || c.arguments.length !== 1 || f.type !== 'ArrowFunctionExpression' || f.async || f.params.length < 1 || f.params.length > 2 || (f.params[1] && f.params[1].type !== 'Identifier')) return null;
    let back = false; walk(f.body, (q, p, k, path) => { if (q.type === 'ReturnStatement' && !path.some((z) => FN.test(z.type))) back = true; }); if (back) return null; const i = fresh(s, 'i', n.start), a = fresh(s, 'a', n.start), o = c.callee.object;
    return `{ const ${a} = ${s.slice(o.start, o.end)}; for (let ${i} = 0; ${i} < ${a}.length; ${i}++) { const ${s.slice(f.params[0].start, f.params[0].end)} = ${a}[${i}]${f.params[1] ? `, ${f.params[1].name} = ${i}` : ''}; ${f.body.type === 'BlockStatement' ? inner(f.body, s) : `${s.slice(f.body.start, f.body.end)};`} } }`;
  },
};

const SWAP = { '+': '-', '-': '+', '*': '/', '/': '*', '<': '<=', '<=': '<', '>': '>=', '>=': '>', '===': '!==', '!==': '===', '&&': '||', '||': '&&', '&': '|', '|': '&' };
export const nice = (x) => { const y = Number(x.toPrecision(4)); return Object.is(y, -0) ? '0' : String(y); };

/** Name der GLSL-Funktion, in der eine Stelle liegt */
const glslName = (raw, at) => { let m, name = 'Schattenprogramm'; const re = /\b(?:float|vec[234]|void|mat[234]|bool|int)\s+(\w+)\s*\([^)]*\)\s*\{/g; while ((m = re.exec(raw)) && m.index < at) name = m[1]; return name; };
/** Vorrat an Stellen eines Moduls. open(knoten, weg): darf hier geändert werden? */
export function survey(text, open = () => true) {
  const tree = read(text), S = { text, zahl: [], schritt: [], befehl: [], wahl: [], teil: [], regel: [], licht: [], farbe: [] };
  const nameOf = (path) => { for (let i = path.length - 1; i >= 0; i--) { const f = path[i]; if (FN.test(f.type)) { const p = path[i - 1]; return f.id?.name || p?.id?.name || p?.key?.name || p?.left?.property?.name || 'ohne Namen'; } } return 'Modulebene'; };
  walk(tree, (n, p, key, path) => {
    if (n.type.startsWith('Import') || !open(n, path)) return; const where = () => nameOf(path);
    // Zahlen in den Schattenprogrammen (GLSL steckt in Textvorlagen) und Farben: daran hängt, wie die Welt aussieht
    if (n.type === 'TemplateElement') { const raw = text.slice(n.start, n.end); if (/\b(vec[234]|float|uniform|varying|gl_\w+|smoothstep|mix)\b/.test(raw)) for (const m of raw.matchAll(/(?<![\w.])\d+\.\d+(?![\w.])/g)) S.licht.push([{ start: n.start + m.index, end: n.start + m.index + m[0].length, value: Number(m[0]) }, where() === 'Modulebene' ? glslName(raw, m.index) : where()]); return; }
    if (n.type === 'Literal' && (/^0x[0-9a-f]{6}$/i.test(n.raw) || (typeof n.value === 'string' && /^#[0-9a-f]{6}$/i.test(n.value)))) { S.farbe.push([n, where()]); return; }
    if (n.type === 'Literal' && typeof n.value === 'number' && key !== 'key' && !(p.type === 'UnaryExpression' && p.operator !== '-')) S.zahl.push([n, where(), p.type === 'MemberExpression' ? 'platz' : p.type === 'Property' || p.type === 'AssignmentPattern' ? 'wert' : p.type === 'CallExpression' || p.type === 'NewExpression' ? 'gabe' : '']);
    if (/Statement$/.test(n.type) && p && BLOCK.has(p.type) && path.some((x) => FN.test(x.type)) && n.type !== 'ReturnStatement') S.schritt.push([n, where(), p]);
    if ((n.type === 'BinaryExpression' || n.type === 'LogicalExpression') && SWAP[n.operator]) S.befehl.push([n, where()]);
    if (n.type === 'IfStatement' || n.type === 'ConditionalExpression') S.wahl.push([n, where()]);
    if (n.type === 'BinaryExpression' || n.type === 'LogicalExpression' || (n.type === 'CallExpression' && n.arguments.length && n.arguments[0].type !== 'SpreadElement' && p?.type !== 'ExpressionStatement')) S.teil.push([n, where()]);
    for (const r in RULES) { const t = RULES[r](n, text); if (t !== null && t !== text.slice(n.start, n.end)) S.regel.push([n, where(), r, t]); }
  });
  return S;
}

const pick = (rnd, L) => L[Math.min(L.length - 1, Math.floor(rnd() * L.length))], gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.283185 * rnd());
/** Griffe: (Zufall, Vorrat, Kraft) → { edits, wo, was } oder null */
export const GRIPS = {
  zahl(rnd, S, s = 0.5) {
    // Große ganze Zahlen sind meist Mengen und Größen – dort sitzt der Aufwand, darum kommen sie öfter dran
    if (!S.zahl.length) return null; let b = pick(rnd, S.zahl); for (let i = 0; i < 2; i++) { const c = pick(rnd, S.zahl); if (Number.isInteger(c[0].value) && Math.abs(c[0].value) > Math.abs(b[0].value) && c[0].value < 1e6) b = c; }
    const [n, wo] = b, x = n.value, int = Number.isInteger(x), u = rnd(); let y = u < 0.1 ? 0 : u < 0.16 ? 1 : x === 0 ? gauss(rnd) * s : int && Math.abs(x) < 12 ? x + (rnd() < 0.5 ? -1 : 1) * Math.ceil(rnd() * 2) : x * Math.exp(gauss(rnd) * s * 1.4); if (int) y = Math.round(y); if (y < 0 && x >= 0) y = -y;
    const t = nice(y); return Number(t) === x ? null : { edits: [[n.start, n.end, t]], wo, was: `Zahl ${S.text.slice(n.start, n.end)} → ${t}` };
  },
  weg(rnd, S) { if (!S.schritt.length) return null; const [n, wo] = pick(rnd, S.schritt); return { edits: [[n.start, n.end, n.type === 'BlockStatement' ? '{}' : ';']], wo, was: 'einen Schritt weggelassen' }; },
  dreh(rnd, S) { const [n, wo, p] = pick(rnd, S.schritt) || []; if (!n) return null; const L = p.body, i = L.indexOf(n), m = L[i + 1]; if (!m || !/Statement$/.test(m.type)) return null; return { edits: [[n.start, n.end, S.text.slice(m.start, m.end)], [m.start, m.end, S.text.slice(n.start, n.end)]], wo, was: 'zwei Schritte vertauscht' }; },
  kopie(rnd, S) { const a = pick(rnd, S.schritt), b = pick(rnd, S.schritt); if (!a || !b || a[1] !== b[1] || a[0] === b[0]) return null; return { edits: [[b[0].end, b[0].end, ` ${S.text.slice(a[0].start, a[0].end)}`]], wo: a[1], was: 'einen Schritt wiederholt' }; },
  befehl(rnd, S) { if (!S.befehl.length) return null; const [n, wo] = pick(rnd, S.befehl), t = S.text.slice(n.left.end, n.right.start), q = t.replace(n.operator, SWAP[n.operator]); return { edits: [[n.left.end, n.right.start, q]], wo, was: `${n.operator} → ${SWAP[n.operator]}` }; },
  wahl(rnd, S) { if (!S.wahl.length) return null; const [n, wo] = pick(rnd, S.wahl), v = rnd() < 0.5 ? 'true' : 'false'; return { edits: [[n.test.start, n.test.end, v]], wo, was: `Bedingung immer ${v === 'true' ? 'wahr' : 'falsch'}` }; },
  teil(rnd, S) { if (!S.teil.length) return null; const [n, wo] = pick(rnd, S.teil), m = n.arguments ? n.arguments[0] : rnd() < 0.5 ? n.left : n.right; return { edits: [[n.start, n.end, `(${S.text.slice(m.start, m.end)})`]], wo, was: 'einen Ausdruck gekürzt' }; },
  /** Eine Zahl in einem Schattenprogramm. Nur Kommazahlen: Sie können die Übersetzung nicht scheitern lassen. */
  licht(rnd, S, s = 0.5) { if (!S.licht.length) return null; const [n, wo] = pick(rnd, S.licht), x = n.value, y = x === 0 ? Math.abs(gauss(rnd)) * s * 0.5 : x * Math.exp(gauss(rnd) * s * 0.9); let t = nice(y); if (!/\./.test(t)) t += '.0'; if (!/^\d+\.\d+$/.test(t) || Number(t) === x) return null; return { edits: [[n.start, n.end, t]], wo, was: `Zahl im Schattenprogramm ${S.text.slice(n.start, n.end)} → ${t}` }; },
  farbe(rnd, S, s = 0.5) { if (!S.farbe.length) return null; const [n, wo] = pick(rnd, S.farbe), str = typeof n.value === 'string', c = parseInt(str ? n.value.slice(1) : n.raw.slice(2), 16), all = Math.exp(gauss(rnd) * s * 0.4); let y = 0; for (const k of [16, 8, 0]) y = y * 256 + Math.min(255, Math.max(0, Math.round((((c >> k) & 255) + 4) * all * Math.exp(gauss(rnd) * s * 0.5) - 4))); const h = y.toString(16).padStart(6, '0'); return y === c ? null : { edits: [[n.start, n.end, str ? `'#${h}'` : `0x${h}`]], wo, was: `Farbe #${c.toString(16).padStart(6, '0')} → #${h}` }; },
  regel(rnd, S) { if (!S.regel.length) return null; const [n, wo, r, t] = pick(rnd, S.regel); return { edits: [[n.start, n.end, t]], wo, was: `Regel ${r}` }; },
};
/** Eine Regel an allen Stellen eines Moduls zugleich (ineinander liegende Stellen: die äußere) */
export function everywhere(S, rule) { const E = []; for (const [n, , r, t] of S.regel) if (r === rule && !clash(E, [[n.start, n.end]])) E.push([n.start, n.end, t]); return E.length ? { edits: E, wo: `${E.length} Stellen`, was: `Regel ${rule}` } : null; }

/** Regeln, die sich in einer Funktion auf einmal anwenden lassen: [{ wo, regel, edits, heiss }], das Heißeste zuerst */
export function sweeps(S, heat) {
  const G = new Map(); for (const [n, wo, r, t] of S.regel) { const h = heat(n); if (!(h > 0)) continue; const k = `${r}|${wo}`; let g = G.get(k); if (!g) G.set(k, g = { wo, regel: r, edits: [], heiss: 0 }); if (!clash(g.edits, [[n.start, n.end]])) { g.edits.push([n.start, n.end, t]); g.heiss += h; } }
  return [...G.values()].map((g) => ({ ...g, was: `Regel ${g.regel}${g.edits.length > 1 ? ` an ${g.edits.length} Stellen` : ''}` })).sort((a, b) => b.heiss - a.heiss);
}
/**
 * Stellgrößen: ganze Zahlen ab 6, an denen Mengen und Auflösungen hängen. Jede wird einmal kleiner und einmal größer probiert.
 * Zuerst, was einer Funktion mitgegeben wird (mesh(w, 2200)) oder für das ganze Modul gilt; kleiner vor größer, denn das ist
 * meist schneller. lief(knoten): Wurde diese Stelle bei der Probe überhaupt erreicht?
 */
export function stellgroessen(S, heat, lief) {
  const L = []; for (const [n, wo, art] of S.zahl) { const x = n.value; if (!Number.isInteger(x) || x < 6 || x > 20000 || art === 'platz' || /^0x/i.test(n.raw) || !(wo === 'Modulebene' || lief(n))) continue; const rang = art === 'gabe' ? 2 : wo === 'Modulebene' || art === 'wert' ? 1 : 0; for (const k of [0.7, 1.4]) { const y = Math.max(1, Math.round(x * k)); if (y !== x) L.push({ edits: [[n.start, n.end, String(y)]], wo, was: `Stellgröße ${S.text.slice(n.start, n.end)} → ${y}`, heiss: heat(n), rang, gross: x, kleiner: k < 1 }); } }
  return L.sort((a, b) => b.kleiner - a.kleiner || b.rang - a.rang || b.gross - a.gross);
}
const GI = ['zahl', 'weg', 'dreh', 'kopie', 'befehl', 'wahl', 'teil', 'regel'];
/** Ein zufälliger Griff an einer Stelle, an der gerechnet wird. lern: { Griff: [versucht, geglückt] } – was öfter glückt, kommt öfter dran */
export function zufall(rnd, S, heat, lern = {}) {
  const w = GI.map((k) => { const [n, g] = lern[k] || [0, 0]; return (g + 0.5) / (n + 6); }); let u = rnd() * w.reduce((a, x) => a + x, 0), i = 0; while (i < GI.length - 1 && (u -= w[i]) > 0) i++;
  // Aus acht Vorschlägen den nehmen, der die meiste Arbeit berührt
  let best = null, h = -1; for (let k = 0; k < 8; k++) { const e = GRIPS[GI[i]](rnd, S, 0.4); if (!e) continue; const x = Math.sqrt(Math.max(0, heat({ start: e.edits[0][0], end: e.edits[0][1] }))) * rnd(); if (x > h) { h = x; best = { ...e, griff: GI[i], heiss: x }; } } return h > 0 ? best : null;
}

const FREI = { licht: 5, farbe: 2.4, zahl: 3, befehl: 0.12, wahl: 0.12, weg: 0.12, dreh: 0.12, teil: 0.12, kopie: 0.05 };
/** Welcher freie Griff kommt als Nächstes? lern: { Griff: [versucht, geglückt] } – geglückt heißt: hat überlebt und gefiel */
export function freierGriff(rnd, lern = {}) { const K = Object.keys(FREI), w = K.map((k) => { const [n, g] = lern[k] || [0, 0]; return (FREI[k] * (g + 2)) / (n + 2); }); let u = rnd() * w.reduce((a, x) => a + x, 0), k = 0; while (k < K.length - 1 && (u -= w[k]) > 0) k++; return K[k]; }
/** Lohnt es sich, in diesem Quelltext danach zu suchen? Ein kurzer Blick, bevor er ganz gelesen wird */
export const passt = (griff, text) => (griff === 'licht' ? /gl_\w+|\bvec3\b/.test(text) : griff === 'farbe' ? /#[0-9a-f]{6}\b|0x[0-9a-f]{6}\b/i.test(text) : true);
/**
 * Ein freier Griff irgendwo in einem Modul: Er soll etwas ändern, nicht nur schneller sein. Zahlen, die nur einen Platz in
 * einer Liste nennen (v[2]), bleiben außen vor – daran hängt kein Aussehen, da geht nur etwas kaputt. Benannte Werte
 * ({ rauheit: 0.6 }) kommen dafür öfter dran.
 */
export function frei(rnd, S, griff) {
  const Z = S.zahl.filter((z) => z[2] !== 'platz'), T = { ...S, zahl: Z.concat(Z.filter((z) => z[2] === 'wert'), Z.filter((z) => z[2] === 'wert')) };
  for (let i = 0; i < 6; i++) { const e = GRIPS[griff](rnd, T, griff === 'zahl' ? 0.35 : 0.6); if (e) return { ...e, griff }; } return null;
}
