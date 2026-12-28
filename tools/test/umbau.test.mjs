// Prüft den Umbau (app/src/umbau): Handgriffe, Türsteher, Weber, Schiedsrichter, Buchführung.
//   node --test tools/test/umbau.test.mjs        (etwa eine halbe Minute; der Startcode wird in tools/test/umbau-check.py im Browser geprüft)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { apply, einsetzen, stuecke, zaehlwerk } from '../../app/src/umbau/baum.js';
import { GRIPS, RULES, everywhere, frei, freierGriff, passt, survey, sweeps } from '../../app/src/umbau/griffe.js';
import { diff, kartei, settle, weave } from '../../app/src/umbau/gang.js';
import { locked, opener, reject, wahr, zones } from '../../app/src/umbau/tor.js';
import { anders, sicher } from '../../app/src/umbau/pruefstand.js';
import { Umbau } from '../../app/src/umbau/umbau.js';
import { Werkbank } from '../../app/src/umbau/werkbank.js';
import VORFAHREN from '../../app/src/umbau/vorfahren.js';
import { rng } from '../../app/src/core/math.js';

const APP = fileURLToPath(new URL('../../app/', import.meta.url)), lies = (u) => readFileSync(APP + u, 'utf8'), load = async (u) => lies(u);
const PROBE = `const out = [];\nfunction f(L, M) { for (const [a, b] of L) { out.push(a, b); out.push(...M); } const [x, , y] = L[0]; M.forEach((v, i) => { out.push(v * i); }); L.forEach((q) => out.push(q[0])); [M[0], M[1]] = [M[1], M[0]]; for (const m of M) if (m > 2) continue; else out.push(Math.abs(m), Math.min(x, y), Math.hypot(x, y, m), m ** 2); return out; }\nexport { f };`;
const starte = async (t) => (await import('data:text/javascript,' + encodeURIComponent(t))).f([[1, 2, 3], [4, 5, 6]], [7, 8, 1]);

test('Regeln schreiben dasselbe anders', async () => { const soll = await starte(PROBE), S = survey(PROBE); for (const r in RULES) { const e = everywhere(S, r); assert.ok(e, `Regel ${r} findet keine Stelle`); assert.equal(anders(soll, await starte(apply(PROBE, e.edits))), null, r); } });

test('Griffe liefern lesbaren Quelltext', () => {
  const r = rng(3); let n = 0, kaputt = 0; for (const u of ['src/render/post.js', 'src/world/tile-manager.js', 'src/evolve/genesis.js']) { const t = lies(u), S = survey(t, opener(t)); for (let i = 0; i < 90; i++) { const k = Object.keys(GRIPS)[i % Object.keys(GRIPS).length], e = GRIPS[k](r, S); if (!e) continue; n++; try { survey(apply(t, e.edits)); } catch { kaputt++; } } } assert.ok(n > 150, `nur ${n} von 270 Griffen fanden eine Stelle`); assert.ok(kaputt <= n * 0.03, `${kaputt} von ${n} unlesbar`);
});

test('Türsteher: Netz, Speicher, Schalter und Startcode sind nicht erreichbar', () => {
  for (const u of ['boot.js', 'index.html', 'vendor/three.module.js', 'src/main.js', 'src/core/store.js', 'src/core/guard.js', 'src/config.js', 'src/evolve/index.js', 'src/evolve/dream.js', 'src/features/genesis/index.js', 'src/features/evolve/index.js', 'src/umbau/umbau.js', 'src/umbau/tor.js', 'src/umbau/pruefstand.js', 'src/umbau/arbeiter.js', 'src/umbau/baum.js', 'src/umbau/faden.js']) assert.ok(locked(u), u);
  for (const u of ['src/app.js', 'src/evolve/genesis.js', 'src/evolve/self.js', 'src/umbau/griffe.js', 'src/render/post.js']) assert.ok(!locked(u), `${u} gehört zum Erbgut`);
  const m = lies('src/core/math.js'), nein = (dazu) => assert.ok(reject('src/core/math.js', m, `${m}\n${dazu}\n`), dazu);
  for (const x of ["fetch('https://x.y')", "globalThis.x = 1", "new Worker('x')", "localStorage.clear()", "indexedDB.deleteDatabase('terra')", "location.href = 'x'", "import('./x.js')", "__umbau.zurueck()", "document.body.remove()", "eval('1')", "window['fet' + 'ch']('x')", "(() => {}).constructor('return 1')()"]) nein(x);
  assert.equal(reject('src/core/math.js', m, m.replace(/\b0\.5\b/, '0.25')), null); assert.match(reject('src/core/math.js', m, m.replace('export', 'exprt')) || '', /unlesbar|Name|Ausfuhr/);
  const n = lies('src/data/tile-io.js'); assert.ok(zones(n).some(([a, b]) => n.slice(a, b).includes('await fetch(url'))); assert.ok(reject('src/data/tile-io.js', n, n.replace('online: true', 'online: 1 === 1')), 'gesperrte Stelle');
});

test('Türsteher lässt Farben und Zahlen in Schattenprogrammen durch, andere Texte nicht', () => {
  const r = rng(9), u = 'src/render/atmosphere.js', t = lies(u), S = survey(t, opener(t)); let n = 0; for (let i = 0; i < 40; i++) { const e = GRIPS.licht(r, S); if (!e) continue; n++; assert.equal(reject(u, t, apply(t, e.edits)), null, e.was); } assert.ok(n > 30);
  assert.ok(reject(u, t, t.replace('vec3', 'vec4'))); const k = "const a = '#aabbcc', b = 'Wasser'; export { a, b };"; assert.equal(reject('src/x.js', k, k.replace('#aabbcc', '#112233')), null); assert.ok(reject('src/x.js', k, k.replace('Wasser', 'Feuer')));
});

test('Freie Griffe an allen offenen Modulen bleiben beim Türsteher selten hängen', async () => { const r = rng(4), all = (await kartei('src/main.js', load)).filter((u) => !locked(u)); assert.ok(all.length > 170, `${all.length} Module`); let ja = 0, nein = 0; const art = {}; for (let i = 0; i < 600; i++) { /* 150 Züge schwankten je nach Zahl der Module um ±4 Punkte */ const u = all[Math.floor(r() * all.length)], t = lies(u); const k = freierGriff(r); if (t.length > 60000 || !passt(k, t)) continue; const e = frei(r, survey(t, opener(t)), k); if (!e) continue; art[k] = (art[k] || 0) + 1; if (reject(u, t, apply(t, e.edits))) nein++; else ja++; } assert.ok(ja > 30 && nein <= ja * 0.1, `${ja} zugelassen, ${nein} abgelehnt`); assert.ok((art.licht || 0) + (art.farbe || 0) + (art.zahl || 0) > ja * 0.8, 'vor allem Aussehen'); assert.ok(wahr('src/cosmos/ephemeris.js') && wahr('src/live/swpc.js') && !wahr('src/render/post.js')); });

test('Fegen: Regeln treffen nur Stellen, an denen gerechnet wird', () => { const S = survey(PROBE), L = sweeps(S, (n) => (n.start < 120 ? 0.1 : 0)); assert.ok(L.length > 0 && L.every((g) => g.edits.every((e) => e[0] < 120))); for (let i = 1; i < L.length; i++) assert.ok(L[i - 1].heiss >= L[i].heiss); });

test('Änderungen finden ihre Stelle wieder, wenn sich die Datei etwas verschoben hat', () => {
  const t = lies('src/core/math.js'), a = t.indexOf('180'), S = stuecke(t, [[a, a + 3, '90']]); assert.ok(a > 0); assert.equal(einsetzen(t, S), t.slice(0, a) + '90' + t.slice(a + 3)); const v = `// neu\n${t}`; assert.equal(einsetzen(v, S), `// neu\n${t.slice(0, a)}90${t.slice(a + 3)}`); assert.equal(einsetzen('ganz anders', S), null); assert.equal(einsetzen(t, [{ p: 'x' }]), null);
  const n = apply(t, [[a, a + 3, '90']]); assert.equal(apply(t, diff(t, n)), n);
});

test('Zähler finden die Arbeit und brechen Endlosschleifen ab', async () => { const t = 'export function f(n) { let s = 0; for (let i = 0; i < n; i++) s += i; while (n > 100) s++; return s; }', q = zaehlwerk(t); let k = 0; globalThis.__h = () => { if (++k > 5000) throw new RangeError('läuft davon'); }; const m = await import('data:text/javascript,' + encodeURIComponent(q.text)); assert.equal(m.f(4), 6); assert.equal(k, 5); assert.throws(() => m.f(101), /läuft davon/); delete globalThis.__h; });

test('Weber: Geändertes und alles, was darauf aufbaut, läuft als neues Programm', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'umbau-')), root = pathToFileURL(APP).href; let nr = 0; try {
    const u = 'src/core/math.js', t = lies(u), M = new Map([[u, `${t}\n// geändert\n`]]), g = await weave({ entry: 'src/umbau/sucher.js', changed: M, load }), url = settle(g.stoff, (x) => { const f = join(dir, `${nr++}.mjs`); writeFileSync(f, x); return pathToFileURL(f).href; }, root), neu = await import(url[g.entry]), alt = await import(`${root}src/umbau/sucher.js`);
    assert.ok(g.stoff.length > 5 && g.stoff[0].u === u); const A = (await import(`${root}src/evolve/ancestors.js`)).default.selbst, T = (await import(`${root}src/evolve/judge.js`)), L = await import(`${root}src/evolve/lang.js`), area = (await import(`${root}src/evolve/studio.js`)).areas({ amp: 620 }).form, o = { fassung: A, dom: 'form', geschmack: L.toText(T.seedTastes(area.sight, area.tastes)[0].taste), seed: 7 };
    const a = alt.suche(o, 60), b = neu.suche(o, 60); assert.ok(a.length > 3); assert.deepEqual(b, a);
    const app = await weave({ entry: 'src/main.js', changed: M, load, all: await kartei('src/main.js', load) }); assert.ok(app.entry >= 0 && app.stoff.some((x) => x.u === 'src/evolve/worker.js') && app.stoff.some((x) => x.u === 'src/data/tile-worker.js')); assert.ok(app.stoff.every((x) => !/from '\.\.?\//.test(x.t.replace(/`[^`]*`/g, '').replace(/^\s*(\/\/|\*).*$/gm, ''))), 'kein Verweis bleibt relativ'); assert.ok(app.stoff.find((x) => x.u === 'src/features.js').t.includes('__umbau.at('));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('Schiedsrichter: gleich heißt gleich, und Rauschen ist kein Gewinn', () => {
  assert.equal(anders({ a: new Float32Array([1, 2]), b: 'x' }, { a: new Float32Array([1, 2.00001]), b: 'x' }), null); assert.ok(anders({ a: new Float32Array([1, 2]) }, { a: new Float32Array([1, 2.1]) })); assert.ok(anders([1, 2], [1])); assert.ok(anders({ a: 1 }, { b: 1 }));
  const r = rng(2), g = () => (r() + r() + r() - 1.5) * 0.2; let falsch = 0; for (let i = 0; i < 200; i++) { const s = sicher(Array.from({ length: 48 }, g)); if (s.t < -3 && s.m < -0.006) falsch++; } assert.ok(falsch <= 3, `${falsch} von 200 Scheingewinnen`); const s = sicher(Array.from({ length: 48 }, () => g() - 0.08)); assert.ok(s.t < -3);
});

test('Mitgelieferte Fundstücke passen zum Quelltext und zum Türsteher', () => { const M = new Map(); for (const c of VORFAHREN.fest) { const o = lies(c.path), n = einsetzen(M.get(c.path) ?? o, c.teile); assert.ok(n, `${c.path} ${c.was} passt nicht mehr`); assert.equal(reject(c.path, o, n), null); assert.ok(c.gewinn > 0 && c.t >= 2 && c.n > 0); M.set(c.path, n); } });

/** Startcode und Faden als Attrappen */
function buehne() {
  const fach = new Map(), post = [], boot = { lauf: { art: 'original', id: null, ruhig: false }, fassung: 'F1', root: 'http://x/', m: { wahl: 'umbau', id: null, aus: null, nie: [] }, hoerer: [], merk() { return { ...this.m }; }, on(f) { this.hoerer.push(f); return () => {}; }, geht: async () => null, hole: async (k) => structuredClone(fach.get(k)), lege: async (k, v) => { fach.set(k, structuredClone(v)); }, weg: async (k) => { fach.delete(k); }, annehmen: async (g) => { boot.m.id = g ? g.id : null; fach.set('gewebe', g); return true; }, waehle: (w) => { boot.m.wahl = w; boot.neustart = (boot.neustart || 0) + 1; }, vergiss: () => { boot.m = { wahl: 'umbau', id: null, aus: null, nie: [] }; } };
  let nr = 0; const worker = () => { const w = { tot: false, terminate() { w.tot = true; }, postMessage(m) { post.push(m); if (m.t === 'start') queueMicrotask(() => w.onmessage({ data: { t: 'bereit', alle: 200 } })); if (m.t === 'wagnis') queueMicrotask(() => { const k = Array.from({ length: m.n }, () => ({ id: `c${nr++}`, path: 'src/render/post.js', wo: 'main', was: 'Zahl', griff: 'licht', teile: [], alt: '1', neu: '2', zeit: 1 })); w.onmessage({ data: { t: 'wagnis', liste: k } }); }); if (m.t === 'webe') queueMicrotask(() => w.onmessage({ data: { t: 'gewebe', id: m.id, raus: [], g: { id: m.id, entry: 0, stoff: [], zahl: m.liste.length, module: 1 } } })); } }; boot.faden = w; return w; };
  const neu = () => new Umbau({ boot, worker, wall: () => 1000 + nr }), start = async () => { const u = neu(); u.teil = 0.02; await u.start(); for (let i = 0; i < 30; i++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 5)); return u; };
  /** Neuer Start der Seite: läuft, was zuletzt gewebt wurde */
  const lade = async (ruhig = true) => { boot.lauf = boot.m.id && boot.m.wahl === 'umbau' ? { art: 'umbau', id: boot.m.id, ruhig } : { art: 'original', id: null, ruhig: false }; boot.hoerer = []; return start(); }; return { boot, fach, post, lade };
}
test('Weber: Eine fehlende Nebendatei hält nichts auf, ein fehlender Import schon', async () => {
  const load = async (u) => { if (u === 'src/b.js') return 'export const b = 1;'; throw new Error(`${u}: 404`); }, eins = "import { b } from './b.js'; export const w = new URL('../sw.js', import.meta.url), c = b;";
  const g = await weave({ entry: 'src/a.js', changed: new Map([['src/a.js', eins]]), load }); assert.equal(g.stoff.length, 1); assert.equal(g.entry, 0);
  await assert.rejects(weave({ entry: 'src/a.js', changed: new Map([['src/a.js', eins.replace('./b.js', './fehlt.js')]]), load }));
});
test('Stirbt die Seite zweimal beim Weben, webt dieses Gerät nur noch nachts; geladen wird nie dabei', async () => {
  const zettel = new Map(), vorher = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => zettel.get(k) ?? null, setItem: (k, v) => zettel.set(k, v), removeItem: (k) => zettel.delete(k) } });
  try {
    const B = buehne(); let u = await B.lade(); assert.equal(zettel.size, 0, 'fertig gewebt: kein Merkzettel'); assert.equal(u.s.webtod, 0);
    for (let i = 1; i <= 2; i++) { zettel.set('terra.umbau.webt', '1'); B.boot.fassung = 'F1'; u = await B.lade(false); await u._merken(); if (i === 1) assert.equal(u.s.webtod, 1); }
    const n = B.post.filter((m) => m.t === 'start').length; assert.equal(u.s.webtod, 2); assert.equal(u.faden, null); u.setTeil(0.5, true); assert.equal(B.post.filter((m) => m.t === 'start').length, n + 1, 'nachts darf es'); u._stop();
    const C = buehne(); const v = new Umbau({ boot: C.boot, worker: () => { throw new Error('zu früh'); }, wall: () => 5000 }); v.ort('forest', true); await v.start(); assert.equal(v.faden || null, null); assert.equal(v.grund || '', ''); clearTimeout(v._spaeter); clearTimeout(v._uhr);
  } finally { if (vorher) Object.defineProperty(globalThis, 'localStorage', vorher); else delete globalThis.localStorage; }
});
test('Buchführung: weben, bestehen, höchstens zwölf ohne Lob, Lob bleibt, Ablehnung kommt nie wieder', async () => {
  const B = buehne(); let u = await B.lade(); const eigene = VORFAHREN.fest.length; assert.equal(u.s.probe.liste.length, 3); assert.ok(B.boot.m.id); assert.ok(B.boot.faden.tot, 'tagsüber endet der Faden nach dem Weben'); const erste = u.s.probe.liste[0].id; const st = B.post.find((m) => m.t === 'start'); assert.equal(st.bank.fest.length, eigene, 'der Faden kennt die mitgelieferten Fundstücke'); assert.equal(new Werkbank({ rnd: Math.random }, st.bank).s.fest.length, eigene);
  u = await B.lade(); assert.equal(u.s.eigen.length, 3); u.urteil(erste, 1); await u._merken(); for (let i = 0; i < 7; i++) u = await B.lade(); assert.equal(u.s.eigen.filter((c) => !c.lob).length, 12); assert.ok(u.s.eigen.some((c) => c.id === erste && c.lob)); assert.equal(u.liste.length, eigene + 13 + 3);
  const weg = u.s.eigen[5].id; u.urteil(weg, -1); await u._merken(); assert.ok(u.s.tabu.includes(weg) && !u.liste.some((c) => c.id === weg));
});
test('Buchführung: eine gestörte Probe verschwindet, Aus und Zurücksetzen gehören dem Menschen', async () => {
  const B = buehne(); let u = await B.lade(); const p = u.s.probe.liste.map((c) => c.id), id = u.s.probe.id; B.boot.m = { ...B.boot.m, id: null, aus: { id, grund: 'zeichnet nicht mehr', t: 5 }, nie: [id] }; u = await B.lade(); assert.ok(p.every((x) => u.s.tabu.includes(x))); assert.ok(!u.liste.some((c) => p.includes(c.id))); assert.ok(u.s.chronik.some((c) => c.art === 'gescheitert'));
  u = await B.lade(); assert.equal(u.lauf.art, 'umbau'); const vor = B.boot.neustart || 0; await u.setAn(false); assert.equal(B.boot.m.id, null); assert.equal(B.boot.neustart, vor + 1, 'startet sofort im Original'); assert.equal(u.faden, null);
  u = await B.lade(); assert.equal(u.faden, null); assert.equal(u.s.an, false); await u.vergiss(); assert.equal(B.boot.m.id !== undefined, true); assert.equal(u.s.eigen.length, 0);
});

test('Startcode: Was nach welcher Sitzung startet', () => {
  // Der echte Startcode in einer Attrappe des Browsers; nur das Laden der App selbst ist ersetzt
  const src = lies('boot.js').replace(/import\((MAIN|a|g\.entry[^)]*)\)/g, 'LADE()'), start = (F, suche = '') => {
    const LS = new Map([['terra.umbau', JSON.stringify(F)], ['terra.guard.v2', 'nach dem Absturz']]), c = { URL, URLSearchParams, console, performance, structuredClone, setTimeout: () => 0, setInterval: () => 0, location: { search: suche, reload() { c.neu = (c.neu || 0) + 1; } }, navigator: { language: 'de' }, localStorage: { getItem: (k) => LS.get(k) ?? null, setItem: (k, v) => LS.set(k, v), removeItem: (k) => LS.delete(k) }, document: { currentScript: { src: 'http://x/boot.js', dataset: { fassung: 'F' } } }, indexedDB: { open: () => ({}) }, LADE: () => new Promise(() => {}) }; c.globalThis = c; vm.runInNewContext(src, c);
    return { art: c.__umbau.lauf.art === 'original' ? 'original' : 'umbau', F: JSON.parse(LS.get('terra.umbau')), schutz: LS.get('terra.guard.v2'), c, u: c.__umbau };
  }, v = (x) => ({ id: 'a', versuch: { id: 'a', t: 1, sek: 20, ...x } });
  assert.equal(start({}).art, 'original'); assert.equal(start({ id: 'a' }).art, 'umbau'); assert.equal(start({ id: 'a', wahl: 'original' }).art, 'original'); assert.equal(start({ id: 'a' }, '?original').art, 'original');
  const tot = start(v({ schutz: 'davor' })); assert.equal(tot.art, 'original'); assert.deepEqual(tot.F.nie, ['a']); assert.equal(tot.schutz, 'davor', 'das Original büßt nicht für den Absturz'); assert.equal(start(v({ sauber: true, mal: 2 })).art, 'umbau'); assert.equal(start(v({ sauber: true, mal: 6 })).art, 'original', 'keine Endlosschleife aus Neustarts');
  assert.equal(start({ ...v({ bestanden: true }), gut: 'a' }).art, 'umbau'); assert.equal(start({ ...v({ bestanden: true }), gut: 'a', sturz: { id: 'a', n: 1 } }).art, 'original', 'zweiter Absturz');
  const m = start({ id: 'a' }); m.u.zurueck('mensch'); assert.equal(m.c.neu, 1); assert.throws(() => { 'use strict'; m.c.__umbau = null; }, undefined, 'nicht zu ersetzen'); assert.equal(m.u.merk().wahl, 'original');
});
