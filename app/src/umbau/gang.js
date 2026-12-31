// Der Weber: macht aus geänderten Quelltexten wieder ein zusammenhängendes, lauffähiges Programm – ohne Bauschritt, ohne
// Service Worker. Nur Module, die geändert wurden, und alle, die auf ihnen aufbauen, werden neu ausgeliefert (im Browser
// als blob:-Adresse); jedes andere Modul bleibt die eigene Datei der App. TERRAs Module bilden keine Kreise, darum geht das
// von unten nach oben auf.
//
// Ein Gewebe ist fertig zum Speichern: [{ u: Pfad, t: Text mit Platzhaltern }] in Ladereihenfolge. Platzhalter stehen
// zwischen zwei Zeichen \u0001: „m7“ = Adresse des siebten Moduls im Gewebe, „psrc/x.js“ = Adresse der eigenen Datei.
// Aufgelöst wird im Startcode (boot.js), der von diesem Modul nichts weiß – nur vom Format. Bewegliche Importe fragen dort
// zur Laufzeit nach (__umbau.at), und wer einen Worker startet, bekommt von dort die umgebaute Datei.

import { read, walk } from './baum.js';
export { hash } from './kennung.js';

export const MARK = '\u0001';
/** Nachgeladene Pakete sind fertige Fremdteile. Sie werden nie umgebaut und dürfen auf dem Gerät fehlen */
const PAKET = (p) => p.startsWith('packs/');
const join = (base, spec) => { const p = base.split('/').slice(0, -1); for (const s of spec.split('/')) { if (s === '..') p.pop(); else if (s !== '.') p.push(s); } return p.join('/'); };

/** Verweise eines Moduls auf andere: feste und bewegliche Importe, Einstiege von Workern (new URL('x.js', import.meta.url)), eigene Adresse. path: Pfad des Moduls ab der Wurzel der App */
export function links(text, path) {
  const L = { fest: [], lose: [], worker: [], meta: [] };
  walk(read(text), (n, p) => {
    if ((n.type === 'ImportDeclaration' || n.type === 'ExportNamedDeclaration' || n.type === 'ExportAllDeclaration') && n.source) L.fest.push({ a: n.source.start, b: n.source.end, to: n.source.value.startsWith('.') ? join(path, n.source.value) : null });
    /* Was nicht mit einem Punkt beginnt (node:url in fremden Paketen), gehört nicht zum Programm und bleibt stehen, wie es ist */ if (n.type === 'ImportExpression' && !(n.source.type === 'Literal' && !String(n.source.value).startsWith('.'))) L.lose.push({ a: n.start, b: n.end, x: n.source.start, y: n.source.end, to: n.source.type === 'Literal' ? [join(path, n.source.value)] : n.source.type === 'TemplateLiteral' ? new RegExp(`^${join(path, n.source.quasis.map((q) => q.value.cooked).join('\u0002')).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll('\u0002', '[^/]+')}$`) : null });
    if (n.type === 'NewExpression' && n.callee.name === 'URL' && n.arguments[0]?.type === 'Literal' && /\.m?js$/.test(n.arguments[0].value) && n.arguments[1]?.type === 'MemberExpression' && n.arguments[1].object.type === 'MetaProperty') L.worker.push({ to: join(path, n.arguments[0].value) });
    if (n.type === 'MetaProperty' && p?.type === 'MemberExpression' && p.property.name === 'url') L.meta.push({ a: p.start, b: p.end });
  });
  return L;
}

/**
 * @param {object} o { entry: Pfad, changed: Map(Pfad → neuer Text), load(Pfad) → Promise<Text>, all: Pfade aller Module (für bewegliche Importe) }
 * cache: Map, merkt sich die Verweise unveränderter Texte zwischen zwei Aufrufen
 * @returns {Promise<{ stoff: Array<{u:string,t:string}>, entry: string }>} entry -1: Der Einstieg selbst bleibt die eigene Datei
 */
export async function weave({ entry, changed, load, all = [], cache = null }) {
  const text = new Map(), L = new Map(), need = new Set(), open = [entry], every = [...new Set([...all, entry])], kann = new Set();   // kann: darf fehlen – die Vorschau hat kein sw.js
  while (open.length) {
    const u = open.pop(); if (text.has(u)) continue; let t = changed.get(u); if (t === undefined) { try { t = await load(u); } catch (e) { if (kann.has(u)) continue; throw e; } } text.set(u, t); const l = cache?.get(u)?.t === t ? cache.get(u).l : links(t, u); cache?.set(u, { t, l }); L.set(u, l);
    for (const x of l.fest) if (x.to && !PAKET(x.to)) open.push(x.to); for (const x of l.worker) if (!PAKET(x.to)) { kann.add(x.to); open.push(x.to); }
    for (const x of l.lose) { x.list = Array.isArray(x.to) ? x.to : x.to ? every.filter((p) => x.to.test(p)) : []; open.push(...x.list.filter((p) => !PAKET(p))); }
  }
  // Wer hängt an Geändertem? So lange weitergeben, bis sich nichts mehr tut
  for (const u of text.keys()) if (changed.has(u)) need.add(u);
  for (let grow = true; grow;) { grow = false; for (const [u, l] of L) if (!need.has(u) && (l.fest.some((x) => need.has(x.to)) || l.lose.some((x) => x.list.some((p) => need.has(p))))) { need.add(u); grow = true; } }
  const order = [], state = new Map(), visit = (u) => { if (state.has(u)) { if (state.get(u) === 1) throw new Error(`Kreis bei ${u}`); return; } state.set(u, 1); for (const x of L.get(u).fest) if (need.has(x.to)) visit(x.to); state.set(u, 2); order.push(u); };
  for (const u of [...need].sort()) visit(u);
  const at = new Map(order.map((u, i) => [u, i])), here = (u) => (at.has(u) ? `${MARK}m${at.get(u)}${MARK}` : `${MARK}p${u}${MARK}`);
  const stoff = order.map((u) => {
    const t = text.get(u), l = L.get(u), E = [];
    for (const x of l.fest) if (x.to) E.push([x.a, x.b, `'${here(x.to)}'`]);
    for (const x of l.lose) E.push([x.a, x.b, `import(__umbau.at(${t.slice(x.x, x.y)}, '${MARK}p${u}${MARK}'))`]);
    for (const x of l.meta) E.push([x.a, x.b, `'${MARK}p${u}${MARK}'`]);
    return { u, t: E.sort((p, q) => q[0] - p[0]).reduce((s, [a, b, r]) => s.slice(0, a) + r + s.slice(b), t) };
  });
  return { stoff, entry: at.has(entry) ? at.get(entry) : -1 };
}

/** Alle Module, die von einem Einstieg aus erreichbar sind – auch die, deren Name erst zur Laufzeit feststeht (`./features/${name}/index.js`) */
export async function kartei(entry, load, cache = null) {
  const da = new Set(), open = [entry]; while (open.length) {
    const u = open.pop(); if (da.has(u)) continue; let t; try { t = await load(u); } catch { continue; } if (typeof t !== 'string') continue; da.add(u); const l = links(t, u); cache?.set(u, { t, l }); for (const x of [...l.fest, ...l.worker]) if (x.to && !PAKET(x.to)) open.push(x.to);
    for (const x of l.lose) if (Array.isArray(x.to)) open.push(...x.to.filter((p) => !PAKET(p))); else if (x.to) { const form = t.slice(x.x + 1, x.y - 1); if (form.startsWith('.')) for (const m of new Set([...t.matchAll(/'([\w-]+)'/g)].map((q) => q[1]))) open.push(join(u, form.replace(/\$\{[^}]*\}/g, m))); }
  }
  return [...da].sort();
}

/** Setzt die Adressen ein. make(text, Pfad) → Adresse; root: Adresse der App. Dieselben Zeilen stehen im Startcode. */
export function settle(stoff, make, root) { const url = []; for (const { u, t } of stoff) url.push(make(t.replace(/\u0001([mp])([^\u0001]*)\u0001/g, (_, k, v) => (k === 'm' ? url[Number(v)] : new URL(v, root).href)), u)); return url; }

/** Unterschiede zweier Fassungen als Stücke [von, bis, neuer Text] im alten Text – zeilenweise gesucht, dann eng zugeschnitten. */
export function diff(old, neu) {
  const A = old.split('\n'), B = neu.split('\n'), n = A.length, m = B.length; let p = 0; while (p < n && p < m && A[p] === B[p]) p++; let q = 0; while (q < n - p && q < m - p && A[n - 1 - q] === B[m - 1 - q]) q++;
  const N = n - p - q, M = m - p - q, T = new Uint32Array((N + 1) * (M + 1)), w = M + 1;
  for (let i = N - 1; i >= 0; i--) for (let j = M - 1; j >= 0; j--) T[i * w + j] = A[p + i] === B[p + j] ? T[(i + 1) * w + j + 1] + 1 : Math.max(T[(i + 1) * w + j], T[i * w + j + 1]);
  const at = [0]; for (const l of A) at.push(at[at.length - 1] + l.length + 1); const H = []; let i = 0, j = 0;
  while (i < N || j < M) {
    if (i < N && j < M && A[p + i] === B[p + j]) { i++; j++; continue; } const i0 = i, j0 = j; while ((i < N || j < M) && !(i < N && j < M && A[p + i] === B[p + j])) { if (j >= M || (i < N && T[(i + 1) * w + j] >= T[i * w + j + 1])) i++; else j++; }
    let a = at[p + i0], b = Math.min(old.length, at[p + i]), t = B.slice(p + j0, p + j).map((l) => `${l}\n`).join(''); if (p + i >= n && b === old.length && !old.endsWith('\n')) t = t.replace(/\n$/, '');
    while (a < b && t && old[a] === t[0]) { a++; t = t.slice(1); } while (a < b && t && old[b - 1] === t[t.length - 1]) { b--; t = t.slice(0, -1); } H.push([a, b, t]);
  }
  return H;
}
