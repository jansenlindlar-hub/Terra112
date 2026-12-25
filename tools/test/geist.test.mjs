// Prüfungen für das, was seit Fassung 11 dazugekommen ist: Gehirn, Familie, Schönheitssinn, Gebäude und Dörfer.
//
//   node --test tools/test/geist.test.mjs            (etwa eine Minute)

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rng } from '../../app/src/core/math.js';
import { canon, fromJSON, parse, toText } from '../../app/src/evolve/lang.js';
import { MUTATOR, breed, seedMutator } from '../../app/src/evolve/vary.js';
import { Gehirn, Kern, Netz, wissen } from '../../app/src/evolve/gehirn.js';
import { SEHBAR, blick } from '../../app/src/evolve/blick.js';
import { Schoenheit, STIMMUNGEN } from '../../app/src/evolve/schoenheit.js';
import { Familie, GEISTER } from '../../app/src/evolve/familie.js';
import { Studio, DOMAINS, areas, gattung, programm } from '../../app/src/evolve/studio.js';
import { ruesten } from '../../app/src/evolve/domains/gebilde.js';
import { speciesMesh } from '../../app/src/evolve/world.js';
import { Self } from '../../app/src/evolve/self.js';
import { AHNUNG } from '../../app/src/evolve/ahnung.js';
import { STRATEGIE } from '../../app/src/evolve/strategie.js';
import { Genesis } from '../../app/src/evolve/genesis.js';
import { Library } from '../../app/src/evolve/library.js';
import { OwnWorld } from '../../app/src/evolve/world.js';
import { Engine } from '../../app/src/evolve/engine.js';
import { knapp, lang } from '../../app/src/evolve/knapp.js';
import { bauen } from '../../app/src/evolve/domains/bauwerk.js';
import { LAND, LAND_GERM, frameLand, prepareGround } from '../../app/src/evolve/domains/land.js';
import { STUFE, Siedlung } from '../../app/src/features/genesis/siedlung.js';
import { locked } from '../../app/src/umbau/tor.js';
import { Evolution } from '../../app/src/evolve/index.js';
import ANCESTORS from '../../app/src/evolve/ancestors.js';
import HIRN from '../../app/src/evolve/hirn_start.js';

prepareGround(frameLand(canon(parse(LAND_GERM, LAND))), 620);                                 // ohne Land kein Urteil über den Boden
const say = (t, m) => t.diagnostic(m), A = areas({ amp: 620 }), mass = (id) => ({ m: HIRN[id].m, s: HIRN[id].s });
// Selbst erfundene Gattungen lassen sich nur mit ihrem Rezept bauen: hier mit denen, die die mitgelieferte Welt schon kennt
const GATTUNGEN = new OwnWorld(ANCESTORS.welt).gattungen.map((g) => gattung(ruesten(g.rez, speciesMesh))); A.gebilde = GATTUNGEN[0];
const kopie = (f) => f && Float64Array.from(f);
/** Werke, die niemand kennt: lange Ahnenreihen aus dem Keim, mit eigener Startzahl. @returns {Array} [Mutter, Kind] je { c, f } */
function reihe(area, seed, n) {
  const r = rng(seed), mut = canon(seedMutator()), out = [], lib = new Library(); let pool = [area.germ, ...area.seeds || []].map((t) => canon(parse(t, area.sig), lib)).map((c) => ({ c, f: kopie(area.measure(c)) })).filter((e) => e.f);
  for (let i = 0; i < n * 6 && out.length < n; i++) { const m = pool[Math.floor(r() * pool.length)], p = breed(r, m.c, mut, { max: area.max || 120, stau: 0.4 }), c = p && canon(p, lib); if (!c || c.hash === m.c.hash) continue; const f = kopie(area.measure(c)); if (!f) continue; const e = { c, f }; out.push([m, e]); pool.push(e); if (pool.length > 40) pool.splice(Math.floor(r() * 30), 1); } return out;
}
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);
const korr = (a, b) => { const n = a.length, m = (v) => v.reduce((s, x) => s + x, 0) / n, x = m(a), y = m(b); let p = 0, q = 0, r = 0; for (let i = 0; i < n; i++) { p += (a[i] - x) * (b[i] - y); q += (a[i] - x) ** 2; r += (b[i] - y) ** 2; } return p / Math.sqrt(q * r + 1e-12); };

// ───────────────────────────────────────────────────────────────────────────── Gehirn ──

test('Gehirn: Vektorbefehle und JavaScript rechnen dasselbe, vorwärts wie beim Lernen', () => {
  const S = [37, 24, 12, 5], a = new Netz(S, 5, new Kern()), b = new Netz(S, 5, new Kern({ js: true })), r = rng(3); assert.ok(a.k.wasm, 'dieses Gerät kann Vektorbefehle'); assert.equal(b.k.wasm, null); let weit = 0;
  for (let i = 0; i < 400; i++) { const x = Float32Array.from({ length: S[0] }, () => r() * 2 - 1), y = Float32Array.from({ length: 5 }, (_, j) => Math.sin(x[j] * 3) * x[j + 7]), out = [a, b].map((n) => { const o = n.vor(x), v = Array.from(n.k.f.slice(o, o + 5)); n.zurueck((p, d) => { for (let j = 0; j < 5; j++) n.k.f[d + j] = (n.k.f[p + j] - y[j]) / 8; }); if (i % 8 === 7) n.schritt(0.001); return v; }); for (let j = 0; j < 5; j++) weit = Math.max(weit, Math.abs(out[0][j] - out[1][j])); }
  assert.ok(weit < 2e-3, `größte Abweichung ${weit}`); assert.ok(readFileSync(new URL('../evolve/kern.wat', import.meta.url), 'utf8').includes('(export "rueck")'), 'der Quelltext des Kerns liegt bei');
});

test('Gehirn: die mitgelieferten sagen Werke voraus, die sie nie gesehen haben', (t) => {
  for (const id of SEHBAR) {
    const G = new Gehirn(A[id], mass(id)); assert.ok(G.load(HIRN[id]), id); assert.ok(G.reif); const W = reihe(A[id], 90210 + id.length, id === 'klang' ? 60 : 140), P = [], Q = [], out = new Float64Array(G.nf); assert.ok(W.length > 40, id);
    for (const [m, k] of W) { G.ahne(G.sieh(k.c), G.denke(m.c), m.f, out); for (let j = 0; j < G.nf; j++) { P.push((out[j] - m.f[j]) / G.s[j]); Q.push(Math.max(-4, Math.min(4, (k.f[j] - m.f[j]) / G.s[j]))); } }
    const c = korr(P, Q); say(t, `${id}: ${c.toFixed(2)} (${W.length} Werke)`); assert.ok(c > (id === 'klang' || id === 'bauwerk' ? 0.35 : 0.5), `${id}: nur ${c.toFixed(2)}`);
  }
});

test('Gehirn: lernt von null, behält es beim Speichern, und Beschädigtes kommt nicht hinein', () => {
  const area = A.wesen, W = reihe(area, 77, 700), G = new Gehirn(area, mass('wesen')), prob = reihe(area, 78, 60), out = new Float64Array(G.nf), güte = (g) => { const P = [], Q = []; for (const [m, k] of prob) { delete m.c.bv; delete k.c.bv; delete m.c.bo; delete k.c.bo; g.ahne(g.sieh(k.c), g.denke(m.c), m.f, out); for (let j = 0; j < g.nf; j++) { P.push((out[j] - m.f[j]) / g.s[j]); Q.push(Math.max(-4, Math.min(4, (k.f[j] - m.f[j]) / g.s[j]))); } } return korr(P, Q); };
  const roh = güte(G); for (const [m, k] of W) G.lerne(k.c, k.f, m); const gelernt = güte(G); assert.ok(gelernt > 0.4 && gelernt > roh + 0.25, `${roh.toFixed(2)} → ${gelernt.toFixed(2)}`);
  const J = JSON.parse(JSON.stringify(G)), H = new Gehirn(area, mass('wesen')); assert.ok(H.load(J)); assert.ok(Math.abs(güte(H) - gelernt) < 0.03, 'gespeichert mit einem Byte je Gewicht'); assert.equal(H.k, G.k); assert.ok(wissen({ wesen: J })[0][2] >= 0);
  for (const x of [null, 7, {}, { ...J, w: J.w.slice(9) }, { ...J, n: 3 }, { ...J, m: [NaN] }, { ...J, s: J.s.map(() => -1) }, { ...J, w: {} }]) assert.equal(new Gehirn(area, mass('wesen')).load(x), false);
});

const fassung = () => { const S = ANCESTORS.selbst; return { mut: canon(parse(S.mut, MUTATOR)), core: S.core, ahnung: canon(parse(S.ahnung, AHNUNG)), strategie: S.strategie ? canon(parse(S.strategie, STRATEGIE)) : null }; };
test('Gehirn: Bei gleich vielen Messungen kommt mit ihm mehr heraus als ohne', (t) => {
  // Geerntet wird mit einem gemeinsamen Maßstab: Er beginnt dort, wo das beste Viertel aller Werke aus beiden Läufen liegt
  const ernte = (N, m0, m1) => N.reduce((s, v) => s + 1 / (1 + Math.exp(-(v - m0) / m1)), 0), V = []; for (const id of ['form', 'koerper', 'wesen', 'mensch']) for (const seed of [100, 101, 102, 103]) {
    const z = [HIRN, null].map((hirn) => { const lib = new Library(), g = new Genesis({ rnd: rng(seed), lib, ...fassung() }), S = new Studio({ genesis: g, amp: 620, sinn: new Schoenheit(), hirn }); S.sow(); const q = S.dom[id].schools[seed % S.dom[id].schools.length]; for (const _ of g.work(q.pop, 260, [q.pop])); return q.pop.list.map((e) => S.sinn.werk(id, e, q.art)); });
    const J = z.flat().sort((a, b) => a - b), at = (x) => J[Math.floor(J.length * x)], m0 = at(0.75), m1 = Math.max(0.15, (at(0.95) - at(0.6)) / 2.5); V.push(Math.log(ernte(z[0], m0, m1) / ernte(z[1], m0, m1)));
  }
  const m = Math.exp(mean(V)); say(t, `Gutes in gleich vielen Messungen: ${(m * 100).toFixed(0)} % gegenüber ohne Gehirn (${V.filter((x) => x > 0).length} von ${V.length} Läufen gewonnen)`); assert.ok(m > 1.15, `${m}`);
});

// ──────────────────────────────────────────────────────────────────────────── Familie ──

const heim = (seed) => { const rnd = rng(seed), lib = new Library(), self = new Self({ rnd, lib }), g = new Genesis({ rnd, lib, ...self.version }); return { F: new Familie({ rnd, lib, self, g }), self, rnd }; };
test('Familie: vermehrt sich von allein, bleibt bei höchstens sieben, und wer am wenigsten beiträgt, geht in den Ruhestand', (t) => {
  const ev = [], frei = [0, 1, 2, 3, 4, 5, 6, 7]; for (const seed of [4, 5, 6]) {
  const { F, rnd } = heim(seed); assert.equal(F.list.length, 1); for (let e = 1; e <= 300; e++) { ev.push(...F.leben(e, frei.filter((z) => !F.list.some((x) => x.zone === z)))); assert.ok(F.list.length >= 1 && F.list.length <= GEISTER); for (let k = 0; k < 14 && F.list.length > 1; k++) { const d = DOMAINS[k % DOMAINS.length], [a, b] = F.paar(d); if (!b) continue; assert.notEqual(a, b); const w = (x) => 0.2 * Math.exp((x.id % 5) * 0.3 - 0.6) * 40 * (0.9 + 0.2 * rnd()); F.urteil(d, a, b, [w(a), 40, 8], [w(b), 40, 8]); } }
  assert.equal(F.list.length, GEISTER);
  assert.equal(new Set(F.list.map((x) => x.name)).size, F.list.length, 'jeder Name nur einmal'); const Z = F.list.filter((x) => x.zone >= 0).map((x) => x.zone); assert.equal(new Set(Z).size, Z.length, 'jedes Revier hat einen Hüter'); const gut = (i) => mean(F.list.filter((x) => (x.id % 5 >= 3) === i).map((x) => x.r)); assert.ok(!(gut(true) < gut(false)), 'wer mehr beiträgt, wird höher geschätzt');
  }
  const n = (a) => ev.filter((x) => x.art === a).length; say(t, `drei Familien, je 300 Epochen: ${n('kind')} Kinder zweier Eltern, ${n('neu')} ganz neu, ${n('ruhe')} im Ruhestand, ${n('fordert')} forderten das Oberhaupt heraus`); assert.ok(n('kind') > 15 && n('neu') >= 1 && n('ruhe') >= 6);
});
test('Familie: gespeichert und geladen dieselbe; Beschädigtes entfällt, das Oberhaupt bleibt immer', () => {
  const { F } = heim(6); for (let e = 1; e <= 60; e++) F.leben(e, [1, 2, 3]); const J = JSON.parse(JSON.stringify(F)), { F: G } = heim(6); assert.ok(G.load(J)); assert.deepEqual(JSON.parse(JSON.stringify(G)), J);
  const böse = structuredClone(J); böse.list[1].fassung.mut = 'while(1){}'; böse.list[2].name = '<img src=x onerror=1>'; böse.list[2].r = 'NaN'; böse.list.push(...Array.from({ length: 50 }, () => structuredClone(J.list[1]))); const { F: K } = heim(6); assert.ok(K.load(böse)); assert.ok(K.list.length <= GEISTER && K.list.every((x) => Number.isFinite(x.r) && !/[<>]/.test(x.name)));
  for (const x of [null, 5, {}, { list: [] }, { list: [null] }, { list: 'x' }]) { const { F: L } = heim(6); L.load(x); assert.ok(L.kopf && L.kopf.g); }
});

test('Familie: Zahl der Geister und ihr Rand stehen fest – auch wenn GENESIS sich selbst umschreibt', () => { for (const f of ['familie', 'worker', 'dream', 'immune', 'index', 'hirn_start', 'schoenheit_daten']) assert.ok(locked(`src/evolve/${f}.js`), f); assert.ok(GEISTER <= 7); });

// ───────────────────────────────────────────────────────────────────── Schönheitssinn ──

test('Schönheitssinn: Noten in Grenzen; ein Herz hebt Ähnliches, eine Ablehnung senkt es, gespeichert und geladen dasselbe', () => {
  const S = new Schoenheit(), W = Object.fromEntries(['form', 'wesen', 'bauwerk'].map((id) => [id, reihe(A[id], 5, 40).map(([, k]) => k)]));
  for (const id in W) for (const k of STIMMUNGEN.keys()) for (const w of W[id]) { const v = S.note(id, w.f, k); assert.ok(v >= 0 && v <= 10, `${id} ${v}`); }
  const f = W.form[3].f, v = S.note('form', f); assert.ok(S.lerne('form', f, 1)); const hoch = S.note('form', f); assert.ok(hoch > v, 'Herz'); const J = JSON.parse(JSON.stringify(S)), T = new Schoenheit(); T.load(J); assert.ok(Math.abs(T.note('form', f) - hoch) < 0.05); const U = new Schoenheit(); U.lerne('form', f, -1); U.lerne('form', f, -1); assert.ok(U.note('form', f) < v, 'Ablehnung'); for (const x of [null, 3, { form: 4 }, { 'form.0': [[1], 'x', [NaN]] }]) { const Q = new Schoenheit(); Q.load(x); assert.ok(Number.isFinite(Q.note('form', f))); }
});

test('Knapp aufgeschrieben: verlustfrei, und Unsinn wird abgelehnt', () => {
  let a = 0, b = 0; for (const id of DOMAINS) for (const [, k] of reihe(A[id], 21, id === 'klang' ? 12 : 30)) { const s = knapp(k.c), p = fromJSON(lang(s, A[id].sig.B), A[id].sig, new Library(), 200); assert.ok(p, id); assert.equal(canon(p).hash, k.c.hash); a += s.length; b += JSON.stringify(k.c.nodes).length; } assert.ok(a < b * 0.65, `${a} statt ${b} Zeichen`);
  const r = rng(8); for (let i = 0; i < 3000; i++) { const s = Array.from({ length: 1 + Math.floor(r() * 40) }, () => String.fromCharCode(33 + Math.floor(r() * 94))).join(''), q = lang(s, A.form.sig.B), p = q && fromJSON(q, A.form.sig, new Library(), 200); if (p) canon(p); }
  const lib = Library.fromJSON(ANCESTORS.welt.lib); let n = 0; for (const [id, d] of Object.entries(ANCESTORS.studio.dom)) for (const q of d.schools) for (const x of q.list.slice(0, 6)) { assert.ok(programm(x, A[id].sig, lib), id); n++; } assert.ok(n > 60);
});

// ───────────────────────────────────────────────────────────────── Gebäude und Dörfer ──

test('Gebäude: jeder Bauplan bleibt in den Grenzen, und das Gitter passt zum Netz', () => {
  let n = 0; for (const [, k] of reihe(A.bauwerk, 31, 60)) { const b = bauen(k.c, 7, 6000); if (!b) continue; n++; const m = b.mesh || b, g = b.gitter || m.gitter; assert.ok(m.index.length / 3 <= 6000 && m.position.every(Number.isFinite)); assert.ok(g.b.length === g.W * g.H * g.D && g.b.some((x) => x > 0)); } assert.ok(n > 40);
});

test('Dörfer: Häuser stehen frei und trocken, die Tür zeigt zum Platz, Wände halten auf, durch die Tür kommt man hinein', (t) => {
  const s = new OwnWorld(ANCESTORS.welt).snapshot(), h = (x, z) => 12 + Math.sin(x / 300) * 5 + Math.cos(z / 260) * 5, kinds = s.arten.filter((a) => a.dom === 'bauwerk' || a.dom === 'mensch').map((a) => ({ a, id: a.id, sig: a.id, haus: a.dom === 'bauwerk', radius: a.radius, dichte: a.dichte })), D = new Siedlung({ h, level: 0, seed: s.seed }); D.setKinds(kinds); let n = 0, haus = 0, rein = 0, wand = 0, leut = 0;
  for (let i = -7; i < 7; i++) for (let j = -7; j < 7; j++) {
    const d = D.dorf(i, j); if (!d) continue; n++; leut += d.leut.length; assert.equal(D.dorf(i, j), d, 'dasselbe Dorf');
    for (const [q, H] of d.haus.entries()) {
      haus++; for (const o of d.haus.slice(q + 1)) assert.ok(Math.hypot(o.x - H.x, o.z - H.z) > (o.r + H.r) * 0.9, 'Abstand'); assert.ok(H.y > -1); const g = H.k.a.gitter, m = H.k.a.masse * H.g; assert.ok(g && m > 0);
      // Von allen Seiten auf die Wände zugehen: Wer steckt, wird hinausgeschoben und steht danach frei
      for (let w = 0; w < 6; w++) { const a = w * 1.047, p = { x: H.x + Math.sin(a) * H.r * 0.5, z: H.z + Math.cos(a) * H.r * 0.5 }; if (!D.massiv(p.x, p.z, H.y + 0.9)) continue; wand++; for (let k = 0; k < 40 && D.schieb(p, 0.3, H.y, H.y + 1.7); k++); assert.ok(Number.isFinite(p.x + p.z)); }
      // Durch die Tür: von der Dorfmitte her auf das Haus zu
      const dx = H.x - d.x, dz = H.z - d.z, l = Math.hypot(dx, dz), p = { x: H.x - (dx / l) * (H.r + 1), z: H.z - (dz / l) * (H.r + 1) }; let y = h(p.x, p.z); for (let k = 0; k < 400; k++) { p.x += (dx / l) * 0.06; p.z += (dz / l) * 0.06; y = Math.max(h(p.x, p.z), D.dach(p.x, p.z, y + STUFE)); D.schieb(p, 0.25, y, y + 1.6); if (Math.hypot(p.x - H.x, p.z - H.z) < 0.4) break; } if (Math.hypot(p.x - H.x, p.z - H.z) < H.r * 0.72) rein++;
    }
  }
  say(t, `${n} Dörfer, ${haus} Häuser, ${leut} Bewohner; ${wand} Wände geprüft, in ${rein} Häuser hineingegangen`); assert.ok(n > 40 && haus > n * 2.5 && leut > n && wand > 20); assert.ok(rein > haus * 0.25, `${rein} von ${haus} betretbar`);
});

test('Die Welt trägt beides: Epochen mit Familie, Gehirn und Stimmungen, gespeichert und geladen dieselbe', (t) => {
  const out = [], stand = { welt: ANCESTORS.welt, studio: ANCESTORS.studio, selbst: ANCESTORS.selbst, regel: ANCESTORS.regel, hirn: HIRN }, e = new Engine({ seed: 21, stand, organs: {}, out: (m) => out.push(m) }), g = e.run(700), e0 = e.world.epoch, t0 = performance.now(); while (out.filter((m) => m.t === 'welt').length < 6 && performance.now() - t0 < 40000) g.next();
  assert.ok(e.world.epoch >= e0 + 4); const J = JSON.parse(JSON.stringify(e.world)), W = new OwnWorld(J), s = W.snapshot(); assert.equal(W.arten.length, e.world.arten.length); assert.ok(s.familie.length >= 1 && s.familie[0].name); assert.equal(s.stimmung.length, 8); assert.ok(s.stimmung.every((x) => [0, 1, 2].includes(x))); assert.ok(e.studio.dom ? true : e.studio); assert.ok(s.arten.some((a) => a.dom === 'bauwerk' && a.gitter) && s.arten.some((a) => a.dom === 'mensch')); say(t, `Familie: ${s.familie.map((x) => x.name).join(', ')}; Stimmungen ${s.stimmung.join('')}`);
});

class Speicher { constructor() { this.m = new Map(); } async get(k, d = null) { return this.m.has(k) ? structuredClone(this.m.get(k)) : d; } async set(k, v) { this.m.set(k, structuredClone(v)); } async del(k) { this.m.delete(k); } }
test('Umstieg: Eine Welt aus Fassung 10 macht der neuen Platz, die Herzen des Menschen kommen mit; ein neuer Stand wird weitergeführt', async () => {
  const store = new Speicher(), mach = () => new Evolution({ store, worker: false, random: rng(5) }), alt = structuredClone(ANCESTORS.welt), S = ANCESTORS.selbst, a = mach(); delete alt.stimmung; delete alt.familie; alt.epoch = 90000; alt.name = 'Altwelt'; const lieb = alt.arten.find((x) => x.dom === 'form'); lieb.like = 1;
  assert.ok(await a.big.save({ welt: alt, stand: { selbst: S, studio: { dom: 'kaputt' } } }) !== false); const b = mach(); await b.start({}); assert.equal(b.world.name, ANCESTORS.welt.name); assert.ok(b.world.snapshot().familie.length >= 1); assert.equal(b.erbe.gast.mut, S.mut);
  const vor = new Schoenheit().note('form', Float64Array.from(lieb.f)), T = new Schoenheit(); T.load(b.erbe.sinn); assert.ok(T.note('form', Float64Array.from(lieb.f)) > vor, 'das Herz wirkt weiter'); b.dreamer.stop();
  const neu = structuredClone(ANCESTORS.welt); neu.epoch += 5; neu.name = 'Meine Welt'; const c = mach(); await c.big.save({ welt: neu, stand: { selbst: S, studio: ANCESTORS.studio } }); const d = mach(); await d.start({}); assert.equal(d.world.name, 'Meine Welt'); assert.equal(d.world.epoch, neu.epoch); assert.equal(d.erbe, undefined); d.dreamer.stop(); a.dreamer.stop(); c.dreamer.stop();
});

test('Weglegen: Auch nach einer kurzen Sitzung ist beim nächsten Start alles Gelernte da', async (t) => {
  const store = new Speicher(), mach = () => new Evolution({ store, worker: false, random: rng(9) }), a = mach(), zahl = (S) => Object.values(S.dom).flatMap((d) => d.schools).reduce((n, q) => n + (q.list || q.pop.list).length, 0); await a.start({}); clearTimeout(a.dreamer.timer); const g = a.dreamer.local, e = a.dreamer.eng, vor = zahl(e.studio), k0 = e.studio.erfahrung, t0 = performance.now();
  while (a.world.epoch < ANCESTORS.welt.epoch + 2 && performance.now() - t0 < 40000) g.next(); const nach = zahl(e.studio), k1 = e.studio.erfahrung; assert.ok(nach > vor && k1 > k0 + 300); a.weg(true); a.weg(true); await new Promise((r) => setTimeout(r, 120)); a.dreamer.stop();
  const b = mach(); await b.start({}); clearTimeout(b.dreamer.timer); assert.equal(b.world.epoch, a.world.epoch); assert.ok(b.stand?.studio, 'die Sammlungen liegen beim Stand'); const da = zahl(b.dreamer.eng.studio); assert.ok(da >= nach * 0.97, `${da} von ${nach} Werken`); assert.ok(b.dreamer.eng.studio.erfahrung >= k1 - 300, 'auch das Gehirn'); assert.equal(b.stand.selbst.tried, e.self.tried); say(t, `${vor} → ${nach} Werke in der Sitzung, ${da} nach dem Neustart; Erfahrung ${k0} → ${b.dreamer.eng.studio.erfahrung}`); b.dreamer.stop();
});
