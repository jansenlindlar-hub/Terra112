// Die Wege in die Bibliothek und zurück: alter Stand aus TERRA 11, Sammler, Wiederkehr, Bilder, Sperrliste.
//   node --test tools/test/bibliothek_wege.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { AttrappeIDB } from './idb_attrappe.mjs';
import { Evolution } from '../../app/src/evolve/index.js';
import { Engine } from '../../app/src/evolve/engine.js';
import ANCESTORS from '../../app/src/evolve/ancestors.js';
import TIEFE from '../../app/src/evolve/dunkel_start.js';
import ATELIER from '../../app/src/evolve/atelier_start.js';
import { START } from '../../app/src/features/genesis/musik/musik_start.js';
import { Bibliothek } from '../../app/src/bibliothek/bibliothek.js';
import { Sammler } from '../../app/src/bibliothek/sammler.js';
import { Komponist } from '../../app/src/features/genesis/musik/komponist.js';
import { malen } from '../../app/src/bibliothek/maler.js';
import { wuerfle, zufall } from '../../app/src/features/genesis/bauhuette/entwuerfe.js';
import * as SPIELE from '../../app/src/features/genesis/spiele/erfinder.js';
import { unseal } from '../../app/src/evolve/memory.js';
import { locked } from '../../app/src/umbau/tor.js';

const wuerfel = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967296, sag = (t, x) => t.diagnostic(x), warte = (ms) => new Promise((r) => setTimeout(r, ms));
class Laden { constructor(o = {}) { this.m = new Map(Object.entries(o)); } async get(k, d = null) { return this.m.has(k) ? structuredClone(this.m.get(k)) : d; } async set(k, v) { this.m.set(k, structuredClone(v)); } async del(k) { this.m.delete(k); } async keys() { return [...this.m.keys()]; } }
/** GENESIS mit einem Rechenfaden, der hier mitläuft */
async function genesis(store, idb) { const F = {}; class Faden { postMessage(m) { m = structuredClone(m); if (m.t === 'start') { F.start = m; F.en = new Engine({ ...m, out: (x) => this.onmessage?.({ data: structuredClone(x) }) }); F.gen = F.en.run(120); } if (m.t === 'erinnerung') { F.kam = (F.kam || 0) + F.en.erinnere(m.E); F.E = m.E; } } terminate() {} } const evo = new Evolution({ store, random: wuerfel(4), worker: () => new Faden() }); evo.bib = new Bibliothek({ idb, random: wuerfel(5), faden: null }); await evo.start({ level: 'medium' }); return { evo, F }; }

test('Ein alter Stand aus TERRA 11 wird übernommen: Werke mit Namen, das Beste der Schulen, Herzen', async (t) => {
  const alt = JSON.parse(gunzipSync(readFileSync(new URL('./stand_terra11.json.gz', import.meta.url)))), big = unseal(alt['evolve.welt.a']).data, idb = new AttrappeIDB(), { evo, F } = await genesis(new Laden(alt), idb); assert.ok(big.welt.epoch < evo.world.epoch, 'die mitgelieferte Welt ist weiter'); assert.ok(evo.frueher); for (let i = 0; i < 6000 && evo.frueher; i++) F.gen.next(); assert.equal(evo.frueher, null); const { arten } = await evo.bib.stand(); sag(t, `${arten.werk} Werke aus dem alten Stand (${big.welt.arten.length} lebende Arten)`); assert.ok(arten.werk > 300);
  const namen = new Set(); for (let ab = 0; ; ab += 200) { const { L } = await evo.bib.seite('werk', { ab, n: 200 }); if (!L.length) break; for (const e of L) if (e.n) namen.add(e.n); } const fehlt = big.welt.arten.filter((a) => !namen.has(a.name)); assert.ok(fehlt.length <= big.welt.arten.length * 0.05, `ohne Eintrag: ${fehlt.map((a) => a.name)}`); const lieb = big.welt.arten.filter((a) => a.like > 0); assert.ok(lieb.length); assert.ok((await evo.bib.seite('werk', { nur: 'herz' })).L.some((e) => e.n === lieb[0].name)); evo.dreamer.stop();
});

test('Wiederkehr: Was die lebenden Sammlungen verlassen hat, kommt als Elternteil zurück – neu geprüft', async (t) => {
  const { evo, F } = await genesis(new Laden(), new AttrappeIDB()), S = new Sammler({ evo }); S.unten(TIEFE.unten); S.atelier({ figuren: ATELIER.figuren, kleider: ATELIER.kleider }); await warte(50); await evo._erinnere({ haus: 4, szene: 4, jaeger: 3, wesen: 4, kleid: 4, funktion: 3, '<b>': 9 }); assert.ok(F.kam >= 15, String(F.kam)); assert.deepEqual(Object.keys(F.E).sort(), ['haus', 'jaeger', 'kleid', 'szene', 'wesen']);
  const e = F.en, G = e.tief.frueher.haus[0]; assert.ok(G.b >= 20); assert.equal(e.erinnere(null), 0); assert.equal(e.erinnere({ haus: [null, { g: 5 }, 7], szene: ['x', {}], jaeger: [{ als: '__proto__', p: {} }, { als: 'x', p: {} }], wesen: [{}], kleid: 3, funktion: [{ q: [[99]], t: [0], w: 3 }, { q: [[11, 0, 9]], t: [0, 0], w: 1e9 }] }), 0);
  // Eine Schleife, wie die Spielwiese sie schreibt: z = sin(z * 1.7 + p)
  assert.equal(e.g.spielwiese.erinnere([{ t: [0, 0], r: 0, w: 3, q: [[0, 1.7], [13, 0, 3], [11, 4, 1], [7, 5]] }]), 1); e.tief.erinnere(F.E); let n = 0; const it = e.tief.schritt(1, 40); for (const _ of { [Symbol.iterator]: () => it }) n++; assert.ok(n >= 0); evo.dreamer.stop(); sag(t, `${F.kam} von früher angenommen`);
});

test('Der Sammler: alles unter einem Dach, nichts doppelt; der Komponist bekommt seine Stücke und sein Gedächtnis zurück', async (t) => {
  const { evo } = await genesis(new Laden(), new AttrappeIDB()), r = zufall(3), spiel = { bauh: { s: { L: [{ i: 1, f: 1, w: 'o', was: 'burg', lob: 1, n: { de: 'Burg Hohl', en: 'Castle Hollow' }, von: 'Vael', g: wuerfle({ was: 'burg' }, r) }, { i: 2, f: 0.4, was: 'turm', g: wuerfle({ was: 'turm' }, r) }] } }, platz: { merk: { platz: { a: { spiel: { g: SPIELE.wuerfle(r), n: 9 } }, b: {} } } } }, S = new Sammler({ evo, spiel }); await S._bestand(); await warte(80); await S._bestand(); S.rundgang(); await warte(80); const { arten, herzen } = await evo.bib.stand(); sag(t, JSON.stringify(arten));
  assert.equal(arten.stueck, START.length); assert.equal(arten.bau, 1); assert.equal(arten.spiel, 1); assert.ok(arten.haus >= 3 && arten.szene >= 10 && arten.jaeger >= 3 && arten.ort >= 5); assert.ok(arten.funktion >= 5 && arten.wesen >= 30 && arten.kleid >= 30 && arten.werk >= 60); assert.ok(herzen >= 1); const sp = (await evo.bib.seite('spiel')).L[0]; assert.ok(sp.n.de && sp.n.en); const fu = (await evo.bib.seite('funktion')).L; assert.ok(fu.some((e) => e.d.text.length > 10));
  const K = new Komponist({ lager: S.lager() }); S.klang = { komponist: K }; await K.beginne(); assert.ok(K.alle.size >= Math.min(480, START.length) * 0.95); const id = [...K.alle.keys()][3]; K.herz(id, 1); await K.lager.leg({ ...K.alle.get(id), id: 'mneu1' }); assert.equal((await evo.bib.stand()).arten.stueck, START.length + 1); const o = await S.fuerKlang(), N = new Komponist({ lager: o.lager }); assert.ok(N.lies(o.stand)); await N.beginne(); assert.ok(N.alle.has('mneu1')); assert.equal(N.herzen[id], 1); evo.dreamer.stop();
});

test('Zu jeder Art gibt es ein Bild, und Unsinn malt nichts', async (t) => {
  const { evo, F } = await genesis(new Laden(), new AttrappeIDB()), S = new Sammler({ evo }); F.en.werke(); await S._bestand(); await warte(120); S.atelier(ATELIER); await warte(50); const { arten } = await evo.bib.stand(), Z = {}; await evo.bib.dazu('bau', { d: { g: wuerfle({ was: 'turm' }, zufall(4)) } }); await evo.bib.dazu('spiel', { d: { g: SPIELE.wuerfle(zufall(9)) } }); for (const a of [...Object.keys(arten), 'bau', 'spiel']) { const { L } = await evo.bib.seite(a, { n: 3 }); let ja = 0; const t0 = performance.now(); for (const e of L) { const b = malen(e, 60, 60); if (b) { ja++; assert.equal(b.daten.length, 14400); assert.ok(b.daten.some((x) => x > 40)); } } Z[a] = Math.round((performance.now() - t0) / L.length); assert.ok(ja > 0, a); } sag(t, `Millisekunden je Bild (60 × 60): ${JSON.stringify(Z)}`);
  for (const e of [null, { a: 'werk' }, { a: 'werk', i: 'form/x', d: { p: '~~~' } }, { a: 'ort', i: 'x', d: {} }, { a: 'stueck', i: 'x', d: { g: 1 } }, { a: 'funktion', i: 'x', d: { q: [[70, 0]], t: [0] } }, { a: 'unbekannt', i: 'x', d: {} }]) assert.equal(malen(e, 40, 40), null); evo.dreamer.stop();
});

test('Sperrliste: Speicher, Sicherung, Auftakt, Stimmen und Warntexte sind für den Umbau zu, der Rest bleibt offen', () => {
  for (const p of ['src/bibliothek/lager.js', 'src/bibliothek/sicherung.js', 'src/bibliothek/arten.js', 'src/bibliothek/faden.js', 'src/bibliothek/dienst.js', 'src/bibliothek/bibliothek.js', 'src/bibliothek/texte.js', 'src/evolve/bibliothek.js', 'src/evolve/erinnerung.js', 'src/core/store.js', 'src/core/guard.js', 'src/umbau/grenzen.js', 'src/umbau/tor.js', 'src/auftakt/funke.js', 'src/features/genesis/auftakt.js', 'src/features/genesis/spiel_texte.js', 'src/features/genesis/unten/tiefe.js', 'src/features/genesis/unten/worte.js', 'src/stimme/stimme.js', 'src/platform/host.js', 'src/features/genesis/strings.js', 'assets/x.js', 'boot.js', 'sw.js']) assert.equal(locked(p), true, p);
  for (const p of ['src/bibliothek/maler.js', 'src/bibliothek/seite.js', 'src/bibliothek/sammler.js', 'src/umbau/griffe.js', 'src/evolve/dunkel.js', 'src/evolve/atelier.js', 'src/evolve/spielwiese.js', 'src/features/genesis/spiel.js', 'src/features/genesis/innen/archiv.js', 'src/features/genesis/bauhuette/entwuerfe.js', 'src/features/genesis/spiele/erfinder.js', 'src/features/genesis/unten/bau.js', 'src/world/seabed.js']) assert.equal(locked(p), false, p); for (const w of ['unBlitzText', 'un18Ja']) assert.ok(readFileSync(new URL('../../app/src/features/genesis/spiel_texte.js', import.meta.url), 'utf8').includes(w)); void ANCESTORS;
});
