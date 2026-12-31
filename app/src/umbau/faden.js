// Der Arbeitsfaden des Umbaus: liest den Quelltext der App (eigene Dateien, sonst nichts), arbeitet an der Werkbank, macht
// freie Vorschläge und webt fertige Fassungen. Er rechnet nur, solange der Hauptfaden ihm Zeit gibt, und er wird von dort
// beendet, ohne gefragt zu werden.

import { Werkbank } from './werkbank.js';
import { apply, stuecke } from './baum.js';
import { frei, freierGriff, passt, survey } from './griffe.js';
import { hash, kartei, weave } from './gang.js';
import { locked, opener, reject, wahr } from './tor.js';

let W = null;
const echt = self.fetch.bind(self), sagt = (m) => self.postMessage(m.t === 'fund' && W ? { ...m, bank: W.s } : m), schlaf = (ms) => new Promise((r) => setTimeout(r, ms)), clock = () => performance.now();
let root = '', teil = 0, alle = null, stadtpack = null, busy = Promise.resolve(), tempo = 0;

/** Pause nach jeder Arbeitseinheit, sodass im Schnitt nur der erlaubte Anteil gerechnet wird. eil: Weben und Vorschläge dauern nur Sekunden und warten nicht */
let ab = clock(), eil = 0; const rast = async () => { const d = clock() - ab, a = () => (eil ? Math.max(teil, 0.35) : teil); tempo += d; await schlaf(a() > 0 ? Math.min(20e3, d * (1 / a() - 1)) : 0); while (a() <= 0) await schlaf(500); ab = clock(); };
// Die Quelltexte werden je Fassung der App einmal gelesen und dann im Speicher behalten – sonst gingen bei jedem Start zwei Megabyte durchs Netz
let vorrat = null; const load = async (u) => { if (vorrat?.[u] !== undefined) return vorrat[u]; const r = await echt(root + u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.text(); };
const fach = (art, tu) => new Promise((ok, no) => { const r = indexedDB.open('terra.umbau', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onerror = () => no(r.error); r.onsuccess = () => { const d = r.result, q = tu(d.transaction('kv', art).objectStore('kv')); q.onsuccess = () => { ok(q.result); d.close(); }; q.onerror = () => { no(q.error); d.close(); }; }; });
/** Kennt der Speicher diese Fassung schon, muss nichts neu gelesen und zerlegt werden: Zehntelsekunden statt Sekunden, und kaum Arbeitsspeicher */
async function lesen(fassung) {
  const v = await fach('readonly', (s) => s.get('quelle')).catch(() => null); if (fassung && v?.fassung === fassung && Array.isArray(v.verweise)) { vorrat = v.texte; alle = v.alle; for (const [u, l] of v.verweise) W.cache.set(u, { t: vorrat[u], l }); return; }
  alle = await kartei('src/main.js', W.load, W.cache); if (fassung) await fach('readwrite', (s) => s.put({ fassung, alle, texte: Object.fromEntries(alle.map((u) => [u, W.text.get(u)])), verweise: alle.map((u) => [u, W.cache.get(u).l]) }, 'quelle')).catch(() => {});
}

/** Die Stadt zum Prüfen: das mitgelieferte Paket, ohne Netz */
async function stadt() {
  const { TileIO } = await import(`${root}src/data/tile-io.js`), base = `${root}packs/${stadtpack}/`, pack = await (await echt(`${base}pack.json`)).json(); pack.base = base;
  const io = new TileIO({ packs: [pack], online: false, cacheName: null, vectorTemplate: null, terrainTemplate: null, imageryTemplate: null }), r = pack.vector.ranges[14], f = pack.vector.ranges[10], near = (x, y, o) => ({ kind: 'near', z: 14, x, y, ez: 12, T: 1656, lat: pack.center[0], lon: pack.center[1], lang: 'de', season: 0.5, style: null, streets: true, maxLamps: 200, detail: true, shipDetail: false, signAtlas: 'medium', props: true, lite: false, gridN: 64, maskSize: 1024, colorSize: 512, maxTrees: 5200, classSize: 512, imagery: null, lightmap: 0, grass: false, ...o });
  return { io, jobs: [near(r[2], r[1]), near(r[0], r[3], { lang: 'en', season: 0 }), near(r[2] - 2, r[3] - 1, { lite: true }), { kind: 'far', z: 10, x: f[0] + 1, y: f[1] + 1, T: 26500, lang: 'de', gridN: 96, colorSize: 512, classSize: 512, imagery: null }], takt: [0, 1, 3] };
}

const env = () => ({ root, load, make: (t, u) => (geladen++, URL.createObjectURL(new Blob([t, `\n//# sourceURL=${u}`], { type: 'text/javascript' }))), get: (u) => import(u), drop: (L) => { for (const u of L) URL.revokeObjectURL(u); }, clock, rast, rnd: Math.random, sagt, stadt });
let nr = 0, halt = false, geladen = 0;

async function schleife(o) {
  nr = W.s.runden.selbst + W.s.runden.app; if (o.nachmessen?.length) await nachmessen(o.nachmessen);
  // Im Wechsel: eine Runde am eigenen Quelltext, eine an dem der App. Nach einigen hundert geladenen Fassungen fängt ein frischer Faden an (Module bleiben sonst im Speicher).
  while (!halt) { const ziel = nr++ % 2 ? 'app' : 'selbst'; await rast(); sagt({ t: 'runde', ziel, nr }); const t = tempo; await W.runde(ziel, 1e9, () => halt || tempo - t > 20e3); sagt({ t: 'bank', bank: W.s, alle: alle.length }); if (geladen > 2500) { sagt({ t: 'frisch' }); return; } }
}
/** Was aus dem Labor oder von einer früheren Fassung stammt, muss sich auf diesem Gerät beweisen */
async function nachmessen(ziele) { for (const z of ziele) { const b = await W.bilanz(z, z === 'app' ? 120 : 12); sagt({ t: 'bilanz', ziel: z, b }); if (b && (b.fehler || (b.gewinn < -0.01 && b.t < -2) || (b.messen && b.messen.gewinn < -0.01 && b.messen.t < -2))) { W.s.fest = W.s.fest.filter((c) => c.ziel !== z); for (const k of ['P', 'ns', 'heat', 'wellen']) W[k] = {}; sagt({ t: 'verworfen', ziel: z }); } } sagt({ t: 'bank', bank: W.s, alle: alle.length }); }

const SICHTBAR = /^src\/(render|planet|world|cosmos|avatar|audio|features\/(genesis|motion|imagery))\//;
/** Freie Änderungen für den nächsten Start: irgendwo in der App, nur vom Türsteher geprüft */
async function wagnis({ n, tabu, lern }) {
  const T = new Set(tabu), geprueft = new Set(Object.values(W.mods || {}).flat()), out = [], fertig = new Map((await W.einbauen(W.s.fest)).M), L = alle.filter((u) => !locked(u) && !wahr(u) && !geprueft.has(u)).map((u) => [u, SICHTBAR.test(u) ? 2.5 : 0.4]), sum = L.reduce((s, x) => s + x[1], 0);
  for (let i = 0; i < n * 60 && out.length < n; i++) {
    const griff = freierGriff(Math.random, lern); let path = null, t = ''; for (let q = 0; q < 40; q++) { let u = Math.random() * sum, k = 0; while (k < L.length - 1 && (u -= L[k][1]) > 0) k++; t = fertig.get(L[k][0]) ?? (await W.load(L[k][0])); if (t.length < 90e3 && passt(griff, t) && !out.some((c) => c.path === L[k][0])) { path = L[k][0]; break; } } if (!path) continue;
    const g = frei(Math.random, survey(t, opener(t)), griff); await rast(); if (!g) continue; const neu = apply(t, g.edits), id = hash(`${path}\n${neu}`); if (T.has(id) || neu === t || reject(path, await W.load(path), neu)) continue;
    const [a, b] = g.edits[0]; out.push({ id, ziel: 'frei', path, wo: g.wo, was: g.was, griff, art: 'probe', zeit: Date.now(), alt: zeile(t, a, b), neu: zeile(neu, a, a + String(g.edits[0][2]).length), teile: stuecke(t, g.edits) });
  }
  sagt({ t: 'wagnis', liste: out });
}
/** Die Umgebung einer Stelle, höchstens eine Zeile lang */
const zeile = (t, a, b) => { const x = Math.max(t.lastIndexOf('\n', a - 1) + 1, a - 70), e = t.indexOf('\n', b), y = Math.min(e < 0 ? t.length : e, b + 70); return `${x > 0 && t[x - 1] !== '\n' ? '…' : ''}${t.slice(x, y).trim()}${y < t.length && t[y] !== '\n' ? '…' : ''}`.slice(0, 260); };

/** Webt die App mit diesen Änderungen. Was nicht mehr passt, fehlt darin und wird gemeldet. */
async function webe({ liste, id }) {
  const { M, raus } = await W.einbauen(liste); if (!M.size) { sagt({ t: 'gewebe', g: null, id, raus: raus.map((x) => [x.c.id, x.why]) }); return; }
  const g = await weave({ entry: 'src/main.js', changed: M, load: W.load, all: alle, cache: W.cache }); sagt({ t: 'gewebe', g: { id, entry: g.entry, stoff: g.stoff, zahl: liste.length - raus.length, module: M.size, gebaut: Date.now() }, id, raus: raus.map((x) => [x.c.id, x.why]) });
}

let bereit = null; self.onmessage = ({ data: m }) => {
  if (m.t === 'start') { root = m.root; teil = m.teil; stadtpack = m.stadt; bereit = (async () => { W = new Werkbank(env(), m.bank); await lesen(m.fassung); sagt({ t: 'bereit', alle: alle.length }); })(); bereit.then(() => { if (m.rechnen) schleife(m).catch((e) => sagt({ t: 'fehler', text: String(e?.stack || e).slice(0, 300) })); }, (e) => sagt({ t: 'fehler', text: String(e?.message || e).slice(0, 300) })); return; }
  if (m.t === 'teil') { teil = m.teil; return; } if (m.t === 'halt') { halt = true; return; }
  busy = busy.then(() => bereit).then(() => { eil++; return m.t === 'webe' ? webe(m) : m.t === 'wagnis' ? wagnis(m) : null; }).catch((e) => sagt({ t: 'fehler', text: String(e?.stack || e).slice(0, 300) })).finally(() => { eil--; });
};
